import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, FileText, CheckCircle } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useToast } from '@/components/ui/use-toast';
import { CONSERVATION_LABELS } from '@/lib/inventoryUtils';

export default function TermList() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  const { data: terms = [], isLoading } = useQuery({
    queryKey: ['all-terms'],
    queryFn: () => base44.entities.ResponsibilityTerm.list('-delivery_date', 500),
  });

  const filtered = terms.filter(t => {
    if (!search) return true;
    const q = search.toLowerCase();
    return t.employee_name?.toLowerCase().includes(q) || t.employee_sector?.toLowerCase().includes(q) || t.asset_patrimony_code?.toLowerCase().includes(q);
  });

  const handleSign = async (term) => {
    await base44.entities.ResponsibilityTerm.update(term.id, {
      signed: true,
      signed_at: new Date().toISOString(),
    });
    queryClient.invalidateQueries({ queryKey: ['all-terms'] });
    toast({ title: '✅ Termo marcado como assinado!' });
  };

  return (
    <div className="p-4 lg:p-6 max-w-5xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2"><FileText className="w-5 h-5 text-primary" /> Termos de Responsabilidade</h1>
        <p className="text-sm text-muted-foreground">{filtered.length} termos</p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Buscar por colaborador, setor, patrimônio..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>
          ) : filtered.length === 0 ? (
            <p className="text-center py-12 text-muted-foreground text-sm">Nenhum termo gerado.</p>
          ) : (
            <div className="divide-y">
              {filtered.map(t => (
                <div key={t.id} className="px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-mono text-xs text-primary font-bold">{t.asset_patrimony_code}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${t.signed ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                        {t.signed ? '✅ Assinado' : '⏳ Pendente'}
                      </span>
                    </div>
                    <p className="font-semibold text-sm">{t.employee_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {t.employee_sector}{t.employee_role && ` · ${t.employee_role}`} · 
                      {t.delivery_date ? ` Entrega: ${format(new Date(t.delivery_date), 'dd/MM/yyyy', { locale: ptBR })}` : ''}
                    </p>
                    {t.conservation_state && <p className="text-xs text-muted-foreground">Estado: {CONSERVATION_LABELS[t.conservation_state] || t.conservation_state}</p>}
                  </div>
                  <div className="flex gap-2">
                    <Link to={`/inventario/ativos/${t.asset_id}`}>
                      <Button variant="ghost" size="sm" className="text-xs">Ver Ativo</Button>
                    </Link>
                    {!t.signed && (
                      <Button size="sm" variant="outline" className="text-xs border-green-300 text-green-700 hover:bg-green-50" onClick={() => handleSign(t)}>
                        <CheckCircle className="w-3 h-3 mr-1" /> Confirmar
                      </Button>
                    )}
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