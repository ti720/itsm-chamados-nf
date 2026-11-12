import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, RefreshCw, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { fleetApi } from '@/lib/fleetApi';

export default function FleetNoAccess({ bootstrapAvailable, onRefresh }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const activate = async () => {
    setBusy(true);
    setError('');
    try {
      await fleetApi.access.bootstrap();
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-2xl mx-auto">
      <Card className="border-border/70 shadow-sm">
        <CardContent className="p-6 sm:p-8 space-y-4">
          <span className="w-11 h-11 rounded-xl bg-warning/15 text-warning flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" />
          </span>
          <div className="space-y-1">
            <h1 className="text-lg font-semibold">Sua conta não tem acesso à frota</h1>
            <p className="text-sm text-muted-foreground">
              As permissões do Driver são independentes do perfil de TI. Peça a um Administrador de
              Frota para conceder seu acesso.
            </p>
          </div>

          {bootstrapAvailable && (
            <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-3">
              <p className="text-sm font-medium">Nenhum Administrador de Frota ativo</p>
              <p className="text-xs text-muted-foreground">
                Como gestor do ITSM, você pode ativar o primeiro Administrador de Frota. Depois disso,
                os demais acessos são concedidos por ele.
              </p>
              <Button size="sm" onClick={activate} disabled={busy}>
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                Ativar como Administrador de Frota
              </Button>
            </div>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}

          <Button asChild variant="outline" size="sm">
            <Link to="/">Voltar ao ITSM</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}