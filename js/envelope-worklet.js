// Runs on the audio thread: high-pass filter, then the loudest sample in every 2 ms frame, in dB.
// Sends frames to the page in small batches, so short sounds like shots and trigger clicks aren't missed.
class Envelope extends AudioWorkletProcessor {
  constructor() {
    super();
    this.hp = 800; this.py = 0; this.px = 0; this.m = 0; this.n = 0;
    this.hop = Math.max(1, Math.round(sampleRate * 0.002));
    this.buf = new Float32Array(16); this.k = 0;
    this.port.onmessage = (e) => { if (e.data && e.data.hp) this.hp = e.data.hp; };
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    const rc = 1 / (2 * Math.PI * this.hp), a = rc / (rc + 1 / sampleRate);
    for (let i = 0; i < ch.length; i++) {
      const x = ch[i];
      this.py = a * (this.py + x - this.px); this.px = x;
      const v = this.py < 0 ? -this.py : this.py; if (v > this.m) this.m = v;
      if (++this.n >= this.hop) {
        this.buf[this.k++] = 20 * Math.log10(this.m + 1e-7); this.m = 0; this.n = 0;
        if (this.k === this.buf.length) { this.port.postMessage({ frames: this.buf.slice(0), t: currentTime }); this.k = 0; }
      }
    }
    return true;
  }
}
registerProcessor('safehouse-envelope', Envelope);
