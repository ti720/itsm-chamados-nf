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
  await base44.entities.AuditLog.create({
    resource_type,
    resource_id,
    resource_title: resource_title || '',
    resource_protocol: resource_protocol || '',
    action,
    actor_name: actor?.full_name || actor?.name || 'Sistema',
    actor_email: actor?.email || '',
    actor_role: actor?.role || '',
    details: details || '',
    sector: sector || '',
    category: category || '',
    priority: priority || '',
    status_before: status_before || '',
    status_after: status_after || '',
    technician_name: technician_name || '',
  });
}