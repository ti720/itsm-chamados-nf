import React, { useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { StatusBadge, PriorityBadge } from '@/components/tickets/StatusBadge';
import ImageViewer from '@/components/tickets/ImageViewer';
import TicketChat from '@/components/tickets/TicketChat';
import TicketTimeline from '@/components/tickets/TicketTimeline';
import RatingDialog from '@/components/tickets/RatingDialog';
import CloseTicketDialog from '@/components/tickets/CloseTicketDialog';
import ThunderbirdEmailDialog from '@/components/tickets/ThunderbirdEmailDialog';
import { categoryLabels, statusLabels, activeStatuses, closedStatuses } from '@/lib/ticketUtils';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { ArrowLeft, User, Calendar, Tag, Building2, Wrench, Star, XCircle, RotateCcw, Clock, Trash2, SendHorizonal, UserCheck, Pause, Play, Mail } from 'lucide-react';
import { logAudit } from '@/lib/auditLog';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { nowManausISO, formatManausDateTime } from '@/lib/timeService';
import { useToast } from '@/components/ui/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function TicketDetail() {
  const { user } = useOutletContext();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [ratingOpen, setRatingOpen] = useState(false);
  const [ratingLoading, setRatingLoading] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [closeLoading, setCloseLoading] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedTechId, setSelectedTechId] = useState('');
  const [techCloseOpen, setTechCloseOpen] = useState(false);
  const [mailOpen, setMailOpen] = useState(false);

  const { id: ticketId } = useParams();

  const { data: ticket, isLoading } = useQuery({
    queryKey: ['ticket', ticketId],
    queryFn: async () => {
      const tickets = await base44.entities.Ticket.filter({ id: ticketId });
      return tickets[0];
    },
    enabled: !!ticketId,
  });

  const { data: rating } = useQuery({
    queryKey: ['ticket-rating', ticketId],
    queryFn: () => base44.entities.TicketRating.filter({ ticket_id: ticketId }),
    enabled: !!ticketId,
  });

  const isTech = user?.role === 'technician' || user?.role === 'manager';
  const isManager = user?.role === 'manager';

  // Fetch technicians for assignment
  const { data: allUsers = [] } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => base44.entities.User.list(),
    enabled: isTech,
  });
  const technicians = allUsers.filter(u => u.role === 'technician' || u.role === 'manager');

  // All messages (chat + system events) for timeline
  const { data: allMessages = [] } = useQuery({
    queryKey: ['ticket-messages-all', ticketId],
    queryFn: () => base44.entities.TicketMessage.filter({ ticket_id: ticketId }, 'created_date', 500),
    refetchInterval: 5000,
    enabled: !!ticketId,
  });

  const updateMutation = useMutation({
    mutationFn: (data) => base44.entities.Ticket.update(ticketId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket', ticketId] });
      queryClient.invalidateQueries({ queryKey: ['ticket-messages-all', ticketId] });
    },
  });

  const handleAssign = async () => {
    updateMutation.mutate({
      technician_id: user?.id,
      technician_name: user?.full_name,
      accepted_at: ticket?.accepted_at || nowManausISO(),
      status: 'em_atendimento',
    });
    await base44.entities.TicketMessage.create({
      ticket_id: ticketId,
      sender_name: 'Sistema',
      ticket_owner_email: ticket?.user_email,
      sender_name: 'Sistema',
      sender_email: 'system',
      sender_role: 'system',
      message: `🔧 ${user?.full_name} assumiu o chamado.`,
    });
    await logAudit({ resource_type: 'ticket', resource_id: ticketId, resource_title: ticket?.title, resource_protocol: ticket?.protocol, action: 'assumido', actor: user, sector: ticket?.sector, category: ticket?.category, priority: ticket?.priority, status_before: ticket?.status, status_after: 'em_atendimento', technician_name: user?.full_name });
    toast({ title: 'Chamado assumido!' });
  };

  const handleStatusChange = async (newStatus) => {
    const data = { status: newStatus };
    if (newStatus === 'resolvido') data.resolved_at = nowManausISO();
    if (closedStatuses.includes(newStatus)) data.closed_at = nowManausISO();
    updateMutation.mutate(data);
    await base44.entities.TicketMessage.create({
      ticket_id: ticketId,
      sender_name: 'Sistema',
      ticket_owner_email: ticket?.user_email,
      sender_name: 'Sistema',
      sender_email: 'system',
      sender_role: 'system',
      message: `📋 Status alterado para: ${statusLabels[newStatus]} por ${user?.full_name}`,
    });
    await logAudit({ resource_type: 'ticket', resource_id: ticketId, resource_title: ticket?.title, resource_protocol: ticket?.protocol, action: 'alterado', actor: user, sector: ticket?.sector, category: ticket?.category, priority: ticket?.priority, status_before: ticket?.status, status_after: newStatus, technician_name: ticket?.technician_name, details: `Status alterado para: ${statusLabels[newStatus]}` });
    // E-mail de encerramento ao solicitante — somente quando o chamado é encerrado
    if (closedStatuses.includes(newStatus)) {
      await sendClosureEmail(newStatus, user?.full_name);
    }
  };

  // Helper: envia o e-mail de encerramento ao solicitante (somente no encerramento),
  // de forma confiável via função de backend.
  const sendClosureEmail = async (status, closedByLabel, reason = null) => {
    try {
      await base44.functions.invoke('notifyTicketClosed', { ticketId, status, closedByLabel, reason });
    } catch (e) {}
  };

  // User closes their own ticket
  const handleCloseTicket = async ({ reason, rating: r, comment }) => {
    setCloseLoading(true);
    const now = nowManausISO();

    // Update ticket status
    await base44.entities.Ticket.update(ticketId, {
      status: 'encerrado_usuario',
      closed_at: now,
      closed_by: user?.email,
      close_reason: reason || null,
    });

    // Audit log
    await base44.entities.TicketMessage.create({
      ticket_id: ticketId,
      ticket_owner_email: ticket?.user_email,
      sender_name: 'Sistema',
      sender_email: user?.email,
      sender_role: 'system',
      message: `🔴 Chamado ENCERRADO PELO USUÁRIO — ${user?.full_name} (${user?.email}) em ${formatManausDateTime(now)}${reason ? ` — Motivo: ${reason}` : ''}`,
    });

    // Notify technician if assigned
    if (ticket?.technician_name) {
      await base44.entities.TicketMessage.create({
        ticket_id: ticketId,
        ticket_owner_email: ticket?.user_email,
        sender_name: 'Sistema',
        sender_email: user?.email,
        sender_role: 'system',
        message: `📢 Notificação para ${ticket.technician_name}: O chamado foi encerrado pelo usuário.`,
      });
    }

    // Save rating if provided
    if (r > 0) {
      await base44.entities.TicketRating.create({
        ticket_id: ticketId,
        user_email: user?.email,
        rating: r,
        comment: comment || null,
      });
    }

    // Send closure email to requester
    await sendClosureEmail('encerrado_usuario', user?.full_name + ' (usuário)', reason);

    await logAudit({ resource_type: 'ticket', resource_id: ticketId, resource_title: ticket?.title, resource_protocol: ticket?.protocol, action: 'encerrado', actor: user, sector: ticket?.sector, category: ticket?.category, priority: ticket?.priority, status_before: ticket?.status, status_after: 'encerrado_usuario', technician_name: ticket?.technician_name, details: reason || 'Encerrado pelo usuário' });

    queryClient.invalidateQueries({ queryKey: ['ticket', ticketId] });
    queryClient.invalidateQueries({ queryKey: ['ticket-rating', ticketId] });
    queryClient.invalidateQueries({ queryKey: ['ticket-audit', ticketId] });

    setCloseLoading(false);
    setCloseOpen(false);
    toast({ title: '✅ Chamado finalizado com sucesso!' });
  };

  // Tech/Manager reopens ticket
  const handleReopen = async () => {
    updateMutation.mutate({ status: 'reaberto', closed_at: null, closed_by: null });
    await base44.entities.TicketMessage.create({
      ticket_id: ticketId,
      sender_name: 'Sistema',
      ticket_owner_email: ticket?.user_email,
      sender_name: 'Sistema',
      sender_email: 'system',
      sender_role: 'system',
      message: `🔄 Chamado REABERTO por ${user?.full_name} (${user?.role}) em ${formatManausDateTime()}`,
    });
    await logAudit({ resource_type: 'ticket', resource_id: ticketId, resource_title: ticket?.title, resource_protocol: ticket?.protocol, action: 'reaberto', actor: user, sector: ticket?.sector, category: ticket?.category, priority: ticket?.priority, status_before: ticket?.status, status_after: 'reaberto', technician_name: ticket?.technician_name });
    toast({ title: 'Chamado reaberto!' });
  };

  // Tech/Manager closes ticket directly
  const handleTechClose = async () => {
    // 1. Envia a mensagem de notificação ao solicitante (deve ser registrada com sucesso antes do encerramento)
    await base44.entities.TicketMessage.create({
      ticket_id: ticketId,
      ticket_owner_email: ticket?.user_email,
      sender_name: 'Sistema',
      sender_email: 'system',
      sender_role: 'system',
      message: 'Seu chamado foi atendido conforme solicitado, favor verificar',
    });
    queryClient.invalidateQueries({ queryKey: ['ticket-messages-all', ticketId] });

    // 2. Prossegue com a rotina padrão de encerramento
    const now = nowManausISO();
    await base44.entities.Ticket.update(ticketId, {
      status: 'encerrado_tecnico',
      closed_at: now,
      closed_by: user?.email,
    });
    await base44.entities.TicketMessage.create({
      ticket_id: ticketId,
      sender_name: 'Sistema',
      ticket_owner_email: ticket?.user_email,
      sender_name: 'Sistema',
      sender_email: 'system',
      sender_role: 'system',
      message: `🔴 Chamado ENCERRADO pelo técnico ${user?.full_name} em ${formatManausDateTime(now)}`,
    });
    // Send closure email to requester
    await sendClosureEmail('encerrado_tecnico', user?.full_name + ' (técnico)');

    await logAudit({ resource_type: 'ticket', resource_id: ticketId, resource_title: ticket?.title, resource_protocol: ticket?.protocol, action: 'encerrado', actor: user, sector: ticket?.sector, category: ticket?.category, priority: ticket?.priority, status_before: ticket?.status, status_after: 'encerrado_tecnico', technician_name: user?.full_name, details: 'Encerrado pelo técnico' });

    queryClient.invalidateQueries({ queryKey: ['ticket', ticketId] });
    queryClient.invalidateQueries({ queryKey: ['ticket-messages-all', ticketId] });
    setTechCloseOpen(false);
    toast({ title: '✅ Chamado encerrado!' });
  };

  // Delete ticket (manager only)
  const handleDelete = async () => {
    await base44.entities.Ticket.delete(ticketId);
    toast({ title: '🗑️ Chamado excluído!' });
    navigate('/chamados');
  };

  // Forward ticket to a technician
  // Pausar chamado (técnico)
  const handlePause = async () => {
    // 1. Envia a mensagem de notificação ao solicitante (deve ser registrada com sucesso antes da pausa)
    await base44.entities.TicketMessage.create({
      ticket_id: ticketId,
      ticket_owner_email: ticket?.user_email,
      sender_name: 'Sistema',
      sender_email: 'system',
      sender_role: 'system',
      message: 'Seu chamado será pausado aguardando outro procedimento ou autorização para finalizar seu atendimento. Em breve voltaremos com a conclusão.',
    });
    queryClient.invalidateQueries({ queryKey: ['ticket-messages-all', ticketId] });

    // 2. Prossegue com a rotina padrão de pausa
    updateMutation.mutate({ status: 'pausado' });
    await base44.entities.TicketMessage.create({
      ticket_id: ticketId,
      ticket_owner_email: ticket?.user_email,
      sender_name: 'Sistema',
      sender_email: 'system',
      sender_role: 'system',
      message: `⏸️ Chamado pausado por ${user?.full_name}. Permanecerá pausado até uma atualização.`,
    });
    await logAudit({ resource_type: 'ticket', resource_id: ticketId, resource_title: ticket?.title, resource_protocol: ticket?.protocol, action: 'alterado', actor: user, sector: ticket?.sector, category: ticket?.category, priority: ticket?.priority, status_before: ticket?.status, status_after: 'pausado', technician_name: ticket?.technician_name, details: 'Chamado pausado' });
    toast({ title: '⏸️ Chamado pausado' });
  };

  // Retomar chamado pausado
  const handleResume = async () => {
    updateMutation.mutate({ status: 'em_atendimento' });
    await base44.entities.TicketMessage.create({
      ticket_id: ticketId,
      ticket_owner_email: ticket?.user_email,
      sender_name: 'Sistema',
      sender_email: 'system',
      sender_role: 'system',
      message: `▶️ Chamado retomado por ${user?.full_name}.`,
    });
    await logAudit({ resource_type: 'ticket', resource_id: ticketId, resource_title: ticket?.title, resource_protocol: ticket?.protocol, action: 'alterado', actor: user, sector: ticket?.sector, category: ticket?.category, priority: ticket?.priority, status_before: 'pausado', status_after: 'em_atendimento', technician_name: ticket?.technician_name, details: 'Chamado retomado' });
    toast({ title: '▶️ Chamado retomado' });
  };

  const handleForward = async () => {
    if (!selectedTechId) return;
    const tech = technicians.find(t => t.id === selectedTechId);
    await base44.entities.Ticket.update(ticketId, {
      technician_id: tech.id,
      technician_name: tech.full_name,
      accepted_at: ticket?.accepted_at || nowManausISO(),
      status: 'em_atendimento',
    });
    await base44.entities.TicketMessage.create({
      ticket_id: ticketId,
      sender_name: 'Sistema',
      ticket_owner_email: ticket?.user_email,
      sender_name: 'Sistema',
      sender_email: 'system',
      sender_role: 'system',
      message: `📨 Chamado encaminhado para ${tech.full_name} por ${user?.full_name}`,
    });
    await logAudit({ resource_type: 'ticket', resource_id: ticketId, resource_title: ticket?.title, resource_protocol: ticket?.protocol, action: 'encaminhado', actor: user, sector: ticket?.sector, category: ticket?.category, priority: ticket?.priority, status_before: ticket?.status, status_after: 'em_atendimento', technician_name: tech.full_name, details: `Encaminhado para ${tech.full_name}` });
    queryClient.invalidateQueries({ queryKey: ['ticket', ticketId] });
    queryClient.invalidateQueries({ queryKey: ['ticket-audit', ticketId] });
    setAssignOpen(false);
    setSelectedTechId('');
    toast({ title: `✅ Chamado encaminhado para ${tech.full_name}!` });
  };

  const handleRating = async ({ rating: r, comment }) => {
    setRatingLoading(true);
    await base44.entities.TicketRating.create({
      ticket_id: ticketId,
      user_email: user?.email,
      rating: r,
      comment,
    });
    await base44.entities.Ticket.update(ticketId, { status: 'encerrado', closed_at: nowManausISO() });

    // Send closure email to requester
    await sendClosureEmail('encerrado', 'avaliação do usuário');

    queryClient.invalidateQueries({ queryKey: ['ticket', ticketId] });
    queryClient.invalidateQueries({ queryKey: ['ticket-rating', ticketId] });
    setRatingOpen(false);
    setRatingLoading(false);
    toast({ title: 'Avaliação enviada! Chamado encerrado.' });
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!ticket) {
    return <div className="p-8 text-center text-muted-foreground">Chamado não encontrado.</div>;
  }

  const isOwner = user?.email === ticket.user_email;
  const isActive = activeStatuses.includes(ticket.status);
  const isClosed = closedStatuses.includes(ticket.status) || ticket.status === 'encerrado' || ticket.status === 'resolvido';
  const canRate = isOwner && ticket.status === 'resolvido' && (!rating || rating.length === 0);
  const hasRating = rating && rating.length > 0;
  const canClose = isOwner && isActive;
  const canReopen = (isTech || isManager) && (isClosed || ticket.status === 'resolvido');

  // Tech status options exclude user-only statuses
  const techStatusOptions = Object.entries(statusLabels).filter(([k]) =>
    ['aberto', 'em_atendimento', 'aguardando_usuario', 'pausado', 'resolvido', 'encerrado_tecnico', 'cancelado'].includes(k)
  );

  return (
    <div className="p-4 lg:p-8 max-w-4xl mx-auto space-y-5 pb-24 lg:pb-8">
      <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="mb-2">
        <ArrowLeft className="w-4 h-4 mr-1" /> Voltar
      </Button>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-muted-foreground">#{ticket.protocol}</p>
          <h1 className="text-xl font-bold mt-1">{ticket.title}</h1>
        </div>
        <div className="flex gap-2 flex-wrap">
          <StatusBadge status={ticket.status} />
          <PriorityBadge priority={ticket.priority} />
        </div>
      </div>

      {/* Info + Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <Tabs defaultValue="acompanhamento">
            <TabsList className="mb-4">
              <TabsTrigger value="acompanhamento">Acompanhamento</TabsTrigger>
              <TabsTrigger value="detalhes">Detalhes</TabsTrigger>
              {ticket.attachments?.length > 0 && <TabsTrigger value="anexos">Anexos</TabsTrigger>}
            </TabsList>

            {/* Unified Timeline + Chat */}
            <TabsContent value="acompanhamento">
              <Card className="flex flex-col" style={{ minHeight: 480 }}>
                <CardHeader className="pb-2 border-b">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Clock className="w-4 h-4" /> Acompanhamento do Chamado
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Todas as mensagens, tratativas e eventos registrados
                  </p>
                </CardHeader>
                {/* Timeline scroll area */}
                <div className="flex-1 overflow-y-auto px-2" style={{ maxHeight: 360 }}>
                  <TicketTimeline messages={allMessages} currentUserEmail={user?.email} ticketId={ticketId} canModerate={isManager} />
                </div>
                {/* Chat input */}
                <TicketChat
                  ticketId={ticketId}
                  user={user}
                  ticketOwnerEmail={ticket?.user_email}
                  disabled={!isActive}
                  hideMessages
                  onMessageSent={() => {
                    queryClient.invalidateQueries({ queryKey: ['ticket-messages-all', ticketId] });
                    if (ticket?.status === 'pausado') handleResume();
                  }}
                />
              </Card>
            </TabsContent>

            <TabsContent value="detalhes">
              <Card>
                <CardContent className="p-5 space-y-3">
                  <p className="text-sm">{ticket.description}</p>
                  {ticket.attachments?.length > 0 && (
                    <div className="pt-2">
                      <p className="text-xs font-semibold text-muted-foreground mb-2">📎 Imagens enviadas na abertura</p>
                      <div className="flex flex-wrap gap-2">
                        {ticket.attachments.map((url, i) => (
                          <ImageViewer key={i} url={url} alt={`Anexo ${i + 1}`} thumbClass="w-28 h-20" />
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3 pt-3 border-t">
                    <InfoItem icon={Tag} label="Categoria" value={categoryLabels[ticket.category]} />
                    <InfoItem icon={User} label="Solicitante" value={ticket.user_name} />
                    <InfoItem icon={Building2} label="Setor" value={ticket.sector || '—'} />
                    <InfoItem icon={Wrench} label="Técnico" value={ticket.technician_name || 'Não atribuído'} />
                    <InfoItem icon={Calendar} label="Abertura" value={formatManausDateTime(ticket.created_date)} />
                    {ticket.resolved_at && <InfoItem icon={Calendar} label="Resolução" value={formatManausDateTime(ticket.resolved_at)} />}
                    {ticket.closed_at && <InfoItem icon={Calendar} label="Encerramento" value={formatManausDateTime(ticket.closed_at)} />}
                    {ticket.closed_by && <InfoItem icon={User} label="Encerrado por" value={ticket.closed_by} />}
                    {ticket.close_reason && (
                      <div className="col-span-2">
                        <InfoItem icon={XCircle} label="Motivo do encerramento" value={ticket.close_reason} />
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {ticket.attachments?.length > 0 && (
              <TabsContent value="anexos">
                <Card>
                  <CardContent className="p-5">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {ticket.attachments.map((url, i) => (
                        <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                          <img src={url} alt={`Anexo ${i + 1}`} className="rounded-lg border object-cover w-full h-32" />
                        </a>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            )}
          </Tabs>
        </div>

        {/* Sidebar actions */}
        <div className="space-y-4">
          {/* Tech actions */}
          {isTech && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Ações do Técnico</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {isActive && !ticket.technician_id && (
                  <Button className="w-full" size="sm" onClick={handleAssign}>
                    <Wrench className="w-4 h-4 mr-2" />
                    Assumir Chamado
                  </Button>
                )}
                {isActive && (
                  <Select value={ticket.status} onValueChange={handleStatusChange}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {techStatusOptions.map(([k, v]) => (
                        <SelectItem key={k} value={k}>{v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {/* Encaminhar para técnico */}
                <Button
                  variant="outline"
                  className="w-full border-blue-300 text-blue-700 hover:bg-blue-50"
                  size="sm"
                  onClick={() => setAssignOpen(true)}
                >
                  <SendHorizonal className="w-4 h-4 mr-2" />
                  Encaminhar para...
                </Button>
                {/* Pausar / Retomar */}
                {isActive && ticket.status !== 'pausado' && (
                  <Button
                    variant="outline"
                    className="w-full border-amber-300 text-amber-700 hover:bg-amber-50"
                    size="sm"
                    onClick={handlePause}
                  >
                    <Pause className="w-4 h-4 mr-2" />
                    Pausar Chamado
                  </Button>
                )}
                {ticket.status === 'pausado' && (
                  <Button
                    variant="outline"
                    className="w-full border-green-300 text-green-700 hover:bg-green-50"
                    size="sm"
                    onClick={handleResume}
                  >
                    <Play className="w-4 h-4 mr-2" />
                    Retomar Atendimento
                  </Button>
                )}
                {/* Encerrar pelo técnico */}
                {isActive && (
                  <Button
                    variant="outline"
                    className="w-full border-orange-300 text-orange-700 hover:bg-orange-50"
                    size="sm"
                    onClick={() => setTechCloseOpen(true)}
                  >
                    <XCircle className="w-4 h-4 mr-2" />
                    Encerrar Chamado
                  </Button>
                )}
                {/* Excluir (manager only) */}
                {isManager && (
                  <Button
                    variant="outline"
                    className="w-full border-red-300 text-red-700 hover:bg-red-50"
                    size="sm"
                    onClick={() => setDeleteOpen(true)}
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Excluir Chamado
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          {/* Enviar por e-mail (Thunderbird local) — apenas gestores e técnicos */}
          {isTech && (
            <Card>
              <CardContent className="p-4 space-y-2">
                <Button variant="outline" className="w-full" size="sm" onClick={() => setMailOpen(true)}>
                  <Mail className="w-4 h-4 mr-2" />
                  Enviar por e-mail
                </Button>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  Abre o rascunho no Thunderbird instalado no seu computador.
                </p>
              </CardContent>
            </Card>
          )}

          {/* Reopen button for tech/manager */}
          {canReopen && (
            <Card className="border-cyan-200 bg-cyan-50">
              <CardContent className="p-4">
                <Button
                  variant="outline"
                  className="w-full border-cyan-400 text-cyan-700 hover:bg-cyan-100"
                  size="sm"
                  onClick={handleReopen}
                >
                  <RotateCcw className="w-4 h-4 mr-2" />
                  Reabrir Chamado
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Rate */}
          {canRate && (
            <Card>
              <CardContent className="p-5 text-center">
                <Star className="w-8 h-8 text-yellow-400 mx-auto mb-2" />
                <p className="text-sm font-medium mb-2">Chamado resolvido!</p>
                <Button size="sm" onClick={() => setRatingOpen(true)}>Avaliar Atendimento</Button>
              </CardContent>
            </Card>
          )}

          {hasRating && (
            <Card>
              <CardContent className="p-5 text-center">
                <div className="flex justify-center gap-1 mb-2">
                  {[1, 2, 3, 4, 5].map(s => (
                    <Star key={s} className={`w-5 h-5 ${s <= rating[0].rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`} />
                  ))}
                </div>
                <p className="text-sm font-medium">Nota: {rating[0].rating}/5</p>
                {rating[0].comment && <p className="text-xs text-muted-foreground mt-1">{rating[0].comment}</p>}
              </CardContent>
            </Card>
          )}

          {/* Closed info card */}
          {!isActive && !canRate && !canReopen && (
            <Card className="border-gray-200 bg-gray-50">
              <CardContent className="p-4 text-center">
                <XCircle className="w-7 h-7 text-gray-400 mx-auto mb-2" />
                <p className="text-sm font-medium text-gray-600">{statusLabels[ticket.status] || 'Chamado encerrado'}</p>
                {ticket.closed_at && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatManausDateTime(ticket.closed_at)}
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* ---- FLOATING CLOSE BUTTON (owner + active) ---- */}
      {canClose && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 lg:static lg:translate-x-0 lg:flex lg:justify-start">
          <Button
            onClick={() => setCloseOpen(true)}
            className="bg-red-600 hover:bg-red-700 text-white shadow-xl px-6 py-3 rounded-full lg:rounded-md text-sm font-semibold gap-2 flex items-center"
          >
            <XCircle className="w-5 h-5" />
            Finalizar Chamado
          </Button>
        </div>
      )}

      <CloseTicketDialog
        open={closeOpen}
        onOpenChange={setCloseOpen}
        onConfirm={handleCloseTicket}
        loading={closeLoading}
      />

      <RatingDialog open={ratingOpen} onOpenChange={setRatingOpen} onSubmit={handleRating} loading={ratingLoading} />

      <ThunderbirdEmailDialog open={mailOpen} onOpenChange={setMailOpen} ticket={ticket} />

      {/* Encerrar pelo técnico */}
      <AlertDialog open={techCloseOpen} onOpenChange={setTechCloseOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Encerrar Chamado</AlertDialogTitle>
            <AlertDialogDescription>
              Confirma o encerramento deste chamado? O solicitante será notificado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleTechClose} className="bg-orange-600 hover:bg-orange-700">
              Encerrar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Excluir chamado */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Chamado</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação é <strong>irreversível</strong>. Todos os dados, mensagens e histórico do chamado #{ticket?.protocol} serão permanentemente excluídos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
              Excluir definitivamente
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Encaminhar para técnico */}
      <AlertDialog open={assignOpen} onOpenChange={setAssignOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <UserCheck className="w-5 h-5" /> Encaminhar Chamado
            </AlertDialogTitle>
            <AlertDialogDescription>
              Selecione o técnico para assumir este chamado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-2">
            <Select value={selectedTechId} onValueChange={setSelectedTechId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione um técnico..." />
              </SelectTrigger>
              <SelectContent>
                {technicians.map(t => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.full_name} ({t.role === 'manager' ? 'Gestor' : 'Técnico'})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleForward} disabled={!selectedTechId}>
              Encaminhar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function InfoItem({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}