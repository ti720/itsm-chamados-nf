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
async function availableDriverFor(base44) {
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
      return { access, record, load: assigned.length };
    })
    .filter(Boolean);

  candidates.sort((a, b) => a.load - b.load);
  return candidates[0] || null;
}

// Motoristas que podem ser escolhidos na solicitação: acesso de frota ativo
// como Motorista e cadastro ativo. `on_trip` apenas informa se está em viagem.
async function driverOptions(base44) {
  const [accessPage, driverPage, tripPage] = await Promise.all([
    base44.asServiceRole.entities.FleetAccess.filter(
      { fleet_role: 'driver', active: true },
      { sort: 'created_date', limit: 200 }
    ),
    base44.asServiceRole.entities.FleetDriver.filter({ status: 'ativo' }, { limit: 300 }),
    base44.asServiceRole.entities.FleetTrip.filter({ status: 'em_andamento' }, { limit: 200 }),
  ]);

  const driverRecords = pageItems(driverPage);
  const onTrip = new Set(pageItems(tripPage).map((t) => t.driver_id).filter(Boolean));

  return pageItems(accessPage)
    .filter((access) => access.user_id)
    .map((access) => {
      const record = driverRecords.find((d) => d.user_id === access.user_id);
      if (!record) return null;
      return {
        id: access.user_id,
        record_id: record.id,
        name: record.full_name || access.user_name || access.user_email || 'Motorista',
        email: record.email || access.user_email || '',
        on_trip: onTrip.has(access.user_id),
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

// Aviso por e-mail ao motorista é complementar: uma falha no envio não impede
// a solicitação ou a reserva de existir.
async function notifyDriver(base44, { to, subject, lines }) {
  if (!to) return;
  const body = lines
    .map((line) => `<p style="margin:0 0 8px;font-family:Arial,sans-serif;font-size:14px;color:#171d26">${line}</p>`)
    .join('');
  try {
    await base44.asServiceRole.integrations.Core.SendEmail({
      to,
      subject,
      body: `<div style="padding:8px 0">${body}</div>`,
      category: 'transactional',
    });
  } catch (error) {
    // Notificação ignorada
  }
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
      const drivers = await driverOptions(base44);
      return Response.json({ items, drivers, serverNow: nowManausISO() });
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
      // O solicitante pode abrir a solicitação em nome de um colaborador;
      // sem nome informado, vale o nome da conta logada.
      const requesterName = String(body?.requester_name || '').trim() || info.name;
      if (!destination) return Response.json({ error: 'Informe o destino.' }, { status: 400 });
      if (!purpose) return Response.json({ error: 'Informe a finalidade da utilização.' }, { status: 400 });

      // Motorista escolhido pelo solicitante é opcional: sem escolha, a gestão
      // define o motorista disponível na aprovação.
      const chosenDriverId = String(body?.driver_id || '');
      let chosenDriver = null;
      if (chosenDriverId) {
        const candidates = await driverOptions(base44);
        chosenDriver = candidates.find((c) => c.id === chosenDriverId) || null;
        if (!chosenDriver) {
          return Response.json(
            { error: 'O motorista escolhido não está disponível. Selecione outro ou deixe em automático.' },
            { status: 409 }
          );
        }
      }

      // A solicitação não leva data/hora: várias solicitações podem conviver no
      // mesmo período. Os horários reais são registrados nos checklists.
      const stamp = nowManausISO();
      const suffix = String(Math.floor(Math.random() * 900) + 100);
      const protocol = `FR-${stamp.slice(0, 10).replace(/-/g, '')}-${stamp.slice(11, 19).replace(/:/g, '')}-${suffix}`;

      const saved = await base44.asServiceRole.entities.FleetRequest.create({
        protocol,
        requester_id: user.id,
        requester_name: requesterName,
        requester_email: info.email,
        vehicle_id: vehicle.id,
        vehicle_plate: vehicle.plate,
        vehicle_label: [vehicle.brand, vehicle.model].filter(Boolean).join(' '),
        destination,
        purpose,
        status: 'pendente',
        driver_id: chosenDriver?.id || '',
        driver_name: chosenDriver?.name || '',
        driver_email: chosenDriver?.email || '',
        driver_record_id: chosenDriver?.record_id || '',
      });

      await writeAudit(base44, {
        actor,
        action: 'solicitacao_criada',
        resource_type: 'solicitacao',
        resource_id: saved.id,
        resource_label: `${protocol} · ${vehicle.plate} · ${destination}`,
        details: `${chosenDriver ? `Motorista escolhido: ${chosenDriver.name}` : 'Motorista definido na aprovação'} · Solicitante: ${requesterName}`,
      });

      if (chosenDriver) {
        await notifyDriver(base44, {
          to: chosenDriver.email,
          subject: `Nova solicitação de veículo ${protocol}`,
          lines: [
            `Olá, ${chosenDriver.name}.`,
            `Você foi indicado em uma nova solicitação de veículo do módulo Driver-Nortefilm.`,
            `<strong>Protocolo:</strong> ${protocol}`,
            `<strong>Veículo:</strong> ${vehicle.plate} · ${[vehicle.brand, vehicle.model].filter(Boolean).join(' ')}`,
            `<strong>Destino:</strong> ${destination}`,
            `<strong>Finalidade:</strong> ${purpose}`,
            `<strong>Solicitante:</strong> ${requesterName}`,
            'A viagem só pode ser iniciada após a aprovação da gestão da frota.',
          ],
        });
      }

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

      // Motorista da reserva: o escolhido na solicitação, quando houver.
      // Sem escolha, assume o motorista disponível com menor carga.
      let assignment = null;
      if (request.driver_id) {
        const candidates = await driverOptions(base44);
        const chosen = candidates.find((c) => c.id === request.driver_id);
        if (!chosen) {
          await conflictAudit('Motorista escolhido na solicitação está indisponível');
          return Response.json(
            {
              error:
                'O motorista escolhido nesta solicitação não está mais disponível. Rejeite e abra a solicitação com outro motorista.',
            },
            { status: 409 }
          );
        }
        assignment = {
          driver_id: chosen.id,
          driver_name: chosen.name,
          driver_email: chosen.email,
          driver_record_id: chosen.record_id,
        };
      } else {
        const driverPick = await availableDriverFor(base44);
        if (!driverPick) {
          await conflictAudit('Nenhum motorista disponível (todos em viagem)');
          return Response.json(
            {
              error:
                'Nenhum motorista disponível no momento. Encerre a viagem em andamento de um motorista e aprove novamente.',
            },
            { status: 409 }
          );
        }
        assignment = {
          driver_id: driverPick.access.user_id,
          driver_name:
            driverPick.record.full_name ||
            driverPick.access.user_name ||
            driverPick.access.user_email ||
            '',
          driver_email: driverPick.record.email || driverPick.access.user_email || '',
          driver_record_id: driverPick.record.id,
        };
      }
      const assignedDriverName = assignment.driver_name;

      const reservation = await base44.asServiceRole.entities.FleetReservation.create({
        request_id: id,
        protocol: request.protocol,
        vehicle_id: request.vehicle_id,
        vehicle_plate: vehicle.plate,
        requester_id: request.requester_id,
        requester_name: request.requester_name,
        destination: request.destination,
        status: 'ativa',
        ...assignment,
        created_by_name: info.name,
      });

      const saved = await base44.asServiceRole.entities.FleetRequest.update(id, {
        ...decidedFields,
        ...assignment,
        status: 'aprovada',
        decision: 'aprovada',
        reservation_id: reservation.id,
      });

      // Sem motorista escolhido na solicitação, o motorista só é conhecido
      // agora: envia o aviso por e-mail neste momento.
      if (!request.driver_id) {
        await notifyDriver(base44, {
          to: assignment.driver_email,
          subject: `Solicitação ${request.protocol} aprovada para você`,
          lines: [
            `Olá, ${assignedDriverName}.`,
            `A solicitação de veículo ${request.protocol} foi aprovada e encaminhada para você.`,
            `<strong>Veículo:</strong> ${vehicle.plate} · ${[vehicle.brand, vehicle.model].filter(Boolean).join(' ')}`,
            `<strong>Destino:</strong> ${request.destination}`,
            `<strong>Solicitante:</strong> ${request.requester_name || ''}`,
            'Abra a área do motorista no Driver-Nortefilm para iniciar a viagem com o checklist de saída.',
          ],
        });
      }

      await writeAudit(base44, {
        actor,
        action: 'reserva_criada',
        resource_type: 'reserva',
        resource_id: reservation.id,
        resource_label: `${request.vehicle_plate} · ${request.protocol}`,
        details: `Encaminhada ao motorista ${assignedDriverName}`,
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