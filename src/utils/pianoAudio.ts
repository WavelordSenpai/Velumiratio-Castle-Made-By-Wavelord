// Acoustic 88-Key Grand Piano Web Audio Engine + Preset Songs + Recording, IndexedDB Persistence & WAV Export

export interface PianoKeyMeta {
  midi: number;
  noteLetter: string; // C, C#, D, D#, E, F, F#, G, G#, A, A#, B
  octave: number;
  isBlack: boolean;
  labelForKey: string; // C keys include octave (C4, C5); white keys = D..B; black keys = C#..A#
  fullName: string;    // e.g. C#4
  freq: number;
}

export interface PresetSongStep {
  midis: number[];
  durationMs: number;
}

export interface PresetSongSpec {
  id: 'clair-de-lune' | 'fur-elise' | 'ave-maria';
  title: string;
  composer: string;
  steps: PresetSongStep[];
}

export interface RecordedPianoEvent {
  midi: number;
  offsetMs: number;
  durationMs: number;
  velocity: number;
}

export interface PianoRecording {
  id: string;
  name: string;
  createdAt: string;
  durationMs: number;
  events: RecordedPianoEvent[];
  wavBlob?: Blob;
}

export type PianoAudioStatus = 'ready' | 'playing' | 'muted' | 'blocked';
export type PianoExportStatus =
  | 'Ready'
  | 'Recording'
  | 'Rendering...'
  | 'Downloaded'
  | `Failed: ${string}`;

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const RECORDINGS_STORAGE_KEY = 'velumiratio_piano_recordings';
const IDB_NAME = 'velumiratio_piano_db';
const IDB_STORE = 'recordings';

export const PIANO_88_KEYS: PianoKeyMeta[] = Array.from({ length: 88 }, (_, idx) => {
  const midi = 21 + idx; // A0 (21) to C8 (108)
  const noteIdx = midi % 12;
  const noteLetter = NOTE_NAMES[noteIdx];
  const octave = Math.floor(midi / 12) - 1;
  const isBlack = noteLetter.includes('#');
  const labelForKey = noteLetter === 'C' ? `C${octave}` : noteLetter;
  return {
    midi,
    noteLetter,
    octave,
    isBlack,
    labelForKey,
    fullName: `${noteLetter}${octave}`,
    freq: 440 * Math.pow(2, (midi - 69) / 12),
  };
});

export function getPianoKeyMeta(midi: number): PianoKeyMeta | undefined {
  return PIANO_88_KEYS.find((k) => k.midi === midi);
}

export function formatPianoDuration(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getRecordingDownloadFilename(rec: PianoRecording): string {
  const match = rec.name.match(/(\d+)\s*$/);
  const num = match ? match[1] : '1';
  return `Velumiratio-Piano-Recording-${num}.wav`;
}

export const PIANO_PRESET_SONGS: PresetSongSpec[] = [
  {
    id: 'clair-de-lune',
    title: 'Clair de Lune',
    composer: 'Claude Debussy',
    steps: [
      { midis: [65, 53], durationMs: 520 },
      { midis: [69], durationMs: 420 },
      { midis: [68], durationMs: 360 },
      { midis: [69, 57], durationMs: 560 },
      { midis: [68], durationMs: 360 },
      { midis: [65, 53], durationMs: 560 },
      { midis: [68], durationMs: 420 },
      { midis: [65], durationMs: 380 },
      { midis: [64, 52], durationMs: 640 },
      { midis: [65], durationMs: 360 },
      { midis: [64], durationMs: 360 },
      { midis: [62, 50], durationMs: 640 },
      { midis: [64], durationMs: 380 },
      { midis: [62], durationMs: 380 },
      { midis: [60, 48], durationMs: 760 },
      { midis: [64], durationMs: 380 },
      { midis: [65, 53], durationMs: 480 },
      { midis: [69], durationMs: 420 },
      { midis: [68], durationMs: 380 },
      { midis: [69, 57], durationMs: 620 },
      { midis: [72, 60], durationMs: 680 },
      { midis: [70], durationMs: 420 },
      { midis: [69, 57], durationMs: 920 },
    ],
  },
  {
    id: 'fur-elise',
    title: 'Für Elise',
    composer: 'Ludwig van Beethoven',
    steps: [
      { midis: [76], durationMs: 240 },
      { midis: [75], durationMs: 240 },
      { midis: [76], durationMs: 240 },
      { midis: [75], durationMs: 240 },
      { midis: [76], durationMs: 240 },
      { midis: [71], durationMs: 240 },
      { midis: [74], durationMs: 240 },
      { midis: [72], durationMs: 240 },
      { midis: [69, 45], durationMs: 460 },
      { midis: [52], durationMs: 240 },
      { midis: [57], durationMs: 240 },
      { midis: [60], durationMs: 240 },
      { midis: [64], durationMs: 240 },
      { midis: [69], durationMs: 240 },
      { midis: [71, 40], durationMs: 460 },
      { midis: [52], durationMs: 240 },
      { midis: [56], durationMs: 240 },
      { midis: [64], durationMs: 240 },
      { midis: [68], durationMs: 240 },
      { midis: [71], durationMs: 240 },
      { midis: [72, 45], durationMs: 460 },
      { midis: [52], durationMs: 240 },
      { midis: [57], durationMs: 240 },
      { midis: [64], durationMs: 240 },
      { midis: [76], durationMs: 240 },
      { midis: [75], durationMs: 240 },
      { midis: [76], durationMs: 240 },
      { midis: [75], durationMs: 240 },
      { midis: [76], durationMs: 240 },
      { midis: [71], durationMs: 240 },
      { midis: [74], durationMs: 240 },
      { midis: [72], durationMs: 240 },
      { midis: [69, 45], durationMs: 680 },
    ],
  },
  {
    id: 'ave-maria',
    title: 'Ave Maria',
    composer: 'Franz Schubert',
    steps: [
      { midis: [69, 48, 57], durationMs: 780 },
      { midis: [67, 55], durationMs: 380 },
      { midis: [69, 53], durationMs: 680 },
      { midis: [70, 58], durationMs: 520 },
      { midis: [69, 57], durationMs: 460 },
      { midis: [67, 55], durationMs: 460 },
      { midis: [65, 53], durationMs: 820 },
      { midis: [69, 48], durationMs: 460 },
      { midis: [72, 60], durationMs: 640 },
      { midis: [70, 58], durationMs: 420 },
      { midis: [69, 57], durationMs: 460 },
      { midis: [67, 55], durationMs: 520 },
      { midis: [65, 53], durationMs: 780 },
      { midis: [67, 55], durationMs: 460 },
      { midis: [69, 57], durationMs: 520 },
      { midis: [72, 60], durationMs: 520 },
      { midis: [74, 58], durationMs: 520 },
      { midis: [72, 57], durationMs: 480 },
      { midis: [69, 53], durationMs: 880 },
    ],
  },
];

export interface PianoPlaybackSnapshot {
  isPlaying: boolean;
  mode: 'free' | 'preset' | 'recording';
  songId: PresetSongSpec['id'];
  songTitle: string;
  volume: number;
  audioStatus: PianoAudioStatus;
  exportStatus: PianoExportStatus;
  activeMidis: number[];
  nextMidi: number | null;
  isRecording: boolean;
  recordingElapsedMs: number;
  recordings: PianoRecording[];
  activeRecordingId: string | null;
}

type Listener = (snap: PianoPlaybackSnapshot) => void;

function schedulePianoVoiceOnContext(
  ctx: BaseAudioContext,
  destination: AudioNode,
  midi: number,
  startAtSec: number,
  durationMs: number,
  velocity: number
) {
  const meta = getPianoKeyMeta(midi);
  if (!meta) return;

  const freq = meta.freq;
  const decaySec = Math.max(0.65, Math.min(2.6, (durationMs / 1000) * (1.48 - (midi - 21) / 145)));

  const noteGain = ctx.createGain();
  noteGain.gain.setValueAtTime(0.0001, startAtSec);
  noteGain.gain.linearRampToValueAtTime(0.46 * velocity, startAtSec + 0.007);
  noteGain.gain.exponentialRampToValueAtTime(0.16 * velocity, startAtSec + 0.16);
  noteGain.gain.exponentialRampToValueAtTime(0.0008, startAtSec + decaySec);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(12500, Math.max(1200, freq * 8.5)), startAtSec);
  filter.frequency.exponentialRampToValueAtTime(
    Math.max(520, freq * 2.4),
    startAtSec + decaySec * 0.72
  );
  noteGain.connect(filter);
  filter.connect(destination);

  const bassBoost = midi < 48 ? 1.55 : 1.0;

  const partials: Array<{ mult: number; type: OscillatorType; level: number; detune?: number }> = [
    { mult: 1, type: 'triangle', level: 0.72, detune: -2.0 },
    { mult: 1, type: 'sine', level: 0.52, detune: 2.0 },
    { mult: 2, type: 'sine', level: 0.28 * bassBoost },
    { mult: 3, type: 'sine', level: 0.12 * bassBoost },
    ...(midi < 48 ? [{ mult: 4, type: 'sine' as OscillatorType, level: 0.08 }] : []),
  ];

  partials.forEach((p) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = p.type;
    osc.frequency.setValueAtTime(freq * p.mult, startAtSec);
    if (p.detune) osc.detune.setValueAtTime(p.detune, startAtSec);
    g.gain.value = p.level;
    osc.connect(g);
    g.connect(noteGain);
    osc.start(startAtSec);
    osc.stop(startAtSec + decaySec + 0.06);
  });
}

// Pure synchronous 44.1kHz 16-bit PCM WAV renderer (zero async delay so downloads & Web Share keep browser user gesture!)
export function synthesizeRecordingWavBlobSync(rec: PianoRecording): Blob {
  if (!rec || rec.events.length === 0) {
    throw new Error('Recording has no notes.');
  }

  const sampleRate = 44100;
  const sorted = [...rec.events].sort((a, b) => a.offsetMs - b.offsetMs);
  const firstOffset = sorted[0]?.offsetMs ?? 0;
  const lastOffsetSec = ((sorted[sorted.length - 1]?.offsetMs ?? 0) - firstOffset) / 1000;
  const totalSec = Math.max(1.5, Math.min(180, lastOffsetSec + 2.0));
  const totalSamples = Math.ceil(totalSec * sampleRate);
  const mix = new Float32Array(totalSamples);

  const TWO_PI = Math.PI * 2;

  for (const ev of sorted) {
    const meta = getPianoKeyMeta(ev.midi);
    if (!meta) continue;

    const freq = meta.freq;
    const startSec = Math.max(0.02, (ev.offsetMs - firstOffset) / 1000 + 0.02);
    const decaySec = Math.max(0.65, Math.min(2.4, (ev.durationMs / 1000) * (1.42 - (ev.midi - 21) / 145)));
    const startSample = Math.floor(startSec * sampleRate);
    const lenSamples = Math.min(totalSamples - startSample, Math.floor(decaySec * sampleRate));
    if (lenSamples <= 0) continue;

    const attackSamples = Math.floor(0.007 * sampleRate);
    const bassBoost = ev.midi < 48 ? 1.5 : 1.0;
    const w1 = TWO_PI * freq;
    const w2 = TWO_PI * freq * 2;
    const w3 = TWO_PI * freq * 3;
    const w4 = TWO_PI * freq * 4;
    const decayRate = 5.4 / decaySec;
    const ampScale = 0.34 * (ev.velocity || 0.85);

    for (let i = 0; i < lenSamples; i++) {
      const t = i / sampleRate;
      const env =
        i < attackSamples
          ? i / attackSamples
          : Math.exp(-(t - 0.007) * decayRate);

      // Warm triangle + fundamental sine + damped overtones
      const ph = (freq * t) % 1;
      const tri = 1 - 4 * Math.abs(ph - 0.5);
      const brightFade = Math.exp(-t * 3.2);
      const wave =
        0.58 * tri +
        0.42 * Math.sin(w1 * t) +
        0.24 * bassBoost * brightFade * Math.sin(w2 * t) +
        0.10 * bassBoost * brightFade * brightFade * Math.sin(w3 * t) +
        (ev.midi < 48 ? 0.06 * brightFade * brightFade * Math.sin(w4 * t) : 0);

      mix[startSample + i] += wave * env * ampScale;
    }
  }

  // Encode standard 44-byte RIFF/WAVE header + 16-bit PCM mono samples with soft limiting
  const dataByteLength = totalSamples * 2;
  const wavBuffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(wavBuffer);

  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < totalSamples; i++) {
    const soft = Math.tanh(mix[i] * 0.92);
    const clamped = Math.max(-1, Math.min(1, soft));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([wavBuffer], { type: 'audio/wav' });
}

// IndexedDB helpers so recorded audio Blobs survive page reload reliably
function openRecordingsDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGetAllRecordings(): Promise<PianoRecording[]> {
  const db = await openRecordingsDB();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = Array.isArray(req.result) ? (req.result as PianoRecording[]) : [];
        resolve(items);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function idbPutRecording(rec: PianoRecording): Promise<boolean> {
  const db = await openRecordingsDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(rec);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbDeleteRecording(id: string): Promise<void> {
  const db = await openRecordingsDB();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(id);
  } catch {
    // Ignore
  }
}

class GrandPianoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private volume = 0.78;
  private mode: 'free' | 'preset' | 'recording' = 'free';
  private songId: PresetSongSpec['id'] = 'clair-de-lune';
  private isPlaying = false;
  private stepIdx = 0;
  private stepTimer: number | null = null;
  private activeMidis = new Set<number>();
  private keyDecayTimers = new Map<number, number>();
  private listeners = new Set<Listener>();

  // Recording & Export state
  private isRecording = false;
  private exportStatus: PianoExportStatus = 'Ready';
  private recordStartedAt = 0;
  private recordElapsedMs = 0;
  private recordTickTimer: number | null = null;
  private draftEvents: RecordedPianoEvent[] = [];
  private recordings: PianoRecording[] = [];
  private activeRecordingId: string | null = null;
  private recordingPlaybackTimers: number[] = [];
  private playbackRecordingNextMidi: number | null = null;

  constructor() {
    this.recordings = this.loadRecordingsFromLocalStorage();
    if (this.recordings.length > 0) {
      this.activeRecordingId = this.recordings[0].id;
    }
    void this.hydrateFromIndexedDB();
  }

  private async hydrateFromIndexedDB() {
    const idbList = await idbGetAllRecordings();
    if (idbList.length === 0) return;

    const merged = new Map<string, PianoRecording>();
    for (const r of idbList) {
      if (r && r.id && Array.isArray(r.events)) {
        merged.set(r.id, r);
      }
    }
    for (const r of this.recordings) {
      if (!merged.has(r.id)) {
        merged.set(r.id, r);
      }
    }
    this.recordings = Array.from(merged.values());
    if (!this.activeRecordingId && this.recordings.length > 0) {
      this.activeRecordingId = this.recordings[0].id;
    }
    this.saveRecordingsToLocalStorage();
    this.emit();
  }

  private loadRecordingsFromLocalStorage(): PianoRecording[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(RECORDINGS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as PianoRecording[];
      return Array.isArray(parsed) ? parsed.filter((r) => r && Array.isArray(r.events)) : [];
    } catch {
      return [];
    }
  }

  private saveRecordingsToLocalStorage() {
    if (typeof localStorage === 'undefined') return;
    try {
      const serializable = this.recordings.map(({ wavBlob: _skipBlob, ...rest }) => rest);
      localStorage.setItem(RECORDINGS_STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore quota errors
    }
  }

  private createOrGetContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 18;
      comp.ratio.value = 3;
      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);

      this.ctx.onstatechange = () => {
        this.emit();
      };
    }
    return this.ctx;
  }

  async unlockAudio(): Promise<boolean> {
    const ctx = this.createOrGetContext();
    if (!ctx) return false;
    if (this.volume <= 0.01) {
      this.volume = 0.78;
      if (this.masterGain) {
        this.masterGain.gain.setValueAtTime(this.volume, ctx.currentTime);
      }
    }
    try {
      const silentBuf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = silentBuf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Ignore
    }
    if (ctx.state !== 'running') {
      try {
        await ctx.resume();
      } catch {
        // Ignore
      }
    }
    this.emit();
    return ctx.state === 'running';
  }

  private computeAudioStatus(): PianoAudioStatus {
    if (this.volume <= 0.01) return 'muted';
    if (this.ctx && this.ctx.state !== 'running') return 'blocked';
    if (this.isPlaying || this.activeMidis.size > 0) return 'playing';
    return 'ready';
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  setExportStatus(status: PianoExportStatus) {
    this.exportStatus = status;
    this.emit();
  }

  getSnapshot(): PianoPlaybackSnapshot {
    const song = PIANO_PRESET_SONGS.find((s) => s.id === this.songId) || PIANO_PRESET_SONGS[0];
    const activeRec = this.recordings.find((r) => r.id === this.activeRecordingId) || null;
    let nextMidi: number | null = null;
    if (this.isPlaying && this.mode === 'preset') {
      nextMidi = song.steps[this.stepIdx % song.steps.length]?.midis[0] ?? null;
    } else if (this.isPlaying && this.mode === 'recording') {
      nextMidi = this.playbackRecordingNextMidi;
    }

    const title =
      this.mode === 'recording' && activeRec
        ? activeRec.name
        : this.mode === 'preset'
        ? song.title
        : 'Free Play';

    return {
      isPlaying: this.isPlaying,
      mode: this.mode,
      songId: this.songId,
      songTitle: title,
      volume: this.volume,
      audioStatus: this.computeAudioStatus(),
      exportStatus: this.exportStatus,
      activeMidis: Array.from(this.activeMidis),
      nextMidi,
      isRecording: this.isRecording,
      recordingElapsedMs: this.recordElapsedMs,
      recordings: [...this.recordings],
      activeRecordingId: this.activeRecordingId,
    };
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => {
      this.listeners.delete(fn);
    };
  }

  setVolume(nextVol: number) {
    this.volume = Math.max(0, Math.min(1, nextVol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.015);
    }
    this.emit();
  }

  playNote(midi: number, durationMs = 1350, velocity = 0.88, fromPlayback = false) {
    const meta = getPianoKeyMeta(midi);
    if (!meta) return;

    const ctx = this.createOrGetContext();
    if (ctx && this.masterGain) {
      const triggerVoice = () => {
        if (!this.ctx || !this.masterGain) return;
        schedulePianoVoiceOnContext(
          this.ctx,
          this.masterGain,
          midi,
          this.ctx.currentTime,
          durationMs,
          velocity
        );
      };

      if (ctx.state === 'running') {
        triggerVoice();
      } else {
        try {
          const silentBuf = ctx.createBuffer(1, 1, 22050);
          const src = ctx.createBufferSource();
          src.buffer = silentBuf;
          src.connect(ctx.destination);
          src.start(0);
        } catch {
          // Ignore
        }
        ctx
          .resume()
          .then(() => {
            triggerVoice();
            this.emit();
          })
          .catch(() => {
            this.emit();
          });
      }
    }

    if (this.isRecording && !fromPlayback) {
      this.draftEvents.push({
        midi,
        offsetMs: Math.max(0, performance.now() - this.recordStartedAt),
        durationMs,
        velocity,
      });
    }

    this.activeMidis.add(midi);
    const prevTimer = this.keyDecayTimers.get(midi);
    if (prevTimer) window.clearTimeout(prevTimer);
    const highlightMs = Math.min(durationMs, 420);
    const timer = window.setTimeout(() => {
      this.activeMidis.delete(midi);
      this.keyDecayTimers.delete(midi);
      this.emit();
    }, highlightMs);
    this.keyDecayTimers.set(midi, timer);
    this.emit();
  }

  private clearScheduledPlayback() {
    if (this.stepTimer !== null) {
      window.clearTimeout(this.stepTimer);
      this.stepTimer = null;
    }
    this.recordingPlaybackTimers.forEach((id) => window.clearTimeout(id));
    this.recordingPlaybackTimers = [];
    this.playbackRecordingNextMidi = null;
  }

  private scheduleNextPresetStep() {
    if (!this.isPlaying || this.mode !== 'preset') return;
    const song = PIANO_PRESET_SONGS.find((s) => s.id === this.songId) || PIANO_PRESET_SONGS[0];
    const step = song.steps[this.stepIdx % song.steps.length];
    step.midis.forEach((m, idx) => {
      this.playNote(m, step.durationMs * 1.9, idx === 0 ? 0.92 : 0.68, true);
    });
    this.stepIdx = (this.stepIdx + 1) % song.steps.length;
    this.emit();

    this.stepTimer = window.setTimeout(() => {
      this.scheduleNextPresetStep();
    }, step.durationMs);
  }

  startPreset(songId?: PresetSongSpec['id']) {
    if (songId) this.songId = songId;
    void this.unlockAudio();
    this.stopPreset(false);
    this.mode = 'preset';
    this.isPlaying = true;
    this.stepIdx = 0;
    this.emit();
    this.scheduleNextPresetStep();
  }

  togglePresetPause() {
    if (this.isPlaying) {
      this.pausePreset();
    } else if (this.mode === 'recording' && this.activeRecordingId) {
      this.playRecording(this.activeRecordingId);
    } else {
      void this.unlockAudio();
      this.mode = 'preset';
      this.isPlaying = true;
      this.emit();
      this.scheduleNextPresetStep();
    }
  }

  pausePreset() {
    this.clearScheduledPlayback();
    this.isPlaying = false;
    this.emit();
  }

  stopPreset(switchToFree = true) {
    this.clearScheduledPlayback();
    this.isPlaying = false;
    if (switchToFree) this.mode = 'free';
    this.emit();
  }

  setFreePlayMode() {
    void this.unlockAudio();
    this.stopPreset(true);
  }

  // --- PIANO RECORDING, INDEXEDDB STORAGE & SYNCHRONOUS WAV EXPORT ---
  startRecording() {
    void this.unlockAudio();
    this.stopPreset(true);
    this.draftEvents = [];
    this.recordStartedAt = performance.now();
    this.recordElapsedMs = 0;
    this.isRecording = true;
    this.exportStatus = 'Recording';

    if (this.recordTickTimer !== null) window.clearInterval(this.recordTickTimer);
    this.recordTickTimer = window.setInterval(() => {
      if (!this.isRecording) return;
      this.recordElapsedMs = Math.max(0, performance.now() - this.recordStartedAt);
      this.emit();
    }, 250);

    this.emit();
  }

  stopRecording(): PianoRecording | null {
    if (!this.isRecording) return null;
    if (this.recordTickTimer !== null) {
      window.clearInterval(this.recordTickTimer);
      this.recordTickTimer = null;
    }
    const elapsed = Math.max(500, performance.now() - this.recordStartedAt);
    this.isRecording = false;
    this.recordElapsedMs = 0;

    if (this.draftEvents.length === 0) {
      this.exportStatus = 'Failed: No notes recorded';
      this.emit();
      return null;
    }

    const nextNum = this.recordings.length + 1;
    const baseRec: PianoRecording = {
      id: `piano-rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `My Piano Recording ${nextNum}`,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      durationMs: Math.round(elapsed),
      events: [...this.draftEvents],
    };

    try {
      baseRec.wavBlob = synthesizeRecordingWavBlobSync(baseRec);
    } catch {
      // Synthesize lazily if needed
    }

    this.recordings = [baseRec, ...this.recordings];
    this.activeRecordingId = baseRec.id;
    this.exportStatus = 'Ready';
    this.saveRecordingsToLocalStorage();
    void idbPutRecording(baseRec);
    this.emit();
    return baseRec;
  }

  async saveRecordingToIndexedDB(recordingId?: string): Promise<PianoRecording | null> {
    const id = recordingId || this.activeRecordingId || this.recordings[0]?.id;
    const rec = this.recordings.find((r) => r.id === id);
    if (!rec) return null;

    if (!rec.wavBlob) {
      rec.wavBlob = synthesizeRecordingWavBlobSync(rec);
    }
    await idbPutRecording(rec);
    this.saveRecordingsToLocalStorage();
    this.emit();
    return rec;
  }

  playRecording(recordingId?: string) {
    const id = recordingId || this.activeRecordingId || this.recordings[0]?.id;
    const rec = this.recordings.find((r) => r.id === id);
    if (!rec || rec.events.length === 0) return;

    void this.unlockAudio();
    this.stopPreset(false);
    this.activeRecordingId = rec.id;
    this.mode = 'recording';
    this.isPlaying = true;
    this.playbackRecordingNextMidi = rec.events[0]?.midi ?? null;
    this.emit();

    const firstOffset = rec.events[0]?.offsetMs ?? 0;
    const sorted = [...rec.events].sort((a, b) => a.offsetMs - b.offsetMs);

    sorted.forEach((ev, idx) => {
      const delayMs = Math.max(0, ev.offsetMs - firstOffset);
      const tId = window.setTimeout(() => {
        if (!this.isPlaying || this.mode !== 'recording') return;
        this.playbackRecordingNextMidi = sorted[idx + 1]?.midi ?? null;
        this.playNote(ev.midi, ev.durationMs, ev.velocity, true);
      }, delayMs);
      this.recordingPlaybackTimers.push(tId);
    });

    const totalDelay = Math.max(800, (sorted[sorted.length - 1]?.offsetMs ?? 0) - firstOffset + 1200);
    const endTimer = window.setTimeout(() => {
      this.stopPreset(true);
    }, totalDelay);
    this.recordingPlaybackTimers.push(endTimer);
  }

  deleteRecording(id: string) {
    if (this.mode === 'recording' && this.activeRecordingId === id) {
      this.stopPreset(true);
    }
    this.recordings = this.recordings.filter((r) => r.id !== id);
    if (this.activeRecordingId === id) {
      this.activeRecordingId = this.recordings[0]?.id ?? null;
    }
    this.saveRecordingsToLocalStorage();
    void idbDeleteRecording(id);
    this.emit();
  }

  // Synchronous WAV getter/generator: preserves browser user-gesture token for Export & Web Share!
  getOrRenderWavBlobSync(recordingId?: string): { blob: Blob; recording: PianoRecording; filename: string } {
    const id = recordingId || this.activeRecordingId || this.recordings[0]?.id;
    const rec = this.recordings.find((r) => r.id === id);
    if (!rec || rec.events.length === 0) {
      throw new Error('No recorded notes found. Record first.');
    }

    this.setExportStatus('Rendering...');
    const blob = rec.wavBlob && rec.wavBlob.size > 44 ? rec.wavBlob : synthesizeRecordingWavBlobSync(rec);
    rec.wavBlob = blob;
    void idbPutRecording(rec);
    return {
      blob,
      recording: rec,
      filename: getRecordingDownloadFilename(rec),
    };
  }
}

export const pianoAudioEngine = new GrandPianoAudioEngine();
