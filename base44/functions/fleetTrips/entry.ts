import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import {
  MANAGE_ROLES,
  getActor,
  actorInfo,
  activeAccess,
  requireFleetRole,
  writeAudit,
  auditDenied,
} from '../../shared/fleetServer.ts';
import { nowManausISO } from '../../shared/saidaServer.ts';

// Área operacional do motorista: viagens, checklists, abastecimentos e ocorrências.
// Todas as regras (reserva ativa, veículo disponível, quilometragem) são validadas aqui.

const FUEL_TYPES = ['Gasolina', 'Etanol', 'Diesel', 'Flex', 'GNV', 'Elétrico', 'Híbrido'];
const CHECKLIST_TYPES = ['saida', 'retorno'];

function pageItems(page) {
  if (!page) return [];
  return Array.isArray(page) ? page : page.items || [];
}

function num(value) {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function getOrNull(base44, entity, id) {
  if (!id) return Promise.resolve(null);
  return base44.asServiceRole.entities[entity]
    .get(id)
    .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
}

function tripLabel(trip) {
  return `${trip.protocol || ''} · ${trip.vehicle_plate || ''} · ${trip.destination || ''}`;
}

async function driverRecordFor(base44, userId) {
  const page = await base44.asServiceRole.entities.FleetDriver.filter(
    { user_id: userId },
    { sort: '-updated_date', limit: 10 }
  );
  return pageItems(page).filter((d) => d.status === 'ativo')[0] || null;
}

async function activeTripFor(base44, driverId) {
  const page = await base44.asServiceRole.entities.FleetTrip.filter(
    { driver_id: driverId, status: 'em_andamento' },
    { sort: '-started_at', limit: 5 }
  );
  return pageItems(page)[0] || null;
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
    const isDriver = fleetRole === 'driver';

    const deny = async (message, resourceType = 'viagem') => {
      await auditDenied(base44, {
        actor,
        action: 'acesso_negado',
        resource_type: resourceType,
        resource_label: 'Área operacional do motorista',
        details: message,
      });
      return Response.json({ error: message }, { status: 403 });
    };

    // ---------- Painel do motorista ----------
    if (action === 'board') {
      if (!isDriver) return deny('A área operacional é exclusiva do perfil Motorista.');
      const driver = await driverRecordFor(base44, user.id);
      const activeTrip = await activeTripFor(base44, user.id);
      const now = nowManausISO();

      // Reservas ativas encaminhadas ao motorista. Não há período definido na
      // reserva: ela continua disponível até ser usada em uma viagem ou cancelada.
      const [resPage, vehiclePage, tripPage] = await Promise.all([
        base44.asServiceRole.entities.FleetReservation.filter(
          { status: 'ativa' },
          { sort: '-created_date', limit: 100 }
        ),
        base44.asServiceRole.entities.FleetVehicle.filter({ status: 'ativo' }, { limit: 300 }),
        base44.asServiceRole.entities.FleetTrip.filter({ driver_id: user.id }, { limit: 300 }),
      ]);
      const activeVehicles = new Map(pageItems(vehiclePage).map((v) => [v.id, v]));
      const usedReservations = new Set(
        pageItems(tripPage).map((t) => t.reservation_id).filter(Boolean)
      );
      const reservations = [];
      for (const reservation of pageItems(resPage)) {
        if (reservation.driver_id && reservation.driver_id !== user.id) continue;
        if (usedReservations.has(reservation.id)) continue;
        const vehicle = activeVehicles.get(reservation.vehicle_id);
        if (!vehicle) continue;
        reservations.push({
          id: reservation.id,
          request_id: reservation.request_id || '',
          protocol: reservation.protocol || '',
          vehicle_id: vehicle.id,
          vehicle_plate: vehicle.plate || reservation.vehicle_plate || '',
          vehicle_label: [vehicle.brand, vehicle.model].filter(Boolean).join(' '),
          odometer: vehicle.odometer || 0,
          destination: reservation.destination || '',
          requester_name: reservation.requester_name || '',
        });
      }

      const lastPage = await base44.asServiceRole.entities.FleetTrip.filter(
        { driver_id: user.id, status: 'finalizada' },
        { sort: '-started_at', limit: 5 }
      );

      // Solicitações abertas indicando este motorista: alimentam o sinal
      // luminoso e sonoro da área operacional enquanto aguardam aprovação.
      const pendingPage = await base44.asServiceRole.entities.FleetRequest.filter(
        { driver_id: user.id, status: 'pendente' },
        { sort: '-created_date', limit: 20 }
      );

      return Response.json({
        driver: driver ? { id: driver.id, full_name: driver.full_name, cnh_category: driver.cnh_category || '' } : null,
        activeTrip,
        reservations,
        pendingRequests: pageItems(pendingPage).map((r) => ({
          id: r.id,
          protocol: r.protocol || '',
          vehicle_plate: r.vehicle_plate || '',
          vehicle_label: r.vehicle_label || '',
          destination: r.destination || '',
          purpose: r.purpose || '',
          requester_name: r.requester_name || '',
          created_date: r.created_date || '',
        })),
        lastTrips: pageItems(lastPage),
        serverNow: now,
      });
    }

    // ---------- Consultas ----------
    if (action === 'list') {
      if (!isDriver && !canManage) return deny('Seu perfil de frota não consulta viagens.');
      const query = canManage ? {} : { driver_id: user.id };
      const page = await base44.asServiceRole.entities.FleetTrip.filter(query, {
        sort: '-started_at',
        limit: 200,
      });
      return Response.json({ items: pageItems(page) });
    }

    if (action === 'incidents') {
      if (!canManage) return deny('Somente a gestão da frota consulta as ocorrências.', 'modulo');
      const page = await base44.asServiceRole.entities.FleetIncident.filter({}, {
        sort: '-occurred_at',
        limit: 200,
      });
      return Response.json({ items: pageItems(page) });
    }

    if (action === 'trip') {
      const id = String(body?.id || '');
      if (!id) return Response.json({ error: 'Viagem ausente.' }, { status: 400 });
      const trip = await getOrNull(base44, 'FleetTrip', id);
      if (!trip) return Response.json({ error: 'Viagem não encontrada.' }, { status: 404 });
      if (!canManage && trip.driver_id !== user.id) {
        return deny('Você só acessa as suas próprias viagens.');
      }

      const [checklists, fuelings, incidents] = await Promise.all([
        base44.asServiceRole.entities.FleetChecklist.filter({ trip_id: id }, { sort: 'type', limit: 10 }),
        base44.asServiceRole.entities.FleetFueling.filter({ trip_id: id }, { sort: '-occurred_at', limit: 50 }),
        base44.asServiceRole.entities.FleetIncident.filter({ trip_id: id }, { sort: '-occurred_at', limit: 50 }),
      ]);

      return Response.json({
        trip,
        checklists: pageItems(checklists),
        fuelings: pageItems(fuelings),
        incidents: pageItems(incidents),
      });
    }

    // ---------- Início da viagem ----------
    if (action === 'start') {
      if (!isDriver) return deny('Somente o perfil Motorista inicia viagens.');

      const driver = await driverRecordFor(base44, user.id);
      if (!driver) {
        return Response.json(
          { error: 'Seu cadastro de motorista não foi encontrado. Procure a gestão da frota.' },
          { status: 409 }
        );
      }

      const reservationId = String(body?.reservation_id || '');
      if (!reservationId) {
        return Response.json({ error: 'Selecione a reserva da viagem.' }, { status: 400 });
      }
      const reservation = await getOrNull(base44, 'FleetReservation', reservationId);
      if (!reservation) return Response.json({ error: 'Reserva não encontrada.' }, { status: 404 });
      if (reservation.status !== 'ativa') {
        return Response.json({ error: 'A reserva não está ativa.' }, { status: 409 });
      }

      const vehicle = await getOrNull(base44, 'FleetVehicle', reservation.vehicle_id);
      if (!vehicle) return Response.json({ error: 'O veículo da reserva não existe mais.' }, { status: 409 });
      if (vehicle.status !== 'ativo') {
        return Response.json(
          { error: `O veículo ${vehicle.plate} não está disponível para viagem.` },
          { status: 409 }
        );
      }

      if (reservation.driver_id && reservation.driver_id !== user.id) {
        return Response.json(
          { error: 'Esta reserva foi encaminhada a outro motorista.' },
          { status: 409 }
        );
      }

      const now = nowManausISO();
      if (await activeTripFor(base44, user.id)) {
        return Response.json({ error: 'Você já possui uma viagem em andamento.' }, { status: 409 });
      }
      const vehicleTrips = await base44.asServiceRole.entities.FleetTrip.filter(
        { vehicle_id: vehicle.id, status: 'em_andamento' },
        { limit: 5 }
      );
      if (pageItems(vehicleTrips).length > 0) {
        return Response.json(
          { error: `O veículo ${vehicle.plate} já está em viagem.` },
          { status: 409 }
        );
      }

      const startOdometer = num(body?.odometer);
      if (startOdometer === null || startOdometer < 0) {
        return Response.json({ error: 'Informe a quilometragem inicial.' }, { status: 400 });
      }
      const startFuel = num(body?.fuel_percent);
      if (startFuel === null || startFuel < 0 || startFuel > 100) {
        return Response.json({ error: 'Informe o nível de combustível (0 a 100).' }, { status: 400 });
      }

      const stamp = now.slice(0, 10).replace(/-/g, '');
      const suffix = String(Math.floor(Math.random() * 900) + 100);
      const trip = await base44.asServiceRole.entities.FleetTrip.create({
        protocol: `VT-${stamp}-${now.slice(11, 19).replace(/:/g, '')}-${suffix}`,
        reservation_id: reservation.id,
        request_id: reservation.request_id || '',
        vehicle_id: vehicle.id,
        vehicle_plate: vehicle.plate || '',
        vehicle_label: [vehicle.brand, vehicle.model].filter(Boolean).join(' '),
        driver_id: user.id,
        driver_name: driver.full_name || info.name,
        driver_email: info.email,
        driver_record_id: driver.id,
        destination: reservation.destination || '',
        purpose: reservation.purpose || '',
        status: 'em_andamento',
        started_at: now,
        start_odometer: startOdometer,
        start_fuel_percent: startFuel,
        start_latitude: num(body?.latitude) ?? undefined,
        start_longitude: num(body?.longitude) ?? undefined,
      });

      await writeAudit(base44, {
        actor,
        action: 'viagem_iniciada',
        resource_type: 'viagem',
        resource_id: trip.id,
        resource_label: tripLabel(trip),
        details: `KM inicial ${startOdometer} · Combustível ${startFuel}% · Reserva ${reservation.protocol || reservation.id}`,
      });

      return Response.json({ ok: true, trip });
    }

    // ---------- Checklists ----------
    if (action === 'checklist') {
      if (!isDriver) return deny('Somente o motorista registra checklists.');

      const id = String(body?.trip_id || '');
      const trip = await getOrNull(base44, 'FleetTrip', id);
      if (!trip) return Response.json({ error: 'Viagem não encontrada.' }, { status: 404 });
      if (trip.driver_id !== user.id) return deny('Esta viagem não pertence a você.');

      if (trip.status !== 'em_andamento') {
        return Response.json({ error: 'Esta viagem já foi encerrada.' }, { status: 409 });
      }

      const type = String(body?.type || '');
      if (!CHECKLIST_TYPES.includes(type)) {
        return Response.json({ error: 'Tipo de checklist inválido.' }, { status: 400 });
      }

      const departureFound = pageItems(
        await base44.asServiceRole.entities.FleetChecklist.filter(
          { trip_id: trip.id, type: 'saida' },
          { limit: 1 }
        )
      )[0];
      if (type === 'retorno' && !departureFound) {
        return Response.json(
          { error: 'Registre o checklist de saída antes do checklist de retorno.' },
          { status: 409 }
        );
      }

      const rawItems = Array.isArray(body?.items) ? body.items : [];
      const items = rawItems
        .filter((item) => item && item.key && ['ok', 'avaria'].includes(item.condition))
        .map((item) => ({
          key: String(item.key),
          label: String(item.label || item.key),
          condition: item.condition,
          observation: String(item.observation || '').trim(),
          photo: String(item.photo || '').slice(0, 500),
        }));
      if (items.length === 0) {
        return Response.json({ error: 'Avalie os itens da vistoria.' }, { status: 400 });
      }

      const signatureName = String(body?.signature_name || '').trim();
      if (!signatureName) {
        return Response.json({ error: 'Informe a confirmação do motorista.' }, { status: 400 });
      }

      const eventDate = String(body?.event_date || '').trim();
      const eventTime = String(body?.event_time || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate) || !/^\d{2}:\d{2}$/.test(eventTime)) {
        return Response.json(
          { error: `Informe a data e a hora de ${type === 'saida' ? 'saída' : 'retorno'}.` },
          { status: 400 }
        );
      }
      const occurredAt = `${eventDate}T${eventTime}:00-04:00`;
      if (
        type === 'retorno' &&
        String(trip.started_at || '') &&
        occurredAt < String(trip.started_at)
      ) {
        return Response.json(
          { error: 'A data e a hora de retorno não podem ser anteriores à saída da viagem.' },
          { status: 400 }
        );
      }

      const photos = Array.isArray(body?.photos)
        ? body.photos.filter((p) => typeof p === 'string' && p).slice(0, 8)
        : [];

      const payload = {
        trip_id: trip.id,
        vehicle_id: trip.vehicle_id,
        vehicle_plate: trip.vehicle_plate || '',
        type,
        items,
        photos,
        event_date: eventDate,
        event_time: eventTime,
        occurred_at: occurredAt,
        ok_count: items.filter((i) => i.condition === 'ok').length,
        issue_count: items.filter((i) => i.condition === 'avaria').length,
        signature_name: signatureName,
        confirmed_by_name: info.name,
        confirmed_by_email: info.email,
        confirmed_at: nowManausISO(),
      };

      const existing = pageItems(
        await base44.asServiceRole.entities.FleetChecklist.filter(
          { trip_id: trip.id, type },
          { limit: 1 }
        )
      )[0];

      const saved = existing
        ? await base44.asServiceRole.entities.FleetChecklist.update(existing.id, payload)
        : await base44.asServiceRole.entities.FleetChecklist.create(payload);

      await base44.asServiceRole.entities.FleetTrip.update(trip.id, {
        [type === 'saida' ? 'departure_checklist_id' : 'return_checklist_id']: saved.id,
        [type === 'saida' ? 'started_at' : 'ended_at']: occurredAt,
      });

      await writeAudit(base44, {
        actor,
        action: type === 'saida' ? 'checklist_saida' : 'checklist_retorno',
        resource_type: 'viagem',
        resource_id: trip.id,
        resource_label: tripLabel(trip),
        details: `${items.length} item(ns) · ${payload.ok_count} sem problemas · ${payload.issue_count} com avaria`,
      });

      return Response.json({ ok: true, checklist: saved });
    }

    // ---------- Encerramento ----------
    if (action === 'finish') {
      if (!isDriver) return deny('Somente o motorista encerra a viagem.');

      const id = String(body?.trip_id || '');
      const trip = await getOrNull(base44, 'FleetTrip', id);
      if (!trip) return Response.json({ error: 'Viagem não encontrada.' }, { status: 404 });
      if (trip.driver_id !== user.id) return deny('Esta viagem não pertence a você.');
      if (trip.status !== 'em_andamento') {
        return Response.json({ error: 'Esta viagem já foi encerrada.' }, { status: 409 });
      }

      const [departureChecklist, returnChecklist] = await Promise.all([
        base44.asServiceRole.entities.FleetChecklist.filter(
          { trip_id: trip.id, type: 'saida' },
          { limit: 1 }
        ),
        base44.asServiceRole.entities.FleetChecklist.filter(
          { trip_id: trip.id, type: 'retorno' },
          { limit: 1 }
        ),
      ]);
      if (pageItems(departureChecklist).length === 0) {
        return Response.json(
          { error: 'Registre o checklist de saída antes de encerrar a viagem.' },
          { status: 409 }
        );
      }
      if (pageItems(returnChecklist).length === 0) {
        return Response.json(
          { error: 'Registre o checklist de retorno antes de encerrar a viagem.' },
          { status: 409 }
        );
      }
      const returnChecklistSaved = pageItems(returnChecklist)[0];

      const endOdometer = num(body?.odometer);
      if (endOdometer === null || endOdometer < 0) {
        return Response.json({ error: 'Informe a quilometragem final.' }, { status: 400 });
      }
      if (endOdometer < Number(trip.start_odometer || 0)) {
        return Response.json(
          { error: 'A quilometragem final não pode ser inferior à inicial.' },
          { status: 400 }
        );
      }
      const endFuel = num(body?.fuel_percent);
      if (endFuel === null || endFuel < 0 || endFuel > 100) {
        return Response.json({ error: 'Informe o nível de combustível (0 a 100).' }, { status: 400 });
      }
      const signatureName = String(body?.signature_name || '').trim();
      if (!signatureName) {
        return Response.json({ error: 'Informe a assinatura do motorista.' }, { status: 400 });
      }

      const endedAt = String(returnChecklistSaved.occurred_at || '') || nowManausISO();
      const distance = endOdometer - Number(trip.start_odometer || 0);
      const saved = await base44.asServiceRole.entities.FleetTrip.update(trip.id, {
        status: 'finalizada',
        ended_at: endedAt,
        end_odometer: endOdometer,
        end_fuel_percent: endFuel,
        end_latitude: num(body?.latitude) ?? undefined,
        end_longitude: num(body?.longitude) ?? undefined,
        distance_km: distance,
        signature_name: signatureName,
        return_checklist_id: returnChecklistSaved.id,
      });

      const vehicle = await getOrNull(base44, 'FleetVehicle', trip.vehicle_id);
      if (vehicle && endOdometer > Number(vehicle.odometer || 0)) {
        await base44.asServiceRole.entities.FleetVehicle.update(vehicle.id, {
          odometer: endOdometer,
          updated_by_name: info.name,
          updated_by_email: info.email,
          updated_at: endedAt,
        });
      }

      await writeAudit(base44, {
        actor,
        action: 'viagem_encerrada',
        resource_type: 'viagem',
        resource_id: trip.id,
        resource_label: tripLabel(trip),
        details: `KM final ${endOdometer} · ${distance} km percorridos · Combustível ${endFuel}% · Assinatura: ${signatureName}`,
      });

      return Response.json({ ok: true, trip: saved });
    }

    // ---------- Abastecimento ----------
    if (action === 'fuel') {
      if (!isDriver) return deny('Somente o motorista registra abastecimentos.', 'veiculo');

      const id = String(body?.trip_id || '');
      const trip = await getOrNull(base44, 'FleetTrip', id);
      if (!trip) return Response.json({ error: 'Viagem não encontrada.' }, { status: 404 });
      if (trip.driver_id !== user.id) return deny('Esta viagem não pertence a você.', 'veiculo');
      if (trip.status !== 'em_andamento') {
        return Response.json({ error: 'A viagem já foi encerrada.' }, { status: 409 });
      }

      const fuelType = String(body?.fuel_type || '');
      if (!FUEL_TYPES.includes(fuelType)) {
        return Response.json({ error: 'Selecione o tipo de combustível.' }, { status: 400 });
      }
      const liters = num(body?.liters);
      if (liters === null || liters <= 0) {
        return Response.json({ error: 'Informe a quantidade em litros.' }, { status: 400 });
      }
      const amount = num(body?.amount);
      if (amount === null || amount < 0) {
        return Response.json({ error: 'Informe o valor do abastecimento.' }, { status: 400 });
      }
      const odometer = num(body?.odometer);
      if (odometer === null || odometer < Number(trip.start_odometer || 0)) {
        return Response.json(
          { error: 'A quilometragem do abastecimento não pode ser inferior à inicial da viagem.' },
          { status: 400 }
        );
      }

      const occurredAt = nowManausISO();
      const saved = await base44.asServiceRole.entities.FleetFueling.create({
        trip_id: trip.id,
        vehicle_id: trip.vehicle_id,
        vehicle_plate: trip.vehicle_plate || '',
        driver_id: user.id,
        driver_name: trip.driver_name || info.name,
        fuel_type: fuelType,
        liters,
        amount,
        odometer,
        receipt_photo: String(body?.receipt_photo || ''),
        occurred_at: occurredAt,
      });

      const vehicle = await getOrNull(base44, 'FleetVehicle', trip.vehicle_id);
      if (vehicle && odometer > Number(vehicle.odometer || 0)) {
        await base44.asServiceRole.entities.FleetVehicle.update(vehicle.id, {
          odometer,
          updated_by_name: info.name,
          updated_by_email: info.email,
          updated_at: occurredAt,
        });
      }

      await writeAudit(base44, {
        actor,
        action: 'abastecimento_registrado',
        resource_type: 'veiculo',
        resource_id: trip.vehicle_id,
        resource_label: `${trip.vehicle_plate || ''} · ${trip.protocol || ''}`,
        details: `${fuelType} · ${liters} L · R$ ${amount} · KM ${odometer}`,
      });

      return Response.json({ ok: true, fueling: saved });
    }

    // ---------- Ocorrência ----------
    if (action === 'incident') {
      if (!isDriver) return deny('Somente o motorista registra ocorrências.', 'veiculo');

      const id = String(body?.trip_id || '');
      const trip = await getOrNull(base44, 'FleetTrip', id);
      if (!trip) return Response.json({ error: 'Viagem não encontrada.' }, { status: 404 });
      if (trip.driver_id !== user.id) return deny('Esta viagem não pertence a você.', 'veiculo');

      const description = String(body?.description || '').trim();
      if (!description) {
        return Response.json({ error: 'Descreva a ocorrência.' }, { status: 400 });
      }

      const photos = Array.isArray(body?.photos)
        ? body.photos.filter((p) => typeof p === 'string' && p).slice(0, 6)
        : [];

      const occurredAt = nowManausISO();
      const saved = await base44.asServiceRole.entities.FleetIncident.create({
        trip_id: trip.id,
        vehicle_id: trip.vehicle_id,
        vehicle_plate: trip.vehicle_plate || '',
        driver_id: user.id,
        driver_name: trip.driver_name || info.name,
        description,
        photos,
        latitude: num(body?.latitude) ?? undefined,
        longitude: num(body?.longitude) ?? undefined,
        occurred_at: occurredAt,
      });

      await writeAudit(base44, {
        actor,
        action: 'ocorrencia_registrada',
        resource_type: 'viagem',
        resource_id: trip.id,
        resource_label: `${trip.vehicle_plate || ''} · ${trip.protocol || ''}`,
        details: description.slice(0, 300),
      });

      return Response.json({ ok: true, incident: saved });
    }

    // ---------- Exclusão de registros operacionais (Administrador de Frota) ----------
    if (action === 'deleteTrip') {
      const mayDelete = await requireFleetRole(base44, user, ['fleet_admin']);
      if (!mayDelete) return deny('Apenas o Administrador de Frota exclui viagens.');

      const id = String(body?.id || '');
      if (!id) return Response.json({ error: 'Registro ausente.' }, { status: 400 });
      const trip = await getOrNull(base44, 'FleetTrip', id);
      if (!trip) return Response.json({ error: 'Viagem não encontrada.' }, { status: 404 });

      await base44.asServiceRole.entities.FleetTrip.delete(id);

      await writeAudit(base44, {
        actor,
        action: 'viagem_excluida',
        resource_type: 'viagem',
        resource_id: id,
        resource_label: tripLabel(trip),
        details: 'Viagem excluída da operação da frota',
      });

      return Response.json({ ok: true });
    }

    if (action === 'deleteIncident') {
      const mayDelete = await requireFleetRole(base44, user, ['fleet_admin']);
      if (!mayDelete) return deny('Apenas o Administrador de Frota exclui ocorrências.');

      const id = String(body?.id || '');
      if (!id) return Response.json({ error: 'Registro ausente.' }, { status: 400 });
      const incident = await getOrNull(base44, 'FleetIncident', id);
      if (!incident) return Response.json({ error: 'Ocorrência não encontrada.' }, { status: 404 });

      await base44.asServiceRole.entities.FleetIncident.delete(id);

      await writeAudit(base44, {
        actor,
        action: 'ocorrencia_excluida',
        resource_type: 'viagem',
        resource_id: incident.trip_id || id,
        resource_label: `${incident.vehicle_plate || ''} · ${String(incident.description || '').slice(0, 60)}`,
        details: 'Ocorrência excluída da operação da frota',
      });

      return Response.json({ ok: true });
    }

    return Response.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}