/* Forma — beslenme: günlük, yiyecek ekleme, fotoğraf, barkod, etiket */

function FoodTab() {
  useStore();
  const ui = useUI();
  const pane = ui.foodPane || 'log';
  const [k, setK] = useState(dayKey());
  const day = getDay(k);
  const tot = dayTotals(day);
  const tg = targets();
  const burn = settings().burnToBudget ? burnedOn(k) : 0;
  const budget = tg ? tg.kcal + burn : 0;
  const left = budget - tot.kcal;
  const shift = (n) => setK(dayKey(addDays(parseDay(k), n)));
  return html`<div className="screen">
    <${Header} title="Beslenme" eyebrow="Günlük kalori ve makro takibi" right=${html`<button className="icon-btn" aria-label="Yiyecek ekle" onClick=${() => openSheet(AddFoodSheet, { dayK: k }, { full: true })}><${Icon} n="plus" /></button>`} />
    <div className="pad stack">
      <${Segmented} value=${pane} onChange=${v => UI.set({ foodPane: v })} options=${[{ k: 'log', l: 'Günlük' }, { k: 'kitchen', l: 'Mutfak' }]} />
      ${pane === 'kitchen' ? html`<${KitchenPane} />` : html`<${Fragment}>
      <div className="datenav">
        <button className="icon-btn" aria-label="Önceki gün" onClick=${() => shift(-1)}><${Icon} n="left" /></button>
        <label className="datenav-mid">
          <span>${relDay(k)}</span>
          <input type="date" className="date-hidden" value=${k} aria-label="Tarih seç" onChange=${e => e.target.value && setK(e.target.value)} />
        </label>
        <button className="icon-btn" aria-label="Sonraki gün" disabled=${k >= dayKey()} onClick=${() => shift(1)}><${Icon} n="right" /></button>
      </div>
      ${tg ? html`<div className="card budget">
        <div className="budget-top">
          <div><div className="label-sm">${left >= 0 ? 'Kalan' : 'Hedefin üstünde'}</div><div className=${'big-num' + (left < 0 ? ' bad' : '')}>${fmt(Math.abs(left))}<span className="unit">kcal</span></div></div>
          <div className="budget-eq mono small">
            <span>Hedef ${fmt(tg.kcal)}</span>
            ${burn ? html`<span>+ Egzersiz ${fmt(burn)}</span>` : null}
            <span>− Yenen ${fmt(tot.kcal)}</span>
          </div>
        </div>
        <div className="track lg"><div className=${'fill ink' + (left < 0 ? ' bad' : '')} style=${{ width: clamp(tot.kcal / Math.max(1, budget), 0, 1) * 100 + '%' }}></div></div>
        <div className="stack sm-gap">
          <${MacroBar} label="Protein" value=${tot.p} target=${tg.protein} color="protein" />
          <${MacroBar} label="Karbonhidrat" value=${tot.c} target=${tg.carbs} color="carbs" />
          <${MacroBar} label="Yağ" value=${tot.f} target=${tg.fat} color="fat" />
        </div>
        <div className="muted small">Lif ${fmt(tot.fib, 1)} g</div>
      </div>` : null}
      ${MEALS.map(m => html`<${MealBlock} key=${m.k} meal=${m} dayK=${k} entries=${(day.entries || []).filter(e => e.meal === m.k)} />`)}
      <${WaterCard} dayK=${k} />
      <//>`}
    </div>
    ${pane === 'log' ? html`<button className="fab" onClick=${() => openSheet(AddFoodSheet, { dayK: k }, { full: true })}><${Icon} n="plus" s=${20} w=${2.4} /> Yemek ekle</button>` : null}
  </div>`;
}

function MealBlock({ meal, dayK, entries }) {
  const kcal = sum(entries, e => e.kcal);
  const copyYesterday = () => {
    const prevK = dayKey(addDays(parseDay(dayK), -1));
    const src = (getDay(prevK).entries || []).filter(e => e.meal === meal.k);
    if (!src.length) { toast(`Dün ${meal.l.toLocaleLowerCase('tr-TR')} kaydı yok`, 'bad'); return; }
    addEntries(dayK, src.map(e => ({ ...e, id: uid('fe'), t: Date.now() })));
    toast(`${src.length} kalem dünden kopyalandı`);
  };
  return html`<section className="meal">
    <div className="meal-head">
      <span className="meal-ic" aria-hidden="true"><${Icon} n=${{ b: 'sunrise', l: 'sun', d: 'moon', s: 'cookie' }[meal.k]} s=${18} /></span>
      <h2 className="meal-title">${meal.l}</h2>
      <span className="meal-kcal mono">${kcal ? fmt(kcal) + ' kcal' : ''}</span>
      <button className="icon-btn sm" aria-label=${meal.l + ' için dünü kopyala'} title="Dünden kopyala" onClick=${copyYesterday}><${Icon} n="copy" s=${18} /></button>
      <button className="icon-btn sm accent" aria-label=${meal.l + ' için yiyecek ekle'} onClick=${() => openSheet(AddFoodSheet, { dayK, meal: meal.k }, { full: true })}><${Icon} n="plus" s=${18} /></button>
    </div>
    ${entries.length ? html`<div className="list">${entries.map(e => html`<button key=${e.id} className="row tap food-row" onClick=${() => openSheet(FoodAmountSheet, { entry: e, dayK }, {})}>
      <span className="row-main"><span className="row-title">${e.name}${e.src === 'ai' ? html` <span className="tag">Claude</span>` : e.src === 'barcode' ? html` <span className="tag">barkod</span>` : null}</span>
        <span className="row-sub mono">${e.grams ? fmt(e.grams) + ' g · ' : ''}P ${fmt(e.p)} · K ${fmt(e.c)} · Y ${fmt(e.f)}</span></span>
      <span className="row-right mono">${fmt(e.kcal)}</span>
    </button>`)}</div>` : html`<button className="meal-empty" onClick=${() => openSheet(AddFoodSheet, { dayK, meal: meal.k }, { full: true })}>Ekle: arama, fotoğraf, barkod veya yazarak</button>`}
  </section>`;
}

function WaterCard({ dayK }) {
  useStore();
  const d = getDay(dayK);
  const tg = targets();
  const goal = tg ? tg.water : 2500;
  const ml = d.water || 0;
  const glasses = Math.round(goal / 250);
  const filled = Math.floor(ml / 250);
  return html`<div className="card water">
    <div className="row-between">
      <div><div className="card-title sm"><${Icon} n="drop" s=${18} /> Su</div><div className="muted small mono">${fmt(ml)} / ${fmt(goal)} ml</div></div>
      <div className="btn-row tight">
        <button className="btn ghost sm" aria-label="250 ml çıkar" disabled=${!ml} onClick=${() => addWater(dayK, -250)}>−</button>
        <button className="btn ghost sm" onClick=${() => addWater(dayK, 250)}>+250</button>
        <button className="btn primary sm" onClick=${() => addWater(dayK, 500)}>+500</button>
      </div>
    </div>
    <div className="glasses" aria-hidden="true">${Array.from({ length: Math.max(glasses, filled) }, (_, i) => html`<span key=${i} className=${'glass' + (i < filled ? ' on' : '')}></span>`)}</div>
  </div>`;
}

/* ---------- yiyecek ekleme ---------- */
const POPULAR_FOODS = ['Yumurta (haşlanmış)', 'Muz', 'Elma', 'Beyaz ekmek', 'Tavuk göğsü (ızgara)', 'Pirinç pilavı (tereyağlı)', 'Yoğurt (tam yağlı)', 'Beyaz peynir', 'Yulaf ezmesi', 'Mercimek çorbası'];
const ADD_TABS = [
  { k: 'search', l: 'Ara', i: 'search' }, { k: 'photo', l: 'Fotoğraf', i: 'camera' }, { k: 'barcode', l: 'Barkod', i: 'barcode' },
  { k: 'text', l: 'Yazarak', i: 'text' }, { k: 'quick', l: 'Hızlı', i: 'bolt' },
];
function AddFoodSheet({ dayK, meal: meal0, tab: tab0, close, dismiss }) {
  const [tab, setTab] = useState(tab0 || 'search');
  const [meal, setMeal] = useState(meal0 || defaultMeal());
  const ctx = { dayK, meal, setTab, done: (n, kcal) => { toast(`${n > 1 ? n + ' kalem' : '1 kalem'} eklendi · ${fmt(kcal)} kcal`); close(); } };
  return html`<div className="sheet-col">
    <${SheetHead} title="Yiyecek ekle" sub=${relDay(dayK)} onClose=${dismiss} />
    <div className="addtabs" role="tablist">${ADD_TABS.map(t => html`<button key=${t.k} role="tab" aria-selected=${tab === t.k} className=${'addtab' + (tab === t.k ? ' on' : '')} onClick=${() => setTab(t.k)}><${Icon} n=${t.i} s=${20} /><span>${t.l}</span></button>`)}</div>
    <div className="pad-x"><${Chips} value=${meal} onChange=${v => v && setMeal(v)} options=${MEALS.map(m => ({ k: m.k, l: m.l }))} /></div>
    <div className="sheet-body stack">
      ${tab === 'search' ? html`<${SearchPane} ctx=${ctx} />` : tab === 'photo' ? html`<${PhotoPane} ctx=${ctx} />` : tab === 'barcode' ? html`<${BarcodePane} ctx=${ctx} />` : tab === 'text' ? html`<${TextPane} ctx=${ctx} />` : html`<${QuickPane} ctx=${ctx} />`}
    </div>
  </div>`;
}

function SearchPane({ ctx }) {
  useStore();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState(null);
  const results = useMemo(() => q ? searchFoods(q) : cat ? FOODS.filter(f => f.cat === cat) : [], [q, cat, Store.v]);
  const recent = useMemo(() => recentFoods(), [Store.v]);
  const mine = Object.values(Store.s.foods).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const pick = (f) => openSheet(FoodAmountSheet, { food: f, dayK: ctx.dayK, meal: ctx.meal, onAdded: ctx.done });
  const rowFor = (f, key) => html`<button key=${key || f.id} className="row tap" onClick=${() => pick(f)}>
    <span className="row-main"><span className="row-title">${f.name}${f.custom || f.barcode ? html` <span className="tag">${f.barcode ? 'barkod' : 'benim'}</span>` : null}</span>
      <span className="row-sub">${f.brand ? f.brand + ' · ' : ''}${fmt(f.per100.kcal)} kcal / 100 g${f.portions && f.portions[0] ? ' · ' + f.portions[0].n + ' ' + fmt(f.portions[0].g) + ' g' : ''}</span></span>
    <span className="row-chev"><${Icon} n="plus" s=${18} /></span>
  </button>`;
  return html`<div className="stack">
    <div className="search"><${Icon} n="search" s=${18} /><input className="inp bare" type="search" placeholder="Yiyecek ara: yumurta, mercimek çorbası…" value=${q} onChange=${e => setQ(e.target.value)} aria-label="Yiyecek ara" autoFocus /></div>
    ${!q ? html`<div className="hscroll"><${Chips} value=${cat} onChange=${setCat} options=${Object.entries(FOOD_CATS).map(([k, l]) => ({ k, l }))} /></div>` : null}
    ${q || cat ? (results.length ? html`<div className="list">${results.map(f => rowFor(f))}</div>`
      : html`<div className="stack"><div className="muted">“${q}” bulunamadı.</div>
        <div className="grid2">
          <button className="tile" onClick=${() => openSheet(CustomFoodSheet, { prefill: { name: q }, onSaved: pick })}><${Icon} n="plus" /><span>Yeni yiyecek</span><small>Değerleri kendin gir</small></button>
          <button className="tile" disabled=${!AI.available()} onClick=${() => ctx.setTab('text')}><${Icon} n="spark" /><span>Claude hesaplasın</span><small>Yazarak ekle sekmesi</small></button>
        </div></div>`)
    : html`<div className="stack">
        ${recent.length < 4 ? html`<div><div className="label-sm">Sık eklenenler</div><div className="list">${POPULAR_FOODS.map(n => FOODS.find(f => f.name === n)).filter(Boolean).map(f => rowFor(f, 'p' + f.id))}</div></div>` : null}
        ${recent.length ? html`<div><div className="label-sm">Son yenenler</div><div className="list">${recent.map(f => rowFor(f, 'r' + f.id + f.name))}</div></div>` : null}
        ${mine.length ? html`<div><div className="label-sm">Kendi yiyeceklerim</div><div className="list">${mine.slice(0, 20).map(f => rowFor({ ...f, custom: true }))}</div></div>` : null}
        <button className="btn ghost block" onClick=${() => openSheet(CustomFoodSheet, { onSaved: pick })}><${Icon} n="plus" s=${16} /> Yeni yiyecek oluştur</button>
        ${!recent.length && !mine.length ? html`<p className="muted small">${FOODS.length} yerleşik yiyecek var. Arayın ya da bir kategori seçin.</p>` : null}
      </div>`}
  </div>`;
}

function FoodAmountSheet({ food, entry, dayK, meal, onAdded, close, dismiss }) {
  const src = entry ? (entry.per100 ? { name: entry.name, brand: entry.brand, per100: entry.per100, portions: (findFood(entry.foodId) || {}).portions || [] } : null) : food;
  const [g, setG] = useState(() => entry ? entry.grams : (food.lastGrams || (food.portions && food.portions[0] ? food.portions[0].g : 100)));
  const [m, setM] = useState(entry ? entry.meal : meal || defaultMeal());
  const [q, setQ] = useState(() => entry && !entry.per100 ? { name: entry.name, kcal: entry.kcal, p: entry.p, c: entry.c, f: entry.f } : null);
  const isQuick = !src;
  const n = isQuick ? { kcal: q.kcal || 0, p: q.p || 0, c: q.c || 0, f: q.f || 0, fib: 0 } : nutr(src.per100, g || 0);
  const basePortions = isQuick ? [] : (src.portions || []).filter(p => p && p.g);
  const portions = isQuick ? [] : basePortions.some(p => p.g === 100) ? basePortions : [...basePortions, { n: '100 g', g: 100, plain: true }];
  const firstP = basePortions[0];
  const showDouble = firstP && !basePortions.some(p => p.g === firstP.g * 2);
  const save = () => {
    if (isQuick) { updateEntry(dayK, { ...entry, name: q.name || 'Hızlı ekleme', meal: m, kcal: Math.round(q.kcal || 0), p: q.p || 0, c: q.c || 0, f: q.f || 0 }); toast('Güncellendi'); close(); return; }
    if (!g) { toast('Miktarı gram olarak girin', 'bad'); return; }
    if (entry) { updateEntry(dayK, { ...entry, meal: m, grams: round(g, 1), ...nutr(src.per100, g) }); toast('Güncellendi'); close(); return; }
    const e = makeEntry({ name: food.name, brand: food.brand, grams: g, per100: food.per100, meal: m, src: food.src === 'barcode' || food.barcode ? 'barcode' : food.src === 'ai' ? 'ai' : food.custom ? 'custom' : 'db', foodId: food.recent ? (findFood(food.id) ? food.id : null) : food.id });
    addEntries(dayK, [e]);
    close(); onAdded ? onAdded(1, e.kcal) : toast('Eklendi · ' + fmt(e.kcal) + ' kcal');
  };
  const del = () => { removeEntry(dayK, entry.id); toast('Silindi'); close(); };
  const editable = !entry && food && Store.s.foods[food.id];
  return html`<div className="sheet-col">
    <${SheetHead} title=${isQuick ? 'Hızlı ekleme' : src.name} sub=${isQuick ? '' : (src.brand ? src.brand + ' · ' : '') + fmt(src.per100.kcal) + ' kcal / 100 g'} onClose=${dismiss}
      right=${editable ? html`<button className="icon-btn" aria-label="Yiyeceği düzenle" onClick=${() => openSheet(CustomFoodSheet, { food: Store.s.foods[food.id] })}><${Icon} n="edit" /></button>` : null} />
    <div className="sheet-body stack">
      ${isQuick ? html`<${QuickFields} v=${q} onChange=${setQ} />` : html`
        <${Field} label="Miktar" id="fa-g"><${Stepper} id="fa-g" value=${g} step=${10} min=${0} max=${5000} unit="g" onChange=${setG} label="Gram" /><//>
        <div className="chips">${portions.map(p => html`<button key=${p.n + p.g} className=${'chip' + (g === p.g ? ' on' : '')} onClick=${() => setG(p.g)}>${p.n}${p.plain ? null : html` <span className="muted">${fmt(p.g)} g</span>`}</button>`)}
          ${showDouble ? html`<button key="x2" className=${'chip' + (g === firstP.g * 2 ? ' on' : '')} onClick=${() => setG(firstP.g * 2)}>2 × ${firstP.n}</button>` : null}</div>`}
      <div className="card nutri">
        <div className="nutri-kcal"><span className="big-num">${fmt(n.kcal)}</span><span className="unit">kcal</span></div>
        <${MacroSplit} p=${n.p} c=${n.c} f=${n.f} />
        <${MacroLegend} p=${n.p} c=${n.c} f=${n.f} />
        ${!isQuick && n.fib ? html`<div className="muted small">Lif ${fmt(n.fib, 1)} g</div>` : null}
      </div>
      <div className="field"><span className="field-label">Öğün</span><${Chips} value=${m} onChange=${v => v && setM(v)} options=${MEALS.map(x => ({ k: x.k, l: x.l }))} /></div>
    </div>
    <div className="sheet-foot"><div className="btn-row">
      ${entry ? html`<button className="btn ghost danger-text" onClick=${del}><${Icon} n="trash" s=${16} /> Sil</button>` : null}
      <button className="btn primary grow lg" onClick=${save}>${entry ? 'Güncelle' : 'Ekle'} · ${fmt(n.kcal)} kcal</button>
    </div></div>
  </div>`;
}

function QuickFields({ v, onChange }) {
  const s = (k) => (x) => onChange({ ...v, [k]: x });
  return html`<div className="stack">
    <${Field} label="Ad (isteğe bağlı)" id="q-name"><input id="q-name" className="inp" value=${v.name || ''} placeholder="Örn. Restoran yemeği" onChange=${e => onChange({ ...v, name: e.target.value })} /><//>
    <${Field} label="Kalori (kcal)" id="q-k"><${NumInput} id="q-k" className="inp" decimal=${false} value=${v.kcal} onChange=${s('kcal')} /><//>
    <div className="grid3">
      <${Field} label="Protein g" id="q-p"><${NumInput} id="q-p" className="inp" value=${v.p} onChange=${s('p')} /><//>
      <${Field} label="Karb. g" id="q-c"><${NumInput} id="q-c" className="inp" value=${v.c} onChange=${s('c')} /><//>
      <${Field} label="Yağ g" id="q-f"><${NumInput} id="q-f" className="inp" value=${v.f} onChange=${s('f')} /><//>
    </div>
    ${v.p || v.c || v.f ? html`<div className="muted small">Makrolardan hesaplanan: ${fmt((v.p || 0) * 4 + (v.c || 0) * 4 + (v.f || 0) * 9)} kcal</div>` : null}
  </div>`;
}
function QuickPane({ ctx }) {
  const [v, setV] = useState({ name: '', kcal: null, p: null, c: null, f: null });
  const add = () => {
    const kcal = v.kcal || ((v.p || 0) * 4 + (v.c || 0) * 4 + (v.f || 0) * 9);
    if (!kcal) { toast('Kalori ya da makro girin', 'bad'); return; }
    const e = makeEntry({ name: v.name.trim() || 'Hızlı ekleme', kcal, p: v.p, c: v.c, f: v.f, meal: ctx.meal, src: 'quick' });
    addEntries(ctx.dayK, [e]); ctx.done(1, e.kcal);
  };
  return html`<div className="stack"><${QuickFields} v=${v} onChange=${setV} /><button className="btn primary block lg" onClick=${add}>Ekle</button></div>`;
}

/* yapay zekâ sonuç düzenleyici */
function AIItems({ items, setItems, ctx, summary, image }) {
  const on = items.filter(i => i.on);
  const total = sum(on, i => nutr(i.per100, i.grams).kcal);
  const upd = (key, patch) => setItems(items.map(i => i.key === key ? { ...i, ...patch } : i));
  const add = () => {
    const entries = on.map(i => makeEntry({ name: i.name, grams: i.grams, per100: i.per100, meal: ctx.meal, src: 'ai' }));
    addEntries(ctx.dayK, entries); ctx.done(entries.length, sum(entries, e => e.kcal));
  };
  const conf = (c) => c == null ? null : c >= 0.75 ? ['Yüksek güven', 'good'] : c >= 0.5 ? ['Orta güven', 'warn'] : ['Düşük güven', 'bad'];
  if (!items.length) return html`<div className="notice warn">Tanınabilir bir yiyecek bulunamadı. Daha yakından ve iyi ışıkta tekrar deneyin ya da yazarak ekleyin.</div>`;
  return html`<div className="stack">
    ${summary ? html`<p className="muted small">${summary}</p>` : null}
    ${items.map(i => { const n = nutr(i.per100, i.grams); const c = conf(i.confidence); return html`<div className=${'ai-item' + (i.on ? '' : ' off')} key=${i.key}>
      <div className="ai-top">
        <button className=${'checkbox' + (i.on ? ' on' : '')} aria-pressed=${i.on} aria-label="Dahil et" onClick=${() => upd(i.key, { on: !i.on })}>${i.on ? html`<${Icon} n="check" s=${16} w=${2.4} />` : null}</button>
        <input className="inp bare ai-name" value=${i.name} aria-label="Yiyecek adı" onChange=${e => upd(i.key, { name: e.target.value })} />
        <span className="mono ai-kcal">${fmt(n.kcal)} kcal</span>
      </div>
      <div className="ai-mid">
        <${Stepper} value=${i.grams} step=${10} min=${1} max=${3000} unit="g" label="Gram" onChange=${v => upd(i.key, { grams: v || 1 })} />
        <span className="mono small muted">P ${fmt(n.p)} · K ${fmt(n.c)} · Y ${fmt(n.f)}</span>
      </div>
      ${i.note || c ? html`<div className="ai-note small">${c ? html`<span className=${'flag ' + c[1]}>${c[0]}</span> ` : null}${i.note}</div>` : null}
    </div>`; })}
    <p className="muted small">Gramajlar fotoğraftan tahmin edilir; yemeden önce gerekiyorsa düzeltin. Değerler 100 g başına ${'kcal'} oranıyla yeniden hesaplanır.</p>
    <button className="btn primary block lg" disabled=${!on.length} onClick=${add}>${on.length} kalem ekle · ${fmt(total)} kcal</button>
  </div>`;
}

function useAIRun() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const ctl = useRef(null);
  const run = async (fn) => {
    setBusy(true); setErr('');
    ctl.current = new AbortController();
    try { return await fn(ctl.current.signal); }
    catch (e) { const m = aiError(e); if (m) setErr(m); return null; }
    finally { setBusy(false); }
  };
  return { busy, err, setErr, run, stop: () => ctl.current && ctl.current.abort() };
}
function Thinking({ text, onStop }) {
  return html`<div className="btn-row"><div className="thinking grow"><span className="spin"></span> ${text}</div>${onStop ? html`<button className="btn ghost sm" onClick=${onStop}>Durdur</button>` : null}</div>`;
}
function PhotoPicker({ onFile, cameraLabel = 'Fotoğraf çek', libLabel = 'Galeriden seç', disabled }) {
  const pick = (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) onFile(f); };
  return html`<div className="grid2">
    <label className=${'tile' + (disabled ? ' disabled' : '')}><input type="file" accept="image/*" capture="environment" className="sr" disabled=${disabled} onChange=${pick} /><${Icon} n="camera" /><span>${cameraLabel}</span></label>
    <label className=${'tile' + (disabled ? ' disabled' : '')}><input type="file" accept="image/*" className="sr" disabled=${disabled} onChange=${pick} /><${Icon} n="image" /><span>${libLabel}</span></label>
  </div>`;
}

function PhotoPane({ ctx }) {
  const [img, setImg] = useState(null);
  const [hint, setHint] = useState('');
  const [res, setRes] = useState(null);
  const ai = useAIRun();
  const analyze = async (image, h) => {
    setRes(null);
    const v = await ai.run((signal) => AI.json(promptFoodPhoto(h), { images: [image.blob], signal }));
    if (v) setRes({ items: sanitizeFoodItems(v), summary: v.summary || '' });
  };
  const onFile = async (f) => {
    try { const im = await normalizeImage(f, 1600, 0.85); setImg(im); analyze(im, hint); }
    catch { ai.setErr('Fotoğraf açılamadı. JPEG veya PNG deneyin.'); }
  };
  if (!AI.images()) return html`<div className="stack"><div className="notice warn"><${Icon} n="info" s=${18} /> ${HAS_CLAUDE ? 'Fotoğraf analizi bu görünümde kullanılamıyor. Sayfanın İzinler menüsünden Claude erişimine izin verin.' : aiError({ code: 'no_ai' })}</div><p className="muted small">Bu arada arama, barkod ya da hızlı ekleme kullanabilirsiniz.</p></div>`;
  return html`<div className="stack">
    <p className="muted small">Tabağın tamamı görünecek şekilde, mümkünse üstten çekin. Claude her yiyeceği ayırıp gramajını ve kalorisini tahmin eder.</p>
    <${PhotoPicker} onFile=${onFile} disabled=${ai.busy} />
    ${img ? html`<img className="photo-prev" src=${img.url} alt="Seçilen yemek fotoğrafı" />` : null}
    <${Field} label="Not (isteğe bağlı)" hint="Örn. yarısını yedim, zeytinyağlı, 2 kişilik tabak" id="ph-hint"><input id="ph-hint" className="inp" value=${hint} onChange=${e => setHint(e.target.value)} /><//>
    ${img && !ai.busy ? html`<button className="btn ghost block" onClick=${() => analyze(img, hint)}><${Icon} n="spark" s=${16} /> ${res ? 'Notla yeniden analiz et' : 'Analiz et'}</button>` : null}
    ${ai.busy ? html`<${Thinking} text="Claude tabağı inceliyor…" onStop=${ai.stop} />` : null}
    ${ai.err ? html`<div className="notice bad">${ai.err}</div>` : null}
    ${res ? html`<${AIItems} items=${res.items} summary=${res.summary} setItems=${(items) => setRes({ ...res, items })} ctx=${ctx} />` : null}
  </div>`;
}

function TextPane({ ctx }) {
  const [t, setT] = useState('');
  const [res, setRes] = useState(null);
  const ai = useAIRun();
  const go = async () => {
    if (!t.trim()) return;
    setRes(null);
    const v = await ai.run((signal) => AI.json(promptFoodText(t), { signal }));
    if (v) setRes({ items: sanitizeFoodItems(v), summary: v.summary || '' });
  };
  if (!AI.available()) return html`<div className="notice warn"><${Icon} n="info" s=${18} /> ${aiError({ code: HAS_CLAUDE ? 'not_granted' : 'no_ai' })}</div>`;
  return html`<div className="stack">
    <${Field} label="Ne yediniz?" hint="Örn. 2 yumurtalı menemen, 1 dilim tam buğday ekmeği, 5 zeytin ve şekersiz çay" id="tx"><textarea id="tx" className="inp" rows="4" value=${t} onChange=${e => setT(e.target.value)}></textarea><//>
    ${ai.busy ? html`<${Thinking} text="Claude hesaplıyor…" onStop=${ai.stop} />` : html`<button className="btn primary block" disabled=${!t.trim()} onClick=${go}><${Icon} n="spark" s=${16} /> Hesapla</button>`}
    ${ai.err ? html`<div className="notice bad">${ai.err}</div>` : null}
    ${res ? html`<${AIItems} items=${res.items} summary=${res.summary} setItems=${(items) => setRes({ ...res, items })} ctx=${ctx} />` : null}
  </div>`;
}

/* barkod */
function BarcodePane({ ctx }) {
  const [code, setCode] = useState('');
  const [state, setState] = useState(null); // {kind:'busy'|'notfound'|'err', msg}
  const [live, setLive] = useState(false);
  const ai = useAIRun();
  const openFood = (f) => openSheet(FoodAmountSheet, { food: f, dayK: ctx.dayK, meal: ctx.meal, onAdded: ctx.done });
  const lookup = async (c) => {
    c = String(c || '').replace(/\D/g, '');
    if (c.length < 6) { setState({ kind: 'err', msg: 'Geçerli bir barkod numarası girin (8–13 hane).' }); return; }
    setCode(c);
    const local = foodByBarcode(c);
    if (local) { setState(null); openFood({ ...local, custom: true }); return; }
    setState({ kind: 'busy', msg: 'Ürün aranıyor…' });
    const off = (await BarcodeDB.lookup(c)) || (await lookupOpenFoodFacts(c));
    if (off) {
      const doc = { id: uid('food_'), ...off, createdAt: Date.now() };
      putDoc('foods', doc); setState(null); openFood({ ...doc, custom: true }); return;
    }
    setState({ kind: 'notfound', code: c });
  };
  const onPhoto = async (f) => {
    setState({ kind: 'busy', msg: 'Barkod okunuyor…' });
    try {
      const im = await normalizeImage(f, 2000, 0.92);
      let c = await decodeBarcode(im.canvas);
      if (!c && AI.images()) {
        setState({ kind: 'busy', msg: 'Claude barkod numarasını okuyor…' });
        const v = await ai.run((signal) => AI.json('Bu fotoğraftaki barkodun altındaki numarayı oku. Yalnızca {"barcode":"rakamlar"} döndür; okunamıyorsa {"barcode":""}.', { images: [im.blob], signal, tier: 'quick' }));
        c = v && String(v.barcode || '').replace(/\D/g, '');
      }
      if (c) lookup(c); else setState({ kind: 'err', msg: 'Barkod okunamadı. Barkoda yakından, net ve düz çekin ya da numarayı elle girin.' });
    } catch { setState({ kind: 'err', msg: 'Fotoğraf açılamadı.' }); }
  };
  const fromLabel = async (f, c) => {
    setState({ kind: 'busy', msg: 'Claude etiketi okuyor…' });
    try {
      const im = await normalizeImage(f, 1800, 0.9);
      const v = await ai.run((signal) => AI.json(promptLabel(c), { images: [im.blob], signal }));
      if (!v) { setState({ kind: 'notfound', code: c }); return; }
      const p = v.per100 || {};
      const prefill = {
        name: v.name || '', brand: v.brand || '', barcode: (c || String(v.barcode || '')).replace(/\D/g, ''),
        per100: { kcal: num(p.kcal) || 0, p: num(p.p) || 0, c: num(p.c) || 0, f: num(p.f) || 0, fib: num(p.fib) || 0, sugar: num(p.sugar), salt: num(p.salt) },
        portions: [num(v.servingGrams) ? { n: '1 porsiyon', g: num(v.servingGrams) } : null, num(v.packageGrams) ? { n: '1 paket', g: num(v.packageGrams) } : null].filter(Boolean),
        estimated: !!v.estimated,
      };
      setState(null);
      openSheet(CustomFoodSheet, { prefill, onSaved: (doc) => openFood({ ...doc, custom: true }) });
    } catch { setState({ kind: 'err', msg: 'Fotoğraf açılamadı.' }); }
  };
  const canLive = !NATIVE && !HAS_CLAUDE && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && window.ZXing;
  useEffect(() => {
    if (!NATIVE) return;
    window.__formaScan = (c) => { if (c) lookup(String(c)); };
    return () => { window.__formaScan = null; };
  }, []);
  return html`<div className="stack">
    ${live ? html`<${LiveScanner} onCode=${(c) => { setLive(false); lookup(c); }} onClose=${() => setLive(false)} />` : html`
      ${NATIVE ? html`<button className="btn primary block lg" onClick=${() => native({ type: 'scan' })}><${Icon} n="barcode" s=${18} /> Kamerayla tara</button>` : null}
      <p className="muted small">${NATIVE ? 'Kamerayı barkoda tutun; okunduğu anda ürün aranır. Ya da barkodun fotoğrafını seçin.' : 'Barkodu fotoğraflayın; numara okunur ve ürün aranır.'} Bir kez kaydettiğiniz ürünler sonraki taramada anında gelir.</p>
      <${PhotoPicker} onFile=${onPhoto} cameraLabel="Barkodu çek" libLabel="Fotoğraftan oku" disabled=${state && state.kind === 'busy'} />
      ${canLive ? html`<button className="btn ghost block" onClick=${() => setLive(true)}><${Icon} n="barcode" s=${16} /> Canlı kamera ile tara</button>` : null}`}
    <div className="field"><span className="field-label">Barkod numarası</span>
      <div className="inline-form"><input className="inp mono" inputMode="numeric" placeholder="869…" value=${code} onChange=${e => setCode(e.target.value.replace(/\D/g, ''))} onKeyDown=${e => e.key === 'Enter' && lookup(code)} aria-label="Barkod numarası" />
        <button className="btn primary" onClick=${() => lookup(code)}>Ara</button></div>
    </div>
    ${state && state.kind === 'busy' ? html`<${Thinking} text=${state.msg} onStop=${ai.busy ? ai.stop : null} />` : null}
    ${state && state.kind === 'err' ? html`<div className="notice bad">${state.msg}</div>` : null}
    ${ai.err ? html`<div className="notice bad">${ai.err}</div>` : null}
    ${state && state.kind === 'notfound' ? html`<div className="card stack sm-gap">
      <div className="card-title sm">Ürün bulunamadı</div>
      <div className="muted small mono">${state.code}</div>
      <p className="muted small">Ambalajın besin değerleri tablosunu çekin; Claude değerleri okuyup bu barkodla kaydetsin. Ya da değerleri elle girin.</p>
      ${AI.images() ? html`<label className="btn primary block"><input type="file" accept="image/*" capture="environment" className="sr" onChange=${e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; f && fromLabel(f, state.code); }} /><${Icon} n="camera" s=${16} /> Besin etiketini çek</label>` : null}
      <button className="btn ghost block" onClick=${() => openSheet(CustomFoodSheet, { prefill: { barcode: state.code }, onSaved: (doc) => openFood({ ...doc, custom: true }) })}>Değerleri elle gir</button>
    </div>` : null}
    <p className="muted small">Barkod veritabanı: Norveç ve Türkiye ürünleri${NATIVE ? ' ve çevrimiçi Open Food Facts' : ''} · Open Food Facts katkıcıları (ODbL).</p>
    ${AI.images() && !(state && state.kind === 'notfound') ? html`<div className="card row-card">
      <div className="grow"><div className="card-title sm">Barkodsuz ambalaj</div><div className="muted small">Besin değerleri etiketini çekin, Claude okusun</div></div>
      <label className="btn ghost sm"><input type="file" accept="image/*" capture="environment" className="sr" onChange=${e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; f && fromLabel(f, ''); }} />Etiketi çek</label>
    </div>` : null}
  </div>`;
}
function LiveScanner({ onCode, onClose }) {
  const vid = useRef(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let reader = null, stopped = false;
    try {
      const Z = window.ZXing;
      const hints = new Map(); hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E, Z.BarcodeFormat.CODE_128]);
      reader = new Z.BrowserMultiFormatReader(hints);
      reader.decodeFromConstraints({ video: { facingMode: 'environment' } }, vid.current, (res) => {
        if (res && !stopped) { stopped = true; try { reader.reset(); } catch { } onCode(res.getText()); }
      }).catch(() => setErr('Kameraya erişilemedi. Barkodu fotoğraflayarak okutun.'));
    } catch { setErr('Canlı tarama bu tarayıcıda desteklenmiyor.'); }
    return () => { stopped = true; try { reader && reader.reset(); } catch { } };
  }, []);
  return html`<div className="scanner">
    <video ref=${vid} className="scanner-video" muted playsInline></video>
    <div className="scanner-frame" aria-hidden="true"></div>
    ${err ? html`<div className="notice bad">${err}</div>` : null}
    <button className="btn ghost block" onClick=${onClose}>Kapat</button>
  </div>`;
}

/* özel yiyecek */
function CustomFoodSheet({ food, prefill, onSaved, close, dismiss }) {
  const base = food || prefill || {};
  const [f, setF] = useState(() => ({ name: base.name || '', brand: base.brand || '', barcode: base.barcode || '', per100: { kcal: null, p: null, c: null, f: null, fib: null, ...(base.per100 || {}) }, portions: base.portions ? clone(base.portions) : [] }));
  const [mode, setMode] = useState('100');
  const [pg, setPg] = useState(30);
  const [pv, setPv] = useState({ kcal: null, p: null, c: null, f: null, fib: null });
  const per = mode === '100' ? f.per100 : Object.fromEntries(Object.entries(pv).map(([k, v]) => [k, v == null || !pg ? null : round(v * 100 / pg, 1)]));
  const setPer = (k) => (v) => mode === '100' ? setF({ ...f, per100: { ...f.per100, [k]: v } }) : setPv({ ...pv, [k]: v });
  const cur = mode === '100' ? f.per100 : pv;
  const save = () => {
    if (!f.name.trim()) { toast('Yiyecek adı girin', 'bad'); return; }
    if (per.kcal == null) { toast('Kalori değerini girin', 'bad'); return; }
    let portions = f.portions.filter(p => p.n && p.g);
    if (mode === 'portion' && pg && !portions.some(p => p.g === pg)) portions = [{ n: '1 porsiyon', g: pg }, ...portions];
    const doc = {
      id: food ? food.id : uid('food_'), name: f.name.trim(), brand: f.brand.trim(), barcode: (f.barcode || '').replace(/\D/g, ''),
      per100: { kcal: round(per.kcal), p: round(per.p || 0, 1), c: round(per.c || 0, 1), f: round(per.f || 0, 1), fib: round(per.fib || 0, 1), ...(base.per100 && base.per100.sugar != null ? { sugar: base.per100.sugar } : {}), ...(base.per100 && base.per100.salt != null ? { salt: base.per100.salt } : {}) },
      portions, src: base.barcode || f.barcode ? 'barcode' : 'user', createdAt: food ? food.createdAt : Date.now(),
    };
    putDoc('foods', doc); toast('Yiyecek kaydedildi'); close(); onSaved && onSaved(doc);
  };
  const del = async () => {
    if (await confirmDialog({ title: 'Yiyecek silinsin mi?', body: 'Günlükteki eski kayıtlar etkilenmez.', confirmText: 'Sil', danger: true })) { delDoc('foods', food.id); close(); }
  };
  return html`<div className="sheet-col">
    <${SheetHead} title=${food ? 'Yiyeceği düzenle' : 'Yeni yiyecek'} onClose=${dismiss} />
    <div className="sheet-body stack">
      ${prefill && prefill.estimated ? html`<div className="notice warn"><${Icon} n="info" s=${18} /> Etiket tam okunamadı; değerler Claude'un tahminidir. Kontrol edin.</div>` : prefill && prefill.per100 ? html`<div className="notice ok"><${Icon} n="spark" s=${18} /> Değerler etiketten okundu. Kaydetmeden önce kontrol edin.</div>` : null}
      <${Field} label="Ad" id="cf-name"><input id="cf-name" className="inp" value=${f.name} placeholder="Örn. Protein yoğurt" onChange=${e => setF({ ...f, name: e.target.value })} /><//>
      <div className="grid2">
        <${Field} label="Marka" id="cf-brand"><input id="cf-brand" className="inp" value=${f.brand} onChange=${e => setF({ ...f, brand: e.target.value })} /><//>
        <${Field} label="Barkod" id="cf-bc"><input id="cf-bc" className="inp mono" inputMode="numeric" value=${f.barcode} onChange=${e => setF({ ...f, barcode: e.target.value.replace(/\D/g, '') })} /><//>
      </div>
      <${Segmented} value=${mode} onChange=${setMode} options=${[{ k: '100', l: '100 g başına' }, { k: 'portion', l: 'Porsiyon başına' }]} />
      ${mode === 'portion' ? html`<${Field} label="Porsiyon (g)" id="cf-pg"><${NumInput} id="cf-pg" className="inp" value=${pg} onChange=${setPg} /><//>` : null}
      <div className="grid3">
        <${Field} label="Kalori" id="cf-k"><${NumInput} id="cf-k" className="inp" value=${cur.kcal} onChange=${setPer('kcal')} /><//>
        <${Field} label="Protein g" id="cf-p"><${NumInput} id="cf-p" className="inp" value=${cur.p} onChange=${setPer('p')} /><//>
        <${Field} label="Karb. g" id="cf-c"><${NumInput} id="cf-c" className="inp" value=${cur.c} onChange=${setPer('c')} /><//>
        <${Field} label="Yağ g" id="cf-f"><${NumInput} id="cf-f" className="inp" value=${cur.f} onChange=${setPer('f')} /><//>
        <${Field} label="Lif g" id="cf-fib"><${NumInput} id="cf-fib" className="inp" value=${cur.fib} onChange=${setPer('fib')} /><//>
      </div>
      ${mode === 'portion' && per.kcal != null ? html`<div className="muted small mono">100 g: ${fmt(per.kcal)} kcal · P ${fmt(per.p, 1)} · K ${fmt(per.c, 1)} · Y ${fmt(per.f, 1)}</div>` : null}
      <div className="field"><span className="field-label">Porsiyon ölçüleri</span>
        ${f.portions.map((p, i) => html`<div className="inline-form" key=${i}>
          <input className="inp" value=${p.n} aria-label="Porsiyon adı" onChange=${e => { const ps = clone(f.portions); ps[i].n = e.target.value; setF({ ...f, portions: ps }); }} />
          <${NumInput} className="inp w-num" value=${p.g} label="Gram" onChange=${v => { const ps = clone(f.portions); ps[i].g = v; setF({ ...f, portions: ps }); }} />
          <button className="icon-btn sm" aria-label="Kaldır" onClick=${() => setF({ ...f, portions: f.portions.filter((_, j) => j !== i) })}><${Icon} n="x" s=${16} /></button>
        </div>`)}
        <button className="link" onClick=${() => setF({ ...f, portions: [...f.portions, { n: '1 adet', g: null }] })}><${Icon} n="plus" s=${14} /> Ölçü ekle</button>
      </div>
    </div>
    <div className="sheet-foot"><div className="btn-row">
      ${food ? html`<button className="btn ghost danger-text" onClick=${del}>Sil</button>` : null}
      <button className="btn primary grow lg" onClick=${save}>Kaydet</button>
    </div></div>
  </div>`;
}

function MyFoodsScreen() {
  useStore();
  const list = Object.values(Store.s.foods).sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  return html`<div className="screen">
    <${Header} title="Kendi yiyeceklerim" hasBack right=${html`<button className="icon-btn" aria-label="Yeni yiyecek" onClick=${() => openSheet(CustomFoodSheet, {})}><${Icon} n="plus" /></button>`} />
    <div className="pad stack">
      ${list.length ? html`<div className="list">${list.map(f => html`<${Row} key=${f.id} title=${f.name} sub=${(f.brand ? f.brand + ' · ' : '') + fmt(f.per100.kcal) + ' kcal/100 g' + (f.barcode ? ' · ' + f.barcode : '')} onClick=${() => openSheet(CustomFoodSheet, { food: f })} />`)}</div>`
      : html`<${Empty} icon="food" title="Kayıtlı yiyecek yok" body="Barkodla taradığınız ve kendiniz oluşturduğunuz yiyecekler burada listelenir." />`}
    </div>
  </div>`;
}
