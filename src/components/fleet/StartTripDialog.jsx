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

// Etapa 1: checklist de saída. Etapa 2: dados de saída e início da viagem.
export default function StartTripDialog({ open, onOpenChange, reservations, initialId, driverName, onStarted }) {
  const [step, setStep] = useState('checklist');
  const [items, setItems] = useState(blankItems());
  const [eventDate, setEventDate] = useState('');
  const [eventTime, setEventTime] = useState('');
  const [reservationId, setReservationId] = useState('');
  const [odometer, setOdometer] = useState('');
  const [fuelPercent, setFuelPercent] = useState('100');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const geo = useGeoLocation();

  const selected = reservations.find((item) => item.id === reservationId) || null;
  const answered = items.filter((item) => item.condition).length;

  useEffect(() => {
    if (!open) return;
    const first = initialId || reservations[0]?.id || '';
    const item = reservations.find((r) => r.id === first) || null;
    setStep('checklist');
    setItems(blankItems());
    setEventDate(todayManaus());
    setEventTime(nowManausTime());
    setReservationId(first);
    setOdometer(item?.odometer ? String(item.odometer) : '');
    setFuelPercent('100');
    setError('');
  }, [open, initialId, reservations]);

  const setItem = (key, field, value) =>
    setItems((prev) => prev.map((item) => (item.key === key ? { ...item, [field]: value } : item)));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const result = await fleetApi.trips.start({
        reservation_id: reservationId,
        odometer,
        fuel_percent: fuelPercent,
        latitude: geo.coords?.latitude,
        longitude: geo.coords?.longitude,
      });
      await fleetApi.trips
        .checklist({
          trip_id: result.trip.id,
          type: 'saida',
          items,
          event_date: eventDate,
          event_time: eventTime,
          signature_name: driverName || 'Motorista',
        })
        .catch(() => null);
      onStarted(result.trip);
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
            {step === 'checklist' ? 'Etapa 1 · Checklist de saída' : 'Etapa 2 · Início da viagem'}
          </DialogTitle>
        </DialogHeader>

        {step === 'checklist' ? (
          <div className="space-y-3">
            <p className="text-[11px] text-muted-foreground">
              A vistoria do veículo precisa ser concluída antes de iniciar a viagem.
            </p>
            <ChecklistDateTimeFields
              type="saida"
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
            <div className="space-y-1.5">
              <Label>Reserva aprovada *</Label>
              <Select
                value={reservationId}
                onValueChange={(value) => {
                  setReservationId(value);
                  const item = reservations.find((r) => r.id === value);
                  setOdometer(item?.odometer ? String(item.odometer) : '');
                }}
              >
                <SelectTrigger><SelectValue placeholder="Selecione a reserva" /></SelectTrigger>
                <SelectContent>
                  {reservations.length === 0 ? (
                    <SelectItem value="none" disabled>Nenhuma reserva vigente</SelectItem>
                  ) : (
                    reservations.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.vehicle_plate} · {item.destination}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              {selected && (
                <p className="text-[11px] text-muted-foreground">
                  {selected.vehicle_label || 'Veículo'} · {selected.destination}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="odometer">KM inicial *</Label>
                <Input
                  id="odometer"
                  type="number"
                  min="0"
                  step="1"
                  value={odometer}
                  onChange={(e) => setOdometer(e.target.value)}
                  required
                />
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

            <div className="rounded-lg border border-border p-3 space-y-2">
              <Button type="button" variant="outline" size="sm" onClick={geo.locate} disabled={geo.loading}>
                {geo.loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <MapPin className="w-4 h-4" />}
                Registrar localização
              </Button>
              <p className="text-[11px] text-muted-foreground">
                {geo.coords
                  ? `Localização registrada (${geo.coords.latitude.toFixed(5)}, ${geo.coords.longitude.toFixed(5)}).`
                  : geo.error || 'A localização é opcional e depende da autorização do dispositivo.'}
              </p>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setStep('checklist')}>Voltar</Button>
              <Button type="submit" disabled={saving || !reservationId || reservationId === 'none'}>
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Iniciar viagem
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}