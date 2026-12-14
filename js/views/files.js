import { html, Label, Icon, Seg, go, toast, useVault, gunName, detailed } from '../ui.js';
import { fmtDate, money, num, today } from '../data.js';

export function FilesView({ tab }) {
  const [v, update] = useVault();
  const t = tab === 'incidents' ? 'incidents' : 'care';
  const det = detailed(v);
  const care = v.guns.filter(g => g.status === 'active' && g.cleanEvery > 0).map(g => ({ g, pct: Math.min(100, Math.round(g.sinceClean / g.cleanEvery * 100)) })).sort((a, b) => b.pct - a.pct);
  return html`<div class="screen">
    <div><${Label}>Safehouse · records</${Label}><h1 style="font-size:34px;margin-top:4px">Files</h1><div class="sub">Cleaning and records for your guns.</div></div>
    <${Seg} label="Files" options=${[['care', 'Care'], ['incidents', 'Incidents']]} value=${t} onChange=${(x) => go('/files/' + x)} />

    ${t === 'incidents' && html`
      ${v.incidents.length === 0 ? html`<div class="card" style="display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;padding:22px 18px">
          <${Icon} n="check" size=${36} color="var(--green)" /><b>No incidents on file</b>
          <div class="small muted">${det ? "If a gun is ever lost or stolen, open its file and tap “File incident report.” You'll get a report for police and your insurer." : 'Nothing to show here.'}</div></div>`
        : v.incidents.slice().reverse().map(r => { const g = v.guns.find(x => x.id === r.gunId); return html`<a class="card" href=${'#/incident/' + r.id} style="display:flex;justify-content:space-between;align-items:center;color:var(--ink)">
          <div><b>${g ? gunName(g) : 'Gun'}</b><div class="tiny muted">Missing since ${fmtDate(r.date)}${r.police ? ' · report ' + r.police : ''}</div></div><span class="tag red">Missing</span></a>`; })}
      ${!det && html`<div class="note green small">Low profile is on, so there are no serial numbers or photos to put in a theft report. Turn on detailed records in Settings if you want them.</div>`}
      ${det && html`<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:10px">
        <div><b>Insurance export</b><div class="tiny muted">Every gun, photo and receipt, ready to print or save as PDF</div></div>
        <button class="btn sm ghost" onClick=${() => go('/insurance')}>Open</button></div>`}`}

    ${t === 'care' && html`
      ${care.length === 0 && html`<div class="card small muted">Guns with a cleaning interval show up here.</div>`}
      ${care.map(({ g, pct }) => { const due = pct >= 90; return html`<div class="card" style="display:flex;flex-direction:column;gap:8px">
        <div style="display:flex;justify-content:space-between;gap:8px"><a href=${'#/gun/' + g.id} style="color:var(--ink);font-weight:600">${gunName(g)}</a><span class="small" style=${`color:${due ? 'var(--amber)' : 'var(--mute)'}`}>${g.sinceClean === 0 ? 'Clean' : due ? 'Clean soon' : num(g.cleanEvery - g.sinceClean) + ' rounds to go'}</span></div>
        <div class="fill" style="margin:0"><i style=${`width:${pct}%;background:${due ? 'var(--amber)' : 'var(--gold)'}`}></i></div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="tiny muted">${num(g.sinceClean)} of ${num(g.cleanEvery)} rounds since cleaning${g.lastClean ? ' · last ' + fmtDate(g.lastClean) : ''}</span>
          <button class="btn sm ghost" style="color:var(--gold)" onClick=${() => { update(d => { const x = d.guns.find(y => y.id === g.id); x.sinceClean = 0; x.lastClean = today(); }); toast('Marked clean'); }}>Cleaned today</button></div>
      </div>`; })}`}
  </div>`;
}
