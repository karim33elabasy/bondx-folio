// Turns a video file into JPEG frames packed in segments, all inside the browser. Based on the lab's loadFile().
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
      const dur = v.duration;
      if (!isFinite(dur) || dur <= 0 || !v.videoWidth) throw new Error('bad_video');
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
      return { w, h, dur, count: n, segments };
    } finally {
      done();
    }
  }

  window.BXEncode = encodeVideo;
})();
