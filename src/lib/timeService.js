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

// Diferença (ms) entre o instante autoritativo (servidor NTP) e o relógio local do dispositivo.
let serverOffset = 0;
let lastSyncAt = 0;
let lastSyncStatus = 'pending'; // 'pending' | 'synced' | 'error'

const TIME_API_SOURCES = [
  {
    url: 'https://timeapi.io/api/Time/current/zone?timeZone=America/Manaus',
    parse: (data) => (data.dateTime ? new Date(data.dateTime) : null),
  },
  {
    url: 'https://worldtimeapi.org/api/timezone/America/Manaus',
    parse: (data) => (data.datetime ? new Date(data.datetime) : null),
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
        serverOffset = serverInstant.getTime() - Date.now();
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
  const d = dateInput ? new Date(dateInput) : nowDate();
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
  const d = dateInput ? new Date(dateInput) : nowDate();
  return d.toLocaleString('pt-BR', { timeZone: TARGET_TIMEZONE, ...opts });
}

/**
 * Retorna somente a data (YYYY-MM-DD) no fuso de Manaus.
 */
export function manausDateOnly(dateInput) {
  const d = dateInput ? new Date(dateInput) : nowDate();
  return d.toLocaleDateString('sv-SE', { timeZone: TARGET_TIMEZONE });
}

/**
 * Formata para exibição: "dd/MM/yyyy 'às' HH:mm" no fuso de Manaus.
 */
export function formatManausDateTime(dateInput) {
  const d = dateInput ? new Date(dateInput) : nowDate();
  const parts = new Intl.DateTimeFormat('pt-BR', {
    timeZone: TARGET_TIMEZONE,
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t)?.value || '';
  return `${get('day')}/${get('month')}/${get('year')} às ${get('hour')}:${get('minute')}`;
}

/**
 * Formata para exibição completa: "dd/MM/yyyy HH:mm:ss" no fuso de Manaus.
 */
export function formatManausFull(dateInput) {
  const d = dateInput ? new Date(dateInput) : nowDate();
  const parts = new Intl.DateTimeFormat('pt-BR', {
    timeZone: TARGET_TIMEZONE,
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t)?.value || '';
  return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')}:${get('second')}`;
}