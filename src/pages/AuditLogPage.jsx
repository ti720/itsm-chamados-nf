import React, { useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  ShieldCheck, Search, CalendarDays, Ticket, Building2, User,
  Tag, ArrowRightLeft, RefreshCw, Filter, X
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
  const [showFilters, setShowFilters] = useState(false);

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

  const hasActiveFilters = filterAction !== 'all' || filterType !== 'all' || dateFrom || dateTo || search;

  const clearFilters = () => {
    setFilterAction('all');
    setFilterType('all');
    setDateFrom('');
    setDateTo('');
    setSearch('');
  };

  return (
    <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary" />
            Registro de Auditoria
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isLoading ? 'Carregando...' : `${logs.length} registro(s) no total`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={showFilters ? 'default' : 'outline'}
            size="sm"
            onClick={() => setShowFilters(v => !v)}
          >
            <Filter className="w-4 h-4 mr-2" />
            Filtros
            {hasActiveFilters && <span className="ml-1 w-2 h-2 rounded-full bg-orange-400 inline-block" />}
          </Button>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="w-4 h-4 mr-1" /> Limpar
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4 mr-2" /> Atualizar
          </Button>
        </div>
      </div>

      {/* Quick action filter pills */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setFilterAction('all')}
          className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${filterAction === 'all' ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-muted'}`}
        >
          Todas as ações
        </button>
        {Object.entries(ACTION_CONFIG).map(([k, v]) => (
          <button
            key={k}
            onClick={() => setFilterAction(filterAction === k ? 'all' : k)}
            className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${filterAction === k ? v.color + ' border-current' : 'bg-background hover:bg-muted'}`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {/* Resource type pills */}
      <div className="flex gap-2">
        {[
          { value: 'all', label: 'Tudo', icon: null },
          { value: 'ticket', label: 'Chamados', icon: <Ticket className="w-3 h-3" /> },
          { value: 'meeting_room', label: 'Sala de Reunião', icon: <CalendarDays className="w-3 h-3" /> },
        ].map(opt => (
          <button
            key={opt.value}
            onClick={() => setFilterType(opt.value)}
            className={`text-xs px-3 py-1.5 rounded-full border font-medium flex items-center gap-1 transition-all ${filterType === opt.value ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-muted'}`}
          >
            {opt.icon} {opt.label}
          </button>
        ))}
      </div>

      {/* Advanced filters (collapsible) */}
      {showFilters && (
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
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-muted-foreground">Período:</span>
                <Input type="date" className="w-36" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
                <span className="text-xs text-muted-foreground">até</span>
                <Input type="date" className="w-36" value={dateTo} onChange={e => setDateTo(e.target.value)} />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Log list */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-16">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <ShieldCheck className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">Nenhum registro encontrado.</p>
              <p className="text-xs mt-1">
                {logs.length === 0
                  ? 'Os logs serão criados automaticamente conforme ações forem realizadas no sistema.'
                  : 'Tente ajustar os filtros aplicados.'}
              </p>
              {hasActiveFilters && (
                <Button variant="outline" size="sm" className="mt-3" onClick={clearFilters}>
                  Limpar filtros
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y">
              {filtered.map(log => {
                const actionCfg = ACTION_CONFIG[log.action] || { label: log.action, color: 'bg-muted text-muted-foreground' };
                return (
                  <div key={log.id} className="px-4 py-4 hover:bg-muted/20 transition-colors">
                    <div className="flex flex-wrap items-start gap-3">
                      <span className={`text-xs font-semibold px-2 py-1 rounded-full border flex-shrink-0 ${actionCfg.color}`}>
                        {actionCfg.label}
                      </span>
                      <span className="text-xs px-2 py-1 rounded-full bg-muted text-muted-foreground border flex-shrink-0">
                        {log.resource_type === 'ticket'
                          ? <span className="flex items-center gap-1"><Ticket className="w-3 h-3" /> Chamado</span>
                          : <span className="flex items-center gap-1"><CalendarDays className="w-3 h-3" /> Sala</span>}
                      </span>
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
                            <span className="flex items-center gap-1"><Building2 className="w-3 h-3" /> {log.sector}</span>
                          )}
                          {log.category && (
                            <span className="flex items-center gap-1"><Tag className="w-3 h-3" /> {categoryLabels[log.category] || log.category}</span>
                          )}
                          {log.priority && <span className="capitalize">Prioridade: {log.priority}</span>}
                          {log.technician_name && <span>🔧 {log.technician_name}</span>}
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
            {filtered.length} de {logs.length} registro(s)
          </div>
        </CardContent>
      </Card>
    </div>
  );
}