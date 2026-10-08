// Lógica de servidor compartilhada entre as funções de Pedido de Saída.
// Não pode importar de src/ — é server-side.

export const PORTARIA_PHONE = '92992642484';

// WhatsApp da Portaria: prioriza o usuário com role "portaria" (telefone cadastrado),
// com fallback para o número global configurado.
export async function resolvePortariaPhone(base44) {
  try {
    const users = await base44.asServiceRole.entities.User.list();
    const arr = Array.isArray(users) ? users : users?.items || [];
    const p = arr.find((u) => u.role === 'portaria' && u.phone);
    return p?.phone || PORTARIA_PHONE;
  } catch {
    return PORTARIA_PHONE;
  }
}

// Campos expostos publicamente na validação externa do pedido.
export function publicPedidoFields(p, portariaPhone) {
  return {
    id: p.id,
    protocol: p.protocol,
    collaborator_name: p.collaborator_name,
    department: p.department,
    exit_date: p.exit_date,
    exit_time: p.exit_time,
    will_return: p.will_return,
    return_time: p.return_time,
    reason: p.reason,
    observations: p.observations,
    manager_name: p.manager_name,
    manager_email: p.manager_email,
    status: p.status,
    decided_at: p.decided_at,
    decided_by_name: p.decided_by_name,
    refusal_reason: p.refusal_reason,
    photo_url: p.photo_url,
    collaborator_phone: p.collaborator_phone,
    portaria_phone: portariaPhone,
    collaborator_notified: !!p.collaborator_notified,
    portaria_notified: !!p.portaria_notified,
  };
}

// ISO no fuso de Manaus (GMT-4), equivalente ao nowManausISO do frontend.
export function nowManausISO() {
  const d = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Manaus',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t)?.value || '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}-04:00`;
}