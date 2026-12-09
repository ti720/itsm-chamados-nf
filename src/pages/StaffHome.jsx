import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import StatCard from '@/components/dashboard/StatCard';
import TicketCard from '@/components/tickets/TicketCard';
import { PlusCircle, List, Clock, CheckCircle2, AlertTriangle, Headphones, Monitor, BarChart3, CalendarDays, DoorOpen } from 'lucide-react';
import { activeStatuses, closedStatuses } from '@/lib/ticketUtils';
import FleetQuickAccess from '@/components/fleet/FleetQuickAccess';

export default function StaffHome({ user }) {
  const role = user?.role;

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['staff-home-tickets', role],
    queryFn: () => base44.entities.Ticket.list('-created_date', 50),
    enabled: !!user,
  });

  const open = tickets.filter(t => t.status === 'aberto').length;
  const inProgress = tickets.filter(t => t.status === 'em_atendimento').length;
  const resolved = tickets.filter(t => ['resolvido', 'encerrado', 'encerrado_usuario', 'encerrado_tecnico'].includes(t.status)).length;
  const critical = tickets.filter(t => t.priority === 'critica' && activeStatuses.includes(t.status)).length;
  const recentTickets = tickets.filter(t => !closedStatuses.includes(t.status)).slice(0, 5);

  const isManager = role === 'manager';

  return (
    <div className="p-4 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Welcome */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground p-6 lg:p-8">
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-1">
            <Headphones className="w-5 h-5" />
            <span className="text-sm font-medium opacity-80">ITSM - NorteFilm Indústrias</span>
          </div>
          <h1 className="text-xl lg:text-2xl font-bold mb-2">
            Olá, {user?.full_name?.split(' ')[0] || 'Usuário'}!
          </h1>
          <p className="text-sm opacity-80 max-w-md mb-4">
            {isManager ? 'Visão gerencial completa — monitore equipe, SLA e indicadores.' : 'Gerencie sua fila de atendimentos e acompanhe os chamados.'}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/painel-tecnico">
              <Button className="bg-white text-primary hover:bg-white/90 font-semibold text-sm">
                <Monitor className="w-4 h-4 mr-2" />
                Painel Técnico
              </Button>
            </Link>
            {isManager && (
              <Link to="/dashboard">
                <Button variant="outline" className="border-white/30 text-white hover:bg-white/10 text-sm">
                  <BarChart3 className="w-4 h-4 mr-2" />
                  Dashboard
                </Button>
              </Link>
            )}
            <Link to="/chamados">
              <Button variant="outline" className="border-white/30 text-white hover:bg-white/10 text-sm">
                <List className="w-4 h-4 mr-2" />
                Chamados
              </Button>
            </Link>
            <Link to="/sala-reuniao">
              <Button className="bg-white/10 border border-white/30 text-white hover:bg-white/20 text-sm font-bold">
                <CalendarDays className="w-4 h-4 mr-2" />
                Agendar Sala de Reunião
              </Button>
            </Link>
            <Link to="/pedido-saida">
              <Button className="bg-amber-500 border border-amber-300 text-white hover:bg-amber-600 text-sm font-bold">
                <DoorOpen className="w-4 h-4 mr-2" />
                Pedido de Saída
              </Button>
            </Link>
            <FleetQuickAccess variant="inline" />
          </div>
        </div>
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-white/5 rounded-full" />
        <div className="absolute -right-4 -top-8 w-32 h-32 bg-white/5 rounded-full" />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard title="Abertos" value={open} icon={Clock} color="bg-blue-500" to="/chamados?status=aberto" />
        <StatCard title="Em Atendimento" value={inProgress} icon={Headphones} color="bg-purple-500" to="/chamados?status=em_atendimento" />
        <StatCard title="Resolvidos" value={resolved} icon={CheckCircle2} color="bg-green-500" to="/chamados?status=resolvido" />
        <StatCard title="Críticos" value={critical} icon={AlertTriangle} color="bg-red-500" to="/chamados?priority=critica" />
      </div>

      {/* Recent tickets */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-lg">Chamados Recentes</h2>
          <Link to="/chamados">
            <Button variant="ghost" size="sm" className="text-sm">Ver todos</Button>
          </Link>
        </div>
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : recentTickets.length === 0 ? (
          <Card className="p-8 text-center">
            <Headphones className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
            <p className="text-muted-foreground text-sm">Nenhum chamado encontrado</p>
          </Card>
        ) : (
          <div className="space-y-3">
            {recentTickets.map(ticket => (
              <TicketCard key={ticket.id} ticket={ticket} />
            ))}
          </div>
        )}
      </div>

      {/* Créditos do desenvolvedor */}
      <div className="text-center py-6">
        <p className="text-xl font-extrabold text-primary tracking-wide">🚀 <span className="text-xs font-normal text-muted-foreground">Desenvolvido por</span> Daniel Sátiro</p>
      </div>
    </div>
  );
}