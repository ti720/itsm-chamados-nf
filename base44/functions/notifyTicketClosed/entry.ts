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

    const subject = `✅ Chamado #${ticket.protocol} encerrado — ${ticket.title}`;
    const text =
      `Olá, ${ticket.user_name || 'Usuário'}!\n\n` +
      `Seu chamado foi encerrado.\n\n` +
      `📌 Título: ${ticket.title}\n` +
      `🔢 Protocolo: #${ticket.protocol}\n` +
      `📋 Status: ${statusText[status] || status || 'Encerrado'}\n` +
      `👤 Encerrado por: ${closedByLabel || '—'}\n` +
      (ticket.technician_name ? `🔧 Técnico responsável: ${ticket.technician_name}\n` : '') +
      (reason ? `📝 Motivo: ${reason}\n` : '') +
      `\nCaso precise de mais suporte, abra um novo chamado.\n\n` +
      `Atenciosamente,\nEquipe de Suporte TI — NORTEFILM`;

    await base44.asServiceRole.integrations.Core.SendEmail({
      to: ticket.user_email,
      subject,
      body: text,
    });

    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}