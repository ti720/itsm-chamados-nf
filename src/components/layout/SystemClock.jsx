import React from 'react';
import { Clock, Wifi, WifiOff } from 'lucide-react';
import { useTimeSync } from '@/hooks/useTimeSync';
import { TARGET_TIMEZONE } from '@/lib/timeService';

/**
 * Relógio do sistema, sempre no horário local de Manaus (GMT-4),
 * atualizado a cada segundo — independente do fuso do dispositivo.
 */
const timeFormatter = new Intl.DateTimeFormat('pt-BR', {
  timeZone: TARGET_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  timeZone: TARGET_TIMEZONE,
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
});

export default function SystemClock({ variant = 'sidebar' }) {
  const { now, status } = useTimeSync();
  const synced = status.status === 'synced';
  const timeStr = timeFormatter.format(now);
  const dateStr = dateFormatter.format(now);

  if (variant === 'compact') {
    return (
      <div className="flex flex-col items-end leading-tight">
        <span className="font-mono font-semibold tabular-nums">{timeStr}</span>
        <span className="text-[10px] opacity-70 flex items-center gap-1 whitespace-nowrap">
          {synced ? (
            <Wifi className="w-2.5 h-2.5 text-green-500" />
          ) : (
            <WifiOff className="w-2.5 h-2.5 text-yellow-500" />
          )}
          {dateStr} · GMT-4
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-sidebar-accent/60">
      <Clock className="w-4 h-4 text-sidebar-primary flex-shrink-0" />
      <div className="flex flex-col leading-tight min-w-0">
        <span className="text-[11px] font-mono font-semibold tabular-nums text-sidebar-foreground truncate">
          {dateStr} · {timeStr}
        </span>
        <span className="text-[9px] text-sidebar-foreground/50 flex items-center gap-1">
          {synced ? (
            <Wifi className="w-2.5 h-2.5 text-green-400" />
          ) : (
            <WifiOff className="w-2.5 h-2.5 text-yellow-400" />
          )}
          Hora local GMT-4 · {synced ? 'NTP sincronizado' : 'sincronizando...'}
        </span>
      </div>
    </div>
  );
}