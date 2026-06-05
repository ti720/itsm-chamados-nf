import { base44 } from '@/api/base44Client';

/**
 * Registra um evento de auditoria.
 * @param {object} params
 */
export async function logAudit({
  resource_type,
  resource_id,
  resource_title,
  resource_protocol,
  action,
  actor,
  details,
  sector,
  category,
  priority,
  status_before,
  status_after,
  technician_name,
}) {
  // Extract role from root or from data.role (depends on how auth.me() returns)
  const actorRole = actor?.role || actor?.data?.role || '';
  const actorName = actor?.full_name || actor?.name || 'Sistema';
  const actorEmail = actor?.email || '';

  return base44.entities.AuditLog.create({
    resource_type,
    resource_id: String(resource_id || ''),
    resource_title: resource_title || '',
    resource_protocol: resource_protocol || '',
    action,
    actor_name: actorName,
    actor_email: actorEmail,
    actor_role: actorRole,
    details: details || '',
    sector: sector || '',
    category: category || '',
    priority: priority || '',
    status_before: status_before || '',
    status_after: status_after || '',
    technician_name: technician_name || '',
  });
}