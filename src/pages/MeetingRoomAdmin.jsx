import React, { useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { format, parseISO, startOfWeek, endOfWeek, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { CalendarDays, Users, Clock, BarChart3, Download, Search, Filter, TrendingUp, CheckCircle2, XCircle, Timer } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import MeetingDetailDialog from '@/components/meeting/MeetingDetailDialog';
import jsPDF from 'jspdf';

const STATUS_LABELS = { agendado: 'Agendado', cancelado: 'Cancelado', finalizado: 'Finalizado' };
const STATUS_COLORS = { agendado: 'bg-green-100 text-green-700', cancelado: 'bg-red-100 text-red-700', finalizado: 'bg-gray-100 text-gray-600' };
const CHART_COLORS = ['#4f46e5', '#ef4444', '#6b7280'];

export default function MeetingRoomAdmin() {
  const { user } = useOutletContext();
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterSector, setFilterSector] = useState('all');
  const [filterUser, setFilterUser] = useState('all');
  const [filterPeriod, setFilterPeriod] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedBooking, setSelectedBooking] = useState(null);

  const { data: bookings = [], refetch } = useQuery({
    queryKey: ['meeting-rooms-admin'],
    queryFn: () => base44.entities.MeetingRoom.list('-date', 500),
    refetchInterval: 30000,
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users-admin'],
    queryFn: () => base44.entities.User.list('full_name', 500),
  });

  const sectors = [...new Set(bookings.map(b => b.sector).filter(Boolean))].sort();
  const requesters = [...new Set(bookings.map(b => b.requester_name).filter(Boolean))].sort();

  // Period filter
  const now = new Date();
  const filteredByPeriod = useMemo(() => {
    if (filterPeriod === 'today') return bookings.filter(b => b.date === format(now, 'yyyy-MM-dd'));
    if (filterPeriod === 'week') return bookings.filter(b => {
      const d = parseISO(b.date);
      return isWithinInterval(d, { start: startOfWeek(now, { locale: ptBR }), end: endOfWeek(now, { locale: ptBR }) });
    });
    if (filterPeriod === 'month') return bookings.filter(b => {
      const d = parseISO(b.date);
      return isWithinInterval(d, { start: startOfMonth(now), end: endOfMonth(now) });
    });
    if (filterPeriod === 'custom' && dateFrom && dateTo) {
      return bookings.filter(b => b.date >= dateFrom && b.date <= dateTo);
    }
    return bookings;
  }, [bookings, filterPeriod, dateFrom, dateTo]);

  const filtered = useMemo(() => filteredByPeriod.filter(b => {
    if (filterStatus !== 'all' && b.status !== filterStatus) return false;
    if (filterSector !== 'all' && b.sector !== filterSector) return false;
    if (filterUser !== 'all' && b.requester_name !== filterUser) return false;
    if (search) {
      const q = search.toLowerCase();
      return b.title?.toLowerCase().includes(q) || b.requester_name?.toLowerCase().includes(q) || b.sector?.toLowerCase().includes(q);
    }
    return true;
  }), [filteredByPeriod, filterStatus, filterSector, filterUser, search]);

  // Stats
  const total = filtered.length;
  const agendados = filtered.filter(b => b.status === 'agendado').length;
  const cancelados = filtered.filter(b => b.status === 'cancelado').length;
  const finalizados = filtered.filter(b => b.status === 'finalizado').length;

  // Chart data — bookings per day (last 14 days)
  const chartData = useMemo(() => {
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const ds = format(d, 'yyyy-MM-dd');
      days.push({
        day: format(d, 'dd/MM'),
        total: bookings.filter(b => b.date === ds).length,
      });
    }
    return days;
  }, [bookings]);

  const pieData = [
    { name: 'Agendado', value: agendados },
    { name: 'Cancelado', value: cancelados },
    { name: 'Finalizado', value: finalizados },
  ].filter(d => d.value > 0);

  // Export PDF
  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Relatório — Sala de Reunião NORTEFILM', 15, 20);
    doc.setFontSize(10);
    doc.text(`Gerado em: ${format(now, "dd/MM/yyyy HH:mm")}`, 15, 28);
    doc.text(`Total: ${total} | Agendados: ${agendados} | Cancelados: ${cancelados} | Finalizados: ${finalizados}`, 15, 35);
    let y = 50;
    doc.setFontSize(9);
    filtered.forEach((b, i) => {
      if (y > 270) { doc.addPage(); y = 20; }
      doc.text(`${i + 1}. [${b.status.toUpperCase()}] ${b.title} — ${b.date} ${b.start_time}-${b.end_time} | ${b.requester_name} (${b.sector})`, 15, y);
      y += 7;
    });
    doc.save(`reservas_sala_${format(now, 'yyyyMMdd')}.pdf`);
  };

  // Export CSV
  const exportCSV = () => {
    const headers = ['Status', 'Título', 'Data', 'Início', 'Fim', 'Solicitante', 'Setor', 'Participantes', 'Observações'];
    const rows = filtered.map(b => [b.status, b.title, b.date, b.start_time, b.end_time, b.requester_name, b.sector, b.participants_count, b.observations || '']);
    const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `reservas_sala_${format(now, 'yyyyMMdd')}.csv`; a.click();
  };

  return (
    <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-indigo-600" />
            Painel Administrativo — Sala de Reunião
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Visualize, gerencie e exporte todas as reservas</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportCSV}>
            <Download className="w-4 h-4 mr-2" />Excel
          </Button>
          <Button variant="outline" size="sm" onClick={exportPDF}>
            <Download className="w-4 h-4 mr-2" />PDF
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total', value: total, icon: CalendarDays, color: 'text-indigo-600', bg: 'bg-indigo-50' },
          { label: 'Agendados', value: agendados, icon: Timer, color: 'text-green-600', bg: 'bg-green-50' },
          { label: 'Cancelados', value: cancelados, icon: XCircle, color: 'text-red-600', bg: 'bg-red-50' },
          { label: 'Finalizados', value: finalizados, icon: CheckCircle2, color: 'text-gray-600', bg: 'bg-gray-50' },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <Card key={label}>
            <CardContent className="p-4 flex items-center gap-4">
              <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center`}>
                <Icon className={`w-5 h-5 ${color}`} />
              </div>
              <div>
                <p className="text-2xl font-bold">{value}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-indigo-500" /> Reservas — Últimos 14 dias
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="day" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="total" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Distribuição por Status</CardTitle>
          </CardHeader>
          <CardContent>
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={65} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={10}>
                    {pieData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-44 flex items-center justify-center text-muted-foreground text-sm">Sem dados</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-48">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Buscar por título, solicitante..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <Select value={filterPeriod} onValueChange={setFilterPeriod}>
              <SelectTrigger className="w-36"><SelectValue placeholder="Período" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="today">Hoje</SelectItem>
                <SelectItem value="week">Esta semana</SelectItem>
                <SelectItem value="month">Este mês</SelectItem>
                <SelectItem value="custom">Personalizado</SelectItem>
              </SelectContent>
            </Select>
            {filterPeriod === 'custom' && (
              <>
                <Input type="date" className="w-36" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
                <Input type="date" className="w-36" value={dateTo} onChange={e => setDateTo(e.target.value)} />
              </>
            )}
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-36"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos status</SelectItem>
                <SelectItem value="agendado">Agendado</SelectItem>
                <SelectItem value="cancelado">Cancelado</SelectItem>
                <SelectItem value="finalizado">Finalizado</SelectItem>
              </SelectContent>
            </Select>
            {sectors.length > 0 && (
              <Select value={filterSector} onValueChange={setFilterSector}>
                <SelectTrigger className="w-36"><SelectValue placeholder="Setor" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos setores</SelectItem>
                  {sectors.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            {requesters.length > 0 && (
              <Select value={filterUser} onValueChange={setFilterUser}>
                <SelectTrigger className="w-40"><SelectValue placeholder="Usuário" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos usuários</SelectItem>
                  {requesters.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/30">
                <tr>
                  {['Status', 'Título', 'Data', 'Horário', 'Solicitante', 'Setor', 'Participantes', 'Ações'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={8} className="text-center py-12 text-muted-foreground">Nenhuma reserva encontrada</td></tr>
                ) : (
                  filtered.map(b => (
                    <tr key={b.id} className="border-b hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3">
                        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${STATUS_COLORS[b.status] || ''}`}>
                          {STATUS_LABELS[b.status] || b.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium max-w-40">
                        <p className="truncate">{b.title}</p>
                        {b.description && <p className="text-xs text-muted-foreground truncate">{b.description}</p>}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                        {b.date ? format(parseISO(b.date), 'dd/MM/yyyy') : '—'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{b.start_time} – {b.end_time}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{b.requester_name}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{b.sector}</td>
                      <td className="px-4 py-3 text-center">{b.participants_count}</td>
                      <td className="px-4 py-3">
                        <Button variant="ghost" size="sm" className="text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50" onClick={() => setSelectedBooking(b)}>
                          Ver
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t text-xs text-muted-foreground">
            {filtered.length} reserva(s) encontrada(s)
          </div>
        </CardContent>
      </Card>

      {selectedBooking && (
        <MeetingDetailDialog
          open={!!selectedBooking}
          onOpenChange={v => !v && setSelectedBooking(null)}
          booking={selectedBooking}
          user={user}
          onSuccess={() => { refetch(); setSelectedBooking(null); }}
        />
      )}
    </div>
  );
}