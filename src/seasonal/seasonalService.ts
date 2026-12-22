import {
  collection,
  deleteDoc,
  doc,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import { OperationType, auth, db, handleFirestoreError } from '../firebase/client';
import {
  DEFAULT_EVENTS,
  DEFAULT_TREES,
  PRELOADED_CHRISTMAS_GIFTS,
  SEASON_SKINS,
  type EventVisibility,
  type GiftItem,
  type GiftTreeConfig,
  type SeasonType,
  type SeasonalAuditLog,
  type SeasonalEventConfig,
} from './seasonalTypes';

const LS_EVENTS = 'velumiratio_seasonal_events_v1';
const LS_TREES = 'velumiratio_gift_trees_v1';
const LS_GIFTS = 'velumiratio_gifts_v1';
const LS_LOGS = 'velumiratio_seasonal_logs_v1';
const LS_SENDER_TOKEN = 'velumiratio_gift_sender_token_v1';

export function getSenderToken(): string {
  try {
    let tok = localStorage.getItem(LS_SENDER_TOKEN);
    if (!tok) {
      tok = `s-${Math.random().toString(36).slice(2, 12)}-${Date.now().toString(36)}`;
      localStorage.setItem(LS_SENDER_TOKEN, tok);
    }
    return tok;
  } catch {
    return 's-ephemeral';
  }
}

export function loadSeasonalEvents(): SeasonalEventConfig[] {
  try {
    const raw = localStorage.getItem(LS_EVENTS);
    if (raw) {
      const parsed = JSON.parse(raw) as SeasonalEventConfig[];
      // Enforce strictly 2 supported season types only
      const filtered = parsed.filter((e) => e.type === 'christmas' || e.type === 'birthday');
      if (filtered.length > 0) return filtered;
    }
  } catch {
    // Fallback below
  }
  saveSeasonalEvents(DEFAULT_EVENTS);
  return DEFAULT_EVENTS.map((e) => ({ ...e }));
}

export function saveSeasonalEvents(events: SeasonalEventConfig[]): void {
  try {
    localStorage.setItem(LS_EVENTS, JSON.stringify(events));
  } catch {
    // Ignore storage limits
  }
}

export function loadGiftTrees(): Record<string, GiftTreeConfig> {
  try {
    const raw = localStorage.getItem(LS_TREES);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, GiftTreeConfig>;
      if (Object.keys(parsed).length > 0) return parsed;
    }
  } catch {
    // Fallback below
  }
  saveGiftTrees(DEFAULT_TREES);
  return { ...DEFAULT_TREES };
}

export function saveGiftTrees(trees: Record<string, GiftTreeConfig>): void {
  try {
    localStorage.setItem(LS_TREES, JSON.stringify(trees));
  } catch {
    // Ignore storage limits
  }
}

export function loadAllGifts(): GiftItem[] {
  try {
    const raw = localStorage.getItem(LS_GIFTS);
    if (raw) {
      const parsed = JSON.parse(raw) as GiftItem[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback below
  }
  saveAllGifts(PRELOADED_CHRISTMAS_GIFTS);
  return PRELOADED_CHRISTMAS_GIFTS.map((g) => ({ ...g }));
}

export function saveAllGifts(gifts: GiftItem[]): void {
  try {
    localStorage.setItem(LS_GIFTS, JSON.stringify(gifts));
  } catch {
    // Ignore storage quota errors for large client previews
  }
}

export function loadSeasonalLogs(): SeasonalAuditLog[] {
  try {
    const raw = localStorage.getItem(LS_LOGS);
    if (raw) return JSON.parse(raw) as SeasonalAuditLog[];
  } catch {
    // Ignore
  }
  return [];
}

export function appendSeasonalLog(action: string, detail: string): SeasonalAuditLog[] {
  const who = auth.currentUser?.uid || 'admin-session';
  const entry: SeasonalAuditLog = {
    id: `sl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    who,
    when: new Date().toLocaleString(),
    action,
    detail,
  };
  const next = [entry, ...loadSeasonalLogs()].slice(0, 80);
  try {
    localStorage.setItem(LS_LOGS, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

// Best-effort Firebase Storage upload with safe local fallback
export async function uploadGiftMedia(
  treeCode: string,
  giftId: string,
  file: File
): Promise<{ url: string; mime: string }> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'media';
  if (/\.(exe|js|mjs|sh|bat|php|html|svg)$/i.test(safeName)) {
    throw new Error('Unsupported file type.');
  }
  const maxBytes = file.type.startsWith('video/')
    ? 25 * 1024 * 1024
    : file.type.startsWith('image/')
      ? 5 * 1024 * 1024
      : 15 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`File exceeds limit (${Math.round(maxBytes / (1024 * 1024))} MB max).`);
  }

  // Try Firebase Storage when configured
  try {
    const storage = getStorage();
    const path = `gift_trees/${treeCode}/gifts/${giftId}/${safeName}`;
    const storageRef = ref(storage, path);
    await uploadBytes(storageRef, file, { contentType: file.type });
    const url = await getDownloadURL(storageRef);
    return { url, mime: file.type };
  } catch {
    // Local preview fallback (DataURL for images/small audio, ObjectURL for video)
    if (file.type.startsWith('video/')) {
      return { url: URL.createObjectURL(file), mime: file.type };
    }
    const url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read file.'));
      reader.readAsDataURL(file);
    });
    return { url, mime: file.type };
  }
}

export function generateTreeCode(type: SeasonType): string {
  const prefix = type === 'birthday' ? 'VELU-BDAY' : 'VELU-XMAS';
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${rand}`;
}

export async function syncEventToFirestore(ev: SeasonalEventConfig): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await setDoc(doc(db, 'seasonalEvents', ev.id), {
      id: ev.id,
      type: ev.type,
      skin: ev.skin,
      title: ev.title.slice(0, 60),
      unlockDate: ev.unlockDate,
      visibility: ev.visibility,
      active: ev.active,
      overrideActive: ev.overrideActive,
      unlockOverride: ev.unlockOverride,
      treeId: ev.treeCode,
      updatedAt: new Date(),
      updatedBy: auth.currentUser.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `seasonalEvents/${ev.id}`);
  }
}

export async function updateEventVisibility(
  events: SeasonalEventConfig[],
  eventId: string,
  nextVis: EventVisibility
): Promise<SeasonalEventConfig[]> {
  const prev = events.find((e) => e.id === eventId);
  const next = events.map((e) =>
    e.id === eventId
      ? {
          ...e,
          visibility: nextVis,
          active: nextVis !== 'parked',
          updatedAt: new Date().toISOString(),
          updatedBy: auth.currentUser?.uid || 'admin-session',
        }
      : e
  );
  saveSeasonalEvents(next);
  if (prev) {
    appendSeasonalLog(
      'Visibility Change',
      `${prev.title}: ${prev.visibility} -> ${nextVis}`
    );
  }
  const updated = next.find((e) => e.id === eventId);
  if (updated) syncEventToFirestore(updated).catch(() => {});
  return next;
}

export async function toggleEventFlag(
  events: SeasonalEventConfig[],
  eventId: string,
  field: 'overrideActive' | 'unlockOverride'
): Promise<SeasonalEventConfig[]> {
  const prev = events.find((e) => e.id === eventId);
  const next = events.map((e) =>
    e.id === eventId
      ? {
          ...e,
          [field]: !e[field],
          updatedAt: new Date().toISOString(),
          updatedBy: auth.currentUser?.uid || 'admin-session',
        }
      : e
  );
  saveSeasonalEvents(next);
  if (prev) {
    appendSeasonalLog(
      field === 'overrideActive' ? 'Activate Anytime' : 'Unlock Gifts Override',
      `${prev.title}: ${String(prev[field])} -> ${String(!prev[field])}`
    );
  }
  const updated = next.find((e) => e.id === eventId);
  if (updated) syncEventToFirestore(updated).catch(() => {});
  return next;
}

export function cloneSeasonalEvent(
  events: SeasonalEventConfig[],
  trees: Record<string, GiftTreeConfig>,
  sourceId: string,
  overrides: { type: SeasonType; title: string; unlockDate: string }
): { events: SeasonalEventConfig[]; trees: Record<string, GiftTreeConfig>; created: SeasonalEventConfig } {
  const srcEv = events.find((e) => e.id === sourceId) || events[0];
  const srcTree = trees[srcEv.treeCode] || DEFAULT_TREES['VELU-XMAS-2026'];
  const skin = SEASON_SKINS[overrides.type];
  const newCode = generateTreeCode(overrides.type);
  const newId = `${overrides.type}-${Date.now().toString(36)}`;

  const createdTree: GiftTreeConfig = {
    code: newCode,
    eventId: newId,
    type: overrides.type,
    name: overrides.title.trim().slice(0, 60) || skin.defaultTitle,
    treeColor: srcTree.treeColor,
    topper: overrides.type === srcEv.type ? srcTree.topper : skin.defaultTopper,
    lights: overrides.type === srcEv.type ? srcTree.lights : skin.defaultLights,
    giftCount: 0, // Clone copies tree structure + settings, NOT old gifts
    updatedAt: new Date().toISOString(),
  };

  const created: SeasonalEventConfig = {
    id: newId,
    type: overrides.type,
    skin: overrides.type,
    title: createdTree.name,
    unlockDate: overrides.unlockDate || skin.defaultUnlockDate,
    visibility: overrides.type === 'birthday' ? 'admin-only' : 'parked',
    active: false,
    overrideActive: false,
    unlockOverride: false,
    treeCode: newCode,
    clonedFrom: srcEv.id,
    updatedAt: new Date().toISOString(),
    updatedBy: auth.currentUser?.uid || 'admin-session',
  };

  const nextEvents = [...events, created];
  const nextTrees = { ...trees, [newCode]: createdTree };
  saveSeasonalEvents(nextEvents);
  saveGiftTrees(nextTrees);
  appendSeasonalLog('Clone Event', `${srcEv.title} -> ${created.title} (${created.unlockDate}, 0 gifts copied)`);
  return { events: nextEvents, trees: nextTrees, created };
}

export async function addGiftToTree(
  gifts: GiftItem[],
  trees: Record<string, GiftTreeConfig>,
  gift: Omit<GiftItem, 'id' | 'senderToken' | 'opened' | 'reported' | 'createdAt'>
): Promise<{ gifts: GiftItem[]; trees: Record<string, GiftTreeConfig>; created: GiftItem }> {
  const id = `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const created: GiftItem = {
    ...gift,
    id,
    senderToken: getSenderToken(),
    opened: false,
    reported: false,
    createdAt: new Date().toISOString(),
  };
  const nextGifts = [...gifts, created];
  const tree = trees[gift.treeCode];
  const nextTrees = tree
    ? {
        ...trees,
        [gift.treeCode]: {
          ...tree,
          giftCount: nextGifts.filter((g) => g.treeCode === gift.treeCode).length,
          updatedAt: new Date().toISOString(),
        },
      }
    : trees;
  saveAllGifts(nextGifts);
  saveGiftTrees(nextTrees);

  if (auth.currentUser) {
    try {
      await setDoc(doc(db, 'gifts', id), {
        treeCode: created.treeCode,
        giftType: created.giftType,
        senderName: created.senderName.slice(0, 40),
        wrapping: created.wrapping,
        hint: (created.hint || '').slice(0, 80),
        senderToken: auth.currentUser.uid,
        unlockDate: created.unlockDate,
        title: (created.title || '').slice(0, 80),
        textContent: (created.textContent || '').slice(0, 4000),
        mediaUrl: created.mediaUrl && !created.mediaUrl.startsWith('data:') && !created.mediaUrl.startsWith('blob:')
          ? created.mediaUrl.slice(0, 1000)
          : '',
        penId: (created.penId || '').slice(0, 80),
        durationSec: Math.min(60, Math.max(0, created.durationSec || 0)),
        opened: false,
        reported: false,
        createdAt: new Date(),
      });
    } catch {
      // Keeps local persistence cleanly in preview/offline mode
    }
  }
  return { gifts: nextGifts, trees: nextTrees, created };
}

export async function removeGiftFromTree(
  gifts: GiftItem[],
  trees: Record<string, GiftTreeConfig>,
  giftId: string,
  reason: string
): Promise<{ gifts: GiftItem[]; trees: Record<string, GiftTreeConfig> }> {
  const target = gifts.find((g) => g.id === giftId);
  const nextGifts = gifts.filter((g) => g.id !== giftId);
  const nextTrees = { ...trees };
  if (target && nextTrees[target.treeCode]) {
    nextTrees[target.treeCode] = {
      ...nextTrees[target.treeCode],
      giftCount: nextGifts.filter((g) => g.treeCode === target.treeCode).length,
      updatedAt: new Date().toISOString(),
    };
  }
  saveAllGifts(nextGifts);
  saveGiftTrees(nextTrees);
  if (target) {
    appendSeasonalLog('Delete Gift', `${target.title || target.giftType} (${reason})`);
  }
  if (auth.currentUser) {
    deleteDoc(doc(db, 'gifts', giftId)).catch(() => {});
  }
  return { gifts: nextGifts, trees: nextTrees };
}

export async function markGiftFlag(
  gifts: GiftItem[],
  giftId: string,
  patch: Partial<Pick<GiftItem, 'opened' | 'reported'>>
): Promise<GiftItem[]> {
  const next = gifts.map((g) => (g.id === giftId ? { ...g, ...patch } : g));
  saveAllGifts(next);
  if (auth.currentUser) {
    updateDoc(doc(db, 'gifts', giftId), patch).catch(() => {});
  }
  if (patch.reported) {
    const t = gifts.find((g) => g.id === giftId);
    appendSeasonalLog('Report Gift', `${t?.title || giftId} flagged for review`);
  }
  return next;
}

export function getTreeShareUrl(code: string): string {
  try {
    const origin = window.location.origin;
    return `${origin}/tree/${code}`;
  } catch {
    return `https://velumiratio.app/tree/${code}`;
  }
}

export function readTreeCodeFromLocation(): string | null {
  try {
    const pathMatch = window.location.pathname.match(/\/tree\/([a-zA-Z0-9_-]{4,48})/);
    if (pathMatch) return pathMatch[1];
    const q = new URLSearchParams(window.location.search).get('tree');
    if (q && /^[a-zA-Z0-9_-]{4,48}$/.test(q)) return q;
  } catch {
    // Ignore
  }
  return null;
}

export { collection };
