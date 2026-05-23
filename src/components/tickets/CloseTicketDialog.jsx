import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Star, XCircle, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Two-step dialog:
 * Step 1: Confirm + optional reason
 * Step 2: Rating (1-5 stars) + optional comment
 */
export default function CloseTicketDialog({ open, onOpenChange, onConfirm, loading }) {
  const [step, setStep] = useState(1);
  const [reason, setReason] = useState('');
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState('');

  const reset = () => {
    setStep(1);
    setReason('');
    setRating(0);
    setHovered(0);
    setComment('');
  };

  const handleClose = (val) => {
    if (!val) reset();
    onOpenChange(val);
  };

  const handleConfirm = () => {
    if (step === 1) {
      setStep(2);
    } else {
      onConfirm({ reason, rating, comment });
      reset();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        {step === 1 ? (
          <>
            <DialogHeader>
              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-red-600" />
                </div>
                <DialogTitle className="text-base">Finalizar Chamado</DialogTitle>
              </div>
            </DialogHeader>
            <p className="text-sm text-muted-foreground -mt-1">
              Deseja realmente finalizar este chamado? Essa ação encerrará o atendimento e o chat será desativado.
            </p>
            <div className="space-y-2 mt-2">
              <label className="text-xs font-medium text-muted-foreground">Motivo do encerramento (opcional)</label>
              <Textarea
                placeholder="Descreva o motivo do encerramento..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                className="resize-none text-sm"
              />
            </div>
            <DialogFooter className="gap-2 mt-2">
              <Button variant="outline" size="sm" onClick={() => handleClose(false)}>Cancelar</Button>
              <Button
                size="sm"
                className="bg-red-600 hover:bg-red-700 text-white"
                onClick={handleConfirm}
              >
                <XCircle className="w-4 h-4 mr-1.5" />
                Finalizar Chamado
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-full bg-yellow-100 flex items-center justify-center">
                  <Star className="w-5 h-5 text-yellow-500" />
                </div>
                <DialogTitle className="text-base">Avaliar Atendimento</DialogTitle>
              </div>
            </DialogHeader>
            <p className="text-sm text-muted-foreground -mt-1">
              Como você avalia o suporte recebido? (opcional)
            </p>
            <div className="flex justify-center gap-2 py-3">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  onMouseEnter={() => setHovered(s)}
                  onMouseLeave={() => setHovered(0)}
                  onClick={() => setRating(s)}
                  className="focus:outline-none"
                >
                  <Star
                    className={cn(
                      'w-9 h-9 transition-colors',
                      s <= (hovered || rating)
                        ? 'fill-yellow-400 text-yellow-400'
                        : 'text-gray-300'
                    )}
                  />
                </button>
              ))}
            </div>
            {rating > 0 && (
              <p className="text-center text-xs font-medium text-muted-foreground -mt-1 mb-2">
                {['', 'Muito ruim', 'Ruim', 'Regular', 'Bom', 'Excelente'][rating]}
              </p>
            )}
            <Textarea
              placeholder="Comentário adicional (opcional)..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              className="resize-none text-sm"
            />
            <DialogFooter className="gap-2 mt-2">
              <Button variant="outline" size="sm" onClick={() => onConfirm({ reason, rating: 0, comment: '' })} disabled={loading}>
                Pular avaliação
              </Button>
              <Button
                size="sm"
                className="bg-red-600 hover:bg-red-700 text-white"
                onClick={handleConfirm}
                disabled={loading}
              >
                {loading ? 'Finalizando...' : 'Confirmar e Finalizar'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}