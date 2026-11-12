import React from 'react';
import { useFleet } from '@/lib/FleetContext';
import FleetNoAccess from './FleetNoAccess';

// Autorização de exibição: o perfil vem do servidor. Todas as operações são
// revalidadas nas funções de backend — esconder a tela não é a proteção.
export default function FleetGate({ children }) {
  const { loading, access, error, bootstrapAvailable, refresh } = useFleet();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Verificando acesso à frota...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <p className="text-sm text-destructive">{error}</p>
          <button className="mt-3 text-sm font-medium underline" onClick={refresh}>
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  if (!access) {
    return <FleetNoAccess bootstrapAvailable={bootstrapAvailable} onRefresh={refresh} />;
  }

  return children;
}