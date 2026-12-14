import { useState } from 'preact/hooks';
import { html, Label, Icon, Field, Input, Sheet, Stepper, toast, useVault } from '../ui.js';
import { uid, money, num } from '../data.js';

const blank = { caliber: '', brand: '', load: '', count: '', cost: '', alertAt: 100 };

export function AmmoView() {
  const [v, update] = useVault();
  const [open, setOpen] = useState({});
  const [edit, setEdit] = useState(null); // lot object being edited, or blank for new
  const [addN, setAddN] = useState(0);
  const groups = {};
  for (const a of v.ammo) (groups[a.caliber || 'Other'] ||= []).push(a);
  const cals = Object.keys(groups).sort();
  const total = v.ammo.reduce((s, a) => s + (+a.count || 0), 0);
  const lowCals = cals.filter(c => { const n = groups[c].reduce((s, a) => s + (+a.count || 0), 0); const alert = Math.max(...groups[c].map(a => +a.alertAt || 0)); return alert && n < alert; });

  const save = () => {
    const f = edit; if (!f.caliber.trim()) { toast('Add a caliber'); return; }
    const rec = { ...f, caliber: f.caliber.trim(), count: (+f.count || 0) + (+addN || 0), cost: f.cost === '' ? '' : +f.cost, alertAt: +f.alertAt || 0 };
    update(d => { if (f.id) Object.assign(d.ammo.find(a => a.id === f.id), rec); else d.ammo.push({ ...rec, id: uid() }); });
    setEdit(null); setAddN(0); setOpen({ ...open, [rec.caliber]: true });
  };
  const del = () => { update(d => { d.ammo = d.ammo.filter(a => a.id !== edit.id); }); setEdit(null); };
  const set = (k) => (x) => setEdit({ ...edit, [k]: x });

  return html`<div class="screen">
    <div class="head"><div><${Label}>Safehouse · supply</${Label}><h1 style="font-size:34px;margin-top:4px">Ammo</h1>
      <div class="sub">${num(total)} rounds · ${cals.length} caliber${cals.length === 1 ? '' : 's'}</div></div>
      <button class="btn sm" style="margin-top:20px" onClick=${() => { setEdit({ ...blank }); setAddN(0); }}><${Icon} n="plus" size=${18} />Add</button></div>

    ${lowCals.length > 0 && html`<div class="note amber" style="display:flex;gap:10px"><${Icon} n="warn" size=${18} color="var(--amber)" /><span><b>Running low:</b> ${lowCals.join(', ')} ${lowCals.length === 1 ? 'is' : 'are'} under the alert level you set.</span></div>`}
    ${cals.length === 0 && html`<div class="card small muted">No ammo yet. Add what's on your shelf and range days will take rounds off automatically.</div>`}

    ${cals.length > 0 && html`<div class="card" style="padding:2px 14px">
      ${cals.map(c => {
        const lots = groups[c], n = lots.reduce((s, a) => s + (+a.count || 0), 0), alert = Math.max(...lots.map(a => +a.alertAt || 0)), low = alert && n < alert, isOpen = open[c] ?? true;
        return html`<div style="border-bottom:1px solid #26262A">
          <button type="button" aria-expanded=${isOpen} onClick=${() => setOpen({ ...open, [c]: !isOpen })} style="width:100%;min-height:58px;border:0;background:transparent;padding:10px 0;display:flex;flex-direction:column;gap:7px;cursor:pointer;text-align:left">
            <div style="width:100%;display:flex;justify-content:space-between;align-items:center"><b style="font-size:15px">${c}</b>
              <span style="display:flex;gap:8px;align-items:center">${low ? html`<span class="tag amber">Low</span>` : null}<span class="big" style="font-size:17px">${num(n)}</span></span></div>
            <div style="width:100%;height:5px;border-radius:3px;background:#26262A;overflow:hidden"><div style=${`height:5px;width:${Math.min(100, alert ? n / (alert * 3) * 100 : 60)}%;background:${low ? 'var(--amber)' : 'var(--gold)'};border-radius:3px`}></div></div>
          </button>
          ${isOpen && html`<div style="padding-bottom:12px;display:flex;flex-direction:column;gap:8px">${lots.map(a => html`
            <button type="button" onClick=${() => { setEdit({ ...a }); setAddN(0); }} style="border:0;background:var(--deep);border-radius:10px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer;text-align:left">
              <div><div style="font-size:14px;font-weight:500">${[a.brand, a.load].filter(Boolean).join(' ') || 'Unnamed'}</div><div class="tiny muted">${a.cost !== '' && a.cost != null ? money(a.cost) + ' per round' : 'Tap to add cost'}</div></div>
              <b>${num(a.count)}</b></button>`)}</div>`}
        </div>`;
      })}
    </div>`}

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
        <button class="btn" onClick=${save}>Save</button>
        ${edit.id && html`<button class="btn link" style="color:var(--redink)" onClick=${del}>Delete this lot</button>`}`}
    </${Sheet}>
  </div>`;
}
