import React from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { LayoutDashboard, Truck, Users, ShieldCheck, ScrollText, CalendarPlus, Route, Car } from 'lucide-react';
import { useFleet } from '@/lib/FleetContext';
import { FLEET_ROLES, canManage } from '@/lib/fleetUtils';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import FleetGate from './FleetGate';

function navFor(role) {
  const items = [{ to: '/frota', label: 'Visão geral', icon: LayoutDashboard }];
  if (canManage(role) || role === 'requester') {
    items.push({ to: '/frota/solicitacoes', label: 'Solicitações', icon: CalendarPlus });
  }
  if (canManage(role)) {
    items.push({ to: '/frota/veiculos', label: 'Veículos', icon: Truck });
    items.push({ to: '/frota/motoristas', label: 'Motoristas', icon: Users });
    items.push({ to: '/frota/operacoes', label: 'Operação', icon: Route });
    items.push({ to: '/frota/auditoria', label: 'Auditoria', icon: ScrollText });
  }
  if (role === 'driver') {
    items.push({ to: '/frota/motorista', label: 'Área do motorista', icon: Car });
    items.push({ to: '/frota/motoristas', label: 'Meu cadastro', icon: Users });
  }
  if (role === 'fleet_admin') {
    items.push({ to: '/frota/acessos', label: 'Acessos', icon: ShieldCheck });
  }
  return items;
}

export default function FleetLayout() {
  const { role } = useFleet();
  const items = navFor(role);

  return (
    <FleetGate>
      <div className="min-h-full">
        <div className="border-b border-border bg-card/60 backdrop-blur">
          <div className="px-4 sm:px-6 lg:px-8 py-3 max-w-6xl mx-auto space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Driver
              </span>
              {role && (
                <Badge variant="secondary" className="text-[10px] font-medium">
                  {FLEET_ROLES[role]}
                </Badge>
              )}
            </div>
            <nav className="flex items-center gap-1 overflow-x-auto -mx-1 px-1 pb-0.5">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/frota'}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-primary text-primary-foreground shadow-sm'
                          : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                      )
                    }
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </div>
        <Outlet />
      </div>
    </FleetGate>
  );
}