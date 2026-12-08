// Sunset Strikers — all sound is synthesized with WebAudio, no audio files.
// One clear job: kick thumps, whistles, crowd cheers and the crowd murmur.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.murmur = null;
    this.enabled = true;
  }

  // Must be called from a user gesture at least once; browsers block audio before that.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  _noiseBuffer(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  _tone(freq, dur, type, gain, when = 0, slideTo = null) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  _noise(dur, gain, filterFreq, type = 'bandpass', when = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(dur + 0.1);
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  /** Boot thump: a low sine drop. */
  kick(power = 1) {
    this._tone(150, 0.12, 'sine', 0.5 * power, 0, 55);
    this._noise(0.06, 0.25 * power, 900, 'lowpass');
  }

  /** Softer pass click. */
  pass() {
    this._tone(220, 0.07, 'triangle', 0.28, 0, 140);
  }

  /** Ball bouncing off a post or the frame. */
  clank() {
    this._tone(620, 0.16, 'square', 0.12, 0, 340);
    this._tone(930, 0.1, 'square', 0.07, 0.02, 500);
  }

  /** Referee whistle: two blasts, or one long blast for full time. */
  whistle(long = false) {
    const blast = (start, dur) => {
      this._tone(2150, dur, 'square', 0.1, start);
      this._tone(2280, dur, 'square', 0.06, start);
    };
    if (long) {
      blast(0, 0.9);
    } else {
      blast(0, 0.22);
      blast(0.3, 0.22);
    }
  }

  /** The crowd erupts: rising noise swell with scattered whistles. */
  cheer() {
    this._noise(2.4, 0.5, 1100);
    this._noise(1.8, 0.3, 2400, 'bandpass', 0.15);
    this._tone(2400, 0.3, 'sine', 0.05, 0.4, 2900);
    this._tone(2600, 0.25, 'sine', 0.04, 0.9, 2100);
  }

  /** A disappointed groan when a shot misses. */
  groan() {
    this._noise(0.9, 0.22, 420, 'lowpass');
  }

  /** Quiet crowd bed that runs under the match once audio is unlocked. */
  startMurmur() {
    if (!this.ctx || this.murmur) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(3);
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 700;
    filter.Q.value = 0.4;
    const g = this.ctx.createGain();
    g.gain.value = 0.045;
    src.connect(filter).connect(g).connect(this.master);
    src.start();
    this.murmur = src;
  }
}
