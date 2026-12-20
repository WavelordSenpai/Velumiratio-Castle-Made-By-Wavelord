// Classical Chamber Violin Engine + Uploaded MP3/WAV Playlist Manager for The Violin Statue

export interface StatueTrack {
  id: string;
  title: string;
  composer: string;
  kind: 'bundled-audio' | 'classical-synth' | 'uploaded-audio';
  pieceKey?: 'beethoven' | 'mozart' | 'bach' | 'vivaldi';
  audioUrl?: string;
}

export const DEFAULT_STATUE_TRACKS: StatueTrack[] = [
  {
    id: 'statue-clair-de-lune',
    title: 'Clair de Lune (Studio Version)',
    composer: 'Claude Debussy',
    kind: 'bundled-audio',
    audioUrl: '/assets/aistudio/Clair_de_Lune__Studio_Version__2cb57098.mp3',
  },
  {
    id: 'statue-swan-lake',
    title: 'Swan Lake (Swan Theme)',
    composer: 'Pyotr Ilyich Tchaikovsky',
    kind: 'bundled-audio',
    audioUrl: '/assets/aistudio/Tchaikovsky_-_Swan_Lake__Swan_Theme__7672cd66.mp3',
  },
  {
    id: 'statue-caprice-24',
    title: 'Caprice No. 24',
    composer: 'Niccolò Paganini',
    kind: 'bundled-audio',
    audioUrl: '/assets/aistudio/Niccol__Paganini_-_Caprice_No._24_002b06ef.mp3',
  },
  {
    id: 'statue-beethoven',
    title: 'Beethoven — Ode to Joy & Romance Strings',
    composer: 'Ludwig van Beethoven',
    kind: 'classical-synth',
    pieceKey: 'beethoven',
  },
  {
    id: 'statue-mozart',
    title: 'Mozart — Eine kleine Nachtmusik',
    composer: 'Wolfgang Amadeus Mozart',
    kind: 'classical-synth',
    pieceKey: 'mozart',
  },
  {
    id: 'statue-bach',
    title: 'Bach — Air on the G String',
    composer: 'Johann Sebastian Bach',
    kind: 'classical-synth',
    pieceKey: 'bach',
  },
  {
    id: 'statue-vivaldi',
    title: 'Vivaldi — Spring (The Four Seasons)',
    composer: 'Antonio Vivaldi',
    kind: 'classical-synth',
    pieceKey: 'vivaldi',
  },
];

interface ClassicalStep {
  leadMidi: number;
  bassMidi: number;
  ms: number;
}

const CLASSICAL_SCORES: Record<'beethoven' | 'mozart' | 'bach' | 'vivaldi', ClassicalStep[]> = {
  beethoven: [
    { leadMidi: 76, bassMidi: 48, ms: 460 },
    { leadMidi: 76, bassMidi: 55, ms: 460 },
    { leadMidi: 77, bassMidi: 53, ms: 460 },
    { leadMidi: 79, bassMidi: 55, ms: 460 },
    { leadMidi: 79, bassMidi: 48, ms: 460 },
    { leadMidi: 77, bassMidi: 53, ms: 460 },
    { leadMidi: 76, bassMidi: 55, ms: 460 },
    { leadMidi: 74, bassMidi: 55, ms: 460 },
    { leadMidi: 72, bassMidi: 48, ms: 460 },
    { leadMidi: 72, bassMidi: 52, ms: 460 },
    { leadMidi: 74, bassMidi: 55, ms: 460 },
    { leadMidi: 76, bassMidi: 48, ms: 460 },
    { leadMidi: 76, bassMidi: 55, ms: 680 },
    { leadMidi: 74, bassMidi: 55, ms: 260 },
    { leadMidi: 74, bassMidi: 55, ms: 900 },
  ],
  mozart: [
    { leadMidi: 79, bassMidi: 55, ms: 480 },
    { leadMidi: 74, bassMidi: 55, ms: 240 },
    { leadMidi: 79, bassMidi: 55, ms: 480 },
    { leadMidi: 74, bassMidi: 55, ms: 240 },
    { leadMidi: 79, bassMidi: 55, ms: 240 },
    { leadMidi: 74, bassMidi: 59, ms: 240 },
    { leadMidi: 79, bassMidi: 62, ms: 240 },
    { leadMidi: 83, bassMidi: 59, ms: 240 },
    { leadMidi: 86, bassMidi: 55, ms: 620 },
    { leadMidi: 84, bassMidi: 54, ms: 460 },
    { leadMidi: 81, bassMidi: 57, ms: 240 },
    { leadMidi: 84, bassMidi: 54, ms: 460 },
    { leadMidi: 81, bassMidi: 57, ms: 240 },
    { leadMidi: 84, bassMidi: 50, ms: 240 },
    { leadMidi: 81, bassMidi: 54, ms: 240 },
    { leadMidi: 78, bassMidi: 57, ms: 240 },
    { leadMidi: 81, bassMidi: 54, ms: 240 },
    { leadMidi: 79, bassMidi: 55, ms: 720 },
  ],
  bach: [
    { leadMidi: 76, bassMidi: 48, ms: 960 },
    { leadMidi: 77, bassMidi: 47, ms: 480 },
    { leadMidi: 76, bassMidi: 45, ms: 480 },
    { leadMidi: 74, bassMidi: 43, ms: 620 },
    { leadMidi: 72, bassMidi: 41, ms: 480 },
    { leadMidi: 71, bassMidi: 40, ms: 480 },
    { leadMidi: 74, bassMidi: 45, ms: 760 },
    { leadMidi: 72, bassMidi: 43, ms: 480 },
    { leadMidi: 69, bassMidi: 41, ms: 680 },
    { leadMidi: 71, bassMidi: 43, ms: 480 },
    { leadMidi: 72, bassMidi: 48, ms: 920 },
  ],
  vivaldi: [
    { leadMidi: 76, bassMidi: 52, ms: 380 },
    { leadMidi: 80, bassMidi: 52, ms: 320 },
    { leadMidi: 80, bassMidi: 56, ms: 320 },
    { leadMidi: 80, bassMidi: 59, ms: 320 },
    { leadMidi: 78, bassMidi: 56, ms: 220 },
    { leadMidi: 76, bassMidi: 52, ms: 220 },
    { leadMidi: 83, bassMidi: 59, ms: 760 },
    { leadMidi: 83, bassMidi: 59, ms: 220 },
    { leadMidi: 81, bassMidi: 57, ms: 220 },
    { leadMidi: 80, bassMidi: 56, ms: 340 },
    { leadMidi: 80, bassMidi: 52, ms: 320 },
    { leadMidi: 80, bassMidi: 56, ms: 320 },
    { leadMidi: 78, bassMidi: 54, ms: 220 },
    { leadMidi: 76, bassMidi: 52, ms: 220 },
    { leadMidi: 83, bassMidi: 59, ms: 760 },
  ],
};

const STORAGE_KEY = 'velumiratio_statue_playlist';

export interface StatueAudioSnapshot {
  playlist: StatueTrack[];
  currentTrack: StatueTrack;
  isPlaying: boolean;
  volume: number;
  errorNotice: string | null;
}

type Listener = (snap: StatueAudioSnapshot) => void;

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class ViolinStatueAudioEngine {
  private playlist: StatueTrack[] = [];
  private currentIdx = 0;
  private isPlaying = false;
  private volume = 0.72;
  private errorNotice: string | null = null;
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private htmlAudio: HTMLAudioElement | null = null;
  private loadedTrackId: string | null = null;
  private synthTimer: number | null = null;
  private synthStepIdx = 0;
  private listeners = new Set<Listener>();

  constructor() {
    this.playlist = this.loadPlaylist();
    if (typeof window !== 'undefined') {
      const audio = new Audio();
      audio.onended = () => this.next();
      audio.onerror = () => {
        this.errorNotice = 'Could not decode this audio file — try an MP3 or WAV track.';
        this.isPlaying = false;
        this.emit();
      };
      this.htmlAudio = audio;
    }
  }

  private loadPlaylist(): StatueTrack[] {
    if (typeof localStorage === 'undefined') return [...DEFAULT_STATUE_TRACKS];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [...DEFAULT_STATUE_TRACKS];
      const uploaded = JSON.parse(raw) as StatueTrack[];
      const cleanUploaded = Array.isArray(uploaded)
        ? uploaded.filter((t) => t && t.kind === 'uploaded-audio' && t.audioUrl)
        : [];
      return [...cleanUploaded, ...DEFAULT_STATUE_TRACKS];
    } catch {
      return [...DEFAULT_STATUE_TRACKS];
    }
  }

  private persistUploadedTracks() {
    if (typeof localStorage === 'undefined') return;
    try {
      // Persist DataURL-backed tracks safely; skip huge volatile blob: URLs on storage overflow
      const persistable = this.playlist.filter(
        (t) => t.kind === 'uploaded-audio' && t.audioUrl && !t.audioUrl.startsWith('blob:')
      );
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persistable));
    } catch {
      // Ignore quota errors
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  getSnapshot(): StatueAudioSnapshot {
    const currentTrack =
      this.playlist[this.currentIdx] || DEFAULT_STATUE_TRACKS[0];
    return {
      playlist: [...this.playlist],
      currentTrack,
      isPlaying: this.isPlaying,
      volume: this.volume,
      errorNotice: this.errorNotice,
    };
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => {
      this.listeners.delete(fn);
    };
  }

  private clearSynthLoop() {
    if (this.synthTimer !== null) {
      window.clearTimeout(this.synthTimer);
      this.synthTimer = null;
    }
  }

  private playBowedStringVoice(midi: number, durationSec: number, isBass: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const freq = midiToFreq(midi);

    const osc = ctx.createOscillator();
    osc.type = isBass ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);

    // Subtle violin vibrato LFO on lead violin voice
    if (!isBass) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 5.4;
      lfoGain.gain.value = freq * 0.006;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(now + 0.08);
      lfo.stop(now + durationSec + 0.08);
    }

    const formant = ctx.createBiquadFilter();
    formant.type = 'lowpass';
    formant.frequency.value = isBass ? 520 : 2400;
    formant.Q.value = isBass ? 0.8 : 1.6;

    const env = ctx.createGain();
    const peak = isBass ? 0.17 : 0.21;
    env.gain.setValueAtTime(0.0001, now);
    // Smooth string bow attack
    env.gain.linearRampToValueAtTime(peak, now + 0.085);
    env.gain.setValueAtTime(peak * 0.84, now + Math.max(0.1, durationSec - 0.12));
    env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.06);

    osc.connect(formant);
    formant.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + durationSec + 0.08);
  }

  private tickClassicalSynth(pieceKey: 'beethoven' | 'mozart' | 'bach' | 'vivaldi') {
    if (!this.isPlaying) return;
    const score = CLASSICAL_SCORES[pieceKey] || CLASSICAL_SCORES.beethoven;
    const step = score[this.synthStepIdx % score.length];
    const durSec = step.ms / 1000;
    this.playBowedStringVoice(step.leadMidi, durSec * 1.05, false);
    this.playBowedStringVoice(step.bassMidi, durSec * 1.1, true);

    this.synthStepIdx = (this.synthStepIdx + 1) % score.length;
    this.synthTimer = window.setTimeout(() => {
      this.tickClassicalSynth(pieceKey);
    }, step.ms);
  }

  playTrack(trackId?: string) {
    if (trackId) {
      const idx = this.playlist.findIndex((t) => t.id === trackId);
      if (idx !== -1) this.currentIdx = idx;
    }
    this.clearSynthLoop();
    if (this.htmlAudio) {
      this.htmlAudio.pause();
    }
    this.errorNotice = null;

    const track = this.playlist[this.currentIdx] || DEFAULT_STATUE_TRACKS[0];
    this.isPlaying = true;
    this.synthStepIdx = 0;

    if (
      (track.kind === 'uploaded-audio' || track.kind === 'bundled-audio') &&
      track.audioUrl &&
      this.htmlAudio
    ) {
      if (this.loadedTrackId !== track.id) {
        this.htmlAudio.src = track.audioUrl;
        this.loadedTrackId = track.id;
      } else {
        this.htmlAudio.currentTime = 0;
      }
      this.htmlAudio.volume = this.volume;
      this.htmlAudio.play().catch(() => {
        this.errorNotice = 'Tap Play again to allow browser audio playback.';
        this.isPlaying = false;
        this.emit();
      });
    } else {
      this.tickClassicalSynth(track.pieceKey || 'beethoven');
    }
    this.emit();
  }

  playClassical() {
    // Prefer bundled studio classical MP3s, falling back to current classical track
    const curr = this.playlist[this.currentIdx];
    if (curr?.kind !== 'bundled-audio' && curr?.kind !== 'classical-synth') {
      const firstBundled = this.playlist.findIndex((t) => t.kind === 'bundled-audio');
      const firstClassic = this.playlist.findIndex((t) => t.kind === 'classical-synth');
      if (firstBundled !== -1) this.currentIdx = firstBundled;
      else if (firstClassic !== -1) this.currentIdx = firstClassic;
    }
    this.playTrack();
  }

  togglePlay() {
    if (this.isPlaying) {
      this.pause();
    } else {
      const curr = this.playlist[this.currentIdx];
      if (
        (curr?.kind === 'uploaded-audio' || curr?.kind === 'bundled-audio') &&
        curr.audioUrl &&
        this.htmlAudio &&
        this.loadedTrackId === curr.id
      ) {
        this.isPlaying = true;
        this.htmlAudio.play().catch(() => {
          this.isPlaying = false;
          this.emit();
        });
        this.emit();
      } else {
        this.playTrack();
      }
    }
  }

  pause() {
    this.clearSynthLoop();
    if (this.htmlAudio) this.htmlAudio.pause();
    this.isPlaying = false;
    this.emit();
  }

  stop() {
    this.clearSynthLoop();
    if (this.htmlAudio) {
      this.htmlAudio.pause();
      this.htmlAudio.currentTime = 0;
    }
    this.synthStepIdx = 0;
    this.isPlaying = false;
    this.emit();
  }

  next() {
    if (this.playlist.length === 0) return;
    this.currentIdx = (this.currentIdx + 1) % this.playlist.length;
    this.playTrack();
  }

  prev() {
    if (this.playlist.length === 0) return;
    this.currentIdx = (this.currentIdx - 1 + this.playlist.length) % this.playlist.length;
    this.playTrack();
  }

  setVolume(nextVol: number) {
    this.volume = Math.max(0, Math.min(1, nextVol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
    if (this.htmlAudio) {
      this.htmlAudio.volume = this.volume;
    }
    this.emit();
  }

  async addUploadedFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    this.errorNotice = null;
    const added: StatueTrack[] = [];

    for (const file of Array.from(files)) {
      let audioUrl = '';
      if (file.size <= 2_200_000) {
        try {
          audioUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error('Failed to read audio file'));
            reader.readAsDataURL(file);
          });
        } catch {
          // Fall back to ObjectURL below
        }
      }
      if (!audioUrl) {
        audioUrl = URL.createObjectURL(file);
      }

      const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      added.push({
        id: `statue-up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: cleanTitle || 'Uploaded Classical MP3',
        composer: 'Your Statue Upload',
        kind: 'uploaded-audio',
        audioUrl,
      });
    }

    this.playlist = [...added, ...this.playlist];
    this.currentIdx = 0;
    this.persistUploadedTracks();
    this.playTrack();
  }

  deleteTrack(id: string) {
    const idx = this.playlist.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const target = this.playlist[idx];
    if (target.kind !== 'uploaded-audio' && this.playlist.length <= 1) return;
    if (target.audioUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(target.audioUrl);
    }
    const wasCurrent = idx === this.currentIdx;
    this.playlist = this.playlist.filter((t) => t.id !== id);
    if (this.currentIdx >= this.playlist.length) {
      this.currentIdx = Math.max(0, this.playlist.length - 1);
    }
    this.persistUploadedTracks();
    if (wasCurrent) {
      this.stop();
    } else {
      this.emit();
    }
  }
}

export const statueAudioEngine = new ViolinStatueAudioEngine();
