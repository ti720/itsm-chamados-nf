import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import PhotoInput from '@/components/fleet/PhotoInput';

// Formulário de vistoria reutilizado no checklist de saída e de retorno.
export default function ChecklistForm({ items, setItem }) {
  const answered = items.filter((item) => item.condition).length;
  const progress = Math.round((answered / items.length) * 100);
  const issues = items.filter((item) => item.condition === 'avaria').length;

  return (
    <div className="space-y-3">
      <Card className="shadow-none">
        <CardContent className="p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium">Progresso da vistoria</span>
            <span className="text-muted-foreground">{answered}/{items.length} · {progress}%</span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-[11px] text-muted-foreground">
            {issues > 0 ? `${issues} item(ns) com avaria` : 'Nenhuma avaria registrada até agora'}
          </p>
        </CardContent>
      </Card>

      {items.map((item) => (
        <Card key={item.key} className="shadow-none">
          <CardContent className="p-3 space-y-2">
            <p className="text-xs font-medium">{item.label}</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setItem(item.key, 'condition', 'ok')}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors ${
                  item.condition === 'ok'
                    ? 'border-success/40 bg-success/15 text-success'
                    : 'border-border text-muted-foreground hover:bg-accent'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Sem problemas
              </button>
              <button
                type="button"
                onClick={() => setItem(item.key, 'condition', 'avaria')}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors ${
                  item.condition === 'avaria'
                    ? 'border-destructive/40 bg-destructive/10 text-destructive'
                    : 'border-border text-muted-foreground hover:bg-accent'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" /> Com avaria
              </button>
            </div>
            {item.condition === 'avaria' && (
              <Textarea
                rows={2}
                value={item.observation}
                onChange={(e) => setItem(item.key, 'observation', e.target.value)}
                placeholder="Descreva a avaria encontrada"
                className="text-xs"
              />
            )}
            {item.condition && (
              <div className="pt-0.5">
                <PhotoInput
                  photos={item.photo ? [item.photo] : []}
                  onChange={(list) => setItem(item.key, 'photo', list[list.length - 1] || '')}
                  max={1}
                  compact
                  label={item.photo ? 'Foto do item anexada' : 'Tirar foto deste item'}
                />
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}