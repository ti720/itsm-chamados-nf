import React from 'react';
import { Printer, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { REQUEST_STATUS, formatManaus } from '@/lib/fleetUtils';

const esc = (value) =>
  String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const vehicleLabel = (request) =>
  [request.vehicle_plate, request.vehicle_label].filter(Boolean).join(' · ') || '—';

const HEADERS = [
  'Protocolo',
  'Solicitante',
  'Veículo',
  'Destino',
  'Saída',
  'Retorno',
  'Finalidade',
  'Status',
  'Decisão',
  'Justificativa',
];

function rowValues(request) {
  return [
    request.protocol || '—',
    request.requester_name || request.requester_email || '—',
    vehicleLabel(request),
    request.destination || '—',
    formatManaus(request.departure_at),
    formatManaus(request.return_at),
    request.purpose || '—',
    REQUEST_STATUS[request.status] || request.status || '—',
    request.decision ? REQUEST_STATUS[request.decision] || request.decision : '—',
    request.justification || '—',
  ];
}

export default function FleetRequestsReport({ open, onOpenChange, requests }) {
  const counts = Object.entries(REQUEST_STATUS).map(([key, label]) => ({
    label,
    total: requests.filter((request) => request.status === key).length,
  }));

  const print = () => {
    const rows = requests
      .map(
        (request) =>
          `<tr>${rowValues(request).map((value) => `<td>${esc(value)}</td>`).join('')}</tr>`
      )
      .join('');
    const win = window.open('', '_blank');
    win.document.write(
      `<html><head><title>Relatório de solicitações de veículo</title><style>body{font-family:Arial,sans-serif;font-size:11px;color:#222;margin:20px}h1{font-size:15px;text-align:center;margin-bottom:4px}h2{font-size:10px;text-align:center;color:#666;margin:0 0 16px}table{width:100%;border-collapse:collapse}th{background:#0e3e81;color:#fff;padding:6px 8px;text-align:left;font-size:10px}td{padding:5px 8px;border-bottom:1px solid #ddd;font-size:10px}.footer{margin-top:20px;font-size:9px;color:#999;text-align:center}</style></head><body><h1>NORTEFILM — Gestão de Frota</h1><h2>Relatório de solicitações de veículo · Gerado em ${esc(
        formatManaus(new Date().toISOString())
      )} · Total: ${requests.length} solicitação(ões)</h2><table><thead><tr>${HEADERS.map(
        (header) => `<th>${esc(header)}</th>`
      ).join('')}</tr></thead><tbody>${rows}</tbody></table><div class="footer">Gerado pelo Driver — Gestão de Frota · NORTEFILM</div><script>window.onload=()=>{window.print();}</script></body></html>`
    );
    win.document.close();
  };

  const exportCsv = () => {
    const lines = [
      HEADERS.join(';'),
      ...requests.map((request) =>
        rowValues(request)
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(';')
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio-solicitacoes-veiculo-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Relatório de solicitações de veículo</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div className="rounded-lg border border-border p-3 text-center">
              <p className="text-[11px] text-muted-foreground">Total</p>
              <p className="text-lg font-bold">{requests.length}</p>
            </div>
            {counts.map((item) => (
              <div key={item.label} className="rounded-lg border border-border p-3 text-center">
                <p className="text-[11px] text-muted-foreground">{item.label}</p>
                <p className="text-lg font-bold">{item.total}</p>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-xs">
              <thead className="bg-primary text-primary-foreground">
                <tr>
                  {HEADERS.map((header) => (
                    <th key={header} className="px-2 py-2 text-left font-semibold whitespace-nowrap">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {requests.length === 0 ? (
                  <tr>
                    <td colSpan={HEADERS.length} className="px-2 py-6 text-center text-muted-foreground">
                      Nenhuma solicitação registrada
                    </td>
                  </tr>
                ) : (
                  requests.map((request) => (
                    <tr key={request.id} className="border-t border-border">
                      {rowValues(request).map((value, index) => (
                        <td key={HEADERS[index]} className="px-2 py-2 align-top">
                          {value}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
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