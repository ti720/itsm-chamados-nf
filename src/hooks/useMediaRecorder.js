import { useState, useRef, useEffect } from 'react';
import { base44 } from '@/api/base44Client';

export function formatTime(sec) {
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

export function extFromMime(mime) {
  if (!mime) return 'webm';
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('ogg')) return 'ogg';
  if (mime.includes('mp4')) return 'm4a';
  if (mime.includes('mpeg')) return 'mp3';
  return 'webm';
}

export function useMediaRecorder() {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [audioUrl, setAudioUrl] = useState(null);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioMime, setAudioMime] = useState('');
  const [error, setError] = useState(null);

  const mrRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => () => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const start = async () => {
    setError(null);
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      const msg = 'Seu navegador não suporta gravação de áudio neste contexto.';
      setError(msg);
      return { ok: false, error: msg };
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = pickMime();
      const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      mrRef.current = mr;
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const type = mr.mimeType || mime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type });
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        setAudioMime(type);
        setRecording(false);
        if (timerRef.current) clearInterval(timerRef.current);
        streamRef.current?.getTracks().forEach((t) => t.stop());
      };
      setRecording(true);
      setElapsed(0);
      mr.start();
      timerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);
      return { ok: true };
    } catch (err) {
      let msg = 'Não foi possível acessar o microfone.';
      if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') {
        msg = 'Permissão de microfone negada ou bloqueada. Autorize o acesso e tente novamente. No preview integrado, pode ser necessário abrir o app em tela cheia.';
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        msg = 'Nenhum microfone encontrado no dispositivo.';
      }
      setError(msg);
      setRecording(false);
      return { ok: false, error: msg };
    }
  };

  const stop = () => {
    if (mrRef.current && mrRef.current.state !== 'inactive') mrRef.current.stop();
  };

  const cancel = () => {
    if (mrRef.current && mrRef.current.state !== 'inactive') {
      mrRef.current.onstop = null;
      mrRef.current.stop();
    }
    if (timerRef.current) clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    chunksRef.current = [];
    setRecording(false);
    setElapsed(0);
  };

  const discard = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setAudioBlob(null);
    setAudioMime('');
    setElapsed(0);
  };

  return { recording, elapsed, audioUrl, audioBlob, audioMime, error, start, stop, cancel, discard };
}

export async function uploadAndTranscribe(blob, mime) {
  const ext = extFromMime(mime);
  const file = new File([blob], `audio_${Date.now()}.${ext}`, { type: mime || 'audio/webm' });
  const { file_url } = await base44.integrations.Core.UploadFile({ file });
  let transcription = '';
  try {
    const result = await base44.integrations.Core.TranscribeAudio({ audio_url: file_url });
    transcription = typeof result === 'string' ? result : (result?.text || result?.transcription || result?.output || '');
  } catch (e) {
    console.warn('Transcrição falhou:', e);
  }
  return { file_url, transcription };
}