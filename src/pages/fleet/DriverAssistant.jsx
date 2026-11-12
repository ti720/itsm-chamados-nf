import React, { useEffect, useState } from 'react';
import { Bot, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { base44 } from '@/api/base44Client';
import { fleetApi } from '@/lib/fleetApi';

const RULES = `Você é o assistente do Driver-Nortefilm e apoia motoristas com orientações sobre o uso do veículo e a viagem.
Regras obrigatórias:
- Responda apenas com orientações gerais de uso, segurança, conservação e procedimentos.
- NUNCA invente dados operacionais (reservas, quilometragens, abastecimentos, aprovações, prazos). Use somente os dados reais fornecidos abaixo.
- NUNCA aprove reservas, altere registros ou tome decisões administrativas. Nesses casos, oriente o motorista a falar com a gestão da frota.
- Se a informação não estiver disponível, diga que não possui o dado e indique quem pode ajudar.
- Responda em português do Brasil, de forma curta e objetiva.`;

export default function DriverAssistant() {
  const [context, setContext] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fleetApi.trips
      .board()
      .then((board) => setContext(board?.activeTrip || null))
      .catch(() => setContext(null));
  }, []);

  const send = async (event) => {
    event.preventDefault();
    const question = input.trim();
    if (!question || sending) return;
    setSending(true);
    setError('');
    setMessages((prev) => [...prev, { role: 'user', text: question }]);
    setInput('');
    try {
      const tripLine = context
        ? `Viagem atual: veículo ${context.vehicle_plate || '—'} (${context.vehicle_label || '—'}), destino ${context.destination || '—'}, início ${context.started_at || '—'}, KM inicial ${context.start_odometer ?? '—'}, combustível ${context.start_fuel_percent ?? '—'}%.`
        : 'Nenhuma viagem em andamento.';
      const prompt = `${RULES}\n\n${tripLine}\n\nPergunta do motorista: ${question}`;
      const answer = await base44.integrations.Core.InvokeLLM({ prompt });
      setMessages((prev) => [...prev, { role: 'assistant', text: String(answer) }]);
    } catch (err) {
      setError(err.message || 'Não foi possível consultar o assistente agora.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center gap-2">
        <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
          <Bot className="w-4 h-4" />
        </span>
        <div>
          <h1 className="text-base font-semibold">Assistente Gemini</h1>
          <p className="text-[11px] text-muted-foreground">Orientações sobre o veículo e a viagem</p>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-muted/40 p-3 text-[11px] text-muted-foreground">
        O assistente não aprova reservas, não altera registros e não substitui a gestão da frota. Ele usa apenas os
        dados reais da sua viagem atual.
      </div>

      <div className="space-y-2">
        {messages.length === 0 && (
          <Card className="border-dashed shadow-none">
            <CardContent className="p-5 text-center text-[11px] text-muted-foreground">
              Exemplos: “como proceder se a luz de óleo acender?”, “posso abastecer com etanol?”.
            </CardContent>
          </Card>
        )}
        {messages.map((message, index) => (
          <div
            key={index}
            className={`rounded-xl p-3 text-xs whitespace-pre-wrap ${
              message.role === 'user'
                ? 'bg-primary text-primary-foreground ml-8'
                : 'bg-muted mr-8'
            }`}
          >
            {message.text}
          </div>
        ))}
        {sending && (
          <div className="bg-muted mr-8 rounded-xl p-3 text-xs flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Consultando...
          </div>
        )}
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}

      <form onSubmit={send} className="flex items-end gap-2">
        <Textarea
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Escreva sua dúvida"
          className="text-xs"
        />
        <Button type="submit" size="icon" disabled={sending || !input.trim()}>
          <Send className="w-4 h-4" />
        </Button>
      </form>
    </div>
  );
}