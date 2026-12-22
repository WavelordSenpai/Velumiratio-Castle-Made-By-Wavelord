// Dedicated, isolated Web Audio engine for Gift Tree & Birthday Tree.
// Uses its own AudioContext so it NEVER clashes with Car Music, Gramophone, Piano, Violin, or Bells Machine.

class SeasonalAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private loopTimer: number | null = null;
  private muted = false;
  private playingTrack = false;
  private analyser: AnalyserNode | null = null;

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.35, this.ctx.currentTime, 0.06);
    }
    if (this.muted) this.stopAll();
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.master.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  private pluck(freq: number, delay = 0, dur = 0.85, type: OscillatorType = 'triangle', vol = 0.14): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.04);
  }

  playUnlockFanfare(isBirthday = false): void {
    if (!this.ensureContext()) return;
    const notes = isBirthday
      ? [392, 440, 493.88, 587.33, 659.25, 783.99]
      : [293.66, 369.99, 440, 587.33, 739.99, 880];
    notes.forEach((f, i) => {
      this.pluck(f, i * 0.1, 1.4, 'sine', 0.16);
      this.pluck(f * 2, i * 0.1, 0.9, 'triangle', 0.06);
    });
  }

  playAmbientChime(isBirthday = false): void {
    if (this.muted || !this.ensureContext()) return;
    this.stopAmbient();
    const motif = isBirthday
      ? [392, 392, 440, 392, 523.25, 493.88]
      : [293.66, 349.23, 440, 392, 329.63, 293.66];
    let step = 0;
    const run = () => {
      if (this.muted || this.playingTrack) return;
      this.pluck(motif[step % motif.length], 0, 1.5, 'triangle', 0.075);
      if (step % 2 === 0) this.pluck(motif[step % motif.length] * 2, 0.25, 1.1, 'sine', 0.035);
      step++;
      this.loopTimer = window.setTimeout(run, 1150);
    };
    run();
  }

  playDualBladesTrack(onEnded?: () => void): void {
    if (!this.ensureContext()) return;
    this.stopAll();
    this.playingTrack = true;
    // Ambient lute + crystalline blade chimes (D minor / F major cinematic arc)
    const seq: Array<[number, number, number]> = [
      [146.83, 0.0, 2.2], [293.66, 0.0, 1.4], [440, 0.4, 1.1], [523.25, 0.85, 1.2],
      [659.25, 1.35, 1.4], [587.33, 1.9, 1.6], [174.61, 2.5, 2.2], [349.23, 2.5, 1.3],
      [523.25, 2.95, 1.2], [659.25, 3.4, 1.3], [783.99, 3.9, 1.5], [698.46, 4.45, 1.6],
      [196.0, 5.1, 2.4], [392.0, 5.1, 1.4], [587.33, 5.55, 1.3], [880.0, 6.1, 1.8],
      [783.99, 6.75, 1.5], [659.25, 7.35, 1.8], [146.83, 8.1, 2.8], [293.66, 8.1, 2.4],
      [440.0, 8.5, 2.2], [587.33, 9.0, 2.6],
    ];
    seq.forEach(([f, d, len]) => {
      this.pluck(f, d, len, f < 220 ? 'triangle' : 'sine', f < 220 ? 0.14 : 0.1);
    });
    this.loopTimer = window.setTimeout(() => {
      this.playingTrack = false;
      onEnded?.();
    }, 11500);
  }

  getVisualizerBars(count = 16): number[] {
    if (!this.analyser || this.muted) return Array(count).fill(0.12);
    const arr = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(arr);
    return Array.from({ length: count }, (_, i) => {
      const idx = Math.floor((i / count) * arr.length);
      return Math.max(0.12, arr[idx] / 255);
    });
  }

  stopAmbient(): void {
    if (this.loopTimer !== null) {
      window.clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
  }

  stopAll(): void {
    this.playingTrack = false;
    this.stopAmbient();
  }

  dispose(): void {
    this.stopAll();
    if (this.ctx) {
      this.ctx.suspend().catch(() => {});
    }
  }
}

export const seasonalAudio = new SeasonalAudioEngine();
