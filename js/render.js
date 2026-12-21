// Bottle and liquid rendering. Bottles are an SVG glass outline over an HTML liquid column, so liquid levels
// animate with plain CSS height transitions on every browser.

import { geometry, SYMBOLS, palette } from './themes.js';
import { isSealed } from './engine.js';

const ICON = {
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg>',
  crack: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l-2 6 4 3-3 4 1 5"/></svg>',
  in: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v15M6 13l6 6 6-6"/></svg>',
  out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V5M6 11l6-6 6 6"/></svg>',
};

export class Renderer {
  constructor(board, prefs) {
    this.board = board;
    this.prefs = prefs;
    this.els = [];
    this.style = 'classic';
    this.anims = new Set();
  }

  pal() { return palette(this.paletteId || this.prefs.palette); }
  colour(c) { return this.pal().colours[c % 10]; }
  colourName(c) { return this.pal().names[c % 10]; }
  symbols() { return this.prefs.symbols || this.pal().symbols; }

  // Size bottles to the space available: try every column count and keep the largest bottle that fits.
  layout(state) {
    const n = state.b.length;
    const maxCap = Math.max(...state.b.map((x) => x.cap));
    const rect = this.board.getBoundingClientRect();
    const cw = Math.max(260, rect.width);
    const ch = Math.max(240, (this.availH ? this.availH() : rect.height) - 30);
    let best = { W: 0, cols: n };
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols);
      const wW = cw / (cols + 0.26 * (cols - 1));
      // Height per bottle ≈ W × (0.86 + 0.55 cap) plus the label row; rows separated by 0.3 W.
      const wH = (ch - rows * 24) / (rows * (0.86 + 0.55 * maxCap) + 0.3 * (rows - 1));
      const W = Math.min(wW, wH * (this.fit || 1), 92);
      // Prefer balanced rows (e.g. 4 + 3) when the size difference is small.
      if (W > best.W * 1.04 || (W > best.W * 0.96 && Math.abs(n / cols - Math.round(n / cols)) < 0.01 && cols < best.cols)) best = { W, cols };
    }
    const W = Math.max(34, Math.floor(best.W));
    this.W = W;
    this.U = Math.round(W * 0.55);
    this.cols = best.cols;
    this.board.style.setProperty('--bw', W + 'px');
    this.board.style.setProperty('--u', this.U + 'px');
  }

  build(state) {
    this.settle();
    this.layout(state);
    this.board.innerHTML = '';
    this.els = [];
    const rows = Math.ceil(state.b.length / this.cols);
    const perRow = Math.ceil(state.b.length / rows);
    state.b.forEach((x, i) => {
      if (i && i % perRow === 0) {
        const br = document.createElement('div');
        br.className = 'brk';
        this.board.appendChild(br);
      }
      const el = document.createElement('button');
      el.className = 'bt';
      el.dataset.i = i;
      el.type = 'button';
      const g = geometry(this.prefs.bottle, this.W, x.cap * this.U);
      el.innerHTML = `<div class="bt-in" style="width:${g.W}px;height:${g.H}px">
        <svg class="glass" viewBox="0 0 ${g.W} ${g.H}" width="${g.W}" height="${g.H}" aria-hidden="true"><path class="bk" d="${g.d}"/></svg>
        <div class="liq" style="left:${g.liq.left}px;width:${g.liq.width}px;bottom:${g.liq.bottom}px;height:${g.liq.height}px;border-radius:${g.liq.radius}"></div>
        <svg class="glass" viewBox="0 0 ${g.W} ${g.H}" width="${g.W}" height="${g.H}" aria-hidden="true">
          <path class="o" d="${g.d}"/>
          <rect class="lip" x="${g.lip.x}" y="${g.lip.y}" width="${g.lip.w}" height="${g.lip.h}" rx="${g.lip.r}"/>
          <path class="ref" d="${g.ref}"/>
        </svg>
        <div class="cap"></div>
      </div><div class="tagl"></div>`;
      el._g = g;
      el._liq = el.querySelector('.liq');
      el._in = el.querySelector('.bt-in');
      el._tag = el.querySelector('.tagl');
      this.board.appendChild(el);
      this.els.push(el);
      this.update(state, i, true);
    });
  }

  // Bring one bottle's liquid in line with the state, animating only what changed at the top.
  update(state, i, instant = false, dur = 250) {
    const el = this.els[i], x = state.b[i];
    const liq = el._liq;
    const units = [...liq.children].filter((u) => !u._gone);
    let same = 0;
    while (same < units.length && same < x.l.length && units[same]._c === x.l[same]) same++;
    for (let k = units.length - 1; k >= same; k--) {
      const u = units[k];
      u._gone = true;
      if (instant) u.remove();
      else {
        u.style.setProperty('--pt', dur + 'ms');
        u.style.height = '0px';
        setTimeout(() => u.remove(), dur + 30);
      }
    }
    for (let k = same; k < x.l.length; k++) {
      const u = document.createElement('div');
      u.className = 'un';
      u._c = x.l[k];
      u.style.background = this.colour(x.l[k]);
      if (!instant) {
        u.style.height = '0px';
        u.style.setProperty('--pt', dur + 'ms');
        requestAnimationFrame(() => requestAnimationFrame(() => (u.style.height = '')));
      }
      liq.appendChild(u);
    }
    const live = [...liq.children].filter((u) => !u._gone);
    live.forEach((u, k) => {
      const hidden = k < x.hid;
      u.classList.toggle('hid', hidden);
      u.classList.toggle('surf', k === live.length - 1);
      const sym = hidden ? '?' : this.symbols() ? SYMBOLS[u._c % 10] : '';
      if (u._sym !== sym) { u.innerHTML = sym ? `<span class="sym">${sym}</span>` : ''; u._sym = sym; }
      if (!hidden) u.style.background = this.colour(u._c);
    });
    const sealed = isSealed(x, state.tot);
    if (sealed && !el.classList.contains('done') && !instant) { el.classList.add('seal'); setTimeout(() => el.classList.remove('seal'), 700); }
    el.classList.toggle('done', sealed);
    el.classList.toggle('closed', !x.open || x.uses === 0);
    this.decorate(state, i);
    el.setAttribute('aria-label', this.describe(state, i));
  }

  updateAll(state, instant = true) { state.b.forEach((_, i) => this.update(state, i, instant)); }

  dot(c) {
    const sym = this.symbols() ? SYMBOLS[c % 10] : '';
    return `<i class="dot" style="background:${this.colour(c)}">${sym}</i>`;
  }

  // Badges near the neck and a short label under each bottle: never colour alone.
  decorate(state, i) {
    const el = this.els[i], x = state.b[i];
    let badge = '', tag = '';
    if (!x.open && x.lock) {
      const k = x.lock;
      if (k.k === 'colour') { badge = ICON.lock + this.dot(k.c); tag = `Seal ${this.colourName(k.c)}`; }
      else if (k.k === 'count') { badge = ICON.lock + k.n; tag = `Seal ${k.n} bottle${k.n > 1 ? 's' : ''}`; }
      else if (k.k === 'empty') { badge = ICON.lock + '#' + (k.b + 1); tag = `Empty bottle ${k.b + 1}`; }
      else if (k.k === 'link') { badge = ICON.link + '#' + (k.b + 1); tag = `Seal bottle ${k.b + 1}`; }
    }
    const linkedFrom = state.b.findIndex((y) => y.lock && y.lock.k === 'link' && y.lock.b === i && !y.open);
    if (!badge && linkedFrom >= 0) { badge = ICON.link + '#' + (linkedFrom + 1); tag = `Opens bottle ${linkedFrom + 1}`; }
    if (x.only !== null) { badge = (badge ? badge + ' ' : '') + this.dot(x.only); tag = tag || `Only ${this.colourName(x.only)}`; }
    if (x.uses !== null) { badge = (badge ? badge + ' ' : '') + ICON.crack + x.uses; tag = tag || (x.uses ? `${x.uses} pour${x.uses === 1 ? '' : 's'} left` : 'Spent'); }
    if (x.io) { badge = (badge ? badge + ' ' : '') + ICON[x.io]; tag = tag || (x.io === 'in' ? 'Receive only' : 'Pour only'); }
    let b = el._in.querySelector('.badge');
    if (badge) {
      if (!b) { b = document.createElement('div'); b.className = 'badge'; el._in.appendChild(b); }
      if (b._h !== badge) { b.innerHTML = badge; b._h = badge; }
    } else if (b) b.remove();
    el._tag.textContent = tag;
  }

  describe(state, i) {
    const x = state.b[i];
    const parts = [`Bottle ${i + 1}`];
    if (!x.l.length) parts.push('empty');
    else {
      const names = x.l.map((c, k) => (k < x.hid ? 'hidden' : this.colourName(c)));
      parts.push('bottom to top: ' + names.join(', '));
      if (isSealed(x, state.tot)) parts.push('complete');
    }
    parts.push(`${x.cap - x.l.length} of ${x.cap} free`);
    const tag = this.els[i]?._tag?.textContent;
    if (tag) parts.push(tag);
    if (!x.open) parts.push('locked');
    return parts.join('. ');
  }

  setSel(i) { this.els.forEach((e, k) => e.classList.toggle('sel', k === i)); }
  setHint(list) { this.els.forEach((e, k) => e.classList.toggle('hint', list.includes(k))); }
  shake(i) {
    const e = this.els[i];
    if (!e) return;
    e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake');
    setTimeout(() => e.classList.remove('shake'), 320);
  }

  // Pour animation, drawn on a canvas so the liquid can stay level while the bottle tilts.
  // One continuous timeline: lift and glide → tip until the surface reaches the lip → pour (the tilt deepens as
  // it empties, the stream falls, the target fills in step) → glide home with a small settling wobble.
  // Purely visual: the state has already changed. Resolves once the target is full; the return glide carries on
  // without blocking input.
  pour(a, b, c, before, after, speed) {
    const src = this.els[a], dst = this.els[b];
    this.settle(a); this.settle(b);
    const n = after.b[b].l.length - before.b[b].l.length;
    if (speed === 'reduced' || !src.getBoundingClientRect || typeof Path2D === 'undefined') {
      this.update(after, a, false, 160); this.update(after, b, false, 160);
      this.onPourStart?.(n, before.b[b].l.length / before.b[b].cap, after.b[b].l.length / after.b[b].cap, 0.18);
      return wait(170);
    }
    const k = speed === 'fast' ? 0.55 : 1;
    const T1 = 320 * k, T2 = (300 + 110 * (n - 1)) * k, H = 120 * k, T3 = 420 * k;
    const g = src._g, gd = dst._g, U = this.U;
    const dir = dst._in.getBoundingClientRect().left >= src._in.getBoundingClientRect().left ? 1 : -1;
    // Liquid space in bottle coordinates.
    const L = g.liq.left, Rr = L + g.liq.width, bot = g.H - g.liq.bottom, w = g.liq.width;
    const poly = [[g.nx0 + 1.5, g.lipY], [g.nx0 + 1.5, g.neckY], [L, g.bodyTop], [L, bot], [Rr, bot], [Rr, g.bodyTop], [g.nx1 - 1.5, g.neckY], [g.nx1 - 1.5, g.lipY]];
    const r0 = Math.min(g.liqR, w / 2);
    const clip = new Path2D();
    clip.moveTo(...poly[0]); clip.lineTo(...poly[1]); clip.lineTo(...poly[2]); clip.lineTo(L, bot - r0);
    clip.quadraticCurveTo(L, bot, L + r0, bot); clip.lineTo(Rr - r0, bot); clip.quadraticCurveTo(Rr, bot, Rr, bot - r0);
    clip.lineTo(...poly[5]); clip.lineTo(...poly[6]); clip.lineTo(...poly[7]); clip.closePath();
    const outline = new Path2D(g.d);
    const Q = dir > 0 ? [g.nx1 + 1, g.lipY] : [g.nx0 - 1, g.lipY]; // the lip corner it pours from, and pivots on
    const cols = before.b[a].l.map((x, i) => (i < before.b[a].hid ? null : this.colour(x)));
    const n0 = cols.length;
    const unitA = w * U;
    const tilt = (units) => tiltFor(poly, Q, Math.max(units, 0.2) * unitA, dir) + dir * 0.06;

    // Where things are on screen.
    const raised = src.classList.contains('sel');
    const sr = src._in.getBoundingClientRect(), dr = dst._in.getBoundingClientRect();
    const restTop = raised ? sr.top + this.W * 0.16 : sr.top;
    const q0 = { x: sr.left + Q[0], y: sr.top + Q[1] };
    const qEnd = { x: sr.left + Q[0], y: restTop + Q[1] };
    const mouthX = dr.left + dr.width / 2, nwD = gd.nx1 - gd.nx0;
    const P = { x: mouthX - dir * nwD * 0.16, y: dr.top - U * 0.5 };
    const m0 = before.b[b].l.length;
    const surfaceY = (units) => dr.bottom - gd.liq.bottom - units * U;
    const th0 = tilt(n0), thEnd = tilt(n0 - n);

    // Styles from the live theme.
    const cs = getComputedStyle(src.querySelector('.glass .o'));
    const bk = getComputedStyle(src.querySelector('.glass .bk')).fill;
    const lipFill = getComputedStyle(src.querySelector('.glass .lip')).fill;
    const hidden = getComputedStyle(this.board).getPropertyValue('--hidden').trim() || '#C9CCCB';
    const colour = this.colour(c);

    // Canvas over the page; the DOM bottle hides while the canvas one moves.
    const cv = document.createElement('canvas');
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    cv.style.cssText = `position:fixed;left:0;top:0;width:${innerWidth}px;height:${innerHeight}px;pointer-events:none;z-index:20`;
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d');
    src._in.style.visibility = 'hidden';
    src._in.style.transition = 'none';
    src.classList.remove('sel');

    // New units in the target grow from nothing, frame by frame.
    const grow = [];
    for (let i = 0; i < n; i++) {
      const u = document.createElement('div');
      u.className = 'un'; u._c = c; u.style.background = colour; u.style.transition = 'none'; u.style.height = '0px';
      dst._liq.appendChild(u); grow.push(u);
    }
    dst._liq.querySelectorAll('.un.surf').forEach((x) => x.classList.remove('surf'));
    if (grow.length) grow[grow.length - 1].classList.add('surf');

    const anim = { a, done: false };
    let resolvePoured;
    const poured = new Promise((r) => (resolvePoured = r));
    let landed = false, started = false, filled = false;
    const t0 = performance.now();

    const finishFill = () => {
      if (filled) return;
      filled = true;
      grow.forEach((u) => { u.style.height = ''; u.style.transition = ''; });
      this.update(after, b, true);
      this.update(after, a, true);
      resolvePoured();
    };
    const end = () => {
      if (anim.done) return;
      anim.done = true;
      cancelAnimationFrame(anim.raf);
      finishFill();
      cv.remove();
      src._in.style.visibility = '';
      requestAnimationFrame(() => (src._in.style.transition = ''));
      this.anims.delete(anim);
    };
    anim.end = end;
    this.anims.add(anim);

    const frame = (now) => {
      const t = now - t0;
      let qx, qy, th, drained = 0;
      // Travel and return move the bottle's centre (not the lip), so it glides level instead of swinging low.
      const Cl = [g.W / 2, g.H / 2];
      const centre = (qx0, qy0, a0) => ({ x: qx0 + (Cl[0] - Q[0]) * Math.cos(a0) - (Cl[1] - Q[1]) * Math.sin(a0), y: qy0 + (Cl[0] - Q[0]) * Math.sin(a0) + (Cl[1] - Q[1]) * Math.cos(a0) });
      const fromCentre = (c0, a0) => [c0.x - ((Cl[0] - Q[0]) * Math.cos(a0) - (Cl[1] - Q[1]) * Math.sin(a0)), c0.y - ((Cl[0] - Q[0]) * Math.sin(a0) + (Cl[1] - Q[1]) * Math.cos(a0))];
      if (t < T1) {
        const u = easeInOutCubic(t / T1);
        th = th0 * easeInOutCubic(clamp((t / T1 - 0.15) / 0.85));
        const c0 = centre(q0.x, q0.y, 0), c1 = centre(P.x, P.y, th0);
        [qx, qy] = fromCentre({ x: c0.x + (c1.x - c0.x) * u, y: c0.y + (c1.y - c0.y) * u - Math.sin(Math.PI * u) * this.W * 0.22 }, th);
      } else if (t < T1 + T2) {
        const v = easeInOutSine((t - T1) / T2);
        drained = n * v;
        qx = P.x; qy = P.y;
        th = tilt(n0 - drained);
      } else {
        const u = clamp((t - T1 - T2) / T3);
        const e = easeInOutCubic(u);
        drained = n;
        th = thEnd * (1 - easeOutBack(u, 1.6));
        const c0 = centre(P.x, P.y, thEnd), c1 = centre(qEnd.x, qEnd.y, 0);
        [qx, qy] = fromCentre({ x: c0.x + (c1.x - c0.x) * e, y: c0.y + (c1.y - c0.y) * e - Math.sin(Math.PI * e) * this.W * 0.12 }, th);
      }
      if (!started && t >= T1) { started = true; this.onPourStart?.(n, m0 / before.b[b].cap, (m0 + n) / before.b[b].cap, T2 / 1000); }
      // Target fills a beat behind the source (the time the stream takes to fall).
      const pd = n * easeInOutSine(clamp((t - T1 - H) / T2));
      if (!filled) grow.forEach((u, i) => (u.style.height = clamp(pd - i) * U + 'px'));
      if (!landed && t >= T1 + H) {
        landed = true;
        this.onLand?.();
        dst._in.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${U * 0.06}px)` }, { transform: 'translateY(0)' }], { duration: 360 * k, easing: 'ease-out' });
      }
      if (t >= T1 + T2 + H) finishFill();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      // Stream: from the lip down to the target's surface, its head falling in and tail falling away.
      if (t >= T1 && t <= T1 + T2 + H) {
        const sy = surfaceY(m0 + pd);
        const head = clamp((t - T1) / H), tail = clamp((t - T1 - T2) / H);
        const ex = mouthX - dir * nwD * 0.04;
        const pt = (q) => { const x0 = P.x + dir * 2, y0 = P.y + 2, cx = ex, cy = P.y + (sy - P.y) * 0.18; return [(1 - q) * (1 - q) * x0 + 2 * (1 - q) * q * cx + q * q * ex, (1 - q) * (1 - q) * y0 + 2 * (1 - q) * q * cy + q * q * sy]; };
        const a0 = easeInQuad(tail), a1 = easeOutQuad(head);
        if (a1 > a0) {
          ctx.beginPath();
          for (let i = 0; i <= 16; i++) { const p = pt(a0 + (a1 - a0) * (i / 16)); i ? ctx.lineTo(...p) : ctx.moveTo(...p); }
          ctx.lineCap = 'round';
          ctx.strokeStyle = colour;
          ctx.lineWidth = Math.max(3, this.W * 0.085) * (1 - 0.25 * tail);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,.25)';
          ctx.lineWidth = Math.max(1, this.W * 0.02);
          ctx.stroke();
        }
      }
      // The bottle, pivoting on its pouring lip.
      ctx.translate(qx, qy); ctx.rotate(th); ctx.translate(-Q[0], -Q[1]);
      ctx.fillStyle = bk; ctx.fill(outline);
      ctx.save();
      ctx.clip(clip);
      const left = n0 - drained;
      const gx = Math.sin(th), gy = Math.cos(th);
      for (let k2 = Math.ceil(left - 1e-6); k2 >= 1; k2--) {
        const s = levelFor(poly, th, Math.min(k2, left) * unitA);
        ctx.fillStyle = cols[k2 - 1] || hidden;
        halfPlane(ctx, gx, gy, s, g.W + g.H);
        ctx.fill();
        if (k2 === Math.ceil(left - 1e-6)) {
          ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(gx * s - gy * 999, gy * s + gx * 999); ctx.lineTo(gx * s + gy * 999, gy * s - gx * 999); ctx.stroke();
        }
      }
      ctx.restore();
      ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.strokeStyle = cs.stroke;
      ctx.stroke(outline);
      const lp = new Path2D(); roundRect(lp, g.lip.x, g.lip.y, g.lip.w, g.lip.h, g.lip.r);
      ctx.fillStyle = lipFill; ctx.fill(lp); ctx.stroke(lp);
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.stroke(new Path2D(g.ref));

      if (t >= T1 + T2 + Math.max(T3, H)) return end();
      anim.raf = requestAnimationFrame(frame);
    };
    anim.raf = requestAnimationFrame(frame);
    return poured;
  }

  // Finish any running pour at once (bottle i, or all): used before a bottle is touched again or redrawn.
  settle(i) {
    for (const an of [...this.anims]) if (i === undefined || an.a === i) an.end();
  }

  // Gentle wave across the bottles when a puzzle is solved.
  wave() {
    if (this.prefs.speed === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.els.forEach((e, i) => e._in.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-this.W * 0.14}px)`, offset: 0.4 }, { transform: 'translateY(0)' }], { duration: 620, delay: i * 55, easing: 'cubic-bezier(.3,.7,.4,1)' }));
  }

  sparkle() {
    if (this.prefs.speed === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = this.board.getBoundingClientRect();
    const cols = this.pal().colours;
    for (let k = 0; k < 18; k++) {
      const s = document.createElement('div');
      s.className = 'spark';
      s.style.background = cols[k % cols.length];
      s.style.left = r.left + Math.random() * r.width + 'px';
      s.style.top = r.top + r.height * (0.4 + Math.random() * 0.5) + 'px';
      document.body.appendChild(s);
      s.animate([{ transform: 'translateY(0) scale(1)', opacity: 0.9 }, { transform: `translateY(${-80 - Math.random() * 120}px) scale(.3)`, opacity: 0 }], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' }).finished.then(() => s.remove());
    }
  }
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const clamp = (x) => Math.max(0, Math.min(1, x));
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const easeInOutSine = (x) => -(Math.cos(Math.PI * clamp(x)) - 1) / 2;
const easeOutQuad = (x) => 1 - (1 - x) * (1 - x);
const easeInQuad = (x) => x * x;
const easeOutBack = (x, c1 = 1.70158) => { const c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2; };

// Liquid physics in bottle coordinates: keep the part of the interior below a level line.
function clipHalf(poly, gx, gy, s) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const dp = p[0] * gx + p[1] * gy - s, dq = q[0] * gx + q[1] * gy - s;
    if (dp >= 0) out.push(p);
    if ((dp >= 0) !== (dq >= 0)) { const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}
function polyArea(p) { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; }
// Level (as a depth along gravity) that holds area A when the bottle is tilted by th.
function levelFor(poly, th, A) {
  const gx = Math.sin(th), gy = Math.cos(th);
  let lo = Infinity, hi = -Infinity;
  for (const p of poly) { const d = p[0] * gx + p[1] * gy; if (d < lo) lo = d; if (d > hi) hi = d; }
  for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (polyArea(clipHalf(poly, gx, gy, m)) > A) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
// Smallest tilt at which the surface reaches the pouring lip.
function tiltFor(poly, Q, A, dir) {
  let lo = 0, hi = 2.05;
  for (let k = 0; k < 16; k++) {
    const m = (lo + hi) / 2, th = dir * m;
    const s = levelFor(poly, th, A);
    if (Q[0] * Math.sin(th) + Q[1] * Math.cos(th) >= s) hi = m; else lo = m;
  }
  return dir * hi;
}
function halfPlane(ctx, gx, gy, s, R) {
  const cx = gx * s, cy = gy * s, tx = -gy * R, ty = gx * R;
  ctx.beginPath();
  ctx.moveTo(cx + tx, cy + ty); ctx.lineTo(cx - tx, cy - ty);
  ctx.lineTo(cx - tx + gx * R, cy - ty + gy * R); ctx.lineTo(cx + tx + gx * R, cy + ty + gy * R);
  ctx.closePath();
}
function roundRect(p, x, y, w, h, r) {
  p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r); p.lineTo(x + w, y + h - r);
  p.quadraticCurveTo(x + w, y + h, x + w - r, y + h); p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); p.closePath();
}

// Small static bottles for decoration (home screen).
export function miniBottles(host, layouts, prefs) {
  const r = new Renderer(host, prefs);
  r.W = 44; r.U = 22; r.cols = layouts.length;
  host.innerHTML = '';
  const state = { b: layouts.map((l) => ({ cap: 4, l, hid: 0, lock: null, only: null, uses: null, io: null, open: true })), tot: Array(10).fill(4) };
  state.b.forEach((x, i) => {
    const el = document.createElement('div');
    el.className = 'bt';
    const g = geometry(prefs.bottle, r.W, 4 * r.U);
    el.innerHTML = `<div class="bt-in" style="width:${g.W}px;height:${g.H}px"><svg class="glass" viewBox="0 0 ${g.W} ${g.H}" width="${g.W}" height="${g.H}"><path class="bk" d="${g.d}"/></svg><div class="liq" style="left:${g.liq.left}px;width:${g.liq.width}px;bottom:${g.liq.bottom}px;height:${g.liq.height}px;border-radius:${g.liq.radius}">${x.l.map((c) => `<div class="un" style="background:${r.colour(c)}"></div>`).join('')}</div><svg class="glass" viewBox="0 0 ${g.W} ${g.H}" width="${g.W}" height="${g.H}" aria-hidden="true"><path class="o" d="${g.d}"/><rect class="lip" x="${g.lip.x}" y="${g.lip.y}" width="${g.lip.w}" height="${g.lip.h}" rx="${g.lip.r}"/><path class="ref" d="${g.ref}"/></svg><div class="cap"></div></div>`;
    if (x.l.length === 4 && x.l.every((c) => c === x.l[0])) el.classList.add('done');
    host.appendChild(el);
  });
}
