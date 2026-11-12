import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import {
  MANAGE_ROLES,
  getActor,
  actorInfo,
  activeAccess,
  requireFleetRole,
} from '../../shared/fleetServer.ts';
import { nowManausISO } from '../../shared/saidaServer.ts';
import { writeAudit, auditDenied } from '../../shared/fleetServer.ts';

const STATUSES = ['ativo', 'manutencao', 'inativo'];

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
    const allowed = await requireFleetRole(base44, user, MANAGE_ROLES);

    const deny = async (message) => {
      await auditDenied(base44, {
        actor,
        action: 'acesso_negado',
        resource_type: 'veiculo',
        resource_label: 'Cadastro de veículos',
        details: message,
      });
      return Response.json({ error: message }, { status: 403 });
    };

    if (!allowed) return deny('Seu perfil de frota não permite acessar o cadastro de veículos.');

    if (action === 'list') {
      const page = await base44.asServiceRole.entities.FleetVehicle.filter({}, { limit: 300 });
      const items = Array.isArray(page) ? page : page?.items || [];
      return Response.json({ items });
    }

    if (action === 'save') {
      const id = body?.id ? String(body.id) : '';
      const plate = String(body?.plate || '').trim().toUpperCase();
      const status = STATUSES.includes(body?.status) ? body.status : 'ativo';
      if (!plate) return Response.json({ error: 'Informe a placa do veículo.' }, { status: 400 });

      const existingPage = await base44.asServiceRole.entities.FleetVehicle.filter({ plate }, { limit: 10 });
      const samePlate = (Array.isArray(existingPage) ? existingPage : existingPage?.items || [])
        .filter((v) => v.id !== id);
      if (samePlate.length > 0) {
        return Response.json({ error: 'Já existe um veículo com esta placa.' }, { status: 409 });
      }

      const payload = {
        plate,
        fleet_code: String(body?.fleet_code || '').trim(),
        brand: String(body?.brand || '').trim(),
        model: String(body?.model || '').trim(),
        year: body?.year ? Number(body.year) : null,
        fuel_type: String(body?.fuel_type || '').trim(),
        odometer: body?.odometer !== '' && body?.odometer != null ? Number(body.odometer) : null,
        status,
        next_service_date: String(body?.next_service_date || '').trim(),
        notes: String(body?.notes || '').trim(),
        updated_by_name: info.name,
        updated_by_email: info.email,
        updated_at: nowManausISO(),
      };

      let saved;
      if (id) {
        const current = await base44.asServiceRole.entities.FleetVehicle
          .get(id)
          .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
        if (!current) return Response.json({ error: 'Veículo não encontrado.' }, { status: 404 });
        saved = await base44.asServiceRole.entities.FleetVehicle.update(id, payload);
      } else {
        saved = await base44.asServiceRole.entities.FleetVehicle.create(payload);
      }

      await writeAudit(base44, {
        actor,
        action: id ? 'veiculo_alterado' : 'veiculo_criado',
        resource_type: 'veiculo',
        resource_id: saved.id,
        resource_label: `${plate}${payload.brand ? ` · ${payload.brand} ${payload.model}` : ''}`,
        details: id ? `Situação: ${status}` : `Veículo cadastrado (${status})`,
      });

      return Response.json({ ok: true, vehicle: saved });
    }

    if (action === 'deactivate') {
      const id = String(body?.id || '');
      if (!id) return Response.json({ error: 'Registro ausente.' }, { status: 400 });
      const current = await base44.asServiceRole.entities.FleetVehicle
        .get(id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!current) return Response.json({ error: 'Veículo não encontrado.' }, { status: 404 });

      const saved = await base44.asServiceRole.entities.FleetVehicle.update(id, {
        status: 'inativo',
        updated_by_name: info.name,
        updated_by_email: info.email,
        updated_at: nowManausISO(),
      });

      await writeAudit(base44, {
        actor,
        action: 'veiculo_inativado',
        resource_type: 'veiculo',
        resource_id: id,
        resource_label: current.plate,
        details: 'Veículo inativado na frota',
      });

      return Response.json({ ok: true, vehicle: saved });
    }

    if (action === 'delete') {
      const mayDelete = await requireFleetRole(base44, user, ['fleet_admin']);
      if (!mayDelete) return deny('Apenas o Administrador de Frota exclui veículos.');

      const id = String(body?.id || '');
      if (!id) return Response.json({ error: 'Registro ausente.' }, { status: 400 });
      const current = await base44.asServiceRole.entities.FleetVehicle
        .get(id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!current) return Response.json({ error: 'Veículo não encontrado.' }, { status: 404 });

      await base44.asServiceRole.entities.FleetVehicle.delete(id);

      await writeAudit(base44, {
        actor,
        action: 'veiculo_excluido',
        resource_type: 'veiculo',
        resource_id: id,
        resource_label: `${current.plate}${current.brand ? ` · ${current.brand} ${current.model || ''}` : ''}`.trim(),
        details: 'Veículo excluído do cadastro',
      });

      return Response.json({ ok: true });
    }

    return Response.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}