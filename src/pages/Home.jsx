import React, { useState, useEffect } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import StatCard from '@/components/dashboard/StatCard';
import TicketCard from '@/components/tickets/TicketCard';
import { PlusCircle, List, Clock, CheckCircle2, AlertTriangle, Headphones } from 'lucide-react';

export default function Home() {
  const { user } = useOutletContext();

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['my-tickets'],
    queryFn: () => {
      if (user?.role === 'manager' || user?.role === 'technician') {
        return base44.entities.Ticket.list('-created_date', 50);
      }
      return base44.entities.Ticket.filter({ user_email: user?.email }, '-created_date', 50);
    },
    enabled: !!user,
  });

  const open = tickets.filter(t => t.status === 'aberto').length;
  const inProgress = tickets.filter(t => t.status === 'em_atendimento').length;
  const resolved = tickets.filter(t => t.status === 'resolvido' || t.status === 'encerrado').length;
  const critical = tickets.filter(t => t.priority === 'critica' && t.status !== 'encerrado').length;
  const recentTickets = tickets.slice(0, 5);

  return (
    <div className="p-4 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Welcome */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground p-6 lg:p-8">
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-1">
            <Headphones className="w-5 h-5" />
            <span className="text-sm font-medium opacity-80">Suporte TI NORTEFILM</span>
          </div>
          <h1 className="text-xl lg:text-2xl font-bold mb-2">
            Olá, {user?.full_name?.split(' ')[0] || 'Usuário'}!
          </h1>
          <p className="text-sm opacity-80 max-w-md mb-4">
            Abra chamados, envie imagens e acompanhe seu atendimento de TI em tempo real.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/novo-chamado">
              <Button className="bg-white text-primary hover:bg-white/90 font-semibold text-sm">
                <PlusCircle className="w-4 h-4 mr-2" />
                Abrir Chamado
              </Button>
            </Link>
            <Link to="/chamados">
              <Button variant="outline" className="border-white/30 text-white hover:bg-white/10 text-sm">
                <List className="w-4 h-4 mr-2" />
                Meus Chamados
              </Button>
            </Link>
          </div>
        </div>
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-white/5 rounded-full" />
        <div className="absolute -right-4 -top-8 w-32 h-32 bg-white/5 rounded-full" />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard title="Abertos" value={open} icon={Clock} color="bg-blue-500" />
        <StatCard title="Em Atendimento" value={inProgress} icon={Headphones} color="bg-purple-500" />
        <StatCard title="Resolvidos" value={resolved} icon={CheckCircle2} color="bg-green-500" />
        <StatCard title="Críticos" value={critical} icon={AlertTriangle} color="bg-red-500" />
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
            <Link to="/novo-chamado">
              <Button className="mt-3" size="sm">Abrir Primeiro Chamado</Button>
            </Link>
          </Card>
        ) : (
          <div className="space-y-3">
            {recentTickets.map(ticket => (
              <TicketCard key={ticket.id} ticket={ticket} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}