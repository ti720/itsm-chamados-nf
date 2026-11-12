import React, { useEffect, useState } from 'react';
import { ScrollText } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { fleetApi } from '@/lib/fleetApi';
import { AUDIT_ACTIONS, FLEET_ROLES, formatManaus } from '@/lib/fleetUtils';

export default function FleetAudit() {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async (actionFilter) => {
    setLoading(true);
    setError('');
    try {
      const data = await fleetApi.audit.list(actionFilter === 'all' ? null : actionFilter);
      setItems(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(filter); }, [filter]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">Auditoria da frota</h1>
          <p className="text-xs text-muted-foreground">
            Registros imutáveis: criação, edição, inativação e tentativas negadas.
          </p>
        </div>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as ações</SelectItem>
            {Object.entries(AUDIT_ACTIONS).map(([value, label]) => (
              <SelectItem key={value} value={value}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground py-10 text-center">Carregando registros...</p>
      ) : items.length === 0 ? (
        <Card className="border-dashed shadow-none">
          <CardContent className="p-10 text-center space-y-2">
            <ScrollText className="w-8 h-8 text-muted-foreground mx-auto" />
            <p className="text-sm font-medium">Nenhum registro encontrado</p>
            <p className="text-xs text-muted-foreground">As operações do módulo aparecem aqui.</p>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-border/70 shadow-sm divide-y divide-border">
          {items.map((entry) => (
            <div key={entry.id} className="p-4 flex flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-semibold">{AUDIT_ACTIONS[entry.action] || entry.action}</p>
                  {entry.result === 'negado' && (
                    <span className="rounded-md border border-destructive/30 bg-destructive/10 px-1.5 py-0.5 text-[10px] font-semibold text-destructive">
                      Negado
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">{entry.resource_label || entry.resource_type}</p>
                {entry.details && <p className="text-[11px] text-muted-foreground mt-0.5">{entry.details}</p>}
              </div>
              <div className="text-right shrink-0">
                <p className="text-[11px] font-medium">{entry.actor_name}</p>
                <p className="text-[10px] text-muted-foreground">
                  {entry.actor_fleet_role ? FLEET_ROLES[entry.actor_fleet_role] || entry.actor_fleet_role : 'Sem perfil'}
                </p>
                <p className="text-[10px] text-muted-foreground">{formatManaus(entry.occurred_at)}</p>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}