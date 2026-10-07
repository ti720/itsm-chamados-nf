import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { resolvePortariaPhone, publicPedidoFields, nowManausISO } from '../../shared/saidaServer.ts';

// Decisão pública (aprovar/recusar) de um Pedido de Saída pelo gestor, via link externo.
// A autenticação acontece pelo id do pedido (capability URL). O gestor é identificado
// pelos dados já gravados no próprio pedido (manager_name / manager_email).
export default async function (req) {
  try {
    const body = await req.json().catch(() => ({}));
    const id = body?.id;
    const decision = body?.decision;
    const refusalReason = (body?.refusal_reason || '').trim();

    if (!id || typeof id !== 'string') {
      return Response.json({ error: 'ID ausente' }, { status: 400 });
    }
    if (!['autorizada', 'recusada'].includes(decision)) {
      return Response.json({ error: 'Decisão inválida' }, { status: 400 });
    }
    if (decision === 'recusada' && !refusalReason) {
      return Response.json({ error: 'Motivo da recusa é obrigatório' }, { status: 400 });
    }

    const base44 = createClientFromRequest(req);
    let pedido;
    try {
      pedido = await base44.asServiceRole.entities.PedidoSaida.get(id);
    } catch {
      return Response.json({ error: 'Pedido não encontrado' }, { status: 404 });
    }
    if (pedido.status !== 'aguardando_autorizacao') {
      return Response.json({ error: 'Pedido já decidido' }, { status: 409 });
    }

    const updated = await base44.asServiceRole.entities.PedidoSaida.update(id, {
      status: decision,
      decided_at: nowManausISO(),
      decided_by_name: pedido.manager_name,
      decided_by_email: pedido.manager_email,
      refusal_reason: decision === 'recusada' ? refusalReason : null,
    });

    const portariaPhone = await resolvePortariaPhone(base44);
    return Response.json({ ok: true, pedido: publicPedidoFields(updated, portariaPhone) });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}