import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MAINTENANCE_TYPE_LABELS, MAINTENANCE_STATUS_CONFIG, formatCurrency } from '@/lib/inventoryUtils';
import { Search, Wrench } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useToast } from '@/components/ui/use-toast';

export default function MaintenanceList() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterType, setFilterType] = useState('all');

  const { data: maintenances = [], isLoading } = useQuery({
    queryKey: ['maintenances'],
    queryFn: () => base44.entities.AssetMaintenance.list('-entry_date', 500),
  });

  const filtered = maintenances.filter(m => {
    if (filterStatus !== 'all' && m.status !== filterStatus) return false;
    if (filterType !== 'all' && m.maintenance_type !== filterType) return false;
    if (search) {
      const q = search.toLowerCase();
      return m.asset_patrimony_code?.toLowerCase().includes(q) || m.asset_name?.toLowerCase().includes(q) || m.problem_description?.toLowerCase().includes(q) || m.technician_name?.toLowerCase().includes(q);
    }
    return true;
  });

  const handleFinalize = async (m) => {
    await base44.entities.AssetMaintenance.update(m.id, { status: 'finalizada', exit_date: new Date().toISOString().split('T')[0] });
    await base44.entities.Asset.update(m.asset_id, { status: 'em_uso' });
    queryClient.invalidateQueries({ queryKey: ['maintenances'] });
    toast({ title: '✅ Manutenção finalizada! Ativo retornou para "Em Uso".' });
  };

  return (
    <div className="p-4 lg:p-6 max-w-7xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2"><Wrench className="w-5 h-5 text-primary" /> Manutenções</h1>
          <p className="text-sm text-muted-foreground">{filtered.length} registros</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar por patrimônio, ativo, técnico..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            {Object.entries(MAINTENANCE_STATUS_CONFIG).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Tipo" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os tipos</SelectItem>
            {Object.entries(MAINTENANCE_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Status pills */}
      <div className="flex gap-2 flex-wrap">
        <button onClick={() => setFilterStatus('all')} className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${filterStatus === 'all' ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-muted'}`}>Todas</button>
        {Object.entries(MAINTENANCE_STATUS_CONFIG).map(([k, v]) => (
          <button key={k} onClick={() => setFilterStatus(filterStatus === k ? 'all' : k)} className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${filterStatus === k ? v.color : 'bg-background hover:bg-muted'}`}>{v.label}</button>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-16"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>
          ) : filtered.length === 0 ? (
            <p className="text-center py-12 text-muted-foreground text-sm">Nenhuma manutenção encontrada.</p>
          ) : (
            <div className="divide-y">
              {filtered.map(m => (
                <div key={m.id} className="px-4 py-4 hover:bg-muted/20 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="font-mono text-xs text-primary font-bold">{m.asset_patrimony_code}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${MAINTENANCE_STATUS_CONFIG[m.status]?.color || 'bg-muted'}`}>{MAINTENANCE_STATUS_CONFIG[m.status]?.label || m.status}</span>
                        <span className="text-xs px-2 py-0.5 rounded bg-muted capitalize">{MAINTENANCE_TYPE_LABELS[m.maintenance_type] || m.maintenance_type}</span>
                      </div>
                      <p className="font-medium text-sm">{m.asset_name}</p>
                      <p className="text-sm text-muted-foreground mt-0.5">{m.problem_description}</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1 text-xs text-muted-foreground">
                        {m.technician_name && <span>🔧 {m.technician_name}</span>}
                        {m.entry_date && <span>Entrada: {format(new Date(m.entry_date), 'dd/MM/yyyy', { locale: ptBR })}</span>}
                        {m.exit_date && <span>Saída: {format(new Date(m.exit_date), 'dd/MM/yyyy', { locale: ptBR })}</span>}
                        {m.cost > 0 && <span>Custo: {formatCurrency(m.cost)}</span>}
                      </div>
                    </div>
                    <div className="flex gap-2 items-center flex-shrink-0">
                      <Link to={`/inventario/ativos/${m.asset_id}`}><Button variant="ghost" size="sm" className="text-xs">Ver Ativo</Button></Link>
                      {m.status !== 'finalizada' && (
                        <Button size="sm" variant="outline" className="text-xs border-green-300 text-green-700 hover:bg-green-50" onClick={() => handleFinalize(m)}>
                          ✅ Finalizar
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}