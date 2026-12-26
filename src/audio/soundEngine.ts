import { SfxEvent, VoiceEvent } from '../types/game';

// Japanese In-Sen Pentatonic scale (D4, Eb4, G4, A4, C5, D5) for authentic arcade Shamisen + Taiko BGM!
const SHAMISEN_RIFF_NORMAL = [293.66, 311.13, 392.0, 440.0, 392.0, 311.13, 293.66, 220.0, 293.66, 392.0, 440.0, 523.25, 440.0, 392.0, 311.13, 293.66];
const SHAMISEN_RIFF_URGENT = [440.0, 523.25, 587.33, 440.0, 392.0, 440.0, 523.25, 622.25, 587.33, 523.25, 440.0, 392.0, 311.13, 392.0, 440.0, 587.33];

class ArcadeSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private bgmEnabled = true;
  private voiceEnabled = true;
  private volume = 0.45;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmUrgent = false;
  private cachedJpVoice: SpeechSynthesisVoice | null = null;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.initJpVoice();
  }

  private initJpVoice(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      this.cachedJpVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('ja')) ?? null;
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopBgm();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    if (!enabled) this.stopBgm();
  }

  public isBgmEnabled(): boolean {
    return this.bgmEnabled;
  }

  public setVoiceEnabled(enabled: boolean): void {
    this.voiceEnabled = enabled;
  }

  public isVoiceEnabled(): boolean {
    return this.voiceEnabled;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
  }

  // Procedural Japanese Taiko & Shamisen Battle BGM!
  public startBgm(urgent = false): void {
    this.bgmUrgent = urgent;
    if (this.muted || !this.bgmEnabled || typeof window === 'undefined') return;
    if (this.bgmTimer !== null) return;
    this.bgmStep = 0;

    const tick = () => {
      if (this.muted || !this.bgmEnabled) {
        this.stopBgm();
        return;
      }
      if (this.ctx && this.ctx.state === 'running') {
        const now = this.ctx.currentTime;
        const step = this.bgmStep % 16;
        const master = this.ctx.createGain();
        master.gain.value = this.volume * 0.24;
        master.connect(this.ctx.destination);

        // Taiko war drum pattern (strong on beats 0, 4, 8, 10, 12, 14)
        if (step % 4 === 0 || (this.bgmUrgent && step % 2 === 0)) {
          this.playTone(now, master, 'sine', step % 8 === 0 ? 96 : 118, 42, 0.16, 0.72);
        } else if (step % 4 === 2) {
          // Rim click (kachi)
          this.playNoiseBurst(now, master, 0.035, 2200, 0.28);
        }

        // Shamisen sharp pluck melody
        const riff = this.bgmUrgent ? SHAMISEN_RIFF_URGENT : SHAMISEN_RIFF_NORMAL;
        const freq = riff[step];
        if (step % 2 === 0 || this.bgmUrgent) {
          this.playTone(now, master, 'sawtooth', freq, freq * 0.995, 0.13, 0.32);
          this.playTone(now, master, 'triangle', freq * 2, freq * 1.98, 0.08, 0.18);
        }

        // Subtle shakuhachi drone every 8 steps
        if (step === 0) {
          this.playTone(now, master, 'sine', this.bgmUrgent ? 587.33 : 293.66, this.bgmUrgent ? 592 : 291, 0.65, 0.16);
        }
      }

      this.bgmStep += 1;
      const intervalMs = this.bgmUrgent ? 145 : 195;
      this.bgmTimer = window.setTimeout(tick, intervalMs);
    };

    this.bgmTimer = window.setTimeout(tick, 180);
  }

  public setBgmUrgent(urgent: boolean): void {
    this.bgmUrgent = urgent;
  }

  public stopBgm(): void {
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  public playVoices(events: VoiceEvent[]): void {
    if (this.muted || !this.voiceEnabled || events.length === 0) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (!this.cachedJpVoice) this.initJpVoice();

    // Only speak the highest-priority latest event so voices never backlog
    const ev = events[events.length - 1];
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(ev.textJp);
      utter.lang = 'ja-JP';
      if (this.cachedJpVoice) utter.voice = this.cachedJpVoice;
      utter.rate = ev.kind === 'announcer' ? 1.18 : 1.12;
      utter.pitch = ev.kind === 'announcer' ? 0.85 : ev.isEnemy ? 0.82 : 1.08;
      utter.volume = Math.min(1, this.volume * 1.35);
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore browser speech errors gracefully
    }
  }

  public playBatch(events: SfxEvent[]): void {
    if (events.length === 0) return;
    const unique = Array.from(new Set(events));
    for (const ev of unique) {
      this.play(ev);
    }
  }

  public play(event: SfxEvent): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      if (event === 'intercept' || event === 'siege_hit') navigator.vibrate(28);
      else if (event === 'charge_hit' || event === 'stratagem' || event === 'artifact') navigator.vibrate(18);
      else if (event === 'slash' || event === 'spear_thrust' || event === 'tankei') navigator.vibrate(10);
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
      case 'tankei':
        this.playTone(now, gainMaster, 'triangle', 587.33, 1174.66, 0.18, 0.25);
        this.playNoiseBurst(now, gainMaster, 0.08, 1900, 0.18);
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
      case 'castle_siren':
        this.playTone(now, gainMaster, 'sawtooth', 680, 880, 0.22, 0.24);
        this.playTone(now + 0.24, gainMaster, 'sawtooth', 680, 880, 0.22, 0.24);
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
