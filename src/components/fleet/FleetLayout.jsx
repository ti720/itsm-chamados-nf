import React from 'react';
import { Outlet } from 'react-router-dom';
import { useFleet } from '@/lib/FleetContext';
import { FLEET_ROLES } from '@/lib/fleetUtils';
import { Badge } from '@/components/ui/badge';
import FleetGate from './FleetGate';

// A navegação do módulo Driver fica apenas no menu lateral (SidebarFleetNav).
export default function FleetLayout() {
  const { role } = useFleet();

  return (
    <FleetGate>
      <div className="min-h-full">
        <div className="border-b border-border bg-card/60 backdrop-blur">
          <div className="px-4 sm:px-6 lg:px-8 py-2.5 max-w-6xl mx-auto flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Driver
            </span>
            {role && (
              <Badge variant="secondary" className="text-[10px] font-medium">
                {FLEET_ROLES[role]}
              </Badge>
            )}
          </div>
        </div>
        <Outlet />
      </div>
    </FleetGate>
  );
}