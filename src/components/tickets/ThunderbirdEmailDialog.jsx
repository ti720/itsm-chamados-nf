import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { categoryLabels, statusLabels } from '@/lib/ticketUtils';
import { formatManausDateTime } from '@/lib/timeService';
import { Mail, Copy, AlertTriangle } from 'lucide-react';

function buildMailto(to, subject, body) {
  return `mailto:${encodeURIComponent(to || '')}?subject=${encodeURIComponent(subject || '')}&body=${encodeURIComponent(body || '')}`;
}

function buildDefaultBody(ticket) {
  const lines = [
    `Olá ${ticket.user_name || ''},`,
    '',
    `Referente ao chamado #${ticket.protocol} — ${ticket.title}.`,
    '',
    `Categoria: ${categoryLabels[ticket.category] || ticket.category || '—'}`,
    `Prioridade: ${ticket.priority || '—'}`,
    `Status: ${statusLabels[ticket.status] || ticket.status || '—'}`,
    `Abertura: ${formatManausDateTime(ticket.created_date)}`,
    `Técnico: ${ticket.technician_name || 'Não atribuído'}`,
    '',
    'Descrição:',
    ticket.description || '—',
    '',
    `Acompanhe o chamado: ${window.location.origin}/chamado/${ticket.id}`,
  ];
  return lines.join('\n');
}

export default function ThunderbirdEmailDialog({ open, onOpenChange, ticket }) {
  const { toast } = useToast();
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    if (!open || !ticket) return;
    setTo(ticket.user_email || '');
    setSubject(`[#${ticket.protocol}] ${ticket.title}`);
    setBody(buildDefaultBody(ticket));
    setOpened(false);
  }, [open, ticket]);

  const handleOpenThunderbird = () => {
    window.location.href = buildMailto(to, subject, body);
    setOpened(true);
  };

  const handleCopy = async () => {
    const text = `Para: ${to}\nAssunto: ${subject}\n\n${body}`;
    await navigator.clipboard.writeText(text);
    toast({ title: 'Dados do e-mail copiados' });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="w-5 h-5" /> Enviar por e-mail
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="mail-to">Para</Label>
            <Input id="mail-to" value={to} onChange={(e) => setTo(e.target.value)} placeholder="destinatario@empresa.com" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mail-subject">Assunto</Label>
            <Input id="mail-subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mail-body">Mensagem</Label>
            <Textarea
              id="mail-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="min-h-[180px] text-sm"
            />
          </div>

          {opened && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 space-y-2">
              <p className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                O rascunho foi enviado ao seu aplicativo de e-mail padrão. Se o Thunderbird não abriu, copie os dados
                abaixo e cole na mensagem.
              </p>
              <Button type="button" variant="outline" size="sm" className="bg-white" onClick={handleCopy}>
                <Copy className="w-4 h-4 mr-2" /> Copiar dados do e-mail
              </Button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Fechar
            </Button>
            <Button type="button" onClick={handleOpenThunderbird}>
              <Mail className="w-4 h-4 mr-2" /> Abrir no Thunderbird
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}