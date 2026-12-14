import { useState, useEffect } from 'preact/hooks';
import { html, Label, Icon, Field, Input, Sheet, Stepper, toast, useVault } from '../ui.js';
import { uid, money, num } from '../data.js';

const blank = { caliber: '', brand: '', load: '', count: '', cost: '', alertAt: 100 };
const same = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();

// Average rounds per live range day with guns of this caliber, to estimate how many trips are left.
function perTrip(v, cal) {
  const ids = new Set(v.guns.filter(g => same(g.caliber, cal)).map(g => g.id));
  const trips = v.sessions.filter(s => s.kind === 'live').map(s => s.guns.filter(x => ids.has(x.gunId)).reduce((a, x) => a + (x.rounds || 0), 0)).filter(n => n > 0);
  return trips.length ? trips.reduce((a, b) => a + b, 0) / trips.length : 0;
}

function AmmoCan({ cal, total, alert, trip, onOpen, delay }) {
  const [shown, setShown] = useState(false);
  useEffect(() => { const t = setTimeout(() => setShown(true), 60 + delay); return () => clearTimeout(t); }, []);
  const full = Math.max(alert * 3, 1);
  const pct = Math.max(total > 0 ? 6 : 0, Math.min(100, Math.round(total / full * 100)));
  const low = alert > 0 && total < alert;
  const mid = !low && alert > 0 && total < alert * 1.5;
  const color = low ? '#E0524A' : mid ? '#F2B45A' : '#C9A54C';
  const days = trip > 0 ? Math.floor(total / trip) : null;
  return html`<button type="button" class="can" onClick=${onOpen} aria-label=${`${cal}: ${total} rounds${low ? ', running low' : ''}`}>
    <div class="lid"></div>
    <div class="body">
      <div class=${'level' + (low ? ' low' : '')} style=${`height:${shown ? pct : 0}%;background-color:${color}`}></div>
      <div class="ticks"></div>
      <div class="stencil"><span style=${`color:${low ? '#FFD9D5' : '#EDEBE6'}`}>${cal.toUpperCase()}</span><b>${num(total)}</b><span style="color:#EDEBE6">ROUNDS</span></div>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:0 2px">
      <span class="tiny" style=${`color:${low ? 'var(--redink)' : mid ? 'var(--amber)' : 'var(--mute)'}`}>${low ? 'Running low' : mid ? 'Getting low' : 'Stocked'}</span>
      <span class="tiny muted">${days != null ? `≈ ${days} trip${days === 1 ? '' : 's'}` : alert ? 'Alert ' + num(alert) : ''}</span>
    </div>
  </button>`;
}

export function AmmoView() {
  const [v, update] = useVault();
  const [openCal, setOpenCal] = useState(null);
  const [edit, setEdit] = useState(null);
  const [addN, setAddN] = useState(0);
  const groups = {};
  for (const a of v.ammo) (groups[a.caliber || 'Other'] ||= []).push(a);
  const cals = Object.keys(groups).sort((a, b) => {
    const lowA = groups[a].reduce((s, x) => s + (+x.count || 0), 0) < Math.max(...groups[a].map(x => +x.alertAt || 0));
    const lowB = groups[b].reduce((s, x) => s + (+x.count || 0), 0) < Math.max(...groups[b].map(x => +x.alertAt || 0));
    return lowA === lowB ? a.localeCompare(b) : lowA ? -1 : 1;
  });
  const total = v.ammo.reduce((s, a) => s + (+a.count || 0), 0);
  const value = v.ammo.reduce((s, a) => s + (+a.count || 0) * (+a.cost || 0), 0);
  const lowCals = cals.filter(c => { const n = groups[c].reduce((s, a) => s + (+a.count || 0), 0); const al = Math.max(...groups[c].map(a => +a.alertAt || 0)); return al && n < al; });

  const save = () => {
    const f = edit; if (!f.caliber.trim()) { toast('Add a caliber'); return; }
    const rec = { ...f, caliber: f.caliber.trim(), count: (+f.count || 0) + (+addN || 0), cost: f.cost === '' ? '' : +f.cost, alertAt: +f.alertAt || 0 };
    update(d => { if (f.id) Object.assign(d.ammo.find(a => a.id === f.id), rec); else d.ammo.push({ ...rec, id: uid() }); });
    toast(f.id ? 'Saved' : 'Added to the shelf');
    setEdit(null); setAddN(0);
  };
  const del = () => { update(d => { d.ammo = d.ammo.filter(a => a.id !== edit.id); }); setEdit(null); };
  const set = (k) => (x) => setEdit({ ...edit, [k]: x });
  const lots = openCal ? (groups[openCal] || []) : [];

  return html`<div class="screen">
    <div class="head"><div><${Label}>Safehouse · supply</${Label}><h1 style="font-size:34px;margin-top:4px">Ammo</h1>
      <div class="sub">${num(total)} rounds${value ? ' · ' + money(value) + ' on the shelf' : ''}</div></div>
      <button class="iconbtn gold" style="margin-top:20px" aria-label="Add ammo" onClick=${() => { setEdit({ ...blank }); setAddN(0); }}><${Icon} n="plus" /></button></div>

    ${lowCals.length > 0 && html`<div class="note amber" style="display:flex;gap:10px"><${Icon} n="warn" size=${18} color="var(--amber)" /><span><b>Running low:</b> ${lowCals.join(', ')}.</span></div>`}
    ${cals.length === 0 ? html`<div class="card" style="display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center;padding:28px 18px">
        <${Icon} n="ammo" size=${36} color="var(--gold)" /><b>Your shelf is empty</b>
        <div class="small muted">Add the boxes you have. Every range day takes rounds out automatically, and each can drains like a loading bar.</div>
        <button class="btn sm" onClick=${() => { setEdit({ ...blank }); setAddN(0); }}>Add ammo</button></div>`
      : html`<div class="cans">${cals.map((c, i) => {
          const n = groups[c].reduce((s, a) => s + (+a.count || 0), 0), al = Math.max(...groups[c].map(a => +a.alertAt || 0));
          return html`<${AmmoCan} key=${c} cal=${c} total=${n} alert=${al} trip=${perTrip(v, c)} delay=${i * 90} onOpen=${() => setOpenCal(c)} />`;
        })}</div>
        <div class="tiny muted" style="text-align:center">Full can = 3× your low-stock alert. Tap a can for its boxes.</div>`}

    <${Sheet} open=${!!openCal && !edit} onClose=${() => setOpenCal(null)} label=${openCal || 'Ammo'}>
      ${openCal && html`<h2>${openCal}</h2>
        ${lots.map(a => html`<button type="button" class="card" onClick=${() => { setEdit({ ...a }); setAddN(0); }} style="display:flex;justify-content:space-between;align-items:center;gap:8px;text-align:left;cursor:pointer;background:var(--card)">
          <div><div style="font-size:15px;font-weight:500">${[a.brand, a.load].filter(Boolean).join(' ') || 'Unnamed'}</div><div class="tiny muted">${a.cost !== '' && a.cost != null ? money(a.cost) + ' per round' : 'Tap to add cost'} · alert at ${num(a.alertAt)}</div></div>
          <b class="big" style="font-size:20px">${num(a.count)}</b></button>`)}
        <button class="btn dashed" onClick=${() => { setEdit({ ...blank, caliber: openCal }); setAddN(0); }}><${Icon} n="plus" size=${18} />Add another ${openCal} box</button>`}
    </${Sheet}>

    <${Sheet} open=${!!edit} onClose=${() => setEdit(null)} label="Ammo">
      ${edit && html`
        <h2>${edit.id ? 'Edit ammo' : 'Add ammo'}</h2>
        <${Field} label="Caliber"><${Input} value=${edit.caliber} onInput=${set('caliber')} placeholder="9mm" list="cal2" /></${Field}>
        <datalist id="cal2">${[...new Set([...v.guns.map(g => g.caliber), ...v.ammo.map(a => a.caliber)].filter(Boolean))].map(c => html`<option value=${c}></option>`)}</datalist>
        <div class="grid2"><${Field} label="Brand"><${Input} value=${edit.brand} onInput=${set('brand')} placeholder="Federal" /></${Field}><${Field} label="Load"><${Input} value=${edit.load} onInput=${set('load')} placeholder="115gr FMJ" /></${Field}></div>
        <div class="grid2">
          <${Field} label=${edit.id ? 'Rounds on hand' : 'Rounds'}><${Input} inputmode="numeric" value=${edit.count} onInput=${(x) => set('count')(x.replace(/\D/g, ''))} /></${Field}>
          <${Field} label="Cost per round"><${Input} inputmode="decimal" value=${edit.cost} onInput=${(x) => set('cost')(x.replace(/[^\d.]/g, ''))} placeholder="0.24" /></${Field}>
        </div>
        ${edit.id && html`<div class="card" style="display:flex;justify-content:space-between;align-items:center"><div><b>Bought more</b><div class="tiny muted">Adds to rounds on hand</div></div><${Stepper} label="rounds bought" step=${50} value=${addN} onChange=${setAddN} /></div>`}
        <${Field} label="Warn me below"><${Input} inputmode="numeric" value=${edit.alertAt} onInput=${(x) => set('alertAt')(x.replace(/\D/g, ''))} /></${Field}>
        <button class="btn" onClick=${save}>${edit.id ? 'Save' : 'Add to the shelf'}</button>
        ${edit.id && html`<button class="btn link" style="color:var(--redink)" onClick=${del}>Delete this box</button>`}`}
    </${Sheet}>
  </div>`;
}
