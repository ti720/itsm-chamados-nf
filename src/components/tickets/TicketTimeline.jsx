import React from 'react';
import { formatManausDateTime, formatManausDayMonthTime, parseStoredTimestamp } from '@/lib/timeService';
import { cn } from '@/lib/utils';
import ImageViewer from './ImageViewer';
import AudioPlayer, { isAudioUrl } from './AudioPlayer';
import {
  MessageCircle, Wrench, Settings, CheckCircle2, XCircle,
  RotateCcw, UserCheck, AlertTriangle, Info
} from 'lucide-react';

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

export default function TicketTimeline({ messages, currentUserEmail }) {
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
          <div key={msg.id} className={cn('flex gap-3 px-2 py-2', isMe ? 'flex-row-reverse' : 'flex-row')}>
            {/* Avatar */}
            <div className="flex flex-col items-center flex-shrink-0">
              <div className={cn('w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold', cfg.avatar)}>
                {msg.sender_name?.charAt(0)?.toUpperCase() || '?'}
              </div>
            </div>

            {/* Bubble */}
            <div className={cn('max-w-[75%] flex flex-col', isMe ? 'items-end' : 'items-start')}>
              <div className={cn('rounded-2xl px-4 py-2.5 border text-sm', isMe ? 'bg-primary text-primary-foreground border-primary rounded-tr-sm' : cn(cfg.bg, 'rounded-tl-sm'))}>
                {!isMe && (
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="text-xs font-semibold opacity-80">{msg.sender_name}</span>
                    <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full font-medium', {
                      'bg-green-200 text-green-800': msg.sender_role === 'technician',
                      'bg-purple-200 text-purple-800': msg.sender_role === 'manager',
                      'bg-blue-200 text-blue-800': msg.sender_role === 'user',
                    })}>
                      {cfg.label}
                    </span>
                  </div>
                )}
                {msg.attachment_url && (isAudioUrl(msg.attachment_url) || (msg.message && msg.message.includes('🎙️'))) ? (
                  <>
                    <AudioPlayer url={msg.attachment_url} />
                    {(() => {
                      const parts = (msg.message || '').split('\n');
                      const transIdx = parts.findIndex((p) => p.includes('Transcrição'));
                      if (transIdx === -1) return null;
                      const transcription = parts.slice(transIdx + 1).join('\n').trim().replace(/^[""]|[""]$/g, '');
                      if (!transcription) return null;
                      return (
                        <p className="leading-relaxed whitespace-pre-wrap text-xs mt-1.5 opacity-90">
                          <span className="font-medium">📝 Transcrição:</span> {transcription}
                        </p>
                      );
                    })()}
                  </>
                ) : (
                  <>
                    <p className="leading-relaxed whitespace-pre-wrap">{msg.message}</p>
                    {msg.attachment_url && (
                      <div className="mt-2">
                        <ImageViewer url={msg.attachment_url} alt="Imagem" thumbClass="max-w-[200px] h-36" />
                      </div>
                    )}
                  </>
                )}
              </div>
              <p className={cn('text-[10px] mt-1 text-muted-foreground', isMe && 'text-right')}>
                {formatManausDayMonthTime(msg.created_date)}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}