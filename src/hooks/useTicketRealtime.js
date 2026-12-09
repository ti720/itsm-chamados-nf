import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

// Atualiza automaticamente listas e contadores quando um chamado é aberto ou alterado.
export default function useTicketRealtime() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const unsubscribe = base44.entities.Ticket.subscribe(() => {
      queryClient.invalidateQueries({
        predicate: (query) => JSON.stringify(query.queryKey).toLowerCase().includes('ticket'),
      });
    });
    return unsubscribe;
  }, [queryClient]);
}