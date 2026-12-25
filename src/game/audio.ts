import type { FloorMaterial } from './types';

/**
 * 100% Procedural Web Audio Horror Engine
 * Handles dynamic proximity drone/heartbeat, silence tension cycles, material-specific footsteps,
 * fluorescent buzz, wind, metallic door creaks, intercom bursts, knocks, and scare stings.
 */
export class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private buzzOsc: OscillatorNode | null = null;
  private buzzGain: GainNode | null = null;
  private tensionOsc: OscillatorNode | null = null;
  private tensionGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private volume = 0.75;
  private muted = false;
  private suspended = false;
  private heartbeatAccum = 0;
  private silenceCycleTimer = 0;
  private ambientSilent = false;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;
        this.masterGain.connect(this.ctx.destination);

        this.noiseBuffer = this.createNoiseBuffer(2.0);
        this.setupContinuousBeds();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && !this.suspended) {
      this.ctx.resume().catch(() => {});
    }
  }

  private createNoiseBuffer(durationSec: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * durationSec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 3.2;
    }
    return buf;
  }

  private setupContinuousBeds(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Sub-bass architectural horror drone
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.setValueAtTime(0.0, now);
    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 110;
    this.droneGain.connect(droneFilter);
    droneFilter.connect(this.masterGain);

    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.value = 39;
    this.droneOsc1.connect(this.droneGain);
    this.droneOsc1.start(now);

    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.value = 41.3; // slow unsettling beating
    this.droneOsc2.connect(this.droneGain);
    this.droneOsc2.start(now);

    // Fluorescent 60Hz electrical ballast buzz
    this.buzzGain = this.ctx.createGain();
    this.buzzGain.gain.setValueAtTime(0.0, now);
    const buzzFilter = this.ctx.createBiquadFilter();
    buzzFilter.type = 'bandpass';
    buzzFilter.frequency.value = 120;
    buzzFilter.Q.value = 6;
    this.buzzGain.connect(buzzFilter);
    buzzFilter.connect(this.masterGain);

    this.buzzOsc = this.ctx.createOscillator();
    this.buzzOsc.type = 'sawtooth';
    this.buzzOsc.frequency.value = 60;
    this.buzzOsc.connect(this.buzzGain);
    this.buzzOsc.start(now);

    // Proximity dissonant bowed string tension layer
    this.tensionGain = this.ctx.createGain();
    this.tensionGain.gain.setValueAtTime(0.0, now);
    const tensionFilter = this.ctx.createBiquadFilter();
    tensionFilter.type = 'bandpass';
    tensionFilter.frequency.value = 440;
    tensionFilter.Q.value = 4.5;
    this.tensionGain.connect(tensionFilter);
    tensionFilter.connect(this.masterGain);

    this.tensionOsc = this.ctx.createOscillator();
    this.tensionOsc.type = 'sawtooth';
    this.tensionOsc.frequency.value = 185;
    this.tensionOsc.connect(this.tensionGain);
    this.tensionOsc.start(now);
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.06);
    }
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public setPaused(paused: boolean): void {
    this.suspended = paused;
    if (!this.ctx) return;
    if (paused && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    } else if (!paused && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  /**
   * Called each frame to adapt ambient silence, electrical hum, tension drone, and proximity heartbeat.
   */
  public updateAtmosphere(
    dt: number,
    threatIntensity: number,
    powerRestored: boolean,
    flickerAmount: number
  ): void {
    if (!this.ctx || !this.droneGain || !this.buzzGain || !this.tensionGain || !this.tensionOsc) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;

    // Deliberate terrifying silence pockets every ~24s when not actively hunted
    this.silenceCycleTimer += dt;
    if (this.silenceCycleTimer > (this.ambientSilent ? 9 : 22)) {
      this.silenceCycleTimer = 0;
      this.ambientSilent = !this.ambientSilent;
    }

    const droneTarget = threatIntensity > 0.25 ? 0.09 + threatIntensity * 0.14 : this.ambientSilent ? 0.0 : 0.055;
    this.droneGain.gain.setTargetAtTime(droneTarget, now, 0.35);

    const buzzTarget = (powerRestored ? 0.022 : 0.012) * (0.4 + flickerAmount * 0.9);
    this.buzzGain.gain.setTargetAtTime(buzzTarget, now, 0.05);

    const tensionTarget = threatIntensity > 0.18 ? (threatIntensity - 0.18) * 0.14 : 0;
    this.tensionGain.gain.setTargetAtTime(tensionTarget, now, 0.2);
    this.tensionOsc.frequency.setTargetAtTime(170 + threatIntensity * 145, now, 0.25);

    // Dynamic proximity heartbeat
    if (threatIntensity > 0.22) {
      const bpm = 62 + threatIntensity * 84;
      const interval = 60 / bpm;
      this.heartbeatAccum += dt;
      if (this.heartbeatAccum >= interval) {
        this.heartbeatAccum = 0;
        this.playHeartbeat(0.18 + threatIntensity * 0.42);
      }
    } else {
      this.heartbeatAccum = 0;
    }
  }

  private playHeartbeat(gain: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const beat = (offset: number, freq: number, amp: number) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.14);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(amp, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    };
    beat(0, 68, gain);
    beat(0.17, 54, gain * 0.65);
  }

  public playFootstep(material: FloorMaterial, volumeScale = 1.0, distanceFactor = 1.0): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const amp = Math.max(0.01, Math.min(0.45, 0.16 * volumeScale * distanceFactor));
    const pitchVar = 0.92 + Math.random() * 0.16;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    if (material === 'tile') {
      filter.type = 'bandpass';
      filter.frequency.value = 1150 * pitchVar;
      filter.Q.value = 2.4;
      g.gain.setValueAtTime(amp, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    } else if (material === 'metal') {
      filter.type = 'bandpass';
      filter.frequency.value = 1650 * pitchVar;
      filter.Q.value = 6.5;
      g.gain.setValueAtTime(amp * 1.15, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    } else if (material === 'concrete') {
      filter.type = 'lowpass';
      filter.frequency.value = 460 * pitchVar;
      g.gain.setValueAtTime(amp * 1.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    } else {
      // carpet
      filter.type = 'lowpass';
      filter.frequency.value = 280 * pitchVar;
      g.gain.setValueAtTime(amp * 0.55, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    }

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 0.8, 0.16);
  }

  public playKnock(loudness = 0.38): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145 + Math.random() * 14, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    g.gain.setValueAtTime(loudness, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playDoorCreak(distanceFactor = 1.0): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(340, now + 0.24);
    osc.frequency.linearRampToValueAtTime(180, now + 0.52);
    filter.type = 'bandpass';
    filter.frequency.value = 540;
    filter.Q.value = 9;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11 * distanceFactor, now + 0.09);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.58);
  }

  public playFlashlightClick(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1600, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.03);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playPickup(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playIntercomChime(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    // Radio static burst
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.noiseBuffer;
    const nFilt = this.ctx.createBiquadFilter();
    nFilt.type = 'bandpass';
    nFilt.frequency.value = 1800;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.08, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    nSrc.connect(nFilt);
    nFilt.connect(nGain);
    nGain.connect(this.masterGain);
    nSrc.start(now, 0, 0.72);

    // Classic eerie 2-tone hospital PA chime
    [660, 523].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = now + 0.12 + idx * 0.24;
      g.gain.setValueAtTime(0.13, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.47);
    });
  }

  public playElevatorDing(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1046, now);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.15);
  }

  public playWindGust(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(280, now);
    filt.frequency.linearRampToValueAtTime(520, now + 0.9);
    filt.frequency.linearRampToValueAtTime(240, now + 1.9);
    filt.Q.value = 5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.1, now + 0.7);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.95);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    src.start(now, 0, 2.0);
  }

  public playScareSting(heavy = false): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const freqs = heavy ? [110, 116.5, 311, 622] : [146, 155, 415];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + (heavy ? 0.75 : 0.45));
      g.gain.setValueAtTime(heavy ? 0.14 : 0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.8 : 0.48));
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + (heavy ? 0.82 : 0.5));
    }
  }

  public playBreakerClunk(solved: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = solved ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(solved ? 220 : 120, now);
    osc.frequency.exponentialRampToValueAtTime(solved ? 440 : 65, now + 0.16);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public dispose(): void {
    try {
      this.droneOsc1?.stop();
      this.droneOsc2?.stop();
      this.buzzOsc?.stop();
      this.tensionOsc?.stop();
      this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
  }
}
