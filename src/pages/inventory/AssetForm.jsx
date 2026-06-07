import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useOutletContext } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ASSET_TYPE_LABELS, ASSET_STATUS_CONFIG, generatePatrimonyCode } from '@/lib/inventoryUtils';
import { ArrowLeft, Save, Paperclip, Image, X, Loader2 } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { format } from 'date-fns';

const EMPTY_FORM = {
  patrimony_code: '', serial_number: '', asset_type: '', brand: '', model: '',
  hostname: '', ip_address: '', mac_address: '', operating_system: '', processor: '',
  ram: '', storage: '', patrimony_tag: '', sector: '', physical_location: '',
  responsible_name: '', responsible_email: '', acquisition_date: '', acquisition_value: '',
  invoice_number: '', supplier: '', warranty_date: '', status: 'estoque', observations: '',
};

export default function AssetForm() {
  const { user } = useOutletContext();
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isEdit = !!id;

  const [form, setForm] = useState({ ...EMPTY_FORM, patrimony_code: generatePatrimonyCode() });
  const [images, setImages] = useState([]);
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(false);

  const { data: sectors = [] } = useQuery({
    queryKey: ['sectors-inv'],
    queryFn: () => base44.entities.Sector.list('name', 100),
  });

  const { data: existing } = useQuery({
    queryKey: ['asset-edit', id],
    queryFn: async () => {
      const r = await base44.entities.Asset.filter({ id });
      return r[0];
    },
    enabled: isEdit,
  });

  useEffect(() => {
    if (existing) {
      setForm({ ...EMPTY_FORM, ...existing });
      setImages(existing.images || []);
      setDocs(existing.documents || []);
    }
  }, [existing]);

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleUploadImage = async (e) => {
    for (const file of Array.from(e.target.files)) {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setImages(p => [...p, file_url]);
    }
  };

  const handleUploadDoc = async (e) => {
    for (const file of Array.from(e.target.files)) {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setDocs(p => [...p, file_url]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.patrimony_code || !form.asset_type || !form.status) {
      toast({ title: 'Preencha os campos obrigatórios', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      const data = {
        ...form,
        acquisition_value: form.acquisition_value ? parseFloat(form.acquisition_value) : null,
        images,
        documents: docs,
        is_deleted: false,
      };
      if (isEdit) {
        await base44.entities.Asset.update(id, data);
        toast({ title: '✅ Ativo atualizado com sucesso!' });
      } else {
        // Check duplicate patrimony_code
        const dup = await base44.entities.Asset.filter({ patrimony_code: form.patrimony_code, is_deleted: false });
        if (dup.length > 0) {
          toast({ title: 'Código patrimonial já existe!', variant: 'destructive' });
          setLoading(false);
          return;
        }
        if (form.serial_number) {
          const dupSerial = await base44.entities.Asset.filter({ serial_number: form.serial_number, is_deleted: false });
          if (dupSerial.length > 0) {
            toast({ title: 'Número de série já cadastrado!', variant: 'destructive' });
            setLoading(false);
            return;
          }
        }
        const asset = await base44.entities.Asset.create(data);
        toast({ title: '✅ Ativo cadastrado!', description: `Código: ${asset.patrimony_code}` });
      }
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['assets-dashboard'] });
      navigate('/inventario/ativos');
    } finally {
      setLoading(false);
    }
  };

  const Field = ({ label, required, children }) => (
    <div className="space-y-1">
      <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
        {label}{required && <span className="text-destructive ml-1">*</span>}
      </Label>
      {children}
    </div>
  );

  return (
    <div className="p-4 lg:p-6 max-w-4xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}><ArrowLeft className="w-4 h-4" /></Button>
        <h1 className="text-xl font-bold">{isEdit ? '✏️ Editar Ativo' : '➕ Novo Ativo'}</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Identificação */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">Identificação</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field label="Código Patrimonial" required>
              <Input value={form.patrimony_code} onChange={e => set('patrimony_code', e.target.value)} placeholder="PAT-2025-00001" />
            </Field>
            <Field label="Número de Série">
              <Input value={form.serial_number} onChange={e => set('serial_number', e.target.value)} />
            </Field>
            <Field label="Tag Patrimônio">
              <Input value={form.patrimony_tag} onChange={e => set('patrimony_tag', e.target.value)} />
            </Field>
            <Field label="Tipo do Ativo" required>
              <Select value={form.asset_type} onValueChange={v => set('asset_type', v)}>
                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {Object.entries(ASSET_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Status" required>
              <Select value={form.status} onValueChange={v => set('status', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(ASSET_STATUS_CONFIG).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Marca">
              <Input value={form.brand} onChange={e => set('brand', e.target.value)} />
            </Field>
            <Field label="Modelo">
              <Input value={form.model} onChange={e => set('model', e.target.value)} />
            </Field>
          </CardContent>
        </Card>

        {/* Rede */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">Rede & Sistema</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field label="Hostname"><Input value={form.hostname} onChange={e => set('hostname', e.target.value)} /></Field>
            <Field label="Endereço IP"><Input value={form.ip_address} onChange={e => set('ip_address', e.target.value)} placeholder="192.168.1.1" /></Field>
            <Field label="MAC Address"><Input value={form.mac_address} onChange={e => set('mac_address', e.target.value)} placeholder="AA:BB:CC:DD:EE:FF" /></Field>
            <Field label="Sistema Operacional"><Input value={form.operating_system} onChange={e => set('operating_system', e.target.value)} /></Field>
            <Field label="Processador"><Input value={form.processor} onChange={e => set('processor', e.target.value)} /></Field>
            <Field label="Memória RAM"><Input value={form.ram} onChange={e => set('ram', e.target.value)} placeholder="8 GB" /></Field>
            <Field label="Armazenamento"><Input value={form.storage} onChange={e => set('storage', e.target.value)} placeholder="256 GB SSD" /></Field>
          </CardContent>
        </Card>

        {/* Localização */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">Localização & Responsável</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Setor">
              <Select value={form.sector} onValueChange={v => set('sector', v)}>
                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {sectors.filter(s => s.active !== false).map(s => <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>)}
                  <SelectItem value="Estoque TI">Estoque TI</SelectItem>
                  <SelectItem value="Manutenção">Manutenção</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Local Físico"><Input value={form.physical_location} onChange={e => set('physical_location', e.target.value)} placeholder="Sala 01, Andar 2..." /></Field>
            <Field label="Nome do Responsável"><Input value={form.responsible_name} onChange={e => set('responsible_name', e.target.value)} /></Field>
            <Field label="E-mail do Responsável"><Input type="email" value={form.responsible_email} onChange={e => set('responsible_email', e.target.value)} /></Field>
          </CardContent>
        </Card>

        {/* Aquisição */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">Aquisição & Garantia</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field label="Data de Aquisição"><Input type="date" value={form.acquisition_date} onChange={e => set('acquisition_date', e.target.value)} /></Field>
            <Field label="Valor de Aquisição"><Input type="number" step="0.01" value={form.acquisition_value} onChange={e => set('acquisition_value', e.target.value)} placeholder="R$ 0,00" /></Field>
            <Field label="Número da Nota Fiscal"><Input value={form.invoice_number} onChange={e => set('invoice_number', e.target.value)} /></Field>
            <Field label="Fornecedor"><Input value={form.supplier} onChange={e => set('supplier', e.target.value)} /></Field>
            <Field label="Garantia até"><Input type="date" value={form.warranty_date} onChange={e => set('warranty_date', e.target.value)} /></Field>
          </CardContent>
        </Card>

        {/* Observações */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">Observações & Anexos</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <Field label="Observações">
              <Textarea value={form.observations} onChange={e => set('observations', e.target.value)} rows={3} />
            </Field>
            {/* Images */}
            <div>
              <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">Fotos do Ativo</Label>
              <div className="flex gap-2 flex-wrap">
                <label className="flex items-center gap-2 px-4 py-2 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary/50 transition-all text-sm text-muted-foreground">
                  <Image className="w-4 h-4" /> Adicionar foto
                  <input type="file" multiple accept="image/*" className="hidden" onChange={handleUploadImage} />
                </label>
                <label className="flex items-center gap-2 px-4 py-2 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary/50 transition-all text-sm text-muted-foreground">
                  📷 Câmera
                  <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleUploadImage} />
                </label>
              </div>
              {images.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {images.map((url, i) => (
                    <div key={i} className="relative group">
                      <img src={url} alt="" className="w-20 h-20 rounded-lg object-cover border" />
                      <button type="button" onClick={() => setImages(p => p.filter((_, j) => j !== i))} className="absolute -top-2 -right-2 w-5 h-5 bg-destructive text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* Docs */}
            <div>
              <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">Documentos / NF / Termos</Label>
              <label className="flex items-center gap-2 px-4 py-2 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary/50 transition-all text-sm text-muted-foreground w-fit">
                <Paperclip className="w-4 h-4" /> Anexar documento
                <input type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,image/*" className="hidden" onChange={handleUploadDoc} />
              </label>
              {docs.length > 0 && (
                <div className="flex flex-col gap-2 mt-3">
                  {docs.map((url, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      <Paperclip className="w-4 h-4 text-muted-foreground" />
                      <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary underline truncate max-w-xs">Documento {i + 1}</a>
                      <button type="button" onClick={() => setDocs(p => p.filter((_, j) => j !== i))}><X className="w-4 h-4 text-muted-foreground" /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-3">
          <Button type="button" variant="outline" onClick={() => navigate(-1)}>Cancelar</Button>
          <Button type="submit" disabled={loading} className="flex-1 sm:flex-none">
            {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            {isEdit ? 'Salvar Alterações' : 'Cadastrar Ativo'}
          </Button>
        </div>
      </form>
    </div>
  );
}