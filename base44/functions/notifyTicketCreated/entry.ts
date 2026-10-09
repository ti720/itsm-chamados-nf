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

    const subject = `🔔 Novo chamado aberto — ${title} [${priorityText[priority] || priority}]`;
    const emailBody = `Olá!\n\nUm novo chamado foi aberto e está aguardando atendimento.\n\n📌 Título: ${title}\n🔢 Protocolo: #${protocol}\n🏢 Setor: ${sector || 'Não informado'}\n🗂️ Categoria: ${categoryText[category] || category}\n⚡ Prioridade: ${priorityText[priority] || priority}\n👤 Solicitante: ${userName} (${userEmail})\n\n📝 Descrição:\n${description || '(sem descrição)'}\n\nAcesse o sistema para assumir e atender este chamado.\n\nAtenciosamente,\nSistema de Suporte TI — NORTEFILM`;

    let sent = 0;
    let failed = 0;
    for (const recipient of recipients) {
      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: recipient.email,
          subject,
          body: emailBody,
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