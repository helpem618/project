/* Forma — mutfak: market asistanı (al / alma), dolabım, alınacaklar, ne yesem? */

/* ---------- dolap verisi ---------- */
const SHELF_DAYS = { meyve: 7, sebze: 5, protein: 3, sut: 7, tahil: 5, yemek: 3, baklagil: 30, tatli: 60, kuruyemis: 120, icecek: 30, yag: 180, takviye: 365 };
const PANTRY_CATS = { ...FOOD_CATS, diger: 'Diğer' };
const pantryAll = () => Object.values(Store.s.pantry || {});
const pantryHave = () => pantryAll().filter(x => x.status !== 'need').sort((a, b) => daysLeft(a) - daysLeft(b));
const pantryNeed = () => pantryAll().filter(x => x.status === 'need').sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || b.addedAt - a.addedAt);
const SHELF_NAME = [[/yumurta/, 21], [/peynir|kasar|lor|labne/, 14], [/yogurt|skyr|kefir/, 10], [/sut|ayran/, 6], [/ekmek|lavas|simit|bazlama/, 4],
  [/patates|sogan|sarimsak|havuc|lahana|limon|elma|portakal|nar/, 21], [/muz|cilek|ahududu|mersin|kiraz/, 4], [/pirinc|makarna|bulgur|mercimek|nohut|fasulye|yulaf|\bun\b|seker|kinoa|granola|kuskus/, 180],
  [/konserve|ton baligi|salca|\bbal\b|recel|pekmez|tahin|fistik ezmesi|zeytinyag|kuruyemis|badem|ceviz|findik/, 120], [/tavuk|kiyma|\bet\b|balik|somon|kofte/, 2]];
function shelfDays(it) { const n = fold(it.name); const hit = SHELF_NAME.find(([re]) => re.test(n)); return hit ? hit[1] : SHELF_DAYS[it.cat] || 14; }
function daysLeft(it) {
  const days = it.days || shelfDays(it);
  return days - Math.floor((Date.now() - (it.addedAt || Date.now())) / DAY_MS);
}
function guessCat(name) {
  const f = FOODS.find(x => fold(x.name) === fold(name)) || searchFoods(name, 1)[0];
  return f && f.cat ? f.cat : 'diger';
}
function addPantry(items, status = 'have') {
  for (const it of items) {
    const name = String(it.name || '').trim(); if (!name) continue;
    const cat = it.cat && PANTRY_CATS[it.cat] ? it.cat : guessCat(name);
    const same = pantryAll().find(x => fold(x.name) === fold(name) && x.status === status);
    putDoc('pantry', {
      ...(same || {}), id: same ? same.id : uid('pt_'), name: name.slice(0, 60), qty: it.qty || (same && same.qty) || '', cat,
      days: num(it.days) || (same && same.days) || null, per100: it.per100 || (same && same.per100) || null, barcode: it.barcode || (same && same.barcode) || '',
      foodId: it.foodId || (same && same.foodId) || null, status, done: false, addedAt: Date.now(),
    });
  }
  schedulePantryReminder();
}
function moveToPantry(it) { putDoc('pantry', { ...it, status: 'have', done: false, addedAt: Date.now() }); schedulePantryReminder(); }
function removePantry(id) { delDoc('pantry', id); schedulePantryReminder(); }
/* iPhone: dolapta bozulmak üzere olan ürün varsa ertesi sabah 09:00'da hatırlat */
function schedulePantryReminder() {
  if (!NATIVE) return;
  const soon = pantryHave().filter(x => daysLeft(x) <= 1);
  native({ type: 'pantry', body: soon.length ? 'Bozulmadan tüket: ' + soon.slice(0, 4).map(x => x.name).join(', ') + (soon.length > 4 ? '…' : '') : '' });
}
function expiryLabel(it) {
  const d = daysLeft(it);
  return d < 0 ? ['Süresi geçmiş olabilir', 'bad'] : d === 0 ? ['Bugün tüket', 'bad'] : d === 1 ? ['Yarına kadar', 'warn'] : d <= 3 ? [d + ' gün kaldı', 'warn'] : [d + ' gün', ''];
}

/* ---------- ürün değerlendirme (çevrimdışı kural seti) ---------- */
function judgeProduct(per100, name = '') {
  const p = per100 || {};
  const kcal = +p.kcal || 0, prot = +p.p || 0, sug = p.sugar != null ? +p.sugar : null, fat = +p.f || 0, salt = p.salt != null ? +p.salt : null, fib = +p.fib || 0;
  const goal = (profile() || {}).goal || 'maintain';
  const n = fold(name);
  const drink = kcal < 70 && /icecek|su|cola|kola|soda|meyve suyu|juice|ayran|sut/.test(n);
  const nuts = /badem|ceviz|findik|fistik|kaju|tahin|zeytinyag|chia/.test(n);
  let s = 5; const why = [];
  const protRatio = kcal ? prot * 4 / kcal : 0;
  if (protRatio >= 0.3) { s += 2; why.push(['Protein oranı yüksek (' + fmt(prot, 1) + ' g / 100 g)', true]); }
  else if (protRatio >= 0.18) { s += 1; why.push(['Proteini iyi', true]); }
  if (sug != null) {
    if (sug >= 22.5 || (drink && sug >= 6)) { s -= 2.5; why.push(['Şeker çok yüksek (' + fmt(sug, 1) + ' g)', false]); }
    else if (sug >= 10 || (drink && sug >= 3)) { s -= 1; why.push(['Şekeri yüksekçe (' + fmt(sug, 1) + ' g)', false]); }
    else if (sug <= 5) { s += 0.5; why.push(['Şekeri düşük', true]); }
  }
  if (salt != null) {
    if (salt >= 1.5) { s -= 1.5; why.push(['Tuz çok yüksek (' + fmt(salt, 1) + ' g)', false]); }
    else if (salt >= 1.2) { s -= 0.7; why.push(['Tuzu yüksekçe', false]); }
  }
  if (fat >= 25 && !nuts) { s -= 1; why.push(['Yağ oranı yüksek (' + fmt(fat, 1) + ' g)', false]); }
  if (fib >= 6) { s += 1.5; why.push(['Lif zengini', true]); } else if (fib >= 3) { s += 0.5; why.push(['Lifi var', true]); }
  if (goal === 'lose') {
    if (kcal >= 450 && !nuts) { s -= 1.5; why.push(['Kalorisi çok yoğun (' + fmt(kcal) + ' kcal / 100 g) — kilo verme hedefine zor uyar', false]); }
    else if (kcal <= 120 && kcal > 0) { s += 1; why.push(['Düşük kalorili, doyurucu seçenek', true]); }
  } else if (goal === 'gain' && kcal >= 300 && protRatio >= 0.12) { s += 0.5; why.push(['Kas kazanımı için enerji ve protein sağlar', true]); }
  if (nuts) why.push(['Sağlıklı yağ kaynağı; porsiyonu küçük tut', true]);
  s = clamp(round(s, 1), 0, 10);
  const verdict = s >= 6.5 ? 'al' : s >= 4 ? 'dikkat' : 'alma';
  return { verdict, score: s, reasons: why.map(([t, good]) => ({ t, good })) };
}
const VERDICT = { al: ['AL', 'good', 'check'], dikkat: ['ÖLÇÜLÜ', 'warn', 'info'], alma: ['ALMA', 'bad', 'x'] };

/* ---------- yapay zekâ istemleri ---------- */
function profileLine() {
  const p = profile() || {}, tg = targets();
  const tot = dayTotals(getDay(dayKey()));
  const g = (GOALS.find(x => x.k === p.goal) || {}).l || 'formda kalmak';
  return `Kullanıcı: hedef "${g}"${tg ? `, günlük ${tg.kcal} kcal ve ${tg.protein} g protein hedefi; bugün ${tot.kcal} kcal ve ${fmt(tot.p)} g protein yedi` : ''}.`;
}
const MARKET_SPEC = `{"name":"ürün adı","brand":"","per100":{"kcal":0,"p":0,"c":0,"f":0,"fib":0,"sugar":0,"salt":0},"verdict":"al|dikkat|alma","score":7,"reasons":[{"t":"kısa gerekçe","good":true}],"better":["daha iyi alternatif"],"portion":"önerilen porsiyon","cat":"meyve|sebze|protein|sut|tahil|yemek|baklagil|tatli|kuruyemis|icecek|yag|takviye|diger","days":7}`;
function promptMarket(known) {
  return `Kullanıcı markette ve bu ürünü almalı mı diye soruyor. Fotoğraftaki ürünü (ambalaj, etiket ya da taze ürün) tanı.
${profileLine()}
${known ? 'Barkod veritabanındaki değerler (100 g): ' + JSON.stringify(known) + '\n' : ''}Besin değerlerini etiketten oku; görünmüyorsa tipik değerleri tahmin et. Kullanıcının hedefine göre karar ver:
"al" = hedefine uygun, düzenli alınabilir; "dikkat" = ölçülü/ara sıra; "alma" = hedefiyle çelişir, daha iyisi var.
score 0–10. reasons en fazla 4 kısa madde (Türkçe). better: 1–3 somut alternatif. days: açtıktan/aldıktan sonra yaklaşık kaç gün dayanır.
Yalnızca şu biçimde JSON döndür:
${MARKET_SPEC}`;
}
function promptHaul() {
  return `Bu fotoğraf bir market fişi ya da alınan ürünlerin fotoğrafı. Satın alınan gıda ürünlerini listele (gıda dışı ürünleri atla).
Her ürün için kısa Türkçe ad, miktar (ör. "1 kg", "6 adet", "500 ml"), kategori ve yaklaşık raf ömrü (gün) ver.
Yalnızca şu biçimde JSON döndür:
{"items":[{"name":"","qty":"","cat":"meyve|sebze|protein|sut|tahil|yemek|baklagil|tatli|kuruyemis|icecek|yag|takviye|diger","days":7}]}`;
}
function promptIdeas(meal, have, kcal, prot) {
  return `Sen pratik bir Türk mutfağı diyetisyenisin. ${profileLine()}
Öğün: ${mealLabel(meal)}. Bu öğün için hedef yaklaşık ${Math.round(kcal)} kcal ve en az ${Math.round(prot)} g protein.
Kullanıcının dolabında olanlar: ${have.length ? have.join(', ') : 'bilinmiyor'}.
Mümkün olduğunca dolaptakileri kullanan, 20 dakikada hazırlanabilen 3 öneri ver. Eksik malzeme varsa have:false yaz.
Her malzeme için gram ve 100 g besin değerlerini ver. steps en fazla 4 kısa adım.
Yalnızca şu biçimde JSON döndür:
{"ideas":[{"name":"","why":"tek cümle","minutes":15,"items":[{"name":"","grams":100,"per100":{"kcal":0,"p":0,"c":0,"f":0,"fib":0},"have":true}],"steps":[""]}]}`;
}

/* ---------- çevrimdışı tarifler ---------- */
// [ad, öğünler, dk, [[besin, gram]...], dolap anahtar kelimeleri, adımlar]
const RECIPE_ROWS = [
  ['Menemen ve tam buğday ekmeği', 'b', 15, [['Menemen', 250], ['Tam buğday ekmeği', 50]], 'yumurta,domates,biber', 'Biber ve domatesi zeytinyağında söndür|Yumurtaları kır, karıştırarak pişir|Ekmekle servis et'],
  ['Muzlu yulaf kasesi', 'b,s', 5, [['Yulaf ezmesi', 50], ['Süt (yarım yağlı)', 200], ['Muz', 100], ['Ceviz', 10]], 'yulaf,süt,muz', 'Yulafı sütle 2 dk ısıt ya da bir gece beklet|Üstüne muz ve ceviz ekle'],
  ['Peynirli kahvaltı tabağı', 'b', 10, [['Yumurta (haşlanmış)', 100], ['Beyaz peynir', 40], ['Domates', 100], ['Salatalık', 100], ['Siyah zeytin', 20], ['Tam buğday ekmeği', 50]], 'yumurta,peynir,domates,salatalık,zeytin', 'Yumurtaları 8 dk haşla|Sebzeleri doğra, peynir ve zeytinle tabağa diz'],
  ['Meyveli süzme yoğurt', 'b,s', 3, [['Süzme yoğurt (yağsız)', 200], ['Yaban mersini', 80], ['Granola', 30], ['Bal', 10]], 'yoğurt,mersin,granola,bal', 'Yoğurdu kaseye al|Meyve, granola ve balı ekle'],
  ['Sebzeli omlet', 'b,d', 10, [['Omlet (sade)', 150], ['Ispanak', 60], ['Domates', 80], ['Tam buğday ekmeği', 30]], 'yumurta,ıspanak,domates', 'Ispanağı tavada sotele|Çırpılmış yumurtayı dök, kapağı kapalı pişir'],
  ['Lorlu domatesli tost', 'b,s', 8, [['Tam buğday ekmeği', 60], ['Lor peyniri', 60], ['Domates', 60]], 'ekmek,lor,domates', 'Ekmeğe lor ve domates koy|Tost makinesinde 3 dk kızart'],
  ['Tavuklu bulgur pilavı ve çoban salata', 'l,d', 25, [['Tavuk göğsü (ızgara)', 150], ['Bulgur pilavı', 150], ['Çoban salatası', 150]], 'tavuk,bulgur,domates,salatalık', 'Tavuğu baharatla ızgarada pişir|Bulguru pilav yap|Salatayı doğra, limon ve zeytinyağı ekle'],
  ['Fırın somon, patates ve brokoli', 'l,d', 25, [['Somon (pişmiş)', 150], ['Patates (fırın)', 150], ['Brokoli', 120]], 'somon,patates,brokoli', 'Patatesi dilimle, 200°C fırına ver|10 dk sonra somon ve brokoliyi ekle, 12 dk daha pişir'],
  ['Mercimek çorbası, yoğurt ve ekmek', 'l,d', 25, [['Mercimek çorbası', 300], ['Yoğurt (tam yağlı)', 100], ['Tam buğday ekmeği', 50]], 'mercimek,yoğurt,soğan,havuç', 'Mercimek, soğan ve havucu haşla|Blenderdan geçir, baharatla tatlandır'],
  ['Kıymalı tam buğday makarna', 'l,d', 20, [['Tam buğday makarna (haşlanmış)', 180], ['Yağsız dana kıyma (pişmiş)', 100], ['Domates salçası', 15], ['Parmesan', 10]], 'makarna,kıyma,salça', 'Makarnayı haşla|Kıymayı salçayla kavur, makarnayla karıştır'],
  ['Ton balıklı mısırlı salata', 'l,d,s', 10, [['Ton balığı (suda, süzülmüş)', 120], ['Marul', 80], ['Mısır (haşlanmış)', 60], ['Domates', 100], ['Zeytinyağı', 10]], 'ton,marul,mısır,domates', 'Sebzeleri doğra|Ton balığını ekle, zeytinyağı ve limonla karıştır'],
  ['Nohut yemeği, pilav ve ayran', 'l,d', 15, [['Nohut yemeği', 250], ['Pirinç pilavı (tereyağlı)', 120], ['Ayran', 200]], 'nohut,pirinç', 'Haşlanmış nohudu salçalı sosta 10 dk pişir|Pilavla servis et'],
  ['Izgara köfte, bulgur ve salata', 'l,d', 25, [['Köfte (ızgara)', 150], ['Bulgur pilavı', 120], ['Çoban salatası', 150]], 'kıyma,bulgur,domates', 'Kıymayı soğan ve baharatla yoğur, köfte yap|Izgarada pişir'],
  ['Tavuk sote ve pirinç', 'l,d', 20, [['Tavuk sote', 250], ['Pirinç (haşlanmış)', 150]], 'tavuk,biber,domates,pirinç', 'Tavuğu kuşbaşı doğrayıp sotele|Biber ve domatesi ekle, 10 dk pişir'],
  ['Elma ve fıstık ezmesi', 's', 2, [['Elma', 150], ['Fıstık ezmesi', 20]], 'elma,fıstık ezmesi', 'Elmayı dilimle, fıstık ezmesine batırarak ye'],
  ['Skyr ve çilek', 's,b', 2, [['Skyr (sade)', 170], ['Çilek', 100]], 'skyr,çilek', 'Skyr üstüne çilek doğra'],
  ['Badem ve ayran', 's', 1, [['Badem', 25], ['Ayran', 250]], 'badem,ayran', 'Bir avuç badem, yanında ayran'],
  ['Haşlanmış yumurta ve salatalık', 's', 10, [['Yumurta (haşlanmış)', 100], ['Salatalık', 150]], 'yumurta,salatalık', 'Yumurtayı 8 dk haşla, salatalıkla ye'],
  ['Protein smoothie', 's,b', 3, [['Whey protein tozu', 30], ['Süt (yarım yağlı)', 250], ['Muz', 100]], 'whey,protein,süt,muz', 'Hepsini blenderdan geçir'],
  ['Hindi füme ve peynirli dürüm', 'l,s', 5, [['Lavaş', 60], ['Hindi füme', 50], ['Kaşar peyniri', 25], ['Marul', 30]], 'lavaş,hindi,kaşar,marul', 'Lavaşa malzemeleri diz, sar|İstersen tavada 1 dk ısıt'],
];
const RECIPES = RECIPE_ROWS.map(([n, m, min, items, need, steps]) => ({ n, m: m.split(','), min, items, need: need.split(','), steps: steps.split('|') }));
function recipeNutr(items) {
  const out = items.map(([name, g]) => { const f = FOODS.find(x => x.name === name); return { name, grams: g, per100: f ? f.per100 : { kcal: 0, p: 0, c: 0, f: 0, fib: 0 }, foodId: f ? f.id : null }; });
  const t = out.reduce((a, it) => { const n = nutr(it.per100, it.grams); a.kcal += n.kcal; a.p += n.p; a.c += n.c; a.f += n.f; return a; }, { kcal: 0, p: 0, c: 0, f: 0 });
  return { items: out, ...t };
}
const MEAL_SHARE = { b: 0.25, l: 0.35, d: 0.3, s: 0.1 };
function mealBudget(meal) {
  const tg = targets(); if (!tg) return { kcal: 500, p: 25 };
  const tot = dayTotals(getDay(dayKey()));
  const share = MEAL_SHARE[meal] || 0.25;
  const left = Math.max(meal === 's' ? 150 : 300, tg.kcal - tot.kcal), pLeft = Math.max(10, tg.protein - tot.p);
  const kcal = Math.min(left, tg.kcal * share * 1.15);
  // protein hedefi kaloriyle tutarlı kalsın (en fazla enerjinin ~%40'ı)
  return { kcal, p: Math.min(pLeft, tg.protein * share * 1.2, kcal * 0.4 / 4), over: tot.kcal >= tg.kcal };
}
function offlineIdeas(meal) {
  const have = pantryHave().map(x => fold(x.name));
  const soon = pantryHave().filter(x => daysLeft(x) <= 2).map(x => fold(x.name));
  const bud = mealBudget(meal);
  return RECIPES.filter(r => r.m.includes(meal)).map(r => {
    const nu = recipeNutr(r.items);
    const hits = r.need.filter(k => have.some(h => h.includes(fold(k))));
    const fit = 1 - Math.min(1, Math.abs(nu.kcal - bud.kcal) / Math.max(200, bud.kcal));
    const urgent = r.need.filter(k => soon.some(h => h.includes(fold(k)))).length;
    const score = (have.length ? hits.length / r.need.length * 2 : 0) + urgent + fit * 1.5 + Math.min(1, nu.p / Math.max(10, bud.p));
    return {
      name: r.n, minutes: r.min, steps: r.steps, score,
      why: hits.length ? 'Dolabında: ' + hits.join(', ') : `Yaklaşık ${fmt(nu.kcal)} kcal, ${fmt(nu.p)} g protein`,
      missing: r.need.filter(k => !hits.includes(k)),
      items: nu.items.map(it => ({ ...it, have: null })),
    };
  }).sort((a, b) => b.score - a.score).slice(0, 3);
}
function ideaTotals(idea) {
  return idea.items.reduce((a, it) => { const n = nutr(it.per100, it.grams); a.kcal += n.kcal; a.p += n.p; a.c += n.c; a.f += n.f; return a; }, { kcal: 0, p: 0, c: 0, f: 0 });
}
function sanitizeIdeas(v) {
  const list = Array.isArray(v) ? v : (v && Array.isArray(v.ideas) ? v.ideas : []);
  return list.slice(0, 4).map(it => ({
    name: String(it.name || 'Öneri').slice(0, 80), why: String(it.why || '').slice(0, 160), minutes: num(it.minutes) || null,
    steps: (Array.isArray(it.steps) ? it.steps : []).slice(0, 5).map(x => String(x).slice(0, 160)),
    items: sanitizeFoodItems({ items: it.items || [] }).map((x, i) => ({ ...x, have: ((it.items || [])[i] || {}).have })),
    missing: (it.items || []).filter(x => x.have === false).map(x => String(x.name || '')),
  })).filter(x => x.items.length);
}

/* ---------- arayüz ---------- */
function KitchenPane() {
  useStore();
  const have = pantryHave();
  const need = pantryNeed();
  const soon = have.filter(x => daysLeft(x) <= 2);
  return html`<div className="stack">
    <div className="market-hero">
      <div className="mh-top"><span className="mh-ic"><${Icon} n="cart" s=${26} /></span><div><div className="mh-title">Markette misin?</div><div className="mh-sub">Ürünü çek ya da barkodunu tara; hedefine göre al mı, alma mı söyleyeyim.</div></div></div>
      <div className="grid2">
        <button className="btn primary" onClick=${() => openSheet(MarketSheet, { mode: 'photo' }, { full: true })}><${Icon} n="camera" s=${18} /> Fotoğrafla</button>
        <button className="btn ghost" onClick=${() => openSheet(MarketSheet, { mode: 'barcode' }, { full: true })}><${Icon} n="barcode" s=${18} /> Barkod</button>
      </div>
    </div>
    <${IdeasCard} />
    ${soon.length ? html`<div className="card soon-card">
      <div className="card-eyebrow">Hatırlatma</div>
      <div className="card-title sm">Önce bunları tüket</div>
      <div className="soon-list">${soon.map(x => { const [l, k] = expiryLabel(x); return html`<span key=${x.id} className=${'soon-chip ' + k}>${x.name} · ${l}</span>`; })}</div>
    </div>` : null}
    <${Section} title=${'Dolabım · ' + have.length} action=${html`<button className="link" onClick=${() => openSheet(PantryAddSheet, { status: 'have' }, { full: true })}><${Icon} n="plus" s=${16} /> Ekle</button>`}>
      ${have.length ? html`<div className="list">${have.map(x => html`<${PantryRow} key=${x.id} it=${x} />`)}</div>`
        : html`<${Empty} icon="fridge" title="Dolabın boş" body="Aldıklarını ekle; neyin bozulacağını hatırlatayım ve dolabındakilerle öğün önereyim. Fiş ya da poşet fotoğrafı da çekebilirsin." action=${html`<button className="btn primary" onClick=${() => openSheet(PantryAddSheet, { status: 'have' }, { full: true })}>Ürün ekle</button>`} />`}
    <//>
    <${ShoppingList} items=${need} />
  </div>`;
}

function PantryRow({ it }) {
  const [l, k] = expiryLabel(it);
  return html`<button className="row tap pantry-row" onClick=${() => openSheet(PantryItemSheet, { id: it.id }, { small: true })}>
    <span className=${'pr-dot ' + k}></span>
    <span className="row-main"><span className="row-title">${it.name}</span><span className="row-sub">${[it.qty, PANTRY_CATS[it.cat]].filter(Boolean).join(' · ')}</span></span>
    <span className=${'pr-exp ' + k}>${l}</span>
  </button>`;
}

function PantryItemSheet({ id, close, dismiss }) {
  const s = useStore();
  const it = (s.pantry || {})[id];
  if (!it) return null;
  const food = it.foodId ? findFood(it.foodId) : it.per100 ? { id: 'p:' + it.id, name: it.name, per100: it.per100, portions: [] } : (searchFoods(it.name, 1)[0] || null);
  return html`<div className="sheet-col">
    <${SheetHead} title=${it.name} sub=${[it.qty, expiryLabel(it)[0]].filter(Boolean).join(' · ')} onClose=${dismiss} />
    <div className="sheet-body stack">
      ${food ? html`<button className="btn primary block" onClick=${() => { close(); openSheet(FoodAmountSheet, { food, dayK: dayKey(), meal: defaultMeal() }); }}><${Icon} n="food" s=${18} /> Şimdi yiyorum, günlüğe ekle</button>` : null}
      <div className="grid2">
        <button className="btn ghost" onClick=${() => { removePantry(id); addPantry([{ name: it.name, cat: it.cat }], 'need'); toast('Bitti · alınacaklara eklendi'); close(); }}>Bitti, tekrar al</button>
        <button className="btn ghost" onClick=${() => { removePantry(id); toast('Dolaptan çıkarıldı'); close(); }}>Bitti</button>
      </div>
      <${Field} label="Miktar" id="pt-qty"><input id="pt-qty" className="inp" value=${it.qty || ''} placeholder="Ör. 6 adet, 500 g" onChange=${e => putDoc('pantry', { ...it, qty: e.target.value })} /><//>
      <div className="field"><span className="field-label">Dayanma süresi</span>
        <${Chips} value=${it.days || shelfDays(it)} onChange=${v => v && putDoc('pantry', { ...it, days: v })} options=${[2, 3, 5, 7, 14, 30, 90].map(k => ({ k, l: k + ' gün' }))} /></div>
    </div>
  </div>`;
}

function ShoppingList({ items }) {
  const [txt, setTxt] = useState('');
  const add = () => { const t = txt.trim(); if (!t) return; t.split(/[,\n]/).map(x => x.trim()).filter(Boolean).forEach(n => addPantry([{ name: n }], 'need')); setTxt(''); };
  const bought = items.filter(x => x.done);
  return html`<${Section} title=${'Alınacaklar · ' + items.filter(x => !x.done).length} action=${bought.length ? html`<button className="link" onClick=${() => { bought.forEach(moveToPantry); toast(bought.length + ' ürün dolaba eklendi'); }}>Alınanları dolaba taşı</button>` : null}>
    <div className="inline-form"><input className="inp" value=${txt} placeholder="Ör. yumurta, yoğurt, ıspanak" aria-label="Alınacak ürün" onChange=${e => setTxt(e.target.value)} onKeyDown=${e => e.key === 'Enter' && add()} /><button className="btn primary" onClick=${add}>Ekle</button></div>
    ${items.length ? html`<div className="list">${items.map(x => html`<div key=${x.id} className=${'row shop-row' + (x.done ? ' done' : '')}>
      <button className=${'checkbox' + (x.done ? ' on' : '')} aria-pressed=${!!x.done} aria-label=${x.name + ' alındı'} onClick=${() => putDoc('pantry', { ...x, done: !x.done })}>${x.done ? html`<${Icon} n="check" s=${16} w=${2.4} />` : null}</button>
      <span className="row-main"><span className="row-title">${x.name}</span></span>
      <button className="icon-btn sm" aria-label=${x.name + ' sil'} onClick=${() => removePantry(x.id)}><${Icon} n="x" s=${16} /></button>
    </div>`)}</div>` : html`<p className="muted small">Markette işaretle; "Alınanları dolaba taşı" ile dolabına geçsin.</p>`}
  <//>`;
}

function PantryAddSheet({ status = 'have', close, dismiss }) {
  const [q, setQ] = useState('');
  const [qty, setQty] = useState('');
  const [found, setFound] = useState(null); // fişten okunanlar
  const ai = useAIRun();
  const res = q.trim() ? searchFoods(q, 6) : [];
  const addOne = (name, extra = {}) => { addPantry([{ name, qty, ...extra }], status); toast(name + ' eklendi'); setQ(''); setQty(''); };
  const onPhoto = async (f) => {
    try {
      const im = await normalizeImage(f, 1800, 0.88);
      const v = await ai.run((signal) => AI.json(promptHaul(), { images: [im.blob], signal }));
      const items = v && Array.isArray(v.items) ? v.items.filter(x => x && x.name).map((x, i) => ({ ...x, key: i, on: true })) : [];
      setFound(items); if (v && !items.length) ai.setErr('Fotoğrafta gıda ürünü bulunamadı.');
    } catch { ai.setErr('Fotoğraf açılamadı.'); }
  };
  return html`<div className="sheet-col">
    <${SheetHead} title=${status === 'need' ? 'Alınacaklara ekle' : 'Dolaba ekle'} onClose=${dismiss} />
    <div className="sheet-body stack">
      <div className="search"><${Icon} n="search" s=${18} /><input className="inp bare" value=${q} placeholder="Ürün adı (ör. yoğurt)" aria-label="Ürün adı" onChange=${e => setQ(e.target.value)} onKeyDown=${e => e.key === 'Enter' && q.trim() && addOne(q.trim())} /></div>
      <${Field} label="Miktar (isteğe bağlı)" id="pa-qty"><input id="pa-qty" className="inp" value=${qty} placeholder="Ör. 1 kg, 6 adet" onChange=${e => setQty(e.target.value)} /><//>
      ${q.trim() ? html`<div className="list">
        <${Row} icon="plus" title=${'"' + q.trim() + '" ekle'} onClick=${() => addOne(q.trim())} />
        ${res.map(f => html`<${Row} key=${f.id} title=${f.name} sub=${fmt(f.per100.kcal) + ' kcal / 100 g'} onClick=${() => addOne(f.name, { foodId: f.custom ? f.id : f.id, cat: f.cat, per100: f.per100 })} />`)}
      </div>` : null}
      ${AI.images() ? html`<div className="card stack sm-gap">
        <div className="card-title sm">Fiş ya da poşet fotoğrafı</div>
        <p className="muted small">Market fişini ya da aldıklarını çek; hepsini tek seferde ekleyeyim.</p>
        <${PhotoPicker} onFile=${onPhoto} cameraLabel="Fişi çek" libLabel="Galeriden" disabled=${ai.busy} />
        ${ai.busy ? html`<${Thinking} text="Ürünler okunuyor…" onStop=${ai.stop} />` : null}
        ${ai.err ? html`<div className="notice bad">${ai.err}</div>` : null}
        ${found && found.length ? html`<div className="list">${found.map(x => html`<button key=${x.key} className="row tap" onClick=${() => setFound(found.map(y => y.key === x.key ? { ...y, on: !y.on } : y))}>
          <span className=${'checkbox' + (x.on ? ' on' : '')}>${x.on ? html`<${Icon} n="check" s=${16} w=${2.4} />` : null}</span>
          <span className="row-main"><span className="row-title">${x.name}</span><span className="row-sub">${[x.qty, PANTRY_CATS[x.cat]].filter(Boolean).join(' · ')}</span></span>
        </button>`)}</div>
        <button className="btn primary block" disabled=${!found.some(x => x.on)} onClick=${() => { const sel = found.filter(x => x.on); addPantry(sel, status); toast(sel.length + ' ürün eklendi'); close(); }}>${found.filter(x => x.on).length} ürünü ekle</button>` : null}
      </div>` : null}
    </div>
  </div>`;
}

function MarketSheet({ mode: mode0 = 'photo', close, dismiss }) {
  const [mode, setMode] = useState(mode0);
  const [img, setImg] = useState(null);
  const [code, setCode] = useState('');
  const [res, setRes] = useState(null);   // {name, brand, per100, verdict, score, reasons, better, portion, cat, days, src}
  const [msg, setMsg] = useState('');
  const ai = useAIRun();
  const evalKnown = (food, src) => {
    const j = judgeProduct(food.per100, food.name);
    setRes({ name: food.name, brand: food.brand || '', per100: food.per100, barcode: food.barcode || '', ...j, better: [], portion: '', cat: guessCat(food.name), src, food });
  };
  const askAI = async (image, known) => {
    setMsg('');
    const v = await ai.run((signal) => AI.json(promptMarket(known && known.per100), { images: image ? [image.blob] : [], signal }));
    if (!v) return;
    const p = v.per100 || {};
    const per100 = { kcal: num(p.kcal) || 0, p: num(p.p) || 0, c: num(p.c) || 0, f: num(p.f) || 0, fib: num(p.fib) || 0, sugar: num(p.sugar), salt: num(p.salt) };
    setRes({
      name: String(v.name || (known && known.name) || 'Ürün').slice(0, 80), brand: v.brand || (known && known.brand) || '', per100: known ? known.per100 : per100,
      verdict: VERDICT[v.verdict] ? v.verdict : judgeProduct(per100, v.name).verdict, score: clamp(num(v.score) ?? 5, 0, 10),
      reasons: (Array.isArray(v.reasons) ? v.reasons : []).slice(0, 5).map(r => typeof r === 'string' ? { t: r, good: null } : { t: String(r.t || ''), good: r.good }),
      better: (Array.isArray(v.better) ? v.better : []).slice(0, 3).map(String), portion: String(v.portion || ''), cat: PANTRY_CATS[v.cat] ? v.cat : guessCat(v.name || ''),
      days: num(v.days), src: 'ai', barcode: known ? known.barcode : '', food: known || null,
    });
  };
  const lookup = async (c) => {
    c = String(c || '').replace(/\D/g, '');
    if (c.length < 6) { setMsg('Geçerli bir barkod girin.'); return; }
    setCode(c); setMsg('Ürün aranıyor…'); setRes(null);
    const local = foodByBarcode(c);
    const off = local || (await BarcodeDB.lookup(c)) || (await lookupOpenFoodFacts(c));
    if (off) { setMsg(''); evalKnown({ ...off, barcode: c }, 'barcode'); return; }
    setMsg(AI.images() ? 'Bu barkod veritabanında yok. Ürünün önünü ya da etiketini fotoğrafla.' : 'Bu barkod veritabanında yok.');
    setMode('photo');
  };
  const onPhoto = async (f) => {
    setRes(null); setMsg('');
    try {
      const im = await normalizeImage(f, 1800, 0.88); setImg(im);
      let c = null; try { c = await decodeBarcode(im.canvas); } catch { }
      let known = null;
      if (c) { known = foodByBarcode(c) || (await BarcodeDB.lookup(c)) || (await lookupOpenFoodFacts(c)); if (known) known = { ...known, barcode: c }; }
      if (AI.images()) await askAI(im, known);
      else if (known) evalKnown(known, 'barcode');
      else setMsg('Fotoğraf analizi için Profil › Yapay zekâ bölümünden anahtar girin ya da barkodu tarayın.');
    } catch { setMsg('Fotoğraf açılamadı.'); }
  };
  useEffect(() => {
    if (!NATIVE) return;
    window.__formaScan = (c) => { if (c) lookup(String(c)); };
    return () => { window.__formaScan = null; };
  }, []);
  const buy = () => {
    addPantry([{ name: res.name, per100: res.per100, cat: res.cat, days: res.days, barcode: res.barcode, foodId: res.food && res.food.id && Store.s.foods[res.food.id] ? res.food.id : null }], 'have');
    toast('Dolaba eklendi'); close();
  };
  const eatNow = () => {
    let food = res.food && res.food.id ? res.food : null;
    if (!food) { food = { id: uid('food_'), name: res.name, brand: res.brand, barcode: res.barcode, per100: res.per100, portions: [], createdAt: Date.now() }; putDoc('foods', food); }
    close(); openSheet(FoodAmountSheet, { food: { ...food, custom: true }, dayK: dayKey(), meal: defaultMeal() });
  };
  const V = res ? VERDICT[res.verdict] : null;
  return html`<div className="sheet-col">
    <${SheetHead} title="Market asistanı" sub="Al mı, alma mı?" onClose=${dismiss} />
    <div className="sheet-body stack">
      <${Segmented} value=${mode} onChange=${setMode} options=${[{ k: 'photo', l: 'Fotoğraf' }, { k: 'barcode', l: 'Barkod' }]} />
      ${mode === 'photo' ? html`
        ${AI.images() ? null : html`<div className="notice warn"><${Icon} n="info" s=${18} /> Fotoğrafla değerlendirme için yapay zekâ anahtarı gerekir (Profil › Yapay zekâ). Barkodla değerlendirme anahtarsız çalışır.</div>`}
        <${PhotoPicker} onFile=${onPhoto} cameraLabel="Ürünü çek" libLabel="Galeriden" disabled=${ai.busy} />
        ${img && !res ? html`<img className="photo-prev" src=${img.url} alt="Ürün fotoğrafı" />` : null}` : html`
        ${NATIVE ? html`<button className="btn primary block lg" onClick=${() => native({ type: 'scan' })}><${Icon} n="barcode" s=${18} /> Kamerayla tara</button>` : null}
        <div className="inline-form"><input className="inp mono" inputMode="numeric" placeholder="Barkod numarası" value=${code} onChange=${e => setCode(e.target.value.replace(/\D/g, ''))} onKeyDown=${e => e.key === 'Enter' && lookup(code)} aria-label="Barkod numarası" /><button className="btn primary" onClick=${() => lookup(code)}>Ara</button></div>`}
      ${ai.busy ? html`<${Thinking} text="Ürün değerlendiriliyor…" onStop=${ai.stop} />` : null}
      ${msg ? html`<div className="notice">${msg}</div>` : null}
      ${ai.err ? html`<div className="notice bad">${ai.err}</div>` : null}
      ${res ? html`<div className=${'verdict v-' + V[1]}>
        <div className="vd-top">
          <span className="vd-badge"><${Icon} n=${V[2]} s=${22} w=${2.6} /> ${V[0]}</span>
          <span className="vd-score mono">${fmt(res.score, 1)}<small>/10</small></span>
        </div>
        <div className="vd-name">${res.name}${res.brand ? html` <span className="muted">· ${res.brand}</span>` : null}</div>
        <div className="vd-nutr mono">
          <span><b>${fmt(res.per100.kcal)}</b> kcal</span><span>P <b>${fmt(res.per100.p, 1)}</b></span><span>K <b>${fmt(res.per100.c, 1)}</b></span><span>Y <b>${fmt(res.per100.f, 1)}</b></span>
          ${res.per100.sugar != null ? html`<span>Şeker <b>${fmt(res.per100.sugar, 1)}</b></span>` : null}${res.per100.salt != null ? html`<span>Tuz <b>${fmt(res.per100.salt, 1)}</b></span>` : null}
        </div>
        <div className="muted small">100 g başına · ${res.src === 'ai' ? 'yapay zekâ değerlendirmesi' : 'barkod verisi ve kural seti'}</div>
        ${res.reasons.length ? html`<ul className="vd-why">${res.reasons.map((r, i) => html`<li key=${i} className=${r.good === true ? 'g' : r.good === false ? 'b' : ''}>${r.t}</li>`)}</ul>` : null}
        ${res.portion ? html`<div className="vd-tip"><b>Porsiyon:</b> ${res.portion}</div>` : null}
        ${res.better.length ? html`<div className="vd-tip"><b>Daha iyi seçenek:</b> ${res.better.join(' · ')}</div>` : null}
      </div>
      <div className="grid2">
        <button className="btn primary" onClick=${buy}><${Icon} n="check" s=${18} /> Dolaba ekle</button>
        <button className="btn ghost" onClick=${eatNow}>Şimdi yiyorum</button>
      </div>
      ${res.src !== 'ai' && AI.available() ? html`<button className="btn ghost block" disabled=${ai.busy} onClick=${() => askAI(img, { ...res.food, name: res.name, brand: res.brand, per100: res.per100, barcode: res.barcode })}><${Icon} n="spark" s=${16} /> Yapay zekâya ayrıntılı sor</button>` : null}
      <button className="btn ghost block" onClick=${() => { setRes(null); setImg(null); setCode(''); }}>Başka ürün</button>` : null}
    </div>
  </div>`;
}

function IdeasCard() {
  useStore();
  const [meal, setMeal] = useState(defaultMeal());
  const [ideas, setIdeas] = useState(null);
  const [open, setOpen] = useState(null);
  const ai = useAIRun();
  const bud = mealBudget(meal);
  const have = pantryHave().map(x => x.name);
  const fetchIdeas = async (useAI) => {
    setOpen(null);
    // yerleşik tarifler hemen gelir; yapay zekâ önerisi hazır olunca yerini alır
    setIdeas({ list: offlineIdeas(meal), src: 'local' });
    if (useAI && AI.available()) {
      const v = await ai.run((signal) => AI.json(promptIdeas(meal, have, bud.kcal, bud.p), { signal }));
      const list = v ? sanitizeIdeas(v) : [];
      if (list.length) setIdeas({ list, src: 'ai' });
    }
  };
  useEffect(() => { setIdeas(null); }, [meal]);
  const logIdea = (idea) => {
    const entries = idea.items.map(it => makeEntry({ name: it.name, grams: it.grams, per100: it.per100, meal, src: 'db', foodId: it.foodId || null }));
    addEntries(dayKey(), entries);
    toast(`${mealLabel(meal)} günlüğe eklendi · ${fmt(sum(entries, e => e.kcal))} kcal`);
  };
  const toList = (idea) => { idea.missing.forEach(n => addPantry([{ name: n }], 'need')); toast(idea.missing.length + ' malzeme alınacaklara eklendi'); };
  return html`<div className="card ideas-card">
    <div className="row-between"><div><div className="card-eyebrow">Mutfak yardımcısı</div><div className="card-title">Ne yesem?</div></div><span className="ic-badge"><${Icon} n="chef" s=${24} /></span></div>
    <div className="hscroll"><${Chips} value=${meal} onChange=${v => v && setMeal(v)} options=${MEALS.map(m => ({ k: m.k, l: m.l }))} /></div>
    ${bud.over ? html`<div className="notice warn small">Bugünkü kalori hedefini doldurdun; hafif ve proteinli seçenekler öneririm.</div>` : null}
    <div className="muted small">Bu öğün için yaklaşık <b>${fmt(bud.kcal)} kcal</b> ve <b>${fmt(bud.p)} g protein</b> ${have.length ? '· dolabındaki ' + have.length + ' üründen öneririm' : '· dolabına ürün eklersen onlara göre öneririm'}</div>
    ${ai.busy ? html`<${Thinking} text="Sana özel öneriler hazırlanıyor…" onStop=${ai.stop} />` : html`<div className="btn-row">
      <button className="btn primary grow" onClick=${() => fetchIdeas(true)}><${Icon} n="spark" s=${16} /> ${ideas ? 'Yeni öneriler' : 'Öneri getir'}</button>
    </div>`}
    ${ai.err ? html`<div className="notice bad">${ai.err}</div>` : null}
    ${ideas ? html`<div className="stack sm-gap">
      ${ideas.list.map((idea, i) => { const t = ideaTotals(idea); const isOpen = open === i; return html`<div key=${i} className="idea">
        <button className="idea-head" aria-expanded=${isOpen} onClick=${() => setOpen(isOpen ? null : i)}>
          <span className="grow"><span className="idea-name">${idea.name}</span><span className="idea-why">${idea.why}</span></span>
          <span className="idea-kcal mono"><b>${fmt(t.kcal)}</b><small>kcal</small></span>
        </button>
        <div className="idea-macros mono small">P ${fmt(t.p)} g · K ${fmt(t.c)} g · Y ${fmt(t.f)} g${idea.minutes ? ' · ' + idea.minutes + ' dk' : ''}</div>
        ${isOpen ? html`<div className="idea-body">
          <ul className="idea-items">${idea.items.map((it, j) => html`<li key=${j} className=${it.have === false ? 'miss' : ''}><span>${it.name}</span><span className="mono">${fmt(it.grams)} g</span></li>`)}</ul>
          ${idea.steps.length ? html`<ol className="idea-steps">${idea.steps.map((s, j) => html`<li key=${j}>${s}</li>`)}</ol>` : null}
          ${idea.missing.length ? html`<div className="muted small">Eksik: ${idea.missing.join(', ')}</div>` : null}
        </div>` : null}
        <div className="btn-row">
          <button className="btn primary sm grow" onClick=${() => logIdea(idea)}><${Icon} n="plus" s=${15} /> Günlüğe ekle</button>
          ${idea.missing.length ? html`<button className="btn ghost sm" onClick=${() => toList(idea)}>Eksikleri listeye</button>` : null}
        </div>
      </div>`; })}
      <p className="muted small">${ideas.src === 'ai' ? 'Yapay zekâ önerisi; gramajları ihtiyacına göre değiştirebilirsin.' : 'Yerleşik tarif önerileri' + (AI.available() ? '' : ' · daha kişisel öneriler için Profil › Yapay zekâ bölümünden anahtar gir')}.</p>
    </div>` : null}
  </div>`;
}

/* Bugün ekranı için kısa hatırlatma */
function PantryReminder() {
  useStore();
  const soon = pantryHave().filter(x => daysLeft(x) <= 1);
  if (!soon.length) return null;
  return html`<button className="card soon-card tap" onClick=${() => { setTab('food'); UI.set({ foodPane: 'kitchen' }); }}>
    <div className="row-between"><div className="card-eyebrow">Dolabından hatırlatma</div><${Icon} n="right" s=${18} /></div>
    <div className="soon-list">${soon.slice(0, 5).map(x => html`<span key=${x.id} className=${'soon-chip ' + expiryLabel(x)[1]}>${x.name} · ${expiryLabel(x)[0]}</span>`)}</div>
  </button>`;
}
