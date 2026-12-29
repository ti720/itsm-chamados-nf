import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FileDown, ShieldCheck, AlertTriangle } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import ReportFilters from '@/components/reports/ReportFilters';
import ReportKpis from '@/components/reports/ReportKpis';
import CategoryChart from '@/components/reports/CategoryChart';
import PriorityChart from '@/components/reports/PriorityChart';
import RankedTable from '@/components/reports/RankedTable';
import ExecutiveAnalysis from '@/components/reports/ExecutiveAnalysis';
import {
  buildReport,
  buildAnalysis,
  resolveRange,
  previousRange,
  matchesFilters,
  formatPeriodLabel,
  listAllEntityRecords,
} from '@/lib/reportUtils';
import { generateManagementReportPdf } from '@/lib/reportPdf';

const DEFAULT_FILTERS = {
  period: 'all',
  customStart: '',
  customEnd: '',
  category: 'todos',
  sector: 'todos',
  priority: 'todos',
  technician: 'todos',
  status: 'todos',
};

export default function ManagementReport() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [exporting, setExporting] = useState(false);

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['mgmt-report-tickets'],
    queryFn: () => listAllEntityRecords(base44.entities.Ticket),
  });
  const { data: ratings = [] } = useQuery({
    queryKey: ['mgmt-report-ratings'],
    queryFn: () => listAllEntityRecords(base44.entities.TicketRating),
  });

  const range = useMemo(
    () => resolveRange(filters.period, filters.customStart, filters.customEnd),
    [filters.period, filters.customStart, filters.customEnd]
  );
  const periodLabel = formatPeriodLabel(range);

  const filteredTickets = useMemo(
    () => tickets.filter((ticket) => matchesFilters(ticket, filters, range)),
    [tickets, filters, range]
  );

  const report = useMemo(() => buildReport(filteredTickets, ratings), [filteredTickets, ratings]);

  const comparison = useMemo(() => {
    const prev = previousRange(range);
    if (!prev) return null;
    const previousTickets = tickets.filter((ticket) => matchesFilters(ticket, filters, prev));
    return {
      current: filteredTickets.length,
      previous: previousTickets.length,
      label: periodLabel,
      previousLabel: formatPeriodLabel(prev),
    };
  }, [tickets, filteredTickets, filters, range, periodLabel]);

  const analysis = useMemo(() => buildAnalysis(report, comparison), [report, comparison]);

  const sectors = useMemo(
    () => [...new Set(tickets.map((t) => (t.sector || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [tickets]
  );
  const technicians = useMemo(
    () => [...new Set(tickets.map((t) => (t.technician_name || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [tickets]
  );

  const hasFilters = Object.entries(filters).some(([key, value]) => value !== DEFAULT_FILTERS[key]);
  const unclassifiedTotal = report.unclassified.category + report.unclassified.sector + report.unclassified.priority + report.unclassified.technician;

  const handleExport = () => {
    setExporting(true);
    try {
      const now = new Date();
      const generatedAtLabel = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Manaus',
        dateStyle: 'long',
        timeStyle: 'short',
      }).format(now);
      const stamp = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Manaus',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(now).replace(/-/g, '');

      generateManagementReportPdf(report, {
        periodLabel,
        generatedAtLabel,
        analysis,
        fileName: `relatorio-gerencial-ti_${stamp}.pdf`,
      });
      toast({ title: 'Relatório gerado', description: 'O PDF foi baixado com sucesso.' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-full bg-muted/40">
      <div className="max-w-7xl mx-auto p-4 lg:p-8 space-y-5">
        <div className="rounded-2xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground p-6 lg:p-8 shadow-lg">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-primary-foreground/70">
                Nortefilm · Gestão de TI
              </p>
              <h1 className="text-2xl lg:text-3xl font-bold mt-1.5">Relatório Gerencial de TI</h1>
              <p className="text-sm text-primary-foreground/75 mt-1.5">
                {periodLabel} · {report.total} chamado(s) no recorte
              </p>
            </div>
            <Button
              onClick={handleExport}
              disabled={exporting}
              className="bg-white text-primary hover:bg-white/90 shadow-md"
            >
              <FileDown className="w-4 h-4 mr-2" />
              {exporting ? 'Gerando PDF...' : 'Gerar PDF'}
            </Button>
          </div>
        </div>

        <ReportFilters
          filters={filters}
          onChange={setFilters}
          sectors={sectors}
          technicians={technicians}
          onReset={() => setFilters(DEFAULT_FILTERS)}
          hasFilters={hasFilters}
        />

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="text-center">
              <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Carregando dados do ITSM...</p>
            </div>
          </div>
        ) : (
          <>
            <ReportKpis report={report} />

            <Card className="p-4">
              <h2 className="text-sm font-semibold mb-3">Chamados por situação</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
                {report.statusRows.map((row) => (
                  <div key={row.key} className="rounded-lg bg-muted/50 p-3">
                    <p className="text-xs text-muted-foreground">{row.label}</p>
                    <p className="text-lg font-semibold mt-1">{row.count}</p>
                    <p className="text-xs text-muted-foreground">{row.percent.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% do total</p>
                  </div>
                ))}
              </div>
            </Card>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <CategoryChart rows={report.categoryRows} total={report.total} />
              <PriorityChart rows={report.priorityRows} total={report.total} />
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <RankedTable
                title="Distribuição por setor"
                description="Setores com chamados no recorte"
                rows={report.sectorRows}
                total={report.total}
                emptyText="Não disponível: nenhum chamado com setor informado."
              />
              <RankedTable
                title="Distribuição por técnico"
                description="Chamados atendidos e participação percentual"
                rows={report.technicianRows}
                total={report.total}
                emptyText="Não disponível: nenhum chamado com técnico responsável."
              />
            </div>

            <ExecutiveAnalysis items={analysis} />

            <Card className="p-4">
              <div className="flex items-start gap-3">
                {unclassifiedTotal > 0 ? (
                  <AlertTriangle className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-success flex-shrink-0 mt-0.5" />
                )}
                <div className="text-sm">
                  <p className="font-semibold text-foreground">Integridade dos registros</p>
                  <p className="text-muted-foreground mt-1">
                    {report.unclassified.category} sem categoria · {report.unclassified.sector} sem setor ·{' '}
                    {report.unclassified.priority} sem prioridade · {report.unclassified.technician} sem técnico atribuído.
                  </p>
                  <p className="text-muted-foreground mt-1">
                    Os indicadores consideram os {report.total} chamados do recorte, incluindo registros sem classificação.
                  </p>
                </div>
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}