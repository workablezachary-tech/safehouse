import { useState, useEffect } from 'preact/hooks';
import { html, Back, Label, Icon, Chips, Field, Input, Sheet, go, toast, useVault, download } from '../ui.js';
import { changePin, setDecoy, hasDecoy, exportBackup, importBackup, eraseAll, currentSlot, lock, checkPin } from '../store.js';
import { decoyVault, STATES, today } from '../data.js';

export function SettingsView() {
  const [v, update] = useVault();
  const p = v.profile;
  const setP = (patch) => update(d => Object.assign(d.profile, patch));
  const [decoy, setDecoyOn] = useState(null);
  const [sheet, setSheet] = useState(null); // 'pin' | 'decoy' | 'erase' | 'restore'
  const [a, setA] = useState(''), [b, setB] = useState(''), [c, setC] = useState('');
  const [file, setFile] = useState(null);
  useEffect(() => { hasDecoy().then(setDecoyOn); }, []);
  const real = currentSlot() === 'real';
  const close = () => { setSheet(null); setA(''); setB(''); setC(''); setFile(null); };

  const doPin = async () => {
    if (!/^\d{4,6}$/.test(b) || b !== c) { toast('New codes must match and be 4 to 6 digits'); return; }
    if (await changePin(a, b)) { toast('Code changed'); close(); } else toast('Current code is wrong');
  };
  const doDecoy = async () => {
    if (!(await checkPin(a))) { toast('Vault code is wrong'); return; }
    if (b === a) { toast('Pick a decoy code different from your vault code'); return; }
    if (!/^\d{4,6}$/.test(b)) { toast('Decoy code must be 4 to 6 digits'); return; }
    await setDecoy(b, decoyVault({ codename: p.codename, state: p.state, slots: p.slots }));
    setDecoyOn(true); toast('Decoy vault ready'); close();
  };
  const backup = async () => {
    const blob = await exportBackup();
    download(blob, `safehouse-backup-${today()}.json`);
    setP({ lastBackup: today() });
    toast('Backup saved. It opens only with your vault code.');
  };
  const restore = async () => {
    if (!file) return;
    try { await importBackup(file); toast('Restored. Unlock with the code from that backup.'); close(); location.hash = ''; location.reload(); }
    catch { toast("That file isn't a Safehouse backup"); }
  };

  return html`<div class="screen nonav">
    <${Back} to="/vault">Vault</${Back}>
    <div><${Label}>Safehouse · control room</${Label}><h1 style="font-size:30px;margin-top:4px">Settings</h1></div>

    <${Field} label="Codename"><${Input} class="input mono" style="letter-spacing:.08em" value=${p.codename} onInput=${(x) => setP({ codename: x.toUpperCase() })} /></${Field}>
    <${Field} label="Your state"><select class="input" value=${p.state || ''} onChange=${(e) => setP({ state: e.target.value })}><option value="">Choose…</option>${STATES.map(([k, n]) => html`<option value=${k}>${n}</option>`)}</select></${Field}>

    <div class="sect">Security</div>
    <div class="rows">
      <button type="button" class="row" style="width:100%;background:none;border-left:0;border-right:0;border-top:0;cursor:pointer;text-align:left" onClick=${() => setSheet('pin')}><div><div class="t">Change code</div><div class="d">Your vault code</div></div><${Icon} n="chev" size=${18} color="var(--mute)" /></button>
      ${real && html`<button type="button" class="row" style="width:100%;background:none;border-left:0;border-right:0;border-top:0;cursor:pointer;text-align:left" onClick=${() => setSheet('decoy')}><div><div class="t">Decoy vault</div><div class="d">${decoy ? 'On · a second code opens a harmless vault' : 'Off'}</div></div><${Icon} n="chev" size=${18} color="var(--mute)" /></button>`}
      <div class="row"><div><div class="t">Auto-lock</div><div class="d">After leaving the app</div></div><${Chips} label="Auto-lock" options=${[[0, 'Now'], [1, '1 min'], [5, '5 min']]} value=${p.autoLock ?? 1} onChange=${(x) => setP({ autoLock: x })} /></div>
    </div>

    <div class="sect">Your data</div>
    <div class="note green">Everything lives on this phone only, encrypted with your vault code. If you lose the phone without a backup, it's gone.</div>
    <div class="rows">
      <div class="row"><div><div class="t">Encrypted backup</div><div class="d">${p.lastBackup ? 'Last backup ' + p.lastBackup : 'No backup yet'} · keep the file somewhere safe</div></div><button class="btn sm" onClick=${backup}>Back up</button></div>
      ${real && html`<div class="row"><div><div class="t">Restore</div><div class="d">Replaces everything here with a backup</div></div><button class="btn sm ghost" onClick=${() => setSheet('restore')}>Restore</button></div>`}
      <div class="row"><div><div class="t">Insurance report</div><div class="d">Guns, photos, serials, receipts</div></div><button class="btn sm ghost" onClick=${() => go('/insurance')}>Open</button></div>
    </div>

    <div class="sect">Vault</div>
    <div class="rows">
      <div class="row"><div><div class="t">Slots per safe</div><div class="d">Fill one to unlock the next</div></div><${Chips} label="Slots per safe" options=${[[6, '6'], [8, '8'], [12, '12']]} value=${p.slots} onChange=${(x) => {
        const busiest = Math.max(0, ...v.guns.filter(g => g.status === 'active').map(g => g.slot + 1));
        if (x < busiest) { toast('Some guns sit in higher slots. Move them first.'); return; }
        setP({ slots: x });
      }} /></div>
      <label class="row check"><div><div class="t">Use meters</div><div class="d">Distances in meters</div></div><input type="checkbox" checked=${p.units === 'm'} onChange=${() => setP({ units: p.units === 'm' ? 'yd' : 'm' })} /></label>
    </div>

    <div class="tiny muted" style="line-height:1.6">Safehouse 0.1 · test build<br />Gun silhouettes: Material Design Icons (Apache 2.0) and game-icons.net by Lorc and Delapouite (CC BY 3.0). Built with Preact (MIT) and htm (Apache 2.0).<br />Not legal advice. Follow every safety rule at the range and at home.</div>
    <button class="btn ghost" onClick=${() => lock()}><${Icon} n="lock" />Lock now</button>
    ${real && html`<button class="btn danger" onClick=${() => setSheet('erase')}>Erase everything on this phone</button>`}

    <${Sheet} open=${sheet === 'pin'} onClose=${close} label="Change code">
      <h2>Change code</h2>
      <${Input} type="password" inputmode="numeric" maxlength="6" value=${a} onInput=${setA} placeholder="Current code" aria-label="Current code" />
      <${Input} type="password" inputmode="numeric" maxlength="6" value=${b} onInput=${(x) => setB(x.replace(/\D/g, ''))} placeholder="New code (4 to 6 digits)" aria-label="New code" />
      <${Input} type="password" inputmode="numeric" maxlength="6" value=${c} onInput=${(x) => setC(x.replace(/\D/g, ''))} placeholder="New code again" aria-label="New code again" />
      <button class="btn" onClick=${doPin}>Change code</button>
    </${Sheet}>
    <${Sheet} open=${sheet === 'decoy'} onClose=${close} label="Decoy vault">
      <h2>Decoy vault</h2>
      <p class="muted small" style="margin:0">If someone forces you to open Safehouse, enter the decoy code. They'll see a vault with one shotgun and a box of birdshot, and nothing else.</p>
      <${Input} type="password" inputmode="numeric" maxlength="6" value=${a} onInput=${setA} placeholder="Your vault code" aria-label="Vault code" />
      <${Input} type="password" inputmode="numeric" maxlength="6" value=${b} onInput=${(x) => setB(x.replace(/\D/g, ''))} placeholder=${decoy ? 'New decoy code' : 'Decoy code'} aria-label="Decoy code" />
      <button class="btn" onClick=${doDecoy}>${decoy ? 'Reset decoy vault' : 'Turn on decoy vault'}</button>
      ${decoy && html`<button class="btn link" style="color:var(--redink)" onClick=${async () => { if (!(await checkPin(a))) { toast('Vault code is wrong'); return; } await setDecoy(null); setDecoyOn(false); toast('Decoy vault off'); close(); }}>Turn off decoy vault</button>`}
    </${Sheet}>
    <${Sheet} open=${sheet === 'restore'} onClose=${close} label="Restore">
      <h2>Restore a backup</h2>
      <p class="muted small" style="margin:0">This erases what's on this phone now and replaces it with the backup. You'll unlock with the vault code that was used when the backup was made.</p>
      <input type="file" accept="application/json,.json" class="input" style="padding-top:12px" onChange=${(e) => setFile(e.target.files[0])} aria-label="Backup file" />
      <button class="btn danger" disabled=${!file} onClick=${restore}>Erase and restore</button>
    </${Sheet}>
    <${Sheet} open=${sheet === 'erase'} onClose=${close} label="Erase">
      <h2>Erase everything?</h2>
      <p class="muted small" style="margin:0">All guns, photos, range days, transfers and both vaults are deleted from this phone. This can't be undone.</p>
      <${Input} value=${a} onInput=${setA} placeholder="Type ERASE" aria-label="Type ERASE to confirm" />
      <button class="btn danger" disabled=${a !== 'ERASE'} onClick=${async () => { await eraseAll(); location.hash = ''; location.reload(); }}>Erase for good</button>
    </${Sheet}>
  </div>`;
}
