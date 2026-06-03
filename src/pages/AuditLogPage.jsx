import React, { useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import {
  ShieldCheck, Search, CalendarDays, Ticket, Building2, User,
  Tag, ArrowRightLeft, RefreshCw
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { categoryLabels } from '@/lib/ticketUtils';

const ACTION_CONFIG = {
  criado:       { label: 'Criado',       color: 'bg-blue-100 text-blue-700 border-blue-200' },
  alterado:     { label: 'Alterado',     color: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
  assumido:     { label: 'Assumido',     color: 'bg-indigo-100 text-indigo-700 border-indigo-200' },
  encerrado:    { label: 'Encerrado',    color: 'bg-gray-100 text-gray-600 border-gray-200' },
  cancelado:    { label: 'Cancelado',    color: 'bg-red-100 text-red-700 border-red-200' },
  reaberto:     { label: 'Reaberto',     color: 'bg-cyan-100 text-cyan-700 border-cyan-200' },
  encaminhado:  { label: 'Encaminhado', color: 'bg-purple-100 text-purple-700 border-purple-200' },
  finalizado:   { label: 'Finalizado',   color: 'bg-green-100 text-green-700 border-green-200' },
};

const RESOURCE_LABELS = {
  ticket: 'Chamado',
  meeting_room: 'Sala de Reunião',
};

export default function AuditLogPage() {
  const { user } = useOutletContext();
  const [search, setSearch] = useState('');
  const [filterAction, setFilterAction] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const { data: logs = [], isLoading, refetch } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => base44.entities.AuditLog.list('-created_date', 500),
    refetchInterval: 30000,
  });

  const filtered = useMemo(() => {
    return logs.filter(log => {
      if (filterAction !== 'all' && log.action !== filterAction) return false;
      if (filterType !== 'all' && log.resource_type !== filterType) return false;
      if (dateFrom && log.created_date < dateFrom) return false;
      if (dateTo && log.created_date > dateTo + 'T23:59:59') return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          log.resource_title?.toLowerCase().includes(q) ||
          log.actor_name?.toLowerCase().includes(q) ||
          log.actor_email?.toLowerCase().includes(q) ||
          log.details?.toLowerCase().includes(q) ||
          log.resource_protocol?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [logs, filterAction, filterType, dateFrom, dateTo, search]);

  return (
    <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary" />
            Registro de Auditoria
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Histórico completo de ações em chamados e reservas de sala
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          <RefreshCw className="w-4 h-4 mr-2" /> Atualizar
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-52">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Buscar por título, usuário, protocolo..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-40"><SelectValue placeholder="Tipo" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os tipos</SelectItem>
                <SelectItem value="ticket">Chamados</SelectItem>
                <SelectItem value="meeting_room">Sala de Reunião</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterAction} onValueChange={setFilterAction}>
              <SelectTrigger className="w-40"><SelectValue placeholder="Ação" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as ações</SelectItem>
                {Object.entries(ACTION_CONFIG).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input type="date" className="w-36" placeholder="De" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
            <Input type="date" className="w-36" placeholder="Até" value={dateTo} onChange={e => setDateTo(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {/* Log table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-16">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <ShieldCheck className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>Nenhum registro encontrado.</p>
            </div>
          ) : (
            <div className="divide-y">
              {filtered.map(log => {
                const actionCfg = ACTION_CONFIG[log.action] || { label: log.action, color: 'bg-muted text-muted-foreground' };
                return (
                  <div key={log.id} className="px-4 py-4 hover:bg-muted/20 transition-colors">
                    <div className="flex flex-wrap items-start gap-3">
                      {/* Action badge */}
                      <span className={`text-xs font-semibold px-2 py-1 rounded-full border flex-shrink-0 ${actionCfg.color}`}>
                        {actionCfg.label}
                      </span>

                      {/* Resource type badge */}
                      <span className="text-xs px-2 py-1 rounded-full bg-muted text-muted-foreground border flex-shrink-0">
                        {log.resource_type === 'ticket'
                          ? <span className="flex items-center gap-1"><Ticket className="w-3 h-3" /> Chamado</span>
                          : <span className="flex items-center gap-1"><CalendarDays className="w-3 h-3" /> Sala</span>}
                      </span>

                      {/* Main info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {log.resource_protocol && (
                            <span className="font-mono text-xs text-muted-foreground">#{log.resource_protocol}</span>
                          )}
                          <p className="font-semibold text-sm truncate">{log.resource_title || '—'}</p>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <User className="w-3 h-3" />
                            <strong>{log.actor_name}</strong>
                            {log.actor_role && <span className="opacity-70">({log.actor_role})</span>}
                          </span>
                          {log.sector && (
                            <span className="flex items-center gap-1">
                              <Building2 className="w-3 h-3" /> {log.sector}
                            </span>
                          )}
                          {log.category && (
                            <span className="flex items-center gap-1">
                              <Tag className="w-3 h-3" /> {categoryLabels[log.category] || log.category}
                            </span>
                          )}
                          {log.priority && (
                            <span className="capitalize">Prioridade: {log.priority}</span>
                          )}
                          {log.technician_name && (
                            <span className="flex items-center gap-1">
                              🔧 {log.technician_name}
                            </span>
                          )}
                          {(log.status_before || log.status_after) && (
                            <span className="flex items-center gap-1">
                              <ArrowRightLeft className="w-3 h-3" />
                              {log.status_before} → {log.status_after}
                            </span>
                          )}
                        </div>
                        {log.details && (
                          <p className="text-xs text-muted-foreground mt-1 italic">"{log.details}"</p>
                        )}
                      </div>

                      {/* Timestamp */}
                      <div className="text-right text-xs text-muted-foreground flex-shrink-0">
                        {log.created_date
                          ? format(new Date(log.created_date), "dd/MM/yyyy HH:mm", { locale: ptBR })
                          : '—'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="px-4 py-3 border-t text-xs text-muted-foreground">
            {filtered.length} registro(s) encontrado(s)
          </div>
        </CardContent>
      </Card>
    </div>
  );
}