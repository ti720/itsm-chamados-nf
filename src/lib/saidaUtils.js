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

// Notificação ao gestor (ao criar pedido) — inclui link público de validação.
export const buildManagerNotification = (req) => {
  const validateUrl = `${APP_URL}/validar-saida/${req.id}`;
  const text =
    `Olá ${req.manager_name}, existe um novo Pedido de Saída pendente de sua autorização:\n` +
    `- Colaborador: ${req.collaborator_name}\n` +
    `- Departamento: ${req.department || '—'}\n` +
    `- Data da Saída: ${req.exit_date} às ${req.exit_time}\n` +
    `- Motivo: ${req.reason}\n\n` +
    `Acesse o link abaixo para validar o pedido:\n${validateUrl}`;
  return waLink(req.manager_phone, text);
};

// Notificação ao colaborador (autorizada)
export const buildCollaboratorApproved = (req) => {
  const text =
    `✅ Saída Autorizada!\n\n` +
    `Olá ${req.collaborator_name}, o seu pedido de saída para a data ${req.exit_date} às ${req.exit_time} foi APROVADO pelo gestor ${req.decided_by_name || req.manager_name || '—'}.\n\n` +
    `Você já pode dirigir-se à portaria para registrar sua saída.`;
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
    `🟢 SAÍDA LIBERADA - PORTARIA\n\n` +
    `O gestor ${req.decided_by_name || req.manager_name || '—'} AUTORIZOU o pedido de saída:\n` +
    `- Colaborador: ${req.collaborator_name}\n` +
    `- Departamento: ${req.department || '—'}\n` +
    `- Data/Horário: ${req.exit_date} às ${req.exit_time}\n` +
    `- Motivo: ${req.reason}\n\n` +
    `Status: LIBERADO PARA REGISTRAR SAÍDA`;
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
  if (!valid.length) return 0;
  // Abre o primeiro sincronamente (preserva o gesto do clique do usuário);
  // os demais são abertos com um pequeno atraso.
  window.open(valid[0], '_blank', 'noopener,noreferrer');
  valid.slice(1).forEach((href, i) => {
    setTimeout(() => window.open(href, '_blank', 'noopener,noreferrer'), (i + 1) * 600);
  });
  return valid.length;
};