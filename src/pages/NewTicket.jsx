import React, { useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { categoryLabels, priorityLabels, generateProtocol } from '@/lib/ticketUtils';
import { PlusCircle, Paperclip, X, Image, Loader2, CheckCircle2, Eye } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useQuery } from '@tanstack/react-query';
import { logAudit } from '@/lib/auditLog';
import AudioAttachInput from '@/components/tickets/AudioAttachInput';
import AudioPlayer, { isAudioUrl } from '@/components/tickets/AudioPlayer';

export default function NewTicket() {
  const { user } = useOutletContext();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(null);
  const [attachments, setAttachments] = useState([]);
  const [audioAttachments, setAudioAttachments] = useState([]);
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: '',
    priority: 'media',
    sector: user?.sector || '',
  });

  const { data: sectors = [] } = useQuery({
    queryKey: ['sectors'],
    queryFn: () => base44.entities.Sector.list('name', 100),
  });

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    for (const file of files) {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setAttachments(prev => [...prev, file_url]);
    }
  };

  const removeAttachment = (index) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleAudioAttached = (url, transcription) => {
    setAudioAttachments(prev => [...prev, { url, transcription }]);
  };

  const removeAudioAttachment = (index) => {
    setAudioAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title || !form.description || !form.category || !form.sector) {
      toast({ title: 'Preencha todos os campos obrigatórios', variant: 'destructive' });
      return;
    }
    setLoading(true);
    let ticket;
    try {
      ticket = await base44.entities.Ticket.create({
        ...form,
        protocol: generateProtocol(),
        status: 'aberto',
        user_name: user?.full_name || 'Usuário',
        user_email: user?.email,
        sector: form.sector,
        attachments,
      });
    } catch (e) {
      toast({ title: 'Erro ao abrir chamado', description: 'Tente novamente.', variant: 'destructive' });
      setLoading(false);
      return;
    }

    // Confirmação imediata — nada abaixo impede o aviso de sucesso
    toast({ title: 'Chamado aberto com sucesso!', description: `Protocolo: ${ticket.protocol}` });
    setSuccess(ticket);

    // Ações secundárias (auditoria, mensagem de sistema, notificações) — best-effort
    (async () => {
      try {
        await logAudit({ resource_type: 'ticket', resource_id: ticket.id, resource_title: ticket.title, resource_protocol: ticket.protocol, action: 'criado', actor: user, sector: form.sector, category: form.category, priority: form.priority, status_after: 'aberto', details: `Chamado aberto por ${user?.full_name}` });
      } catch (e) {}

      try {
        await base44.entities.TicketMessage.create({
          ticket_id: ticket.id,
          ticket_owner_email: user?.email,
          sender_name: 'Sistema',
          sender_email: user?.email,
          sender_role: 'system',
          message: `✅ Chamado aberto por ${user?.full_name}.`,
        });
      } catch (e) {}

      // Publica áudios gravados na abertura — bloco independente (não bloqueado por auditoria)
      for (const audio of audioAttachments) {
        try {
          let msg = '🎙️ Mensagem de áudio (enviada na abertura)';
          if (audio.transcription) {
            msg += `\n\n📝 Transcrição automática:\n${audio.transcription}`;
          }
          await base44.entities.TicketMessage.create({
            ticket_id: ticket.id,
            ticket_owner_email: user?.email,
            sender_name: user?.full_name,
            sender_email: user?.email,
            sender_role: 'user',
            message: msg,
            attachment_url: audio.url,
          });
        } catch (e) {
          console.error('Erro ao publicar áudio no chamado:', e);
        }
      }

      try {
        const allUsers = await base44.entities.User.list();
        const techsAndManagers = allUsers.filter(u => u.role === 'technician' || u.role === 'manager');
        const priorityText = { baixa: 'Baixa', media: 'Média', alta: 'Alta', critica: '🚨 Crítica' };
        const categoryText = categoryLabels[form.category] || form.category;
        for (const tech of techsAndManagers) {
          base44.integrations.Core.SendEmail({
            to: tech.email,
            subject: `🔔 Novo chamado aberto — ${ticket.title} [${priorityText[form.priority] || form.priority}]`,
            body: `Olá, ${tech.full_name}!\n\nUm novo chamado foi aberto e está aguardando atendimento.\n\n📌 Título: ${ticket.title}\n🔢 Protocolo: #${ticket.protocol}\n🏢 Setor: ${form.sector}\n🗂️ Categoria: ${categoryText}\n⚡ Prioridade: ${priorityText[form.priority] || form.priority}\n👤 Solicitante: ${user?.full_name} (${user?.email})\n\n📝 Descrição:\n${form.description}\n\nAcesse o sistema para assumir e atender este chamado.\n\nAtenciosamente,\nSistema de Suporte TI — NORTEFILM`,
          }).catch(() => {});
        }
      } catch (e) {}
    })();

    setLoading(false);
  };

  const resetForm = () => {
    setSuccess(null);
    setForm({ title: '', description: '', category: '', priority: 'media', sector: user?.sector || '' });
    setAttachments([]);
    setAudioAttachments([]);
  };

  if (success) {
    return (
      <div className="p-4 lg:p-8 max-w-2xl mx-auto">
        <Card className="border-success/30">
          <CardContent className="p-8 text-center">
            <div className="w-16 h-16 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-9 h-9 text-success" />
            </div>
            <h2 className="text-xl font-bold mb-1">Chamado aberto com sucesso!</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Seu chamado foi registrado e a equipe de TI foi notificada.
            </p>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-muted mb-6">
              <span className="text-sm text-muted-foreground">Protocolo:</span>
              <span className="font-bold text-primary">#{success.protocol}</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button onClick={() => navigate(`/chamado/${success.id}`)}>
                <Eye className="w-4 h-4 mr-2" /> Ver Chamado
              </Button>
              <Button variant="outline" onClick={resetForm}>
                <PlusCircle className="w-4 h-4 mr-2" /> Abrir Outro
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-8 max-w-2xl mx-auto">
      <h1 className="text-xl font-bold mb-6">Abrir Novo Chamado</h1>
      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <Label htmlFor="title">Título *</Label>
              <Input
                id="title"
                placeholder="Descreva brevemente o problema"
                value={form.title}
                onChange={e => setForm({ ...form, title: e.target.value })}
              />
            </div>

            <div>
              <Label htmlFor="description">Descrição *</Label>
              <Textarea
                id="description"
                placeholder="Detalhe o problema encontrado..."
                rows={4}
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <div>
              <Label>Setor *</Label>
              <Select value={form.sector} onValueChange={v => setForm({ ...form, sector: v })}>
                <SelectTrigger><SelectValue placeholder="Selecione o setor" /></SelectTrigger>
                <SelectContent>
                  {sectors.filter(s => s.active !== false).map(s => (
                    <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>
                  ))}
                  <SelectItem value="Outros">Outros</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Categoria *</Label>
                <Select value={form.category} onValueChange={v => setForm({ ...form, category: v })}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(categoryLabels).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Prioridade</Label>
                <Select value={form.priority} onValueChange={v => setForm({ ...form, priority: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(priorityLabels).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Attachments */}
            <div>
              <Label>Anexos / Fotos</Label>
              <div className="mt-2 flex gap-2">
                {/* Galeria / arquivos */}
                <label className="flex-1 flex items-center gap-2 px-4 py-3 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary/50 hover:bg-muted/50 transition-all">
                  <Paperclip className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                  <span className="text-sm text-muted-foreground">Galeria / Arquivo</span>
                  <input type="file" multiple accept="image/*,application/pdf" className="hidden" onChange={handleFileUpload} />
                </label>
                {/* Câmera direta */}
                <label className="flex items-center gap-2 px-4 py-3 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary/50 hover:bg-muted/50 transition-all">
                  <Image className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                  <span className="text-sm text-muted-foreground">📷 Câmera</span>
                  <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileUpload} />
                </label>
              </div>
              {/* Gravação de áudio */}
              <div className="mt-2">
                <AudioAttachInput onAttached={handleAudioAttached} />
              </div>
              {audioAttachments.length > 0 && (
                <div className="flex flex-col gap-2 mt-3">
                  {audioAttachments.map((audio, i) => (
                    <div key={i} className="relative flex items-center gap-3 p-2 rounded-lg border bg-muted/30">
                      <AudioPlayer url={audio.url} />
                      {audio.transcription && (
                        <span className="text-xs text-muted-foreground italic truncate flex-1">📝 {audio.transcription}</span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeAudioAttachment(i)}
                        className="w-5 h-5 bg-destructive text-white rounded-full flex items-center justify-center flex-shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {attachments.map((url, i) => (
                    <div key={i} className="relative group">
                      <img src={url} alt="" className="w-20 h-20 rounded-lg object-cover border" />
                      <button
                        type="button"
                        onClick={() => removeAttachment(i)}
                        className="absolute -top-2 -right-2 w-5 h-5 bg-destructive text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <PlusCircle className="w-4 h-4 mr-2" />
              )}
              Abrir Chamado
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}