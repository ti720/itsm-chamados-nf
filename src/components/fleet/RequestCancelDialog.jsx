import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fleetApi } from '@/lib/fleetApi';

export default function RequestCancelDialog({ open, onOpenChange, request, onDone }) {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setReason('');
    setError('');
  }, [open, request]);

  const confirm = async () => {
    setSaving(true);
    setError('');
    try {
      await fleetApi.requests.cancel({ id: request.id, reason });
      onDone('Solicitação cancelada.');
      onOpenChange(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!request) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Cancelar solicitação</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {request.protocol} · {request.vehicle_plate} · {request.destination}
          {request.status === 'aprovada' ? ' — a reserva aprovada também será cancelada.' : ''}
        </p>
        <div className="space-y-1.5">
          <Label htmlFor="cancel_reason">Motivo (opcional)</Label>
          <Textarea id="cancel_reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Voltar</Button>
          <Button type="button" variant="destructive" onClick={confirm} disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Confirmar cancelamento
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}