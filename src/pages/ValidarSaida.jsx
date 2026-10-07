import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { DoorOpen, CheckCircle2, XCircle, ShieldCheck, Loader2, ArrowLeft, MessageCircle } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { formatManausDateTime } from '@/lib/timeService';
import {
  exitStatusLabels, exitStatusStyles, exitStatusDot,
  buildCollaboratorApproved, buildCollaboratorRefused,
  buildPortariaApproved, buildPortariaRefused, dispatchWhatsApp,
} from '@/lib/saidaUtils';

// Página pública de validação de Pedido de Saída (acessada via link enviado ao gestor).
// Não exige login: a autenticação acontece pelo id do pedido (capability URL).
function StatusPill({ status }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${exitStatusStyles[status]}`}>
      <span className={`w-2 h-2 rounded-full ${exitStatusDot[status]}`} />
      {exitStatusLabels[status]}
    </span>
  );
}

function WhatsAppButton({ href, label, tone }) {
  if (!href) {
    return (
      <Button variant="outline" size="sm" disabled className="gap-2 opacity-50">
        <MessageCircle className="w-4 h-4" /> {label} (sem telefone)
      </Button>
    );
  }
  const toneClass = tone === 'green'
    ? 'border-green-300 text-green-700 hover:bg-green-50'
    : 'border-red-300 text-red-700 hover:bg-red-50';
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      <Button variant="outline" size="sm" className={`gap-2 ${toneClass}`}>
        <MessageCircle className="w-4 h-4" /> {label}
      </Button>
    </a>
  );
}

export default function ValidarSaida() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [req, setReq] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refuseOpen, setRefuseOpen] = useState(false);
  const [refuseReason, setRefuseReason] = useState('');
  const [deciding, setDeciding] = useState(false);
  const [lastDecision, setLastDecision] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    base44.functions.invoke('getPedidoSaidaPublic', { id })
      .then((res) => { if (active) setReq(res.data); })
      .catch(() => { if (active) setReq(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const isPending = req?.status === 'aguardando_autorizacao';

  const decide = async (status) => {
    if (!req) return;
    if (status === 'recusada' && !refuseReason.trim()) {
      toast({ title: 'Informe o motivo da recusa para continuar.', variant: 'destructive' });
      return;
    }
    setDeciding(true);
    try {
      const res = await base44.functions.invoke('decidePedidoSaida', {
        id,
        decision: status,
        refusal_reason: status === 'recusada' ? refuseReason.trim() : '',
      });
      if (res.status >= 400 || res.data?.error) {
        toast({ title: res.data?.error || 'Erro ao processar decisão', variant: 'destructive' });
      } else {
        const pedido = res.data?.pedido || res.data;
        setReq(pedido);
        setLastDecision(pedido);
        const hrefs = status === 'autorizada'
          ? [buildCollaboratorApproved(pedido), buildPortariaApproved(pedido)]
          : [buildCollaboratorRefused(pedido), buildPortariaRefused(pedido)];
        dispatchWhatsApp(hrefs);
        toast({ title: status === 'autorizada' ? '✅ Saída aprovada — WhatsApps disparados' : '🔴 Saída recusada — WhatsApps disparados' });
        setRefuseOpen(false);
        setRefuseReason('');
      }
    } catch {
      toast({ title: 'Erro ao processar decisão', variant: 'destructive' });
    }
    setDeciding(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!req) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="max-w-md w-full">
          <Card>
            <CardContent className="p-10 text-center text-muted-foreground text-sm">
              <DoorOpen className="w-10 h-10 mx-auto mb-2 opacity-40" />
              Pedido de saída não encontrado ou o link é inválido.
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Tela de sucesso após a decisão — limpa o conteúdo.
  if (lastDecision) {
    const approved = lastDecision.status === 'autorizada';
    return (
      <div className="min-h-screen bg-background p-4 flex items-center justify-center">
        <div className="max-w-3xl w-full space-y-6">
          <Card className={approved ? 'border-green-300 bg-green-50' : 'border-red-300 bg-red-50'}>
            <CardContent className="p-8 text-center space-y-4">
              {approved
                ? <CheckCircle2 className="w-14 h-14 text-green-600 mx-auto" />
                : <XCircle className="w-14 h-14 text-red-600 mx-auto" />}
              <h2 className="text-xl font-bold">
                {approved ? 'Saída Aprovada!' : 'Saída Recusada'}
              </h2>
              <p className="text-sm text-muted-foreground">
                Pedido <span className="font-mono">#{lastDecision.protocol}</span> — {lastDecision.collaborator_name}.<br />
                As notificações de WhatsApp foram disparadas para o colaborador e a portaria.
              </p>
              <div className="flex flex-wrap gap-2 justify-center pt-2">
                <WhatsAppButton
                  href={approved ? buildCollaboratorApproved(lastDecision) : buildCollaboratorRefused(lastDecision)}
                  label="Reenviar ao Colaborador"
                  tone={approved ? 'green' : 'red'}
                />
                <WhatsAppButton
                  href={approved ? buildPortariaApproved(lastDecision) : buildPortariaRefused(lastDecision)}
                  label="Reenviar à Portaria"
                  tone={approved ? 'green' : 'red'}
                />
              </div>
              <Button variant="outline" size="sm" className="gap-1 mt-2" onClick={() => navigate('/')}>
                <ArrowLeft className="w-4 h-4" /> Concluir
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4 lg:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <Button variant="ghost" size="sm" onClick={() => navigate('/')} className="gap-1">
          <ArrowLeft className="w-4 h-4" /> Voltar
        </Button>

        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary" /> Validar Pedido de Saída
          </h1>
          <StatusPill status={req.status} />
        </div>

        <Card>
          <CardContent className="p-5 space-y-4">
            <div className="flex flex-wrap gap-4 items-start">
              {req.photo_url ? (
                <img src={req.photo_url} alt={req.collaborator_name} className="w-24 h-24 rounded-lg object-cover border flex-shrink-0" />
              ) : (
                <div className="w-24 h-24 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                  <DoorOpen className="w-8 h-8 text-muted-foreground" />
                </div>
              )}
              <div className="flex-1 min-w-0 space-y-1">
                <p className="font-semibold">{req.collaborator_name}</p>
                <p className="text-xs text-muted-foreground">#{req.protocol} · {req.department || 'Sem departamento'}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-sm">
              <p>📅 <span className="font-medium">{req.exit_date}</span> às <span className="font-medium">{req.exit_time}</span></p>
              <p>↩️ Retorno: <span className="font-medium">{req.will_return ? `Sim às ${req.return_time || '--:--'}` : (req.will_return === false ? 'Não' : '—')}</span></p>
              <p>👤 Gestor: <span className="font-medium">{req.manager_name || '—'}</span></p>
              <p className="sm:col-span-2">📝 Motivo: <span className="font-medium">{req.reason}</span></p>
              {req.observations && <p className="sm:col-span-2">🗒️ Obs.: {req.observations}</p>}
              {req.decided_at && (
                <p className="sm:col-span-2 text-muted-foreground">⚖️ Decidido por {req.decided_by_name || '—'} em {formatManausDateTime(req.decided_at)}{req.refusal_reason ? ` · Motivo recusa: ${req.refusal_reason}` : ''}</p>
              )}
            </div>

            {req.status === 'autorizada' && (
              <div className="rounded-lg bg-green-50 border border-green-300 px-3 py-2 text-green-800 font-bold text-sm flex items-center gap-2">
                <ShieldCheck className="w-5 h-5" /> AUTORIZADO — LIBERAR SAÍDA
              </div>
            )}
            {req.status === 'recusada' && (
              <div className="rounded-lg bg-red-50 border border-red-300 px-3 py-2 text-red-800 font-bold text-sm flex items-center gap-2">
                <XCircle className="w-5 h-5" /> SAÍDA NÃO AUTORIZADA
              </div>
            )}

            {isPending && (
              <div className="flex flex-wrap gap-2 pt-2">
                <Button className="bg-green-600 hover:bg-green-700 gap-2" disabled={deciding} onClick={() => decide('autorizada')}>
                  <CheckCircle2 className="w-4 h-4" /> Aprovar entrada/saída
                </Button>
                <Button variant="outline" className="border-red-300 text-red-700 hover:bg-red-50 gap-2" disabled={deciding} onClick={() => setRefuseOpen(true)}>
                  <XCircle className="w-4 h-4" /> Recusar entrada/saída
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <AlertDialog open={refuseOpen} onOpenChange={(o) => !o && setRefuseOpen(false)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Recusar Saída</AlertDialogTitle>
              <AlertDialogDescription>
                Confirme a recusa do pedido de <strong>{req.collaborator_name}</strong>. Informe o motivo (obrigatório).
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="py-2">
              <Label>Motivo da recusa *</Label>
              <Textarea
                className="mt-1"
                rows={3}
                placeholder="Ex.: fora do horário permitido, sem autorização prévia..."
                value={refuseReason}
                onChange={e => setRefuseReason(e.target.value)}
              />
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deciding}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                className="bg-red-600 hover:bg-red-700"
                disabled={deciding || !refuseReason.trim()}
                onClick={(e) => { e.preventDefault(); decide('recusada'); }}
              >
                {deciding ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                Recusar Saída
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}