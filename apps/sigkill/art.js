/* apps/sigkill/art.js — every texture, sprite and glyph in SIGKILL is drawn here in code when the game first starts.
   No image files: walls are 64x64 procedural textures, monsters are 64x64 pixel sprites built from shapes. */
(() => {
const SK = (window.OS = window.OS || {}).SK = window.OS.SK || {};
const cl = v => v < 0 ? 0 : v > 255 ? 255 : v | 0;
const C = (r, g, b, a = 255) => ((a << 24) | (cl(b) << 16) | (cl(g) << 8) | cl(r)) >>> 0;
const mix = (c, k) => C(c[0] * k, c[1] * k, c[2] * k);
const sc = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const rgbOf = c => [c & 255, (c >>> 8) & 255, (c >>> 16) & 255];
const hash = (a, b) => { let h = (a * 73856093) ^ (b * 19349663) ^ 0x2c1b3c6d; h = Math.imul(h ^ (h >>> 13), 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296; };
let seed = 1;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function noiseGrid(n, s) { seed = s; const g = new Float32Array(n * n); for (let i = 0; i < n * n; i++) g[i] = rnd();
  const at = (i, j) => g[(((j % n) + n) % n) * n + (((i % n) + n) % n)];
  return (x, y) => { const fx = x / 64 * n, fy = y / 64 * n, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return (at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy; }; }
function fbm(s) { const a = noiseGrid(4, s), b = noiseGrid(8, s + 1), c = noiseGrid(16, s + 2), d = noiseGrid(32, s + 3); return (x, y) => a(x, y) * .4 + b(x, y) * .3 + c(x, y) * .2 + d(x, y) * .1; }
const mk = fn => { const d = new Uint32Array(4096); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const c = fn(x, y); d[y * 64 + x] = C(c[0], c[1], c[2]); } return d; };

/* ---- 3x5 pixel font ---- */
const GLYPHS = { A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111',
  0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110',
  '.': '000000000000010', ',': '000000000010100', '!': '010010010000010', '?': '110001010000010', ':': '000010000010000', '-': '000000111000000', '/': '001001010100100', '%': '101001010100101', "'": '010010000000000', '(': '001010010010001', ')': '100010010010100', '+': '000010111010000', '>': '100010001010100', '<': '001010100010001', '_': '000000000000111', '=': '000111000111000', '#': '101111101111101', ' ': '000000000000000' };

/* ---- tiny raster: sprites are Uint32 pixel buffers, 0 = transparent ---- */
class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  px(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); return this; }
  ell(cx, cy, rx, ry, col, shade = 0) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry, r2 = dx * dx + dy * dy; if (r2 > 1) continue;
      let k = 1; if (shade) k = 1 - shade + shade * (Math.sqrt(1 - r2) * .7 - dx * .3 - dy * .45 + .3);
      this.px(x, y, mix(col, k));
    } return this; }
  line(x0, y0, x1, y1, col, t = 1, shade = 0) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5) + 1;
    for (let i = 0; i <= n; i++) { const u = i / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u; if (t <= 1.2) this.px(x, y, mix(col, 1)); else this.ell(x, y, t / 2, t / 2, col, shade); } return this; }
  poly(pts, col) { let a = Infinity, b = -Infinity; for (const p of pts) { a = Math.min(a, p[1]); b = Math.max(b, p[1]); }
    for (let y = Math.floor(a); y <= Math.ceil(b); y++) { const yc = y + .5, xs = [];
      for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; if ((p[1] <= yc && q[1] > yc) || (q[1] <= yc && p[1] > yc)) xs.push(p[0] + (yc - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); }
      xs.sort((m, n) => m - n); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) this.px(x, y, typeof col === 'function' ? col(x, y) : col); }
    return this; }
  outline(c) { const { w, h, d } = this, o = d.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (o[y * w + x]) continue; if ((x > 0 && o[y * w + x - 1]) || (x < w - 1 && o[y * w + x + 1]) || (y > 0 && o[(y - 1) * w + x]) || (y < h - 1 && o[(y + 1) * w + x])) d[y * w + x] = c; }
    return this; }
  grain(amt, s) { seed = s; for (let i = 0; i < this.d.length; i++) { const c = this.d[i]; if (!c) continue; const k = 1 + (rnd() - .5) * amt; this.d[i] = C((c & 255) * k, ((c >>> 8) & 255) * k, ((c >>> 16) & 255) * k); } return this; }
  text(s, x, y, c) { for (const ch of String(s).toUpperCase()) { const g = GLYPHS[ch] || GLYPHS['?']; for (let i = 0; i < 15; i++) if (g[i] === '1') this.px(x + i % 3, y + (i / 3 | 0), c); x += 4; } return this; }
}
const OUT = C(12, 8, 8);
function tint(p, rgb, a) { const q = new Pix(p.w, p.h); for (let i = 0; i < p.d.length; i++) { const c = p.d[i]; if (c) q.d[i] = C((c & 255) * (1 - a) + rgb[0] * a, ((c >>> 8) & 255) * (1 - a) + rgb[1] * a, ((c >>> 16) & 255) * (1 - a) + rgb[2] * a); } return q; }
function crumple(p, f, pool, blood) { const q = new Pix(p.w, p.h), sw = 1 + (1 - f) * .4; if (pool) q.ell(p.w / 2, p.h - 2, pool, Math.max(1.5, pool * .2), blood, .3);
  for (let y = 0; y < p.h; y++) { const sy = Math.floor(p.h - (p.h - y) / f); if (sy < 0 || sy >= p.h) continue;
    for (let x = 0; x < p.w; x++) { const sx = Math.floor(p.w / 2 + (x - p.w / 2) / sw); if (sx < 0 || sx >= p.w) continue; const c = p.d[sy * p.w + sx]; if (c) q.d[y * p.w + x] = f < .3 ? mix(rgbOf(c), .65) : c; } }
  return q; }

SK.buildArt = () => {
  const tex = [], texId = {};
  const add = (n, d) => { texId[n] = tex.length; tex.push(d); };
  const nB = fbm(3), nT = fbm(21), nS = fbm(7), nS2 = noiseGrid(16, 9), nF = fbm(31), nV = noiseGrid(8, 33), nV2 = noiseGrid(16, 35);

  /* ---------------- walls ---------------- */
  add('brick', mk((x, y) => { const row = y >> 4, bx = (x + (row & 1) * 16) & 63, col = bx >> 5, my = y & 15, mx = bx & 31, n = nB(x, y);
    if (my < 2 || mx < 2) return sc([52, 44, 40], .75 + n * .5);
    let k = (.72 + hash(row, col) * .4) * (.75 + n * .55); if (my === 2 || mx === 2) k *= 1.18; if (my === 15 || mx === 31) k *= .72;
    return sc([128, 56, 40], k); }));
  add('stone', mk((x, y) => { const row = y >> 4, W = [32, 16, 32, 16][row & 3], off = [0, 8, 16, 4][row & 3], bx = (x + off) & 63, col = (bx / W) | 0, mx = bx % W, my = y & 15, n = nS(x, y);
    if (my < 1 || mx < 1) return [34, 32, 30];
    let k = (.7 + hash(row + 11, col) * .35) * (.7 + n * .6); if (my === 1 || mx === 1) k *= 1.2; if (my === 15 || mx === W - 1) k *= .7;
    if (Math.abs(nS2(x, y) - .5) < .02) k *= .55; return sc([112, 106, 98], k); }));
  add('tech', mk((x, y) => { const px = x & 31, py = y & 31, pid = (x >> 5) + (y >> 5) * 2, n = nT(x, y), v = hash(pid, 5); let k = .85 + n * .3, c = [80, 88, 100];
    if (px === 0 || py === 0) k *= 1.4; else if (px === 31 || py === 31) k *= .5; else if (px === 1 || py === 1) k *= 1.15;
    if ((px === 4 || px === 27) && (py === 4 || py === 27)) return [150, 155, 165];
    if ((px === 5 || px === 28) && (py === 5 || py === 28)) return [40, 44, 50];
    if (v < .35 && py >= 10 && py <= 21 && px >= 7 && px <= 24 && (py & 1)) k *= .45;
    if (v >= .35 && v < .6 && py >= 14 && py <= 16 && px >= 6 && px <= 25) return py === 15 ? [150, 245, 255] : [60, 170, 200];
    if (v >= .85 && px >= 10 && px <= 21 && py >= 10 && py <= 21) c = ((px + py) >> 2) & 1 ? [40, 36, 30] : [196, 150, 40];
    return sc(c, k); }));
  add('server', mk((x, y) => { const n = nT((x * 2) & 63, y), u = y >> 3, ly = y & 7;
    if (x < 3 || x > 60) return sc([70, 72, 80], x === 1 || x === 62 ? 1.3 : .9);
    if (ly === 0) return [12, 12, 14];
    let c = [40, 42, 48], k = .9 + n * .2; if (ly === 1) k *= 1.3;
    if (ly >= 3 && ly <= 4) for (let j = 0; j < 3; j++) { const lx = 6 + j * 4; if (x === lx || x === lx + 1) { const h = hash(u, j); return h < .45 ? [90, 255, 120] : h < .6 ? [255, 180, 50] : h < .7 ? [255, 70, 60] : [25, 30, 28]; } }
    if (x >= 36 && x <= 58 && ly >= 2 && ly <= 6 && (x & 1)) k *= .5;
    if (x >= 20 && x <= 30 && ly >= 2 && ly <= 5) c = [26, 28, 32];
    return sc(c, k); }));
  add('flesh', mk((x, y) => { const n = nF(x, y), v = Math.abs(nV(x, y) - .5), v2 = Math.abs(nV2(x, y) - .5);
    if (v < .025 || v2 < .018) return sc([70, 12, 20], .8 + n * .4);
    return sc(n > .68 ? [196, 96, 92] : [140, 44, 48], .55 + n * .75); }));
  add('pipes', mk((x, y) => { const k0 = Math.abs((x & 15) - 7.5) / 7.5, n = nB(x, y);
    if (k0 > .87) return sc([34, 30, 28], .8 + n * .4);
    const cyl = Math.cos(k0 * Math.PI / 2); let c = [150, 96, 56], k = .3 + cyl * .9; const band = (y + (x >> 4) * 9) & 31;
    if (band < 4) { c = [110, 112, 118]; k = .4 + cyl * .9; if (band === 0) k *= .6; }
    if (n > .64) c = [96, 120, 80];
    return sc(c, k * (.85 + n * .3)); }));
  const doorTex = acc => mk((x, y) => { const n = nT(x, y); let c = [112, 114, 122], k = .8 + n * .3;
    if (x < 3 || x > 60) { if (acc) return sc(acc, x === 1 || x === 62 ? 1.1 : .8); k *= x === 1 ? 1.3 : .6; }
    if (x === 12 || x === 51) k *= .6; if (x === 13 || x === 52) k *= 1.25;
    if (y >= 26 && y <= 35) { if (acc) { c = (y === 26 || y === 35) ? [30, 30, 30] : acc; k = .9 + n * .2; } else c = ((x + y) >> 2) & 1 ? [214, 172, 34] : [28, 28, 28]; }
    if (y >= 8 && y <= 19 && x >= 24 && x <= 39) { c = [18, 26, 34]; k = 1; if (x - 24 + (19 - y) < 6) c = [60, 80, 100]; if (y === 8 || x === 24) c = [50, 52, 56]; }
    if (acc && x >= 27 && x <= 36 && y >= 42 && y <= 51) { c = acc; k = (x === 27 || y === 42) ? 1.3 : 1; if (x >= 30 && x <= 33 && y >= 45 && y <= 48) c = [250, 250, 250]; }
    if (y > 60) k *= .6; return sc(c, k); });
  add('door', doorTex(null)); add('doorR', doorTex([210, 40, 40])); add('doorB', doorTex([50, 110, 230])); add('doorY', doorTex([230, 190, 40]));
  add('jamb', mk((x, y) => sc([88, 90, 98], (.7 + nT(x, y) * .3) * ((x & 15) === 0 ? .5 : (x & 15) === 1 ? 1.3 : 1))));
  const exitTex = on => { const d = mk((x, y) => { const base = rgbOf(tex[texId.tech][y * 64 + x]);
      if (x >= 16 && x <= 47 && y >= 14 && y <= 54) { if (x === 16 || y === 14) return [120, 124, 134]; if (x === 47 || y === 54) return [20, 20, 24]; let c = [36, 38, 44];
        if (Math.hypot(x - 31.5, y - 21.5) < 4) c = on ? [90, 255, 130] : [255, 60, 50];
        if (x >= 29 && x <= 34 && y >= 28 && y <= 48) c = [8, 8, 10];
        if (x >= 27 && x <= 36 && (on ? y >= 28 && y <= 33 : y >= 43 && y <= 48)) c = [205, 205, 215];
        return c; }
      return base; });
    const p = new Pix(64, 64); p.d = d; p.text('EXIT', 24, 5, on ? C(120, 255, 150) : C(255, 210, 80)); return p.d; };
  add('exit', exitTex(false)); add('exit_on', exitTex(true));
  // secret walls carry a faint crack so sharp eyes can spot them
  for (const n of ['brick', 'tech', 'stone', 'flesh', 'pipes', 'server']) { const d = tex[texId[n]].slice(); seed = 77; let x = 22;
    for (let y = 6; y < 58; y++) { x += Math.round((rnd() - .5) * 2.2); const i = y * 64 + (x & 63), c = rgbOf(d[i]); d[i] = C(c[0] * .55, c[1] * .55, c[2] * .55); }
    add(n + '_s', d); }

  /* ---------------- floors and ceilings ---------------- */
  add('tile', mk((x, y) => { const n = nB(x, y); if ((x & 15) === 0 || (y & 15) === 0) return sc([40, 40, 42], .9 + n * .2); return sc([92, 92, 96], (.75 + hash(x >> 4, y >> 4) * .2) * (.8 + n * .4)); }));
  add('grate', mk((x, y) => { const n = nT(x, y), bar = (x & 7) < 2 || (y & 7) < 2; if (!bar) return sc([16, 18, 22], .8 + n * .4); return sc([96, 98, 104], ((x & 7) === 0 || (y & 7) === 0 ? 1.25 : .9) * (.8 + n * .3)); }));
  add('stonef', mk((x, y) => { const n = nS(x, y); let k = .55 + n * .7; if (Math.abs(nS2(x, y) - .5) < .015) k *= .5; if ((x & 31) === 0 || (y & 31) === 0) k *= .7; return sc([84, 78, 70], k); }));
  add('fleshf', mk((x, y) => { const n = nF(x, y); if (Math.abs(nV(x, y) - .5) < .02) return [60, 10, 16]; return sc([104, 32, 38], .5 + n * .7); }));
  add('ceil', mk((x, y) => { const n = nT(x, y), px = x & 31, py = y & 31; let k = .8 + n * .25; if (px === 0 || py === 0) k *= .5; if (px === 1 || py === 1) k *= 1.2;
    if (x >= 26 && x < 38 && y >= 26 && y < 38) return (x === 26 || y === 26 || x === 37 || y === 37) ? [70, 70, 74] : [235, 228, 200];
    return sc([54, 56, 62], k); }));
  add('rock', mk((x, y) => sc([58, 46, 44], .45 + nS(x, y) * .7)));
  add('hud', mk((x, y) => { const n = nT(x, y); let k = .8 + n * .3; if ((y & 31) === 0) k *= 1.3; if ((x & 31) === 2 && (y & 31) === 3) return [120, 110, 100]; return sc([48, 40, 38], k); }));

  /* ---------------- monsters (64x64, feet on the bottom row) ---------------- */
  const P64 = () => new Pix(64, 64);
  function husk(f) { const p = P64(), skin = [150, 148, 124], coat = [78, 92, 70], dark = [44, 50, 40], st = f === 1 ? 1 : f === 0 ? -1 : 0;
    p.line(27, 46, 26 + st * 3, 61, dark, 5, .3).line(37, 46, 38 - st * 3, 61, dark, 5, .3);
    p.rect(22 + st * 3, 61, 7, 3, C(30, 28, 26)).rect(35 - st * 3, 61, 7, 3, C(30, 28, 26));
    p.poly([[20, 28], [44, 28], [47, 52], [17, 52]], (x, y) => mix(coat, .6 + .5 * (1 - Math.abs(x - 32) / 16) - (y - 28) * .006));
    p.ell(32, 32, 12, 9, coat, .5); p.rect(35, 33, 5, 3, C(190, 40, 30));
    p.ell(32, 20, 6.5, 7, skin, .6).rect(27, 19, 11, 2, C(255, 214, 60)).ell(32, 25, 4, 2, [90, 70, 60]);
    if (f === 2) { p.line(21, 30, 27, 38, coat, 5, .4).line(43, 30, 37, 38, coat, 5, .4).rect(27, 34, 10, 8, C(36, 36, 40)).ell(32, 36, 5, 5, [255, 200, 80]).ell(32, 36, 2.5, 2.5, [255, 255, 220]); }
    else { p.line(20, 30, 17 - st, 47, coat, 5, .4).ell(17 - st, 48, 3, 3, skin, .4).line(44, 30, 47 + st, 41, coat, 5, .4).rect(42 + st, 38, 12, 4, C(40, 40, 44)).rect(52 + st, 39, 3, 2, C(20, 20, 22)); }
    return p.outline(OUT).grain(.12, 7 + f); }
  function skitter(f) { const p = P64(), shell = [150, 56, 40], dk = [70, 24, 20], leg = [66, 32, 26], up = f === 2 ? -5 : 0;
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const ph = (i + (f === 1 ? 1 : 0)) & 1, bx = 32 + s * (6 + i * 3), by = 48 + up + i, kx = 32 + s * (15 + i * 4), ky = 37 + up + ph * 4 + i, fx = 32 + s * (18 + i * 3.5);
      p.line(bx, by, kx, ky, leg, 2).line(kx, ky, fx, 62, leg, 2); }
    p.ell(32, 47 + up, 17, 9, shell, .7);
    for (let i = -2; i <= 2; i++) p.line(32 + i * 6, 39 + up, 32 + i * 7, 54 + up, dk, 1);
    p.ell(32, 52 + up, 8, 5, [90, 34, 28], .5);
    for (const x of [27, 30, 33, 36]) p.rect(x, 50 + up + (x === 27 || x === 36 ? 1 : 0), 2, 2, C(150, 255, 100));
    const o = f === 2 ? 5 : 2; p.line(29, 56 + up, 29 - o, 60 + up, [230, 220, 190], 2).line(35, 56 + up, 35 + o, 60 + up, [230, 220, 190], 2);
    return p.outline(OUT).grain(.12, 17 + f); }
  function gazer(f) { const p = P64(), body = [124, 60, 156], glow = f === 2;
    for (let i = 0; i < 5; i++) { const bx = 22 + i * 5; let x = bx, y = 40; for (let j = 1; j < 10; j++) { const nx = bx + Math.sin(j * .7 + i + f * 1.6) * 3, ny = 40 + j * 2.2; p.line(x, y, nx, ny, [96, 44, 120], Math.max(1.3, 2.8 - j * .16)); x = nx; y = ny; } }
    p.ell(32, 28, 17, 16, body, .8);
    for (const [x, y, dx] of [[20, 15, -4], [32, 11, 0], [44, 15, 4]]) p.poly([[x - 3, y + 4], [x + 3, y + 4], [x + dx, y - 6]], C(220, 200, 170));
    p.ell(32, 28, 10, 8, glow ? [255, 240, 200] : [235, 230, 220], .3);
    p.ell(32, 28, glow ? 6 : 4.5, glow ? 6 : 4.5, glow ? [255, 200, 60] : [210, 40, 40], .3);
    p.rect(31, glow ? 25 : 26, 2, glow ? 6 : 4, C(10, 0, 0)).ell(29, 25, 1.5, 1.2, [255, 255, 255]);
    return p.outline(OUT).grain(.1, 27 + f); }
  function brute(f) { const p = P64(), skin = [150, 46, 40], dk = [96, 26, 24], horn = [222, 212, 180], st = f === 1 ? 1 : f === 0 ? -1 : 0, ember = [255, 150, 40];
    p.line(25, 48, 24 + st * 3, 59, dk, 8, .4).line(39, 48, 40 - st * 3, 59, dk, 8, .4);
    p.rect(19 + st * 3, 59, 10, 5, C(26, 20, 20)).rect(35 - st * 3, 59, 10, 5, C(26, 20, 20));
    p.ell(32, 38, 18, 15, skin, .7).ell(32, 48, 12, 4, dk, .3);
    p.ell(32, 36, 6, 6, [255, 130, 30], .2).ell(32, 36, 3, 3, [255, 240, 150]);
    p.line(32, 30, 28, 24, ember, 1).line(32, 42, 36, 47, ember, 1).line(26, 36, 20, 38, ember, 1);
    p.ell(32, 21, 7, 6, skin, .6).line(27, 18, 22, 10, horn, 3).line(22, 10, 21, 5, horn, 2).line(37, 18, 42, 10, horn, 3).line(42, 10, 43, 5, horn, 2);
    p.rect(28, 20, 3, 1, C(255, 230, 60)).rect(33, 20, 3, 1, C(255, 230, 60)).rect(29, 24, 6, 1, C(40, 10, 10));
    if (f === 2) { p.line(16, 30, 12, 14, skin, 7, .5).line(48, 30, 52, 14, skin, 7, .5).ell(12, 12, 5, 5, dk, .5).ell(52, 12, 5, 5, dk, .5).ell(32, 36, 8, 8, [255, 180, 60], .2).ell(32, 36, 4, 4, [255, 255, 200]); }
    else { p.line(15, 30, 10 - st, 48, skin, 7, .5).line(49, 30, 54 + st, 48, skin, 7, .5).ell(10 - st, 50, 5, 5, dk, .5).ell(54 + st, 50, 5, 5, dk, .5); }
    return p.outline(OUT).grain(.12, 37 + f); }
  function rootd(f) { const p = P64(), metal = [58, 58, 68], flesh = [130, 40, 52], sw = f === 0 ? -1 : f === 1 ? 1 : 0, glow = f === 2, cab = [30, 30, 34];
    p.line(14, 30, 4, 63, cab, 3).line(50, 30, 60, 63, cab, 3).line(20, 40, 12, 63, cab, 2).line(44, 40, 52, 63, cab, 2);
    p.poly([[10, 63], [54, 63], [48, 18], [16, 18]], x => mix(metal, .6 + .5 * (1 - Math.abs(x - 32) / 22)));
    p.ell(32 + sw, 36, 17, 18, flesh, .7);
    for (let i = 0; i < 5; i++) { const x = 18 + i * 7; p.poly([[x - 3, 21], [x + 3, 21], [x + sw, 6 + Math.abs(i - 2) * 3]], C(200, 190, 170)); }
    for (const [x, y, r] of [[24, 31, 4], [40, 31, 4], [32, 23, 3.5]]) p.ell(x + sw, y, r, r * .8, glow ? [255, 255, 180] : [255, 210, 60], .3).ell(x + sw, y, r * .4, r * .6, [160, 0, 0]);
    const mh = glow ? 8 : 4; p.ell(32 + sw, 46, 11, mh, [30, 0, 4]); if (glow) p.ell(32, 47, 6, 4, [255, 80, 40], .2);
    for (let i = 0; i < 6; i++) { const x = 23 + i * 3.6 + sw; p.poly([[x, 46 - mh], [x + 2.4, 46 - mh], [x + 1.2, 49 - mh]], C(240, 235, 220)); }
    p.rect(20, 56, 24, 3, C(20, 20, 24)); for (let i = 0; i < 6; i++) p.rect(21 + i * 4, 57, 2, 1, i % 2 ? C(255, 60, 40) : C(80, 255, 120));
    return p.outline(OUT).grain(.1, 47 + f); }
  const monster = (draw, blood) => { const w0 = draw(0), w1 = draw(1), atk = draw(2); return { walk: [w0, w1], atk, pain: tint(w0, [255, 235, 220], .5), die: [crumple(w0, .72, 8, blood), crumple(w0, .42, 14, blood), crumple(w0, .16, 20, blood)] }; };
  const spr = { z: monster(husk, [120, 12, 12]), k: monster(skitter, [70, 100, 30]), g: monster(gazer, [80, 24, 100]), u: monster(brute, [120, 12, 12]), V: monster(rootd, [60, 6, 10]) };

  /* ---------------- projectiles and puffs ---------------- */
  const orb = (a, b, r) => { const p = new Pix(16, 16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const t = Math.hypot(x + .5 - 8, y + .5 - 8) / r; if (t <= 1) p.d[y * 16 + x] = C(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); } return p; };
  spr.proj = { bolt: [orb([255, 255, 200], [255, 170, 30], 3.5), orb([255, 255, 220], [255, 140, 20], 4.5)], orb: [orb([255, 230, 255], [170, 60, 255], 5), orb([255, 240, 255], [140, 40, 230], 6)],
    fire: [orb([255, 255, 180], [255, 90, 20], 6), orb([255, 240, 140], [230, 60, 10], 7)], root: [orb([255, 230, 230], [230, 20, 40], 6), orb([255, 250, 240], [200, 10, 30], 7)],
    arc: [orb([235, 255, 255], [40, 180, 255], 4), orb([255, 255, 255], [60, 200, 255], 5)] };
  const spark = (col, f) => { const p = new Pix(16, 16); if (f === 0) { p.ell(8, 8, 2.5, 2.5, [255, 255, 230]); p.line(8, 2, 8, 14, col, 1).line(2, 8, 14, 8, col, 1).line(4, 4, 12, 12, col, 1).line(12, 4, 4, 12, col, 1); } else { for (const [x, y] of [[5, 6], [10, 5], [7, 10], [11, 11], [4, 11]]) p.rect(x, y, 2, 2, mix(col, .7)); } return p; };
  const blood = (col, f) => { const p = new Pix(16, 16); seed = 5 + f; for (let i = 0; i < 9; i++) p.ell(4 + rnd() * 8, 4 + rnd() * 8 + f * 3, 1.2 + rnd(), 1.2 + rnd(), sc(col, .7 + rnd() * .5)); return p; };
  const boom = f => { const p = new Pix(48, 48); seed = 50 + f;
    if (f === 0) { p.ell(24, 26, 16, 15, [255, 130, 30]).ell(24, 26, 9, 9, [255, 240, 170]); }
    else if (f === 1) { for (let i = 0; i < 7; i++) p.ell(10 + rnd() * 28, 12 + rnd() * 26, 7 + rnd() * 6, 7 + rnd() * 6, rnd() < .5 ? [255, 120, 30] : [255, 200, 70]); p.ell(24, 26, 6, 6, [255, 250, 210]); }
    else { for (let i = 0; i < 8; i++) p.ell(8 + rnd() * 32, 8 + rnd() * 30, 6 + rnd() * 6, 6 + rnd() * 6, rnd() < .5 ? [90, 40, 30] : [60, 56, 54]); }
    return p; };
  spr.puff = { spark: [spark([255, 200, 90], 0), spark([255, 200, 90], 1)], zap: [spark([110, 220, 255], 0), spark([110, 220, 255], 1)], blood: [blood([170, 20, 20], 0), blood([170, 20, 20], 1)],
    goo: [blood([150, 60, 200], 0), blood([150, 60, 200], 1)], boom: [boom(0), boom(1), boom(2)], spawn: [spark([255, 80, 60], 0), spark([255, 80, 60], 1)] };

  /* ---------------- items and props (32x32 unless noted) ---------------- */
  const it = draw => { const p = new Pix(32, 32); draw(p); return p.outline(OUT); };
  const card = col => it(p => { p.rect(8, 17, 16, 11, C(...col)).rect(8, 17, 16, 1, mix(col, 1.4)).rect(8, 20, 16, 2, C(240, 240, 240)).rect(10, 23, 4, 3, C(220, 190, 80)).rect(19, 18, 3, 1, C(20, 20, 20)); });
  const vest = (col, trim) => it(p => { p.poly([[7, 9], [12, 7], [16, 11], [20, 7], [25, 9], [27, 31], [5, 31]], x => mix(col, .6 + .5 * (1 - Math.abs(x - 16) / 12))); p.rect(15, 12, 2, 19, mix(col, .5)); p.rect(7, 20, 18, 2, C(...trim)); });
  spr.item = {
    h: it(p => { p.ell(16, 25, 7, 6.5, [60, 140, 255], .7).rect(13, 13, 6, 7, C(120, 180, 255)).rect(12, 10, 8, 3, C(150, 110, 70)).ell(13, 23, 1.8, 1.8, [220, 240, 255]); }),
    H: it(p => { p.rect(5, 17, 22, 14, C(230, 230, 226)).rect(5, 28, 22, 3, C(170, 170, 166)).rect(14, 19, 4, 10, C(40, 190, 80)).rect(11, 22, 10, 4, C(40, 190, 80)).rect(12, 14, 8, 3, C(70, 70, 74)); }),
    a: vest([60, 150, 70], [40, 90, 40]), A: vest([60, 110, 220], [230, 190, 60]),
    c: it(p => { p.rect(9, 21, 14, 10, C(90, 70, 40)).rect(9, 21, 14, 1, C(130, 100, 60)); for (let i = 0; i < 4; i++) p.rect(10 + i * 3.5, 13, 2, 8, C(220, 180, 70)).rect(10 + i * 3.5, 12, 2, 2, C(180, 120, 60)); }),
    s: it(p => { for (let i = 0; i < 4; i++) p.rect(6 + i * 5, 15, 4, 12, C(200, 40, 30)).rect(6 + i * 5, 15, 1, 12, C(240, 90, 70)).rect(6 + i * 5, 27, 4, 4, C(220, 180, 70)); }),
    e: it(p => { p.rect(9, 11, 14, 20, C(70, 74, 84)).rect(9, 15, 14, 2, C(80, 230, 255)).rect(9, 25, 14, 2, C(80, 230, 255)).rect(13, 8, 6, 3, C(160, 160, 170)).rect(12, 18, 8, 5, C(40, 160, 220)); }),
    r: card([210, 40, 40]), b: card([50, 110, 230]), y: card([230, 190, 40]),
    3: it(p => { p.rect(2, 19, 24, 3, C(70, 72, 80)).poly([[21, 19], [30, 19], [31, 27], [24, 25]], C(120, 74, 40)).rect(8, 22, 8, 3, C(120, 74, 40)).rect(18, 18, 7, 6, C(50, 52, 58)); }),
    4: it(p => { p.rect(6, 16, 18, 8, C(160, 140, 50)).rect(6, 16, 18, 1, C(210, 190, 90)).rect(1, 18, 6, 3, C(40, 40, 44)).ell(17, 26, 5, 5, [60, 62, 70], .5).rect(21, 22, 4, 8, C(40, 40, 44)); }),
    5: it(p => { p.poly([[2, 20], [24, 16], [30, 19], [30, 24], [4, 24]], x => mix([184, 190, 202], .7 + x / 60)); for (const x of [8, 12, 16]) p.rect(x, 15, 2, 11, C(80, 220, 255)); p.rect(22, 23, 4, 7, C(60, 64, 74)); })
  };
  const barrel = new Pix(32, 32); for (let y = 7; y < 32; y++) for (let x = 7; x < 25; x++) { const k = .45 + .75 * Math.cos(Math.abs(x - 15.5) / 9 * Math.PI / 2); let c = [220, 110, 30];
    if ((y >= 11 && y <= 13) || (y >= 25 && y <= 27)) c = ((x + y) >> 1) & 1 ? [30, 30, 30] : [230, 200, 40]; barrel.px(x, y, mix(c, k)); }
  barrel.poly([[16, 15], [20, 19], [16, 23], [12, 19]], C(240, 240, 230)).ell(16, 7, 9, 2.5, [60, 40, 20]).ell(16, 7, 5, 1.5, [120, 255, 80]).outline(OUT);
  const pillar = new Pix(32, 64); for (let y = 0; y < 64; y++) { const cap = y < 6 || y > 57, x0 = cap ? 5 : 9, x1 = cap ? 27 : 23;
    for (let x = x0; x < x1; x++) { const k = .4 + .8 * Math.cos(Math.abs(x - 15.5) / ((x1 - x0) / 2) * Math.PI / 2); let c = cap ? [60, 64, 74] : [92, 98, 112]; if (!cap && (x === 15 || x === 16) && (y % 8) < 5 && y > 10 && y < 54) c = [120, 240, 255]; pillar.px(x, y, mix(c, k)); } }
  pillar.outline(OUT);
  const lamp = new Pix(32, 64); lamp.rect(15, 16, 3, 44, C(60, 62, 70)).rect(10, 58, 13, 6, C(44, 46, 52)).ell(16, 10, 7, 7, [255, 240, 190], .2).line(9, 10, 23, 10, [50, 50, 50], 1).line(16, 3, 16, 17, [50, 50, 50], 1).outline(OUT);
  spr.decor = { o: barrel, i: pillar, l: lamp };

  /* ---------------- first-person weapons (160x100) ---------------- */
  const GLOVE = [64, 66, 52];
  const hand = (p, x, y, rx, ry) => p.ell(x, y, rx, ry, GLOVE, .6);
  const muzzle = (p, x, y, s, col = [255, 200, 80]) => { for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + .3; p.line(x, y, x + Math.cos(a) * 17 * s, y + Math.sin(a) * 15 * s, col, 2); } p.ell(x, y, 11 * s, 12 * s, col).ell(x, y + 1, 5 * s, 6 * s, [255, 252, 225]); return p; };
  const metal = (base, cx, span) => x => mix(base, .5 + .6 * (1 - Math.abs(x - cx) / span));
  function wPipe(f) { const p = new Pix(160, 100), [[x0, y0], [x1, y1]] = [[[124, 100], [100, 26]], [[148, 100], [140, 12]], [[112, 100], [34, 48]]][f];
    p.line(x0, y0, x1, y1, [124, 78, 50], 10, .6).ell(x1, y1, 6.5, 6.5, [96, 98, 104], .6);
    hand(p, x0 + (x1 - x0) * .2, y0 + (y1 - y0) * .2, 14, 12); return p.outline(OUT).grain(.15, 91 + f); }
  function wPistol(f) { const p = new Pix(160, 100), dy = f === 1 ? 5 : f === 2 ? 2 : 0;
    p.poly([[62, 76 + dy], [98, 76 + dy], [102, 100], [58, 100]], C(44, 44, 50));
    p.poly([[70, 40 + dy], [90, 40 + dy], [95, 80 + dy], [65, 80 + dy]], metal([70, 72, 82], 72, 26));
    p.rect(77, 36 + dy, 6, 5, C(34, 34, 38)).rect(71, 42 + dy, 18, 2, C(116, 118, 128));
    hand(p, 80, 92, 24, 13); hand(p, 62, 84, 7, 10); p.outline(OUT); if (f === 1) muzzle(p, 80, 28, 1); return p; }
  function wShotgun(f) { const p = new Pix(160, 100), k = f === 1 ? 6 : 0, pm = f === 2 ? 12 : 0;
    p.poly([[72, 14 + k], [88, 14 + k], [100, 84], [60, 84]], metal([66, 68, 78], 76, 26)).line(80, 17 + k, 80, 80, [126, 130, 140], 1).ell(80, 15 + k, 6, 2.5, [12, 12, 14]);
    p.poly([[64, 46 + k + pm], [96, 46 + k + pm], [99, 62 + k + pm], [61, 62 + k + pm]], (x, y) => mix([132, 80, 42], .6 + .5 * (1 - Math.abs(x - 74) / 22) - ((y & 3) === 0 ? .15 : 0)));
    hand(p, 64, 60 + k + pm, 11, 12); p.poly([[54, 82], [106, 82], [110, 100], [50, 100]], C(40, 40, 46)); hand(p, 96, 96, 20, 10);
    p.outline(OUT); if (f === 1) muzzle(p, 80, 8, 1.35); return p; }
  function wNailer(f) { const p = new Pix(160, 100), j = f ? 3 - f : 0;
    p.poly([[66, 34 + j], [94, 34 + j], [102, 92], [58, 92]], metal([170, 148, 56], 74, 26));
    for (let i = 0; i < 4; i++) p.poly([[61 + i * 10, 82], [66 + i * 10, 82], [69 + i * 10, 92], [64 + i * 10, 92]], C(30, 28, 24));
    p.rect(74, 26 + j, 12, 10, C(44, 44, 50)).ell(80, 26 + j, 4, 2, [10, 10, 10]).ell(106, 66 + j, 12, 17, [62, 64, 72], .7).ell(106, 66 + j, 5, 7, [36, 36, 40]).rect(70, 40 + j, 20, 3, C(60, 54, 30));
    hand(p, 80, 94, 24, 12); p.outline(OUT); if (f) muzzle(p, 80 + (f === 2 ? 2 : -2), 20 + j, .55); return p; }
  function wArc(f) { const p = new Pix(160, 100), hot = f === 1;
    p.poly([[70, 28], [90, 28], [100, 92], [60, 92]], metal([184, 190, 204], 74, 26)).rect(77, 22, 6, 8, C(60, 64, 74));
    for (let i = 0; i < 3; i++) { const y = 42 + i * 13, w = 13 + i * 3; p.ell(80, y, w, 3, hot ? [230, 255, 255] : [70, 210, 250], .2).ell(80, y, w - 4, 1.5, [30, 60, 80]); }
    p.line(80, 30, 80, 88, hot ? [255, 255, 255] : [120, 230, 255], 2); hand(p, 80, 94, 24, 12);
    p.outline(OUT); if (hot) muzzle(p, 80, 18, .85, [120, 220, 255]); return p; }
  const wpn = [[0, 1, 2].map(wPipe), [0, 1, 2].map(wPistol), [0, 1, 2].map(wShotgun), [0, 1, 2].map(wNailer), [0, 1].map(wArc)];

  return { tex, texId, spr, wpn, GLYPHS, C };
};
})();
