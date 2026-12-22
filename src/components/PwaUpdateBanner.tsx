import React from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export const PwaUpdateBanner: React.FC = () => {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      const checkUpdate = () => {
        if (document.visibilityState === 'visible') {
          registration.update().catch(() => {
            // Ignore offline/dev check errors
          });
        }
      };
      document.addEventListener('visibilitychange', checkUpdate);
    },
    onRegisterError() {
      // Ignore registration failures in dev / sandboxed iframes
    },
  });

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] w-[calc(100%-24px)] max-w-md rounded-xl border border-[#D4AF37]/75 bg-[#12100E]/95 px-3.5 py-2.5 text-[#F5EFE4] shadow-2xl flex items-center justify-between gap-2.5"
    >
      <button
        type="button"
        onClick={() => {
          void updateServiceWorker(true);
        }}
        className="flex-1 min-h-[38px] flex items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-bold text-[#0A0A0A] hover:bg-[#E7C25C] transition cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5 shrink-0" />
        <span>New version available — Tap to Update</span>
      </button>
      <button
        type="button"
        aria-label="Dismiss update banner"
        onClick={() => setNeedRefresh(false)}
        className="min-h-[38px] min-w-[38px] rounded-lg border border-white/15 flex items-center justify-center text-[#CEC4B4] hover:text-white hover:border-white/30 transition cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
