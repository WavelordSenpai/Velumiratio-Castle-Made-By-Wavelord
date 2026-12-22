import React, { useState } from 'react';
import {
  Archive,
  CalendarClock,
  Copy,
  Eye,
  EyeOff,
  LockOpen,
  PartyPopper,
  ShieldCheck,
  Sparkles,
  Trees,
} from 'lucide-react';
import {
  type EventVisibility,
  type GiftItem,
  type GiftTreeConfig,
  type SeasonType,
  type SeasonalAuditLog,
  type SeasonalEventConfig,
} from '../seasonal/seasonalTypes';

interface SeasonalAdminPanelProps {
  events: SeasonalEventConfig[];
  trees: Record<string, GiftTreeConfig>;
  gifts: GiftItem[];
  logs: SeasonalAuditLog[];
  onSetVisibility: (eventId: string, visibility: EventVisibility) => void;
  onToggleFlag: (eventId: string, field: 'overrideActive' | 'unlockOverride') => void;
  onCloneEvent: (sourceId: string, overrides: { type: SeasonType; title: string; unlockDate: string }) => void;
  onOpenEventTree: (eventId: string) => void;
}

const VIS_OPTIONS: Array<{ id: EventVisibility; label: string; Icon: React.FC<{ className?: string }> }> = [
  { id: 'public', label: 'Public', Icon: Eye },
  { id: 'admin-only', label: 'Admin-Only', Icon: EyeOff },
  { id: 'parked', label: 'Parked', Icon: Archive },
];

export const SeasonalAdminPanel: React.FC<SeasonalAdminPanelProps> = ({
  events,
  trees,
  gifts,
  logs,
  onSetVisibility,
  onToggleFlag,
  onCloneEvent,
  onOpenEventTree,
}) => {
  const [cloneSourceId, setCloneSourceId] = useState<string | null>(null);
  const [cloneType, setCloneType] = useState<SeasonType>('christmas');
  const [cloneTitle, setCloneTitle] = useState('');
  const [cloneDate, setCloneDate] = useState('2027-12-25');

  const publicCount = events.filter((e) => e.visibility === 'public').length;
  const bothOn =
    events.some((e) => e.type === 'christmas' && e.visibility !== 'parked') &&
    events.some((e) => e.type === 'birthday' && e.visibility !== 'parked');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#D4AF37]/25">
        <div>
          <h3 className="font-serif-display text-xl text-[#F7F1E6] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#D4AF37]" />
            <span>Seasonal Engine Controls</span>
          </h3>
          <p className="text-xs text-[#A99E8D] mt-0.5">
            2 seasons only: Christmas (Public Template) &amp; Birthday (Dec 24 Surprise). Parking hides trees but keeps all gifts saved.
          </p>
        </div>
        <div className="text-[11px] font-mono-tabular text-[#EBD078] bg-[#1A1510] border border-[#D4AF37]/35 px-2.5 py-1 rounded-lg">
          {publicCount === 0
            ? 'All Parked (Normal App)'
            : bothOn
              ? 'Combined Mode Ready'
              : `${publicCount} Public`}
        </div>
      </div>

      {/* Season Event Cards */}
      <div className="space-y-3">
        {events.map((ev) => {
          const tree = trees[ev.treeCode];
          const giftCount = gifts.filter((g) => g.treeCode === ev.treeCode).length;
          const isBday = ev.type === 'birthday';
          const Icon = isBday ? PartyPopper : Trees;

          return (
            <div
              key={ev.id}
              className={`rounded-2xl border p-4 space-y-3 ${
                ev.visibility === 'parked'
                  ? 'bg-[#12100E] border-white/10 opacity-85'
                  : isBday
                    ? 'bg-[#1A1329] border-[#F472B6]/45'
                    : 'bg-[#0F1E22] border-[#2DD4BF]/45'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${isBday ? 'text-[#F472B6]' : 'text-[#2DD4BF]'}`} />
                  <div>
                    <p className="font-semibold text-sm text-[#F7F1E6]">{ev.title}</p>
                    <p className="text-[11px] text-[#B8AFA0] font-mono-tabular">
                      {ev.type.toUpperCase()} · Unlock: {ev.unlockDate} · Code: {ev.treeCode} · {giftCount} gift{giftCount === 1 ? '' : 's'}
                    </p>
                    {tree && (
                      <p className="text-[11px] text-[#8F877A]">
                        Style: {tree.treeColor} / {tree.topper} topper / {tree.lights} lights
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenEventTree(ev.id)}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold hover:bg-[#E7C658]"
                >
                  Open Tree
                </button>
              </div>

              {/* 1-Click 3-State Visibility Switch */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl bg-black/40 border border-white/10 p-1 gap-1">
                  {VIS_OPTIONS.map(({ id, label, Icon: VisIcon }) => {
                    const active = ev.visibility === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSetVisibility(ev.id, id)}
                        className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 transition ${
                          active
                            ? id === 'public'
                              ? 'bg-[#2DD4BF] text-[#0A0A0A]'
                              : id === 'admin-only'
                                ? 'bg-[#F472B6] text-[#0A0A0A]'
                                : 'bg-[#6B7280] text-white'
                            : 'text-[#CFC5B6] hover:text-white'
                        }`}
                      >
                        <VisIcon className="w-3 h-3" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => onToggleFlag(ev.id, 'overrideActive')}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1 transition ${
                    ev.overrideActive
                      ? 'bg-[#D4AF37]/25 border-[#D4AF37] text-[#FFE28A]'
                      : 'bg-black/30 border-white/15 text-[#CFC5B6] hover:border-[#D4AF37]/50'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{ev.overrideActive ? 'Activate Anytime: ON' : 'Activate Anytime'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleFlag(ev.id, 'unlockOverride')}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1 transition ${
                    ev.unlockOverride
                      ? 'bg-[#34D399]/20 border-[#34D399] text-[#A7F3D0]'
                      : 'bg-black/30 border-white/15 text-[#CFC5B6] hover:border-[#34D399]/50'
                  }`}
                >
                  <LockOpen className="w-3 h-3" />
                  <span>{ev.unlockOverride ? 'Gifts Unlocked Early' : 'Unlock Gifts Early'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCloneSourceId(cloneSourceId === ev.id ? null : ev.id);
                    setCloneType(ev.type);
                    setCloneTitle(`${ev.title} (Next)`);
                    setCloneDate(ev.type === 'birthday' ? '2027-12-24' : '2027-12-25');
                  }}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-black/30 border border-white/15 text-[11px] text-[#EBD078] hover:border-[#D4AF37] flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" />
                  <span>Clone Event</span>
                </button>
              </div>

              {cloneSourceId === ev.id && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onCloneEvent(ev.id, {
                      type: cloneType,
                      title: cloneTitle.trim() || (cloneType === 'birthday' ? 'Birthday Tree' : 'Gift Tree'),
                      unlockDate: cloneDate,
                    });
                    setCloneSourceId(null);
                  }}
                  className="bg-black/45 border border-[#D4AF37]/30 rounded-xl p-3 space-y-2.5"
                >
                  <p className="text-[11px] text-[#EBD078]">
                    Clones tree colors, topper, and lights only — old gifts are NOT copied.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={cloneType}
                      onChange={(e) => setCloneType(e.target.value as SeasonType)}
                      className="min-h-[36px] px-2.5 rounded-lg bg-[#0E0C0A] border border-white/15 text-xs text-[#F5EFE4]"
                    >
                      <option value="christmas">Christmas</option>
                      <option value="birthday">Birthday</option>
                    </select>
                    <input
                      type="text"
                      value={cloneTitle}
                      onChange={(e) => setCloneTitle(e.target.value)}
                      placeholder="New event title"
                      className="min-h-[36px] px-2.5 rounded-lg bg-[#0E0C0A] border border-white/15 text-xs text-[#F5EFE4]"
                    />
                    <input
                      type="date"
                      value={cloneDate}
                      onChange={(e) => setCloneDate(e.target.value)}
                      className="min-h-[36px] px-2.5 rounded-lg bg-[#0E0C0A] border border-white/15 text-xs text-[#F5EFE4]"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setCloneSourceId(null)}
                      className="min-h-[32px] px-3 rounded-lg border border-white/15 text-[11px] text-[#CFC5B6]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="min-h-[32px] px-3 rounded-lg bg-[#D4AF37] text-[#0A0A0A] text-[11px] font-semibold"
                    >
                      Create Clone
                    </button>
                  </div>
                </form>
              )}
            </div>
          );
        })}
      </div>

      {/* Parked Car Reveal Note */}
      <div className="rounded-xl bg-[#181410] border border-[#D4AF37]/25 p-3 text-xs text-[#C9BFB0] flex items-start gap-2.5">
        <CalendarClock className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-[#F3DFA0]">Parked Plan: His Car Gift Reveal</p>
          <p className="text-[11px] text-[#A99E8D]">
            Saved in <code className="text-[#EBD078]">PARKED_PLAN.md</code>. Ready to add once car images arrive: wrapped present under Birthday or Christmas Tree, unwrap reveal, moves to table next to cigar box.
          </p>
        </div>
      </div>

      {/* Immutable Audit Log */}
      <div className="space-y-2">
        <p className="text-[11px] uppercase tracking-[0.14em] text-[#D4AF37]">
          Seasonal Audit Log (UID · Time · Action)
        </p>
        <div className="bg-[#090807] border border-white/10 rounded-xl p-3 max-h-40 overflow-y-auto space-y-1 font-mono-tabular text-[11px]">
          {logs.length === 0 ? (
            <p className="text-[#7E7668]">No admin actions logged yet.</p>
          ) : (
            logs.map((l) => (
              <div key={l.id} className="text-[#CFC5B6]">
                <span className="text-[#7E7668]">[{l.when}]</span>{' '}
                <span className="text-[#2DD4BF]">{l.who.slice(0, 12)}</span> ·{' '}
                <span className="text-[#EBD078]">{l.action}</span>: {l.detail}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
