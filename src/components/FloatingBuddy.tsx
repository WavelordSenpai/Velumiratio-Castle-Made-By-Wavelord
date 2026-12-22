import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Bug,
  Disc3,
  Maximize2,
  MessageSquare,
  Minimize2,
  PenTool,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { BubbleStatus, VoiceSettings } from '../types';
import { VoiceChatBox } from './VoiceChatBox';
import { setBubbleStatusLog } from '../utils/errorLogger';

interface FloatingBuddyProps {
  collapsedToBubble: boolean;
  bubbleClosed: boolean;
  onSetCollapsedToBubble: (collapsed: boolean) => void;
  onCloseBubble: () => void;
  onNavigateDenTable: () => void;
  onNavigateBookshelf: () => void;
  onNavigateDrawing: () => void;
  onOpenGramophone: () => void;
  onOpenBugReport: () => void;
  onRequestAdminUnlock?: () => void;
  voiceSettings: VoiceSettings;
  triniMode: boolean;
  overlayModeLabel: string;
}

const BUBBLE_SIZE = 56;
const EDGE_PADDING = 10;

function clampBuddyPosition(x: number, y: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 14, y: 520 };
  const maxX = Math.max(EDGE_PADDING, window.innerWidth - BUBBLE_SIZE - EDGE_PADDING);
  const maxY = Math.max(EDGE_PADDING, window.innerHeight - BUBBLE_SIZE - EDGE_PADDING);
  return {
    x: Math.max(EDGE_PADDING, Math.min(maxX, x)),
    y: Math.max(EDGE_PADDING, Math.min(maxY, y)),
  };
}

export const FloatingBuddy: React.FC<FloatingBuddyProps> = ({
  collapsedToBubble,
  bubbleClosed,
  onSetCollapsedToBubble,
  onCloseBubble,
  onNavigateDenTable,
  onNavigateBookshelf,
  onNavigateDrawing,
  onOpenGramophone,
  onOpenBugReport,
  onRequestAdminUnlock,
  voiceSettings,
  triniMode,
  overlayModeLabel,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const [holdingAdmin, setHoldingAdmin] = useState(false);
  // True viewport top-left coordinates (x from left, y from top) matching pointer clientX/clientY 1:1
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 14, y: 520 };
    return clampBuddyPosition(14, window.innerHeight - 134);
  });

  const draggingRef = useRef(false);
  const movedRef = useRef(false);
  const holdTriggeredRef = useRef(false);
  const holdTimerRef = useRef<number | null>(null);
  const offsetRef = useRef({ x: 0, y: 0 });

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldingAdmin(false);
  }, []);

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => clampBuddyPosition(prev.x, prev.y));
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      clearHoldTimer();
    };
  }, [clearHoldTimer]);

  const releaseDrag = useCallback((el?: HTMLButtonElement | null, pointerId?: number) => {
    draggingRef.current = false;
    clearHoldTimer();
    if (el && typeof pointerId === 'number') {
      try {
        if (el.hasPointerCapture(pointerId)) {
          el.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore
      }
    }
  }, [clearHoldTimer]);

  if (bubbleClosed && !collapsedToBubble) {
    return null;
  }

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary) return;
    e.preventDefault();
    draggingRef.current = true;
    movedRef.current = false;
    holdTriggeredRef.current = false;
    offsetRef.current = {
      x: e.clientX - pos.x,
      y: e.clientY - pos.y,
    };
    if (onRequestAdminUnlock) {
      setHoldingAdmin(true);
      holdTimerRef.current = window.setTimeout(() => {
        holdTriggeredRef.current = true;
        setHoldingAdmin(false);
        setMenuOpen(false);
        onRequestAdminUnlock();
      }, 3000);
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current || !e.isPrimary) return;
    const next = clampBuddyPosition(
      e.clientX - offsetRef.current.x,
      e.clientY - offsetRef.current.y
    );
    if (Math.hypot(next.x - pos.x, next.y - pos.y) > 4) {
      movedRef.current = true;
      clearHoldTimer();
    }
    setPos(next);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    releaseDrag(e.currentTarget, e.pointerId);
    if (holdTriggeredRef.current) return;
    if (!movedRef.current) {
      const next = !menuOpen;
      setMenuOpen(next);
      if (!next) setAiChatOpen(false);
      const status: BubbleStatus = collapsedToBubble ? 'Minimized' : next ? 'Open' : 'Minimized';
      setBubbleStatusLog(status);
    }
  };

  const onPointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    releaseDrag(e.currentTarget, e.pointerId);
  };

  const expandAppAction = (fn?: () => void) => {
    setMenuOpen(false);
    setAiChatOpen(false);
    onSetCollapsedToBubble(false);
    setBubbleStatusLog('Open');
    if (fn) fn();
  };

  // Smart quadrant anchoring so the menu stays onscreen regardless of where the buddy is dragged
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 768;
  const openBelow = pos.y < viewportH * 0.48;
  const alignRight = pos.x > viewportW * 0.52;
  const menuPositionClass = `${openBelow ? 'top-16' : 'bottom-16'} ${
    alignRight ? 'right-0' : 'left-0'
  }`;

  return (
    <>
      {/* Draggable Floating Fountain Pen Bubble (Messenger Chat-Head Style) */}
      <div
        style={{
          left: `${pos.x}px`,
          top: `${pos.y}px`,
          touchAction: 'none',
        }}
        className="fixed z-50 select-none"
      >
        <button
          type="button"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          aria-label="Floating Pen Buddy Menu"
          className={`animate-buddy-float group relative w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#0A0A0A] border-2 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none transition ${
            holdingAdmin
              ? 'border-red-400 shadow-[0_0_26px_rgba(248,113,113,0.85)] scale-110'
              : 'border-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.45)]'
          }`}
        >
          {/* Cute Luxury Fountain Pen Character SVG with Gold Nib, Tiny Face & Gold W */}
          <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 pointer-events-none" fill="none">
            {/* Gold Nib Head */}
            <path
              d="M32 6 L41 22 L37 26 H27 L23 22 Z"
              fill="#D4AF37"
              stroke="#5A420C"
              strokeWidth="1.2"
            />
            <line x1="32" y1="6" x2="32" y2="17" stroke="#0A0A0A" strokeWidth="1.4" />
            <circle cx="32" cy="18" r="1.6" fill="#0A0A0A" />
            {/* Black Lacquer Body */}
            <rect
              x="22"
              y="26"
              width="20"
              height="28"
              rx="8"
              fill="#141312"
              stroke="#D4AF37"
              strokeWidth="1.5"
            />
            {/* Tiny Friendly Face */}
            <circle cx="28" cy="34" r="1.6" fill="#F6E5A6" />
            <circle cx="36" cy="34" r="1.6" fill="#F6E5A6" />
            <path d="M29 38 Q32 41 35 38" stroke="#D4AF37" strokeWidth="1.3" strokeLinecap="round" />
            {/* Tiny Gold W Crest */}
            <path
              d="M27 44 L29 50 L32 46 L35 50 L37 44"
              stroke="#D4AF37"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        {/* Compact Bubble Menu or AI Chat Window */}
        {menuOpen && (
          <div
            className={`absolute ${menuPositionClass} w-[min(340px,90vw)] max-h-[75dvh] overflow-y-auto bg-[#110E0B]/98 border border-[#D4AF37]/50 rounded-2xl shadow-2xl p-3.5 space-y-2.5`}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#D4AF37]/20">
              <div className="flex items-center gap-2 min-w-0">
                <img src="/icon.png" alt="Velumiratio" className="w-6 h-6 rounded-md border border-[#D4AF37]/40 object-cover" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F5EFE4] truncate">
                    Velumiratio Pen Buddy
                  </p>
                  <p className="text-[10px] text-[#D4AF37] truncate">{overlayModeLabel}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setAiChatOpen(false);
                }}
                className="p-1 text-[#A39A8B] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {aiChatOpen ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setAiChatOpen(false)}
                    className="text-[11px] text-[#D4AF37] hover:underline"
                  >
                    ← Back to Bubble Menu
                  </button>
                  {!collapsedToBubble && (
                    <button
                      type="button"
                      onClick={() => onSetCollapsedToBubble(true)}
                      className="text-[11px] text-[#BDB2A1] hover:text-white flex items-center gap-1"
                    >
                      <Minimize2 className="w-3 h-3" />
                      <span>Collapse App</span>
                    </button>
                  )}
                </div>
                <VoiceChatBox voiceSettings={voiceSettings} triniMode={triniMode} compact />
              </div>
            ) : (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => expandAppAction()}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center gap-2 hover:bg-[#E7C658]"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Back Into App — Open Velumiratio&apos;s Castle</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAiChatOpen(true)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#1B1713] border border-[#D4AF37]/30 text-xs text-[#F5EFE4] flex items-center gap-2 hover:border-[#D4AF37]"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Talk to AI — Ask Buddy (Voice &amp; Text)</span>
                </button>

                <button
                  type="button"
                  onClick={() => expandAppAction(onOpenGramophone)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#1B1713] border border-white/10 text-xs text-[#EAE2D3] flex items-center gap-2 hover:border-[#D4AF37]"
                >
                  <Disc3 className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Music — Gramophone</span>
                </button>

                <button
                  type="button"
                  onClick={() => expandAppAction(onNavigateDrawing)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#1B1713] border border-white/10 text-xs text-[#EAE2D3] flex items-center gap-2 hover:border-[#D4AF37]"
                >
                  <PenTool className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Start Drawing</span>
                </button>

                <button
                  type="button"
                  onClick={() => expandAppAction(onNavigateDenTable)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#1B1713] border border-white/10 text-xs text-[#EAE2D3] flex items-center gap-2 hover:border-[#D4AF37]"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Go To Table / Shop</span>
                </button>

                <button
                  type="button"
                  onClick={() => expandAppAction(onNavigateBookshelf)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#1B1713] border border-white/10 text-xs text-[#EAE2D3] flex items-center gap-2 hover:border-[#D4AF37]"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Go To Bookshelf / Library</span>
                </button>

                <button
                  type="button"
                  onClick={() => expandAppAction(onOpenBugReport)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#1B1713] border border-white/10 text-xs text-[#EAE2D3] flex items-center gap-2 hover:border-[#D4AF37]"
                >
                  <Bug className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Report Bug</span>
                </button>

                {!collapsedToBubble && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onSetCollapsedToBubble(true);
                      setBubbleStatusLog('Minimized');
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#241B14] border border-[#D4AF37]/35 text-xs text-[#EBD078] flex items-center gap-2 hover:border-[#D4AF37]"
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span>Minimize App to Bubble</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setAiChatOpen(false);
                    onSetCollapsedToBubble(false);
                    onCloseBubble();
                    setBubbleStatusLog('Closed');
                  }}
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#2A1115] border border-[#6B1D24] text-xs text-[#F4CDD2] flex items-center justify-center gap-1.5"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close Bubble</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};
