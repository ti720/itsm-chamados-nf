import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import {
  FLEET_ROLES,
  getActor,
  actorInfo,
  activeAccess,
  accessRecordsFor,
  canonicalAccess,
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

      const current = canonicalAccess(await accessRecordsFor(base44, targetUserId));

      if (current && current.fleet_role === 'fleet_admin' && fleetRole !== 'fleet_admin') {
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

      // Gravação pela chave natural (user_id): a plataforma não suporta índice único,
      // então duas chamadas simultâneas disputam o MESMO registro em vez de criar dois.
      const upserted = await base44.asServiceRole.entities.FleetAccess.upsert([payload], { key: 'user_id' });
      const written = (upserted?.records || [])[0];
      if (!written) throw new Error('Não foi possível gravar o acesso.');

      // Convergência: o registro ativo mais antigo é o canônico e recebe o estado
      // desejado; qualquer outro registro ativo do mesmo usuário é inativado com
      // condição verificada na escrita (CAS por id + estado ativo).
      const after = await accessRecordsFor(base44, targetUserId);
      const canonical = canonicalAccess(after) || written;
      if (canonical.id !== written.id) {
        await base44.asServiceRole.entities.FleetAccess.update(canonical.id, payload);
      }
      let duplicatesClosed = 0;
      for (const dup of after) {
        if (dup.id === canonical.id || dup.active !== true) continue;
        const closed = await base44.asServiceRole.entities.FleetAccess.updateMany(
          { id: dup.id, user_id: targetUserId, active: true },
          {
            $set: {
              active: false,
              updated_by_name: info.name,
              updated_by_email: info.email,
              updated_at: now,
            },
          }
        );
        if (closed?.updated) duplicatesClosed += closed.updated;
      }

      const wasCreated = Number(upserted?.created || 0) > 0;
      await writeAudit(base44, {
        actor,
        action: wasCreated ? 'acesso_criado' : 'acesso_alterado',
        resource_type: 'acesso',
        resource_id: canonical.id,
        resource_label: `${target.full_name} · ${fleetRole}`,
        details: `${wasCreated
          ? `Novo acesso com perfil ${fleetRole}${notes ? ` — ${notes}` : ''}`
          : `Perfil anterior: ${current ? current.fleet_role : 'inativo'} → ${fleetRole}`}${
          duplicatesClosed ? ' · gravação simultânea neutralizada' : ''
        }`,
      });

      return Response.json({
        ok: true,
        access: { ...canonical, ...payload },
        duplicatesClosed,
      });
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

    if (action === 'delete') {
      if (!isAdmin) return deny(403, 'Apenas o Administrador de Frota exclui acessos.');
      const id = String(body?.id || '');
      if (!id) return Response.json({ error: 'Registro ausente.' }, { status: 400 });

      const record = await base44.asServiceRole.entities.FleetAccess
        .get(id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!record) return Response.json({ error: 'Acesso não encontrado.' }, { status: 404 });
      if (record.user_id === user.id) {
        return deny(403, 'Não é permitido excluir o próprio acesso.', `registro ${id}`);
      }
      if (record.active === true && record.fleet_role === 'fleet_admin') {
        const admins = await countActiveAdmins(base44);
        if (admins <= 1) {
          return Response.json({ error: 'A frota precisa de ao menos um Administrador de Frota ativo.' }, { status: 409 });
        }
      }

      await base44.asServiceRole.entities.FleetAccess.delete(id);

      await writeAudit(base44, {
        actor,
        action: 'acesso_excluido',
        resource_type: 'acesso',
        resource_id: id,
        resource_label: record.user_name || record.user_email,
        details: `Acesso com perfil ${record.fleet_role} excluído`,
      });

      return Response.json({ ok: true });
    }

    if (action === 'bootstrap') {
      const admins = await countActiveAdmins(base44);
      if (admins > 0) {
        return Response.json({ error: 'Já existe um Administrador de Frota ativo.' }, { status: 409 });
      }
      if (!['manager', 'admin'].includes(user.role)) {
        return deny(403, 'Somente o gestor do ITSM pode ativar o primeiro Administrador de Frota.');
      }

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
      const upserted = await base44.asServiceRole.entities.FleetAccess.upsert([payload], { key: 'user_id' });
      const saved = (upserted?.records || [])[0];
      if (!saved) throw new Error('Não foi possível ativar o acesso.');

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