import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Car,
  MapPin,
  Clock,
  Gauge,
  Fuel,
  Navigation,
  AlertTriangle,
  Flag,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { fleetApi } from '@/lib/fleetApi';
import { formatDuration, formatKm, formatManaus, TRIP_STATUS } from '@/lib/fleetUtils';
import FinishTripDialog from '@/components/fleet/FinishTripDialog';
import FleetPhoto from '@/components/fleet/FleetPhoto';
import { cn } from '@/lib/utils';

function StepBadge({ index, done, locked }) {
  return (
    <span
      className={cn(
        'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold',
        done
          ? 'border-success/40 bg-success/15 text-success'
          : locked
            ? 'border-border bg-muted text-muted-foreground'
            : 'border-primary/40 bg-primary/10 text-primary'
      )}
    >
      {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : locked ? <Lock className="w-3 h-3" /> : index}
    </span>
  );
}

export default function DriverTrip() {
  const { tripId } = useParams();
  const navigate = useNavigate();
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

      <Card className="shadow-none">
        <CardContent className="p-4 space-y-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Etapas da viagem</p>

          <div className="flex items-start gap-3">
            <StepBadge index="1" done={!!departure} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold">Checklist de saída</p>
              <p className="text-[10px] text-muted-foreground">
                {departure
                  ? `Concluído · ${departure.ok_count} ok · ${departure.issue_count} avaria(s)`
                  : 'Obrigatório antes de rodar com o veículo.'}
              </p>
            </div>
            <Link to={`/frota/motorista/checklist/${trip.id}/saida`}>
              <Button size="sm" variant={departure ? 'outline' : 'default'}>
                {departure ? 'Revisar' : 'Fazer agora'}
              </Button>
            </Link>
          </div>

          <div className="flex items-start gap-3 border-t border-border pt-3">
            <StepBadge index="2" done={!!retorno} locked={!departure} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold">Checklist de retorno</p>
              <p className="text-[10px] text-muted-foreground">
                {retorno
                  ? `Concluído · ${retorno.ok_count} ok · ${retorno.issue_count} avaria(s)`
                  : departure
                    ? 'Obrigatório antes de encerrar a viagem.'
                    : 'Liberado após o checklist de saída.'}
              </p>
            </div>
            {departure ? (
              <Link to={`/frota/motorista/checklist/${trip.id}/retorno`}>
                <Button size="sm" variant={retorno ? 'outline' : 'default'}>
                  {retorno ? 'Revisar' : 'Fazer agora'}
                </Button>
              </Link>
            ) : (
              <Button size="sm" variant="outline" disabled>
                <Lock className="w-3.5 h-3.5" /> Bloqueado
              </Button>
            )}
          </div>

          {active && (
            <div className="flex items-start gap-3 border-t border-border pt-3">
              <StepBadge index="3" locked={!(departure && retorno)} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold">Encerrar viagem</p>
                <p className="text-[10px] text-muted-foreground">
                  {departure && retorno
                    ? 'Informe KM final, combustível e assinatura.'
                    : 'Liberado após os dois checklists.'}
                </p>
              </div>
              <Button size="sm" disabled={!(departure && retorno)} onClick={() => setFinishOpen(true)}>
                <Flag className="w-3.5 h-3.5" /> Encerrar
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="space-y-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Durante a viagem</p>
        <div className="grid grid-cols-2 gap-2">
          <Link to={`/frota/motorista/abastecimento/${trip.id}`}>
            <Button variant="outline" className="w-full" size="sm" disabled={!active}>
              <Fuel className="w-4 h-4" /> Abastecimento
            </Button>
          </Link>
          <Link to={`/frota/motorista/ocorrencia/${trip.id}`}>
            <Button variant="outline" className="w-full" size="sm" disabled={!active}>
              <AlertTriangle className="w-4 h-4" /> Ocorrência
            </Button>
          </Link>
        </div>
      </div>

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
        onFinished={() => navigate('/frota/motorista')}
      />
    </div>
  );
}