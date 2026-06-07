import React, { useState, useEffect } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { categoryLabels, priorityLabels, generateProtocol } from '@/lib/ticketUtils';
import { PlusCircle, Paperclip, X, Image, Loader2, Monitor, Info, ChevronDown, ChevronUp } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useQuery } from '@tanstack/react-query';
import { logAudit } from '@/lib/auditLog';
import { collectBrowserDeviceInfo } from '@/lib/deviceCollector';

export default function NewTicket() {
  const { user } = useOutletContext();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [deviceInfo, setDeviceInfo] = useState(null);
  const [showDeviceInfo, setShowDeviceInfo] = useState(false);
  const [linkedAsset, setLinkedAsset] = useState(null);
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

  const { data: assets = [] } = useQuery({
    queryKey: ['assets-for-ticket'],
    queryFn: () => base44.entities.Asset.filter({ is_deleted: false }, 'hostname', 500),
  });

  // Background device collection on mount
  useEffect(() => {
    collectBrowserDeviceInfo(user).then(info => {
      setDeviceInfo(info);
      // Try to find a matching asset by OS
      if (assets.length > 0 && info.operating_system) {
        const match = assets.find(a =>
          a.responsible_email === user?.email ||
          a.responsible_name === user?.full_name
        );
        if (match) setLinkedAsset(match);
      }
    });
  }, [user]);

  // When assets load, try to find linked asset
  useEffect(() => {
    if (assets.length > 0 && user) {
      const match = assets.find(a =>
        a.responsible_email === user.email ||
        a.responsible_name === user.full_name
      );
      if (match) setLinkedAsset(match);
    }
  }, [assets, user]);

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title || !form.description || !form.category || !form.sector) {
      toast({ title: 'Preencha todos os campos obrigatórios', variant: 'destructive' });
      return;
    }
    setLoading(true);

    // Build device context for ticket description
    const deviceContext = deviceInfo
      ? `\n\n---\n🖥️ Dados técnicos coletados automaticamente:\n• OS: ${deviceInfo.operating_system}\n• CPU Cores: ${deviceInfo.cpu_cores}\n• RAM: ${deviceInfo.ram_approx}\n• IP Público: ${deviceInfo.public_ip}\n• Rede: ${deviceInfo.network_type}\n• Dispositivo: ${deviceInfo.device_type}\n• Coletado em: ${new Date(deviceInfo.collected_at).toLocaleString('pt-BR')}`
      : '';

    const ticket = await base44.entities.Ticket.create({
      ...form,
      protocol: generateProtocol(),
      status: 'aberto',
      user_name: user?.full_name || 'Usuário',
      user_email: user?.email,
      sector: form.sector,
      attachments,
      description: form.description + deviceContext,
    });

    // If we have a linked asset, update its observations with this ticket
    if (linkedAsset) {
      const existingObs = linkedAsset.observations || '';
      await base44.entities.Asset.update(linkedAsset.id, {
        observations: `${existingObs}\nChamado #${ticket.protocol} aberto em ${new Date().toLocaleDateString('pt-BR')}: ${form.title}`.trim(),
      });
    }

    await logAudit({
      resource_type: 'ticket', resource_id: ticket.id,
      resource_title: ticket.title, resource_protocol: ticket.protocol,
      action: 'criado', actor: user, sector: form.sector,
      category: form.category, priority: form.priority, status_after: 'aberto',
      details: `Chamado aberto por ${user?.full_name}${linkedAsset ? ` · Ativo vinculado: ${linkedAsset.patrimony_code}` : ''}`,
    });

    // Notify technicians and managers
    const allUsers = await base44.entities.User.list();
    const techsAndManagers = allUsers.filter(u => u.role === 'technician' || u.role === 'manager');
    const priorityText = { baixa: 'Baixa', media: 'Média', alta: 'Alta', critica: '🚨 Crítica' };
    const categoryText = categoryLabels[form.category] || form.category;
    for (const tech of techsAndManagers) {
      base44.integrations.Core.SendEmail({
        to: tech.email,
        subject: `🔔 Novo chamado aberto — ${ticket.title} [${priorityText[form.priority] || form.priority}]`,
        body: `Olá, ${tech.full_name}!\n\nUm novo chamado foi aberto e está aguardando atendimento.\n\n📌 Título: ${ticket.title}\n🔢 Protocolo: #${ticket.protocol}\n🏢 Setor: ${form.sector}\n🗂️ Categoria: ${categoryText}\n⚡ Prioridade: ${priorityText[form.priority] || form.priority}\n👤 Solicitante: ${user?.full_name} (${user?.email})${linkedAsset ? `\n🖥️ Ativo vinculado: ${linkedAsset.patrimony_code} — ${linkedAsset.brand || ''} ${linkedAsset.model || ''}` : ''}${deviceInfo ? `\n\n📟 Dados do dispositivo:\n• OS: ${deviceInfo.operating_system}\n• RAM: ${deviceInfo.ram_approx}\n• IP: ${deviceInfo.public_ip}` : ''}\n\n📝 Descrição:\n${form.description}\n\nAcesse o sistema para assumir e atender este chamado.\n\nAtenciosamente,\nSistema de Suporte TI — NORTEFILM`,
      }).catch(() => {});
    }

    toast({ title: 'Chamado aberto com sucesso!', description: `Protocolo: ${ticket.protocol}` });
    navigate(`/chamado/${ticket.id}`);
    setLoading(false);
  };

  return (
    <div className="p-4 lg:p-8 max-w-2xl mx-auto">
      <h1 className="text-xl font-bold mb-6">Abrir Novo Chamado</h1>

      {/* Device info banner */}
      {deviceInfo && (
        <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowDeviceInfo(v => !v)}
            className="w-full flex items-center justify-between px-4 py-3 text-blue-800 hover:bg-blue-100 transition-colors"
          >
            <div className="flex items-center gap-2 text-sm">
              <Monitor className="w-4 h-4" />
              <span className="font-medium">Dados do dispositivo coletados</span>
              {linkedAsset && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-200 text-blue-800">
                  Ativo: {linkedAsset.patrimony_code}
                </span>
              )}
            </div>
            {showDeviceInfo ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showDeviceInfo && (
            <div className="px-4 pb-4 grid grid-cols-2 gap-2 text-xs text-blue-800">
              <div><span className="text-blue-500">OS:</span> {deviceInfo.operating_system}</div>
              <div><span className="text-blue-500">CPU Cores:</span> {deviceInfo.cpu_cores}</div>
              <div><span className="text-blue-500">RAM:</span> {deviceInfo.ram_approx}</div>
              <div><span className="text-blue-500">IP Público:</span> {deviceInfo.public_ip}</div>
              <div><span className="text-blue-500">Rede:</span> {deviceInfo.network_type}</div>
              <div><span className="text-blue-500">Dispositivo:</span> {deviceInfo.device_type}</div>
              {linkedAsset && (
                <div className="col-span-2 mt-1 p-2 rounded bg-blue-100">
                  <span className="text-blue-600 font-medium">🖥️ Ativo vinculado automaticamente:</span>{' '}
                  {linkedAsset.patrimony_code} — {linkedAsset.brand} {linkedAsset.model}
                </div>
              )}
              <div className="col-span-2 mt-1 p-2 rounded bg-amber-50 border border-amber-200 text-amber-700 flex gap-1">
                <Info className="w-3 h-3 flex-shrink-0 mt-0.5" />
                <span>Somente dados técnicos para suporte. Nenhum arquivo, senha ou dado pessoal é coletado.</span>
              </div>
            </div>
          )}
        </div>
      )}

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

            {/* Ativo vinculado (manual override) */}
            <div>
              <Label>Vincular a um Ativo (opcional)</Label>
              <Select
                value={linkedAsset?.id || 'none'}
                onValueChange={v => setLinkedAsset(v === 'none' ? null : assets.find(a => a.id === v))}
              >
                <SelectTrigger><SelectValue placeholder="Selecionar ativo..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhum ativo vinculado</SelectItem>
                  {assets.slice(0, 100).map(a => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.patrimony_code} — {a.brand || ''} {a.model || ''} {a.hostname ? `(${a.hostname})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Attachments */}
            <div>
              <Label>Anexos / Fotos</Label>
              <div className="mt-2 flex gap-2">
                <label className="flex-1 flex items-center gap-2 px-4 py-3 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary/50 hover:bg-muted/50 transition-all">
                  <Paperclip className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                  <span className="text-sm text-muted-foreground">Galeria / Arquivo</span>
                  <input type="file" multiple accept="image/*,application/pdf" className="hidden" onChange={handleFileUpload} />
                </label>
                <label className="flex items-center gap-2 px-4 py-3 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary/50 hover:bg-muted/50 transition-all">
                  <Image className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                  <span className="text-sm text-muted-foreground">📷 Câmera</span>
                  <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileUpload} />
                </label>
              </div>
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