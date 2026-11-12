import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import {
  MANAGE_ROLES,
  getActor,
  requireFleetRole,
} from '../../shared/fleetServer.ts';

// Consulta da auditoria da frota. Gravação, edição e exclusão não são expostas
// por nenhuma função: os registros são imutáveis para usuários da aplicação.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await getActor(base44);
    if (!user) return Response.json({ error: 'Não autenticado' }, { status: 401 });

    const allowed = await requireFleetRole(base44, user, MANAGE_ROLES);
    if (!allowed) {
      return Response.json({ error: 'Seu perfil de frota não permite consultar a auditoria.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const filter = body?.action ? { action: String(body.action) } : {};
    const page = await base44.asServiceRole.entities.FleetAudit.filter(
      filter,
      { sort: '-occurred_at', limit: 200 }
    );
    const items = Array.isArray(page) ? page : page?.items || [];
    return Response.json({ items });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}