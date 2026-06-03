import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { CalendarDays, Clock, Users, Building2, User, FileText, XCircle, Loader2, CheckCircle2, Pencil, AlertCircle } from 'lucide-react';
import { logAudit } from '@/lib/auditLog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

const TIME_SLOTS = [];
for (let h = 7; h <= 22; h++) {
  TIME_SLOTS.push(`${String(h).padStart(2, '0')}:00`);
  TIME_SLOTS.push(`${String(h).padStart(2, '0')}:30`);
}

function hasConflict(bookings, date, startTime, endTime, excludeId) {
  return bookings.some(b =>
    b.id !== excludeId &&
    b.date === date &&
    (b.status === 'agendado' || b.status === 'em_andamento') &&
    startTime < b.end_time &&
    endTime > b.start_time
  );
}

const STATUS_CONFIG = {
  agendado:     { label: 'Agendado',     color: 'bg-green-100 text-green-700 border-green-200'   },
  em_andamento: { label: 'Em andamento', color: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
  cancelado:    { label: 'Cancelado',    color: 'bg-red-100 text-red-700 border-red-200'          },
  finalizado:   { label: 'Finalizado',   color: 'bg-gray-100 text-gray-500 border-gray-200'       },
};

export default function MeetingDetailDialog({ open, onOpenChange, booking, user, existingBookings = [], onSuccess }) {
  const { toast } = useToast();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [editConflict, setEditConflict] = useState(false);

  const isOwner = booking?.requester_email === user?.email || booking?.requester_id === user?.id;
  const isManager = user?.role === 'manager';
  const displayStatus = booking?.computedStatus || booking?.status;
  const canCancel = (isOwner || isManager) && (booking?.status === 'agendado' || booking?.status === 'em_andamento');
  const canFinish = isManager && (booking?.status === 'agendado' || booking?.status === 'em_andamento');
  const canEdit = isManager;

  const dateFormatted = booking?.date
    ? format(new Date(booking.date + 'T00:00:00'), "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR }).replace(/^\w/, c => c.toUpperCase())
    : '';

  const sc = STATUS_CONFIG[displayStatus] || STATUS_CONFIG.agendado;

  const startEdit = () => {
    setEditForm({
      title: booking.title,
      date: booking.date,
      start_time: booking.start_time,
      end_time: booking.end_time,
      participants_count: booking.participants_count,
      description: booking.description || '',
      observations: booking.observations || '',
      sector: booking.sector || '',
    });
    setEditConflict(false);
    setEditing(true);
  };

  const setEF = (k, v) => {
    setEditForm(f => {
      const nf = { ...f, [k]: v };
      if (k === 'date' || k === 'start_time' || k === 'end_time') {
        setEditConflict(hasConflict(existingBookings, nf.date, nf.start_time, nf.end_time, booking.id));
      }
      return nf;
    });
  };

  const handleSaveEdit = async () => {
    if (hasConflict(existingBookings, editForm.date, editForm.start_time, editForm.end_time, booking.id)) {
      setEditConflict(true);
      return;
    }
    setLoading(true);
    await base44.entities.MeetingRoom.update(booking.id, {
      ...editForm,
      participants_count: Number(editForm.participants_count),
    });
    await logAudit({ resource_type: 'meeting_room', resource_id: booking.id, resource_title: booking.title, action: 'alterado', actor: user, sector: booking.sector, details: `Editado: ${editForm.date} ${editForm.start_time}–${editForm.end_time}` });
    toast({ title: '✅ Reserva atualizada com sucesso!' });
    onSuccess?.();
    setEditing(false);
    setLoading(false);
  };

  const handleCancel = async () => {
    setLoading(true);
    await base44.entities.MeetingRoom.update(booking.id, {
      status: 'cancelado',
      cancelled_by: user?.email,
      cancelled_reason: cancelReason,
    });
    await logAudit({ resource_type: 'meeting_room', resource_id: booking.id, resource_title: booking.title, action: 'cancelado', actor: user, sector: booking.sector, status_before: booking.status, status_after: 'cancelado', details: cancelReason || 'Sem motivo informado' });
    toast({ title: 'Reserva cancelada', description: 'A reserva foi cancelada.' });
    onSuccess?.();
    setLoading(false);
    setCancelOpen(false);
  };

  const handleFinish = async () => {
    setLoading(true);
    await base44.entities.MeetingRoom.update(booking.id, { status: 'finalizado' });
    await logAudit({ resource_type: 'meeting_room', resource_id: booking.id, resource_title: booking.title, action: 'finalizado', actor: user, sector: booking.sector, status_before: booking.status, status_after: 'finalizado' });
    toast({ title: 'Reserva finalizada.' });
    onSuccess?.();
    setLoading(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => { if (!v) { setEditing(false); } onOpenChange(v); }}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-start justify-between gap-3">
              <DialogTitle className="text-base leading-tight">{booking?.title}</DialogTitle>
              <span className={`text-xs font-semibold px-2 py-1 rounded-full border flex-shrink-0 ${sc.color}`}>{sc.label}</span>
            </div>
          </DialogHeader>

          {!editing ? (
            <div className="space-y-4">
              <InfoRow icon={CalendarDays} label="Data" value={dateFormatted} />
              <InfoRow icon={Clock} label="Horário" value={`${booking?.start_time} às ${booking?.end_time}`} />
              <InfoRow icon={User} label="Solicitante" value={booking?.requester_name} />
              <InfoRow icon={Building2} label="Setor" value={booking?.sector} />
              <InfoRow icon={Users} label="Participantes" value={`${booking?.participants_count} pessoa(s)`} />
              {booking?.description && <InfoRow icon={FileText} label="Descrição" value={booking.description} />}
              {booking?.observations && <InfoRow icon={FileText} label="Observações" value={booking.observations} />}
              {booking?.cancelled_by && <InfoRow icon={XCircle} label="Cancelado por" value={booking.cancelled_by} className="text-red-600" />}
              {booking?.cancelled_reason && <InfoRow icon={FileText} label="Motivo cancelamento" value={booking.cancelled_reason} className="text-red-600" />}

              {/* Actions */}
              <div className="flex flex-wrap gap-2 pt-2 border-t">
                {canEdit && booking?.status !== 'cancelado' && booking?.status !== 'finalizado' && (
                  <Button variant="outline" size="sm" className="flex-1 border-indigo-300 text-indigo-700 hover:bg-indigo-50" onClick={startEdit}>
                    <Pencil className="w-3.5 h-3.5 mr-1" /> Editar
                  </Button>
                )}
                {canFinish && (
                  <Button variant="outline" size="sm" className="flex-1 border-green-300 text-green-700 hover:bg-green-50" onClick={handleFinish} disabled={loading}>
                    {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 mr-1" />}
                    Finalizar
                  </Button>
                )}
                {canCancel && (
                  <Button variant="outline" size="sm" className="flex-1 border-red-300 text-red-700 hover:bg-red-50" onClick={() => setCancelOpen(true)}>
                    <XCircle className="w-3.5 h-3.5 mr-1" /> Cancelar Reserva
                  </Button>
                )}
              </div>
            </div>
          ) : (
            /* Edit form — manager only */
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Título</Label>
                <Input value={editForm.title} onChange={e => setEF('title', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Data</Label>
                <Input type="date" value={editForm.date} onChange={e => setEF('date', e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Início</Label>
                  <Select value={editForm.start_time} onValueChange={v => setEF('start_time', v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {TIME_SLOTS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Término</Label>
                  <Select value={editForm.end_time} onValueChange={v => setEF('end_time', v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {TIME_SLOTS.filter(t => t > editForm.start_time).map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {editConflict && (
                <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  Esta sala já está reservada para o período selecionado. Escolha outro horário.
                </div>
              )}
              <div className="space-y-1.5">
                <Label>Participantes</Label>
                <Input type="number" min={1} value={editForm.participants_count} onChange={e => setEF('participants_count', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Descrição</Label>
                <Textarea rows={2} value={editForm.description} onChange={e => setEF('description', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Observações</Label>
                <Textarea rows={2} value={editForm.observations} onChange={e => setEF('observations', e.target.value)} />
              </div>
              <div className="flex gap-2 pt-2">
                <Button variant="outline" className="flex-1" onClick={() => setEditing(false)} disabled={loading}>Cancelar</Button>
                <Button className="flex-1 bg-indigo-600 hover:bg-indigo-700" onClick={handleSaveEdit} disabled={loading || editConflict}>
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Salvar Alterações'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar Reserva</AlertDialogTitle>
            <AlertDialogDescription>Informe o motivo do cancelamento (opcional).</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-2">
            <Textarea rows={3} placeholder="Motivo do cancelamento..." value={cancelReason} onChange={e => setCancelReason(e.target.value)} />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={handleCancel} className="bg-destructive hover:bg-destructive/90" disabled={loading}>
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Cancelar Reserva'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function InfoRow({ icon: Icon, label, value, className = '' }) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-7 h-7 rounded-lg bg-indigo-50 flex items-center justify-center flex-shrink-0 mt-0.5">
        <Icon className="w-3.5 h-3.5 text-indigo-600" />
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`text-sm font-medium ${className}`}>{value}</p>
      </div>
    </div>
  );
}