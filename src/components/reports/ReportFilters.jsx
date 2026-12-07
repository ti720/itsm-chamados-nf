import React from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Filter, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PERIOD_OPTIONS } from '@/lib/reportUtils';
import { categoryLabels, priorityLabels, statusLabels } from '@/lib/ticketUtils';

const selectClass = 'h-9 w-full rounded-md border border-input bg-card px-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring';

function Field({ label, children }) {
  return (
    <div className="space-y-1">
      <label className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

export default function ReportFilters({ filters, onChange, sectors, technicians, onReset, hasFilters }) {
  const update = (patch) => onChange({ ...filters, ...patch });

  return (
    <Card className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Filter className="w-4 h-4 text-primary" />
          Filtros do relatório
        </div>
        {hasFilters && (
          <Button size="sm" variant="ghost" onClick={onReset}>
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
            Limpar
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {PERIOD_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => update({ period: option.value })}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors',
              filters.period === option.value
                ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                : 'bg-card text-muted-foreground border-border hover:bg-accent hover:text-accent-foreground'
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {filters.period === 'custom' && (
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <Field label="De">
            <input
              type="date"
              value={filters.customStart}
              max={filters.customEnd || undefined}
              onChange={(e) => update({ customStart: e.target.value })}
              className={selectClass}
            />
          </Field>
          <Field label="Até">
            <input
              type="date"
              value={filters.customEnd}
              min={filters.customStart || undefined}
              onChange={(e) => update({ customEnd: e.target.value })}
              className={selectClass}
            />
          </Field>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Field label="Categoria">
          <select value={filters.category} onChange={(e) => update({ category: e.target.value })} className={selectClass}>
            <option value="todos">Todas</option>
            {Object.entries(categoryLabels).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </Field>

        <Field label="Setor">
          <select value={filters.sector} onChange={(e) => update({ sector: e.target.value })} className={selectClass}>
            <option value="todos">Todos</option>
            {sectors.map((sector) => (
              <option key={sector} value={sector}>{sector}</option>
            ))}
          </select>
        </Field>

        <Field label="Prioridade">
          <select value={filters.priority} onChange={(e) => update({ priority: e.target.value })} className={selectClass}>
            <option value="todos">Todas</option>
            {Object.entries(priorityLabels).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </Field>

        <Field label="Técnico">
          <select value={filters.technician} onChange={(e) => update({ technician: e.target.value })} className={selectClass}>
            <option value="todos">Todos</option>
            {technicians.map((technician) => (
              <option key={technician} value={technician}>{technician}</option>
            ))}
          </select>
        </Field>

        <Field label="Status">
          <select value={filters.status} onChange={(e) => update({ status: e.target.value })} className={selectClass}>
            <option value="todos">Todos</option>
            {Object.entries(statusLabels).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </Field>
      </div>
    </Card>
  );
}