// Shot and dry-fire click detection from the microphone.
// Method: high-pass filter, 2 ms peak envelope in dB, and an onset rule:
//   loud enough above the room's background, a sudden jump, not too soon after the last one,
//   and (dry fire) short like a click rather than long like a slide rack.

// Live-fire sensitivity levels: how far above background a sound must jump, and the shortest gap between two shots.
export const LIVE_LEVELS = { low: { sens: 34, gapMs: 120 }, medium: { sens: 28, gapMs: 90 }, high: { sens: 22, gapMs: 70 } };
export const PRESETS = {
  live: { hp: 800, sens: 28, nb: 14, gapMs: 90, maxWidth: 999 },
  dry: { hp: 2000, sens: 14, nb: 0, gapMs: 150, maxWidth: 12 },
};
const FRAME = 0.002;

function pct(arr, p) { const s = Array.from(arr).sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }

export class Listener {
  constructor({ mode = 'live', settings = {}, onEvent = () => {}, onLevel = () => {}, onModeChange = null }) {
    this.onModeChange = onModeChange;
    this.mode = mode;
    this.set = { ...PRESETS[mode], ...settings };
    this.onEvent = onEvent; this.onLevel = onLevel;
    this.env = []; this.base = 0; this.done = 0; this.last = -1e9;
    this.floor = -60; this.peaks = []; this.muted = []; this.anchor = null;
  }
  update(settings) { Object.assign(this.set, settings); if (this.node && settings.hp) this.node.port.postMessage({ hp: settings.hp }); }
  // micMode: 'auto' tries the raw mic first (best for gunshots) and falls back to the phone's standard
  // mic processing if the raw mic stays silent, which happens with some iPhones' built-in mic.
  async start() {
    const want = this.set.micMode || 'auto';
    await this._open(want === 'standard' ? 'standard' : 'raw');
    if (want === 'auto') {
      this._watch = setTimeout(async () => {
        const heard = this.env.length > 50 && Math.max(...this.env.slice(-500)) > -80;
        if (!heard && !this._stopped) { await this._close(); await this._open('standard'); this.onModeChange && this.onModeChange('standard'); }
      }, 1800);
    }
  }
  async _open(mode) {
    const audio = mode === 'raw' ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false } : { echoCancellation: true, noiseSuppression: false, autoGainControl: true };
    this.stream = await navigator.mediaDevices.getUserMedia({ audio });
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.ctx.onstatechange = () => { if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed' && !this._stopped) this.ctx.resume().catch(() => {}); };
    if (this.ctx.state !== 'running') await this.ctx.resume().catch(() => {});
    this.src = this.ctx.createMediaStreamSource(this.stream);
    this.sink = this.ctx.createGain(); this.sink.gain.value = 0; this.sink.connect(this.ctx.destination);
    this.info = { mode, sampleRate: this.ctx.sampleRate, engine: 'worklet' };
    try {
      await this.ctx.audioWorklet.addModule(new URL('./envelope-worklet.js', import.meta.url));
      this.node = new AudioWorkletNode(this.ctx, 'safehouse-envelope', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      this.node.port.postMessage({ hp: this.set.hp });
      this.node.port.onmessage = (e) => {
        if (this.anchor === null) this.anchor = e.data.t - e.data.frames.length * FRAME - this.base * FRAME - this.env.length * FRAME;
        this._ingest(e.data.frames);
      };
      this.src.connect(this.node); this.node.connect(this.sink);
    } catch {
      // older browsers: script processor fallback
      this.info.engine = 'script';
      this.proc = this.ctx.createScriptProcessor(2048, 1, 1);
      const sr = this.ctx.sampleRate, hop = Math.max(1, Math.round(sr * FRAME));
      const st = { py: 0, px: 0, n: 0, m: 0 };
      this.proc.onaudioprocess = (e) => {
        const x = e.inputBuffer.getChannelData(0);
        if (this.anchor === null) this.anchor = this.ctx.currentTime - x.length / sr - (this.base + this.env.length) * FRAME;
        const rc = 1 / (2 * Math.PI * this.set.hp), a = rc / (rc + 1 / sr);
        const out = [];
        for (let i = 0; i < x.length; i++) {
          st.py = a * (st.py + x[i] - st.px); st.px = x[i];
          const v = st.py < 0 ? -st.py : st.py; if (v > st.m) st.m = v;
          if (++st.n >= hop) { out.push(20 * Math.log10(st.m + 1e-7)); st.n = 0; st.m = 0; }
        }
        this._ingest(out);
      };
      this.src.connect(this.proc); this.proc.connect(this.sink);
    }
  }
  _ingest(frames) {
    let mx = -120;
    for (const db of frames) { this.env.push(db); if (db > mx) mx = db; }
    this.scan();
    this.lastDb = mx;
    this.onLevel(Math.max(0, mx - this.floor), mx);
    const keep = 10000;
    if (this.env.length > keep * 2) { const cut = this.env.length - keep; this.env = this.env.slice(cut); this.base += cut; this.done -= cut; }
  }
  async _close() {
    try { this.node && this.node.disconnect(); this.proc && this.proc.disconnect(); this.src && this.src.disconnect(); } catch {}
    try { this.stream && this.stream.getTracks().forEach(t => t.stop()); } catch {}
    try { this.ctx && await this.ctx.close(); } catch {}
    this.node = this.proc = this.src = this.ctx = null; this.anchor = null;
    this.env = []; this.base = 0; this.done = 0; this.last = -1e9;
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
  async stop() { this._stopped = true; clearTimeout(this._watch); await this._close(); }

}

export const micSupported = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && window.isSecureContext;
