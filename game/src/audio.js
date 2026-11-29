// GRAVITYARD — procedural sound. No audio files: every thunk, crack and boom
// is synthesised with WebAudio oscillators and filtered noise, so the game
// ships zero assets and makes zero network requests.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  tone(freq, dur, type = 'sine', vol = 0.5, slideTo = null) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  noise(dur, vol = 0.5, lowpass = 1200) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t);
  }

  thud(strength = 1) { this.tone(90, 0.12, 'sine', 0.4 * strength, 45); this.noise(0.08, 0.25 * strength, 500); }
  crack() { this.noise(0.14, 0.5, 2600); this.tone(320, 0.08, 'square', 0.12, 90); }
  snap() { this.noise(0.1, 0.4, 3200); }
  pop() { this.tone(520, 0.16, 'sine', 0.4, 1200); }
  boom() { this.tone(60, 0.5, 'sine', 0.9, 28); this.noise(0.45, 0.8, 900); }
  click() { this.tone(880, 0.05, 'square', 0.12); }
  place() { this.tone(240, 0.07, 'triangle', 0.3, 180); }
  win() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.22, 'triangle', 0.35), i * 110);
    });
  }
}
