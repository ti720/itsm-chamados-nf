import React, { useState, useRef } from 'react';
import { useParams, useNavigate, Link, useOutletContext } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import AssetStatusBadge from '@/components/inventory/AssetStatusBadge';
import AssetTypeBadge from '@/components/inventory/AssetTypeBadge';
import { ASSET_TYPE_LABELS, ASSET_STATUS_CONFIG, ASSET_TYPE_ICONS, formatCurrency, isWarrantyExpired, isWarrantyExpiringSoon } from '@/lib/inventoryUtils';
import { ArrowLeft, Edit, Trash2, QrCode, Printer, FileText, ArrowRightLeft, Wrench, AlertTriangle } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useToast } from '@/components/ui/use-toast';
import QRCodeGenerator from '@/components/inventory/QRCodeGenerator';
import MovementDialog from '@/components/inventory/MovementDialog';
import MaintenanceDialog from '@/components/inventory/MaintenanceDialog';
import TermDialog from '@/components/inventory/TermDialog';

export default function AssetDetail() {
  const { id } = useParams();
  const { user } = useOutletContext();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [movementOpen, setMovementOpen] = useState(false);
  const [maintenanceOpen, setMaintenanceOpen] = useState(false);
  const [termOpen, setTermOpen] = useState(false);
  const [showQR, setShowQR] = useState(false);

  const { data: asset, isLoading } = useQuery({
    queryKey: ['asset', id],
    queryFn: async () => { const r = await base44.entities.Asset.filter({ id }); return r[0]; },
    enabled: !!id,
  });

  const { data: movements = [] } = useQuery({
    queryKey: ['asset-movements', id],
    queryFn: () => base44.entities.AssetMovement.filter({ asset_id: id }, '-movement_date', 50),
    enabled: !!id,
  });

  const { data: maintenances = [] } = useQuery({
    queryKey: ['asset-maintenances', id],
    queryFn: () => base44.entities.AssetMaintenance.filter({ asset_id: id }, '-entry_date', 50),
    enabled: !!id,
  });

  const { data: terms = [] } = useQuery({
    queryKey: ['asset-terms', id],
    queryFn: () => base44.entities.ResponsibilityTerm.filter({ asset_id: id }, '-delivery_date', 20),
    enabled: !!id,
  });

  const handleDelete = async () => {
    await base44.entities.Asset.update(id, { is_deleted: true });
    toast({ title: '🗑️ Ativo removido do inventário.' });
    queryClient.invalidateQueries({ queryKey: ['assets'] });
    navigate('/inventario/ativos');
  };

  const isManager = user?.role === 'manager' || user?.role === 'admin';
  const assetUrl = `${window.location.origin}/inventario/ativos/${id}`;
  const warnSoon = isWarrantyExpiringSoon(asset?.warranty_date);
  const warnExp = isWarrantyExpired(asset?.warranty_date);

  if (isLoading) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  if (!asset) return <div className="p-8 text-center text-muted-foreground">Ativo não encontrado.</div>;

  return (
    <div className="p-4 lg:p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}><ArrowLeft className="w-4 h-4" /></Button>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-mono text-muted-foreground">{asset.patrimony_code}</p>
          <h1 className="text-xl font-bold truncate">{ASSET_TYPE_ICONS[asset.asset_type]} {asset.brand} {asset.model}</h1>
        </div>
        <div className="flex gap-2 flex-wrap justify-end">
          <Button variant="outline" size="sm" onClick={() => setShowQR(v => !v)}><QrCode className="w-4 h-4 mr-1" /> QR Code</Button>
          <Link to={`/inventario/ativos/${id}/editar`}>
            <Button variant="outline" size="sm"><Edit className="w-4 h-4 mr-1" /> Editar</Button>
          </Link>
          {isManager && (
            <Button variant="outline" size="sm" onClick={() => setDeleteOpen(true)} className="text-red-600 border-red-300 hover:bg-red-50">
              <Trash2 className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Badges */}
      <div className="flex gap-2 flex-wrap items-center">
        <AssetStatusBadge status={asset.status} />
        <AssetTypeBadge type={asset.asset_type} />
        {!asset.responsible_name && (
          <span className="text-xs px-2 py-1 rounded-full border bg-orange-50 text-orange-600 border-orange-200 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> Sem responsável
          </span>
        )}
        {warnExp && <span className="text-xs px-2 py-1 rounded-full border bg-red-50 text-red-600 border-red-200">⚠️ Garantia vencida</span>}
        {warnSoon && !warnExp && <span className="text-xs px-2 py-1 rounded-full border bg-amber-50 text-amber-600 border-amber-200">🔔 Garantia vencendo</span>}
      </div>

      {/* QR Code */}
      {showQR && <QRCodeGenerator assetId={id} patrimonyCode={asset.patrimony_code} url={assetUrl} assetName={`${asset.brand || ''} ${asset.model || ''}`} />}

      {/* Action buttons */}
      <div className="flex gap-2 flex-wrap">
        <Button variant="outline" size="sm" onClick={() => setMovementOpen(true)}><ArrowRightLeft className="w-4 h-4 mr-1" /> Movimentar</Button>
        <Button variant="outline" size="sm" onClick={() => setMaintenanceOpen(true)}><Wrench className="w-4 h-4 mr-1" /> Manutenção</Button>
        <Button variant="outline" size="sm" onClick={() => setTermOpen(true)}><FileText className="w-4 h-4 mr-1" /> Gerar Termo</Button>
      </div>

      <Tabs defaultValue="info">
        <TabsList>
          <TabsTrigger value="info">Informações</TabsTrigger>
          <TabsTrigger value="historico">Movimentações ({movements.length})</TabsTrigger>
          <TabsTrigger value="manutencao">Manutenções ({maintenances.length})</TabsTrigger>
          <TabsTrigger value="termos">Termos ({terms.length})</TabsTrigger>
          {asset.images?.length > 0 && <TabsTrigger value="fotos">Fotos</TabsTrigger>}
        </TabsList>

        <TabsContent value="info">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Identificação</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <InfoRow label="Código Patrimonial" value={<span className="font-mono font-bold text-primary">{asset.patrimony_code}</span>} />
                <InfoRow label="Número de Série" value={asset.serial_number} />
                <InfoRow label="Tag Patrimônio" value={asset.patrimony_tag} />
                <InfoRow label="Tipo" value={ASSET_TYPE_LABELS[asset.asset_type]} />
                <InfoRow label="Marca" value={asset.brand} />
                <InfoRow label="Modelo" value={asset.model} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Rede & Sistema</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <InfoRow label="Hostname" value={asset.hostname} />
                <InfoRow label="IP" value={asset.ip_address} />
                <InfoRow label="MAC" value={asset.mac_address} />
                <InfoRow label="S.O." value={asset.operating_system} />
                <InfoRow label="Processador" value={asset.processor} />
                <InfoRow label="RAM" value={asset.ram} />
                <InfoRow label="Armazenamento" value={asset.storage} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Localização</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <InfoRow label="Setor" value={asset.sector} />
                <InfoRow label="Local físico" value={asset.physical_location} />
                <InfoRow label="Responsável" value={asset.responsible_name} />
                <InfoRow label="E-mail responsável" value={asset.responsible_email} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Aquisição & Garantia</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <InfoRow label="Data de aquisição" value={asset.acquisition_date ? format(new Date(asset.acquisition_date), 'dd/MM/yyyy', { locale: ptBR }) : null} />
                <InfoRow label="Valor" value={formatCurrency(asset.acquisition_value)} />
                <InfoRow label="Nota Fiscal" value={asset.invoice_number} />
                <InfoRow label="Fornecedor" value={asset.supplier} />
                <InfoRow label="Garantia até" value={asset.warranty_date ? (
                  <span className={warnExp ? 'text-red-600 font-semibold' : warnSoon ? 'text-amber-600 font-semibold' : ''}>
                    {format(new Date(asset.warranty_date), 'dd/MM/yyyy', { locale: ptBR })}
                  </span>
                ) : null} />
              </CardContent>
            </Card>
            {asset.observations && (
              <Card className="lg:col-span-2">
                <CardHeader className="pb-2"><CardTitle className="text-sm">Observações</CardTitle></CardHeader>
                <CardContent><p className="text-sm text-muted-foreground">{asset.observations}</p></CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="historico">
          <Card><CardContent className="p-0">
            {movements.length === 0 ? <p className="text-center py-10 text-muted-foreground text-sm">Nenhuma movimentação registrada.</p> : (
              <div className="divide-y">
                {movements.map(m => (
                  <div key={m.id} className="px-4 py-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-sm font-medium">{m.origin_sector} → {m.destination_sector}</p>
                        <p className="text-xs text-muted-foreground">{m.reason}</p>
                        {m.new_responsible && <p className="text-xs text-muted-foreground">Responsável: {m.new_responsible}</p>}
                      </div>
                      <p className="text-xs text-muted-foreground">{m.movement_date ? format(new Date(m.movement_date), 'dd/MM/yyyy', { locale: ptBR }) : '—'}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="manutencao">
          <Card><CardContent className="p-0">
            {maintenances.length === 0 ? <p className="text-center py-10 text-muted-foreground text-sm">Nenhuma manutenção registrada.</p> : (
              <div className="divide-y">
                {maintenances.map(m => (
                  <div key={m.id} className="px-4 py-3">
                    <div className="flex justify-between items-start gap-3">
                      <div>
                        <span className="text-xs font-semibold capitalize px-2 py-0.5 rounded bg-muted">{m.maintenance_type}</span>
                        <p className="text-sm font-medium mt-1">{m.problem_description}</p>
                        {m.technician_name && <p className="text-xs text-muted-foreground">Técnico: {m.technician_name}</p>}
                        {m.cost > 0 && <p className="text-xs text-muted-foreground">Custo: {formatCurrency(m.cost)}</p>}
                      </div>
                      <div className="text-right text-xs text-muted-foreground flex-shrink-0">
                        <span className={`px-2 py-0.5 rounded text-xs ${m.status === 'finalizada' ? 'bg-green-100 text-green-700' : m.status === 'em_andamento' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'}`}>{m.status}</span>
                        <p className="mt-1">{m.entry_date ? format(new Date(m.entry_date), 'dd/MM/yyyy') : '—'}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="termos">
          <Card><CardContent className="p-0">
            {terms.length === 0 ? <p className="text-center py-10 text-muted-foreground text-sm">Nenhum termo gerado.</p> : (
              <div className="divide-y">
                {terms.map(t => (
                  <div key={t.id} className="px-4 py-3 flex justify-between items-center">
                    <div>
                      <p className="text-sm font-medium">{t.employee_name}</p>
                      <p className="text-xs text-muted-foreground">{t.employee_sector} · {t.delivery_date ? format(new Date(t.delivery_date), 'dd/MM/yyyy') : '—'}</p>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full ${t.signed ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                      {t.signed ? '✅ Assinado' : '⏳ Pendente'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>

        {asset.images?.length > 0 && (
          <TabsContent value="fotos">
            <Card><CardContent className="p-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {asset.images.map((url, i) => (
                  <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                    <img src={url} alt={`Foto ${i + 1}`} className="rounded-lg border object-cover w-full h-32" />
                  </a>
                ))}
              </div>
            </CardContent></Card>
          </TabsContent>
        )}
      </Tabs>

      {/* Dialogs */}
      <MovementDialog open={movementOpen} onOpenChange={setMovementOpen} asset={asset} user={user} onSuccess={() => queryClient.invalidateQueries({ queryKey: ['asset-movements', id] })} />
      <MaintenanceDialog open={maintenanceOpen} onOpenChange={setMaintenanceOpen} asset={asset} user={user} onSuccess={() => queryClient.invalidateQueries({ queryKey: ['asset-maintenances', id] })} />
      <TermDialog open={termOpen} onOpenChange={setTermOpen} asset={asset} user={user} onSuccess={() => queryClient.invalidateQueries({ queryKey: ['asset-terms', id] })} />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover ativo do inventário?</AlertDialogTitle>
            <AlertDialogDescription>O ativo será marcado como removido mas o histórico será mantido.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">Remover</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-muted-foreground text-xs flex-shrink-0">{label}</span>
      <span className="font-medium text-right text-xs">{value || '—'}</span>
    </div>
  );
}