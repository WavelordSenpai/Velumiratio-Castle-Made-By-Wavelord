import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import type { BubbleStatus, VoiceSettings } from '../types';
import { VoiceChatBox } from './VoiceChatBox';
import { setBubbleStatusLog } from '../utils/errorLogger';
import { hasNativeAndroidOverlay, isAndroid, isCapacitor, isIOS } from '../utils/platform';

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
const TOP_SAFE_FALLBACK = 12;
const BOTTOM_SAFE_FALLBACK = 16;
const DRAG_THRESHOLD_PX = 12;
const JUST_DRAGGED_COOLDOWN_MS = 250;
const POS_STORAGE_KEY = 'velumiratio_fab_pos';

interface SafeInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

function readSafeInsets(): SafeInsets {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { top: TOP_SAFE_FALLBACK, right: 0, bottom: BOTTOM_SAFE_FALLBACK, left: 0 };
  }
  const style = getComputedStyle(document.documentElement);
  const parsePx = (prop: string, fallback: number) => {
    const val = parseFloat(style.getPropertyValue(prop));
    return Number.isFinite(val) && val > 0 ? val : fallback;
  };
  return {
    top: parsePx('--safe-top', TOP_SAFE_FALLBACK),
    right: parsePx('--safe-right', 0),
    bottom: parsePx('--safe-bottom', BOTTOM_SAFE_FALLBACK),
    left: parsePx('--safe-left', 0),
  };
}

function getViewportBox(): { width: number; height: number; offsetTop: number } {
  if (typeof window === 'undefined') {
    return { width: 1024, height: 768, offsetTop: 0 };
  }
  const vv = window.visualViewport;
  if (vv) {
    return {
      width: vv.width || window.innerWidth,
      height: vv.height || window.innerHeight,
      offsetTop: vv.offsetTop || 0,
    };
  }
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    offsetTop: 0,
  };
}

function clampBuddyPosition(x: number, y: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 16, y: 220 };
  const safe = readSafeInsets();
  const minX = EDGE_PADDING + safe.left;
  const maxX = Math.max(minX, window.innerWidth - BUBBLE_SIZE - EDGE_PADDING - safe.right);
  const minY = Math.max(EDGE_PADDING, safe.top + EDGE_PADDING);
  const maxY = Math.max(minY, window.innerHeight - BUBBLE_SIZE - EDGE_PADDING - safe.bottom);
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    y: Math.max(minY, Math.min(maxY, y)),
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
  const safe = readSafeInsets();
  return clampBuddyPosition(
    Math.max(EDGE_PADDING, window.innerWidth - BUBBLE_SIZE - EDGE_PADDING - safe.right),
    Math.max(220, window.innerHeight - BUBBLE_SIZE - 92 - safe.bottom)
  );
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
  const [viewport, setViewport] = useState(() => getViewportBox());

  const posRef = useRef<{ x: number; y: number }>(pos);
  posRef.current = pos;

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
    const handleViewportUpdate = () => {
      setViewport(getViewportBox());
      setPos((prev) => clampBuddyPosition(prev.x, prev.y));
    };

    window.addEventListener('resize', handleViewportUpdate);
    window.addEventListener('orientationchange', handleViewportUpdate);
    window.visualViewport?.addEventListener('resize', handleViewportUpdate);
    window.visualViewport?.addEventListener('scroll', handleViewportUpdate);

    // Native Android calls window.buddyOpen() when returning with openBuddy extra.
    window.buddyOpen = () => {
      setMenuOpen(false);
      setAiChatOpen(true);
    };

    return () => {
      window.removeEventListener('resize', handleViewportUpdate);
      window.removeEventListener('orientationchange', handleViewportUpdate);
      window.visualViewport?.removeEventListener('resize', handleViewportUpdate);
      window.visualViewport?.removeEventListener('scroll', handleViewportUpdate);
      delete window.buddyOpen;
    };
  }, []);

  // Keep menu/chat cleanly reset whenever app transitions between expanded & minimized
  useEffect(() => {
    if (collapsedToBubble) {
      setAiChatOpen(false);
      setMenuOpen(false);
    }
  }, [collapsedToBubble]);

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

  const restoreFromMinimized = useCallback(() => {
    setMenuOpen(false);
    setAiChatOpen(false);
    if (isCapacitor() && isAndroid() && !isIOS() && window.AndroidBridge?.returnToApp) {
      window.AndroidBridge.returnToApp();
      return;
    }
    onSetCollapsedToBubble(false);
    setBubbleStatusLog('Open');
  }, [onSetCollapsedToBubble]);

  const openChatInBubble = useCallback(() => {
    // Golden Rule: Talk to AI opens chat inside the bubble and keeps app collapsed!
    // NEVER calls returnToApp().
    setMenuOpen(false);
    setAiChatOpen(true);
  }, []);

  const leaveApp = useCallback(() => {
    setMenuOpen(false);
    setAiChatOpen(false);
    if (hasNativeAndroidOverlay() && window.AndroidBridge?.exitApp) {
      window.AndroidBridge.exitApp();
      return;
    }
    // iOS / Web safe fallback: close bubble and restore app cleanly with NO popup/goodbye message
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
      x: e.clientX - posRef.current.x,
      y: e.clientY - posRef.current.y,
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
    if (!movedRef.current) return;
    const next = clampBuddyPosition(
      e.clientX - offsetRef.current.x,
      e.clientY - offsetRef.current.y
    );
    posRef.current = next;
    setPos(next);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    releaseDrag(e.currentTarget, e.pointerId);

    if (movedRef.current) {
      lastDragEndRef.current = Date.now();
      const safe = readSafeInsets();
      const current = posRef.current;
      const centerX = current.x + BUBBLE_SIZE / 2;
      const snappedX =
        centerX < window.innerWidth / 2
          ? EDGE_PADDING + safe.left
          : Math.max(EDGE_PADDING + safe.left, window.innerWidth - BUBBLE_SIZE - EDGE_PADDING - safe.right);
      const snapped = clampBuddyPosition(snappedX, current.y);
      posRef.current = snapped;
      setPos(snapped);
      savePosition(snapped);
      return;
    }

    if (Date.now() - lastDragEndRef.current < JUST_DRAGGED_COOLDOWN_MS) {
      return;
    }

    if (collapsedToBubble) {
      // Golden Rule when minimized:
      // - Tap bubble while chat open -> hide chat
      // - Tap bubble while menu open -> hide menu
      // - Tap bubble otherwise -> show Menu (1 Return / 2 Talk / 3 Exit)
      if (aiChatOpen) {
        setAiChatOpen(false);
        setMenuOpen(false);
      } else {
        setMenuOpen((prev) => !prev);
      }
      const status: BubbleStatus = 'Minimized';
      setBubbleStatusLog(status);
    } else {
      // Golden Rule inside app:
      // Single tap opens/toggles AI chat box. NEVER closes or minimizes the app!
      setMenuOpen(false);
      setAiChatOpen((prev) => !prev);
      setBubbleStatusLog('Open');
    }
  };

  const onPointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    releaseDrag(e.currentTarget, e.pointerId);
  };

  const safe = readSafeInsets();
  const visibleBottom = viewport.offsetTop + viewport.height;
  const maxCardWidth = Math.min(360, Math.max(260, viewport.width - 24 - safe.left - safe.right));
  const menuWidth = Math.min(320, Math.max(260, viewport.width - 24 - safe.left - safe.right));

  // Position chat/menu safely within the visible viewport above the iPhone/Android keyboard
  const panelBottomPx = Math.max(
    safe.bottom + 12,
    (typeof window !== 'undefined' ? window.innerHeight : viewport.height) - visibleBottom + 12
  );
  const chatMaxHeight = Math.max(220, Math.min(480, viewport.height - safe.top - 24));

  return (
    <>
      {/* Bubble = App Icon ONLY, 60px, circular Image/img — NEVER emoji, NEVER TextView */}
      <div
        style={{
          left: `${pos.x}px`,
          top: `${pos.y}px`,
          touchAction: 'none',
        }}
        className="fixed z-50 select-none"
      >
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
      </div>

      {/* Golden Bubble Menu (#1C1C22, #33333C border, white text, EXACTLY 3 buttons in order) */}
      {collapsedToBubble && menuOpen && !aiChatOpen && (
        <div
          id="buddyMenu"
          style={{
            width: `${menuWidth}px`,
            bottom: `${Math.max(84, panelBottomPx + 72)}px`,
            left: '50%',
            transform: 'translateX(-50%)',
          }}
          className="fixed z-[60] bg-[#1C1C22] border border-[#33333C] rounded-[18px] shadow-[0_14px_34px_rgba(0,0,0,0.75)] p-5 space-y-2 select-none"
        >
          <div className="flex items-center justify-between gap-2 pb-1">
            <h3 className="text-[18px] font-bold text-white truncate">
              Velumiratio&apos;s Castle Buddy
            </h3>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="p-1 text-white/80 hover:text-white shrink-0"
              aria-label="Close buddy menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={restoreFromMinimized}
            className="w-full text-left px-2 py-2.5 text-[16px] font-bold text-white hover:bg-[#2A2A33] rounded-lg transition"
          >
            Return to App
          </button>

          <button
            type="button"
            onClick={openChatInBubble}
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

      {/* Golden Bubble Chat Panel (visualViewport-aware so iPhone/Android keyboard never covers input) */}
      {aiChatOpen && (
        <div
          id="buddyPanel"
          style={{
            width: `${maxCardWidth}px`,
            maxHeight: `${chatMaxHeight}px`,
            bottom: `${panelBottomPx}px`,
            left: '50%',
            transform: 'translateX(-50%)',
          }}
          className="fixed z-[60] bg-[#1C1C22] border border-[#33333C] rounded-[18px] shadow-[0_14px_34px_rgba(0,0,0,0.75)] p-4 flex flex-col gap-2.5"
        >
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#33333C] shrink-0">
            <button
              type="button"
              onClick={() => {
                setAiChatOpen(false);
                if (collapsedToBubble) {
                  setMenuOpen(true);
                }
              }}
              className="flex items-center gap-1.5 text-white font-bold text-[15px] hover:opacity-85 min-w-0"
            >
              {collapsedToBubble && <ArrowLeft className="w-4 h-4 shrink-0" />}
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
          <div className="min-h-0 flex-1 flex flex-col">
            <VoiceChatBox voiceSettings={voiceSettings} triniMode={triniMode} compact />
          </div>
        </div>
      )}
    </>
  );
};
