import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import StatCard from '@/components/dashboard/StatCard';
import TicketCard from '@/components/tickets/TicketCard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { activeStatuses, closedStatuses } from '@/lib/ticketUtils';
import { listAllEntityRecords } from '@/lib/reportUtils';
import { hoursBetween } from '@/lib/timeService';
import { Inbox, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import useTicketRealtime from '@/hooks/useTicketRealtime';

export default function TechPanel() {
  const { user } = useOutletContext();
  const [tab, setTab] = useState('fila');
  useTicketRealtime();

  const { data: allTickets = [] } = useQuery({
    queryKey: ['tech-tickets'],
    queryFn: () => listAllEntityRecords(base44.entities.Ticket),
  });

  const isStale = (t) => activeStatuses.includes(t.status) && hoursBetween(t.updated_date || t.created_date) >= 24;

  const queue = allTickets.filter(t => t.status === 'aberto');
  const myTickets = allTickets.filter(t => t.technician_id === user?.id || t.technician_name === user?.full_name);
  const myActive = myTickets.filter(t => activeStatuses.includes(t.status));
  const myResolved = myTickets.filter(t => t.status === 'resolvido' || (closedStatuses.includes(t.status) && t.status !== 'cancelado'));
  const staleCount = allTickets.filter(isStale).length;

  return (
    <div className="p-4 lg:p-8 max-w-5xl mx-auto space-y-6">
      <h1 className="text-xl font-bold">Painel do Técnico</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard title="Fila de Espera" value={queue.length} icon={Inbox} color="bg-blue-500" subtitle="aguardando técnico" to="/chamados?status=aberto" />
        <StatCard title="Meus Ativos" value={myActive.length} icon={Clock} color="bg-purple-500" subtitle="chamados em andamento" to="/chamados" />
        <StatCard title="Resolvidos" value={myResolved.length} icon={CheckCircle2} color="bg-green-500" subtitle="resolvidos ou encerrados" to="/chamados?status=resolvido" />
        <StatCard title="Críticos na Fila" value={queue.filter(t => t.priority === 'critica').length} icon={AlertTriangle} color="bg-red-500" subtitle="aguardando atendimento" to="/chamados?priority=critica" />
        {staleCount > 0 && (
          <div className="col-span-2 lg:col-span-4 flex items-center gap-2 bg-amber-50 border border-amber-300 text-amber-800 rounded-lg px-4 py-2.5 text-sm font-medium">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            {staleCount} chamado{staleCount > 1 ? 's' : ''} sem atualização há mais de 24 horas
          </div>
        )}
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="fila">Fila de Chamados ({queue.length})</TabsTrigger>
          <TabsTrigger value="meus">Meus Chamados ({myActive.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="fila" className="space-y-3 mt-4">
          {queue.length === 0 ? (
            <p className="text-center text-muted-foreground py-8 text-sm">Nenhum chamado na fila</p>
          ) : (
            queue.map(t => <TicketCard key={t.id} ticket={t} />)
          )}
        </TabsContent>
        <TabsContent value="meus" className="space-y-3 mt-4">
          {myActive.length === 0 ? (
            <p className="text-center text-muted-foreground py-8 text-sm">Nenhum chamado atribuído a você</p>
          ) : (
            myActive.map(t => <TicketCard key={t.id} ticket={t} />)
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}