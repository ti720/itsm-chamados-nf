import React from 'react';
import { formatManausDateTime, parseStoredTimestamp } from '@/lib/timeService';
import { MessageCircle, Wrench, Settings, CheckCircle2, XCircle, RotateCcw, UserCheck, AlertTriangle, Info } from 'lucide-react';
import TimelineMessageItem from './TimelineMessageItem';

const roleConfig = {
  user: {
    label: 'Usuário',
    bg: 'bg-blue-50 border-blue-200',
    avatar: 'bg-blue-500',
    icon: MessageCircle,
  },
  technician: {
    label: 'Técnico',
    bg: 'bg-green-50 border-green-200',
    avatar: 'bg-green-600',
    icon: Wrench,
  },
  manager: {
    label: 'Gestor',
    bg: 'bg-purple-50 border-purple-200',
    avatar: 'bg-purple-600',
    icon: UserCheck,
  },
  system: {
    label: 'Sistema',
    bg: 'bg-gray-50 border-gray-200',
    avatar: 'bg-gray-400',
    icon: Settings,
  },
};

function getSystemIcon(message) {
  if (message.includes('ENCERRADO') || message.includes('encerrado')) return XCircle;
  if (message.includes('REABERTO') || message.includes('reaberto')) return RotateCcw;
  if (message.includes('resolvido') || message.includes('Resolvido')) return CheckCircle2;
  if (message.includes('assumiu') || message.includes('encaminhado')) return Wrench;
  if (message.includes('⚠️') || message.includes('crítico')) return AlertTriangle;
  return Info;
}

export default function TicketTimeline({ messages, currentUserEmail, ticketId, canModerate = false }) {
  const sorted = [...(messages || [])].sort(
    (a, b) => (parseStoredTimestamp(a.created_date)?.getTime() || 0) - (parseStoredTimestamp(b.created_date)?.getTime() || 0)
  );

  if (sorted.length === 0) {
    return (
      <div className="text-center py-10 text-muted-foreground text-sm">
        Nenhuma mensagem ou evento registrado.
      </div>
    );
  }

  return (
    <div className="space-y-1 py-2">
      {sorted.map((msg, idx) => {
        const isSystem = msg.sender_role === 'system';
        const isMe = msg.sender_email === currentUserEmail;
        const cfg = roleConfig[msg.sender_role] || roleConfig.system;

        if (isSystem) {
          const SysIcon = getSystemIcon(msg.message);
          return (
            <div key={msg.id} className="flex items-start gap-3 px-2 py-2">
              <div className="flex flex-col items-center mt-1">
                <div className="w-7 h-7 rounded-full bg-gray-100 border flex items-center justify-center flex-shrink-0">
                  <SysIcon className="w-3.5 h-3.5 text-gray-500" />
                </div>
                {idx < sorted.length - 1 && <div className="w-px h-4 bg-gray-200 mt-1" />}
              </div>
              <div className="flex-1 pt-0.5">
                <p className="text-xs text-muted-foreground italic">{msg.message}</p>
                <p className="text-[10px] text-muted-foreground/60 mt-0.5">
                  {formatManausDateTime(msg.created_date)}
                </p>
              </div>
            </div>
          );
        }

        return (
          <TimelineMessageItem
            key={msg.id}
            msg={msg}
            isMe={isMe}
            cfg={cfg}
            canModerate={canModerate}
            ticketId={ticketId}
          />
        );
      })}
    </div>
  );
}