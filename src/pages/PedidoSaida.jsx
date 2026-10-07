import React, { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Plus, DoorOpen, CheckCircle2, XCircle, MessageCircle, Clock, ShieldCheck, Loader2, ArrowLeft } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { nowManausISO, formatManausDateTime } from '@/lib/timeService';
import ExitRequestForm from '@/components/saida/ExitRequestForm';
import CollaboratorCsvUpload from '@/components/saida/CollaboratorCsvUpload';
import {
  exitStatusLabels, exitStatusStyles, exitStatusDot,
  buildManagerNotification, buildCollaboratorApproved, buildCollaboratorRefused,
  buildPortariaApproved, buildPortariaRefused, dispatchWhatsApp, resolvePortariaPhone,
} from '@/lib/saidaUtils';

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
    : tone === 'red'
      ? 'border-red-300 text-red-700 hover:bg-red-50'
      : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50';
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      <Button variant="outline" size="sm" className={`gap-2 ${toneClass}`}>
        <MessageCircle className="w-4 h-4" /> {label}
      </Button>
    </a>
  );
}

function RequestCard({ req, role, onApprove, onRefuse }) {
  const isPending = req.status === 'aguardando_autorizacao';
  const isAuthorized = req.status === 'autorizada';
  const isRefused = req.status === 'recusada';

  return (
    <Card className={isAuthorized ? 'border-green-400 ring-1 ring-green-300' : ''}>
      <CardContent className="p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          {req.photo_url ? (
            <img src={req.photo_url} alt={req.collaborator_name} className="w-20 h-20 rounded-lg object-cover border flex-shrink-0" />
          ) : (
            <div className="w-20 h-20 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
              <DoorOpen className="w-7 h-7 text-muted-foreground" />
            </div>
          )}

          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-sm">{req.collaborator_name}</p>
                <p className="text-xs text-muted-foreground">
                  #{req.protocol} · {req.department || 'Sem departamento'}
                </p>
              </div>
              <StatusPill status={req.status} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
              <p>📅 <span className="font-medium text-foreground">{req.exit_date}</span> às <span className="font-medium text-foreground">{req.exit_time}</span></p>
              <p>↩️ Retorno: <span className="font-medium text-foreground">{req.will_return ? `Sim às ${req.return_time || '--:--'}` : (req.will_return === false ? 'Não' : '—')}</span></p>
              <p>👤 Gestor: <span className="font-medium text-foreground">{req.manager_name || '—'}</span></p>
              <p className="sm:col-span-2">📝 Motivo: <span className="font-medium text-foreground">{req.reason}</span></p>
              {req.observations && <p className="sm:col-span-2">🗒️ Obs.: {req.observations}</p>}
              {req.decided_at && (
                <p className="sm:col-span-2">⚖️ Decidido por {req.decided_by_name || '—'} em {formatManausDateTime(req.decided_at)}{req.refusal_reason ? ` · Motivo recusa: ${req.refusal_reason}` : ''}</p>
              )}
            </div>

            {/* Destaque para a portaria */}
            {isAuthorized && (
              <div className="mt-2 rounded-lg bg-green-50 border border-green-300 px-3 py-2 text-green-800 font-bold text-sm flex items-center gap-2">
                <ShieldCheck className="w-5 h-5" /> AUTORIZADO — LIBERAR SAÍDA
              </div>
            )}
            {isRefused && (
              <div className="mt-2 rounded-lg bg-red-50 border border-red-300 px-3 py-2 text-red-800 font-bold text-sm flex items-center gap-2">
                <XCircle className="w-5 h-5" /> SAÍDA NÃO AUTORIZADA
              </div>
            )}

            {/* Ações do gestor */}
            {role === 'manager' && isPending && (
              <div className="flex flex-wrap gap-2 mt-2">
                <Button size="sm" className="bg-green-600 hover:bg-green-700 gap-2" onClick={() => onApprove(req)}>
                  <CheckCircle2 className="w-4 h-4" /> Autorizar Saída
                </Button>
                <Button size="sm" variant="outline" className="border-red-300 text-red-700 hover:bg-red-50 gap-2" onClick={() => onRefuse(req)}>
                  <XCircle className="w-4 h-4" /> Recusar Saída
                </Button>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function PedidoSaida() {
  const { user } = useOutletContext();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const role = user?.role || 'user';
  const isPortaria = role === 'portaria';
  const isManager = role === 'manager';
  const canCreate = role === 'user' || role === 'manager';

  const [showForm, setShowForm] = useState(false);
  const [created, setCreated] = useState(null);
  const [filter, setFilter] = useState('all');
  const [refuseTarget, setRefuseTarget] = useState(null);
  const [refuseReason, setRefuseReason] = useState('');
  const [refuseLoading, setRefuseLoading] = useState(false);
  const [lastDecision, setLastDecision] = useState(null);

  const { data: allUsers = [] } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => base44.entities.User.list(),
    enabled: isManager || isPortaria,
  });
  const portariaPhone = useMemo(() => resolvePortariaPhone(allUsers), [allUsers]);

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['pedido-saida'],
    queryFn: () => base44.entities.PedidoSaida.list('-created_date', 200),
  });

  const visible = useMemo(() => {
    let list = requests;
    if (isPortaria) {
      // vê todos
    } else if (isManager) {
      list = requests.filter(r => r.manager_email === user?.email || r.collaborator_email === user?.email);
    } else {
      list = requests.filter(r => r.collaborator_email === user?.email);
    }
    if (filter !== 'all') list = list.filter(r => r.status === filter);
    return list;
  }, [requests, role, filter, user]);

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.PedidoSaida.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pedido-saida'] });
    },
  });

  const handleApprove = async (req) => {
    const decided = {
      status: 'autorizada',
      decided_at: nowManausISO(),
      decided_by_name: user?.full_name,
      decided_by_email: user?.email,
      refusal_reason: null,
    };
    try {
      await updateMutation.mutateAsync({ id: req.id, data: decided });
      const merged = { ...req, ...decided, portaria_phone: portariaPhone };
      const opened = dispatchWhatsApp([buildCollaboratorApproved(merged), buildPortariaApproved(merged)]);
      setLastDecision(merged);
      toast({ title: opened < 2 ? '🟢 Saída autorizada — confirme o envio dos WhatsApps abaixo' : '🟢 Saída autorizada — WhatsApps disparados' });
    } catch {
      toast({ title: 'Erro ao autorizar saída', variant: 'destructive' });
    }
  };

  const confirmRefuse = async () => {
    if (!refuseTarget) return;
    if (!refuseReason.trim()) {
      toast({ title: 'Informe o motivo da recusa para continuar.', variant: 'destructive' });
      return;
    }
    setRefuseLoading(true);
    const decided = {
      status: 'recusada',
      decided_at: nowManausISO(),
      decided_by_name: user?.full_name,
      decided_by_email: user?.email,
      refusal_reason: refuseReason.trim(),
    };
    try {
      await updateMutation.mutateAsync({ id: refuseTarget.id, data: decided });
      const merged = { ...refuseTarget, ...decided, portaria_phone: portariaPhone };
      const opened = dispatchWhatsApp([buildCollaboratorRefused(merged), buildPortariaRefused(merged)]);
      setLastDecision(merged);
      toast({ title: opened < 2 ? '🔴 Saída recusada — confirme o envio dos WhatsApps abaixo' : '🔴 Saída recusada — WhatsApps disparados' });
      setRefuseTarget(null);
      setRefuseReason('');
    } catch {
      toast({ title: 'Erro ao recusar saída', variant: 'destructive' });
    }
    setRefuseLoading(false);
  };

  // Painel de notificações WhatsApp após decisão do gestor
  const DecisionNotifier = () => {
    if (!lastDecision) return null;
    const approved = lastDecision.status === 'autorizada';
    return (
      <Card className={approved ? 'border-green-300 bg-green-50' : 'border-red-300 bg-red-50'}>
        <CardContent className="p-4 space-y-3">
          <p className="text-sm font-semibold">
            {approved ? '🟢 Saída autorizada — notifique via WhatsApp:' : '🔴 Saída recusada — notifique via WhatsApp:'}
          </p>
          <div className="flex flex-wrap gap-2">
            <WhatsAppButton
              href={approved ? buildCollaboratorApproved(lastDecision) : buildCollaboratorRefused(lastDecision)}
              label={approved ? 'Notificar Colaborador' : 'Avisar Colaborador'}
              tone={approved ? 'green' : 'red'}
            />
            <WhatsAppButton
              href={approved ? buildPortariaApproved(lastDecision) : buildPortariaRefused(lastDecision)}
              label={approved ? 'Notificar Portaria' : 'Avisar Portaria'}
              tone={approved ? 'green' : 'red'}
            />
            <Button variant="ghost" size="sm" onClick={() => setLastDecision(null)}>Fechar</Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  // Painel de sucesso após criar (mostra link para notificar o gestor)
  const CreatedPanel = () => {
    if (!created) return null;
    const mgrHref = buildManagerNotification(created);
    return (
      <Card className="border-amber-300 bg-amber-50">
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-600" />
            <p className="font-semibold text-amber-800">Aguardando Autorização</p>
          </div>
          <p className="text-sm text-amber-700">
            Pedido <span className="font-mono">#{created.protocol}</span> enviado para o gestor <strong>{created.manager_name}</strong>.
            Informe o gestor pelo WhatsApp para agilizar a autorização:
          </p>
          <div className="flex flex-wrap gap-2">
            <WhatsAppButton href={mgrHref} label="Enviar ao Gestor (WhatsApp)" />
            <Button variant="outline" size="sm" onClick={() => { setCreated(null); setShowForm(false); }}>Concluir</Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  const filters = [
    { key: 'all', label: 'Todas' },
    { key: 'aguardando_autorizacao', label: 'Aguardando' },
    { key: 'autorizada', label: 'Autorizadas' },
    { key: 'recusada', label: 'Recusadas' },
  ];

  return (
    <div className="p-4 lg:p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <DoorOpen className="w-5 h-5 text-primary" /> Pedido de Saída
        </h1>
        <div className="flex flex-wrap gap-3 items-center">
          {isManager && !showForm && !created && <CollaboratorCsvUpload />}
          {canCreate && !showForm && !created && (
            <Button onClick={() => setShowForm(true)} className="gap-2">
              <Plus className="w-4 h-4" /> Nova Solicitação de Saída
            </Button>
          )}
        </div>
      </div>

      {created && <CreatedPanel />}

      {showForm && !created && (
        <>
          <Button variant="ghost" size="sm" onClick={() => setShowForm(false)} className="gap-1">
            <ArrowLeft className="w-4 h-4" /> Voltar
          </Button>
          <ExitRequestForm user={user} onSubmitted={(c) => setCreated(c)} />
        </>
      )}

      {lastDecision && <DecisionNotifier />}

      {!showForm && role !== 'user' && (
        <>
          {/* Filtros */}
          <div className="flex flex-wrap gap-2">
            {filters.map(f => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  filter === f.key ? 'bg-primary text-primary-foreground border-primary' : 'bg-card hover:bg-muted border-border'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : visible.length === 0 ? (
            <Card>
              <CardContent className="p-10 text-center text-muted-foreground text-sm">
                <DoorOpen className="w-10 h-10 mx-auto mb-2 opacity-40" />
                Nenhuma solicitação de saída encontrada.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {visible.map(req => (
                <RequestCard
                  key={req.id}
                  req={req}
                  role={role}
                  onApprove={handleApprove}
                  onRefuse={(r) => { setRefuseTarget(r); setRefuseReason(''); }}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* Dialog de recusa */}
      <AlertDialog open={!!refuseTarget} onOpenChange={(o) => !o && setRefuseTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Recusar Saída</AlertDialogTitle>
            <AlertDialogDescription>
              Confirme a recusa do pedido de <strong>{refuseTarget?.collaborator_name}</strong>. Informe o motivo (opcional).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-2">
            <Label>Motivo da recusa</Label>
            <Textarea
              className="mt-1"
              rows={3}
              placeholder="Ex.: fora do horário permitido, sem autorização prévia..."
              value={refuseReason}
              onChange={e => setRefuseReason(e.target.value)}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              disabled={refuseLoading || !refuseReason.trim()}
              onClick={(e) => { e.preventDefault(); confirmRefuse(); }}
            >
              {refuseLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Recusar Saída
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}