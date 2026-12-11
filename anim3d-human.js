/* Forma — 3D insan figürü (three.js r149)
   Ahşap manken yerine pürüzsüz, kaslı, giyimli bir insan. Şekil; kaslara karşılık gelen elipsoid ve konilerin yumuşak
   birleşiminden (işaretli uzaklık alanı, SDF) uygulama açılışında bir kez üretilir (surface nets) ve GPU iskelet
   kaplamasıyla (SkinnedMesh) her karede eklem çözümüne oturur. Diz, dirsek, kalça, omuz, bel ve bilek "yarım açı"
   yardımcı kemikleriyle yumuşak bükülür. Çalışan kas ayrı bir parça değil, gövdenin kendi yüzeyinde parlar. */

function __formaHumanModule() {
  const REG = { chest: 1, back: 2, shoulders: 3, biceps: 4, triceps: 5, forearms: 6, abs: 7, quads: 8, hamstrings: 9, glutes: 10, calves: 11 };
  const NREG = 12;
  const CLS = ['skin', 'shirt', 'shorts', 'shoe', 'sole', 'sock', 'hair', 'eye', 'lip', 'shirtHem', 'shortsHem', 'brow', 'lace', 'sclera'];
  const C_ = Object.fromEntries(CLS.map((k, i) => [k, i]));
  const DEF_COLORS = {
    skin: '#D9A383', shirt: '#2F5E7E', shorts: '#2B3038', shoe: '#F2F1EE', sole: '#50565F', sock: '#F4F3F0',
    hair: '#2E2420', eye: '#3B2A21', lip: '#B97A6C', shirtHem: '#24496A', shortsHem: '#20242B', brow: '#3A2C25', lace: '#C9CDD3', sclera: '#D9D1C7',
  };
  // sınıf başına PBR pürüzlülüğü (cilt hafif yağlı parlak, kumaş mat, göz/dudak parlak) ve cilt işareti (ışık geçirgenliği taklidi)
  const ROUGH = { skin: 0.5, shirt: 0.84, shorts: 0.8, shoe: 0.55, sole: 0.82, sock: 0.92, hair: 0.6, eye: 0.16, lip: 0.36, shirtHem: 0.84, shortsHem: 0.8, brow: 0.85, lace: 0.7, sclera: 0.12 };
  const BONES = ['pelvis', 'spineH', 'chest', 'neck', 'head'];
  for (const S of ['R', 'L']) BONES.push('shH' + S, 'upper' + S, 'elH' + S, 'fore' + S, 'foreTw' + S, 'hand' + S, 'fist' + S, 'hipH' + S, 'thigh' + S, 'knH' + S, 'shin' + S, 'anH' + S, 'foot' + S);
  const BI = Object.fromEntries(BONES.map((b, i) => [b, i]));
  const DEG = Math.PI / 180;

  /* ---------- küçük vektör yardımcıları (dizi [x,y,z]; üretim sırasında THREE gerekmez) ---------- */
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.sqrt(dot(a, a));
  const nrm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const sstep = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
  const mirZ = (a) => [a[0], a[1], -a[2]];
  const FWD = [1, 0, 0];

  /* ---------- dinlenme iskeleti (A duruşu): anim.js FIG ölçüleri, yanal mesafeler anim3d.js LAT ile aynı ---------- */
  function restSkeleton() {
    const F = FIG, y0 = 77;
    const J = { hip: [0, y0, 0], mid: [0, y0 + F.L1, 0], neck: [0, y0 + F.L1 + F.L2, 0] };
    J.head = [0, J.neck[1] + F.NECK + F.HEAD, 0];
    const aA = 35 * DEG, aL = 6 * DEG;
    for (const [S, s] of [['R', 1], ['L', -1]]) {
      const dA = [0, -Math.cos(aA), s * Math.sin(aA)], dL = [0, -Math.cos(aL), s * Math.sin(aL)];
      const sh = [0, J.neck[1] - 3, s * 15.4];
      const el = add(sh, dA, F.UA), wr = add(el, dA, F.FA), hd = add(wr, dA, F.HAND);
      const hip = [0, y0, s * 8.4], kn = add(hip, dL, F.TH), an = add(kn, dL, F.SH);
      Object.assign(J, {
        ['sh' + S]: sh, ['el' + S]: el, ['wr' + S]: wr, ['hd' + S]: hd, ['hip' + S]: hip, ['kn' + S]: kn, ['an' + S]: an,
        ['toe' + S]: [an[0] + F.FOOT, an[1], an[2]], ['heel' + S]: [an[0] - F.HEEL, an[1], an[2]], ['dA' + S]: dA, ['dL' + S]: dL,
      });
    }
    return J;
  }

  /* ---------- SDF ilkelleri ---------- */
  // eksen takımı: Y = uzun eksen, X = ön (ileri) ipucu → yerel dönüşüm matrisi (satırlar X, Y, Z)
  function axes(Y, Xh = FWD) {
    Y = nrm(Y);
    let X = sub(Xh, [Y[0] * dot(Xh, Y), Y[1] * dot(Xh, Y), Y[2] * dot(Xh, Y)]);
    if (len(X) < 1e-6) X = Math.abs(Y[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1];
    X = nrm(X); const Z = cross(X, Y);
    return [X[0], X[1], X[2], Y[0], Y[1], Y[2], Z[0], Z[1], Z[2]];
  }
  function Ell(c, r, o = {}) { return { t: 0, c, r, m: o.m || null, k: o.k ?? 1.5, reg: o.reg || 0, bw: o.bw, cls: o.cls, sub: !!o.sub, hair: !!o.hair, name: o.name || '' }; }
  function Cone(a, b, ra, rb, o = {}) { return { t: 1, a, b, ra, rb, k: o.k ?? 1.5, reg: o.reg || 0, bw: o.bw, cls: o.cls, sub: !!o.sub, hair: !!o.hair, name: o.name || '' }; }
  function RBox(c, h, rr, o = {}) { return { t: 2, c, h, rr, m: o.m || null, k: o.k ?? 1, reg: o.reg || 0, bw: o.bw, cls: o.cls, sub: !!o.sub, name: o.name || '' }; }

  function prep(p) {
    // sınır kutusu + hızlı alanlar
    if (p.t === 0) { const R = Math.max(p.r[0], p.r[1], p.r[2]); p.bb = [p.c[0] - R, p.c[1] - R, p.c[2] - R, p.c[0] + R, p.c[1] + R, p.c[2] + R]; }
    else if (p.t === 1) { const R = Math.max(p.ra, p.rb); p.bb = [Math.min(p.a[0], p.b[0]) - R, Math.min(p.a[1], p.b[1]) - R, Math.min(p.a[2], p.b[2]) - R, Math.max(p.a[0], p.b[0]) + R, Math.max(p.a[1], p.b[1]) + R, Math.max(p.a[2], p.b[2]) + R]; p.ba = sub(p.b, p.a); p.l2 = dot(p.ba, p.ba); p.rr = p.ra - p.rb; p.a2 = p.l2 - p.rr * p.rr; p.il2 = 1 / p.l2; }
    else { const R = len(p.h) + p.rr; p.bb = [p.c[0] - R, p.c[1] - R, p.c[2] - R, p.c[0] + R, p.c[1] + R, p.c[2] + R]; }
    if (p.t === 1) { p.sc = [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, (p.a[2] + p.b[2]) / 2]; p.sr = Math.sqrt(p.l2) / 2 + Math.max(p.ra, p.rb); }
    else if (p.t !== 3) { p.sc = p.c; p.sr = (p.bb[3] - p.bb[0]) / 2 * (p.t === 2 ? 1 : 1); }
    return p;
  }
  function sdPrim(p, x, y, z) {
    if (p.t === 3) return p.eval(x, y, z);
    if (p.t === 0) {
      let px = x - p.c[0], py = y - p.c[1], pz = z - p.c[2];
      if (p.m) { const m = p.m; const lx = m[0] * px + m[1] * py + m[2] * pz, ly = m[3] * px + m[4] * py + m[5] * pz, lz = m[6] * px + m[7] * py + m[8] * pz; px = lx; py = ly; pz = lz; }
      const r = p.r, ax = px / r[0], ay = py / r[1], az = pz / r[2];
      const k0 = Math.sqrt(ax * ax + ay * ay + az * az);
      const bx = ax / r[0], by = ay / r[1], bz = az / r[2];
      const k1 = Math.sqrt(bx * bx + by * by + bz * bz);
      return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(r[0], r[1], r[2]);
    }
    if (p.t === 1) {
      const pax = x - p.a[0], pay = y - p.a[1], paz = z - p.a[2];
      const ba = p.ba, l2 = p.l2, rr = p.rr, a2 = p.a2, il2 = p.il2;
      const yy = pax * ba[0] + pay * ba[1] + paz * ba[2], zz = yy - l2;
      const xvx = pax * l2 - ba[0] * yy, xvy = pay * l2 - ba[1] * yy, xvz = paz * l2 - ba[2] * yy;
      const x2 = xvx * xvx + xvy * xvy + xvz * xvz, y2 = yy * yy * l2, z2 = zz * zz * l2;
      const k = Math.sign(rr) * rr * rr * x2;
      if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - p.rb;
      if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - p.ra;
      return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - p.ra;
    }
    let px = x - p.c[0], py = y - p.c[1], pz = z - p.c[2];
    if (p.m) { const m = p.m; const lx = m[0] * px + m[1] * py + m[2] * pz, ly = m[3] * px + m[4] * py + m[5] * pz, lz = m[6] * px + m[7] * py + m[8] * pz; px = lx; py = ly; pz = lz; }
    const qx = Math.abs(px) - p.h[0] + p.rr, qy = Math.abs(py) - p.h[1] + p.rr, qz = Math.abs(pz) - p.h[2] + p.rr;
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
    return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - p.rr;
  }
  const smin = (a, b, k) => { if (k <= 0) return a < b ? a : b; const h = Math.max(k - Math.abs(a - b), 0) / k; return (a < b ? a : b) - h * h * k * 0.25; };
  const smax = (a, b, k) => -smin(-a, -b, k);

  /* ---------- parça: ilkel listesi + birleştirme kuralı + hızlandırma ızgarası ---------- */
  // groups: { name: {prims:[], kJ} } — gövde (torso) her uzuvla ayrı ayrı yumuşak birleşir; uzuvlar birbirine karışmaz
  function makePiece(groups, opt = {}) {
    const names = Object.keys(groups);
    const prims = [];
    names.forEach((g, gi) => groups[g].prims.forEach(p => { prep(p); p.g = gi; prims.push(p); }));
    const gTorso = names.indexOf('T');
    const kJ = names.map(g => groups[g].kJ || 0);
    const hasHair = prims.some(p => p.hair);
    let bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const p of prims) if (!p.sub) for (let i = 0; i < 3; i++) { bb[i] = Math.min(bb[i], p.bb[i]); bb[i + 3] = Math.max(bb[i + 3], p.bb[i + 3]); }
    if (opt.clipY != null) bb[1] = Math.max(bb[1], opt.clipY - 1);
    // hızlandırma: hücre başına aday ilkel listesi
    const CS = opt.cell || 4, M = 1.2 + Math.max(...kJ, 0);
    const o = [bb[0] - M, bb[1] - M, bb[2] - M], n = [0, 1, 2].map(i => Math.max(1, Math.ceil((bb[i + 3] - bb[i] + 2 * M) / CS)));
    const cells = Array.from({ length: n[0] * n[1] * n[2] }, () => []);
    prims.forEach((p, pi) => {
      const e = p.k + M;
      const lo = [0, 1, 2].map(i => Math.max(0, Math.floor((p.bb[i] - e - o[i]) / CS))), hi = [0, 1, 2].map(i => Math.min(n[i] - 1, Math.floor((p.bb[i + 3] + e - o[i]) / CS)));
      for (let k = lo[2]; k <= hi[2]; k++) for (let j = lo[1]; j <= hi[1]; j++) for (let i = lo[0]; i <= hi[0]; i++) cells[i + n[0] * (j + n[1] * k)].push(pi);
    });
    const cellOf = (x, y, z) => {
      const i = Math.floor((x - o[0]) / CS), j = Math.floor((y - o[1]) / CS), k = Math.floor((z - o[2]) / CS);
      if (i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2]) return null;
      return cells[i + n[0] * (j + n[1] * k)];
    };
    const G = new Float64Array(names.length), Gh = new Float64Array(1);
    const BIG = 1e3;
    function sdf(x, y, z) {
      const cand = cellOf(x, y, z);
      if (!cand || !cand.length) return BIG;
      G.fill(BIG); let hd = BIG, hl = BIG;
      for (let c = 0; c < cand.length; c++) {
        const p = prims[cand[c]];
        if (p.sc && !p.sub && !p.hair) {
          const gv = G[p.g];
          if (gv !== BIG) { const dx = x - p.sc[0], dy = y - p.sc[1], dz = z - p.sc[2]; const lb = Math.sqrt(dx * dx + dy * dy + dz * dz) - p.sr; if (lb > gv + p.k) continue; }
        }
        const d = sdPrim(p, x, y, z);
        if (p.hair) { if (p.t === 3) hl = d; else hd = hd === BIG ? d : smin(hd, d, p.k); continue; }  // saç: kubbe ∩ saç çizgisi
        const g = p.g;
        if (p.sub) { if (G[g] !== BIG) G[g] = smax(G[g], -d, p.k); continue; }
        G[g] = G[g] === BIG ? d : smin(G[g], d, p.k);
      }
      let r;
      if (gTorso < 0) { r = BIG; for (let g = 0; g < G.length; g++) if (G[g] < r) r = G[g]; }
      else {
        const t = G[gTorso]; r = t;
        for (let g = 0; g < G.length; g++) if (g !== gTorso && G[g] !== BIG) { const v = t === BIG ? G[g] : smin(t, G[g], kJ[g]); if (v < r) r = v; }
      }
      if (hasHair && hd !== BIG) { const hair = hl === BIG ? hd : smax(hd, hl, 0.8); r = r === BIG ? hair : smin(r, hair, 0.5); }
      if (opt.clipY != null) r = smax(r, opt.clipY - y, 0.4);
      return r;
    }
    const addEverywhere = (pi) => { for (const c of cells) c.push(pi); };
    return { prims, names, bb, sdf, cellOf, gTorso, opt, addEverywhere };
  }

  /* ---------- surface nets: ızgarada işaret değişen hücreye bir köşe, kenar başına bir dörtgen ---------- */
  function mesh(piece, h) {
    const { bb, sdf } = piece;
    const pad = 2 * h;
    const ox = bb[0] - pad, oy = bb[1] - pad, oz = bb[2] - pad;
    const nx = Math.ceil((bb[3] - bb[0] + 2 * pad) / h) + 1, ny = Math.ceil((bb[4] - bb[1] + 2 * pad) / h) + 1, nz = Math.ceil((bb[5] - bb[2] + 2 * pad) / h) + 1;
    const N = nx * ny * nz, F = new Float32Array(N);
    // kaba ızgara (3h): yüzeyden uzak bölgelerde ince noktalar kaba değerden doldurulur (işaret korunur)
    const H3 = 3 * h, cx = Math.ceil(nx / 3) + 1, cy = Math.ceil(ny / 3) + 1, cz = Math.ceil(nz / 3) + 1, Cg = new Float32Array(cx * cy * cz);
    for (let k = 0, q = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++, q++) Cg[q] = sdf(ox + i * H3, oy + j * H3, oz + k * H3);
    const near = 3.6 * h;
    for (let k = 0, q = 0; k < nz; k++) { const z = oz + k * h, kc = Math.round(k / 3); for (let j = 0; j < ny; j++) { const y = oy + j * h, jc = Math.round(j / 3); for (let i = 0; i < nx; i++, q++) {
      const c = Cg[Math.round(i / 3) + cx * (jc + cy * kc)];
      F[q] = Math.abs(c) > near ? c : sdf(ox + i * h, y, z);
    } } }
    const sx = 1, sy = nx, sz = nx * ny;
    const vid = new Int32Array(N).fill(-1);
    const P = [];
    const cornerOff = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz];
    const cornerPos = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
    const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const q = i + sy * j + sz * k;
      let mask = 0;
      for (let c = 0; c < 8; c++) if (F[q + cornerOff[c]] < 0) mask |= 1 << c;
      if (mask === 0 || mask === 255) continue;
      let ax = 0, ay = 0, az = 0, cnt = 0;
      for (const [e0, e1] of EDGES) {
        const f0 = F[q + cornerOff[e0]], f1 = F[q + cornerOff[e1]];
        if ((f0 < 0) === (f1 < 0)) continue;
        const t = f0 / (f0 - f1), c0 = cornerPos[e0], c1 = cornerPos[e1];
        ax += c0[0] + (c1[0] - c0[0]) * t; ay += c0[1] + (c1[1] - c0[1]) * t; az += c0[2] + (c1[2] - c0[2]) * t; cnt++;
      }
      vid[q] = P.length / 3;
      P.push(ox + (i + ax / cnt) * h, oy + (j + ay / cnt) * h, oz + (k + az / cnt) * h);
    }
    const I = [];
    const quad = (a, b, c, d, flip) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      if (flip) { const t = b; b = d; d = t; }
      // kısa köşegenden böl
      const dac = (P[a * 3] - P[c * 3]) ** 2 + (P[a * 3 + 1] - P[c * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[c * 3 + 2]) ** 2;
      const dbd = (P[b * 3] - P[d * 3]) ** 2 + (P[b * 3 + 1] - P[d * 3 + 1]) ** 2 + (P[b * 3 + 2] - P[d * 3 + 2]) ** 2;
      if (dac <= dbd) I.push(a, b, c, a, c, d); else I.push(a, b, d, b, c, d);
    };
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const q = i + sy * j + sz * k;
      const f0 = F[q], in0 = f0 < 0;
      if (j > 0 && k > 0 && in0 !== (F[q + sx] < 0)) quad(vid[q], vid[q - sz], vid[q - sy - sz], vid[q - sy], !in0);
      if (i > 0 && k > 0 && in0 !== (F[q + sy] < 0)) quad(vid[q], vid[q - sx], vid[q - sx - sz], vid[q - sz], !in0);
      if (i > 0 && j > 0 && in0 !== (F[q + sz] < 0)) quad(vid[q], vid[q - sy], vid[q - sx - sy], vid[q - sx], !in0);
    }
    // yüzeye izdüşür (Newton) ve normaller (merkezi fark)
    const nv = P.length / 3, Nn = new Float32Array(nv * 3), Pp = new Float32Array(P);
    const e = h * 0.25;
    for (let v = 0; v < nv; v++) {
      let x = Pp[v * 3], y = Pp[v * 3 + 1], z = Pp[v * 3 + 2];
      let d = sdf(x, y, z), gx = (sdf(x + e, y, z) - d) / e, gy = (sdf(x, y + e, z) - d) / e, gz = (sdf(x, y, z + e) - d) / e;
      let g2 = gx * gx + gy * gy + gz * gz;
      if (g2 > 1e-8) {
        const st = Math.max(-h * 0.6, Math.min(h * 0.6, d / g2));
        x -= gx * st; y -= gy * st; z -= gz * st;
      }
      Pp[v * 3] = x; Pp[v * 3 + 1] = y; Pp[v * 3 + 2] = z;
      const gl = Math.sqrt(g2) || 1;
      Nn[v * 3] = gx / gl; Nn[v * 3 + 1] = gy / gl; Nn[v * 3 + 2] = gz / gl;
    }
    // yönü doğrula: üçgen normali ile alan normali aynı yöne mi bakıyor
    let agree = 0;
    for (let t = 0; t < Math.min(I.length, 3000); t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const u = [Pp[b] - Pp[a], Pp[b + 1] - Pp[a + 1], Pp[b + 2] - Pp[a + 2]], w = [Pp[c] - Pp[a], Pp[c + 1] - Pp[a + 1], Pp[c + 2] - Pp[a + 2]];
      const cr = cross(u, w);
      agree += Math.sign(cr[0] * Nn[a] + cr[1] * Nn[a + 1] + cr[2] * Nn[a + 2]);
    }
    if (agree < 0) for (let t = 0; t < I.length; t += 3) { const tmp = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = tmp; }
    return { pos: Pp, nrm: Nn, idx: I };
  }

  /* ---------- en yakın ilkeller: yumuşak ağırlık (kemik, kas bölgesi, renk sınıfı) ---------- */
  function attribute(piece, M, ruleCls, sigma = 0.9) {
    const nv = M.pos.length / 3;
    const bw = new Float32Array(nv * BONES.length);
    const reg = new Float32Array(nv), regw = new Float32Array(nv), cls = new Uint8Array(nv), cls2 = new Uint8Array(nv), mask = new Float32Array(nv), hem = new Float32Array(nv);
    const RW = new Float64Array(NREG);
    for (let v = 0; v < nv; v++) {
      const x = M.pos[v * 3], y = M.pos[v * 3 + 1], z = M.pos[v * 3 + 2];
      const cand = piece.cellOf(x, y, z) || [];
      let best = 1e9, bp = null;
      const ds = [];
      for (const pi of cand) { const p = piece.prims[pi]; if (p.sub || p.hair) continue; const d = sdPrim(p, x, y, z); ds.push([p, d]); if (d < best) { best = d; bp = p; } }
      if (!bp) { bw[v * BONES.length + BI.pelvis] = 1; mask[v] = 1; continue; }
      const home = bp.g, T = piece.gTorso;
      let tot = 0; RW.fill(0);
      const pt = [x, y, z];
      for (const [p, d] of ds) {
        if (!(p.g === home || p.g === T || home === T)) continue;   // uzuvlar birbirini etkilemez
        const dd = d - best; if (dd > 4.5 * sigma) continue;
        const w = Math.exp(-dd / sigma);
        tot += w;
        const b = typeof p.bw === 'function' ? p.bw(pt) : p.bw;
        for (const k in b) bw[v * BONES.length + BI[k]] += w * b[k];
        RW[p.reg] += w;
      }
      let sum = 0; for (let b = 0; b < BONES.length; b++) sum += bw[v * BONES.length + b];
      for (let b = 0; b < BONES.length; b++) bw[v * BONES.length + b] /= sum || 1;
      let br = 0; for (let r = 1; r < NREG; r++) if (RW[r] > RW[br] || br === 0 && RW[r] > 0) br = r;
      if (br) { reg[v] = br; regw[v] = sstep(RW[br] / tot * 1.25); }
      const rc = ruleCls(pt, bp, piece);
      // sınırdan uzak köşede iki renk aynı olsun: farklı renk çiftli komşular arasında üçgen içi karışma (çizgi) olmaz
      if (rc[2] > 2.5) rc[0] = rc[1]; else if (rc[2] < -2.5) rc[1] = rc[0];
      cls[v] = rc[0]; cls2[v] = rc[1]; mask[v] = Math.max(-4, Math.min(4, rc[2])); hem[v] = rc[3];
    }
    // ilk 4 kemik
    const si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4);
    for (let v = 0; v < nv; v++) {
      const arr = [];
      for (let b = 0; b < BONES.length; b++) { const w = bw[v * BONES.length + b]; if (w > 1e-4) arr.push([b, w]); }
      arr.sort((a, b) => b[1] - a[1]); arr.length = Math.min(arr.length, 4);
      const s = arr.reduce((t, a) => t + a[1], 0) || 1;
      arr.forEach(([b, w], i) => { si[v * 4 + i] = b; sw[v * 4 + i] = w / s; });
      if (!arr.length) { si[v * 4] = 0; sw[v * 4] = 1; }
    }
    return { si, sw, reg, regw, cls, cls2, mask, hem };
  }

  /* ---------- gövde, baş, el, ayakkabı ---------- */
  function buildBody(J) {
    const yM = J.mid[1], yN = J.neck[1];
    // omurga zinciri: leğen → bel (yarım) → göğüs → boyun
    const wSpine = (p) => {
      const y = p[1], o = {};
      const bz = 9, f = sstep((y - (yM - bz)) / (2 * bz)), hh = 4 * f * (1 - f);
      o.pelvis = (1 - f) * (1 - hh); o.spineH = hh; o.chest = f * (1 - hh);
      const rad = Math.sqrt(p[0] * p[0] + p[2] * p[2]);
      const g = sstep((y - (yN - 2)) / 8) * (1 - sstep((rad - 5.5) / 3));
      if (g > 0) { o.neck = o.chest * g; o.chest *= 1 - g; }
      return o;
    };
    const wArm = (S) => { const sh = J['sh' + S], d = J['dA' + S], U = FIG.UA; return (p) => {
      const s = dot(sub(p, sh), d), o = {};
      if (s < U - 9) { const f = sstep((s + 6) / 12), hh = 4 * f * (1 - f); o.chest = (1 - f) * (1 - hh); o['shH' + S] = hh; o['upper' + S] = f * (1 - hh); }
      else { const f = sstep((s - U + 4.5) / 9), hh = 4 * f * (1 - f); o['upper' + S] = (1 - f) * (1 - hh); o['elH' + S] = hh; const fo = f * (1 - hh), r = sstep((s - U - 9) / (FIG.FA - 9)); o['fore' + S] = fo * (1 - r); o['foreTw' + S] = fo * r; }
      return o; }; };
    const wLeg = (S) => { const hp = J['hip' + S], d = J['dL' + S], T = FIG.TH, L = FIG.TH + FIG.SH; return (p) => {
      const s = dot(sub(p, hp), d), o = {};
      if (s < 20) { const f = sstep((s + 4) / 14), hh = 4 * f * (1 - f); o.pelvis = (1 - f) * (1 - hh); o['hipH' + S] = hh; o['thigh' + S] = f * (1 - hh); }
      else if (s < 56) { const f = sstep((s - T + 5) / 10), hh = 4 * f * (1 - f); o['thigh' + S] = (1 - f) * (1 - hh); o['knH' + S] = hh; o['shin' + S] = f * (1 - hh); }
      else { const f = sstep((s - L + 3) / 6), hh = 4 * f * (1 - f); o['shin' + S] = (1 - f) * (1 - hh); o['anH' + S] = hh; o['foot' + S] = f * (1 - hh); }
      return o; }; };

    const T = [];
    const both = (fn) => { fn(1, 'R'); fn(-1, 'L'); };
    // atletik erkek oranları (1 birim ≈ 1,17 cm): göğüs derinliği ~20, bel ±11, kalça ±13,5; karın göğüsten geride, V biçimli sırt
    T.push(Ell([-0.8, 79.5, 0], [8.6, 8.6, 12.2], { k: 0, bw: wSpine, name: 'pelvis' }));
    both((s, S) => T.push(Ell([-5.4, 76.6, s * 6.0], [4.7, 6.7, 5.9], { k: 2.4, reg: REG.glutes, bw: { pelvis: 0.5, ['hipH' + S]: 0.5 }, name: 'glute' })));
    both((s, S) => T.push(Ell([-3.6, 80.5, s * 9.6], [4.0, 5.0, 3.6], { k: 2.4, reg: REG.glutes, bw: { pelvis: 0.6, ['hipH' + S]: 0.4 }, name: 'gmed' })));
    T.push(Ell([-0.8, 90.5, 0], [7.0, 10.5, 10.2], { k: 3, bw: wSpine, name: 'abdomen' }));
    T.push(Ell([3.4, 92.5, 0], [3.7, 11.6, 5.4], { k: 1.8, reg: REG.abs, bw: wSpine, name: 'abs' }));
    // karın kası bölmeleri (tendinöz çizgiler) ve orta çizgi: sığ oluklar
    for (const y of [93.4, 98.8]) T.push(Ell([7.6, y, 0], [0.75, 0.9, 4.0], { k: 1.7, bw: wSpine, sub: true, name: 'absline' }));
    T.push(Ell([7.6, 93, 0], [0.6, 9.5, 0.5], { k: 1.5, bw: wSpine, sub: true, name: 'linea' }));
    both((s) => T.push(Ell([0.6, 91, s * 8.4], [4.8, 8.6, 3.3], { k: 2.4, reg: REG.abs, bw: wSpine, name: 'oblique' })));
    T.push(Ell([-0.4, 106.5, 0], [9.4, 13.2, 12.0], { k: 3.2, bw: wSpine, name: 'ribs' }));
    T.push(Ell([0.2, 113.2, 0], [9.0, 8.0, 13.0], { k: 3.0, bw: wSpine, name: 'chestwall' }));
    // göğüs kası: iki büyük lob, alt kenar belirgin (k küçük), dışa doğru yükselen
    both((s) => T.push(Ell([5.4, 112.4, s * 6.2], [4.6, 5.6, 8.2], { k: 1.8, reg: REG.chest, bw: wSpine, m: axes([0, Math.cos(22 * DEG), -s * Math.sin(22 * DEG)]), name: 'pec' })));
    T.push(Ell([4.4, 113.0, 0], [2.6, 5.2, 2.4], { k: 2.0, reg: REG.chest, bw: wSpine, name: 'sternum' }));
    T.push(Ell([9.6, 112.4, 0], [0.8, 4.6, 0.6], { k: 1.6, bw: wSpine, sub: true, name: 'pecline' }));
    // testere kası: koltuk altı ile kaburgalar arasında üç küçük kabartı
    both((s) => { for (let i = 0; i < 3; i++) T.push(Ell([3.4 - i * 0.4, 103 + i * 3.4, s * (10.4 - i * 0.2)], [2.2, 1.5, 1.0], { k: 2.6, reg: REG.chest, bw: wSpine, name: 'serratus' })); });
    // sırt: geniş lat (V), kürek arası, trapez, omurga kasları
    both((s) => T.push(Ell([-3.4, 106.5, s * 9.2], [4.6, 11.4, 5.4], { k: 2.2, reg: REG.back, bw: wSpine, m: axes([0, 1, s * 0.32]), name: 'lat' })));
    T.push(Ell([-6.2, 114, 0], [3.6, 7.6, 9.0], { k: 2.2, reg: REG.back, bw: wSpine, name: 'upperback' }));
    T.push(Ell([-8.6, 108, 0], [0.8, 13, 0.7], { k: 1.0, bw: wSpine, sub: true, name: 'spine' }));
    both((s) => T.push(Cone([-1.8, 125.8, s * 3.0], [-1.2, 121.4, s * 13.0], 3.4, 2.4, { k: 1.8, reg: REG.back, bw: wSpine, name: 'trap' })));
    both((s) => T.push(Ell([-6.4, 93, s * 3.0], [2.8, 10, 2.6], { k: 1.8, reg: REG.back, bw: wSpine, name: 'erector' })));
    both((s) => T.push(Cone([2.8, 122.6, s * 1.8], [1.6, 122.2, s * 13.2], 1.7, 1.6, { k: 1.6, bw: wSpine, name: 'clavicle' })));
    T.push(Cone([-0.6, 119, 0], [0.4, 134.5, 0], 4.8, 4.2, { k: 2.6, bw: wSpine, name: 'neck' }));
    // göğüs-köprücük-meme kası: kulak arkasından göğüs kemiğine iki çapraz kordon
    both((s) => T.push(Cone([-0.8, 133.5, s * 3.8], [3.4, 122, s * 1.3], 1.5, 1.2, { k: 1.4, bw: wSpine, name: 'scm' })));

    const groups = { T: { prims: T } };
    both((s, S) => {
      const sh = J['sh' + S], el = J['el' + S], wr = J['wr' + S], d = J['dA' + S], out = [0, Math.sin(35 * DEG), s * Math.cos(35 * DEG)];
      const at = (a, f = 0, o = 0) => add(add(add(sh, d, a), FWD, f), out, o);
      const m = axes(d), bw = wArm(S);
      groups['A' + S] = { kJ: 1.4, prims: [
        Cone(at(-1), el, 4.3, 3.2, { k: 0, bw, name: 'upperarm' }),
        // omuz kası üç baş: ön, yan, arka — eklemi sarar, kolun üçte birinde sivrilir (top gibi değil)
        Ell(at(4.2, 2.3, 0.6), [2.9, 7.4, 3.2], { m, k: 1.6, reg: REG.shoulders, bw, name: 'deltA' }),
        Ell(at(4.6, 0.1, 2.0), [3.0, 7.8, 2.8], { m, k: 1.6, reg: REG.shoulders, bw, name: 'deltL' }),
        Ell(at(4.4, -2.5, 0.6), [2.9, 7.2, 3.1], { m, k: 1.6, reg: REG.shoulders, bw, name: 'deltP' }),
        Ell(at(14.8, 2.0), [3.2, 8.6, 3.1], { m, k: 1.4, reg: REG.biceps, bw, name: 'biceps' }),
        Ell(at(17.5, 0.6, 2.0), [2.1, 6.0, 2.1], { m, k: 1.3, reg: REG.biceps, bw, name: 'brachialis' }),
        Ell(at(11.5, -2.0, 0.1), [3.3, 10.2, 3.4], { m, k: 1.5, reg: REG.triceps, bw, name: 'tricepsLong' }),
        Ell(at(10.5, -1.3, 2.0), [2.4, 7.4, 2.4], { m, k: 1.4, reg: REG.triceps, bw, name: 'tricepsLat' }),
        Ell(add(el, FWD, -0.4), [2.9, 3.3, 3.2], { m, k: 1.5, bw, name: 'elbow' }),
        Cone(el, wr, 3.2, 1.9, { k: 1.2, bw, name: 'forearm' }),
        Ell(at(FIG.UA + 4.2, 1.3, 1.9), [2.5, 6.6, 2.3], { m, k: 1.6, reg: REG.forearms, bw, name: 'brachioradialis' }),
        Ell(at(FIG.UA + 6.5, 0.8, -0.4), [3.3, 7.4, 2.8], { m, k: 1.8, reg: REG.forearms, bw, name: 'flexors' }),
        Ell(at(FIG.UA + 7.0, -1.2, 1.2), [2.3, 7.0, 2.2], { m, k: 1.6, reg: REG.forearms, bw, name: 'extensors' }),
        Ell(add(wr, d, -1.2), [2.3, 2.0, 1.7], { m, k: 1.2, bw, name: 'wrist' }),
      ] };
      const hp = J['hip' + S], kn = J['kn' + S], an = J['an' + S], dl = J['dL' + S], lo = [0, Math.sin(6 * DEG), s * Math.cos(6 * DEG)];
      const lt = (a, f = 0, o = 0) => add(add(add(hp, dl, a), FWD, f), lo, o);
      const ml = axes(dl), bl = wLeg(S);
      groups['L' + S] = { kJ: 2.6, prims: [
        Cone(lt(-2), kn, 7.6, 4.8, { k: 0, bw: bl, name: 'thigh' }),
        // ön uyluk: düz kas (orta) + dış geniş kas (yan) + iç geniş kas damlası (diz üstü, vmo)
        Ell(lt(16.5, 3.0, -0.2), [3.3, 14.5, 3.6], { m: ml, k: 1.7, reg: REG.quads, bw: bl, name: 'rectusF' }),
        Ell(lt(17.5, 1.0, 3.0), [3.8, 14.5, 3.4], { m: ml, k: 1.8, reg: REG.quads, bw: bl, name: 'vastusL' }),
        Ell(lt(31, 1.6, -2.6), [3.0, 5.0, 3.0], { m: ml, k: 1.6, reg: REG.quads, bw: bl, name: 'vmo' }),
        Ell(lt(17, -2.8), [3.6, 14, 4.8], { m: ml, k: 2, reg: REG.hamstrings, bw: bl, name: 'hams' }),
        Ell(lt(9, -0.2, -3.0), [4.2, 9.5, 3.2], { m: ml, k: 2.2, bw: bl, name: 'adductor' }),
        Ell(add(kn, FWD, 0.4), [4.2, 4.6, 4.4], { m: ml, k: 1.8, bw: bl, name: 'knee' }),
        Ell(add(add(kn, FWD, 3.4), dl, 1), [1.6, 2.0, 2.0], { m: ml, k: 1.2, bw: bl, name: 'patella' }),
        Cone(kn, an, 4.3, 2.6, { k: 1.4, bw: bl, name: 'shin' }),
        Ell(add(add(add(kn, dl, 10), FWD, -2.6), lo, -0.2), [3.4, 9.0, 4.0], { m: ml, k: 1.8, reg: REG.calves, bw: bl, name: 'calf' }),
        Ell(add(add(add(kn, dl, 11.5), FWD, -2.0), lo, -1.8), [2.8, 7.0, 2.8], { m: ml, k: 1.4, reg: REG.calves, bw: bl, name: 'calfm' }),
        Ell(add(add(add(kn, dl, 10), FWD, 2.3), lo, 0.8), [1.8, 9, 2.0], { m: ml, k: 1.4, bw: bl, name: 'tibialis' }),
        Ell(an, [2.6, 2.8, 2.4], { m: ml, k: 1.4, bw: bl, name: 'ankle' }),
      ] };
    });
    const piece = makePiece(groups, { cell: 2.6 });
    // giysi: tişört (kısa kol, bisiklet yaka), şort, çorap
    const neckY = (x) => yN - 1.0 - 2.2 * sstep(x / 6);
    const rule = (p, bp, pc) => {
      const g = pc.names[bp.g];
      if (g === 'T') {
        if (p[1] > 104) { const rad = Math.sqrt(p[0] * p[0] + p[2] * p[2]); return [C_.skin, C_.shirt, smax(neckY(p[0]) - p[1], rad - 8.0, 2.2), 1]; }
        return [C_.shorts, C_.shirt, p[1] - 86.2, 0];
      }
      const S = g[1];
      if (g[0] === 'A') return [C_.skin, C_.shirt, 9.6 - dot(sub(p, J['sh' + S]), J['dA' + S]), 1];
      const s = dot(sub(p, J['hip' + S]), J['dL' + S]);
      return s < 40 ? [C_.skin, C_.shorts, 15 - s, 1] : [C_.skin, C_.sock, s - 66, 0];
    };
    return { piece, rule };
  }

  function buildHead(J) {
    const H = J.head, at = (x, y, z) => [H[0] + x, H[1] + y, H[2] + z];
    const bw = { head: 1 };
    const P = [
      Ell(at(-0.6, 2.0, 0), [9.3, 9.7, 7.9], { k: 0, bw, name: 'cranium' }),
      Ell(at(2.8, -2.6, 0), [6.5, 7.5, 5.9], { k: 3, bw, name: 'face' }),
      Ell(at(2.2, -6.4, 0), [5.8, 4.2, 5.1], { k: 2.5, bw, name: 'jaw' }),
      Ell(at(6.3, -8.5, 0), [2.2, 2.0, 2.8], { k: 1.6, bw, name: 'chin' }),
      Ell(at(5.4, -0.9, 3.9), [1.7, 1.4, 2.0], { k: 1.4, bw, name: 'cheek' }), Ell(at(5.4, -0.9, -3.9), [1.7, 1.4, 2.0], { k: 1.4, bw, name: 'cheek' }),
      // elmacık kemiği: yüz daha kemikli
      Ell(at(5.0, 0.0, 4.7), [2.0, 1.1, 1.7], { k: 1.5, bw, name: 'zyg' }), Ell(at(5.0, 0.0, -4.7), [2.0, 1.1, 1.7], { k: 1.5, bw, name: 'zyg' }),

      Ell(at(7.5, 2.3, 0), [1.8, 1.3, 5.4], { k: 1.4, bw, name: 'brow' }),
      Ell(at(8.7, 0.5, 2.9), [1.2, 1.0, 1.4], { k: 0.8, bw, sub: true, name: 'socket' }), Ell(at(8.7, 0.5, -2.9), [1.2, 1.0, 1.4], { k: 0.8, bw, sub: true, name: 'socket' }),
      Cone(at(8.6, 1.2, 0), at(10.3, -2.3, 0), 0.8, 1.2, { k: 0.9, bw, name: 'nose' }),
      Ell(at(9.9, -2.4, 0), [1.15, 1.0, 1.05], { k: 0.8, bw, name: 'nose' }),
      Ell(at(9.0, -2.6, 1.2), [1.0, 0.9, 0.9], { k: 0.6, bw, name: 'nose' }), Ell(at(9.0, -2.6, -1.2), [1.0, 0.9, 0.9], { k: 0.6, bw, name: 'nose' }),
      Ell(at(8.0, -4.85, 0), [0.75, 0.42, 1.95], { k: 0.5, bw, name: 'lip' }), Ell(at(7.85, -5.75, 0), [0.75, 0.52, 1.7], { k: 0.5, bw, name: 'lip' }),
      // göz küresi (akı + iris, kurala göre) ve üst göz kapağı
      Ell(at(7.65, 0.45, 2.9), [0.95, 0.88, 1.0], { k: 0, bw, name: 'eye' }), Ell(at(7.65, 0.45, -2.9), [0.95, 0.88, 1.0], { k: 0, bw, name: 'eye' }),
      Ell(at(7.9, 1.2, 2.9), [0.8, 0.38, 1.2], { k: 0.5, bw, name: 'lid' }), Ell(at(7.9, 1.2, -2.9), [0.8, 0.38, 1.2], { k: 0.5, bw, name: 'lid' }),
      Ell(at(-0.6, -0.5, 7.5), [2.0, 3.3, 1.1], { k: 0.8, bw, m: axes([0.18, 1, 0]), name: 'ear' }), Ell(at(-0.6, -0.5, -7.5), [2.0, 3.3, 1.1], { k: 0.8, bw, m: axes([0.18, 1, 0]), name: 'ear' }),
      // saç: kubbe ∩ eğik saç çizgisi (önde alında yüksek, ensede alçak)
      Ell(at(-0.9, 3.4, 0), [10.0, 10.5, 8.15], { k: 0.8, bw, hair: true, name: 'hair' }),
      // üstte kısa, dokulu tutamlar; yanlar ve ense kısa (kask görünümü olmasın)
      Ell(at(5.4, 8.8, 1.4), [3.2, 1.9, 4.2], { k: 1.2, bw, hair: true, m: axes([0.35, 1, -0.2]), name: 'hairT' }),
      Ell(at(1.4, 11.2, -2.0), [3.8, 2.0, 3.6], { k: 1.3, bw, hair: true, m: axes([0.2, 1, 0.3]), name: 'hairT' }),
      Ell(at(-3.6, 10.6, 2.4), [4.0, 2.0, 3.4], { k: 1.3, bw, hair: true, m: axes([-0.3, 1, 0.2]), name: 'hairT' }),
    ];
    const hairLine = { t: 3, k: 0.9, hair: true, bw, reg: 0, name: 'hairline', bb: [H[0] - 14, H[1] - 14, H[2] - 12, H[0] + 14, H[1] + 16, H[2] + 12] };
    const piece = makePiece({ H: { prims: P } }, { cell: 2 });
    // saç çizgisi düzlemi: ilkel listesine özel ilkel olarak ekle (tüm hücrelerde aday)
    hairLine.g = 0; piece.prims.push(hairLine);
    const hi = piece.prims.length - 1;
    // sdPrim'in özel tipi: saç çizgisi
    hairLine.eval = (x, y, z) => { const lx = x - H[0], lz = Math.abs(z - H[2]); const ly = H[1] + (lx > 0 ? 1.4 + 0.58 * lx + 1.3 * sstep((lz - 2.5) / 3.5) * sstep((lx - 3) / 4) - 0.5 * Math.max(0, 1 - lz / 3.2) * (lx > 6 ? 1 : 0) : 1.2 + 0.95 * lx); return (ly - y) * 0.8; };  // alın yüksek, şakaklar hafif geride
    piece.addEverywhere(hi);
    const rule = (p, bp) => {
      if (bp.name === 'eye') {
        const c = bp.c, dx = p[0] - c[0], r = Math.hypot(p[1] - c[1], p[2] - c[2]);
        return dx > 0.3 && r < 0.66 ? [C_.eye, C_.eye, 1, 0] : [C_.sclera, C_.sclera, 1, 0];  // önde iris, çevresi göz akı
      }
      if (bp.name === 'lip') return [C_.lip, C_.lip, 1, 0];
      const lx = p[0] - H[0], ly = p[1] - H[1], lz = p[2] - H[2];
      if (lx > 5.4 && Math.abs(lz) < 6 && ly > 0.8 && ly < 4.4) {
        const az = Math.abs(lz), archY = 2.55 + 0.35 * Math.sin(Math.PI * Math.min(1, Math.max(0, (az - 1.2) / 3.8)));
        const m = Math.min(0.42 - Math.abs(ly - archY), (az - 1.25) * 1.2, (5.0 - az) * 1.2);
        if (m > -1.2) return [C_.skin, C_.brow, m, 0];
      }
      let dh = 1e9; for (const q of P) if (q.hair) dh = smin(dh === 1e9 ? sdPrim(q, p[0], p[1], p[2]) + 1e-9 : dh, sdPrim(q, p[0], p[1], p[2]), q.k);
      const dl = hairLine.eval(p[0], p[1], p[2]);
      return [C_.skin, C_.hair, 0.5 - Math.max(dh, dl) * 1.5, 0];
    };
    return { piece, rule };
  }

  // el: yerel çerçeve — orijin bilek, +Y parmaklar, +X başparmak tarafı, +Z avuç içi (sağ el)
  function buildHand(fist) {
    const P = [];
    const bw = { handR: 1 };
    P.push(RBox([0, 4.3, -0.1], [3.3, 3.7, 1.25], 0.95, { k: 0, bw, name: 'palm' }));
    P.push(Ell([0, 0.8, 0], [2.5, 1.8, 1.8], { k: 1.4, bw, name: 'wristpad' }));
    P.push(Ell([2.1, 3.1, 0.7], [1.6, 2.4, 1.2], { k: 1.2, bw, name: 'thenar' }));
    const fingers = [[2.35, 7.9, 0.78, [2.9, 2.0, 1.7]], [0.8, 8.25, 0.8, [3.2, 2.2, 1.8]], [-0.75, 8.0, 0.76, [3.0, 2.0, 1.7]], [-2.2, 7.4, 0.66, [2.4, 1.6, 1.4]]];
    if (!fist) {
      // gevşek el: parmaklar hafif kıvrık
      for (const [x, y0, r, L] of fingers) {
        let p = [x * 0.98, y0, -0.1], a = 12 * DEG;
        for (let i = 0; i < 3; i++) { const q = [p[0] - x * 0.02, p[1] + L[i] * Math.cos(a), p[2] + L[i] * Math.sin(a)]; P.push(Cone(p, q, r * (1 - 0.1 * i), r * (0.92 - 0.1 * i), { k: 0.45, bw, name: 'finger' })); p = q; a += 16 * DEG; }
      }
      P.push(Cone([2.8, 2.4, 0.6], [4.0, 5.0, 1.3], 0.95, 0.85, { k: 0.6, bw, name: 'thumb' }));
      P.push(Cone([4.0, 5.0, 1.3], [4.2, 7.3, 1.9], 0.85, 0.72, { k: 0.4, bw, name: 'thumb' }));
    } else {
      // yumruk: parmaklar X eksenindeki tutamağın (merkez y=5.7, z=1.5) çevresine sarılır
      const cy = 5.7, cz = 1.5;
      for (const [x, y0, r] of fingers) {
        const R = 1.25 + r + 0.15, ang = [-58, 40, 132, 200].map(d => d * DEG);
        const pt = (a) => [x * 0.96, cy + R * Math.cos(a), cz + R * Math.sin(a)];
        let p = [x * 0.98, y0 - 0.4, -0.2];
        const p1 = pt(ang[0]);
        P.push(Cone(p, p1, r, r, { k: 0.5, bw, name: 'finger' }));
        for (let i = 0; i < 3; i++) P.push(Cone(pt(ang[i]), pt(ang[i + 1]), r * (1 - 0.08 * i), r * (0.92 - 0.08 * i), { k: 0.4, bw, name: 'finger' }));
      }
      P.push(Cone([2.8, 2.4, 0.6], [3.4, 5.0, 2.4], 0.95, 0.85, { k: 0.6, bw, name: 'thumb' }));
      P.push(Cone([3.4, 5.0, 2.4], [1.6, 6.6, 3.9], 0.85, 0.72, { k: 0.4, bw, name: 'thumb' }));
    }
    return makePiece({ H: { prims: P } }, { cell: 1.6 });
  }

  function buildShoe(J) {
    const an = J.anR, az = an[2], bw = { footR: 1 };
    const P = [
      Ell([-1.6, 4.0, az], [3.9, 3.9, 3.3], { k: 0, bw, name: 'heel' }),
      Ell([4.2, 3.1, az + 0.15], [6.6, 3.2, 3.9], { k: 2, bw, name: 'mid' }),
      Ell([11.2, 2.5, az + 0.45], [4.6, 2.3, 4.0], { k: 2, bw, name: 'toe' }),
      Cone([-0.9, 4.6, az], [-0.5, 8.6, az], 3.3, 3.0, { k: 1.5, bw, name: 'collar' }),
      Ell([4.6, 5.9, az], [4.6, 1.6, 2.6], { k: 1.5, bw, name: 'tongue' }),
    ];
    const piece = makePiece({ S: { prims: P } }, { cell: 3, clipY: 0.25 });
    const rule = (p) => (p[1] > 5.4 && p[0] > 1.5 && p[0] < 8.5 && Math.abs(p[2] - az) < 1.6) ? [C_.lace, C_.lace, 1, 0] : [C_.shoe, C_.sole, 1.45 - p[1], 0];
    return { piece, rule };
  }

  /* ---------- tüm veriyi üret (oturum başına bir kez) ---------- */
  let DATA = null;
  function getData() {
    if (DATA) return DATA;
    const t0 = (typeof performance !== 'undefined' ? performance : Date).now();
    const J = restSkeleton();
    const parts = [];
    const TT = []; let tl = t0; const lap = (k) => { const n = (typeof performance !== 'undefined' ? performance : Date).now(); TT.push(k + ' ' + Math.round(n - tl)); tl = n; };
    const pushPart = (M, A, xf, mirror) => {
      // xf: yerel → dünya (dinlenme) dönüşümü; mirror: z ayna (sol taraf)
      const nv = M.pos.length / 3, pos = new Float32Array(nv * 3), nr = new Float32Array(nv * 3);
      for (let v = 0; v < nv; v++) {
        let p = [M.pos[v * 3], M.pos[v * 3 + 1], M.pos[v * 3 + 2]], n = [M.nrm[v * 3], M.nrm[v * 3 + 1], M.nrm[v * 3 + 2]];
        if (mirror) { p = mirZ(p); n = mirZ(n); }
        if (xf) { p = xf(p, false); n = xf(n, true); }
        pos.set(p, v * 3); nr.set(n, v * 3);
      }
      const idx = M.idx.slice();
      if (mirror) for (let t = 0; t < idx.length; t += 3) { const tmp = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = tmp; }
      parts.push({ pos, nrm: nr, idx, A });
    };
    // gövde
    const body = buildBody(J);
    const MB = mesh(body.piece, 1.15); lap('body-mesh'); pushPart(MB, attribute(body.piece, MB, body.rule)); lap('body-attr');
    // baş
    const head = buildHead(J);
    const MH = mesh(head.piece, 0.55);
    const AH0 = attribute(head.piece, MH, head.rule);
    { const H = J.head, k = 0.88; for (let v = 0; v < MH.pos.length; v += 3) { MH.pos[v] = H[0] + (MH.pos[v] - H[0]) * k; MH.pos[v + 1] = H[1] - 1.2 + (MH.pos[v + 1] - H[1]) * k; MH.pos[v + 2] = H[2] + (MH.pos[v + 2] - H[2]) * k; } } lap('head-mesh'); pushPart(MH, AH0); lap('head-attr');
    // ayakkabılar (sağ üret, sol ayna)
    const shoe = buildShoe(J);
    const MS = mesh(shoe.piece, 0.62); const AS = attribute(shoe.piece, MS, shoe.rule);
    pushPart(MS, AS); lap('shoe');
    const ASL = { ...AS, si: AS.si.map((b) => b === BI.footR ? BI.footL : b) };
    pushPart(MS, ASL, null, true);
    // eller: açık ve yumruk, yerel → dinlenme çerçevesi
    for (const fist of [false, true]) {
      const hp = buildHand(fist);
      const MHd = mesh(hp, 0.42);
      const A = attribute(hp, MHd, () => [C_.skin, C_.skin, 1, 0]);
      for (const [S, mir] of [['R', false], ['L', true]]) {
        const wr = J['wr' + S], Y = J['dA' + S], X = FWD, Z = cross(X, Y);
        const xf = (p, isN) => { const w = add(add(add(isN ? [0, 0, 0] : wr, X, p[0]), Y, p[1]), Z, p[2]); return isN ? nrm(w) : w; };
        const bone = BI[(fist ? 'fist' : 'hand') + S];
        const AH = { ...A, si: A.si.map(() => bone), sw: A.sw.map((w, i) => (i % 4 === 0 ? 1 : 0)) };
        // ayna: yerel z → −z (sol avuç içi −Z yönünde); dönüşümden önce uygulanır
        pushPart(MHd, AH, xf, mir);
      }
      lap(fist ? 'fist' : 'hand');
    }
    // birleştir
    let NV = 0, NI = 0; for (const p of parts) { NV += p.pos.length / 3; NI += p.idx.length; }
    const D = { pos: new Float32Array(NV * 3), nrm: new Float32Array(NV * 3), si: new Uint16Array(NV * 4), sw: new Float32Array(NV * 4), reg: new Float32Array(NV), regw: new Float32Array(NV), cls: new Uint8Array(NV), cls2: new Uint8Array(NV), mask: new Float32Array(NV), hem: new Float32Array(NV), idx: NV < 65535 ? new Uint16Array(NI) : new Uint32Array(NI) };
    let vo = 0, io = 0;
    for (const p of parts) {
      const nv = p.pos.length / 3;
      D.pos.set(p.pos, vo * 3); D.nrm.set(p.nrm, vo * 3); D.si.set(p.A.si, vo * 4); D.sw.set(p.A.sw, vo * 4);
      D.reg.set(p.A.reg, vo); D.regw.set(p.A.regw, vo); D.cls.set(p.A.cls, vo); D.cls2.set(p.A.cls2, vo); D.mask.set(p.A.mask, vo); D.hem.set(p.A.hem, vo);
      for (let i = 0; i < p.idx.length; i++) D.idx[io + i] = p.idx[i] + vo;
      vo += nv; io += p.idx.length;
    }
    D.rest = J;
    D.ms = Math.round((typeof performance !== 'undefined' ? performance : Date).now() - t0);
    D.nv = NV; D.nt = NI / 3; D.times = TT.join(', ');
    return (DATA = D);
  }

  /* ---------- çalışma zamanı: kemik çerçeveleri ---------- */
  function create(THREE, ctx = {}) {
    const D = getData();
    const V3 = THREE.Vector3, Q = THREE.Quaternion;
    const colors = { ...DEF_COLORS, ...(ctx.colors || {}) };
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(D.pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(D.nrm, 3));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(D.si, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(D.sw, 4));
    const col = new Float32Array(D.nv * 3), col2 = new Float32Array(D.nv * 3), cc = CLS.map(k => new THREE.Color(colors[k]));
    for (let v = 0; v < D.nv; v++) { const a = cc[D.cls[v]], b = cc[D.cls2[v]]; col[v * 3] = a.r; col[v * 3 + 1] = a.g; col[v * 3 + 2] = a.b; col2[v * 3] = b.r; col2[v * 3 + 1] = b.g; col2[v * 3 + 2] = b.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('color2', new THREE.BufferAttribute(col2, 3));
    const rg = new Float32Array(D.nv * 4), RG = CLS.map((k) => ROUGH[k] ?? 0.8), SK = CLS.map((k) => (k === 'skin' || k === 'lip' ? 1 : 0));
    for (let v = 0; v < D.nv; v++) { rg[v * 4] = RG[D.cls[v]]; rg[v * 4 + 1] = RG[D.cls2[v]]; rg[v * 4 + 2] = SK[D.cls[v]]; rg[v * 4 + 3] = SK[D.cls2[v]]; }
    geo.setAttribute('aRgh', new THREE.BufferAttribute(rg, 4));
    geo.setAttribute('aMask', new THREE.BufferAttribute(D.mask, 1));
    geo.setAttribute('aHem', new THREE.BufferAttribute(D.hem, 1));
    geo.setAttribute('aReg', new THREE.BufferAttribute(D.reg, 1));
    geo.setAttribute('aRegW', new THREE.BufferAttribute(D.regw, 1));
    geo.setIndex(new THREE.BufferAttribute(D.idx, 1));
    geo.computeBoundingSphere();

    // kas vurgusu: bölge başına etkinlik (0..1) → renk karışımı + hafif ışıma
    const uAct = { value: new Float32Array(NREG) }, uRegCol = { value: Array.from({ length: NREG }, () => new THREE.Color(ctx.accent || '#FF7A1A')) }, uGlow = { value: 0.25 };
    const ghost = !!ctx.ghost;
    const mat = ghost ? new THREE.MeshBasicMaterial({ color: new THREE.Color(ctx.ghost.color || '#11803F'), transparent: true, opacity: ctx.ghost.opacity || 0.3, depthWrite: false })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, envMapIntensity: 0.6 });
    if (ghost) {
      // hayalet yalnız asıl figürün dışında kalan yerde görünür (şablon tamponu): figürün üstünü yeşile boyamaz
      Object.assign(mat, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp });
    } else {
      Object.assign(mat, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
    }
    if (!ghost) {
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uAct = uAct; sh.uniforms.uRegCol = uRegCol; sh.uniforms.uGlow = uGlow;
        sh.vertexShader = 'attribute float aReg;\nattribute float aRegW;\nattribute vec3 color2;\nattribute float aMask;\nattribute float aHem;\nattribute vec4 aRgh;\nuniform float uAct[' + NREG + '];\nuniform vec3 uRegCol[' + NREG + '];\nvarying float vLvl;\nvarying float vRW;\nvarying vec3 vHC;\nvarying vec3 vColB;\nvarying float vMask;\nvarying float vHem;\nvarying vec4 vRgh;\n' +
          sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  int ri = int(aReg + 0.5); vLvl = uAct[ri]; vHC = uRegCol[ri]; vRW = aRegW; vColB = color2; vMask = aMask; vHem = aHem; vRgh = aRgh;');
        sh.fragmentShader = 'varying float vLvl;\nvarying float vRW;\nvarying vec3 vHC;\nvarying vec3 vColB;\nvarying float vMask;\nvarying float vHem;\nvarying vec4 vRgh;\nuniform float uGlow;\n' +
          sh.fragmentShader
            .replace('#include <color_fragment>', '#include <color_fragment>\n' +
              '  float cm = smoothstep(-0.16, 0.16, vMask);\n' +
              '  vec3 base = mix(vColor, vColB, cm);\n' +
              '  base *= 1.0 - 0.2 * vHem * cm * (1.0 - smoothstep(0.35, 0.5, vMask));\n' +
              '  diffuseColor.rgb = diffuse * base;\n' +
              // kas vurgusu: kasın ortasında yoğun, kenara doğru sönen (düz leke değil); altındaki cilt/kumaş dokusu kalır
              '  float hk = smoothstep(0.1, 0.92, vRW) * clamp(vLvl, 0.0, 1.0);\n' +
              '  diffuseColor.rgb = mix(diffuseColor.rgb, vHC * (0.75 + 0.25 * dot(base, vec3(0.33))), hk * 0.78);\n' +
              '  float skinW = mix(vRgh.z, vRgh.w, cm);')
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vRgh.x, vRgh.y, cm);')
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' +
              '  vec3 vdir = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition);\n' +
              '  float fr = pow(1.0 - clamp(dot(normal, vdir), 0.0, 1.0), 2.5);\n' +
              // ciltte ışık geçirgenliği taklidi: kenarda sıcak, kırmızımsı dolgu (ölü gri gölge olmasın)
              '  totalEmissiveRadiance += skinW * diffuseColor.rgb * vec3(0.5, 0.2, 0.12) * (0.03 + 0.3 * fr);\n' +
              '  totalEmissiveRadiance += vHC * hk * (uGlow + 0.35 * fr);');
      };
      mat.customProgramCacheKey = () => 'forma-human-mus';
    }

    // kemikler: düz hiyerarşi, dünya matrisleri her karede doğrudan yazılır
    const group = new THREE.Group();
    const bones = BONES.map((n) => { const b = new THREE.Bone(); b.name = n; b.matrixAutoUpdate = false; group.add(b); return b; });
    const Jr = {}; for (const k in D.rest) if (Array.isArray(D.rest[k]) && D.rest[k].length === 3) Jr[k] = new V3(...D.rest[k]);

    const MAIN = ['pelvis', 'chest', 'neck', 'head', 'upperR', 'foreR', 'handR', 'thighR', 'shinR', 'footR', 'upperL', 'foreL', 'handL', 'thighL', 'shinL', 'footL'];
    const fr = {}; for (const n of MAIN) fr[n] = { q: new Q(), o: new V3() };
    const _x = new V3(), _y = new V3(), _z = new V3(), _d = new V3(), _t = new V3(), _m = new THREE.Matrix4(), _q = new Q(), _q2 = new Q();
    const FW = new V3(1, 0, 0), UPZ = new V3(0, 0, 1), YAX = new V3(0, 1, 0);
    function basisQ(Y, Zh, q) {
      _z.copy(Zh).addScaledVector(Y, -Zh.dot(Y));
      if (_z.lengthSq() < 1e-8) { _z.set(0, 0, 1).addScaledVector(Y, -Y.z); if (_z.lengthSq() < 1e-8) _z.set(1, 0, 0).addScaledVector(Y, -Y.x); }
      _z.normalize(); _x.crossVectors(Y, _z); _m.makeBasis(_x, Y, _z); return q.setFromRotationMatrix(_m);
    }
    const FT = { R: basisQ(new V3(0, 0, 1), new V3(0, -1, 0), new Q()), L: basisQ(new V3(0, 0, -1), new V3(0, 1, 0), new Q()) };
    const FF = basisQ(new V3(1, 0, 0), new V3(0, 0, 1), new Q());
    const DT = { R: new V3(0, 0, 1), L: new V3(0, 0, -1) };
    const _iq = new Q(), _a = new V3(), _b = new V3();
    const dir = (from, to, out) => { out.subVectors(to, from); const l = out.length(); if (l < 1e-6) out.set(0, -1, 0); else out.divideScalar(l); return l; };
    const yOf = (q, out) => out.set(0, 1, 0).applyQuaternion(q);
    const lens = {};
    function solve(J, grip) {
      // leğen ve göğüs
      fr.pelvis.o.copy(J.hip); dir(J.hip, J.mid, _y); dir(J.hipL, J.hipR, _a); basisQ(_y, _a, fr.pelvis.q);
      lens.pelvis = J.hip.distanceTo(J.mid);
      fr.chest.o.copy(J.mid); dir(J.mid, J.neck, _y); dir(J.shL, J.shR, _a); basisQ(_y, _a, fr.chest.q);
      lens.chest = J.mid.distanceTo(J.neck);
      for (const S of ['R', 'L']) { lens['upper' + S] = J['sh' + S].distanceTo(J['el' + S]); lens['fore' + S] = J['el' + S].distanceTo(J['wr' + S]); lens['thigh' + S] = J['hip' + S].distanceTo(J['kn' + S]); lens['shin' + S] = J['kn' + S].distanceTo(J['an' + S]); }
      dir(J.neck, J.head, _y); _a.set(0, 0, 1).applyQuaternion(fr.chest.q); basisQ(_y, _a, fr.neck.q); fr.neck.o.copy(J.neck);
      fr.head.q.copy(fr.neck.q); fr.head.o.copy(J.head);
      _iq.copy(fr.chest.q).invert();
      for (const S of ['R', 'L']) {
        // üst kol: göğüs çerçevesinde T duruşundan en kısa dönüş (bükülme ekseni tutarlı kalır)
        const U = fr['upper' + S], Fo = fr['fore' + S], Ha = fr['hand' + S];
        dir(J['sh' + S], J['el' + S], _d); _t.copy(_d).applyQuaternion(_iq);
        _q.setFromUnitVectors(DT[S], _t); U.q.copy(fr.chest.q).multiply(_q).multiply(FT[S]); U.o.copy(J['sh' + S]);
        dir(J['el' + S], J['wr' + S], _d); yOf(U.q, _b); _q.setFromUnitVectors(_b, _d); Fo.q.copy(_q).multiply(U.q); Fo.o.copy(J['el' + S]);
        dir(J['wr' + S], J['hd' + S], _d); yOf(Fo.q, _b); _q.setFromUnitVectors(_b, _d); Ha.q.copy(_q).multiply(Fo.q); Ha.o.copy(J['wr' + S]);
        // tutuş: parmak eklemi çizgisini tutamak eksenine çevir (bilek dönüşü), önkola yarısı
        let tw = 0;
        const g = grip && grip[S];
        if (g && g.palm) {
          // avuç içi verilen yöne (ör. zemine) baksın: tam ±180° bükülme
          yOf(Ha.q, _b); _a.copy(PN[S]).applyQuaternion(Ha.q);
          _t.copy(g.palm).addScaledVector(_b, -g.palm.dot(_b));
          if (_t.lengthSq() > 0.04) { _t.normalize(); tw = Math.atan2(_x.crossVectors(_a, _t).dot(_b), _a.dot(_t)); _q2.setFromAxisAngle(YAX, tw); Ha.q.multiply(_q2); }
        } else if (g && g.axis) {
          yOf(Ha.q, _b); _a.copy(KN[S]).applyQuaternion(Ha.q);
          _t.copy(g.axis).addScaledVector(_b, -g.axis.dot(_b));
          if (_t.lengthSq() > 0.09) {
            _t.normalize();
            tw = Math.atan2(_x.crossVectors(_a, _t).dot(_b), _a.dot(_t));
            if (tw > Math.PI / 2) tw -= Math.PI; else if (tw < -Math.PI / 2) tw += Math.PI;
            _q2.setFromAxisAngle(YAX, tw); Ha.q.multiply(_q2);
          }
        }
        twist[S] = tw;
        // bacak: leğen çerçevesinde "ileri"den en kısa dönüş
        const Th = fr['thigh' + S], Sh = fr['shin' + S], Ft = fr['foot' + S];
        _iq2.copy(fr.pelvis.q).invert();
        dir(J['hip' + S], J['kn' + S], _d); _t.copy(_d).applyQuaternion(_iq2);
        _q.setFromUnitVectors(FW, _t); Th.q.copy(fr.pelvis.q).multiply(_q).multiply(FF); Th.o.copy(J['hip' + S]);
        dir(J['kn' + S], J['an' + S], _d); yOf(Th.q, _b); _q.setFromUnitVectors(_b, _d); Sh.q.copy(_q).multiply(Th.q); Sh.o.copy(J['kn' + S]);
        dir(J['heel' + S], J['toe' + S], _d); yOf(Sh.q, _b); _q.setFromUnitVectors(_b, _d); Ft.q.copy(_q).multiply(Sh.q); Ft.o.copy(J['an' + S]);
      }
    }
    const _iq2 = new Q();
    const twist = { R: 0, L: 0 };
    const KN = { R: new V3(), L: new V3() }, PN = { R: new V3(), L: new V3() };
    // dinlenme çerçeveleri
    solve(Jr, null);
    const rest = {}; for (const n of MAIN) rest[n] = { q: fr[n].q.clone(), o: fr[n].o.clone(), iq: fr[n].q.clone().invert() };
    const restLen = { ...lens };
    const ly = (n) => Math.max(0.85, Math.min(1.15, lens[n] / restLen[n]));
    for (const S of ['R', 'L']) {
      KN[S].copy(FW).applyQuaternion(rest['hand' + S].iq);  // başparmak yönü (el yerel)
      // avuç içi normali (dinlenmede sağ el +X×Y, sol el ayna)
      const dA = new V3(...D.rest['dA' + S]); PN[S].crossVectors(FW, dA).multiplyScalar(S === 'R' ? 1 : -1).normalize().applyQuaternion(rest['hand' + S].iq);
    }
    // yardımcı kemik pivotları (dinlenme)
    const HELP = { spineH: ['pelvis', 'chest', 'mid'] };
    for (const S of ['R', 'L']) Object.assign(HELP, { ['shH' + S]: ['chest', 'upper' + S, 'sh' + S], ['elH' + S]: ['upper' + S, 'fore' + S, 'el' + S], ['hipH' + S]: ['pelvis', 'thigh' + S, 'hip' + S], ['knH' + S]: ['thigh' + S, 'shin' + S, 'kn' + S], ['anH' + S]: ['shin' + S, 'foot' + S, 'an' + S] });
    const ONE = new V3(1, 1, 1), ZERO = new V3(1e-4, 1e-4, 1e-4), _s = new V3();
    const bindOf = (n) => {
      if (HELP[n]) return new THREE.Matrix4().makeTranslation(Jr[HELP[n][2]].x, Jr[HELP[n][2]].y, Jr[HELP[n][2]].z);
      const base = n.startsWith('fist') ? 'hand' + n.slice(4) : n.startsWith('foreTw') ? 'fore' + n.slice(6) : n === 'spineH' ? 'pelvis' : n;
      return new THREE.Matrix4().compose(rest[base].o, rest[base].q, ONE);
    };
    bones.forEach((b, i) => { b.matrix.copy(bindOf(BONES[i])); b.matrixWorldNeedsUpdate = true; });
    group.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones);
    const skin = new THREE.SkinnedMesh(geo, mat);
    skin.bind(skeleton, new THREE.Matrix4());
    skin.frustumCulled = false;
    let pre = null, preMat = null;
    if (!ghost) { skin.castShadow = true; skin.receiveShadow = false; }
    else {
      // hayalet: önce yalnız derinlik, sonra tek katman yarı saydam renk → üst üste binen parçalar lekelenmez
      preMat = new THREE.MeshBasicMaterial({ colorWrite: false });
      pre = new THREE.SkinnedMesh(geo, preMat); pre.bind(skeleton, new THREE.Matrix4()); pre.frustumCulled = false; pre.renderOrder = 9; group.add(pre);
      mat.depthFunc = THREE.LessEqualDepth; skin.renderOrder = 10;
    }
    group.add(skin);
    if (ctx.outline) {
      const o = new THREE.SkinnedMesh(geo, ctx.outline);
      o.bind(skeleton, new THREE.Matrix4()); o.frustumCulled = false; o.renderOrder = -1; group.add(o);
    }

    // kare güncellemesi
    const dq = {}; for (const n of MAIN) dq[n] = new Q();
    const _hq = new Q(), _sc = new V3();
    function setMain(n, bone, sc) { bones[BI[bone || n]].matrix.compose(fr[n].o, fr[n].q, sc || ONE); bones[BI[bone || n]].matrixWorldNeedsUpdate = true; }
    function update(J, info = {}) {
      solve(J, info.grip);
      for (const n of MAIN) dq[n].copy(fr[n].q).multiply(rest[n].iq);
      // gövde: boy oranı (ön görünümde gövde kısalabilir) + nefes (göğüs derinliği)
      const br = info.breath || 0;
      setMain('pelvis', null, _sc.set(1, lens.pelvis / restLen.pelvis, 1));
      setMain('chest', null, _sc.set(1 + 0.022 * br, lens.chest / restLen.chest, 1 + 0.01 * br));
      setMain('neck'); setMain('head');
      for (const S of ['R', 'L']) {
        setMain('upper' + S, null, _sc.set(1, ly('upper' + S), 1)); setMain('fore' + S, null, _sc.set(1, ly('fore' + S), 1));
        setMain('thigh' + S, null, _sc.set(1, ly('thigh' + S), 1)); setMain('shin' + S, null, _sc.set(1, ly('shin' + S), 1)); setMain('foot' + S);
        const fist = !!(info.grip && info.grip[S] && info.grip[S].fist);
        setMain('hand' + S, 'hand' + S, fist ? ZERO : ONE);
        setMain('hand' + S, 'fist' + S, fist ? ONE : ZERO);
        // önkol bükülmesi: el dönüşünün yarısı
        _hq.setFromAxisAngle(YAX, twist[S] / 2);
        _q.copy(fr['fore' + S].q).multiply(_hq);
        bones[BI['foreTw' + S]].matrix.compose(fr['fore' + S].o, _q, _sc.set(1, ly('fore' + S), 1)); bones[BI['foreTw' + S]].matrixWorldNeedsUpdate = true;
      }
      // yardımcılar: iki kemiğin dinlenmeden sapmasının yarısı, eklem noktasında
      for (const n in HELP) {
        const [a, b, j] = HELP[n];
        _hq.copy(dq[a]).slerp(dq[b], 0.5);
        bones[BI[n]].matrix.compose(J[j], _hq, ONE); bones[BI[n]].matrixWorldNeedsUpdate = true;
      }
    }
    // tutamak merkezi (yumruğun ortası): ekipman bu noktaya yerleşir
    const GRIP_LOCAL = new V3(0, 5.7, 1.5);
    function gripPoint(S, out) {
      const f = fr['hand' + S];
      out.copy(GRIP_LOCAL);
      if (S === 'L') out.z = -out.z;
      // el yerel → dünya: dinlenme çerçevesine göre (el geometrisi wr + X·x + Y·y + Z·z ile kuruldu)
      const restBasis = HB[S];
      _t.set(0, 0, 0).addScaledVector(restBasis.X, out.x).addScaledVector(restBasis.Y, out.y).addScaledVector(restBasis.Z, out.z);
      _t.applyQuaternion(rest['hand' + S].iq).applyQuaternion(f.q);
      return out.copy(f.o).add(_t);
    }
    const HB = {};
    for (const S of ['R', 'L']) { const Y = new V3(...D.rest['dA' + S]); const X = new V3(1, 0, 0); HB[S] = { X, Y, Z: new V3().crossVectors(X, Y) }; }
    // levels: { kas: seviye 0..1 }, colors: { kas: renk } (ana kas koyu, yardımcı kas açık ton)
    function setMuscles(levels, glow, colors) {
      uAct.value.fill(0);
      for (const k in levels) if (REG[k]) { uAct.value[REG[k]] = levels[k]; if (colors && colors[k]) uRegCol.value[REG[k]].set(colors[k]); }
      uGlow.value = glow ?? uGlow.value;
    }
    return {
      group, mesh: skin, update, gripPoint, setMuscles,
      dispose() { geo.dispose(); mat.dispose(); preMat && preMat.dispose(); skeleton.dispose && skeleton.dispose(); },
    };
  }

  const setData = (d) => { if (!DATA && d && d.pos) DATA = d; };
  const ready = () => !!DATA;
  return { create, getData, setData, ready, REG, BONES, _test: { restSkeleton, makePiece, mesh, sdPrim } };
}
const Human3D = __formaHumanModule();

/* gövde verisini arka planda hazırla (Web Worker; olmazsa boşta ana iş parçacığında) — ilk 3D açılışı beklemesin */
Human3D.prepare = (() => {
  let p = null;
  return () => p || (p = new Promise((resolve) => {
    if (Human3D.ready() || typeof FIG === 'undefined') return resolve(Human3D.ready());
    const idle = () => (window.requestIdleCallback || ((f) => setTimeout(f, 60)))(() => { try { Human3D.getData(); } catch (e) { console.warn('[human3d]', e); } resolve(Human3D.ready()); });
    try {
      const src = 'const FIG = ' + JSON.stringify(FIG) + ';\nconst H = (' + __formaHumanModule.toString() + ')();\n' +
        'const D = H.getData();\npostMessage(D, [D.pos.buffer, D.nrm.buffer, D.si.buffer, D.sw.buffer, D.reg.buffer, D.regw.buffer, D.cls.buffer, D.cls2.buffer, D.mask.buffer, D.hem.buffer, D.idx.buffer]);';
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      const w = new Worker(url);
      const done = (ok) => { try { w.terminate(); URL.revokeObjectURL(url); } catch { } if (!ok) idle(); };
      const to = setTimeout(() => done(false), 15000);
      w.onmessage = (e) => { clearTimeout(to); Human3D.setData(e.data); done(true); resolve(true); };
      w.onerror = () => { clearTimeout(to); done(false); };
    } catch { idle(); }
  }));
})();
if (typeof window !== 'undefined' && window.document) setTimeout(() => { try { if (typeof Anim3D === 'undefined' || Anim3D.ok) Human3D.prepare(); } catch { } }, 900);

