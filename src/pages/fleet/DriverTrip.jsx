import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Car,
  MapPin,
  Clock,
  Gauge,
  Fuel,
  ClipboardCheck,
  Navigation,
  AlertTriangle,
  Flag,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { fleetApi } from '@/lib/fleetApi';
import { formatDuration, formatKm, formatManaus, TRIP_STATUS } from '@/lib/fleetUtils';
import FinishTripDialog from '@/components/fleet/FinishTripDialog';
import FleetPhoto from '@/components/fleet/FleetPhoto';

export default function DriverTrip() {
  const { tripId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [finishOpen, setFinishOpen] = useState(false);
  const [, setTick] = useState(0);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setData(await fleetApi.trips.trip(tripId));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [tripId]);

  const active = data?.trip?.status === 'em_andamento';

  useEffect(() => {
    if (!active) return undefined;
    const interval = setInterval(() => setTick((value) => value + 1), 30000);
    return () => clearInterval(interval);
  }, [active]);

  if (loading) return <p className="p-6 text-sm text-muted-foreground text-center">Carregando viagem...</p>;
  if (error) {
    return (
      <div className="p-4">
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>
      </div>
    );
  }

  const { trip, checklists = [], fuelings = [], incidents = [] } = data;
  const departure = checklists.find((item) => item.type === 'saida');
  const retorno = checklists.find((item) => item.type === 'retorno');
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(trip.destination || '')}`;
  const wazeUrl = `https://waze.com/ul?q=${encodeURIComponent(trip.destination || '')}&navigate=yes`;

  return (
    <div className="p-4 space-y-4">
      <Link to="/frota/motorista" className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <ArrowLeft className="w-3.5 h-3.5" /> Voltar
      </Link>

      <Card className="shadow-sm">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold flex items-center gap-1.5">
                <Car className="w-4 h-4" /> {trip.vehicle_plate} · {trip.vehicle_label}
              </p>
              <p className="text-[11px] text-muted-foreground">{trip.protocol}</p>
            </div>
            <span className="rounded-md border border-border px-2 py-0.5 text-[10px] font-semibold">
              {TRIP_STATUS[trip.status] || trip.status}
            </span>
          </div>

          <p className="text-xs flex items-start gap-1.5">
            <MapPin className="w-3.5 h-3.5 mt-0.5 text-muted-foreground shrink-0" />
            <span className="font-medium">{trip.destination}</span>
          </p>

          <div className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
            <p className="flex items-center gap-1"><Clock className="w-3 h-3" /> {formatManaus(trip.started_at)}</p>
            <p>{active ? `Tempo: ${formatDuration(trip.started_at)}` : `Duração: ${formatDuration(trip.started_at, trip.ended_at)}`}</p>
            <p className="flex items-center gap-1"><Gauge className="w-3 h-3" /> KM inicial: {formatKm(trip.start_odometer)}</p>
            <p className="flex items-center gap-1"><Fuel className="w-3 h-3" /> Comb.: {trip.start_fuel_percent ?? '—'}%</p>
            {!active && (
              <>
                <p>KM final: {formatKm(trip.end_odometer)}</p>
                <p>Distância: {formatKm(trip.distance_km)}</p>
              </>
            )}
          </div>
          {!active && trip.signature_name && (
            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-success" /> Devolução confirmada por {trip.signature_name}
            </p>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-2">
        <a href={mapsUrl} target="_blank" rel="noreferrer">
          <Button variant="outline" className="w-full" size="sm">
            <Navigation className="w-4 h-4" /> Google Maps
          </Button>
        </a>
        <a href={wazeUrl} target="_blank" rel="noreferrer">
          <Button variant="outline" className="w-full" size="sm">
            <Navigation className="w-4 h-4" /> Waze
          </Button>
        </a>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Link to={`/frota/motorista/checklist/${trip.id}/saida`}>
          <Button variant="secondary" className="w-full h-full flex-col gap-0.5 py-3" size="sm">
            <ClipboardCheck className="w-4 h-4" />
            <span className="text-[11px]">Checklist de saída</span>
            <span className="text-[10px] text-muted-foreground">
              {departure ? `${departure.ok_count} ok · ${departure.issue_count} avaria(s)` : 'Pendente'}
            </span>
          </Button>
        </Link>
        <Link to={`/frota/motorista/checklist/${trip.id}/retorno`}>
          <Button variant="secondary" className="w-full h-full flex-col gap-0.5 py-3" size="sm">
            <ClipboardCheck className="w-4 h-4" />
            <span className="text-[11px]">Checklist de retorno</span>
            <span className="text-[10px] text-muted-foreground">
              {retorno ? `${retorno.ok_count} ok · ${retorno.issue_count} avaria(s)` : 'Pendente'}
            </span>
          </Button>
        </Link>
        <Link to={`/frota/motorista/abastecimento/${trip.id}`}>
          <Button variant="outline" className="w-full" size="sm" disabled={!active}>
            <Fuel className="w-4 h-4" /> Abastecimento
          </Button>
        </Link>
        <Link to={`/frota/motorista/ocorrencia/${trip.id}`}>
          <Button variant="outline" className="w-full" size="sm">
            <AlertTriangle className="w-4 h-4" /> Ocorrência
          </Button>
        </Link>
      </div>

      {active && (
        <Button className="w-full" onClick={() => setFinishOpen(true)}>
          <Flag className="w-4 h-4" /> Encerrar viagem
        </Button>
      )}

      {fuelings.length > 0 && (
        <Card className="shadow-none">
          <CardContent className="p-4 space-y-2">
            <p className="text-xs font-semibold">Abastecimentos</p>
            {fuelings.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-2 text-[11px] border-t border-border pt-2 first:border-0 first:pt-0">
                <div>
                  <p className="font-medium">{item.fuel_type} · {item.liters} L · R$ {item.amount}</p>
                  <p className="text-muted-foreground">{formatManaus(item.occurred_at)} · KM {item.odometer}</p>
                </div>
                {item.receipt_photo && (
                  <FleetPhoto
                    fileUri={item.receipt_photo}
                    alt="Comprovante"
                    className="w-10 h-10 rounded object-cover border border-border"
                  />
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {incidents.length > 0 && (
        <Card className="shadow-none">
          <CardContent className="p-4 space-y-3">
            <p className="text-xs font-semibold">Ocorrências registradas</p>
            {incidents.map((item) => (
              <div key={item.id} className="space-y-1 border-t border-border pt-2 first:border-0 first:pt-0">
                <p className="text-[11px]">{item.description}</p>
                <p className="text-[10px] text-muted-foreground">{formatManaus(item.occurred_at)}</p>
                {item.photos?.length > 0 && (
                  <div className="flex gap-1.5">
                    {item.photos.map((photo) => (
                      <FleetPhoto
                        key={photo}
                        fileUri={photo}
                        alt="Ocorrência"
                        className="w-12 h-12 rounded object-cover border border-border"
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <FinishTripDialog
        open={finishOpen}
        onOpenChange={setFinishOpen}
        trip={trip}
        hasReturnChecklist={!!retorno}
        onFinished={load}
      />
    </div>
  );
}