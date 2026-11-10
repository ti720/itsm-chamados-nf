import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { categoryLabels, priorityLabels, statusLabels } from '@/lib/ticketUtils';
import { manausDateOnly, hoursBetween, parseStoredTimestamp } from '@/lib/timeService';
import { FileText, Download, Calendar } from 'lucide-react';
import { format, subDays, subMonths, subYears, isAfter, isSameDay, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

function generateReport(tickets, ratings) {
  const total = tickets.length;
  const byCategory = {};
  const bySector = {};
  const byPriority = {};
  const byTech = {};
  let pendingCount = 0;
  let criticalCount = 0;

  tickets.forEach(t => {
    byCategory[t.category] = (byCategory[t.category] || 0) + 1;
    const s = t.sector || 'Não informado';
    bySector[s] = (bySector[s] || 0) + 1;
    byPriority[t.priority] = (byPriority[t.priority] || 0) + 1;
    if (t.technician_name) byTech[t.technician_name] = (byTech[t.technician_name] || 0) + 1;
    if (['aberto', 'em_atendimento', 'aguardando_usuario'].includes(t.status)) pendingCount++;
    if (t.priority === 'critica' && t.status !== 'encerrado') criticalCount++;
  });

  const resolved = tickets.filter(t => t.resolved_at && t.created_date);
  const avgHours = resolved.length > 0
    ? (resolved.reduce((a, t) => a + hoursBetween(t.created_date, t.resolved_at), 0) / resolved.length).toFixed(1)
    : '—';

  const avgRating = ratings.length > 0
    ? (ratings.reduce((a, r) => a + (r.rating || 0), 0) / ratings.length).toFixed(1)
    : '—';

  return { total, byCategory, bySector, byPriority, byTech, pendingCount, criticalCount, avgHours, avgRating };
}

function ReportTable({ report }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <MiniStat label="Total" value={report.total} />
        <MiniStat label="Pendentes" value={report.pendingCount} />
        <MiniStat label="Críticos" value={report.criticalCount} />
        <MiniStat label="Tempo Médio (h)" value={report.avgHours} />
      </div>
      <MiniStat label="Satisfação Média" value={`${report.avgRating}/5`} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <DataTable title="Por Categoria" data={report.byCategory} labelMap={categoryLabels} />
        <DataTable title="Por Prioridade" data={report.byPriority} labelMap={priorityLabels} />
        <DataTable title="Por Setor" data={report.bySector} />
        <DataTable title="Por Técnico" data={report.byTech} />
      </div>
    </div>
  );
}

function MiniStat({ label, value }) {
  return (
    <Card className="p-4 text-center">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-bold mt-1">{value}</p>
    </Card>
  );
}

function DataTable({ title, data, labelMap }) {
  const entries = Object.entries(data).sort(([,a],[,b]) => b - a);
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">{title}</CardTitle></CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow><TableHead>Item</TableHead><TableHead className="text-right">Qtd</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {entries.map(([key, val]) => (
              <TableRow key={key}>
                <TableCell className="text-sm">{labelMap ? (labelMap[key] || key) : key}</TableCell>
                <TableCell className="text-right font-medium">{val}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

export default function Reports() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [category, setCategory] = useState('todos');
  const { data: allTickets = [] } = useQuery({
    queryKey: ['report-tickets'],
    queryFn: () => base44.entities.Ticket.list('-created_date', 1000),
  });
  const { data: allRatings = [] } = useQuery({
    queryKey: ['report-ratings'],
    queryFn: () => base44.entities.TicketRating.list('-created_date', 1000),
  });

  // Data de hoje no fuso GMT-4 (America/Manaus): YYYY-MM-DD e dd/MM/yyyy
  const today = manausDateOnly();
  const todayBR = today.split('-').reverse().join('/');

  // Data no fuso GMT-4 (America/Manaus) no formato YYYY-MM-DD
  const toManausDate = (val) => {
    const parsed = parseStoredTimestamp(val);
    if (!parsed) return '';
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Manaus',
      year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(parsed);
  };

  const filtered = allTickets.filter(t => {
    const d = toManausDate(t.created_date);
    if (startDate && d < startDate) return false;
    if (endDate && d > endDate) return false;
    if (category !== 'todos' && t.category !== category) return false;
    return true;
  });

  const filteredTicketIds = new Set(filtered.map(t => t.id));
  const filteredRatings = allRatings.filter(r => {
    const d = toManausDate(r.created_date);
    if (startDate && d < startDate) return false;
    if (endDate && d > endDate) return false;
    if (category !== 'todos' && !filteredTicketIds.has(r.ticket_id)) return false;
    return true;
  });

  const report = useMemo(() => generateReport(filtered, filteredRatings), [allTickets, allRatings, startDate, endDate, category]);

  const handleExport = () => {
    const lines = [
      `Relatório ${startDate || endDate ? `De ${startDate ? format(parseISO(startDate), 'dd/MM/yyyy') : 'início'} a ${endDate ? format(parseISO(endDate), 'dd/MM/yyyy') : 'hoje'}` : 'Todo o período'} — ${category === 'todos' ? 'Todos os tipos' : (categoryLabels[category] || category)} - Gerado em ${todayBR}`,
      `Total de chamados: ${report.total}`,
      `Pendentes: ${report.pendingCount}`,
      `Críticos: ${report.criticalCount}`,
      `Tempo médio de resolução: ${report.avgHours}h`,
      `Satisfação média: ${report.avgRating}/5`,
      '',
      'Por Categoria:',
      ...Object.entries(report.byCategory).map(([k,v]) => `  ${categoryLabels[k] || k}: ${v}`),
      '',
      'Por Setor:',
      ...Object.entries(report.bySector).map(([k,v]) => `  ${k}: ${v}`),
      '',
      'Por Prioridade:',
      ...Object.entries(report.byPriority).map(([k,v]) => `  ${priorityLabels[k] || k}: ${v}`),
      '',
      'Por Técnico:',
      ...Object.entries(report.byTech).map(([k,v]) => `  ${k}: ${v}`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio_${startDate || 'inicio'}_${endDate || 'hoje'}_${today.replace(/-/g, '')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-4 lg:p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Relatórios</h1>
        <Button size="sm" variant="outline" onClick={handleExport}>
          <Download className="w-4 h-4 mr-2" />Exportar
        </Button>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">De</label>
          <input
            type="date"
            value={startDate}
            max={endDate || manausDateOnly()}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Até</label>
          <input
            type="date"
            value={endDate}
            min={startDate || undefined}
            max={manausDateOnly()}
            onChange={(e) => setEndDate(e.target.value)}
            className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Tipo de chamado</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="todos">Todos os tipos</option>
            {Object.entries(categoryLabels).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </div>

        {(startDate || endDate || category !== 'todos') && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => { setStartDate(''); setEndDate(''); setCategory('todos'); }}
          >
            Limpar filtros
          </Button>
        )}
      </div>

      <div>
        <ReportTable report={report} />
      </div>
    </div>
  );
}