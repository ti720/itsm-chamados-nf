import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import {
  format, parseISO, isToday, startOfMonth, endOfMonth,
  eachDayOfInterval, getDay, addMonths, subMonths, isBefore, startOfDay
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CalendarDays, Plus, ChevronLeft, ChevronRight, Clock, Users, List, LayoutGrid, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import MeetingBookingDialog from '@/components/meeting/MeetingBookingDialog';
import MeetingDetailDialog from '@/components/meeting/MeetingDetailDialog';
import RoomStatusIndicator from '@/components/meeting/RoomStatusIndicator';

// Determina o status visual/real de uma reserva com base no horário atual
function computeStatus(booking) {
  const now = new Date();
  const todayStr = format(now, 'yyyy-MM-dd');
  const currentTime = format(now, 'HH:mm');
  if (booking.status === 'cancelado' || booking.status === 'finalizado') return booking.status;
  if (booking.date === todayStr && booking.start_time <= currentTime && booking.end_time > currentTime) return 'em_andamento';
  if (booking.date < todayStr || (booking.date === todayStr && booking.end_time <= currentTime)) return 'finalizado';
  return 'agendado';
}

const STATUS_CONFIG = {
  agendado:     { label: 'Agendado',     bg: 'bg-green-100',  text: 'text-green-700',  dot: 'bg-green-500',  border: 'border-green-200',  calBg: 'bg-green-50',  calBorder: 'border-green-300'  },
  em_andamento: { label: 'Em andamento', bg: 'bg-yellow-100', text: 'text-yellow-700', dot: 'bg-yellow-500', border: 'border-yellow-200', calBg: 'bg-yellow-50', calBorder: 'border-yellow-300' },
  cancelado:    { label: 'Cancelado',    bg: 'bg-red-100',    text: 'text-red-700',    dot: 'bg-red-500',    border: 'border-red-200',    calBg: 'bg-red-50',    calBorder: 'border-red-200'    },
  finalizado:   { label: 'Finalizado',   bg: 'bg-gray-100',   text: 'text-gray-500',   dot: 'bg-gray-400',   border: 'border-gray-200',   calBg: 'bg-gray-50',   calBorder: 'border-gray-200'   },
};

function StatusBadge({ status }) {
  const s = STATUS_CONFIG[status] || STATUS_CONFIG.agendado;
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${s.bg} ${s.text} ${s.border}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export default function MeetingRoomPage() {
  const { user } = useOutletContext();
  const queryClient = useQueryClient();
  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [cloneTemplate, setCloneTemplate] = useState(null);
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [viewMode, setViewMode] = useState('calendar'); // 'calendar' | 'list'

  const { data: bookings = [], refetch } = useQuery({
    queryKey: ['meeting-rooms'],
    queryFn: () => base44.entities.MeetingRoom.list('-date', 500),
    refetchInterval: 30000,
  });

  // Enrich bookings with computed status
  const enriched = bookings.map(b => ({ ...b, computedStatus: computeStatus(b) }));
  const activeBookings = enriched.filter(b => b.status !== 'cancelado');

  const dayBookings = enriched
    .filter(b => b.date === selectedDate && b.status !== 'cancelado')
    .sort((a, b) => a.start_time.localeCompare(b.start_time));

  const monthStart = startOfMonth(calendarMonth);
  const monthEnd = endOfMonth(calendarMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startDow = getDay(monthStart);
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  // Map date -> statuses for calendar dots
  const dateStatusMap = {};
  activeBookings.forEach(b => {
    if (!dateStatusMap[b.date]) dateStatusMap[b.date] = new Set();
    dateStatusMap[b.date].add(b.computedStatus);
  });

  // Upcoming list (not cancelled, not past-finalizado, sorted by date+time)
  const upcomingList = [...enriched]
    .filter(b => b.status !== 'cancelado')
    .sort((a, b) => a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time));

  const handleSuccess = () => {
    refetch();
    setSelectedBooking(null);
  };

  return (
    <div className="p-4 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 to-indigo-800 text-white p-6 lg:p-8">
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-1 opacity-80">
            <CalendarDays className="w-4 h-4" />
            <span className="text-xs font-medium uppercase tracking-wide">Agendamento</span>
          </div>
          <h1 className="text-xl lg:text-2xl font-bold mb-1">Sala de Reunião</h1>
          <p className="text-sm opacity-75 mb-4">Reserve a sala e notifique os participantes automaticamente.</p>
          <div className="flex flex-wrap gap-3 items-center">
            <Button
              onClick={() => setBookingOpen(true)}
              className="bg-white text-indigo-700 hover:bg-white/90 font-bold shadow-lg"
            >
              <Plus className="w-4 h-4 mr-2" />
              Nova Reserva
            </Button>
            <RoomStatusIndicator bookings={enriched} />
          </div>
        </div>
        {/* Legend */}
        <div className="relative z-10 mt-5 flex flex-wrap gap-3">
          {Object.entries(STATUS_CONFIG).map(([k, v]) => (
            <span key={k} className="flex items-center gap-1.5 text-xs text-white/70">
              <span className={`w-2 h-2 rounded-full ${v.dot}`} />
              {v.label}
            </span>
          ))}
        </div>
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-white/5 rounded-full" />
        <div className="absolute -right-4 -top-8 w-32 h-32 bg-white/5 rounded-full" />
      </div>

      {/* View Toggle */}
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-lg">Agenda</h2>
        <div className="flex items-center gap-1 border rounded-lg p-1 bg-muted/30">
          <Button
            variant={viewMode === 'calendar' ? 'secondary' : 'ghost'}
            size="sm"
            className="h-7 px-3"
            onClick={() => setViewMode('calendar')}
          >
            <LayoutGrid className="w-3.5 h-3.5 mr-1" /> Calendário
          </Button>
          <Button
            variant={viewMode === 'list' ? 'secondary' : 'ghost'}
            size="sm"
            className="h-7 px-3"
            onClick={() => setViewMode('list')}
          >
            <List className="w-3.5 h-3.5 mr-1" /> Lista
          </Button>
        </div>
      </div>

      {viewMode === 'calendar' ? (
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
                <div className="grid grid-cols-7 mb-2">
                  {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => (
                    <div key={d} className="text-center text-xs font-medium text-muted-foreground py-1">{d}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {Array.from({ length: startDow }).map((_, i) => <div key={`empty-${i}`} />)}
                  {days.map(day => {
                    const dayStr = format(day, 'yyyy-MM-dd');
                    const statuses = dateStatusMap[dayStr];
                    const isSelected = dayStr === selectedDate;
                    const isCurrentDay = dayStr === todayStr;
                    const isPast = isBefore(startOfDay(day), startOfDay(new Date())) && !isToday(day);
                    // Dominant status color for day background
                    let dayDotColor = 'bg-indigo-400';
                    if (statuses) {
                      if (statuses.has('em_andamento')) dayDotColor = 'bg-yellow-500';
                      else if (statuses.has('agendado')) dayDotColor = 'bg-green-500';
                      else if (statuses.has('finalizado')) dayDotColor = 'bg-gray-400';
                    }
                    return (
                      <button
                        key={dayStr}
                        onClick={() => setSelectedDate(dayStr)}
                        className={[
                          'relative h-10 w-full rounded-lg text-sm font-medium transition-all',
                          isSelected ? 'bg-indigo-600 text-white shadow' : '',
                          !isSelected && isCurrentDay ? 'border-2 border-indigo-400 text-indigo-700 font-bold' : '',
                          !isSelected && !isCurrentDay && isPast ? 'text-muted-foreground/40' : '',
                          !isSelected && !isCurrentDay && !isPast ? 'hover:bg-muted text-foreground' : '',
                        ].join(' ')}
                      >
                        {format(day, 'd')}
                        {statuses && statuses.size > 0 && (
                          <span className={`absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white' : dayDotColor}`} />
                        )}
                      </button>
                    );
                  })}
                </div>
                {/* Color legend */}
                <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted-foreground border-t pt-3">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500" /> Agendado</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-yellow-500" /> Em andamento</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-gray-400" /> Finalizado</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full border-2 border-indigo-400 bg-transparent" /> Hoje</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Day panel */}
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
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-4"
                      onClick={() => setBookingOpen(true)}
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" /> Reservar este dia
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {dayBookings.map(booking => {
                      const s = STATUS_CONFIG[booking.computedStatus] || STATUS_CONFIG.agendado;
                      return (
                        <div
                          key={booking.id}
                          onClick={() => setSelectedBooking(booking)}
                          className={`p-3 rounded-xl border cursor-pointer transition-all hover:shadow-sm ${s.calBg} ${s.calBorder}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold line-clamp-1">{booking.title}</p>
                            <div className="flex items-center gap-1 flex-shrink-0">
                              <StatusBadge status={booking.computedStatus} />
                              <button
                                type="button"
                                title="Clonar para outro horário"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCloneTemplate(booking);
                                  setBookingOpen(true);
                                }}
                                className="p-1 rounded-md text-muted-foreground hover:bg-white/80 hover:text-indigo-600 transition-colors"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{booking.start_time} – {booking.end_time}</span>
                            <span className="flex items-center gap-1"><Users className="w-3 h-3" />{booking.participants_count}</span>
                          </div>
                          <p className="text-xs text-muted-foreground/70 mt-1 truncate">{booking.requester_name} · {booking.sector}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        /* List view */
        <div>
          {upcomingList.length === 0 ? (
            <Card className="p-8 text-center">
              <CalendarDays className="w-10 h-10 text-muted-foreground/30 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Nenhum agendamento encontrado</p>
            </Card>
          ) : (
            <div className="space-y-2">
              {upcomingList.map(booking => {
                const s = STATUS_CONFIG[booking.computedStatus] || STATUS_CONFIG.agendado;
                return (
                  <div
                    key={booking.id}
                    onClick={() => setSelectedBooking(booking)}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4 rounded-xl border bg-card hover:bg-muted/40 cursor-pointer transition-all"
                  >
                    <div className="flex items-start gap-3">
                      <div className={`flex-shrink-0 w-10 h-10 rounded-lg flex flex-col items-center justify-center text-[10px] font-bold leading-tight border ${s.calBg} ${s.calBorder} ${s.text}`}>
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
                    <StatusBadge status={booking.computedStatus} />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Dialogs */}
      <MeetingBookingDialog
        open={bookingOpen}
        onOpenChange={(v) => { setBookingOpen(v); if (!v) setCloneTemplate(null); }}
        user={user}
        existingBookings={activeBookings}
        onSuccess={handleSuccess}
        defaultDate={selectedDate}
        template={cloneTemplate}
      />
      {selectedBooking && (
        <MeetingDetailDialog
          open={!!selectedBooking}
          onOpenChange={(v) => !v && setSelectedBooking(null)}
          booking={selectedBooking}
          user={user}
          existingBookings={activeBookings}
          onSuccess={handleSuccess}
        />
      )}
    </div>
  );
}