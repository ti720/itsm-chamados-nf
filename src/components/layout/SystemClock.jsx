import React from 'react';
import { Clock, Wifi, WifiOff } from 'lucide-react';
import { useTimeSync } from '@/hooks/useTimeSync';
import { formatManaus } from '@/lib/timeService';

/**
 * Relógio do sistema sincronizado via NTP, sempre em GMT-4 (America/Manaus).
 * Exibe data/hora atual e status da sincronização.
 */
export default function SystemClock({ variant = 'sidebar' }) {
  const { now, status } = useTimeSync();
  const synced = status.status === 'synced';

  const timeStr = formatManaus(now, {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  if (variant === 'compact') {
    return (
      <div className="flex items-center gap-1.5 text-xs">
        <Clock className="w-3.5 h-3.5" />
        <span className="font-mono tabular-nums">{timeStr.split(' ').pop()}</span>
        <span className="text-[10px] opacity-60">GMT-4</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-sidebar-accent/60">
      <Clock className="w-4 h-4 text-sidebar-primary flex-shrink-0" />
      <div className="flex flex-col leading-tight min-w-0">
        <span className="text-[11px] font-mono font-semibold tabular-nums text-sidebar-foreground truncate">
          {timeStr}
        </span>
        <span className="text-[9px] text-sidebar-foreground/50 flex items-center gap-1">
          {synced ? (
            <Wifi className="w-2.5 h-2.5 text-green-400" />
          ) : (
            <WifiOff className="w-2.5 h-2.5 text-yellow-400" />
          )}
          GMT-4 · {synced ? 'NTP sincronizado' : 'sincronizando...'}
        </span>
      </div>
    </div>
  );
}