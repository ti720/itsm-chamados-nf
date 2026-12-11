import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Pencil, Trash2, Check, X } from 'lucide-react';
import { formatManausDayMonthTime } from '@/lib/timeService';
import { cn } from '@/lib/utils';
import ImageViewer from './ImageViewer';
import AudioPlayer, { isAudioUrl } from './AudioPlayer';

export default function TimelineMessageItem({ msg, isMe, cfg, canModerate, ticketId }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(msg.message || '');
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const canEdit = !msg.attachment_url && (canModerate || (isMe && !msg.edited));
  const canDelete = canModerate;

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['ticket-messages-all', ticketId] });
    queryClient.invalidateQueries({ queryKey: ['ticket-messages', ticketId] });
  };

  const handleSave = async () => {
    if (!draft.trim() || draft.trim() === msg.message) {
      setEditing(false);
      setDraft(msg.message || '');
      return;
    }
    setSaving(true);
    await base44.entities.TicketMessage.update(msg.id, { message: draft.trim(), edited: true });
    setSaving(false);
    setEditing(false);
    refresh();
  };

  const handleDelete = async () => {
    await base44.entities.TicketMessage.delete(msg.id);
    setConfirmOpen(false);
    refresh();
  };

  return (
    <div className={cn('flex gap-3 px-2 py-2', isMe ? 'flex-row-reverse' : 'flex-row')}>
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

          {editing ? (
            <div className="space-y-2 min-w-[220px]">
              <Textarea
                value={draft}
                onChange={e => setDraft(e.target.value)}
                className="bg-white text-foreground text-sm min-h-[70px]"
                autoFocus
              />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => { setEditing(false); setDraft(msg.message || ''); }}>
                  <X className="w-3.5 h-3.5 mr-1" /> Cancelar
                </Button>
                <Button size="sm" className="h-7 px-2" onClick={handleSave} disabled={saving || !draft.trim()}>
                  <Check className="w-3.5 h-3.5 mr-1" /> Salvar
                </Button>
              </div>
            </div>
          ) : msg.attachment_url && (isAudioUrl(msg.attachment_url) || (msg.message && msg.message.includes('🎙️'))) ? (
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

        <div className={cn('flex items-center gap-1.5 mt-1', isMe && 'flex-row-reverse')}>
          <p className="text-[10px] text-muted-foreground">
            {formatManausDayMonthTime(msg.created_date)}
            {msg.edited && <span className="text-muted-foreground/60"> · editada</span>}
          </p>
          {!editing && canEdit && (
            <button
              type="button"
              onClick={() => { setDraft(msg.message || ''); setEditing(true); }}
              className="text-muted-foreground/60 hover:text-primary transition-colors"
              title="Editar mensagem"
            >
              <Pencil className="w-3 h-3" />
            </button>
          )}
          {!editing && canDelete && (
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="text-muted-foreground/60 hover:text-destructive transition-colors"
              title="Excluir mensagem"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir mensagem</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação é irreversível. A mensagem será removida da conversa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}