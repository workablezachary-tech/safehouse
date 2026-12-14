import { useState } from 'preact/hooks';
import { html, Label, Icon, go, useVault, gunName } from '../ui.js';
import { DRILLS, fmtDate, today } from '../data.js';

export const allDrills = (v) => [...DRILLS, ...(v.drills || [])];
export const findDrill = (v, id) => allDrills(v).find(d => d.id === id);

// Every timed rep, flattened: { drillId, mode, t, date }
export function reps(v) {
  const out = [];
  for (const s of v.sessions) for (const d of (s.drills || [])) for (const r of d.reps) if (r.t) out.push({ drillId: d.drillId, mode: s.kind, t: r.t, date: s.date });
  return out;
}
export function best(v, drillId, mode) {
  const ts = reps(v).filter(r => r.drillId === drillId && (!mode || r.mode === mode)).map(r => r.t);
  return ts.length ? Math.min(...ts) : null;
}
function streak(v) {
  const days = new Set(v.sessions.map(s => s.date));
  let n = 0; const d = new Date();
  if (!days.has(today())) d.setDate(d.getDate() - 1);
  for (;;) {
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!days.has(k)) break; n++; d.setDate(d.getDate() - 1);
  }
  return n;
}
function week() {
  const out = []; const d = new Date(); d.setDate(d.getDate() - 6);
  for (let i = 0; i < 7; i++) { out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`); d.setDate(d.getDate() + 1); }
  return out;
}

export function TrainingView() {
  const [v] = useVault();
  const R = reps(v);
  const withData = allDrills(v).filter(d => R.some(r => r.drillId === d.id));
  const [sel, setSel] = useState(null);
  const cur = withData.find(d => d.id === sel) || withData[0];
  const days = new Set(v.sessions.map(s => s.date));
  const doneToday = v.sessions.some(s => s.date === today() && s.kind === 'dry');
  const st = streak(v);
  const month = today().slice(0, 7);
  const roundsMonth = v.sessions.filter(s => s.kind === 'live' && s.date.startsWith(month)).reduce((a, s) => a + (s.counted || 0) + s.guns.reduce((b, g) => b + (g.rounds || 0), 0), 0);

  let chart = null;
  if (cur) {
    const byDay = (mode) => { const m = {}; for (const r of R.filter(r => r.drillId === cur.id && r.mode === mode)) m[r.date] = Math.min(m[r.date] ?? 1e9, r.t); return m; };
    const dry = byDay('dry'), live = byDay('live');
    const dates = [...new Set([...Object.keys(dry), ...Object.keys(live)])].sort().slice(-6);
    const max = Math.max(...dates.flatMap(d => [dry[d] || 0, live[d] || 0]), 0.01);
    const bd = best(v, cur.id, 'dry'), bl = best(v, cur.id, 'live');
    chart = html`<div class="card" style="display:flex;flex-direction:column;gap:12px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>Dry vs. live</b>
        <select class="input" style="height:36px;width:auto;font-size:13px" value=${cur.id} onChange=${(e) => setSel(e.target.value)} aria-label="Drill">${withData.map(d => html`<option value=${d.id}>${d.name}</option>`)}</select></div>
      <div style="display:flex;gap:18px">
        <div><div class="mono tiny" style="color:var(--gold)">DRY BEST</div><div class="big" style="font-size:26px">${bd ? bd.toFixed(2) + 's' : '—'}</div></div>
        <div><div class="mono tiny muted">LIVE BEST</div><div class="big" style="font-size:26px">${bl ? bl.toFixed(2) + 's' : '—'}</div></div>
        ${bd && bl && html`<div class="small muted" style="align-self:flex-end;padding-bottom:4px">${bl - bd >= 0 ? '+' : ''}${(bl - bd).toFixed(2)}s live</div>`}
      </div>
      <div role="img" aria-label=${cur.name + ' best times by day, dry and live'} style="height:64px;display:flex;align-items:flex-end;gap:6px">
        ${dates.map(d => html`<div style="flex:1;display:flex;align-items:flex-end;gap:2px;height:64px">
          <div style=${`flex:1;height:${Math.round((dry[d] || 0) / max * 64)}px;background:var(--gold);border-radius:3px 3px 0 0`}></div>
          <div style=${`flex:1;height:${Math.round((live[d] || 0) / max * 64)}px;background:#6E6C67;border-radius:3px 3px 0 0`}></div></div>`)}
      </div>
      <div class="tiny muted" style="display:flex;gap:14px"><span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:var(--gold);margin-right:5px"></i>Dry</span><span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#6E6C67;margin-right:5px"></i>Live</span><span style="margin-left:auto">Best per day · shorter is faster</span></div>
    </div>`;
  }

  return html`<div class="screen">
    <div><${Label}>Safehouse · field training</${Label}><h1 style="font-size:34px;margin-top:4px">Training</h1></div>

    <div class="card gold" style="display:flex;flex-direction:column;gap:12px">
      <span class="mono tiny" style="letter-spacing:.16em;color:var(--gold)">TODAY'S MISSION · DRY · 10 MIN</span>
      <h2>${doneToday ? 'Mission complete' : 'Faster from the holster'}</h2>
      <div class="small" style="color:var(--ink2)">${doneToday ? 'You dry fired today. Come back tomorrow to keep the streak.' : 'Draw to first shot ×10 · Bill Drill ×5 · 1-Reload-1 ×5.'}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px">
        <div><div style="display:flex;gap:5px">${week().map(d => { const on = days.has(d); return html`<div class="mono" style=${`width:22px;height:22px;border-radius:6px;border:1px solid ${on ? 'var(--gold)' : 'var(--line2)'};background:${on ? 'var(--goldbg)' : 'transparent'};color:${on ? 'var(--gold)' : 'var(--mute)'};font-size:10px;display:flex;align-items:center;justify-content:center`}>${'SMTWTFS'[new Date(d + 'T12:00').getDay()]}</div>`; })}</div>
          <div class="tiny muted" style="margin-top:6px">${st}-day streak</div></div>
        ${!doneToday && html`<button class="btn sm" onClick=${() => go("/dry/draw")}>Start</button>`}
      </div>
    </div>

    <div class="grid2">
      <a class="card line" href="#/live" style="height:96px;display:flex;flex-direction:column;justify-content:space-between;color:var(--ink)">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#E0524A" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><circle cx="12" cy="12" r="4" fill="#E0524A" stroke="none"></circle></svg>
        <div><b>Go live</b><div class="tiny muted">Clock in at the range</div></div></a>
      <a class="card line" href="#/dry" style="height:96px;display:flex;flex-direction:column;justify-content:space-between;color:var(--ink)">
        <${Icon} n="timer" color="var(--gold)" />
        <div><b>Dry fire</b><div class="tiny muted">Par timer at home</div></div></a>
    </div>

    <div class="grid3">
      <div class="stat"><b>${roundsMonth}</b><span>Rounds this month</span></div>
      <div class="stat"><b>${v.sessions.length}</b><span>Sessions</span></div>
      <div class="stat"><b>${st}</b><span>Day streak</span></div>
    </div>

    ${chart || html`<div class="card small muted">Run a timed drill in dry fire or at the range and your dry vs. live times show up here.</div>`}

    <div style="display:flex;justify-content:space-between;align-items:baseline"><span class="sect">Recent operations</span><a href="#/drills" class="small">Drill library</a></div>
    ${v.sessions.length === 0 && html`<div class="card small muted">No sessions yet.</div>`}
    ${v.sessions.slice(-8).reverse().map(s => {
      const guns = s.guns.map(x => v.guns.find(g => g.id === x.gunId)).filter(Boolean).map(gunName).join(' · ');
      const n = (s.counted || 0) + s.guns.reduce((a, g) => a + (s.kind === 'dry' ? (g.reps || 0) : (g.rounds || 0)), 0);
      return html`<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:10px">
        <div style="min-width:0"><b>${fmtDate(s.date)}${s.place ? ' · ' + s.place : ''}</b><div class="tiny muted" style="margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${guns || '—'} · ${n} ${s.kind === 'dry' ? 'reps' : 'rounds'}${s.malfunctions ? ' · ' + s.malfunctions + ' malfunction' + (s.malfunctions > 1 ? 's' : '') : ''}</div></div>
        <span class=${'tag ' + (s.kind === 'dry' ? 'gold' : 'red')}>${s.kind === 'dry' ? 'Dry' : 'Live'}</span></div>`;
    })}
  </div>`;
}
