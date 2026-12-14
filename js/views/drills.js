import { useState } from 'preact/hooks';
import { html, Back, Label, Icon, Chips, Field, Input, Stepper, Seg, Sheet, go, toast, useVault } from '../ui.js';
import { uid, today } from '../data.js';
import { allDrills, best } from './training.js';

export function DrillsView({ tab }) {
  const [v] = useVault();
  const t = tab || 'pistol';
  const [open, setOpen] = useState(null);
  const list = t === 'yours' ? (v.drills || []) : allDrills(v).filter(d => !d.custom && d.type === t);
  const d = open && allDrills(v).find(x => x.id === open);
  return html`<div class="screen">
    <${Back} to="/training">Training</${Back}>
    <div><${Label}>Safehouse · archive</${Label}><h1 style="font-size:34px;margin-top:4px">Drill library</h1></div>
    <${Seg} label="Gun type" options=${[['pistol', 'Pistol'], ['rifle', 'Rifle'], ['shotgun', 'Shotgun'], ['yours', 'Yours']]} value=${t} onChange=${(x) => go('/drills/' + x)} />
    <button class="btn dashed" onClick=${() => go('/drill/new')}><${Icon} n="plus" size=${18} />Build your own drill</button>
    ${list.length === 0 && html`<div class="card small muted">No drills of your own yet. Build one and it shows up here.</div>`}
    ${list.map(x => { const bd = best(v, x.id, 'dry'), bl = best(v, x.id, 'live'); return html`
      <button type="button" class="card" onClick=${() => setOpen(x.id)} style="border:0;text-align:left;display:flex;flex-direction:column;gap:6px;cursor:pointer">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><b style="font-size:15px">${x.name}</b>
          <span class="mono tiny" style="color:var(--gold);white-space:nowrap">${bd || bl ? 'Best ' + Math.min(...[bd, bl].filter(Boolean)).toFixed(2) + 's' : 'Not run yet'}</span></div>
        <div class="small" style="color:var(--ink2)">${x.spec}</div>
        <div class="chips"><span class="tag">${x.score}</span>${x.dry && html`<span class="tag gold">Dry OK</span>`}${x.par > 0 && html`<span class="tag">Par ${x.par.toFixed(2)}s</span>`}</div>
      </button>`; })}
    <${Sheet} open=${!!d} onClose=${() => setOpen(null)} label="Drill">
      ${d && html`<h2>${d.name}</h2><div class="muted">${d.spec}</div>
        <div class="rows"><div class="row"><span class="k">Shots per rep</span><span class="v">${d.shots}</span></div><div class="row"><span class="k">Par</span><span class="v">${d.par > 0 ? d.par.toFixed(2) + 's' : 'Untimed'}</span></div><div class="row"><span class="k">Scoring</span><span class="v">${d.score}</span></div>
          <div class="row"><span class="k">Best dry · live</span><span class="v">${best(v, d.id, 'dry')?.toFixed(2) || '—'} · ${best(v, d.id, 'live')?.toFixed(2) || '—'}</span></div></div>
        ${d.dry && html`<button class="btn" onClick=${() => go('/dry/' + d.id)}>Dry fire this</button>`}
        <button class="btn ghost" onClick=${() => go('/live')}>Run it at the range</button>
        ${d.custom && html`<button class="btn link" onClick=${() => go('/drill/' + d.id)}>Edit this drill</button>`}`}
    </${Sheet}>
  </div>`;
}

const STARTS = ['Concealed', 'Holstered', 'Low ready', 'Hands up', 'Back to target', 'Gun on table'];
export function DrillBuilder({ id }) {
  const [v, update] = useVault();
  const existing = id && id !== 'new' && (v.drills || []).find(d => d.id === id);
  const [f, setF] = useState(() => existing ? { ...existing } : { name: '', type: 'pistol', dist: '7', start: 'Holstered', steps: [{ k: 'shots', n: 2 }], par: 2.0, reps: 10, shift: false, dry: true, score: 'Time' });
  const set = (k) => (x) => setF({ ...f, [k]: x });
  const setStep = (i, patch) => setF({ ...f, steps: f.steps.map((s, j) => j === i ? { ...s, ...patch } : s) });
  const shots = f.steps.reduce((a, s) => a + (s.k === 'shots' ? s.n : 0), 0);
  const label = (s) => s.k === 'shots' ? s.n + (s.n === 1 ? ' shot' : ' shots') : s.k === 'reload' ? 'Reload' : 'Transition';
  const flow = f.steps.map(label).join(', ').toLowerCase();
  const spec = `${f.dist} yd · ${f.start.toLowerCase()} · ${flow}`;
  const save = () => {
    if (!f.name.trim()) { toast('Give the drill a name'); return; }
    const rec = { ...f, name: f.name.trim(), id: existing ? existing.id : 'c' + uid(), custom: true, shots, spec, par: +f.par, created: existing?.created || today() };
    update(d => { d.drills ||= []; const i = d.drills.findIndex(x => x.id === rec.id); if (i >= 0) d.drills[i] = rec; else d.drills.push(rec); });
    toast('Saved to your drills'); go('/drills/yours');
  };
  const remove = () => { update(d => { d.drills = d.drills.filter(x => x.id !== existing.id); }); go('/drills/yours'); };
  return html`<div class="screen nonav">
    <${Back} to="/drills/yours">Drill library</${Back}>
    <div><div class="mono tiny" style="letter-spacing:.16em;color:var(--gold)">ARCHIVE · ${existing ? 'EDIT DRILL' : 'NEW DRILL'}</div><h1 style="font-size:30px;margin-top:4px">${existing ? 'Edit drill' : 'Build a drill'}</h1></div>
    <${Field} label="Drill name"><${Input} value=${f.name} onInput=${set('name')} placeholder="Carry Draw 3" /></${Field}>
    <div class="field">Gun type<${Chips} label="Gun type" options=${[['pistol', 'Pistol'], ['rifle', 'Rifle'], ['shotgun', 'Shotgun']]} value=${f.type} onChange=${set('type')} /></div>
    <div class="grid2">
      <${Field} label="Distance (yd)"><${Input} inputmode="numeric" value=${f.dist} onInput=${(x) => set('dist')(x.replace(/\D/g, ''))} /></${Field}>
      <${Field} label="Start position"><select class="input" value=${f.start} onChange=${(e) => set('start')(e.target.value)}>${STARTS.map(s => html`<option>${s}</option>`)}</select></${Field}>
    </div>
    <div class="card" style="display:flex;flex-direction:column;gap:8px">
      <div style="display:flex;justify-content:space-between"><span class="sect" style="margin:0">The string</span><span class="small muted">${shots} rounds</span></div>
      ${f.steps.map((s, i) => html`<div style="display:flex;align-items:center;gap:8px;background:var(--deep);border-radius:10px;padding:6px 6px 6px 12px">
        <span class="mono tiny muted" style="width:18px">${i + 1}</span><span style="flex:1">${label(s)}</span>
        ${s.k === 'shots' && html`<button type="button" class="iconbtn" style="width:40px;height:40px;border:0;background:var(--card2)" aria-label="Fewer shots" onClick=${() => setStep(i, { n: Math.max(1, s.n - 1) })}>−</button><button type="button" class="iconbtn" style="width:40px;height:40px;border:0;background:var(--card2)" aria-label="More shots" onClick=${() => setStep(i, { n: s.n + 1 })}>+</button>`}
        <button type="button" class="iconbtn" style="width:40px;height:40px;border:0;background:transparent;color:var(--mute)" aria-label="Remove step" onClick=${() => setF({ ...f, steps: f.steps.filter((_, j) => j !== i) })}><${Icon} n="x" size=${16} /></button></div>`)}
      <div class="grid3">${[['shots', '+ Shots'], ['reload', '+ Reload'], ['move', '+ Transition']].map(([k, l]) => html`<button type="button" class="chip" style="border-style:dashed;border-radius:10px" onClick=${() => setF({ ...f, steps: [...f.steps, k === 'shots' ? { k, n: 2 } : { k }] })}>${l}</button>`)}</div>
    </div>
    <div class="rows">
      <div class="row"><div><div class="t">Par time</div><div class="d">Beat this to pass</div></div><div class="stepper"><button type="button" aria-label="Lower par" onClick=${() => set('par')(Math.max(0, Math.round((f.par - 0.05) * 100) / 100))}>−</button><span>${(+f.par).toFixed(2)}s</span><button type="button" aria-label="Raise par" onClick=${() => set('par')(Math.round((+f.par + 0.05) * 100) / 100)}>+</button></div></div>
      <div class="row"><div><div class="t">Reps</div><div class="d">Times in a row</div></div><${Stepper} label="reps" value=${f.reps} min=${1} onChange=${set('reps')} /></div>
      <label class="row check"><div><div class="t">Par shift</div><div class="d">Par gets 0.05s faster each week</div></div><input type="checkbox" checked=${f.shift} onChange=${() => set('shift')(!f.shift)} /></label>
      <label class="row check"><div><div class="t">Allow dry fire</div><div class="d">Reloads use empty mags or dummy rounds</div></div><input type="checkbox" checked=${f.dry} onChange=${() => set('dry')(!f.dry)} /></label>
    </div>
    <div class="field">Scoring<${Chips} label="Scoring" options=${['Time', 'Time + hits', 'Pass / fail', 'Hit factor', 'Points'].map(x => [x, x])} value=${f.score} onChange=${set('score')} /></div>
    <div class="note gold"><b>Briefing.</b> ${f.name || 'Untitled'}: ${spec}. ${shots} rounds a rep, ${f.reps} reps, par ${(+f.par).toFixed(2)}s${f.shift ? ', shifting −0.05s a week' : ''}. Scored ${f.score.toLowerCase()}.</div>
    <button class="btn" onClick=${save}>Save to my drills</button>
    ${existing && html`<button class="btn link" style="color:var(--redink)" onClick=${remove}>Delete this drill</button>`}
  </div>`;
}
