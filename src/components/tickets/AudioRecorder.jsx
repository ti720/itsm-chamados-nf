import React, { useState, useRef, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Mic, Square, Trash2, Send, Loader2, Play, Pause, X } from 'lucide-react';
import { cn } from '@/lib/utils';

function formatTime(sec) {
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function pickMime() {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
    'audio/mpeg',
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported?.(c)) return c;
  }
  return '';
}

export default function AudioRecorder({ ticketId, user, ticketOwnerEmail, onMessageSent }) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [audioUrl, setAudioUrl] = useState(null);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioMime, setAudioMime] = useState('');
  const [playing, setPlaying] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const audioRef = useRef(null);

  const queryClient = useQueryClient();

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    if (audioUrl) URL.revokeObjectURL(audioUrl);
  }, []);

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = pickMime();
      const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      mediaRecorderRef.current = mr;
      chunksRef.current = [];

      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const type = mr.mimeType || mime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type });
        const url = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setAudioUrl(url);
        setAudioMime(type);
        setRecording(false);
        if (timerRef.current) clearInterval(timerRef.current);
        streamRef.current?.getTracks().forEach((t) => t.stop());
      };

      setRecording(true);
      setElapsed(0);
      mr.start();
      timerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);
    } catch (err) {
      console.error('Erro ao acessar microfone:', err);
      setError('Não foi possível acessar o microfone. Verifique as permissões do navegador.');
      setRecording(false);
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
  };

  const cancelRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
    }
    if (timerRef.current) clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    chunksRef.current = [];
    setRecording(false);
    setElapsed(0);
  };

  const discardAudio = () => {
    if (audioRef.current) audioRef.current.pause();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setAudioBlob(null);
    setAudioMime('');
    setPlaying(false);
    setElapsed(0);
  };

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (audioRef.current.paused) {
      audioRef.current.play();
      setPlaying(true);
    } else {
      audioRef.current.pause();
      setPlaying(false);
    }
  };

  const extFromMime = (mime) => {
    if (mime.includes('webm')) return 'webm';
    if (mime.includes('ogg')) return 'ogg';
    if (mime.includes('mp4')) return 'm4a';
    if (mime.includes('mpeg')) return 'mp3';
    return 'webm';
  };

  const sendAudio = async () => {
    if (!audioBlob) return;
    setSending(true);
    try {
      const ext = extFromMime(audioMime);
      const file = new File([audioBlob], `audio_${Date.now()}.${ext}`, { type: audioMime || 'audio/webm' });
      const { file_url } = await base44.integrations.Core.UploadFile({ file });

      // Speech-to-Text (falha não impede o envio do áudio)
      let transcription = '';
      try {
        transcription = await base44.integrations.Core.TranscribeAudio({ audio_url: file_url });
        if (typeof transcription !== 'string') transcription = transcription?.text || '';
      } catch (tErr) {
        console.warn('Transcrição falhou:', tErr);
      }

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
      discardAudio();
      onMessageSent?.();
    } catch (err) {
      console.error('Erro ao enviar áudio:', err);
      alert('Não foi possível enviar o áudio. Tente novamente.');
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
        <Button
          size="sm"
          variant="ghost"
          className="text-red-600 hover:bg-red-100 h-8 px-2"
          onClick={cancelRecording}
          title="Cancelar"
        >
          <X className="w-4 h-4" />
        </Button>
        <Button
          size="sm"
          variant="default"
          className="bg-red-600 hover:bg-red-700 h-8 px-3"
          onClick={stopRecording}
          title="Parar gravação"
        >
          <Square className="w-3.5 h-3.5 mr-1" />
          Parar
        </Button>
      </div>
    );
  }

  // Estado: preview do áudio gravado
  if (audioUrl) {
    return (
      <div className="w-full flex flex-col gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg">
        <div className="flex items-center gap-2">
          <Button
            size="icon"
            variant="outline"
            className="h-8 w-8 rounded-full border-amber-300 text-amber-700 hover:bg-amber-100"
            onClick={togglePlay}
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </Button>
          <div className="flex-1">
            <audio
              ref={audioRef}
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
        {error && <p className="text-xs text-red-600">{error}</p>}
        <div className="flex items-center gap-2 justify-end">
          <Button
            size="sm"
            variant="ghost"
            className="text-red-600 hover:bg-red-50 h-8"
            onClick={discardAudio}
            disabled={sending}
          >
            <Trash2 className="w-3.5 h-3.5 mr-1" />
            Excluir
          </Button>
          <Button
            size="sm"
            className="bg-primary hover:bg-primary/90 h-8"
            onClick={sendAudio}
            disabled={sending}
          >
            {sending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                Enviando…
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5 mr-1" />
                Enviar áudio
              </>
            )}
          </Button>
        </div>
      </div>
    );
  }

  // Estado: botão de microfone
  return (
    <button
      type="button"
      onClick={startRecording}
      title="Gravar áudio"
      disabled={sending}
      className={cn(
        'flex-shrink-0 w-10 h-10 rounded-lg border flex items-center justify-center cursor-pointer hover:bg-muted transition-colors',
        error && 'border-red-200'
      )}
    >
      <Mic className="w-4 h-4 text-muted-foreground" />
    </button>
  );
}