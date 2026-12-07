import React from 'react';
import { Phone } from 'lucide-react';

export default function ReportSignature() {
  return (
    <div className="rounded-xl border bg-card p-5 shadow-sm">
      <div className="flex items-stretch gap-4">
        <div className="w-1 rounded-full bg-primary" />
        <div className="text-sm">
          <p className="text-base font-bold text-foreground">Daniel Sátiro</p>
          <p className="text-foreground mt-0.5">Analista TI - Pleno Tecnologia da Informação</p>
          <p className="text-muted-foreground mt-0.5">
            <span className="font-semibold text-foreground">Nortefilm</span>{' '}
            Governança, Infraestrutura e Transformação Digital
          </p>
          <p className="text-foreground mt-0.5">Especialista Infraestrutura de Redes</p>
          <a
            href="https://wa.me/5592992914446"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 mt-2 text-primary hover:underline"
          >
            <Phone className="w-3.5 h-3.5" />
            +55 92 99291-4446 - Whatsapp
          </a>
        </div>
      </div>
    </div>
  );
}