import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Upload, CheckCircle, AlertTriangle, Download } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { generatePatrimonyCode, ASSET_TYPE_LABELS } from '@/lib/inventoryUtils';
import { useQueryClient } from '@tanstack/react-query';

export default function InventoryImport() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const downloadTemplate = () => {
    const headers = ['codigo_patrimonial','numero_serie','tipo','marca','modelo','hostname','ip','mac','so','processador','ram','armazenamento','setor','local','responsavel','email_responsavel','data_aquisicao','valor','nota_fiscal','fornecedor','garantia','status','observacoes'];
    const example = ['PAT-2025-00001','SN123456','notebook','Dell','Latitude 5520','CORP-NB-001','192.168.1.100','AA:BB:CC:DD:EE:FF','Windows 11 Pro','Intel i5','16 GB','256 GB SSD','TI','Sala Servidores','João Silva','joao@empresa.com','2025-01-15','4500.00','NF-001','Dell Brasil','2028-01-15','em_uso',''];
    const csv = [headers, example].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'modelo-importacao-inventario.csv'; a.click();
  };

  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setLoading(true);
    setResult(null);

    const text = await file.text();
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) { toast({ title: 'Arquivo inválido.', variant: 'destructive' }); setLoading(false); return; }

    const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim().toLowerCase());
    const rows = lines.slice(1);

    const typeMap = {};
    Object.entries(ASSET_TYPE_LABELS).forEach(([k, v]) => {
      typeMap[v.toLowerCase()] = k;
      typeMap[k.toLowerCase()] = k;
    });

    const statusMap = { 'em uso': 'em_uso', 'em_uso': 'em_uso', 'estoque': 'estoque', 'manutenção': 'manutencao', 'manutencao': 'manutencao', 'baixado': 'baixado', 'reservado': 'reservado' };

    let success = 0, failed = 0, errors = [];

    for (let i = 0; i < rows.length; i++) {
      const cols = rows[i].split(',').map(c => c.replace(/"/g, '').trim());
      const row = {};
      headers.forEach((h, idx) => { row[h] = cols[idx] || ''; });

      const code = row['codigo_patrimonial'] || row['codigo'] || generatePatrimonyCode();
      const assetType = typeMap[(row['tipo'] || '').toLowerCase()] || 'outro';
      const status = statusMap[(row['status'] || '').toLowerCase()] || 'estoque';

      const assetData = {
        patrimony_code: code, serial_number: row['numero_serie'] || '', asset_type: assetType,
        brand: row['marca'] || '', model: row['modelo'] || '', hostname: row['hostname'] || '',
        ip_address: row['ip'] || '', mac_address: row['mac'] || '',
        operating_system: row['so'] || '', processor: row['processador'] || '',
        ram: row['ram'] || '', storage: row['armazenamento'] || '',
        sector: row['setor'] || '', physical_location: row['local'] || '',
        responsible_name: row['responsavel'] || '', responsible_email: row['email_responsavel'] || '',
        acquisition_date: row['data_aquisicao'] || '',
        acquisition_value: row['valor'] ? parseFloat(row['valor']) : null,
        invoice_number: row['nota_fiscal'] || '', supplier: row['fornecedor'] || '',
        warranty_date: row['garantia'] || '', status, observations: row['observacoes'] || '',
        is_deleted: false,
      };

      try {
        await base44.entities.Asset.create(assetData);
        success++;
      } catch (err) {
        failed++;
        errors.push(`Linha ${i + 2}: ${err.message || 'Erro desconhecido'}`);
      }
    }

    queryClient.invalidateQueries({ queryKey: ['assets'] });
    queryClient.invalidateQueries({ queryKey: ['assets-dashboard'] });
    setResult({ success, failed, errors });
    setLoading(false);
    toast({ title: `Importação concluída: ${success} criados, ${failed} erros.` });
  };

  return (
    <div className="p-4 lg:p-6 max-w-3xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}><ArrowLeft className="w-4 h-4" /></Button>
        <h1 className="text-xl font-bold">📥 Importar Ativos em Massa</h1>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-sm">Instruções</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>Faça o upload de um arquivo CSV com os ativos para importar em massa.</p>
          <ol className="list-decimal list-inside space-y-1">
            <li>Baixe o modelo CSV abaixo.</li>
            <li>Preencha os dados dos seus ativos.</li>
            <li>Faça o upload do arquivo preenchido.</li>
            <li>O sistema irá criar todos os ativos automaticamente.</li>
          </ol>
          <Button variant="outline" size="sm" onClick={downloadTemplate}><Download className="w-4 h-4 mr-2" /> Baixar Modelo CSV</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-sm">Upload do Arquivo</CardTitle></CardHeader>
        <CardContent>
          <label className={`flex flex-col items-center justify-center gap-3 p-8 border-2 border-dashed rounded-xl cursor-pointer transition-all ${loading ? 'opacity-50 pointer-events-none' : 'hover:border-primary/50 hover:bg-muted/30'}`}>
            {loading ? (
              <>
                <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
                <p className="text-sm text-muted-foreground">Importando ativos...</p>
              </>
            ) : (
              <>
                <Upload className="w-10 h-10 text-muted-foreground" />
                <p className="font-medium">Clique para selecionar o arquivo CSV</p>
                <p className="text-xs text-muted-foreground">Formato: .csv (separado por vírgulas)</p>
              </>
            )}
            <input type="file" accept=".csv,.txt" className="hidden" onChange={handleFile} disabled={loading} />
          </label>
        </CardContent>
      </Card>

      {result && (
        <Card className={result.failed === 0 ? 'border-green-200 bg-green-50' : 'border-yellow-200 bg-yellow-50'}>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-3">
              {result.failed === 0 ? <CheckCircle className="w-6 h-6 text-green-600" /> : <AlertTriangle className="w-6 h-6 text-yellow-600" />}
              <div>
                <p className="font-semibold">{result.success} ativo(s) importado(s) com sucesso</p>
                {result.failed > 0 && <p className="text-sm text-yellow-700">{result.failed} erro(s) encontrado(s)</p>}
              </div>
            </div>
            {result.errors.length > 0 && (
              <div className="space-y-1">
                {result.errors.map((e, i) => <p key={i} className="text-xs text-red-600">{e}</p>)}
              </div>
            )}
            <Button size="sm" onClick={() => navigate('/inventario/ativos')}>Ver Ativos Importados</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}