import { useState, useEffect } from 'react';
import { syncTime, nowDate, getSyncStatus } from '@/lib/timeService';

/**
 * Hook que sincroniza o relógio com servidor NTP oficial periodicamente
 * e expõe o instante atual autoritativo (em GMT-4 America/Manaus) atualizando a cada segundo.
 */
export function useTimeSync() {
  const [now, setNow] = useState(() => nowDate());
  const [status, setStatus] = useState(() => getSyncStatus());

  useEffect(() => {
    let active = true;

    syncTime().then(() => {
      if (active) {
        setStatus(getSyncStatus());
        setNow(nowDate());
      }
    });

    // Re-sincroniza a cada 5 minutos
    const syncInterval = setInterval(() => {
      syncTime().then(() => {
        if (active) setStatus(getSyncStatus());
      });
    }, 5 * 60 * 1000);

    // Tick a cada segundo para o relógio visual
    const tickInterval = setInterval(() => {
      if (active) setNow(nowDate());
    }, 1000);

    return () => {
      active = false;
      clearInterval(syncInterval);
      clearInterval(tickInterval);
    };
  }, []);

  return { now, status };
}