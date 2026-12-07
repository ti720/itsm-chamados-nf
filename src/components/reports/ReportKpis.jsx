import React from 'react';
import { Card } from '@/components/ui/card';
import { ListChecks, Clock, AlertTriangle, Timer, Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatHours, formatRating } from '@/lib/reportUtils';

const tones = {
  primary: 'bg-primary/10 text-primary',
  warning: 'bg-warning/20 text-warning',
  critical: 'bg-critical/10 text-critical',
  success: 'bg-success/10 text-success',
  accent: 'bg-chart-2/15 text-chart-2',
};

function KpiCard({ icon: Icon, label, value, hint, tone }) {
  return (
    <Card className="p-4 flex items-start gap-3">
      <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0', tones[tone])}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground leading-tight">{label}</p>
        <p className="text-xl lg:text-2xl font-bold text-foreground mt-1 leading-tight break-words">{value}</p>
        <p className="text-[11px] text-muted-foreground mt-1.5">{hint}</p>
      </div>
    </Card>
  );
}

export default function ReportKpis({ report }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
      <KpiCard icon={ListChecks} label="Total de chamados" value={report.total} hint="registros no recorte" tone="primary" />
      <KpiCard icon={Clock} label="Pendentes" value={report.pending} hint="aguardando atendimento" tone="warning" />
      <KpiCard icon={AlertTriangle} label="Críticos" value={report.critical} hint="prioridade crítica em aberto" tone="critical" />
      <KpiCard icon={Timer} label="Tempo médio" value={formatHours(report.avgResolutionHours)} hint="resolução dos chamados" tone="success" />
      <KpiCard icon={Star} label="Satisfação" value={formatRating(report.avgRating)} hint="média das avaliações" tone="accent" />
    </div>
  );
}