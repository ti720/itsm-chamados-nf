// Rótulos e formatação do módulo Driver (Frota) — independentes do ITSM.

export const FLEET_ROLES = {
  fleet_admin: 'Administrador de Frota',
  fleet_manager: 'Gestor de Frota',
  driver: 'Motorista',
  requester: 'Solicitante',
};

export const FLEET_ROLE_OPTIONS = Object.entries(FLEET_ROLES).map(([value, label]) => ({ value, label }));

export const FLEET_ROLE_DESCRIPTIONS = {
  fleet_admin: 'Administra acessos, veículos e motoristas.',
  fleet_manager: 'Mantém veículos e motoristas, consulta a auditoria.',
  driver: 'Consulta apenas o próprio cadastro de motorista.',
  requester: 'Acesso ao módulo sem consulta de cadastros nesta fase.',
};

export const MANAGE_ROLES = ['fleet_admin', 'fleet_manager'];

export const VEHICLE_STATUS = {
  ativo: 'Ativo',
  manutencao: 'Em manutenção',
  inativo: 'Inativo',
};

export const DRIVER_STATUS = {
  ativo: 'Ativo',
  inativo: 'Inativo',
};

export const FUEL_TYPES = ['Gasolina', 'Etanol', 'Diesel', 'Flex', 'GNV', 'Elétrico', 'Híbrido'];

export const VEHICLE_STATUS_STYLES = {
  ativo: 'bg-success/15 text-success border-success/25',
  manutencao: 'bg-warning/15 text-warning border-warning/25',
  inativo: 'bg-muted text-muted-foreground border-border',
};

export const DRIVER_STATUS_STYLES = {
  ativo: 'bg-success/15 text-success border-success/25',
  inativo: 'bg-muted text-muted-foreground border-border',
};

export const ACCESS_ROLE_STYLES = {
  fleet_admin: 'bg-primary/10 text-primary border-primary/25',
  fleet_manager: 'bg-chart-5/15 text-chart-5 border-chart-5/25',
  driver: 'bg-success/15 text-success border-success/25',
  requester: 'bg-muted text-muted-foreground border-border',
};

export const AUDIT_ACTIONS = {
  acesso_criado: 'Acesso criado',
  acesso_alterado: 'Acesso alterado',
  acesso_inativado: 'Acesso inativado',
  acesso_negado: 'Acesso negado',
  veiculo_criado: 'Veículo criado',
  veiculo_alterado: 'Veículo alterado',
  veiculo_inativado: 'Veículo inativado',
  motorista_criado: 'Motorista criado',
  motorista_alterado: 'Motorista alterado',
  motorista_inativado: 'Motorista inativado',
};

export function canManage(role) {
  return MANAGE_ROLES.includes(role);
}

export function formatManaus(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Manaus',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDate(value) {
  if (!value) return '—';
  const text = String(value).slice(0, 10);
  const parts = text.split('-');
  if (parts.length !== 3) return String(value);
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatNumber(value) {
  if (value === 0 || value) {
    return new Intl.NumberFormat('pt-BR').format(Number(value));
  }
  return '—';
}