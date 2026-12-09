import React from 'react';
import { useOutletContext } from 'react-router-dom';
import UserHome from './UserHome';
import StaffHome from './StaffHome';
import PedidoSaida from './PedidoSaida';
import PendingExitAlert from '@/components/saida/PendingExitAlert';
import FleetQuickAccess from '@/components/fleet/FleetQuickAccess';
import useTicketRealtime from '@/hooks/useTicketRealtime';

export default function Home() {
  const { user } = useOutletContext();
  const role = user?.role || 'user';
  useTicketRealtime();

  const isExitOnly = user?.acesso_somente_saida || role === 'portaria';

  const content = isExitOnly
    ? <PedidoSaida />
    : role === 'user'
      ? <UserHome user={user} />
      : <StaffHome user={user} />;

  return (
    <>
      <PendingExitAlert user={user} />
      {isExitOnly && (
        <div className="p-4 max-w-lg mx-auto">
          <div className="flex flex-col gap-3">
            <FleetQuickAccess />
          </div>
        </div>
      )}
      {content}
    </>
  );
}