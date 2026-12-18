// SVG QR codes using qrcode-generator. One <path> for all dark modules keeps the SVG small.
import qrcode from 'qrcode-generator';

export function qrSvg(text: string, opts: { fg?: string; bg?: string; margin?: number } = {}): string {
  const qr = qrcode(0, 'M');
  qr.addData(unescape(encodeURIComponent(text)), 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const m = opts.margin ?? 4;
  const size = n + m * 2;
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) {
        // merge runs of dark modules on one row into a single rect
        let e = c;
        while (e + 1 < n && qr.isDark(r, e + 1)) e++;
        d += `M${c + m} ${r + m}h${e - c + 1}v1h-${e - c + 1}z`;
        c = e;
      }
    }
  }
  const fg = opts.fg ?? '#000';
  const bg = opts.bg ?? '#fff';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="QR"><rect width="${size}" height="${size}" fill="${bg}"/><path d="${d}" fill="${fg}"/></svg>`;
}

/** Only colours like #abc or #aabbcc, so query input cannot inject markup. */
export function safeColor(c: string | null, fallback: string): string {
  return c && /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(c) ? c : fallback;
}
