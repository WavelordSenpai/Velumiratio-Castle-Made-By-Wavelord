// Shared Universal Car Music + Lights Engine
// ONE single audio/playlist/lights controller shared by EVERY car:
// Miata MX-5 (Red + Purple), McLaren 720S, Toothless (later), and all future cars.

export type CarId = 'miata' | 'mclaren';

export interface CarMusicTrack {
  id: string;
  title: string;
  artist: string;
  kind: 'mp3' | 'synth';
  src?: string;
  bpm?: number;
  freqs?: number[];
}

export const UNIVERSAL_CAR_PLAYLIST: CarMusicTrack[] = [
  {
    id: 'hislerim',
    title: 'Serhat Durmuş — Hislerim (ft. Zerrin)',
    artist: 'Featured Track',
    kind: 'mp3',
    src: '/assets/aistudio/Serhat_Durmus_-_Hislerim__ft._Zerrin__262034ec.mp3',
  },
  {
    id: 'clair-de-lune',
    title: 'Clair de Lune (Studio Version)',
    artist: 'Claude Debussy',
    kind: 'mp3',
    src: '/assets/aistudio/Clair_de_Lune__Studio_Version__2cb57098.mp3',
  },
  {
    id: 'caprice-24',
    title: 'Caprice No. 24',
    artist: 'Niccolò Paganini',
    kind: 'mp3',
    src: '/assets/aistudio/Niccol__Paganini_-_Caprice_No._24_002b06ef.mp3',
  },
  {
    id: 'swan-lake',
    title: 'Swan Lake (Swan Theme)',
    artist: 'Pyotr Ilyich Tchaikovsky',
    kind: 'mp3',
    src: '/assets/aistudio/Tchaikovsky_-_Swan_Lake__Swan_Theme__7672cd66.mp3',
  },
  {
    id: 'night-drive',
    title: 'Midnight Cruise',
    artist: 'Velumiratio Studio',
    kind: 'synth',
    bpm: 92,
    freqs: [110, 130.8, 164.8, 146.8],
  },
  {
    id: 'trini-bass',
    title: 'Port of Spain Drift',
    artist: 'Velumiratio Studio',
    kind: 'synth',
    bpm: 108,
    freqs: [98, 123.5, 146.8, 130.8],
  },
  {
    id: 'baccara-noir',
    title: 'Black Baccara Noir',
    artist: 'Velumiratio Studio',
    kind: 'synth',
    bpm: 78,
    freqs: [82.4, 110, 123.5, 98],
  },
];

export interface UniversalCarMechState {
  paintId: string;
  headlightsOn: boolean;
  underglowOn: boolean;
  underglowBrightness: number;
  leftDoorOpen: boolean;
  rightDoorOpen: boolean;
  roofOpen: boolean; // convertible soft-top: true = folded down, false = up & latched
  talkPulseId: number;
}

export interface UniversalCarSnapshot {
  activeCarId: CarId;
  currentTrackId: string;
  currentTrack: CarMusicTrack;
  isPlaying: boolean;
  volume: number;
  musicReactive: boolean;
  audioError: string | null;
  cars: Record<CarId, UniversalCarMechState>;
}

export const CAR_LABELS: Record<CarId, string> = {
  miata: 'Mazda Miata MX-5 ND',
  mclaren: 'McLaren 720S',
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
    talkPulseId: 0,
  },
};

type Listener = (snapshot: UniversalCarSnapshot) => void;

class UniversalCarAudioEngine {
  private activeCarId: CarId = 'miata';
  private currentTrackId: string = UNIVERSAL_CAR_PLAYLIST[0].id;
  private isPlaying = false;
  private volume = 0.8;
  private musicReactive = true;
  private audioError: string | null = null;
  private cars: Record<CarId, UniversalCarMechState> = {
    miata: { ...DEFAULT_CAR_STATES.miata },
    mclaren: { ...DEFAULT_CAR_STATES.mclaren },
  };

  private listeners = new Set<Listener>();
  private audioEl: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaSrcConnected = false;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private synthTimer: number | null = null;
  private synthStep = 0;
  private synthBeatPulse = 0;
  private currentMp3Src = '';

  private getTrackById(id: string): CarMusicTrack {
    return UNIVERSAL_CAR_PLAYLIST.find((t) => t.id === id) ?? UNIVERSAL_CAR_PLAYLIST[0];
  }

  public getSnapshot(): UniversalCarSnapshot {
    return {
      activeCarId: this.activeCarId,
      currentTrackId: this.currentTrackId,
      currentTrack: this.getTrackById(this.currentTrackId),
      isPlaying: this.isPlaying,
      volume: this.volume,
      musicReactive: this.musicReactive,
      audioError: this.audioError,
      cars: {
        miata: { ...this.cars.miata },
        mclaren: { ...this.cars.mclaren },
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
      el.volume = this.volume;
      el.addEventListener('ended', () => {
        this.nextTrack();
      });
      el.addEventListener('error', () => {
        this.audioError = 'Could not load car audio track in this browser.';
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

  private stopSynthTimer() {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
  }

  private startSynth(track: CarMusicTrack) {
    this.stopSynthTimer();
    const ctx = this.ensureAudioContext();
    if (!ctx || !this.analyser) return;
    const freqs = track.freqs ?? [110, 130.8, 164.8, 146.8];
    const bpm = track.bpm ?? 92;

    const playNote = () => {
      if (!this.audioCtx || !this.analyser) return;
      const c = this.audioCtx;
      const now = c.currentTime;
      const f = freqs[this.synthStep % freqs.length];
      this.synthStep += 1;
      this.synthBeatPulse = 1.0;

      const osc = c.createOscillator();
      const sub = c.createOscillator();
      const filter = c.createBiquadFilter();
      const gain = c.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      sub.type = 'sine';
      sub.frequency.setValueAtTime(f * 0.5, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.11 * Math.max(0.08, this.volume), now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(this.analyser);

      osc.start(now);
      sub.start(now);
      osc.stop(now + 0.6);
      sub.stop(now + 0.6);
    };

    playNote();
    const intervalMs = Math.round((60 / bpm) * 1000);
    this.synthTimer = window.setInterval(playNote, intervalMs);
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
    const track = this.getTrackById(trackId);
    const sameTrack = track.id === this.currentTrackId;
    this.currentTrackId = track.id;
    this.audioError = null;
    this.stopSynthTimer();

    if (track.kind === 'mp3' && track.src) {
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
          this.audioError = 'Tap Play again to allow audio playback in your browser.';
          this.emit();
        });
      }
    } else {
      if (this.audioEl) {
        this.audioEl.pause();
      }
      this.synthStep = 0;
      this.startSynth(track);
      this.isPlaying = true;
      this.emit();
    }
  }

  public togglePlayPause(carId?: CarId) {
    if (carId) this.activeCarId = carId;
    const track = this.getTrackById(this.currentTrackId);

    if (this.isPlaying) {
      this.pause();
      return;
    }

    // Resume exact same song from where it left off!
    this.audioError = null;
    if (track.kind === 'mp3' && track.src) {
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
          this.audioError = 'Tap Play again to allow audio playback in your browser.';
          this.emit();
        });
      }
    } else {
      if (this.audioEl) this.audioEl.pause();
      this.startSynth(track);
      this.isPlaying = true;
      this.emit();
    }
  }

  public pause() {
    this.stopSynthTimer();
    if (this.audioEl) {
      this.audioEl.pause();
    }
    this.synthBeatPulse = 0;
    this.isPlaying = false;
    this.emit();
  }

  public stop() {
    this.stopSynthTimer();
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
    }
    this.synthBeatPulse = 0;
    this.isPlaying = false;
    this.emit();
  }

  public nextTrack() {
    const idx = UNIVERSAL_CAR_PLAYLIST.findIndex((t) => t.id === this.currentTrackId);
    const next = UNIVERSAL_CAR_PLAYLIST[(idx + 1) % UNIVERSAL_CAR_PLAYLIST.length];
    this.playTrack(next.id);
  }

  public prevTrack() {
    const track = this.getTrackById(this.currentTrackId);
    // If more than 3 seconds into an MP3 track, restart it first like a real car stereo
    if (track.kind === 'mp3' && this.audioEl && this.audioEl.currentTime > 3) {
      this.audioEl.currentTime = 0;
      if (!this.isPlaying) {
        this.togglePlayPause();
      }
      this.emit();
      return;
    }
    const idx = UNIVERSAL_CAR_PLAYLIST.findIndex((t) => t.id === this.currentTrackId);
    const prev =
      UNIVERSAL_CAR_PLAYLIST[(idx - 1 + UNIVERSAL_CAR_PLAYLIST.length) % UNIVERSAL_CAR_PLAYLIST.length];
    this.playTrack(prev.id);
  }

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.audioEl) {
      this.audioEl.volume = this.volume;
    }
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
  public getBeatEnergy(carId: CarId, dt: number): number {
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
    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(0.1, dt) : 0;
    if (this.synthBeatPulse > 0.01) {
      beatEnergy = Math.max(beatEnergy, this.synthBeatPulse);
      this.synthBeatPulse = Math.max(0, this.synthBeatPulse - safeDt * 2.8);
    }
    // Gentle rhythmic floor while playing so lights visibly breathe even during quiet MP3 intros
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
      // Friendly crisp roadster double-chirp
      playChirp(0.0, 523.25, 659.25);
      playChirp(0.22, 587.33, 783.99);
    } else {
      playChirp(0.0, 440, 554.37);
      playChirp(0.24, 523.25, 659.25);
    }
  }
}

export const universalCarAudioEngine = new UniversalCarAudioEngine();
