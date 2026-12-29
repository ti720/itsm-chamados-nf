import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { categoryLabels, priorityLabels, statusLabels } from '@/lib/ticketUtils';
import { manausDateOnly } from '@/lib/timeService';
import { manausDateOf, buildReport, listAllEntityRecords } from '@/lib/reportUtils';
import { Download } from 'lucide-react';
import { format, parseISO } from 'date-fns';

function ReportTable({ report }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <MiniStat label="Total" value={report.total} />
        <MiniStat label="Pendentes" value={report.pendingCount} />
        <MiniStat label="Em andamento" value={report.inProgress} />
        <MiniStat label="Encerrados" value={report.closed} />
        <MiniStat label="Críticos ativos" value={report.criticalCount} />
        <MiniStat label="Tempo Médio (h)" value={report.avgHours} />
      </div>
      <MiniStat label="Satisfação Média" value={report.avgRating === '—' ? '—' : `${report.avgRating}/5`} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <DataTable title="Por Categoria" data={report.byCategory} labelMap={categoryLabels} />
        <DataTable title="Por Prioridade" data={report.byPriority} labelMap={priorityLabels} />
        <DataTable title="Por Situação" data={report.byStatus} labelMap={statusLabels} />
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

function DataTable({ title, data, labelMap = {} }) {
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
                <TableCell className="text-sm">{key === '__unclassified__' ? 'Não classificada' : (labelMap ? (labelMap[key] || key) : key)}</TableCell>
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
    queryFn: () => listAllEntityRecords(base44.entities.Ticket),
  });
  const { data: allRatings = [] } = useQuery({
    queryKey: ['report-ratings'],
    queryFn: () => listAllEntityRecords(base44.entities.TicketRating),
  });

  // Data de hoje no fuso GMT-4 (America/Manaus): YYYY-MM-DD e dd/MM/yyyy
  const today = manausDateOnly();
  const todayBR = today.split('-').reverse().join('/');

  // Data no fuso GMT-4 (America/Manaus) no formato YYYY-MM-DD
  const filtered = allTickets.filter(t => {
    const d = manausDateOf(t.created_date);
    if ((startDate || endDate) && !d) return false;
    if (startDate && d < startDate) return false;
    if (endDate && d > endDate) return false;
    if (category !== 'todos' && t.category !== category) return false;
    return true;
  });

  const filteredTicketIds = new Set(filtered.map(t => t.id));
  const filteredRatings = allRatings.filter(r => filteredTicketIds.has(r.ticket_id));

  const calculated = useMemo(() => buildReport(filtered, filteredRatings), [filtered, filteredRatings]);
  const report = {
    total: calculated.total,
    pendingCount: calculated.pending,
    inProgress: calculated.inProgress,
    closed: calculated.closed,
    criticalCount: calculated.critical,
    avgHours: calculated.avgResolutionHours === null ? '—' : calculated.avgResolutionHours.toFixed(1),
    avgRating: calculated.avgRating === null ? '—' : calculated.avgRating.toFixed(1),
    byCategory: Object.fromEntries(calculated.categoryRows.map(row => [row.key, row.count])),
    byPriority: Object.fromEntries(calculated.priorityRows.map(row => [row.key, row.count])),
    byStatus: Object.fromEntries(calculated.statusRows.map(row => [row.key, row.count])),
    bySector: Object.fromEntries(calculated.sectorRows.map(row => [row.label, row.count])),
    byTech: Object.fromEntries(calculated.technicianRows.map(row => [row.label, row.count])),
  };

  const handleExport = () => {
    const lines = [
      `Relatório ${startDate || endDate ? `De ${startDate ? format(parseISO(startDate), 'dd/MM/yyyy') : 'início'} a ${endDate ? format(parseISO(endDate), 'dd/MM/yyyy') : 'hoje'}` : 'Todo o período'} — ${category === 'todos' ? 'Todos os tipos' : (categoryLabels[category] || category)} - Gerado em ${todayBR}`,
      `Total de chamados: ${report.total}`,
      `Pendentes: ${report.pendingCount}`,
      `Em andamento: ${calculated.inProgress}`,
      `Encerrados: ${calculated.closed}`,
      `Cancelados: ${calculated.canceled}`,
      `Críticos ativos: ${report.criticalCount}`,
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
      'Por Situação:',
      ...Object.entries(report.byStatus).map(([k,v]) => `  ${statusLabels[k] || k}: ${v}`),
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