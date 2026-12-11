/* Forma — 3D ekipman (halter, dambıl, bank, makine…)
   anim3d.js motorunun ekipman katmanı. anim.js'deki MOVES / EX_MOVE 'props' tanımları 2D (yan ya da ön görünüm,
   FLOOR = 184, y aşağı) koordinatlardadır; burada gerçek oranlı, çok parçalı 3D modellere çevrilir.
   Kurallar: geometri bir kez kurulur; karede yalnızca konum/dönüş/ölçek ve çizgi tamponları güncellenir.
   Sabit parçalar malzemeye göre tek ağda birleştirilir (az çizim çağrısı). Yalnızca ctx.mats kullanılır.
   Tek global ad: buildProps3D (betikler ortak kapsamı paylaştığı için geri kalan her şey fonksiyonun içinde). */

function buildProps3D(THREE, props, ctx) {
  ctx = ctx || {};
  const FL = ctx.FLOOR || 184, CX = ctx.cx || 0, FRONT = ctx.view === 'front';
  const PI = Math.PI, HP = PI / 2, TAU = PI * 2;
  const V3 = THREE.Vector3;
  const list = (props || []).filter((p) => p && typeof p.k === 'string');
  const has = (k) => list.some((p) => p.k === k);
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  /* ---------- düğümler, sahiplik ---------- */
  const root = new THREE.Group(); root.name = 'forma-props';
  // sabit (2D düzlemine bağlı) parçalar: yan görünümde birim; ön görünümde 2D x → yanal (Z) olsun diye döndürülür
  const SF = new THREE.Group(); SF.name = 'forma-props-static'; root.add(SF);
  if (FRONT) SF.rotation.y = -HP;
  const owned = [];
  const own = (x) => { owned.push(x); return x; };
  const ups = [];

  /* ---------- malzemeler ---------- */
  const MATS = ctx.mats || {};
  let fallback = null;
  const matOf = (k) => MATS[k] || MATS.metal || MATS.frame || fallback || (fallback = own(new THREE.MeshBasicMaterial({ color: 0x8f99a6 })));
  const lineMat = own(new THREE.LineBasicMaterial({ color: ctx.lineColor != null ? ctx.lineColor : 0x6b7480 }));
  const outline = typeof ctx.outline === 'function' ? ctx.outline : null;
  const toV = typeof ctx.toV === 'function' ? ctx.toV
    : (x, y, t) => (FRONT ? new V3(t || 0, FL - y, x - CX) : new V3(x - CX, FL - y, t || 0));
  const S = (x, y, z) => new V3(x - CX, FL - y, z || 0);   // 2D nokta → SF yereli
  const L3 = (x, Y, z) => new V3(x - CX, Y, z || 0);       // 2D x + 3D yükseklik → SF yereli

  /* ---------- geometri yardımcıları ---------- */
  const AXZ = [HP, 0, 0], AXX = [0, 0, -HP];               // silindiri Z / X eksenine yatır
  const cylG = (r, h, seg, rTop) => new THREE.CylinderGeometry(rTop != null ? rTop : r, r, h, seg || 16);
  const boxG = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const torG = (R, t, rs, ts, arc) => new THREE.TorusGeometry(R, t, rs || 8, ts || 28, arc || TAU);
  const sphG = (r, ws, hs) => new THREE.SphereGeometry(r, ws || 18, hs || 12);
  function rrShape(w, h, r) {
    r = Math.max(0.01, Math.min(r, w / 2 - 0.01, h / 2 - 0.01));
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  /* yuvarlatılmış kutu: XY profili köşe yarıçaplı, Z boyunca pahlı (döşeme, profil, kasa) — toplam ölçü w×h×d */
  function rboxG(w, h, d, r, b) {
    b = Math.max(0.05, Math.min(b != null ? b : 0.6, w / 4, h / 4, d / 4));
    const g = new THREE.ExtrudeGeometry(rrShape(w - 2 * b, h - 2 * b, (r != null ? r : 2) - b), {
      depth: Math.max(0.02, d - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4,
    });
    g.translate(0, 0, -(d - 2 * b) / 2);
    return g;
  }
  const unitY = (g) => g.translate(0, 0.5, 0);             // 0..1 boyunca: scale.y ile uzatılır

  const _o = new THREE.Object3D();
  function place(p, r, s) {
    if (!p) _o.position.set(0, 0, 0); else if (p.isVector3) _o.position.copy(p); else _o.position.set(p[0], p[1], p[2]);
    if (!r) _o.quaternion.identity(); else if (r.isQuaternion) _o.quaternion.copy(r); else _o.rotation.set(r[0], r[1], r[2], r[3] || 'XYZ');
    if (!s) _o.scale.set(1, 1, 1); else if (typeof s === 'number') _o.scale.setScalar(s); else _o.scale.set(s[0], s[1], s[2]);
    _o.updateMatrix();
    return _o.matrix;
  }
  function mergeG(arr) {
    let n = 0;
    for (const g of arr) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    let o = 0;
    for (const g of arr) {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array.subarray(0, c * 3), o);
      if (g.attributes.normal) nor.set(g.attributes.normal.array.subarray(0, c * 3), o);
      o += c * 3; g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.computeBoundingSphere();
    return out;
  }
  function solid(mesh) { mesh.castShadow = true; mesh.receiveShadow = true; if (outline) outline(mesh); return mesh; }
  const _rq = new THREE.Quaternion(), _rd = new V3(), _rm = new V3(), _Y = new V3(0, 1, 0);
  /* katı gövde: parçalar malzemeye göre biriktirilir, done() ile malzeme başına tek ağ olur */
  function Rig(parent) {
    const obj = new THREE.Group(); (parent || root).add(obj);
    const bk = new Map();
    const R = {
      obj,
      add(geo, mk, p, r, s) {
        let g = geo;
        if (g.index) { g = geo.toNonIndexed(); geo.dispose(); }
        g.applyMatrix4(place(p, r, s));
        const m = matOf(mk);
        if (!bk.has(m)) bk.set(m, []);
        bk.get(m).push(g);
        return R;
      },
      tube(a, b, r, mk, seg) {               // yuvarlak boru a → b
        _rd.subVectors(b, a); const L = _rd.length(); if (L < 1e-3) return R;
        _rq.setFromUnitVectors(_Y, _rd.multiplyScalar(1 / L)); _rm.addVectors(a, b).multiplyScalar(0.5);
        return R.add(cylG(r, L, seg || 12), mk, _rm, _rq);
      },
      beam(a, b, w, d, mk) {                 // kutu profil a → b (w düzlem içi, d derinlik)
        _rd.subVectors(b, a); const L = _rd.length(); if (L < 1e-3) return R;
        _rq.setFromUnitVectors(_Y, _rd.multiplyScalar(1 / L)); _rm.addVectors(a, b).multiplyScalar(0.5);
        return R.add(boxG(w, L, d), mk, _rm, _rq);
      },
      done() {
        bk.forEach((arr, m) => { if (arr.length) obj.add(solid(new THREE.Mesh(own(mergeG(arr)), m))); });
        bk.clear();
        return obj;
      },
    };
    return R;
  }
  function dyn(geo, mk, parent) { const m = solid(new THREE.Mesh(own(geo), matOf(mk))); (parent || root).add(m); return m; }
  function dynLine(n, parent, segments) {
    const pos = new Float32Array(n * 3), g = own(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const ln = segments ? new THREE.LineSegments(g, lineMat) : new THREE.Line(g, lineMat);
    ln.frustumCulled = false; (parent || root).add(ln);
    return { ln, pos, attr: g.attributes.position };
  }
  const rotZ = (cx, cy, ox, oy, a, z) => [cx + ox * Math.cos(a) - oy * Math.sin(a), cy + ox * Math.sin(a) + oy * Math.cos(a), z || 0];

  /* ---------- eklem yardımcıları (g3: motorun 3D eklemleri) ---------- */
  const JM = { wr: 'wrR', wr2: 'wrL', hd: 'hdR', hd2: 'hdL', an: 'anR', an2: 'anL', kn: 'knR', kn2: 'knL', el: 'elR', el2: 'elL',
    toe: 'toeR', toe2: 'toeL', heel: 'heelR', heel2: 'heelL', sh: 'sh', hip: 'hip', back: 'back' };
  function spec(pr, def) {
    const key = JM[pr.at || def] || pr.at || def;
    const hand = /^(wr|hd)[RL]$/.test(key) ? key.slice(-1) : null;
    return { key, hand, wrK: hand ? 'wr' + hand : null, hdK: hand ? 'hd' + hand : null, k: key.indexOf('hd') === 0 ? 0.6 : 0.4, ox: +pr.ox || 0, oy: +pr.oy || 0 };
  }
  function jget(g3, key, out) {
    if (key === 'sh') return g3.shR && g3.shL ? out.lerpVectors(g3.shR, g3.shL, 0.5) : out.set(0, 120, 0);
    const v = g3[key] || g3.wrR || g3.hip;
    return v ? out.copy(v) : out.set(0, 0, 0);
  }
  function offs(out, A) { if (A.ox || A.oy) { if (FRONT) out.z += A.ox; else out.x += A.ox; out.y -= A.oy; } return out; }
  function grip(g3, wrK, hdK, k, out) { const w = g3[wrK], h = g3[hdK]; if (!w) return out.set(0, 0, 0); return h ? out.lerpVectors(w, h, k) : out.copy(w); }
  const _gB = new V3();
  function grip2(g3, k, out) { grip(g3, 'wrR', 'hdR', k, out); grip(g3, 'wrL', 'hdL', k, _gB); return out.add(_gB).multiplyScalar(0.5); }
  function handDir(g3, wrK, hdK, out) { const w = g3[wrK], h = g3[hdK]; if (!w || !h) return out.set(0, -1, 0); out.subVectors(h, w); return out.lengthSq() > 1e-8 ? out.normalize() : out.set(0, -1, 0); }
  const _hA = new V3();
  function handDir2(g3, out) { handDir(g3, 'wrR', 'hdR', out); handDir(g3, 'wrL', 'hdL', _hA); out.add(_hA); return out.lengthSq() > 1e-8 ? out.normalize() : out.set(0, -1, 0); }
  function together(g3, lim) {
    const a = g3.wrR, b = g3.wrL; if (!a || !b) return true;
    const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;  // yan görünümde de 3B mesafe (eller yanal ayrık = iki dambıl)
    return dx * dx + dy * dy + dz * dz < lim * lim;
  }
  function anterior(g3, out) {                // gövdenin ön yüz yönü (kalça → göğüs dikmesi)
    if (FRONT || !g3.mid || !g3.hip) return out.set(1, 0, 0);
    const ux = g3.mid.x - g3.hip.x, uy = g3.mid.y - g3.hip.y, l = Math.hypot(ux, uy) || 1;
    return out.set(uy / l, -ux / l, 0);
  }
  const _ad = new V3();
  function aim(obj, from, to, axis) {
    obj.position.copy(from); _ad.subVectors(to, from);
    const L = _ad.length();
    if (L > 1e-5) obj.quaternion.setFromUnitVectors(axis, _ad.multiplyScalar(1 / L));
    return L;
  }
  const X_ = new V3(1, 0, 0), Y_ = new V3(0, 1, 0), Z_ = new V3(0, 0, 1), DN = new V3(0, -1, 0);

  /* ---------- ortak parça setleri ---------- */
  // Olimpik plaka (eksen Z): girintili yüz, yuvarlak dış kenar, göbek dudağı, çelik göbek, cıvatalar
  function plateZ(R, r, t, zc, out, screws) {
    R.add(cylG(r - 1.2, t * 0.78, 32), 'plate', [0, 0, zc], AXZ);
    R.add(torG(r - t / 2, t / 2, 8, 40), 'plate', [0, 0, zc]);
    const hr = Math.max(4.7, r * 0.34);
    R.add(torG(hr, 0.5, 6, 24), 'plate', [0, 0, zc + t * 0.39]);
    R.add(torG(hr, 0.5, 6, 24), 'plate', [0, 0, zc - t * 0.39]);
    R.add(cylG(3.4, t + 0.5, 18), 'chrome', [0, 0, zc], AXZ);
    if (screws !== false) for (let i = 0; i < 6; i++) {
      const a = i * PI / 3 + 0.26, rr = hr + 1.9;
      R.add(cylG(0.42, 0.5, 6), 'chrome', [Math.cos(a) * rr, Math.sin(a) * rr, zc + out * (t * 0.39 + 0.15)], AXZ);
    }
  }
  function rubberCaps(R, x, y, z, w, h, d) { R.add(rboxG(w, h, d, Math.min(w, h) * 0.35, 0.25), 'pad', [x, y, z]); }
  function footBar(R, x, z, len, alongX) {   // zemine basan ayak profili + lastik uçlar
    if (alongX) { R.add(rboxG(len, 2.6, 6.6, 1.1, 0.4), 'metal', [x, 1.3, z]); for (const e of [-1, 1]) rubberCaps(R, x + e * (len / 2 + 0.8), 1.45, z, 1.8, 2.9, 7.0); }
    else { R.add(rboxG(6.6, 2.6, len, 1.1, 0.4), 'metal', [x, 1.3, z]); for (const e of [-1, 1]) rubberCaps(R, x, 1.45, z + e * (len / 2 + 0.8), 7.0, 2.9, 1.8); }
  }

  /* ---------- halter ---------- */
  function barbell(r, outward) {
    const R = Rig(root), oz = outward ? 8 : 0;   // Smith rayları (|Z| 48) varsa plakalar kovanda dışarı
    R.add(cylG(1.2, 80.2, 14), 'metal', null, AXZ);                                  // gövde (Ø2.4)
    for (const z of [-29, -25, -21, 21, 25, 29]) R.add(cylG(1.34, 0.6, 14), 'plate', [0, 0, z], AXZ);  // tırtıl bantları
    for (const s of [-1, 1]) {
      R.add(cylG(3.1, 1.6, 20), 'chrome', [0, 0, s * 40.8], AXZ);                    // iç yaka
      R.add(cylG(2.0, 33.6, 16), 'chrome', [0, 0, s * 58.4], AXZ);                   // kovan (Ø4, |Z| 41.6–75)
      plateZ(R, r, 4.5, s * (44.05 + oz), s);
      plateZ(R, r * 0.75, 4.5, s * (48.75 + oz), s);
      R.add(cylG(2.9, 2.6, 18), 'chrome', [0, 0, s * (52.4 + oz)], AXZ);             // kelepçe
      R.add(torG(2.9, 0.42, 6, 20), 'metal', [0, 0, s * (52.4 + oz)]);
      R.add(boxG(1.0, 3.2, 1.4), 'chrome', [0, 3.9, s * (52.4 + oz)]);               // kelepçe kolu
      R.add(cylG(2.25, 0.8, 16), 'chrome', [0, 0, s * 74.8], AXZ);                   // uç kapak
    }
    return R.done();
  }
  function dumbbell() {
    const R = Rig(root);
    R.add(cylG(1.25, 13.6, 12), 'metal', null, AXZ);
    for (const z of [-3, 0, 3]) R.add(cylG(1.38, 0.5, 12), 'plate', [0, 0, z], AXZ);
    for (const s of [-1, 1]) {
      R.add(cylG(2.3, 1.0, 14), 'chrome', [0, 0, s * 6.9], AXZ);                     // iç yaka
      R.add(cylG(6.5, 5, 6), 'plate', [0, 0, s * 9.9], AXZ);                         // altıgen kafa
      R.add(cylG(6.5, 0.9, 6, 5.7), 'plate', [0, 0, s * 12.85], [s * HP, 0, 0]);     // pah
      R.add(cylG(2.4, 0.5, 16), 'chrome', [0, 0, s * 13.55], AXZ);                   // amblem
    }
    return R.done();
  }
  function kettlebell() {
    const R = Rig(root), yc = -10.6, rb = 8, cut = PI * 0.84;
    R.add(new THREE.SphereGeometry(rb, 24, 16, 0, TAU, 0, cut), 'plate', [0, yc, 0]);
    const cy = yc + rb * Math.cos(cut), cr = rb * Math.sin(cut);
    R.add(cylG(cr, 0.7, 22), 'plate', [0, cy, 0]);                                   // düz taban
    R.add(torG(cr * 0.82, 0.28, 5, 20), 'chrome', [0, cy - 0.36, 0], [HP, 0, 0]);
    R.add(torG(4.3, 1.15, 10, 22, PI), 'plate', [0, -4.4, 0], [0, HP, 0]);           // sap (YZ düzleminde)
    for (const s of [-1, 1]) R.add(cylG(1.15, 2.6, 10), 'plate', [0, -5.6, s * 4.3]); // sap kökleri
    for (const s of [-1, 1]) R.add(cylG(2.5, 0.5, 16), 'chrome', [0, yc + 0.5, s * (rb - 0.08)], AXZ);  // ağırlık amblemi
    return R.done();
  }

  const B = {};

  /* plate: Olimpik bar — ellerde (iki bilek ortası), sırtta (back) ya da kalçada (hip) */
  B.plate = (pr) => {
    const r = pr.r || 17, A = spec(pr, 'wr'), obj = barbell(r, has('rails')), c = new V3(), an = new V3();
    ups.push((g3) => {
      if (A.hand) grip2(g3, A.k, c);
      else {
        offs(jget(g3, A.key, c), A);
        if (A.key === 'hip') c.addScaledVector(anterior(g3, an), 9.6);              // kalça önüne yaslanır
      }
      if (A.key !== 'back') c.y = Math.max(c.y, r + 0.2);                            // plakalar zemine gömülmez
      obj.position.copy(c);
    });
  };

  /* db (yan): her elde bir dambıl, sap Z boyunca; eller birlikteyse (goblet) tek dambıl dikey tutulur */
  B.db = (pr) => {
    if (FRONT) { B.dbF({ at: 'wrL' }); B.dbF({ at: 'wrR' }); return; }
    const A = spec(pr, 'wr'), k = A.k, n = pr.one ? 1 : 2, objs = pr.one ? [dumbbell()] : [dumbbell(), dumbbell()], K = [['wrR', 'hdR'], ['wrL', 'hdL']];
    const c = new V3(), f = new V3();
    ups.push((g3) => {
      for (let i = 0; i < n; i++) {
        if (!g3[K[i][0]]) continue;
        if (n === 2 && together(g3, 12)) {                                            // goblet: tek dambıl, sap dikey
          objs[1].visible = false; objs[0].visible = true;
          grip2(g3, k, c); objs[0].position.copy(c); objs[0].rotation.set(HP, 0, 0);
          break;
        }
        objs[i].visible = true;
        grip(g3, K[i][0], K[i][1], k, c); handDir(g3, K[i][0], K[i][1], f);
        objs[i].position.copy(c);
        objs[i].rotation.set(0, 0, Math.atan2(f.y, f.x));
      }
    });
  };
  /* dbF (ön): verilen bilekte dambıl, sap X (ileri) boyunca */
  B.dbF = (pr) => {
    const A = spec(pr, 'wrR'), S0 = A.hand || 'R', wrK = 'wr' + S0, hdK = 'hd' + S0;
    const obj = dumbbell(), c = new V3(), f = new V3();
    ups.push((g3) => {
      grip(g3, wrK, hdK, A.k, c); handDir(g3, wrK, hdK, f);
      obj.position.copy(c);
      obj.rotation.set(0, HP, Math.atan2(f.y, f.z), 'YXZ');
    });
  };

  /* kb: kettlebell — eller birlikteyse ikisinin ortasında, değilse adı verilen elde; çan yerçekimi + kol yönünde sarkar */
  B.kb = (pr) => {
    const A = spec(pr, 'hd'), S0 = A.hand || 'R', wrK = 'wr' + S0, hdK = 'hd' + S0;
    const obj = kettlebell(), c = new V3(), f = new V3(), d = new V3();
    ups.push((g3) => {
      if (!A.hand) { offs(jget(g3, A.key, c), A); f.set(0, -1, 0); }
      else if (together(g3, 12)) { grip2(g3, A.k, c); handDir2(g3, f); }
      else { grip(g3, wrK, hdK, A.k, c); handDir(g3, wrK, hdK, f); }
      d.copy(DN).addScaledVector(f, 1.4 * (1 - Math.max(0, f.y))).normalize();
      obj.position.copy(c); obj.quaternion.setFromUnitVectors(DN, d);
    });
  };

  /* ball: sağlık topu, iki dikiş halkası */
  B.ball = (pr) => {
    const r = pr.r || 10, A = spec(pr, 'hd'), S0 = A.hand || 'R', wrK = 'wr' + S0, hdK = 'hd' + S0;
    const R = Rig(root);
    R.add(sphG(r, 28, 20), 'pad');
    R.add(torG(r + 0.04, 0.32, 6, 56), 'chrome', null, [HP, 0, 0]);
    R.add(torG(r + 0.04, 0.32, 6, 56), 'chrome');
    R.add(torG(r * 0.42, 0.26, 5, 28), 'chrome', [0, 0, 0], [0, HP, 0]);           // tutuş paneli izi
    const obj = R.done(), c = new V3();
    ups.push((g3) => {
      if (!A.hand) offs(jget(g3, A.key, c), A);
      else if (together(g3, 2 * r + 10)) grip2(g3, 0.5, c);
      else grip(g3, wrK, hdK, 0.5, c);
      c.y = Math.max(c.y + 2, r + 0.1);
      obj.position.copy(c);
    });
  };

  /* wheel: ab tekerleği — zeminde yuvarlanır, saplar Z boyunca */
  B.wheel = () => {
    const base = Rig(root);
    base.add(cylG(0.85, 31, 10), 'metal', null, AXZ);
    for (const s of [-1, 1]) {
      base.add(cylG(2.0, 0.5, 14), 'chrome', [0, 0, s * 5.6], AXZ);
      base.add(cylG(1.55, 9, 14), 'pad', [0, 0, s * 10.5], AXZ);
      for (const z of [7.4, 9.5, 11.6, 13.7]) base.add(torG(1.55, 0.22, 5, 16), 'pad', [0, 0, s * z]);
      base.add(cylG(1.75, 0.8, 14), 'chrome', [0, 0, s * 15.4], AXZ);
    }
    const W = Rig(base.obj);
    W.add(cylG(6.3, 3.8, 30), 'plate', null, AXZ);
    W.add(torG(6.25, 1.3, 10, 40), 'pad');
    W.add(cylG(2.4, 5.0, 16), 'chrome', null, AXZ);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = i * TAU / 5; W.add(cylG(0.45, 0.4, 6), 'chrome', [Math.cos(a) * 4.2, Math.sin(a) * 4.2, s * 1.95], AXZ); }
    W.done(); const obj = base.done(), c = new V3();
    ups.push((g3) => {
      grip2(g3, 0.4, c); c.y = Math.max(7.55, c.y);
      obj.position.copy(c); W.obj.rotation.z = -c.x / 7.55;                        // kaymadan yuvarlanma
    });
  };

  /* pad: köpük silindir (Z), eklemde (+ox/oy). Makinede ayak bileği pedi diz eksenli kola bağlanır */
  B.pad = (pr) => {
    const r = pr.r || 6, A = spec(pr, 'an'), L = 32, R = Rig(root);
    R.add(cylG(r, L, 26), 'pad', null, AXZ);
    for (const s of [-1, 1]) {
      R.add(torG(r - 1.0, 1.0, 8, 30), 'pad', [0, 0, s * L / 2]);
      R.add(cylG(r - 1.0, 2.0, 26), 'pad', [0, 0, s * L / 2], AXZ);
      R.add(cylG(1.9, 1.0, 14), 'chrome', [0, 0, s * (L / 2 + 1.4)], AXZ);
      R.add(cylG(1.2, 0.9, 6), 'chrome', [0, 0, s * (L / 2 + 2.3)], AXZ);
    }
    for (const z of [-8, 8]) R.add(torG(r + 0.02, 0.18, 4, 32), 'pad', [0, 0, z]);   // dikiş
    R.add(cylG(0.95, L + 6, 10), 'metal', null, AXZ);
    const obj = R.done(), c = new V3(), K = new V3(), E = new V3();
    const isAnkle = A.key === 'anR' || A.key === 'anL', knK = A.key === 'anL' ? 'knL' : 'knR';
    let lever = null, hub = null, br = null;
    if (isAnkle && has('rect')) {                                                     // diz pivotlu makine kolu (uzak yanda)
      lever = dyn(unitY(boxG(2.6, 1, 1.5)), 'metal');
      hub = dyn(cylG(2.6, 2.4, 16).rotateX(HP), 'chrome');
    } else if (isAnkle) {                                                             // Nordic: zemin braketi
      br = Rig(root);
      for (const s of [-1, 1]) br.add(unitY(boxG(3.0, 1, 1.2)), 'frame', [0, 0, s * 18.9]);
      br.done();
    }
    let foot = null;
    if (br) { const fR = Rig(root); fR.add(rboxG(10, 1.6, 42, 1, 0.4), 'metal', [0, 0.8, 0]); foot = fR.done(); }
    ups.push((g3) => {
      offs(jget(g3, A.key, c), A);
      if (!FRONT) c.z = 0;
      obj.position.copy(c);
      if (lever && g3[knK]) {
        K.copy(g3[knK]); K.z = -20.5; E.set(c.x, c.y, -20.5);
        lever.scale.y = Math.max(0.5, aim(lever, K, E, Y_));
        hub.position.copy(K);
      }
      if (br) { br.obj.position.set(c.x, 0, c.z); br.obj.scale.set(1, Math.max(0.5, c.y), 1); foot.position.set(c.x, 0, c.z); }
    });
  };

  /* hbar: lat çekiş barı — düz orta, aşağı kırık uçlar, kablo gözü */
  B.hbar = () => {
    const R = Rig(root);
    R.add(cylG(1.3, 48, 12), 'metal', null, AXZ);
    for (const z of [-16, -12, -8, 8, 12, 16]) R.add(cylG(1.42, 0.5, 12), 'plate', [0, 0, z], AXZ);
    for (const s of [-1, 1]) {
      const a = new V3(0, 0, s * 24), b = new V3(0, -5.2, s * 35.2);
      R.add(sphG(1.3, 10, 8), 'metal', a);
      R.tube(a, b, 1.3, 'metal', 12);
      R.tube(a.clone().lerp(b, 0.25), b.clone().lerp(a, -0.04), 1.7, 'pad', 14);
      R.add(sphG(1.75, 10, 8), 'chrome', b.clone().lerp(a, -0.08));
    }
    R.add(boxG(3.2, 1.8, 3.2), 'chrome', [0, 1.6, 0]);
    R.add(torG(1.5, 0.45, 6, 16), 'chrome', [0, 3.6, 0]);
    const obj = R.done(), c = new V3();
    ups.push((g3) => { grip2(g3, 0.45, c); obj.position.copy(c); });
  };

  /* kablo istasyonu kulesi: iki dikme, ağırlık yığını, kılavuz çubuklar, üst kiriş ve makaraya uzanan kol (Z boyunca) */
  function tower(C, pz, minTop) {
    const R = Rig(root), x = C.x, top = Math.max(C.y + 13.4, minTop || 0);
    const np = Math.max(3, Math.min(10, Math.floor((top - 11) / 2))), rod = Math.max(2, top - 6.6);
    for (const s of [-1, 1]) {
      R.add(boxG(4.2, top - 2.6, 4.2), 'frame', [x + s * 7.5, 2.6 + (top - 2.6) / 2, pz]);
      R.add(boxG(4.8, 0.8, 4.8), 'chrome', [x + s * 7.5, top + 0.4, pz]);
      R.add(cylG(0.55, rod, 8), 'chrome', [x + s * 3.6, 2.6 + rod / 2, pz]);                     // kılavuz çubuklar
    }
    R.add(boxG(19.2, 4.0, 4.6), 'frame', [x, top - 2, pz]);
    R.add(boxG(4.0, 4.0, Math.abs(pz - C.z) + 4), 'frame', [x, C.y + 11.4, (pz + C.z) / 2]);
    R.add(boxG(5, 1.2, 5), 'metal', [x, C.y + 9.8, C.z]);
    for (let i = 0; i < np; i++) R.add(boxG(10.2, 1.7, 6.4), 'plate', [x, 4.6 + i * 2.0, pz]);   // ağırlık yığını
    R.add(boxG(10.6, 1.4, 6.8), 'chrome', [x, 4.6 + np * 2.0 + 0.1, pz]);
    R.add(cylG(0.5, 3.4, 8), 'chrome', [x + 6.1, 4.6 + Math.min(4, np - 1) * 2.0, pz], AXX);    // seçici pim
    R.add(boxG(18, 1.4, 7), 'frame', [x, 3.3, pz]);
    footBar(R, x, pz, 28, true); footBar(R, x, pz, 22, false);
    R.done();
  }
  function floorBracket(C) {
    const R = Rig(root);
    R.add(rboxG(13, 1.6, 13, 1.5, 0.4), 'metal', [C.x, 0.8, C.z]);
    for (const dx of [-4.6, 4.6]) for (const dz of [-4.6, 4.6]) R.add(cylG(0.65, 0.5, 6), 'chrome', [C.x + dx, 1.85, C.z + dz]);
    R.done();
  }

  /* cable: makara (kendi ekseninde kabloya döner) + kule/braket + kablo çizgisi + tutamak */
  B.cable = (pr) => {
    if (!pr.to) return;
    const A = spec(pr, 'wr'), rower = has('rower'), withBar = has('hbar');
    const C = toV(pr.to[0], pr.to[1], 0), Rw = 3.7;
    const mountDown = FRONT && C.y < 20;
    if (FRONT) {
      if (mountDown) C.x = 16;                                                        // yerdeki makara gövdenin önünde: kablo bacakları kesmez
      if (Math.abs(C.z) > 66) C.z = Math.sign(C.z) * 66;                              // kuleler platformun içinde kalsın
    }
    if (!rower) C.y = mountDown ? Math.max(C.y, 11) : Math.max(C.y, 5.6);
    let pul = null;
    if (!rower) {
      const P = Rig(root), up = mountDown ? -1 : 1;
      P.add(torG(4.0, 0.95, 8, 28), 'chrome');
      P.add(cylG(3.0, 1.5, 18), 'metal', null, AXZ);
      P.add(cylG(0.7, 5.6, 8), 'chrome', null, AXZ);
      for (const s of [-1, 1]) P.add(boxG(6.4, 8.4, 0.5), 'metal', [0, up * 2.6, s * 2.1]);
      P.add(boxG(6.4, 0.8, 4.7), 'metal', [0, up * 6.6, 0]);
      P.add(cylG(1.1, 2.4, 10), 'chrome', [0, up * 8.2, 0]);
      pul = P.done(); pul.position.copy(C);
      // tz: kulenin yanal konumu (ör. 0 = kişinin tam önünde); hold: kuleye bağlı tutunma barı (2D nokta)
      const H = pr.hold ? toV(pr.hold[0], pr.hold[1], 0) : null, pz = pr.tz != null ? pr.tz : FRONT ? C.z + (C.z >= 0 ? 7 : -7) : -36;
      if (mountDown) floorBracket(C);
      else tower(C, pz, H ? H.y + 12 : 0);
      if (H) {
        const G = Rig(root), px = C.x - 7.5;
        G.add(cylG(1.35, 40, 14), 'metal', [H.x, H.y, pz], AXZ);
        for (const s of [-1, 1]) {
          G.add(cylG(1.75, 9, 14), 'pad', [H.x, H.y, pz + s * 14.5], AXZ);
          G.add(cylG(1.6, 0.8, 14), 'chrome', [H.x, H.y, pz + s * 20.2], AXZ);
          G.tube(new V3(H.x, H.y, pz + s * 19), new V3(px, H.y + 1, pz + s * 2), 1.1, 'frame', 10);
        }
        G.add(boxG(4.4, 6, 6.4), 'chrome', [px, H.y + 1, pz]);
        G.done();
      }
    }
    // tutamak
    let hdl = null, eye = 0, kind = 'none';
    if (A.hand && !FRONT && !withBar) {                                               // düz bar tutamak
      const R = Rig(root);
      R.add(cylG(1.15, 34, 12), 'metal', null, AXZ);
      for (const s of [-1, 1]) { R.add(cylG(1.5, 9, 14), 'pad', [0, 0, s * 11.5], AXZ); R.add(cylG(1.65, 0.8, 14), 'chrome', [0, 0, s * 16.4], AXZ); }
      R.add(boxG(2.6, 2.0, 2.6), 'chrome', [0, 1.4, 0]);
      R.add(torG(1.2, 0.4, 6, 14), 'chrome', [0, 3.0, 0]);
      hdl = R.done(); eye = 3.4; kind = 'bar';
    } else if (A.hand && !withBar) {                                                  // D tutamak
      const R = Rig(root);
      R.add(cylG(1.35, 9, 14), 'pad', null, AXX);
      R.add(torG(5.0, 0.55, 6, 22, PI), 'metal');
      for (const s of [-1, 1]) R.add(cylG(0.9, 1.2, 10), 'chrome', [s * 4.9, 0, 0], AXX);
      R.add(torG(1.2, 0.4, 6, 14), 'chrome', [0, 6.0, 0], [0, HP, 0]);
      hdl = R.done(); eye = 7.0; kind = 'D';
    } else if (A.key === 'anR' || A.key === 'anL') {                                  // ayak bileği bandı
      const R = Rig(root);
      R.add(torG(3.9, 1.2, 8, 22), 'pad', null, [HP, 0, 0]);
      R.add(torG(1.3, 0.35, 6, 14), 'chrome', [4.9, 0, 0]);
      hdl = R.done(); kind = 'cuff';
    }
    const knK = A.key === 'anL' ? 'knL' : 'knR';
    const ARC = 7, N = 1 + ARC, L = dynLine(N);
    const P = new V3(), h = new V3(), e = new V3(), d = new V3(), sd = new V3();
    let yaw = 0;
    ups.push((g3) => {
      if (A.hand && !FRONT) grip2(g3, 0.45, P);
      else if (A.hand) grip(g3, A.wrK, A.hdK, 0.5, P);
      else offs(jget(g3, A.key, P), A);
      if (withBar && A.hand) P.y += 3.6;                                              // lat barının gözü
      d.subVectors(C, P); const dl = d.length(); if (dl > 1e-5) d.multiplyScalar(1 / dl); else d.set(0, 1, 0);
      if (hdl) {
        hdl.position.copy(P);
        if (kind === 'cuff') { if (g3[knK]) { sd.subVectors(g3[A.key] || P, g3[knK]); if (sd.lengthSq() > 1e-6) hdl.quaternion.setFromUnitVectors(Y_, sd.normalize()); } }
        else { hdl.quaternion.setFromUnitVectors(Y_, d); P.addScaledVector(d, eye); }
      }
      // makara düzlemi kabloyu içersin (dikey eksende döner)
      h.subVectors(P, C); h.y = 0;
      if (h.lengthSq() > 0.25) yaw = Math.atan2(-h.z, h.x);
      if (pul) pul.rotation.y = yaw;
      e.set(Math.cos(yaw), 0, -Math.sin(yaw));
      const px = (P.x - C.x) * e.x + (P.z - C.z) * e.z, py = P.y - C.y, dd = Math.hypot(px, py);
      const pos = L.pos;
      pos[0] = P.x; pos[1] = P.y; pos[2] = P.z;
      if (dd <= Rw + 0.05) { for (let i = 1; i < N; i++) { pos[i * 3] = C.x; pos[i * 3 + 1] = C.y; pos[i * 3 + 2] = C.z; } }
      else {
        const be = Math.atan2(py, px), al = Math.acos(Rw / dd);
        const t1 = be + al, t2 = be - al, up1 = Math.sin(t1) >= Math.sin(t2);
        const t0 = up1 ? t1 : t2, w = up1 ? 1 : -1, step = 1.75 / (ARC - 1);
        for (let i = 0; i < ARC; i++) {
          const th = t0 + w * i * step, cx = Math.cos(th) * Rw, cy = Math.sin(th) * Rw, j = (i + 1) * 3;
          pos[j] = C.x + e.x * cx; pos[j + 1] = C.y + cy; pos[j + 2] = C.z + e.z * cx;
        }
      }
      L.attr.needsUpdate = true;
    });
  };

  /* landmine: zemin pivotu (taban, menteşe, kovan) → bilekler → %18 öte: kovan + plaka */
  B.landmine = (pr) => {
    const from = pr.from || [16, 182], F = toV(from[0], from[1], 0);
    F.y = Math.max(F.y, 2.6);
    const Bs = Rig(root);
    Bs.add(rboxG(18, 1.4, 18, 2, 0.4), 'metal', [F.x, 0.7, F.z]);
    for (const dx of [-6.4, 6.4]) for (const dz of [-6.4, 6.4]) Bs.add(cylG(0.7, 0.6, 6), 'chrome', [F.x + dx, 1.6, F.z + dz]);
    Bs.add(cylG(2.0, Math.max(0.4, F.y - 1.4), 14), 'frame', [F.x, 1.4 + Math.max(0.4, F.y - 1.4) / 2, F.z]);
    for (const s of [-1, 1]) Bs.add(boxG(5, 5.6, 0.9), 'frame', [F.x, F.y + 0.6, F.z + s * 3.4]);
    Bs.add(cylG(0.9, 8.8, 10), 'chrome', [F.x, F.y, F.z], AXZ);
    Bs.done();
    const sleeve = dyn(cylG(2.5, 11, 16).translate(0, 6.5, 0), 'metal');
    const bar = dyn(unitY(cylG(1.25, 1, 12)), 'metal');
    const E = Rig(root);
    E.add(cylG(2.0, 18, 16), 'chrome', null, AXZ);
    E.add(cylG(3.0, 1.4, 18), 'chrome', [0, 0, -9.7], AXZ);
    plateZ(E, pr.r || 12, 4.2, -4.6, 1);
    E.add(cylG(2.8, 2.2, 16), 'chrome', [0, 0, -1.3], AXZ);
    E.add(cylG(2.2, 0.8, 14), 'chrome', [0, 0, 9.2], AXZ);
    const end = E.done(), G = new V3(), d = new V3();
    ups.push((g3) => {
      grip2(g3, 0.45, G); d.subVectors(G, F);
      let Lh = d.length(); if (Lh < 1) { d.set(1, 0, 0); Lh = 1; } else d.multiplyScalar(1 / Lh);
      const Le = Lh * 1.18;
      sleeve.position.copy(F); sleeve.quaternion.setFromUnitVectors(Y_, d);
      bar.position.copy(F); bar.quaternion.copy(sleeve.quaternion); bar.scale.y = Math.max(1, Le - 8);
      end.position.copy(F).addScaledVector(d, Le); end.quaternion.setFromUnitVectors(Z_, d);
    });
  };

  /* sled: bacak presi ayak plakası (45° itiş yönüne dik) + taşıyıcı + ağırlık boynuzları; iki ray ilk karede sabitlenir */
  B.sled = (pr) => {
    const A = spec(pr, 'toe'), n = new V3(Math.SQRT1_2, Math.SQRT1_2, 0), a = new V3(Math.SQRT1_2, -Math.SQRT1_2, 0);
    const SP = Rig(root);                                                             // yerel X = plaka boyu (a), Y = itiş (n)
    SP.add(rboxG(30, 4, 40, 1.6, 0.6), 'frame');
    SP.add(rboxG(26, 0.8, 34, 0.8, 0.3), 'pad', [0, -2.3, 0]);
    for (const s of [-1, 1]) SP.add(boxG(30.4, 0.9, 1.2), 'chrome', [0, -1.6, s * 19.6]);
    SP.add(boxG(1.8, 2.8, 36), 'metal', [14.2, -3.2, 0]);
    SP.add(boxG(22, 3.2, 30), 'metal', [2, 3.6, 0]);
    for (const s of [-1, 1]) {
      SP.add(boxG(6, 3, 3), 'metal', [15, 4.5, s * 16]);
      SP.add(cylG(2.4, 7, 14), 'chrome', [18, 4.5, s * 16]);
      SP.add(cylG(1.7, 12, 12), 'chrome', [0, 5.2, s * 24], AXZ);
      SP.add(cylG(11, 3.2, 28), 'plate', [0, 5.2, s * 25.4], AXZ);
      SP.add(torG(10.2, 0.9, 6, 32), 'plate', [0, 5.2, s * 25.4]);
      SP.add(cylG(2.6, 3.8, 14), 'chrome', [0, 5.2, s * 25.4], AXZ);
    }
    const plate = SP.done(); plate.rotation.z = -PI / 4;
    const rails = [-1, 1].map(() => { const m = dyn(cylG(1.5, 80, 12), 'chrome'); m.quaternion.setFromUnitVectors(Y_, n); return m; });
    const posts = [0, 1, 2, 3].map(() => dyn(unitY(boxG(3.6, 1, 3.6)), 'frame'));
    const bars = [0, 1].map(() => dyn(boxG(4, 4, 38), 'frame'));
    const feet = [0, 1].map(() => { const R = Rig(root); footBar(R, 0, 0, 40, false); return R.done(); });
    const c = new V3(), Q = new V3(), Lo = new V3(), Up = new V3();
    let init = false;
    ups.push((g3) => {
      offs(jget(g3, A.key, c), A);
      if (!FRONT) c.z = 0;
      c.addScaledVector(a, 7).addScaledVector(n, 3.6);
      plate.position.copy(c);
      if (!init) {
        init = true;
        Q.copy(c).addScaledVector(a, 18).addScaledVector(n, 4.5);
        Lo.copy(Q).addScaledVector(n, -35); Up.copy(Q).addScaledVector(n, 45);
        for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; rails[i].position.copy(Q).addScaledVector(n, 5); rails[i].position.z = s * 16; }
        const ends = [Lo, Up];
        for (let j = 0; j < 2; j++) {
          const E = ends[j], hgt = Math.max(0.5, E.y - 2.6);
          bars[j].position.set(E.x, Math.max(2, E.y), 0);
          for (let i = 0; i < 2; i++) { const p = posts[j * 2 + i]; p.position.set(E.x, 2.6, i ? 16 : -16); p.scale.y = hgt; }
          feet[j].position.set(E.x, 0, 0);
        }
      }
    });
  };

  /* seat: kalçaya bağlı oturak — minder, kontrplak, bağlantı plakası, zemine inen direk ve haç ayak */
  B.seat = (pr) => {
    const A = spec(pr, 'hip'), ST = Rig(root);
    ST.add(rboxG(46, 6.4, 30, 3, 0.8), 'pad', [-1, -3.2, 0]);
    ST.add(boxG(46.6, 0.45, 0.45), 'pad', [-1, -0.9, 14.6]);
    ST.add(boxG(46.6, 0.45, 0.45), 'pad', [-1, -0.9, -14.6]);
    ST.add(boxG(42, 1.4, 26), 'frame', [-1, -7.1, 0]);
    ST.add(boxG(14, 1.2, 14), 'metal', [-1, -8.4, 0]);
    for (const dx of [-5, 5]) for (const dz of [-5, 5]) ST.add(cylG(0.55, 0.4, 6), 'chrome', [-1 + dx, -9.2, dz]);
    const seat = ST.done(); if (FRONT) seat.rotation.y = -HP;
    const post = dyn(unitY(boxG(4.4, 1, 4.4)), 'metal');
    const collar = dyn(boxG(6.2, 2.6, 6.2), 'chrome');
    const FR = Rig(root); footBar(FR, 0, 0, 34, true); FR.add(rboxG(6.6, 2.6, 30, 1.1, 0.4), 'metal', [0, 1.3, 0]);
    const foot = FR.done(); if (FRONT) foot.rotation.y = -HP;
    const c = new V3();
    ups.push((g3) => {
      offs(jget(g3, A.key, c), A);
      const top = c.y - 7, dx = FRONT ? 0 : -1, dz = FRONT ? -1 : 0, hgt = Math.max(0.5, top - 9 - 2.6);
      seat.position.set(c.x, top, c.z);
      post.position.set(c.x + dx, 2.6, c.z + dz); post.scale.y = hgt;
      collar.position.set(c.x + dx, 2.6 + hgt * 0.62, c.z + dz);
      foot.position.set(c.x + dx, 0, c.z + dz);
    });
  };

  /* bench: düz sehpa — yuvarlak kenarlı minder, kontrplak, omurga profili, iki ayak, ayak barları, payandalar.
     Ön görünümde dz: [ön, arka] verilirse bank derinlik (X) boyunca uzanır (sırtüstü yatış), x = yanal merkez */
  B.bench = (pr) => {
    const along = FRONT && Array.isArray(pr.dz);
    let par = SF;
    if (along) { par = new THREE.Group(); par.position.z = (pr.x != null ? pr.x : 120) - CX; root.add(par); }
    const R = Rig(par), x0 = along ? pr.dz[0] : (pr.x != null ? pr.x : 56) - CX, w = along ? pr.dz[1] - pr.dz[0] : pr.w || 108, top = FL - (pr.y != null ? pr.y : 136), xc = x0 + w / 2;
    R.add(rboxG(w, 6.2, 26, 3, 0.9), 'pad', [xc, top - 3.1, 0]);
    for (const s of [-1, 1]) R.add(boxG(w - 7, 0.45, 0.45), 'pad', [xc, top - 0.95, s * 12.55]);
    R.add(boxG(w - 4, 1.6, 22), 'frame', [xc, top - 7.0, 0]);
    const railY = top - 7.8 - 1.8;
    R.add(boxG(w - 18, 3.6, 6), 'metal', [xc, railY, 0]);
    for (const lx of [x0 + 14, x0 + w - 14]) {
      const legTop = railY - 1.8, legH = legTop - 2.6;
      if (legH > 1) R.add(boxG(4.4, legH, 4.4), 'metal', [lx, 2.6 + legH / 2, 0]);
      footBar(R, lx, 0, 30, false);
      for (const s of [-1, 1]) R.add(cylG(0.6, 0.5, 6), 'chrome', [lx, legTop - 2.2, s * 2.45], AXZ);
      if (legH > 14) { const dir = lx < xc ? 1 : -1; R.tube(new V3(lx, legTop - 10, 0), new V3(lx + dir * 9, railY - 1.6, 0), 0.9, 'metal', 8); }
    }
    R.done();
  };

  /* rect: h<10 → döşemeli oturak (gerekirse direkli), zemine basıyorsa plyo kutusu, havadaysa dik ped (göğüs/sırt) */
  B.rect = (pr) => {
    if (pr.x == null || pr.y == null || !pr.w || !pr.h) return;
    const x0 = pr.x - CX, w = pr.w, h = pr.h, top = FL - pr.y, bot = top - h, xc = x0 + w / 2, D = 36, zc = FRONT ? -6 : 0;
    const R = Rig(SF);
    if (h < 10) {
      R.add(rboxG(w, h, D, Math.min(3, h / 2.3), Math.min(0.8, h / 6)), 'pad', [xc, top - h / 2, zc]);
      for (const s of [-1, 1]) R.add(boxG(w - 5, 0.4, 0.4), 'pad', [xc, top - 0.9, zc + s * (D / 2 - 0.35)]);
      R.add(boxG(w - 4, 1.4, D - 6), 'frame', [xc, bot - 0.7, zc]);
      if (bot > 6) {
        const xs = w > 70 ? [x0 + 16, x0 + w - 16] : [xc];
        for (const px of xs) {
          R.add(boxG(14, 1.2, 14), 'metal', [px, bot - 2.0, zc]);
          const hgt = bot - 2.6 - 2.6;
          if (hgt > 0.5) R.add(boxG(4.4, hgt, 4.4), 'metal', [px, 2.6 + hgt / 2, zc]);
          R.add(boxG(6, 2.4, 6), 'chrome', [px, 2.6 + hgt * 0.7, zc]);
          footBar(R, px, zc, Math.min(w * 0.8, 34), true); footBar(R, px, zc, D * 0.8, false);
        }
      }
    } else if (bot <= 3) {
      const bh = h - 2.6;
      R.add(rboxG(w, bh, D, 1.8, 0.6), 'frame', [xc, bh / 2, zc]);
      R.add(rboxG(w + 0.2, 2.8, D + 0.2, 1.3, 0.5), 'pad', [xc, h - 1.4, zc]);
      for (const s of [-1, 1]) R.add(rboxG(Math.min(16, w * 0.34), 3.4, 0.7, 1.6, 0.2), 'metal', [xc, bh * 0.66, zc + s * (D / 2 + 0.12)]);
      for (const ex of [-1, 1]) for (const ez of [-1, 1]) R.add(boxG(3.2, 2.2, 3.2), 'pad', [xc + ex * (w / 2 - 1.4), 1.1, zc + ez * (D / 2 - 1.4)]);
      R.add(boxG(w + 0.15, 0.4, D + 0.15), 'metal', [xc, bh * 0.33, zc]);
    } else {
      const dz = Math.min(26, D);
      R.add(rboxG(w, h, dz, Math.min(3, w / 2.4, h / 2.4), 0.7), 'pad', [xc, top - h / 2, zc]);
      R.add(boxG(1.6, Math.max(1, h - 3), 18), 'frame', [x0 + w + 0.8, top - h / 2, zc]);
      const px = x0 + w + 5.2, ym = top - h / 2;
      R.add(boxG(4.4, 3.4, 4.2), 'metal', [x0 + w + 3.2, ym, zc]);
      if (ym > 4) R.add(boxG(4.2, ym + 1.7 - 2.6, 4.2), 'metal', [px, 2.6 + (ym + 1.7 - 2.6) / 2, zc]);
      footBar(R, px, zc, 26, true); footBar(R, px, zc, 28, false);
    }
    R.done();
  };

  /* line: p1→p2 kiriş. w≥7 → döşemeli sırtlık/ped (alt yüzde taşıyıcı levha + zemin direği), w<7 → çift çelik profil */
  B.line = (pr) => {
    if (!pr.p1 || !pr.p2) return;
    const A0 = S(pr.p1[0], pr.p1[1]), B0 = S(pr.p2[0], pr.p2[1]), w = pr.w || 6;
    if (w < 7) {                                                                      // çelik profil zemine değiyorsa ayak barının üstünde bitsin
      const t0 = Math.max(2.4, w * 0.75), fy = 2.6 + t0 * 0.5;
      const lo0 = A0.y < B0.y ? A0 : B0, hi0 = lo0 === A0 ? B0 : A0;
      if (lo0.y < fy && hi0.y > fy + 1) lo0.lerp(hi0, (fy - lo0.y) / (hi0.y - lo0.y));
    }
    const d = B0.clone().sub(A0), L = d.length(); if (L < 0.5) return;
    d.divideScalar(L);
    const ang = Math.atan2(d.y, d.x), mid = A0.clone().add(B0).multiplyScalar(0.5);
    const nU = new V3(-d.y, d.x, 0);
    if (Math.abs(nU.y) > 0.3 ? nU.y > 0 : nU.x > 0) nU.negate();                      // alt / arka yüz
    const lo = A0.y < B0.y ? A0 : B0, hi = lo === A0 ? B0 : A0;
    const R = Rig(SF);
    if (w >= 7) {
      const th = w * 0.8;
      R.add(rboxG(L + w * 0.5, th, 24, Math.min(3, th / 2.3), 0.8), 'pad', mid, [0, 0, ang]);
      for (const s of [-1, 1]) R.add(boxG(L + w * 0.5 - 5, 0.4, 0.4), 'pad', mid.clone().addScaledVector(nU, -(th / 2 - 0.9)).setZ(s * 11.6), [0, 0, ang]);
      R.add(boxG(L * 0.9, 1.6, 19), 'frame', mid.clone().addScaledVector(nU, th / 2 + 0.8), [0, 0, ang]);
      for (const t of [0.2, 0.8]) for (const s of [-1, 1]) R.add(cylG(0.55, 0.5, 6), 'chrome', A0.clone().lerp(B0, t).addScaledVector(nU, th / 2 + 1.75).setZ(s * 6), [0, 0, ang]);
      if (lo.y > 8) {
        const sp = lo.clone().lerp(hi, 0.22).addScaledVector(nU, th / 2 + 1.8);
        if (sp.y > 6) {
          R.add(boxG(6, 2.4, 8), 'metal', sp, [0, 0, ang]);
          R.add(boxG(4, sp.y - 2.6, 4), 'metal', [sp.x, 2.6 + (sp.y - 2.6) / 2, 0]);
          footBar(R, sp.x, 0, 26, false);
        }
      }
    } else {
      const t = Math.max(2.4, w * 0.75);
      for (const s of [-1, 1]) {
        R.add(boxG(t, L, t), 'frame', mid.clone().setZ(s * 9), [0, 0, ang - HP]);
        R.add(boxG(t + 0.4, 0.8, t + 0.4), 'pad', hi.clone().addScaledVector(d, hi === B0 ? 0.4 : -0.4).setZ(s * 9), [0, 0, ang - HP]);
      }
      for (const e of [A0, B0]) R.add(boxG(t * 0.9, t * 0.9, 18 + t), 'frame', e);
      for (const s of [-1, 1]) R.add(cylG(0.5, 0.5, 6), 'chrome', mid.clone().setZ(s * (9 + t / 2 + 0.2)), AXZ);
      if (lo.y < 2.6 + t * 0.5 + 0.5) footBar(R, lo.x, 0, 26, false);
    }
    R.done();
  };

  /* wall: duvar paneli (x-6..x), süpürgelik, üst başlık, kenar çıtaları, panel derzleri */
  B.wall = (pr) => {
    const R = Rig(SF), x = (pr.x != null ? pr.x : 90) - CX, H = FL - 10, xc = x - 3;
    R.add(boxG(6, H, 140), 'frame', [xc, H / 2, 0]);
    for (const s of [-1, 1]) R.add(boxG(1.1, 6, 140), 'metal', [xc + s * 3.55, 3, 0]);
    R.add(boxG(7.2, 1.4, 141.4), 'chrome', [xc, H + 0.7, 0]);
    for (const s of [-1, 1]) R.add(boxG(7.2, H, 1.2), 'chrome', [xc, H / 2, s * 70.6]);
    for (const y of [58, 116]) for (const s of [-1, 1]) R.add(boxG(0.3, 0.5, 140), 'metal', [xc + s * 3.05, y, 0]);
    R.done();
  };

  /* door: kapı kasası (Z ±40 dikmeler, üst kasa), pervazlar, menteşeler; yanlarda duvar parçaları */
  B.door = (pr) => {
    const R = Rig(SF), x = (pr.x != null ? pr.x : 84) - CX, xs = x - 3.5, H = FL - 21;
    for (const s of [-1, 1]) {
      R.add(boxG(7, H, 6), 'chrome', [xs, H / 2, s * 43]);
      R.add(boxG(1.6, H, 1.2), 'metal', [xs, H / 2, s * 39.5]);
      for (const f of [-1, 1]) R.add(boxG(0.8, H + 4, 9), 'chrome', [xs + f * 3.9, (H + 4) / 2, s * 44.5]);
      R.add(boxG(6, FL - 10, 24), 'frame', [xs, (FL - 10) / 2, s * 58]);
    }
    R.add(boxG(7, 5, 92), 'chrome', [xs, H + 2.5, 0]);
    R.add(boxG(1.6, 1.2, 80), 'metal', [xs, H - 0.6, 0]);
    R.add(boxG(6, FL - 10 - H - 5, 92), 'frame', [xs, (FL - 10 + H + 5) / 2, 0]);
    for (const y of [24, 82, 140]) R.add(cylG(0.75, 3.4, 8), 'metal', [x - 0.4, y, -39.6]);
    R.add(boxG(0.4, 4.4, 1.3), 'metal', [xs, 76, 39.9]);
    R.done();
  };

  /* wallF (ön): figürün arkasında duvar (X ≈ -14), 2D x 70..170 yanal aralığı */
  B.wallF = () => {
    const R = Rig(SF), H = FL - 10, xc = 120 - CX;
    R.add(rboxG(100, H, 6, 4, 0.8), 'frame', [xc, H / 2, 17]);
    R.add(boxG(100, 6, 1.2), 'metal', [xc, 3, 13.4]);
    R.add(boxG(101, 1.4, 7.4), 'chrome', [xc, H + 0.6, 17]);
    for (const y of [60, 120]) R.add(boxG(99, 0.5, 0.3), 'metal', [xc, y, 13.9]);
    R.done();
  };

  /* rails: Smith/kafes — X = x1, x2 ve Z ±48'de dört krom kılavuz, taban çerçevesi, üst kirişler, tamponlar */
  B.rails = (pr) => {
    const R = Rig(SF), X1 = (pr.x1 != null ? pr.x1 : 104) - CX, X2 = (pr.x2 != null ? pr.x2 : 146) - CX;
    const H = FL - 10, xm = (X1 + X2) / 2, span = Math.abs(X2 - X1);
    for (const x of [X1, X2]) for (const z of [-48, 48]) {
      R.add(cylG(1.5, H - 9.6, 12), 'chrome', [x, 3.2 + (H - 9.6) / 2 + 1.6, z]);
      R.add(boxG(5, 3.2, 5), 'metal', [x, 4.8, z]);
      R.add(boxG(5, 3.2, 5), 'metal', [x, H - 5.2, z]);
      R.add(cylG(2.7, 4.2, 14), 'pad', [x, 8.5, z]);
      for (let i = 0; i < 4; i++) R.add(cylG(0.55, 0.5, 6), 'chrome', [x + (i % 2 ? 1.6 : -1.6), i < 2 ? 4.8 : H - 5.2, z - Math.sign(z) * 2.55], AXZ);
    }
    for (const z of [-48, 48]) { R.add(rboxG(span + 22, 3.2, 6.4, 1.2, 0.4), 'frame', [xm, 1.6, z]); R.add(boxG(span + 8, 3.6, 5), 'frame', [xm, H - 1.8, z]); }
    for (const x of [X1, X2]) { R.add(rboxG(6.4, 3.2, 104, 1.2, 0.4), 'frame', [x, 1.6, 0]); R.add(boxG(5, 3.6, 101), 'frame', [x, H - 1.8, 0]); }
    for (const x of [X1, X2]) for (const z of [-52.6, 52.6]) rubberCaps(R, x, 1.8, z, 6.8, 3.6, 1.6);
    R.done();
  };

  /* mat: zemin minderi (192×1.2×56), iç pano */
  B.mat = () => {
    const R = Rig(SF), xc = 120 - CX;
    R.add(rboxG(192, 1.2, 56, 6, 0.4), 'accent', [xc, 0.6, 0]);
    R.add(rboxG(182, 0.3, 46, 4, 0.1), 'accent', [xc, 1.25, 0]);
    R.done();
  };

  /* bar: barfiks — Z boyunca bar, Z ±45 dikmeler, bağlantı plakaları + cıvatalar, ayaklar, payandalar */
  B.bar = (pr) => {
    const R = Rig(SF), X = (pr.x != null ? pr.x : 124) - CX, Y = FL - (pr.y != null ? pr.y : 14), top = Y + 6;
    R.add(cylG(1.45, 96, 16), 'metal', [X, Y, 0], AXZ);
    for (const z of [-26, -22, -18, -14, 14, 18, 22, 26]) R.add(cylG(1.58, 0.5, 14), 'plate', [X, Y, z], AXZ);
    for (const s of [-1, 1]) {
      const z = s * 45;
      R.add(cylG(1.9, 0.9, 14), 'chrome', [X, Y, s * 48.4], AXZ);
      R.add(boxG(5, top - 2.6, 5), 'frame', [X, 2.6 + (top - 2.6) / 2, z]);
      R.add(boxG(5.6, 0.9, 5.6), 'chrome', [X, top + 0.45, z]);
      R.add(boxG(8, 7, 1.4), 'metal', [X, Y, z - s * 3.2]);
      for (const dx of [-2.4, 2.4]) for (const dy of [-2.4, 2.4]) R.add(cylG(0.6, 0.5, 6), 'chrome', [X + dx, Y + dy, z - s * 4.1], AXZ);
      footBar(R, X, z, 62, true);
      const hg = Math.min(Y * 0.45, 70);
      for (const e of [-1, 1]) R.tube(new V3(X + e * 25, 2.6, z), new V3(X + e * 2.6, hg, z), 1.25, 'frame', 10);
    }
    R.done();
  };

  /* pbars: paralel bar — X boyunca iki bar (Z ±22), her birinde iki dikme, taban kirişleri */
  B.pbars = (pr) => {
    const R = Rig(SF), X1 = (pr.x1 != null ? pr.x1 : 104) - CX, X2 = (pr.x2 != null ? pr.x2 : 176) - CX, Y = FL - (pr.y != null ? pr.y : 106);
    const Lb = Math.abs(X2 - X1), xm = (X1 + X2) / 2;
    for (const z of [-22, 22]) {
      R.add(cylG(2.0, Lb, 16), 'metal', [xm, Y, z], AXX);
      for (const x of [X1, X2]) R.add(sphG(2.15, 12, 8), 'pad', [x, Y, z]);
      for (const px of [X1 + 8, X2 - 8]) {
        R.add(boxG(5.2, 3.6, 5.2), 'metal', [px, Y - 3.4, z]);
        const hgt = Y - 5.2 - 2.8;
        if (hgt > 0.5) R.add(boxG(4.2, hgt, 4.2), 'frame', [px, 2.8 + hgt / 2, z]);
      }
      R.add(rboxG(Lb - 4, 2.8, 6.4, 1.2, 0.4), 'frame', [xm, 1.4, z]);
    }
    for (const px of [X1 + 8, X2 - 8]) { R.add(rboxG(6.4, 2.8, 50, 1.2, 0.4), 'frame', [px, 1.4, 0]); for (const s of [-1, 1]) rubberCaps(R, px, 1.6, s * 25.8, 6.8, 3.2, 1.6); }
    R.done();
  };

  /* tread: koşu bandı — bant, yan raylar + basamak şeritleri, makaralar, motor kapağı, dikmeler, konsol, tutamaklar */
  B.tread = () => {
    const R = Rig(SF), x = (v) => v - CX;
    R.add(rboxG(158, 1.3, 38, 0.6, 0.3), 'pad', [x(119), 0.65, 0]);
    for (const s of [-1, 1]) {
      R.add(rboxG(176, 3.6, 7, 1.4, 0.5), 'frame', [x(126), 1.8, s * 23.5]);
      R.add(boxG(150, 0.4, 5), 'metal', [x(118), 3.8, s * 23.5]);
      R.tube(L3(210, 9, s * 26), L3(199, 100, s * 26), 2.0, 'frame', 12);
      R.tube(L3(199, 92, s * 26), L3(160, 92, s * 26), 1.5, 'metal', 12);
      R.add(cylG(1.95, 18, 14), 'pad', [x(172), 92, s * 26], AXX);
      R.add(sphG(1.7, 10, 8), 'chrome', [x(160), 92, s * 26]);
    }
    for (const xx of [41, 197]) R.add(cylG(1.25, 41, 14), 'chrome', [x(xx), 1.3, 0], AXZ);
    R.add(rboxG(5, 3.6, 54, 1.6, 0.5), 'frame', [x(37.5), 1.8, 0]);
    R.add(rboxG(24, 10, 54, 3.2, 0.8), 'frame', [x(207), 5, 0]);
    R.add(boxG(10, 0.5, 30), 'metal', [x(205), 10.2, 0]);
    R.tube(L3(201, 95, -26), L3(201, 95, 26), 1.6, 'frame', 12);
    const ca = -0.5;
    R.add(rboxG(15, 10, 58, 2.6, 0.7), 'frame', [x(197), 104, 0], [0, 0, ca]);
    R.add(boxG(0.5, 6.4, 34), 'plate', rotZ(x(197), 104, -7.6, 0.6, ca), [0, 0, ca]);
    R.add(cylG(0.9, 2.2, 8), 'chrome', rotZ(x(197), 104, -7.7, -3.4, ca, 20), [0, 0, ca - HP]);
    R.done();
  };

  /* rower: kürek makinesi — alüminyum ray, ayak takozları, volan gövdesi (dönen kapak), ekran kolu; oturak kalçayı izler */
  B.rower = () => {
    const R = Rig(SF), x = (v) => v - CX, HX = x(214), HY = FL - 150;
    R.add(rboxG(166, 3.6, 8, 1, 0.4), 'chrome', [x(132), 4.2, 0]);
    R.add(boxG(2.4, 3.2, 9), 'pad', [x(50.5), 7.6, 0]);
    footBar(R, x(54), 0, 30, false);
    R.add(cylG(14, 14, 40), 'frame', [HX, HY, 0], AXZ);
    for (const s of [-1, 1]) {
      R.add(torG(13.4, 1.0, 8, 44), 'metal', [HX, HY, s * 7]);
      for (const rr of [10, 7]) R.add(torG(rr, 0.35, 5, 36), 'chrome', [HX, HY, s * 7.05]);
    }
    R.beam(L3(214, HY - 12, 0), L3(212, 2.6, 0), 8, 10, 'frame');
    footBar(R, x(213), 0, 44, false);
    R.add(boxG(16, 6, 9), 'frame', [x(204), 5.2, 0]);
    R.tube(L3(214, HY + 13, 0), L3(204, 74, 0), 1.2, 'metal', 10);
    R.add(rboxG(2.4, 9, 12, 1, 0.4), 'plate', [x(203), 77, 0], [0, 0, -0.25]);
    R.add(boxG(0.4, 6.4, 9), 'chrome', rotZ(x(203), 77, -1.3, 0, -0.25), [0, 0, -0.25]);
    R.add(boxG(3, 2.6, 4), 'chrome', [x(200.4), HY + 3, 0]);
    // ayak takozları: 2D (186,146)→(190,176) çizgisi boyunca
    const fA = S(186, 146), fB = S(190, 176), fm = fA.clone().add(fB).multiplyScalar(0.5), fang = Math.atan2(fB.y - fA.y, fB.x - fA.x);
    for (const s of [-1, 1]) {
      const p = fm.clone().setZ(s * 7.6);
      R.add(rboxG(24, 4.0, 9, 1.2, 0.4), 'metal', p, [0, 0, fang]);
      R.add(boxG(4.8, 1.4, 9.6), 'pad', p.clone().add(new V3(-2.6, 0.2, 0)), [0, 0, fang]);
      R.add(boxG(6, 2.4, 9.4), 'pad', fB.clone().add(new V3(-2.4, 2, s * 7.6)));
    }
    R.beam(L3(205, 8, 0), fB.clone().add(new V3(0, 2, 0)), 4, 18, 'frame');
    R.done();
    // dönen volan kapağı
    const SPN = Rig(root);
    SPN.add(cylG(3.0, 0.8, 18), 'chrome', [0, 0, 7.6], AXZ);
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3; SPN.add(boxG(9, 1.6, 0.5), 'metal', [Math.cos(a) * 5.4, Math.sin(a) * 5.4, 7.5], [0, 0, a]); }
    const spin = SPN.done(); spin.position.set(HX, HY, 0);
    // oturak (ray üzerinde kayar)
    const ST = Rig(root);
    ST.add(rboxG(28, 4.2, 22, 2, 0.6), 'pad', [0, 3.7, 0]);
    ST.add(boxG(18, 1.6, 10), 'metal', [0, 0.8, 0]);
    for (const dx of [-6, 6]) for (const s of [-1, 1]) ST.add(cylG(1.2, 1.6, 10), 'chrome', [dx, -1.4, s * 5], AXZ);
    const seat = ST.done();
    const G = new V3(), Hc = new V3(HX, HY, 0);
    let last = -1, acc = 0;
    ups.push((g3) => {
      seat.position.set(g3.hip ? g3.hip.x : 0, 6.0, 0);
      grip2(g3, 0.45, G); const Ln = G.distanceTo(Hc);
      if (last >= 0) acc += Math.abs(Ln - last) * 0.16;
      last = Ln; spin.rotation.z = -acc;
    });
  };

  /* bisiklet ortak: pedal kolları (dönen göbek) + yatay kalan pedallar; açısal birikim döndürülür */
  function crankset(BB, ringZ, armZ) {
    const RT = Rig(root);
    RT.add(torG(8.4, 0.65, 6, 44), 'chrome', [0, 0, ringZ]);
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5; RT.add(boxG(7.2, 1.3, 0.9), 'metal', [Math.cos(a) * 3.8, Math.sin(a) * 3.8, ringZ - 0.2], [0, 0, a]); }
    RT.add(rboxG(17.5, 2.2, 1.4, 1.0, 0.3), 'metal', [8, 0, armZ]);
    RT.add(rboxG(17.5, 2.2, 1.4, 1.0, 0.3), 'metal', [-8, 0, -armZ]);
    RT.add(cylG(1.6, armZ * 2 + 1.6, 12), 'metal', null, AXZ);
    for (const s of [-1, 1]) RT.add(cylG(1.9, 0.6, 12), 'chrome', [0, 0, s * (armZ + 0.9)], AXZ);
    const rot = RT.done(); rot.position.copy(BB);
    const ped = [1, -1].map((s) => {
      const P = Rig(root);
      P.add(cylG(0.7, 2.0, 8), 'chrome', [0, 0, s * 1.0], AXZ);
      P.add(boxG(6.4, 1.5, 5.4), 'metal', [0, -1.6, s * 2.2]);                    // gövde ayakkabının altında (yanal ~9)
      P.add(boxG(6.8, 0.5, 5.8), 'chrome', [0, -0.6, s * 2.2]);
      return P.done();
    });
    let prev = null, acc = 0;
    const fd = new V3();
    return (g3) => {
      const a = g3.anR; if (!a) return acc;
      // pedal mili ayak tabanında, parmak kökünün altında: bilek + 8 ayak boyunca + 3,5 tabana doğru
      let px = a.x, py = a.y;
      if (g3.toeR && g3.heelR) { fd.subVectors(g3.toeR, g3.heelR); fd.z = 0; if (fd.lengthSq() > 1e-6) { fd.normalize(); px += fd.x * 8 + fd.y * 3.5; py += fd.y * 8 - fd.x * 3.5; } }
      const th = Math.atan2(py - BB.y, px - BB.x);
      rot.rotation.z = th;
      const cx = Math.cos(th) * 16, cy = Math.sin(th) * 16;
      ped[0].position.set(BB.x + cx, BB.y + cy, armZ + 0.7);
      ped[1].position.set(BB.x - cx, BB.y - cy, -armZ - 0.7);
      if (prev != null) { let dt = th - prev; dt = ((dt + PI) % TAU + TAU) % TAU - PI; acc += dt; }
      prev = th;
      return acc;
    };
  }
  function bikeWheel(c, r, rear) {
    const W = Rig(root);
    W.add(torG(r - 1.45, 1.45, 10, 60), 'pad');
    W.add(torG(r - 3.1, 0.75, 6, 60), 'metal');
    W.add(torG(r - 2.6, 0.5, 5, 60), 'chrome');
    W.add(cylG(1.5, 8.6, 12), 'chrome', null, AXZ);
    for (const s of [-1, 1]) W.add(cylG(2.6, 0.6, 16), 'chrome', [0, 0, s * 3.0], AXZ);
    W.add(cylG(0.45, 2.4, 6), 'chrome', [0, r - 4.4, 0]);
    if (rear) for (let i = 0; i < 5; i++) W.add(cylG(3.8 - i * 0.45, 0.45, 18), 'chrome', [0, 0, 3.8 + i * 0.7], AXZ);
    const obj = W.done(); obj.position.copy(c);
    const n = 20, sp = dynLine(n * 2, obj, true);
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n, s = i % 2 ? 1 : -1, a2 = a + s * 0.35, j = i * 6;
      sp.pos[j] = Math.cos(a) * 2.4; sp.pos[j + 1] = Math.sin(a) * 2.4; sp.pos[j + 2] = s * 3.0;
      sp.pos[j + 3] = Math.cos(a2) * (r - 3.6); sp.pos[j + 4] = Math.sin(a2) * (r - 3.6); sp.pos[j + 5] = 0;
    }
    sp.attr.needsUpdate = true;
    return obj;
  }
  function saddle(R, c) {                                                             // c: sele alt merkezi; üst ≈ c.y + 2.3
    const s = new THREE.Shape();
    s.moveTo(13, 0); s.quadraticCurveTo(13, 1.6, 8, 2.2); s.quadraticCurveTo(0, 3.2, -6, 6.6); s.quadraticCurveTo(-11, 8, -11.5, 4);
    s.lineTo(-11.5, -4); s.quadraticCurveTo(-11, -8, -6, -6.6); s.quadraticCurveTo(0, -3.2, 8, -2.2); s.quadraticCurveTo(13, -1.6, 13, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: true, bevelThickness: 0.7, bevelSize: 0.7, bevelSegments: 2, curveSegments: 6 });
    g.rotateX(-HP);
    R.add(g, 'pad', c);
    for (const z of [-1.8, 1.8]) R.tube(c.clone().add(new V3(-8, -1.2, z * 1.2)), c.clone().add(new V3(8, -1.2, z * 0.6)), 0.35, 'chrome', 6);
    R.add(boxG(4.2, 1.4, 3.4), 'metal', c.clone().add(new V3(0, -1.6, 0)));
  }
  function seatPost(R, BB, SC) {                                                      // sele borusu üst düğümü, sele yüksekliği ayarlı
    const sd = SC.clone().sub(BB).normalize(), SC3 = SC.clone().addScaledVector(sd, -7);
    const top = SC3.clone().addScaledVector(sd, (60.6 - SC3.y) / Math.max(0.2, sd.y));
    R.tube(SC3.clone().addScaledVector(sd, -3), top, 1.15, 'chrome', 10);
    R.tube(SC3.clone().addScaledVector(sd, -1.2), SC3.clone().addScaledVector(sd, 0.6), 1.9, 'metal', 12);
    saddle(R, new V3(top.x + 0.6, 61.0, 0));
    return SC3;
  }

  /* bike: yol bisikleti — 2D konumlarında tekerler (teller, kaset), boru gövde, maşa, sele, drop gidon, zincir */
  B.bike = () => {
    const R = Rig(SF);
    const RA = S(76, 160), FA = S(194, 160), BB = S(136, 160), SC = S(110, 122), HT = S(172, 104);
    const fd = FA.clone().sub(HT).normalize(), HB = HT.clone().addScaledVector(fd, 12);
    const SC3 = seatPost(R, BB, SC);
    R.tube(BB, SC3, 1.5, 'frame', 12);
    R.tube(SC3, HT.clone().addScaledVector(fd, 2.5), 1.3, 'frame', 12);
    R.tube(BB, HB.clone().addScaledVector(fd, -1.5), 1.75, 'frame', 12);
    R.tube(HT.clone().addScaledVector(fd, -1.2), HB.clone().addScaledVector(fd, 1.2), 2.0, 'frame', 14);
    for (const e of [HT.clone().addScaledVector(fd, -1.0), HB.clone().addScaledVector(fd, 1.0)]) R.tube(e.clone().addScaledVector(fd, -0.6), e.clone().addScaledVector(fd, 0.6), 2.35, 'chrome', 14);
    R.add(boxG(3.4, 2.2, 8.6), 'frame', HB.clone().addScaledVector(fd, 2.2), [0, 0, Math.atan2(fd.y, fd.x) + HP]);
    for (const s of [-1, 1]) {
      R.tube(BB.clone().setZ(s * 2.0), RA.clone().setZ(s * 3.7), 0.85, 'frame', 8);
      R.tube(SC3.clone().setZ(s * 1.4), RA.clone().setZ(s * 3.7), 0.75, 'frame', 8);
      R.tube(HB.clone().addScaledVector(fd, 2.4).setZ(s * 3.0), FA.clone().setZ(s * 3.7), 0.95, 'frame', 8);
      R.add(boxG(2.6, 2.6, 0.8), 'metal', RA.clone().setZ(s * 3.9));
      R.add(boxG(2.6, 2.6, 0.8), 'metal', FA.clone().setZ(s * 3.9));
    }
    R.add(cylG(2.3, 7.6, 16), 'metal', BB, AXZ);
    R.add(boxG(2.8, 4.2, 1.6), 'metal', RA.clone().add(new V3(3, -7, 5.4)));
    R.add(cylG(0.9, 1.4, 10), 'chrome', RA.clone().add(new V3(3, -5, 6.2)), AXZ);
    // gidon: gövde, üst bar (sargı), droplar, manetler
    const bc = S(172, 96.5);
    R.tube(HT.clone().addScaledVector(fd, -1.6), bc, 1.25, 'metal', 10);
    R.add(cylG(1.75, 4.4, 14), 'metal', bc, AXZ);
    R.add(cylG(1.25, 34, 14), 'pad', bc, AXZ);
    for (const s of [-1, 1]) {
      const c = bc.clone().add(new V3(0, -5.2, s * 17));
      R.add(torG(5.2, 1.25, 8, 18, PI), 'pad', c, [0, 0, -HP]);
      const e0 = c.clone().add(new V3(0, -5.2, 0));
      R.tube(e0, e0.clone().add(new V3(-5, 0, 0)), 1.25, 'pad', 12);
      R.add(cylG(1.35, 0.6, 12), 'chrome', e0.clone().add(new V3(-5.2, 0, 0)), AXX);
      R.add(rboxG(4.4, 3.2, 2.6, 1.2, 0.4), 'pad', c.clone().add(new V3(4.7, 2.2, 0)), [0, 0, -0.5]);
      R.add(boxG(0.8, 6.2, 1.0), 'chrome', c.clone().add(new V3(5.9, -1.6, 0)), [0, 0, 0.12]);
    }
    R.done();
    // zincir (sabit çizgi, yakın yan)
    const ch = [], zc = 5.2, rr = 8.4, rc = 3.8;
    ch.push([BB.x, BB.y + rr], [RA.x, RA.y + rc]);
    for (let i = 1; i <= 8; i++) { const a = HP + i * PI / 8; ch.push([RA.x + Math.cos(a) * rc, RA.y + Math.sin(a) * rc]); }
    ch.push([BB.x, BB.y - rr]);
    for (let i = 1; i <= 10; i++) { const a = -HP + i * PI / 10; ch.push([BB.x + Math.cos(a) * rr, BB.y + Math.sin(a) * rr]); }
    const cl = dynLine(ch.length, SF);
    ch.forEach((q, i) => { cl.pos[i * 3] = q[0]; cl.pos[i * 3 + 1] = q[1]; cl.pos[i * 3 + 2] = zc; });
    cl.attr.needsUpdate = true;
    const wR = bikeWheel(RA, 23, true), wF = bikeWheel(FA, 23, false);
    const crank = crankset(BB, zc, 7.0);
    ups.push((g3) => { const acc = crank(g3); wR.rotation.z = acc * 2.6; wF.rotation.z = acc * 2.6; });
  };

  /* ebike: kondisyon bisikleti — taban + dengeleyiciler, kutu profil gövde, krom volan (döner), kayış kapağı, konsol, boynuz gidon */
  B.ebike = () => {
    const R = Rig(SF);
    const BB = S(136, 160), SC = S(110, 122), FP = S(172, 100), FW = S(186, 156);
    R.add(rboxG(118, 3.2, 6.4, 1.2, 0.4), 'frame', S(138, 182.4));
    for (const xx of [84, 192]) {
      R.add(rboxG(7, 3.4, 48, 1.5, 0.5), 'metal', S(xx, 182.3));
      for (const s of [-1, 1]) R.add(cylG(1.7, 1.2, 12), 'pad', S(xx, 183.4, s * 21));
    }
    for (const s of [-1, 1]) R.add(cylG(2.2, 2, 14), 'chrome', S(197, 180.6, s * 25.4), AXZ);
    const SC3 = seatPost(R, BB, SC);
    R.beam(S(100, 182), BB, 5, 4.4, 'frame');
    R.beam(BB, FP, 5.4, 4.6, 'frame');
    R.beam(BB, SC3, 4.6, 4.2, 'frame');
    R.beam(SC3, S(172, 110), 3.8, 3.6, 'frame');
    for (const s of [-1, 1]) { R.beam(S(194, 182, s * 4.4), FW.clone().setZ(s * 4.4), 3.0, 2.6, 'frame'); R.beam(BB.clone().setZ(s * 4.4), FW.clone().setZ(s * 4.4), 3.0, 2.4, 'frame'); }
    R.add(cylG(2.6, 11, 14), 'metal', FW, AXZ);
    const ga = Math.atan2(FW.y - BB.y, FW.x - BB.x);
    R.add(rboxG(BB.distanceTo(FW) + 18, 16, 2.2, 7, 0.6), 'frame', BB.clone().lerp(FW, 0.5).setZ(5.3), [0, 0, ga]);
    R.add(cylG(2.2, 3.4, 16), 'pad', S(160, 109.5));
    R.add(cylG(1.0, 2.4, 8), 'chrome', S(160, 111.6));
    R.add(rboxG(8, 2.4, 6, 1, 0.4), 'metal', FW.clone().add(new V3(-3, 19.6, 0)));
    R.add(cylG(1.4, 3.2, 10), 'pad', SC3.clone().add(new V3(-3.4, -1.2, 0)), AXX);
    // gidon + konsol
    const hb = S(171, 100.6);
    R.add(cylG(1.4, 36, 14), 'metal', hb, AXZ);
    for (const s of [-1, 1]) {
      const a = hb.clone().setZ(s * 18), b = hb.clone().add(new V3(12, 4.6, s * 16));
      R.add(sphG(1.45, 10, 8), 'metal', a);
      R.tube(a, b, 1.5, 'pad', 12);
      R.add(sphG(1.6, 10, 8), 'chrome', b);
    }
    R.tube(FP, S(176, 94), 1.3, 'metal', 10);
    R.add(rboxG(9, 6.4, 15, 1.6, 0.5), 'plate', S(177, 92), [0, 0, 0.35]);
    R.add(boxG(0.4, 4.4, 11), 'chrome', rotZ(177 - CX, FL - 92, -4.6, 0.3, 0.35), [0, 0, 0.35]);
    R.done();
    // volan (döner)
    const FWg = Rig(root);
    FWg.add(cylG(18, 3.8, 44), 'chrome', null, AXZ);
    FWg.add(torG(17.4, 1.15, 8, 52), 'metal');
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5; FWg.add(cylG(3.2, 3.95, 18), 'plate', [Math.cos(a) * 10.5, Math.sin(a) * 10.5, 0], AXZ); }
    FWg.add(cylG(3.4, 5.4, 18), 'metal', null, AXZ);
    FWg.add(cylG(1.4, 6.6, 8), 'chrome', null, AXZ);
    const fw = FWg.done(); fw.position.copy(FW);
    const crank = crankset(BB, 3.4, 7.8);
    ups.push((g3) => { fw.rotation.z = crank(g3) * 3.2; });
  };

  /* water: yarı saydam su yüzeyi (2D y = 92) + kulvar şamandıraları */
  B.water = () => {
    const Y = FL - 92;
    const wm = own(new THREE.MeshBasicMaterial({ color: ctx.waterColor != null ? ctx.waterColor : 0x2f6bed, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
    const plane = new THREE.Mesh(own(new THREE.PlaneGeometry(320, 180)), wm);
    plane.rotation.x = -HP; plane.position.set(0, Y, 0); plane.renderOrder = 2; plane.castShadow = false; plane.receiveShadow = false;
    SF.add(plane);
    const R = Rig(SF);
    for (const z of [-48, 48]) for (let i = 0; i < 40; i++) R.add(cylG(1.7, 3.6, 12), i % 2 ? 'chrome' : 'accent', [-156 + i * 8, Y + 0.3, z], AXX);
    R.done();
    for (const z of [-48, 48]) { const l = dynLine(2, SF); l.pos.set([-160, Y + 0.3, z, 160, Y + 0.3, z]); l.attr.needsUpdate = true; }
  };

  /* rope: atlama ipi — iki sapın arasındaki eksen çevresinde dönen U (pose.rp: ipin orta noktasının açısı; 0 = baş üstü,
     180 = ayak altı). Yandan bakınca bacakları geride kalan bir yay (eller önde döner, orta nokta gecikir), önden kemer. */
  B.rope = () => {
    const N = 40, L = dynLine(N);
    const hs = [0, 1].map(() => {
      const R = Rig(root);
      R.add(cylG(1.35, 8.4, 12, 1.2), 'pad');
      for (const s of [-1, 1]) R.add(cylG(1.55, 0.8, 12), 'chrome', [0, s * 4.5, 0]);
      R.add(cylG(0.5, 1.6, 6), 'chrome', [0, 5.5, 0]);
      return R.done();
    });
    const K = [['wrR', 'hdR'], ['wrL', 'hdL']], FEET = ['toeR', 'toeL', 'heelR', 'heelL'];
    const c = new V3(), f = new V3(), u = new V3(), P0 = new V3(), P3 = new V3();
    const LAG = 0.62, RX = 40;
    ups.push((g3, g2, pose) => {
      const rp = ((pose && pose.rp != null ? pose.rp : g2 && g2.rp) || 0) * PI / 180;
      for (let i = 0; i < 2; i++) {
        grip(g3, K[i][0], K[i][1], 0.5, c); handDir(g3, K[i][0], K[i][1], f);
        u.set(f.y, -f.x, 0); if (u.lengthSq() < 1e-6) u.set(0, 1, 0); u.normalize(); if (u.y < 0) u.negate();
        hs[i].position.copy(c); hs[i].quaternion.setFromUnitVectors(Y_, u);
        (i ? P3 : P0).copy(c).addScaledVector(u, 5.6);
      }
      const head = g3.head, hip = g3.hip;
      let yb = 1e9;
      for (let i = 0; i < FEET.length; i++) { const q = g3[FEET[i]]; if (q && q.y < yb) yb = q.y; }
      if (yb > 1e8) yb = 0;
      yb = Math.max(0.7, yb - 2.5);
      const hx = (P0.x + P3.x) / 2, hy = (P0.y + P3.y) / 2, hz = (P0.z + P3.z) / 2, zh = Math.abs(P0.z - P3.z) / 2;
      const yt = (head ? head.y : (hip ? hip.y + 60 : 150)) + 22, ru = Math.max(20, yt - hy), rd = Math.max(20, hy - yb);
      const pos = L.pos;
      for (let i = 0; i < N; i++) {
        const t = i / (N - 1), a = PI * t, sa = Math.sin(a), ca = Math.cos(a);
        const fr = Math.pow(sa, 0.45), ph = rp + LAG * (1 - sa);                         // sapların yanı önde, orta nokta geride
        const dx = Math.sin(ph), dy = Math.cos(ph), ry = dy >= 0 ? ru : rd;
        const zw = zh + 5 * sa, zr = hz + (ca >= 0 ? 1 : -1) * Math.sqrt(Math.abs(ca)) * zw;  // önden U: yanlar sap hizasında, orta yanal geçer
        const bx = P0.x + (P3.x - P0.x) * t, by = P0.y + (P3.y - P0.y) * t, bz = P0.z + (P3.z - P0.z) * t, j = i * 3;
        pos[j] = bx + (hx + RX * dx - bx) * fr;
        pos[j + 1] = Math.max(0.4, by + (hy + ry * dy - by) * fr);
        pos[j + 2] = bz + (zr - bz) * fr;
      }
      L.attr.needsUpdate = true;
    });
  };

  /* ---------- makineler: pec deck, kollu pres/çekiş, abdüksiyon, basamak, kayak ergometresi, baldır yükü ---------- */
  // dikey ağırlık yığını (x, z merkez; h yükseklik; w × d plaka): dikmeler, kılavuzlar, plakalar, üst/alt kiriş
  function stack(R, x, z, h, w, d) {
    const np = Math.max(4, Math.min(12, Math.floor((h - 14) / 2.2)));
    for (const s of [-1, 1]) { R.add(boxG(3.6, h, 3.6), 'frame', [x, 2.6 + h / 2, z + s * (d / 2 + 2.2)]); R.add(cylG(0.5, h - 6, 8), 'chrome', [x, 2.6 + h / 2, z + s * (d / 2 - 2)]); }
    for (let i = 0; i < np; i++) R.add(boxG(w, 1.8, d), 'plate', [x, 4.4 + i * 2.1, z]);
    R.add(boxG(w + 0.6, 1.4, d + 0.6), 'chrome', [x, 4.4 + np * 2.1 + 0.2, z]);
    R.add(boxG(w + 2, 3, d + 8.8), 'frame', [x, 2.6 + h + 1.5, z]);
    R.add(boxG(w + 2, 1.6, d + 8.8), 'frame', [x, 3.4, z]);
  }
  const beam = (w, d) => dyn(unitY(boxG(w, 1, d)), 'metal');
  const span = (obj, a, b) => { obj.scale.y = Math.max(0.3, aim(obj, a, b, Y_)); };
  function handleY(len) {                                                             // dikey (Y) tutamak: lastik + uç kapakları
    const H = Rig(root); H.add(cylG(1.3, len, 12), 'pad');
    for (const s of [-1, 1]) H.add(cylG(1.55, 0.8, 12), 'chrome', [0, s * (len / 2 + 0.4), 0]);
    return H.done();
  }

  /* pecdeck (ön): oturak, sırt pedi, arkada kolon + ağırlık yığını, omuzların üstünde iki pivot. Pivottan yatay kol, oradan
     inen dikme; dikey kol pedi ön kolun kapanma yanında (pedi iterek kapatır), elde dikey tutamak.
     rev: ters pec deck — kişi makineye dönük, göğüs pedi önde, kol yerine tutamak (kollar yana açılır). x, y: leğen (2D) */
  B.pecdeck = (pr) => {
    if (!FRONT) return;
    const zc = (pr.x != null ? pr.x : 120) - CX, hipY = FL - (pr.y != null ? pr.y : 142), shY = hipY + 43, seatTop = hipY - 7;
    const rev = !!pr.rev, sd = rev ? 1 : -1, pivY = shY + 36, colX = sd * 26, stX = sd * 39;
    const G = new THREE.Group(); G.position.z = zc; root.add(G);
    const R = Rig(G);
    R.add(rboxG(30, 6, 32, 2.6, 0.8), 'pad', [5, seatTop - 3, 0]);
    R.add(boxG(26, 1.4, 26), 'frame', [5, seatTop - 6.7, 0]);
    const ph = seatTop - 7.4 - 2.6;
    if (ph > 1) R.add(boxG(4.6, ph, 4.6), 'metal', [5, 2.6 + ph / 2, 0]);
    footBar(R, 5, 0, 34, false);
    const bTop = rev ? shY + 2 : shY + 7, bBot = rev ? shY - 32 : seatTop + 3, bH = bTop - bBot, bX = rev ? 13.5 : -13.2;
    R.add(rboxG(6, bH, 28, 2.6, 0.8), 'pad', [bX, bBot + bH / 2, 0]);
    R.add(boxG(1.6, bH - 4, 20), 'frame', [bX + sd * 3.8, bBot + bH / 2, 0]);
    R.add(boxG(Math.abs(colX - bX), 4, 4), 'frame', [(colX + bX) / 2, bBot + bH * 0.5, 0]);
    R.add(boxG(6.4, pivY + 2 - 2.6, 6.4), 'frame', [colX, 2.6 + (pivY + 2 - 2.6) / 2, 0]);
    R.add(boxG(Math.abs(colX) + 3, 4.4, 5), 'frame', [colX / 2, pivY + 2, 0]);
    R.add(boxG(5, 4, 36), 'frame', [0, pivY + 2, 0]);
    for (const s of [-1, 1]) { R.add(cylG(2.8, 6, 16), 'chrome', [0, pivY - 1, s * 15.4]); R.add(cylG(1.4, 1.2, 10), 'metal', [0, pivY - 4.6, s * 15.4]); }
    stack(R, stX, 0, pivY - 14, 9, 14);
    R.add(boxG(Math.abs(stX - 5) + 8, 2.6, 6.4), 'frame', [(stX + 5) / 2, 1.3, 0]);
    footBar(R, stX, 0, 36, false); footBar(R, colX, 0, 30, false);
    R.done();
    const arms = [beam(3.2, 2.6), beam(3.2, 2.6)], drops = [beam(2.6, 2.6), beam(2.6, 2.6)], grips = [handleY(8), handleY(8)];
    const pads = rev ? null : [0, 1].map(() => {
      const P = Rig(root); P.add(cylG(3.4, 22, 22), 'pad');
      for (const s of [-1, 1]) P.add(torG(2.6, 0.8, 8, 22), 'pad', [0, s * 11, 0], [HP, 0, 0]);
      return P.done();
    });
    const pv = [new V3(0, pivY - 5, zc + 15.4), new V3(0, pivY - 5, zc - 15.4)];
    const d = new V3(), t = new V3(), pc = new V3(), top = new V3(), fa = new V3(), hc = new V3(), E = new V3();
    ups.push((g3) => {
      for (let i = 0; i < 2; i++) {
        const S0 = i ? 'L' : 'R', sg = i ? -1 : 1, sh = g3['sh' + S0], el = g3['el' + S0], wr = g3['wr' + S0];
        if (!sh || !el || !wr) continue;
        grip(g3, 'wr' + S0, 'hd' + S0, 0.5, hc);
        grips[i].position.copy(hc);
        if (pads) {
          d.subVectors(el, sh); d.y = 0; if (d.lengthSq() < 1e-6) d.set(0, 0, sg); d.normalize();
          t.set(sg * d.z, 0, -sg * d.x);                                              // kapanma yönü (ön / orta hat)
          fa.subVectors(wr, el); if (fa.lengthSq() < 1e-6) fa.set(0, 1, 0); fa.normalize();
          pc.lerpVectors(el, wr, 0.5).addScaledVector(t, 6.4);
          pads[i].position.copy(pc); pads[i].quaternion.setFromUnitVectors(Y_, fa);
          top.copy(pc).addScaledVector(fa, 12);
        } else top.copy(hc).addScaledVector(Y_, 4.6);
        E.set(top.x, pv[i].y, top.z);
        span(arms[i], pv[i], E); span(drops[i], E, top);
      }
    });
  };

  /* lever (yan): plaka yüklemeli kol makinesi — tepedeki pivot (piv, 2D) ile kolon (col, 2D x) arası kiriş; iki bağımsız kol
     pivottan yumruktaki yatay tutamağa iner (Z ±24, omuzların dışında), kolda ağırlık boynuzu ve plaka */
  B.lever = (pr) => {
    if (FRONT || !pr.piv) return;
    const P = S(pr.piv[0], pr.piv[1]), cX = (pr.col != null ? pr.col : pr.piv[0] - 40) - CX, ZL = 24, R = Rig(root);
    R.add(cylG(1.7, 2 * ZL + 6, 14), 'metal', P, AXZ);
    for (const s of [-1, 1]) R.add(cylG(3.0, 3.6, 16), 'chrome', [P.x, P.y, s * ZL], AXZ);
    const topY = P.y + 3.4, ch = topY + 2.2 - 2.6;
    R.add(boxG(6.4, ch, 6.4), 'frame', [cX, 2.6 + ch / 2, 0]);
    R.add(boxG(Math.abs(cX - P.x) + 6.4, 4.4, 6.4), 'frame', [(cX + P.x) / 2, topY, 0]);
    R.add(boxG(5, 5.4, 9), 'chrome', [P.x, P.y + 1.6, 0]);
    footBar(R, cX, 0, 44, false); footBar(R, cX, 0, 30, true);
    R.done();
    const arms = [beam(3.4, 2.4), beam(3.4, 2.4)];
    const hdl = [1, -1].map((s) => {
      const G = Rig(root);
      G.add(cylG(1.15, 13.4, 12), 'metal', [0, 0, s * 18], AXZ);
      G.add(cylG(1.6, 7.6, 14), 'pad', [0, 0, s * 16.4], AXZ);
      G.add(cylG(1.85, 0.8, 14), 'chrome', [0, 0, s * 12.2], AXZ);
      G.add(cylG(1.8, 3.2, 12), 'chrome', [0, 0, s * ZL], AXZ);
      return G.done();
    });
    const horns = [1, -1].map((s) => {
      const G = Rig(root);
      // ağırlık boynuzu kolun pivottaki göbeğinde (plaka pivotla eş merkezli: yüzün önünde değil)
      G.add(cylG(1.3, 8.4, 12), 'chrome', [0, 0, s * (ZL + 4)], AXZ);
      G.add(cylG(9, 2.4, 28), 'plate', [0, 0, s * (ZL + 4.6)], AXZ);
      G.add(torG(8.4, 0.7, 6, 28), 'plate', [0, 0, s * (ZL + 4.6)]);
      G.add(cylG(2.3, 3.0, 14), 'chrome', [0, 0, s * (ZL + 4.6)], AXZ);
      return G.done();
    });
    const c = new V3(), e = new V3(), pv = new V3(), acc = [0, 0];
    ups.push((g3) => {
      for (let i = 0; i < 2; i++) {
        const S0 = i ? 'L' : 'R', s = i ? -1 : 1;
        if (!g3['wr' + S0]) continue;
        acc[i] = Math.atan2(g3['wr' + S0].x - P.x, P.y - g3['wr' + S0].y);
        grip(g3, 'wr' + S0, 'hd' + S0, 0.5, c);
        hdl[i].position.set(c.x, c.y, 0);
        pv.set(P.x, P.y, s * ZL); e.set(c.x, c.y, s * ZL);
        span(arms[i], pv, e);
        horns[i].position.copy(pv); horns[i].rotation.z = -acc[i];                   // kol döndükçe plaka da döner
      }
    });
  };

  /* abd (ön): kalça abdüksiyon/addüksiyon makinesi — sırt pedi, oturak altında pivot gövdesi; her bacakta pivottan kol,
     dizin dış (inner: iç) yanında uyluk pedi, ayak altında basamak; oturak yanında el tutamakları. x, y: leğen (2D) */
  B.abd = (pr) => {
    if (!FRONT) return;
    const zc = (pr.x != null ? pr.x : 120) - CX, hipY = FL - (pr.y != null ? pr.y : 120), shY = hipY + 43, inner = !!pr.inner;
    const seatTop = hipY - 4, armY = seatTop - 13;
    const G = new THREE.Group(); G.position.z = zc; root.add(G);
    const R = Rig(G);
    const bBot = seatTop + 3, bTop = shY + 4, bH = bTop - bBot;
    R.add(rboxG(6, bH, 30, 2.6, 0.8), 'pad', [-13.4, bBot + bH / 2, 0]);
    R.add(boxG(1.6, bH - 4, 22), 'frame', [-17.2, bBot + bH / 2, 0]);
    const ph = bBot + bH * 0.6 - 2.6;
    R.add(boxG(4.4, ph, 4.4), 'metal', [-20.4, 2.6 + ph / 2, 0]);
    R.add(boxG(4.4, 4, 4.4), 'frame', [-18.8, bBot + bH * 0.6, 0]);
    R.add(boxG(33, 3.6, 5), 'frame', [-4, seatTop - 9.4, 0]);
    footBar(R, -20.4, 0, 40, false);
    R.add(boxG(38, 2.6, 6.4), 'frame', [-1, 1.3, 0]);
    R.add(rboxG(13, 6, 22, 1.6, 0.5), 'frame', [11, armY, 0]);
    R.add(boxG(4.4, armY - 3 - 2.6, 4.4), 'metal', [11, 2.6 + (armY - 3 - 2.6) / 2, 0]);
    footBar(R, 11, 0, 30, false);
    for (const s of [-1, 1]) R.add(cylG(2.2, 8.6, 14), 'chrome', [11, armY, s * 6]);
    R.done();
    const parts = [0, 1].map(() => ({
      arm: beam(3.2, 2.6), post: beam(2.6, 2.6), drop: beam(2.6, 2.6), hpost: beam(2.2, 2.2), hstub: beam(2.2, 2.2),
      pad: (() => { const P = Rig(root); P.add(rboxG(17, 11, 3.8, 1.8, 0.7), 'pad'); P.add(boxG(13, 7, 1.0), 'metal', [0, 0, -2.4]); return P.done(); })(),
      rest: (() => { const P = Rig(root); P.add(rboxG(14, 1.6, 14, 0.7, 0.3), 'pad'); P.add(boxG(12, 1.2, 12), 'metal', [0, -1.4, 0]); return P.done(); })(),
      handle: (() => { const P = Rig(root); P.add(cylG(1.3, 9, 12), 'pad', null, AXX); for (const s of [-1, 1]) P.add(cylG(1.55, 0.8, 12), 'chrome', [s * 4.9, 0, 0], AXX); return P.done(); })(),
    }));
    const u = new V3(), no = new V3(), C = new V3(), A = new V3(), Pv = new V3(), F = new V3(), q = new V3(), h = new V3();
    ups.push((g3) => {
      for (let i = 0; i < 2; i++) {
        const S0 = i ? 'L' : 'R', sg = i ? -1 : 1, hp = g3['hip' + S0], kn = g3['kn' + S0], an = g3['an' + S0], o = parts[i];
        if (!hp || !kn || !an) continue;
        u.subVectors(kn, hp); u.y = 0; if (u.lengthSq() < 1e-6) u.set(1, 0, 0); u.normalize();
        no.set(-u.z * sg, 0, u.x * sg); if (inner) no.negate();                    // ped tarafı (dış ya da iç)
        C.copy(kn).addScaledVector(u, -4).addScaledVector(no, 7.8);
        const yaw = Math.atan2(-u.z, u.x);
        o.pad.position.copy(C); o.pad.rotation.set(0, (-u.z * no.x + u.x * no.z) > 0 ? yaw + PI : yaw, 0);  // arka levha bacağın tersinde
        A.set(C.x, armY, C.z); Pv.set(11, armY, zc + sg * 6);
        span(o.arm, Pv, A);
        q.set(C.x, C.y - 5.5, C.z); span(o.post, A, q);
        const fy = an.y - 5.4;
        q.copy(an).addScaledVector(no, 7.8); q.y = fy; span(o.drop, A, q);
        F.copy(an).addScaledVector(u, 4.5).addScaledVector(no, 2.4); F.y = fy;
        o.rest.position.copy(F); o.rest.rotation.set(0, yaw, 0);
        if (g3['wr' + S0]) {                                                          // oturak yanındaki tutamak
          grip(g3, 'wr' + S0, 'hd' + S0, 0.5, h);
          o.handle.position.copy(h);
          A.copy(h); A.y -= 1.2; q.set(h.x, Math.min(h.y - 2, seatTop - 7.6), h.z); span(o.hpost, A, q);
          F.copy(q); F.z = zc + sg * 24; span(o.hstub, q, F);
        }
      }
    });
  };

  /* steps (yan): basamaklı merdiven makinesi — basan ayağın basamağı onunla aşağı-geri kayar. Basan ayak = merdiven çizgisine
     (en alt basamaktaki bilekten rise/run eğimle) en yakın bilek; kalkan ayak çizginin üstünden geçer. Uçta iki ayak da
     çizgidedir ve ikisi aynı basamak dizisini verir (sıçrama yok). Yan paneller burun çizgisini izler, tırabzan, konsol. */
  B.steps = (pr) => {
    if (FRONT) return;
    const rise = pr.rise || 21, run = pr.run || 26, xa = (pr.x != null ? pr.x : 120) - CX, NS = 6, W = 34, R = Rig(root);
    const xT = xa + 18 + 4 * run, yT = 4 * rise + 4;
    const sp = new THREE.Shape();
    sp.moveTo(xa - 16, 0); sp.lineTo(xT + 8, 0); sp.lineTo(xT + 8, yT); sp.lineTo(xT, yT); sp.lineTo(xa + 18, 4); sp.lineTo(xa - 16, 4); sp.lineTo(xa - 16, 0);
    for (const s of [-1, 1]) R.add(new THREE.ExtrudeGeometry(sp, { depth: 1.8, bevelEnabled: false }), 'frame', [0, 0, s * (W / 2 + 1.2) - 0.9]);
    for (const s of [-1, 1]) R.add(boxG(5, yT + 6, 5), 'frame', [xT + 11.5, (yT + 6) / 2, s * (W / 2 + 0.5)]);
    R.add(boxG(5, 5, W + 6), 'frame', [xT + 11.5, yT + 3.5, 0]);
    R.add(boxG(5, 8, W + 6), 'frame', [xT + 11.5, 4, 0]);
    R.add(rboxG(16, 2.4, W + 4, 1, 0.4), 'frame', [xT + 4, yT + 1.2, 0]);
    R.add(boxG(xa + 18 - (xa - 16), 1.2, W + 2), 'frame', [xa + 1, 0.6, 0]);
    for (const s of [-1, 1]) {
      const z = s * (W / 2 + 6);
      R.tube(new V3(xa - 14, 4, z), new V3(xa - 14, 92, z), 1.3, 'metal', 10);
      R.tube(new V3(xa - 14, 92, z), new V3(xT + 2, yT + 34, z), 1.6, 'pad', 12);
      R.tube(new V3(xT + 2, yT + 34, z), new V3(xT + 8, yT, z), 1.3, 'metal', 10);
      R.add(boxG(2, 2, 7), 'metal', [xa - 14, 4, s * (W / 2 + 3)]);
    }
    R.tube(new V3(xT + 11.5, yT + 6, 0), new V3(xT + 9, yT + 26, 0), 1.4, 'metal', 10);
    R.add(rboxG(3.6, 9, 18, 1.4, 0.5), 'plate', [xT + 7.5, yT + 29, 0], [0, 0, 0.5]);
    R.add(boxG(0.4, 6, 13), 'chrome', rotZ(xT + 7.5, yT + 29, -1.9, 0, 0.5), [0, 0, 0.5]);
    R.done();
    const treads = [], risers = [];
    for (let k = 0; k < NS; k++) {
      const T = Rig(root);
      T.add(rboxG(run - 0.6, 2.4, W, 0.8, 0.3), 'metal', [0, -1.2, 0]);
      T.add(boxG(run - 2.4, 0.4, W - 3), 'pad', [0, 0.2, 0]);
      for (let j = 1; j < 5; j++) T.add(boxG(0.5, 0.3, W - 4), 'chrome', [-run / 2 + j * run / 5, 0.5, 0]);
      T.add(boxG(1.2, 0.5, W - 2), 'chrome', [run / 2 - 1.2, 0.25, 0]);
      treads.push(T.done());
      risers.push(dyn(boxG(1.4, rise - 2.4, W - 0.8), 'frame'));
    }
    const off = (q) => Math.abs(q.y - (3.5 + (q.x - xa) * rise / run));
    ups.push((g3) => {
      if (!g3.anR || !g3.anL) return;
      const a = off(g3.anR) <= off(g3.anL) ? g3.anR : g3.anL;                         // basan ayak
      const s0 = a.y - 3.5, x0 = a.x + 5;
      for (let k = 0; k < NS; k++) {
        const y = s0 + (k - 1) * rise, x = x0 + (k - 1) * run, vis = y > -1.5 && y < 4 * rise + 1;
        const rh = Math.min(rise - 2.4, y - 2.4);                                    // yükseltici zemine kadar
        treads[k].visible = vis; risers[k].visible = vis && rh > 0.6;
        treads[k].position.set(x, vis ? y : 2, 0);
        risers[k].scale.y = Math.max(0.05, rh / (rise - 2.4));
        risers[k].position.set(x - run / 2 + 0.7, Math.max(0, y - 2.4 - Math.max(0.6, rh) / 2), 0);
      }
    });
  };

  /* skierg (yan): kayak ergometresi — taban + dikey gövde, tepede volan gövdesi (yan kapaklar), arka yüzde iki ip makarası,
     kullanıcıya dönük monitör. İp makaradan tutamağın ön ucuna; tutamak ön kola dik, ileri bakar. x: gövde (2D), y: tepe */
  B.skierg = (pr) => {
    if (FRONT) return;
    const X = (pr.x != null ? pr.x : 142) - CX, top = FL - (pr.y != null ? pr.y : 8), hb = top - 30, R = Rig(root);
    footBar(R, X + 2, 0, 46, false); footBar(R, X + 2, 0, 34, true);
    R.add(rboxG(24, 2.4, 40, 1.2, 0.4), 'frame', [X + 2, 3.8, 0]);
    R.add(rboxG(8, hb - 5, 10, 1.6, 0.5), 'frame', [X, 5 + (hb - 5) / 2, 0]);
    R.add(rboxG(20, 30, 15, 3, 0.8), 'frame', [X + 1, hb + 15, 0]);
    for (const s of [-1, 1]) { R.add(cylG(11, 1, 32), 'metal', [X + 1, hb + 16, s * 7.8], AXZ); R.add(torG(8.6, 0.6, 6, 32), 'chrome', [X + 1, hb + 16, s * 8.4]); }
    for (const s of [-1, 1]) { R.add(torG(1.9, 0.6, 6, 16), 'chrome', [X - 9.4, hb + 2.4, s * 5.5], [0, HP, 0]); R.add(boxG(2.4, 4.4, 3), 'metal', [X - 8.6, hb + 3.6, s * 5.5]); }
    R.tube(new V3(X - 4, hb - 6, 0), new V3(X - 10, hb - 12, 0), 0.9, 'metal', 8);
    R.add(rboxG(2.2, 9, 12, 1, 0.4), 'plate', [X - 11, hb - 13, 0], [0, 0, 0.25]);
    R.done();
    const fl = [new V3(X - 9.4, hb + 0.6, 5.5), new V3(X - 9.4, hb + 0.6, -5.5)], Ls = [dynLine(2), dynLine(2)];
    const hs = [0, 1].map(() => { const H = Rig(root); H.add(cylG(1.5, 9.5, 12), 'pad'); for (const s of [-1, 1]) H.add(cylG(1.75, 0.8, 12), 'chrome', [0, s * 5.1, 0]); H.add(torG(0.9, 0.35, 6, 12), 'chrome', [0, 6.2, 0]); return H.done(); });
    const c = new V3(), fa = new V3(), ax = new V3();
    ups.push((g3) => {
      for (let i = 0; i < 2; i++) {
        const S0 = i ? 'L' : 'R', el = g3['el' + S0]; if (!el || !g3['wr' + S0]) continue;
        grip(g3, 'wr' + S0, 'hd' + S0, 0.5, c);
        fa.subVectors(c, el); if (fa.lengthSq() < 1e-6) fa.set(0, 1, 0); fa.normalize();
        ax.set(1, 0, 0).addScaledVector(fa, -fa.x); if (ax.lengthSq() < 1e-4) ax.set(0, 1, 0).addScaledVector(fa, -fa.y); ax.normalize();
        hs[i].position.copy(c); hs[i].quaternion.setFromUnitVectors(Y_, ax);
        const p = Ls[i].pos;
        p[0] = c.x + ax.x * 6.2; p[1] = c.y + ax.y * 6.2; p[2] = c.z + ax.z * 6.2; p[3] = fl[i].x; p[4] = fl[i].y; p[5] = fl[i].z;
        Ls[i].attr.needsUpdate = true;
      }
    });
  };

  /* yoke (yan): ayakta baldır makinesi — arkada iki krom kılavuz + ağırlık yığını; kızak omuzlarla iner/kalkar, ondan iki
     kol her omzun üstündeki pede (boyun boşta kalır). x: kılavuz (2D) */
  B.yoke = (pr) => {
    if (FRONT) return;
    const RX = (pr.x != null ? pr.x : 98) - CX, R = Rig(root), H = 150;
    for (const s of [-1, 1]) { R.add(cylG(1.1, H, 12), 'chrome', [RX, 2.6 + H / 2, s * 6]); R.add(boxG(5, H + 2, 3.6), 'frame', [RX - 4.2, 2.6 + (H + 2) / 2, s * 11]); }
    R.add(boxG(9, 3.4, 27), 'frame', [RX - 2, H + 4.3, 0]);
    stack(R, RX - 17, 0, H - 34, 9, 14);
    footBar(R, RX - 8, 0, 44, false); footBar(R, RX - 9, 0, 34, true);
    R.done();
    const car = (() => { const C = Rig(root); C.add(rboxG(7, 13, 18, 1.4, 0.4), 'metal'); for (const s of [-1, 1]) C.add(cylG(2.2, 13.4, 12), 'chrome', [0, 0, s * 6]); return C.done(); })();
    const arms = [beam(3, 2.6), beam(3, 2.6)];
    const pads = [0, 1].map(() => { const P = Rig(root); P.add(rboxG(15, 4.6, 8.4, 2, 0.8), 'pad'); P.add(boxG(13, 1.2, 6), 'metal', [0, 2.8, 0]); return P.done(); });
    const pc = new V3(), a0 = new V3(), a1 = new V3();
    ups.push((g3) => {
      let y = null;
      for (let i = 0; i < 2; i++) {
        const sh = g3[i ? 'shL' : 'shR']; if (!sh) continue;
        pc.set(sh.x - 0.5, sh.y + 6.2, sh.z * 0.74);
        pads[i].position.copy(pc); y = pc.y;
        a0.set(pc.x - 6.5, pc.y + 3.2, pc.z); a1.set(RX + 3.5, pc.y + 3.2, (i ? -1 : 1) * 6);
        span(arms[i], a0, a1);
      }
      if (y != null) car.position.set(RX, y + 3.2, 0);
    });
  };

  /* ---------- kur ---------- */
  const errors = [];
  for (const pr of list) { const fn = B[pr.k]; if (fn) { try { fn(pr); } catch (e) { errors.push(pr.k + ': ' + (e && e.message)); try { console.warn('[props3d]', pr.k, e); } catch (_) { } } } }

  return {
    group: root, errors,
    update(g3, g2, pose) {
      if (!g3) return;
      for (let i = 0; i < ups.length; i++) ups[i](g3, g2, pose);
    },
    dispose() {
      if (root.parent) root.parent.remove(root);
      for (let i = 0; i < owned.length; i++) { try { owned[i].dispose(); } catch (e) { /* yut */ } }
      owned.length = 0; ups.length = 0;
    },
  };
}
