import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { fleetApi } from '@/lib/fleetApi';
import { FUEL_TYPES } from '@/lib/fleetUtils';
import PhotoInput from '@/components/fleet/PhotoInput';

export default function DriverFuel() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const [trip, setTrip] = useState(null);
  const [form, setForm] = useState({ fuel_type: '', liters: '', amount: '', odometer: '', receipt_photo: [] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const result = await fleetApi.trips.trip(tripId);
        setTrip(result.trip);
        setForm((prev) => ({ ...prev, odometer: String(result.trip?.start_odometer || '') }));
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [tripId]);

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await fleetApi.trips.fuel({
        trip_id: tripId,
        fuel_type: form.fuel_type,
        liters: form.liters,
        amount: form.amount,
        odometer: form.odometer,
        receipt_photo: form.receipt_photo[0] || '',
      });
      navigate(`/frota/motorista/viagem/${tripId}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="p-6 text-sm text-muted-foreground text-center">Carregando...</p>;

  return (
    <div className="p-4 space-y-4">
      <Link to={`/frota/motorista/viagem/${tripId}`} className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <ArrowLeft className="w-3.5 h-3.5" /> Voltar para a viagem
      </Link>

      <div>
        <h1 className="text-base font-semibold">Abastecimento</h1>
        <p className="text-[11px] text-muted-foreground">{trip?.vehicle_plate} · {trip?.protocol}</p>
      </div>

      <form onSubmit={submit} className="space-y-3">
        <Card className="shadow-none">
          <CardContent className="p-4 space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Tipo de combustível *</Label>
              <Select value={form.fuel_type} onValueChange={(value) => set('fuel_type', value)}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {FUEL_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>{type}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="liters" className="text-xs">Litros *</Label>
                <Input
                  id="liters"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.liters}
                  onChange={(e) => set('liters', e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="amount" className="text-xs">Valor (R$) *</Label>
                <Input
                  id="amount"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.amount}
                  onChange={(e) => set('amount', e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="odometer" className="text-xs">Quilometragem atual *</Label>
              <Input
                id="odometer"
                type="number"
                min={trip?.start_odometer || 0}
                step="1"
                value={form.odometer}
                onChange={(e) => set('odometer', e.target.value)}
                required
              />
              <p className="text-[10px] text-muted-foreground">KM inicial da viagem: {trip?.start_odometer}</p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Foto do comprovante</Label>
              <PhotoInput
                photos={form.receipt_photo}
                onChange={(value) => set('receipt_photo', value)}
                max={1}
                label="Comprovante"
              />
            </div>
          </CardContent>
        </Card>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <Button type="submit" className="w-full" disabled={saving || !form.fuel_type}>
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          Salvar abastecimento
        </Button>
      </form>
    </div>
  );
}