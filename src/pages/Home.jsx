import React from 'react';
import { useOutletContext } from 'react-router-dom';
import UserHome from './UserHome';
import StaffHome from './StaffHome';
import PedidoSaida from './PedidoSaida';

export default function Home() {
  const { user } = useOutletContext();
  const role = user?.role || 'user';

  if (role === 'portaria') {
    return <PedidoSaida />;
  }

  if (role === 'user') {
    return <UserHome user={user} />;
  }

  return <StaffHome user={user} />;
}