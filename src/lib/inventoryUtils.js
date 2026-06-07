export const ASSET_TYPE_LABELS = {
  computador: 'Computador',
  notebook: 'Notebook',
  monitor: 'Monitor',
  impressora: 'Impressora',
  celular: 'Celular Corporativo',
  nobreak: 'Nobreak',
  switch: 'Switch',
  roteador: 'Roteador',
  access_point: 'Access Point',
  servidor: 'Servidor',
  periferico: 'Periférico',
  licenca: 'Licença',
  outro: 'Outro',
};

export const ASSET_STATUS_CONFIG = {
  em_uso:     { label: 'Em Uso',      color: 'bg-green-100 text-green-700 border-green-200' },
  estoque:    { label: 'Estoque',     color: 'bg-blue-100 text-blue-700 border-blue-200' },
  manutencao: { label: 'Manutenção',  color: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
  baixado:    { label: 'Baixado',     color: 'bg-red-100 text-red-700 border-red-200' },
  reservado:  { label: 'Reservado',   color: 'bg-purple-100 text-purple-700 border-purple-200' },
};

export const MAINTENANCE_TYPE_LABELS = {
  preventiva: 'Preventiva',
  corretiva:  'Corretiva',
  upgrade:    'Upgrade',
};

export const MAINTENANCE_STATUS_CONFIG = {
  aberta:        { label: 'Aberta',        color: 'bg-blue-100 text-blue-700' },
  em_andamento:  { label: 'Em Andamento',  color: 'bg-yellow-100 text-yellow-700' },
  finalizada:    { label: 'Finalizada',    color: 'bg-green-100 text-green-700' },
};

export const CONSERVATION_LABELS = {
  otimo:   'Ótimo',
  bom:     'Bom',
  regular: 'Regular',
  ruim:    'Ruim',
};

export const AUDIT_RESULT_CONFIG = {
  localizado:    { label: 'Localizado',    color: 'bg-green-100 text-green-700' },
  nao_localizado:{ label: 'Não Localizado',color: 'bg-red-100 text-red-700' },
  divergente:    { label: 'Divergente',    color: 'bg-yellow-100 text-yellow-700' },
  outro_setor:   { label: 'Outro Setor',   color: 'bg-purple-100 text-purple-700' },
};

export const ASSET_TYPE_ICONS = {
  computador: '🖥️',
  notebook: '💻',
  monitor: '🖥️',
  impressora: '🖨️',
  celular: '📱',
  nobreak: '🔋',
  switch: '🔀',
  roteador: '📡',
  access_point: '📶',
  servidor: '🗄️',
  periferico: '🖱️',
  licenca: '📄',
  outro: '📦',
};

export function generatePatrimonyCode() {
  const now = new Date();
  const year = now.getFullYear();
  const rand = Math.floor(Math.random() * 90000) + 10000;
  return `PAT-${year}-${rand}`;
}

export function isWarrantyExpiringSoon(warrantyDate, days = 30) {
  if (!warrantyDate) return false;
  const exp = new Date(warrantyDate);
  const now = new Date();
  const diff = (exp - now) / (1000 * 60 * 60 * 24);
  return diff >= 0 && diff <= days;
}

export function isWarrantyExpired(warrantyDate) {
  if (!warrantyDate) return false;
  return new Date(warrantyDate) < new Date();
}

export function formatCurrency(value) {
  if (!value && value !== 0) return '—';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}