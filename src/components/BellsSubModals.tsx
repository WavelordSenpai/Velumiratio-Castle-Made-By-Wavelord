import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  QrCode,
  ShieldAlert,
  Trophy,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  REGULAR_SYMBOLS,
  SYMBOL_META,
  computeSurvivalProbability,
  type MachineConfig,
} from '../bells/bellsMath';
import { BellsSymbolIcon } from '../bells/BellsSymbols';
import {
  redeemQrCode,
  type LeaderboardEntry,
} from '../bells/bellsFirebaseService';
import { TEST_BANNER_TEXT, TEST_BUILD } from '../config/testBuild';
import { AdminPinPad } from './AdminPinPad';

export const LEGAL_DISCLAIMER =
  'Promotional game. No cash prizes. Credits have no cash value. No purchase necessary for Demo. Wins are random, not guaranteed. Boost mode costs extra and increases bonus chance as shown.';

export const AgeGateModal: React.FC<{ onAccept: () => void; onDecline: () => void }> = ({
  onAccept,
  onDecline,
}) => (
  <div className="fixed inset-0 z-[80] bg-black/92 flex items-center justify-center p-4">
    <div className="w-full max-w-md rounded-2xl bg-[#100D12] border-2 border-[#D4AF37]/60 p-6 shadow-2xl space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-[#0F766E]/25 border border-[#2DD4BF]/60 flex items-center justify-center shrink-0">
          <ShieldAlert className="w-6 h-6 text-[#5EEAD4]" />
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#5EEAD4] font-semibold">
            Age Verification Required
          </p>
          <h2 className="font-serif-display text-2xl text-[#F7E5A8] font-bold">
            Bells of Velumiratio
          </h2>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-[#DDD3C4]">{LEGAL_DISCLAIMER}</p>

      <div className="rounded-xl bg-[#1A151E] border border-[#7C3AED]/40 p-3 text-[11px] text-[#D8CCF2]">
        You must confirm you are <strong>18 years or older</strong> to enter the promotional castle machine. No real money is accepted or paid out.
      </div>

      <div className="flex gap-2.5 pt-1">
        <button
          type="button"
          onClick={onDecline}
          className="flex-1 min-h-[44px] rounded-xl bg-[#1C181F] border border-white/15 text-xs font-semibold text-[#CFC5B6] hover:bg-[#27222B]"
        >
          Leave Machine
        </button>
        <button
          type="button"
          onClick={onAccept}
          className="flex-1 min-h-[44px] rounded-xl bg-[#D4AF37] text-[#0A080C] text-xs font-bold hover:bg-[#E7C659]"
        >
          I Am 18+ · Enter
        </button>
      </div>
    </div>
  </div>
);

export const HowToPlayModal: React.FC<{
  config: MachineConfig;
  onClose: () => void;
}> = ({ config, onClose }) => {
  const survEarly = Math.round(computeSurvivalProbability(config.bellP, 3, 10) * 100);
  const survFinal = Math.round(computeSurvivalProbability(config.finalCellP, 3, 1) * 100);
  return (
    <div className="fixed inset-0 z-[75] bg-black/84 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl bg-[#100D12] border border-[#D4AF37]/50 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-center justify-between px-5 py-3.5 bg-[#0A080C] border-b border-[#D4AF37]/25 z-10">
          <h3 className="font-serif-display text-xl text-[#F7E5A8] font-bold">
            How To Play · Paytable & Transparent Math
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] rounded-lg bg-[#1A161F] border border-[#D4AF37]/30 text-[#EAE2D3] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-[#DCD2C2]">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl bg-[#0C1E1E] border border-[#2DD4BF]/40 p-2.5">
              <p className="text-[10px] text-[#5EEAD4] uppercase tracking-wider">Active Mode</p>
              <p className="font-bold text-sm text-white mt-0.5">{config.modeLabel}</p>
            </div>
            <div className="rounded-xl bg-[#19141C] border border-[#D4AF37]/35 p-2.5">
              <p className="text-[10px] text-[#EBD078] uppercase tracking-wider">Demo RTP*</p>
              <p className="font-bold text-sm text-white mt-0.5">{config.targetRtpDemo}% credits</p>
            </div>
            <div className="rounded-xl bg-[#19141C] border border-[#D4AF37]/35 p-2.5">
              <p className="text-[10px] text-[#EBD078] uppercase tracking-wider">Buyer RTP*</p>
              <p className="font-bold text-sm text-white mt-0.5">{config.targetRtpBuyer}% credits</p>
            </div>
            <div className="rounded-xl bg-[#17121F] border border-[#7C3AED]/45 p-2.5">
              <p className="text-[10px] text-[#C4B5FD] uppercase tracking-wider">Bonus Trigger</p>
              <p className="font-bold text-sm text-white mt-0.5">~1 in {config.triggerOdds}</p>
            </div>
          </div>

          <p className="text-[11px] text-[#B8AE9E]">
            *RTP (Return to Player in promotional credits, never cash) reflects long-run statistical behavior over millions of independent spins — not a promise for any single session. RNG uses <code>crypto.getRandomValues</code>; every spin is independent with zero memory.
          </p>

          <div className="rounded-xl bg-[#17131A] border border-[#D4AF37]/25 p-3.5 space-y-1.5">
            <h4 className="font-semibold text-[#F7E5A8]">Hold &amp; Win · Castle Bells Bonus</h4>
            <ul className="list-disc pl-4 space-y-1 text-[11px]">
              <li><strong>Trigger:</strong> Land <strong>5+ Bells</strong> (any color / coin / scroll) in one spin. Bells LOCK.</li>
              <li><strong>Respins:</strong> Starts with <strong>3 respins</strong>. Each new bell resets counter to 3 (or 4 with 4 Spins Boost).</li>
              <li><strong>Teal Bell (GRAND):</strong> 3× anywhere pays the live <strong>GRAND Pool</strong> instantly (max 3/game).</li>
              <li><strong>Gold Bell (MAJOR):</strong> 1× anywhere pays the live <strong>MAJOR Pool</strong> instantly (max 1/game).</li>
              <li><strong>Purple (MINOR) &amp; Black (MINI):</strong> Repeatable. Paid after bonus ends (25× / 10× bet).</li>
              <li><strong>Gold Coin Bell:</strong> Pays <strong>1×–100× bet</strong> after bonus.</li>
              <li><strong>Boost Scrolls (Stackable):</strong> <strong>Reels Boost</strong> (5×4 grid), <strong>Credits Boost</strong> (every new bell boosts ALL locked bells), <strong>4 Spins Boost</strong> (reset counter to 4).</li>
              <li><strong>Full Grid Multiplier:</strong> 15 bells = <strong>×2</strong> all bell prizes; 20 bells = <strong>×3</strong>. GRAND &amp; MAJOR are never multiplied.</li>
              <li><strong>Boost Mode (Optional):</strong> +50% spin cost, <strong>2.0× Bonus Trigger Chance</strong>, and <strong>+1% bell rate</strong> inside bonus.</li>
              <li><strong>Survival Formula:</strong> <code>1 - (1 - p)^(r × k)</code> — early (k=10, p={Math.round(config.bellP * 1000) / 10}%): ~{survEarly}% survival; final cell (k=1, p={Math.round(config.finalCellP * 1000) / 10}%): ~{survFinal}% survival.</li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-[#F7E5A8] mb-2">Symbol Paytable (3 / 4 / 5 of a kind · × bet)</h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {REGULAR_SYMBOLS.map((sym) => {
                const m = SYMBOL_META[sym];
                return (
                  <div
                    key={sym}
                    className="flex items-center gap-2 rounded-lg bg-[#1A151D] border border-white/10 p-2"
                  >
                    <div className="w-9 h-9 shrink-0 rounded-md bg-[#EFE0BE] p-0.5">
                      <BellsSymbolIcon symbol={sym} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#F2EAD8] truncate">{m.label}</p>
                      <p className="text-[10px] font-mono text-[#5EEAD4]">
                        {m.pay3} / {m.pay4} / {m.pay5}×
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl bg-[#240A12] border border-[#D4AF37]/30 p-3 text-[11px] text-[#F2DFBE]">
            {LEGAL_DISCLAIMER}
          </div>
        </div>
      </div>
    </div>
  );
};

export const LeaderboardModal: React.FC<{
  entries: LeaderboardEntry[];
  displayName: string;
  onChangeName: (name: string) => void;
  onClose: () => void;
}> = ({ entries, displayName, onChangeName, onClose }) => (
  <div className="fixed inset-0 z-[75] bg-black/84 flex items-center justify-center p-4" onClick={onClose}>
    <div
      className="w-full max-w-md rounded-2xl bg-[#100D12] border border-[#D4AF37]/50 overflow-hidden shadow-2xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between px-5 py-3.5 bg-[#0A080C] border-b border-[#D4AF37]/25">
        <h3 className="font-serif-display text-xl text-[#F7E5A8] font-bold flex items-center gap-2">
          <Trophy className="w-5 h-5 text-[#D4AF37]" />
          Castle Top 10 Leaderboard
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[34px] min-w-[34px] rounded-lg bg-[#1A161F] text-[#EAE2D3] flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-4 space-y-3">
        <div>
          <label className="block text-[10px] uppercase tracking-wider text-[#5EEAD4] mb-1">
            Your Display Name (Optional)
          </label>
          <input
            type="text"
            maxLength={28}
            value={displayName}
            onChange={(e) => onChangeName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#1A151E] border border-[#D4AF37]/35 text-xs text-[#F5EFE4] focus:outline-none focus:border-[#2DD4BF]"
            placeholder="Guest Scribe"
          />
        </div>
        <div className="space-y-1.5 max-h-[340px] overflow-y-auto">
          {entries.map((e, idx) => (
            <div
              key={`${e.id}-${idx}`}
              className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#18131D] border border-white/10 text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                    idx === 0
                      ? 'bg-[#D4AF37] text-black'
                      : idx === 1
                        ? 'bg-[#5EEAD4] text-black'
                        : idx === 2
                          ? 'bg-[#8B5CF6] text-white'
                          : 'bg-[#26202C] text-[#CFC5B6]'
                  }`}
                >
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-[#F5EFE4] truncate">{e.displayName}</p>
                  <p className="text-[10px] text-[#9E9484]">
                    {e.mode === 'buyer' ? 'Verified Buyer' : 'Demo Guest'} · Best {e.bestWin}
                  </p>
                </div>
              </div>
              <span className="font-mono font-bold text-[#F5D878]">{e.score.toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

export const RedeemPenModal: React.FC<{
  user: User | null;
  onRedeemed: (credits: number, penModel: string) => void;
  onClose: () => void;
}> = ({ user, onRedeemed, onClose }) => {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (cleaned.length < 6) {
      setStatus({ kind: 'err', text: 'Enter a valid QR code (6–24 characters).' });
      return;
    }

    setBusy(true);
    setStatus(null);
    try {
      if (TEST_BUILD && !user) {
        if (cleaned.startsWith('VELU-')) {
          setStatus({
            kind: 'ok',
            text: 'TEST CREDITS ONLY: +500 Test Credits added locally (does not affect real pool).',
          });
          onRedeemed(500, 'Velumiratio Test Pen');
          setCode('');
        } else {
          setStatus({
            kind: 'err',
            text: 'Test Build: enter a code starting with VELU- (e.g. VELU-TEST-2026).',
          });
        }
        return;
      }

      const res = await redeemQrCode(cleaned);
      if (res.ok) {
        setStatus({
          kind: 'ok',
          text: `Verified! +${res.credits} Credits unlocked for ${res.penModel}.`,
        });
        onRedeemed(res.credits, res.penModel);
        setCode('');
      } else {
        setStatus({ kind: 'err', text: res.message });
      }
    } catch (err) {
      setStatus({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not verify QR code right now.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] bg-black/84 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-2xl bg-[#100D12] border border-[#2DD4BF]/50 overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {TEST_BUILD && (
          <div className="bg-red-600 text-white px-3 py-1.5 text-[10px] font-bold text-center flex items-center justify-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{TEST_BANNER_TEXT}</span>
          </div>
        )}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#09181A] border-b border-[#2DD4BF]/30">
          <h3 className="font-serif-display text-xl text-[#F7E5A8] font-bold flex items-center gap-2">
            <QrCode className="w-5 h-5 text-[#5EEAD4]" />
            Redeem Pen QR Code
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[34px] min-w-[34px] rounded-lg bg-[#1A161F] text-[#EAE2D3] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <p className="text-[#CFC5B6]">
            {TEST_BUILD
              ? 'Test Build mode: Phone Auth is deferred until launch. Enter a test code like VELU-TEST-2026 to add sandboxed test credits.'
              : 'Enter your handcrafted Velumiratio pen QR code to unlock promotional credits.'}
          </p>

          <form onSubmit={handleRedeem} className="space-y-3">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. VELU-TEST-2026"
              maxLength={24}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#1A151E] border border-[#D4AF37]/40 font-mono text-sm text-white tracking-wider focus:outline-none focus:border-[#2DD4BF]"
            />
            <button
              type="submit"
              disabled={busy || code.trim().length < 6}
              className="w-full min-h-[44px] rounded-xl bg-[#D4AF37] text-[#0A080C] font-bold hover:bg-[#E8C85B] disabled:opacity-50"
            >
              {busy ? 'Checking...' : TEST_BUILD ? 'Redeem Test Code' : 'Redeem One-Time Code'}
            </button>
          </form>

          {status && (
            <div
              className={`rounded-xl p-3 border text-[11px] flex items-start gap-2 ${
                status.kind === 'ok'
                  ? 'bg-[#0C2622] border-[#2DD4BF]/50 text-[#9CF2E7]'
                  : 'bg-[#2B0E17] border-red-400/40 text-red-200'
              }`}
            >
              {status.kind === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />}
              <span>{status.text}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * Unified Admin Gate — uses the EXACT SAME AdminPinPad as Settings, Crown 3-tap & Gold Pen hold.
 * When TEST_BUILD = true: PIN 0000 unlocks unified Test Admin mode in AI Studio preview & dev.
 * When TEST_BUILD = false: 0000 is disabled automatically.
 */
export const AdminAuthGateModal: React.FC<{
  onUnlocked: () => void;
  onClose: () => void;
}> = ({ onUnlocked, onClose }) => (
  <div className="fixed inset-0 z-[75] bg-black/88 flex items-center justify-center p-4" onClick={onClose}>
    <div onClick={(e) => e.stopPropagation()}>
      <AdminPinPad
        compact
        headingOverride="Unified Admin PIN"
        onSuccess={onUnlocked}
        onCancel={onClose}
      />
    </div>
  </div>
);
