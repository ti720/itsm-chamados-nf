import React from 'react';
import { useOutletContext } from 'react-router-dom';
import UserHome from './UserHome';
import StaffHome from './StaffHome';
import PedidoSaida from './PedidoSaida';
import PendingExitAlert from '@/components/saida/PendingExitAlert';
import FleetQuickAccess from '@/components/fleet/FleetQuickAccess';

export default function Home() {
  const { user } = useOutletContext();
  const role = user?.role || 'user';

  const content = (user?.acesso_somente_saida || role === 'portaria')
    ? <PedidoSaida />
    : role === 'user'
      ? <UserHome user={user} />
      : <StaffHome user={user} />;

  return (
    <>
      <PendingExitAlert user={user} />
      <FleetQuickAccess />
      {content}
    </>
  );
}