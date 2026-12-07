// Role-Based Access Control (RBAC) — Suporte TI NORTEFILM

export const ROLES = {
  USER: 'user',
  TECHNICIAN: 'technician',
  MANAGER: 'manager',
  PORTARIA: 'portaria',
};

// Routes each role can access
export const allowedRoutes = {
  user: ['/', '/novo-chamado', '/chamados', '/chamado/:id', '/sala-reuniao', '/pedido-saida'],
  technician: ['/', '/novo-chamado', '/chamados', '/chamado/:id', '/painel-tecnico', '/relatorios', '/sala-reuniao'],
  manager: ['/', '/novo-chamado', '/chamados', '/chamado/:id', '/painel-tecnico', '/dashboard', '/relatorios', '/relatorios-gerenciais', '/usuarios', '/setores', '/sala-reuniao', '/sala-reuniao/admin', '/pedido-saida'],
  portaria: ['/', '/pedido-saida'],
};

// O módulo Driver (Frota) tem permissões próprias, validadas no servidor pelo
// perfil de frota — não pelo papel global do ITSM. Por isso não entra em allowedRoutes.
export function isFleetPath(path) {
  return path === '/frota' || path.startsWith('/frota/');
}

export function canAccess(role, path) {
  if (isFleetPath(path)) return true;
  const routes = allowedRoutes[role] || allowedRoutes.user;
  return routes.some(r => {
    if (r.includes(':')) {
      const base = r.split('/:')[0];
      return path.startsWith(base + '/');
    }
    return r === path;
  });
}

// Nav items per role
export const navItems = {
  user: [
    { path: '/', label: 'Início', icon: 'Home' },
    { path: '/novo-chamado', label: 'Abrir Chamado', icon: 'PlusCircle' },
    { path: '/chamados', label: 'Meus Chamados', icon: 'List' },
  ],
  technician: [
    { path: '/', label: 'Início', icon: 'Home' },
    { path: '/painel-tecnico', label: 'Painel Técnico', icon: 'Monitor' },
    { path: '/chamados', label: 'Chamados', icon: 'List' },
    { path: '/relatorios', label: 'Relatórios', icon: 'BarChart3' },
  ],
  manager: [
    { path: '/', label: 'Início', icon: 'Home' },
    { path: '/dashboard', label: 'Dashboard', icon: 'BarChart3' },
    { path: '/painel-tecnico', label: 'Painel Técnico', icon: 'Monitor' },
    { path: '/chamados', label: 'Todos os Chamados', icon: 'List' },
    { path: '/relatorios', label: 'Relatórios', icon: 'FileText' },
    { path: '/usuarios', label: 'Usuários', icon: 'Users' },
    { path: '/setores', label: 'Setores', icon: 'Building2' },
  ],
};

export const roleLabels = {
  user: 'Usuário',
  technician: 'Técnico TI',
  manager: 'Gestor TI',
  portaria: 'Portaria',
};