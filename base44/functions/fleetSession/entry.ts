import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import {
  getActor,
  actorInfo,
  activeAccess,
  countActiveAdmins,
} from '../../shared/fleetServer.ts';

// Sessão do módulo Driver: informa o perfil de frota efetivo do usuário.
// A autorização real acontece em cada função; aqui só se resolve o perfil.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await getActor(base44);
    if (!user) return Response.json({ error: 'Não autenticado' }, { status: 401 });

    const access = await activeAccess(base44, user.id);
    const admins = await countActiveAdmins(base44);
    const isItAdmin = ['manager', 'admin'].includes(user.role);

    return Response.json({
      actor: actorInfo(user),
      access: access
        ? { id: access.id, fleet_role: access.fleet_role, active: access.active === true }
        : null,
      hasAnyRecord: !!access,
      bootstrapAvailable: admins === 0 && isItAdmin,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}