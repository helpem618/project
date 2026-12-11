/* Forma — antrenman: programlar, kütüphane, geçmiş, canlı antrenman */

function useNow(ms = 1000, on = true) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!on) return; const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms, on]);
  return now;
}
const exTypeOf = (exId) => getEx(exId).type;
function fmtSet(st, type) {
  if (!st) return '';
  if (type === 'dt') return `${fmt(st.d, 2)} km · ${fmtDur(st.t || 0)}`;
  if (type === 't') return fmtDur(st.t || 0);
  if (type === 'bw') return (st.w ? `+${fmtKg(st.w)} kg × ` : '') + `${st.r ?? '–'}`;
  return `${fmtKg(st.w)} kg × ${st.r ?? '–'}`;
}
function muscleLine(ex) { return [MUSCLES[ex.muscle], EQUIPMENT[ex.equipment]].filter(Boolean).join(' · '); }

/* ---------- sekme kökü ---------- */
function WorkoutTab() {
  const [pane, setPane] = useState(() => { try { return sessionStorage.getItem('forma:wpane') || 'programs'; } catch { return 'programs'; } });
  const pick = (k) => { setPane(k); try { sessionStorage.setItem('forma:wpane', k); } catch { } };
  return html`<div className="screen">
    <${Header} title="Antrenman" eyebrow=${fmtDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })} />
    <div className="pad">
      <${Segmented} value=${pane} onChange=${pick} options=${[{ k: 'programs', l: 'Programlar' }, { k: 'history', l: 'Geçmiş' }, { k: 'library', l: 'Egzersizler' }]} />
    </div>
    ${pane === 'programs' ? html`<${ProgramsPane} />` : pane === 'history' ? html`<${HistoryPane} />` : html`<${LibraryPane} />`}
  </div>`;
}

/* ---------- programlar ---------- */
function ProgramsPane() {
  const s = useStore();
  const st = settings();
  const progs = programsList();
  const active = activeWorkout();
  const ap = st.activeProgramId && s.programs[st.activeProgramId];
  const next = ap ? nextProgramDay(ap) : null;
  return html`<div className="pad stack">
    ${active ? html`<button className="live-card" onClick=${() => UI.set({ workoutOpen: true })}>
      <span className="live-dot" aria-hidden="true"></span>
      <span className="grow"><span className="live-title">${active.name}</span><span className="live-sub">Devam eden antrenman · ${active.exercises.length} egzersiz</span></span>
      <${Icon} n="right" />
    </button>` : html`<button className="card free-card tap" onClick=${() => openSheet(QuickWorkoutSheet, {}, { full: true })}>
      <span className="free-ic"><${Icon} n="bolt" s=${22} /></span>
      <span className="grow"><span className="card-title sm">Serbest antrenman</span><span className="muted small">Programsız çalış: bölgeyi seç, hazır hareket listesi gelsin ya da boş başla.</span></span>
      <${Icon} n="right" />
    </button>`}

    ${ap && next ? html`<div className="card">
      <div className="card-eyebrow">Aktif program · ${ap.name}</div>
      <div className="card-title">${next.restToday ? 'Bugün dinlenme günü' : next.day.name}</div>
      <div className="muted small">${next.restToday ? `Sıradaki: ${next.day.name} (${WD_LONG[next.wd]})` : `${next.day.items.length} egzersiz · ${next.scheduled ? 'bugün planlı' : 'sıradaki gün'}`}</div>
      <div className="ex-preview">${next.day.items.slice(0, 6).map(it => html`<span key=${it.id}>${getEx(it.exId).name} <b>${it.sets}×${it.reps || '–'}</b></span>`)}</div>
      <div className="btn-row">
        <button className="btn primary" disabled=${!!active} onClick=${() => startProgramDay(ap, next.day)}><${Icon} n="play" s=${16} /> ${next.restToday ? 'Yine de başlat' : 'Başlat'}</button>
        <button className="btn ghost" onClick=${() => push('program', { id: ap.id })}>Programı aç</button>
      </div>
    </div>` : null}

    <div className="card warm-card">
      <div className="card-eyebrow">Her antrenmanın başında</div>
      <div className="card-title">Isınma · ~${warmupMinutes(WARMUP_ITEMS)} dk</div>
      <div className="muted small">Zıplama, mobilite, eğilme ve açma hareketleri; <b>şınav hedefi her gün 1 artar</b> (bugün ${warmupPushTarget().target}). Duruş için duvar meleği ve kürek sıkıştırma dahil.</div>
      <div className="btn-row">
        <button className="btn primary sm" disabled=${!!active} onClick=${startWarmupOnly}><${Icon} n="bolt" s=${14} /> Isınmayı yap</button>
        <button className="btn ghost sm" disabled=${!!active} onClick=${startPostureOnly}>Duruş düzeltme (~${warmupMinutes(POSTURE_ITEMS)} dk)</button>
      </div>
    </div>

    <${Section} title="Programlarım" action=${html`<button className="link" onClick=${() => openSheet(ProgramEditor, { program: null }, { full: true })}><${Icon} n="plus" s=${16} /> Yeni</button>`}>
      ${progs.length ? html`<div className="list">${progs.map(p => html`<${Row} key=${p.id} icon="list" title=${p.name}
          sub=${`${p.days.length} gün · ${sum(p.days, d => d.items.length)} egzersiz${p.source === 'ai' ? ' · Claude' : ''}`}
          right=${p.id === st.activeProgramId ? html`<span className="pill">Aktif</span>` : undefined}
          onClick=${() => push('program', { id: p.id })} />`)}</div>`
      : html`<${Empty} icon="list" title="Henüz program yok" body="Hazır bir şablonu ekleyin, Claude'a size özel program hazırlatın ya da kendiniz oluşturun." />`}
    <//>
    <div className="grid2">
      <button className="tile" onClick=${() => openSheet(TemplatesSheet, {}, { full: true })}><${Icon} n="copy" /><span>Hazır şablonlar</span><small>PPL, 5×5, Upper/Lower…</small></button>
      <button className="tile" onClick=${() => openSheet(AIProgramSheet, {}, { full: true })}><${Icon} n="spark" /><span>Claude ile oluştur</span><small>Hedefine göre program</small></button>
    </div>
  </div>`;
}

function QuickWorkoutSheet({ close, dismiss }) {
  const st = settings();
  const [groups, setGroups] = useState(st.quickGroups || []);
  const [equip, setEquip] = useState(st.quickEquip || 'gym');
  const [minutes, setMinutes] = useState(45);
  const [warm, setWarm] = useState(st.warmup !== false);
  const items = useMemo(() => groups.length ? buildQuickWorkout({ groups, equip, minutes }) : [], [groups.join(), equip, minutes]);
  const [list, setList] = useState(items);
  useEffect(() => setList(items), [items]);
  const name = groups.length ? groups.map(g => (BODY_GROUPS.find(x => x.k === g) || {}).l).join(' + ') : 'Serbest antrenman';
  const go = () => {
    saveSettings({ quickEquip: equip, quickGroups: groups });
    startQuickWorkout(name, list, warm); close();
  };
  return html`<div className="sheet-col">
    <${SheetHead} title="Serbest antrenman" sub="Program olmadan, bugün istediğin bölgeyi çalış" onClose=${dismiss} />
    <div className="sheet-body stack">
      <div className="field"><span className="field-label">Bugün neyi çalıştıracaksın?</span>
        <${Chips} multi value=${groups} onChange=${setGroups} options=${BODY_GROUPS.map(g => ({ k: g.k, l: g.l }))} /></div>
      <div className="field"><span className="field-label">Nerede?</span>
        <${Segmented} value=${equip} onChange=${setEquip} options=${[{ k: 'gym', l: 'Salon' }, { k: 'home', l: 'Ev (dambıl)' }, { k: 'bw', l: 'Ekipmansız' }]} /></div>
      <div className="field"><span className="field-label">Süre</span>
        <${Segmented} value=${minutes} onChange=${setMinutes} options=${[{ k: 30, l: '30 dk' }, { k: 45, l: '45 dk' }, { k: 60, l: '60 dk' }]} /></div>
      <div className="row-between"><span>Başa ısınma ekle (~${warmupMinutes(WARMUP_ITEMS)} dk)</span><${Toggle} on=${warm} onChange=${setWarm} label="Isınma ekle" /></div>
      ${list.length ? html`<div>
        <div className="label-sm">Hazırlanan liste · dokun ve hareketi izle</div>
        <div className="list">${list.map((it, i) => { const e = getEx(it.exId); return html`<div className="row ex-row" key=${it.exId}>
          <${MiniMap} ex=${e} />
          <button className="row-main link-plain" onClick=${() => openSheet(ExerciseInfoSheet, { id: it.exId })}><span className="row-title">${e.name}</span><span className="row-sub">${it.sets} × ${it.reps}</span></button>
          <button className="icon-btn sm" aria-label=${e.name + ' çıkar'} onClick=${() => setList(list.filter((_, j) => j !== i))}><${Icon} n="x" s=${16} /></button>
        </div>`; })}</div>
      </div>` : html`<p className="muted">Bölge seç; süreye ve ekipmana göre hareketler, set ve tekrarlarıyla hazırlanır. Listeyi başlatmadan önce düzenleyebilirsin.</p>`}
    </div>
    <div className="sheet-foot stack sm-gap">
      <button className="btn primary block lg" disabled=${!list.length} onClick=${go}><${Icon} n="play" s=${18} /> ${list.length ? list.length + ' hareketle başla' : 'Bölge seç'}</button>
      <button className="btn ghost block" onClick=${() => { startWorkout({ name: 'Serbest antrenman', items: warm ? warmupItems() : [] }); close(); }}>Boş başla, hareketleri kendim ekleyeceğim</button>
    </div>
  </div>`;
}

function ProgramScreen({ id }) {
  const s = useStore();
  const p = s.programs[id];
  const st = settings();
  if (!p) return html`<div className="screen"><${Header} title="Program" hasBack /><div className="pad"><${Empty} title="Program bulunamadı" /></div></div>`;
  const isActive = st.activeProgramId === p.id;
  const next = nextProgramDay(p);
  const del = async () => {
    if (await confirmDialog({ title: 'Program silinsin mi?', body: `“${p.name}” ve tüm günleri silinecek. Geçmiş antrenmanlarınız korunur.`, confirmText: 'Sil', danger: true })) {
      if (isActive) saveSettings({ activeProgramId: null });
      delDoc('programs', p.id); back(); toast('Program silindi');
    }
  };
  const done = sessionsSorted().filter(x => x.programId === p.id);
  return html`<div className="screen">
    <${Header} title=${p.name} hasBack right=${html`<button className="icon-btn" aria-label="Düzenle" onClick=${() => openSheet(ProgramEditor, { program: p }, { full: true })}><${Icon} n="edit" /></button>`} />
    <div className="pad stack">
      ${p.description ? html`<p className="lead">${p.description}</p>` : null}
      <div className="card row-card">
        <div className="grow"><div className="card-title sm">Aktif program</div><div className="muted small">Bugün ekranında sıradaki günü gösterir</div></div>
        <${Toggle} on=${isActive} label="Aktif program" onChange=${(v) => saveSettings({ activeProgramId: v ? p.id : null })} />
      </div>
      <div className="stats3">
        <${Stat} label="Gün" value=${p.days.length} />
        <${Stat} label="Yapılan" value=${done.length} unit=" antr." />
        <${Stat} label="Son" value=${done[0] ? fmtDateShort(done[0].start) : '–'} />
      </div>
      ${p.days.map((d, i) => html`<div className="card" key=${d.id}>
        <div className="day-head">
          <div className="grow">
            <div className="card-eyebrow">Gün ${i + 1}${d.weekday ? ' · ' + WD_LONG[d.weekday] : ''}${next && next.day.id === d.id ? ' · sıradaki' : ''}</div>
            <div className="card-title">${d.name}</div>
          </div>
          <button className="btn primary sm" disabled=${!!activeWorkout()} onClick=${() => startProgramDay(p, d)}><${Icon} n="play" s=${14} /> Başlat</button>
        </div>
        ${settings().warmup !== false && d.warmup !== false ? html`<div className="warm-line"><${Icon} n="bolt" s=${15} /> Isınma dahil · ~${warmupMinutes(WARMUP_ITEMS)} dk · şınav hedefi bugün <b>${warmupPushTarget().target}</b></div>` : null}
        <ol className="day-items">${d.items.map(it => html`<li key=${it.id}>
          <button className="linkish" onClick=${() => push('exercise', { id: it.exId })}>${getEx(it.exId).name}</button>
          <span className="mono">${it.sets} × ${it.reps || '–'}${it.weight ? ' · ' + fmtKg(it.weight) + ' kg' : ''}</span>
        </li>`)}</ol>
      </div>`)}
      <button className="btn ghost danger-text block" onClick=${del}><${Icon} n="trash" s=${16} /> Programı sil</button>
    </div>
  </div>`;
}

function ProgramEditor({ program, close, dismiss }) {
  const [p, setP] = useState(() => program ? clone(program) : { id: uid('pg_'), name: '', description: '', source: 'user', createdAt: Date.now(), days: [{ id: uid('d'), name: 'Gün A', weekday: null, items: [] }] });
  const [open, setOpen] = useState(p.days[0] ? p.days[0].id : null);
  const updDay = (id, fn) => setP(x => ({ ...x, days: x.days.map(d => d.id === id ? fn({ ...d }) : d) }));
  const updItem = (did, iid, patch) => updDay(did, d => ({ ...d, items: d.items.map(it => it.id === iid ? { ...it, ...patch } : it) }));
  const move = (did, iid, dir) => updDay(did, d => { const a = [...d.items]; const i = a.findIndex(x => x.id === iid); const j = i + dir; if (j < 0 || j >= a.length) return d; [a[i], a[j]] = [a[j], a[i]]; return { ...d, items: a }; });
  const addEx = (did) => openSheet(ExercisePicker, {
    onPick: (ids) => updDay(did, d => ({ ...d, items: [...d.items, ...ids.map(exId => ({ id: uid('i'), exId, sets: 3, reps: exTypeOf(exId) === 'dt' ? '20 dk' : exTypeOf(exId) === 't' ? '45 sn' : '8-12', rest: settings().restDefault, weight: null, note: '' }))] }))
  }, { full: true });
  const save = () => {
    const name = p.name.trim() || 'Yeni program';
    const days = p.days.map((d, i) => ({ ...d, name: d.name.trim() || `Gün ${i + 1}` }));
    putDoc('programs', { ...p, name, days, updatedAt: Date.now() });
    if (!settings().activeProgramId) saveSettings({ activeProgramId: p.id });
    toast(program ? 'Program güncellendi' : 'Program oluşturuldu');
    close();
  };
  return html`<div className="sheet-col">
    <${SheetHead} title=${program ? 'Programı düzenle' : 'Yeni program'} onClose=${dismiss} />
    <div className="sheet-body stack">
      <${Field} label="Program adı" id="pe-name"><input id="pe-name" className="inp" value=${p.name} placeholder="Örn. Kış hacim programı" onChange=${e => setP({ ...p, name: e.target.value })} /><//>
      <${Field} label="Açıklama (isteğe bağlı)" id="pe-desc"><textarea id="pe-desc" className="inp" rows="2" value=${p.description || ''} onChange=${e => setP({ ...p, description: e.target.value })}></textarea><//>
      ${p.days.map((d, di) => html`<div className="card" key=${d.id}>
        <button className="day-toggle" onClick=${() => setOpen(open === d.id ? null : d.id)} aria-expanded=${open === d.id}>
          <span className="grow"><span className="card-eyebrow">Gün ${di + 1}${d.weekday ? ' · ' + WD_LONG[d.weekday] : ''}</span><span className="card-title sm">${d.name || 'Adsız gün'}</span><span className="muted small">${d.items.length} egzersiz</span></span>
          <${Icon} n=${open === d.id ? 'up' : 'down'} />
        </button>
        ${open === d.id ? html`<div className="stack sm-gap">
          <${Field} label="Gün adı" id=${'dn-' + d.id}><input id=${'dn-' + d.id} className="inp" value=${d.name} onChange=${e => updDay(d.id, x => ({ ...x, name: e.target.value }))} /><//>
          <div className="field"><span className="field-label">Haftanın günü (isteğe bağlı)</span>
            <${Chips} value=${d.weekday} onChange=${(v) => updDay(d.id, x => ({ ...x, weekday: v }))} options=${[1, 2, 3, 4, 5, 6, 7].map(k => ({ k, l: WD_SHORT[k] }))} />
          </div>
          ${d.items.map((it, ii) => { const def = getEx(it.exId); return html`<div className="item-ed" key=${it.id}>
            <div className="item-ed-top">
              <span className="grow"><b>${def.name}</b><span className="muted small"> · ${MUSCLES[def.muscle] || ''}</span></span>
              <button className="icon-btn sm" aria-label="Yukarı" disabled=${ii === 0} onClick=${() => move(d.id, it.id, -1)}><${Icon} n="up" s=${18} /></button>
              <button className="icon-btn sm" aria-label="Aşağı" disabled=${ii === d.items.length - 1} onClick=${() => move(d.id, it.id, 1)}><${Icon} n="down" s=${18} /></button>
              <button className="icon-btn sm" aria-label="Kaldır" onClick=${() => updDay(d.id, x => ({ ...x, items: x.items.filter(y => y.id !== it.id) }))}><${Icon} n="trash" s=${18} /></button>
            </div>
            <div className="item-ed-grid">
              <label className="mini-f"><span>Set</span><${NumInput} decimal=${false} value=${it.sets} label="Set" onChange=${v => updItem(d.id, it.id, { sets: clamp(v || 1, 1, 20) })} /></label>
              <label className="mini-f"><span>Hedef</span><input className="inp" value=${it.reps || ''} placeholder="8-12" aria-label="Tekrar hedefi" onChange=${e => updItem(d.id, it.id, { reps: e.target.value })} /></label>
              <label className="mini-f"><span>${def.type === 'wr' || def.type === 'bw' ? 'Kg' : 'Not'}</span>${def.type === 'wr' || def.type === 'bw' ? html`<${NumInput} value=${it.weight} label="Ağırlık" placeholder="–" onChange=${v => updItem(d.id, it.id, { weight: v })} />` : html`<input className="inp" value=${it.note || ''} aria-label="Not" onChange=${e => updItem(d.id, it.id, { note: e.target.value })} />`}</label>
              <label className="mini-f"><span>Dinlenme</span><select className="inp" value=${it.rest} aria-label="Dinlenme" onChange=${e => updItem(d.id, it.id, { rest: +e.target.value })}>
                ${[0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300].map(v => html`<option key=${v} value=${v}>${v ? fmtDur(v) : 'yok'}</option>`)}
              </select></label>
            </div>
          </div>`; })}
          <div className="btn-row">
            <button className="btn ghost" onClick=${() => addEx(d.id)}><${Icon} n="plus" s=${16} /> Egzersiz ekle</button>
            ${p.days.length > 1 ? html`<button className="btn ghost danger-text" onClick=${() => setP(x => ({ ...x, days: x.days.filter(y => y.id !== d.id) }))}>Günü sil</button>` : null}
          </div>
        </div>` : null}
      </div>`)}
      <button className="btn ghost block" onClick=${() => { const nd = { id: uid('d'), name: 'Gün ' + String.fromCharCode(65 + p.days.length), weekday: null, items: [] }; setP({ ...p, days: [...p.days, nd] }); setOpen(nd.id); }}><${Icon} n="plus" s=${16} /> Gün ekle</button>
    </div>
    <div className="sheet-foot"><button className="btn primary block lg" onClick=${save}>Kaydet</button></div>
  </div>`;
}

function TemplatesSheet({ close, dismiss }) {
  const add = (t) => {
    const p = templateToProgram(t);
    putDoc('programs', p);
    if (!settings().activeProgramId) saveSettings({ activeProgramId: p.id });
    toast(`“${t.name}” programlarınıza eklendi`);
    close(); push('program', { id: p.id });
  };
  return html`<div className="sheet-col">
    <${SheetHead} title="Hazır şablonlar" sub="Ekledikten sonra dilediğiniz gibi düzenleyebilirsiniz" onClose=${dismiss} />
    <div className="sheet-body stack">
      ${PROGRAM_TEMPLATES.map(t => html`<div className="card" key=${t.key}>
        <div className="card-eyebrow">${t.level} · haftada ${t.perWeek} gün</div>
        <div className="card-title">${t.name}</div>
        <p className="muted small">${t.description}</p>
        ${t.days.map(d => html`<div className="tpl-day" key=${d.name}><b>${d.name}</b><span>${d.items.map(i => getEx(i[0]).name).join(' · ')}</span></div>`)}
        <button className="btn primary sm" onClick=${() => add(t)}><${Icon} n="plus" s=${14} /> Programlarıma ekle</button>
      </div>`)}
    </div>
  </div>`;
}

function AIProgramSheet({ close, dismiss }) {
  const [f, setF] = useState({ goal: 'hypertrophy', level: 'mid', days: 4, minutes: 60, equip: 'gym', focus: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [res, setRes] = useState(null);
  const ctl = useRef(null);
  const GOALS_P = [{ k: 'hypertrophy', l: 'Kas gelişimi' }, { k: 'strength', l: 'Güç' }, { k: 'fatloss', l: 'Yağ yakımı' }, { k: 'general', l: 'Genel fitness' }, { k: 'endurance', l: 'Dayanıklılık' }];
  const LEVELS = [{ k: 'beg', l: 'Başlangıç' }, { k: 'mid', l: 'Orta' }, { k: 'adv', l: 'İleri' }];
  const EQUIPS = [{ k: 'gym', l: 'Tam donanımlı salon' }, { k: 'home', l: 'Ev: dambıl + bank' }, { k: 'bw', l: 'Sadece vücut ağırlığı' }];
  const run = async () => {
    setBusy(true); setErr(''); setRes(null);
    ctl.current = new AbortController();
    const exList = Object.values(allExercises()).map(e => `${e.id}: ${e.name} [${MUSCLES[e.muscle] || ''}, ${EQUIPMENT[e.equipment] || ''}]`).join('\n');
    const pr = profile();
    const prompt = `Sen sertifikalı bir kuvvet ve kondisyon antrenörüsün. Aşağıdaki kişiye haftalık bir antrenman programı hazırla.
Hedef: ${GOALS_P.find(g => g.k === f.goal).l}. Seviye: ${LEVELS.find(l => l.k === f.level).l}. Haftada ${f.days} gün, antrenman başına yaklaşık ${f.minutes} dakika.
Ekipman: ${EQUIPS.find(e => e.k === f.equip).l}.${f.focus ? ' Öncelikli bölge: ' + f.focus + '.' : ''}${f.notes ? ' Notlar/sakatlıklar: ' + f.notes + '.' : ''}
${pr ? `Kişi: ${pr.sex === 'f' ? 'kadın' : 'erkek'}, ${ageOf(pr)} yaş, ${latestWeight()} kg, ${pr.heightCm} cm.` : ''}
YALNIZCA aşağıdaki listedeki egzersiz kimliklerini (exId) kullan:
${exList}
Kurallar: her gün için 4-8 egzersiz; set 1-6; reps "8-12", "5", "45 sn" veya "20 dk" gibi kısa metin; rest saniye (0-300). weekday 1=Pazartesi … 7=Pazar, günleri haftaya dengeli yay. Açıklamayı Türkçe ve en fazla 2 cümle yaz; ilerleme (progresif yüklenme) önerisini açıklamaya ekle.
Yalnızca şu JSON'u döndür:
{"name":"","description":"","days":[{"name":"","weekday":1,"items":[{"exId":"","sets":3,"reps":"8-12","rest":90,"note":""}]}]}`;
    try {
      const v = await AI.json(prompt, { signal: ctl.current.signal });
      const all = allExercises();
      const days = (v && Array.isArray(v.days) ? v.days : []).map((d, i) => ({
        id: uid('d'), name: String(d.name || `Gün ${i + 1}`).slice(0, 40), weekday: clamp(parseInt(d.weekday) || 0, 0, 7) || null,
        items: (d.items || []).filter(it => all[it.exId]).map(it => ({ id: uid('i'), exId: it.exId, sets: clamp(parseInt(it.sets) || 3, 1, 10), reps: String(it.reps || '8-12').slice(0, 12), rest: clamp(parseInt(it.rest) || 90, 0, 600), weight: null, note: String(it.note || '').slice(0, 80) }))
      })).filter(d => d.items.length);
      if (!days.length) throw { code: 'invalid_json' };
      setRes({ id: uid('pg_'), name: String(v.name || 'Claude programı').slice(0, 60), description: String(v.description || '').slice(0, 400), source: 'ai', createdAt: Date.now(), days });
    } catch (e) { const m = aiError(e); if (m) setErr(m); }
    finally { setBusy(false); }
  };
  const save = () => {
    putDoc('programs', res);
    saveSettings({ activeProgramId: res.id });
    toast('Program kaydedildi ve aktif yapıldı');
    close(); push('program', { id: res.id });
  };
  return html`<div className="sheet-col">
    <${SheetHead} title="Claude ile program" sub="Hedefinize ve takviminize göre" onClose=${dismiss} />
    <div className="sheet-body stack">
      ${!AI.available() ? html`<div className="notice warn"><${Icon} n="info" s=${18} /> ${aiError({ code: 'no_ai' })}</div>` : null}
      ${res ? html`<div className="stack">
        <div className="card"><div className="card-eyebrow">Önizleme</div><div className="card-title">${res.name}</div><p className="muted small">${res.description}</p></div>
        ${res.days.map(d => html`<div className="card" key=${d.id}>
          <div className="card-eyebrow">${d.weekday ? WD_LONG[d.weekday] : 'Dönüşümlü'}</div><div className="card-title sm">${d.name}</div>
          ${settings().warmup !== false && d.warmup !== false ? html`<div className="warm-line"><${Icon} n="bolt" s=${15} /> Isınma dahil · ~${warmupMinutes(WARMUP_ITEMS)} dk · şınav hedefi bugün <b>${warmupPushTarget().target}</b></div>` : null}
        <ol className="day-items">${d.items.map(it => html`<li key=${it.id}><span>${getEx(it.exId).name}</span><span className="mono">${it.sets} × ${it.reps}</span></li>`)}</ol>
        </div>`)}
      </div>` : html`<div className="stack">
        <div className="field"><span className="field-label">Hedef</span><${Chips} value=${f.goal} onChange=${v => v && setF({ ...f, goal: v })} options=${GOALS_P} /></div>
        <div className="field"><span className="field-label">Seviye</span><${Chips} value=${f.level} onChange=${v => v && setF({ ...f, level: v })} options=${LEVELS} /></div>
        <div className="field"><span className="field-label">Haftada kaç gün?</span><${Chips} value=${f.days} onChange=${v => v && setF({ ...f, days: v })} options=${[2, 3, 4, 5, 6].map(k => ({ k, l: k + ' gün' }))} /></div>
        <div className="field"><span className="field-label">Antrenman süresi</span><${Chips} value=${f.minutes} onChange=${v => v && setF({ ...f, minutes: v })} options=${[30, 45, 60, 75, 90].map(k => ({ k, l: k + ' dk' }))} /></div>
        <div className="field"><span className="field-label">Ekipman</span><${Chips} value=${f.equip} onChange=${v => v && setF({ ...f, equip: v })} options=${EQUIPS} /></div>
        <${Field} label="Öncelikli bölge (isteğe bağlı)" id="ai-focus"><input id="ai-focus" className="inp" value=${f.focus} placeholder="Örn. omuz ve sırt" onChange=${e => setF({ ...f, focus: e.target.value })} /><//>
        <${Field} label="Sakatlık veya notlar (isteğe bağlı)" id="ai-notes"><textarea id="ai-notes" className="inp" rows="2" value=${f.notes} placeholder="Örn. bel fıtığı, squat yapamıyorum" onChange=${e => setF({ ...f, notes: e.target.value })}></textarea><//>
      </div>`}
      ${err ? html`<div className="notice bad">${err}</div>` : null}
    </div>
    <div className="sheet-foot">
      ${busy ? html`<div className="btn-row"><div className="thinking grow"><span className="spin"></span> Claude programı hazırlıyor…</div><button className="btn ghost" onClick=${() => ctl.current && ctl.current.abort()}>Durdur</button></div>`
      : res ? html`<div className="btn-row"><button className="btn ghost" onClick=${() => setRes(null)}>Yeniden</button><button className="btn primary grow" onClick=${save}>Programı kaydet</button></div>`
        : html`<button className="btn primary block lg" disabled=${!AI.available()} onClick=${run}><${Icon} n="spark" s=${18} /> Program oluştur</button>`}
    </div>
  </div>`;
}

/* ---------- egzersiz kütüphanesi ---------- */
function useExerciseList(q, grp, m) {
  return useMemo(() => {
    const inGrp = grp ? new Set((BODY_GROUPS.find(g => g.k === grp) || {}).m || []) : null;
    return Object.values(allExercises())
      .filter(e => (!m || e.muscle === m || (e.muscle === 'mobility' && musclesOf(e).primary.includes(m))) && (!inGrp || inGrp.has(e.muscle)))
      .map(e => ({ e, s: q ? matchScore(e.name + ' ' + (e.en || ''), q) : 1 }))
      .filter(x => x.s > 0).sort((a, b) => b.s - a.s || a.e.name.localeCompare(b.e.name, 'tr')).map(x => x.e);
  }, [q, grp, m, Store.v]);
}
const MUSCLE_ORDER = Object.keys(MUSCLES);
function groupByMuscle(list) {
  const by = {};
  for (const e of list) (by[e.muscle] = by[e.muscle] || []).push(e);
  return MUSCLE_ORDER.filter(k => by[k]).map(k => ({ k, l: MUSCLES[k], items: by[k] }));
}
function ExRow({ e, onClick }) {
  return html`<button className="row tap ex-row" onClick=${onClick}>
    <${MiniMap} ex=${e} />
    <span className="row-main"><span className="row-title">${e.name}</span><span className="row-sub">${muscleLine(e)}${e.builtin ? '' : ' · özel'}</span></span>
    <span className="row-chev"><${Icon} n="right" s=${18} /></span>
  </button>`;
}
function LibraryPane() {
  useStore();
  const [q, setQ] = useState('');
  const [grp, setGrp] = useState(null);
  const [m, setM] = useState(null);
  const list = useExerciseList(q, grp, m);
  const pickMuscle = (k) => { setGrp(null); setM(m === k ? null : k); };
  const groups = q ? null : groupByMuscle(list);
  return html`<div className="pad stack">
    <div className="search"><${Icon} n="search" s=${18} /><input className="inp bare" type="search" placeholder="Egzersiz ara (Türkçe veya İngilizce)" value=${q} onChange=${e => setQ(e.target.value)} aria-label="Egzersiz ara" /></div>
    <div className="hscroll"><${Chips} value=${grp} onChange=${v => { setGrp(v); setM(null); }} options=${BODY_GROUPS.map(g => ({ k: g.k, l: g.l }))} /></div>
    ${!q ? html`<div className="card lib-map">
      <${BodyMap} primary=${m ? [m] : (grp ? (BODY_GROUPS.find(g => g.k === grp) || {}).m || [] : [])} onPick=${pickMuscle} />
      <div className="lib-map-hint">${m ? html`<span className="filter-pill">${MUSCLES[m]} <button aria-label="Filtreyi kaldır" onClick=${() => setM(null)}><${Icon} n="x" s=${14} w=${2.4} /></button></span>` : 'Bir kasa dokun: o bölgeyi çalıştıran hareketler listelenir'}</div>
    </div>` : null}
    <div className="row-between"><span className="muted small">${list.length} egzersiz</span><button className="link" onClick=${() => openSheet(CustomExerciseSheet, {})}><${Icon} n="plus" s=${16} /> Özel egzersiz</button></div>
    ${groups ? groups.map(g => html`<div key=${g.k}>
      <div className="grp-head"><h3>${g.l}</h3><span>${g.items.length} hareket</span></div>
      <div className="list">${g.items.map(e => html`<${ExRow} key=${e.id} e=${e} onClick=${() => push('exercise', { id: e.id })} />`)}</div>
    </div>`) : html`<div className="list">${list.map(e => html`<${ExRow} key=${e.id} e=${e} onClick=${() => push('exercise', { id: e.id })} />`)}</div>`}
    ${!list.length ? html`<${Empty} icon="search" title="Sonuç yok" body="Başka bir isim deneyin ya da özel egzersiz oluşturun." />` : null}
  </div>`;
}

function ExercisePicker({ onPick, close, dismiss, single }) {
  useStore();
  const [q, setQ] = useState('');
  const [m, setM] = useState(null);
  const [sel, setSel] = useState([]);
  const recent = useMemo(() => {
    const seen = []; for (const s of sessionsSorted().slice(0, 15)) for (const ex of s.exercises) if (!seen.includes(ex.exId)) seen.push(ex.exId);
    return seen.slice(0, 8);
  }, []);
  const list = useExerciseList(q, m, null);
  const tog = (id) => { if (single) { onPick([id]); close(); return; } setSel(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]); };
  const showRecent = !q && !m && recent.length;
  return html`<div className="sheet-col">
    <${SheetHead} title="Egzersiz seç" onClose=${dismiss} />
    <div className="sheet-body stack">
      <div className="search"><${Icon} n="search" s=${18} /><input className="inp bare" type="search" placeholder="Ara" value=${q} onChange=${e => setQ(e.target.value)} aria-label="Egzersiz ara" /></div>
      <div className="hscroll"><${Chips} value=${m} onChange=${setM} options=${BODY_GROUPS.map(g => ({ k: g.k, l: g.l }))} /></div>
      ${showRecent ? html`<div><div className="label-sm">Son kullanılanlar</div><div className="list">${recent.map(id => { const e = getEx(id); return html`<${PickRow} key=${'r' + id} e=${e} on=${sel.includes(id)} onClick=${() => tog(id)} />`; })}</div></div>` : null}
      ${q ? html`<div className="list">${list.map(e => html`<${PickRow} key=${e.id} e=${e} on=${sel.includes(e.id)} onClick=${() => tog(e.id)} />`)}</div>`
        : groupByMuscle(list).map(g => html`<div key=${g.k}><div className="grp-head"><h3>${g.l}</h3><span>${g.items.length}</span></div><div className="list">${g.items.map(e => html`<${PickRow} key=${e.id} e=${e} on=${sel.includes(e.id)} onClick=${() => tog(e.id)} />`)}</div></div>`)}
      <button className="btn ghost block" onClick=${() => openSheet(CustomExerciseSheet, { onSaved: (ex) => tog(ex.id) })}><${Icon} n="plus" s=${16} /> Listede yok mu? Özel egzersiz oluştur</button>
    </div>
    ${!single ? html`<div className="sheet-foot"><button className="btn primary block lg" disabled=${!sel.length} onClick=${() => { onPick(sel); close(); }}>${sel.length ? `${sel.length} egzersiz ekle` : 'Egzersiz seçin'}</button></div>` : null}
  </div>`;
}
function PickRow({ e, on, onClick }) {
  return html`<button className=${'row tap pick ex-row' + (on ? ' on' : '')} onClick=${onClick} aria-pressed=${on}>
    <${MiniMap} ex=${e} />
    <span className="row-main"><span className="row-title">${e.name}</span><span className="row-sub">${muscleLine(e)}</span></span>
    <span className=${'checkbox' + (on ? ' on' : '')}>${on ? html`<${Icon} n="check" s=${16} w=${2.4} />` : null}</span>
  </button>`;
}

function CustomExerciseSheet({ ex, onSaved, close, dismiss }) {
  const [f, setF] = useState(() => ex ? { ...ex } : { name: '', muscle: 'chest', equipment: 'dumbbell', type: 'wr', cue: '' });
  const save = () => {
    if (!f.name.trim()) { toast('Egzersiz adı girin', 'bad'); return; }
    const doc = { id: ex ? ex.id : uid('cx_'), name: f.name.trim(), en: '', muscle: f.muscle, equipment: f.equipment, type: f.type, cue: f.cue || '', secondary: [], met: f.type === 'dt' || f.type === 't' ? 7 : null, builtin: false, createdAt: ex ? ex.createdAt : Date.now() };
    putDoc('exercises', doc); toast('Egzersiz kaydedildi'); close(); onSaved && onSaved(doc);
  };
  return html`<div className="sheet-col">
    <${SheetHead} title=${ex ? 'Egzersizi düzenle' : 'Özel egzersiz'} onClose=${dismiss} />
    <div className="sheet-body stack">
      <${Field} label="Ad" id="cx-name"><input id="cx-name" className="inp" value=${f.name} placeholder="Örn. Kablo Y-raise" onChange=${e => setF({ ...f, name: e.target.value })} /><//>
      <div className="field"><span className="field-label">Ana kas grubu</span><${Chips} value=${f.muscle} onChange=${v => v && setF({ ...f, muscle: v })} options=${Object.entries(MUSCLES).map(([k, l]) => ({ k, l }))} /></div>
      <div className="field"><span className="field-label">Ekipman</span><${Chips} value=${f.equipment} onChange=${v => v && setF({ ...f, equipment: v })} options=${Object.entries(EQUIPMENT).map(([k, l]) => ({ k, l }))} /></div>
      <div className="field"><span className="field-label">Kayıt tipi</span><${Chips} value=${f.type} onChange=${v => v && setF({ ...f, type: v })} options=${Object.entries(EX_TYPES).map(([k, l]) => ({ k, l }))} /></div>
      <${Field} label="Teknik notu (isteğe bağlı)" id="cx-cue"><textarea id="cx-cue" className="inp" rows="3" value=${f.cue} onChange=${e => setF({ ...f, cue: e.target.value })}></textarea><//>
    </div>
    <div className="sheet-foot"><button className="btn primary block lg" onClick=${save}>Kaydet</button></div>
  </div>`;
}

function ExerciseScreen({ id }) {
  useStore();
  const e = getEx(id);
  const rec = exerciseRecords(id);
  const type = e.type;
  const [metric, setMetric] = useState(type === 'wr' ? 'e1rm' : type === 'bw' ? 'reps' : type === 't' ? 'time' : 'dist');
  const pts = rec.history.slice().reverse().map(h => {
    const b = bestOf(h.sets);
    const y = metric === 'e1rm' ? b.e1rm : metric === 'weight' ? b.weight : metric === 'volume' ? b.volume : metric === 'reps' ? b.reps : metric === 'time' ? b.time / 60 : b.dist;
    return { x: h.date, y: round(y, 1) };
  }).filter(p => p.y > 0);
  const metricOpts = type === 'wr' ? [{ k: 'e1rm', l: 'Tahmini 1RM' }, { k: 'weight', l: 'En ağır' }, { k: 'volume', l: 'Hacim' }]
    : type === 'bw' ? [{ k: 'reps', l: 'Tekrar' }, { k: 'e1rm', l: '1RM (+kg)' }, { k: 'volume', l: 'Hacim' }]
      : type === 't' ? [{ k: 'time', l: 'Süre (dk)' }] : [{ k: 'dist', l: 'Mesafe' }, { k: 'time', l: 'Süre (dk)' }];
  const unit = metric === 'reps' ? 'tekrar' : metric === 'time' ? 'dk' : metric === 'dist' ? 'km' : 'kg';
  const del = async () => {
    if (await confirmDialog({ title: 'Egzersiz silinsin mi?', body: 'Geçmiş kayıtlarınız korunur ama bu egzersiz listelerden kalkar.', confirmText: 'Sil', danger: true })) { delDoc('exercises', id); back(); }
  };
  return html`<div className="screen">
    <${Header} title=${e.name} hasBack right=${!e.builtin && Store.s.exercises[id] ? html`<button className="icon-btn" aria-label="Düzenle" onClick=${() => openSheet(CustomExerciseSheet, { ex: e })}><${Icon} n="edit" /></button>` : null} />
    <div className="pad stack">
      <div className="chips static">
        <span className="chip on">${MUSCLES[e.muscle] || 'Diğer'}</span>
        ${(e.secondary || []).map(s => html`<span className="chip" key=${s}>${MUSCLES[s]}</span>`)}
        <span className="chip">${EQUIPMENT[e.equipment] || ''}</span>
      </div>
      ${e.en ? html`<div className="muted small">${e.en}</div>` : null}
      <${MoveDemo} exId=${id} />
      <${MuscleCard} ex=${e} />
      <${FormTips} ex=${e} />
      <div className="stats3">
        ${type === 'wr' || type === 'bw' ? html`
          <${Stat} label="Tahmini 1RM" value=${rec.e1rm ? fmt(rec.e1rm, 1) : '–'} unit=${rec.e1rm ? ' kg' : ''} sub=${rec.best ? fmtSet(rec.best, type) : null} />
          <${Stat} label=${type === 'bw' ? 'En çok tekrar' : 'En ağır'} value=${type === 'bw' ? (rec.reps || '–') : (rec.weight ? fmtKg(rec.weight) : '–')} unit=${type === 'bw' ? '' : rec.weight ? ' kg' : ''} />
          <${Stat} label="Antrenman" value=${rec.sessions} />` : html`
          <${Stat} label=${type === 't' ? 'En uzun' : 'En uzun mesafe'} value=${type === 't' ? (rec.time ? fmtDur(rec.time) : '–') : (rec.dist ? fmt(rec.dist, 2) : '–')} unit=${type === 'dt' && rec.dist ? ' km' : ''} />
          <${Stat} label="Antrenman" value=${rec.sessions} />
          <${Stat} label="Son" value=${rec.history[0] ? fmtDateShort(rec.history[0].date) : '–'} />`}
      </div>
      <div className="card">
        <div className="row-between"><div className="card-title sm">İlerleme</div>${metricOpts.length > 1 ? html`<${Segmented} small value=${metric} onChange=${setMetric} options=${metricOpts} />` : null}</div>
        <${LineChart} points=${pts} unit=${unit} fmtY=${(v) => fmt(v, metric === 'dist' ? 1 : 0)} emptyText="Bu egzersizi kaydettikçe grafik oluşur" />
      </div>
      ${type === 'wr' && rec.e1rm ? html`<div className="card">
        <div className="card-title sm">Yüzde tablosu</div>
        <div className="muted small">Tahmini 1RM ${fmt(rec.e1rm, 1)} kg üzerinden, 2,5 kg'a yuvarlanmış</div>
        <div className="pct-grid">${[[95, 2], [90, 4], [85, 6], [80, 8], [75, 10], [70, 12], [65, 15], [60, 18]].map(([p, r]) => html`<div key=${p} className="pct"><span className="pct-p">%${p}</span><b className="mono">${fmt(Math.round(rec.e1rm * p / 100 / 2.5) * 2.5, 1)} kg</b><span className="muted small">≈ ${r} tekrar</span></div>`)}</div>
      </div>` : null}
      <${Section} title="Geçmiş">
        ${rec.history.length ? rec.history.slice(0, 30).map(h => html`<div className="hist" key=${h.sid}>
          <div className="hist-head"><b>${fmtDate(h.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</b><span className="muted small">${h.name}</span></div>
          <div className="hist-sets">${h.sets.map((st, i) => html`<span key=${i} className="mono">${fmtSet(st, type)}</span>`)}</div>
        </div>`) : html`<div className="muted">Henüz kayıt yok.</div>`}
      <//>
      ${!e.builtin && Store.s.exercises[id] ? html`<button className="btn ghost danger-text block" onClick=${del}>Egzersizi sil</button>` : null}
    </div>
  </div>`;
}

/* ---------- geçmiş ---------- */
function HistoryPane() {
  useStore();
  const list = sessionsSorted();
  if (!list.length) return html`<div className="pad"><${Empty} icon="clock" title="Henüz antrenman kaydı yok" body="Bitirdiğiniz her antrenman burada tarih, süre, hacim ve rekorlarla listelenir." /></div>`;
  const groups = [];
  for (const s of list) {
    const k = fmtDate(s.start, { month: 'long', year: 'numeric' });
    let g = groups[groups.length - 1];
    if (!g || g.k !== k) { g = { k, items: [] }; groups.push(g); }
    g.items.push(s);
  }
  return html`<div className="pad stack">${groups.map(g => html`<${Section} key=${g.k} title=${g.k} action=${html`<span className="muted small">${g.items.length} antrenman</span>`}>
    <div className="stack sm-gap">${g.items.map(s => html`<${SessionCard} key=${s.id} s=${s} />`)}</div>
  <//>`)}</div>`;
}
function SessionCard({ s }) {
  const st = sessionStats(s);
  return html`<button className="card tap sess" onClick=${() => push('session', { id: s.id })}>
    <div className="sess-top"><span className="card-title sm">${s.name}</span>${(s.prs || []).length ? html`<span className="pill gold"><${Icon} n="trophy" s=${13} /> ${s.prs.length} rekor</span>` : null}</div>
    <div className="muted small">${fmtDate(s.start, { weekday: 'long', day: 'numeric', month: 'long' })} · ${fmtTime(s.start)}</div>
    <div className="sess-stats mono"><span><${Icon} n="clock" s=${14} /> ${fmtDurWords(st.dur)}</span><span>${st.sets} set</span><span>${fmt(st.volume)} kg</span></div>
    <div className="sess-ex">${s.exercises.map(ex => getEx(ex.exId).name).join(' · ')}</div>
  </button>`;
}
function SessionScreen({ id }) {
  useStore();
  const s = Store.s.sessions[id];
  if (!s) return html`<div className="screen"><${Header} title="Antrenman" hasBack /><div className="pad"><${Empty} title="Kayıt bulunamadı" /></div></div>`;
  const st = sessionStats(s);
  const del = async () => {
    if (await confirmDialog({ title: 'Antrenman silinsin mi?', body: 'Bu kayıt ve içindeki tüm setler kalıcı olarak silinir.', confirmText: 'Sil', danger: true })) { delDoc('sessions', id); back(); toast('Antrenman silindi'); }
  };
  const toProgram = () => {
    const p = { id: uid('pg_'), name: s.name, description: `${fmtDate(s.start)} antrenmanından oluşturuldu.`, source: 'user', createdAt: Date.now(), days: [{ id: uid('d'), name: s.name, weekday: null, items: s.exercises.map(ex => ({ id: uid('i'), exId: ex.exId, sets: ex.sets.filter(isWork).length || 3, reps: ex.target || '', rest: ex.rest || 90, weight: bestOf(ex.sets.filter(isWork)).weight || null, note: '' })) }] };
    putDoc('programs', p); toast('Program olarak kaydedildi'); push('program', { id: p.id });
  };
  return html`<div className="screen">
    <${Header} title=${s.name} hasBack right=${html`<button className="icon-btn" aria-label="Düzenle" onClick=${() => openSheet(SessionEditSheet, { id }, { full: true })}><${Icon} n="edit" /></button>`} />
    <div className="pad stack">
      <div className="muted">${fmtDate(s.start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${fmtTime(s.start)}–${fmtTime(s.end)}</div>
      <div className="stats4">
        <${Stat} label="Süre" value=${fmtDurWords(st.dur)} />
        <${Stat} label="Set" value=${st.sets} />
        <${Stat} label="Hacim" value=${fmt(st.volume)} unit=" kg" />
        <${Stat} label="Yakılan" value=${'~' + fmt(s.kcal || sessionKcal(s))} unit=" kcal" />
      </div>
      ${(s.prs || []).length ? html`<div className="card gold-card"><div className="card-title sm"><${Icon} n="trophy" s=${18} /> Kişisel rekorlar</div>
        ${s.prs.map((p, i) => html`<div key=${i} className="pr-line"><span>${getEx(p.exId).name}</span><span className="mono">${PR_LABEL[p.kind]}: ${p.kind === 'time' ? fmtDur(p.value) : fmt(p.value, 2)}${p.kind === 'reps' ? '' : p.kind === 'dist' ? ' km' : p.kind === 'time' ? '' : ' kg'}</span></div>`)}
      </div>` : null}
      ${s.exercises.map((ex, i) => { const def = getEx(ex.exId); let n = 0; return html`<div className="card" key=${i}>
        <button className="linkish card-title sm" onClick=${() => push('exercise', { id: ex.exId })}>${def.name}</button>
        <table className="sets-table"><tbody>${ex.sets.map((st, j) => { if (st.kind !== 'w') n++; return html`<tr key=${j}><td className="set-n">${st.kind === 'w' ? 'I' : st.kind === 'd' ? 'D' : st.kind === 'f' ? 'T' : n}</td><td className="mono">${fmtSet(st, def.type)}</td><td className="muted small right">${st.rpe ? 'RPE ' + st.rpe : def.type === 'wr' && st.r ? '1RM ≈ ' + fmt(e1rm(st.w, st.r), 1) : ''}</td></tr>`; })}</tbody></table>
        ${ex.note ? html`<div className="muted small">Not: ${ex.note}</div>` : null}
      </div>`; })}
      ${s.notes ? html`<div className="card"><div className="card-title sm">Notlar</div><p>${s.notes}</p></div>` : null}
      <div className="btn-row">
        <button className="btn primary grow" disabled=${!!activeWorkout()} onClick=${() => repeatSession(s)}><${Icon} n="repeat" s=${16} /> Tekrarla</button>
        <button className="btn ghost grow" onClick=${toProgram}>Program yap</button>
      </div>
      <button className="btn ghost danger-text block" onClick=${del}><${Icon} n="trash" s=${16} /> Antrenmanı sil</button>
    </div>
  </div>`;
}
function SessionEditSheet({ id, close, dismiss }) {
  const orig = Store.s.sessions[id];
  const [s, setS] = useState(() => clone(orig));
  const [date, setDate] = useState(() => dayKey(orig.start));
  const [time, setTime] = useState(() => fmtTime(orig.start));
  const [mins, setMins] = useState(() => Math.round((orig.end - orig.start) / 60000));
  const updSet = (ei, si, patch) => setS(x => { const y = clone(x); Object.assign(y.exercises[ei].sets[si], patch); return y; });
  const save = () => {
    const [hh, mm] = time.split(':').map(Number);
    const d = parseDay(date); d.setHours(hh || 0, mm || 0, 0, 0);
    const start = d.getTime(), end = start + Math.max(1, mins || 1) * 60000;
    const exercises = s.exercises.map(ex => ({ ...ex, sets: ex.sets.filter(st => st.r || st.w || st.t || st.d) })).filter(ex => ex.sets.length);
    const doc = { ...s, start, end, exercises };
    const st = sessionStats(doc); doc.volume = st.volume; doc.sets = st.sets; doc.kcal = sessionKcal(doc);
    putDoc('sessions', doc); toast('Antrenman güncellendi'); close();
  };
  return html`<div className="sheet-col">
    <${SheetHead} title="Antrenmanı düzenle" onClose=${dismiss} />
    <div className="sheet-body stack">
      <${Field} label="Ad" id="se-name"><input id="se-name" className="inp" value=${s.name} onChange=${e => setS({ ...s, name: e.target.value })} /><//>
      <div className="grid3">
        <${Field} label="Tarih" id="se-date"><input id="se-date" type="date" className="inp" value=${date} onChange=${e => setDate(e.target.value)} /><//>
        <${Field} label="Başlangıç" id="se-time"><input id="se-time" type="time" className="inp" value=${time} onChange=${e => setTime(e.target.value)} /><//>
        <${Field} label="Süre (dk)" id="se-min"><${NumInput} id="se-min" decimal=${false} value=${mins} onChange=${setMins} /><//>
      </div>
      ${s.exercises.map((ex, ei) => { const def = getEx(ex.exId); return html`<div className="card" key=${ei}>
        <div className="card-title sm">${def.name}</div>
        ${ex.sets.map((st, si) => html`<div className="edit-set" key=${si}>
          <span className="set-n">${si + 1}</span>
          ${def.type === 'wr' || def.type === 'bw' ? html`
            <${NumInput} value=${st.w} label="kg" placeholder="kg" onChange=${v => updSet(ei, si, { w: v })} />
            <${NumInput} decimal=${false} value=${st.r} label="tekrar" placeholder="tekrar" onChange=${v => updSet(ei, si, { r: v })} />`
          : def.type === 'dt' ? html`
            <${NumInput} value=${st.d} label="km" placeholder="km" onChange=${v => updSet(ei, si, { d: v })} />
            <${NumInput} value=${st.t ? round(st.t / 60, 1) : null} label="dk" placeholder="dk" onChange=${v => updSet(ei, si, { t: v == null ? null : Math.round(v * 60) })} />`
          : html`<${NumInput} decimal=${false} value=${st.t} label="saniye" placeholder="sn" onChange=${v => updSet(ei, si, { t: v })} />`}
          <button className="icon-btn sm" aria-label="Seti sil" onClick=${() => setS(x => { const y = clone(x); y.exercises[ei].sets.splice(si, 1); return y; })}><${Icon} n="trash" s=${18} /></button>
        </div>`)}
      </div>`; })}
      <${Field} label="Notlar" id="se-notes"><textarea id="se-notes" className="inp" rows="3" value=${s.notes || ''} onChange=${e => setS({ ...s, notes: e.target.value })}></textarea><//>
    </div>
    <div className="sheet-foot"><button className="btn primary block lg" onClick=${save}>Kaydet</button></div>
  </div>`;
}

/* ---------- canlı antrenman ---------- */
let audioCtx = null;
function ensureAudio() {
  try { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch { }
}
function beep() {
  if (!settings().sound || !audioCtx) return;
  try {
    const t0 = audioCtx.currentTime;
    [0, 0.22, 0.44].forEach((dt, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = i === 2 ? 1320 : 880;
      g.gain.setValueAtTime(0.0001, t0 + dt); g.gain.exponentialRampToValueAtTime(0.35, t0 + dt + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.18);
      o.connect(g); g.connect(audioCtx.destination); o.start(t0 + dt); o.stop(t0 + dt + 0.2);
    });
  } catch { }
  try { navigator.vibrate && navigator.vibrate([120, 80, 120]); } catch { }
}
function updActive(fn, immediate) {
  const a = activeWorkout(); if (!a) return;
  const n = clone(a); fn(n); saveActive(n, immediate);
}

function ActiveWorkout() {
  const s = useStore();
  const a = s.meta.active;
  const now = useNow(1000, !!a);
  const scroller = useRef(null);
  useEffect(() => {
    let lock = null;
    native({ type: 'awake', on: true });
    (async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { } })();
    return () => { native({ type: 'awake', on: false }); try { lock && lock.release(); } catch { } };
  }, []);
  // dinlenme bitişi
  const fired = useRef(null);
  useEffect(() => {
    if (a && a.restEnd && now >= a.restEnd && fired.current !== a.restEnd) {
      fired.current = a.restEnd; beep(); toast('Dinlenme bitti — sıradaki set');
      updActive(x => { x.restEnd = null; }, true);
    }
  }, [now, a && a.restEnd]);
  const exKey = a ? a.exercises.map(e => e.exId).join() : '';
  const prevBest = useMemo(() => {
    const m = {}; if (!a) return m;
    for (const ex of a.exercises) if (!(ex.exId in m)) m[ex.exId] = bestOf(exerciseHistory(ex.exId, a.start).flatMap(h => h.sets)).e1rm;
    return m;
  }, [exKey, a && a.start]);
  if (!a) return null;
  const st = sessionStats({ ...a, end: null });
  const addExercises = () => openSheet(ExercisePicker, { onPick: (ids) => updActive(x => { for (const id of ids) x.exercises.push(makeExerciseEntry(id)); }, true) }, { full: true });
  const discard = async () => {
    if (await confirmDialog({ title: 'Antrenman iptal edilsin mi?', body: 'Girdiğiniz setler kaydedilmeden silinir.', confirmText: 'İptal et', danger: true, cancelText: 'Devam et' })) {
      delDoc('meta', 'active'); UI.set({ workoutOpen: false }); toast('Antrenman iptal edildi');
    }
  };
  const restLeft = a.restEnd ? Math.max(0, Math.round((a.restEnd - now) / 1000)) : 0;
  return html`<div className="wo" role="dialog" aria-label="Devam eden antrenman">
    <div className="wo-head">
      <button className="icon-btn" aria-label="Küçült" onClick=${() => UI.set({ workoutOpen: false })}><${Icon} n="down" /></button>
      <div className="wo-titles">
        <input className="wo-name" value=${a.name} aria-label="Antrenman adı" onChange=${e => updActive(x => { x.name = e.target.value; })} />
        <div className="wo-meta mono"><span><${Icon} n="clock" s=${14} /> ${fmtDur((now - a.start) / 1000)}</span><span>${st.sets} set</span><span>${fmt(st.volume)} kg</span></div>
      </div>
      <button className="btn primary sm" onClick=${() => openSheet(FinishSheet, {}, { small: false })}>Bitir</button>
    </div>
    <div className="knurl" aria-hidden="true"></div>
    <div className="wo-body" ref=${scroller}>
      ${a.exercises.length ? a.exercises.map((ex, ei) => html`<${ExerciseBlock} key=${ex.key} ex=${ex} ei=${ei} a=${a} prevBest=${prevBest[ex.exId] || 0} count=${a.exercises.length} />`)
      : html`<${Empty} icon="dumbbell" title="Egzersiz ekleyin" body="Kütüphaneden egzersiz seçin; setleri girip ✓ ile tamamladıkça dinlenme sayacı otomatik başlar." />`}
      <button className="btn primary block lg" onClick=${addExercises}><${Icon} n="plus" s=${18} /> Egzersiz ekle</button>
      <${Field} label="Antrenman notu" id="wo-notes"><textarea id="wo-notes" className="inp" rows="2" value=${a.notes || ''} placeholder="Nasıl hissettin? Uyku, enerji, ağrı…" onChange=${e => updActive(x => { x.notes = e.target.value; })}></textarea><//>
      <button className="btn ghost danger-text block" onClick=${discard}>Antrenmanı iptal et</button>
    </div>
    ${a.restEnd && restLeft > 0 ? html`<div className="rest">
      <div className="rest-track"><div className="rest-fill" style=${{ width: (100 * restLeft / Math.max(1, a.restTotal || restLeft)) + '%' }}></div></div>
      <div className="rest-row">
        <button className="btn ghost sm" onClick=${() => updActive(x => { x.restEnd = Math.max(Date.now() + 1000, x.restEnd - 15000); }, true)}>−15</button>
        <div className="rest-mid"><span className="rest-label">Dinlenme</span><span className="rest-time mono">${fmtDur(restLeft)}</span></div>
        <button className="btn ghost sm" onClick=${() => updActive(x => { x.restEnd += 15000; x.restTotal += 15; }, true)}>+15</button>
        <button className="btn primary sm" onClick=${() => updActive(x => { x.restEnd = null; }, true)}>Atla</button>
      </div>
    </div>` : null}
  </div>`;
}

function ExerciseBlock({ ex, ei, a, prevBest, count }) {
  const def = getEx(ex.exId);
  const type = def.type;
  const prev = useMemo(() => lastSetsFor(ex.exId, a.start) || [], [ex.exId, a.start]);
  const tgt = parseRepTarget(ex.target);
  const rpeOn = settings().rpe;
  let n = 0;
  const upd = (si, patch, immediate) => updActive(x => { Object.assign(x.exercises[ei].sets[si], patch); }, immediate);
  const check = (si) => {
    ensureAudio();
    const cur = ex.sets[si];
    if (cur.done) { upd(si, { done: false }, true); return; }
    const p = prev[si] || prev[prev.length - 1] || {};
    const before = si > 0 ? ex.sets[si - 1] : {};
    const patch = { done: true };
    if (type === 'wr' || type === 'bw') {
      const wFb = p.w ?? before.w ?? ex.planWeight ?? null;
      if (cur.w == null && wFb != null) patch.w = wFb;
      if (cur.r == null) patch.r = p.r ?? before.r ?? (tgt ? tgt.lo : null);
      if ((patch.r ?? cur.r) == null) { toast('Önce tekrar sayısını girin', 'bad'); return; }
      if (type === 'wr' && (patch.w ?? cur.w) == null) { toast('Önce ağırlığı girin', 'bad'); return; }
    } else if (type === 't') {
      if (cur.t == null) patch.t = p.t ?? (tgt && /sn/.test(ex.target) ? tgt.lo : null);
      if ((patch.t ?? cur.t) == null) { toast('Süreyi saniye olarak girin', 'bad'); return; }
    } else {
      if (cur.d == null && p.d != null) patch.d = p.d;
      if (cur.t == null && p.t != null) patch.t = p.t;
      if ((patch.t ?? cur.t) == null && (patch.d ?? cur.d) == null) { toast('Mesafe veya süre girin', 'bad'); return; }
    }
    native({ type: 'haptic', style: 'success' });
    updActive(x => {
      Object.assign(x.exercises[ei].sets[si], patch);
      const rest = x.exercises[ei].rest;
      if (rest > 0) { x.restEnd = Date.now() + rest * 1000; x.restTotal = rest; }
    }, true);
  };
  const cycleKind = (si) => { const order = ['n', 'w', 'd', 'f']; upd(si, { kind: order[(order.indexOf(ex.sets[si].kind) + 1) % order.length] }, true); };
  const addSet = () => updActive(x => { const s = x.exercises[ei].sets; const last = s[s.length - 1]; s.push({ ...blankSet(def), w: last ? last.w : null, r: null }); }, true);
  const removeSet = (si) => updActive(x => { x.exercises[ei].sets.splice(si, 1); }, true);
  const lastOpen = ex.sets.map(x => !x.done).lastIndexOf(true);
  return html`<div className="exb">
    <div className="exb-head">
      ${ex.warm ? html`<span className="warm-tag">Isınma</span>` : null}
      <button className="exb-name" onClick=${() => openSheet(ExerciseInfoSheet, { id: ex.exId })}>${def.name}</button>
      <button className="icon-btn" aria-label="Egzersiz seçenekleri" onClick=${() => openSheet(ExerciseMenuSheet, { ei }, { small: true })}><${Icon} n="more" /></button>
    </div>
    <div className="exb-sub muted small">
      ${ex.target ? html`<span>Hedef ${ex.target}</span>` : null}
      <span><${Icon} n="timer" s=${13} /> ${ex.rest ? fmtDur(ex.rest) : 'dinlenme yok'}</span>
      ${prevBest ? html`<span>1RM ≈ ${fmt(prevBest, 1)} kg</span>` : null}
    </div>
    ${ex.note ? html`<div className="exb-note">${ex.note}</div>` : null}
    <div className=${'sets t-' + type + (rpeOn && (type === 'wr' || type === 'bw') ? ' rpe' : '')}>
      <div className="sets-h"><span>Set</span><span>Önceki</span>
        ${type === 'wr' ? html`<span>kg</span><span>Tekrar</span>` : type === 'bw' ? html`<span>+kg</span><span>Tekrar</span>` : type === 't' ? html`<span>Saniye</span><span></span>` : html`<span>km</span><span>dk</span>`}
        ${rpeOn && (type === 'wr' || type === 'bw') ? html`<span>RPE</span>` : null}<span></span></div>
      ${ex.sets.map((st, si) => {
        if (st.kind !== 'w') n++;
        const p = prev[si];
        const isPR = st.done && (type === 'wr' || type === 'bw') && prevBest > 0 && e1rm(st.w, st.r) > prevBest + 0.01;
        const label = st.kind === 'w' ? 'I' : st.kind === 'd' ? 'D' : st.kind === 'f' ? 'T' : n;
        return html`<div className=${'set' + (st.done ? ' done' : '') + (st.kind !== 'n' ? ' k-' + st.kind : '')} key=${si}>
          <button className="set-n" aria-label="Set tipi: normal, ısınma, drop, tükeniş" onClick=${() => cycleKind(si)}>${label}</button>
          <button className="set-prev mono" disabled=${!p} onClick=${() => p && upd(si, { w: p.w ?? null, r: p.r ?? null, t: p.t ?? null, d: p.d ?? null })} aria-label="Önceki değeri kopyala">${p ? fmtSet(p, type).replace(' kg', '') : '—'}</button>
          ${type === 'wr' || type === 'bw' ? html`
            <${NumInput} className="set-in" value=${st.w} label="kg" placeholder=${p && p.w != null ? p.w : (si > 0 && ex.sets[si - 1].w != null ? ex.sets[si - 1].w : (ex.planWeight || (type === 'bw' ? '0' : '')))} onChange=${v => upd(si, { w: v })} />
            <${NumInput} className="set-in" decimal=${false} value=${st.r} label="Tekrar" placeholder=${p && p.r != null ? p.r : (si > 0 && ex.sets[si - 1].r != null ? ex.sets[si - 1].r : (tgt ? tgt.lo : ''))} onChange=${v => upd(si, { r: v })} />
            ${rpeOn ? html`<${NumInput} className="set-in" value=${st.rpe} label="RPE" placeholder="–" onChange=${v => upd(si, { rpe: v == null ? null : clamp(v, 1, 10) })} />` : null}`
          : type === 't' ? html`
            <${NumInput} className="set-in" decimal=${false} value=${st.t} label="Saniye" placeholder=${p && p.t ? p.t : (tgt ? tgt.lo : '')} onChange=${v => upd(si, { t: v })} /><span></span>`
          : html`
            <${NumInput} className="set-in" value=${st.d} label="km" placeholder=${p && p.d ? p.d : ''} onChange=${v => upd(si, { d: v })} />
            <${NumInput} className="set-in" value=${st.t ? round(st.t / 60, 1) : null} label="Dakika" placeholder=${p && p.t ? round(p.t / 60, 1) : (tgt ? tgt.lo : '')} onChange=${v => upd(si, { t: v == null ? null : Math.round(v * 60) })} />`}
          <button className=${'set-check' + (st.done ? ' on' : '')} aria-label=${st.done ? 'Seti geri al' : 'Seti tamamla'} aria-pressed=${st.done} onClick=${() => check(si)}>
            ${isPR ? html`<${Icon} n="trophy" s=${17} w=${2} />` : html`<${Icon} n="check" s=${18} w=${2.6} />`}
          </button>
        </div>`;
      })}
    </div>
    <div className="set-tools">
      <button className="set-minus" aria-label="Bir set çıkar" disabled=${ex.sets.length <= 1 || lastOpen < 0} onClick=${() => removeSet(lastOpen)}><${Icon} n="minus" s=${18} w=${2.4} /></button>
      <button className="btn ghost sm grow" onClick=${addSet}><${Icon} n="plus" s=${15} /> Set ekle</button>
    </div>
  </div>`;
}

function ExerciseMenuSheet({ ei, close, dismiss }) {
  const s = useStore();
  const a = s.meta.active;
  if (!a || !a.exercises[ei]) return null;
  const ex = a.exercises[ei];
  const def = getEx(ex.exId);
  const set = (fn) => updActive(x => fn(x.exercises[ei]), true);
  const warmups = () => {
    const work = ex.sets.find(x => x.w) || {};
    const top = work.w || ex.planWeight || (lastSetsFor(ex.exId, a.start) || [])[0]?.w;
    if (!top) { toast('Önce çalışma ağırlığını girin', 'bad'); return; }
    const bar = settings().barWeight;
    const ws = [[0.4, 10], [0.6, 5], [0.8, 3]].map(([p, r]) => ({ ...blankSet(def), w: Math.max(def.equipment === 'barbell' ? bar : 0, Math.round(top * p / 2.5) * 2.5), r, kind: 'w' }));
    updActive(x => { x.exercises[ei].sets.unshift(...ws); }, true);
    toast('3 ısınma seti eklendi'); close();
  };
  const move = (dir) => updActive(x => { const j = ei + dir; if (j < 0 || j >= x.exercises.length) return; [x.exercises[ei], x.exercises[j]] = [x.exercises[j], x.exercises[ei]]; }, true);
  const replace = () => openSheet(ExercisePicker, { single: true, onPick: ([id]) => updActive(x => { x.exercises[ei].exId = id; }, true) }, { full: true });
  return html`<div className="sheet-col">
    <${SheetHead} title=${def.name} onClose=${dismiss} />
    <div className="sheet-body stack">
      <div className="field"><span className="field-label">Dinlenme süresi</span>
        <${Chips} value=${ex.rest} onChange=${v => set(e => { e.rest = v || 0; })} options=${[0, 45, 60, 90, 120, 150, 180, 240].map(k => ({ k, l: k ? fmtDur(k) : 'Yok' }))} />
      </div>
      <${Field} label="Bu egzersiz için not" id="ex-note"><input id="ex-note" className="inp" value=${ex.note || ''} placeholder="Örn. koltuk 4. kademe" onChange=${e => set(x => { x.note = e.target.value; })} /><//>
      <div className="list">
        ${def.type === 'wr' ? html`<${Row} icon="bolt" title="Isınma setleri ekle" sub="%40 × 10, %60 × 5, %80 × 3" onClick=${warmups} />` : null}
        ${def.type === 'wr' && (def.equipment === 'barbell' || def.equipment === 'smith') ? html`<${Row} icon="plate" title="Plaka hesaplayıcı" onClick=${() => openSheet(PlateSheet, { weight: (ex.sets.find(x => x.w) || {}).w || ex.planWeight || 60 })} />` : null}
        <${Row} icon="swap" title="Egzersizi değiştir" onClick=${replace} />
        <${Row} icon="up" title="Yukarı taşı" onClick=${() => move(-1)} right="" />
        <${Row} icon="down" title="Aşağı taşı" onClick=${() => move(1)} right="" />
        <${Row} icon="trash" title="Egzersizi kaldır" danger onClick=${() => { updActive(x => { x.exercises.splice(ei, 1); }, true); close(); }} right="" />
      </div>
    </div>
  </div>`;
}
function ExerciseInfoSheet({ id, dismiss }) {
  const e = getEx(id);
  const rec = exerciseRecords(id);
  return html`<div className="sheet-col">
    <${SheetHead} title=${e.name} sub=${muscleLine(e)} onClose=${dismiss} />
    <div className="sheet-body stack">
      <${MoveDemo} exId=${id} />
      <${MuscleCard} ex=${e} />
      <${FormTips} ex=${e} />
      <div className="stats3">
        <${Stat} label="Tahmini 1RM" value=${rec.e1rm ? fmt(rec.e1rm, 1) : '–'} unit=${rec.e1rm ? ' kg' : ''} />
        <${Stat} label="En ağır" value=${rec.weight ? fmtKg(rec.weight) : '–'} unit=${rec.weight ? ' kg' : ''} />
        <${Stat} label="Kayıt" value=${rec.sessions} />
      </div>
      ${rec.history.slice(0, 5).map(h => html`<div className="hist" key=${h.sid}><div className="hist-head"><b>${fmtDate(h.date, { day: 'numeric', month: 'short' })}</b><span className="muted small">${h.name}</span></div><div className="hist-sets">${h.sets.map((st, i) => html`<span key=${i} className="mono">${fmtSet(st, e.type)}</span>`)}</div></div>`)}
    </div>
  </div>`;
}
function PlateSheet({ weight, dismiss }) {
  const st = settings();
  const [w, setW] = useState(weight || 60);
  const [bar, setBar] = useState(st.barWeight);
  const r = platesFor(w || 0, bar, st.plates);
  return html`<div className="sheet-col">
    <${SheetHead} title="Plaka hesaplayıcı" sub="Her bir tarafa takılacak plakalar" onClose=${dismiss} />
    <div className="sheet-body stack">
      <${Field} label="Hedef ağırlık" id="pl-w"><${Stepper} id="pl-w" value=${w} step=${2.5} unit="kg" onChange=${setW} /><//>
      <div className="field"><span className="field-label">Bar</span><${Chips} value=${bar} onChange=${v => v && setBar(v)} options=${[20, 15, 10].map(k => ({ k, l: k + ' kg' }))} /></div>
      ${w > bar ? html`<${PlateViz} list=${r.list} />` : null}
      <div className="card">
        ${w <= bar ? html`<div>Sadece bar: ${fmt(bar)} kg</div>` : html`<div className="mono">Bir taraf: ${r.list.length ? r.list.map(p => fmt(p, 2)).join(' + ') : '—'} = ${fmt(r.per - r.rest / 2, 2)} kg</div>`}
        ${r.rest > 0 ? html`<div className="flag warn">${fmt(r.rest, 2)} kg mevcut plakalarla tamamlanamıyor</div>` : null}
      </div>
    </div>
  </div>`;
}

function FinishSheet({ close, dismiss }) {
  const a = activeWorkout();
  const [name, setName] = useState(a ? a.name : '');
  const [updProg, setUpdProg] = useState(true);
  if (!a) return null;
  const pending = sum(a.exercises, ex => ex.sets.filter(s => !s.done && (s.w || s.r || s.t || s.d)).length);
  const doneSets = sum(a.exercises, ex => ex.sets.filter(s => s.done).length);
  const prog = a.programId && Store.s.programs[a.programId];
  const finish = (markPending) => {
    const exercises = a.exercises.map(ex => {
      const def = getEx(ex.exId);
      return {
        exId: ex.exId, name: def.name, rest: ex.rest, target: ex.target, note: ex.note, warm: !!ex.warm,
        sets: ex.sets.filter(s => s.done || (markPending && (s.w || s.r || s.t || s.d))).map(s => ({ w: s.w, r: s.r, t: s.t, d: s.d, rpe: s.rpe, kind: s.kind, done: true }))
      };
    }).filter(ex => ex.sets.length);
    if (!exercises.length) { toast('Kaydedilecek tamamlanmış set yok', 'bad'); return; }
    const s = { id: a.sid, name: name.trim() || a.name, programId: a.programId, dayId: a.dayId, start: a.start, end: Date.now(), notes: a.notes || '', exercises };
    s.prs = detectPRs(s);
    const stt = sessionStats(s); s.volume = stt.volume; s.sets = stt.sets; s.kcal = sessionKcal(s);
    putDoc('sessions', s);
    if (prog && updProg) {
      const p = clone(prog);
      const day = p.days.find(d => d.id === a.dayId);
      if (day) for (const it of day.items) {
        const ex = exercises.find(e => e.exId === it.exId);
        if (ex) { const ws = ex.sets.filter(x => x.kind !== 'w' && x.w); if (ws.length) it.weight = Math.max(...ws.map(x => x.w)); }
      }
      putDoc('programs', p);
    }
    delDoc('meta', 'active');
    UI.set({ workoutOpen: false });
    close();
    openSheet(SummarySheet, { id: s.id });
  };
  return html`<div className="sheet-col">
    <${SheetHead} title="Antrenmanı bitir" onClose=${dismiss} />
    <div className="sheet-body stack">
      <${Field} label="Antrenman adı" id="fin-name"><input id="fin-name" className="inp" value=${name} onChange=${e => setName(e.target.value)} /><//>
      <div className="stats3">
        <${Stat} label="Süre" value=${fmtDurWords((Date.now() - a.start) / 1000)} />
        <${Stat} label="Tamamlanan set" value=${doneSets} />
        <${Stat} label="Hacim" value=${fmt(sessionStats(a).volume)} unit=" kg" />
      </div>
      ${pending ? html`<div className="notice warn"><${Icon} n="info" s=${18} /> ${pending} set değer girilmiş ama ✓ ile tamamlanmamış.</div>` : null}
      ${prog ? html`<div className="card row-card"><div className="grow"><div className="card-title sm">Programdaki ağırlıkları güncelle</div><div className="muted small">Bir sonraki “${(prog.days.find(d => d.id === a.dayId) || {}).name || ''}” bu ağırlıklarla başlar</div></div><${Toggle} on=${updProg} onChange=${setUpdProg} label="Programı güncelle" /></div>` : null}
    </div>
    <div className="sheet-foot stack sm-gap">
      ${pending ? html`<button className="btn ghost block" onClick=${() => finish(true)}>Girilen setleri de tamamlandı say ve kaydet</button>` : null}
      <button className="btn primary block lg" onClick=${() => finish(false)}>Kaydet</button>
    </div>
  </div>`;
}
function SummarySheet({ id, close, dismiss }) {
  const s = Store.s.sessions[id];
  if (!s) return null;
  const st = sessionStats(s);
  const prog = s.programId && Store.s.programs[s.programId];
  const nxt = prog ? nextProgramDay(prog) : null;
  const streak = streakDays();
  const sparks = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return { dx: Math.round(Math.cos(a) * 96) + 'px', dy: Math.round(Math.sin(a) * 72) + 'px', d: (i * 30) + 'ms' }; });
  return html`<div className="sheet-col">
    <${SheetHead} title="" onClose=${dismiss} />
    <div className="sheet-body stack">
      <div className="celebrate">
        <div className="celebrate-glow" aria-hidden="true"></div>
        ${sparks.map((p, i) => html`<span key=${i} className="spark" aria-hidden="true" style=${{ '--dx': p.dx, '--dy': p.dy, top: '48px', animationDelay: p.d }}></span>`)}
        <div className="celebrate-badge"><${Icon} n=${(s.prs || []).length ? 'trophy' : 'check'} s=${44} w=${2.4} /></div>
        <div className="celebrate-title">${(s.prs || []).length ? 'Yeni rekor!' : 'Harika iş!'}</div>
        <div className="muted">${s.name} tamamlandı${streak > 1 ? ' · ' + streak + ' gün üst üste' : ''}</div>
      </div>
      <div className="stats3">
        <${Stat} label="Süre" value=${fmtDurWords(st.dur)} />
        <${Stat} label="Hacim" value=${fmt(st.volume)} unit=" kg" />
        <${Stat} label="Yakılan" value=${'~' + fmt(s.kcal)} unit=" kcal" />
      </div>
      ${(s.prs || []).map((p, i) => html`<div key=${i} className="pr-badge"><${Icon} n="trophy" s=${24} /><span className="row-main"><span className="row-title">${getEx(p.exId).name}</span><span className="row-sub">${PR_LABEL[p.kind]}: ${p.kind === 'time' ? fmtDur(p.value) : fmt(p.value, 2)}${p.kind === 'e1rm' || p.kind === 'weight' ? ' kg' : p.kind === 'dist' ? ' km' : ''}</span></span></div>`)}
      ${nxt && nxt.day ? html`<div className="next-card"><${Icon} n="cal" s=${24} /><span className="row-main"><span className="row-title">Sıradaki: ${nxt.day.name}</span><span className="row-sub">${nxt.day.weekday ? WD_LONG[nxt.day.weekday] : 'Bir sonraki antrenmanında'} · şınav hedefi ${warmupPushTarget().target + (dayKey(s.start) === dayKey() ? 1 : 0)}</span></span></div>` : null}
    </div>
    <div className="sheet-foot"><button className="btn primary block lg" onClick=${close}>Tamam</button></div>
  </div>`;
}
