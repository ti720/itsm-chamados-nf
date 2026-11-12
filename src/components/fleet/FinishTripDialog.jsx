import React, { useEffect, useState } from 'react';
import { Loader2, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fleetApi } from '@/lib/fleetApi';
import { FUEL_LEVEL_OPTIONS, blankItems } from '@/lib/fleetChecklist';
import { nowManausTime, todayManaus } from '@/lib/fleetUtils';
import { useGeoLocation } from '@/hooks/useGeoLocation';
import ChecklistForm from '@/components/fleet/ChecklistForm';
import ChecklistDateTimeFields from '@/components/fleet/ChecklistDateTimeFields';

// Etapa 1: checklist de retorno (quando ainda não registrado). Etapa 2: dados de encerramento.
export default function FinishTripDialog({ open, onOpenChange, trip, hasReturnChecklist, onFinished }) {
  const [step, setStep] = useState('data');
  const [items, setItems] = useState(blankItems());
  const [eventDate, setEventDate] = useState('');
  const [eventTime, setEventTime] = useState('');
  const [odometer, setOdometer] = useState('');
  const [fuelPercent, setFuelPercent] = useState('50');
  const [signature, setSignature] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const geo = useGeoLocation();

  const answered = items.filter((item) => item.condition).length;

  useEffect(() => {
    if (!open) return;
    setStep(hasReturnChecklist ? 'data' : 'checklist');
    setItems(blankItems());
    setEventDate(todayManaus());
    setEventTime(nowManausTime());
    setOdometer(trip?.start_odometer ? String(trip.start_odometer) : '');
    setFuelPercent('50');
    setSignature('');
    setError('');
  }, [open, trip, hasReturnChecklist]);

  const setItem = (key, field, value) =>
    setItems((prev) => prev.map((item) => (item.key === key ? { ...item, [field]: value } : item)));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (!hasReturnChecklist) {
        await fleetApi.trips.checklist({
          trip_id: trip.id,
          type: 'retorno',
          items,
          event_date: eventDate,
          event_time: eventTime,
          signature_name: signature,
        });
      }
      await fleetApi.trips.finish({
        trip_id: trip.id,
        odometer,
        fuel_percent: fuelPercent,
        signature_name: signature,
        latitude: geo.coords?.latitude,
        longitude: geo.coords?.longitude,
      });
      onFinished();
      onOpenChange(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {step === 'checklist' ? 'Etapa 1 · Checklist de retorno' : 'Etapa 2 · Encerrar viagem'}
          </DialogTitle>
        </DialogHeader>

        {step === 'checklist' ? (
          <div className="space-y-3">
            <p className="text-[11px] text-muted-foreground">
              Vistoria de devolução do veículo. Ela precisa ser registrada antes de encerrar a viagem.
            </p>
            <ChecklistDateTimeFields
              type="retorno"
              date={eventDate}
              time={eventTime}
              onDateChange={setEventDate}
              onTimeChange={setEventTime}
            />
            <ChecklistForm items={items} setItem={setItem} />
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
              <Button
                type="button"
                onClick={() => setStep('data')}
                disabled={answered < items.length || !eventDate || !eventTime}
              >
                Continuar
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="end_odometer">KM final *</Label>
                <Input
                  id="end_odometer"
                  type="number"
                  min={trip?.start_odometer || 0}
                  step="1"
                  value={odometer}
                  onChange={(e) => setOdometer(e.target.value)}
                  required
                />
                <p className="text-[10px] text-muted-foreground">KM inicial: {trip?.start_odometer}</p>
              </div>
              <div className="space-y-1.5">
                <Label>Combustível *</Label>
                <Select value={fuelPercent} onValueChange={setFuelPercent}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {FUEL_LEVEL_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={String(option.value)}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="signature">Assinatura do motorista *</Label>
              <Input
                id="signature"
                value={signature}
                onChange={(e) => setSignature(e.target.value)}
                placeholder="Nome completo do motorista"
                required
              />
            </div>

            <Button type="button" variant="outline" size="sm" onClick={geo.locate} disabled={geo.loading}>
              {geo.loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <MapPin className="w-4 h-4" />}
              Registrar localização
            </Button>
            <p className="text-[11px] text-muted-foreground">
              {geo.coords ? 'Localização registrada.' : geo.error || 'A localização é opcional.'}
            </p>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => (hasReturnChecklist ? onOpenChange(false) : setStep('checklist'))}
              >
                Voltar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Confirmar devolução
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}