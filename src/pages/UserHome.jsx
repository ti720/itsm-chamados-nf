import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/tickets/StatusBadge';
import { PlusCircle, MessageCircle, Clock, CheckCircle2, Headphones, ChevronRight, LogOut, CalendarDays, DoorOpen } from 'lucide-react';
import { formatManausDayMonth } from '@/lib/timeService';
import { activeStatuses } from '@/lib/ticketUtils';
import FleetQuickAccess from '@/components/fleet/FleetQuickAccess';

export default function UserHome({ user }) {
  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['user-tickets', user?.email],
    queryFn: () => base44.entities.Ticket.filter({ user_email: user?.email }, '-created_date', 50),
    enabled: !!user?.email,
  });

  const open = tickets.filter(t => activeStatuses.includes(t.status)).length;
  const resolved = tickets.filter(t => ['resolvido', 'encerrado', 'encerrado_usuario', 'encerrado_tecnico'].includes(t.status)).length;

  return (
    <div className="min-h-screen bg-background p-4 max-w-lg mx-auto">
      {/* Welcome header */}
      <div className="rounded-2xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground p-6 mb-5">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2 opacity-80">
            <Headphones className="w-4 h-4" />
            <span className="text-xs font-medium">ITSM - NorteFilm Indústrias</span>
          </div>
          <button onClick={() => base44.auth.logout()} className="opacity-70 hover:opacity-100 transition-opacity">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
        <h1 className="text-lg font-bold mb-1">
          Olá, {user?.full_name?.split(' ')[0] || 'Usuário'}!
        </h1>
        <p className="text-xs opacity-75">Precisando de suporte? Abra um chamado agora.</p>
      </div>

      {/* Primary actions */}
      <div className="flex flex-col gap-3 mb-4">
        <Link to="/novo-chamado" className="block">
          <Button className="w-full h-14 text-base font-bold rounded-2xl shadow-lg gap-3 bg-primary hover:bg-primary/90">
            <PlusCircle className="w-6 h-6" />
            ABRIR CHAMADO
          </Button>
        </Link>
        <Link to="/sala-reuniao" className="block">
          <Button className="w-full h-12 text-sm font-bold rounded-2xl shadow gap-3 bg-indigo-600 hover:bg-indigo-700 text-white">
            <CalendarDays className="w-5 h-5" />
            Agendar Sala de Reunião
          </Button>
        </Link>
        <Link to="/pedido-saida" className="block">
          <Button className="w-full h-12 text-sm font-bold rounded-2xl shadow gap-3 bg-amber-600 hover:bg-amber-700 text-white">
            <DoorOpen className="w-5 h-5" />
            Pedido de Saída
          </Button>
        </Link>
        <FleetQuickAccess />
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <Card className="p-4 text-center">
          <Clock className="w-6 h-6 text-blue-500 mx-auto mb-1" />
          <p className="text-2xl font-bold">{open}</p>
          <p className="text-xs text-muted-foreground">Em aberto</p>
        </Card>
        <Card className="p-4 text-center">
          <CheckCircle2 className="w-6 h-6 text-green-500 mx-auto mb-1" />
          <p className="text-2xl font-bold">{resolved}</p>
          <p className="text-xs text-muted-foreground">Resolvidos</p>
        </Card>
      </div>

      {/* My tickets */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-sm">Meus Chamados</h2>
          <Link to="/chamados">
            <Button variant="ghost" size="sm" className="text-xs">Ver todos</Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-10">
            <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : tickets.length === 0 ? (
          <Card className="p-8 text-center">
            <Headphones className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground mb-3">Você não tem chamados abertos.</p>
            <Link to="/novo-chamado">
              <Button size="sm">Abrir Primeiro Chamado</Button>
            </Link>
          </Card>
        ) : (
          <div className="space-y-2">
            {tickets.slice(0, 8).map(ticket => {
              const isActive = activeStatuses.includes(ticket.status);
              return (
                <Link key={ticket.id} to={`/chamado/${ticket.id}`}>
                  <Card className="p-4 hover:shadow-md transition-all hover:border-primary/30 cursor-pointer group">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-mono text-muted-foreground">#{ticket.protocol}</p>
                        <p className="text-sm font-semibold truncate group-hover:text-primary transition-colors">{ticket.title}</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-1" />
                    </div>
                    <div className="flex items-center justify-between">
                      <StatusBadge status={ticket.status} />
                      <div className="flex items-center gap-2">
                        {isActive && (
                          <span className="flex items-center gap-1 text-xs text-primary">
                            <MessageCircle className="w-3 h-3" /> Chat
                          </span>
                        )}
                        <span className="text-xs text-muted-foreground">
                          {formatManausDayMonth(ticket.created_date)}
                        </span>
                      </div>
                    </div>
                    {ticket.technician_name && (
                      <p className="text-xs text-muted-foreground mt-1.5">
                        🔧 Técnico: {ticket.technician_name}
                      </p>
                    )}
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Créditos do desenvolvedor */}
      <div className="text-center py-6 mt-4">
        <p className="text-xl font-extrabold text-primary tracking-wide">🚀 <span className="text-xs font-normal text-muted-foreground">Desenvolvido por</span> Daniel Sátiro</p>
      </div>
    </div>
  );
}