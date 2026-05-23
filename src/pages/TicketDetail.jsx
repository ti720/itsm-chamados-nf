import React, { useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { StatusBadge, PriorityBadge } from '@/components/tickets/StatusBadge';
import TicketChat from '@/components/tickets/TicketChat';
import RatingDialog from '@/components/tickets/RatingDialog';
import { categoryLabels, statusLabels } from '@/lib/ticketUtils';
import { ArrowLeft, User, Calendar, Tag, Building2, Wrench, Star, Image } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useToast } from '@/components/ui/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function TicketDetail() {
  const { user } = useOutletContext();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [ratingOpen, setRatingOpen] = useState(false);
  const [ratingLoading, setRatingLoading] = useState(false);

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

  const updateMutation = useMutation({
    mutationFn: (data) => base44.entities.Ticket.update(ticketId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket', ticketId] });
      toast({ title: 'Chamado atualizado!' });
    },
  });

  const handleAssign = () => {
    updateMutation.mutate({
      technician_id: user?.id,
      technician_name: user?.full_name,
      status: 'em_atendimento',
    });
    base44.entities.TicketMessage.create({
      ticket_id: ticketId,
      sender_name: 'Sistema',
      sender_email: 'system',
      sender_role: 'system',
      message: `🔧 ${user?.full_name} assumiu o chamado.`,
    });
  };

  const handleStatusChange = (newStatus) => {
    const data = { status: newStatus };
    if (newStatus === 'resolvido') data.resolved_at = new Date().toISOString();
    if (newStatus === 'encerrado') data.closed_at = new Date().toISOString();
    updateMutation.mutate(data);
    base44.entities.TicketMessage.create({
      ticket_id: ticketId,
      sender_name: 'Sistema',
      sender_email: 'system',
      sender_role: 'system',
      message: `📋 Status alterado para: ${statusLabels[newStatus]}`,
    });
  };

  const handleRating = async ({ rating: r, comment }) => {
    setRatingLoading(true);
    await base44.entities.TicketRating.create({
      ticket_id: ticketId,
      user_email: user?.email,
      rating: r,
      comment,
    });
    await base44.entities.Ticket.update(ticketId, { status: 'encerrado', closed_at: new Date().toISOString() });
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

  const isTech = user?.role === 'technician' || user?.role === 'manager';
  const isOwner = user?.email === ticket.user_email;
  const canRate = isOwner && ticket.status === 'resolvido' && (!rating || rating.length === 0);
  const hasRating = rating && rating.length > 0;

  return (
    <div className="p-4 lg:p-8 max-w-4xl mx-auto space-y-5">
      <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="mb-2">
        <ArrowLeft className="w-4 h-4 mr-1" /> Voltar
      </Button>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-muted-foreground">#{ticket.protocol}</p>
          <h1 className="text-xl font-bold mt-1">{ticket.title}</h1>
        </div>
        <div className="flex gap-2">
          <StatusBadge status={ticket.status} />
          <PriorityBadge priority={ticket.priority} />
        </div>
      </div>

      {/* Info + Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <Tabs defaultValue="chat">
            <TabsList className="mb-4">
              <TabsTrigger value="chat">Chat</TabsTrigger>
              <TabsTrigger value="detalhes">Detalhes</TabsTrigger>
              {ticket.attachments?.length > 0 && <TabsTrigger value="anexos">Anexos</TabsTrigger>}
            </TabsList>

            <TabsContent value="chat">
              <Card>
                <TicketChat ticketId={ticketId} user={user} />
              </Card>
            </TabsContent>

            <TabsContent value="detalhes">
              <Card>
                <CardContent className="p-5 space-y-3">
                  <p className="text-sm">{ticket.description}</p>
                  <div className="grid grid-cols-2 gap-3 pt-3 border-t">
                    <InfoItem icon={Tag} label="Categoria" value={categoryLabels[ticket.category]} />
                    <InfoItem icon={User} label="Solicitante" value={ticket.user_name} />
                    <InfoItem icon={Building2} label="Setor" value={ticket.sector || '—'} />
                    <InfoItem icon={Wrench} label="Técnico" value={ticket.technician_name || 'Não atribuído'} />
                    <InfoItem icon={Calendar} label="Abertura" value={format(new Date(ticket.created_date), "dd/MM/yyyy HH:mm", { locale: ptBR })} />
                    {ticket.resolved_at && <InfoItem icon={Calendar} label="Resolução" value={format(new Date(ticket.resolved_at), "dd/MM/yyyy HH:mm", { locale: ptBR })} />}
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
          {isTech && ticket.status !== 'encerrado' && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Ações do Técnico</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {!ticket.technician_id && (
                  <Button className="w-full" size="sm" onClick={handleAssign}>
                    <Wrench className="w-4 h-4 mr-2" />
                    Assumir Chamado
                  </Button>
                )}
                <Select value={ticket.status} onValueChange={handleStatusChange}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(statusLabels).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
        </div>
      </div>

      <RatingDialog open={ratingOpen} onOpenChange={setRatingOpen} onSubmit={handleRating} loading={ratingLoading} />
    </div>
  );
}

function InfoItem({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="w-4 h-4 text-muted-foreground mt-0.5" />
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}