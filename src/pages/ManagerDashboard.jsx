import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import StatCard from '@/components/dashboard/StatCard';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { buildReport, listAllEntityRecords } from '@/lib/reportUtils';
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { TicketCheck, Clock, AlertTriangle, Users, Star, Headphones, CheckCircle2, Timer } from 'lucide-react';
import useTicketRealtime from '@/hooks/useTicketRealtime';

const COLORS = ['#1e40af', '#7c3aed', '#059669', '#d97706', '#dc2626', '#0891b2', '#6366f1', '#ec4899'];

export default function ManagerDashboard() {
  useTicketRealtime();
  const { data: tickets = [] } = useQuery({
    queryKey: ['all-tickets-dash'],
    queryFn: () => listAllEntityRecords(base44.entities.Ticket),
  });
  const { data: ratings = [] } = useQuery({
    queryKey: ['all-ratings'],
    queryFn: () => listAllEntityRecords(base44.entities.TicketRating),
  });

  const report = buildReport(tickets, ratings);
  const total = report.total;
  const open = report.pending;
  const inProgress = report.inProgress;
  const closed = report.closed;
  const critical = report.critical;
  const avgRating = report.avgRating === null ? '—' : report.avgRating.toFixed(1);
  const avgTime = report.avgResolutionHours === null ? '—' : Math.round(report.avgResolutionHours);

  const categoryData = report.categoryRows.map(row => ({ name: row.label, value: row.count }));
  const sectorData = report.sectorRows.map(row => ({ name: row.label, value: row.count })).slice(0, 8);
  const techData = report.technicianRows.map(row => ({ name: row.label, value: row.count }));

  return (
    <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6">
      <h1 className="text-xl font-bold">Dashboard Gerencial</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard title="Total" value={total} icon={TicketCheck} color="bg-primary" subtitle="chamados registrados" to="/chamados" />
        <StatCard title="Abertos" value={open} icon={Clock} color="bg-blue-500" subtitle="aguardando atendimento" to="/chamados?status=aberto" />
        <StatCard title="Em andamento" value={inProgress} icon={Headphones} color="bg-purple-500" subtitle="em execução ou aguardando" to="/chamados" />
        <StatCard title="Encerrados" value={closed} icon={CheckCircle2} color="bg-green-500" subtitle="técnico ou solicitante" to="/chamados" />
        <StatCard title="Críticos" value={critical} icon={AlertTriangle} color="bg-red-500" subtitle="em status ativo" to="/chamados?priority=critica" />
        <StatCard title="Tempo Médio (h)" value={avgTime} icon={Timer} color="bg-orange-500" subtitle="com resolução registrada" to="/relatorios-gerenciais" />
        <StatCard title="Satisfação" value={avgRating} icon={Star} color="bg-yellow-500" subtitle={`${ratings.length} avaliações`} to="/relatorios-gerenciais" />
        <StatCard title="Técnicos com Chamados" value={techData.length} icon={Users} color="bg-indigo-500" subtitle="com registros atribuídos" to="/usuarios" />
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