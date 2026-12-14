// Shot and dry-fire click detection from the microphone.
// Method: high-pass filter, 2 ms peak envelope in dB, and an onset rule:
//   loud enough above the room's background, a sudden jump, not too soon after the last one,
//   and (dry fire) short like a click rather than long like a slide rack.

export const PRESETS = {
  live: { hp: 800, sens: 24, nb: 12, gapMs: 70, maxWidth: 999 },
  dry: { hp: 2000, sens: 14, nb: 0, gapMs: 150, maxWidth: 12 },
};
const FRAME = 0.002;

function pct(arr, p) { const s = Array.from(arr).sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }

export class Listener {
  constructor({ mode = 'live', settings = {}, onEvent = () => {}, onLevel = () => {} }) {
    this.mode = mode;
    this.set = { ...PRESETS[mode], ...settings };
    this.onEvent = onEvent; this.onLevel = onLevel;
    this.env = []; this.base = 0; this.done = 0; this.last = -1e9;
    this.floor = -60; this.peaks = []; this.muted = []; this.anchor = null;
  }
  update(settings) { Object.assign(this.set, settings); }
  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.src = this.ctx.createMediaStreamSource(this.stream);
    this.proc = this.ctx.createScriptProcessor(2048, 1, 1);
    const sr = this.ctx.sampleRate, hop = Math.max(1, Math.round(sr * FRAME));
    const st = { py: 0, px: 0, n: 0, m: 0, seen: 0 };
    this.proc.onaudioprocess = (e) => {
      const x = e.inputBuffer.getChannelData(0);
      if (this.anchor === null) this.anchor = this.ctx.currentTime - x.length / sr;
      const rc = 1 / (2 * Math.PI * this.set.hp), a = rc / (rc + 1 / sr);
      let chunkMax = -120;
      for (let i = 0; i < x.length; i++) {
        st.py = a * (st.py + x[i] - st.px); st.px = x[i];
        const v = st.py < 0 ? -st.py : st.py; if (v > st.m) st.m = v;
        if (++st.n >= hop) { const db = 20 * Math.log10(st.m + 1e-7); this.env.push(db); if (db > chunkMax) chunkMax = db; st.n = 0; st.m = 0; }
      }
      this.scan();
      this.onLevel(Math.max(0, chunkMax - this.floor));
      // keep memory bounded: drop envelope older than 20 s
      const keep = 10000;
      if (this.env.length > keep * 2) { const cut = this.env.length - keep; this.env = this.env.slice(cut); this.base += cut; this.done -= cut; }
    };
    this.src.connect(this.proc);
    this.proc.connect(this.ctx.destination);
  }
  timeOf(frameAbs) { return (this.anchor || 0) + frameAbs * FRAME; }
  now() { return this.ctx ? this.ctx.currentTime : 0; }
  mute(from, to) { this.muted.push([from, to]); if (this.muted.length > 20) this.muted.shift(); }
  scan() {
    const env = this.env, n = env.length;
    // background level: median of the last ~10 s, refreshed as we go
    if (n > 50 && (this._fc = (this._fc || 0) + 1) % 4 === 0) {
      const s = []; for (let i = Math.max(0, n - 5000); i < n; i += 5) s.push(env[i]);
      this.floor = pct(s, 0.5);
    }
    const S = this.set, thr = this.floor + S.sens;
    const end = n - 25; // need 50 ms of lookahead to measure peak and width
    for (let i = Math.max(this.done, 10); i < end; i++) {
      this.done = i + 1;
      if (env[i] < thr) continue;
      let pre = Infinity; for (let k = i - 10; k < i; k++) if (env[k] < pre) pre = env[k];
      if (env[i] - pre < 6) continue;
      const abs = this.base + i;
      if ((abs - this.last) * FRAME * 1000 < S.gapMs) continue;
      let peak = env[i], pi = i;
      for (let k = i; k < i + 8; k++) if (env[k] > peak) { peak = env[k]; pi = k; }
      let w = 0; for (let k = pi; k < n && env[k] > peak - 12 && w < 25; k++) w++;
      this.last = abs;
      const t = this.timeOf(abs), width = w * FRAME * 1000, rel = peak - this.floor;
      let on = true, why = '';
      if (this.muted.some(([a, b]) => t >= a && t <= b)) { on = false; why = 'timer beep'; }
      else if (this.mode === 'dry' && width > S.maxWidth) { on = false; why = 'too long for a click'; }
      else if (this.mode === 'dry' && S.minRel && rel < S.minRel) { on = false; why = 'too quiet'; }
      else if (S.nb) {
        const ref = this.peaks.length >= 3 ? pct(this.peaks, 0.9) : peak;
        if (peak < ref - S.nb) { on = false; why = 'quieter, likely another lane'; }
      }
      if (on) { this.peaks.push(peak); if (this.peaks.length > 30) this.peaks.shift(); }
      this.onEvent({ t, peak, rel, width, on, why });
    }
  }
  beep(delay = 0, freq = 2200, dur = 0.16) {
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.value = freq; o.type = 'square';
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.35, t0 + 0.005); g.gain.setValueAtTime(0.35, t0 + dur - 0.01); g.gain.linearRampToValueAtTime(0, t0 + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
    this.mute(t0 - 0.03, t0 + dur + 0.12);
    return t0;
  }
  async stop() {
    try { this.proc.disconnect(); this.src.disconnect(); } catch {}
    try { this.stream.getTracks().forEach(t => t.stop()); } catch {}
    try { await this.ctx.close(); } catch {}
  }
}

export const micSupported = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && window.isSecureContext;
