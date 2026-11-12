import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Truck, Users, ShieldCheck, ScrollText, ChevronRight, CalendarPlus, Route,
} from 'lucide-react';
import { useFleet } from '@/lib/FleetContext';
import { FLEET_ROLES, canManage } from '@/lib/fleetUtils';
import { cn } from '@/lib/utils';

function fleetNav(role) {
  const items = [{ path: '/frota', label: 'Visão geral', icon: LayoutDashboard }];
  if (canManage(role) || role === 'requester') {
    items.push({ path: '/frota/solicitacoes', label: 'Solicitações', icon: CalendarPlus });
  }
  if (canManage(role)) {
    items.push({ path: '/frota/veiculos', label: 'Veículos', icon: Truck });
    items.push({ path: '/frota/motoristas', label: 'Motoristas', icon: Users });
    items.push({ path: '/frota/operacoes', label: 'Viagens / Ocorrências', icon: Route });
    items.push({ path: '/frota/auditoria', label: 'Auditoria', icon: ScrollText });
  }
  if (role === 'driver') {
    items.push({ path: '/frota/motoristas', label: 'Meu cadastro', icon: Users });
  }
  if (role === 'fleet_admin') {
    items.push({ path: '/frota/acessos', label: 'Acessos', icon: ShieldCheck });
  }
  return items;
}

// Bloco de navegação do Driver: aparece apenas quando existe perfil de frota ativo.
export default function SidebarFleetNav() {
  const { role } = useFleet();
  const location = useLocation();
  if (!role) return null;

  return (
    <div className="pt-3 mt-3 border-t border-sidebar-border">
      <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/40">
        Driver · {FLEET_ROLES[role] || 'Frota'}
      </p>
      {fleetNav(role).map((item) => {
        const Icon = item.icon;
        const isActive = location.pathname === item.path;
        return (
          <Link
            key={item.path}
            to={item.path}
            className={cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all',
              isActive
                ? 'bg-sidebar-accent text-sidebar-primary'
                : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
            )}
          >
            <Icon className="w-4 h-4" />
            <span>{item.label}</span>
            {isActive && <ChevronRight className="w-4 h-4 ml-auto" />}
          </Link>
        );
      })}
    </div>
  );
}