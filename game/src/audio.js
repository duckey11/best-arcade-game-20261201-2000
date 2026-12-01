// Audio: fully synthetic WebAudio sounds + a simple looping bass line. No assets.
export class AudioSys {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.bassNotes = [55, 55, 65.41, 49, 55, 55, 82.41, 73.42]; // A1 A1 C2 G1 A1 A1 E2 D2
    this.bassStep = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startMusic();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  _tone(freq, dur, type, vol, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, vol, filterFreq = 1200, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    let node = src;
    if (typeof this.ctx.createBiquadFilter === 'function') {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      src.connect(filter);
      node = filter;
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    node.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  shoot() { this._tone(880, 0.08, 'square', 0.10, 220); }
  enemyDie() { this._noise(0.18, 0.22, 900); this._tone(320, 0.16, 'triangle', 0.16, 60); }
  hit() { this._noise(0.3, 0.35, 500); this._tone(140, 0.3, 'sawtooth', 0.25, 40); }
  pickup() { this._tone(660, 0.07, 'sine', 0.16, 990); this._tone(990, 0.09, 'sine', 0.12, 1320, 0.05); }
  relic() {
    this._tone(523, 0.1, 'sine', 0.18);
    this._tone(659, 0.1, 'sine', 0.18, null, 0.08);
    this._tone(784, 0.16, 'sine', 0.2, null, 0.16);
  }
  graze() { this._tone(1500, 0.05, 'sine', 0.07, 1900); }
  wave() { this._tone(392, 0.12, 'triangle', 0.2); this._tone(523, 0.18, 'triangle', 0.2, null, 0.1); }
  waveClear() {
    [523, 659, 784, 1047].forEach((f, i) => this._tone(f, 0.18, 'triangle', 0.2, null, i * 0.09));
  }
  boss() {
    this._tone(98, 0.5, 'sawtooth', 0.3, 49);
    this._tone(147, 0.5, 'sawtooth', 0.22, 73, 0.1);
    this._noise(0.5, 0.15, 300);
  }
  bossDie() {
    this._noise(0.8, 0.4, 600);
    [220, 165, 110, 55].forEach((f, i) => this._tone(f, 0.4, 'sawtooth', 0.2, f / 2, i * 0.15));
  }
  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => this._tone(f, 0.35, 'triangle', 0.22, null, i * 0.22));
  }
  extraLife() {
    [660, 880, 1100, 1320].forEach((f, i) => this._tone(f, 0.12, 'sine', 0.18, null, i * 0.07));
  }

  // Simple bass loop: one soft triangle note every 0.28s, scheduled ahead.
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const stepDur = 0.28;
    this.musicTimer = window.setInterval(() => {
      if (this.muted || this.ctx.state !== 'running') return;
      const freq = this.bassNotes[this.bassStep % this.bassNotes.length];
      this.bassStep++;
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.11, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + stepDur * 0.95);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + stepDur);
    }, stepDur * 1000);
  }
}
