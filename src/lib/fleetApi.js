import { base44 } from '@/api/base44Client';

// Todo o acesso a dados da frota passa por funções de backend, que validam o
// perfil de frota no servidor. O cliente não lê as entidades diretamente.

async function call(functionName, payload = {}) {
  try {
    const response = await base44.functions.invoke(functionName, payload);
    return response.data;
  } catch (error) {
    const message =
      error?.response?.data?.error || error?.message || 'Não foi possível concluir a operação.';
    const wrapped = new Error(message);
    wrapped.status = error?.response?.status;
    throw wrapped;
  }
}

export const fleetApi = {
  session: () => call('fleetSession'),
  access: {
    list: () => call('fleetAccess', { action: 'list' }),
    users: () => call('fleetAccess', { action: 'users' }),
    save: (data) => call('fleetAccess', { action: 'save', ...data }),
    deactivate: (id) => call('fleetAccess', { action: 'deactivate', id }),
    remove: (id) => call('fleetAccess', { action: 'delete', id }),
    bootstrap: () => call('fleetAccess', { action: 'bootstrap' }),
  },
  vehicles: {
    list: () => call('fleetVehicles', { action: 'list' }),
    save: (data) => call('fleetVehicles', { action: 'save', ...data }),
    deactivate: (id) => call('fleetVehicles', { action: 'deactivate', id }),
    remove: (id) => call('fleetVehicles', { action: 'delete', id }),
  },
  drivers: {
    list: () => call('fleetDrivers', { action: 'list' }),
    users: () => call('fleetDrivers', { action: 'users' }),
    mine: () => call('fleetDrivers', { action: 'mine' }),
    save: (data) => call('fleetDrivers', { action: 'save', ...data }),
    deactivate: (id) => call('fleetDrivers', { action: 'deactivate', id }),
    remove: (id) => call('fleetDrivers', { action: 'delete', id }),
  },
  audit: {
    list: (actionFilter) => call('fleetAudit', actionFilter ? { action: actionFilter } : {}),
  },
  requests: {
    options: () => call('fleetReservations', { action: 'options' }),
    list: () => call('fleetReservations', { action: 'list' }),
    save: (data) => call('fleetReservations', { action: 'save', ...data }),
    decide: (data) => call('fleetReservations', { action: 'decide', ...data }),
    cancel: (data) => call('fleetReservations', { action: 'cancel', ...data }),
    remove: (id) => call('fleetReservations', { action: 'delete', id }),
  },
  trips: {
    board: () => call('fleetTrips', { action: 'board' }),
    list: () => call('fleetTrips', { action: 'list' }),
    trip: (id) => call('fleetTrips', { action: 'trip', id }),
    start: (data) => call('fleetTrips', { action: 'start', ...data }),
    checklist: (data) => call('fleetTrips', { action: 'checklist', ...data }),
    finish: (data) => call('fleetTrips', { action: 'finish', ...data }),
    fuel: (data) => call('fleetTrips', { action: 'fuel', ...data }),
    incident: (data) => call('fleetTrips', { action: 'incident', ...data }),
    incidents: () => call('fleetTrips', { action: 'incidents' }),
    remove: (id) => call('fleetTrips', { action: 'deleteTrip', id }),
    removeIncident: (id) => call('fleetTrips', { action: 'deleteIncident', id }),
  },
};