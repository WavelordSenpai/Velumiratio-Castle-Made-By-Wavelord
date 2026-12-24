// Persistent Per-Car Original Photos Vault (IndexedDB)
// Stores seeded original photos (e.g., Toothless plate-blurred photos) and Admin-uploaded per-car photos.
// Guest mode is strictly view-only. Uses IndexedDB Blob storage (works on iOS Safari, Android WebView & desktop).

import type { CarId } from './carUniversalAudio';

export interface CarPhotoRecord {
  id: string;
  carId: CarId;
  caption: string;
  angleLabel?: string;
  mime: string;
  src?: string;
  hasBlob?: boolean;
  order: number;
  createdAt: number;
  isSeeded?: boolean;
}

export interface CarPhotoDisplayItem extends CarPhotoRecord {
  url: string;
}

const DB_NAME = 'velumiratio_car_photos_vault_v1';
const DB_VERSION = 1;
const STORE_ITEMS = 'items';
const STORE_BLOBS = 'blobs';
const STORE_META = 'meta';
const META_DELETED_SEEDED = 'deletedSeededCarPhotoIds';
const CHANGE_EVENT = 'velumiratio-car-photos-change';

interface SeededCarPhotoDef {
  id: string;
  carId: CarId;
  caption: string;
  angleLabel: string;
  src: string;
  order: number;
}

// Toothless original user photos (Front & Rear real plates blurred/covered cleanly on disk).
// Order: Front angle, Side angle, Rear angle — exact caption "Toothless - Original".
const SEEDED_CAR_PHOTOS: SeededCarPhotoDef[] = [
  {
    id: 'seed-toothless-front',
    carId: 'toothless',
    caption: 'Toothless - Original',
    angleLabel: 'Front Angle',
    src: '/assets/cars/toothless-front.jpg',
    order: 0,
  },
  {
    id: 'seed-toothless-side',
    carId: 'toothless',
    caption: 'Toothless - Original',
    angleLabel: 'Side Angle',
    src: '/assets/cars/toothless-side.jpg',
    order: 1,
  },
  {
    id: 'seed-toothless-rear',
    carId: 'toothless',
    caption: 'Toothless - Original',
    angleLabel: 'Rear Angle',
    src: '/assets/cars/toothless-rear.jpg',
    order: 2,
  },
];

const blobUrlCache = new Map<string, string>();
const listeners = new Set<() => void>();
let dbPromise: Promise<IDBDatabase | null> | null = null;
let seededPromise: Promise<void> | null = null;
let cachedPhotos: CarPhotoDisplayItem[] | null = null;

function notifyChange() {
  cachedPhotos = null;
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // Ignore listener errors
    }
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
  }
}

export function subscribeCarPhotosChanges(cb: () => void): () => void {
  listeners.add(cb);
  const onEvt = () => cb();
  if (typeof window !== 'undefined') {
    window.addEventListener(CHANGE_EVENT, onEvt);
  }
  return () => {
    listeners.delete(cb);
    if (typeof window !== 'undefined') {
      window.removeEventListener(CHANGE_EVENT, onEvt);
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
      } catch {
        resolve(false);
      }
    });
  });
}

async function ensureSeeded(): Promise<void> {
  if (seededPromise) return seededPromise;
  seededPromise = (async () => {
    const db = await openVaultDB();
    if (!db) return;
    const deletedSeeded = (await idbGet<string[]>(STORE_META, META_DELETED_SEEDED)) ?? [];
    const existing = await idbGetAll<CarPhotoRecord>(STORE_ITEMS);
    const existingIds = new Set(existing.map((i) => i.id));
    for (const def of SEEDED_CAR_PHOTOS) {
      if (deletedSeeded.includes(def.id)) continue;
      if (!existingIds.has(def.id)) {
        await idbPut(STORE_ITEMS, {
          id: def.id,
          carId: def.carId,
          caption: def.caption,
          angleLabel: def.angleLabel,
          mime: 'image/jpeg',
          src: def.src,
          order: def.order,
          createdAt: 1700000000000 + def.order,
          isSeeded: true,
        } satisfies CarPhotoRecord);
      }
    }
  })();
  return seededPromise;
}

export async function getPhotosForCar(carId: CarId): Promise<CarPhotoDisplayItem[]> {
  await ensureSeeded();

  if (!cachedPhotos) {
    const db = await openVaultDB();
    let records: CarPhotoRecord[] = [];
    if (!db) {
      records = SEEDED_CAR_PHOTOS.map((d) => ({
        ...d,
        mime: 'image/jpeg',
        createdAt: 1700000000000 + d.order,
        isSeeded: true,
      }));
    } else {
      records = await idbGetAll<CarPhotoRecord>(STORE_ITEMS);
    }

    records.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);

    const displayItems: CarPhotoDisplayItem[] = [];
    for (const rec of records) {
      let url = rec.src || '';
      if (!url && rec.hasBlob) {
        const cachedUrl = blobUrlCache.get(rec.id);
        if (cachedUrl) {
          url = cachedUrl;
        } else {
          const blob = await idbGet<Blob>(STORE_BLOBS, rec.id);
          if (blob) {
            url = URL.createObjectURL(blob);
            blobUrlCache.set(rec.id, url);
          }
        }
      }
      if (url) {
        displayItems.push({ ...rec, url });
      }
    }
    cachedPhotos = displayItems;
  }

  return cachedPhotos.filter((item) => item.carId === carId);
}

export async function addPhotosForCar(
  carId: CarId,
  files: FileList | File[],
  captionOverride?: string
): Promise<CarPhotoDisplayItem[]> {
  await ensureSeeded();
  const list = Array.from(files).filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|heic|heif|gif)$/i.test(f.name));
  if (list.length === 0) return [];

  const existing = await idbGetAll<CarPhotoRecord>(STORE_ITEMS);
  let nextOrder = existing.reduce((max, r) => Math.max(max, r.order), 10) + 1;

  const added: CarPhotoDisplayItem[] = [];
  for (const file of list) {
    const id = `car-photo-${carId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    const caption =
      captionOverride?.trim() ||
      cleanName ||
      `${carId === 'miata' ? 'Miata' : carId === 'mclaren' ? 'McLaren' : 'Toothless'} - Original`;

    const record: CarPhotoRecord = {
      id,
      carId,
      caption,
      angleLabel: 'Uploaded Original',
      mime: file.type || 'image/jpeg',
      hasBlob: true,
      order: nextOrder++,
      createdAt: Date.now(),
      isSeeded: false,
    };

    const blobSaved = await idbPut(STORE_BLOBS, file, id);
    const metaSaved = await idbPut(STORE_ITEMS, record);
    if (blobSaved && metaSaved) {
      const url = URL.createObjectURL(file);
      blobUrlCache.set(id, url);
      added.push({ ...record, url });
    }
  }

  notifyChange();
  return added;
}

export async function deletePhotoForCar(photoId: string): Promise<void> {
  await ensureSeeded();
  const existing = await idbGet<CarPhotoRecord>(STORE_ITEMS, photoId);
  if (existing?.isSeeded) {
    const deleted = (await idbGet<string[]>(STORE_META, META_DELETED_SEEDED)) ?? [];
    if (!deleted.includes(photoId)) {
      await idbPut(STORE_META, [...deleted, photoId], META_DELETED_SEEDED);
    }
  }
  await idbDelete(STORE_ITEMS, photoId);
  await idbDelete(STORE_BLOBS, photoId);

  const cachedUrl = blobUrlCache.get(photoId);
  if (cachedUrl) {
    URL.revokeObjectURL(cachedUrl);
    blobUrlCache.delete(photoId);
  }
  notifyChange();
}
