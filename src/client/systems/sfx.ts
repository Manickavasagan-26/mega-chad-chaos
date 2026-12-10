// Tiny WebAudio synth: chiptune sound effects and a looping bass/arp track.
// No audio files to ship, and it all stays crunchy like the pixel art.

type Wave = OscillatorType;

class Synth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private track = -1;
  private seqStep = 0;
  private nextNote = 0;
  muted = false;

  /** Must be called from a user gesture. Safe to call repeatedly. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.22;
      this.musicGain.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
    return this.muted;
  }

  private tone(freq: number, dur: number, type: Wave, vol: number, slideTo?: number, delay = 0, out?: AudioNode): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(out ?? this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, filterFreq: number, delay = 0, type: BiquadFilterType = 'lowpass'): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noiseBuf) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  punch(): void { this.noise(0.08, 0.5, 1800); this.tone(140, 0.09, 'square', 0.25, 60); }
  kick(): void { this.noise(0.12, 0.55, 1200); this.tone(110, 0.14, 'square', 0.3, 45); }
  whoosh(): void { this.noise(0.15, 0.18, 2600, 0, 'bandpass'); }
  hitEnemy(): void { this.noise(0.1, 0.45, 3000); this.tone(220, 0.08, 'sawtooth', 0.15, 90); }
  charge(): void { this.tone(180, 0.5, 'sawtooth', 0.12, 720); this.tone(360, 0.5, 'square', 0.06, 1440); }
  shot(): void { this.tone(880, 0.22, 'square', 0.14, 220); this.noise(0.18, 0.2, 5000, 0, 'highpass'); }
  quake(): void { this.noise(0.9, 0.8, 220); this.tone(70, 0.8, 'sine', 0.6, 28); this.tone(55, 0.6, 'square', 0.18, 30, 0.05); }
  stomp(): void { this.noise(1.1, 0.9, 160); this.tone(48, 1.0, 'sine', 0.75, 22); }
  step(): void { this.noise(0.18, 0.3, 120); this.tone(40, 0.2, 'sine', 0.35, 25); }
  hurt(): void { this.tone(420, 0.25, 'square', 0.22, 110); this.noise(0.1, 0.3, 2000); }
  enemyDie(): void { this.noise(0.35, 0.35, 900); this.tone(300, 0.3, 'triangle', 0.2, 80); }
  vapor(): void { this.noise(0.6, 0.18, 4000, 0, 'highpass'); }
  pickup(): void { this.tone(880, 0.08, 'square', 0.15); this.tone(1320, 0.12, 'square', 0.15, undefined, 0.07); }
  coin(): void { this.tone(988, 0.06, 'square', 0.14); this.tone(1568, 0.16, 'square', 0.14, undefined, 0.06); }
  flex(): void { this.tone(220, 0.12, 'sawtooth', 0.15, 330); this.tone(330, 0.18, 'sawtooth', 0.15, 495, 0.1); }
  jump(): void { this.tone(260, 0.14, 'square', 0.12, 520); }
  bounce(): void { this.tone(200, 0.25, 'square', 0.16, 900); }
  door(): void { this.tone(90, 0.7, 'sawtooth', 0.12, 140); this.noise(0.5, 0.15, 600); }
  crack(): void { this.noise(0.25, 0.5, 1400); this.tone(160, 0.2, 'square', 0.15, 70); }
  blip(): void { this.tone(640 + Math.random() * 80, 0.03, 'square', 0.05); }
  bossBlip(): void { this.tone(120 + Math.random() * 20, 0.05, 'sawtooth', 0.07); }
  fanfare(): void {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'square', 0.14, undefined, i * 0.12));
  }
  gameOver(): void {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.2, undefined, i * 0.2));
  }

  // ------------------------------------------------------------- music ---
  private static readonly TRACKS: { bpm: number; bass: number[]; lead: number[]; wave: Wave }[] = [
    // peaceful: bouncy major
    { bpm: 132, wave: 'triangle', bass: [45, 45, 52, 45, 48, 48, 55, 48, 43, 43, 50, 43, 47, 47, 52, 50], lead: [69, 0, 72, 76, 0, 74, 72, 0, 71, 0, 67, 71, 74, 0, 72, 0] },
    // medium: driving minor
    { bpm: 144, wave: 'square', bass: [40, 40, 47, 40, 43, 43, 50, 43, 38, 38, 45, 38, 42, 42, 47, 45], lead: [64, 0, 67, 0, 71, 69, 67, 0, 62, 0, 66, 0, 69, 67, 66, 64] },
    // deep: tense
    { bpm: 150, wave: 'square', bass: [33, 33, 40, 33, 34, 34, 41, 34, 31, 31, 38, 31, 32, 32, 39, 36], lead: [57, 0, 60, 63, 0, 62, 60, 0, 58, 0, 62, 65, 0, 63, 62, 0] },
    // boss
    { bpm: 168, wave: 'sawtooth', bass: [28, 40, 28, 40, 29, 41, 29, 41, 31, 43, 31, 43, 27, 39, 30, 42], lead: [64, 63, 64, 0, 67, 66, 67, 0, 70, 69, 70, 0, 72, 71, 70, 67] },
    // mountain: epic climb (dorian)
    { bpm: 138, wave: 'triangle', bass: [38, 38, 45, 38, 36, 36, 43, 36, 34, 34, 41, 34, 36, 36, 43, 45], lead: [62, 0, 65, 69, 71, 0, 69, 65, 64, 0, 67, 71, 72, 71, 69, 67] },
    // hunter boss: war drums
    { bpm: 176, wave: 'sawtooth', bass: [26, 26, 38, 26, 29, 29, 41, 29, 31, 31, 43, 31, 24, 36, 31, 33], lead: [62, 0, 62, 65, 0, 67, 69, 0, 70, 69, 67, 0, 65, 64, 62, 0] },
  ];

  playMusic(track: number): void {
    if (this.track === track) return;
    this.stopMusic();
    this.track = track;
    this.seqStep = 0;
    this.nextNote = 0;
    this.musicTimer = window.setInterval(() => this.schedule(), 50);
  }

  stopMusic(): void {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
    this.track = -1;
  }

  private schedule(): void {
    const ctx = this.ctx;
    const def = Synth.TRACKS[this.track];
    if (!ctx || !def || !this.musicGain || ctx.state !== 'running') return;
    const stepDur = 60 / def.bpm / 2;
    if (this.nextNote < ctx.currentTime) this.nextNote = ctx.currentTime + 0.05;
    while (this.nextNote < ctx.currentTime + 0.2) {
      const i = this.seqStep % 16;
      const bar = Math.floor(this.seqStep / 16) % 4;
      const delay = this.nextNote - ctx.currentTime;
      const bass = def.bass[i] ?? 0;
      const lead = def.lead[i] ?? 0;
      const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
      if (bass) this.tone(midi(bass), stepDur * 0.9, def.wave, 0.5, undefined, delay, this.musicGain);
      if (lead && bar !== 3) this.tone(midi(lead + (bar === 2 ? 12 : 0)), stepDur * 0.8, 'square', 0.16, undefined, delay, this.musicGain);
      if (i % 4 === 0) this.tone(55, 0.12, 'sine', 0.6, 30, delay, this.musicGain);
      if (i % 4 === 2) this.noiseAt(delay, 0.05);
      this.seqStep++;
      this.nextNote += stepDur;
    }
  }

  private noiseAt(delay: number, dur: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuf || !this.musicGain) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6000;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(this.musicGain);
    src.start(t);
    src.stop(t + dur + 0.01);
  }
}

export const sfx = new Synth();
