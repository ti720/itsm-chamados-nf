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

export async function activeAccess(base44, userId) {
  const records = await accessRecordsFor(base44, userId);
  return records.find((r) => r.active === true) || null;
}

export async function requireFleetRole(base44, user, roles) {
  if (!user) return null;
  const access = await activeAccess(base44, user.id);
  if (!access) return null;
  if (!roles.includes(access.fleet_role)) return null;
  return access;
}

export async function countActiveAdmins(base44) {
  const page = await base44.asServiceRole.entities.FleetAccess.filter(
    { fleet_role: 'fleet_admin', active: true },
    { limit: 100 }
  );
  return pageItems(page).length;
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