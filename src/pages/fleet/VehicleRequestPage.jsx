import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CalendarPlus, ClipboardList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { fleetApi } from '@/lib/fleetApi';
import { REQUEST_STATUS } from '@/lib/fleetUtils';
import RequestCard from '@/components/fleet/RequestCard';
import RequestFormDialog from '@/components/fleet/RequestFormDialog';
import RequestCancelDialog from '@/components/fleet/RequestCancelDialog';

const FILTERS = [{ value: 'todas', label: 'Todas' }, ...Object.entries(REQUEST_STATUS).map(([value, label]) => ({ value, label }))];

// Acesso de solicitante para qualquer usuário autenticado: o servidor limita a
// operação às próprias solicitações, mesmo sem associação de frota.
export default function VehicleRequestPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('todas');
  const [formOpen, setFormOpen] = useState(false);
  const [cancelling, setCancelling] = useState(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [requests, options] = await Promise.all([
        fleetApi.requests.list(),
        fleetApi.requests.options(),
      ]);
      setItems(requests.items || []);
      setVehicles(options.items || []);
      setDrivers(options.drivers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const visible = filter === 'todas' ? items : items.filter((item) => item.status === filter);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-3xl mx-auto space-y-4">
      <Link to="/" className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <ArrowLeft className="w-3.5 h-3.5" /> Voltar ao início
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">Solicitar veículo</h1>
          <p className="text-xs text-muted-foreground">
            {loading ? 'Carregando...' : `${items.length} solicitação(ões) sua(s)`}
          </p>
        </div>
        <Button size="sm" onClick={() => setFormOpen(true)}>
          <CalendarPlus className="w-4 h-4" /> Nova solicitação
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {!loading && !error && (
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setFilter(option.value)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                filter === option.value
                  ? 'border-primary/40 bg-primary/10 text-primary'
                  : 'border-border text-muted-foreground hover:bg-accent'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground py-10 text-center">Carregando solicitações...</p>
      ) : visible.length === 0 ? (
        <Card className="border-dashed shadow-none">
          <CardContent className="p-8 text-center space-y-2">
            <ClipboardList className="w-8 h-8 text-muted-foreground mx-auto" />
            <p className="text-sm font-medium">
              {items.length === 0 ? 'Você ainda não abriu solicitações' : 'Nenhuma solicitação neste status'}
            </p>
            <p className="text-xs text-muted-foreground">
              Informe veículo, destino, período e finalidade. A reserva só existe após a aprovação da gestão da frota.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {visible.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              canDecide={false}
              canCancel={request.status === 'pendente'}
              onDecide={() => {}}
              onCancel={setCancelling}
            />
          ))}
        </div>
      )}

      <RequestFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        vehicles={vehicles}
        drivers={drivers}
        defaultRequesterName={user?.full_name || ''}
        onSaved={(message) => {
          toast({ title: message });
          load();
        }}
      />
      <RequestCancelDialog
        open={!!cancelling}
        onOpenChange={(value) => {
          if (!value) setCancelling(null);
        }}
        request={cancelling}
        onDone={(message) => {
          toast({ title: message });
          load();
        }}
      />
    </div>
  );
}