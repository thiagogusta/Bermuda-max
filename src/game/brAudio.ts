import type { WeaponId } from './brTypes';

export class BRAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private windGain: GainNode | null = null;
  private clipCurves = new Map<number, Float32Array<ArrayBuffer>>();
  private muted = false;

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -10;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 4;
        this.compressor.attack.value = 0.002;
        this.compressor.release.value = 0.09;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.68;

        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);

        this.noiseBuffer = this.makeNoise(2.0);
        this.startAmbientWind();
      }
      if (this.ctx.state !== 'running') {
        void this.ctx.resume().catch(() => {
          // Will retry on next user gesture
        });
      }
    } catch {
      // Audio unsupported
    }
  }

  private ensureReady(): boolean {
    if (this.muted) return false;
    if (!this.ctx || !this.noiseBuffer || !this.masterGain) {
      this.unlock();
    }
    if (!this.ctx || !this.noiseBuffer || !this.masterGain) return false;
    if (this.ctx.state !== 'running') {
      void this.ctx.resume().catch(() => {
        // ignore
      });
    }
    return true;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.68, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setWindIntensity(level: number): void {
    if (this.windGain && this.ctx) {
      const target = Math.max(0.025, Math.min(0.24, level));
      this.windGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
    }
  }

  private makeNoise(sec: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.04 * w) / 1.04;
      data[i] = Math.max(-1, Math.min(1, w * 0.72 + last * 0.85));
    }
    return buf;
  }

  private startAmbientWind(): void {
    if (!this.ctx || !this.noiseBuffer || !this.masterGain) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 360;
      f.Q.value = 0.75;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.03;
      src.connect(f);
      f.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      src.start();
    } catch {
      // Ignore wind failure so gunshots still work
    }
  }

  private getClipCurve(amount: number): Float32Array<ArrayBuffer> {
    const key = Math.round(amount * 10);
    const cached = this.clipCurves.get(key);
    if (cached) return cached;
    const samples = 256;
    const curve = new Float32Array(samples) as Float32Array<ArrayBuffer>;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x));
    }
    this.clipCurves.set(key, curve);
    return curve;
  }

  private punchNoise(
    t: number,
    dur: number,
    f0: number,
    f1: number,
    gainAmt: number,
    type: BiquadFilterType,
    q: number,
    drive = 0
  ): void {
    if (!this.ctx || !this.noiseBuffer || !this.masterGain) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = type;
      const safeF0 = Math.max(40, f0);
      const safeF1 = Math.max(40, f1);
      f.frequency.setValueAtTime(safeF0, t);
      if (safeF1 !== safeF0) {
        f.frequency.exponentialRampToValueAtTime(safeF1, t + dur);
      }
      f.Q.setValueAtTime(Math.max(0.1, q), t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(Math.max(0.002, gainAmt), t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      src.connect(f);
      if (drive > 0 && typeof this.ctx.createWaveShaper === 'function') {
        try {
          const shaper = this.ctx.createWaveShaper();
          shaper.curve = this.getClipCurve(drive);
          f.connect(shaper);
          shaper.connect(g);
        } catch {
          f.connect(g);
        }
      } else {
        f.connect(g);
      }
      g.connect(this.masterGain);
      const maxOffset = Math.max(0, this.noiseBuffer.duration - dur - 0.05);
      src.start(t, Math.random() * maxOffset, dur + 0.02);
    } catch {
      // Fallback to basic noise so shot is never silent
      this.noise(t, dur, f0, gainAmt, type, q);
    }
  }

  public playShot(weapon: WeaponId, volume = 1): void {
    if (!this.ensureReady() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const v = Math.max(0.05, volume);

    if (weapon === 'ak47') {
      this.noise(now, 0.16, 1200, 0.95 * v, 'bandpass', 0.5);
      this.noise(now, 0.24, 290, 0.8 * v, 'lowpass', 0.65);
      this.osc(now, 165, 48, 0.12, 'sawtooth', 0.45 * v);
    } else if (weapon === 'xm8') {
      // Iconic Free Fire XM8: razor-sharp futuristic hollow-metallic "ták-ták-ták" snap
      this.punchNoise(now, 0.028, 2900, 1450, 0.82 * v, 'highpass', 0.65, 2.2);
      this.punchNoise(now, 0.095, 1620, 760, 1.0 * v, 'bandpass', 1.45, 2.8);
      this.punchNoise(now, 0.12, 460, 175, 0.72 * v, 'lowpass', 0.85, 1.4);
      this.osc(now, 255, 62, 0.075, 'triangle', 0.48 * v);
      this.osc(now, 1140, 680, 0.036, 'sine', 0.22 * v);
      this.punchNoise(now + 0.034, 0.085, 1080, 520, 0.3 * v, 'bandpass', 1.1);
    } else if (weapon === 'm4a1' || weapon === 'scar') {
      this.noise(now, 0.13, 1550, 0.9 * v, 'bandpass', 0.62);
      this.noise(now, 0.2, 340, 0.68 * v, 'lowpass', 0.7);
      this.osc(now, 195, 58, 0.1, 'triangle', 0.42 * v);
    } else if (weapon === 'ump') {
      // Iconic Free Fire UMP: dry, tight, boxy/woody .45 ACP "puh-tuh-tuh" rhythmic clack
      this.punchNoise(now, 0.024, 2350, 1180, 0.74 * v, 'highpass', 0.75, 2.5);
      this.punchNoise(now, 0.065, 920, 460, 1.08 * v, 'bandpass', 1.55, 3.2);
      this.punchNoise(now, 0.078, 360, 140, 0.62 * v, 'lowpass', 0.9, 1.5);
      this.osc(now, 238, 72, 0.058, 'triangle', 0.52 * v);
      this.punchNoise(now + 0.024, 0.03, 2680, 1950, 0.28 * v, 'bandpass', 2.2);
      this.osc(now + 0.022, 640, 290, 0.026, 'square', 0.1 * v);
    } else if (weapon === 'mp40') {
      this.noise(now, 0.075, 2250, 0.62 * v, 'bandpass', 0.95);
      this.osc(now, 260, 92, 0.06, 'triangle', 0.36 * v);
    } else if (weapon === 'desert') {
      // Iconic Free Fire Desert Eagle: thunderous booming hand-cannon "BÁÁM!" + steel slide + canyon tail
      this.punchNoise(now, 0.055, 2600, 900, 1.15 * v, 'highpass', 0.55, 3.8);
      this.punchNoise(now, 0.2, 1280, 390, 1.25 * v, 'bandpass', 0.85, 3.5);
      this.punchNoise(now, 0.28, 340, 95, 1.12 * v, 'lowpass', 0.65, 2.2);
      this.osc(now, 290, 38, 0.2, 'sawtooth', 0.66 * v);
      this.osc(now, 142, 34, 0.24, 'sine', 0.74 * v);
      this.punchNoise(now + 0.038, 0.055, 2950, 1650, 0.44 * v, 'bandpass', 2.4, 1.5);
      this.osc(now + 0.032, 1680, 980, 0.048, 'triangle', 0.18 * v);
      this.punchNoise(now + 0.105, 0.32, 820, 310, 0.36 * v, 'bandpass', 0.95);
    } else if (weapon === 'm1014' || weapon === 'm1887') {
      this.noise(now, 0.34, 880, 1.15 * v, 'lowpass', 0.55);
      this.noise(now, 0.16, 2100, 0.65 * v, 'highpass', 0.7);
      this.osc(now, 120, 30, 0.24, 'sawtooth', 0.72 * v);
    } else if (weapon === 'awm') {
      this.noise(now, 0.46, 1450, 1.3 * v, 'lowpass', 0.42);
      this.osc(now, 420, 38, 0.34, 'sawtooth', 0.72 * v);
      this.noise(now + 0.14, 0.38, 650, 0.32 * v, 'bandpass', 1.1);
    } else if (weapon === 'pan') {
      this.osc(now, 980, 620, 0.16, 'triangle', 0.45 * v);
      this.osc(now, 1460, 980, 0.12, 'sine', 0.28 * v);
    } else {
      // G18
      this.noise(now, 0.09, 1900, 0.62 * v, 'bandpass', 0.85);
      this.osc(now, 230, 82, 0.06, 'triangle', 0.34 * v);
    }
  }

  public playWeaponSwitch(): void {
    if (!this.ensureReady() || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Snappy Free Fire tactical weapon-draw click-clack
    this.punchNoise(now, 0.032, 2400, 1300, 0.28, 'bandpass', 2.1);
    this.osc(now, 760, 420, 0.035, 'triangle', 0.14);
    this.punchNoise(now + 0.042, 0.045, 1950, 980, 0.34, 'bandpass', 1.8);
    this.osc(now + 0.045, 1180, 620, 0.04, 'sine', 0.13);
  }

  public playHeadshot(killed: boolean): void {
    if (!this.ensureReady() || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Crisp satisfying Free Fire "CAPA!" double ping
    this.osc(now, 1980, 1540, 0.09, 'sine', 0.42);
    this.osc(now + 0.03, 2940, 2240, 0.12, 'triangle', 0.32);
    if (killed) this.playKillConfirm();
  }

  public playHit(killed: boolean): void {
    if (!this.ensureReady() || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.osc(now, 1120, 640, 0.045, 'triangle', 0.24);
    if (killed) this.playKillConfirm();
  }

  public playKillConfirm(): void {
    if (!this.ensureReady() || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.osc(now + 0.04, 680, 210, 0.18, 'sawtooth', 0.25);
    this.osc(now + 0.05, 1320, 1760, 0.14, 'sine', 0.2);
  }

  public playGlooDeploy(): void {
    if (!this.ctx || !this.noiseBuffer || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.noise(now, 0.22, 2400, 0.55, 'bandpass', 1.4);
    this.osc(now, 260, 640, 0.16, 'sine', 0.34);
    this.osc(now + 0.08, 920, 380, 0.14, 'triangle', 0.25);
  }

  public playParachuteOpen(): void {
    if (!this.ctx || !this.noiseBuffer || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.noise(now, 0.38, 420, 0.72, 'lowpass', 0.9);
    this.osc(now, 180, 58, 0.22, 'triangle', 0.35);
  }

  public playExplosion(distance: number): void {
    if (!this.ctx || !this.noiseBuffer || !this.masterGain || this.muted) return;
    const vol = Math.max(0.22, Math.min(1.0, 26 / (distance + 7)));
    const now = this.ctx.currentTime;
    this.noise(now, 0.85, 300, 1.45 * vol, 'lowpass', 0.55);
    this.noise(now, 0.25, 1100, 0.65 * vol, 'bandpass', 0.8);
    this.osc(now, 125, 22, 0.62, 'sawtooth', 0.92 * vol);
  }

  public playGrenadeThrow(): void {
    if (!this.ctx || !this.noiseBuffer || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.osc(now, 1450, 920, 0.04, 'triangle', 0.16);
    this.noise(now + 0.03, 0.14, 980, 0.34, 'bandpass', 0.9);
    this.osc(now + 0.04, 240, 520, 0.1, 'sine', 0.14);
  }

  public playGrenadeBounce(distance: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const vol = Math.max(0.08, Math.min(0.45, 12 / (distance + 5)));
    const now = this.ctx.currentTime;
    this.osc(now, 1380, 760, 0.045, 'triangle', vol);
    this.osc(now + 0.01, 2100, 1400, 0.035, 'sine', vol * 0.55);
  }

  public playSmokeHiss(distance: number): void {
    if (!this.ctx || !this.noiseBuffer || !this.masterGain || this.muted) return;
    const vol = Math.max(0.14, Math.min(0.9, 20 / (distance + 6)));
    const now = this.ctx.currentTime;
    this.noise(now, 0.26, 2200, 0.55 * vol, 'bandpass', 1.2);
    this.noise(now + 0.05, 2.0, 1200, 0.45 * vol, 'highpass', 0.65);
  }

  public playFlashBang(distance: number): void {
    if (!this.ctx || !this.noiseBuffer || !this.masterGain || this.muted) return;
    const vol = Math.max(0.18, Math.min(1.0, 22 / (distance + 6)));
    const now = this.ctx.currentTime;
    this.noise(now, 0.26, 2900, 1.05 * vol, 'highpass', 0.5);
    this.osc(now, 3200, 2400, 0.95, 'sine', 0.22 * vol);
    this.osc(now, 150, 46, 0.16, 'sawtooth', 0.5 * vol);
  }

  public playPickup(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.osc(now, 580, 760, 0.07, 'sine', 0.2);
    this.osc(now + 0.06, 860, 1120, 0.09, 'sine', 0.18);
  }

  public playHealDone(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.osc(now, 523, 659, 0.12, 'sine', 0.25);
    this.osc(now + 0.1, 659, 784, 0.15, 'sine', 0.25);
    this.osc(now + 0.2, 784, 1046, 0.22, 'sine', 0.24);
  }

  public playReload(done: boolean): void {
    if (!this.ensureReady() || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.noise(now, 0.06, done ? 2100 : 1500, 0.28, 'bandpass', 2.0);
    this.osc(now + 0.04, done ? 680 : 420, done ? 360 : 220, 0.06, 'triangle', 0.18);
  }

  public playPlayerHurt(): void {
    if (!this.ctx || !this.noiseBuffer || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.osc(now, 210, 56, 0.14, 'triangle', 0.45);
    this.noise(now, 0.08, 720, 0.28, 'bandpass', 1.2);
  }

  public playBooyahFanfare(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.osc(now + i * 0.12, f, f * 1.01, 0.36, 'triangle', 0.28);
    });
  }

  private noise(
    t: number,
    dur: number,
    freq: number,
    gainAmt: number,
    type: BiquadFilterType,
    q: number
  ): void {
    if (!this.ctx || !this.noiseBuffer || !this.masterGain) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(Math.max(40, freq), t);
      f.Q.setValueAtTime(Math.max(0.1, q), t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(Math.max(0.001, gainAmt), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.masterGain);
      const maxOffset = Math.max(0, this.noiseBuffer.duration - dur - 0.05);
      src.start(t, Math.random() * maxOffset, dur + 0.02);
    } catch {
      // ignore transient audio node error
    }
  }

  private osc(
    t: number,
    f0: number,
    f1: number,
    dur: number,
    type: OscillatorType,
    gainAmt: number
  ): void {
    if (!this.ctx || !this.masterGain) return;
    try {
      const o = this.ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(Math.max(20, f0), t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(Math.max(0.001, gainAmt), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(this.masterGain);
      o.start(t);
      o.stop(t + dur + 0.01);
    } catch {
      // ignore transient audio node error
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
