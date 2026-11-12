import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import {
  MANAGE_ROLES,
  getActor,
  actorInfo,
  activeAccess,
  requireFleetRole,
  listAppUsers,
  writeAudit,
  auditDenied,
} from '../../shared/fleetServer.ts';
import { nowManausISO } from '../../shared/saidaServer.ts';

const STATUSES = ['ativo', 'inativo'];

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await getActor(base44);
    if (!user) return Response.json({ error: 'Não autenticado' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = body?.action;
    const info = actorInfo(user);
    const callerAccess = await activeAccess(base44, user.id);
    const actor = { ...info, fleet_role: callerAccess?.fleet_role || '' };

    if (action === 'mine') {
      if (!callerAccess || callerAccess.fleet_role !== 'driver') {
        return Response.json({ error: 'Disponível apenas para o próprio motorista.' }, { status: 403 });
      }
      const page = await base44.asServiceRole.entities.FleetDriver.filter(
        { user_id: user.id },
        { sort: '-updated_date', limit: 5 }
      );
      const items = Array.isArray(page) ? page : page?.items || [];
      return Response.json({ item: items[0] || null });
    }

    const allowed = await requireFleetRole(base44, user, MANAGE_ROLES);
    if (!allowed) {
      await auditDenied(base44, {
        actor,
        action: 'acesso_negado',
        resource_type: 'motorista',
        resource_label: 'Cadastro de motoristas',
        details: 'Perfil sem permissão de gestão de motoristas',
      });
      return Response.json({ error: 'Seu perfil de frota não permite acessar o cadastro de motoristas.' }, { status: 403 });
    }

    if (action === 'list') {
      const page = await base44.asServiceRole.entities.FleetDriver.filter({}, { limit: 300 });
      const items = Array.isArray(page) ? page : page?.items || [];
      return Response.json({ items });
    }

    if (action === 'users') {
      return Response.json({ items: await listAppUsers(base44) });
    }

    if (action === 'save') {
      const id = body?.id ? String(body.id) : '';
      const fullName = String(body?.full_name || '').trim();
      const status = STATUSES.includes(body?.status) ? body.status : 'ativo';
      if (!fullName) return Response.json({ error: 'Informe o nome do motorista.' }, { status: 400 });

      const linkedUserId = body?.user_id ? String(body.user_id) : '';
      let linked = null;
      if (linkedUserId) {
        const users = await listAppUsers(base44);
        linked = users.find((u) => u.id === linkedUserId) || null;
        if (!linked) return Response.json({ error: 'Conta vinculada não encontrada.' }, { status: 404 });

        const page = await base44.asServiceRole.entities.FleetDriver.filter({ user_id: linkedUserId }, { limit: 10 });
        const alreadyLinked = (Array.isArray(page) ? page : page?.items || []).filter((d) => d.id !== id);
        if (alreadyLinked.length > 0) {
          return Response.json({ error: 'Esta conta já está vinculada a outro motorista.' }, { status: 409 });
        }
      }

      const payload = {
        user_id: linkedUserId,
        user_name: linked ? linked.full_name : '',
        user_email: linked ? linked.email : '',
        full_name: fullName,
        photo: String(body?.photo || '').trim(),
        phone: String(body?.phone || '').trim(),
        email: String(body?.email || linked?.email || '').trim(),
        cnh_number: String(body?.cnh_number || '').trim(),
        cnh_category: String(body?.cnh_category || '').trim().toUpperCase(),
        cnh_expiry: String(body?.cnh_expiry || '').trim(),
        status,
        notes: String(body?.notes || '').trim(),
        updated_by_name: info.name,
        updated_by_email: info.email,
        updated_at: nowManausISO(),
      };

      let saved;
      if (id) {
        const current = await base44.asServiceRole.entities.FleetDriver
          .get(id)
          .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
        if (!current) return Response.json({ error: 'Motorista não encontrado.' }, { status: 404 });
        saved = await base44.asServiceRole.entities.FleetDriver.update(id, payload);
      } else {
        saved = await base44.asServiceRole.entities.FleetDriver.create(payload);
      }

      await writeAudit(base44, {
        actor,
        action: id ? 'motorista_alterado' : 'motorista_criado',
        resource_type: 'motorista',
        resource_id: saved.id,
        resource_label: fullName,
        details: `${linked ? `Conta vinculada: ${linked.email}` : 'Sem conta vinculada'} · Situação: ${status}`,
      });

      return Response.json({ ok: true, driver: saved });
    }

    if (action === 'deactivate') {
      const id = String(body?.id || '');
      if (!id) return Response.json({ error: 'Registro ausente.' }, { status: 400 });
      const current = await base44.asServiceRole.entities.FleetDriver
        .get(id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!current) return Response.json({ error: 'Motorista não encontrado.' }, { status: 404 });

      const saved = await base44.asServiceRole.entities.FleetDriver.update(id, {
        status: 'inativo',
        updated_by_name: info.name,
        updated_by_email: info.email,
        updated_at: nowManausISO(),
      });

      await writeAudit(base44, {
        actor,
        action: 'motorista_inativado',
        resource_type: 'motorista',
        resource_id: id,
        resource_label: current.full_name,
        details: 'Motorista inativado',
      });

      return Response.json({ ok: true, driver: saved });
    }

    if (action === 'delete') {
      const mayDelete = await requireFleetRole(base44, user, ['fleet_admin']);
      if (!mayDelete) {
        await auditDenied(base44, {
          actor,
          action: 'acesso_negado',
          resource_type: 'motorista',
          resource_label: 'Exclusão de motorista',
          details: 'Perfil sem permissão de exclusão de motoristas',
        });
        return Response.json(
          { error: 'Apenas o Administrador de Frota exclui motoristas.' },
          { status: 403 }
        );
      }

      const id = String(body?.id || '');
      if (!id) return Response.json({ error: 'Registro ausente.' }, { status: 400 });
      const current = await base44.asServiceRole.entities.FleetDriver
        .get(id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!current) return Response.json({ error: 'Motorista não encontrado.' }, { status: 404 });

      await base44.asServiceRole.entities.FleetDriver.delete(id);

      await writeAudit(base44, {
        actor,
        action: 'motorista_excluido',
        resource_type: 'motorista',
        resource_id: id,
        resource_label: current.full_name,
        details: 'Motorista excluído do cadastro',
      });

      return Response.json({ ok: true });
    }

    return Response.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}