// Autorização e auditoria compartilhadas pelas funções do módulo Driver (Frota).
// Server-side apenas: as permissões de frota vivem na entidade FleetAccess e
// nunca alteram o papel global (User.role) do ITSM.

import { nowManausISO } from './saidaServer.ts';

export const FLEET_ROLES = ['fleet_admin', 'fleet_manager', 'driver', 'requester'];
export const MANAGE_ROLES = ['fleet_admin', 'fleet_manager'];

export async function getActor(base44) {
  return await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
}

export function actorInfo(user) {
  return {
    id: user?.id || '',
    name: user?.full_name || user?.email || 'Usuário',
    email: user?.email || '',
    role: user?.role || '',
  };
}

function pageItems(page) {
  if (!page) return [];
  return Array.isArray(page) ? page : page.items || [];
}

export async function accessRecordsFor(base44, userId) {
  const page = await base44.asServiceRole.entities.FleetAccess.filter(
    { user_id: userId },
    { sort: '-updated_date', limit: 20 }
  );
  return pageItems(page);
}

// Escolha determinística da associação efetiva: o registro ativo mais antigo.
// Se uma gravação simultânea criar dois registros por um instante, as duas
// requisições convergem para o MESMO registro, então nunca há dois perfis válidos.
export function canonicalAccess(records) {
  const actives = (records || [])
    .filter((r) => r.active === true)
    .sort((a, b) => {
      const da = String(a.created_date || '');
      const db = String(b.created_date || '');
      if (da !== db) return da < db ? -1 : 1;
      return String(a.id || '') < String(b.id || '') ? -1 : 1;
    });
  return actives[0] || null;
}

export async function activeAccess(base44, userId) {
  return canonicalAccess(await accessRecordsFor(base44, userId));
}

export async function requireFleetRole(base44, user, roles) {
  if (!user) return null;
  const access = await activeAccess(base44, user.id);
  if (!access) return null;
  if (!roles.includes(access.fleet_role)) return null;
  return access;
}

// Conta administradores por CONTA distinta: registros duplicados do mesmo
// usuário nunca inflam o número de administradores ativos.
export async function countActiveAdmins(base44) {
  const page = await base44.asServiceRole.entities.FleetAccess.filter(
    { fleet_role: 'fleet_admin', active: true },
    { limit: 100 }
  );
  const users = new Set(pageItems(page).map((r) => r.user_id).filter(Boolean));
  return users.size;
}

export async function listAppUsers(base44) {
  const users = await base44.asServiceRole.entities.User.list();
  return pageItems(users).map((u) => ({
    id: u.id,
    full_name: u.full_name || u.email || '',
    email: u.email || '',
    role: u.role || 'user',
  }));
}

export async function writeAudit(base44, entry) {
  const actor = entry.actor || {};
  return await base44.asServiceRole.entities.FleetAudit.create({
    occurred_at: nowManausISO(),
    action: entry.action,
    result: entry.result || 'sucesso',
    actor_id: actor.id || '',
    actor_name: actor.name || 'Sistema',
    actor_email: actor.email || '',
    actor_fleet_role: actor.fleet_role || '',
    resource_type: entry.resource_type || 'modulo',
    resource_id: String(entry.resource_id || ''),
    resource_label: entry.resource_label || '',
    details: entry.details || '',
  });
}

// Tentativas negadas são registradas quando possível, mas nunca autorizam a operação.
export async function auditDenied(base44, entry) {
  try {
    await writeAudit(base44, { ...entry, result: 'negado' });
  } catch {
    // silencioso: o registro da negativa é best-effort
  }
}

export function withActor(actor, fleetRole) {
  return { ...actor, fleet_role: fleetRole || '' };
}