/* Forma — ortak arayüz bileşenleri ve grafikler */

const ICONS = {
  home: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z',
  dumbbell: 'M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11',
  food: 'M12 7.2c-1.6-1.7-4.2-2-5.8-.6C4.4 8.2 4.6 12 6 15c1.3 2.8 3.3 5.3 6 4.5 2.7.8 4.7-1.7 6-4.5 1.4-3 1.6-6.8-.2-8.4-1.6-1.4-4.2-1.1-5.8.6zM12 7.2c0-2.2 1.1-3.7 3.2-4.2',
  chart: 'M2.5 21h19M5.5 17v-6M10.5 17V5.5M15.5 17v-4M20.5 17V9',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-7 8-7s8 3 8 7',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  camera: 'M3.5 8h3.2l2-3h6.6l2 3h3.2v11h-17zM12 16.5a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2z',
  barcode: 'M3 5v14M6 5v14M9.5 5v14M13 5v14M15.5 5v14M18.5 5v14M21 5v14',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20.5 20.5 16 16',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  check: 'M5 12.5l4.5 4.5L19 7',
  x: 'M6 6l12 12M18 6 6 18',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  down: 'M5 9l7 7 7-7',
  up: 'M5 15l7-7 7 7',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  flame: 'M12 21c-3.9 0-7-2.7-7-6.5 0-3 2-5 3.5-6.5.3 2 1.5 3 2.5 3C11 8 12 5 11 2c4 2 8 6.3 8 11.5 0 4.3-3.1 7.5-7 7.5z',
  drop: 'M12 3s-6 6.5-6 11a6 6 0 0 0 12 0c0-4.5-6-11-6-11z',
  play: 'M7 4.5v15l12.5-7.5z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  timer: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4M9.5 2.5h5',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.5 9.5h.01',
  spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z',
  list: 'M8.5 6h12M8.5 12h12M8.5 18h12M4 6h.01M4 12h.01M4 18h.01',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5c0 2.8 1.8 4.4 3.8 4.6M16 6h3.5c0 2.8-1.8 4.4-3.8 4.6M12 13v3.5M8.5 20.5h7M10 16.5h4v4h-4z',
  cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5h.01',
  swap: 'M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
  download: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  note: 'M5 4h14v16H5zM8.5 9h7M8.5 13h7M8.5 17h4',
  bolt: 'M13 2 4.5 14H11l-1 8 8.5-12H12z',
  plate: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  scale: 'M4 4h16v16H4zM8 10.5a5 5 0 0 1 8 0M12 10.5l1.5-2',
  repeat: 'M17 2.5l3 3-3 3M4 11.5v-1a5 5 0 0 1 5-5h11M7 21.5l-3-3 3-3M20 12.5v1a5 5 0 0 1-5 5H4',
  pause: 'M8 5v14M16 5v14',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  text: 'M5 6h14M5 11h14M5 16h9',
  cloud: 'M7 18a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.5A3.8 3.8 0 0 1 17.5 18z',
  sunrise: 'M4 18h16M7 14a5 5 0 0 1 10 0M12 4v4M5.6 7.6l1.8 1.8M18.4 7.6l-1.8 1.8M2 14h2M20 14h2',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  cookie: 'M12 3a9 9 0 1 0 9 9 4 4 0 0 1-4-4 4 4 0 0 1-5-5zM8.5 12.5h.01M12 16h.01M15.5 13h.01M9 8.5h.01',
  cart: 'M3 4h2.5l2.2 10.5h10.6L20.5 7H6.6M9.5 19.5h.01M17 19.5h.01',
  fridge: 'M6 3h12v18H6zM6 10h12M9 6v1.5M9 13v3',
  chef: 'M7 13.5V20h10v-6.5M7 13.5a4 4 0 0 1-.5-7.9 5.5 5.5 0 0 1 11 0 4 4 0 0 1-.5 7.9zM7 17h10',
};
function Icon({ n, s = 22, w = 1.8, className = '' }) {
  return html`<svg className=${'ic ' + className} width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth=${n === 'more' ? 3.2 : w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d=${ICONS[n] || ''} /></svg>`;
}

/* ---------- yerleşim ---------- */
function Header({ title, eyebrow, hasBack, right, onBack }) {
  return html`<header className="hdr">
    <div className="hdr-row">
      ${hasBack ? html`<button className="icon-btn hdr-back" onClick=${onBack || back} aria-label="Geri"><${Icon} n="left" /></button>` : null}
      <div className="hdr-titles">
        ${eyebrow ? html`<div className="eyebrow">${eyebrow}</div>` : null}
        <h1 className=${'hdr-title' + (hasBack ? ' small' : '')}>${title}</h1>
      </div>
      <div className="hdr-right">${right}</div>
    </div>
    <div className="knurl" aria-hidden="true"></div>
  </header>`;
}
function Section({ title, action, children, className = '' }) {
  return html`<section className=${'sec ' + className}>
    ${title || action ? html`<div className="sec-head"><h2 className="sec-title">${title}</h2>${action || null}</div>` : null}
    ${children}
  </section>`;
}
function Segmented({ options, value, onChange, small }) {
  return html`<div className=${'seg' + (small ? ' seg-s' : '')} role="tablist">
    ${options.map(o => html`<button key=${o.k} role="tab" aria-selected=${value === o.k} className=${'seg-btn' + (value === o.k ? ' on' : '')} onClick=${() => onChange(o.k)}>${o.l}</button>`)}
  </div>`;
}
function Chips({ options, value, onChange, multi }) {
  const isOn = (k) => multi ? (value || []).includes(k) : value === k;
  const tog = (k) => {
    if (!multi) return onChange(value === k ? null : k);
    const v = new Set(value || []); v.has(k) ? v.delete(k) : v.add(k); onChange([...v]);
  };
  return html`<div className="chips">${options.map(o => html`<button key=${o.k} className=${'chip' + (isOn(o.k) ? ' on' : '')} onClick=${() => tog(o.k)} aria-pressed=${isOn(o.k)}>${o.l}</button>`)}</div>`;
}
function Empty({ icon = 'info', title, body, action }) {
  return html`<div className="empty">
    <div className="empty-ic"><${Icon} n=${icon} s=${26} /></div>
    <div className="empty-title">${title}</div>
    ${body ? html`<p className="empty-body">${body}</p>` : null}
    ${action || null}
  </div>`;
}
function Stat({ label, value, unit, sub }) {
  return html`<div className="stat">
    <div className="stat-label">${label}</div>
    <div className="stat-value">${value}${unit ? html`<span className="stat-unit">${unit}</span>` : null}</div>
    ${sub ? html`<div className="stat-sub">${sub}</div>` : null}
  </div>`;
}

/* ---------- form ---------- */
function NumInput({ value, onChange, placeholder, decimal = true, className = '', id, label, onEnter, autoFocus }) {
  const show = (v) => v == null ? '' : String(v).replace('.', ',');
  const [txt, setTxt] = useState(show(value));
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setTxt(show(value)); }, [value]);
  return html`<input id=${id} className=${'num ' + className} type="text" inputMode=${decimal ? 'decimal' : 'numeric'} autoComplete="off"
    placeholder=${placeholder == null ? '' : String(placeholder).replace('.', ',')} value=${txt} aria-label=${label} autoFocus=${autoFocus}
    onFocus=${(e) => { focused.current = true; const t = e.target; setTimeout(() => { try { t.select(); } catch { } }, 0); }}
    onBlur=${() => { focused.current = false; setTxt(show(value)); }}
    onChange=${(e) => { const t = e.target.value.replace(/[^0-9.,]/g, ''); setTxt(t); onChange(num(t)); }}
    onKeyDown=${(e) => { if (e.key === 'Enter') { e.target.blur(); onEnter && onEnter(); } }} />`;
}
function Field({ label, hint, children, id }) {
  return html`<label className="field" htmlFor=${id}>
    <span className="field-label">${label}</span>
    ${children}
    ${hint ? html`<span className="field-hint">${hint}</span>` : null}
  </label>`;
}
function Stepper({ value, onChange, step = 1, min = 0, max = 9999, unit, id, label }) {
  return html`<div className="stepper">
    <button className="icon-btn" aria-label="Azalt" onClick=${() => onChange(clamp(round((value || 0) - step, 2), min, max))}><${Icon} n="minus" /></button>
    <div className="stepper-mid"><${NumInput} id=${id} label=${label} value=${value} onChange=${(v) => onChange(v == null ? null : clamp(v, min, max))} />${unit ? html`<span className="stepper-unit">${unit}</span>` : null}</div>
    <button className="icon-btn" aria-label="Artır" onClick=${() => onChange(clamp(round((value || 0) + step, 2), min, max))}><${Icon} n="plus" /></button>
  </div>`;
}
function Toggle({ on, onChange, label, id }) {
  return html`<button id=${id} role="switch" aria-checked=${!!on} className=${'toggle' + (on ? ' on' : '')} onClick=${() => onChange(!on)}><span className="toggle-knob"></span><span className="sr">${label}</span></button>`;
}
function Row({ icon, title, sub, right, onClick, danger }) {
  const El = onClick ? 'button' : 'div';
  return html`<${El} className=${'row' + (onClick ? ' tap' : '') + (danger ? ' danger' : '')} onClick=${onClick}>
    ${icon ? html`<span className="row-ic"><${Icon} n=${icon} s=${20} /></span>` : null}
    <span className="row-main"><span className="row-title">${title}</span>${sub ? html`<span className="row-sub">${sub}</span>` : null}</span>
    ${right != null ? html`<span className="row-right">${right}</span>` : (onClick ? html`<span className="row-chev"><${Icon} n="right" s=${18} /></span>` : null)}
  </${El}>`;
}

/* ---------- alt sayfalar ---------- */
function SheetHost() {
  const ui = useUI();
  return ui.sheets.map((s, i) => html`<${SheetFrame} key=${s.id} sh=${s} depth=${ui.sheets.length - 1 - i} />`);
}
function SheetFrame({ sh, depth }) {
  const dismiss = () => { sh.opt.onDismiss && sh.opt.onDismiss(); closeSheet(sh.id); };
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape' && depth === 0) dismiss(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [depth]);
  return html`<div className=${'sheet-wrap' + (sh.opt.full ? ' full' : '') + (sh.opt.small ? ' small' : '')} role="dialog" aria-modal="true">
    <div className="sheet-backdrop" onClick=${dismiss}></div>
    <div className="sheet"><${sh.C} ...${sh.props} close=${() => closeSheet(sh.id)} dismiss=${dismiss} /></div>
  </div>`;
}
function SheetHead({ title, onClose, right, sub }) {
  return html`<div className="sheet-head">
    <div className="grabber" aria-hidden="true"></div>
    <div className="sheet-head-row">
      <div className="sheet-titles"><h2 className="sheet-title">${title}</h2>${sub ? html`<div className="sheet-sub">${sub}</div>` : null}</div>
      ${right || null}
      <button className="icon-btn" onClick=${onClose} aria-label="Kapat"><${Icon} n="x" /></button>
    </div>
  </div>`;
}
function ConfirmSheet({ title, body, confirmText = 'Onayla', cancelText = 'Vazgeç', danger, resolve, close }) {
  return html`<div className="sheet-pad confirm">
    <h2 className="sheet-title">${title}</h2>
    ${body ? html`<p className="muted">${body}</p>` : null}
    <div className="btn-row">
      <button className="btn ghost" onClick=${() => { resolve(false); close(); }}>${cancelText}</button>
      <button className=${'btn ' + (danger ? 'danger' : 'primary')} onClick=${() => { resolve(true); close(); }}>${confirmText}</button>
    </div>
  </div>`;
}
function Toast() {
  const ui = useUI();
  if (!ui.toast) return null;
  return html`<div className=${'toast ' + ui.toast.kind} role="status" key=${ui.toast.id}>${ui.toast.msg}</div>`;
}

/* ---------- grafikler ---------- */
function useWidth(def = 320) {
  const ref = useRef(null);
  const [w, setW] = useState(def);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const measure = () => { const cw = Math.round(el.getBoundingClientRect().width); if (cw > 0) setW(cw); };
    measure();
    if (!window.ResizeObserver) return;
    const ro = new ResizeObserver(measure); ro.observe(el); return () => ro.disconnect();
  }, []);
  return [ref, w];
}
function niceScale(min, max, n = 4) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) { min = 0; max = 1; }
  if (min === max) { const d = Math.abs(min) * 0.05 || 1; min -= d; max += d; }
  const step0 = (max - min) / n, mag = 10 ** Math.floor(Math.log10(step0)), nn = step0 / mag;
  const step = (nn < 1.5 ? 1 : nn < 3 ? 2 : nn < 7 ? 5 : 10) * mag;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const ticks = []; for (let v = lo; v <= hi + step / 2; v += step) ticks.push(round(v, 6));
  return { lo, hi, ticks };
}

function LineChart({ points, height = 190, fmtY = (v) => fmt(v, 1), unit = '', goal, smooth, emptyText = 'Henüz veri yok', xFmt = fmtDateShort }) {
  const [ref, W] = useWidth();
  const [hover, setHover] = useState(null);
  if (!points || !points.length) return html`<div ref=${ref} className="chart-empty">${emptyText}</div>`;
  const line = smooth ? movingAvg(points) : points;
  const P = { l: 44, r: 14, t: 14, b: 26 };
  const iw = Math.max(10, W - P.l - P.r), ih = height - P.t - P.b;
  const ys = points.map(p => p.y).concat(goal != null ? [goal] : []);
  const sc = niceScale(Math.min(...ys), Math.max(...ys), 4);
  const x0 = points[0].x, x1 = points[points.length - 1].x;
  const X = (x) => P.l + (x1 === x0 ? iw / 2 : (x - x0) / (x1 - x0) * iw);
  const Y = (y) => P.t + ih - (y - sc.lo) / (sc.hi - sc.lo) * ih;
  const d = line.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join(' ');
  const area = d + ` L${X(line[line.length - 1].x).toFixed(1)} ${P.t + ih} L${X(line[0].x).toFixed(1)} ${P.t + ih} Z`;
  const last = line[line.length - 1];
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - r.left;
    let best = 0, bd = Infinity;
    points.forEach((p, i) => { const dd = Math.abs(X(p.x) - mx); if (dd < bd) { bd = dd; best = i; } });
    setHover(best);
  };
  const hp = hover != null ? points[hover] : null;
  const hl = hover != null ? line[hover] : null;
  const xLabels = x1 === x0 ? [x0] : (iw > 260 ? [x0, x0 + (x1 - x0) / 2, x1] : [x0, x1]);
  return html`<div className="chart" ref=${ref}>
    <svg width=${W} height=${height} role="img" aria-label=${`Grafik: son değer ${fmtY(points[points.length - 1].y)} ${unit}`}>
      ${sc.ticks.map(t => html`<g key=${t}>
        <line x1=${P.l} x2=${W - P.r} y1=${Y(t)} y2=${Y(t)} className="grid" />
        <text x=${P.l - 8} y=${Y(t)} className="axis" textAnchor="end" dominantBaseline="middle">${fmtY(t)}</text>
      </g>`)}
      ${xLabels.map((x, i) => html`<text key=${i} x=${X(x)} y=${height - 6} className="axis" textAnchor=${xLabels.length > 1 ? (i === 0 ? 'start' : i === xLabels.length - 1 ? 'end' : 'middle') : 'middle'}>${xFmt(x)}</text>`)}
      ${goal != null ? html`<g><line x1=${P.l} x2=${W - P.r} y1=${Y(goal)} y2=${Y(goal)} className="goal" /><text x=${W - P.r} y=${Y(goal) - 6} className="axis goal-label" textAnchor="end">Hedef ${fmtY(goal)}</text></g>` : null}
      <path d=${area} className="area" />
      ${smooth ? points.map((p, i) => html`<circle key=${i} cx=${X(p.x)} cy=${Y(p.y)} r="2.6" className="dot-raw" />`) : null}
      <path d=${d} className="line" />
      <circle cx=${X(last.x)} cy=${Y(last.y)} r="4.5" className="end" />
      ${hp ? html`<g>
        <line x1=${X(hp.x)} x2=${X(hp.x)} y1=${P.t} y2=${P.t + ih} className="cross" />
        <circle cx=${X(hp.x)} cy=${Y(hp.y)} r="5" className="end" />
      </g>` : null}
      <rect x=${P.l} y=${P.t} width=${iw} height=${ih} fill="transparent" onPointerMove=${onMove} onPointerDown=${onMove} onPointerLeave=${() => setHover(null)} />
    </svg>
    ${hp ? html`<div className="tip" style=${{ left: clamp(X(hp.x), 60, W - 60) + 'px', top: '0px' }}>
      <div className="tip-v">${fmtY(hp.y)} ${unit}</div>
      <div className="tip-l">${xFmt(hp.x)}${smooth && hl ? ' · 7 gün ort. ' + fmtY(hl.y) : ''}${hp.label ? ' · ' + hp.label : ''}</div>
    </div>` : null}
  </div>`;
}

function barPath(x, y, w, h, r) {
  r = Math.min(r, w / 2, h);
  if (h <= 0) return '';
  return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`;
}
function BarChart({ bars, height = 170, target, fmtY = (v) => fmt(v), unit = '', emptyText = 'Henüz veri yok', tone }) {
  const [ref, W] = useWidth();
  const [hover, setHover] = useState(null);
  if (!bars || !bars.length || bars.every(b => !b.value) && target == null) return html`<div ref=${ref} className="chart-empty">${emptyText}</div>`;
  const P = { l: 44, r: 10, t: 14, b: 24 };
  const iw = Math.max(10, W - P.l - P.r), ih = height - P.t - P.b;
  const mx = Math.max(...bars.map(b => b.value || 0), target || 0);
  const sc = niceScale(0, mx || 1, 4);
  const Y = (v) => P.t + ih - (v - sc.lo) / (sc.hi - sc.lo) * ih;
  const slot = iw / bars.length, gap = Math.max(2, slot * 0.28), bw = Math.max(2, slot - gap);
  const every = Math.ceil(bars.length / Math.max(1, Math.floor(iw / 34)));
  const hb = hover != null ? bars[hover] : null;
  return html`<div className="chart" ref=${ref}>
    <svg width=${W} height=${height} role="img" aria-label="Çubuk grafik">
      ${sc.ticks.map(t => html`<g key=${t}>
        <line x1=${P.l} x2=${W - P.r} y1=${Y(t)} y2=${Y(t)} className="grid" />
        <text x=${P.l - 8} y=${Y(t)} className="axis" textAnchor="end" dominantBaseline="middle">${fmtY(t)}</text>
      </g>`)}
      ${bars.map((b, i) => {
        const x = P.l + i * slot + gap / 2, v = b.value || 0, h = Y(sc.lo) - Y(v);
        const over = target != null && tone === 'budget' && v > target * 1.05;
        return html`<g key=${b.key || i}>
          ${v > 0 ? html`<path d=${barPath(x, Y(v), bw, h, 4)} className=${'bar' + (over ? ' over' : '') + (hover === i ? ' hot' : '') + (b.dim ? ' dim' : '')} />` : html`<rect x=${x} y=${Y(0) - 2} width=${bw} height="2" className="bar-zero" />`}
          ${(bars.length - 1 - i) % every === 0 ? html`<text x=${x + bw / 2} y=${height - 6} className="axis" textAnchor="middle">${b.label}</text>` : null}
          <rect x=${P.l + i * slot} y=${P.t} width=${slot} height=${ih} fill="transparent" onPointerEnter=${() => setHover(i)} onPointerDown=${() => setHover(i)} onPointerLeave=${() => setHover(null)} />
        </g>`;
      })}
      ${target != null ? html`<g><line x1=${P.l} x2=${W - P.r} y1=${Y(target)} y2=${Y(target)} className="goal" /></g>` : null}
    </svg>
    ${hb ? html`<div className="tip" style=${{ left: clamp(P.l + hover * slot + slot / 2, 60, W - 60) + 'px', top: '0px' }}>
      <div className="tip-v">${fmtY(hb.value || 0)} ${unit}</div>
      <div className="tip-l">${hb.tip || hb.label}${target != null ? ' · hedef ' + fmtY(target) : ''}</div>
    </div>` : null}
  </div>`;
}

function Ring({ value, max, size = 170, stroke = 14, children, over }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const frac = max > 0 ? clamp(value / max, 0, 1) : 0;
  return html`<div className="ring" style=${{ width: size + 'px', height: size + 'px' }}>
    <svg width=${size} height=${size} viewBox=${`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx=${size / 2} cy=${size / 2} r=${r} className="ring-track" strokeWidth=${stroke} fill="none" />
      ${frac > 0 ? html`<circle cx=${size / 2} cy=${size / 2} r=${r} className=${'ring-fill' + (over ? ' over' : '')} strokeWidth=${stroke} fill="none"
        strokeDasharray=${`${(c * frac).toFixed(2)} ${c.toFixed(2)}`} strokeLinecap="round" transform=${`rotate(-90 ${size / 2} ${size / 2})`} />` : null}
    </svg>
    <div className="ring-center">${children}</div>
  </div>`;
}
function MacroBar({ label, value, target, color, unit = 'g' }) {
  const frac = target > 0 ? clamp(value / target, 0, 1) : 0;
  const over = target > 0 && value > target * 1.1;
  return html`<div className="macro">
    <div className="macro-top">
      <span className="macro-name"><span className="sw" style=${{ background: `var(--${color})` }}></span>${label}</span>
      <span className="macro-val"><b>${fmt(value)}</b> / ${fmt(target)} ${unit}${over ? html` <span className="flag bad">fazla</span>` : null}</span>
    </div>
    <div className="track"><div className="fill" style=${{ width: (frac * 100) + '%', background: `var(--${color})` }}></div></div>
  </div>`;
}
function MacroSplit({ p, c, f }) {
  const kp = p * 4, kc = c * 4, kf = f * 9, tot = kp + kc + kf;
  if (!tot) return null;
  const seg = (v, cls, lab) => v > 0 ? html`<div className=${'split-seg'} style=${{ flexGrow: v, background: `var(--${cls})` }} title=${lab}></div>` : null;
  return html`<div className="split" aria-label=${`Kalori dağılımı: protein %${Math.round(kp / tot * 100)}, karbonhidrat %${Math.round(kc / tot * 100)}, yağ %${Math.round(kf / tot * 100)}`}>
    ${seg(kp, 'protein', 'Protein')}${seg(kc, 'carbs', 'Karbonhidrat')}${seg(kf, 'fat', 'Yağ')}
  </div>`;
}
function MacroLegend({ p, c, f, compact }) {
  const kp = p * 4, kc = c * 4, kf = f * 9, tot = kp + kc + kf || 1;
  const it = (cls, l, g, k) => html`<span className="leg"><span className="sw" style=${{ background: `var(--${cls})` }}></span>${l} <b>${fmt(g)} g</b>${compact ? null : html`<span className="muted"> %${Math.round(k / tot * 100)}</span>`}</span>`;
  return html`<div className="legend">${it('protein', 'Protein', p, kp)}${it('carbs', 'Karb.', c, kc)}${it('fat', 'Yağ', f, kf)}</div>`;
}

function Heatmap({ values, weeks = 12, label = 'set' }) {
  const [ref, W] = useWidth();
  const [hover, setHover] = useState(null);
  const start = addDays(startOfWeek(), -(weeks - 1) * 7);
  const gap = 3, lab = 26;
  const cell = Math.max(8, Math.min(22, Math.floor((W - lab - gap * (weeks - 1)) / weeks)));
  const h = cell * 7 + gap * 6;
  const maxV = Math.max(1, ...Object.values(values));
  const level = (v) => !v ? 0 : v <= maxV * 0.25 ? 1 : v <= maxV * 0.5 ? 2 : v <= maxV * 0.75 ? 3 : 4;
  const today = dayKey();
  const cells = [];
  for (let w = 0; w < weeks; w++) for (let d = 0; d < 7; d++) {
    const dt = addDays(start, w * 7 + d), k = dayKey(dt);
    if (dt > new Date()) continue;
    cells.push({ k, x: lab + w * (cell + gap), y: d * (cell + gap), v: values[k] || 0, dt });
  }
  const hc = hover != null ? cells[hover] : null;
  return html`<div className="chart" ref=${ref}>
    <svg width=${W} height=${h + 2} role="img" aria-label=${`Son ${weeks} haftanın antrenman takvimi`}>
      ${[1, 3, 5].map(d => html`<text key=${d} x="0" y=${(d - 1) * (cell + gap) + cell / 2} className="axis" dominantBaseline="middle">${WD_SHORT[d]}</text>`)}
      ${cells.map((c, i) => html`<rect key=${c.k} x=${c.x} y=${c.y} width=${cell} height=${cell} rx="3" className=${'hm l' + level(c.v) + (c.k === today ? ' today' : '')}
        onPointerEnter=${() => setHover(i)} onPointerDown=${() => setHover(i)} onPointerLeave=${() => setHover(null)} />`)}
    </svg>
    <div className="hm-legend"><span>Az</span>${[0, 1, 2, 3, 4].map(l => html`<span key=${l} className=${'hm-sw l' + l}></span>`)}<span>Çok</span></div>
    ${hc ? html`<div className="tip" style=${{ left: clamp(hc.x + cell / 2, 60, W - 60) + 'px', top: (hc.y - 46) + 'px' }}>
      <div className="tip-v">${hc.v ? hc.v + ' ' + label : 'Antrenman yok'}</div><div className="tip-l">${fmtDate(hc.dt, { weekday: 'short', day: 'numeric', month: 'short' })}</div>
    </div>` : null}
  </div>`;
}
function HBars({ rows, fmtV = (v) => fmt(v), unit = '' }) {
  const mx = Math.max(1, ...rows.map(r => r.value));
  if (!rows.length) return html`<div className="chart-empty">Henüz veri yok</div>`;
  return html`<div className="hbars">${rows.map(r => html`<div className="hbar" key=${r.label}>
    <span className="hbar-l">${r.label}</span>
    <span className="hbar-t"><span className="hbar-f" style=${{ width: (r.value / mx * 100) + '%' }}></span></span>
    <span className="hbar-v">${fmtV(r.value)}${unit}</span>
  </div>`)}</div>`;
}

/* plaka görseli — gerçek IWF plaka renkleri (fiziksel nesneler) */
const PLATE_STYLE = {
  25: { bg: '#D1343F', fg: '#fff', h: 100 }, 20: { bg: '#2F6BED', fg: '#fff', h: 100 }, 15: { bg: '#F2B705', fg: '#11151B', h: 90 },
  10: { bg: '#1E9E5A', fg: '#fff', h: 78 }, 5: { bg: '#F4F5F7', fg: '#11151B', h: 60 }, 2.5: { bg: '#1E2329', fg: '#fff', h: 48 },
  1.25: { bg: '#B9BEC6', fg: '#11151B', h: 40 }, 0.5: { bg: '#D6DAE0', fg: '#11151B', h: 34 },
};
function PlateViz({ list }) {
  return html`<div className="plates" aria-label=${'Bir tarafa: ' + list.map(p => fmt(p, 2) + ' kg').join(', ')}>
    <div className="bar-sleeve"></div>
    <div className="plate-stack">
      ${list.map((p, i) => { const st = PLATE_STYLE[p] || { bg: '#888', fg: '#fff', h: 50 }; return html`<div key=${i} className="plate" style=${{ background: st.bg, color: st.fg, height: st.h + '%' }}><span>${fmt(p, 2)}</span></div>`; })}
    </div>
    <div className="bar-end"></div>
  </div>`;
}
