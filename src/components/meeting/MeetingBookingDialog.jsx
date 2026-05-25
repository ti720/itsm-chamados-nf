import React, { useState, useEffect } from 'react';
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
import { CalendarDays, Clock, Users, AlertCircle, Loader2, Send } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

const TIME_SLOTS = [];
for (let h = 7; h <= 22; h++) {
  TIME_SLOTS.push(`${String(h).padStart(2, '0')}:00`);
  TIME_SLOTS.push(`${String(h).padStart(2, '0')}:30`);
}

export default function MeetingBookingDialog({ open, onOpenChange, user, existingBookings, onSuccess }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [conflict, setConflict] = useState(false);

  const [form, setForm] = useState({
    requester_name: '',
    sector: '',
    title: '',
    description: '',
    date: format(new Date(), 'yyyy-MM-dd'),
    start_time: '09:00',
    end_time: '10:00',
    participants_count: 2,
    observations: '',
  });

  useEffect(() => {
    if (open && user) {
      setForm(f => ({ ...f, requester_name: user.full_name || '' }));
    }
  }, [open, user]);

  const { data: sectors = [] } = useQuery({
    queryKey: ['sectors-meeting'],
    queryFn: () => base44.entities.Sector.list('name', 100),
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users-meeting'],
    queryFn: () => base44.entities.User.list('full_name', 500),
  });

  // Check conflict whenever date/time changes
  useEffect(() => {
    if (!form.date || !form.start_time || !form.end_time) return;
    const hasConflict = existingBookings.some(b =>
      b.date === form.date &&
      b.status === 'agendado' &&
      form.start_time < b.end_time &&
      form.end_time > b.start_time
    );
    setConflict(hasConflict);
  }, [form.date, form.start_time, form.end_time, existingBookings]);

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const isValid =
    form.requester_name &&
    form.sector &&
    form.title &&
    form.date &&
    form.start_time &&
    form.end_time &&
    form.end_time > form.start_time &&
    form.participants_count >= 1 &&
    !conflict &&
    form.date >= format(new Date(), 'yyyy-MM-dd');

  const handleSubmit = async () => {
    setLoading(true);
    const booking = await base44.entities.MeetingRoom.create({
      ...form,
      participants_count: Number(form.participants_count),
      requester_email: user?.email || '',
      requester_id: user?.id || '',
      status: 'agendado',
      email_sent: false,
    });

    // Send email to all users
    const dateFormatted = format(new Date(form.date + 'T00:00:00'), "dd/MM/yyyy", { locale: ptBR });
    const subject = `📅 Sala de Reunião Reservada — ${dateFormatted} às ${form.start_time}`;
    const body = `Olá,\n\nInformamos que a sala de reunião foi reservada.\n\n📌 Título: ${form.title}\n👤 Solicitante: ${form.requester_name}\n🏢 Setor: ${form.sector}\n📅 Data: ${dateFormatted}\n🕐 Horário: ${form.start_time} às ${form.end_time}\n👥 Participantes: ${form.participants_count}\n${form.description ? `\n📝 ${form.description}` : ''}${form.observations ? `\n\n📌 Obs: ${form.observations}` : ''}\n\nAtenciosamente,\nSistema de Agendamento — NORTEFILM`;

    const emailPromises = allUsers
      .filter(u => u.email)
      .map(u => base44.integrations.Core.SendEmail({ to: u.email, subject, body }).catch(() => {}));

    await Promise.allSettled(emailPromises);

    // Mark email sent
    await base44.entities.MeetingRoom.update(booking.id, { email_sent: true });

    toast({ title: 'Reserva confirmada!', description: `Notificação enviada para ${allUsers.length} usuário(s).` });
    onSuccess?.();
    onOpenChange(false);
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-indigo-600" />
            Agendar Sala de Reunião
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* Requester name */}
          <div className="space-y-1.5">
            <Label>Nome do solicitante *</Label>
            <Input value={form.requester_name} onChange={e => set('requester_name', e.target.value)} placeholder="Seu nome completo" />
          </div>

          {/* Sector */}
          <div className="space-y-1.5">
            <Label>Setor *</Label>
            {sectors.length > 0 ? (
              <Select value={form.sector} onValueChange={v => set('sector', v)}>
                <SelectTrigger><SelectValue placeholder="Selecione o setor" /></SelectTrigger>
                <SelectContent>
                  {sectors.filter(s => s.active !== false).map(s => (
                    <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input value={form.sector} onChange={e => set('sector', e.target.value)} placeholder="Ex: Financeiro, TI, RH..." />
            )}
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <Label>Título da reunião *</Label>
            <Input value={form.title} onChange={e => set('title', e.target.value)} placeholder="Ex: Reunião de planejamento" />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label>Descrição <span className="text-muted-foreground text-xs">(opcional)</span></Label>
            <Textarea rows={2} value={form.description} onChange={e => set('description', e.target.value)} placeholder="Pauta ou objetivo da reunião..." />
          </div>

          {/* Date */}
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5" /> Data da reserva *</Label>
            <Input
              type="date"
              value={form.date}
              min={format(new Date(), 'yyyy-MM-dd')}
              onChange={e => set('date', e.target.value)}
            />
          </div>

          {/* Time */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Horário inicial *</Label>
              <Select value={form.start_time} onValueChange={v => set('start_time', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TIME_SLOTS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Horário final *</Label>
              <Select value={form.end_time} onValueChange={v => set('end_time', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TIME_SLOTS.filter(t => t > form.start_time).map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Validation messages */}
          {form.end_time && form.start_time && form.end_time <= form.start_time && (
            <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              O horário final deve ser maior que o inicial.
            </div>
          )}
          {conflict && (
            <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              Esta sala já está reservada neste horário.
            </div>
          )}

          {/* Participants */}
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> Quantidade de participantes *</Label>
            <Input
              type="number"
              min={1}
              value={form.participants_count}
              onChange={e => set('participants_count', e.target.value)}
            />
          </div>

          {/* Observations */}
          <div className="space-y-1.5">
            <Label>Observações <span className="text-muted-foreground text-xs">(opcional)</span></Label>
            <Textarea rows={2} value={form.observations} onChange={e => set('observations', e.target.value)} placeholder="Equipamentos necessários, configuração da sala..." />
          </div>

          {/* Info */}
          <div className="flex items-start gap-2 text-xs text-muted-foreground bg-muted/50 p-3 rounded-lg">
            <Send className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
            Ao confirmar, todos os {allUsers.length} usuário(s) cadastrado(s) receberão notificação por e-mail.
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)} disabled={loading}>
              Cancelar
            </Button>
            <Button className="flex-1 bg-indigo-600 hover:bg-indigo-700" onClick={handleSubmit} disabled={!isValid || loading}>
              {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Agendando...</> : 'Confirmar Reserva'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}