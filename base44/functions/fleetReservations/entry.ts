import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import {
  MANAGE_ROLES,
  getActor,
  actorInfo,
  activeAccess,
  writeAudit,
  auditDenied,
} from '../../shared/fleetServer.ts';
import { nowManausISO } from '../../shared/saidaServer.ts';

function pageItems(page) {
  if (!page) return [];
  return Array.isArray(page) ? page : page.items || [];
}

// "YYYY-MM-DD" + "HH:MM" -> ISO no fuso de Manaus (GMT-4, sem horário de verão)
function toManausISO(date, time) {
  const d = String(date || '').trim();
  const t = String(time || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !/^\d{2}:\d{2}$/.test(t)) return '';
  return `${d}T${t}:00-04:00`;
}

// Mesmo formato ISO com deslocamento fixo: comparação textual equivale à cronológica.
function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

async function activeReservationsFor(base44, vehicleId) {
  const page = await base44.asServiceRole.entities.FleetReservation.filter(
    { vehicle_id: vehicleId, status: 'ativa' },
    { sort: 'created_date', limit: 200 }
  );
  return pageItems(page);
}

function firstConflict(reservations, startAt, endAt, ignoreId) {
  return (
    reservations.find(
      (r) => r.id !== ignoreId && overlaps(startAt, endAt, r.start_at, r.end_at)
    ) || null
  );
}

function periodLabel(startAt, endAt) {
  return `${startAt.slice(0, 16).replace('T', ' ')} até ${endAt.slice(0, 16).replace('T', ' ')} (GMT-4)`;
}

// Motorista disponível para receber a reserva: acesso ativo como Motorista,
// cadastro ativo, sem viagem em andamento e sem reserva ativa no mesmo período.
// Entre os disponíveis, assume o de menor carga (menos reservas ativas).
async function availableDriverFor(base44, startAt, endAt) {
  const [accessPage, driverPage, tripPage, reservationPage] = await Promise.all([
    base44.asServiceRole.entities.FleetAccess.filter(
      { fleet_role: 'driver', active: true },
      { sort: 'created_date', limit: 200 }
    ),
    base44.asServiceRole.entities.FleetDriver.filter({ status: 'ativo' }, { limit: 300 }),
    base44.asServiceRole.entities.FleetTrip.filter({ status: 'em_andamento' }, { limit: 200 }),
    base44.asServiceRole.entities.FleetReservation.filter({ status: 'ativa' }, { limit: 500 }),
  ]);

  const driverRecords = pageItems(driverPage);
  const busyDrivers = new Set(pageItems(tripPage).map((t) => t.driver_id).filter(Boolean));
  const activeReservations = pageItems(reservationPage);

  const candidates = pageItems(accessPage)
    .filter((access) => access.user_id && !busyDrivers.has(access.user_id))
    .map((access) => {
      const record = driverRecords.find((d) => d.user_id === access.user_id);
      if (!record) return null;
      const assigned = activeReservations.filter((r) => r.driver_id === access.user_id);
      if (assigned.some((r) => overlaps(startAt, endAt, r.start_at, r.end_at))) return null;
      return { access, record, load: assigned.length };
    })
    .filter(Boolean);

  candidates.sort((a, b) => a.load - b.load);
  return candidates[0] || null;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await getActor(base44);
    if (!user) return Response.json({ error: 'Não autenticado' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = body?.action;
    const info = actorInfo(user);
    const callerAccess = await activeAccess(base44, user.id);
    const fleetRole = callerAccess?.fleet_role || '';
    const actor = { ...info, fleet_role: fleetRole };
    const canManage = MANAGE_ROLES.includes(fleetRole);
    // Sem associação de frota, o usuário autenticado atua como solicitante implícito
    // e só alcança as próprias solicitações (nunca dados de terceiros).
    const isRequester = fleetRole === 'requester' || !fleetRole;

    const deny = async (message, resourceType = 'solicitacao') => {
      await auditDenied(base44, {
        actor,
        action: 'acesso_negado',
        resource_type: resourceType,
        resource_label: 'Solicitações de veículo',
        details: message,
      });
      return Response.json({ error: message }, { status: 403 });
    };

    if (fleetRole === 'driver') {
      return deny('O perfil Motorista não possui operações de reserva nesta etapa.');
    }

    if (action === 'options') {
      const page = await base44.asServiceRole.entities.FleetVehicle.filter(
        { status: 'ativo' },
        { sort: 'plate', limit: 300 }
      );
      const items = pageItems(page).map((v) => ({
        id: v.id,
        plate: v.plate,
        label: [v.brand, v.model].filter(Boolean).join(' ') || v.fleet_code || 'Veículo',
      }));
      return Response.json({ items, serverNow: nowManausISO() });
    }

    if (action === 'list') {
      const query = canManage ? {} : { requester_id: user.id };
      const page = await base44.asServiceRole.entities.FleetRequest.filter(query, {
        sort: '-created_date',
        limit: 300,
      });
      return Response.json({ items: pageItems(page) });
    }

    if (action === 'save') {
      if (!isRequester && !canManage) {
        return deny('Somente o perfil Solicitante abre solicitações de veículo.');
      }

      const vehicleId = String(body?.vehicle_id || '');
      if (!vehicleId) return Response.json({ error: 'Selecione o veículo desejado.' }, { status: 400 });

      const vehicle = await base44.asServiceRole.entities.FleetVehicle
        .get(vehicleId)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!vehicle) return Response.json({ error: 'Veículo não encontrado.' }, { status: 404 });
      if (vehicle.status === 'inativo') {
        return Response.json({ error: 'Veículo inativo não pode ser reservado.' }, { status: 409 });
      }

      const destination = String(body?.destination || '').trim();
      const purpose = String(body?.purpose || '').trim();
      if (!destination) return Response.json({ error: 'Informe o destino.' }, { status: 400 });
      if (!purpose) return Response.json({ error: 'Informe a finalidade da utilização.' }, { status: 400 });

      const startAt = toManausISO(body?.departure_date, body?.departure_time);
      const endAt = toManausISO(body?.return_date, body?.return_time);
      if (!startAt) {
        return Response.json({ error: 'Informe a data e o horário de saída.' }, { status: 400 });
      }
      if (!endAt) {
        return Response.json({ error: 'Informe a data e o horário previstos de retorno.' }, { status: 400 });
      }
      if (endAt <= startAt) {
        return Response.json(
          { error: 'O retorno previsto deve ser posterior à saída.' },
          { status: 400 }
        );
      }

      const stamp = nowManausISO();
      const suffix = String(Math.floor(Math.random() * 900) + 100);
      const protocol = `FR-${stamp.slice(0, 10).replace(/-/g, '')}-${stamp.slice(11, 19).replace(/:/g, '')}-${suffix}`;

      const saved = await base44.asServiceRole.entities.FleetRequest.create({
        protocol,
        requester_id: user.id,
        requester_name: info.name,
        requester_email: info.email,
        vehicle_id: vehicle.id,
        vehicle_plate: vehicle.plate,
        vehicle_label: [vehicle.brand, vehicle.model].filter(Boolean).join(' '),
        destination,
        departure_at: startAt,
        return_at: endAt,
        purpose,
        status: 'pendente',
      });

      await writeAudit(base44, {
        actor,
        action: 'solicitacao_criada',
        resource_type: 'solicitacao',
        resource_id: saved.id,
        resource_label: `${protocol} · ${vehicle.plate} · ${destination}`,
        details: periodLabel(startAt, endAt),
      });

      return Response.json({ ok: true, request: saved });
    }

    if (action === 'decide') {
      if (!canManage) {
        return deny('Seu perfil de frota não permite analisar solicitações.');
      }

      const id = String(body?.id || '');
      if (!id) return Response.json({ error: 'Solicitação ausente.' }, { status: 400 });

      const request = await base44.asServiceRole.entities.FleetRequest
        .get(id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!request) return Response.json({ error: 'Solicitação não encontrada.' }, { status: 404 });
      if (request.status !== 'pendente') {
        return Response.json({ error: 'Esta solicitação já foi analisada.' }, { status: 409 });
      }

      const decision = String(body?.decision || '');
      const justification = String(body?.justification || '').trim();
      const decidedAt = nowManausISO();
      const decidedFields = {
        decided_at: decidedAt,
        decided_by_name: info.name,
        decided_by_email: info.email,
        justification,
      };
      const label = `${request.protocol} · ${request.vehicle_plate} · ${request.destination}`;

      if (decision === 'rejeitar' && !justification) {
        return Response.json(
          { error: 'Informe a justificativa da rejeição.' },
          { status: 400 }
        );
      }

      if (decision === 'rejeitar') {
        const saved = await base44.asServiceRole.entities.FleetRequest.update(id, {
          ...decidedFields,
          status: 'rejeitada',
          decision: 'rejeitada',
        });

        await writeAudit(base44, {
          actor,
          action: 'solicitacao_rejeitada',
          resource_type: 'solicitacao',
          resource_id: id,
          resource_label: label,
          details: justification || 'Solicitação rejeitada',
        });

        return Response.json({ ok: true, request: saved });
      }

      if (decision !== 'aprovar') {
        return Response.json({ error: 'Decisão inválida.' }, { status: 400 });
      }

      const conflictAudit = async (details) => {
        await writeAudit(base44, {
          actor,
          action: 'reserva_conflito',
          result: 'negado',
          resource_type: 'reserva',
          resource_id: request.vehicle_id,
          resource_label: label,
          details,
        });
      };

      const vehicle = await base44.asServiceRole.entities.FleetVehicle
        .get(request.vehicle_id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!vehicle) {
        await conflictAudit('Veículo da solicitação não existe mais');
        return Response.json({ error: 'O veículo desta solicitação não existe mais.' }, { status: 409 });
      }
      if (vehicle.status !== 'ativo') {
        await conflictAudit(`Veículo ${vehicle.plate} não está ativo`);
        return Response.json(
          { error: `O veículo ${vehicle.plate} não está ativo e não pode ser reservado.` },
          { status: 409 }
        );
      }

      const startAt = String(request.departure_at || '');
      const endAt = String(request.return_at || '');
      if (endAt <= startAt) {
        return Response.json(
          { error: 'O retorno previsto deve ser posterior à saída.' },
          { status: 409 }
        );
      }

      const existing = await activeReservationsFor(base44, request.vehicle_id);
      const conflict = firstConflict(existing, startAt, endAt, request.reservation_id || '');
      if (conflict) {
        await conflictAudit(
          `Conflito com a reserva ${conflict.protocol || conflict.id} (${periodLabel(conflict.start_at, conflict.end_at)})`
        );
        return Response.json(
          {
            error: `Já existe uma reserva aprovada para o veículo ${vehicle.plate} neste período.`,
          },
          { status: 409 }
        );
      }

      const driverPick = await availableDriverFor(base44, startAt, endAt);
      if (!driverPick) {
        await conflictAudit('Nenhum motorista disponível para o período solicitado');
        return Response.json(
          {
            error:
              'Nenhum motorista disponível para este período. Libere um motorista (sem viagem em andamento e sem reserva no horário) e aprove novamente.',
          },
          { status: 409 }
        );
      }
      const assignedDriverName =
        driverPick.record.full_name || driverPick.access.user_name || driverPick.access.user_email || '';

      const reservation = await base44.asServiceRole.entities.FleetReservation.create({
        request_id: id,
        protocol: request.protocol,
        vehicle_id: request.vehicle_id,
        vehicle_plate: vehicle.plate,
        requester_id: request.requester_id,
        requester_name: request.requester_name,
        destination: request.destination,
        start_at: startAt,
        end_at: endAt,
        status: 'ativa',
        driver_id: driverPick.access.user_id,
        driver_name: assignedDriverName,
        driver_email: driverPick.record.email || driverPick.access.user_email || '',
        driver_record_id: driverPick.record.id,
        created_by_name: info.name,
      });

      // Convergência sob concorrência: se uma aprovação simultânea criou outra
      // reserva sobreposta, sobrevive apenas a mais antiga; esta é desfeita.
      const rivals = (await activeReservationsFor(base44, request.vehicle_id)).filter(
        (r) => r.id !== reservation.id && overlaps(startAt, endAt, r.start_at, r.end_at)
      );
      const ours = `${String(reservation.created_date || '')}|${reservation.id}`;
      const lost = rivals.some((r) => `${String(r.created_date || '')}|${r.id}` < ours);

      if (lost) {
        await base44.asServiceRole.entities.FleetReservation.update(reservation.id, {
          status: 'cancelada',
          cancelled_at: nowManausISO(),
          cancelled_reason: 'Aprovação simultânea para o mesmo período',
        });
        await base44.asServiceRole.entities.FleetRequest.update(id, {
          status: 'pendente',
          decision: '',
          justification: '',
          decided_at: '',
          decided_by_name: '',
          decided_by_email: '',
          reservation_id: '',
        });
        await conflictAudit('Conflito detectado na confirmação da reserva (aprovação simultânea)');
        return Response.json(
          { error: 'Outra reserva foi aprovada para este veículo no mesmo período.' },
          { status: 409 }
        );
      }

      const saved = await base44.asServiceRole.entities.FleetRequest.update(id, {
        ...decidedFields,
        status: 'aprovada',
        decision: 'aprovada',
        reservation_id: reservation.id,
      });

      await writeAudit(base44, {
        actor,
        action: 'reserva_criada',
        resource_type: 'reserva',
        resource_id: reservation.id,
        resource_label: `${request.vehicle_plate} · ${request.protocol}`,
        details: `${periodLabel(startAt, endAt)} · Encaminhada ao motorista ${assignedDriverName}`,
      });
      await writeAudit(base44, {
        actor,
        action: 'solicitacao_aprovada',
        resource_type: 'solicitacao',
        resource_id: id,
        resource_label: label,
        details: justification || 'Solicitação aprovada',
      });

      return Response.json({ ok: true, request: saved, reservation });
    }

    if (action === 'cancel') {
      const id = String(body?.id || '');
      if (!id) return Response.json({ error: 'Solicitação ausente.' }, { status: 400 });

      const request = await base44.asServiceRole.entities.FleetRequest
        .get(id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!request) return Response.json({ error: 'Solicitação não encontrada.' }, { status: 404 });
      if (request.status === 'rejeitada' || request.status === 'cancelada') {
        return Response.json({ error: 'Esta solicitação já foi encerrada.' }, { status: 409 });
      }
      if (!canManage && (request.requester_id !== user.id || request.status !== 'pendente')) {
        return deny('Você só pode cancelar suas próprias solicitações pendentes.');
      }

      const reason = String(body?.reason || '').trim();
      const cancelledAt = nowManausISO();

      const saved = await base44.asServiceRole.entities.FleetRequest.update(id, {
        status: 'cancelada',
        cancelled_at: cancelledAt,
        cancelled_by_name: info.name,
        cancelled_reason: reason,
      });

      if (request.reservation_id) {
        await base44.asServiceRole.entities.FleetReservation
          .update(request.reservation_id, {
            status: 'cancelada',
            cancelled_at: cancelledAt,
            cancelled_reason: reason,
          })
          .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
        await writeAudit(base44, {
          actor,
          action: 'reserva_cancelada',
          resource_type: 'reserva',
          resource_id: request.reservation_id,
          resource_label: `${request.vehicle_plate} · ${request.protocol}`,
          details: reason || 'Reserva cancelada',
        });
      }

      await writeAudit(base44, {
        actor,
        action: 'solicitacao_cancelada',
        resource_type: 'solicitacao',
        resource_id: id,
        resource_label: `${request.protocol} · ${request.vehicle_plate} · ${request.destination}`,
        details: reason || 'Solicitação cancelada',
      });

      return Response.json({ ok: true, request: saved });
    }

    if (action === 'delete') {
      if (fleetRole !== 'fleet_admin') {
        return deny('Apenas o Administrador de Frota exclui solicitações.');
      }

      const id = String(body?.id || '');
      if (!id) return Response.json({ error: 'Solicitação ausente.' }, { status: 400 });
      const request = await base44.asServiceRole.entities.FleetRequest
        .get(id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!request) return Response.json({ error: 'Solicitação não encontrada.' }, { status: 404 });

      if (request.reservation_id) {
        const trips = await base44.asServiceRole.entities.FleetTrip.filter(
          { reservation_id: request.reservation_id, status: 'em_andamento' },
          { limit: 1 }
        );
        if (pageItems(trips).length > 0) {
          return Response.json(
            { error: 'Existe uma viagem em andamento vinculada a esta solicitação.' },
            { status: 409 }
          );
        }
        await base44.asServiceRole.entities.FleetReservation
          .delete(request.reservation_id)
          .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      }

      await base44.asServiceRole.entities.FleetRequest.delete(id);

      await writeAudit(base44, {
        actor,
        action: 'solicitacao_excluida',
        resource_type: 'solicitacao',
        resource_id: id,
        resource_label: `${request.protocol} · ${request.vehicle_plate} · ${request.destination}`,
        details: 'Solicitação excluída do histórico',
      });

      return Response.json({ ok: true });
    }

    return Response.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}