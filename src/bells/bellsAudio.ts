/* ==========================================================================
   BELLS OF VELUMIRATIO — SOFT MEDIEVAL LUTE + BELL CHIME AUDIO ENGINE
   Pure Web Audio synthesis · Zero external MP3s · Independent Mute
   Completely isolated from Car Universal Audio, Gramophone, Piano, & Violin
   ========================================================================== */

class BellsAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playLutePluck(freq: number, delaySec = 0, duration = 0.45, gainAmt = 0.08): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainAmt, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + duration + 0.02);
    osc2.stop(now + duration + 0.02);
  }

  private playBellHarmonic(freq: number, delaySec = 0, duration = 0.9, gainAmt = 0.09): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const ratios = [1, 2.0, 2.756];
    ratios.forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, now);
      const amp = gainAmt / (idx + 1.15);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration / (1 + idx * 0.45));
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    });
  }

  public playSpinStart(): void {
    this.playLutePluck(293.66, 0, 0.25, 0.06); // D4
    this.playLutePluck(369.99, 0.06, 0.28, 0.055); // F#4
  }

  public playReelStop(reelIndex: number): void {
    const notes = [220, 246.94, 293.66, 329.63, 392.0];
    this.playLutePluck(notes[reelIndex % notes.length], 0, 0.16, 0.045);
  }

  public playSmallWin(): void {
    this.playLutePluck(392.0, 0, 0.35, 0.07);
    this.playLutePluck(493.88, 0.08, 0.4, 0.07);
    this.playBellHarmonic(587.33, 0.14, 0.65, 0.055);
  }

  public playBellLand(kind: 'teal' | 'gold' | 'purple' | 'black' | 'coin' | 'scroll'): void {
    const freqMap = {
      teal: 1046.5, // C6 shimmering
      gold: 880.0, // A5 royal
      purple: 659.25, // E5
      black: 523.25, // C5
      coin: 783.99, // G5
      scroll: 987.77, // B5
    };
    this.playBellHarmonic(freqMap[kind], 0, kind === 'teal' ? 1.25 : 0.75, kind === 'teal' ? 0.11 : 0.08);
  }

  public playBonusTrigger(): void {
    this.playBellHarmonic(587.33, 0, 0.9, 0.09);
    this.playBellHarmonic(739.99, 0.12, 1.0, 0.09);
    this.playBellHarmonic(880.0, 0.24, 1.2, 0.1);
    this.playLutePluck(293.66, 0.04, 0.6, 0.07);
    this.playLutePluck(440.0, 0.18, 0.7, 0.07);
  }

  public playGrandFanfare(): void {
    const chord = [587.33, 739.99, 880.0, 1174.66, 1479.98];
    chord.forEach((f, i) => {
      this.playBellHarmonic(f, i * 0.11, 2.2, 0.1);
      this.playLutePluck(f * 0.5, i * 0.11 + 0.04, 0.9, 0.07);
    });
    // Celebratory reprise
    this.playBellHarmonic(1174.66, 0.95, 2.0, 0.11);
    this.playBellHarmonic(1760.0, 1.15, 2.2, 0.09);
  }
}

export const bellsAudio = new BellsAudioEngine();
