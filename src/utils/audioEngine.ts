/**
 * Zero-dependency Web Audio API procedural ambient studio synthesizer.
 * Starts silent by default until the user explicitly toggles audio on.
 */
export class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private oscNodes: OscillatorNode[] = [];
  private lfo: OscillatorNode | null = null;
  private enabled = false;
  private isInitialized = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  private buildPad(): void {
    if (this.isInitialized || !this.ctx) return;
    const ctx = this.ctx;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(420, ctx.currentTime);
    lowpass.Q.setValueAtTime(1.2, ctx.currentTime);

    // Subtle slow filter breathing LFO
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.08, ctx.currentTime);
    lfoGain.gain.setValueAtTime(140, ctx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(lowpass.frequency);
    lfo.start();

    // Warm suspended ambient chord (D2, A2, E3, F#3)
    const freqs = [73.42, 110.0, 164.81, 185.0];
    const oscList: OscillatorNode[] = [];

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const voiceGain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.detune.setValueAtTime((idx - 1.5) * 4.5, ctx.currentTime);
      voiceGain.gain.setValueAtTime(idx === 0 ? 0.16 : 0.08, ctx.currentTime);
      osc.connect(voiceGain);
      voiceGain.connect(lowpass);
      osc.start();
      oscList.push(osc);
    });

    lowpass.connect(master);
    master.connect(ctx.destination);

    this.masterGain = master;
    this.filter = lowpass;
    this.oscNodes = oscList;
    this.lfo = lfo;
    this.isInitialized = true;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (next) {
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      this.buildPad();
      if (this.masterGain) {
        const now = ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now);
        this.masterGain.gain.exponentialRampToValueAtTime(0.14, now + 0.9);
      }
    } else if (this.masterGain) {
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now);
      this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    }
  }

  public playThemeShift(isDark: boolean): void {
    if (!this.enabled || !this.ctx || !this.filter) return;
    const now = this.ctx.currentTime;
    this.filter.frequency.cancelScheduledValues(now);
    this.filter.frequency.setTargetAtTime(isDark ? 340 : 680, now, 0.35);
    this.playChime(isDark ? 293.66 : 440.0, 0.045, 0.35);
  }

  public playChime(freq = 523.25, volume = 0.035, duration = 0.28): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public dispose(): void {
    this.oscNodes.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // already stopped
      }
    });
    try {
      this.lfo?.stop();
      this.lfo?.disconnect();
    } catch {
      // already stopped
    }
    this.oscNodes = [];
    this.lfo = null;
    this.isInitialized = false;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
