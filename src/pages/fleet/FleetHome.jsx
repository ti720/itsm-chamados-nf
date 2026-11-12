import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Truck, Users, ShieldCheck, ArrowRight, Gauge, CalendarPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { useFleet } from '@/lib/FleetContext';
import { fleetApi } from '@/lib/fleetApi';
import { FLEET_ROLES, canManage, formatDate } from '@/lib/fleetUtils';
import RequestFormDialog from '@/components/fleet/RequestFormDialog';

function Tile({ label, value, hint, icon: Icon }) {
  return (
    <Card className="border-border/70 shadow-sm">
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
          </div>
          <span className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <Icon className="w-4 h-4" />
          </span>
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

export default function FleetHome() {
  const { toast } = useToast();
  const { role } = useFleet();
  const [data, setData] = useState({ vehicles: [], drivers: [], accesses: [], audit: [], mine: null, requests: [] });
  const [vehicleOptions, setVehicleOptions] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const next = { vehicles: [], drivers: [], accesses: [], audit: [], mine: null, requests: [] };
      try {
        if (role === 'driver') {
          const res = await fleetApi.drivers.mine();
          next.mine = res.item;
        } else if (canManage(role)) {
          const [vehicles, drivers, audit, requests, options] = await Promise.all([
            fleetApi.vehicles.list(),
            fleetApi.drivers.list(),
            fleetApi.audit.list(),
            fleetApi.requests.list(),
            fleetApi.requests.options(),
          ]);
          setVehicleOptions(options.items || []);
          next.vehicles = vehicles.items || [];
          next.drivers = drivers.items || [];
          next.requests = requests.items || [];
          next.audit = (audit.items || []).slice(0, 5);
          if (role === 'fleet_admin') {
            const accesses = await fleetApi.access.list();
            next.accesses = accesses.items || [];
          }
        } else if (role === 'requester') {
          const requests = await fleetApi.requests.list();
          next.requests = requests.items || [];
        }
      } catch {
        // a visão geral é informativa; falhas aparecem nas telas de cadastro
      }
      if (active) {
        setData(next);
        setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [role]);

  const activeVehicles = data.vehicles.filter((v) => v.status === 'ativo').length;
  const inMaintenance = data.vehicles.filter((v) => v.status === 'manutencao').length;
  const activeDrivers = data.drivers.filter((d) => d.status === 'ativo').length;
  const activeAccesses = data.accesses.filter((a) => a.active === true).length;
  const admins = data.accesses.filter((a) => a.active === true && a.fleet_role === 'fleet_admin').length;
  const pendingRequests = data.requests.filter((r) => r.status === 'pendente').length;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-warning" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Driver · Nortefilm
          </p>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Gestão de frota</h1>
        <p className="text-sm text-muted-foreground max-w-xl">
          {FLEET_ROLES[role] || 'Acesso'} · permissões próprias do Driver, independentes do perfil de TI.
        </p>
        </div>
        {canManage(role) && (
          <Button size="sm" onClick={() => setFormOpen(true)}>
            <CalendarPlus className="w-4 h-4" /> Nova solicitação de veículo
          </Button>
        )}
      </header>

      {role === 'requester' && (
        <Card className="border-border/70 shadow-sm">
          <CardContent className="p-5 space-y-2">
            <p className="text-sm font-medium">Suas solicitações de veículo</p>
            <p className="text-xs text-muted-foreground">
              {loading
                ? 'Carregando...'
                : `${data.requests.length} solicitação(ões) registrada(s) · ${pendingRequests} aguardando análise.`}
            </p>
            <Link to="/frota/solicitacoes" className="inline-flex items-center gap-1 text-sm font-medium text-primary">
              Abrir solicitações <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </CardContent>
        </Card>
      )}

      {role === 'driver' && (
        <Card className="border-border/70 shadow-sm">
          <CardContent className="p-5 space-y-3">
            <p className="text-sm font-semibold">Meu cadastro de motorista</p>
            {loading ? (
              <p className="text-xs text-muted-foreground">Carregando...</p>
            ) : data.mine ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div>
                  <p className="text-[11px] text-muted-foreground">Nome</p>
                  <p className="font-medium">{data.mine.full_name}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">CNH</p>
                  <p className="font-medium">
                    {data.mine.cnh_number || '—'} {data.mine.cnh_category ? `· ${data.mine.cnh_category}` : ''}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">Validade</p>
                  <p className="font-medium">{formatDate(data.mine.cnh_expiry)}</p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Nenhum cadastro vinculado à sua conta. Fale com o Gestor de Frota.
              </p>
            )}
            <Link to="/frota/motoristas" className="inline-flex items-center gap-1 text-sm font-medium text-primary">
              Ver detalhes <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </CardContent>
        </Card>
      )}

      {canManage(role) && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <Tile
              label="Veículos"
              value={loading ? '—' : data.vehicles.length}
              hint={`${activeVehicles} ativos · ${inMaintenance} em manutenção`}
              icon={Truck}
            />
            <Tile
              label="Motoristas"
              value={loading ? '—' : data.drivers.length}
              hint={`${activeDrivers} ativos`}
              icon={Users}
            />
            <Tile
              label="Solicitações"
              value={loading ? '—' : data.requests.length}
              hint={`${pendingRequests} pendente(s) de análise`}
              icon={CalendarPlus}
            />
            <Tile
              label="Acessos de frota"
              value={role === 'fleet_admin' ? (loading ? '—' : activeAccesses) : 'Restrito'}
              hint={
                role === 'fleet_admin'
                  ? `${admins} administrador(es) de frota`
                  : 'Somente o Administrador de Frota gerencia acessos'
              }
              icon={ShieldCheck}
            />
          </div>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold">Cadastros</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Link to="/frota/veiculos" className="group">
                <Card className="h-full border-border/70 shadow-sm transition-all group-hover:border-primary/40 group-hover:shadow-md">
                  <CardContent className="p-4 sm:p-5 flex items-start gap-3">
                    <span className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center shrink-0">
                      <Truck className="w-5 h-5" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold">Veículos</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Placa, modelo, quilometragem, situação e próxima revisão.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
              <Link to="/frota/motoristas" className="group">
                <Card className="h-full border-border/70 shadow-sm transition-all group-hover:border-primary/40 group-hover:shadow-md">
                  <CardContent className="p-4 sm:p-5 flex items-start gap-3">
                    <span className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold">Motoristas</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Contato, CNH, validade e vínculo com a conta de acesso.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
              <Link to="/frota/solicitacoes" className="group">
                <Card className="h-full border-border/70 shadow-sm transition-all group-hover:border-primary/40 group-hover:shadow-md">
                  <CardContent className="p-4 sm:p-5 flex items-start gap-3">
                    <span className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center shrink-0">
                      <CalendarPlus className="w-5 h-5" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold">Solicitações</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Analisar pedidos de veículo e aprovar reservas dentro do período.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </div>
          </section>

          {data.audit.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold">Últimos registros</h2>
              <Card className="border-border/70 shadow-sm divide-y divide-border">
                {data.audit.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{entry.resource_label || entry.resource_type}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {entry.actor_name} · {formatDate(entry.occurred_at)}
                      </p>
                    </div>
                    <Badge variant="secondary" className="text-[10px] shrink-0">
                      {entry.result === 'negado' ? 'Negado' : 'Registrado'}
                    </Badge>
                  </div>
                ))}
              </Card>
            </section>
          )}
        </>
      )}

      <Card className="border-dashed border-border bg-muted/30 shadow-none">
        <CardContent className="p-4 sm:p-5 flex items-center gap-3">
          <span className="w-9 h-9 rounded-lg bg-card border border-border flex items-center justify-center text-muted-foreground">
            <Gauge className="w-4 h-4" />
          </span>
          <p className="text-xs text-muted-foreground">
            Solicitações e reservas de veículo estão liberadas. Viagens, checklists, abastecimento e
            manutenção entram nas próximas etapas.
          </p>
        </CardContent>
      </Card>

      {canManage(role) && (
        <RequestFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          vehicles={vehicleOptions}
          onSaved={(message) => {
            toast({ title: message });
            const refresh = async () => {
              try {
                const requests = await fleetApi.requests.list();
                setData((prev) => ({ ...prev, requests: requests.items || [] }));
              } catch {
                // a visão geral é informativa
              }
            };
            refresh();
          }}
        />
      )}
    </div>
  );
}