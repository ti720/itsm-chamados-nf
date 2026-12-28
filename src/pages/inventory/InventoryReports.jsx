import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ASSET_TYPE_LABELS, ASSET_STATUS_CONFIG, formatCurrency, isWarrantyExpired, isWarrantyExpiringSoon } from '@/lib/inventoryUtils';
import { FileDown, BarChart2 } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

const escapeCsvCell = (value) => {
  const text = String(value ?? '');
  const safe = /^[\u0000-\u0020]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe}"`;
};

const REPORTS = [
  { id: 'geral', label: '📋 Inventário Geral' },
  { id: 'por_setor', label: '🏢 Ativos por Setor' },
  { id: 'por_status', label: '🔖 Ativos por Status' },
  { id: 'sem_responsavel', label: '⚠️ Sem Responsável' },
  { id: 'manutencao', label: '🔧 Em Manutenção' },
  { id: 'garantia_vencida', label: '🚨 Garantia Vencida' },
  { id: 'garantia_vencendo', label: '🔔 Garantia Vencendo (30 dias)' },
  { id: 'movimentacoes', label: '🔄 Histórico de Movimentações' },
  { id: 'manutencoes', label: '🛠️ Histórico de Manutenções' },
];

export default function InventoryReports() {
  const [reportType, setReportType] = useState('geral');

  const { data: assets = [], isLoading } = useQuery({
    queryKey: ['assets-report'],
    queryFn: () => base44.entities.Asset.filter({ is_deleted: false }, '-created_date', 2000),
  });

  const { data: movements = [] } = useQuery({
    queryKey: ['movements-report'],
    queryFn: () => base44.entities.AssetMovement.list('-created_date', 2000),
  });

  const { data: maintenances = [] } = useQuery({
    queryKey: ['maintenances-report'],
    queryFn: () => base44.entities.AssetMaintenance.list('-entry_date', 2000),
  });

  const reportData = useMemo(() => {
    switch (reportType) {
      case 'geral': return assets;
      case 'por_setor': return assets;
      case 'por_status': return assets;
      case 'sem_responsavel': return assets.filter(a => !a.responsible_name);
      case 'manutencao': return assets.filter(a => a.status === 'manutencao');
      case 'garantia_vencida': return assets.filter(a => isWarrantyExpired(a.warranty_date));
      case 'garantia_vencendo': return assets.filter(a => isWarrantyExpiringSoon(a.warranty_date) && !isWarrantyExpired(a.warranty_date));
      case 'movimentacoes': return movements;
      case 'manutencoes': return maintenances;
      default: return assets;
    }
  }, [reportType, assets, movements, maintenances]);

  const exportCSV = () => {
    let headers, rows;
    if (reportType === 'movimentacoes') {
      headers = ['Data', 'Patrimônio', 'Ativo', 'De', 'Para', 'Responsável Anterior', 'Novo Responsável', 'Motivo'];
      rows = reportData.map(m => [
        m.movement_date ? format(new Date(m.movement_date), 'dd/MM/yyyy') : '',
        m.asset_patrimony_code, m.asset_name, m.origin_sector, m.destination_sector,
        m.previous_responsible, m.new_responsible, m.reason,
      ]);
    } else if (reportType === 'manutencoes') {
      headers = ['Patrimônio', 'Ativo', 'Tipo', 'Descrição', 'Técnico', 'Entrada', 'Saída', 'Custo', 'Status'];
      rows = reportData.map(m => [
        m.asset_patrimony_code, m.asset_name, m.maintenance_type, m.problem_description,
        m.technician_name,
        m.entry_date ? format(new Date(m.entry_date), 'dd/MM/yyyy') : '',
        m.exit_date ? format(new Date(m.exit_date), 'dd/MM/yyyy') : '',
        m.cost || '',
        m.status,
      ]);
    } else {
      headers = ['Código', 'Tipo', 'Marca', 'Modelo', 'Serial', 'Status', 'Setor', 'Responsável', 'Garantia', 'Valor'];
      rows = reportData.map(a => [
        a.patrimony_code, ASSET_TYPE_LABELS[a.asset_type] || a.asset_type,
        a.brand, a.model, a.serial_number,
        ASSET_STATUS_CONFIG[a.status]?.label || a.status,
        a.sector, a.responsible_name,
        a.warranty_date ? format(new Date(a.warranty_date), 'dd/MM/yyyy') : '',
        a.acquisition_value || '',
      ]);
    }
    const csv = [headers, ...rows].map(r => r.map(c => escapeCsvCell(c || '')).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url;
    a.download = `relatorio-${reportType}-${format(new Date(), 'yyyyMMdd')}.csv`;
    a.click();
  };

  const exportPDF = () => {
    const report = REPORTS.find(r => r.id === reportType);
    const win = window.open('', '_blank');
    let tableHeaders, tableRows;

    if (reportType === 'movimentacoes') {
      tableHeaders = ['Data', 'Patrimônio', 'Ativo', 'De → Para', 'Responsável', 'Motivo'];
      tableRows = reportData.map(m => `<tr><td>${escapeHtml(m.movement_date ? format(new Date(m.movement_date), 'dd/MM/yyyy') : '—')}</td><td>${escapeHtml(m.asset_patrimony_code)}</td><td>${escapeHtml(m.asset_name)}</td><td>${escapeHtml(m.origin_sector || '—')} → ${escapeHtml(m.destination_sector || '—')}</td><td>${escapeHtml(m.new_responsible || '—')}</td><td>${escapeHtml(m.reason)}</td></tr>`).join('');
    } else if (reportType === 'manutencoes') {
      tableHeaders = ['Patrimônio', 'Ativo', 'Tipo', 'Técnico', 'Entrada', 'Status', 'Custo'];
      tableRows = reportData.map(m => `<tr><td>${escapeHtml(m.asset_patrimony_code)}</td><td>${escapeHtml(m.asset_name)}</td><td>${escapeHtml(m.maintenance_type)}</td><td>${escapeHtml(m.technician_name || '—')}</td><td>${escapeHtml(m.entry_date ? format(new Date(m.entry_date), 'dd/MM/yyyy') : '—')}</td><td>${escapeHtml(m.status)}</td><td>${escapeHtml(formatCurrency(m.cost))}</td></tr>`).join('');
    } else {
      tableHeaders = ['Código', 'Tipo', 'Marca/Modelo', 'Setor', 'Responsável', 'Status', 'Garantia'];
      tableRows = reportData.map(a => `<tr><td>${escapeHtml(a.patrimony_code)}</td><td>${escapeHtml(ASSET_TYPE_LABELS[a.asset_type] || a.asset_type)}</td><td>${escapeHtml(`${a.brand || ''} ${a.model || ''}`)}</td><td>${escapeHtml(a.sector || '—')}</td><td>${escapeHtml(a.responsible_name || '—')}</td><td>${escapeHtml(ASSET_STATUS_CONFIG[a.status]?.label || a.status)}</td><td>${escapeHtml(a.warranty_date ? format(new Date(a.warranty_date), 'dd/MM/yyyy') : '—')}</td></tr>`).join('');
    }

    win.document.write(`<html><head><title>${escapeHtml(report?.label)}</title><style>body{font-family:Arial,sans-serif;font-size:11px;color:#222;margin:20px}h1{font-size:15px;text-align:center;margin-bottom:4px}h2{font-size:10px;text-align:center;color:#666;margin:0 0 16px}table{width:100%;border-collapse:collapse}th{background:#1d4ed8;color:white;padding:6px 8px;text-align:left;font-size:10px}td{padding:5px 8px;border-bottom:1px solid #ddd;font-size:10px}.footer{margin-top:20px;font-size:9px;color:#999;text-align:center}</style></head><body><h1>NORTEFILM — Inventário TI</h1><h2>${escapeHtml(report?.label)} · Gerado em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })} · Total: ${reportData.length} registros</h2><table><thead><tr>${tableHeaders.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${tableRows}</tbody></table><div class="footer">Gerado pelo Sistema de Inventário TI — NORTEFILM</div><script>window.onload=()=>{window.print();}</script></body></html>`);
    win.document.close();
  };

  const groupBySector = useMemo(() => {
    if (reportType !== 'por_setor') return null;
    const groups = {};
    assets.forEach(a => {
      const s = a.sector || 'Sem setor';
      groups[s] = (groups[s] || 0) + 1;
    });
    return Object.entries(groups).sort((a, b) => b[1] - a[1]);
  }, [reportType, assets]);

  const groupByStatus = useMemo(() => {
    if (reportType !== 'por_status') return null;
    const groups = {};
    assets.forEach(a => {
      groups[a.status] = (groups[a.status] || 0) + 1;
    });
    return Object.entries(groups).sort((a, b) => b[1] - a[1]);
  }, [reportType, assets]);

  return (
    <div className="p-4 lg:p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl font-bold flex items-center gap-2"><BarChart2 className="w-5 h-5 text-primary" /> Relatórios de Inventário</h1>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3 items-center">
          <Select value={reportType} onValueChange={setReportType}>
            <SelectTrigger className="w-72"><SelectValue /></SelectTrigger>
            <SelectContent>
              {REPORTS.map(r => <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={exportCSV}><FileDown className="w-4 h-4 mr-1" /> Exportar CSV</Button>
          <Button variant="outline" size="sm" onClick={exportPDF}><FileDown className="w-4 h-4 mr-1" /> Exportar PDF</Button>
          <span className="text-sm text-muted-foreground">{reportData.length} registros</span>
        </CardContent>
      </Card>

      {/* Summary views for grouped reports */}
      {reportType === 'por_setor' && groupBySector && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {groupBySector.map(([s, c]) => (
            <Card key={s}><CardContent className="p-4"><p className="text-2xl font-bold">{c}</p><p className="text-sm text-muted-foreground">{s}</p></CardContent></Card>
          ))}
        </div>
      )}
      {reportType === 'por_status' && groupByStatus && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {groupByStatus.map(([s, c]) => (
            <Card key={s}><CardContent className="p-4"><p className="text-2xl font-bold">{c}</p><p className="text-sm">{ASSET_STATUS_CONFIG[s]?.label || s}</p></CardContent></Card>
          ))}
        </div>
      )}

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>
          ) : reportData.length === 0 ? (
            <p className="text-center py-12 text-muted-foreground text-sm">Nenhum dado para este relatório.</p>
          ) : (
            <div className="overflow-x-auto">
              {reportType !== 'movimentacoes' && reportType !== 'manutencoes' ? (
                <table className="w-full text-xs">
                  <thead><tr className="border-b bg-muted/40">{['Código','Tipo','Marca / Modelo','Setor','Responsável','Status','Garantia'].map(h => <th key={h} className="text-left px-4 py-3 font-semibold text-muted-foreground">{h}</th>)}</tr></thead>
                  <tbody className="divide-y">
                    {reportData.map(a => (
                      <tr key={a.id} className="hover:bg-muted/20">
                        <td className="px-4 py-2 font-mono text-primary font-semibold">{a.patrimony_code}</td>
                        <td className="px-4 py-2">{ASSET_TYPE_LABELS[a.asset_type] || a.asset_type}</td>
                        <td className="px-4 py-2">{a.brand} {a.model}</td>
                        <td className="px-4 py-2 text-muted-foreground">{a.sector || '—'}</td>
                        <td className="px-4 py-2">{a.responsible_name || <span className="text-orange-500">—</span>}</td>
                        <td className="px-4 py-2"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${ASSET_STATUS_CONFIG[a.status]?.color || ''}`}>{ASSET_STATUS_CONFIG[a.status]?.label || a.status}</span></td>
                        <td className="px-4 py-2 text-muted-foreground">{a.warranty_date ? format(new Date(a.warranty_date), 'dd/MM/yyyy') : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : reportType === 'movimentacoes' ? (
                <table className="w-full text-xs">
                  <thead><tr className="border-b bg-muted/40">{['Data','Patrimônio','Ativo','De → Para','Novo Responsável','Motivo'].map(h => <th key={h} className="text-left px-4 py-3 font-semibold text-muted-foreground">{h}</th>)}</tr></thead>
                  <tbody className="divide-y">
                    {reportData.map(m => (
                      <tr key={m.id} className="hover:bg-muted/20">
                        <td className="px-4 py-2">{m.movement_date ? format(new Date(m.movement_date), 'dd/MM/yyyy') : '—'}</td>
                        <td className="px-4 py-2 font-mono text-primary">{m.asset_patrimony_code}</td>
                        <td className="px-4 py-2">{m.asset_name}</td>
                        <td className="px-4 py-2">{m.origin_sector} → {m.destination_sector}</td>
                        <td className="px-4 py-2">{m.new_responsible || '—'}</td>
                        <td className="px-4 py-2">{m.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-xs">
                  <thead><tr className="border-b bg-muted/40">{['Patrimônio','Ativo','Tipo','Técnico','Entrada','Status','Custo'].map(h => <th key={h} className="text-left px-4 py-3 font-semibold text-muted-foreground">{h}</th>)}</tr></thead>
                  <tbody className="divide-y">
                    {reportData.map(m => (
                      <tr key={m.id} className="hover:bg-muted/20">
                        <td className="px-4 py-2 font-mono text-primary">{m.asset_patrimony_code}</td>
                        <td className="px-4 py-2">{m.asset_name}</td>
                        <td className="px-4 py-2 capitalize">{m.maintenance_type}</td>
                        <td className="px-4 py-2">{m.technician_name || '—'}</td>
                        <td className="px-4 py-2">{m.entry_date ? format(new Date(m.entry_date), 'dd/MM/yyyy') : '—'}</td>
                        <td className="px-4 py-2"><span className={`px-2 py-0.5 rounded text-xs ${m.status === 'finalizada' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>{m.status}</span></td>
                        <td className="px-4 py-2">{formatCurrency(m.cost)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}