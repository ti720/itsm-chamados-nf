import React, { useEffect, useRef, useState } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';

// Captura uma foto diretamente pela câmera do dispositivo (webcam no desktop
// ou câmera frontal no celular) usando a API getUserMedia.
export default function CameraCapture({ onCapture }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setStreaming(false);
  };

  const startCamera = async () => {
    setOpen(true);
    setError('');
    setStreaming(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().then(() => setStreaming(true)).catch(() => setStreaming(true));
        }
      });
    } catch {
      setError('Não foi possível acessar a câmera. Verifique as permissões do navegador.');
      toast({ title: 'Câmera indisponível', description: 'Permita o acesso à câmera ou use anexar foto.', variant: 'destructive' });
    }
  };

  const handleClose = () => {
    stopCamera();
    setOpen(false);
  };

  const snap = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], `foto-${Date.now()}.jpg`, { type: 'image/jpeg' });
      onCapture(file);
      handleClose();
    }, 'image/jpeg', 0.9);
  };

  useEffect(() => () => stopCamera(), []);

  return (
    <>
      <Button type="button" variant="outline" className="gap-2" onClick={startCamera}>
        <Camera className="w-5 h-5" /> Capturar foto
      </Button>
      <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Capturar foto</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : (
              <div className="relative w-full aspect-[4/3] bg-black rounded-lg overflow-hidden">
                <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
                {!streaming && (
                  <div className="absolute inset-0 flex items-center justify-center text-white/80 text-sm">
                    <Loader2 className="w-5 h-5 animate-spin mr-2" /> Iniciando câmera...
                  </div>
                )}
              </div>
            )}
            <div className="flex justify-between gap-2">
              <Button type="button" variant="ghost" onClick={handleClose}>Cancelar</Button>
              <Button type="button" disabled={!streaming} onClick={snap} className="gap-2">
                <Camera className="w-4 h-4" /> Capturar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}