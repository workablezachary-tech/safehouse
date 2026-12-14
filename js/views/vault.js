import { useState, useEffect } from 'preact/hooks';
import { html, Label, Icon, Gun, go, useVault, gunName } from '../ui.js';
import { lock } from '../store.js';
import { FINISHES } from './onboarding.js';

export function safesInfo(v) {
  const per = v.profile.slots || 8;
  const active = v.guns.filter(g => g.status === 'active');
  const count = (s) => active.filter(g => g.safe === s).length;
  let unlocked = 1;
  while (count(unlocked) >= per) unlocked++;
  const maxUsed = Math.max(0, ...active.map(g => g.safe));
  unlocked = Math.max(unlocked, maxUsed);
  return { per, active, count, unlocked };
}
export function firstFreeSlot(v) {
  const { per, active, unlocked } = safesInfo(v);
  for (let s = 1; s <= unlocked; s++) for (let i = 0; i < per; i++) if (!active.some(g => g.safe === s && g.slot === i)) return [s, i];
  return [unlocked + 1, 0];
}

export function VaultView({ safe }) {
  const [v] = useVault();
  const { per, active, count, unlocked } = safesInfo(v);
  const cur = Math.min(safe || unlocked, unlocked);
  const fin = FINISHES[v.profile.finish || 'night'];
  const inSafe = active.filter(g => g.safe === cur);
  const n = inSafe.length;
  const total = active.length;
  return html`<div class="screen">
    <div class="head">
      <div>
        <${Label}>${v.profile.codename}</${Label}>
        <h1 style="font-size:34px;margin-top:4px">The Vault</h1>
        <div class="sub">${total} firearm${total === 1 ? '' : 's'} · ${unlocked} safe${unlocked === 1 ? '' : 's'}</div>
      </div>
      <div class="icons">
        <button class="iconbtn gold" aria-label="Add a gun" onClick=${() => { const [s2, i2] = firstFreeSlot(v); go(`/add/${s2}/${i2}`); }}><${Icon} n="plus" /></button>
        <a class="iconbtn" href="#/settings" aria-label="Settings"><${Icon} n="gear" /></a>
        <button class="iconbtn" aria-label="Lock Safehouse" onClick=${() => lock()}><${Icon} n="lock" /></button>
      </div>
    </div>

    <div class="safetabs" role="group" aria-label="Safes">
      ${Array.from({ length: unlocked }, (_, i) => i + 1).map(s => html`
        <button class="safetab" aria-pressed=${s === cur} onClick=${() => go('/vault/' + s)}><b>Safe ${s}</b><small>${count(s) >= per ? 'Full' : count(s) + ' / ' + per}</small></button>`)}
      <div class="safetab locked" aria-label=${'Safe ' + (unlocked + 1) + ', locked'}><${Icon} n="lock" size=${16} /><small>Safe ${unlocked + 1}</small></div>
    </div>

    <div class="safe" style=${`--sbody:${fin[1]};--strim:${fin[2]}`}>
      <div class="top">
        <div style="display:flex;align-items:center;gap:8px"><div class="dial" style=${`border-color:${fin[2]}`}><i style=${`background:${fin[2]}`}></i></div><b style="font-family:var(--serif);font-size:16px">Safe ${cur}</b></div>
        <span class="mono tiny" style="letter-spacing:.08em;color:var(--ink2)">${n} of ${per} slots${n >= per ? ' · Full' : ''}</span>
      </div>
      <div class="fill"><i style=${`width:${Math.round(n / per * 100)}%`}></i></div>
      <div class="slots">
        ${Array.from({ length: per }, (_, i) => {
          const g = inSafe.find(x => x.slot === i);
          return g ? html`<a class="slot" href=${'#/gun/' + g.id}>
              <div class="sil"><${Gun} type=${g.type} w=${g.type === 'pistol' ? 46 : 112} h=${g.type === 'pistol' ? 34 : 32} /></div>
              <div><div class="n">${gunName(g)}</div><div class="c">${g.caliber || '—'}</div></div></a>`
            : html`<a class="slot empty" href=${`#/add/${cur}/${i}`} aria-label=${'Add a gun to slot ' + (i + 1)}><${Icon} n="plus" /><span class="tiny">Empty slot</span></a>`;
        })}
      </div>
      <div class="handle" style=${`background:${fin[2]}`}></div>
    </div>

    ${total === 0 ? html`<div class="note gold">Tap an empty slot to file your first gun.</div>`
      : html`<div class="card" style="display:flex;align-items:center;gap:12px"><${Icon} n="lock" color="var(--gold)" />
        <span class="small" style="color:var(--ink2)">Fill Safe ${unlocked} to unlock <b style="color:var(--ink)">Safe ${unlocked + 1}</b> · ${per - count(unlocked)} slot${per - count(unlocked) === 1 ? '' : 's'} to go</span></div>`}
  </div>`;
}

export function SafeUnlocked({ safe }) {
  const [v] = useVault();
  const [on, setOn] = useState(false);
  useEffect(() => { const t = setTimeout(() => setOn(true), 300); return () => clearTimeout(t); }, []);
  const { per, active } = safesInfo(v);
  return html`<div class="screen nonav" style="min-height:100dvh;align-items:center;text-align:center">
    <div class="mono" style="font-size:12px;letter-spacing:.3em;color:var(--gold);margin-top:24px">CLEARANCE RAISED</div>
    <div style="position:relative;width:260px;height:280px;display:flex;align-items:center;justify-content:center">
      <svg width="260" height="280" viewBox="0 0 260 280" aria-hidden="true" style="position:absolute;inset:0"><path d="M130 140L10 0M130 140L250 0M130 140L0 140M130 140L260 140M130 140L10 280M130 140L250 280M130 140L130 0M130 140L130 280" stroke="#C9A54C" stroke-width="1" style=${`opacity:${on ? 0.35 : 0};transition:opacity 1.2s`}></path></svg>
      <div style=${`width:180px;height:210px;border-radius:20px;background:#151517;box-shadow:0 0 0 3px #C9A54C inset,0 18px 40px rgba(0,0,0,.6);position:relative;display:flex;align-items:center;justify-content:center;transform:scale(${on ? 1 : 0.8});transition:transform .9s cubic-bezier(.2,1.4,.4,1)`}>
        <div style=${`width:80px;height:80px;border-radius:50%;border:5px solid #C9A54C;display:flex;align-items:center;justify-content:center;transform:rotate(${on ? 270 : 0}deg);transition:transform 1.4s cubic-bezier(.6,0,.2,1)`}><div style="width:7px;height:28px;border-radius:4px;background:#C9A54C;margin-bottom:24px"></div></div>
        <div class="mono" style="position:absolute;bottom:14px;left:0;right:0;font-size:12px;letter-spacing:.24em;color:#C9A54C">SAFE ${safe}</div>
      </div>
    </div>
    <h1 style="font-size:36px">Safe ${safe} unlocked</h1>
    <p class="muted" style="margin:0">You filled all ${per} slots in Safe ${safe - 1}. Here are ${per} more.</p>
    <div class="grid2" style="width:100%"><div class="stat"><b class="big" style="font-size:24px">${active.length}</b><span>Guns filed</span></div><div class="stat"><b class="big" style="font-size:24px">${safe}</b><span>Safes</span></div></div>
    <button class="btn" style="margin-top:auto" onClick=${() => go('/vault/' + safe)}>Open Safe ${safe}</button>
  </div>`;
}
