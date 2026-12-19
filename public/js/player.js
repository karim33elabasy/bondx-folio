// Scroll-video player. Ported from lab/index-ar.html, now reading packed segments:
// segment = [u32 header length][JSON {frames:[lengths]}][JPEG bytes...]
// manifest = {w, h, dur, count, segments:[{url, from, count}]}
(() => {
  'use strict';
  const isPhone = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 820;
  const CACHE_MAX = isPhone ? 24 : 40;   // decoded frames kept ready
  const AHEAD = isPhone ? 6 : 10;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  async function parseSegment(buf) {
    const dv = new DataView(buf);
    const hl = dv.getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
    const out = [];
    let off = 4 + hl;
    for (const len of head.frames) { out.push(new Blob([new Uint8Array(buf, off, len)], { type: 'image/jpeg' })); off += len; }
    return out;
  }

  class Player {
    constructor({ canvas, sticky, scrub, caps, prog, hint }) {
      Object.assign(this, { canvas, sticky, scrub, capsBox: caps, prog, hint });
      this.ctx = canvas.getContext('2d');
      this.blurC = document.createElement('canvas'); this.blurC.width = 48; this.blurC.height = 27;
      this.blurX = this.blurC.getContext('2d');
      this.fit = 'auto'; this.smoothSetting = 6; this.speed = 30;
      this.video = null; this.N = 0; this.frames = []; this.segState = [];
      this.cache = new Map(); this.pending = new Set();
      this.cur = 0; this.shown = -1; this.lastBmp = null; this.lastT = 0; this.dirty = true;
      this.lastP = -1; this.dir = 1; this.caps = []; this.gen = 0; this.loading = 0;
      this.resolve = u => u;
      const ro = new ResizeObserver(() => this.size()); ro.observe(sticky); ro.observe(canvas);
      addEventListener('orientationchange', () => setTimeout(() => this.size(), 250));
      this.size();
      requestAnimationFrame(t => { this.lastT = t; this.loop(t); });
    }

    size() {
      const dpr = Math.min(2, devicePixelRatio || 1);
      // The canvas may be smaller than the stage (a framed layout), so size it by its own box.
      const bw = this.canvas.clientWidth || this.sticky.clientWidth, bh = this.canvas.clientHeight || this.sticky.clientHeight;
      const W = Math.max(1, Math.round(bw * dpr)), H = Math.max(1, Math.round(bh * dpr));
      if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
      this.dirty = true;
    }

    setOptions({ fit, smooth: sm, speed }) {
      if (fit) this.fit = fit;
      if (sm) this.smoothSetting = +sm;
      if (speed) this.speed = +speed;
      this.applyLength(); this.dirty = true;
    }

    setCaptions(list) {
      this.capsBox.innerHTML = '';
      this.caps = (list || []).map(s => String(s).trim()).filter(Boolean).map(text => {
        const d = document.createElement('div'); d.className = 'cap'; d.textContent = text; this.capsBox.appendChild(d); return d;
      });
      this.dirty = true;
    }

    /** manifest or null for the gradient fallback. resolve maps a segment url to a fetchable url. */
    setVideo(manifest, resolve) {
      const key = manifest ? JSON.stringify(manifest.segments.map(s => s.url)) : '';
      if (resolve) this.resolve = resolve;
      if (key === this.videoKey) return;
      this.videoKey = key;
      this.gen++;
      this.cache.forEach(b => b.close && b.close()); this.cache.clear(); this.pending.clear();
      this.video = manifest; this.N = manifest ? manifest.count : 0;
      this.frames = new Array(this.N); this.segState = manifest ? manifest.segments.map(() => 0) : [];
      this.cur = 0; this.shown = -1; this.lastBmp = null; this.dirty = true;
      this.applyLength();
    }

    applyLength() {
      const dur = this.video ? this.video.dur : 0;
      const vh = dur ? Math.round(Math.min(2400, Math.max(300, dur * this.speed))) : 400;
      this.scrub.style.height = CSS.supports('height', '1svh') ? `calc(${vh} * 1svh)` : vh + 'vh';
      this.dirty = true;
    }

    segFor(i) {
      const s = this.video.segments;
      for (let k = 0; k < s.length; k++) if (i >= s[k].from && i < s[k].from + s[k].count) return k;
      return -1;
    }

    loadSeg(k) {
      if (k < 0 || k >= this.segState.length || this.segState[k] !== 0 || this.loading >= 2) return;
      this.segState[k] = 1; this.loading++;
      const gen = this.gen, seg = this.video.segments[k];
      fetch(this.resolve(seg.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(parseSegment).then(list => {
        if (gen !== this.gen) return;
        list.forEach((b, j) => { this.frames[seg.from + j] = b; });
        this.segState[k] = 2; this.dirty = true;
      }).catch(() => { if (gen === this.gen) this.segState[k] = 0; })
        .finally(() => { if (gen === this.gen) this.loading--; });
    }

    request(i) {
      if (i < 0 || i >= this.N || this.cache.has(i) || this.pending.has(i)) return;
      const blob = this.frames[i];
      if (!blob) { this.loadSeg(this.segFor(i)); return; }
      this.pending.add(i);
      const gen = this.gen;
      createImageBitmap(blob).then(b => {
        this.pending.delete(i);
        if (gen !== this.gen) { b.close(); return; }
        this.cache.set(i, b); this.dirty = true; this.evict();
      }).catch(() => this.pending.delete(i));
    }

    evict() {
      if (this.cache.size <= CACHE_MAX) return;
      const ks = [...this.cache.keys()].sort((a, b) => Math.abs(b - this.cur) - Math.abs(a - this.cur));
      for (const k of ks) {
        if (this.cache.size <= CACHE_MAX) break;
        const b = this.cache.get(k); if (b === this.lastBmp) continue;
        b.close(); this.cache.delete(k);
      }
    }

    progress() {
      const r = this.scrub.getBoundingClientRect();
      const span = this.scrub.offsetHeight - this.sticky.clientHeight;
      if (span <= 0) return 0;
      const q = clamp(-r.top / span, 0, 1);
      return q > 0.995 ? 1 : q < 0.005 ? 0 : q;
    }

    loop(now) {
      requestAnimationFrame(t => this.loop(t));
      const dt = Math.min(64, now - this.lastT); this.lastT = now;
      const p = this.progress();
      if (p !== this.lastP) { this.dir = p >= this.lastP ? 1 : -1; this.lastP = p; this.dirty = true; }
      const changedP = this.dirty;

      if (this.N) {
        const target = p * (this.N - 1);
        const smF = 0.55 * Math.pow(0.72, this.smoothSetting - 1);
        const k = 1 - Math.pow(1 - smF, dt / 16.67);
        this.cur += (target - this.cur) * k;
        if (Math.abs(target - this.cur) < 0.02) this.cur = target;
        const idx = clamp(Math.round(this.cur), 0, this.N - 1);
        // Keep the next segments coming in the scroll direction.
        const sk = this.segFor(idx);
        this.loadSeg(sk); this.loadSeg(sk + this.dir); this.loadSeg(sk + 2 * this.dir);
        this.request(idx);
        for (let d = 1; d <= AHEAD; d++) this.request(idx + d * this.dir);
        for (let d = 1; d <= 3; d++) this.request(idx - d * this.dir);
        const changed = this.dirty || idx !== this.shown;
        const bmp = this.cache.get(idx);
        if (bmp && changed) { this.draw(bmp); this.shown = idx; this.lastBmp = bmp; }
        else if (!bmp && this.dirty && this.lastBmp) this.draw(this.lastBmp);
        else if (!bmp && !this.lastBmp) this.drawGradient(p, now);
        // When every segment is in, fetch none; otherwise warm the rest in order while idle.
        if (this.loading === 0) { const next = this.segState.indexOf(0); if (next >= 0) this.loadSeg(next); }
      } else {
        this.drawGradient(p, now);
      }

      if (changedP) {
        this.prog.style.transform = `scaleX(${p})`;
        this.hint.style.opacity = p > 0.02 ? 0 : 1;
        const n = this.caps.length;
        this.caps.forEach((el, i) => {
          const a = i / n, b = (i + 1) / n, f = (b - a) * 0.22;
          const o = smooth(a, a + f, p) * (1 - smooth(b - f, b, p));
          const first = i === 0 && p < a + f ? 1 : o;
          const last = i === n - 1 && p > b - f ? 1 : first;
          el.style.opacity = last;
          el.style.transform = `translate(-50%, calc(-50% + ${(1 - last) * 24}px))`;
        });
      }
      this.dirty = false;
    }

    fitMode(W, H, bw, bh) {
      if (this.fit !== 'auto') return this.fit;
      const r = (W / H) / (bw / bh);
      return r > 0.72 && r < 1.4 ? 'fill' : 'whole';
    }

    draw(bmp) {
      const { ctx, canvas } = this;
      const W = canvas.width, H = canvas.height, bw = bmp.width, bh = bmp.height;
      if (this.fitMode(W, H, bw, bh) === 'fill') {
        const s = Math.max(W / bw, H / bh), w = bw * s, h = bh * s;
        ctx.drawImage(bmp, (W - w) / 2, (H - h) / 2, w, h);
        return;
      }
      this.blurX.drawImage(bmp, 0, 0, this.blurC.width, this.blurC.height);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      const sc = Math.max(W / bw, H / bh) * 1.1, cw = bw * sc, ch = bh * sc;
      ctx.drawImage(this.blurC, (W - cw) / 2, (H - ch) / 2, cw, ch);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, W, H);
      const s = Math.min(W / bw, H / bh), w = bw * s, h = bh * s;
      ctx.drawImage(bmp, (W - w) / 2, (H - h) / 2, w, h);
    }

    /** Animated gradient used until a video exists. Moves with time and with the scroll. */
    drawGradient(p, t) {
      const { ctx, canvas } = this;
      const W = canvas.width, H = canvas.height;
      const cs = getComputedStyle(document.documentElement);
      const bg = cs.getPropertyValue('--bg').trim() || '#0B0E1A';
      const ac = cs.getPropertyValue('--accent').trim() || '#7C5CFF';
      const cy = cs.getPropertyValue('--cyan').trim() || '#22B8D6';
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      const s = t / 1000, R = Math.max(W, H);
      const blob = (x, y, r, c, a) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, hexA(c, a)); g.addColorStop(1, hexA(c, 0));
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      };
      blob(W * (0.3 + 0.2 * Math.sin(s * 0.4 + p * 4)), H * (0.35 + 0.25 * Math.cos(s * 0.3 + p * 3)), R * (0.55 + 0.1 * Math.sin(s * 0.5)), ac, 0.55);
      blob(W * (0.7 + 0.2 * Math.cos(s * 0.35 - p * 5)), H * (0.65 + 0.2 * Math.sin(s * 0.45 + p * 2)), R * 0.5, cy, 0.4);
      blob(W * (0.5 + 0.3 * Math.sin(s * 0.25 + p * 6)), H * (0.2 + 0.6 * p), R * 0.35, ac, 0.3);
    }
  }

  function hexA(hex, a) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return `rgba(124,92,255,${a})`;
    const n = parseInt(m[1], 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  window.BXPlayer = Player;
  window.BXParseSegment = parseSegment;
})();
