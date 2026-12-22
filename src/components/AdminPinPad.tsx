import React, { useEffect, useState } from 'react';
import { AlertTriangle, Delete, Lock } from 'lucide-react';
import { TEST_BANNER_TEXT, TEST_BUILD } from '../config/testBuild';
import { hasConfiguredAdminPin, setupAdminPin, verifyAdminPin } from '../utils/adminPin';

interface AdminPinPadProps {
  onSuccess: () => void;
  onCancel?: () => void;
  compact?: boolean;
  headingOverride?: string;
}

const MAX_PIN_LENGTH = 8;

export const AdminPinPad: React.FC<AdminPinPadProps> = ({
  onSuccess,
  onCancel,
  compact = false,
  headingOverride,
}) => {
  const [isSetupMode, setIsSetupMode] = useState<boolean>(() => !hasConfiguredAdminPin());
  const [setupStage, setSetupStage] = useState<'create' | 'confirm'>('create');
  const [firstPin, setFirstPin] = useState('');
  const [digits, setDigits] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setIsSetupMode(!hasConfiguredAdminPin());
    setSetupStage('create');
    setFirstPin('');
    setDigits('');
    setErrorMsg(null);
  }, []);

  const appendDigit = (d: string) => {
    if (busy || digits.length >= MAX_PIN_LENGTH) return;
    setErrorMsg(null);
    setDigits((prev) => prev + d);
  };

  const handleBackspace = () => {
    if (busy) return;
    setErrorMsg(null);
    setDigits((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    if (busy) return;
    setErrorMsg(null);
    setDigits('');
  };

  const handleSubmit = async () => {
    if (busy) return;
    if (digits.length < 4) {
      setErrorMsg(isSetupMode ? 'Enter 4 to 8 digits' : 'Incorrect PIN');
      setDigits('');
      return;
    }

    setBusy(true);
    try {
      if (isSetupMode) {
        if (setupStage === 'create') {
          setFirstPin(digits);
          setDigits('');
          setSetupStage('confirm');
          setErrorMsg(null);
          return;
        }
        if (digits !== firstPin) {
          setErrorMsg('PIN mismatch');
          setFirstPin('');
          setDigits('');
          setSetupStage('create');
          return;
        }
        const saved = await setupAdminPin(digits);
        setFirstPin('');
        setDigits('');
        if (saved) {
          setIsSetupMode(false);
          onSuccess();
        } else {
          setErrorMsg('Setup failed');
        }
      } else {
        const ok = await verifyAdminPin(digits);
        setDigits('');
        if (ok) {
          setErrorMsg(null);
          onSuccess();
        } else {
          setErrorMsg(TEST_BUILD ? 'Incorrect PIN (TEST BUILD uses 0000)' : 'Incorrect PIN');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        void handleSubmit();
      } else if (e.key === 'Escape' && onCancel) {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const heading =
    headingOverride ||
    (isSetupMode
      ? setupStage === 'create'
        ? 'Set Admin PIN'
        : 'Confirm Admin PIN'
      : 'Enter Admin PIN');

  return (
    <div
      className={`w-full ${
        compact ? 'max-w-xs' : 'max-w-sm'
      } mx-auto bg-[#14110E] border ${
        TEST_BUILD ? 'border-red-500/80' : 'border-[#D4AF37]/35'
      } rounded-2xl overflow-hidden shadow-2xl`}
    >
      {TEST_BUILD && (
        <div className="bg-red-600 text-white px-3 py-2 text-[10px] font-bold tracking-wide text-center flex items-center justify-center gap-1.5 border-b border-red-300/60">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{TEST_BANNER_TEXT}</span>
        </div>
      )}

      <div className="p-5 space-y-4">
        <div className="text-center space-y-1.5">
          <div className="w-11 h-11 rounded-full bg-[#1F1A15] border border-[#D4AF37]/35 flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5 text-[#D4AF37]" />
          </div>
          <h3 className="font-serif-display text-2xl text-[#F5EFE4] font-semibold">
            {heading}
          </h3>
          {TEST_BUILD && (
            <p className="text-[10px] text-[#CFC5B6]">
              Unlocks App, Bells, Gift Tree &amp; Seasonal Test Admin
            </p>
          )}
        </div>

        <div
          className="min-h-[48px] rounded-xl bg-[#0A0A0A] border border-[#D4AF37]/30 flex items-center justify-center gap-2.5 px-3"
          aria-label="PIN entry"
        >
          {digits.length === 0 ? (
            <span className="text-xs tracking-[0.28em] text-[#5F5649]">••••</span>
          ) : (
            Array.from({ length: digits.length }).map((_, i) => (
              <span
                key={i}
                className="w-3 h-3 rounded-full bg-[#D4AF37] shadow-[0_0_8px_rgba(212,175,55,0.65)]"
              />
            ))
          )}
        </div>

        {errorMsg && (
          <p className="text-center text-xs font-medium text-[#F59EA7]">{errorMsg}</p>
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

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSubmit()}
            className="min-h-[44px] rounded-xl bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold hover:bg-[#E7C658] transition"
          >
            {isSetupMode ? (setupStage === 'create' ? 'Next' : 'Save PIN') : 'Unlock'}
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
      </div>
    </div>
  );
};
