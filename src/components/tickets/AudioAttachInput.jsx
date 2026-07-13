import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Mic, Square, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMediaRecorder, formatTime, uploadAndTranscribe } from '@/hooks/useMediaRecorder';

export default function AudioAttachInput({ onAttached }) {
  const [attaching, setAttaching] = useState(false);
  const { recording, elapsed, audioUrl, audioBlob, audioMime, error, start, stop, cancel, discard } = useMediaRecorder();
  const { toast } = useToast();
  const onAttachedRef = useRef(onAttached);
  onAttachedRef.current = onAttached;

  const handleStart = async () => {
    const res = await start();
    if (!res.ok) {
      toast({ title: 'Microfone indisponível', description: res.error, variant: 'destructive' });
    }
  };

  // Auto-anexa (upload + transcrição) assim que a gravação para — sem botão extra
  useEffect(() => {
    if (!audioUrl || !audioBlob) return;
    let cancelled = false;
    (async () => {
      setAttaching(true);
      try {
        const { file_url, transcription } = await uploadAndTranscribe(audioBlob, audioMime);
        if (cancelled) return;
        onAttachedRef.current?.(file_url, transcription?.trim() || '');
        discard();
        toast({
          title: 'Áudio anexado',
          description: transcription?.trim()
            ? 'Transcrição gerada e incluída no chamado.'
            : 'Áudio anexado. A transcrição será incluída se disponível.',
        });
      } catch (err) {
        console.error('Erro ao anexar áudio:', err);
        if (!cancelled) {
          toast({ title: 'Erro ao anexar áudio', description: 'Tente gravar novamente.', variant: 'destructive' });
          discard();
        }
      } finally {
        if (!cancelled) setAttaching(false);
      }
    })();
    return () => { cancelled = true; };
  }, [audioUrl]);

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
        <Button size="sm" className="bg-red-600 hover:bg-red-700 h-8 px-3" onClick={stop} title="Parar e anexar">
          <Square className="w-3.5 h-3.5 mr-1" /> Parar e Anexar
        </Button>
      </div>
    );
  }

  if (attaching) {
    return (
      <div className="w-full flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg">
        <Loader2 className="w-4 h-4 animate-spin text-amber-600 flex-shrink-0" />
        <span className="text-sm text-amber-700">Processando áudio (upload + transcrição)…</span>
      </div>
    );
  }

  return (
    <>
      {error && <div className="w-full text-xs text-red-600 px-1 mb-1">{error}</div>}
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