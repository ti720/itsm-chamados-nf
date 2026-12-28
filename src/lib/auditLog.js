import { base44 } from '@/api/base44Client';

/**
 * Registra um evento de auditoria pelo backend.
 * A identidade do autor é obtida exclusivamente da sessão autenticada.
 * @param {object} params
 */
export async function logAudit(params = {}) {
  const {
    resource_type,
    resource_id,
    resource_title,
    resource_protocol,
    action,
    details,
    sector,
    category,
    priority,
    status_before,
    status_after,
    technician_name,
  } = params;

  return base44.functions.invoke('logAuditEvent', {
    resource_type,
    resource_id: String(resource_id || ''),
    resource_title: resource_title || '',
    resource_protocol: resource_protocol || '',
    action,
    details: details || '',
    sector: sector || '',
    category: category || '',
    priority: priority || '',
    status_before: status_before || '',
    status_after: status_after || '',
    technician_name: technician_name || '',
  });
}