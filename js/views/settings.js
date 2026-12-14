import { useState, useEffect, useRef } from 'preact/hooks';
import { Listener, micSupported } from '../detector.js';
import { html, Back, Label, Icon, Chips, Field, Input, Sheet, go, toast, useVault, download } from '../ui.js';
import { changePin, setDecoy, hasDecoy, exportBackup, importBackup, eraseAll, currentSlot, lock, checkPin } from '../store.js';
import { decoyVault, STATES, today } from '../data.js';
import { deletePhoto } from '../store.js';


function MicCheck({ mode, onMode }) {
  const [on, setOn] = useState(false);
  const [lvl, setLvl] = useState({ rel: 0, abs: -120 });
  const [peak, setPeak] = useState(-120);
  const [hits, setHits] = useState(0);
  const [info, setInfo] = useState(null);
  const [err, setErr] = useState('');
  const L = useRef(null);
  const stop = async () => { if (L.current) { await L.current.stop(); L.current = null; } setOn(false); };
  useEffect(() => () => { L.current && L.current.stop(); }, []);
  const start = async (m = mode) => {
    await stop(); setErr(''); setHits(0); setPeak(-120);
    if (!micSupported()) { setErr("This browser can't use the microphone here."); return; }
    try {
      const l = new Listener({ mode: 'live', settings: { nb: 0, micMode: m },
        onLevel: (rel, abs) => { setLvl({ rel, abs }); setPeak(p => Math.max(p, abs)); },
        onEvent: (ev) => { if (ev.on) setHits(h => h + 1); },
        onModeChange: (x) => { setInfo(i => ({ ...(i || {}), mode: x })); toast("Raw mic was silent, so it switched to standard mode"); } });
      await l.start(); L.current = l; setInfo({ ...l.info }); setOn(true);
    } catch (e) { setErr(e && e.name === 'NotAllowedError' ? 'Microphone permission is off. On iPhone: Settings → Apps → Safari → Microphone → Allow, then reload.' : "Couldn't start the microphone."); }
  };
  const pct = Math.max(2, Math.min(100, (lvl.abs + 90) / 90 * 100));
  return html`<div style="display:flex;flex-direction:column;gap:12px">
    <p class="muted small" style="margin:0">Hold the phone like you would at the range, or set it on a table. Talk, then clap once. The bar should jump and the count go up.</p>
    <div class="field">Mic mode<${Chips} label="Mic mode" options=${[['auto', 'Auto'], ['raw', 'Raw'], ['standard', 'Standard']]} value=${mode} onChange=${(m) => { onMode(m); if (on) start(m); }} /></div>
    <div class="tiny muted">Auto starts with the raw mic, which is best for loud shots, and switches to Standard if the phone's mic is silent. Standard uses the iPhone's normal voice processing.</div>
    <div style="height:22px;border-radius:6px;background:var(--deep);overflow:hidden"><div style=${`height:22px;width:${on ? pct : 0}%;background:${lvl.rel > 24 ? 'var(--red)' : 'var(--gold)'};transition:width .08s`}></div></div>
    <div class="grid3">
      <div class="stat"><b>${on ? Math.round(lvl.abs) + ' dB' : '—'}</b><span>Level now</span></div>
      <div class="stat"><b>${on && peak > -120 ? Math.round(peak) + ' dB' : '—'}</b><span>Loudest</span></div>
      <div class="stat"><b>${hits}</b><span>Claps heard</span></div>
    </div>
    ${info && html`<div class="tiny muted mono">MODE ${String(info.mode).toUpperCase()} · ${info.sampleRate} HZ · ${String(info.engine).toUpperCase()}</div>`}
    ${on && peak < -85 && html`<div class="note amber">Still silent. Check that nothing covers the bottom of the phone, that no headset or Bluetooth device is connected, and try Standard.</div>`}
    ${err && html`<div class="note red">${err}</div>`}
    <button class="btn" onClick=${() => on ? stop() : start()}>${on ? 'Stop' : 'Start mic check'}</button>
  </div>`;
}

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
      <button type="button" class="row" style="width:100%;background:none;border-left:0;border-right:0;border-top:0;cursor:pointer;text-align:left" onClick=${() => setSheet('mic')}><div><div class="t">Mic check</div><div class="d">Mode: ${p.micMode === 'raw' ? 'Raw' : p.micMode === 'standard' ? 'Standard' : 'Auto'} · test that the mic hears you</div></div><${Icon} n="chev" size=${18} color="var(--mute)" /></button>
      <div class="row"><div><div class="t">Auto-lock</div><div class="d">After leaving the app</div></div><${Chips} label="Auto-lock" options=${[[0, 'Now'], [1, '1 min'], [5, '5 min']]} value=${p.autoLock ?? 1} onChange=${(x) => setP({ autoLock: x })} /></div>
    </div>

    <div class="sect">Your data</div>
    <div class="note green">Everything lives on this phone only, encrypted with your vault code. If you lose the phone without a backup, it's gone.</div>
    <div class="rows">
      <div class="row"><div><div class="t">Encrypted backup</div><div class="d">${p.lastBackup ? 'Last backup ' + p.lastBackup : 'No backup yet'} · keep the file somewhere safe</div></div><button class="btn sm" onClick=${backup}>Back up</button></div>
      ${real && html`<div class="row"><div><div class="t">Restore</div><div class="d">Replaces everything here with a backup</div></div><button class="btn sm ghost" onClick=${() => setSheet('restore')}>Restore</button></div>`}
      ${p.details && html`<div class="row"><div><div class="t">Insurance report</div><div class="d">Guns, photos, serials, receipts</div></div><button class="btn sm ghost" onClick=${() => go('/insurance')}>Open</button></div>`}
    </div>

    <div class="sect">What gets saved</div>
    <div class="rows">
      <label class="row check"><div><div class="t">Detailed records</div><div class="d">${p.details ? 'On: serial numbers, makes, models, photos and receipts can be saved for theft reports' : 'Off (low profile): guns are just a nickname, type and caliber'}</div></div>
        <input type="checkbox" checked=${!!p.details} onChange=${() => p.details ? setSheet('lowpro') : setP({ details: true })} /></label>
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

    <div class="tiny muted" style="line-height:1.6">Safehouse 0.3 · test build<br />Gun silhouettes: Material Design Icons (Apache 2.0) and game-icons.net by Lorc and Delapouite (CC BY 3.0). Built with Preact (MIT) and htm (Apache 2.0).<br />Not legal advice. Follow every safety rule at the range and at home.</div>
    <button class="btn ghost" onClick=${() => lock()}><${Icon} n="lock" />Lock now</button>
    ${real && html`<button class="btn danger" onClick=${() => setSheet('erase')}>Erase everything on this phone</button>`}

    <${Sheet} open=${sheet === 'mic'} onClose=${close} label="Mic check">
      <h2>Mic check</h2>
      ${sheet === 'mic' && html`<${MicCheck} mode=${p.micMode || 'auto'} onMode=${(m) => setP({ micMode: m })} />`}
    </${Sheet}>
    <${Sheet} open=${sheet === 'lowpro'} onClose=${close} label="Low profile">
      <h2>Go low profile</h2>
      <p class="muted small" style="margin:0">Guns will show only their nickname, type and caliber. This also permanently erases any serial numbers, makes, models, purchase info, photos, receipts and notes already saved on this phone. Round counts, ammo and range days stay.</p>
      <button class="btn danger" onClick=${() => {
        update(d => {
          d.profile.details = false;
          for (const g of d.guns) {
            (g.photos || []).forEach(deletePhoto); deletePhoto(g.receipt);
            if (!g.nick) g.nick = g.type === 'rifle' ? 'Rifle' : g.type === 'shotgun' ? 'Shotgun' : 'Pistol';
            Object.assign(g, { make: '', model: '', serial: '', store: '', date: '', price: '', notes: '', photos: [], receipt: null });
          }
          d.incidents = [];
        });
        toast('Low profile on. Details erased.'); close();
      }}>Erase details and go low profile</button>
      <button class="btn ghost" onClick=${close}>Keep detailed records</button>
    </${Sheet}>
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
      <p class="muted small" style="margin:0">All guns, photos, range days and both vaults are deleted from this phone. This can't be undone.</p>
      <${Input} value=${a} onInput=${setA} placeholder="Type ERASE" aria-label="Type ERASE to confirm" />
      <button class="btn danger" disabled=${a !== 'ERASE'} onClick=${async () => { await eraseAll(); location.hash = ''; location.reload(); }}>Erase for good</button>
    </${Sheet}>
  </div>`;
}
