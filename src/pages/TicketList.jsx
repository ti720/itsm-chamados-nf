import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import TicketCard from '@/components/tickets/TicketCard';
import { categoryLabels, statusLabels, priorityLabels } from '@/lib/ticketUtils';
import { Search, Filter, User } from 'lucide-react';
import useTicketRealtime from '@/hooks/useTicketRealtime';

export default function TicketList() {
  const { user } = useOutletContext();
  useTicketRealtime();
  const urlParams = new URLSearchParams(window.location.search);
  const [search, setSearch] = useState('');
  const [requesterFilter, setRequesterFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState(urlParams.get('status') || 'all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState(urlParams.get('priority') || 'all');

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['tickets-list', user?.email, user?.role],
    queryFn: () => {
      if (user?.role === 'manager') return base44.entities.Ticket.list('-created_date', 200);
      if (user?.role === 'technician') return base44.entities.Ticket.list('-created_date', 200);
      return base44.entities.Ticket.filter({ user_email: user?.email }, '-created_date', 200);
    },
    enabled: !!user,
  });

  const filtered = tickets.filter(t => {
    if (search && !t.title?.toLowerCase().includes(search.toLowerCase()) && !t.protocol?.includes(search)) return false;
    if (requesterFilter) {
      const q = requesterFilter.toLowerCase();
      if (!t.user_name?.toLowerCase().includes(q) && !t.user_email?.toLowerCase().includes(q)) return false;
    }
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
    if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
    return true;
  });

  const isUser = user?.role === 'user';
  const title = isUser ? 'Meus Chamados' : 'Chamados';

  return (
    <div className="p-4 lg:p-8 max-w-4xl mx-auto space-y-5">
      <h1 className="text-xl font-bold">{title}</h1>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Buscar por título ou protocolo..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        {!isUser && (
          <div className="relative flex-1">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Buscar por solicitante (nome ou e-mail)..." className="pl-9" value={requesterFilter} onChange={e => setRequesterFilter(e.target.value)} />
          </div>
        )}
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-40"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos Status</SelectItem>
            {Object.entries(statusLabels).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full sm:w-40"><SelectValue placeholder="Categoria" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            {Object.entries(categoryLabels).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-full sm:w-40"><SelectValue placeholder="Prioridade" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            {Object.entries(priorityLabels).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Filter className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="text-sm">Nenhum chamado encontrado</p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">{filtered.length} chamado(s)</p>
          {filtered.map(ticket => <TicketCard key={ticket.id} ticket={ticket} />)}
        </div>
      )}
    </div>
  );
}