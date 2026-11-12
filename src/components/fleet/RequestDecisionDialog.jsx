import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fleetApi } from '@/lib/fleetApi';
import { formatPeriod } from '@/lib/fleetUtils';

export default function RequestDecisionDialog({ open, onOpenChange, request, onDone }) {
  const [justification, setJustification] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setJustification('');
    setBusy('');
    setError('');
  }, [open, request]);

  const decide = async (decision) => {
    setBusy(decision);
    setError('');
    try {
      const result = await fleetApi.requests.decide({ id: request.id, decision, justification });
      const driverName = result?.reservation?.driver_name;
      onDone(
        decision === 'aprovar'
          ? driverName
            ? `Solicitação aprovada e encaminhada ao motorista ${driverName}.`
            : 'Solicitação aprovada e veículo reservado.'
          : 'Solicitação rejeitada.'
      );
      onOpenChange(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  };

  if (!request) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Análise da solicitação</DialogTitle>
        </DialogHeader>

        <div className="space-y-2 text-sm">
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <p className="text-muted-foreground">Solicitante</p>
              <p className="font-medium">{request.requester_name}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Protocolo</p>
              <p className="font-medium">{request.protocol}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Veículo</p>
              <p className="font-medium">
                {request.vehicle_plate} {request.vehicle_label ? `· ${request.vehicle_label}` : ''}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Destino</p>
              <p className="font-medium">{request.destination}</p>
            </div>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Período solicitado</p>
            <p className="text-sm font-medium">{formatPeriod(request.departure_at, request.return_at)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Finalidade</p>
            <p className="text-sm">{request.purpose}</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="justification">Justificativa</Label>
          <Textarea
            id="justification"
            value={justification}
            onChange={(e) => setJustification(e.target.value)}
            rows={3}
            placeholder="Obrigatória para rejeitar; opcional para aprovar"
          />
        </div>

        <p className="text-[11px] text-muted-foreground">
          A aprovação cria a reserva do veículo e encaminha a viagem ao motorista disponível. Só é
          concluída se não houver outra reserva aprovada no mesmo período.
        </p>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => decide('rejeitar')}
            disabled={!!busy || !justification.trim()}
          >
            {busy === 'rejeitar' && <Loader2 className="w-4 h-4 animate-spin" />}
            Rejeitar
          </Button>
          <Button type="button" onClick={() => decide('aprovar')} disabled={!!busy}>
            {busy === 'aprovar' && <Loader2 className="w-4 h-4 animate-spin" />}
            Aprovar e reservar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}