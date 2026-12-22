import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import type { BubbleStatus, VoiceSettings } from '../types';
import { VoiceChatBox } from './VoiceChatBox';
import { setBubbleStatusLog } from '../utils/errorLogger';
import { isCapacitor } from '../utils/platform';

interface FloatingBuddyProps {
  collapsedToBubble: boolean;
  bubbleClosed: boolean;
  onSetCollapsedToBubble: (collapsed: boolean) => void;
  onCloseBubble: () => void;
  onRequestAdminUnlock?: () => void;
  voiceSettings: VoiceSettings;
  triniMode: boolean;
}

const BUBBLE_SIZE = 60;
const EDGE_PADDING = 8;
const DRAG_THRESHOLD_PX = 12;
const JUST_DRAGGED_COOLDOWN_MS = 250;
const POS_STORAGE_KEY = 'velumiratio_fab_pos';

function clampBuddyPosition(x: number, y: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 16, y: 220 };
  const maxX = Math.max(EDGE_PADDING, window.innerWidth - BUBBLE_SIZE - EDGE_PADDING);
  const maxY = Math.max(EDGE_PADDING, window.innerHeight - BUBBLE_SIZE - EDGE_PADDING);
  return {
    x: Math.max(EDGE_PADDING, Math.min(maxX, x)),
    y: Math.max(EDGE_PADDING, Math.min(maxY, y)),
  };
}

function loadSavedPos(): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 16, y: 220 };
  try {
    const raw = localStorage.getItem(POS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { x?: number; y?: number };
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return clampBuddyPosition(parsed.x, parsed.y);
      }
    }
  } catch {
    // Use default position
  }
  return clampBuddyPosition(16, Math.max(220, window.innerHeight - 160));
}

export const FloatingBuddy: React.FC<FloatingBuddyProps> = ({
  collapsedToBubble,
  bubbleClosed,
  onSetCollapsedToBubble,
  onCloseBubble,
  voiceSettings,
  triniMode,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number }>(() => loadSavedPos());

  const draggingRef = useRef(false);
  const movedRef = useRef(false);
  const startPointerRef = useRef({ x: 0, y: 0 });
  const offsetRef = useRef({ x: 0, y: 0 });
  const lastDragEndRef = useRef(0);

  const savePosition = useCallback((p: { x: number; y: number }) => {
    try {
      localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(p));
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => clampBuddyPosition(prev.x, prev.y));
    };
    window.addEventListener('resize', onResize);
    window.buddyOpen = () => {
      setMenuOpen(true);
      setAiChatOpen(true);
    };
    return () => {
      window.removeEventListener('resize', onResize);
      delete window.buddyOpen;
    };
  }, []);

  const releaseDrag = useCallback((el?: HTMLButtonElement | null, pointerId?: number) => {
    draggingRef.current = false;
    if (el && typeof pointerId === 'number') {
      try {
        if (el.hasPointerCapture(pointerId)) {
          el.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore
      }
    }
  }, []);

  const minimizeToBubble = useCallback(() => {
    setAiChatOpen(false);
    setMenuOpen(false);
    if (isCapacitor() && window.AndroidBridge?.minimizeToBubble) {
      window.AndroidBridge.minimizeToBubble();
      return;
    }
    onSetCollapsedToBubble(true);
    setBubbleStatusLog('Minimized');
  }, [onSetCollapsedToBubble]);

  const restoreFromMinimized = useCallback(
    (openAI: boolean) => {
      setMenuOpen(false);
      if (isCapacitor() && window.AndroidBridge?.returnToApp && !openAI) {
        window.AndroidBridge.returnToApp();
        return;
      }
      onSetCollapsedToBubble(false);
      setBubbleStatusLog('Open');
      if (openAI) {
        setMenuOpen(true);
        setAiChatOpen(true);
      } else {
        setAiChatOpen(false);
      }
    },
    [onSetCollapsedToBubble]
  );

  const leaveApp = useCallback(() => {
    setMenuOpen(false);
    setAiChatOpen(false);
    if (isCapacitor() && window.AndroidBridge?.exitApp) {
      window.AndroidBridge.exitApp();
      return;
    }
    onSetCollapsedToBubble(false);
    onCloseBubble();
    setBubbleStatusLog('Closed');
  }, [onCloseBubble, onSetCollapsedToBubble]);

  if (bubbleClosed && !collapsedToBubble) {
    return null;
  }

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary) return;
    e.preventDefault();
    draggingRef.current = true;
    movedRef.current = false;
    startPointerRef.current = { x: e.clientX, y: e.clientY };
    offsetRef.current = {
      x: e.clientX - pos.x,
      y: e.clientY - pos.y,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current || !e.isPrimary) return;
    const dx = e.clientX - startPointerRef.current.x;
    const dy = e.clientY - startPointerRef.current.y;
    if (Math.abs(dx) > DRAG_THRESHOLD_PX || Math.abs(dy) > DRAG_THRESHOLD_PX) {
      movedRef.current = true;
    }
    const next = clampBuddyPosition(
      e.clientX - offsetRef.current.x,
      e.clientY - offsetRef.current.y
    );
    setPos(next);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    releaseDrag(e.currentTarget, e.pointerId);

    if (movedRef.current) {
      lastDragEndRef.current = Date.now();
      const centerX = pos.x + BUBBLE_SIZE / 2;
      const snappedX =
        centerX < window.innerWidth / 2
          ? EDGE_PADDING
          : Math.max(EDGE_PADDING, window.innerWidth - BUBBLE_SIZE - EDGE_PADDING);
      const snapped = clampBuddyPosition(snappedX, pos.y);
      setPos(snapped);
      savePosition(snapped);
      return;
    }

    if (Date.now() - lastDragEndRef.current < JUST_DRAGGED_COOLDOWN_MS) {
      return;
    }

    if (collapsedToBubble) {
      if (aiChatOpen) {
        setAiChatOpen(false);
        setMenuOpen(false);
      } else {
        setMenuOpen((prev) => !prev);
      }
      const status: BubbleStatus = 'Minimized';
      setBubbleStatusLog(status);
    } else {
      minimizeToBubble();
    }
  };

  const onPointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    releaseDrag(e.currentTarget, e.pointerId);
  };

  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 768;
  const openBelow = pos.y < viewportH * 0.48;
  const alignRight = pos.x > viewportW * 0.52;
  const menuPositionClass = `${openBelow ? 'top-[68px]' : 'bottom-[68px]'} ${
    alignRight ? 'right-0' : 'left-0'
  }`;

  return (
    <div
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        touchAction: 'none',
      }}
      className="fixed z-50 select-none"
    >
      {/* Bubble = App Icon ONLY (never emoji) */}
      <button
        id="buddyFab"
        type="button"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        aria-label="Velumiratio's Castle Buddy"
        className="w-[60px] h-[60px] rounded-full overflow-hidden bg-[#0A0A0A] border-2 border-[#33333C] shadow-[0_8px_24px_rgba(0,0,0,0.65)] flex items-center justify-center cursor-grab active:cursor-grabbing touch-none transition-transform active:scale-95"
      >
        <img
          src="/icon.png"
          alt="Velumiratio's Castle"
          className="w-full h-full object-cover pointer-events-none"
          draggable={false}
        />
      </button>

      {/* Golden Bubble Menu (#1C1C22, #33333C border, EXACTLY 3 buttons in order) */}
      {menuOpen && !aiChatOpen && (
        <div
          id="buddyMenu"
          className={`absolute ${menuPositionClass} w-[min(320px,88vw)] bg-[#1C1C22] border border-[#33333C] rounded-[18px] shadow-[0_14px_34px_rgba(0,0,0,0.75)] p-5 space-y-2`}
        >
          <div className="flex items-center justify-between gap-2 pb-1">
            <h3 className="text-[18px] font-bold text-white truncate">
              Velumiratio&apos;s Castle Buddy
            </h3>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="p-1 text-white/80 hover:text-white"
              aria-label="Close buddy menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => restoreFromMinimized(false)}
            className="w-full text-left px-2 py-2.5 text-[16px] font-bold text-white hover:bg-[#2A2A33] rounded-lg transition"
          >
            Return to App
          </button>

          <button
            type="button"
            onClick={() => setAiChatOpen(true)}
            className="w-full text-left px-2 py-2.5 text-[16px] font-bold text-white hover:bg-[#2A2A33] rounded-lg transition"
          >
            Talk to AI
          </button>

          <button
            type="button"
            onClick={leaveApp}
            className="w-full text-left px-2 py-2.5 text-[16px] font-bold text-white hover:bg-[#2A2A33] rounded-lg transition"
          >
            Exit App
          </button>
        </div>
      )}

      {/* Golden Bubble Chat Panel (stays collapsed while chatting!) */}
      {aiChatOpen && (
        <div
          id="buddyPanel"
          className={`absolute ${menuPositionClass} w-[min(360px,92vw)] max-h-[70dvh] bg-[#1C1C22] border border-[#33333C] rounded-[18px] shadow-[0_14px_34px_rgba(0,0,0,0.75)] p-4 flex flex-col gap-2.5`}
        >
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#33333C]">
            <button
              type="button"
              onClick={() => {
                setAiChatOpen(false);
                setMenuOpen(true);
              }}
              className="flex items-center gap-1.5 text-white font-bold text-[15px] hover:opacity-85 min-w-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span className="truncate">Velumiratio&apos;s Castle Buddy - Talk to AI</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAiChatOpen(false);
                setMenuOpen(false);
              }}
              className="p-1 text-white/80 hover:text-white shrink-0"
              aria-label="Close AI chat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <VoiceChatBox voiceSettings={voiceSettings} triniMode={triniMode} compact />
        </div>
      )}
    </div>
  );
};
