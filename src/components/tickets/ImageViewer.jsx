import React, { useState } from 'react';
import { X, ZoomIn } from 'lucide-react';

export default function ImageViewer({ url, alt = 'Imagem', thumbClass = '' }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={`group relative inline-block rounded-lg overflow-hidden border hover:opacity-90 transition-opacity ${thumbClass}`}
        title="Clique para ampliar"
      >
        <img src={url} alt={alt} className="object-cover w-full h-full" />
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
          <ZoomIn className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
        </div>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <button
            onClick={() => setOpen(false)}
            className="absolute top-4 right-4 bg-white/10 hover:bg-white/20 rounded-full p-2 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={url}
            alt={alt}
            className="max-w-full max-h-[90vh] rounded-xl shadow-2xl object-contain"
            onClick={e => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}