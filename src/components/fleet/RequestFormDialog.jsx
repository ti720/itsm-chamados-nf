import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fleetApi } from '@/lib/fleetApi';

export default function RequestFormDialog({
  open,
  onOpenChange,
  vehicles,
  drivers = [],
  defaultRequesterName = '',
  onSaved,
}) {
  const [form, setForm] = useState({
    requester_name: '',
    vehicle_id: '',
    driver_id: '',
    destination: '',
    purpose: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm({
      requester_name: defaultRequesterName,
      vehicle_id: '',
      driver_id: '',
      destination: '',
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
            <Label htmlFor="requester_name">Colaborador solicitante *</Label>
            <Input
              id="requester_name"
              value={form.requester_name}
              onChange={(e) => set('requester_name', e.target.value)}
              placeholder="Nome de quem vai utilizar o veículo"
              required
            />
          </div>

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
            <Label>Motorista</Label>
            <Select
              value={form.driver_id || 'auto'}
              onValueChange={(v) => set('driver_id', v === 'auto' ? '' : v)}
            >
              <SelectTrigger><SelectValue placeholder="Automático" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Automático (definido na aprovação)</SelectItem>
                {drivers.map((driver) => (
                  <SelectItem key={driver.id} value={driver.id}>
                    {driver.name}{driver.on_trip ? ' · em viagem' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground">
              O motorista escolhido recebe a solicitação na área do motorista e por e-mail.
            </p>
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
            A data e a hora de saída e de retorno são informadas no checklist de saída e no checklist
            de retorno. A reserva só existe depois da aprovação do gestor.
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