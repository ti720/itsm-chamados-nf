import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Envia o e-mail de encerramento ao SOLICITANTE do chamado (somente no encerramento).
// Busca o chamado como service role para obter destinatário e dados, e usa o contexto
// de encerramento (status / quem encerrou / motivo) repassado pelo frontend.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const { ticketId, status, closedByLabel, reason } = body;

    if (!ticketId || typeof ticketId !== 'string') {
      return Response.json({ error: 'ticketId ausente' }, { status: 400 });
    }

    let ticket;
    try {
      ticket = await base44.asServiceRole.entities.Ticket.get(ticketId);
    } catch {
      return Response.json({ error: 'Chamado não encontrado' }, { status: 404 });
    }
    if (!ticket.user_email) {
      return Response.json({ ok: true, skipped: 'sem solicitante' });
    }

    const statusText = {
      encerrado: 'Encerrado',
      encerrado_usuario: 'Encerrado pelo Usuário',
      encerrado_tecnico: 'Encerrado pelo Técnico',
      cancelado: 'Cancelado',
    };

    await base44.asServiceRole.integrations.Core.SendEmail({
      to: ticket.user_email,
      template_name: 'TicketClosed',
      variables: {
        protocol: ticket.protocol || '—',
        ticket_title: ticket.title || '—',
        status: statusText[status] || status || 'Encerrado',
        closed_by: closedByLabel || '—',
        technician_name: ticket.technician_name || '—',
        reason: reason || 'Não informado',
        ticket_url: `https://norte-film-help.base44.app/chamado/${ticket.id}`,
      },
      category: 'transactional',
    });

    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}