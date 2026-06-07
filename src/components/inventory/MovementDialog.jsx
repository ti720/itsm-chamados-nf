import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { base44 } from '@/api/base44Client';
import { useToast } from '@/components/ui/use-toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function MovementDialog({ open, onOpenChange, asset, user, onSuccess }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    destination_sector: '', new_responsible: '', new_responsible_email: '', reason: '', observations: '',
  });
  const [loading, setLoading] = useState(false);

  const { data: sectors = [] } = useQuery({
    queryKey: ['sectors-inv'],
    queryFn: () => base44.entities.Sector.list('name', 100),
  });

  const handleSubmit = async () => {
    if (!form.destination_sector || !form.reason) {
      toast({ title: 'Preencha setor de destino e motivo.', variant: 'destructive' });
      return;
    }
    setLoading(true);
    const now = new Date().toISOString().split('T')[0];
    await base44.entities.AssetMovement.create({
      asset_id: asset.id,
      asset_patrimony_code: asset.patrimony_code,
      asset_name: `${asset.brand || ''} ${asset.model || ''}`.trim(),
      movement_date: now,
      origin_sector: asset.sector || '—',
      destination_sector: form.destination_sector,
      previous_responsible: asset.responsible_name || '—',
      new_responsible: form.new_responsible,
      reason: form.reason,
      performed_by_name: user?.full_name,
      performed_by_email: user?.email,
      observations: form.observations,
    });
    // Update asset
    await base44.entities.Asset.update(asset.id, {
      sector: form.destination_sector,
      ...(form.new_responsible && { responsible_name: form.new_responsible, responsible_email: form.new_responsible_email }),
    });
    queryClient.invalidateQueries({ queryKey: ['asset', asset.id] });
    queryClient.invalidateQueries({ queryKey: ['assets'] });
    toast({ title: '✅ Movimentação registrada!' });
    setLoading(false);
    onSuccess?.();
    onOpenChange(false);
    setForm({ destination_sector: '', new_responsible: '', new_responsible_email: '', reason: '', observations: '' });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>🔄 Registrar Movimentação</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-3 text-xs bg-muted/40 rounded-lg p-3">
            <div><span className="text-muted-foreground">Setor atual:</span><p className="font-medium">{asset?.sector || '—'}</p></div>
            <div><span className="text-muted-foreground">Responsável atual:</span><p className="font-medium">{asset?.responsible_name || '—'}</p></div>
          </div>
          <div className="space-y-1">
            <Label>Setor de Destino *</Label>
            <Select value={form.destination_sector} onValueChange={v => setForm(p => ({ ...p, destination_sector: v }))}>
              <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
              <SelectContent>
                {sectors.filter(s => s.active !== false).map(s => <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>)}
                <SelectItem value="Estoque TI">Estoque TI</SelectItem>
                <SelectItem value="Manutenção">Manutenção</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Novo Responsável</Label>
            <Input placeholder="Nome do responsável" value={form.new_responsible} onChange={e => setForm(p => ({ ...p, new_responsible: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <Label>Motivo *</Label>
            <Input placeholder="Motivo da movimentação" value={form.reason} onChange={e => setForm(p => ({ ...p, reason: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <Label>Observações</Label>
            <Textarea value={form.observations} onChange={e => setForm(p => ({ ...p, observations: e.target.value }))} rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={loading}>Registrar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}