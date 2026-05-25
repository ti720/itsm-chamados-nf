import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { CalendarDays, Clock, Users, Building2, User, FileText, XCircle, Loader2, CheckCircle2 } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

export default function MeetingDetailDialog({ open, onOpenChange, booking, user, onSuccess }) {
  const { toast } = useToast();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [finishLoading, setFinishLoading] = useState(false);

  const isOwner = booking?.requester_email === user?.email || booking?.requester_id === user?.id;
  const isManager = user?.role === 'manager';
  const canCancel = (isOwner || isManager) && booking?.status === 'agendado';
  const canFinish = isManager && booking?.status === 'agendado';

  const dateFormatted = booking?.date
    ? format(new Date(booking.date + 'T00:00:00'), "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR }).replace(/^\w/, c => c.toUpperCase())
    : '';

  const handleCancel = async () => {
    setLoading(true);
    await base44.entities.MeetingRoom.update(booking.id, {
      status: 'cancelado',
      cancelled_by: user?.email,
      cancelled_reason: cancelReason,
    });
    toast({ title: 'Reserva cancelada', description: 'A reserva foi cancelada com sucesso.' });
    onSuccess?.();
    setLoading(false);
    setCancelOpen(false);
  };

  const handleFinish = async () => {
    setFinishLoading(true);
    await base44.entities.MeetingRoom.update(booking.id, { status: 'finalizado' });
    toast({ title: 'Reserva finalizada', description: 'O status foi atualizado para finalizado.' });
    onSuccess?.();
    setFinishLoading(false);
  };

  const statusConfig = {
    agendado: { label: 'Agendado', color: 'bg-green-100 text-green-700 border-green-200' },
    cancelado: { label: 'Cancelado', color: 'bg-red-100 text-red-700 border-red-200' },
    finalizado: { label: 'Finalizado', color: 'bg-gray-100 text-gray-600 border-gray-200' },
  };
  const sc = statusConfig[booking?.status] || statusConfig.agendado;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="flex items-start justify-between gap-3">
              <DialogTitle className="text-base leading-tight">{booking?.title}</DialogTitle>
              <span className={`text-xs font-semibold px-2 py-1 rounded-full border flex-shrink-0 ${sc.color}`}>{sc.label}</span>
            </div>
          </DialogHeader>

          <div className="space-y-4">
            <InfoRow icon={CalendarDays} label="Data" value={dateFormatted} />
            <InfoRow icon={Clock} label="Horário" value={`${booking?.start_time} às ${booking?.end_time}`} />
            <InfoRow icon={User} label="Solicitante" value={booking?.requester_name} />
            <InfoRow icon={Building2} label="Setor" value={booking?.sector} />
            <InfoRow icon={Users} label="Participantes" value={`${booking?.participants_count} pessoa(s)`} />
            {booking?.description && (
              <InfoRow icon={FileText} label="Descrição" value={booking.description} />
            )}
            {booking?.observations && (
              <InfoRow icon={FileText} label="Observações" value={booking.observations} />
            )}
            {booking?.cancelled_reason && (
              <InfoRow icon={XCircle} label="Motivo cancelamento" value={booking.cancelled_reason} className="text-red-600" />
            )}

            {/* Actions */}
            {(canCancel || canFinish) && (
              <div className="flex gap-2 pt-2 border-t">
                {canFinish && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 border-green-300 text-green-700 hover:bg-green-50"
                    onClick={handleFinish}
                    disabled={finishLoading}
                  >
                    {finishLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 mr-1" />}
                    Finalizar
                  </Button>
                )}
                {canCancel && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 border-red-300 text-red-700 hover:bg-red-50"
                    onClick={() => setCancelOpen(true)}
                  >
                    <XCircle className="w-3.5 h-3.5 mr-1" />
                    Cancelar Reserva
                  </Button>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Cancel confirm */}
      <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar Reserva</AlertDialogTitle>
            <AlertDialogDescription>
              Informe o motivo do cancelamento (opcional).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-2">
            <Textarea
              rows={3}
              placeholder="Motivo do cancelamento..."
              value={cancelReason}
              onChange={e => setCancelReason(e.target.value)}
            />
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