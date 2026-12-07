import React from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList } from 'recharts';

export default function CategoryChart({ rows, total }) {
  const data = rows.map((row) => ({ name: row.label, value: row.count, percent: row.percent }));

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Chamados por categoria</CardTitle>
        <CardDescription>Volume e participação sobre o total de {total} chamados</CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">Não disponível: nenhum chamado classificado no recorte.</p>
        ) : (
          <div style={{ height: Math.max(220, data.length * 38) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} layout="vertical" margin={{ top: 4, right: 40, bottom: 4, left: 0 }}>
                <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis type="category" dataKey="name" width={124} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  formatter={(value, _name, props) => [
                    `${value} chamados (${props.payload.percent.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)`,
                    'Quantidade',
                  ]}
                />
                <Bar dataKey="value" fill="hsl(var(--chart-1))" radius={[0, 4, 4, 0]} barSize={16}>
                  <LabelList dataKey="value" position="right" style={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}