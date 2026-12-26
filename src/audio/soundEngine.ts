import { SfxEvent, VoiceEvent } from '../types/game';

export type BgmTrackId = 'lobby' | 'battle' | 'climax' | 'victory';

// Frequent combat SFX have 2 distinct EVILAEGIS Stable Audio 3 takes for natural arcade variety!
const MULTI_TAKE_SFX = new Set<SfxEvent>([
  'charge_hit',
  'intercept',
  'spear_thrust',
  'slash',
  'gun_volley',
  'arrow_hit',
  'siege_hit',
]);

// Per-SFX relative gain multipliers to balance punch without clipping
const SFX_GAIN: Partial<Record<SfxEvent, number>> = {
  gong_start: 0.95,
  gong_end: 0.95,
  intercept: 0.92,
  siege_hit: 0.95,
  stratagem: 0.9,
  artifact: 0.9,
  style: 0.85,
  castle_siren: 0.88,
  charge_hit: 0.82,
  gun_volley: 0.72,
  slash: 0.78,
  spear_thrust: 0.75,
  arrow_hit: 0.42,
  button_click: 0.55,
};

class ArcadeSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private bgmEnabled = true;
  private voiceEnabled = true;
  private volume = 0.65;

  // Web Audio decoded SFX & Voice caches for crisp, zero-latency overlapping playback
  private bufferCache = new Map<string, AudioBuffer>();
  private loadingPromises = new Map<string, Promise<AudioBuffer | null>>();
  private preloadedCore = false;

  // Streaming HTMLAudioElement for looping arcade BGM tracks + ducking during voices
  private bgmAudio: HTMLAudioElement | null = null;
  private currentBgmTrack: BgmTrackId | null = null;
  private duckTimer: number | null = null;
  private bgmDuckMult = 1.0;

  // Current playing voice source so overlapping shouts cleanly yield to the latest callout
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeVoiceAudio: HTMLAudioElement | null = null;
  private lastVoiceTimeMs = 0;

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
    if (!this.preloadedCore) {
      this.preloadedCore = true;
      this.preloadCoreSfx();
    }
  }

  private preloadCoreSfx(): void {
    const core: SfxEvent[] = [
      'gong_start',
      'gong_end',
      'charge_ready',
      'charge_hit',
      'intercept',
      'spear_thrust',
      'slash',
      'gun_volley',
      'arrow_hit',
      'stratagem',
      'tankei',
      'style',
      'artifact',
      'siege_hit',
      'castle_siren',
      'unit_defeat',
      'ambush',
      'button_click',
    ];
    for (const s of core) {
      void this.loadBuffer(`./audio/sfx/${s}.mp3`);
      if (MULTI_TAKE_SFX.has(s)) {
        void this.loadBuffer(`./audio/sfx/${s}_2.mp3`);
      }
    }
    for (const ann of ['start', 'intercept', 'gate_siege', 'siege', 'count10', 'danger', 'victory', 'defeat', 'timeup_win']) {
      void this.loadBuffer(`./audio/voices/announcer/${ann}.mp3`);
    }
  }

  private async loadBuffer(url: string): Promise<AudioBuffer | null> {
    if (this.bufferCache.has(url)) return this.bufferCache.get(url)!;
    const existing = this.loadingPromises.get(url);
    if (existing) return existing;
    if (typeof window === 'undefined' || !this.ctx) return null;

    const p = fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => (arr && this.ctx ? this.ctx.decodeAudioData(arr.slice(0)) : null))
      .then((buf) => {
        if (buf) this.bufferCache.set(url, buf);
        this.loadingPromises.delete(url);
        return buf;
      })
      .catch(() => {
        this.loadingPromises.delete(url);
        return null;
      });

    this.loadingPromises.set(url, p);
    return p;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopBgm();
      this.stopActiveVoice();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    if (!enabled) {
      this.stopBgm();
    } else if (this.currentBgmTrack) {
      this.playBgmTrack(this.currentBgmTrack);
    }
  }

  public isBgmEnabled(): boolean {
    return this.bgmEnabled;
  }

  public setVoiceEnabled(enabled: boolean): void {
    this.voiceEnabled = enabled;
    if (!enabled) this.stopActiveVoice();
  }

  public isVoiceEnabled(): boolean {
    return this.voiceEnabled;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    this.syncBgmVolume();
  }

  private syncBgmVolume(): void {
    if (!this.bgmAudio) return;
    this.bgmAudio.volume = this.muted || !this.bgmEnabled ? 0 : Math.min(1, this.volume * 0.42 * this.bgmDuckMult);
  }

  private duckBgm(durationMs = 2400): void {
    if (typeof window === 'undefined') return;
    this.bgmDuckMult = 0.38;
    this.syncBgmVolume();
    if (this.duckTimer !== null) window.clearTimeout(this.duckTimer);
    this.duckTimer = window.setTimeout(() => {
      this.bgmDuckMult = 1.0;
      this.syncBgmVolume();
      this.duckTimer = null;
    }, durationMs);
  }

  public playBgmTrack(track: BgmTrackId): void {
    if (typeof window === 'undefined') return;
    if (this.currentBgmTrack === track && this.bgmAudio && !this.bgmAudio.paused) {
      this.syncBgmVolume();
      return;
    }
    this.currentBgmTrack = track;
    if (this.muted || !this.bgmEnabled) return;

    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio = null;
    }

    const audio = new Audio(`./audio/bgm/${track}.mp3`);
    audio.loop = track !== 'victory';
    audio.preload = 'auto';
    audio.volume = Math.min(1, this.volume * 0.42 * this.bgmDuckMult);
    this.bgmAudio = audio;
    audio.play().catch(() => {
      // Autoplay blocked until next user gesture — will resume seamlessly on next unlock
    });
  }

  // Compatibility helpers called by ArcadeCabinetScreen loop
  public startBgm(urgent = false): void {
    this.playBgmTrack(urgent ? 'climax' : 'battle');
  }

  public setBgmUrgent(urgent: boolean): void {
    if (this.currentBgmTrack === 'battle' && urgent) {
      this.playBgmTrack('climax');
    } else if (this.currentBgmTrack === 'climax' && !urgent) {
      this.playBgmTrack('battle');
    }
  }

  public stopBgm(): void {
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio = null;
    }
    this.currentBgmTrack = null;
  }

  private stopActiveVoice(): void {
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.stop();
      } catch {
        // ignore
      }
      this.activeVoiceSource = null;
    }
    if (this.activeVoiceAudio) {
      this.activeVoiceAudio.pause();
      this.activeVoiceAudio = null;
    }
  }

  public playVoices(events: VoiceEvent[]): void {
    if (this.muted || !this.voiceEnabled || events.length === 0 || typeof window === 'undefined') {
      return;
    }
    // Prefer Warlord Cut-In quote over generic announcer callout in the same frame
    const quoteEv = events.find((e) => e.kind === 'quote');
    const ev = quoteEv ?? events[events.length - 1];

    const now = performance.now();
    // Avoid spamming announcer clips faster than 650ms unless it's a Cut-In quote
    if (ev.kind === 'announcer' && now - this.lastVoiceTimeMs < 650) return;
    this.lastVoiceTimeMs = now;

    const url =
      ev.kind === 'quote'
        ? `./audio/voices/warlords/${ev.cardId}.mp3`
        : `./audio/voices/announcer/${ev.clipId}.mp3`;

    this.duckBgm(ev.kind === 'quote' ? 2800 : 1600);
    this.playVoiceUrl(url);
  }

  private playVoiceUrl(url: string): void {
    this.stopActiveVoice();
    if (!this.ctx) this.unlock();

    const cached = this.bufferCache.get(url);
    if (cached && this.ctx && this.ctx.state === 'running') {
      const src = this.ctx.createBufferSource();
      const g = this.ctx.createGain();
      src.buffer = cached;
      g.gain.value = Math.min(1.25, this.volume * 1.15);
      src.connect(g);
      g.connect(this.ctx.destination);
      src.start();
      this.activeVoiceSource = src;
      src.onended = () => {
        if (this.activeVoiceSource === src) this.activeVoiceSource = null;
      };
      return;
    }

    // Stream immediately with HTMLAudioElement while caching into Web Audio for next cast!
    const audio = new Audio(url);
    audio.volume = Math.min(1, this.volume * 0.95);
    this.activeVoiceAudio = audio;
    audio.play().catch(() => {});
    void this.loadBuffer(url);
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

    const useTake2 = MULTI_TAKE_SFX.has(event) && Math.random() < 0.5;
    const primaryUrl = `./audio/sfx/${event}.mp3`;
    const url = useTake2 ? `./audio/sfx/${event}_2.mp3` : primaryUrl;
    const buf = this.bufferCache.get(url) ?? this.bufferCache.get(primaryUrl);

    if (buf) {
      const src = this.ctx.createBufferSource();
      const g = this.ctx.createGain();
      src.buffer = buf;
      // Subtle +/- 4% pitch variation on repeated hits keeps combat sounding organic
      src.playbackRate.value = MULTI_TAKE_SFX.has(event) ? 0.96 + Math.random() * 0.08 : 1.0;
      g.gain.value = this.volume * (SFX_GAIN[event] ?? 0.8);
      src.connect(g);
      g.connect(this.ctx.destination);
      src.start();
      return;
    }

    // Kick off async buffer load & play lightweight fallback synth on the very first uncached hit
    void this.loadBuffer(url);
    this.playFallbackSynth(event);
  }

  private playFallbackSynth(event: SfxEvent): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = event === 'button_click' ? 'sine' : 'triangle';
    const f = event === 'intercept' ? 920 : event === 'siege_hit' ? 90 : 420;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, f * 0.5), now + 0.12);
    g.gain.setValueAtTime(this.volume * 0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }
}

export const soundEngine = new ArcadeSoundEngine();
