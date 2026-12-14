// Built-in reference data: drills, US states, seeds for new vaults.

export const uid = () => crypto.randomUUID().slice(0, 8);
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const fmtDate = (iso) => { if (!iso) return ''; const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }); };
export const money = (n) => (n === '' || n == null || isNaN(n)) ? '' : '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const num = (n) => Number(n || 0).toLocaleString('en-US');

// Each drill: id, name, type, spec (what you do), shots per rep (for the timer), par (seconds), scoring, dry (can be dry fired)
export const DRILLS = [
  { id: 'draw', name: 'Draw to first shot', type: 'pistol', spec: '7 yd · from the holster · 1 shot', shots: 1, par: 1.5, score: 'Time', dry: true },
  { id: 'bill', name: 'Bill Drill', type: 'pistol', spec: '7 yd · draw, 6 shots in the center zone', shots: 6, par: 2.5, score: 'Time + hits', dry: true },
  { id: 'elpres', name: 'El Presidente', type: 'pistol', spec: '10 yd · 3 targets · back turned · 2 each, reload, 2 each', shots: 12, par: 10, score: 'Time + hits', dry: true },
  { id: 'fast', name: 'FAST', type: 'pistol', spec: '7 yd · concealed · 2 on a 3×5 card, reload, 4 on an 8" circle', shots: 6, par: 10, score: 'Time + hits', dry: true },
  { id: 'fivex5', name: '5×5', type: 'pistol', spec: '5 yd · 5 shots · 5" circle · 5 seconds', shots: 5, par: 5, score: 'Pass / fail', dry: true },
  { id: 'r1r', name: '1-Reload-1', type: 'pistol', spec: '7 yd · 1 shot, reload, 1 shot', shots: 2, par: 3, score: 'Time', dry: true },
  { id: 'failure', name: 'Failure drill', type: 'pistol', spec: '7 yd · 2 to the body, 1 to the head', shots: 3, par: 2.5, score: 'Time + hits', dry: true },
  { id: 'dot', name: 'Dot Torture', type: 'pistol', spec: '3 yd · 10 dots · 50 rounds · untimed', shots: 50, par: 0, score: 'Score / 50', dry: false },
  { id: 'coldbore', name: 'Cold bore shot', type: 'rifle', spec: 'First shot of the day · 100 yd · note where it hit vs. your zero', shots: 1, par: 0, score: 'Distance from zero', dry: false },
  { id: 'group5', name: '5-shot group', type: 'rifle', spec: '100 yd · from a rest · log the group size', shots: 5, par: 0, score: 'MOA', dry: false },
  { id: 'positional', name: 'Positional', type: 'rifle', spec: '100 yd · prone, kneeling, standing · 2 each', shots: 6, par: 45, score: 'Time + hits', dry: true },
  { id: 'r2p', name: 'Rifle to pistol', type: 'rifle', spec: '25 yd · rifle goes down, finish with pistol', shots: 4, par: 6, score: 'Time', dry: true },
  { id: 'load2', name: 'Load two', type: 'shotgun', spec: 'Fire 2, load 2 from the side saddle, fire 2', shots: 4, par: 8, score: 'Time', dry: true },
  { id: 'slug', name: 'Slug select', type: 'shotgun', spec: 'Swap the chambered shell for a slug · 1 shot at 25 yd', shots: 1, par: 5, score: 'Time + hit', dry: true },
  { id: 'pattern', name: 'Patterning', type: 'shotgun', spec: '15 yd · 1 shot per load · measure the spread', shots: 1, par: 0, score: 'Inches', dry: false },
  { id: 'trap', name: 'Trap / skeet round', type: 'shotgun', spec: '25 targets', shots: 25, par: 0, score: 'Score / 25', dry: false },
];

export const STATES = [['AL','Alabama'],['AK','Alaska'],['AZ','Arizona'],['AR','Arkansas'],['CA','California'],['CO','Colorado'],['CT','Connecticut'],['DE','Delaware'],['DC','District of Columbia'],['FL','Florida'],['GA','Georgia'],['HI','Hawaii'],['ID','Idaho'],['IL','Illinois'],['IN','Indiana'],['IA','Iowa'],['KS','Kansas'],['KY','Kentucky'],['LA','Louisiana'],['ME','Maine'],['MD','Maryland'],['MA','Massachusetts'],['MI','Michigan'],['MN','Minnesota'],['MS','Mississippi'],['MO','Missouri'],['MT','Montana'],['NE','Nebraska'],['NV','Nevada'],['NH','New Hampshire'],['NJ','New Jersey'],['NM','New Mexico'],['NY','New York'],['NC','North Carolina'],['ND','North Dakota'],['OH','Ohio'],['OK','Oklahoma'],['OR','Oregon'],['PA','Pennsylvania'],['RI','Rhode Island'],['SC','South Carolina'],['SD','South Dakota'],['TN','Tennessee'],['TX','Texas'],['UT','Utah'],['VT','Vermont'],['VA','Virginia'],['WA','Washington'],['WV','West Virginia'],['WI','Wisconsin'],['WY','Wyoming']];
export const stateName = (c) => (STATES.find(s => s[0] === c) || [c, c])[1];

export const ATTEST = 'I confirm that I am not prohibited by federal or state law from buying or owning a firearm. I am not a convicted felon, not under felony indictment, not subject to a domestic-violence restraining order, and have never been convicted of misdemeanor domestic violence. I live in the state listed above.';

export function newVault({ codename, state, slots }) {
  return {
    v: 1,
    profile: { codename, state, slots, units: 'yd', autoLock: 1, details: false, createdAt: new Date().toISOString() },
    guns: [], ammo: [], sessions: [], transfers: [], incidents: [], drills: [], suggestions: [],
    calib: { clickDb: null, clickWidth: null }, nextFile: 1,
  };
}
// What someone sees if they force you to open the app with the decoy code.
export function decoyVault({ codename, state, slots }) {
  const v = newVault({ codename, state, slots });
  v.guns.push({ id: uid(), file: 1, type: 'shotgun', nick: 'Bird gun', make: '', model: '', caliber: '12 gauge', serial: '', store: 'Gift', date: '', price: '', rounds: 120, sinceClean: 40, cleanEvery: 250, safe: 1, slot: 0, photos: [], status: 'active' });
  v.ammo.push({ id: uid(), caliber: '12 gauge', brand: 'Winchester', load: '#8 birdshot', count: 50, cost: 0.38, alertAt: 25 });
  v.nextFile = 2;
  return v;
}
