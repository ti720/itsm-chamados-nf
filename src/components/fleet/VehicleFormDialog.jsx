import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fleetApi } from '@/lib/fleetApi';
import { FUEL_TYPES, VEHICLE_STATUS } from '@/lib/fleetUtils';

const EMPTY = {
  plate: '',
  fleet_code: '',
  brand: '',
  model: '',
  year: '',
  fuel_type: '',
  odometer: '',
  status: 'ativo',
  next_service_date: '',
  notes: '',
};

export default function VehicleFormDialog({ open, onOpenChange, vehicle, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm(vehicle ? { ...EMPTY, ...vehicle, year: vehicle.year ?? '', odometer: vehicle.odometer ?? '' } : EMPTY);
  }, [open, vehicle]);

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await fleetApi.vehicles.save({ id: vehicle?.id, ...form });
      onSaved(vehicle ? 'Veículo atualizado.' : 'Veículo cadastrado.');
      onOpenChange(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{vehicle ? 'Editar veículo' : 'Novo veículo'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="plate">Placa *</Label>
              <Input id="plate" value={form.plate} onChange={(e) => set('plate', e.target.value.toUpperCase())} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fleet_code">Código / frota</Label>
              <Input id="fleet_code" value={form.fleet_code} onChange={(e) => set('fleet_code', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="brand">Marca</Label>
              <Input id="brand" value={form.brand} onChange={(e) => set('brand', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="model">Modelo</Label>
              <Input id="model" value={form.model} onChange={(e) => set('model', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="year">Ano</Label>
              <Input id="year" type="number" value={form.year} onChange={(e) => set('year', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Combustível</Label>
              <Select value={form.fuel_type || 'none'} onValueChange={(v) => set('fuel_type', v === 'none' ? '' : v)}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Não informado</SelectItem>
                  {FUEL_TYPES.map((fuel) => <SelectItem key={fuel} value={fuel}>{fuel}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="odometer">Quilometragem</Label>
              <Input id="odometer" type="number" value={form.odometer} onChange={(e) => set('odometer', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="next_service">Próxima revisão</Label>
              <Input id="next_service" type="date" value={form.next_service_date} onChange={(e) => set('next_service_date', e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Situação</Label>
            <Select value={form.status} onValueChange={(v) => set('status', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(VEHICLE_STATUS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notes">Observações</Label>
            <Textarea id="notes" value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={3} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}