import { parseStoredTimestamp, manausDateOnly } from './timeService';
import { categoryLabels, priorityLabels, closedStatuses, activeStatuses, statusLabels } from './ticketUtils';

// Percorre todas as páginas da entidade; evita truncar relatórios no limite de uma única consulta.
export async function listAllEntityRecords(entity, sort = '-created_date', pageSize = 100) {
  const records = [];
  const seenCursors = new Set();
  let cursor;
  let hasMore = true;

  while (hasMore) {
    const options = { sort, limit: pageSize };
    if (cursor) options.cursor = cursor;
    const page = await entity.list(options);

    if (Array.isArray(page)) {
      records.push(...page);
      break;
    }

    const items = Array.isArray(page?.items) ? page.items : [];
    records.push(...items);
    const nextCursor = page?.next_cursor;
    hasMore = Boolean(page?.has_more && nextCursor && !seenCursors.has(nextCursor));
    if (nextCursor) seenCursors.add(nextCursor);
    cursor = nextCursor;
  }

  return records;
}

export const PERIOD_OPTIONS = [
  { value: 'all', label: 'Todo o período' },
  { value: 'today', label: 'Hoje' },
  { value: '7', label: 'Últimos 7 dias' },
  { value: '30', label: 'Últimos 30 dias' },
  { value: '90', label: 'Últimos 90 dias' },
  { value: 'custom', label: 'Período personalizado' },
];

const DAY_MS = 86400000;
const toISO = (date) => date.toISOString().slice(0, 10);

// Data (YYYY-MM-DD) de um carimbo no fuso oficial de Manaus (GMT-4)
export function manausDateOf(value) {
  const parsed = parseStoredTimestamp(value);
  if (!parsed) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Manaus',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(parsed);
}

export function resolveRange(period, customStart, customEnd) {
  const today = manausDateOnly();
  if (period === 'all') return { start: null, end: null };
  if (period === 'today') return { start: today, end: today };
  if (period === 'custom') return { start: customStart || null, end: customEnd || null };
  const days = Number(period) || 0;
  const start = new Date(`${today}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return { start: toISO(start), end: today };
}

export function previousRange(range) {
  if (!range?.start || !range?.end) return null;
  const start = new Date(`${range.start}T00:00:00Z`);
  const end = new Date(`${range.end}T00:00:00Z`);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return null;
  const days = Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
  const prevEnd = new Date(start.getTime() - DAY_MS);
  const prevStart = new Date(prevEnd.getTime() - (days - 1) * DAY_MS);
  return { start: toISO(prevStart), end: toISO(prevEnd) };
}

const brDate = (iso) => (iso ? iso.split('-').reverse().join('/') : '—');

export function formatPeriodLabel(range) {
  if (!range?.start && !range?.end) return 'Todo o período';
  if (range.start && range.end && range.start === range.end) return brDate(range.start);
  return `${range.start ? brDate(range.start) : 'início'} a ${range.end ? brDate(range.end) : 'hoje'}`;
}

export function formatHours(hours) {
  if (hours === null || hours === undefined || !isFinite(hours)) return 'Não disponível';
  if (hours < 24) {
    return `${hours.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} h`;
  }
  return `${(hours / 24).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} dias`;
}

export function formatRating(value) {
  if (value === null || value === undefined || !isFinite(value)) return 'Não disponível';
  return `${value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} / 5`;
}

export function percent(part, total) {
  if (!total) return 0;
  return (part / total) * 100;
}

export function formatPercent(part, total) {
  if (!total) return '—';
  return `${percent(part, total).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

export function matchesFilters(ticket, filters, range) {
  if (!ticket) return false;
  const date = manausDateOf(ticket.created_date);
  if ((range?.start || range?.end) && !date) return false;
  if (range?.start && date < range.start) return false;
  if (range?.end && date > range.end) return false;
  if (filters.category !== 'todos' && ticket.category !== filters.category) return false;
  if (filters.sector !== 'todos' && (ticket.sector || '') !== filters.sector) return false;
  if (filters.priority !== 'todos' && ticket.priority !== filters.priority) return false;
  if (filters.technician !== 'todos' && (ticket.technician_name || '') !== filters.technician) return false;
  if (filters.status !== 'todos' && ticket.status !== filters.status) return false;
  return true;
}

export function buildReport(tickets = [], ratings = []) {
  const total = tickets.length;
  const ticketIds = new Set(tickets.map((t) => t.id));
  const linkedRatings = ratings.filter((r) => ticketIds.has(r.ticket_id));

  const categoryCount = {};
  Object.keys(categoryLabels).forEach((key) => { categoryCount[key] = 0; });
  let categoryUnclassified = 0;
  const sectorCount = {};
  let sectorUnclassified = 0;
  const priorityCount = { critica: 0, alta: 0, media: 0, baixa: 0 };
  let priorityUnclassified = 0;
  const technicianCount = {};
  let technicianUnassigned = 0;

  let pending = 0;
  let inProgress = 0;
  let closed = 0;
  let canceled = 0;
  let critical = 0;
  const statusCount = {};
  let resolutionSum = 0;
  let resolutionCount = 0;

  tickets.forEach((t) => {
    const status = t.status || '__unclassified__';
    statusCount[status] = (statusCount[status] || 0) + 1;

    if (t.category && categoryCount[t.category] !== undefined) categoryCount[t.category] += 1;
    else categoryUnclassified += 1;

    const sector = (t.sector || '').trim();
    if (sector) sectorCount[sector] = (sectorCount[sector] || 0) + 1;
    else sectorUnclassified += 1;

    if (t.priority && priorityCount[t.priority] !== undefined) priorityCount[t.priority] += 1;
    else priorityUnclassified += 1;

    const tech = (t.technician_name || '').trim();
    if (tech) technicianCount[tech] = (technicianCount[tech] || 0) + 1;
    else technicianUnassigned += 1;

    if (status === 'aberto') pending += 1;
    else if (activeStatuses.includes(status)) inProgress += 1;

    if (closedStatuses.includes(status)) {
      if (status === 'cancelado') canceled += 1;
      else closed += 1;
    }
    if (t.priority === 'critica' && activeStatuses.includes(status)) critical += 1;

    if (t.resolved_at && t.created_date) {
      const start = parseStoredTimestamp(t.created_date);
      const end = parseStoredTimestamp(t.resolved_at);
      if (start && end && end.getTime() >= start.getTime()) {
        resolutionSum += (end.getTime() - start.getTime()) / 3600000;
        resolutionCount += 1;
      }
    }
  });

  const ratingValues = linkedRatings
    .map((r) => Number(r.rating))
    .filter((v) => isFinite(v) && v > 0);

  const categoryRows = Object.entries(categoryLabels)
    .map(([key, label]) => ({ key, label, count: categoryCount[key], percent: percent(categoryCount[key], total) }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count);
  if (categoryUnclassified > 0) {
    categoryRows.push({ key: '__unclassified__', label: 'Não classificada', count: categoryUnclassified, percent: percent(categoryUnclassified, total) });
  }

  const priorityRows = ['critica', 'alta', 'media', 'baixa'].map((key) => ({
    key,
    label: priorityLabels[key],
    count: priorityCount[key],
    percent: percent(priorityCount[key], total),
  }));
  if (priorityUnclassified > 0) {
    priorityRows.push({ key: '__unclassified__', label: 'Não classificada', count: priorityUnclassified, percent: percent(priorityUnclassified, total) });
  }

  const statusRows = Object.entries(statusCount)
    .map(([key, count]) => ({
      key,
      label: key === '__unclassified__' ? 'Não informado' : (statusLabels[key] || key),
      count,
      percent: percent(count, total),
    }))
    .sort((a, b) => b.count - a.count);

  const sectorRows = Object.entries(sectorCount)
    .map(([label, count]) => ({ key: label, label, count, percent: percent(count, total) }))
    .sort((a, b) => b.count - a.count);

  const technicianRows = Object.entries(technicianCount)
    .map(([label, count]) => ({ key: label, label, count, percent: percent(count, total) }))
    .sort((a, b) => b.count - a.count);

  return {
    total,
    pending,
    inProgress,
    closed,
    canceled,
    critical,
    statusRows,
    avgResolutionHours: resolutionCount ? resolutionSum / resolutionCount : null,
    resolvedCount: resolutionCount,
    avgRating: ratingValues.length ? ratingValues.reduce((a, b) => a + b, 0) / ratingValues.length : null,
    ratingCount: ratingValues.length,
    categoryRows,
    sectorRows,
    priorityRows,
    technicianRows,
    unclassified: {
      category: categoryUnclassified,
      sector: sectorUnclassified,
      priority: priorityUnclassified,
      technician: technicianUnassigned,
    },
  };
}

export function buildAnalysis(report, comparison) {
  const items = [];
  if (!report || report.total === 0) return items;

  const topCategory = report.categoryRows[0];
  if (topCategory) {
    items.push({
      title: 'Categoria com maior volume',
      text: `${topCategory.label} lidera com ${topCategory.count} chamado(s), equivalente a ${formatPercent(topCategory.count, report.total)} do total.`,
    });
  }

  const topSector = report.sectorRows[0];
  if (topSector) {
    items.push({
      title: 'Setor com maior demanda',
      text: `${topSector.label} responde por ${topSector.count} chamado(s), ${formatPercent(topSector.count, report.total)} do total.`,
    });
  }

  const criticalRow = report.priorityRows.find((p) => p.key === 'critica');
  const highRow = report.priorityRows.find((p) => p.key === 'alta');
  items.push({
    title: 'Distribuição por prioridade',
    text: `Crítica: ${criticalRow?.count ?? 0} (${formatPercent(criticalRow?.count ?? 0, report.total)}) · Alta: ${highRow?.count ?? 0} (${formatPercent(highRow?.count ?? 0, report.total)}).`,
  });

  items.push({
    title: 'Situação dos atendimentos',
    text: report.pending === 0
      ? `Nenhum chamado aguardando atendimento; ${report.inProgress} em andamento.`
      : `${report.pending} chamado(s) aguardando atendimento e ${report.inProgress} em andamento.`,
  });

  items.push({
    title: 'Tempo médio de resolução',
    text: report.avgResolutionHours !== null
      ? `${formatHours(report.avgResolutionHours)}, calculado sobre ${report.resolvedCount} chamado(s) com resolução registrada.`
      : 'Não disponível: não há chamados com data de resolução no recorte.',
  });

  items.push({
    title: 'Satisfação dos usuários',
    text: report.avgRating !== null
      ? `Média de ${formatRating(report.avgRating)} com base em ${report.ratingCount} avaliação(ões) registrada(s).`
      : 'Não disponível: não há avaliações registradas para os chamados do recorte.',
  });

  if (comparison && comparison.previous > 0 && comparison.current > 0) {
    const delta = ((comparison.current - comparison.previous) / comparison.previous) * 100;
    items.push({
      title: 'Comparação entre períodos',
      text: `Período atual (${comparison.label}): ${comparison.current} chamados. Período anterior (${comparison.previousLabel}): ${comparison.previous}. Variação de ${delta > 0 ? '+' : ''}${delta.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%.`,
    });
  }

  return items;
}

export function buildSummary(report, periodLabel) {
  if (!report || report.total === 0) {
    return `Não foram registrados chamados no período ${periodLabel}. Os indicadores gerenciais não estão disponíveis para o recorte selecionado.`;
  }
  const parts = [
    `No período ${periodLabel}, o ITSM registrou ${report.total} chamado(s), com ${report.pending} aguardando atendimento e ${report.critical} de prioridade crítica em aberto.`,
  ];
  if (report.categoryRows[0]) parts.push(`A categoria ${report.categoryRows[0].label} concentrou a maior demanda (${report.categoryRows[0].count}).`);
  if (report.sectorRows[0]) parts.push(`O setor ${report.sectorRows[0].label} foi o mais demandante (${report.sectorRows[0].count}).`);
  parts.push(report.avgResolutionHours !== null
    ? `Tempo médio de resolução: ${formatHours(report.avgResolutionHours)}.`
    : 'Tempo médio de resolução: não disponível.');
  parts.push(report.avgRating !== null
    ? `Satisfação média: ${formatRating(report.avgRating)}.`
    : 'Satisfação média: não disponível.');
  return parts.join(' ');
}

export function buildConclusions(report) {
  if (!report || report.total === 0) {
    return [
      'Não há registros suficientes no período selecionado para conclusões gerenciais.',
      'Recomenda-se ampliar o período de análise ou confirmar se os chamados foram registrados no sistema.',
    ];
  }
  const list = [
    `A operação de TI registrou ${report.total} chamados no recorte analisado, dos quais ${report.pending} aguardam atendimento.`,
  ];
  list.push(report.critical > 0
    ? `Existem ${report.critical} chamados de prioridade crítica em aberto, que demandam acompanhamento imediato da equipe técnica.`
    : 'Não há chamados de prioridade crítica em aberto no recorte.');
  list.push(report.avgResolutionHours !== null
    ? `O tempo médio de resolução é de ${formatHours(report.avgResolutionHours)}, com ${report.resolvedCount} chamados possuindo data de resolução registrada.`
    : 'O tempo médio de resolução não está disponível por falta de chamados resolvidos no recorte.');
  list.push(report.avgRating !== null
    ? `A satisfação média registrada é de ${formatRating(report.avgRating)}, com ${report.ratingCount} avaliação(ões).`
    : 'A satisfação não está disponível por ausência de avaliações registradas.');
  return list;
}