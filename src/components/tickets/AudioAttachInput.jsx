import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Mic, Square, Trash2, Loader2, Play, Pause, X, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMediaRecorder, formatTime, uploadAndTranscribe } from '@/hooks/useMediaRecorder';

export default function AudioAttachInput({ onAttached }) {
  const [playing, setPlaying] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const { recording, elapsed, audioUrl, audioBlob, audioMime, error, start, stop, cancel, discard } = useMediaRecorder();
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

  const attachAudio = async () => {
    if (!audioBlob) return;
    setAttaching(true);
    try {
      const { file_url, transcription } = await uploadAndTranscribe(audioBlob, audioMime);
      onAttached?.(file_url, transcription?.trim() || '');
      discard();
      toast({
        title: 'Áudio anexado',
        description: transcription?.trim()
          ? 'Transcrição gerada e incluída no chamado.'
          : 'Áudio anexado. A transcrição será incluída se disponível.',
      });
    } catch (err) {
      console.error('Erro ao anexar áudio:', err);
      toast({ title: 'Erro ao anexar áudio', description: 'Tente novamente.', variant: 'destructive' });
    } finally {
      setAttaching(false);
    }
  };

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

  if (audioUrl) {
    return (
      <div className="w-full flex flex-col gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg">
        <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" className="h-8 w-8 rounded-full border-amber-300 text-amber-700 hover:bg-amber-100" onClick={togglePlay}>
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </Button>
          <div className="flex-1">
            <audio src={audioUrl} controls className="w-full h-8" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
          </div>
          <span className="text-xs text-amber-700 font-medium">{formatTime(elapsed)}</span>
        </div>
        <div className="flex items-center gap-2 justify-end">
          <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50 h-8" onClick={discard} disabled={attaching}>
            <Trash2 className="w-3.5 h-3.5 mr-1" /> Excluir
          </Button>
          <Button size="sm" className="bg-primary hover:bg-primary/90 h-8" onClick={attachAudio} disabled={attaching}>
            {attaching ? (<><Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> Anexando…</>) : (<><Plus className="w-3.5 h-3.5 mr-1" /> Anexar áudio</>)}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      {error && <div className="w-full text-xs text-red-600 px-1">{error}</div>}
      <button
        type="button"
        onClick={handleStart}
        title="Gravar áudio"
        className={cn(
          'flex items-center gap-2 px-4 py-3 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary/50 hover:bg-muted/50 transition-all',
          error && 'border-red-200'
        )}
      >
        <Mic className="w-5 h-5 text-muted-foreground flex-shrink-0" />
        <span className="text-sm text-muted-foreground">🎤 Gravar áudio</span>
      </button>
    </>
  );
}