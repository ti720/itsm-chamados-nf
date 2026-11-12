import React from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { Car, Bot, ShieldAlert } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useFleet } from '@/lib/FleetContext';
import { cn } from '@/lib/utils';

const NAV = [
  { to: '/frota/motorista', label: 'Início', icon: Car, end: true },
  { to: '/frota/motorista/assistente', label: 'Assistente', icon: Bot, end: false },
];

export default function DriverLayout() {
  const { loading, role, access } = useFleet();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Verificando acesso...</p>
        </div>
      </div>
    );
  }

  if (role !== 'driver') {
    return (
      <div className="p-4 max-w-lg mx-auto">
        <Card className="border-border/70">
          <CardContent className="p-6 text-center space-y-2">
            <ShieldAlert className="w-8 h-8 text-muted-foreground mx-auto" />
            <p className="text-sm font-semibold">Área operacional do motorista</p>
            <p className="text-xs text-muted-foreground">
              {access
                ? 'Esta área é exclusiva do perfil de frota Motorista.'
                : 'Sua conta não possui perfil de frota. Use “Solicitar Veículo” na aba Início.'}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto pb-6">
      <div className="sticky top-0 z-10 border-b border-border bg-card/90 backdrop-blur">
        <div className="px-4 py-2 flex items-center gap-1">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-accent'
                  )
                }
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </NavLink>
            );
          })}
          <span className="ml-auto text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Driver
          </span>
        </div>
      </div>
      <Outlet />
    </div>
  );
}