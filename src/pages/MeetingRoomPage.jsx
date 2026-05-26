import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { format, parseISO, isToday, isFuture, startOfMonth, endOfMonth, eachDayOfInterval, getDay, addMonths, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CalendarDays, Plus, ChevronLeft, ChevronRight, Clock, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import MeetingBookingDialog from '@/components/meeting/MeetingBookingDialog';
import MeetingDetailDialog from '@/components/meeting/MeetingDetailDialog';
import RoomStatusIndicator from '@/components/meeting/RoomStatusIndicator';

export default function MeetingRoomPage() {
  const { user } = useOutletContext();
  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  const { data: bookings = [], refetch } = useQuery({
    queryKey: ['meeting-rooms'],
    queryFn: () => base44.entities.MeetingRoom.list('-date', 200),
    refetchInterval: 30000,
  });

  const activeBookings = bookings.filter(b => b.status !== 'cancelado');

  // Bookings for selected date
  const dayBookings = activeBookings
    .filter(b => b.date === selectedDate)
    .sort((a, b) => a.start_time.localeCompare(b.start_time));

  // Calendar days for current month view
  const monthStart = startOfMonth(calendarMonth);
  const monthEnd = endOfMonth(calendarMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startDow = getDay(monthStart); // 0=Sun

  const bookedDates = new Set(activeBookings.map(b => b.date));
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  return (
    <div className="p-4 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 to-indigo-800 text-white p-6 lg:p-8">
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-1 opacity-80">
            <CalendarDays className="w-4 h-4" />
            <span className="text-xs font-medium">AGENDAMENTO</span>
          </div>
          <h1 className="text-xl lg:text-2xl font-bold mb-1">Sala de Reunião</h1>
          <p className="text-sm opacity-75 mb-4">Reserve a sala e notifique todos automaticamente.</p>
          <div className="flex flex-wrap gap-3 items-center">
            <Button
              onClick={() => setBookingOpen(true)}
              className="bg-white text-indigo-700 hover:bg-white/90 font-bold shadow-lg"
            >
              <Plus className="w-4 h-4 mr-2" />
              Agendar Sala de Reunião
            </Button>
            <RoomStatusIndicator bookings={activeBookings} />
          </div>
        </div>
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-white/5 rounded-full" />
        <div className="absolute -right-4 -top-8 w-32 h-32 bg-white/5 rounded-full" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">
                  {format(calendarMonth, 'MMMM yyyy', { locale: ptBR }).replace(/^\w/, c => c.toUpperCase())}
                </CardTitle>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setCalendarMonth(subMonths(calendarMonth, 1))}>
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setCalendarMonth(addMonths(calendarMonth, 1))}>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {/* Day labels */}
              <div className="grid grid-cols-7 mb-2">
                {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => (
                  <div key={d} className="text-center text-xs font-medium text-muted-foreground py-1">{d}</div>
                ))}
              </div>
              {/* Days grid */}
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: startDow }).map((_, i) => <div key={`empty-${i}`} />)}
                {days.map(day => {
                  const dayStr = format(day, 'yyyy-MM-dd');
                  const hasBooking = bookedDates.has(dayStr);
                  const isSelected = dayStr === selectedDate;
                  const isCurrentDay = dayStr === todayStr;
                  const isPast = !isFuture(day) && !isToday(day);
                  return (
                    <button
                      key={dayStr}
                      onClick={() => setSelectedDate(dayStr)}
                      className={[
                        'relative h-9 w-full rounded-lg text-sm font-medium transition-all',
                        isSelected ? 'bg-indigo-600 text-white shadow' : '',
                        !isSelected && isCurrentDay ? 'border-2 border-indigo-400 text-indigo-700' : '',
                        !isSelected && !isCurrentDay && isPast ? 'text-muted-foreground/40' : '',
                        !isSelected && !isCurrentDay && !isPast ? 'hover:bg-muted text-foreground' : '',
                      ].join(' ')}
                    >
                      {format(day, 'd')}
                      {hasBooking && !isSelected && (
                        <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-indigo-400" />
                      )}
                      {hasBooking && isSelected && (
                        <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-white" />
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-indigo-400 inline-block" /> Com reservas</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full border-2 border-indigo-400 inline-block" /> Hoje</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Day bookings */}
        <div>
          <Card className="h-full">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-muted-foreground font-medium">
                {format(parseISO(selectedDate), "EEEE, dd 'de' MMMM", { locale: ptBR }).replace(/^\w/, c => c.toUpperCase())}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {dayBookings.length === 0 ? (
                <div className="text-center py-8">
                  <CalendarDays className="w-10 h-10 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">Nenhuma reserva</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Sala disponível o dia todo</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {dayBookings.map(booking => (
                    <div
                      key={booking.id}
                      onClick={() => setSelectedBooking(booking)}
                      className="p-3 rounded-xl border border-indigo-100 bg-indigo-50 hover:bg-indigo-100 cursor-pointer transition-all"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-indigo-900 line-clamp-1">{booking.title}</p>
                        <StatusBadgeMini status={booking.status} />
                      </div>
                      <div className="flex items-center gap-3 mt-1.5 text-xs text-indigo-700">
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{booking.start_time} – {booking.end_time}</span>
                        <span className="flex items-center gap-1"><Users className="w-3 h-3" />{booking.participants_count}</span>
                      </div>
                      <p className="text-xs text-indigo-600/70 mt-1 truncate">{booking.requester_name} · {booking.sector}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* All upcoming bookings — visible to everyone */}
      <div>
        <h2 className="font-semibold text-lg mb-3">Todos os Agendamentos</h2>
        {activeBookings.length === 0 ? (
          <Card className="p-8 text-center">
            <CalendarDays className="w-10 h-10 text-muted-foreground/30 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Nenhum agendamento ativo</p>
          </Card>
        ) : (
          <div className="space-y-2">
            {[...activeBookings]
              .sort((a, b) => a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time))
              .map(booking => (
                <div
                  key={booking.id}
                  onClick={() => setSelectedBooking(booking)}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4 rounded-xl border bg-card hover:bg-muted/40 cursor-pointer transition-all"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-indigo-50 flex flex-col items-center justify-center text-indigo-700 text-[10px] font-bold leading-tight">
                      <span>{format(parseISO(booking.date), 'dd')}</span>
                      <span>{format(parseISO(booking.date), 'MMM', { locale: ptBR }).toUpperCase()}</span>
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{booking.title}</p>
                      <p className="text-xs text-muted-foreground">{booking.requester_name} · {booking.sector}</p>
                      <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{booking.start_time} – {booking.end_time}</span>
                        <span className="flex items-center gap-1"><Users className="w-3 h-3" />{booking.participants_count} participantes</span>
                      </div>
                    </div>
                  </div>
                  <StatusBadgeMini status={booking.status} />
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Dialogs */}
      <MeetingBookingDialog
        open={bookingOpen}
        onOpenChange={setBookingOpen}
        user={user}
        existingBookings={activeBookings}
        onSuccess={refetch}
      />
      {selectedBooking && (
        <MeetingDetailDialog
          open={!!selectedBooking}
          onOpenChange={(v) => !v && setSelectedBooking(null)}
          booking={selectedBooking}
          user={user}
          onSuccess={() => { refetch(); setSelectedBooking(null); }}
        />
      )}
    </div>
  );
}

function StatusBadgeMini({ status }) {
  const map = {
    agendado: 'bg-green-100 text-green-700',
    cancelado: 'bg-red-100 text-red-700',
    finalizado: 'bg-gray-100 text-gray-600',
  };
  const labels = { agendado: 'Agendado', cancelado: 'Cancelado', finalizado: 'Finalizado' };
  return (
    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${map[status] || ''}`}>
      {labels[status] || status}
    </span>
  );
}