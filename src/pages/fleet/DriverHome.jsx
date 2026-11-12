import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Play,
  ClipboardCheck,
  Navigation,
  Fuel,
  AlertTriangle,
  MapPin,
  Car,
  Clock,
  ShieldAlert,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { fleetApi } from '@/lib/fleetApi';
import { formatDuration, formatKm, formatManaus } from '@/lib/fleetUtils';
import StartTripDialog from '@/components/fleet/StartTripDialog';
import DriverRequestAlert from '@/components/fleet/DriverRequestAlert';
import { enableAlertSound, playAlertSignal } from '@/lib/alertSignal';

// Intervalo de consulta das solicitações encaminhadas ao motorista (sinal
// luminoso e sonoro na área operacional).
const POLL_MS = 30000;

function QuickTile({ icon: Icon, label, hint, to, href }) {
  const body = (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 h-full">
      <span className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
        <Icon className="w-4 h-4" />
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-semibold">{label}</span>
        <span className="block text-[10px] text-muted-foreground">{hint}</span>
      </span>
    </div>
  );

  if (to) return <Link to={to}>{body}</Link>;
  if (href) {
    return (
      <a href={href} target="_blank" rel="noreferrer">
        {body}
      </a>
    );
  }
  return <div className="opacity-50 cursor-not-allowed">{body}</div>;
}

export default function DriverHome() {
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [startOpen, setStartOpen] = useState(false);
  const [initialReservation, setInitialReservation] = useState('');
  const [newRequestIds, setNewRequestIds] = useState([]);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const seenRequests = useRef(null);
  const soundRef = useRef(false);

  const applyBoard = (data, initial) => {
    setBoard(data);
    const pending = data?.pendingRequests || [];
    const ids = new Set(pending.map((item) => item.id));
    if (initial || !seenRequests.current) {
      seenRequests.current = ids;
      return;
    }
    const fresh = pending.filter((item) => !seenRequests.current.has(item.id)).map((item) => item.id);
    seenRequests.current = ids;
    if (fresh.length > 0) {
      setNewRequestIds(fresh);
      if (soundRef.current) playAlertSignal(3);
    }
  };

  const load = async (initial = false) => {
    if (initial) setLoading(true);
    setError('');
    try {
      applyBoard(await fleetApi.trips.board(), initial);
    } catch (err) {
      if (initial) setError(err.message);
    } finally {
      if (initial) setLoading(false);
    }
  };

  useEffect(() => {
    load(true);
    const timer = setInterval(() => load(false), POLL_MS);
    return () => clearInterval(timer);
  }, []);

  const enableSound = () => {
    const ready = enableAlertSound();
    soundRef.current = ready;
    setSoundEnabled(ready);
    if (ready) playAlertSignal(2);
  };

  if (loading) {
    return <p className="p-6 text-sm text-muted-foreground text-center">Carregando sua área...</p>;
  }

  if (error) {
    return (
      <div className="p-4">
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {error}
        </div>
      </div>
    );
  }

  const trip = board?.activeTrip;
  const reservations = board?.reservations || [];
  const destination = trip?.destination || '';
  const mapsUrl = destination
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`
    : '';

  const openStart = (reservationId) => {
    setInitialReservation(reservationId || '');
    setStartOpen(true);
  };

  return (
    <div className="p-4 space-y-4">
      <div className="rounded-2xl bg-gradient-to-br from-primary to-primary/85 text-primary-foreground p-5">
        <p className="text-[11px] uppercase tracking-[0.18em] opacity-75">Driver-Nortefilm</p>
        <h1 className="text-lg font-bold mt-1">
          Olá, {board?.driver?.full_name || 'Motorista'}
        </h1>
        <p className="text-xs opacity-80 mt-1">
          {trip ? 'Você está em viagem. Acompanhe os registros abaixo.' : 'Pronto para iniciar a próxima viagem?'}
        </p>
      </div>

      {!board?.driver && (
        <Card className="border-warning/40 bg-warning/5 shadow-none">
          <CardContent className="p-4 flex gap-2">
            <ShieldAlert className="w-4 h-4 text-warning shrink-0 mt-0.5" />
            <p className="text-xs">
              Seu cadastro de motorista não foi encontrado. Procure a gestão da frota para liberar o início de viagens.
            </p>
          </CardContent>
        </Card>
      )}

      <DriverRequestAlert
        items={board?.pendingRequests || []}
        newIds={newRequestIds}
        soundEnabled={soundEnabled}
        onEnableSound={enableSound}
        onPlayAlert={() => playAlertSignal(3)}
      />

      {trip ? (
        <Card className="border-primary/30 shadow-sm">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">Viagem em andamento</p>
                <p className="text-sm font-semibold flex items-center gap-1.5">
                  <Car className="w-4 h-4" /> {trip.vehicle_plate} · {trip.vehicle_label}
                </p>
              </div>
              <span className="text-[10px] text-muted-foreground">{trip.protocol}</span>
            </div>
            <p className="text-xs flex items-start gap-1.5">
              <MapPin className="w-3.5 h-3.5 mt-0.5 text-muted-foreground shrink-0" />
              <span className="font-medium">{trip.destination}</span>
            </p>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
              <p className="flex items-center gap-1"><Clock className="w-3 h-3" /> Saída: {formatManaus(trip.started_at)}</p>
              <p>Tempo: {formatDuration(trip.started_at)}</p>
            </div>
            <Link to={`/frota/motorista/viagem/${trip.id}`}>
              <Button className="w-full" size="sm">
                Acompanhar viagem <ChevronRight className="w-4 h-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            Reservas prontas para uso
          </p>
          {reservations.length === 0 ? (
            <Card className="border-dashed shadow-none">
              <CardContent className="p-6 text-center space-y-1">
                <Car className="w-7 h-7 text-muted-foreground mx-auto" />
                <p className="text-sm font-medium">Nenhuma reserva aprovada vigente</p>
                <p className="text-[11px] text-muted-foreground">
                  Só é possível iniciar viagem com reserva aprovada e veículo disponível.
                </p>
              </CardContent>
            </Card>
          ) : (
            reservations.map((item) => (
              <Card key={item.id} className="shadow-sm">
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{item.vehicle_plate} · {item.vehicle_label}</p>
                      <p className="text-[11px] text-muted-foreground">{item.protocol}</p>
                    </div>
                    <span className="text-[10px] text-muted-foreground">{item.odometer ? `${formatKm(item.odometer)}` : ''}</span>
                  </div>
                  <p className="text-xs flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 mt-0.5 text-muted-foreground shrink-0" />
                    <span>{item.destination}</span>
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Data e hora são registradas no checklist de saída.
                  </p>
                  <Button size="sm" className="w-full" onClick={() => openStart(item.id)}>
                    <Play className="w-4 h-4" /> Iniciar viagem
                  </Button>
                </CardContent>
              </Card>
            ))
          )}

        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <QuickTile
          icon={ClipboardCheck}
          label="Checklist"
          hint={trip ? 'Vistoria de saída e retorno' : 'Disponível em viagem'}
          to={trip ? `/frota/motorista/viagem/${trip.id}` : null}
        />
        <QuickTile
          icon={Navigation}
          label="Navegação"
          hint={trip ? 'Google Maps ou Waze' : 'Disponível em viagem'}
          href={trip ? mapsUrl : ''}
        />
        <QuickTile
          icon={Fuel}
          label="Abastecimento"
          hint={trip ? 'Registrar litros e valor' : 'Disponível em viagem'}
          to={trip ? `/frota/motorista/abastecimento/${trip.id}` : null}
        />
        <QuickTile
          icon={AlertTriangle}
          label="Ocorrências"
          hint={trip ? 'Reportar problema' : 'Disponível em viagem'}
          to={trip ? `/frota/motorista/ocorrencia/${trip.id}` : null}
        />
      </div>

      {(board?.lastTrips || []).length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Últimas viagens</p>
          {board.lastTrips.map((item) => (
            <Link key={item.id} to={`/frota/motorista/viagem/${item.id}`}>
              <Card className="shadow-none">
                <CardContent className="p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{item.vehicle_plate} · {item.destination}</p>
                    <p className="text-[10px] text-muted-foreground">{formatManaus(item.started_at)}</p>
                  </div>
                  <span className="text-[11px] text-muted-foreground shrink-0">{formatKm(item.distance_km)}</span>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <StartTripDialog
        open={startOpen}
        onOpenChange={setStartOpen}
        reservations={reservations}
        initialId={initialReservation}
        driverName={board?.driver?.full_name || ''}
        onStarted={() => load()}
      />
    </div>
  );
}