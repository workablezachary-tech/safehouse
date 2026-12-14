import { render } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { html, useRoute, Nav, Toaster, useVault } from './ui.js';
import { isSetUp, lock, getVault } from './store.js';
import { Onboarding } from './views/onboarding.js';
import { Splash, Lock } from './views/lock.js';
import { VaultView, SafeUnlocked } from './views/vault.js';
import { GunView, GunEdit } from './views/gun.js';
import { TrainingView } from './views/training.js';
import { LiveView } from './views/live.js';
import { DryView } from './views/dry.js';
import { DrillsView, DrillBuilder } from './views/drills.js';
import { AmmoView } from './views/ammo.js';
import { FilesView } from './views/files.js';
import { IntelView } from './views/intel.js';
import { SettingsView } from './views/settings.js';
import { IncidentReport, InsuranceReport } from './views/print.js';
import { deletePhoto } from './store.js';

function Routes() {
  const route = useRoute();
  const [v, update] = useVault();
  // Transfers were removed from Safehouse: erase any saved sale records, buyer IDs and signatures.
  useEffect(() => {
    if (v && v.transfers && v.transfers.length) {
      v.transfers.forEach(t => (t.idPhotos || []).forEach(deletePhoto));
      update(d => { d.transfers = []; d.guns = d.guns.filter(g => g.status !== 'sold'); });
    }
  }, [v && v.transfers && v.transfers.length]);
  if (!v) return null;
  const [, a, b, c] = route.split('/');
  let view, nav = true;
  switch (a) {
    case 'vault': view = html`<${VaultView} safe=${b ? +b : null} />`; break;
    case 'unlocked': view = html`<${SafeUnlocked} safe=${+b} />`; nav = false; break;
    case 'add': view = html`<${GunEdit} safe=${+b} slot=${+c} />`; nav = false; break;
    case 'gun': view = c === 'edit' ? html`<${GunEdit} id=${b} />` : html`<${GunView} id=${b} />`; nav = c !== 'edit'; break;
    case 'incident': view = html`<${IncidentReport} id=${b} />`; nav = false; break;
    case 'insurance': view = html`<${InsuranceReport} />`; nav = false; break;
    case 'training': view = html`<${TrainingView} />`; break;
    case 'live': view = html`<${LiveView} gun=${b} />`; nav = false; break;
    case 'dry': view = html`<${DryView} drill=${b} />`; nav = false; break;
    case 'drills': view = html`<${DrillsView} tab=${b} />`; break;
    case 'drill': view = html`<${DrillBuilder} id=${b} />`; nav = false; break;
    case 'ammo': view = html`<${AmmoView} />`; break;
    case 'files': view = html`<${FilesView} tab=${b} />`; break;
    case 'intel': view = html`<${IntelView} />`; break;
    case 'settings': view = html`<${SettingsView} />`; nav = false; break;
    default: view = html`<${VaultView} />`;
  }
  return html`${view}${nav && html`<${Nav} route=${'/' + (a || 'vault')} />`}`;
}

function App() {
  const [phase, setPhase] = useState('boot'); // boot | setup | splash | lock | open
  const [v] = useVault();
  useEffect(() => { isSetUp().then(s => setPhase(s ? 'splash' : 'setup')); }, []);
  useEffect(() => { if (phase === 'open' && !v) setPhase('lock'); }, [v, phase]);
  // auto-lock when the app is in the background
  useEffect(() => {
    let hiddenAt = 0;
    const f = () => {
      const vv = getVault(); if (!vv) return;
      const mins = vv.profile.autoLock ?? 1;
      if (document.hidden) { hiddenAt = Date.now(); if (mins === 0) lock(); }
      else if (hiddenAt && Date.now() - hiddenAt > mins * 60000) lock();
    };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
  let body = null;
  if (phase === 'setup') body = html`<${Onboarding} onDone=${() => setPhase('open')} />`;
  else if (phase === 'splash') body = html`<${Splash} onDone=${() => setPhase('lock')} />`;
  else if (phase === 'lock') body = html`<${Lock} onOpen=${() => { location.hash = '#/vault'; setPhase('open'); }} onReset=${() => setPhase('setup')} />`;
  else if (phase === 'open') body = html`<${Routes} />`;
  return html`${body}<${Toaster} />`;
}

render(html`<${App} />`, document.getElementById('app'));

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
