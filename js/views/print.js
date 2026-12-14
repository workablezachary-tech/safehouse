import { html, PhotoImg, useVault, gunName, fileNo, go } from '../ui.js';
import { fmtDate, money, stateName, num } from '../data.js';

function Bar({ back }) {
  return html`<div class="noprint"><button class="btn sm ghost" style="color:#111;border-color:#999" onClick=${() => back ? go(back) : history.back()}>Back</button><button class="btn sm" onClick=${() => print()}>Print or save as PDF</button></div>`;
}
const row = (k, val) => html`<tr><td>${k}</td><td>${val || '—'}</td></tr>`;

export function BillOfSale({ id }) {
  const [v] = useVault();
  const t = v.transfers.find(x => x.id === id);
  if (!t) return html`<div class="print"><${Bar} back="/files" /><p>Not found.</p></div>`;
  return html`<div class="print">
    <${Bar} back="/files/transfers" />
    <h1>Bill of Sale${t.dealer ? ' (dealer transfer)' : ''}</h1>
    <p>Safehouse file ${fileNo(t.gun.file)} · ${fmtDate(t.date)}</p>
    <h3>Firearm</h3>
    <table>${row('Make / model', [t.gun.make, t.gun.model].filter(Boolean).join(' '))}${row('Type', t.gun.type)}${row('Caliber', t.gun.caliber)}${row('Serial number', t.gun.serial)}</table>
    <h3>Sale</h3>
    <table>${row('Date', fmtDate(t.date))}${row('Price', money(t.price))}${row('Seller state', stateName(t.sellerState))}${t.dealer ? row('Dealer', t.dealer) : ''}</table>
    <h3>Buyer</h3>
    <table>${row('Name', t.buyer.name)}${row('Phone', t.buyer.phone)}${row('Address', t.buyer.address)}${row('State of residence', stateName(t.buyer.state))}</table>
    ${t.attested && html`<h3>Buyer's statement</h3><p>${t.attestText}</p>`}
    ${t.signature && html`<p>Buyer's signature:</p><img src=${t.signature} alt="Buyer signature" style="max-width:320px;border:0;border-bottom:1px solid #333" />`}
    ${t.idPhotos.length > 0 && html`<h3>Buyer's ID</h3><div>${t.idPhotos.map(p => html`<${PhotoImg} id=${p} alt="Buyer ID" />`)}</div>`}
    <p style="margin-top:28px">Seller signature: ______________________________</p>
    <p style="font-size:12px;color:#666">Made with Safehouse. Not legal advice; private-sale rules differ by state.</p>
  </div>`;
}

export function IncidentReport({ id }) {
  const [v] = useVault();
  const r = v.incidents.find(x => x.id === id);
  const g = r && v.guns.find(x => x.id === r.gunId);
  if (!r || !g) return html`<div class="print"><${Bar} back="/files" /><p>Not found.</p></div>`;
  return html`<div class="print">
    <${Bar} back="/files/incidents" />
    <h1>Lost or Stolen Firearm Report</h1>
    <p>Prepared ${fmtDate(r.created)} · Safehouse file ${fileNo(g.file)}</p>
    <table>${row('Make', g.make)}${row('Model', g.model)}${row('Type', g.type)}${row('Caliber', g.caliber)}${row('Serial number', g.serial)}
      ${row('Purchased from', g.store)}${row('Purchase date', fmtDate(g.date))}${row('Price paid', money(g.price))}${row('Rounds fired', num(g.rounds))}
      ${row('Date noticed missing', fmtDate(r.date))}${row('What happened', r.what)}${row('Police report number', r.police)}${row('Owner', '______________________________')}${row('Phone', '______________________________')}</table>
    ${(g.photos.filter(Boolean).length > 0 || g.receipt) && html`<h3>Photos</h3><div>${[...g.photos, g.receipt].filter(Boolean).map(p => html`<${PhotoImg} id=${p} alt="Firearm photo" />`)}</div>`}
    <p style="font-size:12px;color:#666">Give this to the police department taking your report and to your insurer.</p>
  </div>`;
}

export function InsuranceReport() {
  const [v] = useVault();
  const guns = v.guns.filter(g => g.status === 'active');
  const total = guns.reduce((a, g) => a + (+g.price || 0), 0);
  return html`<div class="print">
    <${Bar} back="/settings" />
    <h1>Firearm Inventory</h1>
    <p>${fmtDate(new Date().toISOString())} · ${guns.length} firearms · ${money(total)} paid in total</p>
    ${guns.map(g => html`<div style="page-break-inside:avoid;margin-top:18px">
      <h3>${gunName(g)} <span style="font-weight:normal;color:#666">· file ${fileNo(g.file)}</span></h3>
      <table>${row('Type / caliber', [g.type, g.caliber].filter(Boolean).join(' · '))}${row('Serial number', g.serial)}${row('Purchased', [g.store, fmtDate(g.date)].filter(Boolean).join(', '))}${row('Price paid', money(g.price))}</table>
      <div>${[...g.photos, g.receipt].filter(Boolean).map(p => html`<${PhotoImg} id=${p} alt="Firearm photo" />`)}</div>
    </div>`)}
  </div>`;
}
