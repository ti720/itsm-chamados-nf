import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Menu, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { syncTime } from '@/lib/timeService';
import Sidebar from './Sidebar';
import SystemClock from './SystemClock';
import RouteGuard from './RouteGuard';
import BackButton from './BackButton';
import ChatNotificationPopup from '@/components/tickets/ChatNotificationPopup';
import { FleetProvider, useFleet } from '@/lib/FleetContext';

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user } = useAuth();
  const location = useLocation();

  // Close sidebar on route change (mobile)
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  // Interface ampliada (3x) apenas para a conta de teste
  useEffect(() => {
    const isBigUIUser = user?.email === 'nortefilmteste@nortefilm.com.br';
    document.documentElement.classList.toggle('ui-xl', isBigUIUser);
    return () => document.documentElement.classList.remove('ui-xl');
  }, [user?.email]);

  // Sincroniza relógio com servidor NTP oficial ao iniciar o app
  useEffect(() => {
    syncTime();
    const interval = setInterval(() => syncTime(), 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const role = user?.role || 'user';
  // Users with role 'user' get a bottom-nav mobile layout (no sidebar on mobile needed)
  const isRegularUser = role === 'user';

  return (
    <FleetProvider>
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Desktop sidebar — always visible */}
      <aside className="app-sidebar hidden lg:block w-64 flex-shrink-0 border-r border-border">
        <Sidebar user={user} onClose={() => {}} />
      </aside>

      {/* Mobile sidebar overlay — only for tech/manager */}
      {!isRegularUser && sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-72 h-full">
            <Sidebar user={user} onClose={() => setSidebarOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile header */}
        <header className="lg:hidden flex items-center gap-3 px-4 py-3 border-b border-border bg-card">
          {!isRegularUser && (
            <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(true)}>
              <Menu className="w-5 h-5" />
            </Button>
          )}
          <span className="font-semibold text-sm flex-1">ITSM - NorteFilm Indústrias</span>
          <div className="hidden sm:block">
            <SystemClock variant="compact" />
          </div>
          {!isRegularUser && (
            <Button variant="ghost" size="icon" onClick={() => base44.auth.logout()} title="Sair">
              <LogOut className="w-4 h-4 text-muted-foreground" />
            </Button>
          )}
        </header>

        <main className="flex-1 overflow-y-auto">
          <BackButton />
          <RouteGuard user={user}>
            <Outlet context={{ user }} />
          </RouteGuard>
        </main>

        {/* Mobile bottom nav for regular users */}
        {isRegularUser && (
          <MobileUserNav restricted={!!user?.acesso_somente_saida} />
        )}
      </div>

      {/* Popup de notificação de chat para técnicos/gestores */}
      <ChatNotificationPopup user={user} />
    </div>
    </FleetProvider>
  );
}

function MobileUserNav({ restricted }) {
  const location = useLocation();
  const { role: fleetRole } = useFleet();
  const base = restricted
    ? [{ to: '/', label: 'Saída', emoji: '🚪' }]
    : [
        { to: '/', label: 'Início', emoji: '🏠' },
        { to: '/novo-chamado', label: 'Abrir', emoji: '➕' },
        { to: '/chamados', label: 'Chamados', emoji: '📋' },
      ];
  const links = fleetRole ? [...base, { to: '/frota', label: 'Frota', emoji: '🚚' }] : base;
  return (
    <nav className="lg:hidden border-t border-border bg-card flex items-center justify-around py-2 safe-area-bottom">
      {links.map(link => {
        const isActive = location.pathname === link.to;
        return (
          <a
            key={link.to}
            href={link.to}
            className={`flex flex-col items-center gap-0.5 px-4 py-1 rounded-lg transition-colors ${isActive ? 'text-primary' : 'text-muted-foreground'}`}
          >
            <span className="text-xl">{link.emoji}</span>
            <span className="text-[10px] font-medium">{link.label}</span>
          </a>
        );
      })}
      <button
        onClick={() => base44.auth.logout()}
        className="flex flex-col items-center gap-0.5 px-4 py-1 rounded-lg transition-colors text-muted-foreground"
      >
        <LogOut className="w-5 h-5" />
        <span className="text-[10px] font-medium">Sair</span>
      </button>
    </nav>
  );
}