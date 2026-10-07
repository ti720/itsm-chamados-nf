import React, { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Camera, Paperclip, X, Send } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { generateExitProtocol, normalizePhone } from '@/lib/saidaUtils';

// Combobox simples: digita, pesquisa nos cadastros existentes e seleciona.
function Autocomplete({ label, inputValue, onInputChange, onPick, suggestions, getLabel, getSub, placeholder, required }) {
  const [open, setOpen] = useState(false);
  const q = inputValue.toLowerCase().trim();
  const filtered = q
    ? suggestions.filter(s => {
        const l = getLabel(s).toLowerCase();
        const sub = getSub ? getSub(s).toLowerCase() : '';
        return l.includes(q) || sub.includes(q);
      })
    : suggestions;

  return (
    <div className="relative">
      <Label>{label}{required && ' *'}</Label>
      <Input
        value={inputValue}
        placeholder={placeholder}
        onChange={e => { onInputChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className="mt-1"
      />
      {open && filtered.length > 0 && (
        <div className="absolute z-30 mt-1 w-full max-h-56 overflow-y-auto rounded-md border bg-popover shadow-md">
          {filtered.slice(0, 50).map(s => (
            <button
              type="button"
              key={s.id || getLabel(s)}
              onMouseDown={() => { onPick(s); setOpen(false); }}
              className="flex w-full flex-col items-start px-3 py-2 text-left text-sm hover:bg-accent"
            >
              <span className="font-medium">{getLabel(s)}</span>
              {getSub && <span className="text-xs text-muted-foreground">{getSub(s)}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ExitRequestForm({ user, onSubmitted }) {
  const { toast } = useToast();
  const fileRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photoUrl, setPhotoUrl] = useState('');
  const [collabQuery, setCollabQuery] = useState(user?.full_name || '');
  const [deptQuery, setDeptQuery] = useState('');
  const [managerQuery, setManagerQuery] = useState('');
  const [form, setForm] = useState({
    collaborator_name: user?.full_name || '',
    collaborator_email: user?.email || '',
    collaborator_id: user?.id || '',
    collaborator_phone: '',
    department: '',
    manager_name: '',
    manager_email: '',
    manager_id: '',
    manager_phone: '',
    exit_date: '',
    exit_time: '',
    reason: '',
    observations: '',
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => base44.entities.User.list(),
  });
  const { data: sectors = [] } = useQuery({
    queryKey: ['sectors'],
    queryFn: () => base44.entities.Sector.list('name', 100),
  });
  const { data: colaboradores = [] } = useQuery({
    queryKey: ['colaboradores'],
    queryFn: () => base44.entities.Colaborador.list('nome', 500),
  });

  const activeUsers = useMemo(() => users.filter(u => u.status !== 'inactive'), [users]);
  const managers = useMemo(() => activeUsers.filter(u => u.role === 'manager'), [activeUsers]);
  const activeSectors = useMemo(() => sectors.filter(s => s.active !== false), [sectors]);

  // Combina usuários do sistema com colaboradores importados via CSV,
  // preservando o e-mail dos usuários cadastrados (para acesso ao próprio pedido).
  const collabSuggestions = useMemo(() => {
    const fromUsers = activeUsers.map(u => ({
      id: 'u_' + u.id,
      nome: u.full_name,
      email: u.email || '',
      whatsapp: u.phone || u.whatsapp || '',
      departamento: u.sector || '',
    }));
    const fromCsv = colaboradores.map(c => ({
      id: 'c_' + c.id,
      nome: c.nome,
      email: '',
      whatsapp: c.whatsapp || '',
      departamento: c.departamento || '',
      cargo: c.cargo || '',
    }));
    const seen = new Set();
    const merged = [];
    for (const s of [...fromUsers, ...fromCsv]) {
      const key = s.nome.toLowerCase().trim();
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(s);
    }
    return merged;
  }, [activeUsers, colaboradores]);

  const pickCollaborator = (s) => {
    setCollabQuery(s.nome);
    setForm(f => ({
      ...f,
      collaborator_name: s.nome,
      collaborator_email: s.email || '',
      collaborator_phone: s.whatsapp || '',
      department: s.departamento || f.department,
    }));
    if (s.departamento) setDeptQuery(s.departamento);
  };

  const pickDepartment = (s) => {
    const name = typeof s === 'string' ? s : s.name;
    setDeptQuery(name);
    setForm(f => ({ ...f, department: name }));
  };

  const pickManager = (u) => {
    setManagerQuery(u.full_name);
    setForm(f => ({
      ...f,
      manager_name: u.full_name,
      manager_email: u.email,
      manager_id: u.id,
      manager_phone: u.phone || u.whatsapp || '',
    }));
  };

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      setPhotoUrl(file_url);
    } catch {
      toast({ title: 'Erro ao enviar foto', variant: 'destructive' });
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.collaborator_name || !form.manager_email || !form.exit_date || !form.exit_time || !form.reason) {
      toast({ title: 'Preencha todos os campos obrigatórios', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      const created = await base44.entities.PedidoSaida.create({
        ...form,
        protocol: generateExitProtocol(),
        photo_url: photoUrl || null,
        status: 'aguardando_autorizacao',
      });
      // Abre WhatsApp do gestor com a mensagem formatada
      const phone = normalizePhone(form.manager_phone);
      if (phone) {
        const validateUrl = `https://norte-film-help.base44.app/validar-saida/${created.id}`;
        const msg =
          `Olá ${form.manager_name}, existe um novo Pedido de Saída pendente de sua autorização:\n` +
          `- Colaborador: ${form.collaborator_name}\n` +
          `- Departamento: ${form.department || '—'}\n` +
          `- Data da Saída: ${form.exit_date} às ${form.exit_time}\n` +
          `- Motivo: ${form.reason}\n\n` +
          `Acesse o link abaixo para validar o pedido:\n${validateUrl}`;
        window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
      } else {
        toast({ title: 'Gestor sem telefone cadastrado. WhatsApp não aberto.', variant: 'destructive' });
      }
      onSubmitted(created);
    } catch {
      toast({ title: 'Erro ao enviar solicitação', variant: 'destructive' });
    }
    setLoading(false);
  };

  return (
    <Card>
      <CardContent className="p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Solicitante</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Autocomplete
                label="Colaborador"
                inputValue={collabQuery}
                onInputChange={(v) => { setCollabQuery(v); setForm(f => ({ ...f, collaborator_name: v })); }}
                onPick={pickCollaborator}
                suggestions={collabSuggestions}
                getLabel={(s) => s.nome}
                getSub={(s) => [s.cargo, s.email, s.departamento].filter(Boolean).join(' · ')}
                placeholder="Digite o nome do colaborador"
                required
              />
              <Autocomplete
                label="Departamento"
                inputValue={deptQuery}
                onInputChange={(v) => { setDeptQuery(v); setForm(f => ({ ...f, department: v })); }}
                onPick={pickDepartment}
                suggestions={activeSectors}
                getLabel={(s) => s.name}
                placeholder="Digite o departamento"
              />
              <Autocomplete
                label="Gestor responsável"
                inputValue={managerQuery}
                onInputChange={(v) => { setManagerQuery(v); setForm(f => ({ ...f, manager_name: v })); }}
                onPick={pickManager}
                suggestions={managers}
                getLabel={(u) => u.full_name}
                getSub={(u) => u.email}
                placeholder="Digite o nome do gestor"
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>WhatsApp do Colaborador</Label>
                <Input className="mt-1" placeholder="(00) 00000-0000" value={form.collaborator_phone} onChange={e => setForm({ ...form, collaborator_phone: e.target.value })} />
              </div>
              <div>
                <Label>WhatsApp do Gestor</Label>
                <Input className="mt-1" placeholder="(00) 00000-0000" value={form.manager_phone} onChange={e => setForm({ ...form, manager_phone: e.target.value })} />
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Dados da Saída</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Data da saída *</Label>
                <Input type="date" className="mt-1" value={form.exit_date} onChange={e => setForm({ ...form, exit_date: e.target.value })} />
              </div>
              <div>
                <Label>Horário previsto *</Label>
                <Input type="time" className="mt-1" value={form.exit_time} onChange={e => setForm({ ...form, exit_time: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <Label>Motivo da saída *</Label>
                <Input className="mt-1" placeholder="Motivo da saída" value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <Label>Observações</Label>
                <Textarea rows={3} className="mt-1" placeholder="Observações adicionais" value={form.observations} onChange={e => setForm({ ...form, observations: e.target.value })} />
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Foto</h3>
            <div className="flex flex-wrap gap-3 items-start">
              <label className="flex items-center gap-2 px-4 py-3 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary/50 hover:bg-muted/50 transition-all">
                <Camera className="w-5 h-5 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Capturar foto</span>
                <input ref={fileRef} type="file" accept="image/*" capture="user" className="hidden" onChange={handlePhoto} />
              </label>
              <label className="flex items-center gap-2 px-4 py-3 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary/50 hover:bg-muted/50 transition-all">
                <Paperclip className="w-5 h-5 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Anexar foto</span>
                <input type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
              </label>
              {uploading && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Enviando...</div>}
              {photoUrl && (
                <div className="relative">
                  <img src={photoUrl} alt="Foto do solicitante" className="w-24 h-24 rounded-lg object-cover border" />
                  <button type="button" onClick={() => setPhotoUrl('')} className="absolute -top-2 -right-2 w-5 h-5 bg-destructive text-white rounded-full flex items-center justify-center">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={loading || uploading}>
            {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
            Enviar para Autorização
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}