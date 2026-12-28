import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

const ALLOWED_ROLES = ['user', 'technician', 'manager'];
const RESOURCE_TYPES = ['ticket', 'meeting_room'];
const ACTIONS = [
  'criado',
  'alterado',
  'assumido',
  'encerrado',
  'cancelado',
  'reaberto',
  'encaminhado',
  'finalizado',
];

function textValue(value, maxLength = 1000) {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value).trim().slice(0, maxLength);
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    const authUser = await base44.auth.me().catch((error) => {
      if (error.status === 401) return null;
      throw error;
    });
    if (!authUser?.id) {
      return Response.json({ error: 'Não autenticado' }, { status: 401 });
    }

    // Consulta o cadastro oficial: nome, e-mail e perfil nunca vêm do navegador.
    const appUser = await base44.asServiceRole.entities.User.get(authUser.id)
      .catch((error) => (error.status === 404 ? null : Promise.reject(error)));

    if (!appUser || (appUser.status && appUser.status !== 'active')) {
      return Response.json({ error: 'Usuário não autorizado' }, { status: 403 });
    }
    if (!ALLOWED_ROLES.includes(appUser.role)) {
      return Response.json({ error: 'Perfil sem permissão para registrar auditoria' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return Response.json({ error: 'Dados de auditoria inválidos' }, { status: 400 });
    }

    const resourceType = textValue(body.resource_type, 40);
    const resourceId = textValue(body.resource_id, 200);
    const action = textValue(body.action, 40);

    if (!RESOURCE_TYPES.includes(resourceType) || !resourceId || !ACTIONS.includes(action)) {
      return Response.json({ error: 'Tipo, identificador ou ação de auditoria inválidos' }, { status: 400 });
    }

    const record = await base44.asServiceRole.entities.AuditLog.create({
      resource_type: resourceType,
      resource_id: resourceId,
      resource_title: textValue(body.resource_title, 500),
      resource_protocol: textValue(body.resource_protocol, 100),
      action,
      actor_name: textValue(appUser.full_name || authUser.full_name || authUser.email, 200),
      actor_email: textValue(appUser.email || authUser.email, 254).toLowerCase(),
      actor_role: textValue(appUser.role, 60),
      details: textValue(body.details, 4000),
      sector: textValue(body.sector, 150),
      category: textValue(body.category, 100),
      priority: textValue(body.priority, 50),
      status_before: textValue(body.status_before, 100),
      status_after: textValue(body.status_after, 100),
      technician_name: textValue(body.technician_name, 200),
    });

    return Response.json({ ok: true, id: record?.id || null }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error.message || 'Erro interno' }, { status: 500 });
  }
}
