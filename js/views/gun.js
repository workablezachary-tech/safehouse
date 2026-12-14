import { useState } from 'preact/hooks';
import { html, Back, Icon, Gun, Chips, Field, Input, PhotoSlot, Sheet, go, toast, useVault, gunName, fileNo, detailed } from '../ui.js';
import { checkPin, deletePhoto } from '../store.js';
import { uid, today, fmtDate, money, num } from '../data.js';
import { safesInfo, firstFreeSlot } from './vault.js';

const TYPES = [['pistol', 'Pistol'], ['rifle', 'Rifle'], ['shotgun', 'Shotgun']];

export function GunView({ id }) {
  const [v, update] = useVault();
  const g = v.guns.find(x => x.id === id);
  const [reveal, setReveal] = useState(false);
  const [ask, setAsk] = useState(false);
  const [code, setCode] = useState('');
  const [inc, setInc] = useState(false);
  const [incForm, setIncForm] = useState({ date: today(), what: '', police: '' });
  if (!g) return html`<div class="screen"><${Back} to="/vault">Vault</${Back}><p>That file doesn't exist.</p></div>`;
  const set = (patch) => update(d => Object.assign(d.guns.find(x => x.id === id), patch));
  const sessions = v.sessions.filter(s => s.guns.some(x => x.gunId === id)).slice(-3).reverse();
  const incident = v.incidents.find(x => x.gunId === id);
  const due = g.cleanEvery && g.sinceClean >= g.cleanEvery * 0.9;
  const det = detailed(v);

  const tryReveal = async () => { if (await checkPin(code)) { setReveal(true); setAsk(false); setCode(''); } else toast('Wrong code'); };
  const fileIncident = () => {
    const iid = uid();
    update(d => {
      d.incidents.push({ id: iid, gunId: id, ...incForm, created: new Date().toISOString() });
      const x = d.guns.find(y => y.id === id); x.status = 'missing'; x.safe = 0; x.slot = -1;
    });
    setInc(false); go('/incident/' + iid);
  };

  return html`<div class="screen">
    <div class="head"><${Back} to=${'/vault/' + (g.safe || '')}>Vault</${Back}>
      ${g.status === 'active' && html`<a class="iconbtn" href=${'#/gun/' + id + '/edit'} aria-label="Edit"><${Icon} n="edit" size=${18} /></a>`}</div>

    <div class="card" style="display:flex;flex-direction:column;gap:14px;padding:18px">
      <div style="height:96px;border-radius:12px;background:var(--deep);display:flex;align-items:center;justify-content:center;color:#BDBAB2">
        <${Gun} type=${g.type} w=${g.type === 'pistol' ? 110 : 250} h=${g.type === 'pistol' ? 80 : 70} label=${g.type} />
      </div>
      <div>
        <div class="mono tiny" style="letter-spacing:.16em;color:var(--gold);margin-bottom:6px">FILE ${fileNo(g.file)} · ${g.status === 'missing' ? 'MISSING' : 'ACTIVE'}</div>
        <h1 style="font-size:28px">${gunName(g)}</h1>
        <div class="chips" style="margin-top:8px">
          <span class="tag gold">${g.type}</span>${g.caliber && html`<span class="tag">${g.caliber}</span>`}
          ${g.status === 'active' && html`<span class="tag">Safe ${g.safe} · Slot ${g.slot + 1}</span>`}
          ${due && html`<span class="tag amber">Clean soon</span>`}
        </div>
      </div>
    </div>

    ${g.status === 'missing' && incident && html`<div class="note red"><b>Reported missing ${fmtDate(incident.date)}.</b> <a href=${'#/incident/' + incident.id}>Open the incident report</a></div>`}

    <div class="rows">
      ${det && html`<div class="row"><div><div class="k">Serial number</div>
        ${reveal ? html`<div class="mono" style="font-size:15px;font-weight:600;margin-top:2px">${g.serial || 'Not entered'}</div>` : html`<div style="margin-top:6px"><span class="redact">REDACTED</span></div>`}</div>
        <button class="btn sm ghost" style="color:var(--gold)" onClick=${() => reveal ? setReveal(false) : setAsk(true)}>${reveal ? 'Hide' : 'Reveal'}</button></div>`}
      <div class="row"><span class="k">Rounds fired</span><span class="v">${num(g.rounds)} <span style="color:var(--gold)">· ${num(g.sinceClean)} since cleaning</span></span></div>
      <div class="row"><span class="k">Type</span><span class="v" style="text-transform:capitalize">${g.type}</span></div>
      <div class="row"><span class="k">Caliber</span><span class="v">${g.caliber || '—'}</span></div>
      ${det && html`<div class="row"><span class="k">Make / model</span><span class="v">${[g.make, g.model].filter(Boolean).join(' ') || '—'}</span></div>
      <div class="row"><span class="k">Purchased from</span><span class="v">${g.store || '—'}</span></div>
      <div class="row"><span class="k">Purchase date</span><span class="v">${fmtDate(g.date) || '—'}</span></div>
      <div class="row"><span class="k">Price paid</span><span class="v">${money(g.price) || '—'}</span></div>
      ${g.notes && html`<div class="row"><span class="k">Notes</span><span class="v" style="white-space:pre-line">${g.notes}</span></div>`}`}
    </div>

    ${det && html`<div class="sect">Photos</div>
    <div class="photos">${['Left side', 'Right side', 'Serial'].map((l, i) => html`<${PhotoSlot} id=${g.photos[i]} label=${l} onChange=${(pid) => update(d => { d.guns.find(x => x.id === id).photos[i] = pid; })} />`)}</div>
    <div class="photos"><${PhotoSlot} id=${g.receipt} label="Receipt" onChange=${(pid) => set({ receipt: pid })} /></div>`}

    ${g.status === 'active' && g.cleanEvery > 0 && html`<div class="card" style="display:flex;flex-direction:column;gap:8px">
      <div style="display:flex;justify-content:space-between"><b>Cleaning</b><span class="small" style=${`color:${due ? 'var(--amber)' : 'var(--mute)'}`}>${num(g.sinceClean)} of ${num(g.cleanEvery)} rounds</span></div>
      <div class="fill" style="margin:0"><i style=${`width:${Math.min(100, Math.round(g.sinceClean / g.cleanEvery * 100))}%;background:${due ? 'var(--amber)' : 'var(--gold)'}`}></i></div>
      <button class="btn sm ghost" style="align-self:flex-start" onClick=${() => { set({ sinceClean: 0, lastClean: today() }); toast('Marked clean'); }}>Cleaned today</button>
    </div>`}

    ${sessions.length > 0 && html`<div class="sect">Recent range days</div>
      ${sessions.map(s => html`<div class="card" style="display:flex;justify-content:space-between;align-items:center"><div><b>${fmtDate(s.date)}</b><div class="small muted">${s.place || (s.kind === 'dry' ? 'Dry fire' : 'Range')}</div></div><span class="tag ${s.kind === 'dry' ? 'gold' : 'red'}">${s.kind === 'dry' ? (s.guns.find(x => x.gunId === id)?.reps || 0) + ' reps' : (s.guns.find(x => x.gunId === id)?.rounds || 0) + ' rds'}</span></div>`)}`}

    ${g.status === 'active' && html`<div style="display:flex;flex-direction:column;gap:10px">
      <button class="btn" onClick=${() => go('/live/' + id)}><${Icon} n="target" size=${20} />Clock in with this gun</button>
      ${det && html`<button class="btn danger" onClick=${() => setInc(true)}><${Icon} n="warn" size=${20} />File incident report</button>`}
    </div>`}

    <${Sheet} open=${ask} onClose=${() => setAsk(false)} label="Reveal serial">
      <h2>Reveal the serial</h2><p class="muted" style="margin:0">Enter your vault code.</p>
      <${Input} type="password" inputmode="numeric" maxlength="6" value=${code} onInput=${setCode} aria-label="Vault code" autofocus />
      <button class="btn" onClick=${tryReveal} disabled=${code.length < 4}>Reveal</button>
    </${Sheet}>

    <${Sheet} open=${inc} onClose=${() => setInc(false)} label="Incident report">
      <h2>Lost or stolen</h2>
      <p class="muted small" style="margin:0">This takes the gun out of your safe and builds a report with the serial, photos and receipt that you can give to police and your insurer. Report a theft to your local police.</p>
      <${Field} label="When did you notice?"><${Input} type="date" value=${incForm.date} onInput=${(x) => setIncForm({ ...incForm, date: x })} /></${Field}>
      <${Field} label="What happened"><textarea class="input" value=${incForm.what} onInput=${(e) => setIncForm({ ...incForm, what: e.target.value })} placeholder="Where it was, how it went missing"></textarea></${Field}>
      <${Field} label="Police report number (if you have one)"><${Input} value=${incForm.police} onInput=${(x) => setIncForm({ ...incForm, police: x })} /></${Field}>
      <button class="btn danger" onClick=${fileIncident}>File the report</button>
    </${Sheet}>
  </div>`;
}

export function GunEdit({ id, safe, slot }) {
  const [v, update] = useVault();
  const existing = id && v.guns.find(x => x.id === id);
  const det = detailed(v);
  const [f, setF] = useState(() => existing ? { ...existing } : { type: 'pistol', nick: '', make: '', model: '', caliber: '', serial: '', store: '', date: '', price: '', rounds: 0, cleanEvery: 500, notes: '', photos: [], receipt: null });
  const [pick, setPick] = useState(() => {
    if (existing) return null;
    const { active } = safesInfo(v);
    const taken = active.some(g => g.safe === safe && g.slot === slot);
    return (!safe || taken) ? firstFreeSlot(v) : [safe, slot];
  });
  const [del, setDel] = useState(false);
  const set = (k) => (x) => setF({ ...f, [k]: x });
  const { per, active, unlocked } = safesInfo(v);

  const save = () => {
    if (!(f.nick || '').trim() && !(det && (f.make.trim() || f.model.trim()))) { toast('Give it a nickname, like "Carry pistol"'); return; }
    if (existing) {
      update(d => { const g = d.guns.find(x => x.id === id); Object.assign(g, { ...f, rounds: +f.rounds || 0, cleanEvery: +f.cleanEvery || 0, price: f.price }); });
      go('/gun/' + id); return;
    }
    const nid = uid(); const [s, i] = pick;
    let filled = false;
    update(d => {
      d.guns.push({ ...f, id: nid, file: d.nextFile++, rounds: +f.rounds || 0, sinceClean: 0, cleanEvery: +f.cleanEvery || 0, safe: s, slot: i, status: 'active', added: today() });
      filled = d.guns.filter(g => g.status === 'active' && g.safe === s).length >= (d.profile.slots || 8);
    });
    if (filled) go('/unlocked/' + (s + 1)); else go('/gun/' + nid);
  };
  const remove = () => {
    (existing.photos || []).forEach(deletePhoto); deletePhoto(existing.receipt);
    update(d => { d.guns = d.guns.filter(x => x.id !== id); });
    go('/vault');
  };
  const safeForPick = pick ? pick[0] : 1;

  return html`<div class="screen nonav">
    <${Back}>${existing ? 'Gun file' : 'Vault'}</${Back}>
    <div><div class="mono tiny" style="letter-spacing:.16em;color:var(--gold)">${existing ? 'EDIT FILE ' + fileNo(existing.file) : 'NEW FILE · ' + fileNo(v.nextFile)}</div>
      <h1 style="font-size:30px;margin-top:4px">${existing ? 'Edit ' + gunName(existing) : 'Add a gun'}</h1></div>

    <${Field} label="Nickname"><${Input} value=${f.nick} onInput=${set('nick')} placeholder="Carry pistol, deer rifle, bird gun…" autocomplete="off" /></${Field}>
    <div class="field">Type<${Chips} label="Type" options=${TYPES} value=${f.type} onChange=${set('type')} /></div>
    <${Field} label="Caliber (optional, used to track ammo)"><${Input} value=${f.caliber} onInput=${set('caliber')} placeholder="9mm" list="cal" /></${Field}>
    <datalist id="cal">${['9mm', '.22 LR', '.380 ACP', '.38 Special', '.357 Magnum', '.40 S&W', '.45 ACP', '10mm', '5.56 NATO / .223', '.308 Win', '6.5 Creedmoor', '.30-06', '7.62x39', '.300 Blackout', '12 gauge', '20 gauge', '.410'].map(c => html`<option value=${c}></option>`)}</datalist>
    <div class="grid2">
      <${Field} label=${existing ? 'Rounds fired' : 'Rounds already fired'}><${Input} inputmode="numeric" value=${f.rounds} onInput=${(x) => set('rounds')(x.replace(/\D/g, ''))} /></${Field}>
      <${Field} label="Clean every (rounds)"><${Input} inputmode="numeric" value=${f.cleanEvery} onInput=${(x) => set('cleanEvery')(x.replace(/\D/g, ''))} /></${Field}>
    </div>
    ${!det && html`<div class="note green small">Low profile is on: no serial numbers, makes, models, photos or receipts are stored. You can change this in Settings.</div>`}
    ${det && html`<div class="sect">Detailed records</div>
    <div class="field">Photos · left side, right side, serial number
      <div class="photos">${['Left side', 'Right side', 'Serial'].map((l, i) => html`<${PhotoSlot} id=${f.photos[i]} label=${l} onChange=${(pid) => { const p = [...f.photos]; p[i] = pid; setF({ ...f, photos: p }); }} />`)}</div></div>

    <div class="grid2"><${Field} label="Make"><${Input} value=${f.make} onInput=${set('make')} placeholder="Springfield" /></${Field}><${Field} label="Model"><${Input} value=${f.model} onInput=${set('model')} placeholder="Hellcat Pro" /></${Field}></div>

    <div class="card gold" style="display:flex;flex-direction:column;gap:8px">
      <${Field} label="Serial number"><${Input} class="input mono" value=${f.serial} onInput=${(x) => set('serial')(x.toUpperCase())} placeholder="As stamped on the frame" autocomplete="off" /></${Field}>
      <div class="tiny muted" style="display:flex;gap:8px"><${Icon} n="lock" size=${14} color="var(--gold)" />Encrypted on this phone. Shown as REDACTED until you enter your code.</div>
    </div>

    <div class="sect">Purchase</div>
    <${Field} label="Where you bought it"><${Input} value=${f.store} onInput=${set('store')} placeholder="Store or private seller" /></${Field}>
    <div class="grid2"><${Field} label="Date"><${Input} type="date" value=${f.date} onInput=${set('date')} /></${Field}><${Field} label="Price"><${Input} inputmode="decimal" value=${f.price} onInput=${(x) => set('price')(x.replace(/[^\d.]/g, ''))} placeholder="0.00" /></${Field}></div>
    <div class="field">Receipt<div class="photos"><${PhotoSlot} id=${f.receipt} label="Receipt photo" onChange=${set('receipt')} /></div></div>
    <${Field} label="Notes"><textarea class="input" value=${f.notes} onInput=${(e) => set('notes')(e.target.value)} placeholder="Optic, upgrades, anything worth remembering"></textarea></${Field}>

    `}
    ${!existing && pick && html`<div class="field">
      <div style="display:flex;justify-content:space-between"><span>Pick a slot</span><span class="mono tiny" style="color:var(--gold)">SAFE ${pick[0]} · SLOT ${pick[1] + 1}</span></div>
      ${unlocked > 1 && html`<${Chips} label="Safe" options=${Array.from({ length: unlocked }, (_, i) => [i + 1, 'Safe ' + (i + 1)])} value=${safeForPick} onChange=${(s) => { const free = Array.from({ length: per }, (_, i) => i).find(i => !active.some(g => g.safe === s && g.slot === i)); setPick([s, free ?? 0]); }} />`}
      <div class="safe" style="padding:10px"><div class="slots" style="grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:8px">
        ${Array.from({ length: per }, (_, i) => {
          const g = active.find(x => x.safe === safeForPick && x.slot === i);
          if (g) return html`<div class="slot" style="height:52px;padding:4px;align-items:center;justify-content:center;cursor:default"><span class="tiny muted" style="text-align:center;line-height:1.2">${g.model || g.make}</span></div>`;
          const on = pick[1] === i;
          return html`<button type="button" class=${'slot ' + (on ? 'pick' : 'empty')} style="height:52px" aria-pressed=${on} aria-label=${'Slot ' + (i + 1)} onClick=${() => setPick([safeForPick, i])}>${on ? 'New' : '+'}</button>`;
        })}
      </div></div></div>`}

    <button class="btn" onClick=${save}>${existing ? 'Save changes' : 'File it in the vault'}</button>
    ${existing && html`<button class="btn link" style="color:var(--redink)" onClick=${() => setDel(true)}>Delete this file</button>`}
    <${Sheet} open=${del} onClose=${() => setDel(false)} label="Delete file">
      <h2>Delete this file?</h2><p class="muted" style="margin:0">This removes the gun and everything saved with it from Safehouse.</p>
      <button class="btn danger" onClick=${remove}>Delete for good</button><button class="btn ghost" onClick=${() => setDel(false)}>Keep it</button>
    </${Sheet}>
  </div>`;
}
