import React, { useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Monitor, LayoutDashboard, Package, Wrench, ArrowRightLeft, BarChart2, FileText, Download, ShieldCheck, Menu, X, ChevronRight, Wifi } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { to: '/inventario', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { to: '/inventario/ativos', label: 'Ativos', icon: Package },
  { to: '/inventario/manutencao', label: 'Manutenções', icon: Wrench },
  { to: '/inventario/movimentacoes', label: 'Movimentações', icon: ArrowRightLeft },
  { to: '/inventario/auditoria', label: 'Auditoria', icon: ShieldCheck },
  { to: '/inventario/termos', label: 'Termos', icon: FileText },
  { to: '/inventario/relatorios', label: 'Relatórios', icon: BarChart2 },
  { to: '/inventario/importar', label: 'Importar', icon: Download },
  { to: '/inventario/descoberta', label: 'Descoberta', icon: Wifi },
];

export default function InventoryLayout() {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (item) => {
    if (item.exact) return location.pathname === item.to;
    return location.pathname.startsWith(item.to) && (item.to !== '/inventario' || location.pathname === '/inventario');
  };

  return (
    <div className="flex h-full min-h-screen">
      {/* Sidebar */}
      <aside className={cn(
        'fixed inset-y-0 left-0 z-50 w-56 bg-sidebar text-sidebar-foreground flex flex-col transition-transform lg:relative lg:translate-x-0',
        mobileOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        <div className="flex items-center justify-between px-4 py-4 border-b border-sidebar-border">
          <div className="flex items-center gap-2">
            <Monitor className="w-5 h-5 text-sidebar-primary" />
            <span className="font-bold text-sm">Inventário TI</span>
          </div>
          <Button variant="ghost" size="icon" className="lg:hidden text-sidebar-foreground" onClick={() => setMobileOpen(false)}>
            <X className="w-4 h-4" />
          </Button>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(item => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                isActive(item)
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'hover:bg-sidebar-accent/50 text-sidebar-foreground/80 hover:text-sidebar-foreground'
              )}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="p-3 border-t border-sidebar-border">
          <Link to="/" className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-sidebar-foreground/60 hover:text-sidebar-foreground transition-colors">
            <ChevronRight className="w-3 h-3 rotate-180" /> Voltar ao sistema
          </Link>
        </div>
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setMobileOpen(false)} />}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile header */}
        <header className="lg:hidden flex items-center gap-3 px-4 py-3 border-b bg-card sticky top-0 z-30">
          <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)}><Menu className="w-5 h-5" /></Button>
          <div className="flex items-center gap-2">
            <Monitor className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm">Inventário TI</span>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}