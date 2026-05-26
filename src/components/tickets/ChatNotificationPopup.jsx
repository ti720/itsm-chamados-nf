import React, { useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useNavigate } from 'react-router-dom';
import { MessageCircle, X, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// Busca o ticket pelo id para exibir o protocolo
function useTicketInfo(ticketId) {
  const [ticket, setTicket] = useState(null);
  useEffect(() => {
    if (!ticketId) return;
    base44.entities.Ticket.list('-created_date', 200).then(all => {
      setTicket(all.find(t => t.id === ticketId) || null);
    });
  }, [ticketId]);
  return ticket;
}

function NotificationItem({ notification, onDismiss }) {
  const navigate = useNavigate();
  const ticket = useTicketInfo(notification.ticket_id);

  const handleClick = () => {
    onDismiss(notification.id);
    navigate(`/chamado/${notification.ticket_id}?tab=chat`);
  };

  return (
    <div className="flex items-start gap-3 bg-white rounded-xl shadow-lg border border-blue-100 p-4 min-w-[300px] max-w-[360px] animate-in slide-in-from-right-5 fade-in">
      <div className="flex-shrink-0 w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center">
        <MessageCircle className="w-5 h-5 text-blue-600" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-foreground leading-tight">Nova mensagem no chat</p>
        {ticket && (
          <p className="text-xs text-muted-foreground mt-0.5">
            Chamado <span className="font-mono font-bold">#{ticket.protocol}</span> · {ticket.user_name}
          </p>
        )}
        <p className="text-xs text-blue-700 mt-1 truncate">{notification.message}</p>
        <p className="text-[10px] text-muted-foreground mt-1">
          {format(new Date(notification.created_at), "HH:mm", { locale: ptBR })}
        </p>
        <Button
          size="sm"
          className="mt-2 h-7 text-xs bg-blue-600 hover:bg-blue-700 text-white gap-1"
          onClick={handleClick}
        >
          Responder <ArrowRight className="w-3 h-3" />
        </Button>
      </div>
      <button
        onClick={() => onDismiss(notification.id)}
        className="flex-shrink-0 text-muted-foreground hover:text-foreground transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export default function ChatNotificationPopup({ user }) {
  const [notifications, setNotifications] = useState([]);
  const seenIds = useRef(new Set());
  const isStaff = user?.role === 'technician' || user?.role === 'manager';

  useEffect(() => {
    if (!isStaff) return;

    // Marca as mensagens existentes como já vistas ao montar
    base44.entities.TicketMessage.filter({ sender_role: 'user' }, '-created_date', 50).then(msgs => {
      msgs.forEach(m => seenIds.current.add(m.id));
    });

    const unsubscribe = base44.entities.TicketMessage.subscribe((event) => {
      if (event.type !== 'create') return;
      const msg = event.data;
      if (msg.sender_role !== 'user') return; // só notifica msg de usuário
      if (seenIds.current.has(event.id)) return;
      seenIds.current.add(event.id);

      const notification = {
        id: event.id,
        ticket_id: msg.ticket_id,
        message: msg.message || '📷 Imagem enviada',
        created_at: msg.created_date || new Date().toISOString(),
      };

      setNotifications(prev => [notification, ...prev].slice(0, 5));

      // Auto-dismiss após 12s
      setTimeout(() => {
        setNotifications(prev => prev.filter(n => n.id !== notification.id));
      }, 12000);
    });

    return () => unsubscribe();
  }, [isStaff]);

  const dismiss = (id) => setNotifications(prev => prev.filter(n => n.id !== id));

  if (!isStaff || notifications.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-4 z-[200] flex flex-col gap-2 items-end">
      {notifications.map(n => (
        <NotificationItem key={n.id} notification={n} onDismiss={dismiss} />
      ))}
    </div>
  );
}