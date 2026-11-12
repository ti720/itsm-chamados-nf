import React, { useEffect, useState } from 'react';
import { CalendarPlus, ClipboardList, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { useFleet } from '@/lib/FleetContext';
import { useAuth } from '@/lib/AuthContext';
import { fleetApi } from '@/lib/fleetApi';
import { REQUEST_STATUS, canDelete, canManage, canRequest } from '@/lib/fleetUtils';
import { cn } from '@/lib/utils';
import RequestCard from '@/components/fleet/RequestCard';
import RequestFormDialog from '@/components/fleet/RequestFormDialog';
import RequestDecisionDialog from '@/components/fleet/RequestDecisionDialog';
import RequestCancelDialog from '@/components/fleet/RequestCancelDialog';
import DeleteRecordDialog from '@/components/fleet/DeleteRecordDialog';
import FleetRequestsReport from '@/components/fleet/FleetRequestsReport';

const FILTERS = [{ value: 'todas', label: 'Todas' }, ...Object.entries(REQUEST_STATUS).map(([value, label]) => ({ value, label }))];

export default function FleetRequests() {
  const { toast } = useToast();
  const { role } = useFleet();
  const { user } = useAuth();
  const manage = canManage(role);
  const requester = canRequest(role);
  const mayDelete = canDelete(role);

  const [items, setItems] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('todas');
  const [formOpen, setFormOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [deciding, setDeciding] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [requests, options] = await Promise.all([
        fleetApi.requests.list(),
        requester ? fleetApi.requests.options() : Promise.resolve({ items: [] }),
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

  useEffect(() => { load(); }, []);

  const remove = async () => {
    try {
      await fleetApi.requests.remove(deleting.id);
      toast({ title: 'Solicitação excluída', description: deleting.protocol });
      load();
      return true;
    } catch (err) {
      toast({ title: 'Não foi possível excluir', description: err.message, variant: 'destructive' });
      return false;
    }
  };

  const visible = filter === 'todas' ? items : items.filter((item) => item.status === filter);
  const pending = items.filter((item) => item.status === 'pendente').length;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">Solicitações de veículo</h1>
          <p className="text-xs text-muted-foreground">
            {loading
              ? 'Carregando...'
              : manage
                ? `${items.length} solicitação(ões) · ${pending} pendente(s)`
                : `${items.length} solicitação(ões) sua(s) · ${pending} pendente(s)`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {manage && (
            <Button size="sm" variant="outline" onClick={() => setReportOpen(true)} disabled={loading || items.length === 0}>
              <FileText className="w-4 h-4" /> Relatório
            </Button>
          )}
          {requester && (
            <Button size="sm" onClick={() => setFormOpen(true)}>
              <CalendarPlus className="w-4 h-4" /> Nova solicitação
            </Button>
          )}
        </div>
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
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                filter === option.value
                  ? 'border-primary/40 bg-primary/10 text-primary'
                  : 'border-border text-muted-foreground hover:bg-accent'
              )}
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
          <CardContent className="p-10 text-center space-y-2">
            <ClipboardList className="w-8 h-8 text-muted-foreground mx-auto" />
            <p className="text-sm font-medium">
              {items.length === 0 ? 'Nenhuma solicitação registrada' : 'Nenhuma solicitação neste status'}
            </p>
            <p className="text-xs text-muted-foreground">
              {requester
                ? 'Abra uma nova solicitação informando veículo, destino, período e finalidade.'
                : manage
                  ? 'As solicitações abertas pelos solicitantes aparecem aqui.'
                  : 'Este perfil não possui operações de reserva nesta etapa.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {visible.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              canDecide={manage}
              canCancel={manage || (requester && request.status === 'pendente')}
              canDelete={mayDelete}
              onDecide={setDeciding}
              onCancel={setCancelling}
              onDelete={setDeleting}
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
        onSaved={(message) => { toast({ title: message }); load(); }}
      />
      <RequestDecisionDialog
        open={!!deciding}
        onOpenChange={(value) => { if (!value) setDeciding(null); }}
        request={deciding}
        onDone={(message) => { toast({ title: message }); load(); }}
      />
      <RequestCancelDialog
        open={!!cancelling}
        onOpenChange={(value) => { if (!value) setCancelling(null); }}
        request={cancelling}
        onDone={(message) => { toast({ title: message }); load(); }}
      />
      <FleetRequestsReport
        open={reportOpen}
        onOpenChange={setReportOpen}
        requests={items}
      />
      <DeleteRecordDialog
        open={!!deleting}
        onOpenChange={(value) => { if (!value) setDeleting(null); }}
        title={`Excluir solicitação ${deleting?.protocol || ''}?`}
        description="A solicitação e a reserva vinculada serão removidas definitivamente. Esta ação não pode ser desfeita."
        onConfirm={remove}
      />
    </div>
  );
}