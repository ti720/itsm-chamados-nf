import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { fleetApi } from '@/lib/fleetApi';
import { CHECKLIST_ITEMS, CHECKLIST_TYPES, blankItems } from '@/lib/fleetChecklist';
import { nowManausTime, todayManaus } from '@/lib/fleetUtils';
import ChecklistForm from '@/components/fleet/ChecklistForm';
import ChecklistDateTimeFields from '@/components/fleet/ChecklistDateTimeFields';

export default function DriverChecklist() {
  const { tripId, tipo } = useParams();
  const navigate = useNavigate();
  const type = tipo === 'retorno' ? 'retorno' : 'saida';

  const [trip, setTrip] = useState(null);
  const [departureDone, setDepartureDone] = useState(true);
  const [items, setItems] = useState(blankItems());
  const [eventDate, setEventDate] = useState(todayManaus());
  const [eventTime, setEventTime] = useState(nowManausTime());
  const [signature, setSignature] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const result = await fleetApi.trips.trip(tripId);
        if (!alive) return;
        setTrip(result.trip);
        const lists = result.checklists || [];
        setDepartureDone(lists.some((item) => item.type === 'saida'));
        const existing = lists.find((item) => item.type === type);
        if (existing) {
          setItems(
            CHECKLIST_ITEMS.map((base) => {
              const found = (existing.items || []).find((item) => item.key === base.key);
              return {
                ...base,
                condition: found?.condition || '',
                observation: found?.observation || '',
                photo: found?.photo || '',
              };
            })
          );
          setSignature(existing.signature_name || '');
          if (existing.event_date) setEventDate(existing.event_date);
          if (existing.event_time) setEventTime(existing.event_time);
        }
      } catch (err) {
        if (alive) setError(err.message);
      } finally {
        if (alive) setLoading(false);
      }
    };
    load();
    return () => {
      alive = false;
    };
  }, [tripId, type]);

  const setItem = (key, field, value) =>
    setItems((prev) => prev.map((item) => (item.key === key ? { ...item, [field]: value } : item)));

  const answered = items.filter((item) => item.condition).length;

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (answered < items.length) {
      setError('Avalie todos os itens da vistoria.');
      return;
    }
    if (!eventDate || !eventTime) {
      setError(`Informe a data e a hora de ${type === 'retorno' ? 'retorno' : 'saída'}.`);
      return;
    }
    setSaving(true);
    try {
      await fleetApi.trips.checklist({
        trip_id: tripId,
        type,
        items,
        event_date: eventDate,
        event_time: eventTime,
        signature_name: signature,
      });
      navigate(`/frota/motorista/viagem/${tripId}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="p-6 text-sm text-muted-foreground text-center">Carregando checklist...</p>;

  const blocked = type === 'retorno' && !departureDone;

  return (
    <div className="p-4 space-y-4">
      <Link to={`/frota/motorista/viagem/${tripId}`} className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <ArrowLeft className="w-3.5 h-3.5" /> Voltar para a viagem
      </Link>

      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">
          {type === 'saida' ? 'Etapa 1 de 2 · antes de iniciar a viagem' : 'Etapa 2 de 2 · antes de encerrar a viagem'}
        </p>
        <h1 className="text-base font-semibold">{CHECKLIST_TYPES[type]}</h1>
        <p className="text-[11px] text-muted-foreground">
          {trip?.vehicle_plate} · {trip?.vehicle_label} · {trip?.destination}
        </p>
      </div>

      {blocked ? (
        <Card className="border-warning/40 bg-warning/5 shadow-none">
          <CardContent className="p-4 space-y-3">
            <p className="text-xs flex items-start gap-2">
              <Lock className="w-4 h-4 text-warning shrink-0 mt-0.5" />
              O checklist de retorno só é liberado depois do checklist de saída desta viagem.
            </p>
            <Link to={`/frota/motorista/checklist/${tripId}/saida`}>
              <Button size="sm" className="w-full">Fazer checklist de saída</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <ChecklistDateTimeFields
            type={type}
            date={eventDate}
            time={eventTime}
            onDateChange={setEventDate}
            onTimeChange={setEventTime}
          />
          <ChecklistForm items={items} setItem={setItem} />

          <Card className="shadow-none">
            <CardContent className="p-4 space-y-1.5">
              <Label htmlFor="signature" className="text-xs">Confirmação do motorista *</Label>
              <Input
                id="signature"
                value={signature}
                onChange={(e) => setSignature(e.target.value)}
                placeholder="Nome completo do motorista"
                required
              />
            </CardContent>
          </Card>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <Button type="submit" className="w-full" disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Salvar checklist
          </Button>
        </form>
      )}
    </div>
  );
}