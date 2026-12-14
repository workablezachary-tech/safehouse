import { useState } from 'preact/hooks';
import { html, Label, Icon, Chips, toast, useVault } from '../ui.js';
import { uid, fmtDate, today } from '../data.js';

// Suggestions stay on this phone until you send them. "Send to HQ" opens your phone's share sheet,
// so you can text or email the idea to whoever runs the test. Nothing about your vault is included.
export function IntelView() {
  const [v, update] = useVault();
  const [text, setText] = useState('');
  const [cat, setCat] = useState('Feature');
  const send = async (s) => {
    const msg = `Safehouse ${s.cat.toLowerCase()} from ${v.profile.codename}:\n${s.text}`;
    try {
      if (navigator.share) await navigator.share({ text: msg });
      else { await navigator.clipboard.writeText(msg); toast('Copied. Paste it into a text to HQ.'); }
      update(d => { const x = d.suggestions.find(y => y.id === s.id); if (x) x.sent = true; });
    } catch (e) { if (e && e.name !== 'AbortError') toast("Couldn't open sharing on this phone"); }
  };
  const add = () => {
    const t = text.trim(); if (!t) return;
    const s = { id: uid(), text: t, cat, date: today(), sent: false };
    update(d => { d.suggestions.push(s); });
    setText(''); send(s);
  };
  return html`<div class="screen">
    <div><${Label}>Safehouse · intel</${Label}><h1 style="font-size:34px;margin-top:4px">Intel</h1><div class="sub">Tell HQ what Safehouse should do next.</div></div>
    <div class="card line" style="display:flex;flex-direction:column;gap:10px">
      <label class="field">Your idea<textarea class="input" value=${text} onInput=${(e) => setText(e.target.value)} placeholder="e.g. Let me share drills with my squad"></textarea></label>
      <${Chips} label="Kind" options=${[['Feature', 'Feature'], ['Bug', 'Bug'], ['Drill idea', 'Drill idea']]} value=${cat} onChange=${setCat} />
      <button class="btn" disabled=${!text.trim()} onClick=${add}><${Icon} n="share" size=${18} />Send to HQ</button>
      <div class="tiny muted" style="display:flex;gap:8px"><${Icon} n="lock" size=${14} />Only the text you write is sent, through your own messages or email. Your vault never leaves this phone.</div>
    </div>
    ${v.suggestions.length > 0 && html`<div class="sect">Your intel</div>`}
    ${v.suggestions.slice().reverse().map(s => html`<div class="card" style="display:flex;gap:12px;align-items:center">
      <div style="flex:1;min-width:0"><div style="font-size:14px">${s.text}</div><div class="mono tiny muted" style="margin-top:6px">${s.cat.toUpperCase()} · ${fmtDate(s.date)}</div></div>
      ${s.sent ? html`<span class="tag green">Sent</span>` : html`<button class="btn sm ghost" onClick=${() => send(s)}>Send</button>`}
    </div>`)}
  </div>`;
}
