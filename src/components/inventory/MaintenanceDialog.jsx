import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { base44 } from '@/api/base44Client';
import { useToast } from '@/components/ui/use-toast';
import { useQueryClient } from '@tanstack/react-query';

export default function MaintenanceDialog({ open, onOpenChange, asset, user, onSuccess }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    maintenance_type: 'corretiva', problem_description: '', parts_replaced: '',
    technician_name: user?.full_name || '', entry_date: new Date().toISOString().split('T')[0],
    exit_date: '', cost: '', status: 'aberta', observations: '',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!form.maintenance_type || !form.problem_description || !form.entry_date) {
      toast({ title: 'Preencha os campos obrigatórios.', variant: 'destructive' });
      return;
    }
    setLoading(true);
    await base44.entities.AssetMaintenance.create({
      asset_id: asset.id,
      asset_patrimony_code: asset.patrimony_code,
      asset_name: `${asset.brand || ''} ${asset.model || ''}`.trim(),
      ...form,
      cost: form.cost ? parseFloat(form.cost) : null,
    });
    // Update asset status to manutencao
    await base44.entities.Asset.update(asset.id, { status: 'manutencao' });
    queryClient.invalidateQueries({ queryKey: ['asset', asset.id] });
    queryClient.invalidateQueries({ queryKey: ['assets'] });
    toast({ title: '✅ Manutenção registrada! Status do ativo atualizado para "Manutenção".' });
    setLoading(false);
    onSuccess?.();
    onOpenChange(false);
  };

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>🔧 Registrar Manutenção</DialogTitle></DialogHeader>
        <div className="space-y-3 py-2 max-h-[60vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Tipo *</Label>
              <Select value={form.maintenance_type} onValueChange={v => set('maintenance_type', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="preventiva">Preventiva</SelectItem>
                  <SelectItem value="corretiva">Corretiva</SelectItem>
                  <SelectItem value="upgrade">Upgrade</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={v => set('status', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="aberta">Aberta</SelectItem>
                  <SelectItem value="em_andamento">Em Andamento</SelectItem>
                  <SelectItem value="finalizada">Finalizada</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label>Descrição do Problema *</Label>
            <Textarea value={form.problem_description} onChange={e => set('problem_description', e.target.value)} rows={2} />
          </div>
          <div className="space-y-1">
            <Label>Peças Trocadas</Label>
            <Input value={form.parts_replaced} onChange={e => set('parts_replaced', e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Técnico Responsável</Label>
              <Input value={form.technician_name} onChange={e => set('technician_name', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Custo (R$)</Label>
              <Input type="number" step="0.01" value={form.cost} onChange={e => set('cost', e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Data de Entrada *</Label>
              <Input type="date" value={form.entry_date} onChange={e => set('entry_date', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Data de Saída</Label>
              <Input type="date" value={form.exit_date} onChange={e => set('exit_date', e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Observações</Label>
            <Textarea value={form.observations} onChange={e => set('observations', e.target.value)} rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={loading}>Registrar Manutenção</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}