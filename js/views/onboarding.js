import { useState } from 'preact/hooks';
import { html, Label, Field, Input, Chips, Door, go, toast } from '../ui.js';
import { createVaults, unlock, importBackup } from '../store.js';
import { newVault, decoyVault, STATES } from '../data.js';

export const FINISHES = { night: ['Night', '#151517', '#C9A54C'], steel: ['Gunmetal', '#2C2F33', '#BDBAB2'], gold: ['Gold trim', '#1B1B1E', '#E2C26A'] };
const IDEAS = ['AGENT NIGHTJAR', 'AGENT KESTREL', 'AGENT HERON', 'AGENT MAGPIE'];
const okCode = (c) => /^\d{4,6}$/.test(c);

export function Onboarding({ onDone }) {
  const [step, setStep] = useState(1);
  const [f, setF] = useState({ codename: '', state: '', pin: '', pin2: '', decoy: true, dpin: '', finish: 'night', slots: 8 });
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF({ ...f, [k]: v });

  const step2ok = okCode(f.pin) && f.pin === f.pin2 && (!f.decoy || (okCode(f.dpin) && f.dpin !== f.pin));
  const finish = async () => {
    setBusy(true);
    const base = { codename: f.codename.trim() || 'AGENT', state: f.state, slots: f.slots };
    const vault = newVault(base); vault.profile.finish = f.finish;
    const dv = decoyVault(base); dv.profile.finish = f.finish;
    await createVaults({ pin: f.pin, decoyPin: f.decoy ? f.dpin : null, vault, decoyVault: dv });
    await unlock(f.pin);
    location.hash = '#/vault';
    onDone();
  };

  return html`<div class="screen nonav" style="min-height:100dvh">
    <div class="grid3" style="gap:6px">${[1, 2, 3].map(i => html`<div style=${`height:4px;border-radius:2px;background:${i <= step ? 'var(--gold)' : '#26262A'}`}></div>`)}</div>

    ${step === 1 && html`
      <${Label}>Safehouse · new agent</${Label}>
      <h1>Pick a codename</h1>
      <p class="muted" style="margin:0">It's what Safehouse calls you. No email, no account, no real name. Everything you add stays encrypted on this phone.</p>
      <${Input} value=${f.codename} onInput=${(v) => set('codename')(v.toUpperCase())} placeholder="AGENT ..." aria-label="Codename" class="input mono" style="letter-spacing:.1em;height:56px;font-size:18px;border-color:var(--gold)" />
      <${Chips} label="Codename ideas" options=${IDEAS.map(i => [i, i])} value=${f.codename} onChange=${set('codename')} />
      <${Field} label="Your state">
        <select class="input" value=${f.state} onChange=${(e) => set('state')(e.target.value)}>
          <option value="">Choose…</option>${STATES.map(([c, n]) => html`<option value=${c}>${n}</option>`)}
        </select>
      </${Field}>
      <p class="tiny muted" style="margin:0">Used only to warn you when a sale needs to go through a licensed dealer.</p>
      <label class="btn link" style="cursor:pointer">Moving phones? Restore a backup
        <input type="file" accept="application/json,.json" style="position:absolute;opacity:0;width:1px;height:1px" aria-label="Restore a backup" onChange=${async (e) => {
          const file = e.target.files[0]; if (!file) return;
          try { await importBackup(file); toast('Restored. Unlock with your vault code.'); setTimeout(() => location.reload(), 900); }
          catch { toast("That file isn't a Safehouse backup"); }
        }} /></label>
    `}

    ${step === 2 && html`
      <${Label}>Safehouse · locks</${Label}>
      <h1>Set your codes</h1>
      <div class="card" style="display:flex;flex-direction:column;gap:10px">
        <b>Vault code</b><span class="small muted">4 to 6 digits. Opens your real vault. There's no way to recover it, so pick one you'll remember.</span>
        <div class="grid2">
          <${Input} type="password" inputmode="numeric" autocomplete="new-password" maxlength="6" value=${f.pin} onInput=${(v) => set('pin')(v.replace(/\D/g, ''))} aria-label="Vault code" placeholder="Code" />
          <${Input} type="password" inputmode="numeric" autocomplete="new-password" maxlength="6" value=${f.pin2} onInput=${(v) => set('pin2')(v.replace(/\D/g, ''))} aria-label="Repeat vault code" placeholder="Again" />
        </div>
        ${f.pin2.length >= 4 && f.pin !== f.pin2 && html`<span class="small" style="color:var(--redink)">The two codes don't match.</span>`}
      </div>
      <div class="card" style="display:flex;flex-direction:column;gap:10px">
        <label class="check"><div><b>Decoy code</b><div class="small muted">Opens a harmless fake vault (one shotgun, some birdshot) if someone makes you unlock the app.</div></div>
          <input type="checkbox" checked=${f.decoy} onChange=${() => set('decoy')(!f.decoy)} /></label>
        ${f.decoy && html`<${Input} type="password" inputmode="numeric" autocomplete="new-password" maxlength="6" value=${f.dpin} onInput=${(v) => set('dpin')(v.replace(/\D/g, ''))} aria-label="Decoy code" placeholder="Decoy code (different from your vault code)" />`}
        ${f.decoy && f.dpin && f.dpin === f.pin && html`<span class="small" style="color:var(--redink)">Pick a different code from your vault code.</span>`}
      </div>
    `}

    ${step === 3 && html`
      <${Label}>Safehouse · your first safe</${Label}>
      <h1>Choose your safe</h1>
      <div style="display:flex;justify-content:center;padding:6px 0">
        <div style=${`width:190px;height:210px;border-radius:18px;background:${FINISHES[f.finish][1]};box-shadow:0 0 0 2px ${FINISHES[f.finish][2]} inset,0 14px 30px rgba(0,0,0,.5);position:relative;display:flex;align-items:center;justify-content:center`}>
          <div style=${`width:72px;height:72px;border-radius:50%;border:4px solid ${FINISHES[f.finish][2]};display:flex;align-items:center;justify-content:center`}><div style=${`width:6px;height:24px;border-radius:3px;background:${FINISHES[f.finish][2]};margin-bottom:20px`}></div></div>
          <div style=${`position:absolute;right:16px;top:50%;width:10px;height:56px;margin-top:-28px;border-radius:5px;background:${FINISHES[f.finish][2]}`}></div>
          <div class="mono" style=${`position:absolute;bottom:12px;left:0;right:0;text-align:center;font-size:11px;letter-spacing:.2em;color:${FINISHES[f.finish][2]}`}>SAFE 1 · ${f.slots} SLOTS</div>
        </div>
      </div>
      <div class="grid3">${Object.entries(FINISHES).map(([k, [n, body, trim]]) => html`
        <button type="button" aria-pressed=${f.finish === k} onClick=${() => set('finish')(k)} style=${`height:64px;border-radius:12px;border:2px solid ${f.finish === k ? 'var(--gold)' : 'var(--line)'};background:var(--card);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font-size:13px;cursor:pointer`}>
          <span style=${`width:22px;height:22px;border-radius:6px;background:${body};box-shadow:0 0 0 2px ${trim} inset`}></span>${n}</button>`)}
      </div>
      <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:12px">
        <span>Slots per safe</span>
        <${Chips} label="Slots per safe" options=${[[6, '6'], [8, '8'], [12, '12']]} value=${f.slots} onChange=${set('slots')} />
      </div>
      <p class="small muted" style="margin:0">Fill a safe and the next one unlocks. You don't have to add a gun to look around.</p>
    `}

    <div style="margin-top:auto;display:flex;flex-direction:column;gap:8px">
      ${step === 1 && html`<button class="btn" disabled=${!f.codename.trim()} onClick=${() => setStep(2)}>Continue</button>`}
      ${step === 2 && html`<button class="btn" disabled=${!step2ok} onClick=${() => setStep(3)}>Continue</button>`}
      ${step === 3 && html`<button class="btn" disabled=${busy} onClick=${() => finish().catch(() => { setBusy(false); toast('Something went wrong. Try again.'); })}>${busy ? 'Locking it down…' : 'Build my safe'}</button>`}
      ${step > 1 && html`<button class="btn link" onClick=${() => setStep(step - 1)}>Back</button>`}
    </div>
  </div>`;
}
