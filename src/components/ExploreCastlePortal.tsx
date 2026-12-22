import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, DoorOpen, RotateCcw, Zap, ChevronDown, ChevronUp } from 'lucide-react';

export type ExploreCastleDestination = 'Castle' | 'App';

interface ExploreCastleWindow extends Window {
  // Internal legacy bridge property name from the embedded 3D scene
  GroundsCoins?: number;
}

export interface OutsideSeasonPayload {
  type: 'christmas' | 'birthday';
  active: boolean;
  treeColor: string;
  topper: string;
  lights: string;
}

interface ExploreCastlePortalProps {
  onReturn: (destination: ExploreCastleDestination, earnedCoins: number) => void;
  seasonalEvents?: OutsideSeasonPayload[];
}

interface ExploreCastleMessage {
  portal?: unknown;
  coins?: unknown;
  type?: unknown;
  pct?: unknown;
  step?: unknown;
  error?: unknown;
  lastStep?: unknown;
  lowQuality?: unknown;
}

const INIT_TIMEOUT_MS = 30000;

export const ExploreCastlePortal: React.FC<ExploreCastlePortalProps> = ({
  onReturn,
  seasonalEvents = [],
}) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const returnedRef = useRef(false);
  const readyRef = useRef(false);
  const onReturnRef = useRef(onReturn);
  onReturnRef.current = onReturn;

  const [phase, setPhase] = useState<'entering' | 'open' | 'exiting'>('entering');
  const [iframeKey, setIframeKey] = useState(0);
  const [forceLowQuality, setForceLowQuality] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [initPct, setInitPct] = useState(5);
  const [initStep, setInitStep] = useState('Mounting portal…');
  const [initLog, setInitLog] = useState<string[]>(['[5%] Mounting portal…']);
  const [initError, setInitError] = useState<string | null>(null);
  const [failCount, setFailCount] = useState(0);
  const [showDebug, setShowDebug] = useState(false);

  const pushLog = useCallback((pct: number | null, text: string) => {
    const label = pct !== null ? `[${pct}%] ${text}` : text;
    console.info('[ExploreCastlePortal]', label);
    setInitLog((prev) => {
      if (prev[prev.length - 1] === label) return prev;
      return [...prev.slice(-19), label];
    });
  }, []);

  const sendSeasonalSync = useCallback(() => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        { cmd: 'season', events: seasonalEvents },
        '*'
      );
    } catch {
      // Ignore if iframe not ready; Explore Castle boots immediately with default season
    }
  }, [seasonalEvents]);

  useEffect(() => {
    if (isReady) {
      sendSeasonalSync();
    }
  }, [isReady, sendSeasonalSync]);

  const pauseIframe = () => {
    try {
      iframeRef.current?.contentWindow?.postMessage({ cmd: 'pause' }, '*');
    } catch {
      // Ignore if iframe already unloaded
    }
  };

  const finishPortal = (destination: ExploreCastleDestination, rawCoins: unknown) => {
    if (returnedRef.current) return;
    returnedRef.current = true;

    const numeric = Number(rawCoins);
    const safeCoins = Number.isFinite(numeric) && numeric > 0 ? Math.floor(numeric) : 0;

    pauseIframe();
    setPhase('exiting');

    window.setTimeout(() => {
      onReturnRef.current(destination, safeCoins);
    }, 340);
  };

  const startFreshAttempt = useCallback((lowQuality: boolean) => {
    readyRef.current = false;
    setForceLowQuality(lowQuality);
    setIsReady(false);
    setInitError(null);
    setInitPct(5);
    const firstMsg = lowQuality ? 'Retrying in Low Quality mode…' : 'Retrying Explore Castle…';
    setInitStep(firstMsg);
    setInitLog([`[5%] ${firstMsg}`]);
    console.info('[ExploreCastlePortal]', firstMsg);
    setIframeKey((k) => k + 1);
  }, []);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const openTimer = window.setTimeout(() => {
      setPhase((p) => (p === 'entering' ? 'open' : p));
    }, 60);

    return () => {
      window.clearTimeout(openTimer);
      pauseIframe();
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const payload = event.data as ExploreCastleMessage | null;
      if (!payload || typeof payload !== 'object') return;

      if (payload.type === 'ec-progress') {
        const nextPct = typeof payload.pct === 'number' && Number.isFinite(payload.pct)
          ? Math.max(0, Math.min(100, Math.round(payload.pct)))
          : null;
        const stepText = typeof payload.step === 'string' && payload.step ? payload.step : '';
        if (nextPct !== null) setInitPct((prev) => Math.max(prev, nextPct));
        if (stepText) setInitStep(stepText);
        if (stepText) pushLog(nextPct, stepText);
        return;
      }

      if (payload.type === 'ec-ready') {
        readyRef.current = true;
        setIsReady(true);
        setInitPct(100);
        setInitStep('Render started');
        setInitError(null);
        pushLog(100, payload.lowQuality ? 'Render started (Low Quality)' : 'Render started');
        // Apply live season AFTER render starts so seasonal sync never blocks init
        window.setTimeout(sendSeasonalSync, 80);
        return;
      }

      if (payload.type === 'ec-error') {
        const errMsg = typeof payload.error === 'string' && payload.error
          ? payload.error
          : 'Could not initialize 3D view.';
        setInitError(errMsg);
        setFailCount((c) => c + 1);
        pushLog(null, `ERROR: ${errMsg}`);
        return;
      }

      if (payload.portal === 'Castle' || payload.portal === 'App') {
        let winCoins = 0;
        try {
          const w = iframeRef.current?.contentWindow as ExploreCastleWindow | null;
          if (w && typeof w.GroundsCoins === 'number') {
            winCoins = w.GroundsCoins;
          }
        } catch {
          // Ignore cross-origin read issues; rely on postMessage coins payload
        }

        const earned = payload.coins !== undefined ? payload.coins : winCoins;
        finishPortal(payload.portal, earned);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [pushLog, sendSeasonalSync]);

  // 30s per-attempt timeout with live last-step info
  useEffect(() => {
    if (isReady || initError) return;

    const failTimer = window.setTimeout(() => {
      if (!readyRef.current) {
        const msg = `3D view timed out after 30s. Tap Retry${failCount + 1 >= 2 ? ' or Load Low Quality' : ''}.`;
        setInitError(msg);
        setFailCount((c) => c + 1);
        pushLog(null, `TIMEOUT: ${msg}`);
      }
    }, INIT_TIMEOUT_MS);

    return () => window.clearTimeout(failTimer);
  }, [iframeKey, isReady, initError, failCount, pushLog]);

  const readLiveCoins = (): number => {
    try {
      const w = iframeRef.current?.contentWindow as ExploreCastleWindow | null;
      return typeof w?.GroundsCoins === 'number' ? w.GroundsCoins : 0;
    } catch {
      return 0;
    }
  };

  const iframeSrc = forceLowQuality
    ? '/explore-castle/index.html?quality=low'
    : '/explore-castle/index.html';

  const doorsClosed = phase !== 'open';

  return (
    <div
      className={`fixed inset-0 z-[9999] bg-[#16333B] transition-opacity duration-300 ${
        phase === 'exiting' ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <iframe
        key={iframeKey}
        ref={iframeRef}
        src={iframeSrc}
        title="Explore Castle"
        allow="fullscreen; autoplay"
        onLoad={() => {
          setInitPct((prev) => Math.max(prev, 10));
          setInitStep('iframe loaded');
          pushLog(10, 'iframe loaded');
          // Non-blocking seasonal sync (Explore Castle renders default season immediately)
          window.setTimeout(sendSeasonalSync, 400);
        }}
        onError={() => {
          setInitError('Failed to load Explore Castle frame.');
          setFailCount((c) => c + 1);
          pushLog(null, 'ERROR: iframe onError');
        }}
        className="fixed inset-0 w-full h-full border-0"
      />

      {/* Live init progress / error overlay (Back to Sanctum always stays accessible) */}
      {!isReady && phase === 'open' && (
        <div className="fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-gradient-to-b from-[#16333B] via-[#0F242B] to-[#081519] px-6 text-center">
          <div className="fixed top-4 left-1/2 -translate-x-1/2">
            <button
              type="button"
              onClick={() => finishPortal('Castle', readLiveCoins())}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#16333B] border border-[#D9A93C] text-[#FFE2A6] text-xs font-semibold flex items-center gap-2 shadow-2xl hover:bg-[#1D3F49] transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sanctum</span>
            </button>
          </div>

          {!initError ? (
            <div className="flex flex-col items-center gap-3 w-full max-w-sm">
              <div className="w-10 h-10 rounded-full border-2 border-[#D9A93C]/30 border-t-[#FFD36D] animate-spin" />
              <h2 className="font-serif-display text-2xl text-[#FFE2A6] tracking-wide">
                Explore Castle
              </h2>
              <p className="text-xs text-[#8BE9DE]">
                Loading world… {initPct}% · {initStep}
              </p>
              <div className="w-full h-2 rounded-full bg-white/10 border border-[#D9A93C]/35 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#2DD4BF] to-[#FFD36D] transition-all duration-300"
                  style={{ width: `${Math.max(5, Math.min(100, initPct))}%` }}
                />
              </div>
              {forceLowQuality && (
                <p className="text-[11px] text-[#FFE2A6]/80">Low Quality compatibility mode</p>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 w-full max-w-sm">
              <h2 className="font-serif-display text-2xl text-[#FFE2A6] tracking-wide">
                Explore Castle
              </h2>
              <p className="text-xs text-[#8BE9DE] leading-relaxed">
                Could not start Explore Castle: {initError}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2.5 mt-1">
                <button
                  type="button"
                  onClick={() => startFreshAttempt(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-b from-[#E7C25C] to-[#B88628] text-[#140E04] text-xs font-bold flex items-center gap-2 shadow-xl hover:brightness-110 transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>

                <button
                  type="button"
                  onClick={() => startFreshAttempt(true)}
                  className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 shadow-xl transition cursor-pointer ${
                    failCount >= 2
                      ? 'bg-[#2AA7A0] text-[#052124] border border-[#7EF5EC] hover:brightness-110'
                      : 'bg-[#16333B] text-[#8BE9DE] border border-[#2DD4BF]/60 hover:bg-[#1D3F49]'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Load Low Quality</span>
                </button>
              </div>
            </div>
          )}

          {/* Collapsible live init step log */}
          <div className="mt-5 w-full max-w-sm">
            <button
              type="button"
              onClick={() => setShowDebug((s) => !s)}
              className="mx-auto text-[11px] text-[#9CC7C2]/80 hover:text-[#FFE2A6] flex items-center gap-1 cursor-pointer"
            >
              <span>Init Log ({initLog.length})</span>
              {showDebug ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
            {(showDebug || Boolean(initError)) && (
              <div className="mt-2 max-h-28 overflow-y-auto rounded-lg bg-[#051014]/80 border border-[#D9A93C]/25 p-2 text-left font-mono text-[10px] leading-snug text-[#9CC7C2] whitespace-pre-wrap">
                {initLog.join('\n')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Smooth two-way golden-teal portal doors (no black flash, no jump) */}
      <div
        className={`pointer-events-none fixed inset-y-0 left-0 w-1/2 z-[10001] bg-gradient-to-r from-[#0B1E24] to-[#16333B] border-r-2 border-[#D9A93C]/80 transition-transform duration-500 ease-out ${
          doorsClosed ? 'translate-x-0' : '-translate-x-full'
        }`}
      />
      <div
        className={`pointer-events-none fixed inset-y-0 right-0 w-1/2 z-[10001] bg-gradient-to-l from-[#0B1E24] to-[#16333B] border-l-2 border-[#D9A93C]/80 transition-transform duration-500 ease-out ${
          doorsClosed ? 'translate-x-0' : 'translate-x-full'
        }`}
      />

      {doorsClosed && (
        <div className="pointer-events-none fixed inset-0 z-[10002] flex flex-col items-center justify-center gap-2 text-[#FFE2A6]">
          <DoorOpen className="w-8 h-8 text-[#2DD4BF]" />
          <p className="font-serif-display text-xl tracking-wide">
            {phase === 'exiting' ? 'Returning to The Sanctum…' : 'Explore Castle'}
          </p>
        </div>
      )}
    </div>
  );
};
