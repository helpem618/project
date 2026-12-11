/* Forma — çekirdek: yardımcılar, veri deposu, kalıcılık, hesaplamalar, yapay zekâ */
const { useState, useEffect, useMemo, useRef, useCallback, Fragment } = React;
const html = htm.bind(React.createElement);

document.documentElement.lang = 'tr';
const HAS_CLAUDE = !!(window.claude && typeof window.claude.use === 'function');
/* iPhone uygulaması (Swift kabuk) içinde mi çalışıyoruz? */
const NATIVE = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.forma);
const NATIVE_BOOT = (NATIVE && window.__FORMA_NATIVE__) || {};
function native(msg) { if (!NATIVE) return; try { window.webkit.messageHandlers.forma.postMessage(msg); } catch { } }

/* ---------- yardımcılar ---------- */
const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const round = (v, d = 0) => { const m = 10 ** d; return Math.round((+v || 0) * m) / m; };
const num = (v) => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const clone = (o) => JSON.parse(JSON.stringify(o));
const fmt = (v, d = 0) => (v == null || !Number.isFinite(+v)) ? '–' : Number(v).toLocaleString('tr-TR', { maximumFractionDigits: d });
const fmtKg = (v) => fmt(v, 2);
const sum = (arr, f = (x) => x) => arr.reduce((a, x) => a + (+f(x) || 0), 0);

const trLower = (s) => String(s || '').toLocaleLowerCase('tr-TR');
const fold = (s) => trLower(s).replace(/[çğıöşüâîû]/g, ch => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' }[ch]));
function matchScore(name, q) {
  const n = fold(name), t = fold(q).trim();
  if (!t) return 1;
  if (n === t) return 100;
  if (n.startsWith(t)) return 80;
  const words = t.split(/\s+/).filter(Boolean);
  let score = 0;
  for (const w of words) {
    if (n.includes(' ' + w) || n.startsWith(w)) score += 30;
    else if (n.includes(w)) score += 15;
    else return 0;
  }
  return score;
}

/* tarih */
const DAY_MS = 86400000;
const pad2 = (n) => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => { const x = new Date(d); return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`; };
const parseDay = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const isoDow = (d = new Date()) => ((new Date(d).getDay() + 6) % 7) + 1; // 1=Pzt … 7=Paz
const startOfWeek = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return addDays(x, 1 - isoDow(x)); };
const WD_SHORT = ['', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const WD_LONG = ['', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const fmtDate = (d, o = { day: 'numeric', month: 'long' }) => new Date(d).toLocaleDateString('tr-TR', o);
const fmtDateShort = (d) => new Date(d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
const fmtTime = (d) => new Date(d).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
function fmtDur(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`;
}
function fmtDurWords(sec) {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} dk`;
  return `${Math.floor(m / 60)} sa ${m % 60} dk`;
}
function relDay(k) {
  const today = dayKey(), y = dayKey(addDays(new Date(), -1)), t = dayKey(addDays(new Date(), 1));
  if (k === today) return 'Bugün';
  if (k === y) return 'Dün';
  if (k === t) return 'Yarın';
  return fmtDate(parseDay(k), { weekday: 'long', day: 'numeric', month: 'long' });
}

/* ---------- veri deposu ---------- */
const COLS = ['meta', 'exercises', 'programs', 'sessions', 'fooddays', 'foods', 'body', 'pantry'];
const Store = {
  s: { ready: false, mode: 'local', notice: null, sync: 'idle', meta: {}, exercises: {}, programs: {}, sessions: {}, fooddays: {}, foods: {}, body: {}, pantry: {} },
  ls: new Set(), v: 0,
  emit() { this.v++; for (const f of this.ls) f(this.v); },
  set(patch) { this.s = { ...this.s, ...patch }; this.emit(); },
};
function useStore() {
  const [, set] = useState(0);
  useEffect(() => { const f = (v) => set(v); Store.ls.add(f); return () => Store.ls.delete(f); }, []);
  return Store.s;
}

let Backend = null;
function putDoc(col, doc, opt) {
  Store.s = { ...Store.s, [col]: { ...Store.s[col], [doc.id]: doc } };
  Store.emit();
  Backend && Backend.put(col, doc.id, doc, opt);
}
function delDoc(col, id) {
  if (!Store.s[col][id]) return;
  if (col === 'meta' && id === 'active') { native({ type: 'rest', at: 0 }); native({ type: 'awake', on: false }); }
  const c = { ...Store.s[col] }; delete c[id];
  Store.s = { ...Store.s, [col]: c };
  Store.emit();
  Backend && Backend.del(col, id);
}

const LocalBackend = {
  name: 'local', timers: {},
  async loadAll() {
    const out = {};
    for (const c of COLS) { try { out[c] = JSON.parse(localStorage.getItem('forma:' + c) || '{}') || {}; } catch { out[c] = {}; } }
    return out;
  },
  put(col) { this.schedule(col); },
  del(col) { this.schedule(col); },
  schedule(col) {
    clearTimeout(this.timers[col]);
    this.timers[col] = setTimeout(() => {
      try { localStorage.setItem('forma:' + col, JSON.stringify(Store.s[col])); }
      catch { toast('Kaydedilemedi: tarayıcı depolaması dolu veya kapalı.', 'bad'); }
    }, 250);
  },
};

/* iPhone uygulamasında veriler uygulamanın Belgeler klasörüne JSON olarak yazılır */
const NativeBackend = {
  name: 'native', timers: {},
  async loadAll() {
    const src = NATIVE_BOOT.data || {};
    const out = {};
    for (const c of COLS) { try { out[c] = typeof src[c] === 'string' ? JSON.parse(src[c]) : (src[c] || {}); } catch { out[c] = {}; } }
    return out;
  },
  put(col, id, doc, opt = {}) { this.schedule(col, opt.debounce ? Math.max(300, opt.debounce) : 300); },
  del(col) { this.schedule(col, 300); },
  schedule(col, ms) {
    clearTimeout(this.timers[col]);
    this.timers[col] = setTimeout(() => native({ type: 'save', col, json: JSON.stringify(Store.s[col]) }), ms);
  },
};

const CloudBackend = {
  name: 'cloud', db: null, uid: null, q: new Map(), running: new Set(), timers: {}, failed: false,
  base() { return this.db.doc('data/users/' + this.uid + '/forma'); },
  ref(col, id) { return this.base().collection(col).doc(id); },
  async loadAll() {
    const out = {};
    await Promise.all(COLS.map(async (c) => {
      const snap = await this.base().collection(c).get();
      out[c] = {};
      for (const d of snap.docs) out[c][d.id] = clone(d.data());
    }));
    return out;
  },
  put(col, id, doc, opt = {}) { const k = col + '/' + id; this.q.set(k, { col, id, doc, op: 'set' }); this.kick(k, opt.debounce || 0); },
  del(col, id) { const k = col + '/' + id; this.q.set(k, { col, id, op: 'del' }); this.kick(k, 0); },
  kick(k, delay) { clearTimeout(this.timers[k]); this.timers[k] = setTimeout(() => this.run(k), delay); this.status(); },
  status() { const busy = this.q.size > 0 || this.running.size > 0; const s = this.failed ? 'error' : busy ? 'saving' : 'saved'; if (Store.s.sync !== s) Store.set({ sync: s }); },
  async run(k) {
    if (this.running.has(k)) return;
    if (this.running.size >= 4) { clearTimeout(this.timers[k]); this.timers[k] = setTimeout(() => this.run(k), 150); return; }
    const job = this.q.get(k); if (!job) return;
    this.q.delete(k); this.running.add(k); this.status();
    const exec = () => { const r = this.ref(job.col, job.id); return job.op === 'set' ? r.set(clone(job.doc)) : r.delete(); };
    try { await exec(); this.failed = false; }
    catch (e) {
      if (e && e.code === 'unavailable') {
        await sleep(700 + Math.random() * 900);
        try { await exec(); this.failed = false; } catch (e2) { this.fail(e2); }
      } else this.fail(e);
    } finally {
      this.running.delete(k);
      if (this.q.has(k)) this.run(k); else this.status();
    }
  },
  fail(e) {
    this.failed = true;
    const code = e && e.code;
    const msg = code === 'quota_exceeded' ? 'Depolama sınırı doldu. Eski kayıtları silerek yer açın.'
      : code === 'revoked' ? 'Kayıt erişimi kapandı. Sayfayı yeniden açın.'
        : 'Değişiklik buluta kaydedilemedi. Bağlantıyı kontrol edin.';
    toast(msg, 'bad');
  },
};

/* ---------- arayüz durumu (sekme, gezinme, alt sayfalar, bildirim) ---------- */
const UI = {
  s: { tab: 'today', stacks: { today: [], workout: [], food: [], progress: [], profile: [] }, sheets: [], toast: null, workoutOpen: false },
  ls: new Set(),
  emit() { for (const f of this.ls) f(); },
  set(p) { this.s = { ...this.s, ...p }; this.emit(); },
};
function useUI() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set(x => x + 1); UI.ls.add(f); return () => UI.ls.delete(f); }, []);
  return UI.s;
}
function setTab(tab) {
  if (UI.s.tab === tab) UI.set({ stacks: { ...UI.s.stacks, [tab]: [] } });
  else UI.set({ tab });
  window.scrollTo(0, 0);
}
function push(screen, props = {}) {
  const t = UI.s.tab;
  UI.set({ stacks: { ...UI.s.stacks, [t]: [...UI.s.stacks[t], { screen, props, key: uid() }] } });
  window.scrollTo(0, 0);
}
function back() {
  const t = UI.s.tab;
  UI.set({ stacks: { ...UI.s.stacks, [t]: UI.s.stacks[t].slice(0, -1) } });
}
function openSheet(C, props = {}, opt = {}) {
  const id = uid('sh');
  UI.set({ sheets: [...UI.s.sheets, { id, C, props, opt }] });
  return id;
}
function closeSheet(id) { UI.set({ sheets: id ? UI.s.sheets.filter(s => s.id !== id) : UI.s.sheets.slice(0, -1) }); }
let toastTimer = null;
function toast(msg, kind = 'ok') {
  clearTimeout(toastTimer);
  UI.set({ toast: { msg, kind, id: uid() } });
  toastTimer = setTimeout(() => UI.set({ toast: null }), 2800);
}
function confirmDialog(o) {
  return new Promise(resolve => {
    openSheet(ConfirmSheet, { ...o, resolve }, { small: true, onDismiss: () => resolve(false) });
  });
}

/* ---------- profil & hedefler ---------- */
const ACTIVITY = [
  { k: 'sed', f: 1.2, l: 'Hareketsiz', d: 'Masa başı iş, düzenli egzersiz yok' },
  { k: 'light', f: 1.375, l: 'Az hareketli', d: 'Haftada 1–3 gün egzersiz' },
  { k: 'mod', f: 1.55, l: 'Orta hareketli', d: 'Haftada 3–5 gün egzersiz' },
  { k: 'high', f: 1.725, l: 'Çok hareketli', d: 'Haftada 6–7 gün egzersiz' },
  { k: 'ath', f: 1.9, l: 'Sporcu', d: 'Günde iki antrenman veya ağır fiziksel iş' },
];
const GOALS = [
  { k: 'lose', l: 'Kilo vermek' },
  { k: 'maintain', l: 'Kilomu korumak' },
  { k: 'gain', l: 'Kas / kilo almak' },
];
const MEALS = [
  { k: 'b', l: 'Kahvaltı' }, { k: 'l', l: 'Öğle yemeği' }, { k: 'd', l: 'Akşam yemeği' }, { k: 's', l: 'Ara öğün' },
];
const mealLabel = (k) => (MEALS.find(m => m.k === k) || MEALS[3]).l;
function defaultMeal() {
  const h = new Date().getHours();
  return h < 11 ? 'b' : h < 15 ? 'l' : h < 17 ? 's' : h < 22 ? 'd' : 's';
}

const profile = () => Store.s.meta.profile || null;
const settings = () => ({
  id: 'settings', restDefault: 90, barWeight: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25], burnToBudget: false,
  activeProgramId: null, sound: true, aiTier: 'default', rpe: false,
  ...(Store.s.meta.settings || {}),
});
function saveSettings(patch) { putDoc('meta', { ...settings(), ...patch, id: 'settings' }); }

function latestWeight() {
  const list = Object.values(Store.s.body).filter(b => b.weight).sort((a, b) => b.date - a.date);
  if (list.length) return list[0].weight;
  return profile() ? profile().weightKg : null;
}
function ageOf(p) { return Math.max(14, new Date().getFullYear() - (p.birthYear || 1990)); }
function calcTargets(p, weight) {
  if (!p) return null;
  const w = weight || p.weightKg;
  const bmr = 10 * w + 6.25 * p.heightCm - 5 * ageOf(p) + (p.sex === 'f' ? -161 : 5);
  const act = ACTIVITY.find(a => a.k === p.activity) || ACTIVITY[2];
  const tdee = bmr * act.f;
  let delta = 0;
  if (p.goal === 'lose') delta = -(p.rate || 0.5) * 1100;
  if (p.goal === 'gain') delta = (p.rate || 0.25) * 1100;
  const floor = p.sex === 'f' ? 1200 : 1500;
  const auto = Math.max(floor, Math.round((tdee + delta) / 10) * 10);
  const kcal = p.kcalOverride || auto;
  const protein = Math.round((p.proteinPerKg || (p.goal === 'maintain' ? 1.6 : 2.0)) * w);
  const fat = Math.round(kcal * (p.fatPct || 0.27) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const water = p.waterMl || Math.round(w * 35 / 250) * 250;
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), delta: Math.round(delta), auto, kcal, protein, fat, carbs, water, weight: w };
}
const targets = () => calcTargets(profile(), latestWeight());

/* ---------- egzersizler & antrenman hesapları ---------- */
function allExercises() { return { ...EXERCISES, ...Store.s.exercises }; }
function getEx(id) {
  return Store.s.exercises[id] || EXERCISES[id] || { id, name: 'Silinmiş egzersiz', muscle: 'fullbody', equipment: 'other', type: 'wr', secondary: [] };
}
function e1rm(w, r) { if (!w || !r) return 0; if (r === 1) return w; return w * (1 + Math.min(r, 15) / 30); }
const isWork = (st) => st.done && st.kind !== 'w';
function setVolume(st) { return (st.w || 0) * (st.r || 0); }
function sessionsSorted() { return Object.values(Store.s.sessions).sort((a, b) => b.start - a.start); }
function sessionStats(s) {
  let sets = 0, volume = 0, reps = 0;
  for (const ex of s.exercises || []) for (const st of ex.sets || []) if (isWork(st)) { sets++; volume += setVolume(st); reps += st.r || 0; }
  const dur = s.end ? (s.end - s.start) / 1000 : (Date.now() - s.start) / 1000;
  return { sets, volume, reps, dur };
}
function sessionKcal(s, weight) {
  const w = weight || latestWeight() || 75;
  const dur = s.end ? (s.end - s.start) / 1000 : 0;
  let cardioSec = 0, kcal = 0;
  for (const ex of s.exercises || []) {
    const def = getEx(ex.exId);
    if (def.type === 't' || def.type === 'dt') {
      const sec = sum((ex.sets || []).filter(x => x.done), x => x.t || 0);
      cardioSec += sec;
      kcal += (def.met || 7) * w * sec / 3600;
    }
  }
  const rest = Math.max(0, dur - cardioSec);
  kcal += 5 * w * rest / 3600;
  return Math.round(kcal);
}
function exerciseHistory(exId, beforeTs = Infinity) {
  const out = [];
  for (const s of sessionsSorted()) {
    if (s.start >= beforeTs) continue;
    for (const ex of s.exercises || []) {
      if (ex.exId !== exId) continue;
      const sets = (ex.sets || []).filter(isWork);
      if (sets.length) out.push({ sid: s.id, date: s.start, name: s.name, sets });
    }
  }
  return out; // yeniden eskiye
}
function bestOf(sets) {
  let e = 0, w = 0, r = 0, vol = 0, t = 0, d = 0, best = null;
  for (const st of sets) {
    const x = e1rm(st.w, st.r);
    if (x > e) { e = x; best = st; }
    w = Math.max(w, st.w || 0); r = Math.max(r, st.r || 0); vol += setVolume(st);
    t = Math.max(t, st.t || 0); d = Math.max(d, st.d || 0);
  }
  return { e1rm: e, weight: w, reps: r, volume: vol, time: t, dist: d, best };
}
function exerciseRecords(exId) {
  const h = exerciseHistory(exId);
  const all = h.flatMap(x => x.sets.map(s => ({ ...s, date: x.date })));
  const b = bestOf(all);
  let bestVol = 0;
  for (const x of h) bestVol = Math.max(bestVol, sum(x.sets, setVolume));
  return { ...b, bestVol, sessions: h.length, history: h };
}
function lastSetsFor(exId, beforeTs) {
  const h = exerciseHistory(exId, beforeTs);
  return h.length ? h[0].sets : null;
}
function detectPRs(session) {
  const prs = [];
  for (const ex of session.exercises || []) {
    const def = getEx(ex.exId);
    const cur = bestOf((ex.sets || []).filter(isWork));
    const prev = exerciseHistory(ex.exId, session.start).flatMap(x => x.sets);
    if (!prev.length) continue; // ilk kayıt rekor sayılmaz
    const pb = bestOf(prev);
    if (def.type === 'wr' || def.type === 'bw') {
      if (cur.e1rm > pb.e1rm + 0.01 && cur.e1rm > 0) prs.push({ exId: ex.exId, kind: 'e1rm', value: round(cur.e1rm, 1) });
      if (cur.weight > pb.weight && cur.weight > 0) prs.push({ exId: ex.exId, kind: 'weight', value: cur.weight });
      if (def.type === 'bw' && !cur.weight && cur.reps > pb.reps) prs.push({ exId: ex.exId, kind: 'reps', value: cur.reps });
    } else if (def.type === 't' && cur.time > pb.time) prs.push({ exId: ex.exId, kind: 'time', value: cur.time });
    else if (def.type === 'dt' && cur.dist > pb.dist) prs.push({ exId: ex.exId, kind: 'dist', value: cur.dist });
  }
  return prs;
}
const PR_LABEL = { e1rm: 'Tahmini 1RM', weight: 'En ağır', reps: 'En çok tekrar', time: 'En uzun süre', dist: 'En uzun mesafe' };

function platesFor(target, bar, plates) {
  let per = (target - bar) / 2;
  if (per <= 0) return { per: 0, list: [], rest: 0 };
  const list = [];
  for (const p of [...plates].sort((a, b) => b - a)) {
    while (per >= p - 1e-9) { list.push(p); per = round(per - p, 3); }
  }
  return { per: (target - bar) / 2, list, rest: round(per * 2, 2) };
}
function parseRepTarget(t) {
  const m = String(t || '').match(/(\d+)(?:\s*[-–]\s*(\d+))?/);
  if (!m) return null;
  return { lo: +m[1], hi: m[2] ? +m[2] : +m[1] };
}

/* programlar */
function programsList() { return Object.values(Store.s.programs).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)); }
function nextProgramDay(prog) {
  if (!prog || !prog.days || !prog.days.length) return null;
  const today = isoDow();
  const byWd = prog.days.find(d => d.weekday === today);
  if (byWd) return { day: byWd, scheduled: true };
  if (prog.days.some(d => d.weekday)) {
    // haftalık plan: bugün dinlenme; sıradaki planlı gün
    for (let i = 1; i <= 7; i++) {
      const wd = ((today - 1 + i) % 7) + 1;
      const d = prog.days.find(x => x.weekday === wd);
      if (d) return { day: d, scheduled: false, restToday: true, wd };
    }
  }
  const last = sessionsSorted().find(s => s.programId === prog.id);
  if (!last) return { day: prog.days[0], scheduled: false };
  const i = prog.days.findIndex(d => d.id === last.dayId);
  return { day: prog.days[(i + 1) % prog.days.length] || prog.days[0], scheduled: false };
}
function templateToProgram(t) {
  return {
    id: uid('pg_'), name: t.name, description: t.description, level: t.level, source: 'template', createdAt: Date.now(),
    days: t.days.map(d => ({
      id: uid('d'), name: d.name, weekday: d.weekday || null,
      items: d.items.map(([exId, sets, reps, rest]) => ({ id: uid('i'), exId, sets, reps, rest: rest ?? 90, weight: null, note: '' }))
    }))
  };
}

/* aktif antrenman */
const activeWorkout = () => Store.s.meta.active || null;
let lastRestSent = null;
function saveActive(a, immediate) {
  putDoc('meta', { ...a, id: 'active' }, { debounce: immediate ? 0 : 900 });
  if (NATIVE && (a.restEnd || 0) !== lastRestSent) { lastRestSent = a.restEnd || 0; native({ type: 'rest', at: a.restEnd || 0 }); }
}
function blankSet(def, prev, target) {
  return { w: null, r: null, t: null, d: null, rpe: null, kind: 'n', done: false };
}
function makeExerciseEntry(exId, opts = {}) {
  const def = getEx(exId);
  const n = opts.sets || 3;
  return {
    key: uid('e'), exId, rest: opts.rest ?? (def.type === 'dt' || def.type === 't' ? 60 : settings().restDefault),
    target: opts.reps || '', note: opts.note || '', planWeight: opts.weight || null, warm: !!opts.warm,
    sets: Array.from({ length: n }, () => blankSet(def)),
  };
}
function startWorkout({ name, programId = null, dayId = null, items = [] } = {}) {
  if (activeWorkout()) { UI.set({ workoutOpen: true }); toast('Devam eden bir antrenman var.'); return; }
  const a = {
    id: 'active', sid: uid('ws_'), name: name || defaultWorkoutName(), programId, dayId, start: Date.now(), notes: '',
    exercises: items.map(it => makeExerciseEntry(it.exId, it)), restEnd: null, restTotal: 0,
  };
  saveActive(a, true);
  UI.set({ workoutOpen: true });
}
function defaultWorkoutName() {
  const h = new Date().getHours();
  return h < 12 ? 'Sabah antrenmanı' : h < 18 ? 'Öğleden sonra antrenmanı' : 'Akşam antrenmanı';
}
/* Isınma: şınav hedefi her gün 1 artar (son kaydedilen en iyi set + 1; ilk gün 5). Bugün zaten yapıldıysa aynı kalır. */
function warmupPushTarget() {
  const last = exerciseHistory('wu_pushup')[0];
  if (!last) return { target: 5, last: 0, sameDay: false };
  const best = Math.max(...last.sets.map(x => x.r || 0));
  const sameDay = dayKey(last.date) === dayKey();
  return { target: clamp(sameDay ? best : best + 1, 3, 100), last: best, sameDay };
}
function routineItems(list) {
  const push = warmupPushTarget().target;
  return list.map(([exId, sets, reps, rest]) => ({ exId, sets, reps: reps === 'AUTO' ? String(push) : reps, rest, warm: true }));
}
const warmupItems = () => routineItems(WARMUP_ITEMS);
const postureItems = () => routineItems(POSTURE_ITEMS);
const warmupMinutes = (list) => Math.max(1, Math.round(sum(list, ([exId, sets, reps, rest]) => {
  const m = String(reps).match(/(\d+)\s*sn/);
  return sets * ((m ? +m[1] : 40) + (rest || 0));
}) / 60));
function startProgramDay(prog, day, opts = {}) {
  const useWarm = opts.warmup !== undefined ? opts.warmup : (settings().warmup !== false && day.warmup !== false);
  const items = [...(useWarm ? warmupItems() : []), ...day.items.map(i => ({ ...i }))];
  startWorkout({ name: day.name, programId: prog.id, dayId: day.id, items });
}
/* serbest antrenman: seçilen bölgelerden süreye göre hareket listesi */
function buildQuickWorkout({ groups, equip = 'gym', minutes = 45 }) {
  const n = minutes <= 30 ? 4 : minutes <= 45 ? 6 : 8;
  const pools = (groups.length ? groups : ['full']).map(g => [...((QUICK_POOL[g] || {})[equip] || [])].filter(id => EXERCISES[id]));
  const out = [], used = new Set();
  for (let round = 0; out.length < n && round < 8; round++) {
    for (const pool of pools) {
      const id = pool.find(x => !used.has(x));
      if (!id || out.length >= n) continue;
      used.add(id);
      const t = EXERCISES[id].type, first = round === 0;
      out.push(t === 'dt' ? { exId: id, sets: 1, reps: Math.round(minutes / 3) + ' dk', rest: 0 }
        : t === 't' ? { exId: id, sets: 3, reps: '30 sn', rest: 45 }
          : t === 'bw' ? { exId: id, sets: 3, reps: '10-15', rest: 60 }
            : { exId: id, sets: first ? 4 : 3, reps: first ? '6-10' : '10-12', rest: first ? 120 : 75 });
    }
  }
  const order = (groups.length ? groups : ['full']);
  const gi = (id) => order.findIndex(g => ((QUICK_POOL[g] || {})[equip] || []).includes(id));
  return out.map((it, i) => ({ it, i })).sort((a, b) => gi(a.it.exId) - gi(b.it.exId) || a.i - b.i).map(x => x.it);
}
function startQuickWorkout(name, items, warm) {
  startWorkout({ name, items: [...(warm ? warmupItems() : []), ...items] });
}
function startWarmupOnly() { startWorkout({ name: 'Isınma', items: warmupItems() }); }
function startPostureOnly() { startWorkout({ name: 'Duruş düzeltme', items: postureItems() }); }
/* arka arkaya antrenman (ya da ısınma) yapılan gün sayısı; bugün henüz yapılmadıysa dünden sayılır */
function streakDays() {
  const days = new Set(Object.values(Store.s.sessions).map(x => dayKey(x.start)));
  let d = new Date(); let n = 0;
  if (!days.has(dayKey(d))) d = addDays(d, -1);
  while (days.has(dayKey(d))) { n++; d = addDays(d, -1); }
  return n;
}
function repeatSession(s) {
  startWorkout({
    name: s.name, programId: s.programId, dayId: s.dayId,
    items: s.exercises.map(ex => ({ exId: ex.exId, sets: Math.max(1, ex.sets.filter(isWork).length), reps: ex.target, rest: ex.rest }))
  });
}

/* ---------- beslenme ---------- */
const getDay = (k) => Store.s.fooddays[k] || { id: k, entries: [], water: 0 };
function nutr(per100, g) {
  const f = (g || 0) / 100;
  return { kcal: round(per100.kcal * f), p: round(per100.p * f, 1), c: round(per100.c * f, 1), f: round(per100.f * f, 1), fib: round((per100.fib || 0) * f, 1) };
}
function dayTotals(day) {
  const t = { kcal: 0, p: 0, c: 0, f: 0, fib: 0 };
  for (const e of day.entries || []) { t.kcal += e.kcal || 0; t.p += e.p || 0; t.c += e.c || 0; t.f += e.f || 0; t.fib += e.fib || 0; }
  return { kcal: Math.round(t.kcal), p: round(t.p, 1), c: round(t.c, 1), f: round(t.f, 1), fib: round(t.fib, 1) };
}
function makeEntry({ name, grams, per100, meal, src, foodId, kcal, p, c, f, fib, brand }) {
  const base = per100 ? nutr(per100, grams) : { kcal: Math.round(kcal || 0), p: round(p || 0, 1), c: round(c || 0, 1), f: round(f || 0, 1), fib: round(fib || 0, 1) };
  return { id: uid('fe'), meal: meal || defaultMeal(), name, brand: brand || '', grams: per100 ? round(grams, 1) : null, per100: per100 || null, src: src || 'db', foodId: foodId || null, t: Date.now(), ...base };
}
function addEntries(k, entries) {
  const d = getDay(k);
  putDoc('fooddays', { ...d, entries: [...(d.entries || []), ...entries] });
}
function updateEntry(k, entry) {
  const d = getDay(k);
  putDoc('fooddays', { ...d, entries: d.entries.map(e => e.id === entry.id ? entry : e) });
}
function removeEntry(k, id) {
  const d = getDay(k);
  putDoc('fooddays', { ...d, entries: d.entries.filter(e => e.id !== id) });
}
function addWater(k, ml) {
  const d = getDay(k);
  putDoc('fooddays', { ...d, water: Math.max(0, (d.water || 0) + ml) });
}
function burnedOn(k) {
  return sum(Object.values(Store.s.sessions).filter(s => dayKey(s.start) === k), s => s.kcal || sessionKcal(s));
}
function allFoodsIndex() {
  return [...Object.values(Store.s.foods).map(f => ({ ...f, custom: true })), ...FOODS];
}
function recentFoods(limit = 14) {
  const counts = new Map();
  const today = new Date();
  for (let i = 0; i < 45; i++) {
    const d = Store.s.fooddays[dayKey(addDays(today, -i))];
    if (!d) continue;
    for (const e of d.entries || []) {
      if (!e.per100) continue;
      const key = (e.foodId || '') + '|' + e.name;
      const c = counts.get(key) || { n: 0, last: 0, e };
      c.n++; if (e.t > c.last) { c.last = e.t; c.e = e; }
      counts.set(key, c);
    }
  }
  return [...counts.values()].sort((a, b) => b.n - a.n || b.last - a.last).slice(0, limit).map(x => ({
    id: x.e.foodId || ('r:' + x.e.name), name: x.e.name, brand: x.e.brand, per100: x.e.per100, lastGrams: x.e.grams, src: x.e.src, recent: true,
    portions: (findFood(x.e.foodId) || {}).portions || []
  }));
}
function findFood(id) {
  if (!id) return null;
  return Store.s.foods[id] || FOODS.find(f => f.id === id) || null;
}
function foodByBarcode(code) {
  return Object.values(Store.s.foods).find(f => f.barcode && f.barcode === code) || null;
}
function searchFoods(q, limit = 40) {
  if (!q.trim()) return [];
  return allFoodsIndex()
    .map(f => ({ f, s: matchScore(f.name + ' ' + (f.brand || ''), q) + (f.custom ? 5 : 0) }))
    .filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, limit).map(x => x.f);
}

/* ---------- vücut ---------- */
function bodyList() { return Object.values(Store.s.body).sort((a, b) => a.date - b.date); }
function movingAvg(points, win = 7) {
  return points.map((p, i) => {
    const from = p.x - (win - 1) * DAY_MS;
    const xs = points.slice(0, i + 1).filter(q => q.x >= from);
    return { x: p.x, y: sum(xs, q => q.y) / xs.length };
  });
}

/* ---------- görsel işleme & barkod ---------- */
async function normalizeImage(file, maxDim = 1600, q = 0.85) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('decode')); i.src = url; });
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    cv.getContext('2d').drawImage(img, 0, 0, w, h);
    const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', q));
    return { blob, url: URL.createObjectURL(blob), canvas: cv, w, h };
  } finally { URL.revokeObjectURL(url); }
}
async function decodeBarcode(canvas) {
  // 1) tarayıcının yerleşik dedektörü
  if ('BarcodeDetector' in window) {
    try {
      const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
      const r = await det.detect(canvas);
      if (r && r[0] && r[0].rawValue) return r[0].rawValue;
    } catch { /* devam */ }
  }
  // 2) ZXing
  if (window.ZXing) {
    const Z = window.ZXing;
    const hints = new Map();
    hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E, Z.BarcodeFormat.CODE_128]);
    hints.set(Z.DecodeHintType.TRY_HARDER, true);
    const reader = new Z.MultiFormatReader(); reader.setHints(hints);
    const tryCanvas = (cv) => {
      try {
        const src = new Z.HTMLCanvasElementLuminanceSource(cv);
        const res = reader.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(src)), hints);
        return res && res.getText();
      } catch { return null; }
    };
    let t = tryCanvas(canvas);
    if (t) return t;
    // küçültülmüş ve döndürülmüş denemeler
    for (const [scale, rot] of [[0.6, 0], [1, 90], [0.6, 90]]) {
      const w = canvas.width * scale, h = canvas.height * scale;
      const cv = document.createElement('canvas');
      cv.width = rot ? h : w; cv.height = rot ? w : h;
      const ctx = cv.getContext('2d');
      if (rot) { ctx.translate(cv.width / 2, cv.height / 2); ctx.rotate(Math.PI / 2); ctx.drawImage(canvas, -w / 2, -h / 2, w, h); }
      else ctx.drawImage(canvas, 0, 0, w, h);
      t = tryCanvas(cv);
      if (t) return t;
    }
  }
  return null;
}
/* uygulamaya gömülü barkod veritabanı (Open Food Facts, ODbL) — barkodun ilk 2 hanesine göre parçalı */
const BarcodeDB = {
  index: null, shards: {},
  async loadIndex() {
    if (this.index) return this.index;
    try { const r = await fetch('barcodes/index.json'); this.index = r.ok ? await r.json() : { shards: {} }; }
    catch { this.index = { shards: {} }; }
    return this.index;
  },
  async lookup(code) {
    const idx = await this.loadIndex();
    const key = code.slice(0, 2);
    if (!idx.shards || !idx.shards[key]) return null;
    if (!this.shards[key]) {
      try { const r = await fetch(`barcodes/${key}.json`); this.shards[key] = r.ok ? await r.json() : {}; }
      catch { this.shards[key] = {}; }
    }
    // EAN-13 ↔ UPC-A (başında 0) eşleşmesini de dene
    const e = this.shards[key][code] || (code.length === 12 ? (this.shards['0' + code[0]] || {})['0' + code] : null);
    if (!e) return null;
    const [name, brand, kcal, p, c, f, fib, serving] = e;
    return { name, brand, barcode: code, per100: { kcal, p, c, f, fib }, portions: serving ? [{ n: '1 porsiyon', g: serving }] : [], src: 'barcode' };
  },
};
async function lookupOpenFoodFacts(code) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 7000);
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_tr,brands,nutriments,serving_quantity,product_quantity`, { signal: ctl.signal });
    if (!r.ok) return null;
    const j = await r.json();
    if (!j || j.status !== 1 || !j.product) return null;
    const p = j.product, n = p.nutriments || {};
    let kcal = n['energy-kcal_100g'];
    if (kcal == null && n.energy_100g != null) kcal = n.energy_100g / 4.184;
    if (kcal == null) return null;
    return {
      name: p.product_name_tr || p.product_name || 'Ürün ' + code, brand: (p.brands || '').split(',')[0].trim(), barcode: code,
      per100: { kcal: round(kcal), p: round(n.proteins_100g || 0, 1), c: round(n.carbohydrates_100g || 0, 1), f: round(n.fat_100g || 0, 1), fib: round(n.fiber_100g || 0, 1), sugar: round(n.sugars_100g || 0, 1), salt: round(n.salt_100g || 0, 2) },
      portions: [p.serving_quantity ? { n: '1 porsiyon', g: +p.serving_quantity } : null, p.product_quantity ? { n: '1 paket', g: +p.product_quantity } : null].filter(Boolean),
      src: 'barcode',
    };
  } catch { return null; } finally { clearTimeout(timer); }
}

/* ---------- yapay zekâ ---------- */
const AI = {
  sample: null, limits: null, ready: false,
  async init() {
    if (HAS_CLAUDE) {
      try {
        this.sample = await window.claude.use('sample');
        if (this.sample) this.limits = await this.sample.limits().catch(() => null);
      } catch { this.sample = null; }
    }
    this.ready = true; Store.emit();
  },
  apiKey() {
    if (NATIVE) return NATIVE_BOOT.apiKey || '';
    try { return localStorage.getItem('forma:apikey') || ''; } catch { return ''; }
  },
  setApiKey(k) {
    k = (k || '').trim();
    if (NATIVE) { NATIVE_BOOT.apiKey = k; native({ type: 'apikey', value: k }); Store.emit(); return; }
    try { if (k) localStorage.setItem('forma:apikey', k); else localStorage.removeItem('forma:apikey'); } catch { }
    Store.emit();
  },
  via() { return this.sample ? 'claude' : this.apiKey() ? 'api' : null; },
  available() { return !!this.via(); },
  images() { return this.sample ? !!(this.limits && this.limits.images) : !!this.apiKey(); },
  tier() { return settings().aiTier || 'default'; },
  async json(prompt, { images = [], signal, tier } = {}) {
    tier = tier || this.tier();
    if (this.sample) {
      const opts = { modelTier: tier };
      if (images.length) opts.images = images;
      if (signal) opts.signal = signal;
      return await this.sample.json(prompt, opts);
    }
    const text = await aiCall(prompt, images, tier, signal);
    const v = extractJSON(text);
    if (v === undefined) throw { code: 'invalid_json', message: 'parse', text };
    return v;
  },
  async text(prompt, { signal, onText, tier } = {}) {
    tier = tier || this.tier();
    if (this.sample) return (await this.sample(prompt, { modelTier: tier, signal, onText, cache: false })).text;
    const t = await aiCall(prompt, [], tier, signal);
    onText && onText({ text: t, delta: t });
    return t;
  },
};
const API_MODELS = { quick: 'claude-haiku-5-5', default: 'claude-sonnet-5-5', complex: 'claude-opus-5-5' };
function blobToBase64(b) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(b); });
}
/* Yapay zekâ sağlayıcıları: Anthropic (Messages API) veya Abacus.AI RouteLLM (OpenAI uyumlu).
   iPhone uygulamasında istekler Swift üzerinden gider (CORS sorunu olmaz). */
const ABACUS_URL = 'https://routellm.abacus.ai/v1';
const AI_PROVIDERS = [{ k: 'abacus', l: 'Abacus.AI' }, { k: 'anthropic', l: 'Anthropic' }];
const aiProvider = () => settings().aiProvider || (NATIVE ? 'abacus' : 'anthropic');
const nativeHttpPending = new Map();
window.__formaHttp = (id, status, text) => {
  const done = nativeHttpPending.get(id);
  if (done) { nativeHttpPending.delete(id); done({ status, text }); }
};
function httpRequest(url, headers, body, signal) {
  const method = body == null ? 'GET' : 'POST';
  if (NATIVE) {
    return new Promise((resolve, reject) => {
      const id = uid('h');
      nativeHttpPending.set(id, resolve);
      if (signal) signal.addEventListener('abort', () => { if (nativeHttpPending.delete(id)) reject({ code: 'cancelled' }); });
      native({ type: 'http', id, url, method, headers, body: body == null ? null : JSON.stringify(body) });
    });
  }
  return fetch(url, { method, headers, body: body == null ? undefined : JSON.stringify(body), signal })
    .then(async r => ({ status: r.status, text: await r.text() }));
}
function aiModelFor(tier) {
  const custom = (settings().aiModel || '').trim();
  return custom || API_MODELS[tier] || API_MODELS.default;
}
async function aiCall(prompt, images, tier, signal) {
  const key = AI.apiKey();
  if (!key) throw { code: 'no_ai' };
  const provider = aiProvider();
  const imgs = [];
  for (const im of images) imgs.push({ type: im.type || 'image/jpeg', data: await blobToBase64(im) });
  let res;
  try {
    if (provider === 'abacus') {
      const content = [{ type: 'text', text: prompt }, ...imgs.map(i => ({ type: 'image_url', image_url: { url: `data:${i.type};base64,${i.data}` } }))];
      res = await httpRequest(ABACUS_URL + '/chat/completions',
        { 'content-type': 'application/json', authorization: 'Bearer ' + key },
        { model: aiModelFor(tier), max_tokens: 4000, messages: [{ role: 'user', content }] }, signal);
    } else {
      const content = [...imgs.map(i => ({ type: 'image', source: { type: 'base64', media_type: i.type, data: i.data } })), { type: 'text', text: prompt }];
      res = await httpRequest('https://api.anthropic.com/v1/messages',
        { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        { model: aiModelFor(tier), max_tokens: 4000, messages: [{ role: 'user', content }] }, signal);
    }
  } catch (e) { throw { code: e && (e.code === 'cancelled' || e.name === 'AbortError') ? 'cancelled' : 'upstream_error' }; }
  let j = null;
  try { j = JSON.parse(res.text); } catch { }
  const detail = j && j.error ? String(j.error.message || j.error.type || j.error).slice(0, 200) : '';
  if (res.status === 0) throw { code: 'upstream_error', detail: 'İnternet bağlantısı yok' };
  if (res.status === 401 || res.status === 403) throw { code: 'bad_key', detail };
  if (res.status === 429) throw { code: 'rate_limited', detail };
  if (res.status < 200 || res.status >= 300 || !j) throw { code: 'upstream_error', detail: detail || 'HTTP ' + res.status };
  if (provider === 'abacus') {
    const c = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    return Array.isArray(c) ? c.map(x => x.text || '').join('\n') : String(c || '');
  }
  return (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n');
}
async function abacusModels() {
  const res = await httpRequest(ABACUS_URL + '/models', {}, null);
  const j = JSON.parse(res.text);
  return (j.data || []).map(m => m.id).filter(Boolean);
}
function extractJSON(text) {
  if (!text) return undefined;
  try { return JSON.parse(text); } catch { }
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) { try { return JSON.parse(fence[1]); } catch { } }
  const a = text.search(/[\[{]/), b = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  if (a >= 0 && b > a) { try { return JSON.parse(text.slice(a, b + 1)); } catch { } }
  return undefined;
}
function aiError(e) {
  switch (e && e.code) {
    case 'cancelled': return null;
    case 'not_granted': return 'Claude erişimine izin verilmedi. Sayfanın İzinler menüsünden açabilirsiniz.';
    case 'sampling_disabled': return 'Claude bu hesapta kullanılamıyor.';
    case 'rate_limited': return 'Çok sık istek gönderildi ya da kullanım sınırına ulaşıldı. Biraz sonra tekrar deneyin.' + (e.detail ? ' (' + e.detail + ')' : '');
    case 'image_rejected': return 'Bu fotoğraf okunamadı. Başka bir fotoğraf deneyin.';
    case 'images_unavailable': return 'Bu görünümde fotoğraf analizi kullanılamıyor.';
    case 'invalid_json': return 'Yanıt anlaşılamadı. Tekrar deneyin.';
    case 'refused': return 'Bu istek yanıtlanmadı. Farklı bir fotoğraf ya da açıklama deneyin.';
    case 'session_expired': return 'Oturum süresi doldu. Yeniden giriş yapın.';
    case 'no_ai': return 'Yapay zekâ için Profil › Yapay zekâ bölümüne Abacus.AI veya Anthropic API anahtarınızı girin.';
    case 'bad_key': return 'API anahtarı geçersiz ya da yetkisiz. Profil › Yapay zekâ bölümünden kontrol edin.' + (e.detail ? ' (' + e.detail + ')' : '');
    default: return 'Bağlantı sorunu oluştu. Tekrar deneyin.' + (e && e.detail ? ' (' + e.detail + ')' : '');
  }
}

const FOOD_JSON_SPEC = `{"items":[{"name":"Türkçe kısa ad","grams":150,"per100":{"kcal":0,"p":0,"c":0,"f":0,"fib":0},"confidence":0.8,"note":"pişirme yöntemi, sos vb. kısa not"}],"summary":"tek cümlelik özet"}`;
function promptFoodPhoto(hint) {
  return `Sen deneyimli bir diyetisyensin. Fotoğraftaki her yiyecek ve içeceği ayrı ayrı belirle ve yenilen miktarı gram cinsinden tahmin et.
Ölçek için tabak (yaklaşık 26 cm), çatal, kaşık, bardak, el veya ambalaj gibi referans nesneleri kullan. Türk ve dünya mutfağı yemeklerini doğru adlandır.
Görünen yağ, sos, tereyağı veya şekeri ayrı kalem olarak ekle. Tabakta birden fazla porsiyon varsa toplam miktarı yaz.
${hint ? 'Kullanıcının notu: ' + hint + '\n' : ''}Besin değerlerini (per100) 100 gram için ver: kcal, p (protein g), c (karbonhidrat g), f (yağ g), fib (lif g).
confidence 0 ile 1 arasında olsun. Fotoğrafta yiyecek yoksa items boş dizi olsun.
Yalnızca şu biçimde JSON döndür:
${FOOD_JSON_SPEC}`;
}
function promptFoodText(text) {
  return `Sen deneyimli bir diyetisyensin. Kullanıcı yediklerini şöyle anlattı:
"""${text.slice(0, 2000)}"""
Her kalemi ayrı yaz. Adet, dilim, kaşık, kase, bardak gibi ölçüleri tipik gramajlara çevir (ör. 1 yumurta 50 g, 1 dilim ekmek 30 g, 1 yemek kaşığı zeytinyağı 14 g).
Besin değerlerini (per100) 100 gram için ver: kcal, p, c, f, fib. Miktar belirtilmemişse tipik bir porsiyon varsay ve note alanına yaz.
Yalnızca şu biçimde JSON döndür:
${FOOD_JSON_SPEC}`;
}
function promptLabel(code) {
  return `Bu fotoğraf bir gıda ambalajı veya besin değerleri etiketi. Ürün adını, markayı, görünüyorsa barkod numarasını ve 100 g (ya da 100 ml) başına besin değerlerini oku.
Etikette yalnızca porsiyon başına değer varsa 100 g'a çevir. Etiket okunamıyorsa ürünü tanıyıp tipik değerleri tahmin et ve estimated alanını true yap.
${code ? 'Barkod: ' + code + '\n' : ''}Yalnızca şu biçimde JSON döndür:
{"name":"","brand":"","barcode":"","per100":{"kcal":0,"p":0,"c":0,"f":0,"fib":0,"sugar":0,"salt":0},"servingGrams":null,"packageGrams":null,"estimated":false}`;
}
function sanitizeFoodItems(v) {
  const items = Array.isArray(v) ? v : (v && Array.isArray(v.items) ? v.items : []);
  return items.map(it => {
    const p = it.per100 || {};
    return {
      key: uid('ai'), name: String(it.name || 'Yiyecek').slice(0, 80), grams: clamp(num(it.grams) || 100, 1, 3000),
      per100: { kcal: clamp(num(p.kcal) || 0, 0, 950), p: clamp(num(p.p ?? p.protein) || 0, 0, 100), c: clamp(num(p.c ?? p.carbs) || 0, 0, 100), f: clamp(num(p.f ?? p.fat) || 0, 0, 100), fib: clamp(num(p.fib ?? p.fiber) || 0, 0, 100) },
      confidence: num(it.confidence), note: it.note ? String(it.note).slice(0, 160) : '', on: true,
    };
  });
}
