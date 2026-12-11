/* Forma — Bugün, İlerleme, Profil, kurulum ve uygulama kabuğu */

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'İyi geceler' : h < 12 ? 'Günaydın' : h < 18 ? 'İyi günler' : h < 23 ? 'İyi akşamlar' : 'İyi geceler';
}

/* ---------- Bugün ---------- */
function TodayScreen() {
  const s = useStore();
  const p = profile();
  const k = dayKey();
  const day = getDay(k);
  const tot = dayTotals(day);
  const tg = targets();
  const st = settings();
  const burn = burnedOn(k);
  const budget = tg.kcal + (st.burnToBudget ? burn : 0);
  const left = budget - tot.kcal;
  const active = activeWorkout();
  const ap = st.activeProgramId && s.programs[st.activeProgramId];
  const next = ap ? nextProgramDay(ap) : null;
  const sessions = sessionsSorted();
  const last = sessions[0];
  const wk0 = startOfWeek().getTime();
  const weekCount = sessions.filter(x => x.start >= wk0).length;
  const openAdd = (tab) => openSheet(AddFoodSheet, { dayK: k, tab }, { full: true });
  const weights = bodyList().filter(b => b.weight).map(b => ({ x: b.date, y: b.weight }));
  return html`<div className="screen">
    <${Header} title="Bugün" eyebrow=${`${greeting()}${p.name ? ', ' + p.name : ''} · ${fmtDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })}`} right=${html`<${SyncBadge} />`} />
    <div className="pad stack">
      ${s.notice ? html`<div className="notice warn"><${Icon} n="info" s=${18} /> ${s.notice}</div>` : null}
      ${active ? html`<button className="live-card" onClick=${() => UI.set({ workoutOpen: true })}>
        <span className="live-dot" aria-hidden="true"></span>
        <span className="grow"><span className="live-title">${active.name}</span><span className="live-sub">Devam eden antrenman · dokun ve devam et</span></span><${Icon} n="right" />
      </button>` : html`<div className="hero">
        <div className="hero-eyebrow">${ap ? 'Bugünün antrenmanı · ' + ap.name : 'Bugün'}</div>
        <div className="hero-title">${next ? (next.restToday ? 'Dinlenme günü' : next.day.name) : (weekCount ? weekCount + '. antrenman bu hafta' : 'Antrenmana başla')}</div>
        <div className="hero-sub">${next ? (next.restToday ? 'Sıradaki: ' + next.day.name + ' · ' + WD_LONG[next.wd] + '. İstersen hafif ısınma ya da duruş çalışması yap.' : next.day.items.slice(0, 3).map(i => getEx(i.exId).name).join(' · ') + (next.day.items.length > 3 ? ' +' + (next.day.items.length - 3) : '')) : 'Program seçmediysen serbest antrenman kur: bölgeyi seç, hareketler hazırlansın. Isınma otomatik eklenir.'}</div>
        <div className="hero-chips">
          ${next && !next.restToday ? html`<span className="hero-chip">${next.day.items.length} egzersiz</span>` : null}
          ${settings().warmup !== false ? html`<span className="hero-chip">+ ısınma ~${warmupMinutes(WARMUP_ITEMS)} dk</span><span className="hero-chip">şınav hedefi ${warmupPushTarget().target}</span>` : null}
        </div>
        <div className="btn-row">
          <button className="btn ghost sm" onClick=${startWarmupOnly}><${Icon} n="bolt" s=${16} /> Sadece ısınma</button>
          <button className="btn ghost sm" onClick=${startPostureOnly}>Duruş</button>
        </div>
      </div>`}
      ${streakDays() ? html`<div className="streak"><${Icon} n="flame" s=${24} w=${2.2} /> ${streakDays()} gün <span>üst üste antrenman</span></div>` : null}
      <${StarterSteps} />
      <${PantryReminder} />
      <div className="quick4">
        <button className="qa" onClick=${() => openAdd('photo')}><${Icon} n="camera" /><span>Fotoğrafla</span></button>
        <button className="qa" onClick=${() => openAdd('barcode')}><${Icon} n="barcode" /><span>Barkod</span></button>
        <button className="qa" onClick=${() => openAdd('search')}><${Icon} n="search" /><span>Ara</span></button>
        <button className="qa" onClick=${() => openSheet(BodyLogSheet, {})}><${Icon} n="scale" /><span>Kilo gir</span></button>
      </div>

      <button className="card budget-hero tap" onClick=${() => setTab('food')} aria-label="Beslenme günlüğünü aç">
        <${Ring} value=${tot.kcal} max=${budget} over=${left < 0} size=${156} stroke=${13}>
          <span className="ring-num">${fmt(Math.abs(left))}</span>
          <span className="ring-lab">${left >= 0 ? 'kcal kaldı' : 'kcal fazla'}</span>
        </${Ring}>
        <div className="budget-side">
          <div className="kv"><span>Hedef</span><b className="mono">${fmt(tg.kcal)}</b></div>
          <div className="kv"><span>Yenen</span><b className="mono">${fmt(tot.kcal)}</b></div>
          <div className="kv"><span>Yakılan${st.burnToBudget ? ' (eklendi)' : ''}</span><b className="mono">${fmt(burn)}</b></div>
          <div className="mini-macros">
            <${MiniMacro} l="P" v=${tot.p} t=${tg.protein} c="protein" />
            <${MiniMacro} l="K" v=${tot.c} t=${tg.carbs} c="carbs" />
            <${MiniMacro} l="Y" v=${tot.f} t=${tg.fat} c="fat" />
          </div>
        </div>
      </button>
      <${WeekStrip} />

      ${last ? html`<div><div className="label-sm">Son antrenman</div><${SessionCard} s=${last} /></div>` : null}

      <div className="grid2">
        <button className="card tap mini" onClick=${() => { setTab('progress'); }}>
          <div className="label-sm">Kilo</div>
          <div className="mini-num">${fmt(latestWeight(), 1)}<span className="unit">kg</span></div>
          <div className="muted small">${weightDelta(30)}</div>
        </button>
        <button className="card tap mini" onClick=${() => { setTab('workout'); }}>
          <div className="label-sm">Bu hafta</div>
          <div className="mini-num">${weekCount}<span className="unit">antr.</span></div>
          <div className="muted small">${fmt(sum(sessions.filter(x => x.start >= wk0), x => x.volume || sessionStats(x).volume))} kg hacim</div>
        </button>
      </div>
      <${WaterCard} dayK=${k} />
    </div>
    ${!active ? html`<button className="ctabar" onClick=${() => (next && !next.restToday ? startProgramDay(ap, next.day) : openSheet(QuickWorkoutSheet, {}, { full: true }))}>
      <span className="grow">${next && !next.restToday ? 'Başlat: ' + next.day.name : 'Antrenmana başla'}<span>${settings().warmup !== false ? 'Isınma dahil · şınav hedefi ' + warmupPushTarget().target : 'Bölge seç, hareketler hazırlansın'}</span></span>
      <span className="ctabar-go"><${Icon} n="play" s=${18} /></span>
    </button>` : null}
  </div>`;
}
/* yeni kullanıcı: 3 adımlı başlangıç */
function StarterSteps() {
  const s = useStore();
  const hasProg = Object.keys(s.programs).length > 0;
  const hasSession = Object.keys(s.sessions).length > 0;
  const hasFood = Object.values(s.fooddays).some(d => (d.entries || []).length);
  if (hasProg && hasSession && hasFood) return null;
  const steps = [
    { done: hasProg, t: 'Bir program seç', d: 'Hazır şablon ya da Claude ile', go: () => openSheet(TemplatesSheet, {}, { full: true }) },
    { done: hasSession, t: 'İlk antrenmanını yap', d: 'Isınma otomatik eklenir', go: () => setTab('workout') },
    { done: hasFood, t: 'İlk öğününü ekle', d: 'Fotoğraf, barkod ya da arama', go: () => openSheet(AddFoodSheet, { dayK: dayKey() }, { full: true }) },
  ];
  return html`<div className="card">
    <div className="card-eyebrow">Başlangıç · ${steps.filter(x => x.done).length}/3</div>
    <div className="steps">${steps.map((x, i) => html`<button key=${i} className=${'step' + (x.done ? ' done' : '')} onClick=${x.go} disabled=${x.done}>
      <span className="step-n">${x.done ? html`<${Icon} n="check" s=${16} w=${2.6} />` : i + 1}</span>
      <span className="row-main"><span className="row-title">${x.t}</span><span className="row-sub">${x.d}</span></span>
      ${x.done ? null : html`<${Icon} n="right" s=${18} />`}
    </button>`)}</div>
  </div>`;
}
function MiniMacro({ l, v, t, c }) {
  return html`<div className="mm"><span className="mm-l"><span className="sw" style=${{ background: `var(--${c})` }}></span>${l}</span><span className="track sm"><span className="fill" style=${{ width: clamp(v / Math.max(1, t), 0, 1) * 100 + '%', background: `var(--${c})` }}></span></span><span className="mm-v mono">${fmt(v)}/${fmt(t)}</span></div>`;
}
function weightDelta(days) {
  const list = bodyList().filter(b => b.weight);
  if (list.length < 2) return 'Ölçüm ekledikçe değişim görünür';
  const lastW = list[list.length - 1];
  const from = lastW.date - days * DAY_MS;
  const base = list.find(b => b.date >= from) || list[0];
  if (base === lastW) return 'Son ' + days + ' günde tek ölçüm';
  const d = round(lastW.weight - base.weight, 1);
  return `${d > 0 ? '+' : ''}${fmt(d, 1)} kg · ${Math.max(1, Math.round((lastW.date - base.date) / DAY_MS))} gün`;
}
function WeekStrip() {
  useStore();
  const ws = startOfWeek();
  const tg = targets();
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const today = dayKey();
  return html`<${Fragment}><div className="week" role="list" aria-label="Bu hafta">
    ${days.map(d => {
      const k = dayKey(d), kcal = dayTotals(getDay(k)).kcal;
      const trained = Object.values(Store.s.sessions).some(s => dayKey(s.start) === k);
      const ratio = tg && kcal ? kcal / tg.kcal : 0;
      const tone = !kcal ? '' : ratio > 1.1 ? 'over' : ratio >= 0.85 ? 'on' : 'under';
      return html`<div role="listitem" key=${k} className=${'wd' + (k === today ? ' today' : '') + (k > today ? ' future' : '')}>
        <span className="wd-l">${WD_SHORT[isoDow(d)]}</span>
        <span className="wd-n mono">${d.getDate()}</span>
        <span className=${'wd-dot' + (trained ? ' on' : '')} title=${trained ? 'Antrenman yapıldı' : ''}></span>
        <span className=${'wd-bar ' + tone} title=${kcal ? fmt(kcal) + ' kcal' : ''}></span>
      </div>`;
    })}
  </div>
  <div className="week-legend" aria-hidden="true"><span><i className="dot"></i>antrenman</span><span><i style=${{ background: 'var(--good)' }}></i>kalori hedefte</span><span><i style=${{ background: 'var(--bad)' }}></i>aşıldı</span><span><i style=${{ background: 'var(--muted)' }}></i>altında</span></div><//>`;
}
function SyncBadge() {
  const s = useStore();
  if (s.mode === 'device') return html`<span className="sync" title="Veriler bu iPhone'da saklanıyor"><${Icon} n="check" s=${14} /> iPhone'da</span>`;
  if (s.mode !== 'cloud') return html`<span className="sync local" title="Veriler bu cihazda saklanıyor"><${Icon} n="info" s=${14} /> Cihazda</span>`;
  const t = s.sync === 'saving' ? 'Kaydediliyor' : s.sync === 'error' ? 'Kaydedilemedi' : 'Kaydedildi';
  return html`<span className=${'sync ' + s.sync} title=${t}><${Icon} n="cloud" s=${14} /> ${t}</span>`;
}

/* ---------- vücut ölçümü ---------- */
const MEASURES = [
  { k: 'weight', l: 'Kilo', u: 'kg' }, { k: 'bf', l: 'Yağ oranı', u: '%' }, { k: 'waist', l: 'Bel', u: 'cm' }, { k: 'chest', l: 'Göğüs', u: 'cm' },
  { k: 'arm', l: 'Kol', u: 'cm' }, { k: 'thigh', l: 'Bacak', u: 'cm' }, { k: 'hip', l: 'Kalça', u: 'cm' }, { k: 'neck', l: 'Boyun', u: 'cm' },
];
function BodyLogSheet({ entry, close, dismiss }) {
  const [f, setF] = useState(() => entry ? { ...entry } : { weight: latestWeight() });
  const [date, setDate] = useState(() => dayKey(entry ? entry.date : new Date()));
  const save = () => {
    if (!MEASURES.some(m => f[m.k])) { toast('En az bir ölçüm girin', 'bad'); return; }
    const d = parseDay(date); const now = new Date();
    d.setHours(now.getHours(), now.getMinutes());
    const doc = { id: entry ? entry.id : uid('bm_'), date: entry && dayKey(entry.date) === date ? entry.date : d.getTime(), note: f.note || '' };
    for (const m of MEASURES) if (f[m.k] != null) doc[m.k] = f[m.k];
    putDoc('body', doc); toast('Ölçüm kaydedildi'); close();
  };
  const del = () => { delDoc('body', entry.id); toast('Ölçüm silindi'); close(); };
  return html`<div className="sheet-col">
    <${SheetHead} title=${entry ? 'Ölçümü düzenle' : 'Vücut ölçümü'} onClose=${dismiss} />
    <div className="sheet-body stack">
      <${Field} label="Tarih" id="bl-d"><input id="bl-d" type="date" className="inp" value=${date} max=${dayKey()} onChange=${e => setDate(e.target.value)} /><//>
      <${Field} label="Kilo (kg)" id="bl-w"><${Stepper} id="bl-w" value=${f.weight} step=${0.1} min=${20} max=${350} unit="kg" onChange=${v => setF({ ...f, weight: v })} /><//>
      <div className="grid2">${MEASURES.slice(1).map(m => html`<${Field} key=${m.k} label=${`${m.l} (${m.u})`} id=${'bl-' + m.k}><${NumInput} id=${'bl-' + m.k} className="inp" value=${f[m.k]} onChange=${v => setF({ ...f, [m.k]: v })} /><//>`)}</div>
      <${Field} label="Not" id="bl-n"><input id="bl-n" className="inp" value=${f.note || ''} placeholder="Örn. sabah aç karnına" onChange=${e => setF({ ...f, note: e.target.value })} /><//>
      <p className="muted small">Tutarlı sonuç için sabah, tuvaletten sonra ve kahvaltıdan önce tartılın.</p>
    </div>
    <div className="sheet-foot"><div className="btn-row">
      ${entry ? html`<button className="btn ghost danger-text" onClick=${del}>Sil</button>` : null}
      <button className="btn primary grow lg" onClick=${save}>Kaydet</button>
    </div></div>
  </div>`;
}

/* ---------- İlerleme ---------- */
function ProgressScreen() {
  const [pane, setPane] = useState(() => { try { return sessionStorage.getItem('forma:ppane') || 'body'; } catch { return 'body'; } });
  const pick = (k) => { setPane(k); try { sessionStorage.setItem('forma:ppane', k); } catch { } };
  return html`<div className="screen">
    <${Header} title="İlerleme" eyebrow="Vücut, kuvvet ve beslenme eğilimleri" />
    <div className="pad"><${Segmented} value=${pane} onChange=${pick} options=${[{ k: 'body', l: 'Vücut' }, { k: 'training', l: 'Antrenman' }, { k: 'nutrition', l: 'Beslenme' }]} /></div>
    ${pane === 'body' ? html`<${BodyPane} />` : pane === 'training' ? html`<${TrainingPane} />` : html`<${NutritionPane} />`}
  </div>`;
}
function BodyPane() {
  useStore();
  const p = profile();
  const [range, setRange] = useState(90);
  const list = bodyList();
  const from = Date.now() - range * DAY_MS;
  const pts = list.filter(b => b.weight && (range === 0 || b.date >= from)).map(b => ({ x: b.date, y: b.weight }));
  const w = latestWeight();
  const bmi = w && p.heightCm ? w / ((p.heightCm / 100) ** 2) : null;
  const bmiLab = !bmi ? '' : bmi < 18.5 ? 'Zayıf' : bmi < 25 ? 'Normal' : bmi < 30 ? 'Fazla kilolu' : 'Obez';
  const latest = {}, first = {};
  for (const b of list) for (const m of MEASURES) if (b[m.k] != null) { if (first[m.k] == null) first[m.k] = b[m.k]; latest[m.k] = b[m.k]; }
  return html`<div className="pad stack">
    <div className="stats3">
      <${Stat} label="Güncel" value=${fmt(w, 1)} unit=" kg" sub=${weightDelta(30)} />
      <${Stat} label="Hedef" value=${p.goalWeight ? fmt(p.goalWeight, 1) : '–'} unit=${p.goalWeight ? ' kg' : ''} sub=${p.goalWeight && w ? `${fmt(Math.abs(w - p.goalWeight), 1)} kg kaldı` : 'Profilden ayarlayın'} />
      <${Stat} label="VKİ" value=${bmi ? fmt(bmi, 1) : '–'} sub=${bmiLab} />
    </div>
    <div className="card">
      <div className="row-between"><div className="card-title sm">Kilo</div><${Segmented} small value=${range} onChange=${setRange} options=${[{ k: 30, l: '30 g' }, { k: 90, l: '90 g' }, { k: 365, l: '1 yıl' }, { k: 0, l: 'Tümü' }]} /></div>
      <${LineChart} points=${pts} smooth=${pts.length > 4} goal=${p.goalWeight || null} unit="kg" fmtY=${(v) => fmt(v, 1)} emptyText="Kilo ölçümü ekledikçe grafik oluşur" />
      ${pts.length > 4 ? html`<div className="muted small">Çizgi 7 günlük ortalamayı, noktalar tek tek ölçümleri gösterir.</div>` : null}
    </div>
    <button className="btn primary block" onClick=${() => openSheet(BodyLogSheet, {})}><${Icon} n="plus" s=${16} /> Ölçüm ekle</button>
    ${Object.keys(latest).length > 1 ? html`<div className="card">
      <div className="card-title sm">Ölçüler</div>
      <table className="mtable"><thead><tr><th>Ölçü</th><th>İlk</th><th>Son</th><th>Fark</th></tr></thead><tbody>
        ${MEASURES.filter(m => latest[m.k] != null).map(m => { const d = round(latest[m.k] - first[m.k], 1); return html`<tr key=${m.k}><td>${m.l}</td><td className="mono">${fmt(first[m.k], 1)}</td><td className="mono">${fmt(latest[m.k], 1)} ${m.u}</td><td className="mono">${d > 0 ? '+' : ''}${fmt(d, 1)}</td></tr>`; })}
      </tbody></table>
    </div>` : null}
    <${Section} title="Geçmiş ölçümler">
      ${list.length ? html`<div className="list">${list.slice().reverse().slice(0, 40).map(b => html`<${Row} key=${b.id} title=${fmtDate(b.date, { day: 'numeric', month: 'long', year: 'numeric' })}
        sub=${MEASURES.filter(m => b[m.k] != null).map(m => `${m.l} ${fmt(b[m.k], 1)}${m.u === '%' ? '%' : ' ' + m.u}`).join(' · ')} onClick=${() => openSheet(BodyLogSheet, { entry: b })} />`)}</div>` : html`<div className="muted">Henüz ölçüm yok.</div>`}
    <//>
  </div>`;
}
function TrainingPane() {
  useStore();
  const sessions = sessionsSorted();
  if (!sessions.length) return html`<div className="pad"><${Empty} icon="chart" title="Henüz antrenman yok" body="İlk antrenmanınızı kaydedin; haftalık sıklık, hacim, kas dağılımı ve rekorlar burada görünür." action=${html`<button className="btn primary" onClick=${() => openSheet(QuickWorkoutSheet, {}, { full: true })}>Antrenman kur</button>`} /></div>`;
  const W = 12, ws0 = addDays(startOfWeek(), -(W - 1) * 7);
  const weeks = Array.from({ length: W }, (_, i) => {
    const a = addDays(ws0, i * 7).getTime(), b = addDays(ws0, i * 7 + 7).getTime();
    const ss = sessions.filter(s => s.start >= a && s.start < b);
    return { a, n: ss.length, vol: sum(ss, s => s.volume || sessionStats(s).volume) };
  });
  const perDay = {};
  for (const s of sessions) { const k = dayKey(s.start); perDay[k] = (perDay[k] || 0) + (s.sets || sessionStats(s).sets); }
  const since = Date.now() - 30 * DAY_MS;
  const musc = {};
  for (const s of sessions) if (s.start >= since) for (const ex of s.exercises) {
    const def = getEx(ex.exId); const n = ex.sets.filter(isWork).length;
    if (def.muscle && def.muscle !== 'cardio') musc[def.muscle] = (musc[def.muscle] || 0) + n;
    for (const m of def.secondary || []) if (MUSCLES[m] && m !== 'fullbody') musc[m] = (musc[m] || 0) + n * 0.5;
  }
  const muscRows = Object.entries(musc).map(([k, v]) => ({ label: MUSCLES[k], value: round(v, 1) })).sort((a, b) => b.value - a.value);
  // rekorlar
  const exIds = [...new Set(sessions.flatMap(s => s.exercises.map(e => e.exId)))];
  const recs = exIds.map(id => ({ id, def: getEx(id), r: exerciseRecords(id) })).filter(x => x.def.type === 'wr' && x.r.e1rm).sort((a, b) => b.r.sessions - a.r.sessions || b.r.e1rm - a.r.e1rm).slice(0, 10);
  const thisWeek = weeks[W - 1], avg4 = sum(weeks.slice(W - 5, W - 1), w => w.n) / 4;
  let streak = 0; for (let i = W - 1; i >= 0; i--) { if (weeks[i].n) streak++; else if (i !== W - 1) break; }
  return html`<div className="pad stack">
    <div className="stats3">
      <${Stat} label="Bu hafta" value=${thisWeek.n} unit=" antr." sub=${`4 hf. ort. ${fmt(avg4, 1)}`} />
      <${Stat} label="Seri" value=${streak} unit=" hafta" sub="Antrenmanlı haftalar" />
      <${Stat} label="Toplam" value=${sessions.length} sub=${'İlk: ' + fmtDateShort(sessions[sessions.length - 1].start)} />
    </div>
    <div className="card"><div className="card-title sm">Haftalık antrenman sayısı</div>
      <${BarChart} bars=${weeks.map(w => ({ label: fmtDate(w.a, { day: 'numeric', month: 'numeric' }), value: w.n, tip: fmtDate(w.a, { day: 'numeric', month: 'short' }) + ' haftası' }))} unit="antrenman" />
    </div>
    <div className="card"><div className="card-title sm">Haftalık hacim</div>
      <${BarChart} bars=${weeks.map(w => ({ label: fmtDate(w.a, { day: 'numeric', month: 'numeric' }), value: Math.round(w.vol), tip: fmtDate(w.a, { day: 'numeric', month: 'short' }) + ' haftası' }))} unit="kg" fmtY=${(v) => v >= 1000 ? fmt(v / 1000, 1) + 'b' : fmt(v)} />
      <div className="muted small">Hacim = ağırlık × tekrar (ısınma setleri hariç). Eksen değerlerinde “b” bin kg demek.</div>
    </div>
    <div className="card"><div className="card-title sm">Antrenman takvimi</div><div className="muted small">Son 12 hafta, günlük set sayısı</div><${Heatmap} values=${perDay} /></div>
    <div className="card"><div className="card-title sm">Kas grubu başına set · son 30 gün</div>
      <${HBars} rows=${muscRows} fmtV=${(v) => fmt(v, 1)} />
      <div className="muted small">Yardımcı kaslar yarım set sayılır. Kas gelişimi için çoğu grup haftada 10–20 set (30 günde yaklaşık 40–85) hedefler.</div>
    </div>
    <${Section} title="Kuvvet rekorları">
      ${recs.length ? html`<div className="list">${recs.map(x => html`<${Row} key=${x.id} title=${x.def.name} sub=${`${x.r.sessions} antrenman · en iyi set ${fmtSet(x.r.best, 'wr')}`} right=${html`<span className="mono"><b>${fmt(x.r.e1rm, 1)}</b> kg</span>`} onClick=${() => push('exercise', { id: x.id })} />`)}</div>` : html`<div className="muted">Ağırlıklı egzersiz kaydettikçe tahmini 1RM rekorlarınız burada listelenir.</div>`}
    <//>
    <${CoachCard} kind="training" />
  </div>`;
}
function NutritionPane() {
  useStore();
  const tg = targets();
  const [range, setRange] = useState(14);
  const days = Array.from({ length: range }, (_, i) => dayKey(addDays(new Date(), i - range + 1)));
  const rows = days.map(k => ({ k, t: dayTotals(getDay(k)) }));
  const logged = rows.filter(r => r.t.kcal > 0);
  const avg = (f) => logged.length ? sum(logged, r => r.t[f]) / logged.length : 0;
  const onTarget = logged.filter(r => Math.abs(r.t.kcal - tg.kcal) <= tg.kcal * 0.1).length;
  const protHit = logged.filter(r => r.t.p >= tg.protein * 0.9).length;
  const foodCount = new Map();
  for (const k of days) for (const e of getDay(k).entries || []) { const c = foodCount.get(e.name) || { n: 0, kcal: 0 }; c.n++; c.kcal += e.kcal; foodCount.set(e.name, c); }
  const top = [...foodCount.entries()].sort((a, b) => b[1].kcal - a[1].kcal).slice(0, 6);
  return html`<div className="pad stack">
    <div className="card">
      <div className="row-between"><div className="card-title sm">Günlük kalori</div><${Segmented} small value=${range} onChange=${setRange} options=${[{ k: 7, l: '7 g' }, { k: 14, l: '14 g' }, { k: 30, l: '30 g' }]} /></div>
      <${BarChart} bars=${rows.map(r => ({ key: r.k, label: range > 14 ? String(parseDay(r.k).getDate()) : WD_SHORT[isoDow(parseDay(r.k))], value: r.t.kcal, tip: relDay(r.k) }))} target=${tg.kcal} tone="budget" unit="kcal" emptyText="Yediklerinizi kaydettikçe grafik oluşur" />
      <div className="muted small">Kesikli çizgi günlük hedefinizi (${fmt(tg.kcal)} kcal) gösterir. Hedefin %5'inden fazla aşan günler kırmızıdır.</div>
    </div>
    <div className="stats3">
      <${Stat} label="Ort. kalori" value=${fmt(avg('kcal'))} sub=${logged.length + ' kayıtlı gün'} />
      <${Stat} label="Hedefte" value=${logged.length ? onTarget + '/' + logged.length : '–'} sub="±%10 içinde" />
      <${Stat} label="Protein" value=${logged.length ? protHit + '/' + logged.length : '–'} sub="hedefe ulaşan gün" />
    </div>
    ${logged.length ? html`<div className="card">
      <div className="card-title sm">Ortalama makrolar</div>
      <div className="stack sm-gap">
        <${MacroBar} label="Protein" value=${round(avg('p'))} target=${tg.protein} color="protein" />
        <${MacroBar} label="Karbonhidrat" value=${round(avg('c'))} target=${tg.carbs} color="carbs" />
        <${MacroBar} label="Yağ" value=${round(avg('f'))} target=${tg.fat} color="fat" />
      </div>
      <${MacroSplit} p=${avg('p')} c=${avg('c')} f=${avg('f')} />
      <${MacroLegend} p=${avg('p')} c=${avg('c')} f=${avg('f')} />
    </div>` : null}
    ${top.length ? html`<${Section} title="En çok kalori gelen yiyecekler">
      <${HBars} rows=${top.map(([n, c]) => ({ label: n, value: Math.round(c.kcal) }))} unit=" kcal" />
    <//>` : null}
    <${CoachCard} kind="nutrition" />
  </div>`;
}
function coachSummary(kind) {
  const tg = targets(), p = profile();
  const base = { profil: { cinsiyet: p.sex === 'f' ? 'kadın' : 'erkek', yas: ageOf(p), boy: p.heightCm, kilo: latestWeight(), hedef: (GOALS.find(g => g.k === p.goal) || {}).l, hedefKilo: p.goalWeight || null }, hedefler: tg && { kcal: tg.kcal, protein: tg.protein, karbonhidrat: tg.carbs, yag: tg.fat } };
  if (kind === 'nutrition') {
    const days = Array.from({ length: 14 }, (_, i) => dayKey(addDays(new Date(), i - 13)));
    return { ...base, gunler: days.map(k => { const t = dayTotals(getDay(k)); return { tarih: k, ...t, su: getDay(k).water || 0 }; }), kiloTrend: weightDelta(30) };
  }
  const ss = sessionsSorted().filter(s => s.start >= Date.now() - 28 * DAY_MS);
  return { ...base, son28Gun: ss.map(s => ({ tarih: dayKey(s.start), ad: s.name, sure_dk: Math.round(sessionStats(s).dur / 60), egzersizler: s.exercises.map(ex => ({ ad: getEx(ex.exId).name, kas: MUSCLES[getEx(ex.exId).muscle], setler: ex.sets.filter(isWork).map(st => fmtSet(st, getEx(ex.exId).type)) })) })) };
}
function CoachCard({ kind }) {
  const [txt, setTxt] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const ctl = useRef(null);
  if (!AI.available()) return null;
  const go = async () => {
    setBusy(true); setErr(''); setTxt('');
    ctl.current = new AbortController();
    const data = JSON.stringify(coachSummary(kind)).slice(0, 60000);
    const prompt = kind === 'nutrition'
      ? `Sen bir spor diyetisyenisin. Aşağıda kullanıcının son 14 günlük beslenme kayıtları ve hedefleri var (kcal, p=protein g, c=karbonhidrat g, f=yağ g, su ml; 0 kcal olan günler kayıt girilmemiş günlerdir).
Türkçe, samimi ve net yaz. En fazla 6 madde: hedefe uyum, protein, öğün düzeni, su, kilo trendiyle ilişki ve önümüzdeki hafta için 2-3 somut öneri. Sayılara dayan, tıbbi teşhis koyma. Markdown başlık kullanma; madde işareti olarak "•" kullan.
Veri: ${data}`
      : `Sen bir kuvvet antrenörüsün. Aşağıda kullanıcının son 28 günlük antrenman kayıtları var.
Türkçe, samimi ve net yaz. En fazla 6 madde: antrenman sıklığı, kas grubu dengesi (eksik çalışılan bölgeler), hacim ve progresif yüklenme (ağırlık/tekrar artıyor mu), toparlanma ve önümüzdeki hafta için 2-3 somut öneri. Sayılara dayan. Markdown başlık kullanma; madde işareti olarak "•" kullan.
Veri: ${data}`;
    try { await AI.text(prompt, { signal: ctl.current.signal, onText: ({ text }) => setTxt(text) }); }
    catch (e) { const m = aiError(e); if (m) setErr(m); if (e && e.text) setTxt(e.text); }
    finally { setBusy(false); }
  };
  return html`<div className="card coach">
    <div className="row-between"><div className="card-title sm"><${Icon} n="spark" s=${18} /> Claude ${kind === 'nutrition' ? 'beslenme' : 'antrenman'} yorumu</div>
      ${busy ? html`<button className="btn ghost sm" onClick=${() => ctl.current && ctl.current.abort()}>Durdur</button>` : html`<button className="btn ghost sm" onClick=${go}>${txt ? 'Yenile' : 'Analiz et'}</button>`}</div>
    ${busy && !txt ? html`<div className="thinking"><span className="spin"></span> Kayıtlarınız inceleniyor…</div>` : null}
    ${txt ? html`<div className="coach-text">${txt}</div>` : !busy ? html`<div className="muted small">Son kayıtlarınızı özetleyip somut öneriler verir.</div>` : null}
    ${err ? html`<div className="notice bad">${err}</div>` : null}
  </div>`;
}

/* ---------- Profil ---------- */
function ProfileFields({ v, set, noGoal }) {
  const rates = v.goal === 'gain' ? [0.25, 0.5] : [0.25, 0.5, 0.75, 1];
  return html`<div className="stack">
    <div className="field"><span className="field-label">Cinsiyet</span><${Segmented} value=${v.sex} onChange=${x => set({ sex: x })} options=${[{ k: 'm', l: 'Erkek' }, { k: 'f', l: 'Kadın' }]} /></div>
    <div className="grid3">
      <${Field} label="Doğum yılı" id="pf-by"><${NumInput} id="pf-by" className="inp" decimal=${false} value=${v.birthYear} onChange=${x => set({ birthYear: x })} /><//>
      <${Field} label="Boy (cm)" id="pf-h"><${NumInput} id="pf-h" className="inp" decimal=${false} value=${v.heightCm} onChange=${x => set({ heightCm: x })} /><//>
      <${Field} label="Kilo (kg)" id="pf-w"><${NumInput} id="pf-w" className="inp" value=${v.weightKg} onChange=${x => set({ weightKg: x })} /><//>
    </div>
    <div className="field"><span className="field-label">Günlük hareket düzeyi</span>
      <div className="radios">${ACTIVITY.map(a => html`<button key=${a.k} className=${'radio' + (v.activity === a.k ? ' on' : '')} aria-pressed=${v.activity === a.k} onClick=${() => set({ activity: a.k })}><b>${a.l}</b><span>${a.d}</span></button>`)}</div>
    </div>
    ${noGoal ? null : html`<${Fragment}>
    <div className="field"><span className="field-label">Hedef</span><${Segmented} value=${v.goal} onChange=${x => set({ goal: x, rate: x === 'gain' ? 0.25 : 0.5 })} options=${GOALS} /></div>
    ${v.goal !== 'maintain' ? html`<div className="field"><span className="field-label">Haftalık hız</span><${Chips} value=${v.rate} onChange=${x => x && set({ rate: x })} options=${rates.map(r => ({ k: r, l: (v.goal === 'gain' ? '+' : '−') + fmt(r, 2) + ' kg' }))} /></div>` : null}
    <${Field} label="Hedef kilo (isteğe bağlı)" id="pf-gw"><${NumInput} id="pf-gw" className="inp" value=${v.goalWeight} onChange=${x => set({ goalWeight: x })} /><//>
    <//>`}
  </div>`;
}
function validProfile(v) { return v.sex && v.birthYear > 1920 && v.birthYear < new Date().getFullYear() - 10 && v.heightCm > 100 && v.heightCm < 250 && v.weightKg > 25 && v.weightKg < 350; }
function TargetsView({ t, compact }) {
  return html`<div className="targets">
    <div className="targets-kcal"><span className="big-num">${fmt(t.kcal)}</span><span className="unit">kcal / gün</span></div>
    <div className="targets-m">
      <span><span className="sw" style=${{ background: 'var(--protein)' }}></span>Protein <b className="mono">${t.protein} g</b></span>
      <span><span className="sw" style=${{ background: 'var(--carbs)' }}></span>Karb. <b className="mono">${t.carbs} g</b></span>
      <span><span className="sw" style=${{ background: 'var(--fat)' }}></span>Yağ <b className="mono">${t.fat} g</b></span>
    </div>
    ${compact ? null : html`<div className="muted small mono">BMR ${fmt(t.bmr)} · TDEE ${fmt(t.tdee)} · ${t.delta ? (t.delta > 0 ? '+' : '−') + fmt(Math.abs(t.delta)) + ' kcal' : 'koruma'} · Su ${fmt(t.water)} ml</div>`}
  </div>`;
}

function ProfileScreen() {
  const s = useStore();
  const p = profile();
  const st = settings();
  const t = targets();
  const [conf, setConf] = useState(false);
  const exportData = async () => {
    const data = { app: 'forma', version: 1, exportedAt: new Date().toISOString() };
    for (const c of COLS) data[c] = Store.s[c];
    const json = JSON.stringify(data);
    const filename = `forma-yedek-${dayKey()}.json`;
    if (NATIVE) { native({ type: 'export', filename, json }); return; }
    if (HAS_CLAUDE) {
      const dl = await window.claude.use('downloads');
      if (dl) {
        try { await dl.save({ filename, data: json }); toast('Yedek kaydedildi'); }
        catch (e) { if (!e || e.code !== 'declined') toast('Yedek kaydedilemedi', 'bad'); }
        return;
      }
      toast('Bu görünümde dosya indirme kullanılamıyor', 'bad'); return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  };
  const importData = async (file) => {
    try {
      const d = JSON.parse(await file.text());
      if (!d || d.app !== 'forma') { toast('Bu bir Forma yedeği değil', 'bad'); return; }
      if (!(await confirmDialog({ title: 'Yedek içe aktarılsın mı?', body: 'Yedekteki kayıtlar mevcut verilerinizle birleştirilir; aynı kayıtlar yedektekiyle değiştirilir.', confirmText: 'İçe aktar' }))) return;
      let n = 0;
      for (const c of COLS) for (const [id, doc] of Object.entries(d[c] || {})) { if (c === 'meta' && id === 'active') continue; putDoc(c, { ...doc, id }); n++; }
      toast(`${n} kayıt içe aktarıldı`);
    } catch { toast('Dosya okunamadı', 'bad'); }
  };
  const wipe = async () => {
    if (!(await confirmDialog({ title: 'Tüm veriler silinsin mi?', body: 'Antrenmanlar, programlar, beslenme günlüğü, ölçümler ve profil kalıcı olarak silinir. Önce yedek almanızı öneririz.', confirmText: 'Hepsini sil', danger: true }))) return;
    for (const c of COLS) for (const id of Object.keys(Store.s[c])) delDoc(c, id);
    toast('Tüm veriler silindi');
  };
  const editProfile = () => openSheet(ProfileSheet, {}, { full: true });
  const updP = (patch) => putDoc('meta', { ...p, ...patch, id: 'profile' });
  return html`<div className="screen">
    <${Header} title="Profil" eyebrow=${p.name || 'Ayarlar ve hedefler'} />
    <div className="pad stack">
      <div className="card">
        <div className="row-between"><div><div className="card-title">${p.name || 'Profilim'}</div><div className="muted small">${p.sex === 'f' ? 'Kadın' : 'Erkek'} · ${ageOf(p)} yaş · ${p.heightCm} cm · ${fmt(latestWeight(), 1)} kg</div></div>
        <button className="btn ghost sm" onClick=${editProfile}><${Icon} n="edit" s=${15} /> Düzenle</button></div>
        <div className="muted small">${(ACTIVITY.find(a => a.k === p.activity) || {}).l} · ${(GOALS.find(g => g.k === p.goal) || {}).l}${p.goal !== 'maintain' ? ` (haftada ${fmt(p.rate, 2)} kg)` : ''}</div>
      </div>
      <${Section} title="Günlük hedefler">
        <div className="card stack sm-gap">
          <${TargetsView} t=${t} />
          <p className="muted small">Mifflin-St Jeor formülüyle bazal metabolizma, hareket katsayısıyla günlük harcama hesaplanır; hedefinize göre ${t.delta < 0 ? 'açık' : t.delta > 0 ? 'fazla' : 'denge'} uygulanır. Kilo ölçümü girdikçe hedefler kendini günceller.</p>
          <${Field} label="Kalori hedefini elle belirle" hint=${`Boş bırakırsanız otomatik: ${fmt(t.auto)} kcal`} id="pf-ko"><${NumInput} id="pf-ko" className="inp" decimal=${false} value=${p.kcalOverride || null} placeholder=${t.auto} onChange=${v => updP({ kcalOverride: v && v >= 800 ? v : null })} /><//>
          <div className="field"><span className="field-label">Protein (kilo başına)</span><${Chips} value=${p.proteinPerKg || (p.goal === 'maintain' ? 1.6 : 2.0)} onChange=${v => v && updP({ proteinPerKg: v })} options=${[1.4, 1.6, 1.8, 2.0, 2.2, 2.4].map(k => ({ k, l: fmt(k, 1) + ' g/kg' }))} /></div>
          <div className="field"><span className="field-label">Yağın kaloriye oranı</span><${Chips} value=${p.fatPct || 0.27} onChange=${v => v && updP({ fatPct: v })} options=${[0.2, 0.25, 0.27, 0.3, 0.35].map(k => ({ k, l: '%' + Math.round(k * 100) }))} /></div>
          <${Field} label="Su hedefi (ml)" id="pf-water"><${NumInput} id="pf-water" className="inp" decimal=${false} value=${p.waterMl || null} placeholder=${t.water} onChange=${v => updP({ waterMl: v || null })} /><//>
        </div>
      <//>
      <${Section} title="Antrenman">
        <div className="card stack sm-gap">
          <div className="field"><span className="field-label">Varsayılan dinlenme</span><${Chips} value=${st.restDefault} onChange=${v => v && saveSettings({ restDefault: v })} options=${[60, 90, 120, 150, 180].map(k => ({ k, l: fmtDur(k) }))} /></div>
          <div className="field"><span className="field-label">Bar ağırlığı</span><${Chips} value=${st.barWeight} onChange=${v => v && saveSettings({ barWeight: v })} options=${[20, 15, 10].map(k => ({ k, l: k + ' kg' }))} /></div>
          <div className="toggle-row"><span><b>Antrenmana ısınma ekle</b><span className="muted small">Programdaki her gün ısınma + günlük artan şınavla başlar</span></span><${Toggle} on=${st.warmup !== false} onChange=${v => saveSettings({ warmup: v })} label="Isınma" /></div>
          <div className="toggle-row"><span><b>RPE sütunu</b><span className="muted small">Setlere zorluk derecesi (1–10) girin</span></span><${Toggle} on=${st.rpe} onChange=${v => saveSettings({ rpe: v })} label="RPE" /></div>
          <div className="toggle-row"><span><b>Dinlenme sesi</b><span className="muted small">Süre bitince kısa bip</span></span><${Toggle} on=${st.sound} onChange=${v => saveSettings({ sound: v })} label="Ses" /></div>
          <div className="toggle-row"><span><b>Yakılan kaloriyi bütçeye ekle</b><span className="muted small">Antrenman kalorisi günlük hedefe eklenir</span></span><${Toggle} on=${st.burnToBudget} onChange=${v => saveSettings({ burnToBudget: v })} label="Bütçeye ekle" /></div>
        </div>
      <//>
      <${Section} title="Yapay zekâ">
        <div className="card stack sm-gap">
          ${AI.sample ? html`<div className="notice ok"><${Icon} n="spark" s=${18} /> Claude bu uygulamaya bağlı. Fotoğraf, etiket ve program analizleri Claude hesabınız üzerinden çalışır; ilk kullanımda izin istenir.</div>`
            : HAS_CLAUDE ? html`<div className="notice warn"><${Icon} n="info" s=${18} /> Claude bu görünümde kullanılamıyor. Uygulamayı claude.ai içinde açın.</div>`
            : html`<${AIKeySettings} />`}
          <div className="field"><span className="field-label">Analiz kalitesi</span><${Segmented} value=${st.aiTier} onChange=${v => saveSettings({ aiTier: v })} options=${[{ k: 'quick', l: 'Hızlı' }, { k: 'default', l: 'Dengeli' }, { k: 'complex', l: 'En iyi' }]} /></div>
          <p className="muted small">“En iyi” fotoğraflarda gramaj tahminini iyileştirir ama yanıt daha uzun sürer.</p>
        </div>
      <//>
      <${Section} title="Veriler">
        <div className="list">
          <${Row} icon="food" title="Kendi yiyeceklerim" sub=${Object.keys(s.foods).length + ' kayıt'} onClick=${() => push('myfoods')} />
          <${Row} icon=${s.mode === 'cloud' ? 'cloud' : 'info'} title=${s.mode === 'cloud' ? 'Claude hesabınızda saklanıyor' : s.mode === 'device' ? "Bu iPhone'da saklanıyor" : 'Bu cihazda saklanıyor'} sub=${s.mode === 'cloud' ? 'Veriler size özel; iPhone ve bilgisayarda aynı' : s.mode === 'device' ? 'Uygulama klasöründe; iCloud/iTunes yedeğine dahil. Ara sıra yedek indirin.' : 'Tarayıcı verisi silinirse kaybolur; düzenli yedek alın'} right="" />
          <${Row} icon="download" title="Yedek indir (JSON)" onClick=${exportData} right="" />
          <label className="row tap"><span className="row-ic"><${Icon} n="upload" s=${20} /></span><span className="row-main"><span className="row-title">Yedekten geri yükle</span></span><input type="file" accept="application/json,.json" className="sr" onChange=${e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; f && importData(f); }} /></label>
          <${Row} icon="trash" title="Tüm verileri sil" danger onClick=${wipe} right="" />
        </div>
      <//>
      <p className="muted small center">Forma · antrenman ve beslenme günlüğü<br />Tahmini 1RM: Epley · Kalori: Mifflin-St Jeor</p>
    </div>
  </div>`;
}
/* Abacus.AI / Anthropic anahtarı, model seçimi ve bağlantı testi */
function AIKeySettings() {
  useStore();
  const st = settings();
  const provider = aiProvider();
  const [key, setKey] = useState(AI.apiKey());
  const [model, setModel] = useState(st.aiModel || '');
  const [models, setModels] = useState(null);
  const [test, setTest] = useState(null);
  const isAbacus = provider === 'abacus';
  const loadModels = async () => {
    setModels('loading');
    try { const ids = await abacusModels(); setModels(ids.filter(id => /claude|gpt|gemini|route-llm/i.test(id) && !/image|banana|codex|audio|tts|embed/i.test(id)).slice(0, 40)); }
    catch { setModels([]); toast('Model listesi alınamadı', 'bad'); }
  };
  const runTest = async () => {
    setTest({ busy: true });
    try {
      const t = await aiCall('Sadece "Bağlantı tamam" yaz.', [], st.aiTier || 'default');
      setTest({ ok: true, msg: (t || '').trim().slice(0, 80) || 'Yanıt alındı' });
    } catch (e) { setTest({ ok: false, msg: aiError(e) || 'İptal edildi' }); }
  };
  return html`<div className="stack sm-gap">
    <div className="field"><span className="field-label">Sağlayıcı</span>
      <${Segmented} value=${provider} onChange=${v => { saveSettings({ aiProvider: v, aiModel: '' }); setModel(''); setModels(null); setTest(null); }} options=${AI_PROVIDERS} /></div>
    <p className="muted small">${isAbacus
      ? 'Abacus.AI › ChatLLM › RouteLLM API bölümünden aldığınız anahtarı girin.'
      : 'console.anthropic.com › API Keys bölümünden aldığınız anahtarı girin.'} ${NATIVE ? "Anahtar iPhone'un anahtar zincirinde saklanır." : 'Anahtar yalnızca bu cihazda saklanır.'}</p>
    <div className="inline-form">
      <input id="ai-key" className="inp mono" type="password" autoComplete="off" placeholder=${isAbacus ? 'Abacus.AI API anahtarı' : 'sk-ant-…'} value=${key} onChange=${e => setKey(e.target.value)} aria-label="API anahtarı" />
      <button className="btn primary" onClick=${() => { AI.setApiKey(key); setTest(null); toast(key ? 'Anahtar kaydedildi' : 'Anahtar kaldırıldı'); }}>Kaydet</button>
    </div>
    <${Field} label="Model (isteğe bağlı)" hint=${'Boş bırakırsanız kaliteye göre seçilir: Hızlı ' + API_MODELS.quick + ', Dengeli ' + API_MODELS.default + ', En iyi ' + API_MODELS.complex} id="ai-model">
      <div className="inline-form">
        <input id="ai-model" className="inp mono" autoComplete="off" autoCapitalize="off" placeholder=${API_MODELS[st.aiTier || 'default']} value=${model} onChange=${e => setModel(e.target.value)} onBlur=${() => saveSettings({ aiModel: model.trim() })} />
        ${isAbacus ? html`<button className="btn ghost" onClick=${loadModels} disabled=${models === 'loading'}>${models === 'loading' ? '…' : 'Modeller'}</button>` : null}
      </div>
    <//>
    ${Array.isArray(models) && models.length ? html`<div className="hscroll"><div className="chips">${models.map(id => html`<button key=${id} className=${'chip' + (model === id ? ' on' : '')} onClick=${() => { setModel(id); saveSettings({ aiModel: id }); }}>${id}</button>`)}</div></div>` : null}
    <button className="btn ghost block" disabled=${!AI.apiKey() || (test && test.busy)} onClick=${runTest}>${test && test.busy ? 'Deneniyor…' : 'Bağlantıyı test et'}</button>
    ${test && !test.busy ? html`<div className=${'notice ' + (test.ok ? 'ok' : 'bad')}><${Icon} n=${test.ok ? 'check' : 'info'} s=${18} /> ${test.ok ? 'Çalışıyor: ' + test.msg : test.msg}</div>` : null}
  </div>`;
}

function ProfileSheet({ close, dismiss }) {
  const [v, setV] = useState(() => ({ ...profile(), weightKg: latestWeight() }));
  const save = () => {
    if (!validProfile(v)) { toast('Bilgileri kontrol edin', 'bad'); return; }
    const old = profile();
    putDoc('meta', { ...old, ...v, id: 'profile' });
    if (v.weightKg !== latestWeight()) putDoc('body', { id: uid('bm_'), date: Date.now(), weight: v.weightKg });
    toast('Profil güncellendi'); close();
  };
  return html`<div className="sheet-col">
    <${SheetHead} title="Profili düzenle" onClose=${dismiss} />
    <div className="sheet-body stack">
      <${Field} label="Ad" id="ps-name"><input id="ps-name" className="inp" value=${v.name || ''} onChange=${e => setV({ ...v, name: e.target.value })} /><//>
      <${ProfileFields} v=${v} set=${(p) => setV({ ...v, ...p })} />
      ${validProfile(v) ? html`<div className="card"><${TargetsView} t=${calcTargets(v, v.weightKg)} /></div>` : null}
    </div>
    <div className="sheet-foot"><button className="btn primary block lg" onClick=${save}>Kaydet</button></div>
  </div>`;
}

/* ---------- kurulum ---------- */
function Onboarding() {
  const [step, setStep] = useState(0);
  const [v, setV] = useState({ name: '', sex: 'm', birthYear: 1992, heightCm: 178, weightKg: 80, activity: 'mod', goal: 'lose', rate: 0.5, goalWeight: null });
  const set = (p) => setV(x => ({ ...x, ...p }));
  const t = validProfile(v) ? calcTargets(v, v.weightKg) : null;
  const finish = () => {
    putDoc('meta', { ...v, id: 'profile', createdAt: Date.now() });
    putDoc('body', { id: uid('bm_'), date: Date.now(), weight: v.weightKg });
    if (!Store.s.meta.settings) saveSettings({});
    toast('Hoş geldiniz! Hedefleriniz hazır.');
  };
  const steps = ['Hoş geldiniz', 'Vücut bilgileri', 'Hedef', 'Hedefleriniz'];
  const canNext = step === 1 ? validProfile(v) : true;
  return html`<div className="onb">
    <div className="onb-top">
      <div className="brand"><span className="brand-mark" aria-hidden="true"></span>Forma</div>
      <div className="dots" aria-label=${`Adım ${step + 1} / ${steps.length}`}>${steps.map((_, i) => html`<span key=${i} className=${'dot' + (i <= step ? ' on' : '')}></span>`)}</div>
    </div>
    <div className="knurl" aria-hidden="true"></div>
    <div className="onb-body stack">
      ${step === 0 ? html`<div className="stack">
        <h1 className="onb-title">Antrenman ve beslenme, tek günlükte.</h1>
        <ul className="feat">
          <li><${Icon} n="dumbbell" /><span><b>Set set antrenman kaydı</b> önceki değerler, dinlenme sayacı, rekorlar ve plaka hesabıyla</span></li>
          <li><${Icon} n="list" /><span><b>Programlar</b> hazır şablonlar, kendi planınız ya da Claude'un hazırladığı program</span></li>
          <li><${Icon} n="camera" /><span><b>Fotoğrafla kalori</b> Claude tabağı tanır, gramajı tahmin eder</span></li>
          <li><${Icon} n="barcode" /><span><b>Barkod ve etiket</b> ürünü bir kez kaydedin, sonra tek çekimde gelsin</span></li>
          <li><${Icon} n="chart" /><span><b>İlerleme</b> kilo, ölçüler, kuvvet ve beslenme grafikleri</span></li>
        </ul>
        <${Field} label="Adınız" id="ob-name"><input id="ob-name" className="inp" value=${v.name} placeholder="Size nasıl hitap edelim?" onChange=${e => set({ name: e.target.value })} /><//>
      </div>` : step === 1 ? html`<div className="stack">
        <h2 className="onb-h2">Kalori hedefinizi hesaplamak için birkaç bilgi</h2>
        <${ProfileFields} v=${v} set=${set} noGoal />
      </div>` : step === 2 ? html`<div className="stack">
        <h2 className="onb-h2">Ne yapmak istiyorsunuz?</h2>
        <div className="radios">${GOALS.map(g => html`<button key=${g.k} className=${'radio' + (v.goal === g.k ? ' on' : '')} onClick=${() => set({ goal: g.k, rate: g.k === 'gain' ? 0.25 : 0.5 })}><b>${g.l}</b><span>${g.k === 'lose' ? 'Kalori açığı, yüksek protein' : g.k === 'gain' ? 'Hafif kalori fazlası, kuvvet odaklı' : 'Denge, performans ve sağlık'}</span></button>`)}</div>
        ${v.goal !== 'maintain' ? html`<div className="field"><span className="field-label">Haftalık hız</span><${Chips} value=${v.rate} onChange=${x => x && set({ rate: x })} options=${(v.goal === 'gain' ? [0.25, 0.5] : [0.25, 0.5, 0.75, 1]).map(r => ({ k: r, l: (v.goal === 'gain' ? '+' : '−') + fmt(r, 2) + ' kg' }))} /></div>` : null}
        <${Field} label="Hedef kilo (isteğe bağlı)" id="ob-gw"><${NumInput} id="ob-gw" className="inp" value=${v.goalWeight} onChange=${x => set({ goalWeight: x })} /><//>
      </div>` : html`<div className="stack">
        <h2 className="onb-h2">${v.name ? v.name + ', g' : 'G'}ünlük hedefleriniz hazır</h2>
        ${t ? html`<div className="card"><${TargetsView} t=${t} /></div>` : null}
        <p className="muted small">Bazal metabolizmanız ${t ? fmt(t.bmr) : '–'} kcal, hareketle birlikte günlük harcamanız yaklaşık ${t ? fmt(t.tdee) : '–'} kcal. ${v.goal === 'lose' ? `Haftada ${fmt(v.rate, 2)} kg vermek için günde yaklaşık ${t ? fmt(-t.delta) : ''} kcal açık uygulanır.` : v.goal === 'gain' ? `Haftada ${fmt(v.rate, 2)} kg almak için günde yaklaşık ${t ? fmt(t.delta) : ''} kcal fazla uygulanır.` : ''} Hedefleri Profil'den istediğiniz zaman değiştirebilirsiniz.</p>
      </div>`}
    </div>
    <div className="onb-foot btn-row">
      ${step > 0 ? html`<button className="btn ghost" onClick=${() => setStep(step - 1)}>Geri</button>` : null}
      ${step < 3 ? html`<button className="btn primary grow lg" disabled=${!canNext} onClick=${() => setStep(step + 1)}>Devam</button>` : html`<button className="btn primary grow lg" onClick=${finish}>Başla</button>`}
    </div>
  </div>`;
}

/* ---------- kabuk ---------- */
const TABS = [
  { k: 'today', l: 'Bugün', i: 'home' }, { k: 'workout', l: 'Antrenman', i: 'dumbbell' }, { k: 'food', l: 'Beslenme', i: 'food' },
  { k: 'progress', l: 'İlerleme', i: 'chart' }, { k: 'profile', l: 'Profil', i: 'user' },
];
function TabBar() {
  const ui = useUI();
  return html`<nav className="tabbar" aria-label="Ana menü">${TABS.map(t => html`<button key=${t.k} className=${'tab' + (ui.tab === t.k ? ' on' : '')} aria-current=${ui.tab === t.k ? 'page' : undefined} onClick=${() => setTab(t.k)}>
    <${Icon} n=${t.i} s=${23} /><span>${t.l}</span></button>`)}</nav>`;
}
function LiveBar() {
  const a = activeWorkout();
  const now = useNow(1000, !!a);
  if (!a) return null;
  const restLeft = a.restEnd ? Math.max(0, Math.round((a.restEnd - now) / 1000)) : 0;
  return html`<button className="livebar" onClick=${() => UI.set({ workoutOpen: true })}>
    <span className="live-dot" aria-hidden="true"></span>
    <span className="grow"><b>${a.name}</b><span className="mono"> · ${fmtDur((now - a.start) / 1000)}</span></span>
    ${restLeft ? html`<span className="pill mono">Dinlenme ${fmtDur(restLeft)}</span>` : html`<span className="small">Devam et</span>`}
  </button>`;
}
const SCREENS = { program: ProgramScreen, exercise: ExerciseScreen, session: SessionScreen, myfoods: MyFoodsScreen };
const ROOTS = { today: TodayScreen, workout: WorkoutTab, food: FoodTab, progress: ProgressScreen, profile: ProfileScreen };
function App() {
  const s = useStore();
  const ui = useUI();
  const woOpen = ui.workoutOpen && !!s.meta.active;
  useEffect(() => { document.body.classList.toggle('locked', ui.sheets.length > 0 || woOpen); }, [ui.sheets.length, woOpen]);
  if (!s.ready) return html`<div className="splash"><div className="brand big"><span className="brand-mark" aria-hidden="true"></span>Forma</div><div className="thinking"><span className="spin"></span> Kayıtlarınız yükleniyor…</div></div>`;
  if (!s.meta.profile) return html`<${Fragment}><${Onboarding} /><${SheetHost} /><${Toast} /><//>`;
  const stack = ui.stacks[ui.tab];
  const top = stack[stack.length - 1];
  const Scr = top ? SCREENS[top.screen] : ROOTS[ui.tab];
  const hasCta = !s.meta.active && !top && (ui.tab === 'today' || ui.tab === 'food');
  return html`<div className=${'app' + (s.meta.active && !ui.workoutOpen ? ' has-live' : '') + (hasCta ? ' has-cta' : '')}>
    <main className="main" aria-hidden=${woOpen ? 'true' : undefined}><${Scr} key=${top ? top.key : ui.tab} ...${top ? top.props : {}} /></main>
    ${s.meta.active && !ui.workoutOpen ? html`<${LiveBar} />` : null}
    <${TabBar} />
    ${woOpen ? html`<${ActiveWorkout} />` : null}
    <${SheetHost} />
    <${Toast} />
  </div>`;
}

async function boot() {
  const root = ReactDOM.createRoot(document.getElementById('root'));
  if (location.hash.startsWith('#movelab')) { root.render(html`<${MoveLab} />`); return; }
  if (location.hash.startsWith('#m3d')) { root.render(html`<${M3DLab} />`); return; }
  root.render(html`<${App} />`);
  AI.init();
  let backend = LocalBackend, mode = 'local', notice = null;
  if (NATIVE) { backend = NativeBackend; mode = 'device'; }
  else if (HAS_CLAUDE) {
    try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      const id = db && user ? await user.id() : null;
      if (db && id) { CloudBackend.db = db; CloudBackend.uid = id; backend = CloudBackend; mode = 'cloud'; }
      else notice = 'Bulut kaydı bu görünümde kullanılamıyor; verileriniz yalnızca bu cihazda tutulur. claude.ai\'de oturum açıp tekrar açın.';
    } catch { notice = 'Bulut kaydına bağlanılamadı; verileriniz bu cihazda tutuluyor.'; }
  }
  let data;
  try { data = await backend.loadAll(); }
  catch {
    backend = LocalBackend; mode = 'local';
    notice = 'Bulut verilerine ulaşılamadı; bu oturumda değişiklikler yalnızca bu cihazda tutulur. Sayfayı yenileyip tekrar deneyin.';
    data = await LocalBackend.loadAll();
  }
  Backend = backend;
  Store.set({ ...data, ready: true, mode, notice, sync: mode === 'cloud' ? 'saved' : 'local' });
  native({ type: 'ready' });
  if (!HAS_CLAUDE && !NATIVE) {
    try {
      const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.appendChild(l);
      const ic = document.createElement('link'); ic.rel = 'apple-touch-icon'; ic.href = 'icon-180.png'; document.head.appendChild(ic);
      if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
    } catch { }
  }
}
boot();
