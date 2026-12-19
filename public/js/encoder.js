// Turns a video file, or a set of photos, into JPEG frames packed in segments, all inside the browser. Based on the lab's loadFile().
// Frames: about 1280px on the long edge, JPEG quality 0.72, 240 by default and 360 at most.
// Segment: [u32 header length][JSON {frames:[lengths]}][JPEG bytes...], about 3 to 4MB each.
(() => {
  'use strict';
  const MAX_EDGE = 1280, QUALITY = 0.72, SEGMENT_BYTES = 3.5 * 1024 * 1024, HARD_MAX = 360;

  const once = (el, ev, ms = 8000) => new Promise((res, rej) => {
    const t = setTimeout(() => { cleanup(); rej(new Error('timeout')); }, ms);
    const ok = () => { cleanup(); res(); };
    const bad = () => { cleanup(); rej(new Error('video error')); };
    const cleanup = () => { clearTimeout(t); el.removeEventListener(ev, ok); el.removeEventListener('error', bad); };
    el.addEventListener(ev, ok); el.addEventListener('error', bad);
  });

  function pack(frames) {
    const enc = new TextEncoder();
    const head = enc.encode(JSON.stringify({ frames: frames.map(f => f.size) }));
    const len = new Uint8Array(4);
    new DataView(len.buffer).setUint32(0, head.length, true);
    return new Blob([len, head, ...frames], { type: 'application/octet-stream' });
  }

  /**
   * @param {File} file
   * @param {{frames?: number, maxFrames?: number, onProgress?: (p:number, done:number, total:number, secsLeft:number)=>void, signal?: {cancelled:boolean}}} opts
   * @returns {Promise<{w:number,h:number,dur:number,count:number,segments:{blob:Blob,from:number,count:number}[]}>}
   */
  async function encodeVideo(file, opts = {}) {
    if (!file.type.startsWith('video/') && !/\.(mp4|mov|webm|m4v)$/i.test(file.name)) throw new Error('not_video');
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    const done = () => { URL.revokeObjectURL(url); v.removeAttribute('src'); v.load(); };
    try {
      await once(v, 'loadeddata', 30000);
      const full = v.duration;
      if (!isFinite(full) || full <= 0 || !v.videoWidth) throw new Error('bad_video');
      // Longer than allowed: keep the first part only.
      const dur = opts.maxSec > 0 ? Math.min(full, opts.maxSec) : full;
      const cap = Math.min(HARD_MAX, opts.maxFrames || HARD_MAX);
      const n = Math.max(2, Math.min(cap, opts.frames || 240));
      const s = Math.min(1, MAX_EDGE / Math.max(v.videoWidth, v.videoHeight));
      const w = Math.max(2, Math.round(v.videoWidth * s)), h = Math.max(2, Math.round(v.videoHeight * s));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const cx = c.getContext('2d');
      const t0 = performance.now(), end = Math.max(0, dur - 0.04);
      const segments = [];
      let batch = [], batchBytes = 0, from = 0;
      for (let i = 0; i < n; i++) {
        if (opts.signal?.cancelled) throw new Error('cancelled');
        v.currentTime = end * i / (n - 1);
        await once(v, 'seeked');
        cx.drawImage(v, 0, 0, w, h);
        const b = await new Promise(r => c.toBlob(r, 'image/jpeg', QUALITY));
        batch.push(b); batchBytes += b.size;
        if (batchBytes >= SEGMENT_BYTES) {
          segments.push({ blob: pack(batch), from, count: batch.length });
          from += batch.length; batch = []; batchBytes = 0;
        }
        const p = (i + 1) / n;
        opts.onProgress?.(p, i + 1, n, (performance.now() - t0) / p * (1 - p) / 1000);
      }
      if (batch.length) segments.push({ blob: pack(batch), from, count: batch.length });
      return { w, h, dur, count: n, segments, trimmed: dur < full - 0.5 ? full : 0 };
    } finally {
      done();
    }
  }

  /**
   * Turns photos into the same frame segments as a video: each photo drifts in slowly (a gentle zoom and pan)
   * and fades into the next, so the scroll player shows them like a film.
   * @param {File[]} files
   * @param {{frames?: number, maxFrames?: number, onProgress?: Function, signal?: {cancelled:boolean}}} opts
   */
  async function encodePhotos(files, opts = {}) {
    const imgs = [];
    for (const f of files) {
      if (opts.signal?.cancelled) throw new Error('cancelled');
      if (!f.type.startsWith('image/') && !/\.(jpe?g|png|webp|heic|heif|avif)$/i.test(f.name)) continue;
      try { imgs.push(await createImageBitmap(f, { imageOrientation: 'from-image' })); } catch { /* unreadable, skip it */ }
    }
    if (imgs.length < 1) throw new Error('no_photos');
    try {
      // One frame shape for all photos, from their typical proportion, kept between 9:16 and 16:9.
      const ratios = imgs.map(b => b.width / b.height).sort((a, b) => a - b);
      const r = Math.min(16 / 9, Math.max(9 / 16, ratios[Math.floor(ratios.length / 2)]));
      const w = Math.round(r >= 1 ? MAX_EDGE : MAX_EDGE * r), h = Math.round(r >= 1 ? MAX_EDGE / r : MAX_EDGE);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const cx = c.getContext('2d');
      cx.imageSmoothingQuality = 'high';
      const k = imgs.length;
      const cap = Math.min(HARD_MAX, opts.maxFrames || HARD_MAX);
      const n = Math.max(k * 12, Math.min(cap, opts.frames || 240));
      const per = n / k, fade = 0.32; // the last third of each photo's time crossfades into the next
      const draw = (b, t, i, alpha) => {
        // cover the frame, then a slow zoom (1 to 1.1) and a small drift that changes side every photo
        const z = 1 + 0.1 * t, s = Math.max(w / b.width, h / b.height) * z;
        const dw = b.width * s, dh = b.height * s, dir = i % 2 ? -1 : 1;
        const x = (w - dw) / 2 + dir * (dw - w) * 0.35 * (t - 0.5), y = (h - dh) / 2;
        cx.globalAlpha = alpha; cx.drawImage(b, x, y, dw, dh); cx.globalAlpha = 1;
      };
      const t0 = performance.now(), segments = [];
      let batch = [], batchBytes = 0, from = 0;
      for (let f = 0; f < n; f++) {
        if (opts.signal?.cancelled) throw new Error('cancelled');
        const pos = Math.min(k - 1e-6, f / (n - 1) * k), i = Math.floor(pos), t = pos - i;
        cx.fillStyle = '#000'; cx.fillRect(0, 0, w, h);
        draw(imgs[i], t, i, 1);
        if (i < k - 1 && t > 1 - fade) {
          const a = (t - (1 - fade)) / fade;
          draw(imgs[i + 1], 0, i + 1, a * a * (3 - 2 * a)); // the next photo waits at its starting framing
        }
        const b = await new Promise(res => c.toBlob(res, 'image/jpeg', QUALITY));
        batch.push(b); batchBytes += b.size;
        if (batchBytes >= SEGMENT_BYTES) {
          segments.push({ blob: pack(batch), from, count: batch.length });
          from += batch.length; batch = []; batchBytes = 0;
        }
        const p = (f + 1) / n;
        opts.onProgress?.(p, f + 1, n, (performance.now() - t0) / p * (1 - p) / 1000);
        if (f % 8 === 7) await new Promise(res => setTimeout(res)); // let the progress ring draw
      }
      if (batch.length) segments.push({ blob: pack(batch), from, count: batch.length });
      // A virtual length of 3 seconds a photo sets how far the page scrolls per photo.
      return { w, h, dur: k * 3, count: n, segments, photos: k };
    } finally {
      imgs.forEach(b => b.close?.());
    }
  }

  window.BXEncode = encodeVideo;
  window.BXEncodePhotos = encodePhotos;
})();
