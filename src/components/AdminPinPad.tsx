import React, { useEffect, useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { getAdminStatus, verifyAdminPasscode } from '../utils/adminPin';

interface AdminPinPadProps {
  onSuccess: () => void;
  onCancel?: () => void;
  compact?: boolean;
  headingOverride?: string;
  initialView?: 'auto' | 'reset';
}

const MAX_INPUT_LENGTH = 16;

export const AdminPinPad: React.FC<AdminPinPadProps> = ({
  onSuccess,
  onCancel,
  compact = false,
  headingOverride,
  initialView = 'auto',
}) => {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [view, setView] = useState<'unlock' | 'forgot'>(
    initialView === 'reset' ? 'forgot' : 'unlock'
  );
  const [digits, setDigits] = useState('');
  const [currentVerify, setCurrentVerify] = useState('');
  const [currentVerified, setCurrentVerified] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void getAdminStatus().then((s) => {
      if (!active) return;
      setConfigured(s.configured);
    });
    return () => {
      active = false;
    };
  }, []);

  const appendDigit = (d: string) => {
    if (busy || view !== 'unlock' || configured === false || digits.length >= MAX_INPUT_LENGTH) {
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    setDigits((prev) => prev + d);
  };

  const handleBackspace = () => {
    if (busy || view !== 'unlock') return;
    setErrorMsg(null);
    setDigits((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    if (busy || view !== 'unlock') return;
    setErrorMsg(null);
    setDigits('');
  };

  const handleUnlockSubmit = async () => {
    if (busy || configured === false) return;
    if (!digits) {
      setErrorMsg('Incorrect');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    try {
      const result = await verifyAdminPasscode(digits);
      setDigits('');
      if (result.ok) {
        setStatusMsg('Admin Unlocked');
        onSuccess();
      } else {
        if (result.configured === false) {
          setConfigured(false);
        }
        setErrorMsg(result.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCurrentForReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!currentVerify.trim()) {
      setErrorMsg('Incorrect');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const result = await verifyAdminPasscode(currentVerify);
      setCurrentVerify('');
      if (result.ok) {
        setCurrentVerified(true);
        setStatusMsg('Current code verified');
      } else {
        setCurrentVerified(false);
        setErrorMsg(result.message);
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (view !== 'unlock' || configured === false) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        void handleUnlockSubmit();
      } else if (e.key === 'Escape' && onCancel) {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const heading = view === 'forgot' ? 'Reset Admin Code' : headingOverride || 'Enter Passcode';

  return (
    <div
      className={`w-full ${
        compact ? 'max-w-xs' : 'max-w-sm'
      } mx-auto bg-[#14110E] border border-[#D4AF37]/35 rounded-2xl overflow-hidden shadow-2xl`}
    >
      <div className="p-5 space-y-4">
        <div className="text-center space-y-1.5">
          <div className="w-11 h-11 rounded-full bg-[#1F1A15] border border-[#D4AF37]/35 flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5 text-[#D4AF37]" />
          </div>
          <h3 className="font-serif-display text-2xl text-[#F5EFE4] font-semibold">
            {heading}
          </h3>
        </div>

        {/* Locked state when ADMIN_ONLY is NOT configured on server — NO public setup ever */}
        {configured === false && (
          <div className="space-y-3 text-center">
            <p className="text-xs font-semibold text-[#F59EA7]">
              Admin not configured - contact owner
            </p>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="w-full min-h-[42px] rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] text-xs font-medium"
              >
                Close
              </button>
            )}
          </div>
        )}

        {/* Loading status */}
        {configured === null && (
          <p className="text-center text-xs text-[#9E9484]">Checking access...</p>
        )}

        {/* Forgot / Reset — strictly requires current code; code changes happen ONLY in Secrets/Env */}
        {configured === true && view === 'forgot' && (
          <div className="space-y-3 text-xs text-[#CFC5B6] leading-relaxed">
            {!currentVerified ? (
              <form onSubmit={(e) => void handleVerifyCurrentForReset(e)} className="space-y-3">
                <p className="text-center">
                  Enter your current code to view owner reset instructions.
                </p>
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="current-password"
                  placeholder="Current code"
                  value={currentVerify}
                  onChange={(e) => setCurrentVerify(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0A0A0A] border border-[#D4AF37]/30 text-sm text-[#F5EFE4] focus:outline-none focus:border-[#D4AF37]"
                  required
                />
                {errorMsg && (
                  <p className="text-center text-xs font-medium text-[#F59EA7]">{errorMsg}</p>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="min-h-[42px] rounded-xl bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold hover:bg-[#E7C658] disabled:opacity-50"
                  >
                    {busy ? 'Checking...' : 'Verify Current'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      if (onCancel) {
                        onCancel();
                      } else {
                        setView('unlock');
                      }
                    }}
                    className="min-h-[42px] rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] text-xs font-medium"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                {statusMsg && (
                  <p className="text-center text-xs font-medium text-[#5EEAD4]">{statusMsg}</p>
                )}
                <p>
                  To change your Admin code, update the{' '}
                  <strong className="text-[#F5EFE4]">ADMIN_ONLY</strong> secret outside the app:
                </p>
                <ul className="list-disc pl-4 space-y-1 text-[11px]">
                  <li>AI Studio → <strong>Settings → Secrets</strong> → <code className="text-[#F5EFE4]">ADMIN_ONLY</code></li>
                  <li>Netlify → <strong>Site configuration → Environment variables</strong> → <code className="text-[#F5EFE4]">ADMIN_ONLY</code></li>
                </ul>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentVerified(false);
                    setErrorMsg(null);
                    setStatusMsg(null);
                    if (onCancel) {
                      onCancel();
                    } else {
                      setView('unlock');
                    }
                  }}
                  className="w-full min-h-[42px] rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] text-xs font-medium"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        )}

        {/* Normal Unlock Keypad (only when ADMIN_ONLY is configured on server) */}
        {configured === true && view === 'unlock' && (
          <>
            <div
              className="min-h-[48px] rounded-xl bg-[#0A0A0A] border border-[#D4AF37]/30 flex items-center justify-center gap-2 px-3 flex-wrap"
              aria-label="Passcode entry"
            >
              {digits.length === 0 ? (
                <span className="text-xs tracking-[0.2em] text-[#5F5649]">Passcode</span>
              ) : (
                Array.from({ length: digits.length }).map((_, i) => (
                  <span
                    key={i}
                    className="w-2.5 h-2.5 rounded-full bg-[#D4AF37] shadow-[0_0_8px_rgba(212,175,55,0.65)]"
                  />
                ))
              )}
            </div>

            {errorMsg && (
              <p className="text-center text-xs font-medium text-[#F59EA7]">{errorMsg}</p>
            )}
            {statusMsg && (
              <p className="text-center text-xs font-medium text-[#5EEAD4]">{statusMsg}</p>
            )}

            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={busy}
                  onClick={() => appendDigit(d)}
                  className="min-h-[48px] rounded-xl bg-[#1D1813] border border-white/10 text-[#F5EFE4] text-lg font-mono-tabular font-semibold hover:border-[#D4AF37]/60 active:scale-95 transition"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                disabled={busy}
                onClick={handleClear}
                className="min-h-[48px] rounded-xl bg-[#1A1511] border border-white/10 text-[#B8AE9E] text-xs font-medium hover:border-[#D4AF37]/40 active:scale-95 transition"
              >
                Clear
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => appendDigit('0')}
                className="min-h-[48px] rounded-xl bg-[#1D1813] border border-white/10 text-[#F5EFE4] text-lg font-mono-tabular font-semibold hover:border-[#D4AF37]/60 active:scale-95 transition"
              >
                0
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleBackspace}
                aria-label="Backspace"
                className="min-h-[48px] rounded-xl bg-[#1A1511] border border-white/10 text-[#EAE2D3] flex items-center justify-center hover:border-[#D4AF37]/40 active:scale-95 transition"
              >
                <Delete className="w-4 h-4" />
              </button>
            </div>

            <div className={`grid ${onCancel ? 'grid-cols-2' : 'grid-cols-1'} gap-2 pt-1`}>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleUnlockSubmit()}
                className="min-h-[44px] rounded-xl bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold hover:bg-[#E7C658] transition disabled:opacity-50"
              >
                {busy ? 'Checking...' : 'Unlock'}
              </button>
              {onCancel && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onCancel}
                  className="min-h-[44px] rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] text-xs font-medium hover:border-[#D4AF37]/40 transition"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setStatusMsg(null);
                  setCurrentVerified(false);
                  setView('forgot');
                }}
                className="text-[11px] text-[#A99E8D] hover:text-[#D4AF37] underline underline-offset-4"
              >
                Forgot / Reset
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
