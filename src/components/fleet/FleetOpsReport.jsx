import React from 'react';
import { Printer, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { base44 } from '@/api/base44Client';
import { formatDuration, formatKm, formatManaus, TRIP_STATUS } from '@/lib/fleetUtils';
import FleetPhoto from '@/components/fleet/FleetPhoto';

const esc = (value) =>
  String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const TRIP_HEADERS = [
  'Protocolo',
  'Veículo',
  'Motorista',
  'Destino',
  'Saída',
  'Retorno',
  'Duração',
  'KM inicial',
  'KM final',
  'Distância',
  'Situação',
];

const INCIDENT_HEADERS = ['Data', 'Veículo', 'Motorista', 'Descrição', 'Localização'];

function tripRow(trip) {
  return [
    trip.protocol || '—',
    trip.vehicle_plate || '—',
    trip.driver_name || '—',
    trip.destination || '—',
    formatManaus(trip.started_at),
    trip.ended_at ? formatManaus(trip.ended_at) : 'Em andamento',
    taskDuration(trip),
    formatKm(trip.start_odometer),
    formatKm(trip.end_odometer),
    formatKm(trip.distance_km),
    TRIP_STATUS[trip.status] || trip.status || '—',
  ];
}

function taskDuration(trip) {
  return trip.ended_at
    ? formatDuration(trip.started_at, trip.ended_at)
    : `Em andamento: ${formatDuration(trip.started_at)}`;
}

function incidentRow(incident) {
  return [
    formatManaus(incident.occurred_at),
    incident.vehicle_plate || '—',
    incident.driver_name || '—',
    incident.description || '—',
    incident.latitude && incident.longitude
      ? `${Number(incident.latitude).toFixed(5)}, ${Number(incident.longitude).toFixed(5)}`
      : '—',
  ];
}

function minutesBetween(startIso, endIso) {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return Math.round((end - start) / 60000);
}

function durationLabel(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours}h ${String(minutes).padStart(2, '0')}min` : `${minutes}min`;
}

export default function FleetOpsReport({ open, onOpenChange, trips, incidents, drivers = [] }) {
  const photoByDriver = new Map(drivers.filter((driver) => driver.photo).map((driver) => [driver.id, driver.photo]));
  const photoFor = (trip) =>
    (trip?.driver_record_id && photoByDriver.get(trip.driver_record_id)) || '';

  const finished = trips.filter((trip) => trip.status === 'finalizada');
  const running = trips.filter((trip) => trip.status === 'em_andamento');
  const totalDistance = finished.reduce((sum, trip) => sum + (Number(trip.distance_km) || 0), 0);
  const totalMinutes = finished.reduce(
    (sum, trip) => sum + minutesBetween(trip.started_at, trip.ended_at),
    0
  );

  const indicators = [
    { label: 'Viagens', value: trips.length },
    { label: 'Finalizadas', value: finished.length },
    { label: 'Em andamento', value: running.length },
    { label: 'Distância total', value: formatKm(totalDistance) },
    { label: 'Tempo em viagem', value: durationLabel(totalMinutes) },
    { label: 'Ocorrências', value: incidents.length },
  ];

  const print = async () => {
    const uris = [...new Set(trips.map(photoFor).filter(Boolean))];
    const signed = {};
    await Promise.allSettled(
      uris.map(async (uri) => {
        const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({
          file_uri: uri,
          expires_in: 600,
        });
        signed[uri] = signed_url;
      })
    );

    const tripRows = trips
      .map((trip) => {
        const photo = photoFor(trip);
        return `<tr>${tripRow(trip)
          .map((value, index) =>
            index === 2 && signed[photo]
              ? `<td><img class="avatar" src="${esc(signed[photo])}" alt="" />${esc(value)}</td>`
              : `<td>${esc(value)}</td>`
          )
          .join('')}</tr>`;
      })
      .join('');
    const incidentRows = incidents
      .map(
        (incident) =>
          `<tr>${incidentRow(incident).map((value) => `<td>${esc(value)}</td>`).join('')}</tr>`
      )
      .join('');
    const summary = indicators
      .map((item) => `<span class="kpi"><b>${esc(item.value)}</b> ${esc(item.label)}</span>`)
      .join('');
    const win = window.open('', '_blank');
    win.document.write(
      `<html><head><title>Relatório de operação da frota</title><style>body{font-family:Arial,sans-serif;font-size:11px;color:#222;margin:20px}h1{font-size:15px;text-align:center;margin-bottom:4px}h2{font-size:10px;text-align:center;color:#666;margin:0 0 14px}h3{font-size:12px;color:#0e3e81;margin:18px 0 6px}.summary{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-bottom:8px}.kpi{border:1px solid #ddd;border-radius:6px;padding:5px 10px;font-size:10px;color:#555}.kpi b{display:block;font-size:13px;color:#0e3e81}table{width:100%;border-collapse:collapse}th{background:#0e3e81;color:#fff;padding:6px 8px;text-align:left;font-size:10px}img.avatar{width:22px;height:22px;border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:5px}td{padding:5px 8px;border-bottom:1px solid #ddd;font-size:10px;vertical-align:top}.footer{margin-top:20px;font-size:9px;color:#999;text-align:center}</style></head><body><h1>NORTEFILM — Gestão de Frota</h1><h2>Relatório de operação da frota · Gerado em ${esc(
        formatManaus(new Date().toISOString())
      )}</h2><div class="summary">${summary}</div><h3>Viagens (${trips.length})</h3><table><thead><tr>${TRIP_HEADERS.map(
        (header) => `<th>${esc(header)}</th>`
      ).join('')}</tr></thead><tbody>${
        tripRows ||
        `<tr><td colspan="${TRIP_HEADERS.length}">Nenhuma viagem registrada</td></tr>`
      }</tbody></table><h3>Ocorrências (${incidents.length})</h3><table><thead><tr>${INCIDENT_HEADERS.map(
        (header) => `<th>${esc(header)}</th>`
      ).join('')}</tr></thead><tbody>${
        incidentRows ||
        `<tr><td colspan="${INCIDENT_HEADERS.length}">Nenhuma ocorrência registrada</td></tr>`
      }</tbody></table><div class="footer">Gerado pelo Driver — Gestão de Frota · NORTEFILM</div><script>window.onload=()=>{window.print();}</script></body></html>`
    );
    win.document.close();
  };

  const exportCsv = () => {
    const line = (values) =>
      values.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(';');
    const lines = [
      'Indicadores',
      ...indicators.map((item) => line([item.label, item.value])),
      '',
      'Viagens',
      TRIP_HEADERS.join(';'),
      ...trips.map((trip) => line(tripRow(trip))),
      '',
      'Ocorrências',
      INCIDENT_HEADERS.join(';'),
      ...incidents.map((incident) => line(incidentRow(incident))),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio-operacao-frota-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Relatório de operação da frota</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {indicators.map((item) => (
              <div key={item.label} className="rounded-lg border border-border p-3 text-center">
                <p className="text-[11px] text-muted-foreground">{item.label}</p>
                <p className="text-base font-bold text-primary">{item.value}</p>
              </div>
            ))}
          </div>

          <div>
            <p className="text-xs font-semibold mb-2">Viagens ({trips.length})</p>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-xs">
                <thead className="bg-primary text-primary-foreground">
                  <tr>
                    {TRIP_HEADERS.map((header) => (
                      <th key={header} className="px-2 py-2 text-left font-semibold whitespace-nowrap">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {trips.length === 0 ? (
                    <tr>
                      <td colSpan={TRIP_HEADERS.length} className="px-2 py-6 text-center text-muted-foreground">
                        Nenhuma viagem registrada
                      </td>
                    </tr>
                  ) : (
                    trips.map((trip) => (
                      <tr key={trip.id} className="border-t border-border">
                        {tripRow(trip).map((value, index) => (
                          <td key={TRIP_HEADERS[index]} className="px-2 py-2 align-top whitespace-nowrap">
                            {index === 2 && photoFor(trip) ? (
                              <span className="flex items-center gap-1.5">
                                <FleetPhoto
                                  fileUri={photoFor(trip)}
                                  alt={trip.driver_name || 'Motorista'}
                                  className="w-6 h-6 rounded-full object-cover border border-border"
                                />
                                {value}
                              </span>
                            ) : (
                              value
                            )}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold mb-2">Ocorrências ({incidents.length})</p>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-xs">
                <thead className="bg-primary text-primary-foreground">
                  <tr>
                    {INCIDENT_HEADERS.map((header) => (
                      <th key={header} className="px-2 py-2 text-left font-semibold whitespace-nowrap">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {incidents.length === 0 ? (
                    <tr>
                      <td colSpan={INCIDENT_HEADERS.length} className="px-2 py-6 text-center text-muted-foreground">
                        Nenhuma ocorrência registrada
                      </td>
                    </tr>
                  ) : (
                    incidents.map((incident) => (
                      <tr key={incident.id} className="border-t border-border">
                        {incidentRow(incident).map((value, index) => (
                          <td key={INCIDENT_HEADERS[index]} className="px-2 py-2 align-top">
                            {value}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="w-4 h-4" /> Exportar CSV
            </Button>
            <Button size="sm" onClick={print}>
              <Printer className="w-4 h-4" /> Imprimir / PDF
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}