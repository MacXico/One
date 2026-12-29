import type { SoundEvent } from './stickEngine';

class StickAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  public unlock(): void {
    try {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => {});
        }
        return;
      }
      const win = window as Window & { webkitAudioContext?: typeof AudioContext };
      const Ctor = window.AudioContext ?? win.webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
    } catch {
      // Ignore blocked audio contexts cleanly
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  public play(event: SoundEvent): void {
    if (this.muted || !this.ctx) return;
    try {
      const ctx = this.ctx;
      if (ctx.state === 'suspended') return;
      const now = ctx.currentTime;

      switch (event.type) {
        case 'BAT_CRACK': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          const base = event.strength === 'PERFECT' ? 320 : event.strength === 'GOOD' ? 250 : 185;
          osc.frequency.setValueAtTime(base * 2.1, now);
          osc.frequency.exponentialRampToValueAtTime(base * 0.48, now + 0.09);
          gain.gain.setValueAtTime(event.strength === 'PERFECT' ? 0.42 : event.strength === 'GOOD' ? 0.28 : 0.16, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.12);
          break;
        }
        case 'BOUNCE': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(140, now);
          osc.frequency.exponentialRampToValueAtTime(55, now + 0.07);
          gain.gain.setValueAtTime(0.16, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.09);
          break;
        }
        case 'SWOOSH': {
          this.playNoise(0.12, 700, 0.11, now);
          break;
        }
        case 'TIMBER': {
          this.playNoise(0.16, 1200, 0.24, now);
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(410, now);
          osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
          gain.gain.setValueAtTime(0.2, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.17);
          break;
        }
        case 'CROWD_FOUR': {
          this.playNoise(0.55, 950, 0.16, now);
          this.playTone(523.25, 659.25, 0.18, 0.12, now);
          break;
        }
        case 'CROWD_SIX': {
          this.playNoise(0.95, 1150, 0.24, now);
          this.playTone(523.25, 783.99, 0.26, 0.14, now);
          this.playTone(659.25, 1046.5, 0.26, 0.12, now + 0.1);
          break;
        }
        case 'CROWD_OUT': {
          this.playNoise(0.65, 500, 0.18, now);
          this.playTone(290, 175, 0.28, 0.12, now);
          break;
        }
        case 'WIN': {
          this.playNoise(1.1, 1300, 0.22, now);
          this.playTone(523.25, 523.25, 0.16, 0.16, now);
          this.playTone(659.25, 659.25, 0.16, 0.16, now + 0.14);
          this.playTone(783.99, 1046.5, 0.35, 0.18, now + 0.28);
          break;
        }
        case 'WIDE': {
          this.playTone(440, 392, 0.15, 0.09, now);
          break;
        }
      }
    } catch {
      // Ignore synth failure
    }
  }

  private playTone(f0: number, f1: number, dur: number, vol: number, start: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f0, start);
    osc.frequency.linearRampToValueAtTime(f1, start + dur);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  private playNoise(dur: number, cutoffHz: number, vol: number, start: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoffHz;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(start);
    src.stop(start + dur + 0.02);
  }
}

export const stickAudio = new StickAudio();
