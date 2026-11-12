import React from 'react';
import { Car, MapPin, User, CheckCircle2, XCircle, Ban, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { REQUEST_STATUS, REQUEST_STATUS_STYLES, formatManaus } from '@/lib/fleetUtils';

export default function RequestCard({ request, canDecide, canCancel, canDelete, onDecide, onCancel, onDelete }) {
  const isPending = request.status === 'pendente';
  const isApproved = request.status === 'aprovada';

  return (
    <Card className="border-border/70 shadow-sm">
      <CardContent className="p-4 sm:p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-semibold tracking-tight">{request.vehicle_plate || '—'}</p>
              <span className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${REQUEST_STATUS_STYLES[request.status] || ''}`}>
                {REQUEST_STATUS[request.status] || request.status}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground truncate">
              {request.vehicle_label || 'Veículo'} · {request.protocol}
            </p>
          </div>
          <p className="text-[10px] text-muted-foreground shrink-0">{formatManaus(request.created_date)}</p>
        </div>

        <div className="space-y-1.5 text-xs">
          <p className="flex items-start gap-1.5">
            <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-muted-foreground" />
            <span className="font-medium">{request.destination}</span>
          </p>
          {canDecide && (
            <p className="flex items-start gap-1.5">
              <User className="w-3.5 h-3.5 mt-0.5 shrink-0 text-muted-foreground" />
              <span>{request.requester_name}{request.requester_email ? ` · ${request.requester_email}` : ''}</span>
            </p>
          )}
          <p className="flex items-start gap-1.5">
            <Car className="w-3.5 h-3.5 mt-0.5 shrink-0 text-muted-foreground" />
            <span className="text-muted-foreground">{request.purpose}</span>
          </p>
          {request.driver_name && (
            <p className="flex items-start gap-1.5">
              <User className="w-3.5 h-3.5 mt-0.5 shrink-0 text-muted-foreground" />
              <span className="text-muted-foreground">
                Motorista: <span className="text-foreground font-medium">{request.driver_name}</span>
              </span>
            </p>
          )}
        </div>

        {(request.decided_at || request.justification) && (
          <div className="rounded-lg border border-border/70 bg-muted/40 p-3 space-y-1">
            <p className="text-[11px] font-medium flex items-center gap-1.5">
              {request.status === 'rejeitada' ? (
                <XCircle className="w-3.5 h-3.5 text-destructive" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-success" />
              )}
              {request.status === 'rejeitada' ? 'Rejeitada' : 'Aprovada'} por {request.decided_by_name || '—'}
            </p>
            <p className="text-[10px] text-muted-foreground">{formatManaus(request.decided_at)}</p>
            {request.justification && (
              <p className="text-[11px] text-muted-foreground">{request.justification}</p>
            )}
          </div>
        )}

        {request.cancelled_at && (
          <div className="rounded-lg border border-border/70 bg-muted/40 p-3 space-y-1">
            <p className="text-[11px] font-medium flex items-center gap-1.5">
              <Ban className="w-3.5 h-3.5 text-muted-foreground" /> Cancelada por {request.cancelled_by_name || '—'}
            </p>
            <p className="text-[10px] text-muted-foreground">{formatManaus(request.cancelled_at)}</p>
            {request.cancelled_reason && (
              <p className="text-[11px] text-muted-foreground">{request.cancelled_reason}</p>
            )}
          </div>
        )}

        {(canDecide && isPending) || (canCancel && (isPending || isApproved)) || canDelete ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {canDecide && isPending && (
              <Button size="sm" onClick={() => onDecide(request)}>Analisar</Button>
            )}
            {canCancel && (isPending || isApproved) && (
              <Button size="sm" variant="ghost" onClick={() => onCancel(request)}>Cancelar</Button>
            )}
            {canDelete && (
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={() => onDelete(request)}
              >
                <Trash2 className="w-3.5 h-3.5" /> Excluir
              </Button>
            )}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}