import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  HelpCircle,
  Minus,
  Plus,
  QrCode,
  Sliders,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BET_LEVELS,
  MINI_MULTIPLIER,
  MINOR_MULTIPLIER,
  REGULAR_SYMBOLS,
  computeSpinCost,
  createInitialBonusState,
  isBellSymbol,
  runBaseSpin,
  stepHoldAndWinRespin,
  type BaseSpinOutcome,
  type BonusState,
  type BoostScrollType,
  type GameMode,
  type GridCell,
  type MachineConfig,
} from '../bells/bellsMath';
import { BellsSymbolIcon } from '../bells/BellsSymbols';
import { bellsAudio } from '../bells/bellsAudio';
import {
  applyBuyerPoolContribution,
  fetchLeaderboard,
  loadLocalConfig,
  loadLocalLeaderboard,
  loadLocalWallet,
  logSpinRecord,
  savePlayerWalletState,
  submitLeaderboardScore,
  subscribeMachineConfig,
  syncOrCreatePlayerWallet,
  type LeaderboardEntry,
  type PlayerWallet,
} from '../bells/bellsFirebaseService';
import { auth } from '../firebase/client';
import {
  ADMIN_TEST_CREDITS_BADGE,
  TEST_WATERMARK_TEXT,
  type BellsTestMode,
  type SandboxAdminLog,
  type SandboxSpinLog,
} from '../config/testBuild';
import { isAdminSessionActive } from '../utils/adminPin';
import {
  AdminAuthGateModal,
  AgeGateModal,
  HowToPlayModal,
  LEGAL_DISCLAIMER,
  LeaderboardModal,
  RedeemPenModal,
} from './BellsSubModals';

// Code-split Admin Panel into its own separate JS chunk (never in the guest bundle).
const BellsAdminPanel = lazy(() =>
  import('./BellsAdminPanel').then((m) => ({ default: m.BellsAdminPanel }))
);

interface BellsOfVelumiratioModalProps {
  open: boolean;
  isAdmin?: boolean;
  onUnlockAdmin?: () => void;
  onLockAdmin?: () => void;
  onClose: () => void;
  onConfigSync?: (cfg: MachineConfig) => void;
}

const BOOST_LABELS: Record<BoostScrollType, string> = {
  reels: '5×4 Reels Boost',
  credits: 'Credits Boost',
  spins4: '4 Spins Boost',
};

function makeEmptyPreviewGrid(): GridCell[][] {
  return Array.from({ length: 5 }, (_, c) =>
    Array.from({ length: 3 }, (_, r) => {
      if (c === 1 && r === 0) return { symbol: 'bell-teal' as const };
      if (c === 2 && r === 1) return { symbol: 'bell-gold' as const };
      if (c === 3 && r === 1) return { symbol: 'bell-purple' as const };
      if (c === 2 && r === 2) return { symbol: 'bell-black' as const };
      return { symbol: REGULAR_SYMBOLS[(c * 3 + r * 2) % REGULAR_SYMBOLS.length] };
    })
  );
}

export const BellsOfVelumiratioModal: React.FC<BellsOfVelumiratioModalProps> = ({
  open,
  isAdmin = false,
  onUnlockAdmin,
  onLockAdmin,
  onClose,
  onConfigSync,
}) => {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [wallet, setWallet] = useState<PlayerWallet>(() => loadLocalWallet());
  const [config, setConfig] = useState<MachineConfig>(() => loadLocalConfig());
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => loadLocalLeaderboard());

  const [mode, setMode] = useState<GameMode>('demo');
  const [betIndex, setBetIndex] = useState(0);
  const [boostOn, setBoostOn] = useState(false);
  const [muted, setMuted] = useState(bellsAudio.isMuted());

  const [grid, setGrid] = useState<GridCell[][]>(() => makeEmptyPreviewGrid());
  const [spinningCols, setSpinningCols] = useState<boolean[]>([false, false, false, false, false]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [winHighlightKeys, setWinHighlightKeys] = useState<Set<string>>(new Set());
  const [statusBanner, setStatusBanner] = useState<string>('Press SPIN — 5+ Bells trigger Castle Bells Bonus');
  const [lastWinAmt, setLastWinAmt] = useState(0);
  const [spinHistory, setSpinHistory] = useState<string[]>([]);

  // Hold & Win Bonus State
  const [bonus, setBonus] = useState<BonusState | null>(null);
  const [respinning, setRespinning] = useState(false);

  // Grand celebration overlay (3s full screen gold + teal confetti + fanfare)
  const [grandOverlay, setGrandOverlay] = useState<{ title: string; subtitle: string; amount: number } | null>(null);

  // Daily Castle Seal Quest (client-side fun micro-missions)
  const [questSpins, setQuestSpins] = useState(0);
  const [questBoostTried, setQuestBoostTried] = useState(false);
  const [questBonusHit, setQuestBonusHit] = useState(false);

  // Sub-modals & unified admin session (all hooks declared strictly before early returns)
  const [showHelp, setShowHelp] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showRedeem, setShowRedeem] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [localAdminUnlocked, setLocalAdminUnlocked] = useState<boolean>(() => isAdminSessionActive());
  const [adminTestSpinMode, setAdminTestSpinMode] = useState<boolean>(() => isAdminSessionActive());
  const [bellsTestMode, setBellsTestMode] = useState<BellsTestMode>('normal');
  const [sandboxSpinLogs, setSandboxSpinLogs] = useState<SandboxSpinLog[]>([]);
  const [sandboxAdminLogs, setSandboxAdminLogs] = useState<SandboxAdminLog[]>([]);

  const isUnifiedAdmin = isAdmin || localAdminUnlocked || isAdminSessionActive();
  const isInfiniteAdminMode = isUnifiedAdmin || adminTestSpinMode;

  const timersRef = useRef<number[]>([]);
  const pendingSpinRef = useRef<{
    outcome: BaseSpinOutcome;
    spentWallet: PlayerWallet;
    cfgAfterPool: MachineConfig;
  } | null>(null);
  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    if (!open) return;
    const unsubConfig = subscribeMachineConfig((cfg) => {
      setConfig(cfg);
      onConfigSync?.(cfg);
    });
    fetchLeaderboard().then(setLeaderboard).catch(() => {});
    const unsubAuth = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const synced = await syncOrCreatePlayerWallet(u.uid, u.displayName || 'Scribe');
          setWallet(synced);
        } catch {
          // keep local wallet gracefully
        }
      }
    });
    return () => {
      unsubConfig();
      unsubAuth();
      clearTimers();
    };
  }, [open, onConfigSync]);

  if (!open) return null;

  const bet = BET_LEVELS[betIndex];
  const spinCost = computeSpinCost(bet, boostOn);
  const activeBalance = mode === 'buyer' ? wallet.buyerCredits : wallet.demoCredits;
  const isIdle = !isSpinning && !bonus && !respinning;

  // Mandatory 18+ age gate on first play
  if (!wallet.ageConfirmed18) {
    return (
      <AgeGateModal
        onAccept={() => {
          const next = { ...wallet, ageConfirmed18: true };
          setWallet(next);
          savePlayerWalletState(next).catch(() => {});
        }}
        onDecline={onClose}
      />
    );
  }

  const pushHistory = (tag: string) => {
    setSpinHistory((prev) => [tag, ...prev].slice(0, 8));
  };

  const triggerGrandCelebration = (amount: number, prizeNote: string) => {
    bellsAudio.playGrandFanfare();
    setGrandOverlay({
      title: 'GRAND BELLS UNLOCKED!',
      subtitle: prizeNote,
      amount,
    });
    const t = window.setTimeout(() => setGrandOverlay(null), 3200);
    timersRef.current.push(t);
  };

  const finalizeSpinRewards = async (
    outcome: BaseSpinOutcome,
    spentWallet: PlayerWallet,
    cfgAfterPool: MachineConfig,
    bonusPayout: number,
    bellResultTag: string,
    grandWonNow: boolean,
    majorWonNow: boolean
  ) => {
    const totalWin = Math.round((outcome.basePayout + outcome.grandAward + outcome.majorAward + bonusPayout) * 100) / 100;
    setLastWinAmt(totalWin);

    // Always append to local session spin log (visible inside Admin Logs viewer)
    setSandboxSpinLogs((prev) =>
      [
        {
          id: `sp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          mode: adminTestSpinMode ? 'admin-test' : mode,
          testMode: adminTestSpinMode ? bellsTestMode : 'normal',
          bet,
          cost: outcome.cost,
          payout: totalWin,
          result: bellResultTag,
          timestamp: new Date().toLocaleTimeString(),
        },
        ...prev,
      ].slice(0, 40)
    );

    // ADMIN TEST MODE: NEVER touch real wallet, pool, prize stock, lastWinner, logs, or leaderboard!
    if (isInfiniteAdminMode) {
      if (grandWonNow) {
        triggerGrandCelebration(
          Math.round(cfgAfterPool.grandPoolSeed * 0.5),
          `${TEST_WATERMARK_TEXT} — Pool / Stock / Leaderboard Untouched`
        );
      }
      return;
    }

    const updatedWallet: PlayerWallet = {
      ...spentWallet,
      demoCredits:
        mode === 'demo' ? Math.round((spentWallet.demoCredits + totalWin) * 100) / 100 : spentWallet.demoCredits,
      buyerCredits:
        mode === 'buyer' ? Math.round((spentWallet.buyerCredits + totalWin) * 100) / 100 : spentWallet.buyerCredits,
      totalWon: Math.round(spentWallet.totalWon + totalWin),
      bestWin: Math.max(spentWallet.bestWin, Math.round(totalWin)),
    };
    setWallet(updatedWallet);
    savePlayerWalletState(updatedWallet).catch(() => {});

    let finalCfg = cfgAfterPool;
    if (grandWonNow && mode === 'buyer') {
      const hasStock = cfgAfterPool.prizeStock > 0;
      const prizeLabel = hasStock
        ? 'Limited Edition Velumiratio Pen'
        : 'Raincheck + Store Discount (Stock = 0)';
      finalCfg = {
        ...cfgAfterPool,
        grandPool: cfgAfterPool.grandPoolSeed,
        prizeStock: Math.max(0, cfgAfterPool.prizeStock - 1),
        lastWinnerName: updatedWallet.displayName,
        lastWinnerPrize: `GRAND · ${prizeLabel}`,
      };
      setConfig(finalCfg);
      onConfigSync?.(finalCfg);
      triggerGrandCelebration(
        outcome.grandAward || Math.round(cfgAfterPool.grandPool),
        prizeLabel
      );
    } else if (grandWonNow) {
      triggerGrandCelebration(
        Math.round(cfgAfterPool.grandPoolSeed * 0.5),
        'Demo Mode — Leaderboard Trophy Only (No Physical Prize / Pool Untouched)'
      );
    } else if (majorWonNow && mode === 'buyer') {
      finalCfg = {
        ...cfgAfterPool,
        majorPool: cfgAfterPool.majorPoolSeed,
        lastWinnerName: updatedWallet.displayName,
        lastWinnerPrize: `MAJOR · ${Math.round(cfgAfterPool.majorPool)} Credits`,
      };
      setConfig(finalCfg);
      onConfigSync?.(finalCfg);
    }

    await logSpinRecord({
      displayName: updatedWallet.displayName,
      mode,
      bet,
      boostOn,
      cost: outcome.cost,
      payout: totalWin,
      triggeredBonus: outcome.triggeredBonus,
      bellResult: bellResultTag,
      poolBefore: config.grandPool,
      poolAfter: finalCfg.grandPool,
      preset: finalCfg.preset,
    });

    if (totalWin > 0) {
      const updatedLb = await submitLeaderboardScore({
        displayName: updatedWallet.displayName,
        mode,
        score: updatedWallet.totalWon,
        bestWin: updatedWallet.bestWin,
        grandWins: grandWonNow ? 1 : 0,
      }).catch(() => leaderboard);
      setLeaderboard(updatedLb);
    }
  };

  const handleSpin = async (overrideTestMode?: BellsTestMode, forceTestSpin = false) => {
    if (!isIdle) return;
    const isTestSpin = forceTestSpin || isInfiniteAdminMode;
    if (!isTestSpin && activeBalance < spinCost) {
      setStatusBanner(
        mode === 'buyer'
          ? 'Not enough Buyer Credits. Redeem a pen QR or switch to Demo Mode.'
          : 'Demo credits depleted — claim fresh 100 daily credits tomorrow or switch mode.'
      );
      return;
    }

    clearTimers();
    setWinHighlightKeys(new Set());
    setLastWinAmt(0);
    setIsSpinning(true);
    if (!isTestSpin) {
      setQuestSpins((n) => n + 1);
      if (boostOn) setQuestBoostTried(true);
    }
    bellsAudio.playSpinStart();

    // Deduct spin cost cleanly first (never deduct in Admin Infinite Credits Test Mode)
    const spentWallet: PlayerWallet = isTestSpin
      ? wallet
      : {
          ...wallet,
          demoCredits:
            mode === 'demo' ? Math.round((wallet.demoCredits - spinCost) * 100) / 100 : wallet.demoCredits,
          buyerCredits:
            mode === 'buyer' ? Math.round((wallet.buyerCredits - spinCost) * 100) / 100 : wallet.buyerCredits,
        };
    if (!isTestSpin) {
      setWallet(spentWallet);
    }

    // Feed Buyer spend into live Grand/Major promotional pools (NEVER in Demo or Admin Test Mode!)
    let cfgAfterPool = config;
    if (mode === 'buyer' && !isTestSpin) {
      cfgAfterPool = await applyBuyerPoolContribution(spinCost, config);
      setConfig(cfgAfterPool);
      onConfigSync?.(cfgAfterPool);
    }

    // Result decided at moment of SPIN by cryptographically secure PRNG (or admin sandbox testMode override)
    const activeTestMode: BellsTestMode =
      isTestSpin ? (overrideTestMode ?? bellsTestMode) : 'normal';
    const outcome = runBaseSpin(cfgAfterPool, bet, mode, boostOn, activeTestMode);

    setSpinningCols([true, true, true, true, true]);
    setStatusBanner('Reels spinning...');

    // Smooth staggered reel stops (190ms apart)
    const stopDelays = [240, 400, 560, 720, 880];
    stopDelays.forEach((delay, colIdx) => {
      const t = window.setTimeout(() => {
        setGrid((prev) => {
          const next = prev.map((c) => [...c]);
          next[colIdx] = outcome.grid[colIdx];
          return next;
        });
        setSpinningCols((prev) => {
          const next = [...prev];
          next[colIdx] = false;
          return next;
        });

        // Bell chime on any landed bell in this column
        const bellCell = outcome.grid[colIdx].find((cell) => isBellSymbol(cell.symbol));
        if (bellCell) {
          const k = bellCell.symbol.replace('bell-', '') as 'teal' | 'gold' | 'purple' | 'black' | 'coin' | 'scroll';
          bellsAudio.playBellLand(k);
        } else {
          bellsAudio.playReelStop(colIdx);
        }

        // Last reel landed
        if (colIdx === 4) {
          setIsSpinning(false);
          const keys = new Set<string>();
          outcome.lineWins.forEach((w) => w.positions.forEach((p) => keys.add(`${p.col}-${p.row}`)));
          setWinHighlightKeys(keys);

          if (outcome.triggeredBonus) {
            setQuestBonusHit(true);
            bellsAudio.playBonusTrigger();
            const initBonus = createInitialBonusState(outcome, cfgAfterPool, mode);
            setBonus(initBonus);
            setStatusBanner(
              `CASTLE BELLS BONUS! ${outcome.bellCount} Bells locked · ${initBonus.maxRespins} respins`
            );
            pushHistory('BONUS!');
            // Remember base spin payout/awards to add when bonus concludes
            pendingSpinRef.current = { outcome, spentWallet, cfgAfterPool };
          } else {
            const totalBase = outcome.basePayout + outcome.grandAward + outcome.majorAward;
            if (totalBase > 0) {
              bellsAudio.playSmallWin();
              setStatusBanner(
                outcome.instantGrand
                  ? `3× TEAL BELL — GRAND! +${totalBase.toLocaleString()} credits`
                  : outcome.instantMajor
                    ? `GOLD BELL — MAJOR! +${totalBase.toLocaleString()} credits`
                    : `Line Win: +${totalBase} credits (${outcome.lineWins.length} line${outcome.lineWins.length > 1 ? 's' : ''})`
              );
              pushHistory(`+${totalBase}`);
            } else {
              setStatusBanner('No win this spin — every spin is independent.');
              pushHistory('0');
            }
            finalizeSpinRewards(
              outcome,
              spentWallet,
              cfgAfterPool,
              0,
              outcome.instantGrand ? 'GRAND' : outcome.instantMajor ? 'MAJOR' : 'NONE',
              outcome.instantGrand,
              outcome.instantMajor
            );
          }
        }
      }, delay);
      timersRef.current.push(t);
    });
  };

  const handleBonusRespin = () => {
    if (!bonus || bonus.finished || respinning) return;
    setRespinning(true);
    bellsAudio.playSpinStart();

    const t = window.setTimeout(() => {
      const { next, landedCells, newBoosts } = stepHoldAndWinRespin(
        bonus,
        config,
        bet,
        mode,
        boostOn
      );
      setRespinning(false);
      setBonus(next);

      if (landedCells.length > 0) {
        const first = landedCells[0].cell;
        const k = first.symbol.replace('bell-', '') as 'teal' | 'gold' | 'purple' | 'black' | 'coin' | 'scroll';
        bellsAudio.playBellLand(k);
      }

      if (next.finished) {
        const pending = pendingSpinRef.current;
        if (pending) {
          const grandJustWon = next.grandWon && !pending.outcome.instantGrand;
          const majorJustWon = next.majorWon;
          const bonusOnlyTotal = next.bonusBellPayout + (grandJustWon ? next.grandAward : 0) + (majorJustWon ? next.majorAward : 0);
          finalizeSpinRewards(
            pending.outcome,
            pending.spentWallet,
            pending.cfgAfterPool,
            next.bonusBellPayout + (next.grandWon && !pending.outcome.instantGrand ? next.grandAward : 0) + (next.majorWon && !pending.outcome.instantMajor ? next.majorAward : 0),
            next.grandWon ? 'GRAND' : next.majorWon ? 'MAJOR' : 'BONUS',
            next.grandWon,
            next.majorWon
          );
          setStatusBanner(
            `Bonus complete! ${
              next.fullGridMultiplier > 1 ? `FULL GRID ×${next.fullGridMultiplier}! ` : ''
            }Won +${Math.round(bonusOnlyTotal + pending.outcome.basePayout).toLocaleString()} credits!`
          );
          pendingSpinRef.current = null;
        }
      } else if (newBoosts.length > 0) {
        setStatusBanner(
          `Boost Scroll Unlocked: ${newBoosts.map((b) => BOOST_LABELS[b]).join(' + ')}! Respins reset to ${next.respinsLeft}`
        );
      } else if (landedCells.length > 0) {
        setStatusBanner(
          `+${landedCells.length} new Bell${landedCells.length > 1 ? 's' : ''} locked! Respins reset to ${next.respinsLeft}`
        );
      } else {
        setStatusBanner(`No new bell — ${next.respinsLeft} respin${next.respinsLeft === 1 ? '' : 's'} remaining`);
      }
    }, 360);
    timersRef.current.push(t);
  };

  const closeBonusSummary = () => {
    setBonus(null);
  };

  const displayRows = bonus ? bonus.rows : 3;
  const activeGrid: (GridCell | null)[][] = bonus ? bonus.grid : grid;

  return (
    <div className="fixed inset-0 z-[70] bg-black/88 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-4xl rounded-2xl bg-[#0E0B10] border-2 border-[#D4AF37]/65 shadow-[0_0_50px_rgba(20,184,166,0.22)] overflow-hidden my-auto">
        {/* Glowing Teal Cabinet Edge Accents */}
        <div className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[#2DD4BF] via-[#7C3AED] to-[#D4AF37]" />
        <div className="absolute inset-y-0 right-0 w-1 bg-gradient-to-b from-[#2DD4BF] via-[#7C3AED] to-[#D4AF37]" />

        {/* Bright badge whenever Admin Test Mode (Infinite Credits) is active */}
        {isInfiniteAdminMode && (
          <div className="bg-red-600 text-white px-4 py-2 text-center text-[11px] font-bold tracking-wide flex items-center justify-center gap-2 border-b border-red-300/70">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{ADMIN_TEST_CREDITS_BADGE}</span>
          </div>
        )}

        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-[#091517] border-b border-[#D4AF37]/30">
          <div className="min-w-0">
            <h2 className="font-serif-display text-xl sm:text-2xl text-[#F7E5A8] font-bold leading-none truncate">
              Bells of Velumiratio
            </h2>
            <p className="text-[10px] text-[#5EEAD4] uppercase tracking-[0.16em] mt-0.5">
              {config.modeLabel} · Promotional Credits (No Cash Value) · 18+
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowAdmin(true)}
              className="min-h-[34px] px-2.5 rounded-lg bg-[#1A1324] border border-[#7C3AED]/50 text-[#C4B5FD] text-[11px] font-semibold flex items-center gap-1 hover:border-[#C4B5FD]"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Admin</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[34px] min-w-[34px] rounded-lg bg-[#1E1922] border border-[#D4AF37]/30 text-[#EAE2D3] flex items-center justify-center hover:border-[#D4AF37]"
              aria-label="Close Bells of Velumiratio"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 1. TOP SCREEN — 4 LIVE JACKPOT METERS (Teal GRAND center, Gold MAJOR, Purple MINOR, Black MINI) */}
        <div className="px-3 sm:px-4 pt-3 pb-2 bg-[#0A080C] border-b border-[#D4AF37]/20 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-stretch">
            {/* MAJOR (Left) */}
            <div className="sm:col-span-3 rounded-xl bg-[#1E1608] border border-[#D4AF37]/60 px-2.5 py-2 text-center">
              <p className="text-[10px] font-bold text-[#FCE99E] tracking-wider">GOLD · MAJOR</p>
              <p className="font-mono text-base sm:text-lg font-bold text-white leading-tight">
                {Math.round(config.majorPool).toLocaleString()} <span className="text-[10px] text-[#EBD078]">cr</span>
              </p>
            </div>

            {/* GRAND (CENTER, BIGGEST, GLOWING TEAL) */}
            <div className="sm:col-span-6 rounded-xl bg-gradient-to-b from-[#0A2E2B] to-[#071B1A] border-2 border-[#2DD4BF] px-3 py-2 text-center shadow-[0_0_24px_rgba(45,212,191,0.3)]">
              <p className="text-[11px] font-bold text-[#5EEAD4] tracking-[0.18em]">
                TEAL BELL · GRAND POOL
              </p>
              <p className="font-mono text-2xl sm:text-3xl font-black text-white leading-tight">
                {Math.round(config.grandPool).toLocaleString()} <span className="text-xs font-semibold text-[#5EEAD4]">credits</span>
              </p>
              <p className="text-[9px] text-[#9CF2E7]">
                3× Teal Bells = Instant Grand · Stock: {config.prizeStock} {config.prizeStock === 1 ? 'Pen' : 'Pens'}
              </p>
            </div>

            {/* MINOR & MINI (Right stacked) */}
            <div className="sm:col-span-3 grid grid-cols-2 sm:grid-cols-1 gap-1.5">
              <div className="rounded-lg bg-[#1A0E2E] border border-[#8B5CF6]/65 px-2 py-1 text-center">
                <p className="text-[9px] font-bold text-[#DDD6FE]">PURPLE · MINOR</p>
                <p className="font-mono text-xs font-bold text-white">{MINOR_MULTIPLIER * bet} cr ({MINOR_MULTIPLIER}×)</p>
              </div>
              <div className="rounded-lg bg-[#141317] border border-white/25 px-2 py-1 text-center">
                <p className="text-[9px] font-bold text-[#E2E8F0]">BLACK · MINI</p>
                <p className="font-mono text-xs font-bold text-white">{MINI_MULTIPLIER * bet} cr ({MINI_MULTIPLIER}×)</p>
              </div>
            </div>
          </div>

          {/* Always-Visible Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[#141018] border border-white/10 rounded-xl px-3 py-1.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!isIdle}
                onClick={() => setMode((m) => (m === 'demo' ? 'buyer' : 'demo'))}
                className={`px-2 py-0.5 rounded-md font-bold text-[10px] border transition ${
                  mode === 'buyer'
                    ? 'bg-[#14B8A6] text-[#052320] border-[#5EEAD4]'
                    : 'bg-[#26202C] text-[#EBD078] border-[#D4AF37]/40'
                }`}
              >
                {mode === 'buyer' ? 'BUYER MODE' : 'DEMO MODE'}
              </button>
              <span className="font-mono text-white font-bold">
                Bal: {isInfiniteAdminMode ? 'INFINITE' : `${activeBalance.toFixed(activeBalance % 1 === 0 ? 0 : 1)} cr`}
              </span>
              <span className="text-[#9E9484]">|</span>
              <span className="font-mono text-[#F7E5A8]">Bet: {bet} cr</span>
              {boostOn && <span className="font-mono text-[#5EEAD4]">(Cost {spinCost})</span>}
            </div>

            <div className="flex items-center gap-2 text-[10px] text-[#CFC5B6] truncate">
              <span className="text-[#5EEAD4] font-semibold">Last Winner:</span>
              <span className="truncate max-w-[180px]">
                {config.lastWinnerName} · {config.lastWinnerPrize}
              </span>
            </div>
          </div>
        </div>

        {/* 2. MAIN REEL SCREEN (Parchment background, Gold frames, 5x3 or 5x4 Reels Boost) */}
        <div className="px-3 sm:px-5 py-3 bg-[#120E14]">
          {bonus && (
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#0D2624] border border-[#2DD4BF]/60 text-xs">
              <span className="font-bold text-[#5EEAD4] tracking-wide">
                CASTLE BELLS BONUS · {bonus.rows === 4 ? '5×4 EXPANDED' : '5×3 GRID'}
              </span>
              <div className="flex items-center gap-2">
                {bonus.activeBoosts.map((b) => (
                  <span
                    key={b}
                    className="px-2 py-0.5 rounded bg-[#7C3AED] text-white text-[10px] font-bold"
                  >
                    {BOOST_LABELS[b]}
                  </span>
                ))}
                <span className="px-2.5 py-0.5 rounded-md bg-[#D4AF37] text-black font-mono font-bold">
                  RESPINS: {bonus.respinsLeft}/{bonus.maxRespins}
                </span>
              </div>
            </div>
          )}

          <div
            className="relative rounded-xl p-2 sm:p-2.5 border-4 border-[#D4AF37] shadow-inner overflow-hidden"
            style={{
              background: 'linear-gradient(180deg, #F3E5C5 0%, #E7D2A4 50%, #D9BE89 100%)',
            }}
          >
            {isInfiniteAdminMode && (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                <span className="rotate-[-12deg] px-4 py-1.5 rounded-lg bg-red-700/20 border-2 border-red-600/35 text-red-900/55 font-mono text-sm sm:text-lg font-black tracking-[0.22em]">
                  {TEST_WATERMARK_TEXT}
                </span>
              </div>
            )}
            <div
              className="grid grid-cols-5 gap-1.5 sm:gap-2"
              style={{ gridTemplateRows: `repeat(${displayRows}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: displayRows }).map((_, rowIdx) =>
                Array.from({ length: 5 }).map((__, colIdx) => {
                  const cell = activeGrid[colIdx]?.[rowIdx] ?? null;
                  const spinning = !bonus && spinningCols[colIdx];
                  const isWin = !bonus && winHighlightKeys.has(`${colIdx}-${rowIdx}`);
                  const isBell = cell ? isBellSymbol(cell.symbol) : false;

                  return (
                    <div
                      key={`${colIdx}-${rowIdx}`}
                      className={`relative aspect-[1.08/1] sm:aspect-[1.22/1] rounded-lg flex items-center justify-center p-1 sm:p-1.5 border-2 transition-all duration-200 ${
                        isWin
                          ? 'bg-[#FFF5C8] border-[#14B8A6] shadow-[0_0_14px_rgba(20,184,166,0.75)] scale-[1.04]'
                          : isBell && bonus
                            ? 'bg-[#17121E] border-[#D4AF37] shadow-[0_0_12px_rgba(212,175,55,0.65)]'
                            : isBell
                              ? 'bg-[#221A14]/15 border-[#B48920]'
                              : bonus
                                ? 'bg-[#3A2C1D]/20 border-[#A68438]/40'
                                : 'bg-[#FFF7E3]/55 border-[#A68438]/60'
                      } ${cell?.isNew ? 'animate-bounce' : ''}`}
                    >
                      {spinning ? (
                        <div className="w-full h-full rounded bg-[#231910]/15 animate-pulse flex items-center justify-center text-[10px] font-serif-display text-[#6D4F1D]">
                          ···
                        </div>
                      ) : cell ? (
                        <BellsSymbolIcon
                          symbol={cell.symbol}
                          coinMultiplier={cell.coinMultiplier}
                          boostType={cell.boostType}
                          bonusAddedValue={cell.bonusAddedValue}
                          bet={bet}
                        />
                      ) : (
                        <span className="text-[10px] text-[#7A5F34]/45 font-mono">+</span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Status & Spin History Strip */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="text-[#F5E3A8] font-medium">
              {statusBanner}
              {lastWinAmt > 0 && !bonus && (
                <span className="ml-2 font-mono font-bold text-[#5EEAD4]">+{lastWinAmt} cr</span>
              )}
            </p>
            <div className="flex items-center gap-1 overflow-x-auto">
              {spinHistory.map((h, i) => (
                <span
                  key={`${h}-${i}`}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold ${
                    h === 'BONUS!'
                      ? 'bg-[#14B8A6] text-[#052320]'
                      : h === '0'
                        ? 'bg-white/10 text-[#9E9484]'
                        : 'bg-[#D4AF37]/25 text-[#F7E5A8]'
                  }`}
                >
                  {h}
                </span>
              ))}
            </div>
          </div>

          {/* Transparent Boost Disclosure Banner + Daily Quest mini progress */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#18121E] border border-[#7C3AED]/35 text-[11px]">
            <span className={boostOn ? 'text-[#5EEAD4] font-bold' : 'text-[#CFC5B6]'}>
              {boostOn
                ? 'BOOST ON: +50% cost, 2x Bonus Chance, +1% Bell Rate'
                : 'BOOST OFF: Normal odds, normal cost'}
            </span>
            <span className="text-[10px] text-[#C4B5FD] flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Daily Quest: {Math.min(10, questSpins)}/10 spins · {questBoostTried ? '✓ Boost' : '○ Boost'} ·{' '}
              {questBonusHit ? '✓ Bonus' : '○ Bonus'}
            </span>
          </div>

          {/* 3. BUTTON DECK */}
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-6 gap-2 items-stretch">
            {/* - BET / + BET */}
            <div className="flex items-center gap-1 bg-[#18141C] border border-[#D4AF37]/35 rounded-xl p-1">
              <button
                type="button"
                disabled={!isIdle || betIndex === 0}
                onClick={() => setBetIndex((i) => Math.max(0, i - 1))}
                className="flex-1 min-h-[38px] rounded-lg bg-[#261F2C] text-[#F5E3A8] flex items-center justify-center disabled:opacity-40"
                aria-label="Decrease Bet"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-mono font-bold text-white px-1">{bet}</span>
              <button
                type="button"
                disabled={!isIdle || betIndex === BET_LEVELS.length - 1}
                onClick={() => setBetIndex((i) => Math.min(BET_LEVELS.length - 1, i + 1))}
                className="flex-1 min-h-[38px] rounded-lg bg-[#261F2C] text-[#F5E3A8] flex items-center justify-center disabled:opacity-40"
                aria-label="Increase Bet"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* BOOST ON/OFF */}
            <button
              type="button"
              disabled={!isIdle}
              onClick={() => setBoostOn((b) => !b)}
              className={`min-h-[46px] rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 transition disabled:opacity-50 ${
                boostOn
                  ? 'bg-[#14B8A6] text-[#052320] border-[#5EEAD4] shadow-[0_0_16px_rgba(45,212,191,0.4)]'
                  : 'bg-[#1C1622] text-[#5EEAD4] border-[#2DD4BF]/40 hover:border-[#2DD4BF]'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              {boostOn ? 'BOOST ON' : 'BOOST OFF'}
            </button>

            {/* MAIN GOLD SPIN / BONUS RESPIN */}
            <button
              type="button"
              disabled={isSpinning || respinning}
              onClick={() => {
                if (bonus?.finished) {
                  closeBonusSummary();
                } else if (bonus) {
                  handleBonusRespin();
                } else {
                  handleSpin();
                }
              }}
              className="col-span-2 min-h-[48px] rounded-xl bg-gradient-to-b from-[#F5D66D] to-[#C89B22] border-2 border-[#FFF1B5] text-[#1A1002] font-serif-display text-xl font-black tracking-wider shadow-[0_0_24px_rgba(212,175,55,0.45)] hover:brightness-110 active:scale-[0.98] transition disabled:opacity-60"
            >
              {bonus?.finished
                ? `COLLECT +${Math.round(bonus.totalBonusPayout).toLocaleString()} CR`
                : bonus
                  ? respinning
                    ? 'RESPINS...'
                    : `RESPIN (${bonus.respinsLeft})`
                  : isSpinning
                    ? 'SPINNING...'
                    : `SPIN (${spinCost} CR)`}
            </button>

            {/* REDEEM PEN + LEADERBOARD */}
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setShowRedeem(true)}
                className="flex-1 min-h-[46px] rounded-xl bg-[#1A151E] border border-[#2DD4BF]/40 text-[#5EEAD4] text-[10px] font-bold flex flex-col items-center justify-center hover:border-[#2DD4BF]"
                title="Redeem Pen QR"
              >
                <QrCode className="w-4 h-4" />
                <span>REDEEM</span>
              </button>
              <button
                type="button"
                onClick={() => setShowLeaderboard(true)}
                className="flex-1 min-h-[46px] rounded-xl bg-[#1A151E] border border-[#D4AF37]/35 text-[#F5E3A8] text-[10px] font-bold flex flex-col items-center justify-center hover:border-[#D4AF37]"
                title="Leaderboard"
              >
                <Trophy className="w-4 h-4" />
                <span>TOP 10</span>
              </button>
            </div>

            {/* HOW TO PLAY + MUTE */}
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setShowHelp(true)}
                className="flex-1 min-h-[46px] rounded-xl bg-[#1A151E] border border-[#7C3AED]/45 text-[#C4B5FD] text-[10px] font-bold flex flex-col items-center justify-center hover:border-[#C4B5FD]"
                title="How To Play"
              >
                <HelpCircle className="w-4 h-4" />
                <span>HELP</span>
              </button>
              <button
                type="button"
                onClick={() => setMuted(bellsAudio.toggleMute())}
                className="flex-1 min-h-[46px] rounded-xl bg-[#1A151E] border border-white/20 text-[#EAE2D3] text-[10px] font-bold flex flex-col items-center justify-center hover:border-[#D4AF37]"
                title={muted ? 'Unmute Sound' : 'Mute Sound'}
              >
                {muted ? <VolumeX className="w-4 h-4 text-red-300" /> : <Volume2 className="w-4 h-4 text-[#5EEAD4]" />}
                <span>{muted ? 'MUTED' : 'SOUND'}</span>
              </button>
            </div>
          </div>

          <p className="mt-2.5 text-[9.5px] leading-snug text-center text-[#9E9484]">
            {LEGAL_DISCLAIMER}
          </p>
        </div>

        {/* FULL-SCREEN 3-SECOND GRAND WIN CONFETTI & FANFARE OVERLAY */}
        {grandOverlay && (
          <div className="absolute inset-0 z-30 bg-black/82 flex flex-col items-center justify-center text-center p-6 overflow-hidden">
            <div className="pointer-events-none absolute inset-0">
              {Array.from({ length: 28 }).map((_, i) => (
                <span
                  key={i}
                  className="absolute w-3 h-3 rounded-sm animate-ping"
                  style={{
                    left: `${(i * 37) % 100}%`,
                    top: `${(i * 23) % 100}%`,
                    backgroundColor: i % 2 === 0 ? '#D4AF37' : '#2DD4BF',
                    animationDuration: `${0.9 + (i % 5) * 0.25}s`,
                  }}
                />
              ))}
            </div>
            <p className="text-xs uppercase tracking-[0.28em] text-[#5EEAD4] font-bold">
              TEAL BELLS · 3 OF 3
            </p>
            <h3 className="font-serif-display text-4xl sm:text-5xl text-[#F7E5A8] font-black mt-2">
              {grandOverlay.title}
            </h3>
            <p className="font-mono text-3xl text-white font-bold mt-2">
              +{grandOverlay.amount.toLocaleString()} Credits
            </p>
            <p className="text-xs text-[#9CF2E7] mt-2 max-w-sm">{grandOverlay.subtitle}</p>
          </div>
        )}
      </div>

      {showHelp && <HowToPlayModal config={config} onClose={() => setShowHelp(false)} />}
      {showLeaderboard && (
        <LeaderboardModal
          entries={leaderboard}
          displayName={wallet.displayName}
          onChangeName={(name) => {
            const next = { ...wallet, displayName: name.slice(0, 28) };
            setWallet(next);
            savePlayerWalletState(next).catch(() => {});
          }}
          onClose={() => setShowLeaderboard(false)}
        />
      )}
      {showRedeem && (
        <RedeemPenModal
          user={user}
          onRedeemed={(credits) => {
            const next = { ...wallet, buyerCredits: wallet.buyerCredits + credits };
            setWallet(next);
            setMode('buyer');
          }}
          onClose={() => setShowRedeem(false)}
        />
      )}
      {showAdmin && !isUnifiedAdmin && (
        <AdminAuthGateModal
          onUnlocked={() => {
            setLocalAdminUnlocked(true);
            setAdminTestSpinMode(true);
            onUnlockAdmin?.();
            setSandboxAdminLogs((prev) => [
              {
                id: `adm-${Date.now()}`,
                action: 'UNLOCK',
                detail: 'Admin Unlocked',
                timestamp: new Date().toLocaleTimeString(),
              },
              ...prev,
            ]);
          }}
          onClose={() => setShowAdmin(false)}
        />
      )}
      {showAdmin && isUnifiedAdmin && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[75] bg-black/86 flex items-center justify-center text-xs text-[#C4B5FD]">
              Loading unified admin console...
            </div>
          }
        >
          <BellsAdminPanel
            config={config}
            isMachineIdle={isIdle}
            adminTestSpinMode={adminTestSpinMode}
            bellsTestMode={bellsTestMode}
            sandboxSpinLogs={sandboxSpinLogs}
            sandboxAdminLogs={sandboxAdminLogs}
            onToggleAdminTestSpin={setAdminTestSpinMode}
            onChangeBellsTestMode={setBellsTestMode}
            onAddAdminLog={(action, detail) =>
              setSandboxAdminLogs((prev) =>
                [{ id: `adm-${Date.now()}-${Math.random()}`, action, detail, timestamp: new Date().toLocaleTimeString() }, ...prev].slice(0, 40)
              )
            }
            onConfigChanged={(cfg) => {
              setConfig(cfg);
              onConfigSync?.(cfg);
            }}
            onTriggerTestPreview={(tm) => {
              setAdminTestSpinMode(true);
              setBellsTestMode(tm);
              if (isIdle) {
                window.setTimeout(() => {
                  void handleSpin(tm, true);
                }, 60);
              }
            }}
            onLockAdmin={() => {
              setLocalAdminUnlocked(false);
              setAdminTestSpinMode(false);
              setBellsTestMode('normal');
              setShowAdmin(false);
              onLockAdmin?.();
            }}
            onClose={() => setShowAdmin(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
