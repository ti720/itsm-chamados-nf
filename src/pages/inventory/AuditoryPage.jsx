import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useOutletContext } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AUDIT_RESULT_CONFIG } from '@/lib/inventoryUtils';
import { ShieldCheck, PlusCircle, Check, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useToast } from '@/components/ui/use-toast';
import AuditDashboard from '@/components/inventory/AuditDashboard';

export default function AuditoryPage() {
  const { user } = useOutletContext();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [selectedAudit, setSelectedAudit] = useState(null);
  const [viewingAudit, setViewingAudit] = useState(null);
  const [newAudit, setNewAudit] = useState({ audit_name: '', sector: '', audit_date: new Date().toISOString().split('T')[0] });

  const { data: audits = [], isLoading } = useQuery({
    queryKey: ['audits'],
    queryFn: () => base44.entities.AssetAudit.list('-audit_date', 100),
  });

  const { data: assets = [] } = useQuery({
    queryKey: ['assets-audit'],
    queryFn: () => base44.entities.Asset.filter({ is_deleted: false }, '-created_date', 1000),
    enabled: creating || !!selectedAudit,
  });

  const [auditItems, setAuditItems] = useState([]);

  const handleStartAudit = async () => {
    if (!newAudit.audit_name || !newAudit.sector) {
      toast({ title: 'Preencha nome e setor.', variant: 'destructive' });
      return;
    }
    const sectorAssets = assets.filter(a => a.sector === newAudit.sector);
    const items = sectorAssets.map(a => ({
      asset_id: a.id, patrimony_code: a.patrimony_code,
      asset_name: `${a.brand || ''} ${a.model || ''}`.trim(),
      result: null, observations: '',
    }));
    const audit = await base44.entities.AssetAudit.create({
      ...newAudit,
      auditor_name: user?.full_name,
      auditor_email: user?.email,
      status: 'em_andamento',
      items,
    });
    setAuditItems(items);
    setSelectedAudit(audit);
    setCreating(false);
    queryClient.invalidateQueries({ queryKey: ['audits'] });
    toast({ title: `✅ Auditoria iniciada com ${items.length} ativo(s).` });
  };

  const handleSetResult = (idx, result) => {
    setAuditItems(p => p.map((item, i) => i === idx ? { ...item, result } : item));
  };

  const handleFinalize = async () => {
    await base44.entities.AssetAudit.update(selectedAudit.id, {
      items: auditItems,
      status: 'finalizada',
    });
    queryClient.invalidateQueries({ queryKey: ['audits'] });
    toast({ title: '✅ Auditoria finalizada!' });
    setSelectedAudit(null);
    setAuditItems([]);
  };

  const sectors = [...new Set(assets.map(a => a.sector).filter(Boolean))].sort();

  return (
    <div className="p-4 lg:p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl font-bold flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-primary" /> Auditoria de Ativos</h1>
        {!creating && !selectedAudit && (
          <Button size="sm" onClick={() => setCreating(true)}><PlusCircle className="w-4 h-4 mr-1" /> Nova Auditoria</Button>
        )}
      </div>

      {/* New audit form */}
      {creating && (
        <Card className="border-primary/30">
          <CardHeader className="pb-3"><CardTitle className="text-sm">Nova Auditoria</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <Label>Nome da Auditoria *</Label>
              <Input value={newAudit.audit_name} onChange={e => setNewAudit(p => ({ ...p, audit_name: e.target.value }))} placeholder="Ex: Auditoria Q1 2025" />
            </div>
            <div className="space-y-1">
              <Label>Setor *</Label>
              <Select value={newAudit.sector} onValueChange={v => setNewAudit(p => ({ ...p, sector: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {sectors.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Data</Label>
              <Input type="date" value={newAudit.audit_date} onChange={e => setNewAudit(p => ({ ...p, audit_date: e.target.value }))} />
            </div>
            <div className="sm:col-span-3 flex gap-2">
              <Button onClick={handleStartAudit}>Iniciar Auditoria</Button>
              <Button variant="outline" onClick={() => setCreating(false)}>Cancelar</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Active audit */}
      {selectedAudit && auditItems.length > 0 && (
        <Card>
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">{selectedAudit.audit_name} — {selectedAudit.sector}</CardTitle>
            <Button size="sm" onClick={handleFinalize} className="bg-green-600 hover:bg-green-700">
              <Check className="w-4 h-4 mr-1" /> Finalizar Auditoria
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y">
              {auditItems.map((item, idx) => (
                <div key={item.asset_id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-mono text-xs text-primary font-bold">{item.patrimony_code}</p>
                    <p className="text-sm">{item.asset_name}</p>
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    {Object.entries(AUDIT_RESULT_CONFIG).map(([k, v]) => (
                      <button
                        key={k}
                        onClick={() => handleSetResult(idx, k)}
                        className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${item.result === k ? v.color + ' border-current' : 'bg-background hover:bg-muted'}`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="px-4 py-3 border-t text-xs text-muted-foreground">
              Conferidos: {auditItems.filter(i => i.result).length} / {auditItems.length}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Audit dashboard (clicado) */}
      {viewingAudit && !creating && (
        <AuditDashboard audit={viewingAudit} onBack={() => setViewingAudit(null)} />
      )}

      {/* Audit history */}
      {!creating && !selectedAudit && !viewingAudit && (
        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>
            ) : audits.length === 0 ? (
              <p className="text-center py-12 text-muted-foreground text-sm">Nenhuma auditoria realizada.</p>
            ) : (
              <div className="divide-y">
                {audits.map(a => (
                  <button
                    key={a.id}
                    onClick={() => setViewingAudit(a)}
                    className="w-full text-left px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-muted/50 transition-colors cursor-pointer"
                  >
                    <div>
                      <p className="font-semibold text-sm">{a.audit_name}</p>
                      <p className="text-xs text-muted-foreground">{a.sector} · {a.auditor_name} · {a.audit_date ? format(new Date(a.audit_date), 'dd/MM/yyyy', { locale: ptBR }) : '—'}</p>
                      {a.items && (
                        <div className="flex gap-3 mt-1 text-xs">
                          {Object.entries(AUDIT_RESULT_CONFIG).map(([k, v]) => {
                            const count = (a.items || []).filter(i => i.result === k).length;
                            if (!count) return null;
                            return <span key={k} className={`px-2 py-0.5 rounded-full ${v.color}`}>{v.label}: {count}</span>;
                          })}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className={`text-xs px-2 py-1 rounded-full ${a.status === 'finalizada' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                        {a.status === 'finalizada' ? '✅ Finalizada' : '⏳ Em Andamento'}
                      </span>
                      <ChevronRight className="w-4 h-4 text-muted-foreground" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}