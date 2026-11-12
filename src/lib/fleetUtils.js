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
  requester: 'Abre e acompanha solicitações de veículo.',
};

export const MANAGE_ROLES = ['fleet_admin', 'fleet_manager'];

// Exclusão de registros é exclusiva do Administrador de Frota.
export const DELETE_ROLES = ['fleet_admin'];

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

export const REQUEST_STATUS = {
  pendente: 'Pendente',
  aprovada: 'Aprovada',
  rejeitada: 'Rejeitada',
  cancelada: 'Cancelada',
};

export const REQUEST_STATUS_STYLES = {
  pendente: 'bg-warning/15 text-warning border-warning/25',
  aprovada: 'bg-success/15 text-success border-success/25',
  rejeitada: 'bg-destructive/10 text-destructive border-destructive/25',
  cancelada: 'bg-muted text-muted-foreground border-border',
};

export const TRIP_STATUS = {
  em_andamento: 'Em andamento',
  finalizada: 'Finalizada',
};

export const TRIP_STATUS_STYLES = {
  em_andamento: 'bg-primary/10 text-primary border-primary/25',
  finalizada: 'bg-success/15 text-success border-success/25',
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
  acesso_excluido: 'Acesso excluído',
  veiculo_criado: 'Veículo criado',
  veiculo_alterado: 'Veículo alterado',
  veiculo_inativado: 'Veículo inativado',
  veiculo_excluido: 'Veículo excluído',
  motorista_criado: 'Motorista criado',
  motorista_alterado: 'Motorista alterado',
  motorista_inativado: 'Motorista inativado',
  motorista_excluido: 'Motorista excluído',
  solicitacao_criada: 'Solicitação criada',
  solicitacao_aprovada: 'Solicitação aprovada',
  solicitacao_rejeitada: 'Solicitação rejeitada',
  solicitacao_cancelada: 'Solicitação cancelada',
  solicitacao_excluida: 'Solicitação excluída',
  reserva_criada: 'Reserva criada',
  reserva_cancelada: 'Reserva cancelada',
  reserva_conflito: 'Conflito de reserva',
  viagem_iniciada: 'Viagem iniciada',
  viagem_encerrada: 'Viagem encerrada',
  viagem_excluida: 'Viagem excluída',
  checklist_saida: 'Checklist de saída',
  checklist_retorno: 'Checklist de retorno',
  abastecimento_registrado: 'Abastecimento registrado',
  ocorrencia_registrada: 'Ocorrência registrada',
  ocorrencia_excluida: 'Ocorrência excluída',
};

export function canManage(role) {
  return MANAGE_ROLES.includes(role);
}

export function canRequest(role) {
  return role === 'requester';
}

export function canDelete(role) {
  return DELETE_ROLES.includes(role);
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

export function formatPeriod(startAt, endAt) {
  if (!startAt || !endAt) return '—';
  return `${formatManaus(startAt)} até ${formatManaus(endAt)}`;
}

export function todayManaus() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Manaus' });
}

export function nowManausTime() {
  return new Date().toLocaleTimeString('en-GB', {
    timeZone: 'America/Manaus',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(value) {
  if (!value) return '—';
  const text = String(value).slice(0, 10);
  const parts = text.split('-');
  if (parts.length !== 3) return String(value);
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDuration(fromIso, toIso) {
  if (!fromIso) return '—';
  const start = new Date(fromIso).getTime();
  const end = toIso ? new Date(toIso).getTime() : Date.now();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return '—';
  const minutes = Math.floor((end - start) / 60000);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours > 0 ? `${hours}h ${String(rest).padStart(2, '0')}min` : `${rest}min`;
}

export function formatKm(value) {
  if (value === 0 || value) return `${new Intl.NumberFormat('pt-BR').format(Number(value))} km`;
  return '—';
}

export function formatNumber(value) {
  if (value === 0 || value) {
    return new Intl.NumberFormat('pt-BR').format(Number(value));
  }
  return '—';
}