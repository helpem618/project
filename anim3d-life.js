/* Forma — 3D figüre canlılık: nefes, kürek kemiği ritmi, mikro salınım
   İnsan bedeni hiç tam durmaz; omuz kuşağı kolla birlikte hareket eder. Bu katman, motorun her karede çözdüğü
   çubuk iskelete küçük, yumuşak ve t'ye göre belirlenimci (aynı t → aynı sonuç; duraklatma/sarma güvenli) hareketler ekler:
   1) Nefes: göğüs/omuz/boyun/baş gövde ekseninde (orta→boyun) en çok 0,35 birim yükselir. Dinlenirken ~3,8 sn,
      efor ≥ 0,9'da ~2,6 sn. İki osilatörün fazörü karıştırılır → faz hiç sıçramaz; nefes alma kısa (~%37), verme uzun.
   2) Skapulohumeral ritim: üst kolun gövdeye göre kalkışı 60°'yi geçince omuz yükselir (170°'de 2,2) ve boyna doğru
      kayar (≤0,8); kol öne uzanınca protraksiyon (≤1,5), dirsek gövdenin arkasındaysa retraksiyon (≤1,3).
   3) Mikro salınım / ağırlık aktarımı: ayakta (iki ayak bileği yerde, gövde dik, kalça dizin üstünde) pelvis ve üst gövde
      yatay düzlemde küçük bir Lissajous çizer (4,7 sn / 6,1 sn) + hafif dikey; tutuşta ve statik harekette ×1,6, yüksek eforda ×0,4.
   4) Baş: boyun çevresinde çok küçük bağımsız öne eğme / yana yatma (|baş−boyun| sabit).
   El/bilek ve ayak bileği/ayak sabittir (ekipman/zemin). Dirsek ve diz, büküm yönünü koruyan 3B iki kemikli IK ile
   yeniden çözülür (kutup = eski orta eklem). Kemik boyları korunur; hedefe uzanılamıyorsa ofset küçültülür, kemik uzamaz.
   Kilitli (düz) ya da tamamen katlanmış uzuvda orta eklem çok hassastır: ofset o yönde yumuşakça kısılır (dirsek/diz
   sıçramaz, kilitli dirsek açılmaz). Çağrı başına bellek ayırmaz: tüm vektörler create() içinde bir kez; aşamalar arası
   sayılar durum nesnesinde taşınır (V8'de sayı kutulama olmasın). Kullanım:
     const life = Life3D.create(THREE, { view: 'side' | 'front', staticMove: bool });
     const { breath } = life.apply(J, t, { e, hold, speed });   // J yerinde değişir; breath ∈ [-1, 1]
   hold sayı da olabilir (0..1, motor yumuşatmak isterse); speed şimdilik kullanılmaz (faz t'ye bağlı kalsın diye). */

const Life3D = (() => {
  const TAU = Math.PI * 2, R2D = 180 / Math.PI;
  const sstep = (a, b, x) => { const u = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return u * u * (3 - 2 * u); };
  // yumuşak tavan: E küçükken ≈1, büyükken E·s → Ec (sürekli, türevlenebilir)
  const softcap = (E, Ec) => { const r = E / Ec, r2 = r * r; return 1 / Math.sqrt(Math.sqrt(1 + r2 * r2)); };

  /* ---- ayarlar (birim ≈ 1,17 cm) ---- */
  const BR_REST = 3.8, BR_HARD = 2.6, BR_RISE = 0.35;          // nefes periyotları (sn) ve yükselme
  const BR_MID = 0.4;                                           // göğüs alt noktası (mid) nefesin bir kısmını alır
  const SC_E0 = 60, SC_E1 = 170, SC_RISE = 2.2, SC_MED = 0.8;   // omuz yükselmesi / boyna doğru kayma
  const SC_PRO = 1.5, SC_RET = 1.3;                             // protraksiyon / retraksiyon
  const SW_AP = 0.24, SW_LAT = 0.32, SW_V = 0.12;               // salınım genlikleri: ön-arka, yan (yatay ≤ 0,40), dikey
  const SW_PA = 4.7, SW_PB = 6.1, SW_PV = 3.3;                  // ortak katı olmayan periyotlar (sn)
  const SW_HOLD = 1.6, SW_HARD = 0.4;                           // tutuş / statik çarpanı, yüksek efor çarpanı
  const AN_FLOOR0 = 6.5, AN_FLOOR1 = 9;                         // ayak bileği yüksekliği: 9 ve üstünde salınım yok (yumuşak geçiş)
  const UP0 = 0.35, UP1 = 0.7;                                  // gövde dikliği (up.y): yatarken/şınavda salınım yok
  const HK0 = 10, HK1 = 22;                                     // kalça dizden bu kadar yüksekse ayakta (otururken salınım yok)
  const HD_NOD = 0.17, HD_TILT = 0.13, HD_PN = 5.3, HD_PT = 7.9;  // baş (≤ 0,22 birim)
  const H_ARM = 1.2, H_LEG = 0.8;   // orta eklemin büküm çizgisine uzaklığı en çok bu kadar değişir (kilitli dirsek/diz açılmasın)
  const KAPPA = 1.0;                // kök–uç mesafesi değişiminin orta ekleme yansıması en çok bu oranda
  const EC_ARM = 1.8, EC_LEG = 1.2; // ofsetin orta eklemde yol açacağı tahmini yer değiştirme tavanı (hassas uzuvda daha da küçük)
  const D_RANGE = 2.5;              // kök–uç mesafesi değişimi üst sınırı
  const MAXD = 2.9;                 // hiçbir eklem bundan fazla yer değiştirmez

  function create(THREE, opts) {
    opts = opts || {};
    const staticMove = !!opts.staticMove;
    const V = () => new THREE.Vector3();
    const up = V(), lat = V(), ant = V(), down = V(), o = V(), q = V(), w = V(), u = V(), n = V(), ad = V(), dp = V();
    const res = { breath: 0.5 };
    // aşamalar arası sayılar (double alanlar yerinde güncellenir)
    const S = { t: 0.5, e: 0.5, hv: 0.5, b: 0.5, rise: 0.5, s: 0.5, disp: 0.5, mc: '' };
    // gövde noktaları ve nefes ağırlıkları — omuzlar kol çözümünde ayrıca ele alınır
    const TRUNK = ['hip', 'mid', 'neck', 'head', 'back'];
    const TRUNK_BR = [0, BR_MID, 1, 1, 1];
    const limb = (root, mid, end, sgn, H, ec0) => ({ root, mid, end, sgn, H, ec0, r0: V(), m0: V(), u0: V(), want: V(),
      l1: 0.5, l2: 0.5, d0: 0.5, dlo: 0.5, dhi: 0.5, fr: 0.5, rs: 0.5, ps: 0.5, ec: 0.5, lo: 0.5, hi: 0.5, ok: false });
    const ARMS = [limb('shR', 'elR', 'wrR', 1, H_ARM, EC_ARM), limb('shL', 'elL', 'wrL', -1, H_ARM, EC_ARM)];
    const LEGS = [limb('hipR', 'knR', 'anR', 1, H_LEG, EC_LEG), limb('hipL', 'knL', 'anL', -1, H_LEG, EC_LEG)];

    /* uzuv analizi (girdi pozundan): boylar, izinli kök–uç mesafesi aralığı ve orta eklemin hassasiyeti */
    function analyze(L, J) {
      const r = J[L.root], m = J[L.mid], e = J[L.end];
      L.ok = !!(r && m && e);
      if (!L.ok) return;
      L.r0.copy(r); L.m0.copy(m);
      const l1 = r.distanceTo(m), l2 = m.distanceTo(e), d0 = r.distanceTo(e);
      L.l1 = l1; L.l2 = l2; L.d0 = d0;
      if (d0 < 1e-6) { L.u0.set(0, 0, 0); L.dlo = d0; L.dhi = d0; L.fr = 0; L.rs = 0; L.ps = 1e3; L.ec = 1e-3; return; }
      L.u0.subVectors(e, r).divideScalar(d0);                    // kökten uca (radyal) yön
      const a = (l1 * l1 - l2 * l2 + d0 * d0) / (2 * d0);
      const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
      const da = 0.5 - (l1 * l1 - l2 * l2) / (2 * d0 * d0);      // da/dd
      const ah = Math.abs(a * da);                                // |dh/dd|·h
      // d değişince orta eklem: |Δ| = |Δd|·sqrt((1−a')² + h'²); düz uzuvda (h→0) sonsuz
      const hd = h > 1e-9 ? ah / h : 1e9;
      L.rs = Math.sqrt((1 - da) * (1 - da) + hd * hd);
      L.fr = KAPPA / Math.sqrt(KAPPA * KAPPA + L.rs * L.rs);      // radyal ofset çarpanı: rs·fr ≤ KAPPA
      L.ps = l2 / d0;                                             // dik ofset → uç çevresinde dönme: |Δorta| ≈ l2/d0 · |Δ|
      L.ec = L.ec0 / Math.max(1, L.ps);                           // katlanmış uzuv: eksen hızlı döner → daha küçük tavan
      const D = Math.min(D_RANGE, L.H * h / (ah + 1e-9));         // |Δh| ≤ H olacak mesafe payı
      L.dlo = Math.max(Math.abs(l1 - l2), d0 - D); L.dhi = Math.min(l1 + l2, d0 + D);
    }

    /* 3B iki kemikli IK: kök R, sabit uç T, kutup L.m0 (eski orta eklem) → out. Büküm kutup tarafında kalır. */
    function ik(L, R, T, out) {
      const l1 = L.l1, l2 = L.l2;
      u.subVectors(T, R);
      let d = u.length();
      if (d < 1e-9) { out.copy(L.m0); return; }
      u.divideScalar(d);
      const dmax = l1 + l2, dmin = Math.abs(l1 - l2);
      if (d > dmax) d = dmax; else if (d < dmin) d = dmin;
      const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
      const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
      n.subVectors(L.m0, R); n.addScaledVector(u, -n.dot(u));
      let nl = n.length();
      if (nl < 1e-9) { n.copy(ant).addScaledVector(u, -ant.dot(u)); nl = n.length(); if (nl < 1e-9) { n.copy(lat).addScaledVector(u, -lat.dot(u)); nl = n.length() || 1; } }
      out.copy(R).addScaledVector(u, a).addScaledVector(n, h / nl);
    }

    /* istenen kök ofsetini (L.want − r0) hassasiyete göre kıs: radyal bileşen × fr, sonra tahmini orta eklem hareketine tavan */
    function shape(L) {
      ad.subVectors(L.want, L.r0);
      const dr = ad.dot(L.u0);
      dp.copy(ad).addScaledVector(L.u0, -dr);
      const s = softcap(dp.length() * L.ps + Math.abs(dr) * L.fr * L.rs, L.ec);
      L.want.copy(L.r0).addScaledVector(dp, s).addScaledVector(L.u0, dr * L.fr * s);
    }

    /* kol: omuz = r0 + S.s·(want − r0); bilekten radyal sınırla, dirseği çöz; en büyük yer değiştirme → S.disp */
    function placeArm(A, J) {
      const sh = J[A.root], el = J[A.mid], wr = J[A.end];
      sh.copy(A.r0).addScaledVector(q.subVectors(A.want, A.r0), S.s);
      q.subVectors(sh, wr);
      const d = q.length();
      if (d > 1e-9) { const dc = d < A.dlo ? A.dlo : d > A.dhi ? A.dhi : d; if (dc !== d) sh.copy(wr).addScaledVector(q, dc / d); }
      ik(A, sh, wr, el);
      S.disp = Math.max(sh.distanceTo(A.r0), el.distanceTo(A.m0));
    }

    /* pelvis ofseti S.s·o iki bacak için uzanılabilir mi? */
    function legsReach(J) {
      for (let i = 0; i < 2; i++) {
        const L = LEGS[i];
        if (!L.ok) continue;
        q.copy(L.r0).addScaledVector(o, S.s).sub(J[L.end]);
        const d = q.length();
        if (d > L.l1 + L.l2 || d < Math.abs(L.l1 - L.l2)) return false;
      }
      return true;
    }

    /* gövde çerçevesi (girdi pozundan): up = orta→boyun, lat = sağ omuz − sol omuz, ant = up × lat (figür +X'e bakar) */
    function trunkFrame(J) {
      up.subVectors(J.neck, J.mid);
      if (up.lengthSq() < 1e-8) up.subVectors(J.neck, J.hip);
      if (up.lengthSq() < 1e-8) up.set(0, 1, 0);
      up.normalize();
      lat.set(0, 0, 0);
      if (J.shR && J.shL) lat.subVectors(J.shR, J.shL);
      if (J.hipR && J.hipL) lat.addScaledVector(q.subVectors(J.hipR, J.hipL), 0.05);
      lat.addScaledVector(up, -lat.dot(up));
      if (lat.lengthSq() < 1e-8) { lat.set(0, 0, 1).addScaledVector(up, -up.z); if (lat.lengthSq() < 1e-8) lat.set(1, 0, 0).addScaledVector(up, -up.x); }
      lat.normalize();
      ant.crossVectors(up, lat).normalize();
      down.subVectors(J.hip, J.neck);
      if (down.lengthSq() < 1e-8) down.copy(up).negate(); else down.normalize();
    }

    /* 1) nefes: iki fazörün (3,8 sn ve 2,6 sn) eforla karışımı; fazı sürekli, nefes alma ~%37, verme ~%63 */
    function breathe() {
      const t = S.t, k = sstep(0, 0.9, S.e);
      const a1 = TAU * t / BR_REST, a2 = TAU * t / BR_HARD;
      const zx = (1 - k) * Math.cos(a1) + k * Math.cos(a2), zy = (1 - k) * Math.sin(a1) + k * Math.sin(a2);
      const amp = Math.min(1, Math.sqrt(zx * zx + zy * zy) / 0.5);  // fazörler zıt düştüğünde yumuşakça söner (faz sıçraması gizli)
      const th = Math.atan2(zy, zx);
      S.b = -Math.cos(th + 0.5 * (1 - Math.cos(th))) * amp;
      S.rise = BR_RISE * 0.5 * (1 + S.b);
    }

    /* 3) mikro salınım → pelvis ofseti o (yalnızca ayakta: iki ayak bileği yerde, gövde dik, kalça dizin üstünde) */
    function sway(J) {
      o.set(0, 0, 0);
      if (S.mc) return;
      const anR = J.anR, anL = J.anL;
      let gate = anR && anL ? (1 - sstep(AN_FLOOR0, AN_FLOOR1, Math.max(anR.y, anL.y))) * sstep(UP0, UP1, up.y) : 0;
      if (gate > 0 && J.knR && J.knL) gate *= sstep(HK0, HK1, J.hip.y - Math.max(J.knR.y, J.knL.y));
      if (!(gate > 0)) return;
      const t = S.t;
      const calm = 1 - (1 - SW_HARD) * sstep(0.55, 0.95, S.e);
      const m = (calm + (SW_HOLD - calm) * (staticMove ? 1 : S.hv)) * gate;
      o.set(SW_AP * Math.sin(TAU * t / SW_PA + 0.7), SW_V * Math.sin(TAU * t / SW_PV + 1.9), SW_LAT * Math.sin(TAU * t / SW_PB + 2.3)).multiplyScalar(m);
      // hassas bacakta (düz/katlanmış) ofseti kıs; sonra her bacak için izinli mesafe penceresi
      let s = 1;
      for (let i = 0; i < 2; i++) {
        const L = LEGS[i];
        if (!L.ok) continue;
        const dr = o.dot(L.u0);
        dp.copy(o).addScaledVector(L.u0, -dr);
        s = Math.min(s, softcap(dp.length() * L.ps + Math.abs(dr) * L.fr * L.rs, L.ec));
      }
      o.multiplyScalar(s);
      for (let i = 0; i < 2; i++) {
        const L = LEGS[i];
        if (!L.ok) continue;
        const dd = q.copy(L.r0).add(o).sub(J[L.end]).length();
        const tg = L.d0 + (dd - L.d0) * L.fr;
        L.lo = Math.max(L.dlo, Math.min(L.d0, tg)); L.hi = Math.min(L.dhi, Math.max(L.d0, tg));
      }
      // sabit sayıda yinelemeli izdüşüm (sürekli): kalça eklemi pencereye itilir, ayak bileği sabit
      for (let it = 0; it < 6; it++) {
        for (let i = 0; i < 2; i++) {
          const L = LEGS[i];
          if (!L.ok) continue;
          q.copy(L.r0).add(o).sub(J[L.end]);
          const d = q.length();
          if (d < 1e-9) continue;
          if (d > L.hi) o.addScaledVector(q, -(d - L.hi) / d);
          else if (d < L.lo) o.addScaledVector(q, (L.lo - d) / d);
        }
      }
      S.s = 1;
      if (!legsReach(J)) {  // kalan ihlal: ofseti uzanılabilir olana dek küçült (kemik asla uzamaz)
        let lo = 0, hi = 1;
        for (let it = 0; it < 18; it++) { S.s = 0.5 * (lo + hi); if (legsReach(J)) lo = S.s; else hi = S.s; }
        o.multiplyScalar(lo);
      }
    }

    /* gövde noktaları: salınım + nefes (aynı vektör iki anahtarda olabilir → bir kez taşı) */
    function moveTrunk(J) {
      for (let i = 0; i < TRUNK.length; i++) {
        const v = J[TRUNK[i]];
        if (!v) continue;
        let dup = false;
        for (let k = 0; k < i; k++) if (J[TRUNK[k]] === v) { dup = true; break; }
        if (dup) continue;
        v.add(o).addScaledVector(up, S.rise * TRUNK_BR[i]);
      }
    }

    /* bacaklar: kalça eklemi pelvisle taşınır, diz yeniden çözülür (ayak bileği sabit) */
    function moveLegs(J) {
      if (!(o.lengthSq() > 0)) return;
      for (let i = 0; i < 2; i++) {
        const L = LEGS[i];
        if (!L.ok) continue;
        const hj = J[L.root];
        hj.copy(L.r0).add(o);
        ik(L, hj, J[L.end], J[L.mid]);
      }
    }

    /* 2) skapulohumeral ritim + omuzlara salınım/nefes, dirsek yeniden çözülür (bilek sabit) */
    function moveArms(J) {
      for (let i = 0; i < 2; i++) {
        const A = ARMS[i];
        if (!A.ok) continue;
        A.want.copy(A.r0).add(o).addScaledVector(up, S.rise);
        w.subVectors(A.m0, A.r0);
        const la = w.length();
        if (la > 1e-6 && S.mc !== 'mc') {
          w.divideScalar(la);
          const elev = Math.acos(Math.max(-1, Math.min(1, w.dot(down)))) * R2D;  // üst kol ile gövdenin aşağı ekseni
          const sE = sstep(SC_E0, SC_E1, elev);
          const c = w.dot(ant);  // öne uzanma (+) / dirsek arkada (−)
          const pro = SC_PRO * sstep(0.2, 0.95, c) - SC_RET * sstep(0.15, 0.7, -c);
          A.want.addScaledVector(up, SC_RISE * sE).addScaledVector(lat, -A.sgn * SC_MED * sE).addScaledVector(ant, pro);
        }
        shape(A);
        S.s = 1; placeArm(A, J);
        if (S.disp > MAXD) {
          let lo = 0, hi = 1;
          for (let it = 0; it < 16; it++) { S.s = 0.5 * (lo + hi); placeArm(A, J); if (S.disp > MAXD) hi = S.s; else lo = S.s; }
          S.s = lo; placeArm(A, J);
        }
      }
    }

    /* 4) baş: boyun çevresinde küçük öne eğme / yana yatma, |baş − boyun| sabit */
    function moveHead(J) {
      if (!J.head || J.head === J.neck) return;
      w.subVectors(J.head, J.neck);
      const hl = w.length();
      if (!(hl > 1e-6)) return;
      const t = S.t;
      w.addScaledVector(ant, HD_NOD * Math.sin(TAU * t / HD_PN + 0.4)).addScaledVector(lat, HD_TILT * Math.sin(TAU * t / HD_PT + 1.3));
      const wl = w.length();
      if (wl > 1e-9) J.head.copy(J.neck).addScaledVector(w, hl / wl);
    }

    function apply(J, t, info) {
      if (!J || !J.neck || !J.mid || !J.hip) { res.breath = 0; return res; }
      S.t = +t || 0;
      const e = info && info.e != null ? +info.e || 0 : 0.6;
      S.e = e < 0 ? 0 : e > 1 ? 1 : e;
      const h = info ? (typeof info.hold === 'number' ? info.hold : info.hold ? 1 : 0) : 0;
      S.hv = h < 0 ? 0 : h > 1 ? 1 : h;
      S.mc = (info && info.mocap) || '';   // gerçek kayıt: salınım kayıtta zaten var; 'mc' = kollar da kayıttan (omuz ritmi eklenmez)
      trunkFrame(J);
      for (let i = 0; i < 2; i++) { analyze(ARMS[i], J); analyze(LEGS[i], J); }
      breathe();
      sway(J);
      moveTrunk(J);
      moveLegs(J);
      moveArms(J);
      moveHead(J);
      res.breath = S.b;
      return res;
    }

    return { apply };
  }

  return { create };
})();
