import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Barra de navegação com botão "Voltar" disponível em todas as telas internas.
 * Não aparece na página inicial (não há para onde voltar).
 */
export default function BackButton() {
  const navigate = useNavigate();
  const location = useLocation();

  if (location.pathname === '/') return null;

  const handleBack = () => {
    if (window.history.state?.idx > 0) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  return (
    <div className="sticky top-0 z-30 flex items-center gap-2 px-3 sm:px-4 py-2 border-b border-border bg-card/95 backdrop-blur">
      <Button variant="ghost" size="sm" onClick={handleBack} className="gap-1.5 -ml-1">
        <ArrowLeft className="w-4 h-4" />
        Voltar
      </Button>
    </div>
  );
}