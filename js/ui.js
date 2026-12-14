import { h } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import htm from 'htm';
import { getVault, subscribe, update, photoURL, savePhoto, compressImage, deletePhoto } from './store.js';
import { GUN_SVG, DOOR } from './art.js';

export const html = htm.bind(h);

// ---------- routing ----------
export function go(path) { location.hash = '#' + path; }
export function useRoute() {
  const [r, setR] = useState(location.hash.slice(1) || '/vault');
  useEffect(() => { const f = () => { setR(location.hash.slice(1) || '/vault'); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return r;
}

// ---------- vault state ----------
export function useVault() {
  const [v, setV] = useState(getVault());
  useEffect(() => subscribe(setV), []);
  return [v, update];
}

// ---------- toast ----------
let toastSet = null;
export function toast(msg) { toastSet && toastSet(msg); }
export function Toaster() {
  const [m, setM] = useState('');
  useEffect(() => { toastSet = (x) => { setM(x); clearTimeout(toastSet.t); toastSet.t = setTimeout(() => setM(''), 2600); }; }, []);
  return m ? html`<div class="toast" role="status">${m}</div>` : null;
}

// ---------- art ----------
const raw = (s) => ({ dangerouslySetInnerHTML: { __html: s } });
export function Door({ size = 18, handle = 'knob' }) {
  return html`<svg width=${size} height=${size} viewBox="0 0 120 120" aria-hidden="true" ...${raw(DOOR[handle])}></svg>`;
}
export function Gun({ type = 'pistol', w, h: hh, label }) {
  const g = GUN_SVG[type] || GUN_SVG.pistol;
  const [, , vw, vh] = g.vb.split(' ').map(Number);
  const height = hh || Math.round(w * vh / vw);
  return html`<svg width=${w} height=${height} viewBox=${g.vb} role=${label ? 'img' : null} aria-label=${label || null} aria-hidden=${label ? null : 'true'} style="color:inherit" ...${raw(g.inner)}></svg>`;
}
const P = {
  back: '<path d="M15 5l-7 7 7 7"/>', chev: '<path d="M9 5l7 7-7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  vault: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="12" cy="12" r="3"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
  ammo: '<path d="M6 21V9c0-3 1-5 2-6 1 1 2 3 2 6v12zM14 21V9c0-3 1-5 2-6 1 1 2 3 2 6v12z"/><path d="M6 17h4M14 17h4"/>',
  files: '<path d="M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
  intel: '<path d="M12 13v8M8.5 9.5a5 5 0 0 1 7 0M5.5 6.5a9 9 0 0 1 13 0"/><circle cx="12" cy="13" r="1.5" fill="currentColor"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12l5 5 9-10"/>', warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M10 2h4"/>', share: '<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13"/>',
  camera: '<path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="4"/>',
  up: '<path d="M6 15l6-6 6 6"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
};
export function Icon({ n, size = 20, stroke = 2, color }) {
  return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke=${color || 'currentColor'} stroke-width=${stroke} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ...${raw(P[n])}></svg>`;
}

// ---------- layout bits ----------
export function Label({ children }) { return html`<div class="label"><${Door} />${children}</div>`; }
export function Back({ to, children }) {
  return html`<button class="back" onClick=${() => to ? go(to) : history.back()}><${Icon} n="back" />${children}</button>`;
}
const TABS = [['/vault', 'Vault', 'vault'], ['/training', 'Training', 'target'], ['/ammo', 'Ammo', 'ammo'], ['/files', 'Files', 'files'], ['/intel', 'Intel', 'intel']];
export function Nav({ route }) {
  return html`<nav class="tabs" aria-label="Main"><div class="in">
    ${TABS.map(([p, l, i]) => html`<a href=${'#' + p} aria-current=${route.startsWith(p) ? 'page' : null}><${Icon} n=${i} size=${22} />${l}</a>`)}
  </div></nav>`;
}
export function Seg({ options, value, onChange, label }) {
  return html`<div class="seg" role="group" aria-label=${label}>${options.map(([v, l]) => html`<button type="button" aria-pressed=${value === v} onClick=${() => onChange(v)}>${l}</button>`)}</div>`;
}
export function Chips({ options, value, onChange, label }) {
  return html`<div class="chips" role="group" aria-label=${label}>${options.map(([v, l]) => html`<button type="button" class="chip" aria-pressed=${value === v} onClick=${() => onChange(v)}>${l}</button>`)}</div>`;
}
export function Stepper({ value, onChange, step = 1, min = 0, label }) {
  return html`<div class="stepper"><button type="button" aria-label=${'Less ' + (label || '')} onClick=${() => onChange(Math.max(min, value - step))}>−</button><span>${value}</span><button type="button" aria-label=${'More ' + (label || '')} onClick=${() => onChange(value + step)}>+</button></div>`;
}
export function Field({ label, children }) { return html`<label class="field">${label}${children}</label>`; }
export function Input({ value, onInput, ...rest }) {
  return html`<input class="input" value=${value ?? ''} onInput=${(e) => onInput(e.target.value)} ...${rest} />`;
}
export function Sheet({ open, onClose, children, label }) {
  if (!open) return null;
  return html`<div class="overlay" onClick=${(e) => e.target === e.currentTarget && onClose()}><div class="sheet" role="dialog" aria-modal="true" aria-label=${label}>${children}</div></div>`;
}

// ---------- photos ----------
export function PhotoImg({ id, alt }) {
  const [u, setU] = useState(null);
  useEffect(() => { let on = true; photoURL(id).then(x => on && setU(x)); return () => { on = false; }; }, [id]);
  return u ? html`<img src=${u} alt=${alt || ''} />` : null;
}
export function PhotoSlot({ id, label, onChange, wide }) {
  const ref = useRef();
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    setBusy(true);
    try { const small = await compressImage(f); const nid = await savePhoto(small); if (id) deletePhoto(id); onChange(nid); }
    catch { toast("Couldn't save that photo"); }
    setBusy(false); e.target.value = '';
  };
  return html`<label class=${'photo' + (wide ? ' wide' : '')}>
    <input ref=${ref} type="file" accept="image/*" capture="environment" onChange=${pick} aria-label=${'Photo: ' + label} />
    ${id ? html`<${PhotoImg} id=${id} alt=${label} />` : html`<span>${busy ? 'Saving…' : label}</span>`}
  </label>`;
}

// ---------- helpers ----------
export const gunName = (g) => (g.nick && g.nick.trim()) || [g.make, g.model].filter(Boolean).join(' ') || 'Unnamed gun';
export const detailed = (v) => v.profile.details === true;
export const fileNo = (n) => 'NO. ' + String(n || 0).padStart(4, '0');
export function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
