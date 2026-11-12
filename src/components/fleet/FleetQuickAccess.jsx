import React from 'react';
import { Link } from 'react-router-dom';
import { Car, CalendarPlus, ChevronRight } from 'lucide-react';
import { useFleet } from '@/lib/FleetContext';

// Acessos rápidos da aba INÍCIO. "Motorista NF" só aparece para o perfil de
// frota Motorista ativo; "Solicitar Veículo" vale para qualquer usuário logado.
export default function FleetQuickAccess() {
  const { role, loading } = useFleet();
  if (loading) return null;

  return (
    <div className="px-4 lg:px-8 pt-4 max-w-6xl mx-auto">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {role === 'driver' && (
          <Link
            to="/frota/motorista"
            className="group flex items-center gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-4 hover:bg-primary/10 transition-colors"
          >
            <span className="w-11 h-11 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shrink-0">
              <Car className="w-5 h-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Motorista NF</span>
              <span className="block text-[11px] text-muted-foreground">
                Viagem, checklist, abastecimento e ocorrências
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
          </Link>
        )}
        <Link
          to="/frota/solicitar"
          className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 hover:border-primary/30 hover:bg-accent/40 transition-colors"
        >
          <span className="w-11 h-11 rounded-xl bg-chart-5/15 text-chart-5 flex items-center justify-center shrink-0">
            <CalendarPlus className="w-5 h-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Solicitar Veículo</span>
            <span className="block text-[11px] text-muted-foreground">
              Abra e acompanhe as suas solicitações
            </span>
          </span>
          <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
        </Link>
      </div>
    </div>
  );
}