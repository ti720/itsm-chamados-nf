import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { fleetApi } from '@/lib/fleetApi';
import { useGeoLocation } from '@/hooks/useGeoLocation';
import PhotoInput from '@/components/fleet/PhotoInput';

export default function DriverIncident() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const [trip, setTrip] = useState(null);
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const geo = useGeoLocation();

  useEffect(() => {
    fleetApi.trips
      .trip(tripId)
      .then((result) => setTrip(result.trip))
      .catch((err) => setError(err.message));
  }, [tripId]);

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await fleetApi.trips.incident({
        trip_id: tripId,
        description,
        photos,
        latitude: geo.coords?.latitude,
        longitude: geo.coords?.longitude,
      });
      navigate(`/frota/motorista/viagem/${tripId}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 space-y-4">
      <Link to={`/frota/motorista/viagem/${tripId}`} className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <ArrowLeft className="w-3.5 h-3.5" /> Voltar para a viagem
      </Link>

      <div>
        <h1 className="text-base font-semibold">Registrar ocorrência</h1>
        <p className="text-[11px] text-muted-foreground">
          {trip?.vehicle_plate} · {trip?.protocol} — o registro é encaminhado à gestão da frota.
        </p>
      </div>

      <form onSubmit={submit} className="space-y-3">
        <Card className="shadow-none">
          <CardContent className="p-4 space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="description" className="text-xs">Descrição do problema *</Label>
              <Textarea
                id="description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="O que aconteceu com o veículo?"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Fotografias</Label>
              <PhotoInput photos={photos} onChange={setPhotos} max={4} />
            </div>

            <Button type="button" variant="outline" size="sm" onClick={geo.locate} disabled={geo.loading}>
              {geo.loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <MapPin className="w-4 h-4" />}
              Registrar localização
            </Button>
            <p className="text-[11px] text-muted-foreground">
              {geo.coords
                ? `Local registrado (${geo.coords.latitude.toFixed(5)}, ${geo.coords.longitude.toFixed(5)}).`
                : geo.error || 'A localização é opcional e depende da autorização do dispositivo.'}
            </p>
          </CardContent>
        </Card>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <Button type="submit" className="w-full" disabled={saving}>
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          Enviar ocorrência
        </Button>
      </form>
    </div>
  );
}