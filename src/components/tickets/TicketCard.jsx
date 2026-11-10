import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { StatusBadge, PriorityBadge } from './StatusBadge';
import { categoryLabels } from '@/lib/ticketUtils';
import { CalendarPlus, CheckCircle2, User, UserCheck, Wrench, Tag, AlertTriangle } from 'lucide-react';
import { formatManausShortDateTime, hoursBetween } from '@/lib/timeService';

const ACTIVE_STATUSES = ['aberto', 'em_atendimento', 'aguardando_usuario', 'reaberto'];

export default function TicketCard({ ticket }) {
  const lastUpdate = ticket.updated_date || ticket.created_date;
  const hoursStale = Math.floor(hoursBetween(lastUpdate));
  const isStale = ACTIVE_STATUSES.includes(ticket.status) && hoursStale >= 24;

  // Carimbos exibidos no canto inferior direito (todos no fuso GMT-4)
  const acceptedAt = ticket.accepted_at || null;
  const closedAt = ticket.status === 'encerrado_tecnico' ? ticket.closed_at || null : null;

  return (
    <Link to={`/chamado/${ticket.id}`}>
      <Card className={`p-4 hover:shadow-md transition-all hover:border-primary/30 cursor-pointer group ${isStale ? 'border-amber-400 bg-amber-50/40' : ''}`}>
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-1">
              <p className="text-xs font-mono text-muted-foreground">#{ticket.protocol}</p>
              {isStale && (
                <span title={`Sem atualização há ${hoursStale}h`} className="flex items-center gap-1 text-amber-600 text-xs font-medium">
                  <AlertTriangle className="w-3.5 h-3.5 fill-amber-100" />
                  {hoursStale}h sem atualização
                </span>
              )}
            </div>
            <h3 className="font-semibold text-sm group-hover:text-primary transition-colors truncate">
              {ticket.title}
            </h3>
          </div>
          <div className="flex flex-col gap-1.5 items-end flex-shrink-0">
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
          </div>
        </div>
        <p className="text-xs text-muted-foreground line-clamp-2 mb-3">{ticket.description}</p>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Tag className="w-3 h-3" />
            {categoryLabels[ticket.category]}
          </span>
          <span className="flex items-center gap-1">
            <User className="w-3 h-3" />
            {ticket.user_name}
          </span>
          {ticket.technician_name && (
            <span className="flex items-center gap-1">
              <Wrench className="w-3 h-3" />
              {ticket.technician_name}
            </span>
          )}
        </div>
        <div className="mt-2 flex flex-col items-end gap-0.5 text-[11px] leading-tight text-muted-foreground">
          <span className="flex items-center gap-1">
            <CalendarPlus className="w-3 h-3" />
            Criado em: {formatManausShortDateTime(ticket.created_date)}
          </span>
          {acceptedAt && (
            <span className="flex items-center gap-1">
              <UserCheck className="w-3 h-3" />
              Aceito em: {formatManausShortDateTime(acceptedAt)}
            </span>
          )}
          {closedAt && (
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              Encerrado em: {formatManausShortDateTime(closedAt)}
            </span>
          )}
        </div>
      </Card>
    </Link>
  );
}