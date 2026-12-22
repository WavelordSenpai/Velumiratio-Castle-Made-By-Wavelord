import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Copy,
  Gift,
  LogOut,
  PauseCircle,
  PlayCircle,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import {
  computeEffectiveGrandChance,
  type MachineConfig,
  type PresetId,
} from '../bells/bellsMath';
import { adminApplyPreset } from '../bells/bellsFirebaseService';
import {
  ADMIN_TEST_CREDITS_BADGE,
  TEST_WATERMARK_TEXT,
  type BellsTestMode,
  type GiftTreePreviewItem,
  type SandboxAdminLog,
  type SandboxSpinLog,
  type SeasonalEventItem,
} from '../config/testBuild';
import { requireAdmin } from '../utils/adminPin';

export interface BellsAdminPanelProps {
  config: MachineConfig;
  isMachineIdle: boolean;
  adminTestSpinMode: boolean;
  bellsTestMode: BellsTestMode;
  sandboxSpinLogs: SandboxSpinLog[];
  sandboxAdminLogs: SandboxAdminLog[];
  onToggleAdminTestSpin: (on: boolean) => void;
  onChangeBellsTestMode: (mode: BellsTestMode) => void;
  onAddAdminLog: (action: string, detail: string) => void;
  onConfigChanged: (cfg: MachineConfig) => void;
  onTriggerTestPreview: (mode: BellsTestMode) => void;
  onLockAdmin: () => void;
  onClose: () => void;
}

const SEASONAL_STORAGE_KEY = 'velumiratio_seasonal_events_test';

const INITIAL_SEASONAL_EVENTS: SeasonalEventItem[] = [
  {
    id: 'evt-founders',
    title: 'Founders Week Gala',
    theme: 'Gold & Obsidian Crest',
    status: 'active',
    updatedAt: 'Default',
  },
  {
    id: 'evt-solstice',
    title: 'Solstice Ink Festival',
    theme: 'Teal & Royal Purple',
    status: 'parked',
    updatedAt: 'Default',
  },
];

const SAMPLE_GIFTS: GiftTreePreviewItem[] = [
  {
    id: 'gift-1',
    title: 'Limited Fountain Pen Sleeve',
    recipientLabel: 'Owner Gift Slot #1',
    tier: 'Royal',
    previewNote: 'Leatherette sleeve with gold W monogram embossing.',
    openedByOwner: false,
  },
  {
    id: 'gift-2',
    title: 'Gold Nib Wax Seal Kit',
    recipientLabel: 'Owner Gift Slot #2',
    tier: 'Artisan',
    previewNote: 'Brass stamp + teal & crimson sealing wax sticks.',
    openedByOwner: false,
  },
  {
    id: 'gift-3',
    title: 'Parchment Collectors Folio',
    recipientLabel: 'Owner Gift Slot #3',
    tier: 'Grand',
    previewNote: 'Hand-numbered archive folio — locked until owner opens.',
    openedByOwner: false,
  },
];

function loadSeasonalEvents(): SeasonalEventItem[] {
  try {
    const raw = localStorage.getItem(SEASONAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SeasonalEventItem[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // keep default
  }
  return INITIAL_SEASONAL_EVENTS;
}

const TEST_ODDS_OPTIONS: Array<{ id: BellsTestMode; label: string; hint: string }> = [
  { id: 'normal', label: 'Normal Odds', hint: 'Standard RNG' },
  { id: 'grand-1in5', label: 'Test Grand 1 in 5', hint: '20% instant 3× Teal' },
  { id: 'major-1in5', label: 'Test Major 1 in 5', hint: '20% instant Gold' },
  { id: 'bonus-1in2', label: 'Test Bonus 1 in 2', hint: '50% Hold & Win' },
  { id: 'full-grid', label: 'Test Full Grid', hint: '15 bells (×2 multi)' },
  { id: 'preview-all-wins', label: 'Preview All Wins', hint: 'Crown 5× + all Bells' },
];

export const BellsAdminPanel: React.FC<BellsAdminPanelProps> = ({
  config,
  isMachineIdle,
  adminTestSpinMode,
  bellsTestMode,
  sandboxSpinLogs,
  sandboxAdminLogs,
  onToggleAdminTestSpin,
  onChangeBellsTestMode,
  onAddAdminLog,
  onConfigChanged,
  onTriggerTestPreview,
  onLockAdmin,
  onClose,
}) => {
  const [tab, setTab] = useState<'bells' | 'seasonal' | 'gifts'>('bells');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [seasonalEvents, setSeasonalEvents] = useState<SeasonalEventItem[]>(() =>
    loadSeasonalEvents()
  );
  const [previewedGift, setPreviewedGift] = useState<GiftTreePreviewItem | null>(null);

  const [custom, setCustom] = useState({
    targetRtpDemo: config.targetRtpDemo,
    targetRtpBuyer: config.targetRtpBuyer,
    triggerOdds: config.triggerOdds,
    bellP: config.bellP,
    grandPoolSeed: config.grandPoolSeed,
    prizeStock: config.prizeStock,
    maxPrizesPerMonth: config.maxPrizesPerMonth,
    activeBuyers7d: config.activeBuyers7d,
  });

  useEffect(() => {
    try {
      localStorage.setItem(SEASONAL_STORAGE_KEY, JSON.stringify(seasonalEvents));
    } catch {
      // ignore storage errors
    }
  }, [seasonalEvents]);

  const handlePreset = async (preset: Exclude<PresetId, 'custom'>) => {
    if (!requireAdmin(() => setMsg('Admin access required - unlock with passcode'))) return;
    if (!isMachineIdle) {
      setMsg('Machine must be idle (no active spin or bonus) before changing presets.');
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      // Sandboxed locally so real pools/configs are never touched from preview/admin test mode.
      const next = await adminApplyPreset(
        preset,
        config,
        undefined,
        `1-click preset switch to ${preset} (next spin, sandboxed)`,
        false
      );
      onConfigChanged(next);
      onAddAdminLog('RTP_PRESET', `Switched to ${next.modeLabel} (applies next spin)`);
      setMsg(`Switched to ${next.modeLabel} — applies on next spin, logged in sandbox.`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to switch preset.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCustom = async () => {
    if (!requireAdmin(() => setMsg('Admin access required - unlock with passcode'))) return;
    if (!isMachineIdle) {
      setMsg('Wait until the machine is idle before applying custom tuning.');
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const next = await adminApplyPreset(
        'custom',
        config,
        {
          targetRtpDemo: Number(custom.targetRtpDemo),
          targetRtpBuyer: Number(custom.targetRtpBuyer),
          triggerOdds: Number(custom.triggerOdds),
          bellP: Number(custom.bellP),
          grandPoolSeed: Number(custom.grandPoolSeed),
          prizeStock: Math.max(0, Math.floor(Number(custom.prizeStock))),
          maxPrizesPerMonth: Math.max(0, Math.floor(Number(custom.maxPrizesPerMonth))),
          activeBuyers7d: Math.max(1, Math.floor(Number(custom.activeBuyers7d))),
        },
        `Custom test tuning: Buyer RTP ${custom.targetRtpBuyer}%`,
        false
      );
      onConfigChanged(next);
      onAddAdminLog('CUSTOM_TUNING', `RTP ${custom.targetRtpDemo}/${custom.targetRtpBuyer}%, Trig 1/${custom.triggerOdds}`);
      setMsg('Custom tuning applied to test sandbox (next spin).');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to save custom tuning.');
    } finally {
      setBusy(false);
    }
  };

  const toggleParkEvent = (id: string) => {
    if (!requireAdmin(() => setMsg('Admin access required - unlock with passcode'))) return;
    setSeasonalEvents((prev) =>
      prev.map((ev) => {
        if (ev.id !== id) return ev;
        const nextStatus = ev.status === 'active' ? 'parked' : 'active';
        onAddAdminLog(
          nextStatus === 'parked' ? 'SEASONAL_PARK' : 'SEASONAL_UNPARK',
          `${ev.title} → ${nextStatus.toUpperCase()}`
        );
        return { ...ev, status: nextStatus, updatedAt: new Date().toLocaleTimeString() };
      })
    );
  };

  const cloneEvent = (ev: SeasonalEventItem) => {
    if (!requireAdmin(() => setMsg('Admin access required - unlock with passcode'))) return;
    const clone: SeasonalEventItem = {
      ...ev,
      id: `evt-clone-${Date.now()}`,
      title: `${ev.title} (Copy)`,
      status: 'parked',
      clonedFrom: ev.title,
      updatedAt: new Date().toLocaleTimeString(),
    };
    setSeasonalEvents((prev) => [clone, ...prev]);
    onAddAdminLog('SEASONAL_CLONE', `Cloned "${ev.title}" (parked copy)`);
    setMsg(`Cloned "${ev.title}" as a parked seasonal draft.`);
  };

  const handlePreviewGift = (gift: GiftTreePreviewItem) => {
    // SAFE ADMIN PREVIEW: NEVER marks as opened, NEVER unlocks for owner!
    setPreviewedGift(gift);
    onAddAdminLog('GIFT_PREVIEW', `Previewed "${gift.title}" (owner state unchanged)`);
  };

  const effGrandPct = (
    computeEffectiveGrandChance({ ...config, activeBuyers7d: custom.activeBuyers7d }) * 100
  ).toFixed(4);

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/88 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#100D12] border-2 border-red-500/80 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-red-600 text-white px-4 py-2.5 text-center text-[11px] font-bold tracking-wide flex items-center justify-center gap-2 border-b border-red-300/70">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{ADMIN_TEST_CREDITS_BADGE}</span>
        </div>

        <div className="sticky top-0 flex items-center justify-between px-5 py-3.5 bg-[#150E1E] border-b border-[#7C3AED]/40 z-10">
          <div className="min-w-0">
            <h3 className="font-serif-display text-xl text-[#F7E5A8] font-bold flex items-center gap-2">
              <Sliders className="w-5 h-5 text-[#C4B5FD]" />
              Unified Test Admin Console
            </h3>
            <p className="text-[10px] text-red-300 font-mono mt-0.5 font-bold">
              {TEST_WATERMARK_TEXT} · Sandbox Only · One PIN Unlocks All
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onLockAdmin}
              className="min-h-[34px] px-2.5 rounded-lg bg-[#231B2E] text-[#EAE2D3] text-[10px] font-semibold flex items-center gap-1 hover:bg-[#322642]"
            >
              <LogOut className="w-3.5 h-3.5" />
              Lock
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[34px] min-w-[34px] rounded-lg bg-[#231B2E] text-[#EAE2D3] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Unified Module Tabs */}
        <div className="flex items-center gap-2 px-5 pt-3 pb-2 bg-[#120D18] border-b border-white/10">
          <button
            type="button"
            onClick={() => setTab('bells')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 border ${
              tab === 'bells'
                ? 'bg-[#D4AF37] text-black border-[#D4AF37]'
                : 'bg-[#1A151E] text-[#EAE2D3] border-white/10'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            Bells Test &amp; RTP
          </button>
          <button
            type="button"
            onClick={() => setTab('seasonal')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 border ${
              tab === 'seasonal'
                ? 'bg-[#14B8A6] text-[#052320] border-[#5EEAD4]'
                : 'bg-[#1A151E] text-[#5EEAD4] border-white/10'
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            Seasonal Engine
          </button>
          <button
            type="button"
            onClick={() => setTab('gifts')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 border ${
              tab === 'gifts'
                ? 'bg-[#7C3AED] text-white border-[#C4B5FD]'
                : 'bg-[#1A151E] text-[#C4B5FD] border-white/10'
            }`}
          >
            <Gift className="w-3.5 h-3.5" />
            Gift Tree Preview
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {tab === 'bells' && (
            <>
              {/* Sandbox Test Spin Toggle */}
              <div className="rounded-xl bg-red-950/55 border border-red-500/70 p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] uppercase tracking-wider font-bold text-red-200">
                    Sandboxed Test Spins ({TEST_WATERMARK_TEXT})
                  </p>
                  <p className="text-[11px] text-[#E8DCE0] mt-0.5">
                    Never touches real pool, real leaderboard, or real prize stock.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleAdminTestSpin(!adminTestSpinMode)}
                  className={`min-h-[36px] px-3.5 rounded-lg text-[11px] font-bold border ${
                    adminTestSpinMode
                      ? 'bg-red-600 text-white border-red-300'
                      : 'bg-[#261E30] text-[#CFC5B6] border-white/20'
                  }`}
                >
                  {adminTestSpinMode ? 'SANDBOX ON' : 'SANDBOX OFF'}
                </button>
              </div>

              {/* Test Odds & Win Preview Buttons */}
              <div className="rounded-xl bg-[#191224] border border-[#7C3AED]/50 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] uppercase tracking-wider text-[#C4B5FD] font-bold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Test Win Odds &amp; Previews (Sandbox Only)
                  </p>
                  <span className="text-[10px] font-mono text-red-300 font-bold">
                    Active: {bellsTestMode}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {TEST_ODDS_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onToggleAdminTestSpin(true);
                        onChangeBellsTestMode(opt.id);
                        onAddAdminLog('TEST_ODDS', `Set test mode to ${opt.label}`);
                        setMsg(`Active test mode: ${opt.label}. Spins are sandboxed.`);
                      }}
                      className={`min-h-[46px] px-2.5 py-1.5 rounded-xl border text-left transition ${
                        bellsTestMode === opt.id
                          ? 'bg-[#7C3AED] text-white border-[#DDD6FE]'
                          : 'bg-[#130E1A] text-[#EAE2D3] border-white/15 hover:border-[#C4B5FD]'
                      }`}
                    >
                      <p className="text-[11px] font-bold leading-tight">{opt.label}</p>
                      <p className="text-[9px] opacity-80 mt-0.5">{opt.hint}</p>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={!isMachineIdle}
                  onClick={() => {
                    onToggleAdminTestSpin(true);
                    onTriggerTestPreview(bellsTestMode);
                    onClose();
                  }}
                  className="w-full min-h-[38px] rounded-xl bg-red-600 text-white font-bold text-xs hover:bg-red-500 disabled:opacity-45"
                >
                  Run Sandboxed Test Spin Now ({TEST_ODDS_OPTIONS.find((o) => o.id === bellsTestMode)?.label})
                </button>
              </div>

              {/* 1-Click RTP Presets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] uppercase tracking-wider text-[#D4AF37]">
                    1-Click RTP Presets (Applies Next Spin · Never Mid-Spin)
                  </p>
                  <p className="font-mono text-[10px] text-[#5EEAD4]">
                    Grand = {config.baseGrandChance} / √{custom.activeBuyers7d} = {effGrandPct}%
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handlePreset('normal')}
                    className={`min-h-[44px] rounded-xl border text-xs font-bold ${
                      config.preset === 'normal'
                        ? 'bg-[#D4AF37] text-black border-[#D4AF37]'
                        : 'bg-[#19151E] text-[#EAE2D3] border-white/15 hover:border-[#D4AF37]'
                    }`}
                  >
                    NORMAL (96% / 1:95)
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handlePreset('festival')}
                    className={`min-h-[44px] rounded-xl border text-xs font-bold ${
                      config.preset === 'festival'
                        ? 'bg-[#14B8A6] text-[#052320] border-[#5EEAD4]'
                        : 'bg-[#19151E] text-[#5EEAD4] border-[#2DD4BF]/35 hover:border-[#2DD4BF]'
                    }`}
                  >
                    FESTIVAL (97% / 1:55)
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handlePreset('tight')}
                    className={`min-h-[44px] rounded-xl border text-xs font-bold ${
                      config.preset === 'tight'
                        ? 'bg-[#7C3AED] text-white border-[#C4B5FD]'
                        : 'bg-[#19151E] text-[#C4B5FD] border-[#7C3AED]/40 hover:border-[#7C3AED]'
                    }`}
                  >
                    TIGHT (90% / 1:150)
                  </button>
                </div>
              </div>

              {/* Custom Tuning */}
              <div className="rounded-xl bg-[#16121A] border border-white/10 p-3.5 space-y-2.5">
                <p className="text-[10px] uppercase tracking-wider text-[#D4AF37]">Custom Tuning (Sandbox)</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { k: 'targetRtpDemo', label: 'Demo RTP %', step: 1 },
                    { k: 'targetRtpBuyer', label: 'Buyer RTP %', step: 1 },
                    { k: 'triggerOdds', label: 'Trigger 1 in X', step: 5 },
                    { k: 'bellP', label: 'Bell p (0.042)', step: 0.002 },
                    { k: 'grandPoolSeed', label: 'Grand Seed', step: 500 },
                    { k: 'prizeStock', label: 'Prize Stock', step: 1 },
                    { k: 'maxPrizesPerMonth', label: 'Max/Month', step: 1 },
                    { k: 'activeBuyers7d', label: 'Buyers (7d)', step: 1 },
                  ].map((f) => (
                    <label key={f.k} className="block">
                      <span className="text-[10px] text-[#B8AE9E]">{f.label}</span>
                      <input
                        type="number"
                        step={f.step}
                        value={custom[f.k as keyof typeof custom]}
                        onChange={(e) =>
                          setCustom((prev) => ({ ...prev, [f.k]: Number(e.target.value) }))
                        }
                        className="mt-0.5 w-full px-2 py-1.5 rounded-lg bg-[#0D0A10] border border-white/15 font-mono text-xs text-white"
                      />
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSaveCustom}
                  className="w-full min-h-[38px] rounded-xl bg-[#D4AF37] text-black font-bold hover:bg-[#E7C659]"
                >
                  Apply Custom Tuning (Next Spin)
                </button>
              </div>

              {/* Spin Logs + Admin Logs */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#151119] border border-white/10 p-3 space-y-1.5">
                  <p className="text-[10px] uppercase tracking-wider text-[#5EEAD4] font-bold">
                    Spin Logs ({sandboxSpinLogs.length})
                  </p>
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {sandboxSpinLogs.length === 0 ? (
                      <p className="text-[11px] text-[#8A8070]">No spins recorded yet this session.</p>
                    ) : (
                      sandboxSpinLogs.map((l) => (
                        <div
                          key={l.id}
                          className="px-2 py-1 rounded bg-[#0E0B12] border border-white/5 text-[10px] flex justify-between gap-2 font-mono"
                        >
                          <span className="text-[#EAE2D3] truncate">
                            [{l.testMode}] {l.result} (bet {l.bet})
                          </span>
                          <span className="text-[#5EEAD4] shrink-0">+{l.payout}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-xl bg-[#151119] border border-white/10 p-3 space-y-1.5">
                  <p className="text-[10px] uppercase tracking-wider text-[#C4B5FD] font-bold">
                    Admin Logs ({sandboxAdminLogs.length})
                  </p>
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {sandboxAdminLogs.length === 0 ? (
                      <p className="text-[11px] text-[#8A8070]">No admin actions yet.</p>
                    ) : (
                      sandboxAdminLogs.map((l) => (
                        <div
                          key={l.id}
                          className="px-2 py-1 rounded bg-[#0E0B12] border border-white/5 text-[10px] flex justify-between gap-2"
                        >
                          <span className="text-[#EAE2D3] truncate">
                            <strong>{l.action}</strong> — {l.detail}
                          </span>
                          <span className="text-[#9E9484] shrink-0">{l.timestamp}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'seasonal' && (
            <div className="space-y-3">
              <div className="rounded-xl bg-[#0D1E1E] border border-[#2DD4BF]/40 p-3 text-[11px] text-[#9CF2E7]">
                Seasonal Engine Test Mode — Park / Unpark or Clone events safely in local preview. Watermark: <strong>{TEST_WATERMARK_TEXT}</strong>.
              </div>
              <div className="space-y-2">
                {seasonalEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl bg-[#17121C] border border-white/15 p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-semibold text-[#F5EFE4] text-sm">{ev.title}</p>
                      <p className="text-[10px] text-[#9E9484]">
                        {ev.theme} · Status:{' '}
                        <strong className={ev.status === 'active' ? 'text-[#5EEAD4]' : 'text-[#F5D878]'}>
                          {ev.status.toUpperCase()}
                        </strong>{' '}
                        · {ev.updatedAt}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleParkEvent(ev.id)}
                        className={`min-h-[34px] px-3 rounded-lg text-[11px] font-bold flex items-center gap-1 border ${
                          ev.status === 'active'
                            ? 'bg-[#2A1E0A] text-[#F5D878] border-[#D4AF37]/50'
                            : 'bg-[#0C2622] text-[#5EEAD4] border-[#2DD4BF]/50'
                        }`}
                      >
                        {ev.status === 'active' ? (
                          <>
                            <PauseCircle className="w-3.5 h-3.5" />
                            Park Event
                          </>
                        ) : (
                          <>
                            <PlayCircle className="w-3.5 h-3.5" />
                            Unpark Event
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => cloneEvent(ev)}
                        className="min-h-[34px] px-3 rounded-lg bg-[#231B2E] border border-[#7C3AED]/45 text-[#DDD6FE] text-[11px] font-bold flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Clone
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'gifts' && (
            <div className="space-y-3">
              <div className="rounded-xl bg-[#1C1228] border border-[#7C3AED]/50 p-3 text-[11px] text-[#DDD6FE]">
                <strong>Gift Tree Admin Preview:</strong> Inspect gift items safely. Previewing <strong>does NOT mark as opened</strong> and <strong>does NOT unlock for owner</strong>.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {SAMPLE_GIFTS.map((gift) => (
                  <div
                    key={gift.id}
                    className="rounded-xl bg-[#16121A] border border-white/15 p-3 space-y-2"
                  >
                    <p className="text-[10px] uppercase tracking-wider text-[#5EEAD4] font-bold">
                      {gift.tier} · {gift.recipientLabel}
                    </p>
                    <p className="font-semibold text-[#F5EFE4] text-xs">{gift.title}</p>
                    <p className="text-[10px] text-[#9E9484]">
                      Owner Opened: <strong>No (Locked)</strong>
                    </p>
                    <button
                      type="button"
                      onClick={() => handlePreviewGift(gift)}
                      className="w-full min-h-[34px] rounded-lg bg-[#7C3AED] text-white text-[11px] font-bold hover:bg-[#8B5CF6]"
                    >
                      Preview Safely
                    </button>
                  </div>
                ))}
              </div>
              {previewedGift && (
                <div className="rounded-xl bg-[#0D1E1E] border-2 border-[#2DD4BF] p-3.5 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-red-300">
                    {TEST_WATERMARK_TEXT} · READ-ONLY PREVIEW (NOT OPENED)
                  </p>
                  <p className="font-serif-display text-lg text-[#F7E5A8] font-bold">
                    {previewedGift.title}
                  </p>
                  <p className="text-xs text-[#E4ECEA]">{previewedGift.previewNote}</p>
                  <p className="text-[10px] text-[#9CF2E7]">
                    Owner unlock state remains untouched: <strong>openedByOwner = false</strong>.
                  </p>
                </div>
              )}
            </div>
          )}

          {msg && (
            <div className="rounded-lg bg-[#1A151E] border border-[#D4AF37]/40 px-3 py-2 text-[11px] text-[#F5E3A8]">
              {msg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
