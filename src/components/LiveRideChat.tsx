import React, { useState } from 'react';
import { RideMessage, UserRoleMode } from '../types/cubanUber';
import { MapPin, MessageCircle, Send } from 'lucide-react';

interface LiveRideChatProps {
  messages: RideMessage[];
  currentRole: UserRoleMode;
  senderName: string;
  onSendMessage: (body: string) => Promise<void>;
  onSharePinInChat: () => Promise<void>;
  busy: boolean;
}

const QUICK_REPLIES: Record<UserRoleMode, string[]> = {
  passenger: [
    'Ya salgo para la esquina 👋',
    'Te compartí mi ubicación exacta 📍',
    'Pago por Transfermóvil al llegar 📱',
  ],
  driver: [
    'Voy en camino, llego en pocos minutos 🚘',
    'Ya estoy en el punto con las luces encendidas ✨',
    'Recibido, nos vemos ahí 👍',
  ],
};

export const LiveRideChat: React.FC<LiveRideChatProps> = ({
  messages,
  currentRole,
  onSendMessage,
  onSharePinInChat,
  busy,
}) => {
  const [draft, setDraft] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    setDraft('');
    await onSendMessage(trimmed);
  };

  return (
    <div className="rounded-3xl bg-zinc-900/90 border border-white/10 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-white inline-flex items-center gap-1.5">
          <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
          Chat en vivo ({currentRole === 'passenger' ? 'Vista Pasajero' : 'Vista Conductor'})
        </span>
        <button
          type="button"
          disabled={busy}
          onClick={onSharePinInChat}
          className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-400/30 cursor-pointer transition"
        >
          <MapPin className="w-3 h-3" />
          Enviar mi GPS actual
        </button>
      </div>

      {/* Messages Feed */}
      <div className="max-h-44 overflow-y-auto space-y-2 pr-1">
        {messages.length === 0 ? (
          <div className="text-center py-4 text-xs text-zinc-500">
            Coordina aquí el punto exacto o comparte tu ubicación en tiempo real.
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.sender_role === currentRole;
            const isPin = msg.msg_type === 'location_pin';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <span className="text-[10px] text-zinc-500 mb-0.5 px-1">
                  {msg.sender_name} · {msg.sender_role === 'driver' ? 'Conductor' : 'Pasajero'}
                </span>
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs ${
                    isPin
                      ? 'bg-sky-500/20 border border-sky-400/40 text-sky-200 font-medium'
                      : isMine
                      ? 'bg-white text-zinc-950 font-medium'
                      : 'bg-zinc-800 text-zinc-100'
                  }`}
                >
                  {msg.body}
                  {isPin && msg.lat && msg.lng && (
                    <span className="block text-[10px] font-mono opacity-80 mt-0.5">
                      GPS: {msg.lat.toFixed(4)}, {msg.lng.toFixed(4)}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 1-Tap Quick Replies */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {QUICK_REPLIES[currentRole].map((reply) => (
          <button
            key={reply}
            type="button"
            disabled={busy}
            onClick={() => onSendMessage(reply)}
            className="px-2.5 py-1 rounded-full bg-zinc-950 hover:bg-zinc-800 border border-white/8 text-[11px] text-zinc-300 whitespace-nowrap cursor-pointer transition"
          >
            {reply}
          </button>
        ))}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={
            currentRole === 'passenger'
              ? 'Escribe al conductor...'
              : 'Escribe al pasajero...'
          }
          className="flex-1 rounded-full bg-zinc-950 border border-white/10 px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
        />
        <button
          type="submit"
          disabled={busy || !draft.trim()}
          className="w-8 h-8 rounded-full bg-white hover:bg-zinc-200 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 flex items-center justify-center shrink-0 cursor-pointer transition"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
