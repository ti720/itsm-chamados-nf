import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Monitor, Package, Wrench, AlertTriangle, PlusCircle,
  TrendingUp, Users, Clock, ShieldAlert, BarChart2
} from 'lucide-react';
import { ASSET_TYPE_LABELS, ASSET_STATUS_CONFIG, isWarrantyExpiringSoon, isWarrantyExpired } from '@/lib/inventoryUtils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const COLORS = ['#1d4ed8','#16a34a','#d97706','#dc2626','#9333ea','#0891b2','#65a30d','#db2777'];

export default function InventoryDashboard() {
  const { data: assets = [], isLoading } = useQuery({
    queryKey: ['assets-dashboard'],
    queryFn: () => base44.entities.Asset.filter({ is_deleted: false }, '-created_date', 1000),
  });

  const { data: movements = [] } = useQuery({
    queryKey: ['movements-recent'],
    queryFn: () => base44.entities.AssetMovement.list('-created_date', 10),
  });

  const stats = useMemo(() => {
    const total = assets.length;
    const byStatus = {};
    const byType = {};
    const bySector = {};
    let noResponsible = 0;
    let warrantySoon = 0;
    let warrantyExpired = 0;

    assets.forEach(a => {
      byStatus[a.status] = (byStatus[a.status] || 0) + 1;
      byType[a.asset_type] = (byType[a.asset_type] || 0) + 1;
      if (a.sector) bySector[a.sector] = (bySector[a.sector] || 0) + 1;
      if (!a.responsible_name) noResponsible++;
      if (isWarrantyExpiringSoon(a.warranty_date)) warrantySoon++;
      if (isWarrantyExpired(a.warranty_date)) warrantyExpired++;
    });

    const typeChart = Object.entries(byType)
      .map(([k, v]) => ({ name: ASSET_TYPE_LABELS[k] || k, value: v }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);

    const sectorChart = Object.entries(bySector)
      .map(([k, v]) => ({ name: k, value: v }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);

    return { total, byStatus, byType, bySector, noResponsible, warrantySoon, warrantyExpired, typeChart, sectorChart };
  }, [assets]);

  const statCards = [
    { label: 'Total de Ativos', value: stats.total, icon: Monitor, color: 'text-primary', bg: 'bg-primary/10' },
    { label: 'Em Uso', value: stats.byStatus?.em_uso || 0, icon: TrendingUp, color: 'text-green-600', bg: 'bg-green-100' },
    { label: 'Em Estoque', value: stats.byStatus?.estoque || 0, icon: Package, color: 'text-blue-600', bg: 'bg-blue-100' },
    { label: 'Em Manutenção', value: stats.byStatus?.manutencao || 0, icon: Wrench, color: 'text-yellow-600', bg: 'bg-yellow-100' },
    { label: 'Baixados', value: stats.byStatus?.baixado || 0, icon: BarChart2, color: 'text-red-600', bg: 'bg-red-100' },
    { label: 'Sem Responsável', value: stats.noResponsible, icon: Users, color: 'text-orange-600', bg: 'bg-orange-100' },
    { label: 'Garantia Vencendo', value: stats.warrantySoon, icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-100' },
    { label: 'Garantia Vencida', value: stats.warrantyExpired, icon: ShieldAlert, color: 'text-red-600', bg: 'bg-red-100' },
  ];

  if (isLoading) return (
    <div className="flex justify-center items-center py-32">
      <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Monitor className="w-6 h-6 text-primary" /> Dashboard — Inventário TI
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Visão geral do parque tecnológico</p>
        </div>
        <Link to="/inventario/ativos/novo">
          <Button className="gap-2"><PlusCircle className="w-4 h-4" /> Novo Ativo</Button>
        </Link>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {statCards.map((s, i) => (
          <Card key={i} className="hover:shadow-md transition-shadow">
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center flex-shrink-0`}>
                <s.icon className={`w-5 h-5 ${s.color}`} />
              </div>
              <div className="min-w-0">
                <p className="text-2xl font-bold leading-none">{s.value}</p>
                <p className="text-xs text-muted-foreground mt-0.5 leading-tight">{s.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Ativos por Tipo</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={stats.typeChart} layout="vertical" margin={{ left: 10 }}>
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} width={100} />
                <Tooltip />
                <Bar dataKey="value" fill="#1d4ed8" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Ativos por Setor</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.sectorChart.length === 0 ? (
              <div className="flex items-center justify-center h-[220px] text-muted-foreground text-sm">Nenhum dado</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={stats.sectorChart} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, value }) => `${name}: ${value}`}>
                    {stats.sectorChart.map((_, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent movements */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Clock className="w-4 h-4" /> Últimas Movimentações
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {movements.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">Nenhuma movimentação registrada.</p>
          ) : (
            <div className="divide-y">
              {movements.map(m => (
                <div key={m.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{m.asset_name || m.asset_patrimony_code}</p>
                    <p className="text-xs text-muted-foreground">
                      {m.origin_sector} → {m.destination_sector} · {m.reason}
                    </p>
                  </div>
                  <div className="text-xs text-muted-foreground flex-shrink-0">
                    {m.movement_date ? format(new Date(m.movement_date), 'dd/MM/yyyy', { locale: ptBR }) : '—'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick links */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Todos os Ativos', to: '/inventario/ativos', emoji: '📋' },
          { label: 'Manutenções', to: '/inventario/manutencao', emoji: '🔧' },
          { label: 'Movimentações', to: '/inventario/movimentacoes', emoji: '🔄' },
          { label: 'Auditoria', to: '/inventario/auditoria', emoji: '🔍' },
          { label: 'Relatórios', to: '/inventario/relatorios', emoji: '📊' },
          { label: 'Termos', to: '/inventario/termos', emoji: '📝' },
          { label: 'Novo Ativo', to: '/inventario/ativos/novo', emoji: '➕' },
          { label: 'Importar', to: '/inventario/importar', emoji: '📥' },
          { label: 'Descoberta', to: '/inventario/descoberta', emoji: '🔎' },
        ].map(link => (
          <Link key={link.to} to={link.to}>
            <Card className="hover:shadow-md hover:border-primary/30 transition-all cursor-pointer">
              <CardContent className="p-4 flex items-center gap-3">
                <span className="text-2xl">{link.emoji}</span>
                <span className="text-sm font-medium">{link.label}</span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}