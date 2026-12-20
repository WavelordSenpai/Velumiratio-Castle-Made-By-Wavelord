import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Eraser, Feather, PenTool, Type, X } from 'lucide-react';

// TODO: CLOUD SYNC LATER

const STORAGE_KEY = 'velumiratio_guestbook_entries';

export type GuestbookWriteMode = 'type' | 'draw2d' | 'draw3d';

export interface GuestbookEntry {
  id: string;
  name: string;
  mode: GuestbookWriteMode;
  textMessage?: string;
  sketchDataUrl?: string;
  inkColor: string;
  timestamp: string; // immutable auto-generated date + time
}

const INK_CHOICES = [
  { label: 'Black Baccara Rose', hex: '#3A020D' },
  { label: 'Baccara Velvet', hex: '#5C0A1A' },
  { label: 'Obsidian Ink', hex: '#141210' },
  { label: 'Antique Gold', hex: '#9C7D26' },
];

interface GuestbookModalProps {
  open: boolean;
  onClose: () => void;
}

export const GuestbookModal: React.FC<GuestbookModalProps> = ({ open, onClose }) => {
  const [view, setView] = useState<'cover' | 'write' | 'entries'>('cover');
  const [writeMode, setWriteMode] = useState<GuestbookWriteMode>('type');
  const [guestName, setGuestName] = useState('');
  const [message, setMessage] = useState('');
  const [inkHex, setInkHex] = useState('#3A020D');
  const [entries, setEntries] = useState<GuestbookEntry[]>([]);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  // Load entries locally (// TODO: CLOUD SYNC LATER)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as GuestbookEntry[];
        if (Array.isArray(parsed)) setEntries(parsed);
      }
    } catch {
      // Ignore parse errors
    }
  }, []);

  useEffect(() => {
    if (open) {
      setView('cover');
      setStatusNote(null);
    }
  }, [open]);

  const clearCanvas = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#F3EAD5';
    ctx.fillRect(0, 0, c.width, c.height);
    // Faint parchment writing lines
    ctx.strokeStyle = 'rgba(139, 109, 53, 0.22)';
    ctx.lineWidth = 1;
    for (let y = 44; y < c.height; y += 36) {
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.lineTo(c.width - 20, y);
      ctx.stroke();
    }
  };

  useEffect(() => {
    if (open && view === 'write' && (writeMode === 'draw2d' || writeMode === 'draw3d')) {
      requestAnimationFrame(clearCanvas);
    }
  }, [open, view, writeMode]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return { x: 0, y: 0 };
    const r = c.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * c.width,
      y: ((e.clientY - r.top) / r.height) * c.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return;
    c.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastPtRef.current = getCanvasPoint(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPtRef.current) return;
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const pt = getCanvasPoint(e);
    const dist = Math.hypot(pt.x - lastPtRef.current.x, pt.y - lastPtRef.current.y);
    const w = writeMode === 'draw3d' ? Math.max(1.8, Math.min(6.5, 5.2 - dist * 0.14)) : 3.2;

    ctx.strokeStyle = inkHex;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

    lastPtRef.current = pt;
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
    lastPtRef.current = null;
  };

  const handleSignBook = () => {
    const cleanName = guestName.trim();
    if (!cleanName) {
      setStatusNote('Please enter your Name before sealing your entry.');
      return;
    }
    if (writeMode === 'type' && !message.trim()) {
      setStatusNote('Please write a message to inscribe into the Guestbook.');
      return;
    }

    // Immutable auto-generated Date + Time timestamp
    const immutableTimestamp = new Date().toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const newEntry: GuestbookEntry = {
      id: `gb-${Date.now()}`,
      name: cleanName,
      mode: writeMode,
      inkColor: inkHex,
      timestamp: immutableTimestamp,
      textMessage: writeMode === 'type' ? message.trim() : undefined,
      sketchDataUrl:
        writeMode === 'draw2d' || writeMode === 'draw3d'
          ? canvasRef.current?.toDataURL('image/png')
          : undefined,
    };

    const next = [newEntry, ...entries];
    setEntries(next);
    // TODO: CLOUD SYNC LATER
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage quota fallback
    }
    setGuestName('');
    setMessage('');
    setStatusNote('Entry sealed with an immutable timestamp.');
    setView('entries');
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-2 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-4xl bg-[#160D0D] border-2 border-[#D4AF37]/60 rounded-2xl shadow-2xl overflow-hidden my-auto animate-page-turn">
        {/* Top Ornate Bar */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#0D0707] border-b border-[#D4AF37]/30">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-[#D4AF37]" />
            <div>
              <h2 className="font-serif-display text-xl sm:text-2xl text-[#F3DFA0] font-semibold">
                The Ancient Guestbook
              </h2>
              <p className="text-[11px] text-[#C8B9A0]">
                Velumiratio&apos;s Castle · Saved locally (cloud sync later)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-3 rounded-xl bg-[#241614] border border-[#D4AF37]/35 text-xs text-[#F3DFA0] flex items-center gap-1.5 hover:border-[#D4AF37]"
          >
            <X className="w-4 h-4" />
            <span>Close Book + Exit</span>
          </button>
        </div>

        {/* Cover / Entry Selection */}
        {view === 'cover' && (
          <div className="p-6 sm:p-10 text-center space-y-6 bg-gradient-to-b from-[#23070C] via-[#180609] to-[#110808]">
            <div className="mx-auto w-24 h-24 rounded-full border-2 border-[#D4AF37]/70 bg-[#1A0508] flex items-center justify-center shadow-inner">
              <span className="font-serif-display text-6xl font-bold text-[#F3DFA0]">W</span>
            </div>
            <div className="space-y-2 max-w-md mx-auto">
              <h3 className="font-calligraphy text-5xl text-[#F3DFA0]">
                Liber Hospitum
              </h3>
              <p className="text-xs sm:text-sm text-[#D6C9B4] leading-relaxed">
                Leave your mark inside Velumiratio&apos;s Castle in Black Baccara Rose ink. Every inscription is sealed with an automatic, immutable timestamp.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setView('write')}
                className="min-h-[46px] px-6 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-sm flex items-center gap-2 hover:bg-[#E7C658]"
              >
                <Feather className="w-4 h-4" />
                <span>Write</span>
              </button>
              <button
                type="button"
                onClick={() => setView('entries')}
                className="min-h-[46px] px-6 rounded-xl bg-[#1D1213] border border-[#D4AF37]/45 text-[#F3DFA0] font-semibold text-sm hover:border-[#D4AF37]"
              >
                View Entries ({entries.length})
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] px-5 rounded-xl bg-[#151110] border border-white/15 text-[#CFC5B6] text-sm hover:border-white/35"
              >
                Close Book + Exit
              </button>
            </div>
          </div>
        )}

        {/* Write View */}
        {view === 'write' && (
          <div className="p-4 sm:p-6 space-y-4 bg-[#1B1210] max-h-[74vh] overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setWriteMode('draw3d')}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${
                    writeMode === 'draw3d'
                      ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                      : 'bg-[#261B18] text-[#E6DAC6] border-white/15'
                  }`}
                >
                  <Feather className="w-3.5 h-3.5" />
                  <span>Write in 3D with Pen</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWriteMode('draw2d')}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${
                    writeMode === 'draw2d'
                      ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                      : 'bg-[#261B18] text-[#E6DAC6] border-white/15'
                  }`}
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>Write in 2D</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWriteMode('type')}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${
                    writeMode === 'type'
                      ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                      : 'bg-[#261B18] text-[#E6DAC6] border-white/15'
                  }`}
                >
                  <Type className="w-3.5 h-3.5" />
                  <span>Type Text Block</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setView('entries')}
                className="text-xs text-[#EBD078] underline"
              >
                View Entries ({entries.length})
              </button>
            </div>

            {/* Guest Name + Ink Choice */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-[#EBD078] block mb-1">Your Name *</label>
                <input
                  type="text"
                  placeholder="Enter your name..."
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F3EAD5] text-[#2B0C0E] placeholder:text-[#7A6355] border border-[#9C7D26] font-serif-display text-base font-semibold"
                />
              </div>
              <div>
                <label className="text-[11px] text-[#EBD078] block mb-1">Fountain Ink</label>
                <div className="flex flex-wrap gap-2">
                  {INK_CHOICES.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setInkHex(c.hex)}
                      className={`min-h-[42px] px-3 rounded-xl text-[11px] flex items-center gap-1.5 border ${
                        inkHex === c.hex
                          ? 'border-[#D4AF37] bg-[#2D1F1B] text-[#F3DFA0]'
                          : 'border-white/10 bg-[#1F1613] text-[#CFC5B6]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/30"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Parchment Input Surface */}
            {writeMode === 'type' ? (
              <textarea
                rows={6}
                placeholder="Write your inscription for Velumiratio's Castle..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                style={{ color: inkHex }}
                className="w-full p-4 rounded-xl bg-[#F3EAD5] border-2 border-[#9C7D26] font-calligraphy text-3xl leading-snug placeholder:text-[#7A6355] placeholder:font-serif-display placeholder:text-lg focus:outline-none"
              />
            ) : (
              <div className="space-y-2">
                <div
                  className="rounded-xl overflow-hidden border-2 border-[#9C7D26] shadow-inner bg-[#F3EAD5]"
                  style={
                    writeMode === 'draw3d'
                      ? { transform: 'perspective(900px) rotateX(12deg)', transformOrigin: 'center bottom' }
                      : undefined
                  }
                >
                  <canvas
                    ref={canvasRef}
                    width={760}
                    height={280}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp}
                    className="w-full h-[220px] sm:h-[260px] touch-none cursor-crosshair block"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#C8B9A0]">
                  <span>
                    {writeMode === 'draw3d'
                      ? 'Tilted 3D parchment desk surface with variable nib stroke.'
                      : 'Flat 2D calligraphy pad.'}
                  </span>
                  <button
                    type="button"
                    onClick={clearCanvas}
                    className="flex items-center gap-1 text-[#EBD078] hover:underline"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>Clear Page</span>
                  </button>
                </div>
              </div>
            )}

            <p className="text-[11px] text-[#A99E8D]">
              Date &amp; Time are auto-stamped immutably when you seal your entry.
            </p>

            {statusNote && (
              <p className="text-xs text-[#F3DFA0] bg-[#3A020D]/70 border border-[#D4AF37]/40 rounded-lg px-3 py-2">
                {statusNote}
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={handleSignBook}
                className="min-h-[44px] px-6 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-sm hover:bg-[#E7C658]"
              >
                Seal Entry in Guestbook
              </button>
              <button
                type="button"
                onClick={() => setView('cover')}
                className="min-h-[44px] px-4 rounded-xl bg-[#241A17] border border-white/15 text-xs text-[#EAE2D3]"
              >
                Back to Cover
              </button>
            </div>
          </div>
        )}

        {/* Entries View */}
        {view === 'entries' && (
          <div className="p-4 sm:p-6 bg-[#1B1210] space-y-4 max-h-[74vh] overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#EBD078]">
                {entries.length} {entries.length === 1 ? 'inscription' : 'inscriptions'} recorded
              </p>
              <button
                type="button"
                onClick={() => setView('write')}
                className="min-h-[38px] px-4 rounded-xl bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold flex items-center gap-1.5"
              >
                <Feather className="w-3.5 h-3.5" />
                <span>Sign Guestbook</span>
              </button>
            </div>

            {statusNote && (
              <p className="text-xs text-[#F3DFA0] bg-[#3A020D]/60 border border-[#D4AF37]/35 rounded-lg px-3 py-2">
                {statusNote}
              </p>
            )}

            {entries.length === 0 ? (
              <div className="rounded-xl bg-[#F3EAD5] border-2 border-[#9C7D26] p-8 text-center">
                <p className="font-calligraphy text-4xl text-[#3A020D]">
                  Be the first to inscribe your name.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl bg-[#F3EAD5] border-2 border-[#9C7D26] p-4 sm:p-5 space-y-2 shadow-md"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#9C7D26]/40 pb-2">
                      <span
                        className="font-calligraphy text-3xl sm:text-4xl"
                        style={{ color: entry.inkColor || '#3A020D' }}
                      >
                        {entry.name}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#6B543D]">
                        {entry.timestamp}
                      </span>
                    </div>
                    {entry.textMessage && (
                      <p
                        className="font-calligraphy text-2xl sm:text-3xl leading-snug whitespace-pre-wrap"
                        style={{ color: entry.inkColor || '#3A020D' }}
                      >
                        {entry.textMessage}
                      </p>
                    )}
                    {entry.sketchDataUrl && (
                      <img
                        src={entry.sketchDataUrl}
                        alt={`Guestbook signature by ${entry.name}`}
                        className="w-full max-h-[220px] object-contain rounded-lg border border-[#9C7D26]/30 bg-[#F3EAD5]"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
