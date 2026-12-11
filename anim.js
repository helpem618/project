/* Forma — hareket animasyonları (doğru form / sık hata) ve kas haritası */

/* ---------- iskelet ölçüleri (SVG birimi, viewBox 240×200) ---------- */
const FIG = { L1: 22, L2: 24, NECK: 6, HEAD: 9.5, UA: 27, FA: 24, HAND: 5, TH: 38, SH: 36, FOOT: 13, HEEL: 3, SW: 15, HW: 9 };
const FLOOR = 184;
const D2R = Math.PI / 180;
const ldir = (a) => [Math.sin(a * D2R), Math.cos(a * D2R)];   // uzuv: 0 = aşağı, + = öne (+x)
const tdir = (a) => [Math.sin(a * D2R), -Math.cos(a * D2R)];  // gövde: 0 = yukarı, + = öne eğik
const vadd = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];
const angOf = (from, to) => Math.atan2(to[0] - from[0], to[1] - from[1]) / D2R;

/* iki kemikli ters kinematik: kök → hedef; bend +1 eklem (vy,-vx) yönünde, -1 tersi */
function ik2(root, target, l1, l2, bend) {
  const dx = target[0] - root[0], dy = target[1] - root[1];
  let d = Math.hypot(dx, dy) || 0.001;
  const ux = dx / d, uy = dy / d;
  d = clamp(d, Math.abs(l1 - l2) + 0.5, l1 + l2 - 0.2);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const px = root[0] + ux * a, py = root[1] + uy * a;
  const j = bend > 0 ? [px + uy * h, py - ux * h] : [px - uy * h, py + ux * h];
  return [j, [root[0] + ux * d, root[1] + uy * d]];
}

const SIDE_BASE = { t1: 0, h: 0, a: 0, l: 0, ft: 90, sh: 0, hb: 0, dx: 0, dy: 0, e: 0.5, rp: 0 };
const FRONT_BASE = { t: 0, sw: 1, a: 8, z: 0, l: 3, lz: 0, s: 3, sz: 0, sh: 0, dx: 0, dy: 0, e: 0.5, rot: 0, tl: 1 };
const ANGLE_KEYS = new Set(['t1', 't2', 'h', 'a', 'f', 'a2', 'f2', 'w', 'w2', 'l', 's', 'l2', 's2', 'ft', 'ft2', 'rp', 't', 'rot',
  'aL', 'aR', 'fL', 'fR', 'zL', 'zR', 'fzL', 'fzR', 'lL', 'lR', 'sL', 'sR', 'lzL', 'lzR', 'szL', 'szR', 'z', 'fz', 'lz', 'sz']);
const IK_KEYS = ['wA', 'wB', 'kA', 'kB', 'wL', 'wR', 'kL', 'kR'];

/* ---------- yan görünüm çözücü ---------- */
function solveSide(p, spec) {
  const t2 = p.t2, L = FIG;
  const hip0 = [0, 0];
  const mid = vadd(hip0, tdir(p.t1), L.L1);
  const neck = vadd(mid, tdir(t2), L.L2);
  const sh = vadd(neck, tdir(t2), -(3 - (p.sh || 0)));
  const nb = [-Math.cos(t2 * D2R), -Math.sin(t2 * D2R)]; // sırt yönü normali
  const arm = (a, f, w) => { const el = vadd(sh, ldir(a), L.UA); const wr = vadd(el, ldir(f), L.FA); return { el, wr, hd: vadd(wr, ldir(w), L.HAND) }; };
  const leg = (l, s, ftAbs, root) => { const kn = vadd(root, ldir(l), L.TH); const an = vadd(kn, ldir(s), L.SH); return { kn, an, toe: vadd(an, ldir(ftAbs), L.FOOT), heel: vadd(an, ldir(ftAbs), -L.HEEL) }; };
  const ftA = p.ftr != null ? p.s + 90 + p.ftr : p.ft;
  const ftB = p.ftr2 != null ? p.s2 + 90 + p.ftr2 : (p.ft2 != null ? p.ft2 : ftA);
  let A = arm(p.a, p.f, p.w), B = arm(p.a2, p.f2, p.w2);
  let LA = leg(p.l, p.s, ftA, hip0), LB = leg(p.l2, p.s2, ftB, hip0);
  const named = { hip: hip0, shoulder: sh, wrist: A.wr, ankle: LA.an, ankle2: LB.an, knee: LA.kn, knee2: LB.kn, toe: LA.toe, toe2: LB.toe };
  // sabitleme
  let off;
  const pin = spec.pin || ['floor', 'hip', 120];
  if (pin[0] === 'floor') {
    const pts = [[LA.toe, 3], [LA.heel, 3], [LB.toe, 3], [LB.heel, 3], [LA.kn, 6], [LB.kn, 6], [hip0, 7.5], [mid, 7.5], [sh, 7.5], [A.hd, 3], [B.hd, 3], [A.el, 4.5], [B.el, 4.5]];
    const head = vadd(neck, tdir(t2 + p.h), L.NECK + L.HEAD);
    pts.push([head, L.HEAD]);
    const low = Math.max(...pts.map(([q, r]) => q[1] + r));
    const px = named[pin[1]] || hip0;
    off = [pin[2] - px[0], FLOOR - 0.5 - low];
  } else {
    const q = named[pin[0]] || hip0;
    off = [pin[1] - q[0], pin[2] - q[1]];
  }
  off = [off[0] + (p.dx || 0), off[1] + (p.dy || 0)];
  const T = (q) => [q[0] + off[0], q[1] + off[1]];
  const out = {
    view: 'side', nb, t2, hip: T(hip0), mid: T(mid), neck: T(neck), sh: T(sh),
    head: T(vadd(vadd(neck, tdir(t2 + p.h), L.NECK + L.HEAD), nb, p.hb || 0)),
    el: T(A.el), wr: T(A.wr), hd: T(A.hd), el2: T(B.el), wr2: T(B.wr), hd2: T(B.hd),
    kn: T(LA.kn), an: T(LA.an), toe: T(LA.toe), heel: T(LA.heel),
    kn2: T(LB.kn), an2: T(LB.an), toe2: T(LB.toe), heel2: T(LB.heel), rp: p.rp, tw: p.tw || 0,
  };
  // ters kinematik uzuvlar (dünya koordinatında hedef)
  const ikArm = (tg, bend, k) => { const [el, wr] = ik2(out.sh, tg, L.UA, L.FA, bend); out['el' + k] = el; out['wr' + k] = wr; out['hd' + k] = vadd(wr, ldir(angOf(el, wr)), L.HAND); };
  const ikLeg = (tg, bend, k, ft) => { const [kn, an] = ik2(out.hip, tg, L.TH, L.SH, bend); out['kn' + k] = kn; out['an' + k] = an; out['toe' + k] = vadd(an, ldir(ft), L.FOOT); out['heel' + k] = vadd(an, ldir(ft), -L.HEEL); };
  if (p.wA) ikArm(p.wA, spec.bendA ?? -1, '');
  if (p.wB) ikArm(p.wB, spec.bendB ?? spec.bendA ?? -1, '2');
  if (p.kA) ikLeg(p.kA, spec.bendL ?? 1, '', ftA);
  if (p.kB) ikLeg(p.kB, spec.bendL2 ?? spec.bendL ?? 1, '2', ftB);
  return out;
}

/* ---------- ön görünüm çözücü ---------- */
const FRONT_UPPER = ['chest', 'neck', 'head', 'shL', 'shR', 'elL', 'elR', 'wrL', 'wrR'];
function solveFront(p, spec) {
  const L = FIG;
  const g = (k, side) => { const v = p[k + side]; return v != null ? v : p[k]; };
  const proj = (al, be, sgn) => [sgn * Math.sin(al * D2R) * Math.cos(be * D2R), Math.cos(al * D2R)];
  const up = tdir(p.t), perp = [Math.cos(p.t * D2R), Math.sin(p.t * D2R)];
  const P = [0, 0];
  const chest = vadd(P, up, L.L1 * p.tl);
  const neck = vadd(chest, up, L.L2 * p.tl);
  const shc = vadd(neck, up, -(3 - (p.sh || 0)));
  const pts = { pelvis: P, chest, neck, head: vadd(neck, up, L.NECK + L.HEAD) };
  // derinlik (ileri) bileşeni yalnız gövde öne/arkaya eğilince (bp) gerekir: anim3d.js solveFront3 ile aynı zincir
  const dz = {}, depth = (al, be) => Math.sin(al * D2R) * Math.sin(be * D2R);
  const twist = Math.sqrt(Math.max(0, 1 - (p.sw || 1) * (p.sw || 1))), tdirS = Math.sign((g('z', 'L') || 0) - (g('z', 'R') || 0)) || 0;
  for (const [side, sgn] of [['L', -1], ['R', 1]]) {
    const sh = vadd(shc, perp, sgn * L.SW * p.sw);
    const el = vadd(sh, proj(g('a', side), g('z', side), sgn), L.UA);
    const fa = g('f', side) != null ? g('f', side) : g('a', side), fz = g('fz', side) != null ? g('fz', side) : g('z', side);
    const wr = vadd(el, proj(fa, fz, sgn), L.FA);
    const hip = vadd(P, [1, 0], sgn * L.HW);
    const kn = vadd(hip, proj(g('l', side), g('lz', side), sgn), L.TH);
    const sa = g('s', side) != null ? g('s', side) : g('l', side), sz = g('sz', side) != null ? g('sz', side) : 0;
    const an = vadd(kn, proj(sa, sz, sgn), L.SH);
    Object.assign(pts, { ['sh' + side]: sh, ['el' + side]: el, ['wr' + side]: wr, ['hip' + side]: hip, ['kn' + side]: kn, ['an' + side]: an });
    dz['sh' + side] = -sgn * L.SW * twist * tdirS;
    dz['el' + side] = dz['sh' + side] + L.UA * depth(g('a', side), g('z', side));
    dz['wr' + side] = dz['el' + side] + L.FA * depth(fa, fz);
  }
  // bp: üst gövde (göğüs, baş, kollar) leğen çevresinde öne (+) / arkaya (−) eğilir; bacaklar yerinde kalır (eğilerek / yatarak)
  if (p.bp) {
    const cb = Math.cos(p.bp * D2R), sb = Math.sin(p.bp * D2R);
    for (const k of FRONT_UPPER) { const q = pts[k]; pts[k] = [q[0], q[1] * cb + (dz[k] || 0) * sb]; }
  }
  let off;
  const pin = spec.pin || ['floor', 'pelvis', 120];
  if (pin[0] === 'floor') {
    const low = Math.max(pts.anL[1] + 5, pts.anR[1] + 5, pts.knL[1] + 6, pts.knR[1] + 6, pts.pelvis[1] + 8, pts.wrL[1] + 4, pts.wrR[1] + 4);
    off = [pin[2] - pts[pin[1] || 'pelvis'][0], FLOOR - 0.5 - low];
  } else {
    const q = pts[pin[0]] || P;
    off = [pin[1] - q[0], pin[2] - q[1]];
  }
  off = [off[0] + (p.dx || 0), off[1] + (p.dy || 0)];
  const rot = p.rot || 0, c = Math.cos(rot * D2R), s = Math.sin(rot * D2R);
  const out = { view: 'front' };
  for (const [k, q] of Object.entries(pts)) out[k] = rot ? [q[0] * c - q[1] * s + off[0], q[0] * s + q[1] * c + off[1]] : [q[0] + off[0], q[1] + off[1]];
  for (const [k, side] of [['wL', 'L'], ['wR', 'R']]) if (p[k]) { const [el, wr] = ik2(out['sh' + side], p[k], L.UA, L.FA, side === 'L' ? 1 : -1); out['el' + side] = el; out['wr' + side] = wr; }
  for (const [k, side] of [['kL', 'L'], ['kR', 'R']]) if (p[k]) { const [kn, an] = ik2(out['hip' + side], p[k], L.TH, L.SH, side === 'L' ? -1 : 1); out['kn' + side] = kn; out['an' + side] = an; }
  for (const side of ['L', 'R']) { const sgn = side === 'L' ? -1 : 1; out['toe' + side] = vadd(out['an' + side], [sgn * 7, 2]); }
  return out;
}

/* ---------- kare (keyframe) hazırlığı ---------- */
function resolveFrames(mv, bad) {
  const front = mv.view === 'front';
  const base = front ? FRONT_BASE : SIDE_BASE;
  const raw = mv.frames.map((fr, i) => {
    let p = { ...base, ...(mv.base || {}), ...fr };
    if (bad && bad.f.includes(i)) p = { ...p, ...bad.p };
    return p;
  });
  // eksik IK hedeflerini önceki/sonraki karelerden tamamlama YOK: hedefsiz kare = açılarla çizilir
  return raw.map((p) => {
    if (!front) {
      if (p.t2 == null) p.t2 = p.t1;
      if (p.f == null) p.f = p.a;
      if (p.a2 == null) p.a2 = p.a;
      if (p.f2 == null) p.f2 = p.f;
      if (p.s == null) p.s = p.l;
      if (p.l2 == null) p.l2 = p.l;
      if (p.s2 == null) p.s2 = p.s;
      const ar = 'armsRel' in p ? p.armsRel : mv.armsRel;
      if (ar) { p.a = p.t2 + ar.a; p.f = p.t2 + ar.f; p.a2 = p.a; p.f2 = p.f; }
      if (p.w == null) p.w = p.f;
      if (p.w2 == null) p.w2 = p.f2;
      if (p.wA && !p.wB && !mv.freeB) p.wB = p.wA;
      if (p.kA && !p.kB && !mv.freeKB) p.kB = p.kA;
      // IK'lı uzuvların açılarını da kaydet (komşu kare hedefsizse açıyla geçiş yapılır)
      const g = solveSide(p, mv);
      if (p.wA) { p.a = angOf(g.sh, g.el); p.f = p.w = angOf(g.el, g.wr); }
      if (p.wB) { p.a2 = angOf(g.sh, g.el2); p.f2 = p.w2 = angOf(g.el2, g.wr2); }
      if (p.kA) { p.l = angOf(g.hip, g.kn); p.s = angOf(g.kn, g.an); }
      if (p.kB) { p.l2 = angOf(g.hip, g.kn2); p.s2 = angOf(g.kn2, g.an2); }
      // (IK açıları kaydedildikten sonra) ayak açısı her karede sayısal olsun (göreli ftr → mutlak ft; eksik ft2 = ft): aksi halde geçişte ayak "zıplar"
      if (p.ftr != null) { p.ft = p.s + 90 + p.ftr; delete p.ftr; }
      if (p.ftr2 != null) { p.ft2 = p.s2 + 90 + p.ftr2; delete p.ftr2; }
      if (p.ft2 == null) p.ft2 = p.ft;
    }
    return p;
  });
}
const easeIO = (x) => 0.5 - Math.cos(Math.PI * x) / 2;
function lerpAngle(a, b, k) { let d = ((b - a) % 360 + 540) % 360 - 180; return a + d * k; }
function blendPose(A, B, k) {
  const o = {};
  for (const key of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const a = A[key], b = B[key];
    if (IK_KEYS.includes(key)) { if (a && b) o[key] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; continue; }
    if (typeof a === 'number' && typeof b === 'number') o[key] = ANGLE_KEYS.has(key) ? lerpAngle(a, b, k) : a + (b - a) * k;
    else o[key] = k < 0.5 ? (a ?? b) : (b ?? a);
  }
  return o;
}
function timeline(mv) {
  const segs = mv.frames.map((fr, i) => ({ i, d: fr.d ?? 1, hold: fr.hold ?? 0 }));
  const total = segs.reduce((s, x) => s + x.d + x.hold, 0);
  return { segs, total };
}
/* ---------- kareler arası insansı geçiş ----------
   Döngüsel, zamana duyarlı monoton kübik Hermite (PCHIP / Fritsch–Carlson). Eklem hızı kareden kareye kesintisiz akar;
   yalnızca eklemin yön değiştirdiği (yerel uç) ya da desenin beklediği (hold) karede yavaşlayıp durur — her karede
   "robot gibi" durma yok. Monoton: değer segment uçlarının dışına taşmaz. Eğimler (frames, tl) başına bir kez hesaplanır. */
const _splineCache = new WeakMap();
const _wrapDeg = (a, b) => ((b - a) % 360 + 540) % 360 - 180; // lerpAngle ile aynı kısa yol
/* dL, dR: kareye giren / çıkan segmentteki değişim; hL, hR: süreleri. Yön değişimi ya da düzlük → 0 (yumuşak dönüş) */
function _pchipSlope(dL, dR, hL, hR) {
  if (!(hL > 0 && hR > 0)) return 0;
  const sL = dL / hL, sR = dR / hR;
  if (!(sL * sR > 0)) return 0;
  const w1 = 2 * hR + hL, w2 = hR + 2 * hL; // ağırlıklı harmonik ortalama: |m| ≤ 3·min(|sL|,|sR|) → taşma yok
  return (w1 + w2) / (w1 / sL + w2 / sR);
}
function _buildSpline(frames, tl) {
  const n = frames.length;
  const dur = new Array(n).fill(1), hold = new Array(n).fill(0);
  for (const sg of tl.segs) { dur[sg.i] = sg.d; hold[sg.i] = sg.hold; }
  const at = (j) => frames[((j % n) + n) % n];
  // j karesindeki eğim (birim/sn); c: IK bileşeni (0/1) ya da -1 (sayı). Komşuda anahtar yoksa o tarafta eğim 0
  const slope = (key, j, c, ang) => {
    if (hold[j] > 0) return 0;
    const A = at(j - 1)[key], B = at(j)[key], C = at(j + 1)[key];
    let a, b, cc;
    if (c < 0) { if (typeof A !== 'number' || typeof B !== 'number' || typeof C !== 'number') return 0; a = A; b = B; cc = C; }
    else { if (!A || !B || !C) return 0; a = A[c]; b = B[c]; cc = C[c]; }
    return _pchipSlope(ang ? _wrapDeg(a, b) : b - a, ang ? _wrapDeg(b, cc) : cc - b, dur[j], dur[(j + 1) % n]);
  };
  const segs = new Array(n);
  for (let i = 0; i < n; i++) {
    const ip = (i - 1 + n) % n, A = frames[ip], B = frames[i], h = dur[i], ents = [];
    for (const key of new Set([...Object.keys(A), ...Object.keys(B)])) { // anahtar kümesi ve sırası blendPose ile aynı
      const a = A[key], b = B[key];
      if (IK_KEYS.includes(key)) {
        if (a && b) ents.push({ key, ik: 1, a: a[0], d: b[0] - a[0], s0: slope(key, ip, 0, false) * h, s1: slope(key, i, 0, false) * h,
          ay: a[1], dy: b[1] - a[1], s0y: slope(key, ip, 1, false) * h, s1y: slope(key, i, 1, false) * h });
        continue;
      }
      if (typeof a === 'number' && typeof b === 'number') {
        const ang = ANGLE_KEYS.has(key);
        ents.push({ key, ik: 0, a, d: ang ? _wrapDeg(a, b) : b - a, s0: slope(key, ip, -1, ang) * h, s1: slope(key, i, -1, ang) * h });
      } else ents.push({ key, ik: 2, lo: a ?? b, hi: b ?? a });
    }
    segs[i] = ents;
  }
  return { tl, dur, hold, segs };
}
function _splineFor(frames, tl) {
  let S = _splineCache.get(frames);
  if (S && S.tl !== tl) { // aynı kareler başka bir timeline nesnesiyle: süreler aynıysa önbelleği kullan
    const sg = tl.segs;
    let same = sg.length === S.dur.length;
    for (let j = 0; same && j < sg.length; j++) same = S.dur[sg[j].i] === sg[j].d && S.hold[sg[j].i] === sg[j].hold;
    if (same) S.tl = tl; else S = null;
  }
  if (!S) { S = _buildSpline(frames, tl); _splineCache.set(frames, S); }
  return S;
}
function _evalSeg(ents, k) {
  const k2 = k * k, h01 = k2 * (3 - 2 * k), h10 = k * (1 - k) * (1 - k), h11 = k2 * (k - 1);
  const o = {};
  for (let q = 0; q < ents.length; q++) {
    const e = ents[q];
    if (e.ik === 0) o[e.key] = e.a + e.d * h01 + e.s0 * h10 + e.s1 * h11;
    else if (e.ik === 1) o[e.key] = [e.a + e.d * h01 + e.s0 * h10 + e.s1 * h11, e.ay + e.dy * h01 + e.s0y * h10 + e.s1y * h11];
    else o[e.key] = k < 0.5 ? e.lo : e.hi;
  }
  return o;
}
/* t saniyesindeki poz + etiket (segment/hold düzeni değişmedi: segment i = kare i-1 → kare i, ardından hold) */
function poseAt(mv, frames, tl, t) {
  let u = ((t % tl.total) + tl.total) % tl.total;
  const S = _splineFor(frames, tl);
  for (const sg of tl.segs) {
    if (u < sg.d) return { p: _evalSeg(S.segs[sg.i], u / sg.d), i: sg.i };
    u -= sg.d;
    if (u < sg.hold) return { p: frames[sg.i], i: sg.i, hold: true };
    u -= sg.hold;
  }
  return { p: frames[0], i: 0 };
}

/* ---------- insan fiziği katmanı (çizimde kullanılır; poseAt / solveSide saf kalır, testleri onları doğrular) ----------
   1) Tempo: iki ucu durgun (tüm eğimleri 0) segmentlerde ilerleme eğrisi faza göre. İniş/uzama (ecc) kontrollü ve neredeyse
      sabit hızlı; kalkış/kasılma (con) dipten hızla çıkar, kilide yavaşlayarak oturur. Uçlarda hız yine 0 (sıçrama yok).
   2) Eklem sırası: aynı segmentte eklemler aynı anda başlayıp bitmez. Her anahtar eşit uzunlukta, kaydırılmış bir pencerede
      ilerler: gövde önde, uç eklemler (ön kol, bilek, ayak, baş) geride; menteşe ve çömelmede faza göre özel sıra (PHYS_SEQ).
   3) Denge: ayakta, serbest ağırlıkla yapılan yan görünüm desenlerinde gövde + yük ağırlık merkezi (Dempster oranları) ayak
      tabanının üstünde tutulur. Üst gövde ve kollar birlikte kaydırılır, bacaklar sabit bileklere IK ile yeniden çözülür;
      bacak yetmezse kalça biraz iner (ayak bileği stratejisi). Aynı poz → aynı sonuç (durumsuz). */
const _progLUT = (pow1, pow2) => {   // hız ∝ k^pow1 · (1−k)^pow2 → normalize birikimli ilerleme (129 nokta)
  const n = 128, out = new Float64Array(n + 1); let acc = 0;
  for (let i = 1; i <= n; i++) { const k = (i - 0.5) / n; acc += Math.pow(k, pow1) * Math.pow(1 - k, pow2); out[i] = acc; }
  for (let i = 1; i <= n; i++) out[i] /= acc;
  return out;
};
const PHYS_Q = { con: _progLUT(1, 1.8), ecc: _progLUT(0.55, 0.55) };
const _lut = (L, k) => { if (k <= 0) return 0; if (k >= 1) return 1; const x = k * 128, i = Math.floor(x); return L[i] + (L[i + 1] - L[i]) * (x - i); };
const _smooth = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
// anahtarın segment içindeki gecikmesi (pencere başlangıcı, sonra en küçüğe göre sıfırlanır)
const PHYS_LAG = { t1: 0, t2: 0.03, t: 0, rot: 0, bp: 0, tw: 0.02, dx: 0, dy: 0, l: 0.02, lz: 0.02, s: 0.06, sz: 0.06, ft: 0.1,
  a: 0.03, z: 0.03, f: 0.08, fz: 0.08, w: 0.12, sh: 0.05, h: 0.12, hb: 0.1 };
const SEQ_HINGE = { con: { l: 0, s: 0.02, ft: 0.06, t1: 0.12, t2: 0.13, h: 0.15 }, ecc: { t1: 0, t2: 0.02, l: 0.1, s: 0.12, h: 0.12 } };
const SEQ_SQUAT = { ecc: { t1: 0, t2: 0.02, l: 0.05, s: 0.06 }, con: { l: 0, s: 0, t1: 0.05, t2: 0.06 } };
const PHYS_SEQ = { hinge: SEQ_HINGE, rdl: SEQ_HINGE, good_morning: SEQ_HINGE, kb_swing: SEQ_HINGE, squat: SEQ_SQUAT, front_squat: SEQ_SQUAT, goblet: SEQ_SQUAT, squat_bw: SEQ_SQUAT, thruster: SEQ_SQUAT };
const _lagOf = (mv, ph, key) => {
  const o = PHYS_SEQ[mv.key] && PHYS_SEQ[mv.key][ph];
  if (o && o[key] != null) return o[key];
  const base = key.length > 1 && /[LR2]$/.test(key) ? key.slice(0, -1) : key;   // aL, fR, l2 → a, f, l
  return o && o[base] != null ? o[base] : (PHYS_LAG[key] ?? PHYS_LAG[base] ?? 0.04);
};
const _physCache = new WeakMap();
function _physFor(mv, frames, tl) {
  let P = _physCache.get(frames);
  if (P && P.tl === tl && P.mv === mv) return P;
  const S = _splineFor(frames, tl);
  const seg = S.segs.map((ents, i) => {
    let rest = true;
    for (const e of ents) {
      if (e.ik === 0 && (e.s0 !== 0 || e.s1 !== 0)) rest = false;
      if (e.ik === 1 && (e.s0 !== 0 || e.s1 !== 0 || e.s0y !== 0 || e.s1y !== 0)) rest = false;
    }
    const ph = typeof arrivalPhase === 'function' ? arrivalPhase(mv, i) : null;
    const lag = ents.map((e) => (e.ik === 0 && Math.abs(e.d) > 1e-6 && e.key !== 'e' ? _lagOf(mv, ph || 'con', e.key) : null));
    const vals = lag.filter((v) => v != null), lo = vals.length > 1 ? Math.min(...vals) : 0, hi = vals.length > 1 ? Math.max(...vals) : 0;
    return { rest, Q: ph ? PHYS_Q[ph] : null, lag: lag.map((v) => (v == null || vals.length < 2 ? 0 : v - lo)), win: 1 - Math.min(0.3, hi - lo) };
  });
  P = { tl, mv, seg };
  _physCache.set(frames, P);
  return P;
}
function _evalRest(ents, k, I) {
  const o = {};
  for (let q = 0; q < ents.length; q++) {
    const e = ents[q], kk = (k - I.lag[q]) / I.win, pr = I.Q ? _lut(I.Q, kk) : _smooth(kk);
    if (e.ik === 0) o[e.key] = e.a + e.d * pr;
    else if (e.ik === 1) o[e.key] = [e.a + e.d * pr, e.ay + e.dy * pr];
    else o[e.key] = k < 0.5 ? e.lo : e.hi;
  }
  return o;
}
/* poseAt ile aynı segment/hold düzeni ve etiketler; yalnız durgun segmentlerde tempo + eklem sırası uygulanır */
function physPose(mv, frames, tl, t) {
  let u = ((t % tl.total) + tl.total) % tl.total;
  const S = _splineFor(frames, tl), P = _physFor(mv, frames, tl);
  for (const sg of tl.segs) {
    if (u < sg.d) { const I = P.seg[sg.i], k = u / sg.d; return { p: I.rest ? _evalRest(S.segs[sg.i], k, I) : _evalSeg(S.segs[sg.i], k), i: sg.i }; }
    u -= sg.d;
    if (u < sg.hold) return { p: frames[sg.i], i: sg.i, hold: true };
    u -= sg.hold;
  }
  return { p: frames[0], i: 0 };
}

/* ---- denge ---- */
const PHYS_DYN = new Set(['walk', 'run', 'treadmill', 'carry', 'stairs', 'rope', 'box_jump', 'burpee', 'kb_swing', 'jacks', 'swim', 'climber', 'getup']);
const PHYS_FREE = new Set(['plate', 'db', 'kb', 'ball', 'mat', 'landmine']);
const _balCache = new WeakMap();
function _balSpec(mv) {
  let B = _balCache.get(mv);
  if (B) return B;
  const pin = (mv.pin || ['floor'])[0], props = mv.props || [];
  const on = mv.view !== 'front' && !mv.noBalance && !PHYS_DYN.has(mv.key) && ['ankle', 'ankle2', 'toe', 'floor'].includes(pin) && props.every((pr) => PHYS_FREE.has(pr.k));
  const load = [];   // { at: 'back' | 'hands' | 'near', m: vücut ağırlığına oran }
  for (const pr of props) {
    if (pr.k === 'plate') load.push({ at: pr.at === 'back' ? 'back' : 'hands', m: (pr.r || 17) >= 17 ? 0.6 : (pr.r || 17) >= 15 ? 0.45 : 0.25 });
    else if (pr.k === 'db') load.push({ at: pr.one ? 'near' : 'hands', m: pr.one ? 0.1 : 0.2 });
    else if (pr.k === 'kb') load.push({ at: 'hands', m: 0.2 });
    else if (pr.k === 'ball') load.push({ at: 'hands', m: 0.08 });
    else if (pr.k === 'landmine') load.push({ at: 'hands', m: 0.12 });
  }
  const lm = load.reduce((a, b) => a + b.m, 0);
  B = { on, load, heavy: lm >= 0.4, bend: mv.bendL ?? 1, bend2: mv.bendL2 ?? mv.bendL ?? 1 };
  _balCache.set(mv, B);
  return B;
}
const _segCom = (g, load) => {
  const L = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const parts = [[L(g.neck, g.head, 0.6), 0.081], [L(g.hip, g.mid, 0.5), 0.25], [L(g.mid, g.neck, 0.5), 0.247]];
  for (const s of ['', '2']) parts.push([L(g.sh, g['el' + s], 0.436), 0.028], [L(g['el' + s], g['wr' + s], 0.43), 0.016], [L(g['wr' + s], g['hd' + s], 0.5), 0.006],
    [L(g.hip, g['kn' + s], 0.433), 0.1], [L(g['kn' + s], g['an' + s], 0.433), 0.0465], [L(g['heel' + s], g['toe' + s], 0.5), 0.0145]);
  for (const ld of load) {
    const q = ld.at === 'back' ? vadd(g.sh, g.nb, 6) : ld.at === 'near' ? g.hd : L(g.hd, g.hd2, 0.5);
    parts.push([q, ld.m]);
  }
  let m = 0, x = 0; for (const [q, w] of parts) { m += w; x += q[0] * w; }
  return x / m;
};
const BAL_UP = ['hip', 'mid', 'neck', 'sh', 'head', 'el', 'wr', 'hd', 'el2', 'wr2', 'hd2'];
// diz: kalça → bilek iki kemik çözümü, tam düz bacağa kadar sürekli (ik2'nin 0,2 payı yok); side +1 = öne (anatomik)
function _knee(hip, an, side) {
  const l1 = FIG.TH, l2 = FIG.SH, dx = an[0] - hip[0], dy = an[1] - hip[1], D = Math.hypot(dx, dy) || 1e-6, d = Math.min(Math.max(D, l1 - l2 + 0.1), l1 + l2 - 1e-4);
  const ux = dx / D, uy = dy / D, a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  return side > 0 ? [hip[0] + ux * a + uy * h, hip[1] + uy * a - ux * h] : [hip[0] + ux * a - uy * h, hip[1] + uy * a + ux * h];
}
function _shiftUpper(g, B, dx) {
  const R = FIG.TH + FIG.SH - 0.05;
  // kalça her iki bileğin erişiminde kalsın (kırpma sürekli: sıçrama yok); yetişmezse kalça biraz iner (ayak bileği stratejisi)
  for (const s of ['', '2']) { const a = g['an' + s], m = R - 6; dx = Math.min(Math.max(g.hip[0] + dx, a[0] - m), a[0] + m) - g.hip[0]; }
  const hx = g.hip[0] + dx;
  let low = 0;
  for (const s of ['', '2']) { const a = g['an' + s], ox = hx - a[0]; const need = a[1] - Math.sqrt(R * R - ox * ox); if (g.hip[1] < need) low = Math.max(low, need - g.hip[1]); }
  if (dx !== 0 || low !== 0) for (const k of BAL_UP) g[k] = [g[k][0] + dx, g[k][1] + low];
  g.kn = _knee(g.hip, g.an, B.bend);
  g.kn2 = _knee(g.hip, g.an2, B.bend2);
  return Math.abs(dx) > 1e-9;
}
/* yan görünüm çözümü + denge düzeltmesi (yerinde) */
function balanceSide(g, mv) {
  const B = _balSpec(mv);
  if (!B.on || !g.an || !g.an2) return g;
  // yalnız ayaklar yere basıyorsa tam düzeltme (yatarken, diz çökmüşken, elle destekte taban başka); geçişte yumuşak ağırlık → sıçrama yok
  let clr = Infinity;
  for (const k of ['hip', 'kn', 'kn2', 'hd', 'hd2', 'head']) clr = Math.min(clr, FLOOR - g[k][1]);
  const wgt = _smooth((clr - 9) / 8);
  if (wgt <= 0) return g;
  // taban: yere basan ayaklar (topuk yerdeyse topuk→parmak, değilse parmak ucu bölgesi)
  let b0 = Infinity, b1 = -Infinity;
  for (const s of ['', '2']) {
    const toe = g['toe' + s], heel = g['heel' + s];
    if (toe[1] < FLOOR - 7 && heel[1] < FLOOR - 7) continue;             // havada
    const lo = heel[1] >= FLOOR - 6 ? Math.min(heel[0], toe[0]) - 1 : toe[0] - 6, hi = Math.max(heel[0], toe[0]) + 1;
    b0 = Math.min(b0, lo); b1 = Math.max(b1, hi);
  }
  if (!(b1 > b0)) return g;
  const len = b1 - b0, short = len < 10;
  const lo = b0 + len * (short ? 0.2 : B.heavy ? 0.38 : 0.25), hi = b0 + len * (short ? 0.8 : B.heavy ? 0.58 : 0.7), w = Math.max(0.6, len * 0.05);
  _shiftUpper(g, B, 0);                                                   // dizler her karede aynı çözümle (geçişte sıçrama yok)
  for (let it = 0; it < 4; it++) {
    const c = _segCom(g, B.load);
    let tgt = c;
    if (c < lo) { const e = lo - c; tgt = lo - (w * e) / (e + w); } else if (c > hi) { const e = c - hi; tgt = hi + (w * e) / (e + w); }
    const dx = (wgt * (tgt - c)) / 0.86;
    if (Math.abs(dx) < 0.03) break;
    if (!_shiftUpper(g, B, dx)) break;
  }
  return g;
}
function solvePhys(p, mv) { return mv.view === 'front' ? solveFront(p, mv) : balanceSide(solveSide(p, mv), mv); }

/* ---------- desenler ----------
   Yan görünüm açıları: gövde t1 (alt), t2 (üst) 0 = dik, + öne eğik. Uzuvlar 0 = aşağı, + öne.
   pin: ['ankle', x, y] gibi sabit nokta ya da ['floor', nokta, x]. IK: wA/wB (el), kA/kB (ayak bileği) hedefleri. */
const PB = (r = 17, at = 'wr') => [{ k: 'plate', at, r }];
const DBP = (at = 'wr') => [{ k: 'db', at }];
const STEPS8 = (cx, cy, r, extra = {}) => Array.from({ length: 8 }, (_, i) => {
  const a = i * 45 * D2R, b = a + Math.PI;
  return { kA: [cx + r * Math.cos(a), cy + r * Math.sin(a)], kB: [cx + r * Math.cos(b), cy + r * Math.sin(b)], d: 0.13, e: i < 4 ? 1 : 0.5, ...extra };
});
const WALK = (amp = 1, arm = 18, opts = {}) => [
  { l: 24 * amp, s: 8 * amp, l2: -16 * amp, s2: -26 * amp, a: -arm, a2: arm, d: 0.32, e: 0.8 },
  { l: 2, s: 0, l2: 8 * amp, s2: -38 * amp, ft2: 70, a: 0, a2: 0, d: 0.32, e: 0.6 },
  { l: -16 * amp, s: -26 * amp, l2: 24 * amp, s2: 8 * amp, a: arm, a2: -arm, d: 0.32, e: 0.8 },
  { l: 8 * amp, s: -38 * amp, ft: 70, l2: 2, s2: 0, a: 0, a2: 0, d: 0.32, e: 0.6 },
].map(f => ({ ...f, ...opts }));
const RUN = [
  { t1: 10, l: 44, s: 18, l2: -20, s2: -62, a: -42, f: 48, a2: 42, f2: 128, d: 0.17, e: 1 },
  { t1: 10, l: 4, s: -8, l2: 30, s2: -86, a: 0, f: 88, a2: 0, f2: 88, dy: -4, d: 0.17, e: 0.7 },
  { t1: 10, l: -20, s: -62, l2: 44, s2: 18, a: 42, f: 128, a2: -42, f2: 48, d: 0.17, e: 1 },
  { t1: 10, l: 30, s: -86, l2: 4, s2: -8, a: 0, f: 88, a2: 0, f2: 88, dy: -4, d: 0.17, e: 0.7 },
];

const MOVES = {
  /* --- bacak --- */
  squat: {
    pin: ['ankle', 124, 180], armsRel: { a: -62, f: 160 }, props: PB(17, 'back'),
    frames: [
      { t1: 4, e: 0.25, d: 1.1, hold: 0.5, lab: 'Kalk: topuklardan it, göğüs dik' },
      { t1: 40, l: 97, s: -28, e: 1, d: 1.6, hold: 0.25, lab: 'İn: kalça geri ve aşağı, dizler ayak ucu yönünde' },
    ],
    bad: { f: [1], p: { t1: 50, t2: 86, h: 30 }, txt: 'Sırt yuvarlanıyor, göğüs öne düşüyor. Yük bacaklardan bele ve omurgaya geçer.' },
    cues: ['Ayaklar omuz genişliğinde, uçlar hafif dışa', 'Karın sıkı, göğüs dik, bakış ileri', 'Kalça diz hizasına ya da biraz altına insin, topuklar yerde'],
    err: ['Dizlerin içe çökmesi', 'Topukların kalkması', 'Belin yuvarlanması'],
  },
  front_squat: {
    pin: ['ankle', 124, 180], armsRel: { a: 110, f: 250 }, props: PB(16),
    frames: [
      { t1: 3, e: 0.25, d: 1.1, hold: 0.5, lab: 'Kalk: dirsekler yukarıda, gövde dik' },
      { t1: 20, l: 100, s: -36, e: 1, d: 1.6, hold: 0.25, lab: 'İn: dik gövdeyle derin otur' },
    ],
    bad: { f: [1], p: { t1: 42, armsRel: { a: 40, f: 200 } }, txt: 'Dirsekler düşüyor, gövde öne kapanıyor; bar öne kayar ve bel zorlanır.' },
    cues: ['Bar ön omuzlarda, dirsekler öne ve yukarı', 'Gövde mümkün olduğunca dik', 'Dizler ayak ucu yönünde ilerlesin'],
    err: ['Dirseklerin düşmesi', 'Öne kapanma'],
  },
  goblet: {
    pin: ['ankle', 124, 180], armsRel: { a: 15, f: 165 }, props: DBP(),
    frames: [
      { t1: 3, e: 0.25, d: 1, hold: 0.4, lab: 'Kalk: topuklardan it' },
      { t1: 22, l: 100, s: -34, e: 1, d: 1.5, hold: 0.25, lab: 'İn: dirsekler dizlerin içinden geçsin' },
    ],
    bad: { f: [1], p: { t1: 46, t2: 78, h: 24 }, txt: 'Göğüs düşüyor, sırt yuvarlanıyor; ağırlığı göğse yakın ve gövdeyi dik tut.' },
    cues: ['Dambılı göğsüne yakın tut', 'Dirsekler aşağı bakar', 'Derin otur, sırt düz'], err: ['Öne kapanma', 'Topukların kalkması'],
  },
  squat_bw: {
    pin: ['ankle', 124, 180],
    frames: [
      { t1: 3, a: 0, f: 0, e: 0.25, d: 0.9, hold: 0.3, lab: 'Kalk: kalçayı sık' },
      { t1: 32, l: 97, s: -28, a: 86, f: 86, e: 1, d: 1.3, hold: 0.2, lab: 'İn: kollar öne, kalça geri' },
    ],
    bad: { f: [1], p: { t1: 20, l: 60, s: -50, ft: 60 }, txt: 'Topuklar kalkıyor ve dizler öne kaçıyor; ağırlık parmak uçlarına biner.' },
    cues: ['Ağırlık topuklarda', 'Göğüs dik', 'Kalça diz hizasına insin'], err: ['Topukların kalkması', 'Yarım inmek'],
  },
  wall_sit: {
    pin: ['hip', 106, 144], props: [{ k: 'wall', x: 90 }],
    frames: [
      { t1: 0, l: 90, s: 0, a: 4, f: 80, e: 0.9, d: 1.6, lab: 'Sırt duvarda, dizler 90°' },
      { t1: 0, l: 90, s: 0, a: 4, f: 80, h: 4, e: 1, d: 1.6, lab: 'Nefes almaya devam et, pozisyonu koru' },
    ],
    cues: ['Sırtın tamamı duvarda', 'Diz açısı 90°', 'Ağırlık topuklarda'], err: ['Dizlerin ayak ucunu geçmesi', 'Nefesi tutmak'],
  },
  leg_press: {
    pin: ['hip', 96, 136], base: { t1: -50, a: 40, f: 70 },  // eller oturağın yan tutamaklarında
    props: [{ k: 'line', p1: [100, 144], p2: [58, 100], w: 9 }, { k: 'line', p1: [86, 145], p2: [124, 145], w: 7 }, { k: 'sled', at: 'toe' }],
    frames: [
      { l: 126, s: 124, ft: 215, e: 0.3, d: 1.1, hold: 0.2, lab: 'İt: topuklardan, dizleri kilitlemeden' },
      { l: 164, s: 80, ft: 228, e: 1, d: 1.5, hold: 0.2, lab: 'İn: dizler göğse doğru, bel sırtlıkta' },
    ],
    bad: { f: [0], p: { l: 128, s: 128 }, txt: 'Dizler tepede kilitleniyor; eklem yükü taşır. Dizleri hafif bükük bırak.' },
    cues: ['Bel ve kalça sırtlığa yapışık', 'Ayaklar omuz genişliğinde', 'Dizleri tam kilitleme'], err: ['Kalçanın kalkması', 'Dizleri kilitlemek'],
  },
  leg_ext: {
    pin: ['hip', 104, 128], base: { t1: -12, a: 14, f: 40, ftr: 0, l: 90 },
    props: [{ k: 'rect', x: 70, y: 134, w: 56, h: 7 }, { k: 'line', p1: [86, 132], p2: [78, 82], w: 9 }, { k: 'pad', at: 'an', r: 6 }],
    frames: [
      { s: -6, e: 0.3, d: 1.3, lab: 'İndir: 2 sn, kontrollü' },
      { s: 88, e: 1, d: 1, hold: 0.5, lab: 'Kaldır: dizi tam aç, üstte 1 sn sık' },
    ],
    bad: { f: [1], p: { t1: -30, s: 70 }, txt: 'Ağırlığı savurmak ve gövdeyle geri yaslanmak; ön bacak tam çalışmaz.' },
    cues: ['Diz eklemi makinenin dönme noktasıyla hizalı', 'Tepede 1 sn sık', 'İnişi yavaşlat'], err: ['Savurmak', 'Kalçanın koltuktan kalkması'],
  },
  leg_curl: {
    pin: ['hip', 118, 141], base: { t1: 90, a: 22, f: 70, ftr: 0, l: -90 },
    props: [{ k: 'rect', x: 56, y: 149, w: 140, h: 7 }, { k: 'pad', at: 'an', r: 6 }],
    frames: [
      { s: -90, e: 0.3, d: 1.4, lab: 'İndir: yavaş ve kontrollü' },
      { s: -205, e: 1, d: 1, hold: 0.3, lab: 'Bük: topukları kalçaya çek' },
    ],
    bad: { f: [1], p: { l: -70, dy: -8 }, txt: 'Kalça banktan kalkıyor; hareket arka bacaktan bele kayar.' },
    cues: ['Kalça bankta sabit', 'Topukları kalçaya doğru çek', 'İnişte 2 sn'], err: ['Kalçanın kalkması', 'Yarım hareket'],
  },
  seated_leg_curl: {
    pin: ['hip', 104, 128], base: { t1: -12, a: 14, f: 40, ftr: 0, l: 90 },
    props: [{ k: 'rect', x: 70, y: 134, w: 56, h: 7 }, { k: 'line', p1: [86, 132], p2: [78, 82], w: 9 }, { k: 'pad', at: 'an', r: 6 }],
    frames: [
      { s: 86, e: 0.3, d: 1.3, lab: 'Bırak: bacak kontrollü uzasın' },
      { s: -22, e: 1, d: 1, hold: 0.3, lab: 'Bük: topuğu aşağı ve geriye çek' },
    ],
    cues: ['Uyluk pedi sıkı', 'Topuğu koltuğun altına çek', 'Yavaş bırak'], err: ['Savurmak'],
  },
  nordic: {
    pin: ['knee', 100, 177], base: { s: -90, ft: -90 }, props: [{ k: 'pad', at: 'an', r: 6 }, { k: 'mat' }],
    frames: [
      { t1: 0, l: 0, a: -10, f: 20, e: 0.4, d: 1, hold: 0.3, lab: 'Geri dön: kalçayı sık, yukarı çık' },
      { t1: 56, l: -56, a: 66, f: 98, e: 1, d: 2.8, hold: 0.2, lab: 'Öne in: 3 sn yavaşça, kalçayı kırma' },
    ],
    bad: { f: [1], p: { t1: 80, l: -10 }, txt: 'Kalçadan kırılmak; gerilim arka bacaktan kaçar.' },
    cues: ['Dizden başa düz çizgi', 'İnişi olabildiğince yavaşlat', 'Ellerle yere düş, itip geri gel'], err: ['Kalçadan kırılmak'],
  },
  lunge: {
    pin: ['hip', 118, 116], base: { t1: 2, kA: [150, 180], kB: [82, 178], ft2: 40 }, props: DBP(),
    frames: [
      { dy: 0, e: 0.3, d: 1.1, hold: 0.25, lab: 'Kalk: ön topuktan it' },
      { dy: 25, ft2: 30, e: 1, d: 1.4, hold: 0.2, lab: 'İn: arka diz yere yaklaşsın, gövde dik' },
    ],
    bad: { f: [1], p: { t1: 30, t2: 34, dx: 18 }, txt: 'Gövde öne kapanıyor ve ön diz çok öne kayıyor; diz zorlanır.' },
    cues: ['Adımı yeterince uzun at', 'Ön diz ayak bileğinin üstünde', 'Gövde dik, karın sıkı'], err: ['Ön dizin içe çökmesi', 'Kısa adım'],
  },
  bulgarian: {
    pin: ['hip', 114, 115], base: { t1: 10, kA: [150, 180], kB: [62, 150], ft2: -70 },
    props: [{ k: 'rect', x: 26, y: 156, w: 46, h: 28 }, ...DBP()],
    frames: [
      { dy: 0, e: 0.3, d: 1.1, hold: 0.2, lab: 'Kalk: ön topuktan it' },
      { dy: 27, e: 1, d: 1.4, hold: 0.2, lab: 'İn: arka diz yere doğru' },
    ],
    bad: { f: [1], p: { dx: 20, t1: 28 }, txt: 'Ön ayak banka çok yakın: diz ileri kaçar, topuk kalkar.' },
    cues: ['Ön ayak banktan yeterince uzakta', 'Gövde hafif öne', 'Yük ön bacakta'], err: ['Dengesizlik', 'Ön dizin içe çökmesi'],
  },
  step_up: {
    pin: ['hip', 112, 118], base: { t1: 6 }, props: [{ k: 'rect', x: 128, y: 150, w: 52, h: 34 }, ...DBP()],
    frames: [
      { dx: 0, dy: 0, kA: [152, 147], kB: [104, 180], e: 0.3, d: 1.1, hold: 0.2, lab: 'İn: kontrollü geri adım' },
      { dx: 32, dy: -38, kA: [152, 147], kB: [150, 128], e: 1, d: 1.1, hold: 0.3, lab: 'Çık: üstteki topuktan it' },
    ],
    cues: ['Tüm ayağı kutuya koy', 'Üstteki bacakla it, alttakiyle zıplama'], err: ['Arka ayaktan zıplamak'],
  },
  calf: {
    pin: ['toe', 140, 180],
    frames: [
      { ft: 90, e: 0.3, d: 1.1, lab: 'İndir: topuklar yavaşça aşağı' },
      { ft: 52, e: 1, d: 0.8, hold: 0.6, lab: 'Kalk: parmak ucuna, tepede 1 sn bekle' },
    ],
    bad: { f: [1], p: { ft: 76 }, txt: 'Yarım hareket: topuk yeterince kalkmıyor; tam açıyla çalış.' },
    cues: ['Tam açıyla in ve kalk', 'Tepede bekle', 'Dizler sabit'], err: ['Zıplar gibi hızlı yapmak'],
  },
  seated_calf: {
    pin: ['toe', 150, 180], base: { t1: 0, l: 90, s: 0, a: 22, f: 80 }, props: [{ k: 'seat', at: 'hip' }, { k: 'pad', at: 'kn', r: 6, oy: -7 }],
    frames: [
      { ft: 90, e: 0.3, d: 1.1, lab: 'İndir: topuklar aşağı' },
      { ft: 54, e: 1, d: 0.8, hold: 0.6, lab: 'Kalk: parmak ucuna' },
    ],
    cues: ['Tam açı', 'Tepede 1 sn'], err: ['Hızlı ve kısa hareket'],
  },
  hipthrust: {
    // eller kalçanın önündeki barı iki yandan tutar (wA: bar − yumruk payı)
    pin: ['shoulder', 70, 144], base: { kA: [156, 180] }, props: [{ k: 'rect', x: 26, y: 147, w: 46, h: 37 }, { k: 'plate', at: 'hip', r: 17 }],
    frames: [
      { t1: -58, t2: -60, wA: [106.5, 156.6], e: 0.3, d: 1.2, lab: 'İndir: kontrollü' },
      { t1: -92, t2: -92, wA: [107.2, 134.6], h: 20, e: 1, d: 1, hold: 0.6, lab: 'İt: topuklardan, tepede kalçayı sık, çene içeride' },
    ],
    bad: { f: [1], p: { t1: -108, t2: -98, h: -15, wA: [103.6, 127.8] }, txt: 'Bel aşırı köprü kuruyor; iş kalçadan bele geçer. Kaburgaları aşağıda tut.' },
    cues: ['Üst sırt bankın kenarında', 'Tepede kaval kemiği dik', 'Kalçayı sık, beli bükme'], err: ['Beli aşırı bükmek', 'Ayakların çok uzakta olması'],
  },
  bridge: {
    pin: ['shoulder', 64, 176], base: { kA: [150, 180], a: 92, f: 92 }, props: [{ k: 'mat' }],
    frames: [
      { t1: -90, e: 0.3, d: 1.1, lab: 'İndir' },
      { t1: -118, h: 28, e: 1, d: 0.9, hold: 0.6, lab: 'Kaldır: topuklardan it, kalçayı sık' },
    ],
    bad: { f: [1], p: { t1: -130, t2: -110 }, txt: 'Bel aşırı bükülüyor; kalça yerine bel çalışır.' },
    cues: ['Topuklardan it', 'Tepede kalçayı sık'], err: ['Beli bükmek'],
  },
  kickback_leg: {
    // makineye dönük, eller tutunma barında; bilek bandı öndeki alçak makaradan yakın (sağ) bacağa, bacak geriye itilir
    pin: ['ankle2', 120, 180], base: { t1: 22, wA: [163, 104], l2: 0, s2: 0, ft2: 90, ftr: 10 },
    props: [{ k: 'cable', at: 'an', to: [184, 176], tz: 0, hold: [168, 106] }],
    frames: [
      { l: 6, s: 0, e: 0.3, d: 1, lab: 'Geri getir: kontrollü' },
      { con: true, l: -44, s: -36, e: 1, d: 0.9, hold: 0.4, lab: 'Bacağı geriye it, kalçayı sık' },
    ],
    cues: ['Gövde sabit', 'Beli bükmeden geriye it'], err: ['Beli çukurlaştırmak'],
  },

  /* --- kalça menteşesi --- */
  hinge: {
    pin: ['ankle', 116, 180], props: PB(18),
    frames: [
      { t1: 58, l: 62, s: -12, a: -8, f: -8, e: 0.35, d: 1.4, hold: 0.35, lab: 'İndir: kalça geri, bar bacağa yakın' },
      { t1: 0, l: 2, s: 0, a: 0, f: 0, e: 1, d: 1.2, hold: 0.4, lab: 'Kaldır: kalça ve göğüs birlikte' },
    ],
    bad: { f: [0], p: { t1: 46, t2: 100, h: 25 }, txt: 'Bel yuvarlanıyor. Ağırlık omurgaya biner; bar kalkmadan sırtı düzleştir.' },
    cues: ['Bar ayak ortasının üstünde', 'Sırt nötr, karın sıkı', 'Bar bacaklara yakın yükselir'], err: ['Belin yuvarlanması', 'Barın vücuttan uzaklaşması'],
  },
  rdl: {
    pin: ['ankle', 118, 180], props: PB(17),
    frames: [
      { t1: 2, l: 4, s: -3, a: 0, f: 0, e: 0.4, d: 1.2, hold: 0.3, lab: 'Kalk: kalçayı öne it, kalçayı sık' },
      { t1: 78, l: 18, s: -4, a: -6, f: -6, e: 1, d: 1.8, hold: 0.2, lab: 'İn: kalça geri, dizler hafif bükük' },
    ],
    bad: { f: [1], p: { t1: 62, t2: 112, h: 30 }, txt: 'Sırt yuvarlanıyor; gerilim arka bacak yerine bele geçer.' },
    cues: ['Dizler hafif bükük ve sabit', 'Kalçayı geriye it', 'Arka bacakta gerilim hissedince kalk'], err: ['Belin yuvarlanması', 'Squat gibi diz bükmek'],
  },
  good_morning: {
    pin: ['ankle', 118, 180], armsRel: { a: -62, f: 160 }, props: PB(16, 'back'),
    frames: [
      { t1: 2, l: 4, s: -3, e: 0.4, d: 1.2, hold: 0.3, lab: 'Kalk: kalçayı öne it' },
      { t1: 74, l: 18, s: -4, e: 1, d: 1.8, hold: 0.2, lab: 'Eğil: sırt düz, kalça geri' },
    ],
    bad: { f: [1], p: { t1: 60, t2: 105, h: 30 }, txt: 'Sırt yuvarlanıyor; omurgaya tehlikeli yük biner.' },
    cues: ['Hafif ağırlıkla başla', 'Sırt her an düz'], err: ['Belin yuvarlanması'],
  },
  kb_swing: {
    pin: ['ankle', 110, 180], props: [{ k: 'kb', at: 'hd' }],
    frames: [
      { con: true, t1: -4, l: 0, s: 0, a: 92, f: 92, e: 1, d: 0.55, hold: 0.1, lab: 'Kalçayı patlayıcı şekilde öne it' },
      { con: false, t1: 68, l: 38, s: -12, a: -28, f: -36, e: 0.4, d: 0.55, lab: 'Kettlebell bacak arasına salınır, kalça geri' },
    ],
    bad: { f: [1], p: { t1: 30, l: 95, s: -30, a: 10, f: 10 }, txt: 'Squat gibi çömelmek: hareket kalçadan değil dizden geliyor.' },
    cues: ['Güç kalçadan, kollar sadece taşır', 'Tepede kalça ve karın sıkı', 'Sırt nötr'], err: ['Kollarla kaldırmak', 'Squat yapmak'],
  },
  back_ext: {
    pin: ['hip', 112, 108], base: { l: -48, s: -48, ft: 40 }, armsRel: { a: 30, f: 150 },
    props: [{ k: 'line', p1: [116, 118], p2: [74, 162], w: 8 }, { k: 'line', p1: [80, 170], p2: [96, 184], w: 5 }, { k: 'pad', at: 'hip', r: 6, ox: 6, oy: 6 }],
    frames: [
      { t1: 45, e: 1, d: 1.2, hold: 0.4, lab: 'Kalk: vücut düz bir çizgi olana kadar' },
      { t1: 140, h: 10, e: 0.3, d: 1.5, lab: 'İn: kalçadan kırıl, sırt nötr' },
    ],
    bad: { f: [0], p: { t1: 22, t2: 10 }, txt: 'Tepede bel aşırı geriye bükülüyor; düz çizgide dur.' },
    cues: ['Kalçadan kırıl', 'Tepede düz çizgi, aşırı bükme'], err: ['Aşırı geriye bükülmek'],
  },

  /* --- göğüs --- */
  bench: {
    pin: ['shoulder', 88, 128], base: { t1: -90, kA: [178, 180] },
    props: [{ k: 'bench', x: 56, y: 136, w: 90 }, { k: 'plate', at: 'wr', r: 17 }],
    frames: [
      { wA: [91, 78], e: 0.4, d: 1, hold: 0.3, lab: 'İt: barı omuz hizasına doğru yukarı' },
      { wA: [100, 113], e: 1, d: 1.6, hold: 0.15, lab: 'İndir: göğüs çizgisine, dirsekler ~45°' },
    ],
    bad: { f: [1], p: { t1: -70, t2: -90, wA: [88, 110] }, txt: 'Kalça banktan kalkıyor ve bar boyna doğru iniyor; omuz zorlanır.' },
    cues: ['Kürek kemiklerini sıkıştır, ayaklar yerde', 'Bar alt göğse iner', 'Dirsekler gövdeye ~45°'], err: ['Kalçanın kalkması', 'Barı göğüste sektirmek'],
  },
  incline: {
    pin: ['shoulder', 92, 112], base: { t1: -55, kA: [178, 180] },
    props: [{ k: 'line', p1: [72, 104], p2: [128, 146], w: 7 }, { k: 'rect', x: 118, y: 146, w: 40, h: 7 }, { k: 'line', p1: [138, 152], p2: [138, 184], w: 5 }, { k: 'plate', at: 'wr', r: 16 }],
    frames: [
      { wA: [96, 62], e: 0.4, d: 1, hold: 0.3, lab: 'İt: yukarı, üst göğsü sık' },
      { wA: [106, 96], e: 1, d: 1.6, hold: 0.15, lab: 'İndir: üst göğse' },
    ],
    bad: { f: [1], p: { t1: -35 }, txt: 'Kalça kalkıp bank açısı bozuluyor; iş üst göğüsten kaçar.' },
    cues: ['Bank 30–45°', 'Bar üst göğse iner'], err: ['Kalçanın kalkması'],
  },
  decline: {
    pin: ['shoulder', 84, 140], base: { t1: -112, kA: [176, 128] }, props: [{ k: 'line', p1: [62, 150], p2: [160, 112], w: 7 }, { k: 'plate', at: 'wr', r: 16 }],
    frames: [
      { wA: [90, 92], e: 0.4, d: 1, hold: 0.3, lab: 'İt: yukarı' },
      { wA: [102, 126], e: 1, d: 1.5, lab: 'İndir: alt göğse' },
    ],
    cues: ['Ayaklar sabit', 'Alt göğse indir'], err: ['Hızlı inmek'],
  },
  chest_press: {
    pin: ['hip', 100, 134], base: { t1: -8, l: 88, s: 0 },
    props: [{ k: 'rect', x: 72, y: 140, w: 50, h: 7 }, { k: 'line', p1: [86, 138], p2: [78, 84], w: 9 }, { k: 'lever', piv: [129, 35], col: 64 }],
    frames: [
      { wA: [118, 96], e: 0.4, d: 1.3, lab: 'Bırak: kontrollü geri' },
      { wA: [148, 94], e: 1, d: 1, hold: 0.3, lab: 'İt: öne, göğsü sık' },
    ],
    cues: ['Sırt pedde', 'Tutamaklar göğüs hizasında'], err: ['Omuzları öne yuvarlamak'],
  },
  pushup: {
    pin: ['toe', 48, 180], base: { ft: 15, wA: [158, 180] },
    frames: [
      { t1: 71, l: -71, s: -71, e: 0.4, d: 1, hold: 0.3, lab: 'İt: vücut tek parça yükselsin' },
      { t1: 87, l: -87, s: -87, e: 1, d: 1.4, hold: 0.15, lab: 'İn: göğüs yere yaklaşsın, dirsekler 45°' },
    ],
    bad: { f: [1], p: { t1: 74, t2: 76, l: -98, s: -98 }, txt: 'Kalça çöküyor, bel çukurlaşıyor. Karnı ve kalçayı sık, vücut düz çizgi olsun.' },
    cues: ['Eller omuz genişliğinde', 'Baştan topuğa düz çizgi', 'Dirsekler gövdeye 45°'], err: ['Kalçanın çökmesi', 'Yarım inmek'],
  },
  dip: {
    pin: ['wrist', 130, 104], props: [{ k: 'pbars', y: 106, x1: 104, x2: 176 }],
    frames: [
      { a: 2, f: 2, t1: 14, l: 20, s: -70, ft: 20, e: 0.3, d: 1, lab: 'İt: kolları aç, omuzlar aşağıda' },
      { a: -62, f: 8, t1: 24, l: 26, s: -70, ft: 20, e: 1, d: 1.4, hold: 0.2, lab: 'İn: dirsekler ~90°, hafif öne eğil' },
    ],
    bad: { f: [1], p: { a: -92, f: 20, sh: 5 }, txt: 'Çok derin inmek ve omuzların kulağa kalkması; omuz eklemi zorlanır.' },
    cues: ['Omuzlar aşağıda', 'Dirsekler 90°ye kadar'], err: ['Aşırı derin inmek'],
  },
  bench_dip: {
    pin: ['wrist', 90, 140], base: { kA: [178, 180] }, props: [{ k: 'rect', x: 52, y: 142, w: 42, h: 42 }],
    frames: [
      { a: -14, f: -14, t1: 0, e: 0.3, d: 1, lab: 'İt: kolları aç' },
      { a: -78, f: -6, t1: 4, e: 1, d: 1.3, hold: 0.2, lab: 'İn: dirsekler geriye, 90°' },
    ],
    cues: ['Sırt banka yakın', 'Dirsekler geriye bakar'], err: ['Omuzları öne düşürmek'],
  },

  /* --- sırt --- */
  pullup: {
    pin: ['hip', 120, 112], base: { t1: -5, l: 15, s: -60, ft: 30, wA: [124, 16] }, props: [{ k: 'bar', x: 124, y: 14 }],
    frames: [
      { dy: 0, e: 0.35, d: 1.4, hold: 0.3, lab: 'İn: kolları neredeyse tam aç' },
      { dy: -40, t1: -12, e: 1, d: 1.1, hold: 0.3, lab: 'Çek: göğsü bara doğru, dirsekler aşağı' },
    ],
    bad: { f: [1], p: { dy: -18, l: 70, s: 20 }, txt: 'Yarım tekrar ve bacaklarla sallanma: çene barı geçmiyor.' },
    cues: ['Omuzları aşağı çekerek başla', 'Göğsü bara yaklaştır', 'Kontrollü in'], err: ['Sallanmak', 'Yarım tekrar'],
  },
  inverted_row: {
    pin: ['ankle', 196, 180], base: { ftr: 90, wA: [96, 84] }, props: [{ k: 'bar', x: 96, y: 84 }], bendA: 1,
    frames: [
      { t1: -65, l: 65, s: 65, e: 0.3, d: 1.2, lab: 'İn: kollar uzasın' },
      { t1: -45, l: 45, s: 45, e: 1, d: 1, hold: 0.3, lab: 'Çek: göğsü bara, vücut düz' },
    ],
    cues: ['Vücut düz bir çizgi', 'Kürek kemiklerini sık'], err: ['Kalçanın düşmesi'],
  },
  pulldown: {
    pin: ['hip', 104, 132], base: { l: 88, s: 0, ftr: 0 },
    props: [{ k: 'rect', x: 78, y: 138, w: 46, h: 7 }, { k: 'pad', at: 'kn', r: 6, oy: -8 }, { k: 'cable', at: 'wr', to: [106, 4] }, { k: 'hbar', at: 'wr' }],
    frames: [
      { wA: [104, 38], t1: -4, e: 0.3, d: 1.3, lab: 'Bırak: kollar yukarıda uzasın' },
      { wA: [116, 80], t1: -14, e: 1, d: 1, hold: 0.3, lab: 'Çek: barı üst göğse, dirsekler aşağı ve geriye' },
    ],
    bad: { f: [1], p: { t1: -38, wA: [112, 92] }, txt: 'Gövde çok geriye yatıyor; momentumla çekiliyor, sırt yeterince çalışmaz.' },
    cues: ['Göğsü hafif öne çıkar', 'Barı üst göğse çek', 'Dirsekleri aşağı sür'], err: ['Geriye yatmak', 'Ensenin arkasına çekmek'],
  },
  straight_pulldown: {
    // üstte kollar makaraya doğru uzanır (kablo kolun devamı), düz kolla yay çizerek uyluklara
    pin: ['ankle', 110, 180], base: { t1: 24, l: 10, s: -4 }, props: [{ k: 'cable', at: 'wr', to: [206, 8] }],
    frames: [
      { a: 126, f: 136, e: 0.3, d: 1.2, lab: 'Bırak: kollar yukarı' },
      { a: -8, f: 2, e: 1, d: 1, hold: 0.3, lab: 'Çek: düz kolla uyluklara, lat\'ları sık' },
    ],
    cues: ['Dirsekler hafif bükük ve sabit', 'Kalçadan hafif öne eğil'], err: ['Dirsek bükerek triceps\'le itmek'],
  },
  row: {
    pin: ['ankle', 124, 180], base: { t1: 68, l: 22, s: -6 }, props: PB(17),
    frames: [
      { a: 0, f: 0, e: 0.3, d: 1.2, lab: 'İndir: kollar uzasın, sırt düz' },
      { a: -104, f: -6, e: 1, d: 0.9, hold: 0.3, lab: 'Çek: göbeğe, kürek kemiklerini sık' },
    ],
    bad: { f: [0, 1], p: { t1: 60, t2: 100, h: 22 }, txt: 'Sırt yuvarlanıyor; yük bele biner ve sırt kasları devreden çıkar.' },
    cues: ['Gövde yere neredeyse paralel', 'Sırt düz, karın sıkı', 'Dirsekleri geriye sür'], err: ['Belin yuvarlanması', 'Gövdeyle savurmak'],
  },
  db_row: {
    pin: ['ankle', 70, 180], base: { t1: 84, l: 24, s: -6, l2: 70, s2: -10, wB: [150, 128] }, props: [{ k: 'rect', x: 108, y: 132, w: 90, h: 7 }, ...DBP()],
    frames: [
      { a: 0, f: 0, e: 0.3, d: 1.2, lab: 'İndir: kol tam uzasın' },
      { a: -104, f: -6, e: 1, d: 0.9, hold: 0.3, lab: 'Çek: dambılı kalçaya doğru' },
    ],
    cues: ['Sırt düz ve yere paralel', 'Dirseği kalçaya doğru çek'], err: ['Gövdeyi döndürmek'],
  },
  cable_row: {
    pin: ['hip', 88, 158], base: { l: 82, s: 96, ftr: 0 },
    props: [{ k: 'line', p1: [170, 138], p2: [174, 178], w: 6 }, { k: 'cable', at: 'wr', to: [200, 150] }, { k: 'rect', x: 60, y: 165, w: 56, h: 7 }],
    frames: [
      { t1: 24, wA: [156, 128], e: 0.3, d: 1.3, lab: 'Bırak: kollar uzasın, sırt düz' },
      { t1: 2, wA: [112, 128], e: 1, d: 1, hold: 0.3, lab: 'Çek: tutacağı göbeğe, göğüs açık' },
    ],
    bad: { f: [1], p: { t1: -24, t2: -20 }, txt: 'Gövdeyle geriye savurmak; iş sırttan bele geçer.' },
    cues: ['Göğüs açık, omuzlar aşağı', 'Dirsekler gövdeye yakın'], err: ['Geriye yatmak'],
  },
  machine_row: {
    pin: ['hip', 90, 140], base: { t1: 0, l: 88, s: 2 }, props: [{ k: 'rect', x: 66, y: 146, w: 50, h: 7 }, { k: 'rect', x: 108, y: 82, w: 8, h: 40 }, { k: 'lever', piv: [128, 40], col: 58 }],
    frames: [
      { wA: [146, 100], e: 0.3, d: 1.3, lab: 'Bırak: kontrollü' },
      { wA: [110, 102], e: 1, d: 1, hold: 0.3, lab: 'Çek: kürek kemiklerini sık' },
    ],
    cues: ['Göğüs pede yaslı', 'Dirsekleri geriye sür'], err: ['Omuzları kaldırmak'],
  },
  face_pull: {
    pin: ['ankle', 96, 180], base: { t1: -4 }, bendA: 1, props: [{ k: 'cable', at: 'wr', to: [214, 58] }],
    frames: [
      { wA: [150, 64], e: 0.3, d: 1.2, lab: 'Bırak: kollar öne uzasın' },
      { wA: [106, 50], e: 1, d: 1, hold: 0.4, lab: 'Çek: ipi yüze, dirsekler yüksek ve geride' },
    ],
    cues: ['Dirsekler omuz hizasında', 'Tepede dışa döndür'], err: ['Gövdeyle geriye yatmak'],
  },
  upright_row: {
    pin: ['ankle', 116, 180], bendA: 1, props: PB(15),
    frames: [
      { wA: [122, 106], e: 0.3, d: 1.2, lab: 'İndir: kontrollü' },
      { wA: [124, 70], e: 1, d: 0.9, hold: 0.3, lab: 'Çek: göğüs hizasına, dirsekler önde ve yukarıda' },
    ],
    cues: ['Bar vücuda yakın', 'Göğüs hizasını geçme'], err: ['Çeneye kadar çekip omzu sıkıştırmak'],
  },
  shrug: {
    pin: ['ankle', 116, 180], props: PB(16),
    frames: [
      { sh: 0, e: 0.3, d: 1, lab: 'İndir: omuzlar aşağı' },
      { sh: 7, e: 1, d: 0.8, hold: 0.6, lab: 'Kaldır: omuzları kulağa, 1 sn tut' },
    ],
    cues: ['Omuzları düz yukarı kaldır', 'Kollar düz'], err: ['Omuz çevirmek'],
  },

  /* --- omuz --- */
  ohp: {
    // bar üst göğüste (köprücük hizası), yüzün önünden geçerken baş hafif geri çekilir (hb), tepede baş barın altına
    pin: ['ankle', 118, 180], props: PB(15),
    frames: [
      { wA: [126, 67], t1: -3, h: 0, hb: 0, e: 0.35, d: 0.7, hold: 0.2, lab: 'İndir: bar üst göğse, dirsekler barın altında' },
      { wA: [131, 41], t1: -4, h: -6, hb: 4, e: 0.7, d: 0.5, lab: 'İt: bar yüzün önünden, baş hafif geride' },
      { wA: [120, 8], t1: 0, h: 0, hb: 0, e: 1, d: 0.5, hold: 0.3, lab: 'İt: düz yukarı, tepede baş barın altına' },
      { wA: [131, 41], t1: -4, h: -6, hb: 4, e: 0.6, d: 0.6, lab: 'İndir: baş geride, bar yüze yakın' },
    ],
    bad: { f: [1, 2], p: { t1: -18, t2: -24 }, txt: 'Bel aşırı geriye bükülüyor; karın ve kalça sıkılmazsa bele yük biner.' },
    cues: ['Karın ve kalça sıkı', 'Bar yüze yakın düz çizgide', 'Tepede kollar kulak hizasında'], err: ['Geriye yaslanmak', 'Barı öne itmek'],
  },
  seated_press: {
    pin: ['hip', 106, 132], base: { t1: -4, l: 88, s: 0 },
    props: [{ k: 'rect', x: 80, y: 138, w: 50, h: 7 }, { k: 'line', p1: [94, 136], p2: [92, 74], w: 9 }, ...DBP()],
    frames: [
      { wA: [118, 80], e: 0.35, d: 1.3, lab: 'İndir: kulak hizasına' },
      { wA: [108, 36], e: 1, d: 1, hold: 0.3, lab: 'İt: yukarı, kollar neredeyse düz' },
    ],
    bad: { f: [1], p: { t1: -20 }, txt: 'Sırt pedden kopup geriye yaslanmak; bel zorlanır.' },
    cues: ['Sırt pede yaslı', 'Dirsekler hafif önde'], err: ['Beli bükmek'],
  },
  landmine: {
    pin: ['ankle', 110, 180], base: { t1: 12, l: 12, s: -4 }, props: [{ k: 'landmine', from: [16, 182] }],
    frames: [
      { wA: [128, 64], e: 0.35, d: 1.2, lab: 'İndir: omuz önüne' },
      { wA: [160, 32], e: 1, d: 0.9, hold: 0.3, lab: 'İt: yukarı ve öne' },
    ],
    cues: ['Karın sıkı', 'Bar yay çizerek yükselir'], err: ['Geriye yaslanmak'],
  },
  lateral: {
    view: 'front', pin: ['floor', 'pelvis', 120], props: [{ k: 'dbF', at: 'wrL' }, { k: 'dbF', at: 'wrR' }],
    frames: [
      { a: 8, f: 10, e: 0.3, d: 1.4, lab: 'İndir: 2 sn, kontrollü' },
      { a: 86, f: 92, e: 1, d: 1, hold: 0.3, lab: 'Kaldır: dirsekler hafif bükük, omuz hizasına' },
    ],
    bad: { f: [1], p: { a: 122, f: 128, sh: 7 }, txt: 'Kollar omuz hizasını geçiyor ve omuzlar kulağa kalkıyor; iş trapeze kayar.' },
    cues: ['Hafif öne eğil', 'Dirsekler ellerden önce yükselsin', 'Omuz hizasında dur'], err: ['Savurmak', 'Omuzları kaldırmak'],
  },
  front_raise: {
    pin: ['ankle', 116, 180], props: DBP(),
    frames: [
      { a: 3, f: 3, e: 0.3, d: 1.3, lab: 'İndir: kontrollü' },
      { a: 90, f: 92, e: 1, d: 1, hold: 0.3, lab: 'Kaldır: omuz hizasına, gövde sabit' },
    ],
    bad: { f: [1], p: { t1: -16, a: 120, f: 122 }, txt: 'Gövdeyle savurarak kaldırmak; ön omuz yerine bel çalışır.' },
    cues: ['Gövde sabit', 'Omuz hizasında dur'], err: ['Savurmak'],
  },
  fly: {
    // düz bankta sırtüstü: üst gövde 90° geriye (bp), uyluklar bank hizasında, ayaklar yerde; kapanınca kollar göğsün üstünde dikey
    view: 'front', pin: ['floor', 'pelvis', 120], base: { bp: -90, a: 88, f: 86, l: 90, lz: 90, s: 0, sz: 0 },
    props: [{ k: 'bench', x: 120, y: 151, dz: [-68, 6] }, { k: 'dbF', at: 'wrL' }, { k: 'dbF', at: 'wrR' }],
    frames: [
      { z: 4, fz: 22, e: 0.3, d: 1.5, lab: 'Aç: göğüste gerilim, dirsekler hafif bükük' },
      { z: 92, fz: 104, e: 1, d: 1.2, hold: 0.4, lab: 'Kapat: kollar yay çizerek, göğsü sık' },
    ],
    bad: { f: [0], p: { z: -30, fz: -30, a: 70, f: 60 }, txt: 'Kolları çok geriye açmak; omuz eklemi aşırı gerilir.' },
    cues: ['Dirsek açısı sabit', 'Göğüs hizasında yay çiz'], err: ['Aşırı açmak', 'Dirsekleri bükerek press yapmak'],
  },
  cable_fly: {
    view: 'front', pin: ['floor', 'pelvis', 120], base: { a: 72, f: 70 },
    props: [{ k: 'cable', at: 'wrL', to: [14, 22] }, { k: 'cable', at: 'wrR', to: [226, 22] }],
    frames: [
      { con: false, z: 4, fz: 20, e: 0.3, d: 1.5, lab: 'Aç: kontrollü' },
      { z: 92, fz: 104, e: 1, d: 1.2, hold: 0.4, lab: 'Kapat: elleri göğüs önünde birleştir' },
    ],
    cues: ['Bir adım öne, gövde hafif eğik', 'Dirsekler sabit'], err: ['Omuzları öne yuvarlamak'],
  },
  pec_deck: {
    // oturarak: uyluklar öne, ayaklar yerde; ön kollar dikey kol pedlerinde, pedler omuz üstündeki pivotlardan döner
    view: 'front', pin: ['pelvis', 120, 142], base: { a: 90, f: 178, l: 90, lz: 90, s: 0, sz: 0 }, props: [{ k: 'pecdeck', x: 120, y: 142 }],
    frames: [
      { z: 0, fz: 0, e: 0.3, d: 1.4, lab: 'Aç: kontrollü' },
      { z: 86, fz: 86, e: 1, d: 1.1, hold: 0.4, lab: 'Kapat: göğsü sık' },
    ],
    cues: ['Sırt pede yaslı', 'Dirsekler omuz hizasında'], err: ['Omuzları öne itmek'],
  },
  rear_fly: {
    // kalçadan ~70° öne eğik, dizler hafif bükük, sırt düz: kollar aşağı sarkar (a = bp → dikey), sonra yana açılır
    view: 'front', pin: ['floor', 'pelvis', 120], base: { bp: 70, l: 22, lz: 90, s: 8, sz: -90 }, props: [{ k: 'dbF', at: 'wrL' }, { k: 'dbF', at: 'wrR' }],
    frames: [
      { con: false, a: 70, f: 80, z: 90, fz: 90, e: 0.3, d: 1.3, lab: 'Kapat: kontrollü' },
      { a: 88, f: 94, z: -2, fz: 4, e: 1, d: 1, hold: 0.4, lab: 'Aç: kolları yana, arka omzu sık' },
    ],
    cues: ['Öne eğil ya da göğsünü pede daya', 'Hafif ağırlık, tam kontrol'], err: ['Kürek kemiğini sıkıp sırtla çekmek'],
  },

  /* --- kol --- */
  curl: {
    pin: ['ankle', 116, 180], base: { a: 2 }, props: PB(13),
    frames: [
      { f: 6, e: 0.3, d: 1.6, lab: 'İndir: kolu tam aç, 2 sn' },
      { f: 148, e: 1, d: 1, hold: 0.4, lab: 'Kaldır: dirsek sabit, biceps\'i sık' },
    ],
    bad: { f: [1], p: { t1: -16, a: 38, f: 172 }, txt: 'Gövde sallanıyor ve dirsek öne kayıyor; ağırlığı biceps değil bel kaldırır.' },
    cues: ['Dirsekler gövdenin yanında sabit', 'Tam açılıp tam kapan', 'İnişi yavaşlat'], err: ['Gövdeyle savurmak', 'Yarım tekrar'],
  },
  incline_curl: {
    pin: ['hip', 112, 134], base: { t1: -38, a: -14, l: 88, s: 2 },
    props: [{ k: 'line', p1: [116, 142], p2: [76, 92], w: 8 }, { k: 'rect', x: 100, y: 141, w: 46, h: 7 }, ...DBP()],
    frames: [
      { f: -10, e: 0.3, d: 1.5, lab: 'İndir: kol tam aşağı' },
      { f: 128, e: 1, d: 1, hold: 0.3, lab: 'Kaldır: dirsek geride sabit' },
    ],
    cues: ['Kollar sarkık başlar', 'Dirsek öne gelmesin'], err: ['Omzu öne itmek'],
  },
  preacher: {
    pin: ['hip', 100, 134], base: { t1: 14, a: 48, l: 88, s: 0 }, props: [{ k: 'rect', x: 74, y: 140, w: 50, h: 7 }, { k: 'line', p1: [116, 90], p2: [140, 118], w: 8 }, { k: 'plate', at: 'wr', r: 11 }],
    frames: [
      { f: 56, e: 0.3, d: 1.5, lab: 'İndir: neredeyse tam aç' },
      { f: 172, e: 1, d: 1, hold: 0.3, lab: 'Kaldır: pedden kalkmadan' },
    ],
    cues: ['Kol arkası pede tam yaslı', 'Altta tamamen kilitleme'], err: ['Omuzla kaldırmak'],
  },
  conc_curl: {
    // tek kol: sağ dirsek sağ uyluğun iç yüzünde (lat.R), sol el sol dizde (wB), dizler açık
    pin: ['hip', 100, 134], base: { t1: 40, a: 8, l: 88, s: -5, wB: [139, 128] }, freeB: true, bendB: 1,
    lat: { kn: 17, an: 15.5, toe: 16.5, heel: 15, R: { el: 6, wr: 5, hd: 5 }, L: { el: 22, wr: 17, hd: 16 } },
    props: [{ k: 'bench', x: 72, y: 142, w: 56 }, { k: 'db', at: 'wr', one: true }],
    frames: [
      { f: 8, e: 0.3, d: 1.4, lab: 'İndir: kontrollü' },
      { f: 140, e: 1, d: 1, hold: 0.4, lab: 'Kaldır: dirsek uyluğun içinde sabit' },
    ],
    cues: ['Dirsek uyluk içinde', 'Tepede sık'], err: ['Gövdeyle kaldırmak'],
  },
  wrist_curl: {
    pin: ['hip', 100, 134], base: { t1: 22, a: 34, f: 96, l: 88, s: 0 }, props: [{ k: 'bench', x: 72, y: 142, w: 56 }, { k: 'db', at: 'hd' }],
    frames: [
      { w: 48, e: 0.3, d: 1, lab: 'İndir: bilek aşağı' },
      { w: 140, e: 1, d: 0.9, hold: 0.3, lab: 'Kaldır: sadece bilekten' },
    ],
    cues: ['Ön kol uyluğun üstünde sabit'], err: ['Ön kolu kaldırmak'],
  },
  pushdown: {
    pin: ['ankle', 110, 180], base: { t1: 10, a: -2 }, props: [{ k: 'cable', at: 'wr', to: [150, 10] }],
    frames: [
      { f: 125, e: 0.3, d: 1.2, lab: 'Bırak: ön kol yukarı, dirsek yerinde' },
      { f: 4, e: 1, d: 0.9, hold: 0.3, lab: 'İt: kolu tamamen aç, triceps\'i sık' },
    ],
    bad: { f: [1], p: { t1: 32, a: 40, f: 40 }, txt: 'Dirsekler öne kayıyor ve gövde öne eğiliyor; iş göğüs ve omuza geçer.' },
    cues: ['Dirsekler gövdenin yanında kilitli', 'Altta 1 sn sık'], err: ['Dirsekleri oynatmak', 'Gövdeyle bastırmak'],
  },
  kickback: {
    pin: ['ankle', 110, 180], base: { t1: 78, l: 16, s: -4, a: -100 }, props: DBP(),
    frames: [
      { con: false, f: -5, e: 0.3, d: 1.1, lab: 'Bük: ön kol aşağı' },
      { f: -100, e: 1, d: 0.9, hold: 0.3, lab: 'Aç: kolu geriye düz uzat' },
    ],
    cues: ['Üst kol gövdeye paralel ve sabit'], err: ['Üst kolu sallamak'],
  },
  skull: {
    pin: ['shoulder', 88, 128], base: { t1: -90, a: 195, kA: [178, 180] }, props: [{ k: 'bench', x: 56, y: 136, w: 108 }, { k: 'plate', at: 'wr', r: 12 }],
    frames: [
      { f: 195, e: 0.3, d: 1, lab: 'Aç: kolu yukarı uzat' },
      { f: 282, e: 1, d: 1.5, hold: 0.2, lab: 'İndir: barı alna doğru, dirsekler sabit' },
    ],
    bad: { f: [1], p: { a: 150, f: 250 }, txt: 'Dirsekler öne ve yana açılıyor; triceps yerine göğüs ve omuz devreye girer.' },
    cues: ['Üst kollar sabit', 'Dirsekleri içeride tut'], err: ['Dirseklerin açılması'],
  },
  oh_ext: {
    pin: ['ankle', 116, 180], base: { a: 178 }, props: DBP(),
    frames: [
      { f: 178, e: 1, d: 1, hold: 0.3, lab: 'Aç: dambılı yukarı it' },
      { f: 330, e: 0.4, d: 1.4, lab: 'İndir: başın arkasına, dirsekler öne bakar' },
    ],
    cues: ['Dirsekler kulağa yakın', 'Karın sıkı'], err: ['Beli bükmek', 'Dirseklerin açılması'],
  },

  /* --- karın --- */
  crunch: {
    pin: ['hip', 118, 176], base: { kA: [166, 180] }, armsRel: { a: 195, f: 330 }, props: [{ k: 'mat' }],
    frames: [
      { t1: -90, t2: -90, h: 0, e: 0.3, d: 1, lab: 'İndir: kontrollü' },
      { t1: -84, t2: -54, h: 12, e: 1, d: 0.9, hold: 0.4, lab: 'Kıvrıl: kürek kemikleri yerden kalksın' },
    ],
    bad: { f: [1], p: { h: 48, armsRel: null, a: 235, f: 300 }, txt: 'Başını elle çekmek; boyun zorlanır, karın çalışmaz.' },
    cues: ['Bel yerde', 'Nefes vererek kıvrıl', 'Çene ile göğüs arası bir yumruk'], err: ['Boynu çekmek', 'Hızlı sallanmak'],
  },
  cable_crunch: {
    pin: ['knee', 112, 177], base: { s: -90, ft: -90, armsRel: { a: 150, f: 230 } }, props: [{ k: 'cable', at: 'wr', to: [156, 8] }, { k: 'mat' }],
    frames: [
      { l: 0, t1: 14, t2: 14, e: 0.3, d: 1.2, lab: 'Bırak: gövde uzasın' },
      { l: 0, t1: 50, t2: 92, h: 20, e: 1, d: 1, hold: 0.4, lab: 'Kıvrıl: kaburgaları kalçaya yaklaştır' },
    ],
    cues: ['Kalça sabit, hareket karından', 'Omurgayı kıvır'], err: ['Kalçadan eğilmek'],
  },
  leg_raise: {
    pin: ['hip', 110, 176], base: { t1: -90, a: 268, f: 268, ftr: 0 }, props: [{ k: 'mat' }],
    frames: [
      { l: 86, s: 86, e: 0.4, d: 1.5, lab: 'İndir: yere değmeden, bel yerde' },
      { l: 178, s: 178, e: 1, d: 1, hold: 0.3, lab: 'Kaldır: bacaklar düz, karın sıkı' },
    ],
    bad: { f: [0], p: { t1: -100, t2: -86 }, txt: 'Bel yerden kalkıp çukurlaşıyor; karın yerine bel ve kalça önü çalışır.' },
    cues: ['Belini yere bastır', 'Yavaş indir'], err: ['Belin kalkması'],
  },
  hang_raise: {
    pin: ['hip', 120, 112], base: { t1: -4, wA: [124, 16], ftr: 0 }, props: [{ k: 'bar', x: 124, y: 14 }],
    frames: [
      { l: 4, s: 4, e: 0.3, d: 1.3, lab: 'İndir: sallanmadan' },
      { l: 96, s: 96, e: 1, d: 1, hold: 0.3, lab: 'Kaldır: bacaklar yere paralel' },
    ],
    cues: ['Sallanmayı önle', 'Kalçayı hafif öne kıvır'], err: ['Sallanmak'],
  },
  plank: {
    pin: ['toe', 40, 180], base: { ft: 15, a: 0, f: 90 },
    frames: [
      { t1: 81, l: -81, s: -81, e: 0.9, d: 1.6, lab: 'Vücut düz bir çizgi; karın ve kalça sıkı' },
      { t1: 81, t2: 80, l: -81, s: -81, h: 2, e: 1, d: 1.6, lab: 'Nefes al-ver, pozisyonu koru' },
    ],
    bad: { f: [0, 1], p: { t1: 72, t2: 78, l: -97, s: -97 }, txt: 'Kalça çöküyor, bel çukurlaşıyor; karın devreden çıkar ve bel ağrır.' },
    cues: ['Dirsekler omuz altında', 'Baştan topuğa düz çizgi', 'Nefesi tutma'], err: ['Kalçanın çökmesi', 'Kalçanın çok yukarıda olması'],
  },
  side_plank: {
    // gövde yana 71° yatık: sağ üst kol dikey (aR = rot), ön kol yerde öne (fzR 90); sol kol tavana; ayaklar üst üste
    view: 'front', pin: ['pelvis', 120, 152.5], base: { rot: 71, aR: 71, fR: 90, zR: 0, fzR: 90, aL: 109, fL: 109, zL: 0, l: -4, s: -4 }, props: [{ k: 'mat' }],
    frames: [
      { e: 0.9, d: 1.6, lab: 'Kalça yukarıda, vücut düz' },
      { dy: -2, e: 1, d: 1.6, lab: 'Pozisyonu koru, nefes al-ver' },
    ],
    cues: ['Dirsek omuz altında', 'Kalçayı düşürme'], err: ['Kalçanın düşmesi'],
  },
  ab_wheel: {
    pin: ['knee', 100, 177], base: { s: -90, ft: -90 }, props: [{ k: 'wheel', at: 'wr' }, { k: 'mat' }],
    frames: [
      { con: true, l: -8, t1: 34, t2: 40, wA: [128, 176], e: 0.4, d: 1.2, lab: 'Geri gel: karınla çek' },
      { l: -56, t1: 80, t2: 84, wA: [190, 176], e: 1, d: 1.6, hold: 0.2, lab: 'Uzan: bel çökmeden öne' },
    ],
    bad: { f: [1], p: { t1: 96, t2: 72 }, txt: 'Bel çöküyor; karın gerilimi kaybolur, bel ağrır.' },
    cues: ['Karın sıkı, sırt hafif yuvarlak', 'Kontrol edebildiğin kadar uzan'], err: ['Belin çökmesi'],
  },
  dead_bug: {
    pin: ['hip', 120, 176], base: { t1: -90, ftr: 0 }, props: [{ k: 'mat' }],
    frames: [
      { a: 180, f: 180, a2: 180, f2: 180, l: 180, s: 90, l2: 180, s2: 90, e: 0.5, d: 1, lab: 'Başlangıç: kollar yukarı, dizler 90°' },
      { a: 262, f: 262, a2: 180, f2: 180, l: 180, s: 90, l2: 98, s2: 98, e: 1, d: 1.4, hold: 0.3, lab: 'Karşı kol ve bacağı uzat, bel yerde' },
      { a: 180, f: 180, a2: 180, f2: 180, l: 180, s: 90, l2: 180, s2: 90, e: 0.5, d: 1, lab: 'Geri getir' },
      { a: 180, f: 180, a2: 262, f2: 262, l: 98, s: 98, l2: 180, s2: 90, e: 1, d: 1.4, hold: 0.3, lab: 'Diğer taraf' },
    ],
    cues: ['Bel yere yapışık', 'Yavaş ve kontrollü'], err: ['Belin kalkması'],
  },
  bicycle: {
    // omuzlar yerden kalkık, eller başın arkasında; bir diz göğse gelirken karşı omuz ona döner (tw), diğer bacak uzar
    pin: ['hip', 118, 176], base: { t1: -88, t2: -62, h: 14, ftr: 10 }, armsRel: { a: 195, f: 330 }, props: [{ k: 'mat' }],
    frames: [
      { l: 206, s: 116, l2: 104, s2: 100, tw: -24, e: 1, d: 0.6, hold: 0.15, lab: 'Kıvrıl ve dön: sol dirsek sağ dize, sol bacak uzar' },
      { l: 104, s: 100, l2: 206, s2: 116, tw: 24, e: 1, d: 0.6, hold: 0.15, lab: 'Kıvrıl ve dön: sağ dirsek sol dize, sağ bacak uzar' },
    ],
    cues: ['Bel yerde, omuzlar havada', 'Dirsekle değil gövdeyle dön', 'Yavaş ve kontrollü pedal'], err: ['Boynu elle çekmek', 'Hızlı sallamak'],
  },
  russian_twist: {
    // yerde otur, gövde ~40° geride, dizler bükük ve ayaklar hafif havada; eller topla göğüs önünde, omuzlar gövde ekseninde döner (tw)
    pin: ['floor', 'hip', 120], base: { t1: -40, t2: -36, h: 12, l: 128, s: 52, ftr: 10, wA: [120, 138] }, props: [{ k: 'ball', at: 'hd', r: 7 }, { k: 'mat' }],
    frames: [
      { tw: -38, e: 1, d: 0.7, lab: 'Sağa dön: gövdeyle birlikte' },
      { tw: 38, e: 1, d: 0.7, lab: 'Sola dön: göğüs açık, sırt düz' },
    ],
    cues: ['Sırt düz, hafif geriye yaslan', 'Kollarla değil gövdeyle dön'], err: ['Sırtı yuvarlamak'],
  },
  pallof: {
    pin: ['ankle', 110, 180], base: { l: 6, s: -3 }, props: [{ k: 'cable', at: 'wr', to: [214, 94] }],
    frames: [
      { wA: [128, 94], e: 0.4, d: 1, lab: 'Göğse getir' },
      { wA: [160, 94], e: 1, d: 1, hold: 1, lab: 'İt ve tut: gövde dönmesin' },
    ],
    cues: ['Gövde kabloya dönmesin', 'Karın sıkı'], err: ['Gövdeyi döndürmek'],
  },
  climber: {
    pin: ['hip', 100, 144], base: { t1: 70, wA: [146, 180], ft: 30 },
    frames: [
      { kA: [100, 168], kB: [36, 174], e: 1, d: 0.3, lab: 'Dizi göğse çek' },
      { kA: [36, 174], kB: [100, 168], e: 1, d: 0.3, lab: 'Değiştir: kalça sabit' },
    ],
    cues: ['Eller omuz altında', 'Kalça zıplamasın'], err: ['Kalçanın yükselmesi'],
  },

  /* --- tüm vücut --- */
  clean: {
    pin: ['ankle', 116, 180], props: PB(17),
    frames: [
      { con: false, t1: 58, l: 62, s: -12, a: -8, f: -8, e: 0.4, d: 1.1, hold: 0.4, lab: 'Başlangıç: deadlift pozisyonu' },
      { con: true, t1: 34, l: 22, s: -6, a: -4, f: -4, e: 0.7, d: 0.5, lab: 'Bar dizi geçer' },
      { t1: -6, l: -4, s: -2, ft: 55, sh: 6, a: -6, f: -6, e: 1, d: 0.25, lab: 'Patla: kalça, diz, bilek birlikte açılır' },
      { con: false, t1: 12, l: 55, s: -20, a: 112, f: 277, e: 0.8, d: 0.3, lab: 'Yakala: barı omuzlarda karşıla' },
      { con: true, t1: 3, a: 98, f: 268, e: 0.4, d: 0.6, hold: 0.5, lab: 'Doğrul' },
    ],
    cues: ['Bar vücuda yakın', 'Güç kalça ve bacaklardan', 'Dirsekler hızlı döner'], err: ['Kollarla çekmek'],
  },
  clean_press: {
    pin: ['ankle', 116, 180], props: PB(17),
    frames: [
      { con: false, t1: 58, l: 62, s: -12, a: -8, f: -8, e: 0.4, d: 1.1, hold: 0.4, lab: 'Başlangıç' },
      { t1: -6, l: -4, s: -2, ft: 55, sh: 6, a: -6, f: -6, e: 1, d: 0.6, lab: 'Patla' },
      { con: false, t1: 12, l: 55, s: -20, a: 112, f: 277, e: 0.8, d: 0.3, lab: 'Yakala' },
      { con: true, t1: 3, a: 98, f: 268, e: 0.5, d: 0.6, hold: 0.3, lab: 'Doğrul' },
      { con: true, t1: 0, a: 178, f: 178, e: 1, d: 0.8, hold: 0.4, lab: 'Baş üstüne it' },
    ],
    cues: ['Clean sonrası nefes al, karnı sık', 'Press düz çizgide'], err: ['Geriye yaslanmak'],
  },
  snatch: {
    pin: ['ankle', 116, 180], props: PB(17),
    frames: [
      { con: false, t1: 54, l: 70, s: -14, a: -10, f: -10, e: 0.4, d: 1.2, hold: 0.4, lab: 'Başlangıç: geniş tutuş' },
      { t1: -6, l: -4, s: -2, ft: 55, sh: 6, a: 6, f: 6, e: 1, d: 0.6, lab: 'Patla' },
      { con: false, t1: 20, l: 98, s: -30, a: 190, f: 190, e: 0.8, d: 0.35, lab: 'Barın altına gir, kollar kilitli' },
      { con: true, t1: 0, l: 0, s: 0, a: 182, f: 182, e: 0.5, d: 0.8, hold: 0.5, lab: 'Doğrul: bar baş üstünde' },
    ],
    cues: ['Bar vücuda yakın', 'Altta kollar kilitli'], err: ['Kollarla çekmek'],
  },
  thruster: {
    pin: ['ankle', 120, 180], props: PB(16),
    frames: [
      { con: false, t1: 3, wA: [132, 67], e: 0.3, d: 0.8, hold: 0.2, lab: 'Bar omuzlarda' },
      { con: false, t1: 20, l: 100, s: -36, wA: [126.5, 124], e: 0.8, d: 1, lab: 'Front squat: derin otur' },
      { con: true, t1: 0, l: 0, s: 0, a: 178, f: 178, e: 1, d: 0.7, hold: 0.3, lab: 'Kalkarken barı baş üstüne it' },
    ],
    cues: ['Squat ve press tek akış', 'Kalkış gücünü bara aktar'], err: ['Duraklayıp ayrı ayrı yapmak'],
  },
  getup: {
    pin: ['floor', 'hip', 104], props: [{ k: 'kb', at: 'hd' }, { k: 'mat' }],
    frames: [
      { con: false, t1: -90, a: 180, f: 180, a2: -60, f2: -60, l: 150, s: 70, l2: 90, s2: 90, ftr2: 0, e: 0.4, d: 1.2, hold: 0.4, lab: 'Sırtüstü: kettlebell yukarıda, kol kilitli' },
      { con: true, t1: -45, a: 180, f: 180, a2: -150, f2: -170, l: 150, s: 70, l2: 90, s2: 90, ftr2: 0, e: 0.8, d: 1.2, hold: 0.3, lab: 'Dirseğe, sonra ele kalk' },
      { con: true, t1: 0, a: 180, f: 180, a2: 0, f2: 0, l: 90, s: 0, l2: 0, s2: -90, ft2: -90, e: 0.8, d: 1.4, hold: 0.3, lab: 'Diz çök: arka diz yerde' },
      { con: true, t1: 0, a: 180, f: 180, a2: 0, f2: 0, l: 0, s: 0, l2: 0, s2: 0, e: 1, d: 1.2, hold: 0.5, lab: 'Ayağa kalk, gözün kettlebellde' },
    ],
    cues: ['Kol her an dik ve kilitli', 'Yavaş, adım adım'], err: ['Kolu bükmek'],
  },
  wall_ball: {
    pin: ['ankle', 100, 180], props: [{ k: 'ball', at: 'hd', r: 10 }, { k: 'wall', x: 200 }],
    frames: [
      { con: false, t1: 0, a: 15, f: 165, e: 0.3, d: 0.6, hold: 0.2, lab: 'Top göğüste' },
      { con: false, t1: 22, l: 98, s: -32, a: 37, f: 187, e: 0.8, d: 0.9, lab: 'Squat: derin otur' },
      { t1: -2, a: 170, f: 170, ft: 60, e: 1, d: 0.5, hold: 0.3, lab: 'Patla ve topu duvara fırlat' },
    ],
    cues: ['Bacak gücüyle fırlat', 'Topu yakalarken squat\'a geç'], err: ['Sadece kollarla atmak'],
  },
  burpee: {
    pin: ['floor', 'hip', 112],
    frames: [
      { con: false, t1: 0, l: 0, s: 0, a: 0, f: 0, e: 0.4, d: 0.45, hold: 0.1, lab: 'Ayakta' },
      { con: false, t1: 62, l: 112, s: -36, a: 8, f: 8, e: 0.7, d: 0.4, lab: 'Çömel, elleri yere koy' },
      { con: true, t1: 80, l: -80, s: -80, ft: 15, a: 2, f: 2, e: 1, d: 0.35, hold: 0.15, lab: 'Ayakları geriye at: plank' },
      { con: true, t1: 62, l: 112, s: -36, a: 8, f: 8, e: 0.7, d: 0.35, lab: 'Ayakları geri getir' },
      { t1: -4, l: 0, s: 0, a: 175, f: 175, ft: 60, dy: -16, e: 1, d: 0.4, lab: 'Zıpla, kollar yukarı' },
    ],
    cues: ['Plank\'te kalça düz', 'Yumuşak iniş'], err: ['Kalçanın çökmesi'],
  },
  box_jump: {
    pin: ['ankle', 70, 180], props: [{ k: 'rect', x: 132, y: 150, w: 50, h: 34 }],
    frames: [
      { dx: 0, dy: 0, t1: 0, l: 0, s: 0, a: 0, f: 0, e: 0.3, d: 1, lab: 'Geri in: adım adım' },
      { con: false, dx: 0, dy: 0, t1: 40, l: 80, s: -30, a: -40, f: -40, e: 0.8, d: 0.5, lab: 'Yüklen: kalça geri, kollar geriye' },
      { dx: 42, dy: -56, t1: 20, l: 110, s: -30, a: 100, f: 100, e: 1, d: 0.35, lab: 'Zıpla: kollarla destekle' },
      { con: false, dx: 84, dy: -34, t1: 35, l: 90, s: -25, a: 60, f: 60, e: 0.8, d: 0.3, lab: 'Yumuşak iniş: dizler bükük' },
      { con: true, dx: 84, dy: -34, t1: 0, l: 0, s: 0, a: 0, f: 0, e: 0.4, d: 0.6, hold: 0.4, lab: 'Kutuda doğrul' },
    ],
    cues: ['İnişte dizler ayak ucu yönünde', 'Kutudan geri zıplama, adımla in'], err: ['Sert iniş'],
  },

  /* --- ısınma & duruş --- */
  jacks: {
    view: 'front', pin: ['floor', 'pelvis', 120],
    frames: [
      { a: 12, f: 14, l: 3, s: 3, e: 0.4, d: 0.4, lab: 'Kapan' },
      { a: 165, f: 170, l: 16, s: 16, dy: -5, e: 1, d: 0.4, lab: 'Açıl: kollar yukarı, bacaklar yana' },
    ],
    cues: ['Parmak uçlarına yumuşak iniş', 'Ritmi koru'], err: ['Topuklara sert inmek'],
  },
  arm_circles: {
    view: 'front', pin: ['floor', 'pelvis', 120], ease: 'linear',
    frames: [
      { a: 76, f: 76, z: 0, e: 0.6, d: 0.3, lab: 'Kollar yanda, küçük daireler' },
      { a: 90, f: 90, z: 28, e: 0.8, d: 0.3, lab: 'Daireler' },
      { a: 104, f: 104, z: 0, e: 1, d: 0.3, lab: 'Daireler' },
      { a: 90, f: 90, z: -28, e: 0.8, d: 0.3, lab: 'Daireler' },
    ],
    cues: ['Önce küçük, sonra büyük daireler', '15 sn ileri, 15 sn geri'], err: ['Omuzları kaldırmak'],
  },
  hip_circles: {
    view: 'front', pin: ['pelvis', 120, 106], ease: 'linear', base: { a: 40, f: -40, kL: [106, 180], kR: [134, 180] },
    frames: [
      { dx: 7, t: -5, e: 0.8, d: 0.45, lab: 'Kalçayı büyük daireler çizerek çevir' },
      { dx: 0, dy: 3, t: 0, e: 0.8, d: 0.45 },
      { dx: -7, t: 5, e: 0.8, d: 0.45 },
      { dx: 0, dy: -3, t: 0, e: 0.8, d: 0.45 },
    ],
    cues: ['Eller belde', 'Her yöne 10 tur'], err: ['Gövdeyi sallamak'],
  },
  torso_twist: {
    view: 'front', pin: ['floor', 'pelvis', 120], base: { a: 78, f: 84 },
    frames: [
      { sw: 1, zL: 70, zR: 70, fzL: 90, fzR: 90, e: 0.5, d: 0.6, lab: 'Ortada' },
      { sw: 0.55, zL: 120, zR: -40, fzL: 130, fzR: -40, e: 1, d: 0.6, lab: 'Sağa dön: kalça sabit' },
      { sw: 1, zL: 70, zR: 70, fzL: 90, fzR: 90, e: 0.5, d: 0.6, lab: 'Ortada' },
      { sw: 0.55, zL: -40, zR: 120, fzL: -40, fzR: 130, e: 1, d: 0.6, lab: 'Sola dön' },
    ],
    cues: ['Kalça öne bakar, gövde döner', 'Nefes ver dönerken'], err: ['Dizleri kilitlemek'],
  },
  side_bend: {
    view: 'front', pin: ['floor', 'pelvis', 120],
    frames: [
      { t: 0, aL: 10, aR: 10, fL: 10, fR: 10, e: 0.4, d: 1, lab: 'Ortada' },
      { t: 24, aL: 150, fL: 162, aR: 6, fR: 4, e: 1, d: 1.2, hold: 0.6, lab: 'Sağa eğil: kol başın üstünden' },
      { t: 0, aL: 10, aR: 10, fL: 10, fR: 10, e: 0.4, d: 1 },
      { t: -24, aR: 150, fR: 162, aL: 6, fL: 4, e: 1, d: 1.2, hold: 0.6, lab: 'Sola eğil' },
    ],
    cues: ['Öne ya da arkaya kaçma, tam yana eğil'], err: ['Öne eğilmek'],
  },
  forward_fold: {
    pin: ['ankle', 118, 180], base: { l: 2, s: 0 },
    frames: [
      { t1: 0, a: 0, f: 0, e: 0.2, d: 2, hold: 0.5, lab: 'Yavaşça doğrul, omur omur' },
      { t1: 96, t2: 120, h: 25, a: -6, f: -6, e: 1, d: 2.2, hold: 1.8, lab: 'Öne eğil: dizler hafif bükük, kollar sarkar; nefes ver' },
    ],
    cues: ['Zorlamadan, nefes vererek', 'Dizleri hafif bük'], err: ['Yaylanmak'],
  },
  leg_swings: {
    pin: ['ankle2', 120, 180], base: { a: 80, f: 80, ftr: 0 }, props: [{ k: 'wall', x: 174 }],
    frames: [
      { l: -38, s: -38, e: 0.6, d: 0.6, lab: 'Geri sal' },
      { l: 62, s: 58, e: 1, d: 0.6, lab: 'Öne sal: gövde dik' },
    ],
    cues: ['Destek al, gövde dik', 'Açıyı her tekrarda artır'], err: ['Gövdeyi eğmek'],
  },
  worlds_greatest: {
    pin: ['hip', 116, 150], base: { t1: 72, kA: [162, 180], kB: [48, 176], ft2: 20, wB: [154, 181] }, freeB: true,
    frames: [
      { wA: [150, 172], h: 10, e: 0.6, d: 1.4, hold: 0.6, lab: 'Derin hamle, dirsek ayağın iç tarafına' },
      { a: 182, f: 182, t2: 34, h: -30, e: 1, d: 1.6, hold: 1, lab: 'Gövdeyi aç, kolu tavana uzat' },
    ],
    cues: ['Arka bacak düz', 'Gözün yukarıdaki elde'], err: ['Arka dizi bükmek'],
  },
  thoracic: {
    pin: ['hip', 92, 140], base: { t1: 80, l: 0, s: -90, ft: -90, wB: [140, 181] }, freeB: true,
    frames: [
      { wA: [140, 181], e: 0.4, d: 1.3, lab: 'Eli yere geri getir' },
      { a: 182, f: 182, t2: 60, h: -30, e: 1, d: 1.4, hold: 0.8, lab: 'Göğsü aç, kolu tavana döndür' },
    ],
    cues: ['Kalça sabit', 'Gözün elde'], err: ['Kalçayı döndürmek'],
  },
  cat_cow: {
    pin: ['hip', 92, 140], base: { l: 0, s: -90, ft: -90, wA: [140, 181] },
    frames: [
      { t1: 80, t2: 80, h: 0, e: 0.4, d: 1.2, lab: 'Nötr' },
      { t1: 62, t2: 104, h: 45, e: 1, d: 1.4, hold: 0.5, lab: 'Kedi: nefes ver, sırtı yuvarla' },
      { t1: 80, t2: 80, h: 0, e: 0.4, d: 1.2, lab: 'Nötr' },
      { t1: 96, t2: 62, h: -35, e: 1, d: 1.4, hold: 0.5, lab: 'İnek: nefes al, göğsü aç' },
    ],
    cues: ['Yavaş, nefesle', 'Hareket omurgadan'], err: ['Hızlı yapmak'],
  },
  bird_dog: {
    pin: ['hip', 92, 140], base: { t1: 80, l: 0, s: -90, ft: -90, l2: 0, s2: -90 }, freeB: true,
    frames: [
      { wA: [140, 181], wB: [140, 181], e: 0.4, d: 1.1, lab: 'Dört ayak, sırt düz' },
      { a: 94, f: 94, wB: [140, 181], l2: -90, s2: -90, ftr2: 0, e: 1, d: 1.3, hold: 1, lab: 'Karşı kol ve bacağı uzat, kalça düz' },
    ],
    bad: { f: [1], p: { l2: -116, s2: -116, t1: 88, t2: 74 }, txt: 'Bacak çok yükseğe kalkıyor, bel çukurlaşıyor; kalça yere paralel kalmalı.' },
    cues: ['Kalça yere paralel', 'Karın sıkı'], err: ['Beli çukurlaştırmak'],
  },
  childs_pose: {
    pin: ['knee', 118, 178], base: { s: -90, ft: -90 },
    frames: [
      { l: 0, t1: 0, a: 175, f: 175, e: 0.3, d: 1.6, lab: 'Dizlerin üstünde dik dur' },
      { l: 60, t1: 104, t2: 110, h: 15, a: 96, f: 94, e: 1, d: 2, hold: 2.2, lab: 'Kalçayı topuklara, kolları öne uzat; derin nefes' },
    ],
    cues: ['Kalça topuklara', 'Nefesi sırta gönder'], err: ['Zorlamak'],
  },
  hip_flexor: {
    pin: ['knee2', 96, 178], base: { s2: -90, ft2: -90, kA: [146, 180], a2: 0 }, freeKB: true,  // arka bacak serbest: diz yerde
    frames: [
      { l2: 0, t1: 0, a: 0, f: 0, e: 0.3, d: 1.4, lab: 'Yarım diz çökme' },
      { l2: -26, t1: -6, a: 172, f: 172, e: 1, d: 1.6, hold: 1.5, lab: 'Kalçayı öne it, kalçayı sık, kolu uzat' },
    ],
    cues: ['Arka taraf kalçayı sık', 'Beli çukurlaştırma'], err: ['Beli bükmek'],
  },
  pec_stretch: {
    pin: ['ankle', 118, 180], base: { wA: [92, 36], a2: 0 }, bendA: 1, freeB: true, props: [{ k: 'door', x: 84 }],
    frames: [
      { t1: 0, dx: 0, e: 0.3, d: 1.4, lab: 'Kol kapı eşiğinde, 90°' },
      { t1: 8, dx: 10, e: 1, d: 1.6, hold: 1.5, lab: 'Gövdeyi hafifçe öne ver, göğsü aç' },
    ],
    cues: ['Omuz ağrımamalı, sadece gerilme', '30 sn tut'], err: ['Fazla zorlamak'],
  },
  wall_angel: {
    view: 'front', pin: ['floor', 'pelvis', 120], props: [{ k: 'wallF' }],
    frames: [
      { a: 95, f: 178, e: 0.4, d: 1.3, lab: 'W: dirsekler aşağı, kollar duvarda' },
      { a: 150, f: 165, e: 1, d: 1.3, hold: 0.4, lab: 'Y: kolları duvarda kaydırarak uzat' },
    ],
    cues: ['Baş, sırt ve kalça duvarda', 'Bel çukuru kapalı'], err: ['Kolları duvardan kaldırmak'],
  },
  chin_tuck: {
    pin: ['ankle', 118, 180],
    frames: [
      { hb: 0, h: 0, e: 0.3, d: 1, lab: 'Bırak' },
      { hb: 5, h: 6, e: 1, d: 1, hold: 2, lab: 'Çeneyi geri al, 2 sn tut' },
    ],
    cues: ['Başı kaldırma, geri kaydır', 'Ense uzasın'], err: ['Başı yukarı kaldırmak'],
  },
  scap_squeeze: {
    pin: ['ankle', 118, 180],
    frames: [
      { a: -5, f: 85, t2: 0, e: 0.3, d: 1, lab: 'Bırak' },
      { a: -32, f: 70, t2: -5, sh: -2, e: 1, d: 1, hold: 2, lab: 'Kürek kemiklerini sık, omuzlar aşağı, 3 sn' },
    ],
    cues: ['Omuzları kulaktan uzaklaştır', 'Göğüs açık'], err: ['Omuzları kaldırmak'],
  },

  /* --- kardiyo --- */
  walk: { pin: ['floor', 'hip', 120], ease: 'linear', frames: WALK(1, 18), cues: ['Dik dur, kollar doğal sallansın'], err: ['Öne kambur yürümek'] },
  carry: { pin: ['floor', 'hip', 120], ease: 'linear', frames: WALK(0.8, 3), props: DBP(), cues: ['Dik dur, omuzlar aşağı', 'Kısa ve kontrollü adımlar'], err: ['Yana eğilmek'] },
  treadmill: { pin: ['floor', 'hip', 120], ease: 'linear', frames: WALK(1, 18), props: [{ k: 'tread' }], cues: ['Tutunmadan yürü'], err: ['Tutamaklara asılmak'] },
  run: { pin: ['floor', 'hip', 120], ease: 'linear', frames: RUN, cues: ['Kısa ve sık adımlar', 'Ayak gövdenin altına bassın'], err: ['Topukla sert basmak', 'Aşırı uzun adım'] },
  stairs: {
    // basamaklı merdiven makinesi: kalça sabit. Basan ayak basamakla birlikte merdiven çizgisi üzerinde aşağı-geri iner
    // (bilek IK hedefleri çizgi üstünde → yol tam doğru), kalkan ayak çizginin üstünden bir sonraki basamağa gider
    pin: ['hip', 120, 106.5], props: [{ k: 'steps', rise: 21, run: 26, x: 120 }], frames: [
      { kA: [146, 159.5], kB: [120, 180.5], a: 20, a2: -20, d: 0.25, e: 1 },
      { kA: [133, 170], kB: [128, 160], a: 0, a2: 0, d: 0.25, e: 0.8 },
      { kA: [120, 180.5], kB: [146, 159.5], a: -20, a2: 20, d: 0.25, e: 1 },
      { kA: [128, 160], kB: [133, 170], a: 0, a2: 0, d: 0.25, e: 0.8 },
    ], cues: ['Dik dur, tutunmadan'], err: ['Tutamaklara yaslanmak'],
  },
  bike: {
    pin: ['hip', 110, 114], base: { t1: 48, t2: 52, h: -25, wA: [172, 96], ft: 100 }, ease: 'linear', props: [{ k: 'bike' }],
    frames: STEPS8(127.5, 158, 16), cues: ['Sele yüksekliği: altta diz hafif bükük', 'Sırt düz'], err: ['Sele çok alçak'],
  },
  ebike: {
    pin: ['hip', 110, 114], base: { t1: 30, t2: 34, h: -20, wA: [170, 100], ft: 100 }, ease: 'linear', props: [{ k: 'ebike' }],
    frames: STEPS8(127.5, 158, 16), cues: ['Direnç kademesini ayarla'], err: ['Sele çok alçak'],
  },
  rower: {
    pin: ['hip', 136, 166], base: { kA: [180, 162], ftr: 0 }, props: [{ k: 'rower' }, { k: 'cable', at: 'wr', to: [214, 150] }],
    frames: [
      { dx: 0, t1: 30, wA: [204, 140], e: 0.5, d: 0.9, lab: 'Hazırlık: dizler bükük, kollar uzun' },
      { dx: -14, t1: 12, wA: [182, 140], e: 1, d: 0.35, lab: 'Önce bacaklarla it' },
      { dx: -28, t1: -22, wA: [114, 134], e: 1, d: 0.45, lab: 'Gövdeyi aç, kolları göğse çek' },
      { dx: -22, t1: 10, wA: [168, 140], e: 0.4, d: 0.5, lab: 'Geri dön: kollar, gövde, sonra dizler' },
    ],
    cues: ['Sıra: bacak → gövde → kol', 'Dönüşte ters sıra'], err: ['Sadece kolla çekmek'],
  },
  swim: {
    pin: ['hip', 120, 104], base: { t1: 94, h: -12, ft: -90 }, ease: 'linear', props: [{ k: 'water' }],
    frames: [
      { a: 90, f: 92, a2: -90, f2: -90, l: -84, s: -84, l2: -96, s2: -96, d: 0.4, e: 1 },
      { a: 0, f: 10, a2: 180, f2: 160, l: -96, s: -96, l2: -84, s2: -84, d: 0.4, e: 1 },
      { a: -90, f: -90, a2: 90, f2: 92, l: -84, s: -84, l2: -96, s2: -96, d: 0.4, e: 0.8 },
      { a: 180, f: 160, a2: 0, f2: 10, l: -96, s: -96, l2: -84, s2: -84, d: 0.4, e: 0.8 },
    ],
    cues: ['Uzun kulaçlar, düzenli nefes'], err: ['Başı kaldırarak yüzmek'],
  },
  rope: {
    pin: ['floor', 'hip', 120], base: { a: -20, f: 50, a2: -24, f2: 54 }, ease: 'linear', props: [{ k: 'rope' }],
    frames: [
      { rp: 0, ft: 70, dy: 0, e: 1, d: 0.11 },
      { rp: 90, ft: 60, dy: -5, e: 1, d: 0.11 },
      { rp: 180, ft: 56, dy: -8, e: 1, d: 0.11 },
      { rp: 270, ft: 62, dy: -4, e: 1, d: 0.11 },
    ],
    cues: ['Bileklerden çevir', 'Parmak uçlarında alçak sıçra'], err: ['Yüksek zıplamak'],
  },
  ski: {
    // kayak ergometresi: önde dikey gövde, iki ip üstten iki tutamağa; kalçadan kırılarak aşağı çekilir
    pin: ['ankle', 100, 180], props: [{ k: 'skierg', x: 142, y: 8 }],
    frames: [
      { t1: 0, a: 170, f: 170, l: 4, s: 0, e: 0.3, d: 0.6, lab: 'Uzan: kollar yukarı' },
      { t1: 50, l: 34, s: -12, a: -20, f: -20, e: 1, d: 0.6, lab: 'Çek: kalçadan kırıl, kollar aşağı' },
    ],
    cues: ['Güç kalçadan ve karından'], err: ['Sadece kollarla çekmek'],
  },
};

/* egzersiz → desen (+ ekipman/ayar farkları) */
const DB_ = { props: DBP() };
const EX_MOVE = {
  bench_press: ['bench'], incline_bench: ['incline'], decline_bench: ['decline'], db_bench: ['bench', { props: [{ k: 'bench', x: 56, y: 136, w: 90 }, ...DBP()] }],
  incline_db_bench: ['incline', { props: [{ k: 'line', p1: [72, 104], p2: [128, 146], w: 7 }, { k: 'rect', x: 118, y: 146, w: 40, h: 7 }, ...DBP()] }],
  db_fly: ['fly'], cable_fly: ['cable_fly'], pec_deck: ['pec_deck'], chest_press_machine: ['chest_press'], smith_bench: ['bench', { addProps: [{ k: 'rails', x1: 70, x2: 112 }] }],
  pushup: ['pushup'], dips_chest: ['dip'],
  deadlift: ['hinge'], pullup: ['pullup'], chinup: ['pullup'], lat_pulldown: ['pulldown'], barbell_row: ['row'], pendlay_row: ['row', { base: { t1: 86, l: 30, s: -8 } }],
  db_row: ['db_row'], seated_cable_row: ['cable_row'], tbar_row: ['row'], machine_row: ['machine_row'], straight_arm_pulldown: ['straight_pulldown'],
  inverted_row: ['inverted_row'], rack_pull: ['hinge', { frame0: { t1: 34, l: 24, s: -6, a: -4, f: -4 } }], back_extension: ['back_ext'], shrug: ['shrug'], db_shrug: ['shrug', DB_],
  ohp: ['ohp'], db_shoulder_press: ['seated_press'], arnold_press: ['seated_press'], machine_shoulder_press: ['seated_press', { props: [{ k: 'rect', x: 80, y: 138, w: 50, h: 7 }, { k: 'line', p1: [94, 136], p2: [92, 74], w: 9 }] }],
  lateral_raise: ['lateral'], cable_lateral: ['lateral', { props: [{ k: 'cable', at: 'wrL', to: [150, 182] }, { k: 'cable', at: 'wrR', to: [90, 182] }] }], front_raise: ['front_raise'],
  rear_delt_fly: ['rear_fly'], reverse_pec_deck: ['rear_fly', { base: { bp: 0, l: 90, lz: 90, s: 0, sz: 0 }, frame0: { a: 90, f: 90 }, frame1: { a: 90, f: 92 }, props: [{ k: 'pecdeck', x: 120, y: 142, rev: true }], pin: ['pelvis', 120, 142] }], face_pull: ['face_pull'], upright_row: ['upright_row'], landmine_press: ['landmine'],
  barbell_curl: ['curl'], ez_curl: ['curl'], db_curl: ['curl', DB_], hammer_curl: ['curl', DB_], incline_db_curl: ['incline_curl'], preacher_curl: ['preacher'],
  cable_curl: ['curl', { props: [{ k: 'cable', at: 'wr', to: [160, 182] }] }], concentration_curl: ['conc_curl'],
  tricep_pushdown: ['pushdown'], rope_pushdown: ['pushdown'], skullcrusher: ['skull'], overhead_tricep: ['oh_ext'], close_grip_bench: ['bench'], dips: ['dip', { frame0: { a: 2, f: 2, t1: 4, l: 20, s: -70, ft: 20 }, frame1: { a: -62, f: 8, t1: 8, l: 26, s: -70, ft: 20 } }],
  bench_dip: ['bench_dip'], tricep_kickback: ['kickback'],
  wrist_curl: ['wrist_curl'], reverse_curl: ['curl'], farmer_walk: ['carry'],
  squat: ['squat'], front_squat: ['front_squat'], goblet_squat: ['goblet'], smith_squat: ['squat', { addProps: [{ k: 'rails', x1: 104, x2: 146 }] }], hack_squat: ['squat', { props: [] }],
  leg_press: ['leg_press'], leg_extension: ['leg_ext'], bulgarian_split: ['bulgarian'], lunge: ['lunge'], walking_lunge: ['lunge'], step_up: ['step_up'], bw_squat: ['squat_bw'], wall_sit: ['wall_sit'],
  rdl: ['rdl'], db_rdl: ['rdl', DB_], sldl: ['rdl', { frame1: { t1: 84, l: 4, s: 0, a: -4, f: -4 } }], leg_curl: ['leg_curl'], seated_leg_curl: ['seated_leg_curl'], good_morning: ['good_morning'], nordic_curl: ['nordic'],
  hip_thrust: ['hipthrust'], glute_bridge: ['bridge'], sumo_deadlift: ['hinge', { frame0: { t1: 46, l: 70, s: -8, a: -4, f: -4 } }], cable_kickback: ['kickback_leg'],
  hip_abduction: ['abduction'], hip_adduction: ['adduction'],
  standing_calf: ['calf', { props: [{ k: 'rect', x: 128, y: 176, w: 30, h: 8 }, { k: 'yoke', x: 98 }], base: { dy: -7 }, frame0: { ft: 104 } }], seated_calf: ['seated_calf'], leg_press_calf: ['leg_press', { frame0: { l: 126, s: 124, ft: 236 }, frame1: { l: 126, s: 124, ft: 200 } }],
  crunch: ['crunch'], cable_crunch: ['cable_crunch'], plank: ['plank'], side_plank: ['side_plank'], hanging_leg_raise: ['hang_raise'], leg_raise: ['leg_raise'],
  russian_twist: ['russian_twist'], ab_wheel: ['ab_wheel'], bicycle_crunch: ['bicycle'], dead_bug: ['dead_bug'], pallof_press: ['pallof'], mountain_climber: ['climber'],
  kb_swing: ['kb_swing'], power_clean: ['clean'], clean_press: ['clean_press'], snatch: ['snatch'], thruster: ['thruster'], turkish_getup: ['getup'], wall_ball: ['wall_ball'], burpee: ['burpee'], box_jump: ['box_jump'],
  wu_jacks: ['jacks'], wu_pushup: ['pushup'], wu_arm_circles: ['arm_circles'], wu_hip_circles: ['hip_circles'], wu_torso_twist: ['torso_twist'], wu_side_bend: ['side_bend'],
  wu_forward_fold: ['forward_fold'], wu_leg_swings: ['leg_swings'], wu_worlds_greatest: ['worlds_greatest'], wu_thoracic: ['thoracic'], wu_cat_cow: ['cat_cow'], wu_bird_dog: ['bird_dog'],
  wu_childs_pose: ['childs_pose'], wu_hip_flexor: ['hip_flexor'], wu_pec_stretch: ['pec_stretch'], wu_wall_angel: ['wall_angel'], wu_chin_tuck: ['chin_tuck'], wu_scap_squeeze: ['scap_squeeze'],
  running: ['run'], treadmill: ['treadmill'], walking: ['walk'], incline_walk: ['treadmill', { base: { t1: 8 } }], cycling: ['bike'], stationary_bike: ['ebike'], rowing: ['rower'],
  elliptical: ['walk', { base: { a: 40, f: 80, a2: 40, f2: 80 } }], swimming: ['swim'], stair_climber: ['stairs'], jump_rope: ['rope'], hiit: ['burpee'], ski_erg: ['ski'],
};
MOVES.abduction = {
  view: 'front', pin: ['pelvis', 120, 120], base: { tl: 1, a: 14, f: 20, l: 90, s: 0, sz: 0 }, props: [{ k: 'rect', x: 92, y: 124, w: 56, h: 7 }, { k: 'abd', x: 120, y: 120 }],
  frames: [
    { con: false, lz: 86, e: 0.3, d: 1.2, lab: 'Kapat: kontrollü' },
    { lz: 52, e: 1, d: 1, hold: 0.3, lab: 'Aç: dizleri dışa it, kalça yanını sık' },
  ],
  cues: ['Sırt pede yaslı', 'Tepede 1 sn tut'], err: ['Savurmak'],
};
MOVES.adduction = { ...MOVES.abduction, props: [{ k: 'rect', x: 92, y: 124, w: 56, h: 7 }, { k: 'abd', x: 120, y: 120, inner: true }], frames: [{ con: false, lz: 52, e: 0.3, d: 1.2, lab: 'Aç: kontrollü' }, { lz: 88, e: 1, d: 1, hold: 0.3, lab: 'Kapat: iç bacağı sık' }], cues: ['Sırt pede yaslı', 'Kontrollü aç'] };
const MUSCLE_MOVE = { chest: 'bench', back: 'row', shoulders: 'ohp', biceps: 'curl', triceps: 'pushdown', forearms: 'wrist_curl', quads: 'squat', hamstrings: 'rdl', glutes: 'hipthrust', calves: 'calf', abs: 'crunch', fullbody: 'burpee', cardio: 'run', mobility: 'forward_fold' };

/* egzersiz için son desen (ayarlar uygulanmış) */
const _moveCache = {};
function moveFor(exId) {
  if (_moveCache[exId]) return _moveCache[exId];
  const ex = getEx(exId);
  const [key, o = {}] = EX_MOVE[exId] || [MUSCLE_MOVE[ex.muscle] || 'squat'];
  const src = MOVES[key];
  if (!src) return null;
  const mv = { ...src, key, base: { ...(src.base || {}), ...(o.base || {}) }, frames: src.frames.map((f, i) => ({ ...f, ...(o['frame' + i] || {}) })) };
  if (o.props) mv.props = o.props;
  if (o.addProps) mv.props = [...(mv.props || []), ...o.addProps];
  if (o.pin) mv.pin = o.pin;
  return (_moveCache[exId] = mv);
}

/* ---------- çalışan kaslar → iskelet parçaları ---------- */
const SEG_FOR = {
  chest: ['up'], back: ['up', 'low'], abs: ['low'], shoulders: ['shj'], biceps: ['ua'], triceps: ['ua'], forearms: ['fa'],
  quads: ['th'], hamstrings: ['th'], glutes: ['hipj'], calves: ['shin'], fullbody: ['up', 'low', 'th'], cardio: ['th', 'shin'],
};
const CARDIO_MUS = {
  run: ['quads', 'hamstrings', 'calves', 'glutes'], walk: ['quads', 'calves', 'glutes'], treadmill: ['quads', 'calves', 'glutes'], stairs: ['glutes', 'quads', 'calves'],
  bike: ['quads', 'glutes', 'calves'], ebike: ['quads', 'glutes', 'calves'], rower: ['back', 'quads', 'biceps', 'glutes'], swim: ['shoulders', 'back', 'triceps'],
  rope: ['calves', 'shoulders', 'quads'], ski: ['back', 'triceps', 'abs'], burpee: ['quads', 'chest', 'shoulders'],
};
function musclesOf(ex) {
  const mv = EX_MOVE[ex.id] ? EX_MOVE[ex.id][0] : null;
  if (ex.muscle === 'mobility') { const pr = ex.secondary.filter(m => m !== 'cardio' && m !== 'fullbody'); return { primary: pr.length ? pr : ['quads', 'calves', 'shoulders'], secondary: [] }; }
  if (ex.muscle === 'cardio') return { primary: (mv && CARDIO_MUS[mv]) || ['quads', 'calves'], secondary: [] };
  if (ex.muscle === 'fullbody') return { primary: ex.secondary.filter(m => m !== 'fullbody').length ? ex.secondary.filter(m => m !== 'fullbody') : ['quads', 'glutes', 'back', 'shoulders'], secondary: ['abs'] };
  return { primary: [ex.muscle], secondary: (ex.secondary || []).filter(m => MUSCLES[m] && m !== 'fullbody' && m !== 'cardio') };
}

/* ---------- çizim ---------- */
/* ---------- çizim: hacimli manken (anatomy skill ilkeleri: katı parçalar, 3 ton, tek vurgu, zemin gölgesi) ---------- */
const LIGHT = [-0.55, -0.83];  // ışık sol üstten
const P2 = (q) => round(q[0], 2) + ',' + round(q[1], 2);
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/* uçları yuvarlak, konik uzuv (a'da ra, b'de rb yarıçap) */
function capsulePath(a, b, ra, rb) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 0.001;
  const ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
  const sn = clamp((ra - rb) / L, -0.85, 0.85), cs = Math.sqrt(1 - sn * sn);
  const n1 = [nx * cs + ux * sn, ny * cs + uy * sn], n2 = [-nx * cs + ux * sn, -ny * cs + uy * sn];
  const p1 = vadd(a, n1, ra), p2 = vadd(b, n1, rb), p3 = vadd(b, n2, rb), p4 = vadd(a, n2, ra);
  const bigB = sn < 0 ? 1 : 0, bigA = sn > 0 ? 1 : 0;
  return `M${P2(p1)}L${P2(p2)}A${round(rb, 2)} ${round(rb, 2)} 0 ${bigB} 0 ${P2(p3)}L${P2(p4)}A${round(ra, 2)} ${round(ra, 2)} 0 ${bigA} 0 ${P2(p1)}Z`;
}
/* katı uzuv: gövde tonu + ışık tarafında parlak şerit + koyu kontur */
function solidLimb(key, a, b, ra, rb, T, op = 1) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
  let nx = -dy / L, ny = dx / L;
  if (nx * LIGHT[0] + ny * LIGHT[1] < 0) { nx = -nx; ny = -ny; }
  const sh = (r) => [nx * r * 0.38, ny * r * 0.38];
  return html`<g key=${key} opacity=${op}>
    <path d=${capsulePath(a, b, ra, rb)} fill=${T.base} stroke=${T.lo} stroke-width="1.1" stroke-linejoin="round" />
    <path d=${capsulePath(vadd(a, sh(ra)), vadd(b, sh(rb)), ra * 0.42, rb * 0.42)} fill=${T.hi} opacity=".75" />
  </g>`;
}
/* kas karnı: uzvun ön/arka yüzünde mercek; k = kasılma (0 uzun-ince … 1 kısa-kalın) */
function bellyPath(a, b, side, rA, rB, t0, t1, k, both) {
  const sq = 0.06 * k;
  const q0 = lerp2(a, b, t0 + sq), q1 = lerp2(a, b, t1 - sq), m = lerp2(q0, q1, 0.5);
  const rm = rA + (rB - rA) * ((t0 + t1) / 2);
  const out = rm * (0.6 + 0.32 * k), inn = both ? -rm * (0.5 + 0.3 * k) : rm * 0.02;
  const c1 = vadd(m, side, out * 2 - 0), c2 = vadd(m, side, inn * 2);
  const fib = [0.35, 0.7].map(f => vadd(m, side, (inn + (out - inn) * f) * 2));
  return { d: `M${P2(q0)}Q${P2(c1)} ${P2(q1)}Q${P2(c2)} ${P2(q0)}Z`, fib: fib.map(c => `M${P2(q0)}Q${P2(c)} ${P2(q1)}`) };
}
function normSide(a, b, torso) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
  return torso ? [-dy / L, dx / L] : [dy / L, -dx / L]; // ön (anterior) yüz
}
/* kas → hangi parçada, hangi yüzde, nerede */
const MUSCLE_ON = {
  quads: [['th', 1, 0.12, 0.9]], hamstrings: [['th', -1, 0.28, 0.92]], glutes: [['th', -1, -0.08, 0.34, 1.25]], calves: [['shin', -1, 0.08, 0.55, 1.1]],
  biceps: [['ua', 1, 0.18, 0.86]], triceps: [['ua', -1, 0.12, 0.88]], forearms: [['fa', 1, 0.04, 0.62]],
  chest: [['up', 1, 0.3, 0.98]], back: [['up', -1, 0.05, 0.9], ['low', -1, 0.08, 0.95, 0.7]], abs: [['low', 1, 0.06, 0.98]],
  shoulders: [['delt']],
};
function musclePaint(g, mus, level, color, front, group) {
  const out = [];
  const lvl = (w) => (0.38 + 0.62 * level) * w;
  const R = { th: [7.2, 5.2], shin: [5.2, 3.6], ua: [5, 4], fa: [4, 3], up: [7.6, 8.4], low: [7.4, 7.2] };
  const draw = (key, a, b, kind, side, t0, t1, scale, w, both) => {
    const [ra, rb] = R[kind];
    const bp = bellyPath(a, b, side, ra * (scale || 1), rb * (scale || 1), t0, t1, level, both);
    out.push(html`<g key=${key} opacity=${lvl(w)}><path d=${bp.d} fill=${color} /><path d=${bp.fib[0] + bp.fib[1]} fill="none" stroke="var(--mus-fiber)" stroke-width=".7" stroke-linecap="round" /></g>`);
  };
  for (const [m, w] of mus) {
    for (const spec of MUSCLE_ON[m] || []) {
      const [kind, dir, t0, t1, scale] = spec;
      if (front) {
        // ön görünüm: kas yüzü izleyiciye bakar → eksen üzerinde iki yana taşan mercek; arka kaslar görünmez
        if (dir < 0 && kind !== 'shin') continue;
        for (const sd of ['L', 'R']) {
          const segs = { th: ['hip' + sd, 'kn' + sd], shin: ['kn' + sd, 'an' + sd], ua: ['sh' + sd, 'el' + sd], fa: ['el' + sd, 'wr' + sd] };
          if (segs[kind]) { const [a, b] = segs[kind]; draw(m + kind + sd, g[a], g[b], kind, normSide(g[a], g[b]), t0, t1, (scale || 1) * 0.8, w, true); }
        }
        if (kind === 'up') for (const sd of ['L', 'R']) { const shp = g['sh' + sd]; const c = lerp2(g.chest, shp, 0.5); draw(m + 'pec' + sd, lerp2(g.chest, shp, 0.05), lerp2(shp, g.chest, 0.15), 'ua', normSide(g.chest, shp), 0, 1, 1.15, w, true); }
        if (kind === 'low') { draw(m + 'abs', g.pelvis, g.chest, 'low', normSide(g.pelvis, g.chest, true), 0.08, 0.95, 0.75, w, true); }
        if (kind === 'delt') for (const sd of ['L', 'R']) out.push(html`<circle key=${m + sd} cx=${g['sh' + sd][0]} cy=${g['sh' + sd][1]} r=${5.5 + 1.5 * level} fill=${color} opacity=${lvl(w)} />`);
        continue;
      }
      const SEGS = {
        near: { th: ['hip', 'kn'], shin: ['kn', 'an'], ua: ['sh', 'el'], fa: ['el', 'wr'] },
        far: { th: ['hip', 'kn2'], shin: ['kn2', 'an2'], ua: ['sh', 'el2'], fa: ['el2', 'wr2'] },
        torso: { up: ['mid', 'neck'], low: ['hip', 'mid'] },
      }[group] || {};
      if (kind === 'delt') {
        if (group === 'torso') continue;
        for (const [e, op] of group === 'far' ? [['el2', 0.5]] : [['el', 1]]) {
          const a = g.sh, b = g[e], c = lerp2(a, b, 0.13), ang = Math.atan2(b[1] - a[1], b[0] - a[0]) / D2R;
          out.push(html`<ellipse key=${m + e} cx=${c[0]} cy=${c[1]} rx=${9 + 1.2 * level} ry=${6 + 1.4 * level} transform=${`rotate(${round(ang, 1)} ${round(c[0], 2)} ${round(c[1], 2)})`} fill=${color} opacity=${lvl(w) * op} />`);
        }
        continue;
      }
      const seg = SEGS[kind];
      if (!seg || !g[seg[0]] || !g[seg[1]]) continue;
      const side = normSide(g[seg[0]], g[seg[1]], kind === 'up' || kind === 'low').map(v => v * dir);
      draw(m + kind + group, g[seg[0]], g[seg[1]], kind, side, t0, t1, scale, w * (group === 'far' ? 0.5 : 1), false);
    }
  }
  return out;
}
function renderProps(props, g, front, when) {
  const out = [];
  (props || []).forEach((pr, i) => {
    const k = 'p' + i + when;
    const at = (name) => {
      if (name === 'back') return vadd(vadd(g.sh, g.nb, 7), tdir(g.t2), -1);
      const pt = g[name] || g.wr || g.wrR;
      return pt ? [pt[0] + (pr.ox || 0), pt[1] + (pr.oy || 0)] : null;
    };
    const behind = ['plate', 'bench', 'rect', 'line', 'wall', 'wallF', 'rails', 'mat', 'bar', 'pbars', 'bike', 'ebike', 'rower', 'water', 'tread', 'door', 'sled', 'landmine', 'seat', 'pecdeck', 'lever', 'abd', 'steps', 'skierg', 'yoke'].includes(pr.k);
    if ((when === 'back') !== behind) return;
    switch (pr.k) {
      case 'plate': { const p = at(pr.at); if (!p) break; const r = pr.r || 17; out.push(html`<g key=${k}>
        <circle cx=${p[0]} cy=${p[1]} r=${r} fill="var(--prop-fill)" stroke="var(--prop-lo)" stroke-width="1.2" />
        <circle cx=${p[0]} cy=${p[1]} r=${r - 2.4} fill="none" stroke="var(--prop)" stroke-width="2.6" />
        <circle cx=${p[0]} cy=${p[1]} r=${r * 0.55} fill="none" stroke="var(--prop)" stroke-width=".8" opacity=".7" />
        <path d=${`M${P2([p[0] - r * 0.62, p[1] - r * 0.5])}A${r * 0.8} ${r * 0.8} 0 0 1 ${P2([p[0] + r * 0.15, p[1] - r * 0.78])}`} fill="none" stroke="var(--prop-hi)" stroke-width="1.6" stroke-linecap="round" />
        <circle cx=${p[0]} cy=${p[1]} r="3.4" fill="var(--prop)" stroke="var(--prop-lo)" stroke-width=".8" /><circle cx=${p[0]} cy=${p[1]} r="1.1" fill="var(--prop-lo)" /></g>`); break; }
      case 'db': { const p = at(pr.at); if (!p) break; const hex = Array.from({ length: 6 }, (_, j) => P2([p[0] + 7 * Math.cos(j * Math.PI / 3), p[1] + 7 * Math.sin(j * Math.PI / 3)])).join(' ');
        out.push(html`<g key=${k}><polygon points=${hex} fill="var(--prop-fill)" stroke="var(--prop-lo)" stroke-width="1.2" stroke-linejoin="round" /><circle cx=${p[0]} cy=${p[1]} r="3.2" fill="none" stroke="var(--prop)" stroke-width="1.2" /><circle cx=${p[0]} cy=${p[1]} r=".9" fill="var(--prop-lo)" /></g>`); break; }
      case 'dbF': { const p = at(pr.at); if (!p) break; out.push(html`<g key=${k}><rect x=${p[0] - 9} y=${p[1] - 1.8} width="18" height="3.6" rx="1.8" fill="var(--prop)" /><rect x=${p[0] - 12} y=${p[1] - 6.5} width="5.5" height="13" rx="2" fill="var(--prop-fill)" stroke="var(--prop-lo)" stroke-width="1" /><rect x=${p[0] + 6.5} y=${p[1] - 6.5} width="5.5" height="13" rx="2" fill="var(--prop-fill)" stroke="var(--prop-lo)" stroke-width="1" /></g>`); break; }
      case 'kb': { const p = at(pr.at); if (!p) break; out.push(html`<g key=${k}><path d=${`M${P2([p[0] - 4, p[1] + 2])}Q${P2([p[0], p[1] - 6])} ${P2([p[0] + 4, p[1] + 2])}`} fill="none" stroke="var(--prop-lo)" stroke-width="2.2" /><circle cx=${p[0]} cy=${p[1] + 8} r="8" fill="var(--prop-fill)" stroke="var(--prop-lo)" stroke-width="1.2" /><path d=${`M${P2([p[0] - 5, p[1] + 5])}A6 6 0 0 1 ${P2([p[0] + 1, p[1] + 2])}`} fill="none" stroke="var(--prop-hi)" stroke-width="1.4" stroke-linecap="round" /></g>`); break; }
      case 'ball': { const p = at(pr.at); if (!p) break; const r = pr.r || 10; out.push(html`<g key=${k}><circle cx=${p[0]} cy=${p[1] - 2} r=${r} fill="var(--prop-fill)" stroke="var(--prop-lo)" stroke-width="1.2" /><path d=${`M${P2([p[0] - r, p[1] - 2])}Q${P2([p[0], p[1] + r * 0.5])} ${P2([p[0] + r, p[1] - 2])}`} fill="none" stroke="var(--prop)" stroke-width=".9" /><path d=${`M${P2([p[0] - r * 0.55, p[1] - r * 0.7])}A${r * 0.7} ${r * 0.7} 0 0 1 ${P2([p[0] + r * 0.1, p[1] - r * 0.95])}`} fill="none" stroke="var(--prop-hi)" stroke-width="1.4" stroke-linecap="round" /></g>`); break; }
      case 'wheel': { const p = at(pr.at); if (!p) break; out.push(html`<g key=${k}><circle cx=${p[0]} cy=${p[1] - 1} r="7.5" fill="var(--prop-fill)" stroke="var(--prop-lo)" stroke-width="1.2" /><circle cx=${p[0]} cy=${p[1] - 1} r="2.5" fill="var(--prop)" /></g>`); break; }
      case 'pad': { const p = at(pr.at); if (!p) break; out.push(html`<circle key=${k} cx=${p[0]} cy=${p[1]} r=${pr.r || 6} fill="var(--prop)" stroke="var(--prop-lo)" stroke-width="1" />`); break; }
      case 'hbar': { const p = at(pr.at); if (!p) break; out.push(html`<line key=${k} x1=${p[0] - 12} y1=${p[1] - 2} x2=${p[0] + 12} y2=${p[1] - 2} stroke="var(--prop-lo)" stroke-width="3.5" stroke-linecap="round" />`); break; }
      case 'cable': { const p = at(pr.at); if (!p) break; out.push(html`<g key=${k}><line x1=${p[0]} y1=${p[1]} x2=${pr.to[0]} y2=${pr.to[1]} stroke="var(--prop-lo)" stroke-width="1.3" /><circle cx=${pr.to[0]} cy=${pr.to[1]} r="4.8" fill="var(--prop-fill)" stroke="var(--prop-lo)" stroke-width="1.4" /><circle cx=${pr.to[0]} cy=${pr.to[1]} r="1.2" fill="var(--prop-lo)" /><circle cx=${p[0]} cy=${p[1]} r="1.4" fill="var(--prop-lo)" /></g>`); break; }
      case 'landmine': { const p = at('wr'); if (!p) break; const e = vadd(p, [p[0] - pr.from[0], p[1] - pr.from[1]], 0.18); out.push(html`<g key=${k}><line x1=${pr.from[0]} y1=${pr.from[1]} x2=${e[0]} y2=${e[1]} stroke="var(--prop-lo)" stroke-width="4" stroke-linecap="round" /><circle cx=${pr.from[0]} cy=${pr.from[1]} r="3" fill="var(--prop)" /><circle cx=${e[0]} cy=${e[1]} r="11" fill="var(--prop-fill)" stroke="var(--prop-lo)" stroke-width="1.2" /><circle cx=${e[0]} cy=${e[1]} r="8.5" fill="none" stroke="var(--prop)" stroke-width="2" /></g>`); break; }
      case 'sled': { const p = at(pr.at); if (!p) break; out.push(html`<line key=${k} x1=${p[0] - 14} y1=${p[1] - 12} x2=${p[0] + 12} y2=${p[1] + 14} stroke="var(--prop)" stroke-width="6" stroke-linecap="round" />`); break; }
      case 'seat': { const p = at(pr.at || 'hip'); if (!p) break; out.push(html`<g key=${k}><rect x=${p[0] - 24} y=${p[1] + 7} width="46" height="7" rx="3" fill="var(--prop)" stroke="var(--prop-lo)" stroke-width="1" /><rect x=${p[0] - 23} y=${p[1] + 7.5} width="44" height="2" rx="1" fill="var(--prop-hi)" opacity=".6" /></g>`); break; }
      case 'bench': if (front && pr.dz) { const x = pr.x || 120; out.push(html`<g key=${k}><line x1=${x} y1=${pr.y + 8} x2=${x} y2=${FLOOR - 1} stroke="var(--prop)" stroke-width="5" /><line x1=${x - 13} y1=${FLOOR - 1} x2=${x + 13} y2=${FLOOR - 1} stroke="var(--prop-lo)" stroke-width="2.4" stroke-linecap="round" /><rect x=${x - 13} y=${pr.y} width="26" height="7" rx="3" fill="var(--prop)" stroke="var(--prop-lo)" stroke-width="1" /></g>`); break; }
        out.push(html`<g key=${k}>
        ${[pr.x + 14, pr.x + pr.w - 14].map((x, j) => html`<g key=${j}><line x1=${x} y1=${pr.y + 7} x2=${x} y2=${FLOOR - 1} stroke="var(--prop)" stroke-width="5" /><line x1=${x - 7} y1=${FLOOR - 1} x2=${x + 7} y2=${FLOOR - 1} stroke="var(--prop-lo)" stroke-width="2.4" stroke-linecap="round" /></g>`)}
        <rect x=${pr.x} y=${pr.y} width=${pr.w} height="8" rx="3.5" fill="var(--prop)" stroke="var(--prop-lo)" stroke-width="1" />
        <rect x=${pr.x + 1.5} y=${pr.y + 0.8} width=${pr.w - 3} height="2.4" rx="1.2" fill="var(--prop-hi)" opacity=".55" /></g>`); break;
      case 'rect': out.push(html`<g key=${k}><rect x=${pr.x} y=${pr.y} width=${pr.w} height=${pr.h} rx="3" fill="var(--prop)" stroke="var(--prop-lo)" stroke-width="1" /><rect x=${pr.x + 1.5} y=${pr.y + 0.8} width=${pr.w - 3} height=${Math.min(2.4, pr.h / 3)} rx="1" fill="var(--prop-hi)" opacity=".5" /></g>`); break;
      case 'line': out.push(html`<line key=${k} x1=${pr.p1[0]} y1=${pr.p1[1]} x2=${pr.p2[0]} y2=${pr.p2[1]} stroke="var(--prop)" stroke-width=${pr.w || 6} stroke-linecap="round" />`); break;
      case 'wall': out.push(html`<g key=${k}><rect x=${pr.x - 6} y="10" width="6" height=${FLOOR - 10} fill="var(--prop)" opacity=".7" /><line x1=${pr.x} y1="10" x2=${pr.x} y2=${FLOOR} stroke="var(--prop-lo)" stroke-width="1" /></g>`); break;
      case 'door': out.push(html`<g key=${k}><rect x=${pr.x - 7} y="16" width="7" height=${FLOOR - 16} fill="var(--prop)" opacity=".75" /><rect x=${pr.x - 7} y="16" width="60" height="5" fill="var(--prop)" opacity=".5" /></g>`); break;
      case 'wallF': out.push(html`<rect key=${k} x="70" y="10" width="100" height=${FLOOR - 10} rx="4" fill="var(--prop-fill)" />`); break;
      case 'rails': out.push(html`<g key=${k}><line x1=${pr.x1} y1="10" x2=${pr.x1} y2=${FLOOR} stroke="var(--prop)" stroke-width="3" opacity=".6" /><line x1=${pr.x2} y1="10" x2=${pr.x2} y2=${FLOOR} stroke="var(--prop)" stroke-width="3" opacity=".6" /></g>`); break;
      case 'mat': out.push(html`<rect key=${k} x="24" y=${FLOOR - 3} width="192" height="4" rx="2" fill="var(--accent)" opacity=".35" />`); break;
      case 'bar': out.push(html`<g key=${k}><line x1=${pr.x - 60} y1=${pr.y} x2=${pr.x + 60} y2=${pr.y} stroke="var(--prop)" stroke-width="2" opacity=".5" /><circle cx=${pr.x} cy=${pr.y} r="3.5" fill="var(--prop)" stroke="var(--prop-lo)" stroke-width="1" /></g>`); break;
      case 'pbars': out.push(html`<g key=${k}><line x1=${pr.x1 + 8} y1=${pr.y} x2=${pr.x1 + 8} y2=${FLOOR} stroke="var(--prop)" stroke-width="4" /><line x1=${pr.x2 - 8} y1=${pr.y} x2=${pr.x2 - 8} y2=${FLOOR} stroke="var(--prop)" stroke-width="4" /><line x1=${pr.x1} y1=${pr.y} x2=${pr.x2} y2=${pr.y} stroke="var(--prop-lo)" stroke-width="5" stroke-linecap="round" /></g>`); break;
      case 'tread': out.push(html`<g key=${k}><rect x="40" y=${FLOOR - 4} width="170" height="8" rx="4" fill="var(--prop)" stroke="var(--prop-lo)" stroke-width="1" /><circle cx="46" cy=${FLOOR} r="2" fill="var(--prop-lo)" /><circle cx="204" cy=${FLOOR} r="2" fill="var(--prop-lo)" /></g>`); break;
      case 'water': out.push(html`<path key=${k} d="M0,92 q15,-6 30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0" fill="none" stroke="var(--carbs)" stroke-width="2" opacity=".6" />`); break;
      case 'rower': out.push(html`<g key=${k}><line x1="50" y1="176" x2="214" y2="176" stroke="var(--prop)" stroke-width="5" stroke-linecap="round" /><line x1="186" y1="146" x2="190" y2="176" stroke="var(--prop)" stroke-width="5" /><circle cx="214" cy="150" r="14" fill="var(--prop-fill)" stroke="var(--prop-lo)" stroke-width="2" /><circle cx="214" cy="150" r="4" fill="var(--prop)" /><rect x=${g.hip[0] - 14} y=${g.hip[1] + 6} width="28" height="6" rx="3" fill="var(--prop)" /></g>`); break;
      case 'bike': out.push(html`<g key=${k} fill="none" stroke="var(--prop)" stroke-width="3"><circle cx="76" cy="160" r="23" /><circle cx="194" cy="160" r="23" /><circle cx="76" cy="160" r="3" fill="var(--prop)" /><circle cx="194" cy="160" r="3" fill="var(--prop)" /><circle cx="136" cy="160" r="16" stroke-width="2" opacity=".6" /><path d="M76,160 L136,160 L110,122 L76,160 M136,160 L172,104 L194,160 M110,122 L172,110" /><line x1="98" y1="120" x2="122" y2="120" stroke-width="5" stroke-linecap="round" /><line x1="166" y1="98" x2="178" y2="94" stroke-width="5" stroke-linecap="round" /></g>`); break;
      case 'ebike': out.push(html`<g key=${k} fill="none" stroke="var(--prop)" stroke-width="3"><circle cx="186" cy="156" r="18" /><path d="M136,160 L110,122 M136,160 L172,100 M110,122 L172,110 M80,182 L196,182 M100,182 L136,160 L186,156" /><line x1="98" y1="120" x2="122" y2="120" stroke-width="5" stroke-linecap="round" /><circle cx="136" cy="160" r="16" stroke-width="2" opacity=".6" /></g>`); break;
      case 'pecdeck': { if (!front) break; const sy = (g.shL[1] + g.shR[1]) / 2, py = g.pelvis[1], cx = g.pelvis[0], top = sy - 34;
        out.push(html`<g key=${k} stroke-linecap="round"><rect x=${cx - 14} y=${pr.rev ? sy - 2 : sy - 7} width="28" height=${pr.rev ? 32 : py - sy} rx="4" fill="var(--prop)" opacity=".8" /><rect x=${cx - 16} y=${py + 5} width="32" height="6" rx="3" fill="var(--prop)" stroke="var(--prop-lo)" stroke-width="1" />
          <line x1=${g.shL[0]} y1=${top} x2=${g.shR[0]} y2=${top} stroke="var(--prop-lo)" stroke-width="4" />
          ${['L', 'R'].map((S) => html`<g key=${S}><line x1=${g['wr' + S][0]} y1=${top} x2=${g['wr' + S][0]} y2=${g['wr' + S][1]} stroke="var(--prop-lo)" stroke-width="2.4" />${pr.rev ? null : html`<line x1=${g['el' + S][0]} y1=${g['el' + S][1]} x2=${g['wr' + S][0]} y2=${g['wr' + S][1]} stroke="var(--prop)" stroke-width="7" />`}</g>`)}</g>`); break; }
      case 'lever': { if (front || !pr.piv || !g.wr) break; const [px, py] = pr.piv, cx = pr.col != null ? pr.col : px - 40;
        out.push(html`<g key=${k} stroke-linecap="round"><line x1=${cx} y1=${FLOOR} x2=${cx} y2=${py - 3} stroke="var(--prop)" stroke-width="5" /><line x1=${cx} y1=${py - 3} x2=${px} y2=${py - 3} stroke="var(--prop)" stroke-width="4" />
          <line x1=${px} y1=${py} x2=${g.wr[0]} y2=${g.wr[1]} stroke="var(--prop-lo)" stroke-width="3.2" /><circle cx=${px} cy=${py} r="3.4" fill="var(--prop-fill)" stroke="var(--prop-lo)" stroke-width="1.2" /><circle cx=${g.wr[0]} cy=${g.wr[1]} r="2.6" fill="var(--prop-lo)" /></g>`); break; }
      case 'abd': { if (!front) break; const sy = (g.shL[1] + g.shR[1]) / 2, cx = g.pelvis[0];
        out.push(html`<g key=${k} stroke-linecap="round"><rect x=${cx - 15} y=${sy - 4} width="30" height=${g.pelvis[1] - sy} rx="4" fill="var(--prop)" opacity=".8" />
          ${['L', 'R'].map((S) => { const o = (S === 'R' ? 1 : -1) * (pr.inner ? -8 : 8); return html`<g key=${S}><rect x=${g['kn' + S][0] + o - 2.5} y=${g['kn' + S][1] - 5} width="5" height="10" rx="2" fill="var(--prop)" stroke="var(--prop-lo)" stroke-width="1" /><line x1=${g['an' + S][0] - 6} y1=${g['an' + S][1] + 6} x2=${g['an' + S][0] + 6} y2=${g['an' + S][1] + 6} stroke="var(--prop-lo)" stroke-width="2.6" /></g>`; })}</g>`); break; }
      case 'steps': { if (front || !g.an) break; const rise = pr.rise || 21, run = pr.run || 26, x0 = pr.x != null ? pr.x : 120, off = (q) => Math.abs(q[1] - (FLOOR - 3.5 - (q[0] - x0) * rise / run));
        const a = off(g.an) <= off(g.an2) ? g.an : g.an2;
        const pts = []; for (let i = -1; i < 5; i++) { const x = a[0] - 8 + i * run, y = a[1] + 3.5 - i * rise; if (y > FLOOR + 1 || y < FLOOR - 4.2 * rise) continue; pts.push(`M${round(x, 1)},${round(Math.min(FLOOR, y + rise), 1)}V${round(y, 1)}h${run}`); }
        out.push(html`<path key=${k} d=${pts.join('')} fill="none" stroke="var(--prop)" stroke-width="2.6" />`); break; }
      case 'skierg': { if (front) break; const x = pr.x != null ? pr.x : 142, y = pr.y != null ? pr.y : 8;
        out.push(html`<g key=${k}><rect x=${x - 4} y=${y + 30} width="8" height=${FLOOR - y - 30} fill="var(--prop)" /><rect x=${x - 9} y=${y} width="20" height="30" rx="3" fill="var(--prop)" stroke="var(--prop-lo)" stroke-width="1" />
          ${[g.hd, g.hd2].filter(Boolean).map((h, j) => html`<line key=${j} x1=${x - 9} y1=${y + 29} x2=${h[0]} y2=${h[1]} stroke="var(--prop-lo)" stroke-width="1.2" />`)}</g>`); break; }
      case 'yoke': { if (front || !g.sh) break; const x = pr.x != null ? pr.x : 98, py = g.sh[1] - 6;
        out.push(html`<g key=${k} stroke-linecap="round"><line x1=${x} y1=${FLOOR} x2=${x} y2="30" stroke="var(--prop)" stroke-width="3" /><line x1=${x} y1=${py - 3} x2=${g.sh[0] - 6} y2=${py - 3} stroke="var(--prop-lo)" stroke-width="3" /><rect x=${g.sh[0] - 7.5} y=${py - 2.5} width="15" height="5" rx="2.5" fill="var(--prop)" stroke="var(--prop-lo)" stroke-width="1" /></g>`); break; }
      case 'rope': {
        const w1 = g.hd, w2 = g.hd2; if (!w1) break;
        const c = [(g.hip[0] + g.sh[0]) / 2, (g.hip[1] + g.an[1]) / 2 - 10];
        const a = (g.rp || 0) * D2R, R = 92;
        const p = [c[0] + R * Math.sin(a), c[1] + R * Math.cos(a)];
        out.push(html`<path key=${k} d=${`M${w1[0]},${w1[1]} Q${p[0] + 24 * Math.cos(a)},${p[1] - 24 * Math.sin(a)} ${p[0]},${p[1]} Q${p[0] - 24 * Math.cos(a)},${p[1] + 24 * Math.sin(a)} ${w2[0]},${w2[1]}`} fill="none" stroke="var(--prop-lo)" stroke-width="1.6" />`);
        break;
      }
    }
  });
  return out;
}
const TONES = {
  near: { base: 'var(--fig)', hi: 'var(--fig-hi)', lo: 'var(--fig-lo)' },
  far: { base: 'var(--fig-far)', hi: 'var(--fig-far-hi)', lo: 'var(--fig-far-lo)' },
  ghost: { base: 'var(--good-soft)', hi: 'var(--good-soft)', lo: 'var(--good)' },
};
/* hi: { p: [kas], s: [kas], e: kasılma 0..1 } */
function FigureSVG({ g, hi, color, ghost, props }) {
  const N = ghost ? TONES.ghost : TONES.near, F = ghost ? TONES.ghost : TONES.far;
  const mc = color || 'var(--accent)';
  const mus = ghost ? [] : [...hi.p.map(m => [m, 1]), ...hi.s.filter(m => !hi.p.includes(m)).map(m => [m, 0.5])];
  const lvl = hi.e ?? 0.6;
  const parts = [];
  if (g.view === 'front') {
    const body = [];
    for (const sd of ['L', 'R']) {
      body.push(solidLimb('th' + sd, g['hip' + sd], g['kn' + sd], 7.4, 5.2, N), solidLimb('sh' + sd, g['kn' + sd], g['an' + sd], 5, 3.4, N));
      body.push(html`<path key=${'ft' + sd} d=${capsulePath(g['an' + sd], g['toe' + sd], 3.6, 3)} fill=${N.base} stroke=${N.lo} stroke-width="1.1" />`);
    }
    const shL = g.shL, shR = g.shR;
    const torso = `M${P2(vadd(g.hipL, [-2, 2]))}L${P2(vadd(shL, [-3, 1]))}Q${P2(lerp2(shL, shR, 0.5))} ${P2(vadd(shR, [3, 1]))}L${P2(vadd(g.hipR, [2, 2]))}Q${P2(vadd(g.pelvis, [0, 6]))} ${P2(vadd(g.hipL, [-2, 2]))}Z`;
    body.push(html`<path key="torso" d=${torso} fill=${N.base} stroke=${N.lo} stroke-width="1.1" stroke-linejoin="round" />`);
    body.push(html`<path key="torsoHi" d=${capsulePath(lerp2(g.pelvis, shL, 0.35), lerp2(g.chest, shL, 0.55), 3, 4)} fill=${N.hi} opacity=".55" />`);
    body.push(solidLimb('neck', g.neck, lerp2(g.neck, g.head, 0.6), 3.4, 3, N));
    for (const sd of ['L', 'R']) body.push(solidLimb('ua' + sd, g['sh' + sd], g['el' + sd], 5, 4, N), solidLimb('fa' + sd, g['el' + sd], g['wr' + sd], 4, 3, N), html`<circle key=${'hd' + sd} cx=${g['wr' + sd][0]} cy=${g['wr' + sd][1]} r="3.4" fill=${N.base} stroke=${N.lo} stroke-width="1" />`);
    body.push(html`<g key="head"><circle cx=${g.head[0]} cy=${g.head[1]} r=${FIG.HEAD} fill=${N.base} stroke=${N.lo} stroke-width="1.1" /><circle cx=${g.head[0] - 2.6} cy=${g.head[1] - 3} r=${FIG.HEAD * 0.45} fill=${N.hi} opacity=".7" /></g>`);
    parts.push(...body, ...musclePaint(g, mus, lvl, mc, true, 'front'));
  } else {
    const ftA = (heel, toe) => capsulePath(heel, toe, 3.4, 2.6);
    // uzak uzuvlar
    parts.push(solidLimb('th2', g.hip, g.kn2, 7.4, 5.2, F), solidLimb('sh2', g.kn2, g.an2, 5, 3.4, F));
    parts.push(html`<path key="ft2" d=${ftA(g.heel2, g.toe2)} fill=${F.base} stroke=${F.lo} stroke-width="1.1" />`);
    parts.push(solidLimb('ua2', g.sh, g.el2, 5, 4, F), solidLimb('fa2', g.el2, g.wr2, 4, 3, F), solidLimb('hd2', g.wr2, g.hd2, 3, 2.6, F));
    parts.push(...musclePaint(g, mus, lvl, mc, false, 'far'));
    // gövde, boyun, baş
    parts.push(solidLimb('low', g.hip, g.mid, 8.4, 7.4, N), solidLimb('up', g.mid, g.neck, 7.6, 8.8, N));
    parts.push(solidLimb('neck', g.neck, lerp2(g.neck, g.head, 0.55), 3.6, 3.2, N));
    const fwd = [-g.nb[0], -g.nb[1]];
    const hd = (a) => [Math.cos(a), Math.sin(a)];
    const nbA = Math.atan2(g.nb[1], g.nb[0]);
    parts.push(html`<g key="head"><circle cx=${g.head[0]} cy=${g.head[1]} r=${FIG.HEAD} fill=${N.base} stroke=${N.lo} stroke-width="1.1" />
      <path d=${`M${P2(vadd(g.head, hd(nbA - 1.15), FIG.HEAD - 1.2))}A${FIG.HEAD - 1.2} ${FIG.HEAD - 1.2} 0 0 1 ${P2(vadd(g.head, hd(nbA + 1.15), FIG.HEAD - 1.2))}`} fill="none" stroke=${N.lo} stroke-width="2.4" stroke-linecap="round" opacity=".5" />
      <circle cx=${g.head[0] - 2.4} cy=${g.head[1] - 3} r=${FIG.HEAD * 0.4} fill=${N.hi} opacity=".7" />
      <circle cx=${round(g.head[0] + fwd[0] * (FIG.HEAD - 0.6), 2)} cy=${round(g.head[1] + fwd[1] * (FIG.HEAD - 0.6), 2)} r="1.9" fill=${N.base} stroke=${N.lo} stroke-width=".9" /></g>`);
    parts.push(...musclePaint(g, mus, lvl, mc, false, 'torso'));
    // yakın uzuvlar
    parts.push(solidLimb('th', g.hip, g.kn, 7.4, 5.2, N), solidLimb('sh', g.kn, g.an, 5, 3.4, N));
    parts.push(html`<path key="ft" d=${ftA(g.heel, g.toe)} fill=${N.base} stroke=${N.lo} stroke-width="1.1" />`);
    parts.push(...musclePaint(g, mus.filter(([m]) => !['biceps', 'triceps', 'forearms', 'shoulders'].includes(m)), lvl, mc, false, 'near'));
    parts.push(solidLimb('ua', g.sh, g.el, 5, 4, N), solidLimb('fa', g.el, g.wr, 4, 3, N), solidLimb('hd', g.wr, g.hd, 3, 2.6, N));
    parts.push(...musclePaint(g, mus.filter(([m]) => ['biceps', 'triceps', 'forearms', 'shoulders'].includes(m)), lvl, mc, false, 'near'));
  }
  // zemin gölgesi (hacim)
  const feet = g.view === 'front' ? [g.anL, g.anR, g.pelvis] : [g.an, g.an2, g.hip];
  const xs = feet.filter(Boolean).map(q => q[0]);
  const hx = (Math.min(...xs) + Math.max(...xs)) / 2, hw = Math.max(18, (Math.max(...xs) - Math.min(...xs)) / 2 + 14);
  const lift = Math.max(0, FLOOR - Math.max(...feet.filter(Boolean).map(q => q[1])) - 6);
  return html`<g opacity=${ghost ? 0.35 : 1}>
    ${!ghost ? html`<ellipse cx=${hx} cy=${FLOOR + 0.5} rx=${hw} ry=${3.2} fill="var(--fig-lo)" opacity=${clamp(0.22 - lift / 300, 0.06, 0.22)} />` : null}
    ${!ghost ? renderProps(props, g, g.view === 'front', 'back') : null}${parts}${!ghost ? renderProps(props, g, g.view === 'front', 'front') : null}
  </g>`;
}

/* animasyon saati: görünürken ve sekme açıkken çalışır */
function useAnimClock(playing, speed, ref) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!playing) return;
    let raf = 0, last = performance.now(), visible = true, acc = t;
    const io = ref.current && 'IntersectionObserver' in window ? new IntersectionObserver(([en]) => { visible = en.isIntersecting; }) : null;
    io && io.observe(ref.current);
    const tick = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (visible && !document.hidden) { acc += dt * speed; setT(acc); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); io && io.disconnect(); };
  }, [playing, speed]);
  return [t, setT];
}
/* tüm karelerin sınır kutusu: küçük pozlar (dört ayak, yatış) sahneyi doldursun */
function moveBox(mv, sets) {
  const solve = solvePhys;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const add = (q, r = 0) => { x0 = Math.min(x0, q[0] - r); y0 = Math.min(y0, q[1] - r); x1 = Math.max(x1, q[0] + r); y1 = Math.max(y1, q[1] + r); };
  for (const fr of sets) for (const p of fr) {
    const g = solve(p, mv);
    for (const [k, v] of Object.entries(g)) if (k !== 'nb' && Array.isArray(v) && v.length === 2 && typeof v[0] === 'number') add(v, k === 'head' ? FIG.HEAD + 2 : 8);
  }
  for (const pr of mv.props || []) { if (pr.to) add(pr.to, 6); if (pr.from) add(pr.from, 4); if (pr.k === 'plate') { /* plaka yarıçapı */ } }
  const pad = 14;
  x0 -= pad; x1 += pad; y0 -= pad; y1 = Math.max(y1, FLOOR) + 8;
  let w = x1 - x0, h = y1 - y0;
  const minW = 150;
  if (w < minW) { x0 -= (minW - w) / 2; w = minW; }
  if (w / h < 1.2) { const nw = h * 1.2; x0 -= (nw - w) / 2; w = nw; } else { const nh = w / 1.2; y0 -= nh - h; h = nh; }
  return [x0, y0, w, h];
}
const REDUCED_MOTION = (() => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })();

/* canlı gösterge: modelden gelen eklem açısı (anatomy: "her sayı hareketi süren modelden gelir") */
const JOINTS = {
  knee: ['Diz', 'hip', 'kn', 'an'], hip: ['Kalça', 'neck', 'hip', 'kn'], elbow: ['Dirsek', 'sh', 'el', 'wr'], shoulder: ['Omuz', 'hip', 'sh', 'el'],
  ankle: ['Bilek', 'kn', 'an', 'toe'], shoulderF: ['Omuz', 'hipR', 'shR', 'elR'], hipF: ['Kalça', 'pelvis', 'hipR', 'knR'],
};
const JOINT_BY_MOVE = {
  bench: 'elbow', incline: 'elbow', decline: 'elbow', chest_press: 'elbow', pushup: 'elbow', dip: 'elbow', bench_dip: 'elbow', pullup: 'elbow', pulldown: 'elbow',
  row: 'elbow', db_row: 'elbow', cable_row: 'elbow', machine_row: 'elbow', inverted_row: 'elbow', face_pull: 'elbow', upright_row: 'shoulder', ohp: 'elbow', seated_press: 'elbow',
  landmine: 'elbow', straight_pulldown: 'shoulder', front_raise: 'shoulder', lateral: 'shoulderF', jacks: 'shoulderF', wall_angel: 'shoulderF',
  curl: 'elbow', incline_curl: 'elbow', preacher: 'elbow', conc_curl: 'elbow', pushdown: 'elbow', kickback: 'elbow', skull: 'elbow', oh_ext: 'elbow',
  squat: 'knee', front_squat: 'knee', goblet: 'knee', squat_bw: 'knee', wall_sit: 'knee', leg_press: 'knee', leg_ext: 'knee', leg_curl: 'knee', seated_leg_curl: 'knee',
  nordic: 'knee', lunge: 'knee', bulgarian: 'knee', step_up: 'knee', calf: 'ankle', seated_calf: 'ankle', hipthrust: 'hip', bridge: 'hip', hinge: 'hip', rdl: 'hip',
  good_morning: 'hip', kb_swing: 'hip', back_ext: 'hip', crunch: 'hip', cable_crunch: 'hip', leg_raise: 'hip', hang_raise: 'hip', ab_wheel: 'shoulder', thruster: 'knee',
  clean: 'hip', clean_press: 'hip', snatch: 'hip', wall_ball: 'knee', box_jump: 'knee', forward_fold: 'hip', leg_swings: 'hip', abduction: null,
};
function jointAngle(g, key) {
  const j = JOINTS[key]; if (!j) return null;
  const [, a, b, c] = j; if (!g[a] || !g[b] || !g[c]) return null;
  const v1 = [g[a][0] - g[b][0], g[a][1] - g[b][1]], v2 = [g[c][0] - g[b][0], g[c][1] - g[b][1]];
  const cos = (v1[0] * v2[0] + v1[1] * v2[1]) / ((Math.hypot(...v1) * Math.hypot(...v2)) || 1);
  return Math.round(Math.acos(clamp(cos, -1, 1)) / D2R);
}
/* hareketin kası nasıl çalıştırdığı: kasılma (kısalarak), eksantrik (uzayarak), izometrik, esneme */
const STATIC_MOVES = new Set(['plank', 'side_plank', 'wall_sit', 'carry', 'dead_bug', 'pallof']);
/* bir kareye varış hareketi kasılma mı (konsantrik), uzama mı (eksantrik)? Etiketin fiilinden ya da karedeki con alanından */
const CON_RE = /^(Kalk|İt|Çek|Kaldır|Kıvrıl|Bük|Kapat|Patla|Zıpla|Çık|Geri dön|Aç|Kaldır|Sağa dön|Sola dön|Dizi göğse|Öne sal|Değiştir)(?=[:\s,]|$)/;
const ECC_RE = /^(İn|İndir|Bırak|Geri getir|Geri sal|Gevşe|Öne in|Eğil|Uzan|Geri in)(?=[:\s,]|$)/;
const FLY_KEYS = new Set(['fly', 'cable_fly', 'pec_deck']);
function arrivalPhase(mv, i) {
  const fr = mv.frames[i] || {};
  if (fr.con != null) return fr.con ? 'con' : 'ecc';
  const lab = fr.lab || '';
  if (FLY_KEYS.has(mv.key) && /^Aç/.test(lab)) return 'ecc';
  if (CON_RE.test(lab)) return 'con';
  if (ECC_RE.test(lab)) return 'ecc';
  return null;
}
function workPhase(ex, mv, cur) {
  const m = MUSCLES[musclesOf(ex).primary[0]] || 'Kas';
  if (ex.muscle === 'cardio') return { k: 'on', t: m + ' ritimle sürekli çalışıyor' };
  if (STATIC_MOVES.has(mv.key)) return { k: 'on', t: m + ' boyu değişmeden gerilimde (izometrik)' };
  if (cur.hold) return { k: 'hold', t: ex.muscle === 'mobility' ? 'Pozisyonda kal, nefes al-ver' : m + ' gerilimde, kısa bekle' };
  const ph = arrivalPhase(mv, cur.i);
  if (ex.muscle === 'mobility') return ph === 'ecc' ? { k: 'off', t: 'Gevşe, kontrollü dön' } : { k: 'on', t: m + ' esneyerek çalışıyor' };
  if (ph === 'con') return { k: 'on', t: m + ' kasılıyor: kısalarak kuvvet üretir' };
  if (ph === 'ecc') return { k: 'off', t: m + ' uzayarak frenliyor: kontrollü in' };
  return { k: 'on', t: m + ' çalışıyor' };
}

function MoveDemo({ exId, compact }) {
  const ex = getEx(exId);
  const mus = useMemo(() => musclesOf(ex), [exId]);
  // gerçek hareket videosu (iPhone uygulamasında; claude.ai görünümünde dış görsel yüklenemez)
  const media = !compact && !HAS_CLAUDE && typeof EX_MEDIA !== 'undefined' && EX_MEDIA[exId] ? EX_MEDIA_BASE + EX_MEDIA[exId] : null;
  const [view, setView] = useState(media ? 'video' : 'anim');
  const [mediaErr, setMediaErr] = useState(false);
  const [use3d, setUse3d] = useState(() => !compact && typeof Anim3D !== 'undefined' && Anim3D.ok && settings().anim3d !== false);
  const mapEl = useMemo(() => html`<${BodyMap} primary=${mus.primary} secondary=${mus.secondary} sides=${BACK_FIRST.has(mus.primary[0]) ? 'back' : 'front'} label=${false} />`, [exId]);
  const hasVideo = !!media && !mediaErr;
  const showVideo = view === 'video' && hasVideo;
  const mv = moveFor(exId);
  const tabs = hasVideo ? html`<${Segmented} small value=${showVideo ? 'video' : 'anim'} onChange=${setView} options=${[{ k: 'video', l: 'Gerçek hareket' }, { k: 'anim', l: use3d ? '3D kas animasyonu' : 'Kas animasyonu' }]} />` : null;
  if (showVideo) return html`<div className="move">
    ${tabs}
    <div className="move-stage video">
      <img className="move-gif" src=${media} alt=${ex.name + ' hareket videosu'} width="180" height="180" decoding="async" onError=${() => setMediaErr(true)} />
      <span className="move-badge"><${Icon} n="play" s=${12} /> Gerçek hareket</span>
      <span className="stage-map pulse" aria-hidden="true">${mapEl}</span>
    </div>
    <div className="move-credit">Video: ${EX_MEDIA_CREDIT}</div>
    <div className="move-work k-on"><span className="mw-dot"></span>Çalışan bölge: ${mus.primary.map(k => MUSCLES[k]).join(', ')}${mus.secondary.length ? ' · yardımcı: ' + mus.secondary.map(k => MUSCLES[k]).join(', ') : ''}</div>
    <button className="btn ghost sm block" onClick=${() => setView('anim')}><${Icon} n="spark" s=${15} /> ${use3d ? '3D kas animasyonu' : 'Kas animasyonu'}${mv && mv.bad ? ' ve sık hata' : ''}</button>
  </div>`;
  if (use3d && mv) return html`<${MoveDemo3D} key=${exId} exId=${exId} tabs=${tabs} mapEl=${mapEl} onFail=${() => setUse3d(false)} />`;
  return html`<${MoveDemo2D} exId=${exId} compact=${compact} tabs=${tabs} />`;
}

/* 3D sahne: three.js motoru (anim3d.js); gösterge metinleri her karede ref'lerle güncellenir (React yeniden çizmez) */
function MoveDemo3D({ exId, tabs, mapEl, onFail }) {
  const ex = getEx(exId);
  const mv = useMemo(() => moveFor(exId), [exId]);
  const goodF = useMemo(() => resolveFrames(mv, null), [mv]);
  const badF = useMemo(() => mv.bad ? resolveFrames(mv, mv.bad) : null, [mv]);
  const mus = useMemo(() => musclesOf(ex), [exId]);
  const [mode, setMode] = useState('good');
  const [playing, setPlaying] = useState(!REDUCED_MOTION);
  const [slow, setSlow] = useState(false);
  const [vname, setVname] = useState('Çapraz');
  const host = useRef(null), eng = useRef(null);
  const rRep = useRef(null), rAng = useRef(null), rLab = useRef(null), rWork = useRef(null), rWorkT = useRef(null), rMap = useRef(null);
  const jk = mv.joint !== undefined ? mv.joint : JOINT_BY_MOVE[mv.key];
  const modeRef = useRef(mode); modeRef.current = mode;
  useEffect(() => {
    const e = Anim3D.create(host.current, {
      mv, goodF, badF, mus,
      onTap: () => setPlaying(p => !p),
      onLost: () => onFail && onFail(),
      onFrame: ({ cur, g2, rep, isBad }) => {
        if (rRep.current) rRep.current.textContent = rep;
        if (rAng.current && jk) { const a = jointAngle(g2, jk); rAng.current.textContent = a != null ? a + '°' : '–'; }
        if (rLab.current) rLab.current.textContent = isBad ? mv.bad.txt : ((mv.frames[cur.i] && mv.frames[cur.i].lab) || ' ');
        if (rWork.current && !isBad) { const ph = workPhase(ex, mv, cur); rWork.current.className = 'move-work k-' + ph.k; rWorkT.current.textContent = ph.t; }
        if (rMap.current) rMap.current.style.setProperty('--lvl', String(round(0.3 + 0.7 * (cur.p.e ?? 0.6), 2)));
      },
    });
    if (!e) { onFail && onFail(); return; }
    eng.current = e;
    if (window.__m3dHook) window.__m3dHook(exId, e);
    return () => { e.dispose(); eng.current = null; };
  }, [exId]);
  useEffect(() => { eng.current && eng.current.setPlaying(playing); }, [playing]);
  useEffect(() => { eng.current && eng.current.setSpeed(slow ? 0.45 : 1); }, [slow]);
  useEffect(() => { eng.current && eng.current.setMode(mode); }, [mode]);
  const isBad = mode === 'bad' && badF;
  return html`<div className=${'move' + (isBad ? ' is-bad' : '')}>
    ${tabs || null}
    <div className="move-stage m3d">
      <div className="m3d-host" ref=${host} role="img" aria-label=${ex.name + ' 3D hareket animasyonu. Sürükleyerek döndür, dokunarak durdur.'}></div>
      <span className=${'move-badge' + (isBad ? ' bad' : '')}>${isBad ? html`<${Icon} n="x" s=${13} w=${2.6} /> Hatalı` : html`<${Icon} n="check" s=${13} w=${2.6} /> Doğru form`}</span>
      <span className="stage-map" ref=${rMap} aria-hidden="true">${mapEl}</span>
      <div className="move-readout" aria-hidden="true">
        <span>${playing ? html`Tekrar <b ref=${rRep}>1</b>` : html`Durdu · <b>dokun</b>`}</span>
        <span className="m3d-hint">↔ sürükle: döndür</span>
        ${jk ? html`<span>${JOINTS[jk][0]} <b ref=${rAng}>–</b></span>` : html`<span></span>`}
      </div>
    </div>
    <div className="move-phase" aria-live="polite" ref=${rLab}>${isBad ? mv.bad.txt : ' '}</div>
    ${!isBad ? html`<div className="move-work k-on" ref=${rWork}><span className="mw-dot"></span><span ref=${rWorkT}></span></div>` : null}
    <div className="move-ctl">
      <button className="icon-btn sm" aria-label=${playing ? 'Duraklat' : 'Oynat'} onClick=${() => setPlaying(!playing)}><${Icon} n=${playing ? 'pause' : 'play'} s=${18} /></button>
      <button className=${'chip sm' + (slow ? ' on' : '')} aria-pressed=${slow} onClick=${() => setSlow(!slow)}>Yavaş</button>
      <button className="chip sm" aria-label="Kamera açısını değiştir" onClick=${() => eng.current && setVname(eng.current.nextView())}><${Icon} n="repeat" s=${14} /> ${vname}</button>
      ${badF ? html`<div className="grow"></div><${Segmented} small value=${mode} onChange=${setMode} options=${[{ k: 'good', l: 'Doğru' }, { k: 'bad', l: 'Sık hata' }]} />` : null}
    </div>
  </div>`;
}

function MoveDemo2D({ exId, compact, tabs }) {
  const ex = getEx(exId);
  const mv = useMemo(() => moveFor(exId), [exId]);
  const [mode, setMode] = useState('good');
  const [playing, setPlaying] = useState(!REDUCED_MOTION);
  const [slow, setSlow] = useState(false);
  const stageRef = useRef(null);
  const [t] = useAnimClock(playing, slow ? 0.45 : 1, stageRef);
  const goodF = useMemo(() => mv ? resolveFrames(mv, null) : [], [mv]);
  const badF = useMemo(() => mv && mv.bad ? resolveFrames(mv, mv.bad) : null, [mv]);
  const tl = useMemo(() => mv ? timeline(mv) : null, [mv]);
  const box = useMemo(() => mv ? moveBox(mv, badF ? [goodF, badF] : [goodF]) : [0, 0, 240, 200], [mv]);
  const mus = useMemo(() => musclesOf(ex), [exId]);
  const mapEl = useMemo(() => html`<${BodyMap} primary=${mus.primary} secondary=${mus.secondary} sides=${BACK_FIRST.has(mus.primary[0]) ? 'back' : 'front'} label=${false} />`, [exId]);
  if (!mv) return null;
  const solve = solvePhys;
  const isBad = mode === 'bad' && badF;
  const frames = isBad ? badF : goodF;
  const tt = playing ? t : (tl.segs[1] ? tl.segs[0].d + tl.segs[0].hold + tl.segs[1].d : 0);
  const cur = physPose(mv, frames, tl, tt);
  const g = solve(cur.p, mv);
  const ghostG = isBad ? solve(physPose(mv, goodF, tl, tt).p, mv) : null;
  const lab = (mv.frames[cur.i] && mv.frames[cur.i].lab) || '';
  const e = cur.p.e ?? 0.6;
  const jk = mv.joint !== undefined ? mv.joint : JOINT_BY_MOVE[mv.key];
  const ang = jk ? jointAngle(g, jk) : null;
  const ph = workPhase(ex, mv, cur);
  const rep = Math.floor(Math.max(0, tt) / tl.total) + 1;
  return html`<div className=${'move' + (compact ? ' compact' : '') + (isBad ? ' is-bad' : '')} ref=${stageRef}>
    ${tabs || null}
    <div className="move-stage" role="button" tabIndex="0" aria-label=${playing ? 'Animasyonu durdur' : 'Animasyonu oynat'}
      onClick=${() => setPlaying(!playing)} onKeyDown=${ev => (ev.key === ' ' || ev.key === 'Enter') && (ev.preventDefault(), setPlaying(!playing))}>
      <svg viewBox=${box.map(v => round(v, 1)).join(' ')} role="img" aria-label=${ex.name + ' hareket animasyonu' + (isBad ? ', sık yapılan hata' : '')}>
        <line x1=${box[0]} y1=${FLOOR} x2=${box[0] + box[2]} y2=${FLOOR} stroke="var(--line)" stroke-width="2" />
        ${ghostG ? html`<${FigureSVG} g=${ghostG} hi=${{ p: [], s: [], e: 0 }} ghost=${true} />` : null}
        <${FigureSVG} g=${g} hi=${{ p: mus.primary, s: mus.secondary, e }} color=${isBad ? 'var(--bad)' : null} props=${mv.props} />
      </svg>
      <span className=${'move-badge' + (isBad ? ' bad' : '')}>${isBad ? html`<${Icon} n="x" s=${13} w=${2.6} /> Hatalı` : html`<${Icon} n="check" s=${13} w=${2.6} /> Doğru form`}</span>
      <span className="stage-map" style=${{ '--lvl': round(0.3 + 0.7 * e, 2) }} aria-hidden="true">${mapEl}</span>
      <div className="move-readout" aria-hidden="true">
        <span>${playing ? 'Tekrar ' : 'Durdu · '}<b>${playing ? rep : 'dokun'}</b></span>
        ${ang != null ? html`<span>${JOINTS[jk][0]} <b>${ang}°</b></span>` : null}
      </div>
    </div>
    <div className="move-phase" aria-live="polite">${isBad ? mv.bad.txt : (lab || ' ')}</div>
    ${!isBad ? html`<div className=${'move-work k-' + ph.k}><span className="mw-dot"></span>${ph.t}</div>` : null}
    <div className="move-ctl">
      <button className="icon-btn sm" aria-label=${playing ? 'Duraklat' : 'Oynat'} onClick=${() => setPlaying(!playing)}><${Icon} n=${playing ? 'pause' : 'play'} s=${18} /></button>
      <button className=${'chip sm' + (slow ? ' on' : '')} aria-pressed=${slow} onClick=${() => setSlow(!slow)}>Yavaş</button>
      ${badF ? html`<div className="grow"></div><${Segmented} small value=${mode} onChange=${setMode} options=${[{ k: 'good', l: 'Doğru' }, { k: 'bad', l: 'Sık hata' }]} />` : null}
    </div>
  </div>`;
}

/* ---------- kas haritası (ön + arka) ---------- */
const BM_BASE = [
  ['e', 50, 15, 9.5, 11.5], ['p', 'M45,24 L55,24 L56,33 L44,33 Z'],
  ['p', 'M33,36 C40,33 60,33 67,36 L74,42 C76,52 72,62 68,70 C67,80 67,90 69,100 C62,108 38,108 31,100 C33,90 33,80 32,70 C28,62 24,52 26,42 Z'],
];
const BM_LIMBS = [['l', 25, 44, 19, 76, 12], ['l', 19, 78, 14.5, 108, 9.5], ['e', 13.5, 116, 4.5, 6.5], ['l', 40.5, 104, 40, 146, 18], ['l', 40, 150, 41, 184, 11.5], ['e', 42, 192, 6.5, 3.5]];
const BM_FRONT = [
  ['shoulders', 'e', 26, 44, 7, 8, -20], ['chest', 'p', 'M50,39 C45,37 37,38 33,42 C31,49 33,56 40,59 C45,61 50,58 50,54 Z'],
  ['biceps', 'e', 21.5, 60, 5, 10, 12], ['forearms', 'e', 16.5, 93, 4.2, 12, 10], ['abs', 'p', 'M36,64 C35,76 37,88 41,98 L43,96 L43,64 C41,63 38,63 36,64 Z'],
  ['back', 'p', 'M44.5,30 L36,37 L45,36 Z'], ['quads', 'e', 40.5, 125, 8, 18, 0], ['calves', 'e', 39.5, 165, 4.3, 12, 0],
];
const BM_FRONT_MID = [['abs', 44.6, 62, 4.8, 8.5], ['abs', 50.6, 62, 4.8, 8.5], ['abs', 44.6, 72, 4.8, 8.5], ['abs', 50.6, 72, 4.8, 8.5], ['abs', 44.6, 82, 4.8, 8.5], ['abs', 50.6, 82, 4.8, 8.5], ['abs', 44.6, 92, 4.8, 7], ['abs', 50.6, 92, 4.8, 7]];
const BM_BACK = [
  ['shoulders', 'e', 26, 44, 7, 8, -20], ['back', 'p', 'M37,50 C34,60 36,74 44,86 L48,84 L46,60 L42,48 Z'], ['back', 'r', 45, 72, 4.3, 24],
  ['triceps', 'e', 21.5, 60, 5, 10.5, 12], ['forearms', 'e', 16.5, 93, 4.2, 12, 10], ['glutes', 'e', 42, 107, 8.5, 8.5, 0],
  ['hamstrings', 'e', 40.5, 132, 7.5, 15, 0], ['calves', 'e', 40, 162, 5.8, 11.5, 0],
];
const BM_BACK_MID = [['back', 'p', 'M50,26 L38,36 L42,40 L50,64 L58,40 L62,36 Z']];
const MIRROR = 'matrix(-1 0 0 1 100 0)';
function bmShape(s, key, attrs) {
  const [kind, ...v] = s;
  if (kind === 'e') return html`<ellipse key=${key} cx=${v[0]} cy=${v[1]} rx=${v[2]} ry=${v[3]} transform=${v[4] ? `rotate(${v[4]} ${v[0]} ${v[1]})` : undefined} ...${attrs} />`;
  if (kind === 'p') return html`<path key=${key} d=${v[0]} ...${attrs} />`;
  if (kind === 'r') return html`<rect key=${key} x=${v[0]} y=${v[1]} width=${v[2]} height=${v[3]} rx="2" ...${attrs} />`;
  if (kind === 'l') return html`<line key=${key} x1=${v[0]} y1=${v[1]} x2=${v[2]} y2=${v[3]} stroke-width=${v[4]} stroke-linecap="round" ...${attrs} />`;
  return null;
}
function BodySide({ shapes, mid, state, onPick, x }) {
  const fillFor = (m) => { const st = state(m); return st === 2 ? 'var(--accent)' : st === 1 ? 'var(--bm-sec)' : 'var(--bm-mus)'; };
  const cls = (m) => { const st = state(m); return 'bm-m' + (st === 2 ? ' on' : st === 1 ? ' sec' : '') + (onPick ? ' tap' : ''); };
  const pick = (m) => onPick ? { onClick: () => onPick(m), role: 'button', 'aria-label': MUSCLES[m] } : {};
  return html`<g transform=${`translate(${x} 0)`}>
    ${[false, true].map(mir => html`<g key=${'b' + mir} transform=${mir ? MIRROR : undefined}>
      ${BM_LIMBS.map((s, i) => bmShape(s, 'l' + i, s[0] === 'l' ? { stroke: 'var(--bm-base)', fill: 'none' } : { fill: 'var(--bm-base)' }))}
    </g>`)}
    ${BM_BASE.map((s, i) => bmShape(s, 'b' + i, { fill: 'var(--bm-base)' }))}
    ${[false, true].map(mir => html`<g key=${'m' + mir} transform=${mir ? MIRROR : undefined}>
      ${shapes.map(([m, ...s], i) => bmShape(s, 'm' + i, { fill: fillFor(m), className: cls(m), ...pick(m) }))}
    </g>`)}
    ${mid.map(([m, ...s], i) => s.length === 4 ? html`<rect key=${'c' + i} x=${s[0]} y=${s[1]} width=${s[2]} height=${s[3]} rx="2" fill=${fillFor(m)} className=${cls(m)} ...${pick(m)} />` : bmShape(s, 'c' + i, { fill: fillFor(m), className: cls(m), ...pick(m) }))}
  </g>`;
}
const BACK_FIRST = new Set(['back', 'triceps', 'glutes', 'hamstrings', 'calves']);
function BodyMap({ primary = [], secondary = [], onPick, sides = 'both', label = true }) {
  const state = (m) => primary.includes(m) ? 2 : secondary.includes(m) ? 1 : 0;
  const both = sides === 'both';
  const back = sides === 'back';
  return html`<svg className=${'bodymap' + (onPick ? ' pick' : '')} viewBox=${both ? '0 0 210 204' : '0 0 100 204'} role=${onPick ? 'group' : 'img'}
      aria-label=${'Çalışan kaslar: ' + primary.map(m => MUSCLES[m]).join(', ')}>
    ${both || !back ? html`<${BodySide} shapes=${BM_FRONT} mid=${BM_FRONT_MID} state=${state} onPick=${onPick} x=${0} />` : null}
    ${both || back ? html`<${BodySide} shapes=${BM_BACK} mid=${BM_BACK_MID} state=${state} onPick=${onPick} x=${both ? 110 : 0} />` : null}
    ${both && label ? html`<text x="50" y="203" text-anchor="middle" className="bm-lab">Ön</text><text x="160" y="203" text-anchor="middle" className="bm-lab">Arka</text>` : null}
  </svg>`;
}
const MiniMap = React.memo(function MiniMap({ ex }) {
  const m = musclesOf(ex);
  const side = BACK_FIRST.has(m.primary[0]) ? 'back' : 'front';
  return html`<span className="minimap" aria-hidden="true"><${BodyMap} primary=${m.primary} secondary=${m.secondary} sides=${side} label=${false} /></span>`;
});
/* "Nasıl çalışır": animasyonun kasılma/uzama evrelerinden üretilen açıklama */
function howItWorks(ex) {
  const mv = moveFor(ex.id), m = musclesOf(ex);
  const P = m.primary.map(k => MUSCLES[k]).join(', ') || 'Kaslar';
  const S = m.secondary.map(k => MUSCLES[k]);
  const help = S.length ? ' Yardımcı kaslar: ' + S.join(', ') + '.' : '';
  if (!mv) return P + ' çalışır.' + help;
  if (ex.muscle === 'cardio') return P + ' ritmik ve sürekli çalışır; kalp ve akciğer dayanıklılığını artırır.';
  if (ex.muscle === 'mobility') return 'Bu hareket ' + P + ' bölgesini esnetir ve hareket açıklığını artırır; duruşu düzeltmeye yardım eder.';
  if (STATIC_MOVES.has(mv.key)) return P + ' boyu değişmeden gerilimde kalır (izometrik); gövdeyi sabit tutmayı öğretir.' + help;
  const verb = (ph) => { const i = mv.frames.findIndex((f, j) => arrivalPhase(mv, j) === ph); return i < 0 ? null : (mv.frames[i].lab || '').split(':')[0].trim().toLocaleLowerCase('tr-TR'); };
  const c = verb('con'), e = verb('ecc');
  return P + (c ? ' "' + c + '" evresinde kısalarak kuvvet üretir' : ' kasılarak çalışır') + (e ? ', "' + e + '" evresinde uzayarak frenler.' : '.') + help;
}
function MuscleCard({ ex }) {
  const m = musclesOf(ex);
  return html`<div className="card muscle-card">
    <p className="mc-how"><b>Nasıl çalışır:</b> ${howItWorks(ex)}</p>
    <div className="mc-map"><${BodyMap} primary=${m.primary} secondary=${m.secondary} /></div>
    <div className="mc-legend">
      <div className="label-sm">Çalışan bölge</div>
      ${m.primary.map(k => html`<div key=${k} className="mc-row"><span className="dot on"></span><span className="mc-txt"><b>${MUSCLES[k]}</b><small>ana kas</small></span></div>`)}
      ${m.secondary.map(k => html`<div key=${k} className="mc-row"><span className="dot sec"></span><span className="mc-txt"><span>${MUSCLES[k]}</span><small>yardımcı</small></span></div>`)}
    </div>
  </div>`;
}
function FormTips({ ex }) {
  const mv = moveFor(ex.id);
  const [all, setAll] = useState(false);
  const cues = [ex.cue, ...((mv && mv.cues) || [])].filter(Boolean);
  const errs = (mv && mv.err) || [];
  const steps = (typeof EX_STEPS !== 'undefined' && EX_STEPS[ex.id]) || [];
  if (!cues.length && !errs.length && !steps.length) return null;
  return html`<div className="card tips">
    ${steps.length ? html`<div><div className="label-sm">Adım adım</div>
      <ol className="step-list">${(all ? steps : steps.slice(0, 3)).map((c, i) => html`<li key=${i}>${c}</li>`)}</ol>
      ${steps.length > 3 ? html`<button className="link" onClick=${() => setAll(!all)}>${all ? 'Daha az göster' : 'Tüm adımlar (' + steps.length + ')'}</button>` : null}
    </div>` : null}
    ${cues.length ? html`<div><div className="label-sm">Nasıl yapılır</div><ul className="tip-list good">${cues.map((c, i) => html`<li key=${i}>${c}</li>`)}</ul></div>` : null}
    ${errs.length ? html`<div><div className="label-sm">Sık yapılan hatalar</div><ul className="tip-list bad">${errs.map((c, i) => html`<li key=${i}>${c}</li>`)}</ul></div>` : null}
  </div>`;
}

/* geliştirme: 3D sahneyi doğrudan aç (#m3d:squat,bench_press) — ekran görüntüsü testleri window.__m3d[id].seek(t, görünüm) kullanır */
function M3DLab() {
  const ids = ((location.hash.split(':')[1]) || 'squat').split(',').filter(Boolean);
  window.__m3d = window.__m3d || {};
  window.__m3dHook = (id, e) => { window.__m3d[id] = e; };
  return html`<div style=${{ padding: 8, display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))' }}>${ids.map(id => html`<div key=${id} className="card" data-ex=${id}><div style=${{ fontSize: 12, marginBottom: 4 }}>${id}</div><${MoveDemo3D} exId=${id} /></div>`)}</div>`;
}

/* geliştirme: desenlerin anahtar karelerini ızgarada göster (#movelab veya #movelab:12) */
function MoveLab() {
  const from = parseInt((location.hash.split(':')[1]) || '0', 10);
  const seen = new Set(), ids = [];
  for (const id of Object.keys(EX_MOVE)) { const k = EX_MOVE[id][0]; if (!seen.has(k)) { seen.add(k); ids.push(id); } }
  return html`<div style=${{ padding: 6 }}><div style=${{ fontSize: 12 }}>${ids.length} desen · ${from}–${from + 6}</div>${ids.slice(from, from + 6).map(id => {
    const mv = moveFor(id), ex = getEx(id);
    const fr = resolveFrames(mv, null), bad = mv.bad ? resolveFrames(mv, mv.bad) : null;
    const solve = mv.view === 'front' ? solveFront : solveSide;
    const m = musclesOf(ex);
    const hi = { p: m.primary, s: m.secondary, e: 1 };
    const cells = fr.map((p, i) => ({ g: solve(p, mv), k: 'f' + i }));
    if (bad) bad.forEach((p, i) => { if (mv.bad.f.includes(i)) cells.push({ g: solve(p, mv), k: 'b' + i, bad: true }); });
    return html`<div key=${id} style=${{ display: 'flex', gap: 4, alignItems: 'center', borderBottom: '1px solid var(--line)' }}>
      <div style=${{ width: 90, fontSize: 11 }}>${id}<br/><i>${mv.key}</i></div>
      ${cells.map(c => html`<svg key=${c.k} viewBox="0 0 240 200" style=${{ width: 236, background: c.bad ? '#3b1a1e' : 'var(--surface-2)', borderRadius: 6 }}><line x1="8" y1=${FLOOR} x2="232" y2=${FLOOR} stroke="var(--line)" stroke-width="2" /><${FigureSVG} g=${c.g} hi=${hi} props=${mv.props} color=${c.bad ? 'var(--bad)' : null} /></svg>`)}
    </div>`;
  })}</div>`;
}
