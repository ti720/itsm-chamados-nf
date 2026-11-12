import React, { useRef, useState } from 'react';
import { Camera, Loader2, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import FleetPhoto from './FleetPhoto';

// Anexo de fotos (armazenamento privado) usado na vistoria, no abastecimento
// e nas ocorrências. O valor do campo é a lista de file_uri do registro.
export default function PhotoInput({ photos, onChange, max = 4, label = 'Anexar fotos', compact = false }) {
  const inputRef = useRef(null);
  const [previews, setPreviews] = useState({});
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFiles = async (event) => {
    const files = Array.from(event.target.files || []).slice(0, max - photos.length);
    if (files.length === 0) return;
    setUploading(true);
    setError('');
    try {
      const uploaded = [];
      const local = {};
      for (const file of files) {
        const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
        uploaded.push(file_uri);
        local[file_uri] = URL.createObjectURL(file);
      }
      setPreviews((prev) => ({ ...prev, ...local }));
      onChange([...photos, ...uploaded]);
    } catch (err) {
      setError(err.message || 'Não foi possível enviar a foto.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {photos.map((uri) => (
          <div key={uri} className="relative">
            <FleetPhoto
              fileUri={uri}
              previewUrl={previews[uri]}
              className="w-16 h-16 rounded-lg object-cover border border-border"
            />
            <button
              type="button"
              onClick={() => onChange(photos.filter((item) => item !== uri))}
              className="absolute -top-1.5 -right-1.5 rounded-full bg-destructive text-destructive-foreground p-0.5"
              aria-label="Remover foto"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}
        {photos.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="w-16 h-16 rounded-lg border border-dashed border-border flex items-center justify-center text-muted-foreground hover:bg-accent"
          >
            {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Camera className="w-5 h-5" />}
          </button>
        )}
      </div>
      <input ref={inputRef} type="file" accept="image/*" capture="environment" multiple hidden onChange={handleFiles} />
      {compact ? (
        <p className="text-[10px] text-muted-foreground">{label}</p>
      ) : (
        <p className="text-[11px] text-muted-foreground">
          {label} · até {max} imagens (armazenadas de forma privada).
        </p>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}