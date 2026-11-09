import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Paperclip, X, Send, CheckCircle2 } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { generateExitProtocol } from '@/lib/saidaUtils';
import CameraCapture from './CameraCapture';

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
  const [sent, setSent] = useState(null);
  const [countdown, setCountdown] = useState(4);
  const onSubmittedRef = useRef(onSubmitted);
  onSubmittedRef.current = onSubmitted;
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
    will_return: '',
    return_time: '',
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
  const { data: gestores = [] } = useQuery({
    queryKey: ['gestores'],
    queryFn: () => base44.entities.Gestor.list('nome', 500),
  });

  const activeUsers = useMemo(() => users.filter(u => u.status !== 'inactive'), [users]);
  const managers = useMemo(() => activeUsers.filter(u => u.role === 'manager'), [activeUsers]);
  const activeSectors = useMemo(() => sectors.filter(s => s.active !== false), [sectors]);

  // Mapa de WhatsApp por nome (do CSV de colaboradores) para enriquecer
  // gestores e colaboradores sem telefone no cadastro de usuário.
  const phoneByNome = useMemo(() => {
    const m = {};
    colaboradores.forEach(c => {
      if (c.nome && c.whatsapp) m[c.nome.toLowerCase().trim()] = c.whatsapp;
    });
    return m;
  }, [colaboradores]);
  const resolveUserPhone = (u) =>
    u.phone || u.whatsapp || phoneByNome[(u.full_name || '').toLowerCase().trim()] || '';

  // Combina usuários do sistema com colaboradores importados via CSV,
  // preservando o e-mail dos usuários cadastrados (para acesso ao próprio pedido).
  const collabSuggestions = useMemo(() => {
    const fromUsers = activeUsers.map(u => ({
      id: 'u_' + u.id,
      nome: u.full_name,
      email: u.email || '',
      whatsapp: resolveUserPhone(u),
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

  // Base de gestores cadastrados (nome -> WhatsApp).
  const gestorSuggestions = useMemo(
    () => gestores.map(g => ({ id: g.id, nome: g.nome || '', whatsapp: g.whatsapp || '' })),
    [gestores]
  );

  // Busca exata pelo nome digitado/selecionado. Nunca casa nomes diferentes.
  const findGestor = (value) => {
    const key = String(value || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (!key) return null;
    return gestorSuggestions.find(g => String(g.nome).toLowerCase().replace(/\s+/g, ' ').trim() === key) || null;
  };

  const matchedGestor = useMemo(() => findGestor(form.manager_name), [form.manager_name, gestorSuggestions]);

  // Ao digitar o nome do gestor, preenche o WhatsApp quando ele estiver cadastrado.
  const handleManagerNameChange = (value) => {
    setManagerQuery(value);
    const found = findGestor(value);
    setForm(f => ({
      ...f,
      manager_name: value,
      manager_phone: found && found.whatsapp ? found.whatsapp : f.manager_phone,
    }));
  };

  // Ao selecionar o gestor na lista, preenche nome e WhatsApp.
  const pickManager = (g) => {
    setManagerQuery(g.nome);
    setForm(f => ({
      ...f,
      manager_name: g.nome,
      manager_phone: g.whatsapp || f.manager_phone,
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

  const handleFile = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      setPhotoUrl(file_url);
    } catch {
      toast({ title: 'Erro ao enviar foto', variant: 'destructive' });
    }
    setUploading(false);
  };

  // Após a confirmação, retorna automaticamente ao início em 4 segundos
  useEffect(() => {
    if (!sent) return;
    setCountdown(4);
    const tick = setInterval(() => setCountdown(c => (c > 0 ? c - 1 : 0)), 1000);
    const timeout = setTimeout(() => onSubmittedRef.current?.(sent), 4000);
    return () => {
      clearInterval(tick);
      clearTimeout(timeout);
    };
  }, [sent]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.collaborator_name || !form.department || !form.manager_name || !form.collaborator_phone || !form.manager_phone || !form.exit_date || !form.exit_time || !form.reason) {
      toast({ title: 'Preencha todos os campos obrigatórios do solicitante', variant: 'destructive' });
      return;
    }
    if (!form.will_return) {
      toast({ title: 'Informe se haverá retorno.', variant: 'destructive' });
      return;
    }
    if (form.will_return === 'sim' && !form.return_time) {
      toast({ title: 'Informe o horário previsto de retorno.', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      const created = await base44.entities.PedidoSaida.create({
        ...form,
        will_return: form.will_return === 'sim',
        return_time: form.will_return === 'sim' ? form.return_time : null,
        protocol: generateExitProtocol(),
        photo_url: photoUrl || null,
        status: 'aguardando_autorizacao',
      });
      setSent(created);
    } catch {
      toast({ title: 'Erro ao enviar solicitação', variant: 'destructive' });
    }
    setLoading(false);
  };

  if (sent) {
    return (
      <Card>
        <CardContent className="p-8 text-center space-y-4">
          <CheckCircle2 className="w-12 h-12 text-green-600 mx-auto" />
          <div className="space-y-1">
            <p className="font-semibold">Seu pedido foi enviado para aprovação do gestor</p>
            <p className="text-sm text-muted-foreground">
              Protocolo #{sent.protocol} · Gestor: {sent.manager_name}
            </p>
          </div>
          <Button type="button" variant="outline" onClick={() => onSubmitted?.(sent)}>
            Concluir agora
          </Button>
          <p className="text-xs text-muted-foreground">
            Voltando à tela inicial em {countdown}s...
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Solicitante</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <Label>Colaborador *</Label>
                <Input className="mt-1" placeholder="Digite o nome do colaborador" value={collabQuery} onChange={e => { setCollabQuery(e.target.value); setForm(f => ({ ...f, collaborator_name: e.target.value })); }} />
              </div>
              <div>
                <Label>Departamento *</Label>
                <Input className="mt-1" placeholder="Digite o departamento" value={deptQuery} onChange={e => { setDeptQuery(e.target.value); setForm(f => ({ ...f, department: e.target.value })); }} />
              </div>
              <Autocomplete
                label="Gestor responsável"
                required
                inputValue={managerQuery}
                onInputChange={handleManagerNameChange}
                onPick={pickManager}
                suggestions={gestorSuggestions}
                getLabel={g => g.nome}
                getSub={g => (g.whatsapp ? `WhatsApp: ${g.whatsapp}` : 'Sem WhatsApp cadastrado')}
                placeholder="Digite ou selecione o gestor"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>WhatsApp do Colaborador *</Label>
                <Input className="mt-1" placeholder="(00) 00000-0000" value={form.collaborator_phone} onChange={e => setForm({ ...form, collaborator_phone: e.target.value })} />
              </div>
              <div>
                <Label>WhatsApp do Gestor *</Label>
                <Input className="mt-1" placeholder="(00) 00000-0000" value={form.manager_phone} onChange={e => setForm({ ...form, manager_phone: e.target.value })} />
                <p className="text-xs text-muted-foreground mt-1">
                  {matchedGestor?.whatsapp
                    ? (matchedGestor.whatsapp.replace(/\D/g, '') === form.manager_phone.replace(/\D/g, '')
                      ? 'Preenchido automaticamente pela base de gestores.'
                      : 'Número informado manualmente para esta solicitação.')
                    : 'Gestor não cadastrado — informe o número manualmente.'}
                </p>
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
                <Label>Horário previsto de saída *</Label>
                <Input type="time" className="mt-1" value={form.exit_time} onChange={e => setForm({ ...form, exit_time: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <Label>Haverá retorno? *</Label>
                <div className="mt-1 flex gap-2">
                  {['sim', 'nao'].map(opt => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, will_return: opt, return_time: opt === 'nao' ? '' : f.return_time }))}
                      className={`px-4 py-2 rounded-md border text-sm font-medium transition-colors ${form.will_return === opt ? 'bg-primary text-primary-foreground border-primary' : 'bg-card hover:bg-muted border-border'}`}
                    >
                      {opt === 'sim' ? 'Sim' : 'Não'}
                    </button>
                  ))}
                </div>
              </div>
              {form.will_return === 'sim' && (
                <div>
                  <Label>Horário previsto de retorno *</Label>
                  <Input type="time" className="mt-1" value={form.return_time} onChange={e => setForm({ ...form, return_time: e.target.value })} />
                </div>
              )}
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
              <CameraCapture onCapture={handleFile} />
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