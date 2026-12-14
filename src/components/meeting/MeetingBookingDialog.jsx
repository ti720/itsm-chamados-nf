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
import { CalendarDays, Clock, Users, AlertCircle, Loader2, X, UserPlus, CheckCircle2 } from 'lucide-react';
import { logAudit } from '@/lib/auditLog';
import { useQuery } from '@tanstack/react-query';

const TIME_SLOTS = [];
for (let h = 7; h <= 22; h++) {
  TIME_SLOTS.push(`${String(h).padStart(2, '0')}:00`);
  TIME_SLOTS.push(`${String(h).padStart(2, '0')}:30`);
}

function hasConflict(bookings, date, startTime, endTime, excludeId = null) {
  return bookings.some(b =>
    b.id !== excludeId &&
    b.date === date &&
    (b.status === 'agendado' || b.status === 'em_andamento') &&
    startTime < b.end_time &&
    endTime > b.start_time
  );
}

function addMinutes(time, mins) {
  const [h, m] = String(time || '09:00').split(':').map(Number);
  const total = Math.min(h * 60 + m + mins, 22 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export default function MeetingBookingDialog({ open, onOpenChange, user, existingBookings, onSuccess, defaultDate, template }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [guestInput, setGuestInput] = useState('');
  const [guests, setGuests] = useState([]);
  const [guestFocused, setGuestFocused] = useState(false);
  const [dayBookings, setDayBookings] = useState([]);

  const today = format(new Date(), 'yyyy-MM-dd');

  const [form, setForm] = useState({
    requester_name: '',
    sector: '',
    title: '',
    description: '',
    date: defaultDate || today,
    start_time: '09:00',
    end_time: '10:00',
    participants_count: 2,
    observations: '',
  });

  useEffect(() => {
    if (!open || !user) return;
    setGuests([]);
    setGuestInput('');
    if (template) {
      const start = template.end_time === '22:00' ? '21:00' : (template.end_time || '09:00');
      setForm({
        requester_name: template.requester_name || user.full_name || '',
        sector: template.sector || '',
        title: template.title || '',
        description: template.description || '',
        date: template.date || defaultDate || today,
        start_time: start,
        end_time: addMinutes(start, 60),
        participants_count: template.participants_count || 2,
        observations: template.observations || '',
      });
    } else {
      setForm({
        requester_name: user.full_name || '',
        sector: '',
        title: '',
        description: '',
        date: defaultDate || today,
        start_time: '09:00',
        end_time: '10:00',
        participants_count: 2,
        observations: '',
      });
    }
  }, [open, user, defaultDate, template]);

  const { data: sectors = [] } = useQuery({
    queryKey: ['sectors-meeting'],
    queryFn: () => base44.entities.Sector.list('name', 100),
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users-meeting'],
    queryFn: () => base44.entities.User.list('full_name', 500),
  });

  // Recarrega do servidor as reservas ativas da data escolhida (de qualquer usuário)
  useEffect(() => {
    if (!open || !form.date) {
      setDayBookings([]);
      return;
    }
    setDayBookings(
      (existingBookings || []).filter(b =>
        b.date === form.date && (b.status === 'agendado' || b.status === 'em_andamento')
      )
    );
    let alive = true;
    base44.entities.MeetingRoom.filter({ date: form.date }).then(res => {
      if (!alive) return;
      const items = Array.isArray(res) ? res : (res?.items || []);
      setDayBookings(items.filter(b => b.status === 'agendado' || b.status === 'em_andamento'));
    });
    return () => { alive = false; };
  }, [open, form.date, existingBookings]);

  useEffect(() => {
    if (!form.date || !form.start_time || !form.end_time) return;
    setConflict(hasConflict(dayBookings, form.date, form.start_time, form.end_time));
  }, [form.date, form.start_time, form.end_time, dayBookings]);

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const isValid =
    form.requester_name &&
    form.sector &&
    form.title &&
    form.date &&
    form.start_time &&
    form.end_time &&
    form.end_time > form.start_time &&
    Number(form.participants_count) >= 1 &&
    !conflict &&
    form.date >= today;

  const handleSubmit = async () => {
    // Revalida no servidor antes de salvar (apenas sobreposição de horário bloqueia)
    setLoading(true);
    const res = await base44.entities.MeetingRoom.filter({ date: form.date });
    const currentDay = (Array.isArray(res) ? res : (res?.items || []))
      .filter(b => b.status === 'agendado' || b.status === 'em_andamento');
    if (hasConflict(currentDay, form.date, form.start_time, form.end_time)) {
      setDayBookings(currentDay);
      setConflict(true);
      setLoading(false);
      return;
    }
    const booking = await base44.entities.MeetingRoom.create({
      ...form,
      participants_count: Number(form.participants_count),
      requester_email: user?.email || '',
      requester_id: user?.id || '',
      status: 'agendado',
      email_sent: false,
      reminder_sent: false,
      guest_emails: guests,
    });

    // Send email invites
    if (guests.length > 0) {
      const dateFormatted = format(new Date(form.date + 'T00:00:00'), "dd/MM/yyyy", { locale: ptBR });
      const subject = `📅 Convite: ${form.title} — ${dateFormatted} às ${form.start_time}`;
      const body = `Olá,\n\nVocê foi convidado(a) para uma reunião.\n\n📌 Título: ${form.title}\n👤 Solicitante: ${form.requester_name}\n🏢 Setor: ${form.sector}\n📅 Data: ${dateFormatted}\n🕐 Horário: ${form.start_time} às ${form.end_time}\n👥 Participantes: ${form.participants_count}${form.description ? `\n\n📝 Pauta: ${form.description}` : ''}${form.observations ? `\n\n📌 Obs: ${form.observations}` : ''}\n\nAtenciosamente,\nSistema de Agendamento`;
      await Promise.allSettled(
        guests.map(email => base44.integrations.Core.SendEmail({ to: email, subject, body }).catch(() => {}))
      );
      await base44.entities.MeetingRoom.update(booking.id, { email_sent: true });
    }

    await logAudit({ resource_type: 'meeting_room', resource_id: booking.id, resource_title: form.title, action: 'criado', actor: user, sector: form.sector, details: `${form.date} ${form.start_time}–${form.end_time} | ${form.participants_count} participante(s)` });
    toast({ title: '✅ Reserva confirmada!', description: guests.length > 0 ? `Convite enviado para ${guests.length} convidado(s).` : 'Reserva salva com sucesso.' });
    onSuccess?.();
    onOpenChange(false);
    setLoading(false);
  };

  const occupied = [...dayBookings].sort((a, b) => a.start_time.localeCompare(b.start_time));

  const addGuest = (email) => {
    const e = email.trim();
    if (e && !guests.includes(e)) setGuests(g => [...g, e]);
    setGuestInput('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-indigo-600" />
            {template ? 'Clonar Reserva — Sala de Reunião' : 'Nova Reserva — Sala de Reunião'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* Requester */}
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
              <Input value={form.sector} onChange={e => set('sector', e.target.value)} placeholder="Ex: TI, RH, Financeiro..." />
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
            <Textarea rows={2} value={form.description} onChange={e => set('description', e.target.value)} placeholder="Pauta ou objetivo..." />
          </div>

          {/* Date */}
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5" /> Data *</Label>
            <Input type="date" value={form.date} min={today} onChange={e => set('date', e.target.value)} />
          </div>

          {/* Time */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Início *</Label>
              <Select value={form.start_time} onValueChange={v => set('start_time', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TIME_SLOTS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Término *</Label>
              <Select value={form.end_time} onValueChange={v => set('end_time', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TIME_SLOTS.filter(t => t > form.start_time).map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Horários ocupados na data */}
          {occupied.length > 0 && (
            <div className="text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-3">
              <p className="font-semibold mb-1.5">Horários já ocupados nesta data:</p>
              <div className="flex flex-wrap gap-1.5">
                {occupied.map(b => (
                  <span key={b.id} className="bg-white border border-amber-200 rounded px-1.5 py-0.5 font-medium">
                    {b.start_time}–{b.end_time}
                  </span>
                ))}
              </div>
              <p className="mt-1.5 text-amber-700/80">
                Você pode reservar em outros intervalos, inclusive no mesmo dia.
              </p>
            </div>
          )}

          {/* Validation */}
          {form.end_time && form.start_time && form.end_time <= form.start_time && (
            <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              O horário final deve ser maior que o inicial.
            </div>
          )}
          {conflict && (
            <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>Esta sala já está reservada para o período selecionado. Escolha outro horário.</span>
            </div>
          )}
          {!conflict && form.date && form.start_time && form.end_time && form.end_time > form.start_time && (
            <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 p-3 rounded-lg border border-green-200">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              Horário disponível!
            </div>
          )}

          {/* Participants */}
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> Participantes *</Label>
            <Input type="number" min={1} value={form.participants_count} onChange={e => set('participants_count', e.target.value)} />
          </div>

          {/* Observations */}
          <div className="space-y-1.5">
            <Label>Observações <span className="text-muted-foreground text-xs">(opcional)</span></Label>
            <Textarea rows={2} value={form.observations} onChange={e => set('observations', e.target.value)} placeholder="Equipamentos, configuração..." />
          </div>

          {/* Guest emails */}
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1"><UserPlus className="w-3.5 h-3.5" /> Convidar por e-mail</Label>
            <div className="relative">
              <div className="flex gap-2">
                <Input
                  placeholder="Digite nome ou e-mail para buscar..."
                  value={guestInput}
                  onChange={e => setGuestInput(e.target.value)}
                  onFocus={() => setGuestFocused(true)}
                  onBlur={() => setTimeout(() => setGuestFocused(false), 150)}
                  onKeyDown={e => {
                    if ((e.key === 'Enter' || e.key === ',') && guestInput.trim()) {
                      e.preventDefault();
                      addGuest(guestInput.replace(/,$/, ''));
                    }
                  }}
                />
                <Button type="button" variant="outline" size="sm" onClick={() => addGuest(guestInput)}>
                  Adicionar
                </Button>
              </div>
              {/* Autocomplete dropdown */}
              {guestFocused && (() => {
                const filtered = allUsers
                  .filter(u =>
                    u.email &&
                    !guests.includes(u.email) &&
                    u.email !== user?.email &&
                    (
                      !guestInput ||
                      u.email.toLowerCase().includes(guestInput.toLowerCase()) ||
                      u.full_name?.toLowerCase().includes(guestInput.toLowerCase())
                    )
                  )
                  .slice(0, 8);
                if (filtered.length === 0) return null;
                return (
                  <div className="absolute z-50 left-0 right-0 mt-1 border rounded-lg bg-white shadow-lg overflow-hidden">
                    <div className="px-3 py-1.5 text-[11px] text-muted-foreground bg-muted/50 border-b font-medium">
                      {guestInput ? 'Resultados da busca' : 'Usuários cadastrados'} — clique para adicionar
                    </div>
                    {filtered.map(u => (
                      <button
                        key={u.id}
                        type="button"
                        className="w-full text-left px-3 py-2.5 text-sm hover:bg-indigo-50 hover:text-indigo-700 transition-colors flex items-center gap-3 border-b last:border-0"
                        onMouseDown={() => addGuest(u.email)}
                      >
                        <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-bold flex-shrink-0">
                          {(u.full_name || u.email)[0].toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium truncate">{u.full_name || '—'}</p>
                          <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                );
              })()}
            </div>
            {guests.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-1">
                {guests.map(email => {
                  const u = allUsers.find(u => u.email === email);
                  return (
                    <span key={email} className="flex items-center gap-1 bg-indigo-50 text-indigo-700 text-xs px-2 py-1 rounded-full border border-indigo-200">
                      {u?.full_name || email}
                      <button onClick={() => setGuests(g => g.filter(e => e !== email))} className="hover:text-red-500 ml-0.5">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              {guests.length === 0 ? 'Clique no campo para ver sugestões.' : `${guests.length} convidado(s) receberão e-mail.`}
            </p>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)} disabled={loading}>
              Cancelar
            </Button>
            <Button className="flex-1 bg-indigo-600 hover:bg-indigo-700" onClick={handleSubmit} disabled={!isValid || loading}>
              {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Salvando...</> : 'Confirmar Reserva'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}