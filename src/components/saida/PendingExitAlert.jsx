import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { BellRing } from 'lucide-react';

// Alerta piscante exibido na Tela Principal enquanto existir algum Pedido de
// Saída aguardando autorização. Some automaticamente quando o pedido é
// aprovado ou recusado (consulta com refresh periódico).
export default function PendingExitAlert({ user }) {
  const role = user?.role || 'user';

  const { data } = useQuery({
    queryKey: ['pedido-saida-pending', role, user?.email],
    queryFn: async () =>
      base44.entities.PedidoSaida.filter(
        { status: 'aguardando_autorizacao' },
        { sort: '-created_date', limit: 1 }
      ),
    refetchInterval: 8000,
    refetchOnWindowFocus: true,
  });

  const item = data?.items?.[0];
  if (!item) return null;

  // Gestor vai direto à validação; demais papéis acompanham na listagem.
  const to = role === 'manager' ? `/validar-saida/${item.id}` : '/pedido-saida';

  return (
    <div className="px-4 lg:px-8 pt-4 max-w-6xl mx-auto">
      <Link to={to} className="block">
        <div className="rounded-xl bg-amber-500 border border-amber-400 text-white px-4 py-3 flex items-center gap-3 animate-pulse shadow-lg">
          <BellRing className="w-5 h-5 flex-shrink-0" />
          <div className="text-sm font-semibold">
            Pedido de Saída aguardando autorização — {item.collaborator_name} (#{item.protocol}).
            Toque para {role === 'manager' ? 'validar agora' : 'acompanhar'}.
          </div>
        </div>
      </Link>
    </div>
  );
}