// Persistent Media Vault for the Admin Secret Drawer & linked Wall Memorial Portrait.
// Stores uploaded photo/video Blobs in IndexedDB (no 5MB localStorage limit, no auto-delete, no expiry).
// Static seeded photos point directly to /assets/aistudio/... and Alex and Umesh is always first by default.

export type DrawerMediaKind = 'photo' | 'video';

export interface DrawerMediaItem {
  id: string;
  name: string;
  kind: DrawerMediaKind;
  mime: string;
  /** Static public path for seeded photos (e.g. /assets/aistudio/...) */
  src?: string;
  /** True when binary media Blob is stored inside IndexedDB `blobs` store */
  hasBlob?: boolean;
  /** Optional captured thumbnail data URL (primarily for videos) */
  thumbDataUrl?: string;
  /** Video duration in seconds when available */
  durationSec?: number;
  /** File size in bytes when available */
  sizeBytes?: number;
  /** Stable display ordering (smaller comes first) */
  order: number;
  createdAt: number;
  isSeeded?: boolean;
}

export interface VaultSnapshot {
  items: DrawerMediaItem[];
  urls: Record<string, string>;
  selectedPortraitId: string;
}

const DB_NAME = 'velumiratio_drawer_media_vault_v1';
const DB_VERSION = 1;
const STORE_ITEMS = 'items';
const STORE_BLOBS = 'blobs';
const STORE_META = 'meta';

const META_SELECTED_PORTRAIT = 'selectedPortraitId';
const META_DELETED_SEEDED = 'deletedSeededIds';
const META_LEGACY_MIGRATED = 'legacyDrawerPhotosMigrated';

const LS_PORTRAIT_KEY = 'velumiratio_memorial_portrait_id_v1';
const LEGACY_DRAWER_LS_KEY = 'velumiratio_secret_drawer';
const VAULT_CHANGE_EVENT = 'velumiratio-drawer-vault-change';

export const DEFAULT_PORTRAIT_ID = 'seed-alex-and-umesh';

interface SeededPhotoDef {
  id: string;
  name: string;
  src: string;
  order: number;
}

// Alex and Umesh MUST be first (order 0) as the default memorial wall portrait.
export const SEEDED_MEMORIAL_PHOTOS: SeededPhotoDef[] = [
  {
    id: 'seed-alex-and-umesh',
    name: 'Alex and Umesh',
    src: '/assets/aistudio/Alex_and_Umesh_e87f526d.jpg',
    order: 0,
  },
  {
    id: 'seed-brubbas-4-eva',
    name: 'Brubbas 4 eva',
    src: '/assets/aistudio/Brubbas_4_eva_8de9b7d0.jpg',
    order: 1,
  },
  {
    id: 'seed-family-vibes-mummy',
    name: 'Family vibes with mummy',
    src: '/assets/aistudio/Family_vibes_with_mummy_069563b4.jpg',
    order: 2,
  },
  {
    id: 'seed-cigar-bros',
    name: 'Cigar Bros',
    src: '/assets/aistudio/Cigar_Bros_b86ecacb.jpg',
    order: 3,
  },
  {
    id: 'seed-cigar-bros-2',
    name: 'Cigar Bros 2',
    src: '/assets/aistudio/Cigar_Bros_2_8dc2bed0.jpg',
    order: 4,
  },
  {
    id: 'seed-me-and-nash-younger',
    name: 'Me and Nash Younger',
    src: '/assets/aistudio/Me_and_Nash_Younger_4823ecf0.jpg',
    order: 5,
  },
  {
    id: 'seed-dad-and-viresh',
    name: 'Dad and Viresh',
    src: '/assets/aistudio/Dad_and_viresh_95a741c8.jpg',
    order: 6,
  },
  {
    id: 'seed-le-papa',
    name: 'Le Papa',
    src: '/assets/aistudio/Le_Papa__299cbc2e.jpg',
    order: 7,
  },
  {
    id: 'seed-gaia-selene-1',
    name: 'Gaia and Selene 1',
    src: '/assets/aistudio/Gaia_and_Selene_1_b78d2a56.jpg',
    order: 8,
  },
  {
    id: 'seed-gaia-selene-2',
    name: 'Gaia and Selene 2',
    src: '/assets/aistudio/Gaia_and_Selene_2_62a50a0d.jpg',
    order: 9,
  },
  {
    id: 'seed-gaia-selene-3',
    name: 'Gaia and Selene 3',
    src: '/assets/aistudio/Gaia_and_Selene_3_8136776c.jpg',
    order: 10,
  },
  {
    id: 'seed-gaia-selene-4',
    name: 'Gaia and Selene 4',
    src: '/assets/aistudio/Gaia_and_Selene_4_d0ed4ef3.jpg',
    order: 11,
  },
];

// In-memory object URL cache + snapshot cache so repeated previews never re-read IndexedDB or leak memory.
const blobUrlCache = new Map<string, string>();
const listeners = new Set<() => void>();

let dbPromise: Promise<IDBDatabase | null> | null = null;
let seededEnsurePromise: Promise<void> | null = null;
let cachedSnapshot: VaultSnapshot | null = null;
let inflightSnapshotPromise: Promise<VaultSnapshot> | null = null;

function invalidateVaultCache() {
  cachedSnapshot = null;
}

function notifyVaultChange() {
  invalidateVaultCache();
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // Ignore listener errors
    }
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(VAULT_CHANGE_EVENT));
  }
}

export function subscribeVaultChanges(cb: () => void): () => void {
  listeners.add(cb);
  const onEvent = () => cb();
  if (typeof window !== 'undefined') {
    window.addEventListener(VAULT_CHANGE_EVENT, onEvent);
  }
  return () => {
    listeners.delete(cb);
    if (typeof window !== 'undefined') {
      window.removeEventListener(VAULT_CHANGE_EVENT, onEvent);
    }
  };
}

function openVaultDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_ITEMS)) {
          db.createObjectStore(STORE_ITEMS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_BLOBS)) {
          db.createObjectStore(STORE_BLOBS);
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });
  return dbPromise;
}

function idbGet<T>(storeName: string, key: IDBValidKey): Promise<T | undefined> {
  return openVaultDB().then((db) => {
    if (!db) return undefined;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = () => resolve(req.result as T | undefined);
        req.onerror = () => resolve(undefined);
      } catch {
        resolve(undefined);
      }
    });
  });
}

function idbGetAll<T>(storeName: string): Promise<T[]> {
  return openVaultDB().then((db) => {
    if (!db) return [];
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as T[]) : []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  });
}

function idbPut(storeName: string, value: unknown, key?: IDBValidKey): Promise<boolean> {
  return openVaultDB().then((db) => {
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        if (key !== undefined) {
          store.put(value, key);
        } else {
          store.put(value);
        }
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  });
}

function idbDelete(storeName: string, key: IDBValidKey): Promise<boolean> {
  return openVaultDB().then((db) => {
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  });
}

function fallbackSeededItems(): DrawerMediaItem[] {
  const baseTime = 1700000000000;
  return SEEDED_MEMORIAL_PHOTOS.map((p) => ({
    id: p.id,
    name: p.name,
    kind: 'photo',
    mime: 'image/jpeg',
    src: p.src,
    order: p.order,
    createdAt: baseTime + p.order * 1000,
    isSeeded: true,
  }));
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const parts = dataUrl.split(',');
    if (parts.length < 2) return null;
    const mimeMatch = parts[0].match(/data:([^;]+)/);
    const mime = mimeMatch?.[1] || 'image/jpeg';
    const binary = atob(parts[1]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

async function ensureSeededAndMigrated(): Promise<void> {
  if (seededEnsurePromise) return seededEnsurePromise;
  seededEnsurePromise = (async () => {
    const db = await openVaultDB();
    if (!db) return;

    const deletedSeeded =
      (await idbGet<string[]>(STORE_META, META_DELETED_SEEDED)) ?? [];
    const deletedSet = new Set(deletedSeeded);

    const existing = await idbGetAll<DrawerMediaItem>(STORE_ITEMS);
    const existingIds = new Set(existing.map((it) => it.id));

    const baseTime = 1700000000000;
    for (const seed of SEEDED_MEMORIAL_PHOTOS) {
      if (!existingIds.has(seed.id) && !deletedSet.has(seed.id)) {
        const item: DrawerMediaItem = {
          id: seed.id,
          name: seed.name,
          kind: 'photo',
          mime: 'image/jpeg',
          src: seed.src,
          order: seed.order,
          createdAt: baseTime + seed.order * 1000,
          isSeeded: true,
        };
        await idbPut(STORE_ITEMS, item);
      }
    }

    // One-time non-destructive migration of any old base64 drawer photos from localStorage
    const alreadyMigrated = await idbGet<boolean>(STORE_META, META_LEGACY_MIGRATED);
    if (!alreadyMigrated) {
      try {
        const raw = localStorage.getItem(LEGACY_DRAWER_LS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            photos?: Array<{ id?: number; label?: string; dataUrl?: string | null }>;
          };
          if (Array.isArray(parsed.photos)) {
            let nextOrder = 100;
            for (const p of parsed.photos) {
              if (!p?.dataUrl) continue;
              const blob = dataUrlToBlob(p.dataUrl);
              if (!blob) continue;
              const itemId = `legacy-photo-${p.id ?? nextOrder}`;
              if (existingIds.has(itemId)) continue;
              await idbPut(STORE_BLOBS, blob, itemId);
              await idbPut(STORE_ITEMS, {
                id: itemId,
                name: cleanDisplayName(p.label || `Drawer Photo ${p.id ?? ''}`),
                kind: 'photo',
                mime: blob.type || 'image/jpeg',
                hasBlob: true,
                sizeBytes: blob.size,
                order: nextOrder++,
                createdAt: Date.now(),
              } satisfies DrawerMediaItem);
            }
          }
        }
      } catch {
        // Ignore legacy migration parse issues
      }
      await idbPut(STORE_META, true, META_LEGACY_MIGRATED);
    }

    // Ensure a selected portrait ID exists, defaulting strictly to Alex and Umesh.
    const storedMetaId = await idbGet<string>(STORE_META, META_SELECTED_PORTRAIT);
    if (!storedMetaId) {
      let lsId: string | null = null;
      try {
        lsId = localStorage.getItem(LS_PORTRAIT_KEY);
      } catch {
        lsId = null;
      }
      const initialId = lsId || DEFAULT_PORTRAIT_ID;
      await idbPut(STORE_META, initialId, META_SELECTED_PORTRAIT);
      try {
        localStorage.setItem(LS_PORTRAIT_KEY, initialId);
      } catch {
        // Ignore storage quota issues
      }
    }
  })();

  return seededEnsurePromise;
}

export function cleanDisplayName(rawName: string): string {
  const withoutExt = rawName.replace(/\.[^.]+$/, '');
  const spaced = withoutExt.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return spaced || 'Untitled Memory';
}

export function detectMediaKind(file: File): DrawerMediaKind | null {
  const mime = (file.type || '').toLowerCase();
  const name = file.name.toLowerCase();
  if (mime.startsWith('video/') || /\.(mp4|m4v|mov|webm|ogg)$/i.test(name)) {
    return 'video';
  }
  if (mime.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(name)) {
    return 'photo';
  }
  return null;
}

export function formatVideoDuration(sec?: number): string {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return 'VIDEO';
  const total = Math.round(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function extractVideoMeta(
  file: File
): Promise<{ durationSec?: number; thumbDataUrl?: string }> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return {};
  return new Promise((resolve) => {
    const tempUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    let finished = false;

    const cleanup = (result: { durationSec?: number; thumbDataUrl?: string }) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      video.onloadedmetadata = null;
      video.onseeked = null;
      video.onerror = null;
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(tempUrl);
      resolve(result);
    };

    const timer = window.setTimeout(() => {
      cleanup({
        durationSec:
          Number.isFinite(video.duration) && video.duration > 0
            ? video.duration
            : undefined,
      });
    }, 4500);

    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    video.onerror = () => cleanup({});

    video.onloadedmetadata = () => {
      const dur =
        Number.isFinite(video.duration) && video.duration > 0
          ? video.duration
          : undefined;
      try {
        const targetTime = dur ? Math.min(0.8, Math.max(0.05, dur * 0.12)) : 0.1;
        video.currentTime = targetTime;
      } catch {
        cleanup({ durationSec: dur });
      }
    };

    video.onseeked = () => {
      const dur =
        Number.isFinite(video.duration) && video.duration > 0
          ? video.duration
          : undefined;
      try {
        const vw = video.videoWidth || 0;
        const vh = video.videoHeight || 0;
        if (vw > 0 && vh > 0) {
          const maxDim = 480;
          const scale = Math.min(1, maxDim / Math.max(vw, vh));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(vw * scale));
          canvas.height = Math.max(1, Math.round(vh * scale));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const thumbDataUrl = canvas.toDataURL('image/jpeg', 0.82);
            cleanup({ durationSec: dur, thumbDataUrl });
            return;
          }
        }
      } catch {
        // Fallback without thumbnail
      }
      cleanup({ durationSec: dur });
    };

    video.src = tempUrl;
  });
}

function sortItems(items: DrawerMediaItem[]): DrawerMediaItem[] {
  return [...items].sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return a.createdAt - b.createdAt;
  });
}

export function getSyncSelectedPortraitId(): string {
  try {
    return localStorage.getItem(LS_PORTRAIT_KEY) || DEFAULT_PORTRAIT_ID;
  } catch {
    return DEFAULT_PORTRAIT_ID;
  }
}

export function getEffectivePortraitItem(
  items: DrawerMediaItem[],
  selectedId: string
): DrawerMediaItem | null {
  if (!items.length) return null;
  const exact = items.find((i) => i.id === selectedId);
  if (exact) return exact;
  const alex = items.find((i) => i.id === DEFAULT_PORTRAIT_ID);
  if (alex) return alex;
  return items[0];
}

export async function resolveVaultItemUrl(item: DrawerMediaItem): Promise<string | null> {
  if (item.src) return item.src;
  const cached = blobUrlCache.get(item.id);
  if (cached) return cached;
  if (!item.hasBlob) return null;
  const blob = await idbGet<Blob>(STORE_BLOBS, item.id);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  blobUrlCache.set(item.id, url);
  return url;
}

export async function loadVaultSnapshot(forceRefresh = false): Promise<VaultSnapshot> {
  if (!forceRefresh && cachedSnapshot) {
    return cachedSnapshot;
  }
  if (!forceRefresh && inflightSnapshotPromise) {
    return inflightSnapshotPromise;
  }

  inflightSnapshotPromise = (async () => {
    await ensureSeededAndMigrated();
    const db = await openVaultDB();
    let items: DrawerMediaItem[];
    let selectedPortraitId = getSyncSelectedPortraitId();

    if (db) {
      items = sortItems(await idbGetAll<DrawerMediaItem>(STORE_ITEMS));
      const metaPortraitId = await idbGet<string>(STORE_META, META_SELECTED_PORTRAIT);
      if (metaPortraitId) {
        selectedPortraitId = metaPortraitId;
        try {
          localStorage.setItem(LS_PORTRAIT_KEY, metaPortraitId);
        } catch {
          // Ignore
        }
      }
    } else {
      items = fallbackSeededItems();
    }

    const effective = getEffectivePortraitItem(items, selectedPortraitId);
    if (effective && effective.id !== selectedPortraitId) {
      selectedPortraitId = effective.id;
    }

    const urls: Record<string, string> = {};
    await Promise.all(
      items.map(async (item) => {
        const resolved = await resolveVaultItemUrl(item);
        if (resolved) urls[item.id] = resolved;
      })
    );

    const snap: VaultSnapshot = {
      items,
      urls,
      selectedPortraitId,
    };
    cachedSnapshot = snap;
    return snap;
  })();

  try {
    return await inflightSnapshotPromise;
  } finally {
    inflightSnapshotPromise = null;
  }
}

export async function addFilesToVault(
  fileList: FileList | File[]
): Promise<{ added: DrawerMediaItem[]; skipped: number; failed: number }> {
  await ensureSeededAndMigrated();
  const files = Array.from(fileList);
  const existing = await idbGetAll<DrawerMediaItem>(STORE_ITEMS);
  let nextOrder =
    existing.reduce((max, it) => (it.order > max ? it.order : max), 11) + 1;

  const added: DrawerMediaItem[] = [];
  let skipped = 0;
  let failed = 0;

  for (const file of files) {
    const kind = detectMediaKind(file);
    if (!kind) {
      skipped += 1;
      continue;
    }

    try {
      const id = `vault-${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const mime =
        file.type || (kind === 'video' ? 'video/mp4' : 'image/jpeg');

      let durationSec: number | undefined;
      let thumbDataUrl: string | undefined;
      if (kind === 'video') {
        const meta = await extractVideoMeta(file);
        durationSec = meta.durationSec;
        thumbDataUrl = meta.thumbDataUrl;
      }

      const blobSaved = await idbPut(STORE_BLOBS, file, id);
      if (!blobSaved) {
        failed += 1;
        continue;
      }

      const item: DrawerMediaItem = {
        id,
        name: cleanDisplayName(file.name),
        kind,
        mime,
        hasBlob: true,
        thumbDataUrl,
        durationSec,
        sizeBytes: file.size,
        order: nextOrder++,
        createdAt: Date.now(),
      };

      const itemSaved = await idbPut(STORE_ITEMS, item);
      if (!itemSaved) {
        await idbDelete(STORE_BLOBS, id);
        failed += 1;
        continue;
      }

      const objUrl = URL.createObjectURL(file);
      blobUrlCache.set(id, objUrl);
      added.push(item);
    } catch {
      failed += 1;
    }
  }

  if (added.length > 0) {
    notifyVaultChange();
  }

  return { added, skipped, failed };
}

export async function renameVaultItem(id: string, nextName: string): Promise<boolean> {
  await ensureSeededAndMigrated();
  const trimmed = nextName.trim();
  if (!trimmed) return false;
  const item = await idbGet<DrawerMediaItem>(STORE_ITEMS, id);
  if (!item) return false;
  const ok = await idbPut(STORE_ITEMS, { ...item, name: trimmed });
  if (ok) notifyVaultChange();
  return ok;
}

export async function deleteVaultItem(id: string): Promise<boolean> {
  await ensureSeededAndMigrated();
  const item = await idbGet<DrawerMediaItem>(STORE_ITEMS, id);
  if (!item) return false;

  if (item.isSeeded) {
    const deleted =
      (await idbGet<string[]>(STORE_META, META_DELETED_SEEDED)) ?? [];
    if (!deleted.includes(id)) {
      await idbPut(STORE_META, [...deleted, id], META_DELETED_SEEDED);
    }
  }

  if (item.hasBlob) {
    await idbDelete(STORE_BLOBS, id);
  }

  const cachedUrl = blobUrlCache.get(id);
  if (cachedUrl) {
    URL.revokeObjectURL(cachedUrl);
    blobUrlCache.delete(id);
  }

  const ok = await idbDelete(STORE_ITEMS, id);

  // If the deleted item was the active portrait, fall back to Alex and Umesh or first remaining item.
  const currentPortrait = await idbGet<string>(STORE_META, META_SELECTED_PORTRAIT);
  if (currentPortrait === id) {
    const remaining = sortItems(await idbGetAll<DrawerMediaItem>(STORE_ITEMS));
    const fallback = getEffectivePortraitItem(remaining, DEFAULT_PORTRAIT_ID);
    const nextId = fallback?.id ?? '';
    await idbPut(STORE_META, nextId, META_SELECTED_PORTRAIT);
    try {
      if (nextId) localStorage.setItem(LS_PORTRAIT_KEY, nextId);
      else localStorage.removeItem(LS_PORTRAIT_KEY);
    } catch {
      // Ignore
    }
  }

  if (ok) notifyVaultChange();
  return ok;
}

export async function setSelectedPortraitId(id: string): Promise<void> {
  await ensureSeededAndMigrated();
  await idbPut(STORE_META, id, META_SELECTED_PORTRAIT);
  try {
    localStorage.setItem(LS_PORTRAIT_KEY, id);
  } catch {
    // Ignore
  }
  notifyVaultChange();
}

export async function togglePortraitRelative(delta: -1 | 1): Promise<DrawerMediaItem | null> {
  const snap = await loadVaultSnapshot();
  if (snap.items.length === 0) return null;
  const currentIdx = snap.items.findIndex((i) => i.id === snap.selectedPortraitId);
  const safeIdx = currentIdx >= 0 ? currentIdx : 0;
  const nextIdx = (safeIdx + delta + snap.items.length) % snap.items.length;
  const nextItem = snap.items[nextIdx];
  await setSelectedPortraitId(nextItem.id);
  return nextItem;
}

/**
 * Helper to draw an image onto a target canvas with aspect-preserving cover crop
 * so portrait wall textures never stretch faces.
 */
export function drawCoverCrop(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  destW: number,
  destH: number,
  focusY = 0.35
) {
  if (!srcW || !srcH) return;
  const srcRatio = srcW / srcH;
  const destRatio = destW / destH;
  let drawW = destW;
  let drawH = destH;
  let offsetX = 0;
  let offsetY = 0;

  if (srcRatio > destRatio) {
    // Wider than frame -> crop sides
    drawH = destH;
    drawW = destH * srcRatio;
    offsetX = (destW - drawW) / 2;
  } else {
    // Taller than frame -> bias slightly toward top for faces
    drawW = destW;
    drawH = destW / srcRatio;
    offsetY = (destH - drawH) * focusY;
  }

  ctx.drawImage(source, offsetX, offsetY, drawW, drawH);
}
