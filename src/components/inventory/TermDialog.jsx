import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { base44 } from '@/api/base44Client';
import { useToast } from '@/components/ui/use-toast';
import { useQueryClient } from '@tanstack/react-query';
import { ASSET_TYPE_LABELS, CONSERVATION_LABELS } from '@/lib/inventoryUtils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

export default function TermDialog({ open, onOpenChange, asset, user, onSuccess }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    employee_name: '', employee_email: '', employee_sector: '', employee_role: '',
    conservation_state: 'bom', delivery_date: new Date().toISOString().split('T')[0],
    observations: '',
  });
  const [loading, setLoading] = useState(false);
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async () => {
    if (!form.employee_name || !form.delivery_date) {
      toast({ title: 'Preencha os campos obrigatórios.', variant: 'destructive' });
      return;
    }
    setLoading(true);
    const term = await base44.entities.ResponsibilityTerm.create({
      asset_id: asset.id,
      asset_patrimony_code: asset.patrimony_code,
      asset_description: `${ASSET_TYPE_LABELS[asset.asset_type] || asset.asset_type} ${asset.brand || ''} ${asset.model || ''} — S/N: ${asset.serial_number || 'N/A'}`,
      ...form,
      generated_by_name: user?.full_name,
    });
    toast({ title: '✅ Termo gerado!' });
    setLoading(false);
    onSuccess?.();
    onOpenChange(false);
    // Auto print
    printTerm({ ...form, asset, termId: term.id });
  };

  const printTerm = ({ employee_name, employee_email, employee_sector, employee_role, conservation_state, delivery_date, observations, asset }) => {
    const assetDesc = `${ASSET_TYPE_LABELS[asset.asset_type] || asset.asset_type} ${asset.brand || ''} ${asset.model || ''}`;
    const deliveryFmt = delivery_date ? format(new Date(delivery_date), "dd 'de' MMMM 'de' yyyy", { locale: ptBR }) : '___/___/______';
    const win = window.open('', '_blank');
    win.document.write(`
      <html><head><title>Termo de Responsabilidade</title>
      <style>
        body{font-family:Arial,sans-serif;max-width:700px;margin:40px auto;color:#222;font-size:13px;line-height:1.6}
        h1{text-align:center;font-size:18px;text-transform:uppercase;margin-bottom:4px}
        h2{text-align:center;font-size:12px;color:#555;margin:0 0 24px}
        .section{margin-bottom:20px}
        .row{display:flex;gap:16px;margin-bottom:8px}
        .field{flex:1;border-bottom:1px solid #333;padding-bottom:2px}
        .field label{display:block;font-size:10px;color:#666;text-transform:uppercase;margin-bottom:2px}
        .field span{font-weight:600}
        .clause{text-align:justify;margin-bottom:12px;font-size:12px}
        .sign{margin-top:60px;display:flex;justify-content:space-between}
        .sign-block{text-align:center;width:45%}
        .sign-line{border-top:1px solid #333;padding-top:4px;font-size:11px;color:#555}
        @media print{body{margin:20px}}
      </style></head>
      <body>
        <h1>Termo de Responsabilidade</h1>
        <h2>Entrega de Equipamento de TI — NORTEFILM</h2>
        <div class="section">
          <div class="row">
            <div class="field"><label>Colaborador</label><span>${escapeHtml(employee_name)}</span></div>
            <div class="field"><label>E-mail</label><span>${escapeHtml(employee_email || '—')}</span></div>
          </div>
          <div class="row">
            <div class="field"><label>Setor</label><span>${escapeHtml(employee_sector || '—')}</span></div>
            <div class="field"><label>Cargo</label><span>${escapeHtml(employee_role || '—')}</span></div>
          </div>
        </div>
        <div class="section">
          <div class="row">
            <div class="field"><label>Equipamento</label><span>${escapeHtml(assetDesc)}</span></div>
            <div class="field"><label>Código Patrimonial</label><span>${escapeHtml(asset.patrimony_code)}</span></div>
          </div>
          <div class="row">
            <div class="field"><label>Número de Série</label><span>${escapeHtml(asset.serial_number || '—')}</span></div>
            <div class="field"><label>Estado de Conservação</label><span>${escapeHtml(CONSERVATION_LABELS[conservation_state] || conservation_state)}</span></div>
          </div>
          <div class="row">
            <div class="field"><label>Data de Entrega</label><span>${escapeHtml(deliveryFmt)}</span></div>
          </div>
        </div>
        <div class="clause"><strong>CLÁUSULA DE RESPONSABILIDADE:</strong> O(A) colaborador(a) acima identificado(a) declara ter recebido o equipamento descrito neste termo em perfeitas condições de uso e se compromete a utilizá-lo exclusivamente para fins corporativos, responsabilizando-se pela sua guarda, conservação e uso adequado.</div>
        <div class="clause">Em caso de danos causados por mau uso, descuido, perda ou extravio do equipamento, o(a) colaborador(a) assumirá a responsabilidade pelos prejuízos decorrentes, podendo responder civil e/ou administrativamente.</div>
        <div class="clause">A devolução do equipamento deverá ser feita ao setor de TI quando solicitada ou no desligamento do colaborador.</div>
        ${observations ? `<div class="clause"><strong>Observações:</strong> ${escapeHtml(observations)}</div>` : ''}
        <div class="sign">
          <div class="sign-block"><div class="sign-line">${escapeHtml(employee_name)}<br/>Colaborador(a)</div></div>
          <div class="sign-block"><div class="sign-line">Responsável TI — NORTEFILM</div></div>
        </div>
        <script>window.onload=()=>{window.print();}</script>
      </body></html>
    `);
    win.document.close();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>📝 Gerar Termo de Responsabilidade</DialogTitle></DialogHeader>
        <div className="space-y-3 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label>Nome do Colaborador *</Label><Input value={form.employee_name} onChange={e => set('employee_name', e.target.value)} /></div>
            <div className="space-y-1"><Label>E-mail</Label><Input type="email" value={form.employee_email} onChange={e => set('employee_email', e.target.value)} /></div>
            <div className="space-y-1"><Label>Setor</Label><Input value={form.employee_sector} onChange={e => set('employee_sector', e.target.value)} /></div>
            <div className="space-y-1"><Label>Cargo</Label><Input value={form.employee_role} onChange={e => set('employee_role', e.target.value)} /></div>
            <div className="space-y-1">
              <Label>Estado de Conservação</Label>
              <Select value={form.conservation_state} onValueChange={v => set('conservation_state', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(CONSERVATION_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>Data de Entrega *</Label><Input type="date" value={form.delivery_date} onChange={e => set('delivery_date', e.target.value)} /></div>
          </div>
          <div className="space-y-1"><Label>Observações</Label><Textarea value={form.observations} onChange={e => set('observations', e.target.value)} rows={2} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={loading}>Gerar e Imprimir Termo</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}