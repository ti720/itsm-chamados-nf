import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fleetApi } from '@/lib/fleetApi';
import { todayManaus } from '@/lib/fleetUtils';

export default function RequestFormDialog({ open, onOpenChange, vehicles, onSaved }) {
  const [form, setForm] = useState({
    vehicle_id: '',
    destination: '',
    departure_date: '',
    departure_time: '',
    return_date: '',
    return_time: '',
    purpose: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    const today = todayManaus();
    setForm({
      vehicle_id: '',
      destination: '',
      departure_date: today,
      departure_time: '',
      return_date: today,
      return_time: '',
      purpose: '',
    });
  }, [open]);

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await fleetApi.requests.save(form);
      onSaved('Solicitação enviada para análise.');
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
          <DialogTitle>Nova solicitação de veículo</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label>Veículo desejado *</Label>
            <Select value={form.vehicle_id} onValueChange={(v) => set('vehicle_id', v)}>
              <SelectTrigger><SelectValue placeholder="Selecione um veículo ativo" /></SelectTrigger>
              <SelectContent>
                {vehicles.length === 0 ? (
                  <SelectItem value="none" disabled>Nenhum veículo ativo disponível</SelectItem>
                ) : (
                  vehicles.map((vehicle) => (
                    <SelectItem key={vehicle.id} value={vehicle.id}>
                      {vehicle.plate} · {vehicle.label}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="destination">Destino *</Label>
            <Input
              id="destination"
              value={form.destination}
              onChange={(e) => set('destination', e.target.value)}
              placeholder="Cidade, cliente ou local"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="departure_date">Saída · data *</Label>
              <Input
                id="departure_date"
                type="date"
                value={form.departure_date}
                onChange={(e) => set('departure_date', e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="departure_time">Saída · hora *</Label>
              <Input
                id="departure_time"
                type="time"
                value={form.departure_time}
                onChange={(e) => set('departure_time', e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="return_date">Retorno · data *</Label>
              <Input
                id="return_date"
                type="date"
                value={form.return_date}
                onChange={(e) => set('return_date', e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="return_time">Retorno · hora *</Label>
              <Input
                id="return_time"
                type="time"
                value={form.return_time}
                onChange={(e) => set('return_time', e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="purpose">Finalidade da utilização *</Label>
            <Textarea
              id="purpose"
              value={form.purpose}
              onChange={(e) => set('purpose', e.target.value)}
              rows={3}
              placeholder="Motivo da viagem ou da utilização do veículo"
              required
            />
          </div>

          <p className="text-[11px] text-muted-foreground">
            Horários no fuso de Manaus (GMT-4). A reserva só existe depois da aprovação do gestor.
          </p>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Enviar solicitação
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}