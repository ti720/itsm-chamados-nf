// Utilitários do módulo Pedido de Saída — ITSM NorteFilm

export const exitStatusLabels = {
  aguardando_autorizacao: 'Aguardando Autorização',
  autorizada: 'Saída Autorizada',
  recusada: 'Saída Recusada',
};

export const exitStatusStyles = {
  aguardando_autorizacao: 'bg-amber-100 text-amber-800 border-amber-300',
  autorizada: 'bg-green-100 text-green-800 border-green-300',
  recusada: 'bg-red-100 text-red-800 border-red-300',
};

export const exitStatusDot = {
  aguardando_autorizacao: 'bg-amber-500',
  autorizada: 'bg-green-500',
  recusada: 'bg-red-500',
};

const APP_URL = 'https://norte-film-help.base44.app';

export const normalizePhone = (p) => {
  if (!p) return '';
  let digits = String(p).replace(/\D/g, '');
  if (digits.startsWith('0')) digits = digits.slice(1);
  if (!digits.startsWith('55') && (digits.length === 10 || digits.length === 11)) {
    digits = '55' + digits;
  }
  return digits;
};

const waLink = (phone, text) => {
  const n = normalizePhone(phone);
  if (!n) return '';
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
};

// Notificação ao gestor (ao criar pedido)
export const buildManagerNotification = (req) => {
  const text =
    `🚪 *PEDIDO DE SAÍDA — Autorização necessária*\n\n` +
    `👤 Colaborador: ${req.collaborator_name}\n` +
    `🏢 Departamento: ${req.department || '—'}\n` +
    `📅 Data: ${req.exit_date} às ${req.exit_time}\n` +
    `📝 Motivo: ${req.reason}\n` +
    (req.observations ? `🗒️ Obs.: ${req.observations}\n` : '') +
    `\nAcesse o sistema para AUTORIZAR ou RECUSAR:\n${APP_URL}/pedido-saida\n\n` +
    `Sistema ITSM — NorteFilm`;
  return waLink(req.manager_phone, text);
};

// Notificação ao colaborador (autorizada)
export const buildCollaboratorApproved = (req) => {
  const text =
    `🟢 *SAÍDA AUTORIZADA*\n\n` +
    `Olá, ${req.collaborator_name}!\n` +
    `Seu pedido de saída foi *autorizado* pelo gestor${req.decided_by_name ? ` ${req.decided_by_name}` : ''}.\n\n` +
    `📅 ${req.exit_date} às ${req.exit_time}\n` +
    `📝 ${req.reason}\n\n` +
    `Apresente-se à portaria para liberação.\n` +
    `Sistema ITSM — NorteFilm`;
  return waLink(req.collaborator_phone, text);
};

// Notificação ao colaborador (recusada)
export const buildCollaboratorRefused = (req) => {
  const text =
    `🔴 *SAÍDA RECUSADA*\n\n` +
    `Olá, ${req.collaborator_name}.\n` +
    `Seu pedido de saída foi *recusado* pelo gestor${req.decided_by_name ? ` ${req.decided_by_name}` : ''}.` +
    (req.refusal_reason ? `\nMotivo: ${req.refusal_reason}` : '') +
    `\n\nSistema ITSM — NorteFilm`;
  return waLink(req.collaborator_phone, text);
};

// Notificação à portaria (autorizada)
export const buildPortariaApproved = (req) => {
  const text =
    `🟢 *AUTORIZADO — LIBERAR SAÍDA*\n\n` +
    `Saída autorizada pelo gestor${req.decided_by_name ? ` ${req.decided_by_name}` : ''}.\n\n` +
    `👤 Colaborador: ${req.collaborator_name}\n` +
    `🏢 Departamento: ${req.department || '—'}\n` +
    `📅 ${req.exit_date} às ${req.exit_time}\n` +
    `📝 ${req.reason}\n\n` +
    `Favor conferir e liberar a saída na portaria.\n` +
    `Sistema ITSM — NorteFilm`;
  return waLink(req.portaria_phone || '', text);
};

// Notificação à portaria (recusada)
export const buildPortariaRefused = (req) => {
  const text =
    `🔴 *SAÍDA NÃO AUTORIZADA*\n\n` +
    `O pedido de saída abaixo foi *recusado* — NÃO liberar.\n\n` +
    `👤 Colaborador: ${req.collaborator_name}\n` +
    `🏢 Departamento: ${req.department || '—'}\n` +
    `📅 ${req.exit_date} às ${req.exit_time}\n` +
    `📝 ${req.reason}\n\n` +
    `Sistema ITSM — NorteFilm`;
  return waLink(req.portaria_phone || '', text);
};

// Número WhatsApp da Portaria (configuração global do sistema).
export const PORTARIA_PHONE = '92992642484';

// Resgata o WhatsApp da portaria: prioriza o cadastro do usuário com role "portaria",
// com fallback para o número global configurado acima.
export const resolvePortariaPhone = (users = []) => {
  const p = users.find(u => u.role === 'portaria' && u.phone);
  return p?.phone || PORTARIA_PHONE;
};

export const generateExitProtocol = () => {
  const d = new Date();
  const y = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const rnd = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `SD${y}${mm}${dd}-${rnd}`;
};

// Dispara (abre) automaticamente as mensagens do WhatsApp informadas.
// Apenas links não vazios são abertos; retorna a quantidade aberta.
export const dispatchWhatsApp = (hrefs = []) => {
  const valid = hrefs.filter(Boolean);
  valid.forEach((href, i) => {
    setTimeout(() => window.open(href, '_blank', 'noopener,noreferrer'), i * 500);
  });
  return valid.length;
};