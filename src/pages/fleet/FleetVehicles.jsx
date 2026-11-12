import React, { useEffect, useState } from 'react';
import { Truck, Plus, Pencil, Ban, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { fleetApi } from '@/lib/fleetApi';
import { VEHICLE_STATUS, VEHICLE_STATUS_STYLES, canDelete, formatDate, formatNumber } from '@/lib/fleetUtils';
import { useFleet } from '@/lib/FleetContext';
import VehicleFormDialog from '@/components/fleet/VehicleFormDialog';
import DeleteRecordDialog from '@/components/fleet/DeleteRecordDialog';

export default function FleetVehicles() {
  const { toast } = useToast();
  const { role } = useFleet();
  const mayDelete = canDelete(role);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fleetApi.vehicles.list();
      setItems(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const deactivate = async (vehicle) => {
    try {
      await fleetApi.vehicles.deactivate(vehicle.id);
      toast({ title: 'Veículo inativado', description: vehicle.plate });
      load();
    } catch (err) {
      toast({ title: 'Não foi possível inativar', description: err.message, variant: 'destructive' });
    }
  };

  const remove = async () => {
    try {
      await fleetApi.vehicles.remove(deleting.id);
      toast({ title: 'Veículo excluído', description: deleting.plate });
      load();
      return true;
    } catch (err) {
      toast({ title: 'Não foi possível excluir', description: err.message, variant: 'destructive' });
      return false;
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">Veículos</h1>
          <p className="text-xs text-muted-foreground">
            {loading ? 'Carregando...' : `${items.length} veículo(s) no cadastro`}
          </p>
        </div>
        <Button size="sm" onClick={() => { setEditing(null); setOpen(true); }}>
          <Plus className="w-4 h-4" /> Novo veículo
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground py-10 text-center">Carregando veículos...</p>
      ) : items.length === 0 ? (
        <Card className="border-dashed shadow-none">
          <CardContent className="p-10 text-center space-y-2">
            <Truck className="w-8 h-8 text-muted-foreground mx-auto" />
            <p className="text-sm font-medium">Nenhum veículo cadastrado</p>
            <p className="text-xs text-muted-foreground">Cadastre o primeiro veículo da frota para começar.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {items.map((vehicle) => (
            <Card key={vehicle.id} className="border-border/70 shadow-sm">
              <CardContent className="p-4 sm:p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold tracking-tight">{vehicle.plate}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {[vehicle.brand, vehicle.model].filter(Boolean).join(' ') || 'Sem marca/modelo'}
                      {vehicle.year ? ` · ${vehicle.year}` : ''}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${VEHICLE_STATUS_STYLES[vehicle.status] || ''}`}>
                    {VEHICLE_STATUS[vehicle.status] || vehicle.status}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div>
                    <p className="text-muted-foreground">Km</p>
                    <p className="font-medium">{formatNumber(vehicle.odometer)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Combustível</p>
                    <p className="font-medium">{vehicle.fuel_type || '—'}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Revisão</p>
                    <p className="font-medium">{formatDate(vehicle.next_service_date)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <Button size="sm" variant="outline" onClick={() => { setEditing(vehicle); setOpen(true); }}>
                    <Pencil className="w-3.5 h-3.5" /> Editar
                  </Button>
                  {vehicle.status !== 'inativo' && (
                    <Button size="sm" variant="ghost" onClick={() => deactivate(vehicle)}>
                      <Ban className="w-3.5 h-3.5" /> Inativar
                    </Button>
                  )}
                  {mayDelete && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      onClick={() => setDeleting(vehicle)}
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Excluir
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <VehicleFormDialog
        open={open}
        onOpenChange={setOpen}
        vehicle={editing}
        onSaved={(message) => { toast({ title: message }); load(); }}
      />

      <DeleteRecordDialog
        open={!!deleting}
        onOpenChange={(value) => { if (!value) setDeleting(null); }}
        title={`Excluir veículo ${deleting?.plate || ''}?`}
        description="O veículo será removido definitivamente do cadastro. Esta ação não pode ser desfeita."
        onConfirm={remove}
      />
    </div>
  );
}