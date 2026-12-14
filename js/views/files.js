import { html, Label, Icon, Seg, go, toast, useVault, gunName } from '../ui.js';
import { fmtDate, money, num, today } from '../data.js';

export function FilesView({ tab }) {
  const [v, update] = useVault();
  const t = tab || 'transfers';
  const care = v.guns.filter(g => g.status === 'active' && g.cleanEvery > 0).map(g => ({ g, pct: Math.min(100, Math.round(g.sinceClean / g.cleanEvery * 100)) })).sort((a, b) => b.pct - a.pct);
  return html`<div class="screen">
    <div><${Label}>Safehouse · records</${Label}><h1 style="font-size:34px;margin-top:4px">Files</h1><div class="sub">Every gun's paper trail, in one place.</div></div>
    <${Seg} label="Files" options=${[['transfers', 'Transfers'], ['incidents', 'Incidents'], ['care', 'Care']]} value=${t} onChange=${(x) => go('/files/' + x)} />

    ${t === 'transfers' && html`
      <div class="note gold small">To sell or hand off a gun, open it in the vault and tap “Open a transfer file.”</div>
      ${v.transfers.length === 0 && html`<div class="card small muted">No transfers yet.</div>`}
      ${v.transfers.slice().reverse().map(x => html`<a class="card" href=${'#/bill/' + x.id} style="display:flex;flex-direction:column;gap:6px;color:var(--ink)">
        <div style="display:flex;justify-content:space-between;gap:8px"><b>${[x.gun.make, x.gun.model].filter(Boolean).join(' ')}</b><span class="small muted">${fmtDate(x.date)}</span></div>
        <div class="small" style="display:flex;align-items:center;gap:8px;color:var(--ink2)"><span>${x.dealer ? 'Through' : 'Sold to'}</span>${x.dealer ? html`<span>${x.dealer}</span>` : html`<span class="bar" aria-label="Buyer name hidden"></span>`}<span style="margin-left:auto">${money(x.price)}</span></div>
        <div class="chips">${x.signature && html`<span class="tag green">Signed</span>`}${x.idPhotos.length > 0 && html`<span class="tag">ID on file</span>`}<span class="tag">${x.dealer ? 'Dealer' : 'Private · ' + (x.buyer.state || '')}</span></div>
      </a>`)}`}

    ${t === 'incidents' && html`
      ${v.incidents.length === 0 ? html`<div class="card" style="display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;padding:22px 18px">
          <${Icon} n="check" size=${36} color="var(--green)" /><b>No incidents on file</b>
          <div class="small muted">If a gun is ever lost or stolen, open its file and tap “File incident report.” You'll get a report for police and your insurer.</div></div>`
        : v.incidents.slice().reverse().map(r => { const g = v.guns.find(x => x.id === r.gunId); return html`<a class="card" href=${'#/incident/' + r.id} style="display:flex;justify-content:space-between;align-items:center;color:var(--ink)">
          <div><b>${g ? gunName(g) : 'Gun'}</b><div class="tiny muted">Missing since ${fmtDate(r.date)}${r.police ? ' · report ' + r.police : ''}</div></div><span class="tag red">Missing</span></a>`; })}
      <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:10px">
        <div><b>Insurance export</b><div class="tiny muted">Every gun, photo and receipt, ready to print or save as PDF</div></div>
        <button class="btn sm ghost" onClick=${() => go('/insurance')}>Open</button></div>`}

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
