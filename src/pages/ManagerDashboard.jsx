import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import StatCard from '@/components/dashboard/StatCard';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { categoryLabels, statusLabels, priorityLabels } from '@/lib/ticketUtils';
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { TicketCheck, Clock, AlertTriangle, Users, Star, Headphones, CheckCircle2, Timer } from 'lucide-react';
import { hoursBetween } from '@/lib/timeService';
import useTicketRealtime from '@/hooks/useTicketRealtime';

const COLORS = ['#1e40af', '#7c3aed', '#059669', '#d97706', '#dc2626', '#0891b2', '#6366f1', '#ec4899'];

export default function ManagerDashboard() {
  useTicketRealtime();
  const { data: tickets = [] } = useQuery({
    queryKey: ['all-tickets-dash'],
    queryFn: () => base44.entities.Ticket.list('-created_date', 500),
  });
  const { data: ratings = [] } = useQuery({
    queryKey: ['all-ratings'],
    queryFn: () => base44.entities.TicketRating.list('-created_date', 500),
  });

  const total = tickets.length;
  const open = tickets.filter(t => t.status === 'aberto').length;
  const inProgress = tickets.filter(t => t.status === 'em_atendimento').length;
  const closed = tickets.filter(t => t.status === 'encerrado').length;
  const critical = tickets.filter(t => t.priority === 'critica' && t.status !== 'encerrado').length;
  const avgRating = ratings.length > 0 ? (ratings.reduce((a, r) => a + (r.rating || 0), 0) / ratings.length).toFixed(1) : '—';

  // Avg resolution time
  const resolvedTickets = tickets.filter(t => t.resolved_at && t.created_date);
  const avgTime = resolvedTickets.length > 0
    ? Math.round(resolvedTickets.reduce((a, t) => a + hoursBetween(t.created_date, t.resolved_at), 0) / resolvedTickets.length)
    : '—';

  // Category breakdown
  const categoryData = Object.entries(categoryLabels).map(([k, label]) => ({
    name: label,
    value: tickets.filter(t => t.category === k).length,
  })).filter(d => d.value > 0);

  // Sector breakdown
  const sectorMap = {};
  tickets.forEach(t => {
    const s = t.sector || 'Não informado';
    sectorMap[s] = (sectorMap[s] || 0) + 1;
  });
  const sectorData = Object.entries(sectorMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8);

  // Technician ranking
  const techMap = {};
  tickets.filter(t => t.technician_name).forEach(t => {
    techMap[t.technician_name] = (techMap[t.technician_name] || 0) + 1;
  });
  const techData = Object.entries(techMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

  return (
    <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6">
      <h1 className="text-xl font-bold">Dashboard Gerencial</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard title="Total" value={total} icon={TicketCheck} color="bg-primary" to="/chamados" />
        <StatCard title="Abertos" value={open} icon={Clock} color="bg-blue-500" to="/chamados?status=aberto" />
        <StatCard title="Em Atendimento" value={inProgress} icon={Headphones} color="bg-purple-500" to="/chamados?status=em_atendimento" />
        <StatCard title="Encerrados" value={closed} icon={CheckCircle2} color="bg-green-500" to="/chamados?status=encerrado" />
        <StatCard title="Críticos" value={critical} icon={AlertTriangle} color="bg-red-500" to="/chamados?priority=critica" />
        <StatCard title="Tempo Médio (h)" value={avgTime} icon={Timer} color="bg-orange-500" to="/relatorios-gerenciais" />
        <StatCard title="Satisfação" value={avgRating} icon={Star} color="bg-yellow-500" subtitle={`${ratings.length} avaliações`} to="/relatorios-gerenciais" />
        <StatCard title="Técnicos Ativos" value={techData.length} icon={Users} color="bg-indigo-500" to="/usuarios" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* By Category */}
        <Card>
          <CardHeader><CardTitle className="text-sm">Por Categoria</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={categoryData} cx="50%" cy="50%" outerRadius={90} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                  {categoryData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* By Sector */}
        <Card>
          <CardHeader><CardTitle className="text-sm">Por Setor</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={sectorData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="value" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Tech ranking */}
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-sm">Ranking de Técnicos</CardTitle></CardHeader>
          <CardContent>
            {techData.length === 0 ? (
              <p className="text-center text-muted-foreground text-sm py-6">Nenhum dado disponível</p>
            ) : (
              <div className="space-y-3">
                {techData.map((tech, i) => (
                  <div key={tech.name} className="flex items-center gap-3">
                    <span className="text-sm font-bold text-muted-foreground w-6">{i + 1}.</span>
                    <div className="flex-1">
                      <div className="flex justify-between mb-1">
                        <span className="text-sm font-medium">{tech.name}</span>
                        <span className="text-sm text-muted-foreground">{tech.value} chamados</span>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all"
                          style={{ width: `${(tech.value / (techData[0]?.value || 1)) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}