import React, { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Upload, Loader2, Users } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { parseCollaboratorsCsv } from '@/lib/csvUtils';

export default function CollaboratorCsvUpload() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const inputRef = useRef(null);
  const [importing, setImporting] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const rows = parseCollaboratorsCsv(text);
      if (!rows.length) {
        toast({ title: 'Nenhum colaborador válido encontrado no CSV.', variant: 'destructive' });
      } else {
        // Substitui a base atual de colaboradores pelos dados do CSV.
        try { await base44.entities.Colaborador.deleteMany({}); } catch { /* base vazia */ }
        await base44.entities.Colaborador.bulkCreate(rows);
        queryClient.invalidateQueries({ queryKey: ['colaboradores'] });
        toast({ title: `${rows.length} colaborador(es) importado(s).` });
      }
    } catch {
      toast({ title: 'Erro ao importar CSV.', variant: 'destructive' });
    }
    setImporting(false);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <label className="flex items-center gap-2 px-4 py-2 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary/50 hover:bg-muted/50 transition-all">
      {importing ? <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" /> : <Upload className="w-4 h-4 text-muted-foreground" />}
      <span className="text-sm">Importar colaboradores (CSV)</span>
      <span className="text-xs text-muted-foreground flex items-center gap-1"><Users className="w-3 h-3" /> Nome, Cargo, Departamento, WhatsApp</span>
      <input ref={inputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleFile} />
    </label>
  );
}