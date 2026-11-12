import React from 'react';
import { Link } from 'react-router-dom';
import { Car, CalendarPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFleet } from '@/lib/FleetContext';

// Acessos rápidos de frota na aba INÍCIO, no mesmo padrão dos botões do ITSM
// (mesma forma, tamanho e tipografia), diferenciados apenas pela cor.
// "Motorista NF" só aparece para o perfil de frota Motorista ativo;
// "Solicitar Veículo" vale para qualquer usuário logado.
export default function FleetQuickAccess({ variant = 'stack' }) {
  const { role, loading } = useFleet();
  if (loading) return null;

  const isInline = variant === 'inline';

  const cls = isInline
    ? 'text-sm font-bold gap-2'
    : 'w-full h-12 text-sm font-bold rounded-2xl shadow gap-3';

  return (
    <>
      {role === 'driver' && (
        <Link to="/frota/motorista" className={isInline ? undefined : 'block'}>
          <Button className={`${cls} bg-sky-600 hover:bg-sky-700 text-white`}>
            <Car className={isInline ? 'w-4 h-4' : 'w-5 h-5'} />
            Motorista NF
          </Button>
        </Link>
      )}

      <Link to="/frota/solicitar" className={isInline ? undefined : 'block'}>
        <Button className={`${cls} bg-emerald-600 hover:bg-emerald-700 text-white`}>
          <CalendarPlus className={isInline ? 'w-4 h-4' : 'w-5 h-5'} />
          Solicitar Veículo
        </Button>
      </Link>
    </>
  );
}