import { useState, useRef, useEffect } from 'preact/hooks';
import { html, Back, Gun, Field, Input, PhotoSlot, Icon, go, useVault, gunName, fileNo, toast } from '../ui.js';
import { uid, today, STATES, stateName, ATTEST } from '../data.js';

function SignaturePad({ onChange }) {
  const ref = useRef();
  const st = useRef({ down: false, drew: false });
  useEffect(() => {
    const c = ref.current, dpr = devicePixelRatio || 1;
    c.width = c.clientWidth * dpr; c.height = c.clientHeight * dpr;
    const x = c.getContext('2d'); x.scale(dpr, dpr); x.lineWidth = 2.4; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#1B2A4A';
    x.beginPath(); x.strokeStyle = '#B8B4AA'; x.lineWidth = 1; x.moveTo(16, c.clientHeight - 28); x.lineTo(c.clientWidth - 16, c.clientHeight - 28); x.stroke();
    x.strokeStyle = '#1B2A4A'; x.lineWidth = 2.4;
  }, []);
  const pos = (e) => { const r = ref.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const down = (e) => { e.preventDefault(); ref.current.setPointerCapture(e.pointerId); st.current.down = true; const x = ref.current.getContext('2d'); x.beginPath(); x.moveTo(...pos(e)); };
  const move = (e) => { if (!st.current.down) return; const x = ref.current.getContext('2d'); x.lineTo(...pos(e)); x.stroke(); st.current.drew = true; };
  const up = () => { if (!st.current.down) return; st.current.down = false; if (st.current.drew) onChange(ref.current.toDataURL('image/png')); };
  const clear = () => {
    const c = ref.current, x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
    x.save(); x.strokeStyle = '#B8B4AA'; x.lineWidth = 1; x.beginPath(); x.moveTo(16, c.clientHeight - 28); x.lineTo(c.clientWidth - 16, c.clientHeight - 28); x.stroke(); x.restore();
    st.current.drew = false; onChange(null);
  };
  return html`<div style="display:flex;flex-direction:column;gap:6px">
    <canvas ref=${ref} class="sig" aria-label="Buyer signature pad. Sign with your finger." onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}></canvas>
    <div style="display:flex;justify-content:space-between"><span class="tiny muted">Buyer signs above the line with a finger</span><button type="button" class="btn sm link" style="height:32px" onClick=${clear}>Clear</button></div>
  </div>`;
}

export function TransferView({ id }) {
  const [v, update] = useVault();
  const g = v.guns.find(x => x.id === id);
  const [f, setF] = useState({ name: '', phone: '', address: '', state: v.profile.state || '', price: '', date: today(), idFront: null, idBack: null, agreed: false, sig: null, dealer: false, dealerName: '' });
  const set = (k) => (x) => setF({ ...f, [k]: x });
  if (!g) return html`<div class="screen"><${Back} to="/vault">Vault</${Back}><p>That gun isn't in the vault.</p></div>`;
  const mine = v.profile.state;
  const outOfState = !f.dealer && mine && f.state && f.state !== mine;
  const missing = [];
  if (!f.name.trim()) missing.push('buyer name');
  if (!f.state) missing.push('buyer state');
  if (!f.dealer && (!f.idFront)) missing.push('ID photo');
  if (!f.dealer && !f.agreed) missing.push('buyer statement');
  if (!f.dealer && !f.sig) missing.push('signature');
  const ready = !outOfState && missing.length === 0;

  const complete = () => {
    const tid = uid();
    update(d => {
      const gun = d.guns.find(x => x.id === id);
      d.transfers.push({ id: tid, gunId: id, gun: { make: gun.make, model: gun.model, caliber: gun.caliber, serial: gun.serial, type: gun.type, file: gun.file },
        buyer: { name: f.name.trim(), phone: f.phone, address: f.address, state: f.state }, sellerState: mine, price: f.price, date: f.date,
        idPhotos: [f.idFront, f.idBack].filter(Boolean), signature: f.sig, attested: f.agreed, attestText: ATTEST, dealer: f.dealer ? (f.dealerName || 'Licensed dealer') : null, created: new Date().toISOString() });
      Object.assign(gun, { status: 'sold', safe: 0, slot: -1 });
    });
    toast('Transfer filed');
    go('/bill/' + tid);
  };

  return html`<div class="screen nonav">
    <${Back}>${gunName(g)}</${Back}>
    <div><div class="mono tiny" style="letter-spacing:.16em;color:var(--gold)">FILE ${fileNo(g.file)} · TRANSFER</div>
      <h1 style="font-size:30px;margin-top:4px">Transfer file</h1>
      <p class="muted small" style="margin:6px 0 0">A signed bill of sale, kept with the gun's record in case it's ever traced back to you.</p></div>

    <div class="card" style="display:flex;align-items:center;gap:12px">
      <div style="width:64px;height:44px;border-radius:8px;background:var(--deep);display:flex;align-items:center;justify-content:center;color:#BDBAB2"><${Gun} type=${g.type} w=${g.type === 'pistol' ? 40 : 58} /></div>
      <div><b>${gunName(g)}${g.caliber ? ' · ' + g.caliber : ''}</b><div class="tiny muted mono">SN ${g.serial ? '•••• ' + g.serial.slice(-3) : 'not entered'}</div></div>
    </div>

    <label class="check card"><div><b>Going through a licensed dealer</b><div class="small muted">The dealer runs the background check and does the paperwork.</div></div><input type="checkbox" checked=${f.dealer} onChange=${() => set('dealer')(!f.dealer)} /></label>
    ${f.dealer && html`<${Field} label="Dealer name"><${Input} value=${f.dealerName} onInput=${set('dealerName')} placeholder="Shop name" /></${Field}>`}

    <div class="sect">Buyer</div>
    <${Field} label="Full legal name"><${Input} value=${f.name} onInput=${set('name')} placeholder="As shown on ID" autocomplete="off" /></${Field}>
    <${Field} label="Phone"><${Input} type="tel" value=${f.phone} onInput=${set('phone')} autocomplete="off" /></${Field}>
    <${Field} label="Home address"><${Input} value=${f.address} onInput=${set('address')} placeholder="Street, city" autocomplete="off" /></${Field}>
    <${Field} label="State of residence">
      <select class="input" value=${f.state} onChange=${(e) => set('state')(e.target.value)}><option value="">Choose…</option>${STATES.map(([c, n]) => html`<option value=${c}>${n}</option>`)}</select>
    </${Field}>
    ${!mine && html`<div class="note amber">Set your own state in Settings so Safehouse can check out-of-state sales.</div>`}
    ${mine && f.state && !outOfState && !f.dealer && html`<div class="note green" style="display:flex;gap:10px"><${Icon} n="check" size=${18} color="var(--green)" /><span>Same state as you (${mine}). Check that a private sale is allowed in ${stateName(mine)}; some states require every sale to go through a dealer.</span></div>`}
    ${outOfState && html`<div class="note amber" style="display:flex;gap:10px"><${Icon} n="warn" size=${18} color="var(--amber)" /><span><b>Out-of-state buyer.</b> Federal law requires this sale to go through a licensed dealer (FFL). Turn on “Going through a licensed dealer” above if that's the plan.</span></div>`}
    <div class="grid2">
      <${Field} label="Sale price"><${Input} inputmode="decimal" value=${f.price} onInput=${(x) => set('price')(x.replace(/[^\d.]/g, ''))} placeholder="0.00" /></${Field}>
      <${Field} label="Sale date"><${Input} type="date" value=${f.date} onInput=${set('date')} /></${Field}>
    </div>

    ${!f.dealer && html`
      <div class="sect">Buyer's ID</div>
      <div class="grid2"><${PhotoSlot} wide id=${f.idFront} label="ID front" onChange=${set('idFront')} /><${PhotoSlot} wide id=${f.idBack} label="ID back" onChange=${set('idBack')} /></div>
      <div class="tiny muted" style="display:flex;gap:8px"><${Icon} n="lock" size=${14} />Encrypted and stored only on this phone. Ask the buyer before you take the photo.</div>

      <div class="sect">Buyer's statement</div>
      <div class="card small" style="line-height:1.55;color:#D3D0C9">${ATTEST}</div>
      <label class="check"><span>Buyer has read and agrees</span><input type="checkbox" checked=${f.agreed} onChange=${() => set('agreed')(!f.agreed)} /></label>

      <div class="sect">Buyer's signature</div>
      <${SignaturePad} onChange=${set('sig')} />
    `}

    <p class="tiny muted" style="margin:0">Rules for private sales differ by state, and some states require every sale to go through a licensed dealer. This record isn't legal advice.</p>
    <button class="btn" disabled=${!ready} onClick=${complete}>${outOfState ? 'Use a licensed dealer' : missing.length ? 'Still needed: ' + missing.join(', ') : 'Complete transfer'}</button>
  </div>`;
}
