import React, { useEffect, useState } from 'react';
import { ShieldCheck, Plus, Pencil, Ban, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { fleetApi } from '@/lib/fleetApi';
import { ACCESS_ROLE_STYLES, FLEET_ROLE_DESCRIPTIONS, FLEET_ROLES, canDelete, formatManaus } from '@/lib/fleetUtils';
import { useFleet } from '@/lib/FleetContext';
import AccessGrantDialog from '@/components/fleet/AccessGrantDialog';
import DeleteRecordDialog from '@/components/fleet/DeleteRecordDialog';

export default function FleetAccess() {
  const { toast } = useToast();
  const { role } = useFleet();
  const mayDelete = canDelete(role);
  const [items, setItems] = useState([]);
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
      const [accesses, accounts] = await Promise.all([fleetApi.access.list(), fleetApi.access.users()]);
      setItems(accesses.items || []);
      setUsers(accounts.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const deactivate = async (access) => {
    try {
      await fleetApi.access.deactivate(access.id);
      toast({ title: 'Acesso inativado', description: access.user_name });
      load();
    } catch (err) {
      toast({ title: 'Não foi possível inativar', description: err.message, variant: 'destructive' });
    }
  };

  const remove = async () => {
    try {
      await fleetApi.access.remove(deleting.id);
      toast({ title: 'Acesso excluído', description: deleting.user_name || deleting.user_email });
      load();
      return true;
    } catch (err) {
      toast({ title: 'Não foi possível excluir', description: err.message, variant: 'destructive' });
      return false;
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">Acessos do Driver</h1>
          <p className="text-xs text-muted-foreground">
            Perfis de frota por conta. Cada usuário tem uma única associação ativa.
          </p>
        </div>
        <Button size="sm" onClick={() => { setEditing(null); setOpen(true); }}>
          <Plus className="w-4 h-4" /> Conceder acesso
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground py-10 text-center">Carregando acessos...</p>
      ) : items.length === 0 ? (
        <Card className="border-dashed shadow-none">
          <CardContent className="p-10 text-center space-y-2">
            <ShieldCheck className="w-8 h-8 text-muted-foreground mx-auto" />
            <p className="text-sm font-medium">Nenhum acesso de frota concedido</p>
            <p className="text-xs text-muted-foreground">Conceda o primeiro perfil para liberar o módulo.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {items.map((access) => (
            <Card key={access.id} className="border-border/70 shadow-sm">
              <CardContent className="p-4 flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold truncate">{access.user_name || access.user_email}</p>
                    <span className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${ACCESS_ROLE_STYLES[access.fleet_role] || ''}`}>
                      {FLEET_ROLES[access.fleet_role] || access.fleet_role}
                    </span>
                    {access.active ? (
                      <span className="text-[10px] font-semibold text-success">Ativo</span>
                    ) : (
                      <span className="text-[10px] font-semibold text-muted-foreground">Inativo</span>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate">{access.user_email}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {FLEET_ROLE_DESCRIPTIONS[access.fleet_role]} · atualizado em {formatManaus(access.updated_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => { setEditing(access); setOpen(true); }}>
                    <Pencil className="w-3.5 h-3.5" /> Alterar
                  </Button>
                  {access.active && (
                    <Button size="sm" variant="ghost" onClick={() => deactivate(access)}>
                      <Ban className="w-3.5 h-3.5" /> Inativar
                    </Button>
                  )}
                  {mayDelete && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      onClick={() => setDeleting(access)}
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

      <AccessGrantDialog
        open={open}
        onOpenChange={setOpen}
        users={users}
        access={editing}
        onSaved={(message) => { toast({ title: message }); load(); }}
      />

      <DeleteRecordDialog
        open={!!deleting}
        onOpenChange={(value) => { if (!value) setDeleting(null); }}
        title={`Excluir acesso de ${deleting?.user_name || deleting?.user_email || ''}?`}
        description="A associação de perfil de frota será removida definitivamente. Esta ação não pode ser desfeita."
        onConfirm={remove}
      />
    </div>
  );
}