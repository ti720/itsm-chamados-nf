import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    // A função só pode ser acionada por uma sessão autenticada.
    const authUser = await base44.auth.me().catch((error) => {
      if (error.status === 401) return null;
      throw error;
    });
    if (!authUser?.id || !authUser.email) {
      return Response.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const ticketId = body?.ticketId;
    const requestedStatus = body?.status;

    if (typeof ticketId !== 'string' || !ticketId.trim()) {
      return Response.json({ error: 'ticketId ausente' }, { status: 400 });
    }

    const terminalStatuses = [
      'encerrado',
      'encerrado_usuario',
      'encerrado_tecnico',
      'cancelado',
    ];
    if (!terminalStatuses.includes(requestedStatus)) {
      return Response.json({ error: 'Status de encerramento inválido' }, { status: 400 });
    }

    // Obtém o perfil e a situação do usuário no cadastro oficial do app.
    const appUser = await base44.asServiceRole.entities.User.get(authUser.id)
      .catch((error) => (error.status === 404 ? null : Promise.reject(error)));
    if (!appUser || (appUser.status && appUser.status !== 'active')) {
      return Response.json({ error: 'Usuário não autorizado' }, { status: 403 });
    }

    const isRequester = appUser.role === 'user';
    const isStaff = appUser.role === 'technician' || appUser.role === 'manager';
    const canRequestStatus = isRequester
      ? ['encerrado', 'encerrado_usuario'].includes(requestedStatus)
      : isStaff && ['encerrado_tecnico', 'cancelado'].includes(requestedStatus);

    if (!canRequestStatus) {
      return Response.json({ error: 'Sem permissão para notificar este encerramento' }, { status: 403 });
    }

    // A atualização de status de uma das telas é disparada sem await.
    // Aguarda brevemente a persistência e confirma o estado real no banco.
    let ticket = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      ticket = await base44.asServiceRole.entities.Ticket.get(ticketId)
        .catch((error) => (error.status === 404 ? null : Promise.reject(error)));

      if (!ticket) {
        return Response.json({ error: 'Chamado não encontrado' }, { status: 404 });
      }
      if (ticket.status === requestedStatus && ticket.closed_at) break;
      if (attempt < 4) await new Promise((resolve) => setTimeout(resolve, 250));
    }

    if (ticket.status !== requestedStatus || !ticket.closed_at) {
      return Response.json({ error: 'O chamado ainda não está encerrado neste status' }, { status: 409 });
    }

    const requesterEmail = String(ticket.user_email || '').trim().toLowerCase();
    const callerEmail = String(authUser.email).trim().toLowerCase();

    if (isRequester && requesterEmail !== callerEmail) {
      return Response.json({ error: 'Você não é o solicitante deste chamado' }, { status: 403 });
    }

    // Se o registro identifica quem encerrou, ele deve corresponder à sessão autenticada.
    const recordedCloser = String(ticket.closed_by || '').trim().toLowerCase();
    if (recordedCloser && recordedCloser !== callerEmail) {
      return Response.json({ error: 'O encerramento foi registrado por outro usuário' }, { status: 403 });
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

    const baseName = appUser.full_name || authUser.full_name || authUser.email;
    const closedByLabel = isRequester
      ? `${baseName} (usuário)`
      : `${baseName} (técnico)`;

    await base44.asServiceRole.integrations.Core.SendEmail({
      to: ticket.user_email,
      template_name: 'TicketClosed',
      variables: {
        protocol: ticket.protocol || '—',
        ticket_title: ticket.title || '—',
        status: statusText[ticket.status],
        closed_by: closedByLabel,
        technician_name: ticket.technician_name || '—',
        reason: ticket.close_reason || 'Não informado',
        ticket_url: `https://norte-film-help.base44.app/chamado/${ticket.id}`,
      },
      category: 'transactional',
    });

    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error.message || 'Erro interno' }, { status: 500 });
  }
}