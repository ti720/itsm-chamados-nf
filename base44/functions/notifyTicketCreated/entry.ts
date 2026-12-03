import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { ticketId, title, protocol, sector, category, priority, description, userName, userEmail } = body;

    if (!ticketId || !title) {
      return Response.json({ error: 'Dados do chamado incompletos' }, { status: 400 });
    }

    // Lista todos os usuários como service role (contorna restrição de admin)
    const allUsers = await base44.asServiceRole.entities.User.list();
    // Notificação exclusiva ao Gestor de TI em toda abertura de chamado.
    const recipients = allUsers.filter(u => u.role === 'manager');

    const priorityText = { baixa: 'Baixa', media: 'Média', alta: 'Alta', critica: '🚨 Crítica' };
    const categoryText = {
      internet_wifi: 'Internet / Wi-Fi',
      computador: 'Computador',
      impressora: 'Impressora',
      email: 'E-mail',
      sistemas: 'Sistemas',
      acessos_senhas: 'Acessos / Senhas',
      telefonia: 'Telefonia',
      outros: 'Outros',
    };

    const variables = {
      protocol,
      ticket_title: title,
      sector: sector || 'Não informado',
      category: categoryText[category] || category || '—',
      priority: priorityText[priority] || priority || '—',
      requester_name: userName || '—',
      requester_email: userEmail || '',
      description: description || 'Sem descrição informada.',
      ticket_url: `https://norte-film-help.base44.app/chamado/${ticketId}`,
    };

    let sent = 0;
    let failed = 0;
    for (const recipient of recipients) {
      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: recipient.email,
          template_name: 'TicketCreated',
          variables,
          category: 'transactional',
        });
        sent++;
      } catch (e) {
        failed++;
      }
    }

    return Response.json({ ok: true, sent, failed, totalRecipients: recipients.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}