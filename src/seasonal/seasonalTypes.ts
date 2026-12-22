export type SeasonType = 'christmas' | 'birthday';
export type EventVisibility = 'public' | 'admin-only' | 'parked';

export type TreeColorId = 'pink' | 'green' | 'gold' | 'black' | 'dual-blades';
export type TreeTopperId = 'star' | 'crown' | 'angel' | 'dual-blades' | 'heart' | 'cake';
export type TreeLightsId = 'warm-gold' | 'teal' | 'purple' | 'rainbow' | 'rose-gold';

export type GiftType = 'text' | 'photo' | 'video' | 'voice' | 'music' | 'poem' | 'pen';
export type GiftWrapping = 'gold' | 'teal' | 'purple' | 'parchment';

export interface SeasonalEventConfig {
  id: string;
  type: SeasonType;
  skin: SeasonType;
  title: string;
  unlockDate: string; // YYYY-MM-DD (e.g. "2026-12-25" Christmas, "2026-12-24" Birthday)
  visibility: EventVisibility;
  active: boolean;
  overrideActive: boolean;
  unlockOverride: boolean;
  treeCode: string;
  updatedAt: string;
  updatedBy: string;
  clonedFrom?: string;
}

export interface GiftTreeConfig {
  code: string;
  eventId: string;
  type: SeasonType;
  name: string;
  treeColor: TreeColorId;
  topper: TreeTopperId;
  lights: TreeLightsId;
  giftCount: number;
  updatedAt: string;
}

export interface GiftItem {
  id: string;
  treeCode: string;
  giftType: GiftType;
  senderName: string;
  wrapping: GiftWrapping;
  hint?: string;
  senderToken: string;
  unlockDate: string; // YYYY-MM-DD
  title: string;
  textContent?: string;
  mediaUrl?: string; // DataURL / Blob URL / Firebase Storage URL
  mediaMime?: string;
  penId?: string;
  durationSec?: number;
  isPresetDualBlades?: boolean;
  opened: boolean;
  reported: boolean;
  createdAt: string;
}

export interface SeasonalAuditLog {
  id: string;
  who: string; // UID / 'admin-session' (NEVER email)
  when: string;
  action: string;
  detail: string;
}

export interface SeasonSkinSpec {
  type: SeasonType;
  label: string;
  defaultTitle: string;
  defaultUnlockDate: string;
  defaultTreeColor: TreeColorId;
  defaultTopper: TreeTopperId;
  defaultLights: TreeLightsId;
  particleType: 'snow' | 'confetti';
  particleColors: string[];
  accentHex: string;
  bgGradient: string;
}

// STRICTLY 2 SEASONS ONLY: Christmas (Public Template) & Birthday (Dec 24 Personalised Surprise)
export const SEASON_SKINS: Record<SeasonType, SeasonSkinSpec> = {
  christmas: {
    type: 'christmas',
    label: 'Christmas',
    defaultTitle: 'Gift Tree',
    defaultUnlockDate: '2026-12-25',
    defaultTreeColor: 'green',
    defaultTopper: 'crown',
    defaultLights: 'teal',
    particleType: 'snow',
    particleColors: ['#ffffff', '#e0f2fe', '#ffe49c'],
    accentHex: '#2DD4BF',
    bgGradient: 'linear-gradient(180deg, #0b1e24 0%, #101419 55%, #16110d 100%)',
  },
  birthday: {
    type: 'birthday',
    label: 'Birthday',
    defaultTitle: 'Birthday Tree',
    defaultUnlockDate: '2026-12-24',
    defaultTreeColor: 'dual-blades',
    defaultTopper: 'cake',
    defaultLights: 'rainbow',
    particleType: 'confetti',
    particleColors: ['#f472b6', '#38bdf8', '#facc15', '#a78bfa', '#34d399'],
    accentHex: '#F472B6',
    bgGradient: 'linear-gradient(180deg, #1b1033 0%, #161229 55%, #0d1624 100%)',
  },
};

export const TREE_COLOR_OPTIONS: Array<{ id: TreeColorId; label: string; hex: string; hex2?: string }> = [
  { id: 'green', label: 'Emerald Pine', hex: '#1d5b44' },
  { id: 'pink', label: 'Blush Rose', hex: '#d46a92' },
  { id: 'gold', label: 'Imperial Gold', hex: '#c79a34' },
  { id: 'black', label: 'Obsidian Night', hex: '#1d1c24' },
  { id: 'dual-blades', label: 'Dual Blades', hex: '#2aa7d8', hex2: '#e85d99' },
];

export const TREE_TOPPER_OPTIONS: Array<{ id: TreeTopperId; label: string }> = [
  { id: 'crown', label: 'Crown' },
  { id: 'star', label: 'Star' },
  { id: 'angel', label: 'Angel' },
  { id: 'dual-blades', label: 'Dual Blades' },
  { id: 'heart', label: 'Heart' },
  { id: 'cake', label: 'Cake' },
];

export const TREE_LIGHT_OPTIONS: Array<{ id: TreeLightsId; label: string; colors: number[] }> = [
  { id: 'warm-gold', label: 'Warm Gold', colors: [0xffd27a, 0xfff0b8, 0xf59e0b] },
  { id: 'teal', label: 'Teal Glow', colors: [0x2dd4bf, 0x5eead4, 0x0ea5e9] },
  { id: 'purple', label: 'Royal Purple', colors: [0xa78bfa, 0xc084fc, 0x7c3aed] },
  { id: 'rainbow', label: 'Rainbow', colors: [0xf472b6, 0x38bdf8, 0xfacc15, 0x4ade80, 0xa78bfa] },
  { id: 'rose-gold', label: 'Rose Gold', colors: [0xf9a8d4, 0xfda4af, 0xfde68a] },
];

export const WRAPPING_OPTIONS: Array<{ id: GiftWrapping; label: string; boxHex: string; ribbonHex: string; cssBg: string }> = [
  { id: 'gold', label: 'Gold', boxHex: '#c89b32', ribbonHex: '#0f766e', cssBg: 'from-[#d9a93c] to-[#8c6415]' },
  { id: 'teal', label: 'Teal', boxHex: '#157f7a', ribbonHex: '#f5d061', cssBg: 'from-[#2dd4bf] to-[#115e59]' },
  { id: 'purple', label: 'Purple', boxHex: '#6d28d9', ribbonHex: '#f5d061', cssBg: 'from-[#8b5cf6] to-[#4c1d95]' },
  { id: 'parchment', label: 'Parchment', boxHex: '#e6d5b2', ribbonHex: '#9b1c24', cssBg: 'from-[#f3e5c5] to-[#c9b07e]' },
];

export const POEM_72_TEXT = `Poem 72

Two blades drawn across the winter glass,
One edged in cyan sky, one lit in rose,
Through velvet dark the quiet castle bells
Remember every vow the fountain knows.

No seal may break before the midnight chime,
No ink runs faster than the turning year;
Hold steady in the hush beneath the pines,
For what was written waits for you right here.

When December wakes the golden boughs,
Unfold the ribbon, let the lantern glow—
Every line a promise kept in light,
From Velumiratio, where the rivers go.`;

export const DEFAULT_EVENTS: SeasonalEventConfig[] = [
  {
    id: 'christmas-2026',
    type: 'christmas',
    skin: 'christmas',
    title: 'Gift Tree',
    unlockDate: '2026-12-25',
    visibility: 'public',
    active: true,
    overrideActive: false,
    unlockOverride: false,
    treeCode: 'VELU-XMAS-2026',
    updatedAt: new Date().toISOString(),
    updatedBy: 'system',
  },
  {
    id: 'birthday-2026',
    type: 'birthday',
    skin: 'birthday',
    title: 'Birthday Tree',
    unlockDate: '2026-12-24',
    visibility: 'admin-only',
    active: true,
    overrideActive: false,
    unlockOverride: false,
    treeCode: 'VELU-BDAY-2026',
    updatedAt: new Date().toISOString(),
    updatedBy: 'system',
  },
];

export const DEFAULT_TREES: Record<string, GiftTreeConfig> = {
  'VELU-XMAS-2026': {
    code: 'VELU-XMAS-2026',
    eventId: 'christmas-2026',
    type: 'christmas',
    name: 'Gift Tree',
    treeColor: 'green',
    topper: 'crown',
    lights: 'teal',
    giftCount: 2,
    updatedAt: new Date().toISOString(),
  },
  'VELU-BDAY-2026': {
    code: 'VELU-BDAY-2026',
    eventId: 'birthday-2026',
    type: 'birthday',
    name: 'Birthday Tree',
    treeColor: 'dual-blades',
    topper: 'cake',
    lights: 'rainbow',
    giftCount: 0,
    updatedAt: new Date().toISOString(),
  },
};

// Pre-loaded 2 Christmas 2026 gifts — strictly locked until 2026-12-25 00:00 local (or Admin unlockOverride)
export const PRELOADED_CHRISTMAS_GIFTS: GiftItem[] = [
  {
    id: 'pre-poem-72',
    treeCode: 'VELU-XMAS-2026',
    giftType: 'poem',
    senderName: 'Velumiratio',
    wrapping: 'gold',
    hint: 'Written by candlelight for winter.',
    senderToken: 'owner-preset',
    unlockDate: '2026-12-25',
    title: 'Poem 72',
    textContent: POEM_72_TEXT,
    opened: false,
    reported: false,
    createdAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'pre-dual-blades',
    treeCode: 'VELU-XMAS-2026',
    giftType: 'music',
    senderName: 'Velumiratio',
    wrapping: 'teal',
    hint: 'Blue & pink steel meeting in song.',
    senderToken: 'owner-preset',
    unlockDate: '2026-12-25',
    title: 'Dual Blades Track',
    textContent: 'Original synthesized ambient lute & chime composition crafted for Velumiratio Castle.',
    isPresetDualBlades: true,
    durationSec: 28,
    opened: false,
    reported: false,
    createdAt: '2026-12-01T00:01:00.000Z',
  },
];

export function isUnlockDateReached(unlockDate: string, unlockOverride = false): boolean {
  if (unlockOverride) return true;
  const parts = unlockDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return false;
  const targetLocal = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
  return Date.now() >= targetLocal.getTime();
}

export function getCountdownInfo(unlockDate: string): {
  days: number;
  hours: number;
  minutes: number;
  formattedDate: string;
  label: string;
} {
  const parts = unlockDate.split('-').map(Number);
  const target = new Date(parts[0] || 2026, (parts[1] || 12) - 1, parts[2] || 25, 0, 0, 0, 0);
  const formattedDate = target.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const diffMs = Math.max(0, target.getTime() - Date.now());
  const days = Math.floor(diffMs / 86_400_000);
  const hours = Math.floor((diffMs % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diffMs % 3_600_000) / 60_000);
  if (diffMs === 0) {
    return { days: 0, hours: 0, minutes: 0, formattedDate, label: `Unlocked on ${formattedDate}` };
  }
  return {
    days,
    hours,
    minutes,
    formattedDate,
    label: `Opens in ${days} day${days === 1 ? '' : 's'}, on ${formattedDate}`,
  };
}

export function isEventVisibleToUser(ev: SeasonalEventConfig, isAdmin: boolean): boolean {
  if (ev.visibility === 'parked') return false;
  if (ev.visibility === 'admin-only') return isAdmin;
  // Public event: visible if active or admin overrideActive
  return ev.active || ev.overrideActive;
}

export function isOutsideEventLit(ev: SeasonalEventConfig): boolean {
  if (ev.visibility === 'parked') return false;
  if (ev.overrideActive || ev.unlockOverride) return true;
  if (ev.visibility !== 'public' || !ev.active) return false;
  // Lights up when today matches unlockDate (or within 2 days celebration window Dec 24-25)
  const now = new Date();
  const [y, m, d] = ev.unlockDate.split('-').map(Number);
  if (now.getFullYear() === y && now.getMonth() + 1 === m && now.getDate() === d) return true;
  // Christmas public tree always softly glows during active season
  return ev.type === 'christmas' && ev.active;
}
