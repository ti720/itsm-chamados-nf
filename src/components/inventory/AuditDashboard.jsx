import React from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AUDIT_RESULT_CONFIG } from '@/lib/inventoryUtils';
import { ArrowLeft, MapPin, User, Calendar, FileText, ClipboardList } from 'lucide-react';

const RESULT_META = {
  localizado: { ...AUDIT_RESULT_CONFIG.localizado, dot: 'bg-green-500' },
  nao_localizado: { ...AUDIT_RESULT_CONFIG.nao_localizado, dot: 'bg-red-500' },
  divergente: { ...AUDIT_RESULT_CONFIG.divergente, dot: 'bg-yellow-500' },
  outro_setor: { ...AUDIT_RESULT_CONFIG.outro_setor, dot: 'bg-purple-500' },
};

export default function AuditDashboard({ audit, onBack }) {
  const items = audit.items || [];

  const counts = {
    localizado: 0,
    nao_localizado: 0,
    divergente: 0,
    outro_setor: 0,
    pendente: 0,
  };
  items.forEach((i) => {
    if (i.result && counts[i.result] !== undefined) counts[i.result] += 1;
    else if (!i.result) counts.pendente += 1;
  });

  const conferidos = items.length - counts.pendente;
  const pct = items.length ? Math.round((conferidos / items.length) * 100) : 0;

  const stats = [
    { key: 'total', label: 'Total de Itens', value: items.length, color: 'bg-primary/10 text-primary' },
    { key: 'localizado', label: 'Localizados', value: counts.localizado, color: 'bg-green-50 text-green-700' },
    { key: 'nao_localizado', label: 'Não Localizados', value: counts.nao_localizado, color: 'bg-red-50 text-red-700' },
    { key: 'divergente', label: 'Divergentes', value: counts.divergente, color: 'bg-yellow-50 text-yellow-700' },
    { key: 'outro_setor', label: 'Outro Setor', value: counts.outro_setor, color: 'bg-purple-50 text-purple-700' },
    { key: 'pendente', label: 'Não Conferidos', value: counts.pendente, color: 'bg-gray-100 text-gray-600' },
  ];

  return (
    <div className="p-4 lg:p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon" onClick={onBack}><ArrowLeft className="w-4 h-4" /></Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold truncate">{audit.audit_name}</h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground mt-1">
            <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{audit.sector || '—'}</span>
            <span className="flex items-center gap-1"><User className="w-3.5 h-3.5" />{audit.auditor_name || '—'}</span>
            <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{audit.audit_date ? format(new Date(audit.audit_date), 'dd/MM/yyyy', { locale: ptBR }) : '—'}</span>
            <span className={`px-2 py-0.5 rounded-full font-medium ${audit.status === 'finalizada' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
              {audit.status === 'finalizada' ? '✅ Finalizada' : '⏳ Em Andamento'}
            </span>
          </div>
        </div>
      </div>

      {/* Progresso de conferência */}
      <Card>
        <CardContent className="pt-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">Progresso da Conferência</span>
            <span className="text-sm font-bold text-primary">{conferidos}/{items.length} ({pct}%)</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
          </div>
        </CardContent>
      </Card>

      {/* Resumo estatístico */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map((s) => (
          <Card key={s.key} className="border-0 shadow-sm">
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <p className={`text-2xl font-bold mt-1 ${s.color.split(' ')[1]}`}>{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Lista detalhada de itens */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2"><ClipboardList className="w-4 h-4" /> Itens Auditados</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {items.length === 0 ? (
            <p className="text-center py-10 text-sm text-muted-foreground">Nenhum item nesta auditoria.</p>
          ) : (
            <div className="divide-y">
              {items.map((item, idx) => {
                const meta = item.result ? RESULT_META[item.result] : null;
                return (
                  <div key={item.asset_id || idx} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-mono text-xs text-primary font-bold">{item.patrimony_code || '—'}</p>
                      <p className="text-sm">{item.asset_name || 'Ativo sem descrição'}</p>
                      {item.observations && (
                        <p className="text-xs text-muted-foreground mt-1 flex items-start gap-1">
                          <FileText className="w-3 h-3 mt-0.5 flex-shrink-0" />{item.observations}
                        </p>
                      )}
                    </div>
                    <div className="flex-shrink-0">
                      {meta ? (
                        <span className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full font-medium ${meta.color}`}>
                          <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                          {meta.label}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full font-medium bg-gray-100 text-gray-500">
                          <span className="w-2 h-2 rounded-full bg-gray-300" />
                          Não conferido
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}