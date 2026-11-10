/**
 * Serviço de tempo independente — sincroniza com API de horário oficial (NTP over HTTP)
 * e força todo o sistema a operar em GMT-4 (America/Manaus), ignorando o horário do dispositivo.
 *
 * Fontes consultadas (em ordem de fallback):
 *   1. timeapi.io  (API de tempo oficial, suporta timezone)
 *   2. worldtimeapi.org (espelhos NTP públicos)
 *
 * Mesmo se todas as fontes falharem, a exibição continua em GMT-4 via Intl timeZone,
 * usando o relógio local do dispositivo apenas como último recurso.
 */

export const TARGET_TIMEZONE = 'America/Manaus'; // GMT-4

/**
 * Converte qualquer carimbo vindo do banco em um instante correto.
 *
 * O banco grava os campos nativos (created_date / updated_date) em UTC e SEM
 * indicador de fuso — ex: "2026-11-10T14:09:17.326000". Interpretado como hora
 * local do dispositivo, o valor aparecia horas no futuro. Regra única:
 *   - sem fuso explícito  → é UTC
 *   - com Z ou ±HH:MM     → respeita o fuso informado
 */
export function parseStoredTimestamp(value) {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number') return new Date(value);
  const raw = String(value).trim().replace(/(\.\d{3})\d+/, '$1');
  if (!raw) return null;
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const d = new Date(hasZone ? raw : `${raw}Z`);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Diferença em horas entre dois carimbos, já corrigida pelo fuso correto.
 */
export function hoursBetween(fromValue, toValue = nowDate()) {
  const from = parseStoredTimestamp(fromValue);
  const to = parseStoredTimestamp(toValue) || nowDate();
  if (!from) return 0;
  return (to.getTime() - from.getTime()) / 3600000;
}

// Diferença (ms) entre o instante autoritativo (servidor NTP) e o relógio local do dispositivo.
let serverOffset = 0;
let lastSyncAt = 0;
let lastSyncStatus = 'pending'; // 'pending' | 'synced' | 'error'

const MAX_OFFSET_MS = 24 * 60 * 60 * 1000;

/**
 * As APIs devolvem a hora de parede de Manaus (ex: "2026-11-06T15:52:00.1234567")
 * sem fuso. Sem o offset explícito o navegador interpreta como hora do dispositivo,
 * o que deslocava o relógio em horas. Aqui fixamos o offset -04:00.
 */
function parseManausWallClock(value) {
  if (!value) return null;
  const trimmed = String(value).trim().replace(/(\.\d{3})\d+/, '$1');
  const withOffset = /(Z|[+-]\d{2}:?\d{2})$/.test(trimmed) ? trimmed : `${trimmed}-04:00`;
  const date = new Date(withOffset);
  return isNaN(date.getTime()) ? null : date;
}

const TIME_API_SOURCES = [
  {
    url: 'https://worldtimeapi.org/api/timezone/America/Manaus',
    parse: (data) =>
      typeof data.unixtime === 'number' ? new Date(data.unixtime * 1000) : parseManausWallClock(data.datetime),
  },
  {
    url: 'https://timeapi.io/api/Time/current/zone?timeZone=America/Manaus',
    parse: (data) => parseManausWallClock(data.dateTime),
  },
];

/**
 * Sincroniza o offset com um servidor de tempo oficial.
 * Deve ser chamado no início do app e periodicamente.
 */
export async function syncTime() {
  for (const source of TIME_API_SOURCES) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(source.url, { signal: controller.signal, cache: 'no-store' });
      clearTimeout(timeout);
      if (!res.ok) continue;
      const data = await res.json();
      const serverInstant = source.parse(data);
      if (serverInstant && !isNaN(serverInstant.getTime())) {
        const diff = serverInstant.getTime() - Date.now();
        // Ignora leituras absurdas; mantém o relógio do dispositivo em caso de erro.
        if (!Number.isFinite(diff) || Math.abs(diff) > MAX_OFFSET_MS) continue;
        serverOffset = diff;
        lastSyncAt = Date.now();
        lastSyncStatus = 'synced';
        return true;
      }
    } catch (e) {
      // tenta próxima fonte
      continue;
    }
  }
  lastSyncStatus = 'error';
  return false;
}

export function getSyncStatus() {
  return { status: lastSyncStatus, lastSyncAt, offset: serverOffset };
}

/**
 * Retorna o instante atual autoritativo (corrigido pelo offset NTP).
 */
export function nowDate() {
  return new Date(Date.now() + serverOffset);
}

/**
 * Retorna timestamp ISO representando o horário de parede de Manaus (GMT-4).
 * Usado para gravar timestamps customizados no banco já no fuso correto.
 * Formato: "2026-08-13T10:30:00-04:00"
 */
export function nowManausISO() {
  return toManausISO(nowDate());
}

/**
 * Converte qualquer instante para ISO no fuso de Manaus (com offset -04:00).
 */
export function toManausISO(dateInput) {
  const d = parseStoredTimestamp(dateInput) || nowDate();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TARGET_TIMEZONE,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t)?.value || '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}-04:00`;
}

/**
 * Formata qualquer data (ou o agora autoritativo) no fuso de Manaus.
 * Aceita opções de Intl.DateTimeFormat.
 */
export function formatManaus(dateInput, opts = {}) {
  const d = parseStoredTimestamp(dateInput) || nowDate();
  return d.toLocaleString('pt-BR', { timeZone: TARGET_TIMEZONE, ...opts });
}

/**
 * Retorna somente a data (YYYY-MM-DD) no fuso de Manaus.
 */
export function manausDateOnly(dateInput) {
  const d = parseStoredTimestamp(dateInput) || nowDate();
  return d.toLocaleDateString('sv-SE', { timeZone: TARGET_TIMEZONE });
}

/**
 * Formata para exibição: "dd/MM/yyyy 'às' HH:mm" no fuso de Manaus.
 */
export function formatManausDateTime(dateInput) {
  const d = parseStoredTimestamp(dateInput) || nowDate();
  const parts = new Intl.DateTimeFormat('pt-BR', {
    timeZone: TARGET_TIMEZONE,
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t)?.value || '';
  return `${get('day')}/${get('month')}/${get('year')} às ${get('hour')}:${get('minute')}`;
}

/** "dd/MM/yy HH:mm" */
export function formatManausShortDateTime(dateInput) {
  const d = parseStoredTimestamp(dateInput) || nowDate();
  const p = new Intl.DateTimeFormat('pt-BR', {
    timeZone: TARGET_TIMEZONE,
    day: '2-digit', month: '2-digit', year: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(d);
  const g = (t) => p.find((x) => x.type === t)?.value || '';
  return `${g('day')}/${g('month')}/${g('year')} ${g('hour')}:${g('minute')}`;
}

/** "dd/MM HH:mm" */
export function formatManausDayMonthTime(dateInput) {
  const d = parseStoredTimestamp(dateInput) || nowDate();
  const p = new Intl.DateTimeFormat('pt-BR', {
    timeZone: TARGET_TIMEZONE,
    day: '2-digit', month: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(d);
  const g = (t) => p.find((x) => x.type === t)?.value || '';
  return `${g('day')}/${g('month')} ${g('hour')}:${g('minute')}`;
}

/** "dd/MM" */
export function formatManausDayMonth(dateInput) {
  const d = parseStoredTimestamp(dateInput) || nowDate();
  const p = new Intl.DateTimeFormat('pt-BR', {
    timeZone: TARGET_TIMEZONE, day: '2-digit', month: '2-digit',
  }).formatToParts(d);
  const g = (t) => p.find((x) => x.type === t)?.value || '';
  return `${g('day')}/${g('month')}`;
}

/** "HH:mm" */
export function formatManausClock(dateInput) {
  const d = parseStoredTimestamp(dateInput) || nowDate();
  const p = new Intl.DateTimeFormat('pt-BR', {
    timeZone: TARGET_TIMEZONE, hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(d);
  const g = (t) => p.find((x) => x.type === t)?.value || '';
  return `${g('hour')}:${g('minute')}`;
}

/**
 * Formata para exibição completa: "dd/MM/yyyy HH:mm:ss" no fuso de Manaus.
 */
export function formatManausFull(dateInput) {
  const d = parseStoredTimestamp(dateInput) || nowDate();
  const parts = new Intl.DateTimeFormat('pt-BR', {
    timeZone: TARGET_TIMEZONE,
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t)?.value || '';
  return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')}:${get('second')}`;
}