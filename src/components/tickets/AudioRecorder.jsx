import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Mic, Square, Trash2, Send, Loader2, Play, Pause, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMediaRecorder, formatTime, uploadAndTranscribe } from '@/hooks/useMediaRecorder';

export default function AudioRecorder({ ticketId, user, ticketOwnerEmail, onMessageSent }) {
  const [playing, setPlaying] = useState(false);
  const [sending, setSending] = useState(false);
  const { recording, elapsed, audioUrl, audioBlob, audioMime, error, start, stop, cancel, discard } = useMediaRecorder();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleStart = async () => {
    const res = await start();
    if (!res.ok) {
      toast({ title: 'Microfone indisponível', description: res.error, variant: 'destructive' });
    }
  };

  const togglePlay = (e) => {
    const audio = e.currentTarget.parentElement.querySelector('audio');
    if (!audio) return;
    if (audio.paused) { audio.play(); setPlaying(true); } else { audio.pause(); setPlaying(false); }
  };

  const sendAudio = async () => {
    if (!audioBlob) return;
    setSending(true);
    try {
      const { file_url, transcription } = await uploadAndTranscribe(audioBlob, audioMime);
      let message = '🎙️ Mensagem de áudio';
      if (transcription && transcription.trim()) {
        message += `\n\n📝 Transcrição automática:\n"${transcription.trim()}"`;
      }
      await base44.entities.TicketMessage.create({
        ticket_id: ticketId,
        ticket_owner_email: ticketOwnerEmail || user?.email,
        sender_name: user?.full_name,
        sender_email: user?.email,
        sender_role: user?.role || 'user',
        message,
        attachment_url: file_url,
      });
      queryClient.invalidateQueries({ queryKey: ['ticket-messages', ticketId] });
      queryClient.invalidateQueries({ queryKey: ['ticket-messages-all', ticketId] });
      discard();
      onMessageSent?.();
    } catch (err) {
      console.error('Erro ao enviar áudio:', err);
      toast({ title: 'Erro ao enviar áudio', description: 'Tente novamente.', variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  // Estado: gravando
  if (recording) {
    return (
      <div className="w-full flex items-center gap-2 px-3 py-2 bg-red-50 border border-red-200 rounded-lg">
        <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
        <span className="text-sm font-mono font-semibold text-red-700">{formatTime(elapsed)}</span>
        <span className="text-xs text-red-600/80">Gravando…</span>
        <div className="flex-1" />
        <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-100 h-8 px-2" onClick={cancel} title="Cancelar">
          <X className="w-4 h-4" />
        </Button>
        <Button size="sm" className="bg-red-600 hover:bg-red-700 h-8 px-3" onClick={stop} title="Parar gravação">
          <Square className="w-3.5 h-3.5 mr-1" /> Parar
        </Button>
      </div>
    );
  }

  // Estado: preview do áudio gravado
  if (audioUrl) {
    return (
      <div className="w-full flex flex-col gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg">
        <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" className="h-8 w-8 rounded-full border-amber-300 text-amber-700 hover:bg-amber-100" onClick={togglePlay}>
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </Button>
          <div className="flex-1">
            <audio
              src={audioUrl}
              controls
              className="w-full h-8"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
            />
          </div>
          <span className="text-xs text-amber-700 font-medium">{formatTime(elapsed)}</span>
        </div>
        <div className="flex items-center gap-2 justify-end">
          <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50 h-8" onClick={discard} disabled={sending}>
            <Trash2 className="w-3.5 h-3.5 mr-1" /> Excluir
          </Button>
          <Button size="sm" className="bg-primary hover:bg-primary/90 h-8" onClick={sendAudio} disabled={sending}>
            {sending ? (<><Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> Enviando…</>) : (<><Send className="w-3.5 h-3.5 mr-1" /> Enviar áudio</>)}
          </Button>
        </div>
      </div>
    );
  }

  // Estado: botão de microfone (+ erro inline se houver)
  return (
    <>
      {error && (
        <div className="w-full text-xs text-red-600 px-1">{error}</div>
      )}
      <button
        type="button"
        onClick={handleStart}
        title="Gravar áudio"
        className={cn(
          'flex-shrink-0 w-10 h-10 rounded-lg border flex items-center justify-center cursor-pointer hover:bg-muted transition-colors',
          error && 'border-red-200'
        )}
      >
        <Mic className="w-4 h-4 text-muted-foreground" />
      </button>
    </>
  );
}