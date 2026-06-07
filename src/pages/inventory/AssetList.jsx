import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Link, useOutletContext } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AssetStatusBadge from '@/components/inventory/AssetStatusBadge';
import AssetTypeBadge from '@/components/inventory/AssetTypeBadge';
import { ASSET_TYPE_LABELS, ASSET_STATUS_CONFIG, ASSET_TYPE_ICONS, isWarrantyExpiringSoon, isWarrantyExpired } from '@/lib/inventoryUtils';
import { PlusCircle, Search, QrCode, FileDown, Filter, X, AlertTriangle } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export default function AssetList() {
  const { user } = useOutletContext();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [filterSector, setFilterSector] = useState('all');
  const [showFilters, setShowFilters] = useState(false);

  const { data: assets = [], isLoading } = useQuery({
    queryKey: ['assets'],
    queryFn: () => base44.entities.Asset.filter({ is_deleted: false }, '-created_date', 1000),
  });

  const sectors = [...new Set(assets.map(a => a.sector).filter(Boolean))].sort();

  const filtered = assets.filter(a => {
    if (filterStatus !== 'all' && a.status !== filterStatus) return false;
    if (filterType !== 'all' && a.asset_type !== filterType) return false;
    if (filterSector !== 'all' && a.sector !== filterSector) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        a.patrimony_code?.toLowerCase().includes(q) ||
        a.serial_number?.toLowerCase().includes(q) ||
        a.brand?.toLowerCase().includes(q) ||
        a.model?.toLowerCase().includes(q) ||
        a.hostname?.toLowerCase().includes(q) ||
        a.ip_address?.toLowerCase().includes(q) ||
        a.responsible_name?.toLowerCase().includes(q) ||
        a.sector?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const hasFilters = filterStatus !== 'all' || filterType !== 'all' || filterSector !== 'all' || search;

  const exportCSV = () => {
    const headers = ['Código','Tipo','Marca','Modelo','Serial','Status','Setor','Responsável','Aquisição','Garantia'];
    const rows = filtered.map(a => [
      a.patrimony_code, ASSET_TYPE_LABELS[a.asset_type] || a.asset_type,
      a.brand, a.model, a.serial_number,
      ASSET_STATUS_CONFIG[a.status]?.label || a.status,
      a.sector, a.responsible_name,
      a.acquisition_date ? format(new Date(a.acquisition_date), 'dd/MM/yyyy') : '',
      a.warranty_date ? format(new Date(a.warranty_date), 'dd/MM/yyyy') : '',
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${c || ''}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'inventario.csv'; a.click();
  };

  return (
    <div className="p-4 lg:p-6 max-w-7xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">📋 Ativos de TI</h1>
          <p className="text-sm text-muted-foreground">{filtered.length} de {assets.length} ativos</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={exportCSV}><FileDown className="w-4 h-4 mr-1" /> Exportar</Button>
          <Link to="/inventario/ativos/novo">
            <Button size="sm"><PlusCircle className="w-4 h-4 mr-1" /> Novo Ativo</Button>
          </Link>
        </div>
      </div>

      {/* Search + filter bar */}
      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar por código, modelo, hostname, IP, responsável..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Button variant={showFilters ? 'default' : 'outline'} size="sm" onClick={() => setShowFilters(v => !v)}>
          <Filter className="w-4 h-4 mr-1" /> Filtros {hasFilters && <span className="ml-1 w-2 h-2 rounded-full bg-orange-400 inline-block" />}
        </Button>
        {hasFilters && <Button variant="ghost" size="sm" onClick={() => { setFilterStatus('all'); setFilterType('all'); setFilterSector('all'); setSearch(''); }}><X className="w-4 h-4" /></Button>}
      </div>

      {showFilters && (
        <Card>
          <CardContent className="p-4 flex flex-wrap gap-3">
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os status</SelectItem>
                {Object.entries(ASSET_STATUS_CONFIG).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-44"><SelectValue placeholder="Tipo" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os tipos</SelectItem>
                {Object.entries(ASSET_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterSector} onValueChange={setFilterSector}>
              <SelectTrigger className="w-44"><SelectValue placeholder="Setor" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os setores</SelectItem>
                {sectors.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      )}

      {/* Status pills */}
      <div className="flex gap-2 flex-wrap">
        <button onClick={() => setFilterStatus('all')} className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${filterStatus === 'all' ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-muted'}`}>Todos</button>
        {Object.entries(ASSET_STATUS_CONFIG).map(([k, v]) => (
          <button key={k} onClick={() => setFilterStatus(filterStatus === k ? 'all' : k)} className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${filterStatus === k ? v.color : 'bg-background hover:bg-muted'}`}>{v.label}</button>
        ))}
      </div>

      {/* Asset table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-16"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <span className="text-4xl">📦</span>
              <p className="mt-3 font-medium">Nenhum ativo encontrado.</p>
              {!hasFilters && <Link to="/inventario/ativos/novo"><Button className="mt-3" size="sm"><PlusCircle className="w-4 h-4 mr-1" />Cadastrar primeiro ativo</Button></Link>}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="text-left px-4 py-3 font-semibold text-xs text-muted-foreground">Código</th>
                    <th className="text-left px-4 py-3 font-semibold text-xs text-muted-foreground">Tipo</th>
                    <th className="text-left px-4 py-3 font-semibold text-xs text-muted-foreground">Marca / Modelo</th>
                    <th className="text-left px-4 py-3 font-semibold text-xs text-muted-foreground hidden md:table-cell">Setor</th>
                    <th className="text-left px-4 py-3 font-semibold text-xs text-muted-foreground hidden lg:table-cell">Responsável</th>
                    <th className="text-left px-4 py-3 font-semibold text-xs text-muted-foreground">Status</th>
                    <th className="text-left px-4 py-3 font-semibold text-xs text-muted-foreground hidden lg:table-cell">Garantia</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map(asset => {
                    const warnSoon = isWarrantyExpiringSoon(asset.warranty_date);
                    const warnExp = isWarrantyExpired(asset.warranty_date);
                    return (
                      <tr key={asset.id} className="hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs font-semibold text-primary">{asset.patrimony_code}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-lg">{ASSET_TYPE_ICONS[asset.asset_type] || '📦'}</span>
                          <span className="ml-1 text-xs hidden sm:inline">{ASSET_TYPE_LABELS[asset.asset_type] || asset.asset_type}</span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium">{asset.brand} {asset.model}</p>
                          {asset.hostname && <p className="text-xs text-muted-foreground">{asset.hostname}</p>}
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell text-sm text-muted-foreground">{asset.sector || '—'}</td>
                        <td className="px-4 py-3 hidden lg:table-cell text-sm">
                          {asset.responsible_name || <span className="text-orange-500 flex items-center gap-1 text-xs"><AlertTriangle className="w-3 h-3" />Sem responsável</span>}
                        </td>
                        <td className="px-4 py-3"><AssetStatusBadge status={asset.status} /></td>
                        <td className="px-4 py-3 hidden lg:table-cell text-xs">
                          {asset.warranty_date ? (
                            <span className={warnExp ? 'text-red-600 font-semibold' : warnSoon ? 'text-amber-600 font-semibold' : 'text-muted-foreground'}>
                              {warnExp && '⚠️ '}{warnSoon && !warnExp && '🔔 '}
                              {format(new Date(asset.warranty_date), 'dd/MM/yyyy')}
                            </span>
                          ) : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <Link to={`/inventario/ativos/${asset.id}`}>
                            <Button variant="ghost" size="sm" className="text-xs">Ver</Button>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}