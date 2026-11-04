import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { categoryLabels, priorityLabels, statusLabels } from '@/lib/ticketUtils';
import { manausDateOnly } from '@/lib/timeService';
import { FileText, Download, Calendar } from 'lucide-react';
import { format, subDays, startOfWeek, startOfMonth, isAfter, isSameDay, parseISO } from 'date-fns';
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
    ? (resolved.reduce((a, t) => a + (new Date(t.resolved_at) - new Date(t.created_date)) / (1000 * 60 * 60), 0) / resolved.length).toFixed(1)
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
  const [period, setPeriod] = useState('diario');
  const [specificDate, setSpecificDate] = useState(manausDateOnly());
  const { data: allTickets = [] } = useQuery({
    queryKey: ['report-tickets'],
    queryFn: () => base44.entities.Ticket.list('-created_date', 1000),
  });
  const { data: allRatings = [] } = useQuery({
    queryKey: ['report-ratings'],
    queryFn: () => base44.entities.TicketRating.list('-created_date', 1000),
  });

  const now = new Date();
  let filtered, filteredRatings;

  if (period === 'especifico' && specificDate) {
    // Filtra pelo dia exato no fuso GMT-4 (America/Manaus)
    const target = parseISO(specificDate);
    filtered = allTickets.filter(t => isSameDay(new Date(t.created_date), target));
    filteredRatings = allRatings.filter(r => isSameDay(new Date(r.created_date), target));
  } else {
    const cutoff = period === 'diario' ? subDays(now, 1)
      : period === 'semanal' ? startOfWeek(now, { locale: ptBR })
      : startOfMonth(now);
    filtered = allTickets.filter(t => isAfter(new Date(t.created_date), cutoff));
    filteredRatings = allRatings.filter(r => isAfter(new Date(r.created_date), cutoff));
  }

  const report = useMemo(() => generateReport(filtered, filteredRatings), [filtered, filteredRatings]);

  const handleExport = () => {
    const lines = [
      `Relatório ${period === 'diario' ? 'Diário' : period === 'semanal' ? 'Semanal' : period === 'mensal' ? 'Mensal' : `Dia ${format(parseISO(specificDate), 'dd/MM/yyyy')}`} - Gerado em ${format(now, 'dd/MM/yyyy')}`,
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
    a.download = `relatorio_${period}_${format(now, 'yyyyMMdd')}.txt`;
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

      <div className="inline-flex flex-wrap rounded-lg bg-muted p-1 gap-1">
        {[
          { value: 'diario', label: 'Diário' },
          { value: 'semanal', label: 'Semanal' },
          { value: 'mensal', label: 'Mensal' },
          { value: 'especifico', label: 'Específico' },
        ].map(({ value, label }) => (
          <button
            key={value}
            type="button"
            onClick={() => setPeriod(value)}
            className={cn(
              'px-4 py-1.5 rounded-md text-sm font-medium transition-colors',
              period === value
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {period === 'especifico' && (
        <div className="mt-4 flex items-center gap-2">
          <span className="text-sm font-medium">Data:</span>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <input
              type="date"
              value={specificDate}
              max={manausDateOnly()}
              onChange={(e) => setSpecificDate(e.target.value)}
              className="h-9 rounded-md border border-input bg-card pl-9 pr-3 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
        </div>
      )}

      <div className="mt-4">
        <ReportTable report={report} />
      </div>
    </div>
  );
}