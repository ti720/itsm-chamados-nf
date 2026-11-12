import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { cn } from '@/lib/utils';

// Imagem guardada no armazenamento privado: a URL assinada é obtida sob demanda.
export default function FleetPhoto({ fileUri, previewUrl, alt = 'Evidência', className }) {
  const [url, setUrl] = useState(previewUrl || '');

  useEffect(() => {
    if (previewUrl || !fileUri) return undefined;
    let alive = true;
    base44.integrations.Core.CreateFileSignedUrl({ file_uri: fileUri, expires_in: 3600 })
      .then((response) => {
        if (alive) setUrl(response.signed_url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [fileUri, previewUrl]);

  if (!url) return <div className={cn('rounded-lg bg-muted animate-pulse', className)} />;
  return (
    <a href={url} target="_blank" rel="noreferrer">
      <img src={url} alt={alt} className={className} />
    </a>
  );
}