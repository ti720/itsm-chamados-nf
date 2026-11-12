import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// SONDA TEMPORÁRIA DE VALIDAÇÃO — não faz parte das funcionalidades do módulo.
// Tenta acessar as entidades de frota com o cliente do próprio usuário logado
// (mesmo caminho do navegador, sujeito às regras de registro) e relata o que é
// permitido ou bloqueado. Nenhum dado de negócio é retornado, apenas o resultado.

const ENTITIES = ['FleetAccess', 'FleetVehicle', 'FleetDriver', 'FleetAudit'];

export default async function (req) {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me().catch(() => null);
  if (!user) return Response.json({ error: 'Não autenticado' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const ids = body?.ids || {};
  const results = [];

  const probe = async (label, fn) => {
    try {
      const out = await fn();
      const len = Array.isArray(out) ? out.length : out?.items?.length;
      results.push({
        probe: label,
        blocked: false,
        detail: `${len != null ? `${len} registro(s)` : 'aceito'}${out?.id ? ` · id ${out.id}` : ''}`,
      });
      return out;
    } catch (e) {
      results.push({ probe: label, blocked: true, detail: `${e.status || ''} ${e.message || 'bloqueado'}`.trim() });
      return null;
    }
  };

  for (const name of ENTITIES) {
    const entity = base44.entities[name];
    if (!entity) {
      results.push({ probe: `${name}.client`, blocked: true, detail: 'entidade indisponível no cliente' });
      continue;
    }
    await probe(`${name}.list`, () => entity.list('-created_date', 3));
    await probe(`${name}.filter`, () => entity.filter({}));
  }

  await probe('FleetAccess.create', () =>
    base44.entities.FleetAccess.create({
      user_id: user.id,
      user_email: user.email,
      fleet_role: 'fleet_admin',
      active: true,
      notes: 'sonda de validação',
    })
  );
  await probe('FleetVehicle.create', () =>
    base44.entities.FleetVehicle.create({ plate: 'SONDA', status: 'ativo', notes: 'sonda' })
  );
  await probe('FleetDriver.create', () =>
    base44.entities.FleetDriver.create({ full_name: 'Sonda', status: 'ativo' })
  );
  await probe('FleetAudit.create', () =>
    base44.entities.FleetAudit.create({ occurred_at: 'sonda', action: 'acesso_negado', resource_type: 'modulo' })
  );

  if (ids.access) {
    await probe('FleetAccess.update', () =>
      base44.entities.FleetAccess.update(ids.access, { fleet_role: 'fleet_admin', active: true })
    );
    await probe('FleetAccess.delete', () => base44.entities.FleetAccess.delete(ids.access));
  }
  if (ids.vehicle) {
    await probe('FleetVehicle.update', () => base44.entities.FleetVehicle.update(ids.vehicle, { status: 'inativo' }));
    await probe('FleetVehicle.delete', () => base44.entities.FleetVehicle.delete(ids.vehicle));
  }
  if (ids.driver) {
    await probe('FleetDriver.update', () => base44.entities.FleetDriver.update(ids.driver, { status: 'inativo' }));
  }
  if (ids.audit) {
    await probe('FleetAudit.delete', () => base44.entities.FleetAudit.delete(ids.audit));
  }

  return Response.json({ caller: user.email, role: user.role, results });
}