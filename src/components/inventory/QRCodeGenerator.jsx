import React, { useEffect, useRef } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Printer, Download } from 'lucide-react';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

export default function QRCodeGenerator({ assetId, patrimonyCode, url, assetName }) {
  const canvasRef = useRef(null);
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}`;

  const handlePrint = () => {
    const win = window.open('', '_blank');
    win.document.write(`
      <html><head><title>Etiqueta — ${escapeHtml(patrimonyCode)}</title>
      <style>
        body { font-family: Arial, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; }
        .label { border: 2px solid #333; padding: 16px; width: 280px; text-align: center; border-radius: 8px; }
        .label h2 { font-size: 14px; margin: 8px 0 4px; }
        .label p { font-size: 11px; color: #555; margin: 2px 0; }
        .label .code { font-size: 16px; font-weight: bold; font-family: monospace; color: #1d4ed8; margin: 8px 0; }
        img { width: 160px; height: 160px; }
      </style></head>
      <body>
        <div class="label">
          <p style="font-size:10px;color:#999;margin-bottom:4px">NORTEFILM — TI</p>
          <img src="${escapeHtml(qrUrl)}" alt="QR Code" />
          <div class="code">${escapeHtml(patrimonyCode)}</div>
          <h2>${escapeHtml(assetName)}</h2>
          <p>${escapeHtml(url)}</p>
        </div>
        <script>window.onload=()=>{window.print();}</script>
      </body></html>
    `);
    win.document.close();
  };

  return (
    <Card className="border-dashed">
      <CardContent className="p-4 flex flex-col sm:flex-row items-center gap-4">
        <img src={qrUrl} alt="QR Code" className="w-32 h-32 rounded border" />
        <div className="flex-1">
          <p className="font-mono font-bold text-primary text-lg">{patrimonyCode}</p>
          <p className="text-sm text-muted-foreground mt-1">{assetName}</p>
          <p className="text-xs text-muted-foreground break-all mt-1">{url}</p>
          <div className="flex gap-2 mt-3">
            <Button size="sm" variant="outline" onClick={handlePrint}>
              <Printer className="w-4 h-4 mr-1" /> Imprimir Etiqueta
            </Button>
            <a href={qrUrl} download={`qrcode-${patrimonyCode}.png`} target="_blank" rel="noopener noreferrer">
              <Button size="sm" variant="outline"><Download className="w-4 h-4 mr-1" /> Baixar QR</Button>
            </a>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}