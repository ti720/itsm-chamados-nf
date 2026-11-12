import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { fleetApi } from '@/lib/fleetApi';
import { CHECKLIST_ITEMS, CHECKLIST_TYPES, blankItems } from '@/lib/fleetChecklist';
import PhotoInput from '@/components/fleet/PhotoInput';

export default function DriverChecklist() {
  const { tripId, tipo } = useParams();
  const navigate = useNavigate();
  const type = tipo === 'retorno' ? 'retorno' : 'saida';

  const [trip, setTrip] = useState(null);
  const [items, setItems] = useState(blankItems());
  const [photos, setPhotos] = useState([]);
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
        const existing = (result.checklists || []).find((item) => item.type === type);
        if (existing) {
          setItems(
            CHECKLIST_ITEMS.map((base) => {
              const found = (existing.items || []).find((item) => item.key === base.key);
              return {
                ...base,
                condition: found?.condition || '',
                observation: found?.observation || '',
              };
            })
          );
          setPhotos(existing.photos || []);
          setSignature(existing.signature_name || '');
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
  const progress = Math.round((answered / items.length) * 100);
  const issues = items.filter((item) => item.condition === 'avaria').length;

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (answered < items.length) {
      setError('Avalie todos os itens da vistoria.');
      return;
    }
    setSaving(true);
    try {
      await fleetApi.trips.checklist({
        trip_id: tripId,
        type,
        items,
        photos,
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

  return (
    <div className="p-4 space-y-4">
      <Link to={`/frota/motorista/viagem/${tripId}`} className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <ArrowLeft className="w-3.5 h-3.5" /> Voltar para a viagem
      </Link>

      <div>
        <h1 className="text-base font-semibold">{CHECKLIST_TYPES[type]}</h1>
        <p className="text-[11px] text-muted-foreground">
          {trip?.vehicle_plate} · {trip?.vehicle_label} · {trip?.destination}
        </p>
      </div>

      <Card className="shadow-none">
        <CardContent className="p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium">Progresso da vistoria</span>
            <span className="text-muted-foreground">{answered}/{items.length} · {progress}%</span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-[11px] text-muted-foreground">
            {issues > 0 ? `${issues} item(ns) com avaria` : 'Nenhuma avaria registrada até agora'}
          </p>
        </CardContent>
      </Card>

      <form onSubmit={submit} className="space-y-3">
        {items.map((item) => (
          <Card key={item.key} className="shadow-none">
            <CardContent className="p-3 space-y-2">
              <p className="text-xs font-medium">{item.label}</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setItem(item.key, 'condition', 'ok')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors ${
                    item.condition === 'ok'
                      ? 'border-success/40 bg-success/15 text-success'
                      : 'border-border text-muted-foreground hover:bg-accent'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Sem problemas
                </button>
                <button
                  type="button"
                  onClick={() => setItem(item.key, 'condition', 'avaria')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors ${
                    item.condition === 'avaria'
                      ? 'border-destructive/40 bg-destructive/10 text-destructive'
                      : 'border-border text-muted-foreground hover:bg-accent'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> Com avaria
                </button>
              </div>
              {item.condition === 'avaria' && (
                <Textarea
                  rows={2}
                  value={item.observation}
                  onChange={(e) => setItem(item.key, 'observation', e.target.value)}
                  placeholder="Descreva a avaria encontrada"
                  className="text-xs"
                />
              )}
            </CardContent>
          </Card>
        ))}

        <Card className="shadow-none">
          <CardContent className="p-4 space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Evidências fotográficas</Label>
              <PhotoInput photos={photos} onChange={setPhotos} max={6} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="signature" className="text-xs">Confirmação do motorista *</Label>
              <Input
                id="signature"
                value={signature}
                onChange={(e) => setSignature(e.target.value)}
                placeholder="Nome completo do motorista"
                required
              />
            </div>
          </CardContent>
        </Card>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <Button type="submit" className="w-full" disabled={saving}>
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          Salvar checklist
        </Button>
      </form>
    </div>
  );
}