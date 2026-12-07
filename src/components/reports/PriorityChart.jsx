import React from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { formatPercent } from '@/lib/reportUtils';

const COLORS = {
  critica: '#dc2626',
  alta: '#ea580c',
  media: '#eab308',
  baixa: '#2563eb',
};

export default function PriorityChart({ rows, total }) {
  const data = rows.filter((row) => row.count > 0);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Distribuição por prioridade</CardTitle>
        <CardDescription>Classificação dos chamados do recorte</CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">Não disponível: nenhum chamado no recorte.</p>
        ) : (
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="w-full sm:w-1/2" style={{ height: 210 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data} dataKey="count" nameKey="label" innerRadius={54} outerRadius={82} paddingAngle={2}>
                    {data.map((row) => (
                      <Cell key={row.key} fill={COLORS[row.key] || '#64748b'} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value, name) => [`${value} chamados`, name]} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="w-full sm:w-1/2 space-y-2">
              {rows.map((row) => (
                <div key={row.key} className="flex items-center gap-2 text-sm">
                  <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[row.key] || '#64748b' }} />
                  <span className="flex-1 text-foreground">{row.label}</span>
                  <span className="font-semibold text-foreground">{row.count}</span>
                  <span className="text-xs text-muted-foreground w-14 text-right">{formatPercent(row.count, total)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}