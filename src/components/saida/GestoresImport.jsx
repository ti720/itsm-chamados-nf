import React, { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, Upload, X } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

const digits = (v) => String(v || '').replace(/\D/g, '');
const norm = (v) => String(v || '').toLowerCase().replace(/\s+/g, ' ').trim();

function detectDelimiter(line) {
  if (line.includes('\t')) return '\t';
  if (line.includes(';')) return ';';
  return ',';
}

// Cada linha: uma célula com o WhatsApp (10 a 13 dígitos) e outra com o nome do gestor.
function rowToGestor(line) {
  const cells = line
    .split(detectDelimiter(line))
    .map((c) => c.replace(/^"|"$/g, '').trim())
    .filter(Boolean);
  if (cells.length < 2) return null;
  const phoneCell = cells.find((c) => {
    const d = digits(c);
    return d.length >= 10 && d.length <= 13;
  });
  if (!phoneCell) return null;
  const nome = cells.filter((c) => c !== phoneCell).join(' ').trim();
  if (!nome) return null;
  return { nome, whatsapp: digits(phoneCell) };
}

function parseCsv(text) {
  const rows = [];
  let invalid = 0;
  String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .forEach((line) => {
      const gestor = rowToGestor(line);
      if (gestor) rows.push(gestor);
      else invalid += 1;
    });
  return { rows, invalid };
}

async function parsePdf(file) {
  const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
  const result = await base44.integrations.Core.ExtractDataFromUploadedFile({
    file_url,
    json_schema: {
      type: 'object',
      properties: {
        gestores: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              nome: { type: 'string' },
              whatsapp: { type: 'string' },
            },
            required: ['nome', 'whatsapp'],
          },
        },
      },
    },
  });
  if (result?.status !== 'success') throw new Error('extract_failed');
  const rows = (result.output?.gestores || [])
    .map((r) => ({ nome: String(r.nome || '').trim(), whatsapp: digits(r.whatsapp) }))
    .filter((r) => r.nome);
  return { rows, invalid: 0 };
}

export default function GestoresImport() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState(null);

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    if (inputRef.current) inputRef.current.value = '';
    if (!file) return;

    setBusy(true);
    setSummary(null);
    try {
      const isPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf';
      const parsed = isPdf ? await parsePdf(file) : parseCsv(await file.text());

      const existing = await base44.entities.Gestor.list('-created_date', 500);
      const phones = new Set();
      const names = new Set();
      (existing || []).forEach((g) => {
        const phone = digits(g.whatsapp);
        if (phone) phones.add(phone);
        const name = norm(g.nome);
        if (name) names.add(name);
      });

      const toCreate = [];
      const ignored = [];
      let existingCount = 0;
      let errors = parsed.invalid || 0;

      parsed.rows.forEach((g) => {
        const phone = digits(g.whatsapp);
        const name = norm(g.nome);
        if (!name || phone.length < 10 || phone.length > 13) {
          errors += 1;
          if (ignored.length < 5) ignored.push(g.nome || '(sem nome)');
          return;
        }
        if (phones.has(phone) || names.has(name)) {
          existingCount += 1;
          return;
        }
        phones.add(phone);
        names.add(name);
        toCreate.push({ nome: g.nome, whatsapp: phone });
      });

      if (toCreate.length) await base44.entities.Gestor.bulkCreate(toCreate);
      queryClient.invalidateQueries({ queryKey: ['gestores'] });

      setSummary({
        incluidos: toCreate.length,
        existentes: existingCount,
        erros: errors,
        ignorados: ignored,
      });
      toast({ title: `${toCreate.length} gestor(es) incluído(s)` });
    } catch {
      toast({ title: 'Não foi possível ler o arquivo. Use um CSV ou PDF com nome e WhatsApp.', variant: 'destructive' });
    }
    setBusy(false);
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.pdf,.txt,text/csv,application/pdf"
        className="hidden"
        onChange={handleFile}
      />
      <Button
        variant="outline"
        className="gap-2"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        title="Importar gestores e WhatsApp de um arquivo CSV ou PDF"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
        Importar Gestores
      </Button>

      {summary && (
        <Card className="border-primary/30">
          <CardContent className="p-3 text-xs space-y-1">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold">Resumo da importação</p>
              <button type="button" onClick={() => setSummary(null)} aria-label="Fechar resumo">
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
            <p>
              ✅ Incluídos: <strong>{summary.incluidos}</strong> · ⏭️ Já existentes: <strong>{summary.existentes}</strong> · ⚠️ Com erros: <strong>{summary.erros}</strong>
            </p>
            {summary.ignorados.length > 0 && (
              <p className="text-muted-foreground">Ignorados: {summary.ignorados.join(' · ')}</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}