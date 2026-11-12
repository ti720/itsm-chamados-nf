import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import {
  FLEET_ROLES,
  getActor,
  actorInfo,
  activeAccess,
  accessRecordsFor,
  requireFleetRole,
  countActiveAdmins,
  listAppUsers,
  writeAudit,
  auditDenied,
} from '../../shared/fleetServer.ts';
import { nowManausISO } from '../../shared/saidaServer.ts';

// Gestão dos acessos de Frota (perfis do Driver) — exclusiva do Administrador de Frota.
// Nunca altera User.role do ITSM.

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

    const deny = async (status, message, details) => {
      await auditDenied(base44, {
        actor,
        action: 'acesso_negado',
        resource_type: 'acesso',
        resource_label: 'Gestão de acessos',
        details: `${message}${details ? ` — ${details}` : ''}`,
      });
      return Response.json({ error: message }, { status });
    };

    const isAdmin = await requireFleetRole(base44, user, ['fleet_admin']);

    if (action === 'list') {
      if (!isAdmin) return deny(403, 'Apenas o Administrador de Frota consulta acessos.');
      const page = await base44.asServiceRole.entities.FleetAccess.filter({}, { limit: 300 });
      const items = Array.isArray(page) ? page : page?.items || [];
      return Response.json({ items });
    }

    if (action === 'users') {
      if (!isAdmin) return deny(403, 'Apenas o Administrador de Frota consulta contas.');
      return Response.json({ items: await listAppUsers(base44) });
    }

    if (action === 'save') {
      if (!isAdmin) return deny(403, 'Apenas o Administrador de Frota atribui acessos.');
      const targetUserId = String(body?.user_id || '');
      const fleetRole = String(body?.fleet_role || '');
      const notes = String(body?.notes || '').slice(0, 500);

      if (!targetUserId || !FLEET_ROLES.includes(fleetRole)) {
        return Response.json({ error: 'Informe a conta e um perfil de frota válido.' }, { status: 400 });
      }
      if (targetUserId === user.id) {
        return deny(403, 'Não é permitido alterar o próprio acesso.', `alvo ${targetUserId}`);
      }

      const users = await listAppUsers(base44);
      const target = users.find((u) => u.id === targetUserId);
      if (!target) return Response.json({ error: 'Conta não encontrada.' }, { status: 404 });

      const records = await accessRecordsFor(base44, targetUserId);
      const current = records.find((r) => r.active === true) || records[0] || null;

      if (current && current.active === true && current.fleet_role === 'fleet_admin' && fleetRole !== 'fleet_admin') {
        const admins = await countActiveAdmins(base44);
        if (admins <= 1) {
          return Response.json({ error: 'A frota precisa de ao menos um Administrador de Frota ativo.' }, { status: 409 });
        }
      }

      const now = nowManausISO();
      const payload = {
        user_id: target.id,
        user_email: target.email,
        user_name: target.full_name,
        fleet_role: fleetRole,
        active: true,
        notes,
        updated_by_name: info.name,
        updated_by_email: info.email,
        updated_at: now,
      };

      let saved;
      if (current) {
        saved = await base44.asServiceRole.entities.FleetAccess.update(current.id, payload);
      } else {
        saved = await base44.asServiceRole.entities.FleetAccess.create({
          ...payload,
          granted_by_name: info.name,
          granted_by_email: info.email,
          granted_at: now,
        });
      }

      // Garante uma única associação ativa por usuário.
      const after = await accessRecordsFor(base44, targetUserId);
      const duplicates = after.filter((r) => r.id !== saved.id && r.active === true);
      for (const dup of duplicates) {
        await base44.asServiceRole.entities.FleetAccess.update(dup.id, {
          active: false,
          updated_by_name: info.name,
          updated_by_email: info.email,
          updated_at: now,
        });
      }

      await writeAudit(base44, {
        actor,
        action: current ? 'acesso_alterado' : 'acesso_criado',
        resource_type: 'acesso',
        resource_id: saved.id,
        resource_label: `${target.full_name} · ${fleetRole}`,
        details: current
          ? `Perfil anterior: ${current.fleet_role}${current.active === false ? ' (inativo)' : ''} → ${fleetRole}`
          : `Novo acesso com perfil ${fleetRole}${notes ? ` — ${notes}` : ''}`,
      });

      return Response.json({ ok: true, access: saved, duplicatesClosed: duplicates.length });
    }

    if (action === 'deactivate') {
      if (!isAdmin) return deny(403, 'Apenas o Administrador de Frota inativa acessos.');
      const id = String(body?.id || '');
      if (!id) return Response.json({ error: 'Registro ausente.' }, { status: 400 });

      const record = await base44.asServiceRole.entities.FleetAccess
        .get(id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!record) return Response.json({ error: 'Acesso não encontrado.' }, { status: 404 });
      if (record.user_id === user.id) {
        return deny(403, 'Não é permitido inativar o próprio acesso.', `registro ${id}`);
      }
      if (record.active === true && record.fleet_role === 'fleet_admin') {
        const admins = await countActiveAdmins(base44);
        if (admins <= 1) {
          return Response.json({ error: 'A frota precisa de ao menos um Administrador de Frota ativo.' }, { status: 409 });
        }
      }

      const updated = await base44.asServiceRole.entities.FleetAccess.update(id, {
        active: false,
        updated_by_name: info.name,
        updated_by_email: info.email,
        updated_at: nowManausISO(),
      });

      await writeAudit(base44, {
        actor,
        action: 'acesso_inativado',
        resource_type: 'acesso',
        resource_id: id,
        resource_label: record.user_name || record.user_email,
        details: `Perfil ${record.fleet_role} inativado`,
      });

      return Response.json({ ok: true, access: updated });
    }

    if (action === 'bootstrap') {
      const admins = await countActiveAdmins(base44);
      if (admins > 0) {
        return Response.json({ error: 'Já existe um Administrador de Frota ativo.' }, { status: 409 });
      }
      if (!['manager', 'admin'].includes(user.role)) {
        return deny(403, 'Somente o gestor do ITSM pode ativar o primeiro Administrador de Frota.');
      }

      const records = await accessRecordsFor(base44, user.id);
      const current = records.find((r) => r.active === true) || records[0] || null;
      const now = nowManausISO();
      const payload = {
        user_id: user.id,
        user_email: info.email,
        user_name: info.name,
        fleet_role: 'fleet_admin',
        active: true,
        notes: 'Ativação inicial do módulo Driver',
        updated_by_name: info.name,
        updated_by_email: info.email,
        updated_at: now,
      };
      const saved = current
        ? await base44.asServiceRole.entities.FleetAccess.update(current.id, payload)
        : await base44.asServiceRole.entities.FleetAccess.create({
            ...payload,
            granted_by_name: info.name,
            granted_by_email: info.email,
            granted_at: now,
          });

      await writeAudit(base44, {
        actor,
        action: 'acesso_criado',
        resource_type: 'acesso',
        resource_id: saved.id,
        resource_label: `${info.name} · fleet_admin`,
        details: 'Primeiro Administrador de Frota ativado (bootstrap do módulo)',
      });

      return Response.json({ ok: true, access: saved });
    }

    return Response.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}