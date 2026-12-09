// The sky: background stars, the rising moon, today's habit stars and the constellation line.
// Drawn once, then updated in place so each change can animate on its own.

const NS = 'http://www.w3.org/2000/svg';
const GOLD = '#f6e7b8';
const DEG = Math.PI / 180;

// The moon climbs a quarter-ellipse from low on the left (crescent) to the top (full).
const MOON_FROM = 195, MOON_TO = 270;
// Habit stars sit on smaller copies of that same ellipse, so the moon's path stays clear of them.
const STAR_FROM = 215, STAR_TO = 335;
// Two rings in a zigzag; with many habits, three rings so stars and labels get more room.
const ringsFor = n => (n > 8 ? [0.72, 0.4, 0.56] : [0.66, 0.45]);

const MOON_STEP_MS = 1700;
const LINE_MS = 900;

function svg(tag, attrs = {}, parent) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
}
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const frac = x => x - Math.floor(x);
const r1 = n => Math.round(n * 10) / 10;

/** Greedy word wrap to a width. A single long word keeps its own line rather than being cut. */
function wrap(text, maxW, width) {
  const words = text.split(/\s+/).filter(Boolean), lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (!cur || width(next) <= maxW) cur = next;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [text];
}
/** Split at the word boundary that makes the two lines most even. */
function splitInTwo(text, width) {
  const words = text.split(/\s+/).filter(Boolean);
  let best = [text], bestW = Infinity;
  for (let k = 1; k < words.length; k++) {
    const a = words.slice(0, k).join(' '), b = words.slice(k).join(' ');
    const w = Math.max(width(a), width(b));
    if (w < bestW) { bestW = w; best = [a, b]; }
  }
  return best;
}

/** Fixed pseudo-random background stars in 0..1 coordinates, the same on every visit. */
const BG = Array.from({ length: 420 }, (_, i) => ({
  x: frac(Math.sin(i * 99.7) * 10000),
  y: frac(Math.sin(i * 12.3) * 10000) * 0.84,
  big: i % 6 === 0,
  twinkle: i % 4 === 0,
  delay: (i % 9) * 0.55,
}));
const bgCount = lifetime => Math.min(BG.length, 30 + lifetime);

/** Lit part of the moon (waxing, lit from the right). `lit` runs 0..1. */
function phasePath(R, lit) {
  if (lit >= 0.995) return `M0 ${-R}A${R} ${R} 0 1 1 0 ${R}A${R} ${R} 0 1 1 0 ${-R}Z`;
  const rx = r1(Math.abs(1 - 2 * lit) * R);
  return `M0 ${-R}A${R} ${R} 0 0 1 0 ${R}A${rx} ${R} 0 0 ${lit > 0.5 ? 1 : 0} 0 ${-R}Z`;
}
// A thin crescent before anything is done, full when everything is.
const moonLit = f => 0.1 + 0.9 * f;

// Four-point twinkle star centred on 0,0.
function sparkle(r) {
  const c = r * 0.16;
  return `M0 ${-r}C${c} ${-c} ${c} ${-c} ${r} 0C${c} ${c} ${c} ${c} 0 ${r}C${-c} ${c} ${-c} ${c} ${-r} 0C${-c} ${-c} ${-c} ${-c} 0 ${-r}Z`;
}

export class Sky {
  constructor(svgEl, { reduceMotion = () => false, onFullMoon = () => {} } = {}) {
    this.el = svgEl;
    this.reduceMotion = reduceMotion;
    this.onFullMoon = onFullMoon;
    this.model = null;
    this.f = 0;           // moon progress currently drawn, 0..1
    this.moonAnim = 0;    // requestAnimationFrame id
    this.W = 0; this.H = 0;
    new ResizeObserver(() => {
      cancelAnimationFrame(this._rz);
      this._rz = requestAnimationFrame(() => this.model && this.render(this.model));
    }).observe(svgEl);
  }

  // ---------- geometry ----------
  geom() {
    const { W, H } = this, m = Math.min(W, H);
    return {
      cx: 0.6 * W, cy: 0.97 * H, rx: 0.47 * W, ry: 0.79 * H,
      R: clamp(m * 0.075, 18, 48),
      star: clamp(m * 0.03, 9, 15),
    };
  }
  moonPos(f) {
    const g = this.geom(), a = (MOON_FROM + (MOON_TO - MOON_FROM) * f) * DEG;
    return { x: g.cx + g.rx * Math.cos(a), y: g.cy + g.ry * Math.sin(a) };
  }
  starPos(i, n) {
    const g = this.geom();
    const a = (n === 1 ? 270 : STAR_FROM + (STAR_TO - STAR_FROM) * (i + 0.5) / n) * DEG;
    const rings = ringsFor(n);
    const s = n === 1 ? 0.55 : rings[i % rings.length];
    return { x: r1(g.cx + g.rx * s * Math.cos(a)), y: r1(g.cy + g.ry * s * Math.sin(a)) };
  }
  progress(model) {
    const n = model.stars.length;
    return n ? model.stars.filter(s => s.lit).length / n : 0;
  }

  // ---------- full draw (first paint, resize, habit list changes) ----------
  render(model) {
    cancelAnimationFrame(this.moonAnim);
    this.model = model;
    const rect = this.el.getBoundingClientRect();
    this.W = Math.max(1, Math.round(rect.width));
    this.H = Math.max(1, Math.round(rect.height));
    const { W, H } = this, g = this.geom();
    this.el.setAttribute('viewBox', `0 0 ${W} ${H}`);
    this.el.textContent = '';

    const defs = svg('defs', {}, this.el);
    const grad = (id, stops) => {
      const rg = svg('radialGradient', { id }, defs);
      stops.forEach(([o, op]) => svg('stop', { offset: o, 'stop-color': GOLD, 'stop-opacity': op }, rg));
    };
    grad('sg-star', [[0, 0.55], [0.35, 0.18], [1, 0]]);
    grad('sg-moon', [[0, 0.5], [0.45, 0.16], [1, 0]]);

    // Two depths of background stars, moved a few pixels apart by parallax (see parallax.js).
    this.bg = svg('g', { class: 'bg' }, this.el);
    this.bgFar = svg('g', { class: 'bg-far' }, this.bg);
    this.bgNear = svg('g', { class: 'bg-near' }, this.bg);
    this.bgEls = [];
    this.setBackground(model.lifetime, false);

    // moon
    const f = this.progress(model);
    this.f = f;
    this.moon = svg('g', { class: 'moon' }, this.el);
    const breathe = svg('g', { class: 'moon-breathe' }, this.moon);
    this.halo = svg('circle', { r: r1(g.R * 2.3), fill: 'url(#sg-moon)' }, breathe);
    svg('circle', { r: g.R, fill: '#16343b' }, this.moon);
    this.moonLitPath = svg('path', { fill: GOLD }, this.moon);
    [[-0.3, -0.25, 0.16], [0.32, 0.36, 0.2], [0.12, -0.42, 0.1]].forEach(([x, y, r]) =>
      svg('circle', { cx: r1(x * g.R), cy: r1(y * g.R), r: r1(r * g.R), fill: '#0b1d22', opacity: 0.09 }, this.moon));
    this.drawMoon(f);

    // constellation line, then the habit stars on top of it
    this.line = svg('path', { class: 'const', fill: 'none' }, this.el);
    this.stars = svg('g', { class: 'stars' }, this.el);
    this.starEls = new Map();
    const n = model.stars.length;
    const pos = model.stars.map((_, i) => this.starPos(i, n));
    model.stars.forEach((s, i) => {
      const p = pos[i];
      const gEl = svg('g', { class: 'hs' + (s.lit ? ' on' : ''), transform: `translate(${p.x} ${p.y})`, 'data-id': s.id }, this.stars);
      svg('title', {}, gEl).textContent = s.name;
      svg('circle', { class: 'hs-glow', r: r1(g.star * 3.2), fill: 'url(#sg-star)' }, gEl);
      svg('path', { class: 'hs-core', d: sparkle(g.star) }, gEl);
      this.starEls.set(s.id, { el: gEl, ...p });
    });
    this.line.setAttribute('d', this.linePath(model.order));
    this.placeLabels(model, pos);

    this.fx = svg('g', { class: 'fx' }, this.el);
    svg('path', {
      class: 'horizon',
      d: `M0 ${H}L0 ${r1(0.9 * H)}Q${r1(0.12 * W)} ${r1(0.855 * H)} ${r1(0.25 * W)} ${r1(0.885 * H)}T${r1(0.5 * W)} ${r1(0.875 * H)}T${r1(0.75 * W)} ${r1(0.895 * H)}T${W} ${r1(0.865 * H)}L${W} ${H}Z`,
    }, this.el);
    this.el.setAttribute('aria-label', this.describe(model));
  }

  // ---------- labels: wrapped, never cut off, placed clear of the moon's whole path ----------
  placeLabels(model, pos) {
    const { W, H } = this, g = this.geom(), n = model.stars.length;
    if (!n) return;
    const base = W < 520 ? 11 : 13;
    const ctx = (Sky._ctx ||= document.createElement('canvas').getContext('2d'));
    const measure = (t, fs) => { ctx.font = `600 ${fs}px Manrope, system-ui, sans-serif`; return ctx.measureText(t).width; };

    // Things a label must not sit on.
    const circles = [];
    for (let k = 0; k <= 20; k++) { const m = this.moonPos(k / 20); circles.push({ x: m.x, y: m.y, r: g.R + 8 }); }
    pos.forEach(p => circles.push({ x: p.x, y: p.y, r: g.star + 3 }));
    const rects = [];
    const box = this.el.getBoundingClientRect();
    this.el.parentElement?.querySelectorAll('[data-sky-obstacle]').forEach(o => {
      const b = o.getBoundingClientRect();
      if (b.width) rects.push({ x: b.left - box.left - 4, y: b.top - box.top - 4, w: b.width + 8, h: b.height + 8 });
    });
    const horizon = 0.86 * H;

    const overlap = r => {
      let a = 0;
      const ix = (x0, x1, y0, y1) => Math.max(0, Math.min(r.x + r.w, x1) - Math.max(r.x, x0)) * Math.max(0, Math.min(r.y + r.h, y1) - Math.max(r.y, y0));
      for (const c of circles) a += ix(c.x - c.r, c.x + c.r, c.y - c.r, c.y + c.r) * 0.8;
      for (const o of rects) a += ix(o.x, o.x + o.w, o.y, o.y + o.h);
      a += Math.max(0, 6 - r.x) * r.h + Math.max(0, r.x + r.w - (W - 6)) * r.h;   // off the sides
      a += Math.max(0, 6 - r.y) * r.w + Math.max(0, r.y + r.h - horizon) * r.w;    // off the top / into the hills
      return a;
    };

    model.stars.forEach((s, i) => {
      const p = pos[i];
      // Room: a label shares its row with every k-th star, so that gap sets its width.
      const k = ringsFor(n).length;
      const gaps = [pos[i - k], pos[i + k]].filter(Boolean).map(q => Math.abs(q.x - p.x) - 8);
      const room = clamp(gaps.length ? Math.min(...gaps) : W * 0.4, 64, 220);
      const prefer = n > 1 && i % 2 === 0 ? ['above', 'below'] : ['below', 'above'];
      // For each font size (normal first, then up to 2 px smaller when crowded), try nearby spots,
      // closest first. Take the first spot that touches nothing; otherwise the least crowded one.
      let best = null;
      sizes: for (let size = base; size >= base - 2; size--) {
        let ls = wrap(s.name, room, t => measure(t, size));
        if (ls.length > 2) ls = splitInTwo(s.name, t => measure(t, size));
        const lh = Math.round(size * 1.25);
        const w = Math.max(...ls.map(l => measure(l, size)));
        const h = ls.length * lh;
        for (const lift of [0, 10]) for (const side of prefer) for (const shift of [0, -0.3, 0.3, -0.55, 0.55, -0.8, 0.8]) {
          const x = p.x - w / 2 + shift * w;
          const y = side === 'above' ? p.y - g.star - 6 - lift - h : p.y + g.star + 6 + lift;
          const r = { x, y, w, h };
          const clash = overlap(r);
          const score = clash * 10 + Math.abs(shift) * 40 + lift * 2 + (side === prefer[0] ? 0 : 20) + (base - size) * 30;
          if (!best || score < best.score) best = { r, score, fs: size, lines: ls, lh, w };
          if (clash === 0) break sizes;
        }
      }
      const { r, fs, lines, lh, w } = best;
      const t = svg('text', { class: 'hs-label', 'font-size': fs, 'text-anchor': 'middle' }, this.starEls.get(s.id).el);
      lines.forEach((line, k) => {
        svg('tspan', { x: r1(r.x + w / 2 - p.x), y: r1(r.y - p.y + fs * 0.95 + k * lh) }, t).textContent = line;
      });
      // reserve the label's real painted box (ascenders, descenders and its dark outline) plus a little air
      rects.push({ x: r.x - 4, y: r.y - 5, w: r.w + 8, h: r.h + 10 });
    });
  }

  describe(model) {
    const n = model.stars.length, done = model.stars.filter(s => s.lit).length;
    if (!n) return 'An empty night sky with a thin crescent moon.';
    return done === n
      ? `Full moon at the top of the sky. All ${n} stars are lit.`
      : `The moon has risen ${done} of ${n} steps. ${done} of ${n} stars are lit.`;
  }

  drawMoon(f) {
    const p = this.moonPos(f), g = this.geom();
    this.moon.setAttribute('transform', `translate(${r1(p.x)} ${r1(p.y)})`);
    this.moonLitPath.setAttribute('d', phasePath(g.R, moonLit(f)));
    this.halo.setAttribute('opacity', (0.25 + 0.75 * f).toFixed(3));
  }

  setBackground(lifetime, animateNew) {
    const want = bgCount(lifetime), have = this.bgEls.length;
    for (let i = have; i < want; i++) {
      const b = BG[i];
      const c = svg('circle', {
        cx: r1(b.x * this.W), cy: r1(b.y * this.H), r: b.big ? 1.6 : 0.9,
        class: b.twinkle ? 'tw' : '', style: b.twinkle ? `animation-delay:${b.delay}s` : '',
      }, b.big ? this.bgNear : this.bgFar);
      this.bgEls.push(c);
      if (animateNew && !this.reduceMotion()) {
        c.animate([{ opacity: 0, transform: 'scale(4)' }, { opacity: 0.9, transform: 'scale(1)' }],
          { duration: 1400, easing: 'ease-out' });
      }
    }
    while (this.bgEls.length > want) this.bgEls.pop().remove();
  }

  linePoints(order) {
    return order.map(id => this.starEls.get(id)).filter(Boolean);
  }
  linePath(order) {
    const pts = this.linePoints(order);
    return pts.length > 1 ? pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('') : '';
  }
  lineLength(order) {
    const pts = this.linePoints(order);
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    return len;
  }

  // ---------- incremental updates ----------
  update(model, change) {
    const prev = this.model;
    const sameStars = prev && prev.stars.length === model.stars.length &&
      prev.stars.every((s, i) => s.id === model.stars[i].id && s.name === model.stars[i].name);
    if (!sameStars || !change) return this.render(model);
    this.model = model;

    for (const s of model.stars) this.starEls.get(s.id)?.el.classList.toggle('on', s.lit);
    this.animateLine(prev.order, model.order, change);
    this.setBackground(model.lifetime, change.lit);
    this.moonTo(this.progress(model));
    if (change.lit) this.celebrate(change.id);
    this.el.setAttribute('aria-label', this.describe(model));
  }

  animateLine(before, after, change) {
    const line = this.line;
    line.getAnimations().forEach(a => a.cancel());
    const d = this.linePath(after);
    const quiet = this.reduceMotion();
    const appended = change.lit && after[after.length - 1] === change.id && after.length > 1;
    const trimmed = !change.lit && before[before.length - 1] === change.id && before.length > 1;

    if (!quiet && appended) {
      line.setAttribute('d', d);
      const total = this.lineLength(after), old = this.lineLength(before);
      line.animate(
        [{ strokeDasharray: `${total} ${total}`, strokeDashoffset: total - old },
         { strokeDasharray: `${total} ${total}`, strokeDashoffset: 0 }],
        { duration: LINE_MS, delay: 250, easing: 'ease-in-out', fill: 'backwards' });
    } else if (!quiet && trimmed) {
      const total = this.lineLength(before), kept = this.lineLength(after);
      const a = line.animate(
        [{ strokeDasharray: `${total} ${total}`, strokeDashoffset: 0 },
         { strokeDasharray: `${total} ${total}`, strokeDashoffset: total - kept }],
        { duration: LINE_MS, easing: 'ease-in-out', fill: 'forwards' });
      a.onfinish = () => { line.setAttribute('d', d); a.cancel(); };
    } else if (line.getAttribute('d') !== d) {
      const a = line.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
      a.onfinish = () => {
        line.setAttribute('d', d);
        a.cancel();
        line.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 });
      };
    }
  }

  moonTo(target) {
    cancelAnimationFrame(this.moonAnim);
    const from = this.f;
    if (Math.abs(target - from) < 1e-4) return;
    const reachedFull = target >= 1 && from < 1;

    if (this.reduceMotion()) {
      const a = this.moon.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' });
      a.onfinish = () => {
        this.f = target; this.drawMoon(target); a.cancel();
        this.moon.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600 });
        if (reachedFull) this.onFullMoon();
      };
      return;
    }
    // A full step takes ~1.7 s; several steps at once (e.g. after a fix) take a little longer.
    const steps = Math.max(1, Math.abs(target - from) * Math.max(1, this.model.stars.length));
    const dur = MOON_STEP_MS * Math.min(2, 0.75 + 0.25 * steps);
    const t0 = performance.now();
    const tick = now => {
      const t = Math.min(1, (now - t0) / dur);
      this.f = from + (target - from) * ease(t);
      this.drawMoon(this.f);
      if (t < 1) this.moonAnim = requestAnimationFrame(tick);
      else if (reachedFull) this.fullMoonBloom();
    };
    this.moonAnim = requestAnimationFrame(tick);
  }

  fullMoonBloom() {
    const g = this.geom();
    const ring = svg('circle', { r: g.R, fill: 'none', stroke: GOLD, 'stroke-width': 2, class: 'ring' }, this.moon);
    ring.animate([{ opacity: 0.9, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(2.6)' }],
      { duration: 2200, easing: 'ease-out' }).onfinish = () => ring.remove();
    this.onFullMoon();
  }

  celebrate(id) {
    const s = this.starEls.get(id);
    if (!s) return;
    const g = this.geom();
    const ring = svg('circle', { cx: s.x, cy: s.y, r: g.star * 1.5, fill: 'none', stroke: GOLD, 'stroke-width': 1.6, class: 'ring' }, this.fx);
    ring.animate([{ opacity: 0.9, transform: 'scale(.4)' }, { opacity: 0, transform: 'scale(2.6)' }],
      { duration: this.reduceMotion() ? 600 : 1100, easing: 'ease-out' }).onfinish = () => ring.remove();
    if (this.reduceMotion()) return;

    // A shooting star high in the sky, falling away from the moon's corner.
    const { W, H } = this;
    const x = W * (0.55 + Math.random() * 0.35), y = H * (0.05 + Math.random() * 0.12);
    const len = clamp(W * 0.09, 40, 90);
    const shoot = svg('g', { class: 'shoot' }, this.fx);
    svg('line', { x1: x, y1: y, x2: r1(x + len), y2: r1(y - len * 0.5), stroke: GOLD, 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: 0.75 }, shoot);
    svg('circle', { cx: x, cy: y, r: 2.2, fill: '#fff' }, shoot);
    shoot.animate(
      [{ opacity: 0, transform: 'translate(0,0)' }, { opacity: 1, offset: 0.15 },
       { opacity: 0, transform: `translate(${-W * 0.22}px, ${H * 0.11}px)` }],
      { duration: 1200, easing: 'ease-out' }).onfinish = () => shoot.remove();
  }
}
