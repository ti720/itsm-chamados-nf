import React, { useState, useRef, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Send, Image, Loader2 } from 'lucide-react';
import ImageViewer from './ImageViewer';
import AudioRecorder from './AudioRecorder';
import AudioPlayer, { isAudioUrl } from './AudioPlayer';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';

const roleColors = {
  user: 'bg-blue-50 border-blue-200',
  technician: 'bg-green-50 border-green-200',
  manager: 'bg-purple-50 border-purple-200',
  system: 'bg-gray-50 border-gray-200',
};

export default function TicketChat({ ticketId, user, ticketOwnerEmail, disabled = false, hideMessages = false, onMessageSent }) {
  const [message, setMessage] = useState('');
  const [uploading, setUploading] = useState(false);
  const messagesEndRef = useRef(null);
  const queryClient = useQueryClient();

  const { data: messages = [] } = useQuery({
    queryKey: ['ticket-messages', ticketId],
    queryFn: () => base44.entities.TicketMessage.filter({ ticket_id: ticketId }, 'created_date', 200),
    refetchInterval: 3000,
    enabled: !hideMessages,
  });

  useEffect(() => {
    if (!hideMessages) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, hideMessages]);

  const sendMutation = useMutation({
    mutationFn: (data) => base44.entities.TicketMessage.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-messages', ticketId] });
      setMessage('');
      onMessageSent?.();
    },
    onError: (err) => {
      console.error('Erro ao enviar mensagem:', err);
      alert('Não foi possível enviar a mensagem. Verifique sua conexão e tente novamente.');
    },
  });

  const handleSend = () => {
    if (!message.trim()) return;
    sendMutation.mutate({
      ticket_id: ticketId,
      ticket_owner_email: ticketOwnerEmail || user?.email,
      sender_name: user?.full_name,
      sender_email: user?.email,
      sender_role: user?.role || 'user',
      message: message.trim(),
    });
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    await base44.entities.TicketMessage.create({
      ticket_id: ticketId,
      ticket_owner_email: ticketOwnerEmail || user?.email,
      sender_name: user?.full_name,
      sender_email: user?.email,
      sender_role: user?.role || 'user',
      message: '📷 Imagem anexada',
      attachment_url: file_url,
    });
    queryClient.invalidateQueries({ queryKey: ['ticket-messages', ticketId] });
    setUploading(false);
  };

  return (
    <div className="flex flex-col">
      {/* Messages — hidden when parent handles the timeline */}
      {!hideMessages && (
        <div className="flex-1 overflow-y-auto p-4 space-y-3" style={{ minHeight: 300 }}>
          {messages.length === 0 && (
            <p className="text-center text-muted-foreground text-sm py-8">Nenhuma mensagem ainda</p>
          )}
          {messages.map(msg => {
            const isMe = msg.sender_email === user?.email;
            return (
              <div key={msg.id} className={cn("flex", isMe ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[80%] rounded-xl px-4 py-2.5 border", isMe ? "bg-primary text-primary-foreground border-primary" : roleColors[msg.sender_role])}>
                  {!isMe && (
                    <p className="text-xs font-semibold mb-1 opacity-70">{msg.sender_name}</p>
                  )}
                  {msg.attachment_url && isAudioUrl(msg.attachment_url) ? (
                    <div className="text-sm">
                      <AudioPlayer url={msg.attachment_url} />
                      {(() => {
                        const parts = (msg.message || '').split('\n');
                        const transIdx = parts.findIndex((p) => p.includes('Transcrição'));
                        if (transIdx === -1) return null;
                        const transcription = parts.slice(transIdx).join('\n').replace(/^📝\s*Transcrição automática:\s*/i, '');
                        return (
                          <p className="whitespace-pre-wrap text-xs mt-1.5 opacity-90">
                            <span className="font-medium">📝 Transcrição:</span> {transcription}
                          </p>
                        );
                      })()}
                    </div>
                  ) : (
                    <>
                      <p className="text-sm">{msg.message}</p>
                      {msg.attachment_url && (
                        <div className="mt-2">
                          <ImageViewer url={msg.attachment_url} alt="Imagem do chat" thumbClass="max-w-[200px] h-36" />
                        </div>
                      )}
                    </>
                  )}
                  <p className={cn("text-[10px] mt-1", isMe ? "text-primary-foreground/60" : "text-muted-foreground")}>
                    {format(new Date(msg.created_date), "dd/MM HH:mm", { locale: ptBR })}
                  </p>
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>
      )}

      {/* Input */}
      {disabled ? (
        <div className="border-t p-4 bg-gray-50 text-center">
          <p className="text-xs text-muted-foreground">💬 Chat encerrado — chamado finalizado</p>
        </div>
      ) : (
        <div className="border-t p-3 flex flex-wrap gap-2 items-center">
          {/* Galeria */}
          <label className="flex-shrink-0" title="Galeria">
            <div className="w-10 h-10 rounded-lg border flex items-center justify-center cursor-pointer hover:bg-muted transition-colors">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Image className="w-4 h-4 text-muted-foreground" />}
            </div>
            <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={uploading} />
          </label>
          {/* Câmera */}
          <label className="flex-shrink-0" title="Tirar foto">
            <div className="w-10 h-10 rounded-lg border flex items-center justify-center cursor-pointer hover:bg-muted transition-colors text-base">
              📷
            </div>
            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleImageUpload} disabled={uploading} />
          </label>
          {/* Microfone / Gravação de áudio */}
          <AudioRecorder
            ticketId={ticketId}
            user={user}
            ticketOwnerEmail={ticketOwnerEmail}
            onMessageSent={onMessageSent}
          />
          <Input
            placeholder="Digite sua mensagem..."
            value={message}
            onChange={e => setMessage(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSend()}
            className="flex-1"
          />
          <Button size="icon" onClick={handleSend} disabled={!message.trim() || sendMutation.isPending}>
            <Send className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  );
}