import type { PlayerRarity, TimingGrade } from '@pitchcraft/engine';

export interface SoundEngineApi {
  unlock(): Promise<void>;
  setEnabled(enabled: boolean): void;
  isEnabled(): boolean;
  setVolume(volume: number): void; // clamped 0..1
  playBatCrack(intensity?: number, timingGrade?: TimingGrade): void;
  playSnick(): void;
  playPadImpact(): void;
  playTimber(): void;
  playBounce(surface?: 'TURF' | 'ROUGH' | 'CONCRETE'): void;
  playCrowdAmbience(intensity?: number): void;
  stopCrowdAmbience(): void;
  playCrowdCheer(level?: 'FOUR' | 'SIX' | 'WICKET' | 'APPEAL' | 'MILESTONE'): void;
  playDrsBeep(): void;
  playDrsReveal(decision: 'OUT' | 'NOT_OUT'): void;
  playUmpireHorn(): void;
  playCrateOpen(rarity?: PlayerRarity): void;
  playUiTick(): void;
  dispose(): void;
  // Extended ergonomic aliases
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  playPadThud(): void;
  playCrowdRoar(level?: 'FOUR' | 'SIX' | 'WICKET' | 'MILESTONE'): void;
  playCrowdGasp(): void;
  playAppeal(): void;
  playHorn(): void;
  playFootstep(intensity?: number): void;
  startDrsSuspense(): void;
  stopDrsSuspense(): void;
}

type AudioContextConstructor = new () => AudioContext;

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as Window & { webkitAudioContext?: AudioContextConstructor };
  return window.AudioContext ?? win.webkitAudioContext ?? null;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function createNoiseBuffer(
  ctx: AudioContext,
  durationSec: number,
  color: 'white' | 'pink' | 'brown'
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  let lastBrown = 0;

  // Seeded pseudo-random sequence so buffer generation is consistent across sessions
  let seed = 0x9e3779b9;
  const nextRand = (): number => {
    seed = (Math.imul(seed ^ (seed >>> 15), 1 | seed) + 0x6d2b79f5) >>> 0;
    return ((seed ^ (seed >>> 14)) >>> 0) / 2147483648 - 1;
  };

  for (let i = 0; i < length; i++) {
    const white = nextRand();
    if (color === 'white') {
      data[i] = white;
    } else if (color === 'pink') {
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    } else {
      lastBrown = (lastBrown + 0.02 * white) / 1.02;
      data[i] = clamp(lastBrown * 3.5, -1, 1);
    }
  }

  // Crossfade loop ends smoothly to prevent seam clicks
  const fadeSamples = Math.min(Math.floor(sampleRate * 0.06), Math.floor(length * 0.15));
  for (let i = 0; i < fadeSamples; i++) {
    const w = i / fadeSamples;
    data[i] = data[i] * w + data[length - fadeSamples + i] * (1 - w);
  }

  return buffer;
}

class ProceduralSoundEngine implements SoundEngineApi {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseWhite: AudioBuffer | null = null;
  private noisePink: AudioBuffer | null = null;
  private noiseBrown: AudioBuffer | null = null;

  private crowdSource: AudioBufferSourceNode | null = null;
  private crowdGain: GainNode | null = null;
  private crowdDuckGain: GainNode | null = null;
  private crowdLfo: OscillatorNode | null = null;
  private crowdIntensity = 0;

  private drsSuspenseOsc1: OscillatorNode | null = null;
  private drsSuspenseOsc2: OscillatorNode | null = null;
  private drsSuspenseLfo: OscillatorNode | null = null;
  private drsSuspenseGain: GainNode | null = null;

  private enabled = true;
  private volume = 0.85;
  private unlocked = false;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    const Ctor = getAudioContextConstructor();
    if (!Ctor) return null;

    try {
      const ctx = new Ctor();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.16;

      const master = ctx.createGain();
      master.gain.value = this.enabled ? this.volume : 0;

      compressor.connect(master);
      master.connect(ctx.destination);

      this.ctx = ctx;
      this.compressor = compressor;
      this.masterGain = master;
      this.noiseWhite = createNoiseBuffer(ctx, 1.5, 'white');
      this.noisePink = createNoiseBuffer(ctx, 3.0, 'pink');
      this.noiseBrown = createNoiseBuffer(ctx, 3.0, 'brown');
      return ctx;
    } catch {
      return null;
    }
  }

  public async unlock(): Promise<void> {
    if (this.unlocked && this.ctx?.state === 'running') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      // Play silent 1-sample buffer to satisfy iOS/Safari autoplay lock
      const silent = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = silent;
      src.connect(ctx.destination);
      src.start(0);
      this.unlocked = true;
    } catch {
      // Ignore autoplay errors until next user gesture
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(enabled ? this.volume : 0, now, 0.02);
    }
    if (!enabled) {
      this.stopCrowdAmbience();
      this.stopDrsSuspense();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setMuted(muted: boolean): void {
    this.setEnabled(!muted);
  }

  public isMuted(): boolean {
    return !this.enabled;
  }

  public setVolume(volume: number): void {
    this.volume = clamp(volume, 0, 1);
    if (this.masterGain && this.ctx && this.enabled) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.volume, now, 0.025);
    }
  }

  private duckCrowd(duckDb = -3, durationSec = 0.14): void {
    if (!this.crowdDuckGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const targetLinear = Math.pow(10, duckDb / 20);
    this.crowdDuckGain.gain.cancelScheduledValues(now);
    this.crowdDuckGain.gain.setValueAtTime(this.crowdDuckGain.gain.value, now);
    this.crowdDuckGain.gain.linearRampToValueAtTime(targetLinear, now + 0.008);
    this.crowdDuckGain.gain.exponentialRampToValueAtTime(1, now + durationSec);
  }

  public playBatCrack(intensity = 0.85, timingGrade?: TimingGrade): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || !this.noiseWhite || !this.noisePink) return;

    const now = ctx.currentTime;
    const power = clamp(intensity, 0.1, 1.3);

    if (timingGrade === 'MISSED') {
      // Soft air whoosh past blade
      const src = ctx.createBufferSource();
      src.buffer = this.noisePink;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(210, now + 0.11);
      filter.Q.value = 1.4;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.07 * power, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor);
      src.start(now);
      src.stop(now + 0.13);
      return;
    }

    const isPerfect = timingGrade === 'PERFECT';
    const isSoft = power < 0.42;

    if (isSoft) {
      // Soft defense wooden knock (280–620 Hz damped thump)
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(195, now + 0.055);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.connect(gain);
      gain.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.065);

      const knock = ctx.createBufferSource();
      knock.buffer = this.noisePink;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 480;
      bp.Q.value = 1.8;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.24, now + 0.002);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
      knock.connect(bp);
      bp.connect(ng);
      ng.connect(this.compressor);
      knock.start(now);
      knock.stop(now + 0.055);
      return;
    }

    // Hero seasoned willow sweet-spot crack (transient + dual hollow resonators)
    if (isPerfect || power > 0.72) {
      this.duckCrowd(-3.5, 0.14);
    }

    // 1. Crisp transient noise crack (1.8–4 kHz)
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseWhite;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(isPerfect ? 2850 : 1950, now);
    hp.Q.value = isPerfect ? 1.5 : 1.1;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, now);
    cg.gain.linearRampToValueAtTime((isPerfect ? 0.62 : 0.42) * power, now + 0.0012);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + (isPerfect ? 0.055 : 0.042));
    crack.connect(hp);
    hp.connect(cg);
    cg.connect(this.compressor);
    crack.start(now);
    crack.stop(now + 0.06);

    // 2. Dual hollow willow body resonators (420 Hz & 980 Hz)
    const freqs = isPerfect ? [420, 980, 1520] : [360, 790];
    freqs.forEach((baseFreq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      const detuneFactor =
        timingGrade === 'EARLY' || timingGrade === 'TOO_EARLY'
          ? 0.92
          : timingGrade === 'LATE' || timingGrade === 'TOO_LATE'
            ? 0.87
            : 1.0;
      osc.frequency.setValueAtTime(baseFreq * detuneFactor, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.56 * detuneFactor, now + 0.085);

      const g = ctx.createGain();
      const peak = (idx === 0 ? 0.48 : idx === 1 ? 0.28 : 0.14) * power;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.0015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (idx === 0 ? 0.095 : 0.072));

      osc.connect(g);
      g.connect(this.compressor!);
      osc.start(now);
      osc.stop(now + 0.105);
    });

    // 3. Subtle woody echo tail across oval bowl
    const echo = ctx.createBufferSource();
    echo.buffer = this.noisePink;
    const ebp = ctx.createBiquadFilter();
    ebp.type = 'bandpass';
    ebp.frequency.value = 1150;
    ebp.Q.value = 1.6;
    const eg = ctx.createGain();
    eg.gain.setValueAtTime(0.0001, now + 0.13);
    eg.gain.linearRampToValueAtTime(0.065 * power, now + 0.145);
    eg.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    echo.connect(ebp);
    ebp.connect(eg);
    eg.connect(this.compressor);
    echo.start(now + 0.13);
    echo.stop(now + 0.25);
  }

  public playSnick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || !this.noiseWhite) return;
    const now = ctx.currentTime;

    // Crisp dry high-tick leather flick (5.5–8.5 kHz)
    const src = ctx.createBufferSource();
    src.buffer = this.noiseWhite;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(6800, now);
    bp.Q.value = 2.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.0006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.compressor);
    src.start(now);
    src.stop(now + 0.036);
  }

  public playPadImpact(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || !this.noiseBrown) return;
    const now = ctx.currentTime;

    // Deadened leather-on-foam dull thump (110–240 Hz)
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBrown;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(240, now);
    lp.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.42, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.compressor);
    src.start(now);
    src.stop(now + 0.085);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.068);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, now);
    og.gain.linearRampToValueAtTime(0.32, now + 0.002);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.072);
    osc.connect(og);
    og.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playPadThud(): void {
    this.playPadImpact();
  }

  public playTimber(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || !this.noiseWhite) return;
    const now = ctx.currentTime;

    this.duckCrowd(-4, 0.22);

    // Iconic multi-knock ash wood rattle (4 staggered clatters)
    const hits = [
      { delay: 0.0, freq: 850, amp: 0.56, dur: 0.085 },
      { delay: 0.026, freq: 1180, amp: 0.44, dur: 0.078 },
      { delay: 0.061, freq: 1620, amp: 0.36, dur: 0.068 },
      { delay: 0.108, freq: 980, amp: 0.25, dur: 0.095 },
      { delay: 0.165, freq: 1340, amp: 0.16, dur: 0.075 },
    ];

    for (const hit of hits) {
      const t = now + hit.delay;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hit.freq, t);
      osc.frequency.exponentialRampToValueAtTime(hit.freq * 0.58, t + hit.dur);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.linearRampToValueAtTime(hit.amp, t + 0.0012);
      og.gain.exponentialRampToValueAtTime(0.0001, t + hit.dur);
      osc.connect(og);
      og.connect(this.compressor);
      osc.start(t);
      osc.stop(t + hit.dur + 0.01);

      const n = ctx.createBufferSource();
      n.buffer = this.noiseWhite;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = hit.freq * 1.45;
      bp.Q.value = 3.2;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(hit.amp * 0.55, t + 0.001);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + hit.dur * 0.65);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.compressor);
      n.start(t);
      n.stop(t + hit.dur);
    }
  }

  public playBounce(surface: 'TURF' | 'ROUGH' | 'CONCRETE' = 'TURF'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || !this.noisePink) return;
    const now = ctx.currentTime;

    const cfg =
      surface === 'CONCRETE'
        ? { freq: 520, q: 2.0, gain: 0.22, dur: 0.04 }
        : surface === 'ROUGH'
          ? { freq: 340, q: 1.2, gain: 0.16, dur: 0.055 }
          : { freq: 240, q: 1.5, gain: 0.14, dur: 0.045 };

    const n = ctx.createBufferSource();
    n.buffer = this.noisePink;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = cfg.freq;
    bp.Q.value = cfg.q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(cfg.gain, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, now + cfg.dur);

    n.connect(bp);
    bp.connect(g);
    g.connect(this.compressor);
    n.start(now);
    n.stop(now + cfg.dur + 0.01);
  }

  public playFootstep(intensity = 0.5): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || !this.noisePink) return;
    const now = ctx.currentTime;
    const level = clamp(intensity, 0.1, 1.0);

    const n = ctx.createBufferSource();
    n.buffer = this.noisePink;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(760 + Math.sin(now * 37) * 180, now);
    bp.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.095 * level, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.compressor);
    n.start(now);
    n.stop(now + 0.075);
  }

  public playCrowdAmbience(intensity = 0.45): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || !this.noisePink) return;

    this.crowdIntensity = clamp(intensity, 0, 1);
    const targetGain = 0.05 + this.crowdIntensity * 0.09;

    if (this.crowdSource && this.crowdGain) {
      this.crowdGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.4);
      return;
    }

    const src = ctx.createBufferSource();
    src.buffer = this.noisePink;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 640;
    filter.Q.value = 0.55;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.19;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(targetGain, ctx.currentTime + 0.8);

    const duckGain = ctx.createGain();
    duckGain.gain.value = 1;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(duckGain);
    duckGain.connect(this.compressor);

    src.start();
    lfo.start();

    this.crowdSource = src;
    this.crowdGain = gain;
    this.crowdDuckGain = duckGain;
    this.crowdLfo = lfo;
  }

  public stopCrowdAmbience(): void {
    if (this.crowdSource) {
      try {
        this.crowdSource.stop();
        this.crowdSource.disconnect();
      } catch {
        // Already stopped
      }
      this.crowdSource = null;
    }
    if (this.crowdLfo) {
      try {
        this.crowdLfo.stop();
        this.crowdLfo.disconnect();
      } catch {
        // Already stopped
      }
      this.crowdLfo = null;
    }
    this.crowdGain = null;
    this.crowdDuckGain = null;
  }

  public playCrowdCheer(
    level: 'FOUR' | 'SIX' | 'WICKET' | 'APPEAL' | 'MILESTONE' = 'FOUR'
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || !this.noisePink || !this.noiseWhite) return;

    const now = ctx.currentTime;
    const params =
      level === 'SIX'
        ? { attack: 0.16, hold: 1.1, decay: 2.3, gain: 0.44, freqFrom: 480, freqTo: 1850, brass: true }
        : level === 'WICKET'
          ? { attack: 0.12, hold: 1.0, decay: 2.2, gain: 0.48, freqFrom: 420, freqTo: 2150, brass: false }
          : level === 'MILESTONE'
            ? { attack: 0.18, hold: 1.3, decay: 2.5, gain: 0.46, freqFrom: 520, freqTo: 1950, brass: true }
            : level === 'APPEAL'
              ? { attack: 0.09, hold: 0.4, decay: 0.9, gain: 0.30, freqFrom: 390, freqTo: 1220, brass: false }
              : { attack: 0.14, hold: 0.7, decay: 1.65, gain: 0.36, freqFrom: 460, freqTo: 1480, brass: false };

    // Layered energetic crowd cheer swell
    const roar = ctx.createBufferSource();
    roar.buffer = this.noisePink;
    roar.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(params.freqFrom, now);
    bp.frequency.exponentialRampToValueAtTime(params.freqTo, now + params.attack + 0.35);
    bp.frequency.exponentialRampToValueAtTime(520, now + params.decay);
    bp.Q.value = 0.75;

    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.0001, now);
    rg.gain.linearRampToValueAtTime(params.gain, now + params.attack);
    rg.gain.setValueAtTime(params.gain * 0.92, now + params.attack + params.hold * 0.45);
    rg.gain.exponentialRampToValueAtTime(0.0001, now + params.decay);

    roar.connect(bp);
    bp.connect(rg);
    rg.connect(this.compressor);
    roar.start(now);
    roar.stop(now + params.decay + 0.05);

    // Distant clap shimmer layer
    if (level !== 'APPEAL') {
      const claps = ctx.createBufferSource();
      claps.buffer = this.noiseWhite;
      claps.loop = true;
      const cbp = ctx.createBiquadFilter();
      cbp.type = 'bandpass';
      cbp.frequency.value = 2100;
      cbp.Q.value = 1.6;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.0001, now + 0.1);
      cg.gain.linearRampToValueAtTime(params.gain * 0.22, now + params.attack + 0.2);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + params.decay * 0.9);
      claps.connect(cbp);
      cbp.connect(cg);
      cg.connect(this.compressor);
      claps.start(now + 0.1);
      claps.stop(now + params.decay);
    }

    if (params.brass) {
      this.playUmpireHornDelayed(0.18, level === 'MILESTONE' ? 0.24 : 0.16);
    }
  }

  public playCrowdRoar(level: 'FOUR' | 'SIX' | 'WICKET' | 'MILESTONE' = 'SIX'): void {
    this.playCrowdCheer(level);
  }

  public playCrowdGasp(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || !this.noisePink) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noisePink;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(920, now);
    bp.frequency.exponentialRampToValueAtTime(410, now + 0.48);
    bp.Q.value = 1.1;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.compressor);
    src.start(now);
    src.stop(now + 0.6);
  }

  public playAppeal(): void {
    this.playCrowdCheer('APPEAL');
  }

  public playDrsBeep(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;

    // Clinical Hawk-Eye broadcast tone (1,320 Hz sine-triangle chirp)
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1320, now);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(1320, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.005);
    g.gain.setValueAtTime(0.22, now + 0.048);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

    osc.connect(g);
    sub.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    sub.start(now);
    osc.stop(now + 0.095);
    sub.stop(now + 0.095);
  }

  public startDrsSuspense(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || this.drsSuspenseOsc1) return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = 55;

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 110;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 180;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.3);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 1.15;
    const lg = ctx.createGain();
    lg.gain.value = 0.035;
    lfo.connect(lg);
    lg.connect(g.gain);

    osc1.connect(lp);
    osc2.connect(lp);
    lp.connect(g);
    g.connect(this.compressor);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);

    this.drsSuspenseOsc1 = osc1;
    this.drsSuspenseOsc2 = osc2;
    this.drsSuspenseLfo = lfo;
    this.drsSuspenseGain = g;
  }

  public stopDrsSuspense(): void {
    const ctx = this.ctx;
    if (this.drsSuspenseGain && ctx) {
      try {
        this.drsSuspenseGain.gain.cancelScheduledValues(ctx.currentTime);
        this.drsSuspenseGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
      } catch {
        // Ignore
      }
    }
    const nodes = [this.drsSuspenseOsc1, this.drsSuspenseOsc2, this.drsSuspenseLfo];
    for (const node of nodes) {
      if (node) {
        try {
          node.stop(ctx ? ctx.currentTime + 0.08 : undefined);
        } catch {
          // Ignore
        }
      }
    }
    this.drsSuspenseOsc1 = null;
    this.drsSuspenseOsc2 = null;
    this.drsSuspenseLfo = null;
    this.drsSuspenseGain = null;
  }

  public playDrsReveal(decision: 'OUT' | 'NOT_OUT'): void {
    this.stopDrsSuspense();
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;

    if (decision === 'NOT_OUT') {
      // Bright crisp stadium relief triad
      [587.33, 739.99, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.05);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + i * 0.05);
        g.gain.linearRampToValueAtTime(0.18, now + i * 0.05 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.05 + 0.42);
        osc.connect(g);
        g.connect(this.compressor!);
        osc.start(now + i * 0.05);
        osc.stop(now + i * 0.05 + 0.45);
      });
    } else {
      // Dramatic broadcast brass-slate OUT stamp
      [146.83, 220].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.9, now + 0.55);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(980, now);
        lp.frequency.exponentialRampToValueAtTime(240, now + 0.5);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(i === 0 ? 0.24 : 0.16, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.compressor!);
        osc.start(now);
        osc.stop(now + 0.62);
      });
    }
  }

  private playUmpireHornDelayed(delaySec: number, peakGain: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const t0 = ctx.currentTime + delaySec;

    // Warm stadium brass fifth chord: D4 + A4 + D5
    const notes = [293.66, 440.0, 587.33];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t0);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(620, t0);
      lp.frequency.linearRampToValueAtTime(1450, t0 + 0.2);
      lp.frequency.exponentialRampToValueAtTime(520, t0 + 1.55);

      const g = ctx.createGain();
      const notePeak = peakGain * (i === 1 ? 0.8 : 0.95);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(notePeak, t0 + 0.09);
      g.gain.setValueAtTime(notePeak * 0.88, t0 + 0.85);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.6);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.compressor!);
      osc.start(t0);
      osc.stop(t0 + 1.65);
    });
  }

  public playUmpireHorn(): void {
    this.playUmpireHornDelayed(0, 0.22);
  }

  public playHorn(): void {
    this.playUmpireHorn();
  }

  public playCrateOpen(rarity: PlayerRarity = 'RARE'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;

    // Crisp mechanical shutter latch
    this.playUiTick();

    const chords: Record<PlayerRarity, readonly number[]> = {
      COMMON: [392.0, 493.88, 587.33],
      RARE: [440.0, 554.37, 659.25],
      EPIC: [493.88, 622.25, 739.99, 987.77],
      LEGEND: [587.33, 739.99, 880.0, 1174.66, 1479.98],
    };

    const notes = chords[rarity];
    notes.forEach((freq, i) => {
      const start = now + 0.09 + i * 0.07;
      const osc = ctx.createOscillator();
      osc.type = i === notes.length - 1 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(rarity === 'LEGEND' ? 0.2 : 0.16, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);
      osc.connect(g);
      g.connect(this.compressor!);
      osc.start(start);
      osc.stop(start + 0.7);
    });
  }

  public playUiTick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;

    // Crisp muted mechanical click (1,100 Hz micro sine tick)
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.016);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.0012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.022);
  }

  public dispose(): void {
    this.stopCrowdAmbience();
    this.stopDrsSuspense();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
    }
    this.noiseWhite = null;
    this.noisePink = null;
    this.noiseBrown = null;
    this.unlocked = false;
  }
}

export const soundEngine: SoundEngineApi = new ProceduralSoundEngine();
