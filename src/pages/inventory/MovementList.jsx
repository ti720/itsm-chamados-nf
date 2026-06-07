import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, ArrowRightLeft } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export default function MovementList() {
  const [search, setSearch] = useState('');

  const { data: movements = [], isLoading } = useQuery({
    queryKey: ['all-movements'],
    queryFn: () => base44.entities.AssetMovement.list('-movement_date', 500),
  });

  const filtered = movements.filter(m => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      m.asset_patrimony_code?.toLowerCase().includes(q) ||
      m.asset_name?.toLowerCase().includes(q) ||
      m.origin_sector?.toLowerCase().includes(q) ||
      m.destination_sector?.toLowerCase().includes(q) ||
      m.new_responsible?.toLowerCase().includes(q) ||
      m.reason?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-4 lg:p-6 max-w-7xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2"><ArrowRightLeft className="w-5 h-5 text-primary" /> Histórico de Movimentações</h1>
        <p className="text-sm text-muted-foreground">{filtered.length} registros</p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Buscar por patrimônio, setor, responsável..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-16"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>
          ) : filtered.length === 0 ? (
            <p className="text-center py-12 text-muted-foreground text-sm">Nenhuma movimentação encontrada.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    {['Data','Patrimônio','Ativo','Origem → Destino','Responsável','Motivo','Realizado por'].map(h => (
                      <th key={h} className="text-left px-4 py-3 font-semibold text-xs text-muted-foreground whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map(m => (
                    <tr key={m.id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {m.movement_date ? format(new Date(m.movement_date), 'dd/MM/yyyy', { locale: ptBR }) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <Link to={`/inventario/ativos/${m.asset_id}`} className="font-mono text-xs text-primary font-bold hover:underline">
                          {m.asset_patrimony_code}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-sm">{m.asset_name}</td>
                      <td className="px-4 py-3 text-xs">
                        <span className="text-muted-foreground">{m.origin_sector}</span>
                        <span className="mx-1">→</span>
                        <span className="font-medium">{m.destination_sector}</span>
                      </td>
                      <td className="px-4 py-3 text-xs">{m.new_responsible || '—'}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{m.reason}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{m.performed_by_name || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}