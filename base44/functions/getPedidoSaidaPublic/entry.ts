import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { resolvePortariaPhone, publicPedidoFields } from '../../shared/saidaServer.ts';

// Leitura pública de um Pedido de Saída para validação externa pelo gestor.
// A autenticação acontece pelo próprio id do pedido (capability URL — 24 hex não adivinhável).
export default async function (req) {
  try {
    const body = await req.json().catch(() => ({}));
    const id = body?.id;
    if (!id || typeof id !== 'string') {
      return Response.json({ error: 'ID ausente' }, { status: 400 });
    }
    const base44 = createClientFromRequest(req);
    let pedido;
    try {
      pedido = await base44.asServiceRole.entities.PedidoSaida.get(id);
    } catch {
      return Response.json({ error: 'Pedido não encontrado' }, { status: 404 });
    }
    const portariaPhone = await resolvePortariaPhone(base44);
    return Response.json(publicPedidoFields(pedido, portariaPhone));
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}