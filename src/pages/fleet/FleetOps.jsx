import React, { useEffect, useState } from 'react';
import { Car, AlertTriangle, MapPin, Clock, Gauge } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { fleetApi } from '@/lib/fleetApi';
import { formatDuration, formatKm, formatManaus, TRIP_STATUS } from '@/lib/fleetUtils';
import FleetPhoto from '@/components/fleet/FleetPhoto';
import { cn } from '@/lib/utils';

const TABS = [
  { value: 'viagens', label: 'Viagens' },
  { value: 'ocorrencias', label: 'Ocorrências' },
];

export default function FleetOps() {
  const [tab, setTab] = useState('viagens');
  const [trips, setTrips] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const [tripsData, incidentsData] = await Promise.all([
          fleetApi.trips.list(),
          fleetApi.trips.incidents(),
        ]);
        setTrips(tripsData.items || []);
        setIncidents(incidentsData.items || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-4">
      <div>
        <h1 className="text-lg font-semibold">Operação da frota</h1>
        <p className="text-xs text-muted-foreground">
          Viagens registradas pelos motoristas e ocorrências encaminhadas à gestão.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        {TABS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setTab(option.value)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
              tab === option.value
                ? 'border-primary/40 bg-primary/10 text-primary'
                : 'border-border text-muted-foreground hover:bg-accent'
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground py-10 text-center">Carregando registros...</p>
      ) : tab === 'viagens' ? (
        trips.length === 0 ? (
          <Card className="border-dashed shadow-none">
            <CardContent className="p-10 text-center text-xs text-muted-foreground">
              Nenhuma viagem registrada até o momento.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {trips.map((trip) => (
              <Card key={trip.id} className="border-border/70 shadow-sm">
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold flex items-center gap-1.5">
                        <Car className="w-4 h-4" /> {trip.vehicle_plate}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {trip.vehicle_label || 'Veículo'} · {trip.protocol}
                      </p>
                    </div>
                    <span className="rounded-md border border-border px-2 py-0.5 text-[10px] font-semibold">
                      {TRIP_STATUS[trip.status] || trip.status}
                    </span>
                  </div>
                  <p className="text-xs flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 mt-0.5 text-muted-foreground shrink-0" />
                    <span>{trip.destination}</span>
                  </p>
                  <p className="text-[11px] text-muted-foreground">Motorista: {trip.driver_name}</p>
                  <div className="grid grid-cols-2 gap-1 text-[11px] text-muted-foreground">
                    <p className="flex items-center gap-1"><Clock className="w-3 h-3" /> {formatManaus(trip.started_at)}</p>
                    <p>
                      {trip.ended_at
                        ? `Duração: ${formatDuration(trip.started_at, trip.ended_at)}`
                        : `Em andamento: ${formatDuration(trip.started_at)}`}
                    </p>
                    <p className="flex items-center gap-1"><Gauge className="w-3 h-3" /> {formatKm(trip.start_odometer)} → {formatKm(trip.end_odometer)}</p>
                    <p>Distância: {formatKm(trip.distance_km)}</p>
                  </div>
                  {trip.signature_name && (
                    <p className="text-[10px] text-muted-foreground">Devolução confirmada por {trip.signature_name}</p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : incidents.length === 0 ? (
        <Card className="border-dashed shadow-none">
          <CardContent className="p-10 text-center text-xs text-muted-foreground">
            Nenhuma ocorrência registrada.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {incidents.map((incident) => (
            <Card key={incident.id} className="border-border/70 shadow-sm">
              <CardContent className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-warning" /> {incident.vehicle_plate || 'Veículo'}
                  </p>
                  <span className="text-[10px] text-muted-foreground">{formatManaus(incident.occurred_at)}</span>
                </div>
                <p className="text-xs">{incident.description}</p>
                <p className="text-[11px] text-muted-foreground">Motorista: {incident.driver_name}</p>
                {incident.location_label && (
                  <p className="text-[11px] text-muted-foreground">{incident.location_label}</p>
                )}
                {incident.latitude && incident.longitude && (
                  <a
                    className="text-[11px] text-primary underline"
                    href={`https://www.google.com/maps/search/?api=1&query=${incident.latitude},${incident.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Ver localização no mapa
                  </a>
                )}
                {incident.photos?.length > 0 && (
                  <div className="flex gap-1.5 flex-wrap">
                    {incident.photos.map((photo) => (
                      <FleetPhoto
                        key={photo}
                        fileUri={photo}
                        alt="Ocorrência"
                        className="w-16 h-16 rounded object-cover border border-border"
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}