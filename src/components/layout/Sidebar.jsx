import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Home, PlusCircle, List, Monitor, BarChart3, Users,
  Building2, LogOut, X, Headphones, ChevronRight, FileText, CalendarDays, ShieldCheck, Package, DoorOpen
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { cn } from '@/lib/utils';
import { roleLabels } from '@/lib/rbac';
import SystemClock from './SystemClock';
import SidebarFleetNav from './SidebarFleetNav';

const iconMap = { Home, PlusCircle, List, Monitor, BarChart3, Users, Building2, FileText, CalendarDays, ShieldCheck, Package, DoorOpen };

const navByRole = {
  user: [
    { path: '/', label: 'Início', icon: 'Home' },
    { path: '/novo-chamado', label: 'Abrir Chamado', icon: 'PlusCircle' },
    { path: '/chamados', label: 'Meus Chamados', icon: 'List' },
    { path: '/sala-reuniao', label: 'Sala de Reunião', icon: 'CalendarDays' },
    { path: '/pedido-saida', label: 'Pedido de Saída', icon: 'DoorOpen' },
  ],
  manager: [
    { path: '/', label: 'Início', icon: 'Home' },
    { path: '/dashboard', label: 'Dashboard', icon: 'BarChart3' },
    { path: '/painel-tecnico', label: 'Painel Técnico', icon: 'Monitor' },
    { path: '/chamados', label: 'Todos os Chamados', icon: 'List' },
    { path: '/relatorios', label: 'Relatórios', icon: 'FileText' },
    { path: '/sala-reuniao', label: 'Sala de Reunião', icon: 'CalendarDays' },
    { path: '/sala-reuniao/admin', label: 'Painel Sala', icon: 'BarChart3' },
    { path: '/usuarios', label: 'Usuários', icon: 'Users' },
    { path: '/setores', label: 'Setores', icon: 'Building2' },
    { path: '/pedido-saida', label: 'Pedido de Saída', icon: 'DoorOpen' },
  ],
  technician: [
    { path: '/', label: 'Início', icon: 'Home' },
    { path: '/painel-tecnico', label: 'Painel Técnico', icon: 'Monitor' },
    { path: '/chamados', label: 'Chamados', icon: 'List' },
    { path: '/relatorios', label: 'Relatórios', icon: 'FileText' },
    { path: '/sala-reuniao', label: 'Sala de Reunião', icon: 'CalendarDays' },
  ],
  portaria: [
    { path: '/', label: 'Pedido de Saída', icon: 'DoorOpen' },
  ],
};

export default function Sidebar({ user, onClose }) {
  const location = useLocation();
  const role = user?.role || 'user';
  const items = user?.acesso_somente_saida
    ? [{ path: '/', label: 'Pedido de Saída', icon: 'DoorOpen' }]
    : (navByRole[role] || navByRole.user);

  return (
    <div className="h-full flex flex-col bg-sidebar text-sidebar-foreground">
      {/* Logo */}
      <div className="p-5 border-b border-sidebar-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-sidebar-primary flex items-center justify-center">
              <Headphones className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-sm text-sidebar-primary-foreground leading-tight">ITSM</h1>
              <p className="text-[10px] text-sidebar-foreground/60 font-medium tracking-wider uppercase">NorteFilm Indústrias</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" className="lg:hidden text-sidebar-foreground" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>
      </div>

      {/* Relógio do sistema (NTP · GMT-4) */}
      <div className="px-3 pb-2">
        <SystemClock />
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {items.map(item => {
          const Icon = iconMap[item.icon] || Home;
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={onClose}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
                isActive
                  ? "bg-sidebar-accent text-sidebar-primary"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
              {isActive && <ChevronRight className="w-4 h-4 ml-auto" />}
            </Link>
          );
        })}
        <SidebarFleetNav />
      </nav>

      {/* User info */}
      <div className="p-4 border-t border-sidebar-border">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-9 h-9 rounded-full bg-sidebar-accent flex items-center justify-center text-sm font-bold text-sidebar-primary">
            {(user?.full_name || 'U')[0].toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate text-sidebar-foreground">{user?.full_name || 'Usuário'}</p>
            <p className="text-xs text-sidebar-foreground/50">{roleLabels[role] || 'Usuário'}</p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
          onClick={() => base44.auth.logout()}
        >
          <LogOut className="w-4 h-4 mr-2" />
          Sair
        </Button>
      </div>
    </div>
  );
}