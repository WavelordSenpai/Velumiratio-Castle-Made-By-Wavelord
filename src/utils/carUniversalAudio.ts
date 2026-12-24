// Shared Universal Car Music + Lights Engine
// ONE single audio/playlist/lights controller shared by EVERY car:
// Miata MX-5 (Red + Purple), McLaren 720S, and all future cars.
//
// Strictly ZERO classical music and ZERO default/stock synth tracks.
// Uses ONLY the user's uploaded MP3 files with their ORIGINAL filenames intact
// (never renamed on disk, never renamed to song-1.mp3).
// If an MP3 contains ID3 tags (TIT2/TPE1 or ID3v1), those are preferred for display;
// otherwise the display title is derived from the cleaned original filename.

export type CarId = 'miata' | 'mclaren' | 'toothless';

export interface CarMusicTrack {
  id: string;
  filename: string; // Original filename on disk (never renamed)
  title: string; // ID3 title if present, else cleaned filename
  artist: string; // ID3 artist if present, else original filename label
  kind: 'mp3';
  src: string;
}

// User's 8 uploaded MP3s — original filenames preserved verbatim on disk and in URLs.
// Strictly excludes any classical or stock MP3s.
const USER_UPLOADED_MP3_FILES: readonly string[] = [
  'Axwell___Ingrosso_More_Than_You_Know_Lyrics_49cd2702.mp3',
  'DEVILISH_TRIO_As_Light_Fades_Skeler_Remix_08bc0bbf.mp3',
  'Drake_My_Love_Remix_feat.Majid_Jordan_ae73f2c1.mp3',
  'Feed_the_wolf_2de08865.mp3',
  'Flying_nimbus_f45c40e8.mp3',
  'LXST_CXNTURY_ODIUM_ft.Kingpin_Skinny_Pimp_20c1c424.mp3',
  'Mr.Kitty_After_Dark_6e03a6ea.mp3',
  'Phonique_Feel_What_You_Want_Korolova_Remix_Official_Music_Video_67a81933.mp3',
];

// Intentionally empty static export — user MP3s are loaded strictly from USER_UPLOADED_MP3_FILES
// (plus optional /assets/music/manifest.json) with zero classical or stock fallback.
export const UNIVERSAL_CAR_PLAYLIST: CarMusicTrack[] = [];

const CAR_MUSIC_STORAGE_KEY = 'velumiratio_car_music_last_v1';
const ID3_RANGE_BYTES = 65536;

export interface UniversalCarMechState {
  paintId: string;
  headlightsOn: boolean;
  underglowOn: boolean;
  underglowBrightness: number;
  leftDoorOpen: boolean;
  rightDoorOpen: boolean;
  roofOpen: boolean; // convertible soft-top: true = folded down, false = up & latched
  bonnetOpen: boolean;
  bootOpen: boolean;
  talkPulseId: number;
}

export interface UniversalCarSnapshot {
  activeCarId: CarId;
  tracks: CarMusicTrack[];
  currentTrackId: string | null;
  currentTrack: CarMusicTrack | null;
  isScanning: boolean;
  hasScanned: boolean;
  isPlaying: boolean;
  volume: number;
  musicReactive: boolean;
  audioError: string | null;
  cars: Record<CarId, UniversalCarMechState>;
}

export const CAR_LABELS: Record<CarId, string> = {
  miata: 'Mazda Miata MX-5 ND',
  mclaren: 'McLaren 720S',
  toothless: 'Toothless — Mazda 6',
};

const DEFAULT_CAR_STATES: Record<CarId, UniversalCarMechState> = {
  miata: {
    paintId: 'soul-red',
    headlightsOn: false,
    underglowOn: true,
    underglowBrightness: 0.65,
    leftDoorOpen: false,
    rightDoorOpen: false,
    roofOpen: false,
    bonnetOpen: false,
    bootOpen: false,
    talkPulseId: 0,
  },
  mclaren: {
    paintId: 'teal',
    headlightsOn: false,
    underglowOn: true,
    underglowBrightness: 0.72,
    leftDoorOpen: false,
    rightDoorOpen: false,
    roofOpen: true,
    bonnetOpen: false,
    bootOpen: false,
    talkPulseId: 0,
  },
  toothless: {
    paintId: 'gloss-black',
    headlightsOn: false,
    underglowOn: false,
    underglowBrightness: 0.6,
    leftDoorOpen: false,
    rightDoorOpen: false,
    roofOpen: false,
    bonnetOpen: false,
    bootOpen: false,
    talkPulseId: 0,
  },
};

function loadSavedCarMusicPrefs(): { lastTrackId: string | null; volume: number } {
  try {
    if (typeof window === 'undefined') return { lastTrackId: null, volume: 0.8 };
    const raw = window.localStorage.getItem(CAR_MUSIC_STORAGE_KEY);
    if (!raw) return { lastTrackId: null, volume: 0.8 };
    const parsed = JSON.parse(raw) as { lastTrackId?: unknown; volume?: unknown };
    return {
      lastTrackId: typeof parsed.lastTrackId === 'string' ? parsed.lastTrackId : null,
      volume:
        typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
          ? Math.max(0, Math.min(1, parsed.volume))
          : 0.8,
    };
  } catch {
    return { lastTrackId: null, volume: 0.8 };
  }
}

function saveCarMusicPrefs(lastTrackId: string | null, volume: number) {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(
      CAR_MUSIC_STORAGE_KEY,
      JSON.stringify({ lastTrackId, volume: Math.max(0, Math.min(1, volume)) })
    );
  } catch {
    // Ignore storage quota errors
  }
}

function isValidAudioResponse(res: Response): boolean {
  if (!res.ok) return false;
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('text/html') || ct.includes('application/json') || ct.includes('text/plain')) {
    return false;
  }
  return true;
}

function extractFilename(fileOrUrl: string): string {
  const clean = fileOrUrl.split('?')[0].split('/').pop() || fileOrUrl;
  try {
    return decodeURIComponent(clean);
  } catch {
    return clean;
  }
}

/**
 * Formats a display title from an original MP3 filename without renaming the file on disk.
 * Strips .mp3 extension, strips trailing 8-hex upload suffix for display only,
 * replaces `_` and `-` with spaces while preserving `artist - title` structure if present.
 */
export function cleanTrackTitleFromFilename(fileOrUrl: string): string {
  const filename = extractFilename(fileOrUrl);
  let base = filename.replace(/\.mp3$/i, '');
  // Strip AI Studio's appended _<8-hex> suffix in the display title only
  base = base.replace(/_[0-9a-f]{8}$/i, '');
  // Preserve "artist - title" separator if present
  const sentinel = ' \u0000 ';
  base = base.replace(/\s+-\s+/g, sentinel);
  base = base.replace(/[_-]+/g, ' ');
  base = base.replace(/\s+/g, ' ').trim();
  base = base.replace(new RegExp(`\\s*\\u0000\\s*`, 'g'), ' - ').trim();
  return base || filename;
}

function decodeId3Text(bytes: Uint8Array, encoding: number): string {
  if (bytes.length === 0) return '';
  try {
    if (encoding === 0) {
      // ISO-8859-1 / Latin-1
      return new TextDecoder('iso-8859-1').decode(bytes).replace(/\0+$/g, '').trim();
    }
    if (encoding === 1) {
      // UTF-16 with BOM
      if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        return new TextDecoder('utf-16le').decode(bytes.subarray(2)).replace(/\0+$/g, '').trim();
      }
      if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
        return new TextDecoder('utf-16be').decode(bytes.subarray(2)).replace(/\0+$/g, '').trim();
      }
      return new TextDecoder('utf-16le').decode(bytes).replace(/\0+$/g, '').trim();
    }
    if (encoding === 2) {
      // UTF-16BE without BOM
      return new TextDecoder('utf-16be').decode(bytes).replace(/\0+$/g, '').trim();
    }
    if (encoding === 3) {
      // UTF-8
      return new TextDecoder('utf-8').decode(bytes).replace(/\0+$/g, '').trim();
    }
  } catch {
    // Fallback below
  }
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    const ch = bytes[i];
    if (ch === 0) break;
    out += String.fromCharCode(ch);
  }
  return out.trim();
}

function parseId3v2Frames(buf: Uint8Array): { title: string; artist: string } {
  let title = '';
  let artist = '';
  if (buf.length < 10) return { title, artist };
  // "ID3" magic
  if (buf[0] !== 0x49 || buf[1] !== 0x44 || buf[2] !== 0x33) {
    return { title, artist };
  }
  const majorVer = buf[3];
  if (majorVer !== 3 && majorVer !== 4) {
    return { title, artist };
  }
  const flags = buf[5];
  const tagSize =
    ((buf[6] & 0x7f) << 21) |
    ((buf[7] & 0x7f) << 14) |
    ((buf[8] & 0x7f) << 7) |
    (buf[9] & 0x7f);

  let offset = 10;
  // Skip extended header if present
  if ((flags & 0x40) !== 0 && offset + 4 <= buf.length) {
    const extSize =
      majorVer === 4
        ? ((buf[offset] & 0x7f) << 21) |
          ((buf[offset + 1] & 0x7f) << 14) |
          ((buf[offset + 2] & 0x7f) << 7) |
          (buf[offset + 3] & 0x7f)
        : (buf[offset] << 24) |
          (buf[offset + 1] << 16) |
          (buf[offset + 2] << 8) |
          buf[offset + 3];
    offset += majorVer === 4 ? extSize : extSize + 4;
  }

  const limit = Math.min(buf.length, 10 + tagSize);
  while (offset + 10 <= limit) {
    const b0 = buf[offset];
    if (b0 === 0) break; // Padding
    const frameId = String.fromCharCode(
      buf[offset],
      buf[offset + 1],
      buf[offset + 2],
      buf[offset + 3]
    );
    if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

    const frameSize =
      majorVer === 4
        ? ((buf[offset + 4] & 0x7f) << 21) |
          ((buf[offset + 5] & 0x7f) << 14) |
          ((buf[offset + 6] & 0x7f) << 7) |
          (buf[offset + 7] & 0x7f)
        : ((buf[offset + 4] << 24) >>> 0) +
          (buf[offset + 5] << 16) +
          (buf[offset + 6] << 8) +
          buf[offset + 7];

    if (frameSize <= 0) break;
    const dataStart = offset + 10;
    const dataEnd = dataStart + frameSize;
    if (dataEnd > buf.length) break;

    if (frameId === 'TIT2' && !title) {
      title = decodeId3Text(buf.subarray(dataStart + 1, dataEnd), buf[dataStart]);
    } else if (frameId === 'TPE1' && !artist) {
      artist = decodeId3Text(buf.subarray(dataStart + 1, dataEnd), buf[dataStart]);
    }

    if (title && artist) break;
    offset = dataEnd;
  }

  return { title, artist };
}

function parseId3v1Tail(buf: Uint8Array): { title: string; artist: string } {
  if (buf.length < 128) return { title: '', artist: '' };
  const tail = buf.subarray(buf.length - 128);
  // "TAG"
  if (tail[0] !== 0x54 || tail[1] !== 0x41 || tail[2] !== 0x47) {
    return { title: '', artist: '' };
  }
  const title = decodeId3Text(tail.subarray(3, 33), 0);
  const artist = decodeId3Text(tail.subarray(33, 63), 0);
  return { title, artist };
}

/**
 * Reads ID3v2 (TIT2/TPE1) metadata via a lightweight byte-range request (64KB),
 * falling back to ID3v1 tail if needed. Never modifies files on disk.
 */
async function readId3Meta(url: string): Promise<{ title: string; artist: string } | null> {
  try {
    const res = await fetch(url, {
      headers: { Range: `bytes=0-${ID3_RANGE_BYTES - 1}` },
    });
    if (!isValidAudioResponse(res)) return null;
    const ab = await res.arrayBuffer();
    const head = new Uint8Array(ab);
    const v2 = parseId3v2Frames(head);
    if (v2.title || v2.artist) {
      return v2;
    }
    // Check ID3v1 tail if server supports suffix byte ranges
    try {
      const tailRes = await fetch(url, {
        headers: { Range: 'bytes=-128' },
      });
      if (isValidAudioResponse(tailRes)) {
        const tailBuf = new Uint8Array(await tailRes.arrayBuffer());
        const v1 = parseId3v1Tail(tailBuf);
        if (v1.title || v1.artist) return v1;
      }
    } catch {
      // Optional fallback
    }
    return null;
  } catch {
    return null;
  }
}

function isExcludedClassicalTrack(fileOrUrl: string): boolean {
  const lower = fileOrUrl.toLowerCase();
  return (
    lower.includes('clair_de_lune') ||
    lower.includes('paganini') ||
    lower.includes('caprice') ||
    lower.includes('swan_lake') ||
    lower.includes('tchaikovsky') ||
    lower.includes('hislerim')
  );
}

type Listener = (snapshot: UniversalCarSnapshot) => void;

class UniversalCarAudioEngine {
  private activeCarId: CarId = 'miata';
  private tracks: CarMusicTrack[] = [];
  private currentTrackId: string | null = null;
  private isScanning = false;
  private hasScanned = false;
  private isPlaying = false;
  private volume = 0.8;
  private musicReactive = true;
  private audioError: string | null = null;
  private cars: Record<CarId, UniversalCarMechState> = {
    miata: { ...DEFAULT_CAR_STATES.miata },
    mclaren: { ...DEFAULT_CAR_STATES.mclaren },
    toothless: { ...DEFAULT_CAR_STATES.toothless },
  };

  private listeners = new Set<Listener>();
  private audioEl: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaSrcConnected = false;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private currentMp3Src = '';
  private scanPromise: Promise<CarMusicTrack[]> | null = null;

  constructor() {
    const saved = loadSavedCarMusicPrefs();
    this.currentTrackId = saved.lastTrackId;
    this.volume = saved.volume;
  }

  private getTrackById(id: string | null): CarMusicTrack | null {
    if (!id || this.tracks.length === 0) return null;
    return this.tracks.find((t) => t.id === id) ?? null;
  }

  public getSnapshot(): UniversalCarSnapshot {
    const resolvedTrack = this.getTrackById(this.currentTrackId) ?? this.tracks[0] ?? null;
    return {
      activeCarId: this.activeCarId,
      tracks: [...this.tracks],
      currentTrackId: resolvedTrack?.id ?? null,
      currentTrack: resolvedTrack,
      isScanning: this.isScanning,
      hasScanned: this.hasScanned,
      isPlaying: this.isPlaying,
      volume: this.volume,
      musicReactive: this.musicReactive,
      audioError: this.audioError,
      cars: {
        miata: { ...this.cars.miata },
        mclaren: { ...this.cars.mclaren },
        toothless: { ...this.cars.toothless },
      },
    };
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  /**
   * Loads ONLY the user's uploaded MP3s with original filenames intact
   * (plus any extra user MP3 entries in optional /assets/music/manifest.json).
   * Strictly alphabetical by original filename; prefers ID3 title/artist when present.
   * Never loads classical or stock/synth music.
   */
  public async scanUserMp3s(force = false): Promise<CarMusicTrack[]> {
    if (this.hasScanned && !force) return this.tracks;
    if (this.scanPromise && !force) return this.scanPromise;

    this.isScanning = true;
    this.audioError = null;
    this.emit();

    const run = async (): Promise<CarMusicTrack[]> => {
      const candidateMap = new Map<string, CarMusicTrack>();

      // 1. The 8 user-uploaded MP3s in /assets/aistudio/ (original filenames preserved)
      const verifiedUploaded = await Promise.all(
        USER_UPLOADED_MP3_FILES.map(async (filename) => {
          const src = `/assets/aistudio/${filename}`;
          try {
            const headRes = await fetch(src, { method: 'HEAD', cache: 'no-store' });
            if (!isValidAudioResponse(headRes)) return null;
            return {
              id: filename,
              filename,
              title: cleanTrackTitleFromFilename(filename),
              artist: filename.replace(/\.mp3$/i, ''),
              kind: 'mp3' as const,
              src,
            };
          } catch {
            return null;
          }
        })
      );

      for (const track of verifiedUploaded) {
        if (track && !isExcludedClassicalTrack(track.src)) {
          candidateMap.set(track.src, track);
        }
      }

      // 2. Optional manifest.json in /assets/music/ for any future user MP3s (original filenames kept)
      try {
        const res = await fetch('/assets/music/manifest.json', { cache: 'no-store' });
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && !ct.includes('text/html')) {
          const data: unknown = await res.json();
          const rawList = Array.isArray(data)
            ? data
            : data && typeof data === 'object' && Array.isArray((data as { files?: unknown }).files)
              ? (data as { files: unknown[] }).files
              : data && typeof data === 'object' && Array.isArray((data as { tracks?: unknown }).tracks)
                ? (data as { tracks: unknown[] }).tracks
                : [];

          rawList.forEach((item) => {
            if (typeof item === 'string' && /\.mp3(\?|$)/i.test(item)) {
              const src =
                item.startsWith('/') || item.startsWith('http')
                  ? item
                  : `/assets/music/${item.replace(/^\.?\//, '')}`;
              if (isExcludedClassicalTrack(src)) return;
              const filename = extractFilename(src);
              candidateMap.set(src, {
                id: filename,
                filename,
                title: cleanTrackTitleFromFilename(filename),
                artist: filename.replace(/\.mp3$/i, ''),
                kind: 'mp3',
                src,
              });
            } else if (item && typeof item === 'object') {
              const rec = item as {
                id?: unknown;
                title?: unknown;
                artist?: unknown;
                src?: unknown;
                file?: unknown;
              };
              const rawPath =
                typeof rec.src === 'string' ? rec.src : typeof rec.file === 'string' ? rec.file : '';
              if (!rawPath || isExcludedClassicalTrack(rawPath)) return;
              const src =
                rawPath.startsWith('/') || rawPath.startsWith('http')
                  ? rawPath
                  : `/assets/music/${rawPath.replace(/^\.?\//, '')}`;
              const filename = extractFilename(src);
              candidateMap.set(src, {
                id: typeof rec.id === 'string' ? rec.id : filename,
                filename,
                title:
                  typeof rec.title === 'string' && rec.title.trim()
                    ? rec.title.trim()
                    : cleanTrackTitleFromFilename(filename),
                artist:
                  typeof rec.artist === 'string' && rec.artist.trim()
                    ? rec.artist.trim()
                    : filename.replace(/\.mp3$/i, ''),
                kind: 'mp3',
                src,
              });
            }
          });
        }
      } catch {
        // Optional manifest
      }

      // Sort strictly alphabetically by original filename
      const discovered = Array.from(candidateMap.values()).sort((a, b) =>
        a.filename.localeCompare(b.filename, undefined, { sensitivity: 'base' })
      );

      this.tracks = discovered;
      this.hasScanned = true;
      this.isScanning = false;

      if (discovered.length === 0) {
        this.currentTrackId = null;
        this.stopInternal(false);
      } else {
        const saved = loadSavedCarMusicPrefs();
        const exists = discovered.some((t) => t.id === (this.currentTrackId ?? saved.lastTrackId));
        if (!exists) {
          this.currentTrackId = discovered[0].id;
        } else if (!this.currentTrackId) {
          this.currentTrackId = saved.lastTrackId;
        }
        saveCarMusicPrefs(this.currentTrackId, this.volume);
      }

      this.emit();
      this.scanPromise = null;

      // Enrich display titles/artists asynchronously from ID3 tags when present
      if (discovered.length > 0) {
        void Promise.all(
          discovered.map(async (track) => {
            const meta = await readId3Meta(track.src);
            if (!meta) return false;
            let changed = false;
            if (meta.title && meta.title !== track.title) {
              track.title = meta.title;
              changed = true;
            }
            if (meta.artist && meta.artist !== track.artist) {
              track.artist = meta.artist;
              changed = true;
            }
            return changed;
          })
        ).then((results) => {
          if (results.some(Boolean)) {
            this.emit();
          }
        });
      }

      return discovered;
    };

    this.scanPromise = run();
    return this.scanPromise;
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      if (!this.audioCtx) {
        this.audioCtx = new AC();
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
      if (!this.analyser) {
        const analyser = this.audioCtx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.72;
        analyser.connect(this.audioCtx.destination);
        this.analyser = analyser;
        this.freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      }
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  private ensureAudioElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioEl) {
      const el = new Audio();
      el.preload = 'metadata';
      el.setAttribute('playsinline', 'true');
      el.volume = this.volume;
      el.addEventListener('ended', () => {
        this.nextTrack();
      });
      el.addEventListener('error', () => {
        this.audioError = 'MP3 file missing or unreadable.';
        this.isPlaying = false;
        this.emit();
      });
      this.audioEl = el;
    }
    if (!this.mediaSrcConnected) {
      const ctx = this.ensureAudioContext();
      if (ctx && this.analyser) {
        try {
          const srcNode = ctx.createMediaElementSource(this.audioEl);
          srcNode.connect(this.analyser);
          this.mediaSrcConnected = true;
        } catch {
          // Graceful fallback if restricted
        }
      }
    }
    return this.audioEl;
  }

  private stopInternal(emitNow = true) {
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
    }
    this.isPlaying = false;
    if (emitNow) this.emit();
  }

  /**
   * Transfers active playback focus to another car WITHOUT restarting the song or resetting position.
   */
  public selectCar(carId: CarId) {
    if (this.activeCarId === carId) return;
    this.activeCarId = carId;
    this.emit();
  }

  public playTrack(trackId: string, carId?: CarId) {
    if (carId) this.activeCarId = carId;
    if (this.tracks.length === 0) {
      this.isPlaying = false;
      this.audioError = 'No songs yet';
      this.emit();
      return;
    }
    const track = this.getTrackById(trackId);
    if (!track) return;

    const sameTrack = track.id === this.currentTrackId;
    this.currentTrackId = track.id;
    saveCarMusicPrefs(this.currentTrackId, this.volume);
    this.audioError = null;

    const el = this.ensureAudioElement();
    if (!el) return;
    this.ensureAudioContext();
    el.volume = this.volume;
    if (this.currentMp3Src !== track.src) {
      el.src = track.src;
      this.currentMp3Src = track.src;
    } else if (!sameTrack) {
      el.currentTime = 0;
    }
    const p = el.play();
    this.isPlaying = true;
    this.emit();
    if (p && typeof p.then === 'function') {
      p.catch(() => {
        this.isPlaying = false;
        this.audioError = 'Tap Play again to allow MP3 playback on this device.';
        this.emit();
      });
    }
  }

  public togglePlayPause(carId?: CarId) {
    if (carId) this.activeCarId = carId;
    if (this.isPlaying) {
      this.pause();
      return;
    }
    if (this.tracks.length === 0) {
      this.isPlaying = false;
      this.audioError = 'No songs yet';
      this.emit();
      return;
    }
    const track = this.getTrackById(this.currentTrackId) ?? this.tracks[0];
    this.currentTrackId = track.id;
    saveCarMusicPrefs(this.currentTrackId, this.volume);
    this.audioError = null;

    const el = this.ensureAudioElement();
    if (!el) return;
    this.ensureAudioContext();
    el.volume = this.volume;
    if (this.currentMp3Src !== track.src) {
      el.src = track.src;
      this.currentMp3Src = track.src;
    }
    const p = el.play();
    this.isPlaying = true;
    this.emit();
    if (p && typeof p.then === 'function') {
      p.catch(() => {
        this.isPlaying = false;
        this.audioError = 'Tap Play again to allow MP3 playback on this device.';
        this.emit();
      });
    }
  }

  public pause() {
    if (this.audioEl) {
      this.audioEl.pause();
    }
    this.isPlaying = false;
    this.emit();
  }

  public stop() {
    this.stopInternal(true);
  }

  public nextTrack() {
    if (this.tracks.length === 0) {
      this.isPlaying = false;
      this.emit();
      return;
    }
    const idx = this.tracks.findIndex((t) => t.id === this.currentTrackId);
    const next = this.tracks[(idx + 1) % this.tracks.length];
    this.playTrack(next.id);
  }

  public prevTrack() {
    if (this.tracks.length === 0) {
      this.isPlaying = false;
      this.emit();
      return;
    }
    if (this.audioEl && this.audioEl.currentTime > 3) {
      this.audioEl.currentTime = 0;
      if (!this.isPlaying) {
        this.togglePlayPause();
      }
      this.emit();
      return;
    }
    const idx = this.tracks.findIndex((t) => t.id === this.currentTrackId);
    const prev = this.tracks[(idx - 1 + this.tracks.length) % this.tracks.length];
    this.playTrack(prev.id);
  }

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.audioEl) {
      this.audioEl.volume = this.volume;
    }
    saveCarMusicPrefs(this.currentTrackId, this.volume);
    this.emit();
  }

  public setMusicReactive(on: boolean) {
    this.musicReactive = on;
    this.emit();
  }

  /**
   * Computes live bass beat energy [0..1] for the currently playing car.
   * Only returns energy > 0 for the car matching activeCarId.
   */
  public getBeatEnergy(carId: CarId, _dt: number): number {
    if (!this.isPlaying || !this.musicReactive || this.activeCarId !== carId) {
      return 0;
    }
    let beatEnergy = 0;
    if (this.analyser && this.freqData) {
      this.analyser.getByteFrequencyData(this.freqData);
      let bassSum = 0;
      const bins = Math.min(12, this.freqData.length);
      if (bins > 0) {
        for (let i = 0; i < bins; i++) {
          bassSum += this.freqData[i];
        }
        const avg = bassSum / (bins * 255);
        beatEnergy = Math.min(1, Math.pow(Math.max(0, avg) * 1.45, 1.35));
      }
    }
    if (beatEnergy < 0.08) {
      beatEnergy = 0.08 + 0.08 * (0.5 + 0.5 * Math.sin(performance.now() * 0.0045));
    }
    return Number.isFinite(beatEnergy) ? Math.max(0, Math.min(1, beatEnergy)) : 0;
  }

  // --- Shared Per-Car Mechanical & Lighting State ---
  public updateCarState(carId: CarId, patch: Partial<UniversalCarMechState>) {
    this.cars[carId] = { ...this.cars[carId], ...patch };
    this.emit();
  }

  public setPaint(carId: CarId, paintId: string) {
    this.updateCarState(carId, { paintId });
  }

  public toggleHeadlights(carId: CarId) {
    this.updateCarState(carId, { headlightsOn: !this.cars[carId].headlightsOn });
  }

  public toggleUnderglow(carId: CarId) {
    this.updateCarState(carId, { underglowOn: !this.cars[carId].underglowOn });
  }

  public toggleDoors(carId: CarId) {
    const c = this.cars[carId];
    const open = !(c.leftDoorOpen && c.rightDoorOpen);
    this.updateCarState(carId, { leftDoorOpen: open, rightDoorOpen: open });
  }

  public toggleDoor(carId: CarId, side: 'left' | 'right') {
    const c = this.cars[carId];
    if (side === 'left') {
      this.updateCarState(carId, { leftDoorOpen: !c.leftDoorOpen });
    } else {
      this.updateCarState(carId, { rightDoorOpen: !c.rightDoorOpen });
    }
  }

  public toggleRoof(carId: CarId) {
    this.updateCarState(carId, { roofOpen: !this.cars[carId].roofOpen });
  }

  public toggleBonnet(carId: CarId) {
    this.updateCarState(carId, { bonnetOpen: !this.cars[carId].bonnetOpen });
  }

  public toggleBoot(carId: CarId) {
    this.updateCarState(carId, { bootOpen: !this.cars[carId].bootOpen });
  }

  public triggerTalkChirp(carId: CarId) {
    this.cars[carId] = {
      ...this.cars[carId],
      talkPulseId: this.cars[carId].talkPulseId + 1,
    };
    this.emit();

    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    const playChirp = (offset: number, f1: number, f2: number) => {
      const now = ctx.currentTime + offset;
      [f1, f2].forEach((freq) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(0.11, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.18);
      });
    };
    if (carId === 'miata') {
      playChirp(0.0, 523.25, 659.25);
      playChirp(0.22, 587.33, 783.99);
    } else if (carId === 'toothless') {
      playChirp(0.0, 392.0, 493.88);
      playChirp(0.22, 440.0, 587.33);
    } else {
      playChirp(0.0, 440, 554.37);
      playChirp(0.24, 523.25, 659.25);
    }
  }
}

export const universalCarAudioEngine = new UniversalCarAudioEngine();
