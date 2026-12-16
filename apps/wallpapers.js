/* apps/wallpapers.js — extra wallpapers, drawn as SVG in the browser (no image downloads).
   Each one is a tiny generator; the result is injected as a CSS class and added to OS.walls,
   so the Wallpapers app, the lock screen and OS.setWall() pick them up automatically.
   Pictures visitors upload are handled in os.js (applyWall) and stored by apps/userfs.js. */
(() => {
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const W = 1600, H = 1000, f = n => Math.round(n * 10) / 10;
const svg = body => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">${body}</svg>`)}")`;
const ridge = (r, y0, amp, step, jag) => { let d = `M0 ${H} L0 ${y0}`, y = y0; for (let x = 0; x <= W + step; x += step) { y = Math.max(y0 - amp, Math.min(y0 + amp * .4, y + (r() - .5) * jag)); d += ` L${x} ${f(y)}`; } return d + ` L${W} ${H}Z`; };

/* Prayer flags over the Himalaya */
const flags = () => {
  const r = rng(7), cols = ['#1e6fd9', '#f5f2ea', '#d8282f', '#1f9d55', '#f2c230'];
  const peak = (pts, fill) => `<path d="M${pts.map(p => p.join(' ')).join(' L')}Z" fill="${fill}"/>`;
  const far = [[0, 640], [180, 520], [330, 590], [520, 380], [640, 470], [760, 300], [900, 450], [1040, 360], [1190, 500], [1360, 410], [1600, 560], [1600, 1000], [0, 1000]];
  const snow = [[460, 455], [520, 380], [585, 440], [550, 430], [520, 450], [490, 440]], snow2 = [[700, 385], [760, 300], [830, 375], [790, 360], [760, 380], [730, 365]], snow3 = [[995, 405], [1040, 360], [1095, 420], [1060, 410], [1040, 425]];
  let s = `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b6fb6"/><stop offset=".55" stop-color="#9cc3e6"/><stop offset="1" stop-color="#f3d9b8"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/>`;
  s += `<circle cx="1290" cy="190" r="58" fill="#fff6dd" opacity=".9"/>` + peak(far, '#7e9cc4') + peak(snow, '#fff') + peak(snow2, '#fff') + peak(snow3, '#fff');
  s += `<path d="${ridge(r, 720, 60, 40, 46)}" fill="#4d6d94"/><path d="${ridge(r, 840, 50, 50, 40)}" fill="#2e4766"/>`;
  [[-40, 120, 1640, 260, 800, 470], [-40, 330, 1640, 170, 700, 560]].forEach(([x0, y0, x1, y1, cx, cy], k) => {
    const pt = t => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1];
    s += `<path d="M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}" stroke="#3a2a1e" stroke-width="2" fill="none" opacity=".7"/>`;
    for (let i = 1, n = 30; i < n; i++) { const [x, y] = pt(i / n), [x2, y2] = pt((i + .5) / n), a = Math.atan2(y2 - y, x2 - x) * 57.3, c = cols[(i + k * 2) % 5], sw = (r() - .5) * 8;
      s += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a + sw)})"><path d="M-21 0 L21 0 L${f(19 + sw)} 54 L${f(-23 + sw)} 52Z" fill="${c}" opacity=".93"/><path d="M-12 14 h22 M-12 24 h20 M-12 34 h22" stroke="${c === '#f5f2ea' ? '#bbb' : '#0002'}" stroke-width="2"/></g>`; }
  });
  return `background:#9cc3e6 ${svg(s)} center/cover no-repeat;`;
};

/* Topographic contour map around a peak */
const contours = () => {
  const r = rng(8848), peaks = [[980, 430, 1], [520, 640, .7], [1340, 760, .55], [260, 220, .45]];
  let s = `<rect width="${W}" height="${H}" fill="#0f1b1a"/>`;
  peaks.forEach(([px, py, k], pi) => {
    const ph = [r() * 6, r() * 6, r() * 6];
    for (let i = 1; i <= Math.round(22 * k); i++) {
      const R = i * 26, pts = [];
      for (let a = 0; a < 6.283; a += .09) { const rr = R * (1 + .16 * Math.sin(3 * a + ph[0]) + .09 * Math.sin(5 * a + ph[1] + i * .07) + .05 * Math.sin(9 * a + ph[2])); pts.push(`${f(px + Math.cos(a) * rr * 1.25)} ${f(py + Math.sin(a) * rr)}`); }
      s += `<path d="M${pts.join(' L')}Z" fill="none" stroke="${i % 5 ? '#2f8f83' : '#6fd3c1'}" stroke-width="${i % 5 ? 1.1 : 2}" opacity="${f(.85 - i * .025)}"/>`;
    }
    if (pi === 0) s += `<path d="M${px} ${py - 9} l8 14 h-16z" fill="#f5a25d"/><text x="${px + 14}" y="${py + 4}" font-family="monospace" font-size="16" fill="#9fe6d6">8848.86 m</text>`;
  });
  for (let x = 0; x <= W; x += 200) s += `<path d="M${x} 0V${H}" stroke="#ffffff" stroke-opacity=".05"/>`;
  for (let y = 0; y <= H; y += 200) s += `<path d="M0 ${y}H${W}" stroke="#ffffff" stroke-opacity=".05"/>`;
  s += `<text x="40" y="${H - 40}" font-family="monospace" font-size="15" fill="#4fb3a3" opacity=".8">27°59′17″N 86°55′31″E · contour 100 m</text>`;
  return `background:#0f1b1a ${svg(s)} center/cover no-repeat;`;
};

/* Hexagon cluster: a node pool with a few busy nodes */
const hexes = () => {
  const r = rng(42), S = 44, w = Math.sqrt(3) * S, hex = (cx, cy) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 180 * (60 * i - 30); return `${f(cx + S * .92 * Math.cos(a))} ${f(cy + S * .92 * Math.sin(a))}`; }).join(' L');
  let s = `<defs><radialGradient id="v" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#14233a"/><stop offset="1" stop-color="#090d14"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#v)"/>`;
  for (let row = -1, y = 0; y < H + S; row++, y = row * S * 1.5) for (let col = -1; col * w < W + w; col++) {
    const cx = col * w + (row % 2 ? w / 2 : 0), cy = y, q = r(), d = Math.hypot(cx - 1050, cy - 380);
    const hot = q < .05 + Math.max(0, .25 - d / 3000), fill = hot ? (q < .02 ? '#e2a7c9' : q < .045 ? '#57d98b' : '#3daee9') : 'none';
    s += `<path d="M${hex(cx, cy)}Z" fill="${fill}" fill-opacity="${hot ? f(.25 + r() * .45) : 0}" stroke="#3daee9" stroke-opacity="${f(.08 + Math.max(0, .3 - d / 2600))}" stroke-width="1.4"/>`;
  }
  return `background:#090d14 ${svg(s)} center/cover no-repeat;`;
};

/* Desert dunes at dusk */
const dunes = () => {
  const r = rng(3);
  const layer = (y, amp, c, n) => { let d = `M0 ${H} L0 ${y}`; const k = W / n; for (let i = 0; i < n; i++) { const x0 = i * k, h = amp * (.5 + r()); d += ` C${f(x0 + k * .35)} ${f(y - h)} ${f(x0 + k * .55)} ${f(y - h)} ${f(x0 + k)} ${f(y + (r() - .5) * amp * .5)}`; } return `<path d="${d} L${W} ${H}Z" fill="${c}"/>`; };
  let s = `<defs><linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1b4a"/><stop offset=".45" stop-color="#b6496a"/><stop offset=".7" stop-color="#f19a5b"/><stop offset="1" stop-color="#f7c98b"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#d)"/>`;
  for (let i = 0; i < 70; i++) s += `<circle cx="${f(r() * W)}" cy="${f(r() * 330)}" r="${f(.6 + r() * 1.4)}" fill="#fff" opacity="${f(.25 + r() * .6)}"/>`;
  s += `<circle cx="560" cy="600" r="120" fill="#ffd9a0" opacity=".95"/>`;
  s += layer(640, 90, '#c96a4f', 3) + layer(720, 80, '#a34a3d', 4) + layer(810, 70, '#7a3236', 3) + layer(900, 60, '#4e1f2e', 5);
  return `background:#b6496a ${svg(s)} center/cover no-repeat;`;
};

/* Circuit board traces */
const circuit = () => {
  const r = rng(1337), G = 40, cols = W / G, rows = H / G;
  let s = `<rect width="${W}" height="${H}" fill="#0b2a1f"/>`;
  for (let i = 0; i < 120; i++) {
    let x = Math.floor(r() * cols), y = Math.floor(r() * rows), d = `M${x * G} ${y * G}`, dir = Math.floor(r() * 4), len = 4 + Math.floor(r() * 14);
    for (let k = 0; k < len; k++) { if (r() < .3) dir = (dir + (r() < .5 ? 1 : 3)) % 4; const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][dir], diag = r() < .25 ? [dy, dx] : [0, 0]; x += dx + diag[0] * (dir < 2 ? 1 : -1); y += dy + diag[1]; d += ` L${x * G} ${y * G}`; }
    const hot = r() < .12, c = hot ? '#e8c468' : '#2f9e6e';
    s += `<path d="${d}" fill="none" stroke="${c}" stroke-width="${hot ? 3 : 2.2}" stroke-linejoin="round" opacity="${hot ? .9 : .6}"/><circle cx="${x * G}" cy="${y * G}" r="6" fill="#0b2a1f" stroke="${c}" stroke-width="3"/>`;
  }
  [[720, 380, 200, 150], [240, 640, 120, 90], [1240, 200, 150, 110]].forEach(([x, y, w, h]) => {
    s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#111" stroke="#3a3a3a" stroke-width="2"/>`;
    for (let k = 14; k < w - 6; k += 18) s += `<rect x="${x + k - 3}" y="${y - 10}" width="6" height="10" fill="#c9c9c9"/><rect x="${x + k - 3}" y="${y + h}" width="6" height="10" fill="#c9c9c9"/>`;
  });
  s += `<text x="740" y="465" font-family="monospace" font-size="22" fill="#7c7c7c">K8S-SoC</text>`;
  return `background:#0b2a1f ${svg(s)} center/cover no-repeat;`;
};

/* Aurora over a frozen lake, with a slow drift */
const aurora = () => {
  const r = rng(66);
  let s = `<defs><linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050a1a"/><stop offset=".6" stop-color="#0b1d33"/><stop offset="1" stop-color="#0d2b3a"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#n)"/>`;
  for (let i = 0; i < 160; i++) s += `<circle cx="${f(r() * W)}" cy="${f(r() * 620)}" r="${f(.5 + r() * 1.3)}" fill="#fff" opacity="${f(.2 + r() * .7)}"/>`;
  s += `<path d="${ridge(r, 690, 90, 32, 60)}" fill="#071019"/><rect y="760" width="${W}" height="240" fill="#0a1824"/><path d="${ridge(r, 770, 20, 60, 14)}" fill="#050b12"/>`;
  return `background:#050a1a ${svg(s)} center/cover no-repeat;`;
};
const auroraCSS = `.wp-aurora{overflow:hidden}.wp-aurora::before{content:"";position:absolute;inset:-10% -20% 35% -20%;background:radial-gradient(ellipse 40% 30% at 30% 60%,rgba(87,217,139,.55),transparent 70%),radial-gradient(ellipse 35% 25% at 55% 45%,rgba(63,201,201,.45),transparent 70%),radial-gradient(ellipse 30% 22% at 75% 55%,rgba(170,120,240,.35),transparent 70%);filter:blur(18px);transform:skewY(-6deg);animation:auroraDrift 26s ease-in-out infinite alternate;pointer-events:none}@keyframes auroraDrift{to{transform:skewY(-3deg) translateX(6%) scaleY(1.15)}}`;

/* Monsoon night over a Kathmandu valley skyline */
const monsoon = () => {
  const r = rng(977);
  let s = `<defs><linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1420"/><stop offset=".7" stop-color="#1c2d40"/><stop offset="1" stop-color="#2a3b4c"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#m)"/>`;
  s += `<ellipse cx="1150" cy="170" rx="380" ry="110" fill="#2a3a52" opacity=".7"/><ellipse cx="420" cy="120" rx="460" ry="120" fill="#253349" opacity=".7"/>`;
  s += `<path d="${ridge(r, 650, 70, 50, 40)}" fill="#18222f"/>`;
  // pagoda: stacked roofs
  const pag = (x, y, sc) => { let g = ''; [[0, 70], [-46, 56], [-86, 42], [-120, 28]].forEach(([dy, w], i) => { g += `<path d="M${x - w * sc} ${y + dy * sc} Q${x} ${y + (dy - 34) * sc} ${x + w * sc} ${y + dy * sc} L${x + w * .7 * sc} ${y + (dy + 10) * sc} L${x - w * .7 * sc} ${y + (dy + 10) * sc}Z" fill="#0a0f16"/><rect x="${x - w * .55 * sc}" y="${y + (dy + 10) * sc}" width="${w * 1.1 * sc}" height="${36 * sc}" fill="#0c1219"/>`; }); return g + `<path d="M${x} ${y - 160 * sc} v-40" stroke="#c9a13b" stroke-width="${4 * sc}"/><rect x="${x - 90 * sc}" y="${y + 80 * sc}" width="${180 * sc}" height="${40 * sc}" fill="#0a0f16"/>`; };
  let city = `<path d="M0 ${H} L0 800`; for (let x = 0; x <= W; x += 30 + r() * 40) city += ` L${f(x)} ${f(760 + r() * 60)} L${f(x + 30)} ${f(760 + r() * 60)}`; city += ` L${W} ${H}Z" fill="#0b1118"/>`;
  s += pag(1120, 640, 1.1) + pag(420, 700, .7) + city;
  for (let i = 0; i < 90; i++) s += `<rect x="${f(r() * W)}" y="${f(790 + r() * 160)}" width="5" height="7" fill="#f5c46b" opacity="${f(.4 + r() * .5)}"/>`;
  return `background:#0d1420 ${svg(s)} center/cover no-repeat;`;
};
const rainTile = (() => { const r = rng(5); let t = ''; for (let i = 0; i < 16; i++) { const x = 8 + r() * 104, y = r() * 200, l = 18 + r() * 22; t += `<path d="M${f(x)} ${f(y)} l${f(-l * .18)} ${f(l)}" stroke="#cfe2f5" stroke-opacity="${f(.15 + r() * .25)}" stroke-width="1.2" stroke-linecap="round"/>`; }
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="240">${t}</svg>`)}")`; })();
const monsoonCSS = `.wp-monsoon{overflow:hidden}.wp-monsoon::before{content:"";position:absolute;left:0;right:0;top:-240px;bottom:0;background:${rainTile};animation:rainFall .9s linear infinite;will-change:transform;pointer-events:none}@keyframes rainFall{to{transform:translate3d(0,240px,0)}}`;

const NEW = [['wp-flags', 'Prayer Flags', 'Himalayan morning', flags], ['wp-aurora', 'Aurora', 'northern lights', aurora], ['wp-monsoon', 'Monsoon', 'rain over the valley', monsoon],
  ['wp-topo', 'Contours', 'Everest topo map', contours], ['wp-hex', 'Node Pool', 'hex cluster', hexes], ['wp-dunes', 'Desert Dusk', 'dunes after sunset', dunes], ['wp-circuit', 'Circuit', 'printed board', circuit]];

let css = auroraCSS + monsoonCSS + `.wp-custom{background:#111 center/cover no-repeat}
  @media (prefers-reduced-motion: reduce){.wp-aurora::before,.wp-monsoon::before{animation:none}}`;
NEW.forEach(([cls, , , gen]) => { try { css += `.${cls}{${gen()}}`; } catch (e) { console.error('wallpaper', cls, e); } });
const st = document.createElement('style'); st.id = 'generated-wallpapers'; st.textContent = css; document.head.appendChild(st);
NEW.forEach(([cls, name, sub]) => { if (!OS.walls.some(w => w[0] === cls)) OS.walls.push([cls, name, sub]); });
})();
