import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { generatePowerShellScript, generateBashScript, collectBrowserDeviceInfo } from '@/lib/deviceCollector';
import {
  Monitor, Download, Play, CheckCircle2, AlertTriangle, Wifi, WifiOff,
  Terminal, Server, Cpu, MemoryStick, HardDrive, Globe, RefreshCw,
  Copy, FileCode, Info, Package, Loader2, Plus
} from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// ─── Inline device info card ──────────────────────────────────────────────────
function DeviceInfoCard({ info }) {
  const rows = [
    { icon: Monitor, label: 'Sistema Operacional', value: info.operating_system },
    { icon: Cpu, label: 'Núcleos de CPU', value: info.cpu_cores },
    { icon: MemoryStick, label: 'RAM (aprox.)', value: info.ram_approx },
    { icon: Globe, label: 'IP Público', value: info.public_ip },
    { icon: Wifi, label: 'Rede', value: `${info.network_type} — ${info.network_status}` },
    { icon: Terminal, label: 'Plataforma', value: info.platform },
    { icon: Monitor, label: 'Resolução', value: info.screen_resolution },
    { icon: Globe, label: 'Fuso Horário', value: info.timezone },
  ];
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {rows.map(({ icon: Icon, label, value }) => (
        <div key={label} className="flex items-start gap-2 p-2 rounded-lg bg-muted/40">
          <Icon className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-sm font-medium break-all">{value || 'Não identificado'}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Import from JSON paste ───────────────────────────────────────────────────
function ImportFromScript({ user, onSuccess }) {
  const [json, setJson] = useState('');
  const [loading, setLoading] = useState(false);
  const [patrimonyCode, setPatrimonyCode] = useState('');

  const handleImport = async () => {
    if (!json.trim()) { toast.error('Cole o JSON coletado pelo script'); return; }
    let data;
    try { data = JSON.parse(json); } catch { toast.error('JSON inválido. Copie exatamente a saída do script.'); return; }

    if (!patrimonyCode.trim()) { toast.error('Informe o código patrimonial para o ativo'); return; }
    setLoading(true);

    // Check if asset already exists (by serial or hostname)
    const existing = await base44.entities.Asset.filter({ is_deleted: false });
    const found = existing.find(a =>
      (data.serial_number && a.serial_number === data.serial_number?.trim()) ||
      (data.hostname && a.hostname === data.hostname?.trim())
    );

    const assetData = {
      patrimony_code: patrimonyCode.trim(),
      serial_number: data.serial_number?.trim() || '',
      hostname: data.hostname?.trim() || '',
      brand: data.brand?.trim() || '',
      model: data.model?.trim() || '',
      processor: data.processor?.trim() || '',
      ram: data.ram?.trim() || '',
      operating_system: data.operating_system?.trim() || '',
      observations: [
        data.cpu_cores ? `CPU Cores: ${data.cpu_cores}` : '',
        data.disks ? `Discos: ${data.disks}` : '',
        data.network ? `Rede: ${data.network}` : '',
        data.logged_user ? `Usuário logado: ${data.logged_user}` : '',
        data.domain ? `Domínio: ${data.domain}` : '',
        data.uptime_hours ? `Uptime: ${data.uptime_hours}h` : '',
        data.uptime ? `Uptime: ${data.uptime}` : '',
        data.os_version ? `Versão OS: ${data.os_version}` : '',
        data.software_list ? `Software: ${data.software_list}` : '',
        `Coletado em: ${data.collected_at || new Date().toLocaleString('pt-BR')}`,
      ].filter(Boolean).join('\n'),
      status: 'estoque',
      asset_type: 'computador',
      is_deleted: false,
    };

    // Extract IP from network string
    const ipMatch = data.network?.match(/IP:([\d.]+)/);
    if (ipMatch) assetData.ip_address = ipMatch[1];
    const macMatch = data.network?.match(/MAC:([A-Fa-f0-9:]+)/);
    if (macMatch) assetData.mac_address = macMatch[1];
    if (data.ip_address) assetData.ip_address = data.ip_address;
    if (data.mac_address) assetData.mac_address = data.mac_address;

    if (found) {
      await base44.entities.Asset.update(found.id, { ...assetData, patrimony_code: found.patrimony_code });
      toast.success(`Ativo atualizado: ${found.patrimony_code}`);
    } else {
      await base44.entities.Asset.create(assetData);
      toast.success(`Ativo cadastrado: ${patrimonyCode}`);
    }
    setJson('');
    setPatrimonyCode('');
    if (onSuccess) onSuccess();
    setLoading(false);
  };

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-800 flex gap-2">
        <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
        <span>Execute o script no equipamento, copie toda a saída JSON e cole abaixo.</span>
      </div>
      <div>
        <Label>Código Patrimonial *</Label>
        <Input
          placeholder="Ex: TI-001, PC-042"
          value={patrimonyCode}
          onChange={e => setPatrimonyCode(e.target.value)}
          className="mt-1"
        />
      </div>
      <div>
        <Label>Cole o JSON coletado pelo script</Label>
        <Textarea
          className="mt-1 font-mono text-xs"
          rows={10}
          placeholder={'{\n  "hostname": "DESKTOP-ABC123",\n  "serial_number": "XYZ789",\n  ...\n}'}
          value={json}
          onChange={e => setJson(e.target.value)}
        />
      </div>
      <Button onClick={handleImport} disabled={loading} className="w-full">
        {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
        Importar para Inventário
      </Button>
    </div>
  );
}

// ─── Network range info ───────────────────────────────────────────────────────
function NetworkRangeInfo() {
  return (
    <div className="space-y-4">
      <div className="p-4 rounded-lg bg-amber-50 border border-amber-200">
        <div className="flex gap-2 items-start">
          <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-amber-800">Varredura de rede requer agente local</p>
            <p className="text-sm text-amber-700 mt-1">
              Browsers não têm acesso à rede local por restrições de segurança. Para varredura automática de faixa de IP (ping, SNMP, WMI), é necessário instalar o <strong>NORTFILM Asset Agent</strong> em um servidor da rede interna.
            </p>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Server className="w-4 h-4" /> Fluxo recomendado para implantação completa
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-3 text-sm">
            {[
              { step: '1', title: 'Baixe os scripts desta página', desc: 'PowerShell para Windows, Bash para Linux' },
              { step: '2', title: 'Execute em cada equipamento', desc: 'Como Administrador / root — coleta completa de hardware' },
              { step: '3', title: 'Cole o JSON na aba "Importar Dados"', desc: 'O sistema cadastra ou atualiza o ativo automaticamente' },
              { step: '4', title: 'Distribua via GPO / Script de Logon', desc: 'Configure o script para rodar no login via Active Directory GPO' },
              { step: '5', title: 'Integração Zabbix/FortiGate', desc: 'Configure na aba "Integrações" com URL e token das APIs' },
            ].map(s => (
              <li key={s.step} className="flex gap-3">
                <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs flex items-center justify-center flex-shrink-0 font-bold">{s.step}</span>
                <div>
                  <p className="font-medium">{s.title}</p>
                  <p className="text-muted-foreground text-xs">{s.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Globe className="w-4 h-4" /> Integrações planejadas
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {[
              { name: 'Zabbix', status: 'Planejado', color: 'bg-blue-100 text-blue-700' },
              { name: 'FortiGate', status: 'Planejado', color: 'bg-orange-100 text-orange-700' },
              { name: 'Active Directory', status: 'Planejado', color: 'bg-purple-100 text-purple-700' },
              { name: 'SNMP v2/v3', status: 'Via script', color: 'bg-green-100 text-green-700' },
              { name: 'Microsoft 365', status: 'Planejado', color: 'bg-sky-100 text-sky-700' },
              { name: 'Grafana', status: 'Planejado', color: 'bg-yellow-100 text-yellow-700' },
            ].map(i => (
              <div key={i.name} className="p-2 rounded-lg border flex flex-col gap-1">
                <span className="font-medium text-sm">{i.name}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full w-fit ${i.color}`}>{i.status}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function DiscoveryPage() {
  const { user } = useOutletContext();
  const queryClient = useQueryClient();
  const [browserInfo, setBrowserInfo] = useState(null);
  const [loadingBrowser, setLoadingBrowser] = useState(false);
  const [copiedPS, setCopiedPS] = useState(false);
  const [copiedBash, setCopiedBash] = useState(false);

  const { data: assets = [] } = useQuery({
    queryKey: ['assets-discovery'],
    queryFn: () => base44.entities.Asset.filter({ is_deleted: false }, '-updated_date', 500),
  });

  const recentlyUpdated = assets
    .filter(a => a.updated_date)
    .sort((a, b) => new Date(b.updated_date) - new Date(a.updated_date))
    .slice(0, 10);

  const psScript = generatePowerShellScript();
  const bashScript = generateBashScript();

  const collectBrowser = async () => {
    setLoadingBrowser(true);
    const info = await collectBrowserDeviceInfo(user);
    setBrowserInfo(info);
    setLoadingBrowser(false);
  };

  const downloadScript = (content, filename) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  };

  const copyToClipboard = (text, type) => {
    navigator.clipboard.writeText(text).then(() => {
      if (type === 'ps') { setCopiedPS(true); setTimeout(() => setCopiedPS(false), 2000); }
      else { setCopiedBash(true); setTimeout(() => setCopiedBash(false), 2000); }
      toast.success('Script copiado!');
    });
  };

  return (
    <div className="p-4 lg:p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Wifi className="w-5 h-5 text-primary" /> Descoberta de Ativos
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Colete dados de equipamentos automaticamente e importe para o inventário
        </p>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card><CardContent className="p-4 flex items-center gap-3">
          <Package className="w-8 h-8 text-primary p-1.5 bg-primary/10 rounded-lg" />
          <div><p className="text-xl font-bold">{assets.length}</p><p className="text-xs text-muted-foreground">Total no inventário</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3">
          <CheckCircle2 className="w-8 h-8 text-green-600 p-1.5 bg-green-100 rounded-lg" />
          <div><p className="text-xl font-bold">{assets.filter(a => a.status === 'em_uso').length}</p><p className="text-xs text-muted-foreground">Em uso</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3">
          <AlertTriangle className="w-8 h-8 text-amber-600 p-1.5 bg-amber-100 rounded-lg" />
          <div><p className="text-xl font-bold">{assets.filter(a => !a.responsible_name).length}</p><p className="text-xs text-muted-foreground">Sem responsável</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3">
          <RefreshCw className="w-8 h-8 text-blue-600 p-1.5 bg-blue-100 rounded-lg" />
          <div><p className="text-xl font-bold">{recentlyUpdated.length}</p><p className="text-xs text-muted-foreground">Atualizados recente</p></div>
        </CardContent></Card>
      </div>

      <Tabs defaultValue="scripts">
        <TabsList className="grid grid-cols-4 w-full">
          <TabsTrigger value="scripts" className="text-xs">Scripts</TabsTrigger>
          <TabsTrigger value="import" className="text-xs">Importar Dados</TabsTrigger>
          <TabsTrigger value="browser" className="text-xs">Este Dispositivo</TabsTrigger>
          <TabsTrigger value="network" className="text-xs">Rede / Integrações</TabsTrigger>
        </TabsList>

        {/* Scripts tab */}
        <TabsContent value="scripts" className="space-y-4 mt-4">
          <div className="p-3 rounded-lg bg-green-50 border border-green-200 text-sm text-green-800 flex gap-2">
            <FileCode className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>Baixe o script, execute no equipamento como <strong>Administrador</strong> e copie a saída JSON. Em seguida vá na aba <strong>"Importar Dados"</strong>.</span>
          </div>

          {/* PowerShell */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-blue-600" /> Script PowerShell — Windows
                </CardTitle>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => copyToClipboard(psScript, 'ps')}>
                    {copiedPS ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                    {copiedPS ? 'Copiado!' : 'Copiar'}
                  </Button>
                  <Button size="sm" onClick={() => downloadScript(psScript, 'nortfilm-agent-windows.ps1')}>
                    <Download className="w-4 h-4 mr-1" /> Baixar .ps1
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <pre className="bg-slate-900 text-green-400 text-xs rounded-lg p-4 overflow-x-auto max-h-64 font-mono leading-relaxed">
                {psScript}
              </pre>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div className="p-2 bg-muted rounded-lg"><strong>Coleta:</strong> Hardware completo, OS, rede, software instalado</div>
                <div className="p-2 bg-muted rounded-lg"><strong>Requisito:</strong> PowerShell 3.0+ com permissão de Administrador</div>
                <div className="p-2 bg-muted rounded-lg"><strong>Distribuição:</strong> Pode ser distribuído via GPO/script de logon AD</div>
              </div>
            </CardContent>
          </Card>

          {/* Bash */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-orange-600" /> Script Bash — Linux
                </CardTitle>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => copyToClipboard(bashScript, 'bash')}>
                    {copiedBash ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                    {copiedBash ? 'Copiado!' : 'Copiar'}
                  </Button>
                  <Button size="sm" onClick={() => downloadScript(bashScript, 'nortfilm-agent-linux.sh')}>
                    <Download className="w-4 h-4 mr-1" /> Baixar .sh
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <pre className="bg-slate-900 text-green-400 text-xs rounded-lg p-4 overflow-x-auto max-h-64 font-mono leading-relaxed">
                {bashScript}
              </pre>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div className="p-2 bg-muted rounded-lg"><strong>Coleta:</strong> Hardware, OS, rede, discos, usuário</div>
                <div className="p-2 bg-muted rounded-lg"><strong>Requisito:</strong> root ou sudo + dmidecode instalado</div>
                <div className="p-2 bg-muted rounded-lg"><strong>Distribuição:</strong> Cron job ou SSH remoto</div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Import tab */}
        <TabsContent value="import" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-sm">Importar Dados do Script</CardTitle></CardHeader>
            <CardContent>
              <ImportFromScript user={user} onSuccess={() => queryClient.invalidateQueries(['assets-discovery'])} />
            </CardContent>
          </Card>

          {/* Recent imports */}
          {recentlyUpdated.length > 0 && (
            <Card className="mt-4">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <RefreshCw className="w-4 h-4" /> Ativos atualizados recentemente
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y">
                  {recentlyUpdated.map(a => (
                    <div key={a.id} className="px-4 py-3 flex items-center gap-3">
                      <Monitor className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{a.hostname || a.model || a.patrimony_code}</p>
                        <p className="text-xs text-muted-foreground">{a.patrimony_code} · {a.ip_address || '—'} · {a.operating_system || '—'}</p>
                      </div>
                      <span className="text-xs text-muted-foreground flex-shrink-0">
                        {a.updated_date ? format(new Date(a.updated_date), 'dd/MM/yy HH:mm', { locale: ptBR }) : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Browser tab */}
        <TabsContent value="browser" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Monitor className="w-4 h-4" /> Coletar dados deste dispositivo
                </CardTitle>
                <Button onClick={collectBrowser} disabled={loadingBrowser} size="sm">
                  {loadingBrowser ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Play className="w-4 h-4 mr-2" />}
                  {loadingBrowser ? 'Coletando...' : 'Coletar agora'}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800 mb-4 flex gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <div>
                  <strong>Limitação do browser:</strong> sem agente instalado, só é possível coletar dados básicos (OS, CPU virtual, RAM aproximada, IP público). Para dados completos (serial, MAC real, hostname), use os scripts da aba anterior.
                </div>
              </div>
              {browserInfo ? (
                <DeviceInfoCard info={browserInfo} />
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Monitor className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p>Clique em "Coletar agora" para detectar os dados deste dispositivo</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Network tab */}
        <TabsContent value="network" className="mt-4">
          <NetworkRangeInfo />
        </TabsContent>
      </Tabs>
    </div>
  );
}