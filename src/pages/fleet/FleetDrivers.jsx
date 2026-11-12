import React, { useEffect, useState } from 'react';
import { Users, Plus, Pencil, Ban, Link2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { fleetApi } from '@/lib/fleetApi';
import { useFleet } from '@/lib/FleetContext';
import { DRIVER_STATUS, DRIVER_STATUS_STYLES, canDelete, formatDate } from '@/lib/fleetUtils';
import DriverFormDialog from '@/components/fleet/DriverFormDialog';
import DeleteRecordDialog from '@/components/fleet/DeleteRecordDialog';
import FleetPhoto from '@/components/fleet/FleetPhoto';

function DriverCard({ driver }) {
  return (
    <Card className="border-border/70 shadow-sm">
      <CardContent className="p-4 sm:p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            {driver.photo ? (
              <FleetPhoto
                fileUri={driver.photo}
                alt={driver.full_name}
                className="w-12 h-12 rounded-full object-cover border border-border shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center shrink-0">
                <Users className="w-5 h-5 text-muted-foreground" />
              </div>
            )}
            <div className="min-w-0">
              <p className="font-semibold tracking-tight truncate">{driver.full_name}</p>
              <p className="text-xs text-muted-foreground truncate">{driver.phone || driver.email || 'Sem contato'}</p>
            </div>
          </div>
          <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${DRIVER_STATUS_STYLES[driver.status] || ''}`}>
            {DRIVER_STATUS[driver.status] || driver.status}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-[11px]">
          <div>
            <p className="text-muted-foreground">CNH</p>
            <p className="font-medium">{driver.cnh_number || '—'}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Categoria</p>
            <p className="font-medium">{driver.cnh_category || '—'}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Validade</p>
            <p className="font-medium">{formatDate(driver.cnh_expiry)}</p>
          </div>
        </div>
        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Link2 className="w-3 h-3" />
          {driver.user_email ? `Conta: ${driver.user_email}` : 'Sem conta vinculada'}
        </p>
      </CardContent>
    </Card>
  );
}

export default function FleetDrivers() {
  const { role } = useFleet();
  const { toast } = useToast();
  const isDriver = role === 'driver';
  const mayDelete = canDelete(role);
  const [items, setItems] = useState([]);
  const [mine, setMine] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      if (isDriver) {
        const data = await fleetApi.drivers.mine();
        setMine(data.item);
      } else {
        const [list, accounts] = await Promise.all([fleetApi.drivers.list(), fleetApi.drivers.users()]);
        setItems(list.items || []);
        setUsers(accounts.items || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [isDriver]);

  const deactivate = async (driver) => {
    try {
      await fleetApi.drivers.deactivate(driver.id);
      toast({ title: 'Motorista inativado', description: driver.full_name });
      load();
    } catch (err) {
      toast({ title: 'Não foi possível inativar', description: err.message, variant: 'destructive' });
    }
  };

  const remove = async () => {
    try {
      await fleetApi.drivers.remove(deleting.id);
      toast({ title: 'Motorista excluído', description: deleting.full_name });
      load();
      return true;
    } catch (err) {
      toast({ title: 'Não foi possível excluir', description: err.message, variant: 'destructive' });
      return false;
    }
  };

  if (isDriver) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-3xl mx-auto space-y-4">
        <div>
          <h1 className="text-lg font-semibold">Meu cadastro</h1>
          <p className="text-xs text-muted-foreground">Somente leitura — alterações são feitas pelo Gestor de Frota.</p>
        </div>
        {loading ? (
          <p className="text-sm text-muted-foreground py-10 text-center">Carregando...</p>
        ) : error ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>
        ) : !mine ? (
          <Card className="border-dashed shadow-none">
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              Nenhum cadastro de motorista vinculado à sua conta.
            </CardContent>
          </Card>
        ) : (
          <>
            <DriverCard driver={mine} />
            {mine.notes && (
              <Card className="border-border/70 shadow-sm">
                <CardContent className="p-4 text-sm">
                  <p className="text-[11px] text-muted-foreground mb-1">Observações</p>
                  {mine.notes}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">Motoristas</h1>
          <p className="text-xs text-muted-foreground">
            {loading ? 'Carregando...' : `${items.length} motorista(s) cadastrado(s)`}
          </p>
        </div>
        <Button size="sm" onClick={() => { setEditing(null); setOpen(true); }}>
          <Plus className="w-4 h-4" /> Novo motorista
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground py-10 text-center">Carregando motoristas...</p>
      ) : items.length === 0 ? (
        <Card className="border-dashed shadow-none">
          <CardContent className="p-10 text-center space-y-2">
            <Users className="w-8 h-8 text-muted-foreground mx-auto" />
            <p className="text-sm font-medium">Nenhum motorista cadastrado</p>
            <p className="text-xs text-muted-foreground">Cadastre um motorista e vincule a conta de acesso quando houver.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {items.map((driver) => (
            <div key={driver.id} className="space-y-2">
              <DriverCard driver={driver} />
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => { setEditing(driver); setOpen(true); }}>
                  <Pencil className="w-3.5 h-3.5" /> Editar
                </Button>
                {driver.status !== 'inativo' && (
                  <Button size="sm" variant="ghost" onClick={() => deactivate(driver)}>
                    <Ban className="w-3.5 h-3.5" /> Inativar
                  </Button>
                )}
                {mayDelete && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={() => setDeleting(driver)}
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Excluir
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <DriverFormDialog
        open={open}
        onOpenChange={setOpen}
        driver={editing}
        users={users}
        onSaved={(message) => { toast({ title: message }); load(); }}
      />

      <DeleteRecordDialog
        open={!!deleting}
        onOpenChange={(value) => { if (!value) setDeleting(null); }}
        title={`Excluir motorista ${deleting?.full_name || ''}?`}
        description="O cadastro do motorista será removido definitivamente. Esta ação não pode ser desfeita."
        onConfirm={remove}
      />
    </div>
  );
}