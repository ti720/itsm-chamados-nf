import React from 'react';
import { BellRing, Car, MapPin, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatManaus } from '@/lib/fleetUtils';

// Sinal luminoso e sonoro das solicitações encaminhadas ao motorista.
export default function DriverRequestAlert({ items, newIds = [], soundEnabled, onEnableSound, onPlayAlert }) {
  if (!items || items.length === 0) return null;

  return (
    <Card className="border-warning/60 bg-warning/10 shadow-sm">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start gap-2">
          <span className="relative flex h-2.5 w-2.5 mt-1.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-warning opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-warning" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold flex items-center gap-1.5">
              <BellRing className="w-4 h-4" /> {items.length} solicitação(ões) aguardando aprovação
            </p>
            <p className="text-[11px] text-muted-foreground">
              A viagem só pode ser iniciada depois que a gestão da frota aprovar.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.id} className="rounded-lg border border-warning/40 bg-card p-2.5 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold flex items-center gap-1.5">
                  <Car className="w-3.5 h-3.5" /> {item.vehicle_plate} · {item.vehicle_label || 'Veículo'}
                </p>
                {newIds.includes(item.id) && (
                  <span className="rounded-full bg-warning text-warning-foreground px-2 py-0.5 text-[10px] font-semibold">
                    Nova
                  </span>
                )}
              </div>
              <p className="text-[11px] flex items-start gap-1.5">
                <MapPin className="w-3 h-3 mt-0.5 text-muted-foreground shrink-0" />
                <span>{item.destination}</span>
              </p>
              <p className="text-[10px] text-muted-foreground">
                {item.protocol} · {item.requester_name || 'Solicitante'} · {formatManaus(item.created_date)}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {soundEnabled ? (
            <Button size="sm" variant="outline" onClick={onPlayAlert}>
              <Volume2 className="w-4 h-4" /> Tocar alerta
            </Button>
          ) : (
            <Button size="sm" onClick={onEnableSound}>
              <Volume2 className="w-4 h-4" /> Ativar sinal sonoro
            </Button>
          )}
          {!soundEnabled && (
            <span className="text-[10px] text-muted-foreground">
              O navegador só libera o som depois de um toque.
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}