import { SfxEvent } from '../types/game';

class ArcadeSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.45;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
  }

  public playBatch(events: SfxEvent[]): void {
    if (events.length === 0) return;
    const unique = Array.from(new Set(events));
    for (const ev of unique) {
      this.play(ev);
    }
  }

  public play(event: SfxEvent): void {
    // Subtle tactile haptics on supported mobile devices (no-op on desktop/iOS)
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      if (event === 'intercept' || event === 'siege_hit') navigator.vibrate(28);
      else if (event === 'charge_hit' || event === 'stratagem' || event === 'artifact') navigator.vibrate(18);
      else if (event === 'slash' || event === 'spear_thrust') navigator.vibrate(10);
    }

    if (this.muted || typeof window === 'undefined') return;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const gainMaster = this.ctx.createGain();
    gainMaster.gain.value = this.volume;
    gainMaster.connect(this.ctx.destination);

    switch (event) {
      case 'gong_start':
      case 'gong_end':
        this.playTaikoGong(now, gainMaster, event === 'gong_start' ? 110 : 88);
        break;
      case 'charge_ready':
        this.playTone(now, gainMaster, 'sawtooth', 320, 620, 0.18, 0.14);
        break;
      case 'charge_hit':
        this.playNoiseBurst(now, gainMaster, 0.16, 480, 0.32);
        this.playTone(now, gainMaster, 'triangle', 150, 52, 0.22, 0.35);
        break;
      case 'intercept':
        this.playTone(now, gainMaster, 'square', 880, 1420, 0.11, 0.25);
        this.playTone(now + 0.06, gainMaster, 'triangle', 1240, 420, 0.24, 0.28);
        break;
      case 'spear_thrust':
        this.playTone(now, gainMaster, 'sawtooth', 520, 920, 0.12, 0.16);
        break;
      case 'slash':
        this.playNoiseBurst(now, gainMaster, 0.14, 2400, 0.24);
        this.playTone(now, gainMaster, 'sawtooth', 980, 260, 0.16, 0.18);
        break;
      case 'gun_volley':
        this.playNoiseBurst(now, gainMaster, 0.09, 1400, 0.28);
        this.playTone(now, gainMaster, 'square', 220, 70, 0.09, 0.2);
        break;
      case 'arrow_hit':
        this.playTone(now, gainMaster, 'triangle', 740, 480, 0.05, 0.08);
        break;
      case 'stratagem':
        this.playChord(now, gainMaster, [293.66, 440, 587.33, 880], 0.55, 0.24);
        break;
      case 'style':
        this.playChord(now, gainMaster, [329.63, 493.88, 659.25], 0.45, 0.22);
        break;
      case 'artifact':
        this.playChord(now, gainMaster, [261.63, 392, 523.25, 783.99], 0.65, 0.28);
        break;
      case 'siege_hit':
        this.playTone(now, gainMaster, 'sine', 96, 36, 0.42, 0.45);
        this.playNoiseBurst(now, gainMaster, 0.24, 340, 0.34);
        break;
      case 'unit_defeat':
        this.playTone(now, gainMaster, 'sawtooth', 260, 95, 0.34, 0.22);
        break;
      case 'ambush':
        this.playTone(now, gainMaster, 'square', 440, 880, 0.18, 0.22);
        break;
      case 'button_click':
        this.playTone(now, gainMaster, 'sine', 640, 840, 0.05, 0.12);
        break;
    }
  }

  private playTone(
    start: number,
    dest: AudioNode,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    dur: number,
    vol: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + dur);
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  private playChord(
    start: number,
    dest: AudioNode,
    freqs: number[],
    dur: number,
    vol: number
  ): void {
    freqs.forEach((f, idx) => {
      this.playTone(start + idx * 0.035, dest, 'triangle', f, f * 1.01, dur, vol / freqs.length);
    });
  }

  private playTaikoGong(start: number, dest: AudioNode, baseFreq: number): void {
    this.playTone(start, dest, 'sine', baseFreq, baseFreq * 0.45, 0.75, 0.45);
    this.playTone(start, dest, 'triangle', baseFreq * 2.1, baseFreq * 1.95, 0.9, 0.2);
    this.playNoiseBurst(start, dest, 0.15, 600, 0.25);
  }

  private playNoiseBurst(
    start: number,
    dest: AudioNode,
    dur: number,
    filterFreq: number,
    vol: number
  ): void {
    if (!this.ctx) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);

    noise.connect(filter);
    filter.connect(g);
    g.connect(dest);
    noise.start(start);
    noise.stop(start + dur + 0.02);
  }
}

export const soundEngine = new ArcadeSoundEngine();
