/* Forma — 3D hareket motoru (three.js r149)
   anatomy skill ilkeleri: dört tonlu (toon) gölge, ince kontur, izometrik ortografik kamera, ayaklı platform,
   tek vurgu = çalışan kas, gerçek gölge, sakin hareket, ekran dışında durur, azaltılmış harekette sabit kare.
   Hareket verisi anim.js'deki desenlerden gelir: her karede 2D eklem çözümü 3D'ye taşınır. */

const Anim3D = (() => {
  const T = () => window.THREE;
  const ok = (() => {
    try {
      if (!window.THREE || !window.WebGLRenderingContext) return false;
      const c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch { return false; }
  })();

  /* ---- yanal (sol/sağ) mesafeler: yan görünüm desenlerinde yakın uzuv = sağ (+Z), uzak = sol (−Z) ---- */
  const LAT0 = { hip: 8.4, kn: 8.2, an: 8.6, toe: 9.4, heel: 8.4, sh: 15.4, el: 16.6, wr: 16.2, hd: 16.2 };
  // tek nesneyi iki elle tutma (goblet, kettlebell, sağlık topu): eller göğüs önünde birleşir
  const LAT_TWO = { ...LAT0, el: 13, wr: 5.4, hd: 4.6 };

  /* ön görünüm çözümü + derinlik (ileri) bileşeni: anim.js solveFront ile aynı zincir, 3 boyutlu */
  function solveFront3(p, spec) {
    const L = FIG;
    const g = (k, side) => { const v = p[k + side]; return v != null ? v : p[k]; };
    const proj = (al, be, sgn) => [sgn * Math.sin(al * D2R) * Math.cos(be * D2R), Math.cos(al * D2R), Math.sin(al * D2R) * Math.sin(be * D2R)];
    const up = [Math.sin(p.t * D2R), -Math.cos(p.t * D2R), 0], perp = [Math.cos(p.t * D2R), Math.sin(p.t * D2R), 0];
    const add3 = (a, v, k = 1) => [a[0] + v[0] * k, a[1] + v[1] * k, a[2] + v[2] * k];
    const P = [0, 0, 0];
    const chest = add3(P, up, L.L1 * p.tl), neck = add3(chest, up, L.L2 * p.tl), shc = add3(neck, up, -(3 - (p.sh || 0)));
    const pts = { pelvis: P, chest, neck, head: add3(neck, up, L.NECK + L.HEAD) };
    const twist = Math.sqrt(Math.max(0, 1 - (p.sw || 1) * (p.sw || 1)));
    const tdirS = Math.sign((g('z', 'L') || 0) - (g('z', 'R') || 0)) || 0;
    for (const [side, sgn] of [['L', -1], ['R', 1]]) {
      const sh = add3(add3(shc, perp, sgn * L.SW * (p.sw || 1)), [0, 0, 1], -sgn * L.SW * twist * tdirS);
      const el = add3(sh, proj(g('a', side), g('z', side), sgn), L.UA);
      const fa = g('f', side) != null ? g('f', side) : g('a', side), fz = g('fz', side) != null ? g('fz', side) : g('z', side);
      const wr = add3(el, proj(fa, fz, sgn), L.FA);
      const hip = add3(P, [1, 0, 0], sgn * L.HW);
      const kn = add3(hip, proj(g('l', side), g('lz', side), sgn), L.TH);
      const sa = g('s', side) != null ? g('s', side) : g('l', side), sz = g('sz', side) != null ? g('sz', side) : 0;
      const an = add3(kn, proj(sa, sz, sgn), L.SH);
      Object.assign(pts, { ['sh' + side]: sh, ['el' + side]: el, ['wr' + side]: wr, ['hip' + side]: hip, ['kn' + side]: kn, ['an' + side]: an });
    }
    // bp: üst gövde leğen çevresinde yanal eksende öne/arkaya döner (anim.js solveFront ile aynı)
    if (p.bp) {
      const cb = Math.cos(p.bp * D2R), sb = Math.sin(p.bp * D2R);
      for (const k of FRONT_UPPER) { const q = pts[k]; pts[k] = [q[0], q[1] * cb + q[2] * sb, -q[1] * sb + q[2] * cb]; }
    }
    // sabitleme: 2D çözümle aynı ofset (derinlik sabit)
    const g2 = solveFront(p, spec);
    const off = [g2.pelvis[0] - pts.pelvis[0], g2.pelvis[1] - pts.pelvis[1]];
    const rot = p.rot || 0, c = Math.cos(rot * D2R), s = Math.sin(rot * D2R);
    const out = {};
    for (const [k, q] of Object.entries(pts)) {
      const x = rot ? q[0] * c - q[1] * s : q[0], y = rot ? q[0] * s + q[1] * c : q[1];
      out[k] = [x + off[0], y + off[1], q[2]];
    }
    // IK ile çözülen uzuvlar için 2D sonucu kullan, derinliği ara değerle
    for (const side of ['L', 'R']) {
      for (const k of ['el', 'wr', 'kn', 'an']) {
        const q2 = g2[k + side];
        if (Math.hypot(q2[0] - out[k + side][0], q2[1] - out[k + side][1]) > 0.5) out[k + side] = [q2[0], q2[1], k === 'el' || k === 'kn' ? out[k + side][2] * 0.5 : 0];
      }
    }
    return { out, g2 };
  }

  /* 2D çözüm → 3D eklemler (THREE.Vector3) */
  // LAT.R / LAT.L (isteğe bağlı): o yanın tablosu (ör. tek kollu konsantrasyon curl'de dirsek uyluğun içinde)
  function jointsSide(g, cx, J, LAT = LAT0) {
    const V = (q, z) => J._v(q[0] - cx, FLOOR - q[1], z);
    J.hip = V(g.hip, 0); J.mid = V(g.mid, 0); J.neck = V(g.neck, 0); J.head = V(g.head, 0);
    J.back = V(vadd(vadd(g.sh, g.nb, 7), tdir(g.t2), -1), 0);
    for (const [S, k2, sg] of [['R', '', 1], ['L', '2', -1]]) {
      const Ls = (sg > 0 ? LAT.R : LAT.L) || LAT;
      J['sh' + S] = V(g.sh, sg * Ls.sh); J['el' + S] = V(g['el' + k2], sg * Ls.el); J['wr' + S] = V(g['wr' + k2], sg * Ls.wr); J['hd' + S] = V(g['hd' + k2], sg * Ls.hd);
      J['hip' + S] = V(g.hip, sg * Ls.hip); J['kn' + S] = V(g['kn' + k2], sg * Ls.kn); J['an' + S] = V(g['an' + k2], sg * Ls.an);
      J['toe' + S] = V(g['toe' + k2], sg * Ls.toe); J['heel' + S] = V(g['heel' + k2], sg * Ls.heel);
    }
    // tw: üst gövde (omuzlar, kollar, baş) gövde ekseni (orta → boyun) çevresinde döner (Rodrigues; derece, + = sağ omuz öne)
    if (g.tw) {
      const th = g.tw * D2R, c = Math.cos(th), s = Math.sin(th), m = J.mid;
      let kx = J.neck.x - m.x, ky = J.neck.y - m.y, kz = J.neck.z - m.z; const kl = Math.hypot(kx, ky, kz) || 1; kx /= kl; ky /= kl; kz /= kl;
      for (const k of ['shR', 'shL', 'elR', 'elL', 'wrR', 'wrL', 'hdR', 'hdL', 'head']) {
        const v = J[k], x = v.x - m.x, y = v.y - m.y, z = v.z - m.z, d = (kx * x + ky * y + kz * z) * (1 - c);
        v.set(m.x + x * c + (ky * z - kz * y) * s + kx * d, m.y + y * c + (kz * x - kx * z) * s + ky * d, m.z + z * c + (kx * y - ky * x) * s + kz * d);
      }
    }
  }
  function jointsFront(f, cx, J) {
    const V = (q) => J._v(q[2], FLOOR - q[1], q[0] - cx);
    for (const k of ['pelvis', 'chest', 'neck', 'head', 'shL', 'shR', 'elL', 'elR', 'wrL', 'wrR', 'hipL', 'hipR', 'knL', 'knR', 'anL', 'anR']) J[k] = V(f[k]);
    J.hip = J.pelvis; J.mid = J.chest;
    J.back = J._v(J.neck.x - 7, J.neck.y - 3, J.neck.z);
    for (const S of ['L', 'R']) {
      const fw = J._v(0, 0, 0).subVectors(J['wr' + S], J['el' + S]).normalize();
      J['hd' + S] = J._v(0, 0, 0).copy(J['wr' + S]).addScaledVector(fw, FIG.HAND);
      J['heel' + S] = J._v(J['an' + S].x - 3, J['an' + S].y, J['an' + S].z);
      J['toe' + S] = J._v(J['an' + S].x + 12, Math.max(1.5, J['an' + S].y - 2), J['an' + S].z + (S === 'R' ? 2 : -2));
    }
  }

  /* ---- tema renkleri ---- */
  function themeColors() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n, d) => (cs.getPropertyValue(n) || '').trim() || d;
    return {
      body: v('--m3d-body', '#E9E6E1'), joint: v('--m3d-joint', '#C9C2B8'), ink: v('--m3d-ink', '#1E242C'), plateTop: v('--m3d-base', '#D9DEE5'),
      baseSide: v('--m3d-base-side', '#AEB6C1'), metal: v('--m3d-metal', '#59616C'), plate: v('--m3d-plate', '#353B44'), pad: v('--m3d-pad', '#3B434E'),
      frame: v('--m3d-frame', '#8F99A6'), chrome: v('--m3d-chrome', '#D7DCE3'), accent: v('--accent', '#FF7A1A'), accent2: v('--m3d-accent2', '#FFC08F'),
      bad: v('--bad', '#C8303B'), bad2: v('--m3d-bad2', '#F2A3A9'), sec: v('--m3d-sec', '#F6B93B'), good: v('--good', '#11803F'), line: v('--m3d-line', '#6B7480'), water: v('--carbs', '#2F6BED'), tick: v('--m3d-tick', '#5A6472'), mat: v('--m3d-mat', '#7C93A3'),
    };
  }

  function humanColors() {
    const cs = getComputedStyle(document.documentElement);
    const o = {};
    for (const k of ['skin', 'shirt', 'shorts', 'shoe', 'hair']) { const v = (cs.getPropertyValue('--m3d-' + k) || '').trim(); if (v) o[k] = v; }
    return o;
  }
  /* dört tonlu toon rampası (anatomy: üst, ışık, gölge, koyu yüz) */
  function rampTexture() {
    const THREE = T();
    const data = new Uint8Array([72, 72, 72, 255, 132, 132, 132, 255, 196, 196, 196, 255, 255, 255, 255, 255]);
    const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
    tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
    return tex;
  }
  /* stüdyo ortamı (görüntü tabanlı ışık): sıcak tavan, açık ufuk, koyu zemin + üç yumuşak ışık kutusu → PBR yansıma/dolgu.
     Bir kez PMREM'e çevrilir; yalnızca çekirdek three.js (RoomEnvironment eki gerekmez). */
  function studioEnv(renderer) {
    const THREE = T(), sc = new THREE.Scene(), trash = [];
    const sg = new THREE.SphereGeometry(100, 48, 24), pa = sg.attributes.position, cl = new Float32Array(pa.count * 3);
    const top = new THREE.Color('#b9b2a8'), mid = new THREE.Color('#8a8f97'), low = new THREE.Color('#3a3d42'), c = new THREE.Color();
    for (let i = 0; i < pa.count; i++) { const y = pa.getY(i) / 100; c.copy(y > 0 ? mid : low).lerp(y > 0 ? top : mid, y > 0 ? Math.pow(y, 0.7) : 1 + y); cl.set([c.r, c.g, c.b], i * 3); }
    sg.setAttribute('color', new THREE.BufferAttribute(cl, 3));
    const sm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }); trash.push(sg, sm);
    sc.add(new THREE.Mesh(sg, sm));
    const box = (w, h, x, y, z, k) => { const g = new THREE.PlaneGeometry(w, h), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * 0.97), side: THREE.DoubleSide }); trash.push(g, m); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.lookAt(0, 0, 0); sc.add(o); };
    box(60, 40, -40, 70, 50, 3.2); box(40, 70, 70, 20, -30, 1.1); box(70, 18, 10, 90, -60, 1.6);
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(sc, 0.035);
    pm.dispose(); for (const t of trash) t.dispose();
    return rt;
  }
  /* kas lifi dokusu */
  function fiberTexture() {
    const THREE = T();
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 128);
    for (let i = 0; i < 64; i += 4) { x.fillStyle = i % 8 ? 'rgba(0,0,0,.06)' : 'rgba(0,0,0,.12)'; x.fillRect(i, 0, 1.5, 128); }
    const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(0,0,0,.18)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.18)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 128);
    const tex = new THREE.CanvasTexture(c); tex.needsUpdate = true;
    return tex;
  }
  /* kontur: arka yüz kabuğu, ekran uzayında sabit piksel kalınlığı (ölçekten bağımsız) */
  const OUTLINE_RES = { value: null };
  function outlineMaterial(color, px) {
    const THREE = T();
    if (!OUTLINE_RES.value) OUTLINE_RES.value = new THREE.Vector2(600, 500);
    return new THREE.ShaderMaterial({
      uniforms: { uColor: { value: color }, uPx: { value: px }, uRes: OUTLINE_RES },
      vertexShader: 'uniform float uPx; uniform vec2 uRes;\n' +
        'void main() {\n' +
        '  vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n' +
        '  vec3 n = normalMatrix * normal;\n' +
        '  vec2 d = n.xy; float l = length(d); d = l > 1e-5 ? d / l : vec2(0.0);\n' +
        '  clip.xy += d * uPx * 2.0 / uRes * clip.w;\n' +
        '  gl_Position = clip;\n' +
        '}',
      fragmentShader: 'uniform vec3 uColor; void main() { gl_FragColor = vec4(uColor, 1.0); }',
      side: THREE.BackSide,
    });
  }

  // iskelet kaplamalı (SkinnedMesh) gövde için aynı kontur
  function outlineMaterialSkin(color, px) {
    const THREE = T();
    if (!OUTLINE_RES.value) OUTLINE_RES.value = new THREE.Vector2(600, 500);
    return new THREE.ShaderMaterial({
      uniforms: { uColor: { value: color }, uPx: { value: px }, uRes: OUTLINE_RES, uBias: { value: 0.0028 } },
      vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nuniform float uPx; uniform vec2 uRes; uniform float uBias;\n' +
        'void main() {\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\n' +
        '  vec4 clip = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);\n' +
        '  vec3 n = normalMatrix * objectNormal;\n' +
        '  vec2 d = n.xy; float l = length(d); d = l > 1e-5 ? d / l : vec2(0.0);\n' +
        '  clip.xy += d * uPx * 2.0 / uRes * clip.w;\n' +
        '  clip.z += uBias * clip.w;\n' +
        '  gl_Position = clip;\n' +
        '}',
      fragmentShader: 'uniform vec3 uColor; void main() { gl_FragColor = vec4(uColor, 1.0); }',
      side: THREE.BackSide,
    });
  }
  /* elde tutulan ekipman: yumruk + tutamak ekseni (lat = yanal, fwd = ileri) */
  const GRIP = { plate: 'lat', db: 'lat', hbar: 'lat', bar: 'lat', cable: 'lat', wheel: 'lat', rower: 'lat', bike: 'lat', ebike: 'lat', rope: 'lat', landmine: 'lat', lever: 'lat', dbF: 'fwd', pbars: 'fwd', skierg: 'fwd', pecdeck: 'up' };
  // makine tutamakları çizilmeyen hareketler: eller yine de tutamak tutar gibi yumruk
  const FIST_MOVES = new Set(['chest_press', 'machine_row', 'pec_deck', 'abduction', 'adduction', 'leg_press']);
  function gripInfo(THREE, props, view, key) {
    const g = { R: null, L: null };
    if (FIST_MOVES.has(key)) { g.R = { fist: true, axis: null }; g.L = { fist: true, axis: null }; }
    const lat = new THREE.Vector3(0, 0, 1), fwd = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3(0, 1, 0);
    for (const pr of props || []) {
      const ax = GRIP[pr.k]; if (!ax) continue;
      const a = ax === 'fwd' ? fwd : ax === 'up' ? up : lat;
      const at = pr.at || '';
      let sides = ['R', 'L'];
      if (pr.k === 'cable' || pr.k === 'dbF') {
        if (at === 'wrL' || at === 'wr2' || at === 'hd2') sides = ['L']; else if (at === 'wrR' || (view === 'side' && (at === 'wr' || at === 'hd'))) sides = view === 'side' ? ['R', 'L'] : ['R'];
      }
      if (pr.one) sides = ['R'];                                   // tek kollu (konsantrasyon curl): diğer el serbest
      for (const S of sides) g[S] = { fist: true, axis: a };
    }
    return g;
  }

  /* uzuv profilleri (yarıçap, 0..1 boy) — anatomik konik/şişkin hatlar */
  const PROF = {
    thigh: [[7.7, 0], [8.1, 0.16], [7.6, 0.42], [6.4, 0.74], [5.3, 1]],
    shin: [[5.1, 0], [5.7, 0.2], [5.0, 0.42], [3.7, 0.8], [3.1, 1]],
    upper: [[4.9, 0], [5.1, 0.24], [4.5, 0.6], [3.9, 1]],
    fore: [[4.0, 0], [4.2, 0.18], [3.4, 0.62], [2.7, 1]],
    abdomen: [[8.7, 0], [8.4, 0.35], [7.7, 0.75], [7.8, 1]],
    chest: [[7.8, 0], [8.6, 0.35], [9.2, 0.7], [8.4, 0.9], [4.6, 1]],
    neck: [[3.5, 0], [3.2, 0.6], [3.3, 1]],
  };
  const radiusAt = (prof, t) => { for (let i = 1; i < prof.length; i++) if (t <= prof[i][1]) { const [r0, t0] = prof[i - 1], [r1, t1] = prof[i]; return r0 + (r1 - r0) * (t - t0) / ((t1 - t0) || 1); } return prof[prof.length - 1][0]; };
  function latheGeo(prof) {
    const THREE = T();
    const pts = [new THREE.Vector2(0.001, prof[0][1] - 0.0001)];
    for (const [r, t] of prof) pts.push(new THREE.Vector2(r, t));
    pts.push(new THREE.Vector2(0.001, prof[prof.length - 1][1] + 0.0001));
    const g = new THREE.LatheGeometry(pts, 28);
    g.computeVertexNormals();
    return g;
  }

  /* kas → kemik, yüz, konum (t0..t1), kalınlık ölçeği, yanal kaydırma */
  const MUS3 = {
    quads: [['thigh', 1, 0.14, 0.9, 1, 0]], hamstrings: [['thigh', -1, 0.26, 0.92, 1, 0]], glutes: [['thigh', -1, -0.12, 0.3, 1.35, 0]],
    calves: [['shin', -1, 0.06, 0.55, 1.05, 0]], biceps: [['upper', 1, 0.16, 0.86, 1, 0]], triceps: [['upper', -1, 0.1, 0.9, 1, 0]],
    forearms: [['fore', 1, 0.04, 0.6, 0.95, 0]], chest: [['chest', 1, 0.5, 0.95, 0.75, 5.6]], back: [['chest', -1, 0.08, 0.82, 0.85, 6.2], ['abdomen', -1, 0.08, 0.95, 0.55, 2.6]],
    abs: [['abdomen', 1, 0.06, 0.98, 0.7, 0]], shoulders: [['delt']],
  };

  function create(host, opts) {
    if (!ok) return null;
    const THREE = T();
    const { mv, goodF, badF, mus, onFrame, onTap } = opts;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); }
    catch { return null; }
    const C = themeColors();
    const DPR = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(DPR);
    // gerçekçi görüntü: sRGB renk yönetimi (hex renkler doğrusala çevrilir), ACES ton eşleme, PBR + stüdyo ortamı
    // LOOK: ışık/pozlama ayarları (geliştirmede window.__m3dLook ile denenebilir)
    const LOOK = Object.assign({ exp: 0.78, sun: 1.4, hemi: 0.12, fill: 0.2, rim: 0.7, env: 0.65, tone: 'aces' }, window.__m3dLook || {});
    THREE.ColorManagement.legacyMode = false;
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = LOOK.tone === 'aces' ? THREE.ACESFilmicToneMapping : LOOK.tone === 'linear' ? THREE.LinearToneMapping : THREE.NoToneMapping; renderer.toneMappingExposure = LOOK.exp;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement; canvas.className = 'm3d-canvas';
    host.appendChild(canvas);

    const scene = new THREE.Scene();
    const disposables = [];
    const D = (x) => { disposables.push(x); return x; };
    const ramp = D(rampTexture()), fiber = D(fiberTexture()); fiber.encoding = THREE.sRGBEncoding;
    const env = D(studioEnv(renderer)); scene.environment = env.texture;
    const col = (c) => new THREE.Color(c);
    const toon = (c, extra = {}) => D(new THREE.MeshToonMaterial({ color: col(c), gradientMap: ramp, ...extra }));
    // ekipman: fiziksel tabanlı (krom parlak metal, boyalı çelik, mat lastik plaka, deri/vinil ped)
    const std = (c, rough, metal, extra = {}) => D(new THREE.MeshStandardMaterial({ color: col(c), roughness: rough, metalness: metal, envMapIntensity: LOOK.env, ...extra }));
    const inkCache = {};
    const inkMat = (w) => inkCache[w] || (inkCache[w] = D(outlineMaterial(col(C.ink), w * DPR)));
    const outline = (mesh, w) => {
      const o = new THREE.Mesh(mesh.geometry, inkMat(w || 1.4));
      o.castShadow = false; o.receiveShadow = false; o.renderOrder = -1;
      mesh.add(o); return mesh;
    };

    const view = mv.view === 'front' ? 'front' : 'side';
    const box2 = moveBox(mv, badF ? [goodF, badF] : [goodF]);
    const cx = box2[0] + box2[2] / 2;
    const solve2 = view === 'front' ? solveFront : solvePhys;   // yan görünüm: denge düzeltmeli (anim.js)

    /* ---- ışık ---- */
    scene.add(new THREE.HemisphereLight(0xfff6ec, 0x4a4f58, LOOK.hemi));
    const sun = new THREE.DirectionalLight(0xfff1e2, LOOK.sun);
    const fill = new THREE.DirectionalLight(0xdfe8ff, LOOK.fill); scene.add(fill); scene.add(fill.target);
    const rim = new THREE.DirectionalLight(0xffffff, LOOK.rim); scene.add(rim); scene.add(rim.target);   // arkadan kenar ışığı: siluet belirgin
    sun.position.set(-60, 160, 110); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.6;
    Object.assign(sun.shadow.camera, { left: -140, right: 140, top: 140, bottom: -140, near: 10, far: 420 });
    scene.add(sun); scene.add(sun.target);

    /* ---- malzemeler ---- */
    const M = {
      body: toon(C.body), joint: toon(C.joint), head: toon(C.body),
      metal: std(C.metal, 0.38, 0.75), plate: std(C.plate, 0.62, 0.15), pad: std(C.pad, 0.7, 0), frame: std(C.frame, 0.42, 0.45), chrome: std(C.chrome, 0.16, 1), accent: std(C.mat, 0.85, 0),
      base: std(C.plateTop, 0.92, 0), baseSide: std(C.baseSide, 0.9, 0),
      musP: toon(C.accent, { map: fiber, emissive: col(C.accent), emissiveIntensity: 0.2 }),
      musS: toon(C.accent2, { map: fiber, emissive: col(C.accent2), emissiveIntensity: 0.05 }),
      ghost: D(new THREE.MeshBasicMaterial({ color: col(C.good), transparent: true, opacity: 0.2, depthWrite: false })),
    };

    /* ---- tüm karelerin 3D sınırı (platform ve kamera için) ---- */
    const twoHand = view === 'side' && mv.key !== 'getup' && (mv.key === 'goblet' || (mv.props || []).some(pr => (pr.k === 'kb' || pr.k === 'ball') && /^(hd|wr)$/.test(pr.at || 'hd')));
    // desene özel yanal mesafeler: mv.lat = { R: {...}, L: {...}, ...ortak } (bir kez birleştirilir)
    const LAT = (() => {
      const b = twoHand ? LAT_TWO : LAT0, o = mv.lat;
      if (!o) return b;
      const c = { ...b }; for (const k in o) if (typeof o[k] === 'number') c[k] = o[k];
      return { ...c, R: { ...c, ...(o.R || {}) }, L: { ...c, ...(o.L || {}) } };
    })();
    const J = { _pool: [], _i: 0, _v(x, y, z) { let v = this._pool[this._i++]; if (!v) { v = new THREE.Vector3(); this._pool.push(v); } return v.set(x, y, z); } };
    const solveJ = (p, out) => {
      out._i = 0;
      if (view === 'front') { const { out: f, g2 } = solveFront3(p, mv); jointsFront(f, cx, out); return g2; }
      const g2 = solve2(p, mv); jointsSide(g2, cx, out, LAT); return g2;
    };
    const bb = new THREE.Box3();
    for (const set of badF ? [goodF, badF] : [goodF]) {
      for (let i = 0; i < set.length; i++) {
        for (const k of [0, 0.5]) {
          const p = k ? blendPose(set[i], set[(i + 1) % set.length], 0.5) : set[i];
          solveJ(p, J);
          for (const [key, v] of Object.entries(J)) if (v && v.isVector3) bb.expandByPoint(v);
        }
      }
    }
    /* ---- gerçek hareket kaydı (anim3d-mocap.js): iyi formda desenin yerine oynar, desenin zaman çizelgesiyle hizalı ---- */
    const tl = timeline(mv);
    let mocap = null;
    if (typeof Mocap3D !== 'undefined' && !opts.noMocap) {
      try {
        const Jm = { ...J, _pool: [], _i: 0 }; Jm._v = J._v;
        mocap = Mocap3D.prepare(mv, { tl, sampleKF: (tt) => { solveJ(physPose(mv, goodF, tl, tt).p, Jm); return Jm; } });
        if (mocap) { const v = new THREE.Vector3(); mocap.each((x, y, z) => bb.expandByPoint(v.set(x, y, z))); }
      } catch (e) { console.warn('[mocap]', e); mocap = null; }
    }
    bb.expandByScalar(10); bb.min.y = Math.min(bb.min.y, 0);

    /* ---- ekipman (anim3d-props.js) ---- */
    let props = null;
    if (typeof buildProps3D === 'function' && mv.props && mv.props.length) {
      try {
        props = buildProps3D(THREE, mv.props, {
          view, cx, FLOOR, lineColor: col(C.line).getHex(), waterColor: col(C.water).getHex(),
          toV: (x, y, third) => view === 'front' ? new THREE.Vector3(third || 0, FLOOR - y, x - cx) : new THREE.Vector3(x - cx, FLOOR - y, third || 0),
          mats: { metal: M.metal, plate: M.plate, pad: M.pad, frame: M.frame, accent: M.accent, chrome: M.chrome },
          outline: (mesh) => outline(mesh, 0.8),
        });
        if (props && props.group) {
          scene.add(props.group);
          // ilk karede yerleştir; sabit ekipmanın boyutu platforma ve kameraya katılsın
          const g0 = solveJ(goodF[0], J); props.update(J, g0, goodF[0]);  // (yaklaşık; ilk karede tutamak noktası sonra düzelir)
          const pb = new THREE.Box3().setFromObject(props.group);
          if (!pb.isEmpty()) {
            pb.min.x = Math.max(pb.min.x, bb.min.x - 70); pb.max.x = Math.min(pb.max.x, bb.max.x + 70);
            pb.min.z = Math.max(pb.min.z, -82); pb.max.z = Math.min(pb.max.z, 82); pb.max.y = Math.min(pb.max.y, bb.max.y + 40);
            bb.union(pb); bb.min.y = Math.min(bb.min.y, 0);
          }
        }
      } catch (e) { props = null; }
    }


    /* ---- zemin: ince, yuvarlatılmış kauçuk spor minderi + yumuşak gölge ---- */
    const base = new THREE.Group(); scene.add(base);
    const inWater = (mv.props || []).some(pr => pr.k === 'water');  // yüzmede zemin yerine su yüzeyi
    base.visible = !inWater;
    const PW = Math.max(112, bb.max.x - bb.min.x + 20), PD = Math.max(70, bb.max.z - bb.min.z + 16), PX = (bb.max.x + bb.min.x) / 2, PZ = (bb.max.z + bb.min.z) / 2;
    const rr = (w, d, r) => { const s = new THREE.Shape(); s.moveTo(-w / 2 + r, -d / 2); s.lineTo(w / 2 - r, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r); s.lineTo(w / 2, d / 2 - r); s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2); s.lineTo(-w / 2 + r, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r); s.lineTo(-w / 2, -d / 2 + r); s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2); return s; };
    {
      const slabG = D(new THREE.ExtrudeGeometry(rr(PW, PD, 14), { depth: 1.6, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelSegments: 3, curveSegments: 10 }));
      slabG.rotateX(-Math.PI / 2); slabG.translate(0, -2.4, 0);
      const slab = new THREE.Mesh(slabG, [M.base, M.baseSide]); slab.position.set(PX, 0, PZ); slab.receiveShadow = true; outline(slab, 1.0); base.add(slab);
      const edge = new THREE.LineLoop(D(new THREE.BufferGeometry().setFromPoints(rr(PW - 10, PD - 10, 10).getPoints(12).map(p => new THREE.Vector3(p.x, 0.05, p.y)))), D(new THREE.LineBasicMaterial({ color: col(C.tick), transparent: true, opacity: 0.25 })));
      edge.position.set(PX, 0, PZ); base.add(edge);
      const ground = new THREE.Mesh(D(new THREE.PlaneGeometry(PW * 1.3, PD * 1.5)), D(new THREE.ShadowMaterial({ opacity: 0.1 })));
      ground.rotation.x = -Math.PI / 2; ground.position.set(PX, -3.3, PZ); ground.receiveShadow = true; base.add(ground);
    }

    /* ---- manken ---- */
    function buildMannequin(ghost) {
      const grp = new THREE.Group(); scene.add(grp);
      const mB = ghost ? M.ghost : M.body, mJ = ghost ? M.ghost : M.joint;
      const mk = (geo, mat, ol = true) => { const m = new THREE.Mesh(geo, mat); if (!ghost) { m.castShadow = true; m.receiveShadow = false; if (ol) outline(m); } grp.add(m); return m; };
      const G = {
        thigh: D(latheGeo(PROF.thigh)), shin: D(latheGeo(PROF.shin)), upper: D(latheGeo(PROF.upper)), fore: D(latheGeo(PROF.fore)),
        abdomen: D(latheGeo(PROF.abdomen)), chest: D(latheGeo(PROF.chest)), neck: D(latheGeo(PROF.neck)), sph: D(new THREE.SphereGeometry(1, 24, 16)),
        foot: D(new THREE.CapsuleGeometry(1, 1, 6, 14)),
      };
      const parts = {};
      for (const S of ['R', 'L']) {
        parts['thigh' + S] = mk(G.thigh, mB); parts['shin' + S] = mk(G.shin, mB); parts['upper' + S] = mk(G.upper, mB); parts['fore' + S] = mk(G.fore, mB);
        parts['foot' + S] = mk(G.foot, mB); parts['hand' + S] = mk(G.sph, mB);
        for (const j of ['knee', 'elbow', 'shoulder', 'ankle', 'wrist', 'hipj']) parts[j + S] = mk(G.sph, mJ, j !== 'hipj');
      }
      parts.abdomen = mk(G.abdomen, mB); parts.chest = mk(G.chest, mB); parts.pelvis = mk(G.sph, mB); parts.neck = mk(G.neck, mJ);
      parts.head = mk(G.sph, mB); parts.jaw = mk(G.sph, mB, false); parts.waist = mk(G.sph, mJ);
      return { grp, parts };
    }
    let human = null, humanGhost = null;
    if (typeof Human3D !== 'undefined' && !opts.mannequin) {
      try {
        const hc = humanColors();
        if (mv.key === 'swim') { const sk = hc.skin || '#D9A383'; Object.assign(hc, { shirt: sk, shirtHem: sk, shoe: sk, sole: sk, lace: sk, sock: sk }); }  // havuzda tişört/ayakkabı yok
        human = Human3D.create(THREE, { colors: hc, accent: C.accent, outline: D(outlineMaterialSkin(col(C.ink), 0.7 * DPR)) });
        scene.add(human.group);
        if (badF) { humanGhost = Human3D.create(THREE, { ghost: { color: C.good, opacity: 0.34 } }); humanGhost.group.visible = false; scene.add(humanGhost.group); }
      } catch (e) { console.warn('[human3d]', e); human = null; humanGhost = null; }
    }
    const man = human ? null : buildMannequin(false);
    const ghost = !human && badF ? buildMannequin(true) : null;
    if (ghost) ghost.grp.visible = false;
    const grip = gripInfo(THREE, mv.props, view, mv.key);
    const life = typeof Life3D !== 'undefined' ? (() => { try { return Life3D.create(THREE, { view, staticMove: typeof STATIC_MOVES !== 'undefined' && STATIC_MOVES.has(mv.key) }); } catch (e) { console.warn('[life3d]', e); return null; } })() : null;
    // ekipman eklem haritası: yumruktaki eller için bilek/el yerine tutamak merkezi
    const Jp = {};
    const gp = { R: new THREE.Vector3(), L: new THREE.Vector3() };
    const musLv = {}, musCol = {}, musColBad = {};
    for (const m of mus.primary) { musCol[m] = C.accent; musColBad[m] = C.bad; }
    for (const m of mus.secondary) if (!mus.primary.includes(m)) { musCol[m] = C.sec; musColBad[m] = C.bad2; }
    function humanFrame(Jt, info, k, bad) {
      human.update(Jt, info);
      // ana kas: koyu vurgu, kasıldıkça tam doygunluk + ışıma; yardımcı kas: sabit açık ton
      for (const m of mus.primary) musLv[m] = 0.8 + 0.2 * k;
      for (const m of mus.secondary) if (!mus.primary.includes(m)) musLv[m] = 0.78;
      human.setMuscles(musLv, 0.06 + 0.3 * k, bad ? musColBad : musCol);
    }
    // zemine dayanan açık el: bilek alçalır (dirsek 3B IK), avuç zemine, parmaklar ileri
    const DOWN = new THREE.Vector3(0, -1, 0), FWD3 = new THREE.Vector3(1, 0, 0);
    const _F = new THREE.Vector3(), _W = new THREE.Vector3(), _dv = new THREE.Vector3(), _pv = new THREE.Vector3();
    const plantInfo = { R: null, L: null }, plantG = { R: { fist: false, palm: DOWN }, L: { fist: false, palm: DOWN } };
    const handInfo = { R: null, L: null };
    function ik3(root, target, l1, l2, mid, end) {
      _dv.subVectors(target, root); let dist = _dv.length(); if (dist < 1e-4) return;
      _dv.divideScalar(dist); dist = clamp(dist, Math.abs(l1 - l2) + 0.05, l1 + l2 - 0.05);
      _pv.subVectors(mid, root).addScaledVector(_dv, -_pv.copy(mid).sub(root).dot(_dv));
      if (_pv.lengthSq() < 1e-6) _pv.set(0, 0, 1).cross(_dv); _pv.normalize();
      const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
      mid.copy(root).addScaledVector(_dv, a).addScaledVector(_pv, h); end.copy(root).addScaledVector(_dv, dist);
    }
    function plantHands(Jt) {
      for (const S of ['R', 'L']) {
        plantInfo[S] = null;
        if (grip[S] || !Jt['hd' + S] || Jt['hd' + S].y > 6.5) continue;
        const sh = Jt['sh' + S], el = Jt['el' + S], wr = Jt['wr' + S], hd = Jt['hd' + S];
        const l1 = sh.distanceTo(el), l2 = el.distanceTo(wr);
        _F.subVectors(wr, el); _F.y = 0; if (_F.lengthSq() < 4) _F.copy(FWD3); _F.normalize();
        _W.copy(hd).addScaledVector(_F, -2.5); _W.y = 2.6;
        ik3(sh, _W, l1, l2, el, wr);
        hd.copy(wr).addScaledVector(_F, FIG.HAND); hd.y = wr.y;
        plantInfo[S] = plantG[S];
      }
      handInfo.R = plantInfo.R || grip.R; handInfo.L = plantInfo.L || grip.L;
      return handInfo;
    }
    // halter gövdenin önünden geçsin: dik duruşta bar bel altındaysa bilekler uyluk önüne alınır (dirsek 3B IK)
    const barHands = view === 'side' && (mv.props || []).some(pr => pr.k === 'plate' && /^(wr|hd)$/.test(pr.at || 'wr'));
    function clearBar(Jt) {
      if (!barHands || !grip.R || !grip.L) return;
      const hip = Jt.hip, mid = Jt.mid;
      if (Math.abs(mid.x - hip.x) > 9) return;                 // gövde dik değil (eğilme/yatma): dokunma
      const front = hip.x + 10.5;
      for (const S of ['R', 'L']) {
        const wr = Jt['wr' + S], el = Jt['el' + S], sh = Jt['sh' + S], hd = Jt['hd' + S];
        if (wr.y > mid.y || wr.y < Jt['kn' + S].y || wr.x >= front) continue;
        const dx = front - wr.x, l1 = sh.distanceTo(el), l2 = el.distanceTo(wr);
        _W.copy(wr); _W.x += dx;
        ik3(sh, _W, l1, l2, el, wr);
        hd.x += wr.x - (_W.x - dx); hd.y += 0;
        hd.copy(wr).addScaledVector(_F.subVectors(wr, el).normalize(), FIG.HAND);
      }
    }
    function propJoints(Jt) {
      if (!human) return Jt;
      for (const key in Jt) Jp[key] = Jt[key];
      for (const S of ['R', 'L']) if (grip[S]) { human.gripPoint(S, gp[S]); Jp['wr' + S] = gp[S]; Jp['hd' + S] = gp[S]; }
      return Jp;
    }

    /* ---- kaslar ---- */
    const musMeshes = [];
    const musGeo = D(new THREE.SphereGeometry(1, 22, 14));
    const addMuscle = (m, weight) => {
      for (const spec of MUS3[m] || []) {
        for (const S of ['R', 'L']) {
          const sides = spec[0] === 'delt' || spec[5] ? ['R', 'L'] : [S];
          if (!sides.includes(S)) continue;
          const mesh = new THREE.Mesh(musGeo, weight >= 1 ? M.musP : M.musS);
          mesh.castShadow = false; mesh.receiveShadow = false; outline(mesh, 0.9);
          scene.add(mesh); musMeshes.push({ mesh, spec, S, m, weight });
          if (['chest', 'abdomen'].includes(spec[0]) && !spec[5]) break; // tek parça (karın)
        }
      }
    };
    if (!human) {
      for (const m of mus.primary) addMuscle(m, 1);
      for (const m of mus.secondary) if (!mus.primary.includes(m)) addMuscle(m, 0.5);
    }

    /* ---- yerleştirme yardımcıları ---- */
    const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _t = new THREE.Vector3(), _a = new THREE.Vector3();
    const LATZ = new THREE.Vector3(0, 0, 1), _shl = new THREE.Vector3(), _an2 = new THREE.Vector3();
    const latV = new THREE.Vector3(0, 0, 1);
    function frame(obj, a, b, lat, fwdHint) {
      _y.subVectors(b, a); const L = _y.length() || 1e-3; _y.divideScalar(L);
      if (fwdHint) { _x.copy(fwdHint).addScaledVector(_y, -fwdHint.dot(_y)); if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0); _x.normalize(); _z.crossVectors(_x, _y); }
      else { _z.copy(lat).addScaledVector(_y, -lat.dot(_y)); if (_z.lengthSq() < 1e-6) _z.set(1, 0, 0).addScaledVector(_y, -_y.x); _z.normalize(); _x.crossVectors(_y, _z); }
      _m4.makeBasis(_x, _y, _z); obj.quaternion.setFromRotationMatrix(_m4); obj.position.copy(a);
      return L;
    }
    const limb = (obj, a, b, lat) => { const L = frame(obj, a, b, lat); obj.scale.set(1, L, 1); return L; };
    const ball = (obj, p, r) => { obj.position.copy(p); obj.scale.setScalar(r); obj.quaternion.identity(); };
    // ön yüz yönü (anterior) — yan görünümde 2D normalden, ön görünümde ileri eksenden
    const ant = new THREE.Vector3();
    function anterior(a, b, torso, a2, b2) {
      if (view === 'side' && a2 && b2) { const n = normSide(a2, b2, torso); return ant.set(n[0], -n[1], 0).normalize(); }
      _t.subVectors(b, a).normalize(); ant.set(1, 0, 0).addScaledVector(_t, -_t.x);
      if (ant.lengthSq() < 1e-4) ant.set(0, 1, 0).addScaledVector(_t, -_t.y);
      return ant.normalize();
    }

    function pose(man, Jt, g2, isGhost) {
      const P = man.parts;
      if (view === 'front') latV.subVectors(Jt.hipR, Jt.hipL).normalize(); else latV.copy(LATZ);
      const shLat = view === 'front' ? _shl.subVectors(Jt.shR, Jt.shL).normalize() : LATZ;
      for (const S of ['R', 'L']) {
        limb(P['thigh' + S], Jt['hip' + S], Jt['kn' + S], latV); limb(P['shin' + S], Jt['kn' + S], Jt['an' + S], latV);
        limb(P['upper' + S], Jt['sh' + S], Jt['el' + S], latV); limb(P['fore' + S], Jt['el' + S], Jt['wr' + S], latV);
        ball(P['knee' + S], Jt['kn' + S], 5.0); ball(P['elbow' + S], Jt['el' + S], 3.9); ball(P['shoulder' + S], Jt['sh' + S], 5.3);
        ball(P['ankle' + S], Jt['an' + S], 3.2); ball(P['wrist' + S], Jt['wr' + S], 2.8); ball(P['hipj' + S], Jt['hip' + S], 7.2);
        // el: önkol yönünde basık elipsoid
        _a.subVectors(Jt['hd' + S], Jt['wr' + S]).multiplyScalar(0.55).add(Jt['wr' + S]);
        frame(P['hand' + S], Jt['wr' + S], Jt['hd' + S], latV); P['hand' + S].position.copy(_a); P['hand' + S].scale.set(2.3, 4.3, 3.3);
        // ayak: topuktan parmağa kapsül, alttan basık
        const fl = frame(P['foot' + S], Jt['heel' + S], Jt['toe' + S], latV); P['foot' + S].position.lerpVectors(Jt['heel' + S], Jt['toe' + S], 0.5);
        P['foot' + S].scale.set(2.3, (Math.max(4, fl) + 3) / 3, 3.3);
      }
      // gövde: karın + göğüs, eliptik kesit (yanal geniş, derinlik dar)
      const L1 = frame(P.abdomen, Jt.hip, Jt.mid, latV); P.abdomen.scale.set(0.84, L1, 1.28);
      const L2 = frame(P.chest, Jt.mid, Jt.neck, shLat); P.chest.scale.set(0.82, L2, 1.36);
      frame(P.pelvis, Jt.hip, Jt.mid, latV); P.pelvis.position.copy(Jt.hip); P.pelvis.scale.set(8.4, 6.6, 12.4);
      frame(P.waist, Jt.hip, Jt.mid, latV); P.waist.position.lerpVectors(Jt.hip, Jt.mid, 0.98); P.waist.scale.set(6.6, 2.4, 9.4);
      // boyun ve baş
      const nl = limb(P.neck, Jt.neck, _a.lerpVectors(Jt.neck, Jt.head, 0.55), shLat);
      frame(P.head, Jt.neck, Jt.head, shLat); P.head.position.copy(Jt.head); P.head.scale.set(8.8, 10.4, 8.4);
      // çene: yüzün baktığı yönü belli eder
      _t.subVectors(Jt.head, Jt.neck).normalize();
      const face = view === 'side' ? _z.set(-g2.nb[0], g2.nb[1], 0).normalize() : _z.set(1, 0, 0);
      P.jaw.position.copy(Jt.head).addScaledVector(face, 4.2).addScaledVector(_t, -3.4); P.jaw.quaternion.copy(P.head.quaternion); P.jaw.scale.set(4.6, 4.2, 5.4);
      if (isGhost) return;
      // kaslar
    }

    function placeMuscles(Jt, g2, level, bad) {
      const k = level;
      M.musP.emissiveIntensity = 0.04 + 0.26 * k;
      M.musS.emissiveIntensity = 0.02 + 0.08 * k;
      for (const it of musMeshes) {
        const { mesh, spec, S } = it;
        const kind = spec[0];
        if (kind === 'delt') {
          const sh = Jt['sh' + S], el = Jt['el' + S];
          frame(mesh, sh, el, latV); mesh.position.lerpVectors(sh, el, 0.14);
          _t.subVectors(Jt['sh' + S], view === 'side' ? Jt.neck : _a.lerpVectors(Jt.shL, Jt.shR, 0.5)); _t.y = 0; if (_t.lengthSq() > 1e-4) mesh.position.addScaledVector(_t.normalize(), 1.6);
          mesh.scale.set(5.4 + 0.8 * k, 7.6 + 0.6 * k, 5.8 + 0.8 * k);
          continue;
        }
        const [, dir, t0, t1, scale, latOff] = spec;
        const map = { thigh: ['hip', 'kn', 'thigh'], shin: ['kn', 'an', 'shin'], upper: ['sh', 'el', 'upper'], fore: ['el', 'wr', 'fore'] };
        let a, b, a2, b2, prof, torso = false;
        if (map[kind]) {
          const [ja, jb, pk] = map[kind]; a = Jt[ja + S]; b = Jt[jb + S]; prof = PROF[pk];
          if (view === 'side') { const k2 = S === 'R' ? '' : '2'; a2 = ja === 'hip' ? g2.hip : ja === 'sh' ? g2.sh : g2[ja + k2]; b2 = g2[jb + k2]; }
        } else if (kind === 'chest') { a = Jt.mid; b = Jt.neck; prof = PROF.chest; torso = true; if (view === 'side') { a2 = g2.mid; b2 = g2.neck; } }
        else { a = Jt.hip; b = Jt.mid; prof = PROF.abdomen; torso = true; if (view === 'side') { a2 = g2.hip; b2 = g2.mid; } }
        const sq = 0.05 * k, tm = (t0 + t1) / 2;
        const an = _an2.copy(anterior(a, b, torso, a2, b2)).multiplyScalar(dir);
        const L = frame(mesh, a, b, latV, an);
        const r = radiusAt(prof, clamp(tm, 0, 1)) * (torso ? (dir > 0 ? 0.84 : 0.84) : 1);
        mesh.position.lerpVectors(a, b, tm).addScaledVector(an, r * (torso ? 0.66 : 0.56));
        if (latOff) mesh.position.addScaledVector(torso && kind === 'chest' && view === 'front' ? _shl.subVectors(Jt.shR, Jt.shL).normalize() : latV, (S === 'R' ? 1 : -1) * latOff);
        const len = L * (t1 - t0 - 2 * sq) / 2;
        mesh.scale.set(r * (torso ? 0.36 : 0.44) * (1 + 0.35 * k) * scale, Math.max(1.5, len), r * (0.6 + 0.12 * k) * scale * (torso && !latOff ? 1.25 : 1));
      }
      if (bad) { M.musP.color.set(C.bad); M.musP.emissive.set(C.bad); } else { M.musP.color.set(C.accent); M.musP.emissive.set(C.accent); }
    }

    /* ---- kamera: ortografik, izometrik açı + dokunarak döndürme ---- */
    // az = 0: kamera +Z'de (figürün sağ yanı, 2D yan görünüm); az = 90: tam karşıdan (yüz)
    const VIEWS = view === 'front'
      ? [{ k: 'Çapraz', az: 62, el: 16 }, { k: 'Ön', az: 90, el: 8 }, { k: 'Yan', az: 0, el: 8 }, { k: 'Arka', az: 270, el: 14 }, { k: 'Üstten', az: 60, el: 50 }]
      : [{ k: 'Çapraz', az: 30, el: 16 }, { k: 'Yan', az: 0, el: 6 }, { k: 'Ön', az: 90, el: 8 }, { k: 'Arka', az: 215, el: 14 }, { k: 'Üstten', az: 30, el: 50 }];
    const cam = new THREE.OrthographicCamera(-100, 100, 100, -100, -1000, 1000);
    const center = new THREE.Vector3(); bb.getCenter(center); center.y = Math.max(center.y, (bb.max.y + Math.min(bb.min.y, -6)) / 2);
    let az = VIEWS[0].az, el = VIEWS[0].el, azT = az, elT = el, viewIdx = 0, zoom = 1, zoomT = 1, devZoom = null, seekT = null;
    const center0 = center.clone();
    const corners = [];
    const bbAll = bb.clone(); if (!inWater) { bbAll.expandByPoint(new THREE.Vector3(PX - PW / 2, -3.4, PZ - PD / 2)); bbAll.expandByPoint(new THREE.Vector3(PX + PW / 2, 0, PZ + PD / 2)); }
    for (const x of [bbAll.min.x, bbAll.max.x]) for (const y of [bbAll.min.y, bbAll.max.y]) for (const z of [bbAll.min.z, bbAll.max.z]) corners.push(new THREE.Vector3(x, y, z));
    let W = 1, H = 1;
    function fitZoom() {
      // seçili açıda tüm köşeleri kapsayan ölçek
      const e = new THREE.Euler(-elT * D2R, azT * D2R, 0, 'YXZ'); const q = new THREE.Quaternion().setFromEuler(e).invert();
      let mx = 0, my = 0;
      for (const c of corners) { _t.subVectors(c, center).applyQuaternion(q); mx = Math.max(mx, Math.abs(_t.x)); my = Math.max(my, Math.abs(_t.y)); }
      const aspect = W / H;
      return Math.max(my, mx / aspect) * 1.06;
    }
    let half = fitZoom(), halfT = half;
    function placeCamera() {
      const r = 400;
      cam.position.set(center.x + r * Math.cos(el * D2R) * Math.sin(az * D2R), center.y + r * Math.sin(el * D2R), center.z + r * Math.cos(el * D2R) * Math.cos(az * D2R));
      cam.lookAt(center);
      const aspect = W / H;
      cam.top = half; cam.bottom = -half; cam.left = -half * aspect; cam.right = half * aspect;
      cam.updateProjectionMatrix();
      // anahtar ışık her zaman ekranın sol üstünden (anatomy: tutarlı ışık yönü)
      const sa = (az + 48) * D2R, se = 52 * D2R, sr = 220;
      sun.target.position.copy(center); sun.position.set(center.x + sr * Math.cos(se) * Math.sin(sa), center.y + sr * Math.sin(se), center.z + sr * Math.cos(se) * Math.cos(sa));
      // dolgu ışığı: kameranın sağ altından, gölgesiz (yüz ve ön taraf kararmasın)
      const fa = (az - 40) * D2R; fill.target.position.copy(center); fill.position.set(center.x + sr * Math.sin(fa), center.y + 30, center.z + sr * Math.cos(fa));
      const ra = (az + 165) * D2R; rim.target.position.copy(center); rim.position.set(center.x + sr * Math.sin(ra), center.y + 120, center.z + sr * Math.cos(ra));
    }

    /* ---- boyut ---- */
    function resize() {
      const w = host.clientWidth || 300; const h = Math.round(w / 1.2);
      if (w === W && h === H) return;
      W = w; H = h; renderer.setSize(w, h, false); OUTLINE_RES.value.set(w * DPR, h * DPR); canvas.style.width = '100%'; canvas.style.height = 'auto';
      halfT = half = fitZoom(); placeCamera();
    }
    const ro = 'ResizeObserver' in window ? new ResizeObserver(resize) : null; ro && ro.observe(host);

    /* ---- etkileşim: yatay sürükle = döndür, dokun = oynat/durdur, çift dokun = görünümü sıfırla ---- */
    let drag = null, lastTouch = 0, lastTap = 0;
    const onDown = (e) => { drag = { x: e.clientX, y: e.clientY, az0: azT, el0: elT, moved: false, t: performance.now() }; lastTouch = performance.now(); };
    const onMove = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) { drag.moved = true; try { canvas.setPointerCapture(e.pointerId); } catch { } }
      if (drag.moved) { azT = drag.az0 - dx * 0.55; elT = clamp(drag.el0 + dy * 0.25, 4, 70); lastTouch = performance.now(); e.preventDefault(); }
    };
    const onUp = (e) => {
      if (drag && !drag.moved && performance.now() - drag.t < 350) {
        const now = performance.now();
        if (now - lastTap < 320) { setView(0); lastTap = 0; } else { lastTap = now; setTimeout(() => { if (lastTap === now) onTap && onTap(); }, 330); }
      }
      drag = null;
    };
    canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove, { passive: false });
    canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', () => { drag = null; });
    function setView(i) { viewIdx = (i + VIEWS.length) % VIEWS.length; azT = VIEWS[viewIdx].az; elT = VIEWS[viewIdx].el; lastTouch = performance.now(); return VIEWS[viewIdx].k; }

    /* ---- döngü ---- */
    let t = 0, playing = !REDUCED_MOTION, speed = 1, mode = 'good', visible = true, raf = 0, last = performance.now(), lastUi = 0, lost = false;
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(([en]) => { visible = en.isIntersecting; }) : null; io && io.observe(host);
    const Jg = { ...J, _pool: [], _i: 0 }; // hayalet için ayrı havuz
    Jg._v = J._v;
    function frameAt(tt, forceUi) {
      const isBad = mode === 'bad' && badF;
      const frames = isBad ? badF : goodF;
      const cur = physPose(mv, frames, tl, tt);   // tempo + eklem sırası (anim.js)
      const g2 = solveJ(cur.p, J);
      const useMc = !!mocap && !isBad;
      if (useMc) mocap.apply(J, tt);   // eklemler kayıttan (kollar desenden olabilir); etiket, efor ve ekipman deseni izler
      const k = cur.p.e ?? 0.6;
      let breath = 0;
      if (life) { try { const r = life.apply(J, tt, { e: k, hold: !!cur.hold, speed, mocap: useMc ? mocap.arms : '' }); breath = (r && r.breath) || 0; } catch { } }
      if (human) { clearBar(J); humanFrame(J, { grip: plantHands(J), breath }, k, isBad); }
      else { pose(man, J, g2, false); placeMuscles(J, g2, k, isBad); }
      if (props) { try { props.update(propJoints(J), g2, cur.p); } catch { } }
      if (humanGhost) {
        humanGhost.group.visible = !!isBad;
        if (isBad) { const gpz = physPose(mv, goodF, tl, tt); solveJ(gpz.p, Jg); if (life) { try { life.apply(Jg, tt, { e: gpz.p.e ?? 0.6, hold: !!gpz.hold, speed }); } catch { } } clearBar(Jg); humanGhost.update(Jg, { grip: plantHands(Jg) }); }
      } else if (ghost) {
        ghost.grp.visible = !!isBad;
        if (isBad) { const gpz = physPose(mv, goodF, tl, tt); const gg2 = solveJ(gpz.p, Jg); pose(ghost, Jg, gg2, true); }
      }
      const now = performance.now();
      if (onFrame && (forceUi || now - lastUi > 90)) { lastUi = now; onFrame({ cur, g2, tt, rep: Math.floor(Math.max(0, tt) / tl.total) + 1, isBad }); }
    }
    function tick(now) {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (!visible || document.hidden || lost) return;
      if (playing) t += dt * speed;
      // boşta sakin tur (anatomy: "idle tour loops when nobody touches")
      if (!REDUCED_MOTION && !drag && now - lastTouch > 6000) azT = VIEWS[viewIdx].az + Math.sin((now - lastTouch - 6000) / 5200) * 14;
      const ease = 1 - Math.pow(0.0015, dt);
      az += (azT - az) * ease; el += (elT - el) * ease;
      if (devZoom) { half = devZoom.half; center.copy(devZoom.c); } else { halfT = fitZoom(); half += (halfT - half) * ease; }
      placeCamera();
      frameAt(playing ? t : (seekT != null ? seekT : stillT()), false);
      renderer.render(scene, cam);
    }
    const stillT = () => (tl.segs[1] ? tl.segs[0].d + tl.segs[0].hold + tl.segs[1].d : 0);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; opts.onLost && opts.onLost(); });

    resize(); placeCamera(); frameAt(playing ? 0 : stillT(), true); renderer.render(scene, cam);
    raf = requestAnimationFrame(tick);

    return {
      setPlaying(v) { playing = v; seekT = v ? null : t; if (!v) frameAt(t, true); },  // durdurunca o anda donar
      setSpeed(v) { speed = v; },
      setMode(m) { mode = m; frameAt(playing ? t : stillT(), true); },
      nextView() { return setView(viewIdx + 1); },
      viewName() { return VIEWS[viewIdx].k; },
      // geliştirme/test: belirli ana ve açıya git, hemen çiz
      seek(tt, vi, zoomJoint, zoomHalf) {
        playing = false; t = tt; seekT = tt; if (vi != null) { setView(vi); az = azT; el = elT; } lastTouch = performance.now();
        frameAt(tt, true);
        if (zoomJoint && J[zoomJoint]) devZoom = { c: J[zoomJoint].clone(), half: zoomHalf || 24 }; else { devZoom = null; center.copy(center0); }
        if (devZoom) { half = devZoom.half; center.copy(devZoom.c); } else halfT = half = fitZoom();
        placeCamera(); renderer.render(scene, cam);
        return { wrR: J.wrR && J.wrR.toArray(), hip: J.hip.toArray(), head: J.head.toArray(), center: center.toArray(), half };
      },
      dispose() {
        cancelAnimationFrame(raf); io && io.disconnect(); ro && ro.disconnect();
        canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerup', onUp);
        try { props && props.dispose && props.dispose(); } catch { }
        try { human && human.dispose(); humanGhost && humanGhost.dispose(); } catch { }
        for (const d of disposables) { try { d.dispose(); } catch { } }
        renderer.dispose(); try { renderer.forceContextLoss(); } catch { }
        canvas.remove();
      },
    };
  }
  return { ok, create, _test: { solveFront3, jointsSide, jointsFront } };
})();
