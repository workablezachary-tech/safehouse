import { useState, useRef, useEffect } from 'preact/hooks';
import { html } from '../ui.js';

// A par timer that can hear your shots or clicks.
// `listener` is a running Listener (or null for beep-only), `tap` is a ref the parent's onEvent calls.
let ownCtx = null;
function beepOnly(delay, freq = 2200, dur = 0.16) {
  ownCtx ||= new (window.AudioContext || window.webkitAudioContext)();
  if (ownCtx.state === 'suspended') ownCtx.resume();
  const t0 = ownCtx.currentTime + delay;
  const o = ownCtx.createOscillator(), g = ownCtx.createGain();
  o.type = 'square'; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.35, t0 + 0.005); g.gain.setValueAtTime(0.35, t0 + dur - 0.01); g.gain.linearRampToValueAtTime(0, t0 + dur);
  o.connect(g); g.connect(ownCtx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}

const weeksSince = (iso) => iso ? Math.max(0, Math.floor((Date.now() - new Date(iso + 'T12:00').getTime()) / (7 * 864e5))) : 0;
export const effPar = (d) => Math.max(0.3, Math.round(((d.par || 0) - (d.shift ? 0.05 * weeksSince(d.created) : 0)) * 100) / 100);
export function DrillTimer({ drill, listener, tap, onRep }) {
  const parShift = drill.par > 0 ? effPar(drill) - drill.par : 0;
  const [par, setPar] = useState(Math.max(0, (drill.par || 0) + parShift));
  const [phase, setPhase] = useState('ready');
  const [last, setLast] = useState(null);
  const timers = useRef([]);
  useEffect(() => { setPar(Math.max(0, (drill.par || 0) + parShift)); setLast(null); }, [drill.id]);
  useEffect(() => () => { repId.current++; timers.current.forEach(t => { clearTimeout(t); clearInterval(t); }); if (tap) tap.current = null; }, []);
  const shots = Math.max(1, Math.min(drill.shots || 1, 12));

  const repId = useRef(0);
  const clearAll = () => { timers.current.forEach(t => { clearTimeout(t); clearInterval(t); }); timers.current = []; };
  // Cancel whatever rep is running (used when switching drills or leaving the screen).
  const cancel = () => { repId.current++; clearAll(); if (tap) tap.current = null; setPhase('ready'); };
  useEffect(() => { cancel(); }, [drill.id]);

  const start = () => {
    if (phase !== 'ready') return;
    clearAll();
    const id = ++repId.current; // every rep gets its own id, so leftovers from an old rep can't touch this one
    setPhase('standby'); setLast(null);
    const delay = 1.5 + Math.random() * 2.5;
    const windowSec = (par > 0 ? par : shots * 0.8 + 1.5) + 1.5;
    const done = (rep) => { if (id !== repId.current) return; repId.current++; clearAll(); if (tap) tap.current = null; setLast(rep); setPhase('ready'); onRep(rep); };
    if (listener) {
      const t0 = listener.beep(delay);
      if (par > 0) listener.beep(delay + par, 1500, 0.22);
      const hits = [];
      tap.current = (ev) => { if (id === repId.current && ev.on && ev.t > t0 + 0.05 && ev.t < t0 + windowSec) hits.push(ev.t - t0); };
      const finish = () => done(hits.length ? { t: +hits[Math.min(hits.length, shots) - 1].toFixed(2), first: +hits[0].toFixed(2), n: hits.length } : { t: null, n: 0 });
      timers.current.push(setTimeout(() => { if (id === repId.current) setPhase('go'); }, delay * 1000));
      // stop early once we've heard every shot the drill calls for
      timers.current.push(setInterval(() => { if (hits.length >= shots) timers.current.push(setTimeout(finish, 150)); }, 80));
      timers.current.push(setTimeout(finish, (delay + windowSec) * 1000 + 200));
    } else {
      beepOnly(delay); if (par > 0) beepOnly(delay + par, 1500, 0.22);
      timers.current.push(setTimeout(() => { if (id === repId.current) setPhase('go'); }, delay * 1000));
      timers.current.push(setTimeout(() => done({ t: null, n: 0 }), (delay + windowSec) * 1000));
    }
  };


  const sig = { ready: ['READY', 'Hands relaxed. Tap start.', 'var(--card)', 'var(--line)', 'var(--ink)'],
    standby: ['STANDBY', 'Wait for the beep…', 'var(--card)', 'var(--line2)', 'var(--mute)'],
    go: ['BEEP', listener ? 'Go. Listening for ' + shots + (shots > 1 ? ' shots' : ' shot') : 'Go', 'var(--goldbg)', 'var(--gold)', 'var(--gold)'] }[phase];
  const vs = last && last.t != null && par > 0 ? last.t - par : null;

  return html`<div style="display:flex;flex-direction:column;gap:12px">
    <div class="card" style="display:flex;justify-content:space-between;align-items:center">
      <div><div class="mono tiny muted">PAR TIME</div><div class="big" style="font-size:32px">${par > 0 ? par.toFixed(2) + 's' : 'Off'}</div></div>
      <div class="stepper"><button type="button" aria-label="Lower par" onClick=${() => setPar(Math.max(0, Math.round((par - 0.05) * 100) / 100))}>−</button><button type="button" aria-label="Raise par" onClick=${() => setPar(Math.round((par + 0.05) * 100) / 100)}>+</button></div>
    </div>
    <div style=${`height:120px;border-radius:16px;background:${sig[2]};border:1px solid ${sig[3]};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px`} role="status">
      <div class="mono" style=${`font-size:22px;letter-spacing:.2em;color:${sig[4]}`}>${sig[0]}</div>
      <div class="tiny muted">${sig[1]}</div>
    </div>
    ${last && html`<div class="card" style="display:flex;justify-content:space-between;align-items:center">
      ${last.t != null ? html`<span><b class="big" style="font-size:24px">${last.t.toFixed(2)}s</b> <span class="tiny muted">${last.n} heard${last.n > 1 ? ' · first ' + last.first.toFixed(2) + 's' : ''}</span></span>
        ${vs != null && html`<span class="small" style=${`color:${vs <= 0 ? 'var(--green)' : 'var(--redink)'}`}>${vs <= 0 ? 'Under par ' + Math.abs(vs).toFixed(2) : 'Over par +' + vs.toFixed(2)}</span>`}`
        : html`<span class="small muted">${listener ? 'Nothing heard. Move the phone closer or recalibrate.' : 'Rep done (timer only).'}</span>`}
    </div>`}
    <button class="btn" disabled=${phase !== 'ready'} onClick=${start}>${phase === 'ready' ? (last ? 'Next rep' : 'Start') : 'Running…'}</button>
  </div>`;
}
