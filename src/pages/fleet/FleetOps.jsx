import React, { useCallback, useEffect, useState } from 'react';
import { Car, AlertTriangle, MapPin, Clock, Gauge, Trash2, FileText } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { fleetApi } from '@/lib/fleetApi';
import { canDelete, canManage, formatDuration, formatKm, formatManaus, TRIP_STATUS } from '@/lib/fleetUtils';
import { useFleet } from '@/lib/FleetContext';
import FleetPhoto from '@/components/fleet/FleetPhoto';
import DeleteRecordDialog from '@/components/fleet/DeleteRecordDialog';
import FleetOpsReport from '@/components/fleet/FleetOpsReport';
import { cn } from '@/lib/utils';

const TABS = [
  { value: 'viagens', label: 'Viagens' },
  { value: 'ocorrencias', label: 'Ocorrências' },
];

export default function FleetOps() {
  const { toast } = useToast();
  const { role } = useFleet();
  const mayDelete = canDelete(role);
  const mayManage = canManage(role);
  const [reportOpen, setReportOpen] = useState(false);
  const [tab, setTab] = useState('viagens');
  const [trips, setTrips] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(null);

  const load = useCallback(async () => {
    try {
      const [tripsData, incidentsData, driversData] = await Promise.all([
        fleetApi.trips.list(),
        fleetApi.trips.incidents(),
        mayManage ? fleetApi.drivers.list() : Promise.resolve({ items: [] }),
      ]);
      setTrips(tripsData.items || []);
      setIncidents(incidentsData.items || []);
      setDrivers(driversData.items || []);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [mayManage]);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async () => {
    try {
      if (deleting.kind === 'viagem') {
        await fleetApi.trips.remove(deleting.record.id);
        toast({ title: 'Viagem excluída', description: deleting.record.protocol });
      } else {
        await fleetApi.trips.removeIncident(deleting.record.id);
        toast({ title: 'Ocorrência excluída' });
      }
      load();
      return true;
    } catch (err) {
      toast({ title: 'Não foi possível excluir', description: err.message, variant: 'destructive' });
      return false;
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">Operação da frota</h1>
          <p className="text-xs text-muted-foreground">
            Viagens registradas pelos motoristas e ocorrências encaminhadas à gestão.
          </p>
        </div>
        {mayManage && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setReportOpen(true)}
            disabled={loading || (trips.length === 0 && incidents.length === 0)}
          >
            <FileText className="w-4 h-4" /> Relatório
          </Button>
        )}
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
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-md border border-border px-2 py-0.5 text-[10px] font-semibold">
                        {TRIP_STATUS[trip.status] || trip.status}
                      </span>
                      {mayDelete && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                          onClick={() => setDeleting({ kind: 'viagem', record: trip })}
                          aria-label="Excluir viagem"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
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
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-muted-foreground">{formatManaus(incident.occurred_at)}</span>
                    {mayDelete && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => setDeleting({ kind: 'ocorrencia', record: incident })}
                        aria-label="Excluir ocorrência"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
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

      <FleetOpsReport
        open={reportOpen}
        onOpenChange={setReportOpen}
        trips={trips}
        incidents={incidents}
        drivers={drivers}
      />

      <DeleteRecordDialog
        open={!!deleting}
        onOpenChange={(value) => { if (!value) setDeleting(null); }}
        title={deleting?.kind === 'viagem' ? `Excluir viagem ${deleting?.record?.protocol || ''}?` : 'Excluir ocorrência?'}
        description={
          deleting?.kind === 'viagem'
            ? 'O registro da viagem será removido definitivamente. Esta ação não pode ser desfeita.'
            : 'O registro da ocorrência será removido definitivamente. Esta ação não pode ser desfeita.'
        }
        onConfirm={remove}
      />
    </div>
  );
}