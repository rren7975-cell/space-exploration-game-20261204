// Starlight Survey — synthesised sound. One job: WebAudio bleeps, no assets.
// Thrust hum, scan ping, discovery chime, UI click. Everything is an
// oscillator, so the game loads no audio files and makes no network requests.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.thrustOsc = null;
    this.thrustGain = null;
  }

  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch (err) {
      this.ctx = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) this.stopThrust();
  }

  tone(freq, duration, type, volume, when = 0) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(volume, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.05);
    } catch (err) {
      // Headless or blocked audio: silence is fine.
    }
  }

  click() {
    this.tone(660, 0.08, 'square', 0.05);
  }

  scanPing() {
    this.tone(880, 0.12, 'sine', 0.08);
    this.tone(1320, 0.18, 'sine', 0.05, 0.09);
  }

  discoveryChime() {
    this.tone(523, 0.16, 'triangle', 0.12);
    this.tone(659, 0.16, 'triangle', 0.12, 0.1);
    this.tone(784, 0.28, 'triangle', 0.14, 0.2);
    this.tone(1047, 0.4, 'triangle', 0.1, 0.32);
  }

  missionChime() {
    this.tone(392, 0.15, 'triangle', 0.1);
    this.tone(523, 0.3, 'triangle', 0.12, 0.12);
  }

  startThrust() {
    if (!this.ctx || this.muted || this.thrustOsc) return;
    try {
      this.thrustOsc = this.ctx.createOscillator();
      this.thrustGain = this.ctx.createGain();
      this.thrustOsc.type = 'sawtooth';
      this.thrustOsc.frequency.setValueAtTime(70, this.ctx.currentTime);
      this.thrustGain.gain.setValueAtTime(0.035, this.ctx.currentTime);
      this.thrustOsc.connect(this.thrustGain);
      this.thrustGain.connect(this.ctx.destination);
      this.thrustOsc.start();
    } catch (err) {
      this.thrustOsc = null;
    }
  }

  stopThrust() {
    if (!this.thrustOsc) return;
    try {
      this.thrustOsc.stop();
    } catch (err) {
      // already stopped
    }
    this.thrustOsc = null;
    this.thrustGain = null;
  }
}
