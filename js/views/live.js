import { useState, useRef, useEffect } from 'preact/hooks';
import { html, Back, Icon, Chips, Field, Input, Stepper, Sheet, go, toast, useVault, gunName } from '../ui.js';
import { Listener, micSupported, PRESETS, LIVE_LEVELS } from '../detector.js';
import { uid, today } from '../data.js';
import { DrillTimer } from './timer.js';
import { allDrills } from './training.js';

const lotFor = (v, g) => v.ammo.find(a => a.count > 0 && a.caliber && g.caliber && a.caliber.toLowerCase() === g.caliber.toLowerCase()) || v.ammo.find(a => a.caliber && g.caliber && a.caliber.toLowerCase() === g.caliber.toLowerCase());

const NONE = { id: 'none', nick: 'Just counting', type: 'pistol', caliber: '', make: '', model: '' };

export function LiveView({ gun }) {
  const [v, update] = useVault();
  const active = v.guns.filter(g => g.status === 'active');
  const gget = (id) => id === 'none' ? NONE : v.guns.find(x => x.id === id);
  const [phase, setPhase] = useState('setup'); // setup | running | confirm
  const [bring, setBring] = useState(() => gun ? [gun] : active.length ? active.slice(0, 1).map(g => g.id) : ['none']);
  const [place, setPlace] = useState('');
  const [cur, setCur] = useState(0);
  const [counts, setCounts] = useState({});
  const [lots, setLots] = useState({});
  const [mic, setMic] = useState('off'); // off | on | denied | none
  const [level, setLevel] = useState(0);
  const [split, setSplit] = useState(null);
  const [nb, setNb] = useState(v.profile.liveNb ?? PRESETS.live.nb);
  const [lvl, setLvl] = useState(v.profile.liveSens || 'medium');
  const [mal, setMal] = useState(0);
  const [notes, setNotes] = useState('');
  const [drills, setDrills] = useState([]); // {drillId, reps:[]}
  const [drillSheet, setDrillSheet] = useState(false);
  const [drillId, setDrillId] = useState('bill');
  const [t0] = useState(Date.now());
  const [, tick] = useState(0);
  const heardRef = useRef(false), [deaf, setDeaf] = useState(false);
  const L = useRef(null), tap = useRef(null), lastShot = useRef(0), curRef = useRef(0), bringRef = useRef(bring);
  curRef.current = cur; bringRef.current = bring;

  useEffect(() => () => { L.current && L.current.stop(); }, []);
  useEffect(() => { if (phase !== 'running') return; const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t); }, [phase]);
  useEffect(() => { L.current && L.current.update({ nb }); }, [nb]);
  useEffect(() => { L.current && L.current.update(LIVE_LEVELS[lvl]); }, [lvl]);
  const pickLvl = (x) => { setLvl(x); update(d => { d.profile.liveSens = x; }); };
  const pickNb = (x) => { setNb(x); update(d => { d.profile.liveNb = x; }); };


  const addShot = (gid, n = 1) => setCounts(c => ({ ...c, [gid]: Math.max(0, (c[gid] || 0) + n) }));
  const goHot = async () => {
    const init = {}; for (const id of bring) { const g = gget(id); const l = g.caliber ? lotFor(v, g) : null; if (l) init[id] = l.id; }
    setLots(init); setPhase('running');
    if (!micSupported()) { setMic('none'); return; }
    try {
      const l = new Listener({ mode: 'live', settings: { nb, ...LIVE_LEVELS[lvl], micMode: v.profile.micMode || 'auto' }, onLevel: (x, abs) => { setLevel(x); if (abs > -70) heardRef.current = true; },
        onModeChange: () => toast("Switched to the iPhone's standard mic mode"),
        onEvent: (ev) => {
          if (tap.current) tap.current(ev);
          if (!ev.on) return;
          const gid = bringRef.current[curRef.current];
          addShot(gid);
          const now = ev.t; if (lastShot.current && now - lastShot.current < 3) setSplit(now - lastShot.current); lastShot.current = now;
        } });
      await l.start(); L.current = l; setMic('on');
      setTimeout(() => { if (!heardRef.current) setDeaf(true); }, 5000);
    } catch { setMic('denied'); }
  };
  const end = async () => { if (L.current) { await L.current.stop(); L.current = null; } setMic('off'); setPhase('confirm'); };
  const save = () => {
    const sid = uid();
    update(d => {
      const used = [];
      for (const gid of bring) {
        const n = counts[gid] || 0; if (!n) continue;
        if (gid === 'none') { const lot0 = d.ammo.find(a => a.id === lots[gid]); if (lot0) { lot0.count = Math.max(0, lot0.count - n); used.push({ ammoId: lot0.id, n }); } continue; }
        const g = d.guns.find(x => x.id === gid); g.rounds = (+g.rounds || 0) + n; g.sinceClean = (+g.sinceClean || 0) + n;
        const lot = d.ammo.find(a => a.id === lots[gid]); if (lot) { lot.count = Math.max(0, lot.count - n); used.push({ ammoId: lot.id, n }); }
      }
      d.sessions.push({ id: sid, kind: 'live', date: today(), place: place.trim(), durationSec: Math.round((Date.now() - t0) / 1000),
        guns: bring.filter(gid => gid !== 'none').map(gid => ({ gunId: gid, rounds: counts[gid] || 0 })), counted: bring.includes('none') ? (counts.none || 0) : 0, ammo: used, drills: drills.filter(x => x.reps.length), malfunctions: mal, notes });
    });
    toast('Operation logged'); go('/training');
  };

  const g = gget(bring[cur]);
  const total = bring.reduce((a, id) => a + (counts[id] || 0), 0);
  const lot = g && v.ammo.find(a => a.id === lots[g.id]);
  const secs = Math.round((Date.now() - t0) / 1000);
  const drill = allDrills(v).find(d => d.id === drillId) || allDrills(v)[0];
  const addRep = (rep) => setDrills(ds => { const x = ds.find(d => d.drillId === drill.id); if (x) return ds.map(d => d === x ? { ...d, reps: [...d.reps, rep] } : d); return [...ds, { drillId: drill.id, reps: [rep] }]; });

  if (phase === 'setup') return html`<div class="screen nonav">
    <${Back} to="/training">Training</${Back}>
    <div><div class="mono tiny" style="letter-spacing:.16em;color:var(--gold)">LIVE · CLOCK IN</div><h1 style="margin-top:4px">What are you bringing?</h1></div>
    ${active.length === 0 && html`<div class="note gold small">No guns in the vault yet, so Safehouse will just count shots. Add guns later to track rounds per gun.</div>`}
    <div class="chips">${active.map(x => html`<button type="button" class="chip" aria-pressed=${bring.includes(x.id)} onClick=${() => setBring(bring.includes(x.id) ? bring.filter(y => y !== x.id) : [...bring, x.id])}>${gunName(x)}</button>`)}</div>
    <${Field} label="Where"><${Input} value=${place} onInput=${setPlace} placeholder="Range name or spot (optional)" /></${Field}>
    <div class="note gold">Put your phone on the bench next to you, screen up. Safehouse counts the shots it hears and you confirm the count at the end. Nothing is recorded or saved except the count.</div>
    <button class="btn" disabled=${!bring.length} onClick=${goHot}>Go hot</button>
  </div>`;

  if (phase === 'confirm') return html`<div class="screen nonav">
    <div><div class="mono tiny" style="letter-spacing:.16em;color:var(--gold)">DEBRIEF</div><h1 style="margin-top:4px">Confirm the count</h1></div>
    <p class="muted small" style="margin:0">Fix anything the mic missed or double counted. Round counts and ammo update when you save.</p>
    ${bring.map(gid => { const x = gget(gid); const lots2 = v.ammo; return html`<div class="card" style="display:flex;flex-direction:column;gap:10px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>${gunName(x)}</b><${Stepper} label="rounds" value=${counts[gid] || 0} onChange=${(n) => setCounts({ ...counts, [gid]: n })} /></div>
      <select class="input" style="height:42px;font-size:14px" value=${lots[gid] || ''} onChange=${(e) => setLots({ ...lots, [gid]: e.target.value })} aria-label="Ammo used">
        <option value="">Don't take from ammo stock</option>${lots2.map(a => html`<option value=${a.id}>${a.caliber} · ${a.brand} ${a.load} (${a.count} left)</option>`)}
      </select></div>`; })}
    <div class="card" style="display:flex;justify-content:space-between;align-items:center"><div><b>Malfunctions</b><div class="tiny muted">Jams, failures to feed or eject</div></div><${Stepper} label="malfunctions" value=${mal} onChange=${setMal} /></div>
    <${Field} label="Notes"><textarea class="input" value=${notes} onInput=${(e) => setNotes(e.target.value)} placeholder="What worked, what to fix next time"></textarea></${Field}>
    <button class="btn" onClick=${save}>Confirm and update records</button>
    <button class="btn link" onClick=${() => go('/training')}>Discard this session</button>
  </div>`;

  // running
  const bars = Array.from({ length: 32 }, (_, i) => { const h = Math.max(4, Math.min(48, level * 1.2 * Math.exp(-Math.pow((i - 16) / 9, 2)) + 4 + ((i * 7) % 5))); return html`<i style=${`height:${h}px;background:${h > 32 ? 'var(--red)' : 'var(--gold)'}`}></i>`; });
  return html`<div class="screen nonav">
    <div class="head"><span class="mono small" style="letter-spacing:.12em;color:var(--redink);display:flex;align-items:center;gap:8px;height:44px"><span class="livedot" style="width:9px;height:9px;border-radius:50%;background:var(--red);box-shadow:0 0 0 4px rgba(224,82,74,.25)"></span>LIVE · ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</span>
      <button class="btn sm ghost" onClick=${end}>End</button></div>
    <div><div class="mono tiny" style="letter-spacing:.16em;color:var(--gold)">CLOCKED IN</div><h1 style="font-size:30px;margin-top:4px">${gunName(g)}</h1><div class="small muted">${lot ? `${lot.brand} ${lot.load} · ${lot.caliber}` : g.caliber || ''}</div></div>
    ${bring.length > 1 && html`<div class="chips">${bring.map((id, i) => html`<button type="button" class="chip" aria-pressed=${i === cur} onClick=${() => setCur(i)}>${gunName(gget(id))}</button>`)}</div>`}

    <div class="card line" style="display:flex;flex-direction:column;align-items:center;gap:14px;padding:20px">
      <div class="mono tiny muted" style="letter-spacing:.16em">ROUNDS COUNTED</div>
      <div key=${'c' + (counts[g.id] || 0)} class=${'big' + ((counts[g.id] || 0) ? ' bump' : '')} style="font-size:88px" aria-live="polite">${counts[g.id] || 0}</div>
      ${mic === 'on' && html`<div class="meter" style="width:100%" aria-hidden="true">${bars}</div>`}
      <div class="small" style="display:flex;gap:8px;align-items:center;color:var(--ink2)"><${Icon} n="mic" size=${16} color="var(--gold)" />
        ${mic === 'on' ? 'Listening' : mic === 'denied' ? 'Microphone blocked. Count with the buttons, or allow the mic in your browser settings.' : mic === 'none' ? 'No microphone here. Count with the buttons.' : 'Starting the mic…'}</div>
      <div class="grid3" style="width:100%">
        <div class="stat"><b>${split ? split.toFixed(2) + 's' : '—'}</b><span>Last split</span></div>
        <div class="stat"><b>${total}</b><span>All guns</span></div>
        <div class="stat"><b>${lot ? Math.max(0, lot.count - bring.filter(id => lots[id] === lot.id).reduce((a, id) => a + (counts[id] || 0), 0)) : '—'}</b><span>Ammo left</span></div>
      </div>
      <div style="display:flex;gap:8px;width:100%"><button class="btn ghost" style="flex:1" onClick=${() => addShot(g.id, -1)}>−1</button><button class="btn ghost" style="flex:1" onClick=${() => addShot(g.id, 1)}>+1</button></div>
    </div>

    ${mic === 'on' && deaf && html`<div class="note amber"><b>Not hearing anything yet.</b> Make sure nothing covers the bottom of the phone, then try the Mic check in Settings. You can keep counting with the buttons.</div>`}
    ${mic === 'on' && html`<div class="card" style="display:flex;flex-direction:column;gap:10px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><b>Sensitivity</b>
        <${Chips} label="Sensitivity" options=${[['low', 'Low'], ['medium', 'Medium'], ['high', 'High']]} value=${lvl} onChange=${pickLvl} /></div>
      <div class="tiny muted">${lvl === 'low' ? 'Only sharp, loud shots count, at least 0.12s apart. Best for big calibers, outdoor echo or a loud bay.' : lvl === 'high' ? 'Hears quieter shots and very fast splits. Use for .22s or suppressed guns.' : 'Good for most pistols and rifles. Shots closer than 0.09s count once.'}</div>
    </div>`}
    ${mic === 'on' && html`<div class="card" style="display:flex;flex-direction:column;gap:8px">
      <label class="field" style="font-size:14px;font-weight:600;color:var(--ink)">Other-lane filter: ${nb ? '−' + nb + ' dB' : 'off'}
        <input type="range" min="0" max="30" value=${nb} onInput=${(e) => pickNb(+e.target.value)} style="width:100%;accent-color:var(--gold)" /></label>
      <div class="tiny muted">${nb > 18 ? 'Strict: only the loudest, closest shots count. Try this at a busy indoor range.' : nb === 0 ? 'Off: every shot counts. Best when you shoot alone.' : 'Ignores shots much quieter than yours. Keep the phone on the bench beside you.'}</div>
    </div>`}

    <button class="btn ghost" onClick=${() => setDrillSheet(true)}><${Icon} n="timer" />Run a timed drill</button>
    <button class="btn" onClick=${end}>End session</button>

    <${Sheet} open=${drillSheet} onClose=${() => setDrillSheet(false)} label="Timed drill">
      <h2>Timed drill</h2>
      <select class="input" value=${drill.id} onChange=${(e) => setDrillId(e.target.value)} aria-label="Drill">${allDrills(v).filter(d => d.par > 0 || d.shots <= 12).map(d => html`<option value=${d.id}>${d.name}</option>`)}</select>
      <div class="small muted">${drill.spec}</div>
      <${DrillTimer} drill=${drill} listener=${L.current} tap=${tap} onRep=${(rep) => { addRep(rep); if (rep.n) addShot(g.id, 0); }} />
      <button class="btn link" onClick=${() => setDrillSheet(false)}>Done</button>
    </${Sheet}>
  </div>`;
}
