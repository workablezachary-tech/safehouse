import { useState, useRef, useEffect } from 'preact/hooks';
import { html, Back, Icon, Chips, go, toast, useVault, gunName } from '../ui.js';
import { Listener, micSupported } from '../detector.js';
import { uid, today } from '../data.js';
import { DrillTimer } from './timer.js';
import { allDrills } from './training.js';

const CHECKS = ['Magazine out and set aside', 'Chamber checked: empty, by look and by feel', 'No live ammo anywhere in this room', 'Aimed at a backstop that would stop a round'];

export function DryView({ drill: drillParam }) {
  const [v, update] = useVault();
  const active = v.guns.filter(g => g.status === 'active');
  const calibrated = v.calib && v.calib.minRel != null;
  const [step, setStep] = useState('safety'); // safety | cal | drills
  const [checks, setChecks] = useState([false, false, false, false]);
  const [gunId, setGunId] = useState(active[0]?.id || null);
  const [mic, setMic] = useState('off');
  const [cal, setCal] = useState([]);
  const [drillId, setDrillId] = useState(drillParam || 'draw');
  const [log, setLog] = useState([]); // {drillId, rep}
  const L = useRef(null), tap = useRef(null), calRef = useRef(null);
  calRef.current = step === 'cal' ? cal : null;
  useEffect(() => () => { L.current && L.current.stop(); }, []);
  const dryDrills = allDrills(v).filter(d => d.dry);
  const drill = dryDrills.find(d => d.id === drillId) || dryDrills[0];

  const startMic = async (calMode) => {
    if (!micSupported()) { setMic('none'); return false; }
    try {
      const settings = calMode ? { sens: 8, maxWidth: 40, minRel: 0 } : { minRel: v.calib.minRel, maxWidth: v.calib.maxWidth };
      const l = new Listener({ mode: 'dry', settings: { ...settings, micMode: v.profile.micMode || 'auto' }, onModeChange: () => toast("Switched to the iPhone's standard mic mode"), onEvent: (ev) => {
        if (calRef.current && ev.on && calRef.current.length < 5) { setCal(c => c.length < 5 ? [...c, ev] : c); return; }
        if (tap.current) tap.current(ev);
      } });
      await l.start(); L.current = l; setMic('on'); return true;
    } catch { setMic('denied'); return false; }
  };
  const toCal = async () => { setStep('cal'); setCal([]); await startMic(true); };
  const skipToDrills = async () => { setStep('drills'); if (calibrated) await startMic(false); };
  const finishCal = () => {
    const minRel = Math.max(6, Math.min(...cal.map(e => e.rel)) - 6);
    const maxWidth = Math.min(30, Math.max(...cal.map(e => e.width)) * 1.6 + 4);
    update(d => { d.calib = { minRel, maxWidth, at: today() }; });
    L.current.update({ minRel, maxWidth, sens: 10 });
    setStep('drills');
  };
  useEffect(() => { if (step === 'cal' && cal.length >= 5) finishCal(); }, [cal.length]);

  const save = async () => {
    if (L.current) { await L.current.stop(); L.current = null; }
    if (!log.length) { go('/training'); return; }
    const byDrill = {}; for (const x of log) (byDrill[x.drillId] ||= []).push(x.rep);
    update(d => {
      d.sessions.push({ id: uid(), kind: 'dry', date: today(), place: 'Dry fire', guns: gunId ? [{ gunId, reps: log.length }] : [], ammo: [],
        drills: Object.entries(byDrill).map(([drillId, reps]) => ({ drillId, reps })), malfunctions: 0, notes: '' });
    });
    toast(`Saved ${log.length} reps`); go('/training');
  };

  const allOk = checks.every(Boolean);
  const steps = ['1 SAFETY', '2 CALIBRATE', '3 DRILLS'], idx = ['safety', 'cal', 'drills'].indexOf(step);
  return html`<div class="screen nonav">
    <${Back} to="/training">Training</${Back}>
    <div><div class="mono tiny" style="letter-spacing:.16em;color:var(--gold)">DRY FIRE${gunId ? ' · ' + gunName(v.guns.find(g => g.id === gunId)).toUpperCase() : ''}</div>
      <h1 style="font-size:30px;margin-top:4px">${step === 'safety' ? 'Safety check' : step === 'cal' ? 'Calibrate the mic' : 'Run the drills'}</h1></div>
    <div class="grid3" style="gap:6px">${steps.map((s, i) => html`<div><div style=${`height:4px;border-radius:2px;background:${i <= idx ? 'var(--gold)' : '#26262A'}`}></div><div class="mono" style=${`font-size:11px;margin-top:6px;color:${i <= idx ? 'var(--gold)' : 'var(--mute)'}`}>${s}</div></div>`)}</div>

    ${step === 'safety' && html`
      ${active.length > 1 && html`<div class="field">Which gun?<${Chips} label="Gun" options=${active.map(g => [g.id, gunName(g)])} value=${gunId} onChange=${setGunId} /></div>`}
      <p class="muted small" style="margin:0">Check every item, even if you checked a minute ago. Look and feel.</p>
      ${CHECKS.map((c, i) => html`<button type="button" aria-pressed=${checks[i]} onClick=${() => setChecks(checks.map((x, j) => j === i ? !x : x))}
        style=${`min-height:60px;border-radius:14px;border:1px solid ${checks[i] ? 'var(--gold)' : 'var(--line2)'};background:var(--card);padding:12px 14px;display:flex;align-items:center;gap:12px;text-align:left;cursor:pointer`}>
        <span style=${`width:26px;height:26px;flex:none;border-radius:7px;border:2px solid ${checks[i] ? 'var(--gold)' : 'var(--line2)'};background:${checks[i] ? 'var(--gold)' : 'transparent'};display:flex;align-items:center;justify-content:center`}>${checks[i] && html`<${Icon} n="check" size=${16} stroke=${3} color="#0A0A0B" />`}</span>
        <span style="font-size:15px">${c}</span></button>`)}
      <div class="note gold">Say it out loud: “I am starting dry fire. This gun is empty.”</div>
      <button class="btn" disabled=${!allOk} onClick=${calibrated ? skipToDrills : toCal}>${allOk ? 'Area is clear · Continue' : checks.filter(x => !x).length + ' checks to go'}</button>
      ${allOk && calibrated && html`<button class="btn link" onClick=${toCal}>Recalibrate the mic first</button>`}
    `}

    ${step === 'cal' && html`
      <p class="muted small" style="margin:0">Dry fire 5 times at your backstop, a few seconds apart. Safehouse learns the sound of your trigger so it can ignore racking the slide and other noise.</p>
      ${mic === 'on' ? html`<div style="display:flex;flex-direction:column;align-items:center;gap:12px">
          <div style="width:180px;height:180px;border-radius:50%;border:3px solid var(--gold);display:flex;flex-direction:column;align-items:center;justify-content:center"><div class="big" style="font-size:60px">${cal.length}</div><div class="mono tiny muted">OF 5 CLICKS</div></div>
          <div style="display:flex;gap:8px">${[0, 1, 2, 3, 4].map(i => html`<i style=${`width:12px;height:12px;border-radius:50%;background:${i < cal.length ? 'var(--gold)' : 'var(--line)'}`}></i>`)}</div>
        </div>`
        : html`<div class="note amber">${mic === 'denied' ? "The microphone is blocked. Allow it in your browser's site settings, or use the timer without the mic." : mic === 'none' ? "This browser can't use the microphone here. You can still use the par timer." : 'Starting the mic…'}</div>`}
      <button class="btn link" onClick=${async () => { if (L.current) { await L.current.stop(); L.current = null; } setMic('off'); setStep('drills'); }}>Skip: use the timer without the mic</button>
    `}

    ${step === 'drills' && html`
      <select class="input" value=${drill.id} onChange=${(e) => setDrillId(e.target.value)} aria-label="Drill">${dryDrills.map(d => html`<option value=${d.id}>${d.name}</option>`)}</select>
      <div class="small muted">${drill.spec}${mic !== 'on' ? ' · Timer only: the mic is off, so reps are counted but not timed.' : ''}</div>
      <${DrillTimer} drill=${drill} listener=${mic === 'on' ? L.current : null} tap=${tap} onRep=${(rep) => setLog(l => [...l, { drillId: drill.id, rep }])} />
      ${log.length > 0 && html`<div style="display:flex;flex-direction:column;gap:6px">${log.slice(-6).reverse().map((x, i) => html`<div class="card" style="display:flex;justify-content:space-between;padding:10px 14px;font-size:14px">
        <span class="mono tiny muted">REP ${log.length - i}</span><span>${allDrills(v).find(d => d.id === x.drillId)?.name}</span><span>${x.rep.t != null ? x.rep.t.toFixed(2) + 's' : '—'}</span></div>`)}</div>`}
      <div class="tiny muted">When you're done, say “Dry fire complete.” Load only after you leave the training area.</div>
      <button class="btn ghost" onClick=${save}>${log.length ? `Finish · save ${log.length} reps` : 'Finish'}</button>
    `}
  </div>`;
}
