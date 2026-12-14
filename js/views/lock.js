import { useState, useEffect } from 'preact/hooks';
import { html, Door, Icon, Sheet } from '../ui.js';
import { unlock, eraseAll } from '../store.js';

export function Splash({ onDone }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { const a = setTimeout(() => setOpen(true), 350); const b = setTimeout(onDone, 1900); return () => { clearTimeout(a); clearTimeout(b); }; }, []);
  return html`<div onClick=${onDone} style="min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;cursor:pointer">
    <svg width="200" height="200" viewBox="0 0 120 120" role="img" aria-label="Safehouse">
      <rect x="22" y="12" width="76" height="96" fill="#C9A54C" style=${`opacity:${open ? 1 : 0};transition:opacity 1.2s ease`}></rect>
      <rect x="22" y="12" width="76" height="96" fill="none" stroke="#C9A54C" stroke-width="5" stroke-linejoin="round"></rect>
      <g style=${`transform-origin:22px 60px;transform:scaleX(${open ? 0.76 : 1});transition:transform 1.2s cubic-bezier(.6,0,.2,1)`}>
        <path d="M22 12L98 20V100L22 108Z" fill="#151517" stroke="#C9A54C" stroke-width="4" stroke-linejoin="round"></path>
        <circle cx="50" cy="60" r="11" fill="none" stroke="#C9A54C" stroke-width="3"></circle>
        <path d="M50 60V51" stroke="#C9A54C" stroke-width="3" stroke-linecap="round"></path>
      </g>
    </svg>
    <div style="display:flex;flex-direction:column;align-items:center;gap:8px">
      <div style="font-family:var(--serif);font-size:34px;font-weight:700;letter-spacing:.2em">SAFEHOUSE</div>
      <div class="mono" style="font-size:12px;letter-spacing:.3em;color:var(--gold)">KEEP IT QUIET</div>
    </div>
  </div>`;
}

export function Lock({ onOpen, onReset }) {
  const [pin, setPin] = useState('');
  const [state, setState] = useState(''); // '' | checking | bad
  const [tries, setTries] = useState(0);
  const [waitUntil, setWaitUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [forgot, setForgot] = useState(false);
  useEffect(() => { if (waitUntil > Date.now()) { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); } }, [waitUntil]);
  const waiting = waitUntil > now;

  const submit = async (p = pin) => {
    if (p.length < 4 || state === 'checking' || waiting) return;
    setState('checking');
    const slot = await unlock(p);
    if (slot) { setPin(''); setState(''); onOpen(); return; }
    const n = tries + 1; setTries(n); setState('bad'); setPin('');
    if (n >= 5) { setWaitUntil(Date.now() + 30000); setNow(Date.now()); setTries(0); }
  };
  const press = (d) => { if (waiting || state === 'checking') return; const p = (state === 'bad' ? '' : pin) + d; if (p.length > 6) return; setPin(p); setState(''); };
  useEffect(() => {
    const k = (e) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') setPin(pin.slice(0, -1)); else if (e.key === 'Enter') submit(); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });

  return html`<div class="screen nonav" style="min-height:100dvh;align-items:center;padding-top:calc(48px + env(safe-area-inset-top))">
    <span style="color:var(--gold)"><${Door} size=${64} handle="dial" /></span>
    <div class="label" style="justify-content:center">Safehouse</div>
    <h1 style="font-size:28px">Enter your code</h1>
    <div class=${'dots' + (state === 'bad' ? ' bad shake' : '')} aria-label=${pin.length + ' digits entered'}>
      ${[0, 1, 2, 3, 4, 5].map(i => html`<i class=${i < pin.length ? 'on' : ''} style=${i >= 4 && pin.length <= 4 ? 'opacity:.25' : ''}></i>`)}
    </div>
    <div style="min-height:24px;font-size:14px;color:${state === 'bad' ? 'var(--redink)' : 'var(--mute)'}" role="status">
      ${waiting ? `Too many tries. Wait ${Math.ceil((waitUntil - now) / 1000)} s.` : state === 'checking' ? 'Checking…' : state === 'bad' ? 'Wrong code. Try again.' : ''}
    </div>
    <div class="pad" style="margin-top:auto">
      ${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => html`<button type="button" onClick=${() => press(d)}>${d}</button>`)}
      <button type="button" class="plain" aria-label="Delete" onClick=${() => setPin(pin.slice(0, -1))}><${Icon} n="back" size=${26} /></button>
      <button type="button" onClick=${() => press('0')}>0</button>
      <button type="button" class="plain" style="color:var(--gold);font-weight:600" disabled=${pin.length < 4} onClick=${() => submit()}>Open</button>
    </div>
    <button class="btn link" onClick=${() => setForgot(true)}>Forgot your code?</button>
    <${Sheet} open=${forgot} onClose=${() => setForgot(false)} label="Forgot code">
      <h2>No back door</h2>
      <p class="muted" style="margin:0">Your vault is encrypted with your code and nobody else has a copy, including us. If you can't remember it, the only option is to erase this phone's Safehouse and start over (or restore a backup).</p>
      <button class="btn danger" onClick=${async () => { await eraseAll(); setForgot(false); onReset(); }}>Erase and start over</button>
      <button class="btn ghost" onClick=${() => setForgot(false)}>Keep trying</button>
    </${Sheet}>
  </div>`;
}
