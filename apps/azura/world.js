/* Port Azura — the city: a seeded island grid, collision, ground height, sky and day/night. */
(() => {
const Z = OS.AZ;
const NB = 8, CELL = 72, ROAD = 16, HALF = NB * CELL / 2, SW = 4; // blocks per side, cell size, road width
const EDGE = HALF + ROAD / 2, PROM = EDGE + 14;                   // road outer edge, end of promenade/seawall
const AIR = { x0: PROM - 2, x1: PROM + 96, z0: -250, z1: 250 };    // airfield peninsula, east side
const CURB = 0.15;
Z.CITY = { NB, CELL, ROAD, HALF, EDGE, PROM, AIR, CURB };

/* merged-geometry builder: lots of boxes -> one mesh per material */
class GB {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  quad(a, b, c, d, nx, ny, nz, uv, col) {
    const o = this.p.length / 3;
    for (const v of [a, b, c, d]) this.p.push(v[0], v[1], v[2]);
    for (let k = 0; k < 4; k++) { this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]); }
    this.u.push(...uv);
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  // sides use (horizontal metres / su, height / sv); top uses (x / tu, z / tu)
  box(x0, y0, z0, x1, y1, z1, o = {}) {
    const su = o.su || 1, sv = o.sv || 1, uo = o.uo || 0, vo = o.vo || 0, col = o.col || [1, 1, 1], tu = o.tu || su;
    const v = y => (y - (o.vBase ?? y0)) / sv + vo;
    if (o.sides !== false) {
      const W = x1 - x0, D = z1 - z0;
      if (o.n !== false) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, [uo, v(y0), uo + W / su, v(y0), uo + W / su, v(y1), uo, v(y1)], col);
      if (o.s !== false) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, [uo, v(y0), uo + W / su, v(y0), uo + W / su, v(y1), uo, v(y1)], col);
      if (o.w !== false) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, [uo, v(y0), uo + D / su, v(y0), uo + D / su, v(y1), uo, v(y1)], col);
      if (o.e !== false) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, [uo, v(y0), uo + D / su, v(y0), uo + D / su, v(y1), uo, v(y1)], col);
    }
    if (o.top !== false) (o.topGB || this).quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, [x0 / tu, z1 / tu, x1 / tu, z1 / tu, x1 / tu, z0 / tu, x0 / tu, z0 / tu], o.topCol || col);
  }
  // flat quad on the ground (y), axis aligned
  flat(x0, z0, x1, z1, y, col, tu = 1) { this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], 0, 1, 0, [x0 / tu, z1 / tu, x1 / tu, z1 / tu, x1 / tu, z0 / tu, x0 / tu, z0 / tu], col || [1, 1, 1]); }
  mesh(THREE, mat, shadow = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
    return m;
  }
}
Z.GB = GB;

Z.buildWorld = (G) => {
  const { THREE, scene, T, mob } = G;
  const r = Z.rng(20261216);
  const W = { boxes: [], ramps: [], lamps: [], nodes: [], poi: {}, specials: [], neon: [], dyn: [] };
  const rc = (i) => -HALF + i * CELL;             // road centre line i (0..NB)
  const bx0 = i => rc(i) + ROAD / 2, bx1 = i => rc(i + 1) - ROAD / 2; // block extents (curb)
  W.rc = rc; W.bx0 = bx0; W.bx1 = bx1;

  /* ---------- collision grid ---------- */
  const GC = 16, grid = new Map(); let stamp = 1;
  const key = (cx, cz) => cx * 4096 + cz;
  const addBox = (x0, z0, x1, z1, h, y0 = 0, tag) => {
    const b = { x0, z0, x1, z1, h, y0, tag, s: 0 }; W.boxes.push(b);
    for (let cx = Math.floor(x0 / GC); cx <= Math.floor(x1 / GC); cx++) for (let cz = Math.floor(z0 / GC); cz <= Math.floor(z1 / GC); cz++) {
      const k = key(cx, cz); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(b);
    }
    return b;
  };
  W.addBox = addBox;
  const near = (x0, z0, x1, z1, fn) => {
    stamp++;
    for (let cx = Math.floor(x0 / GC); cx <= Math.floor(x1 / GC); cx++) for (let cz = Math.floor(z0 / GC); cz <= Math.floor(z1 / GC); cz++) {
      const l = grid.get(key(cx, cz)); if (!l) continue;
      for (const b of l) { if (b.s === stamp || b.dead) continue; b.s = stamp; fn(b); }
    }
  };
  W.near = near;
  // push a circle out of boxes. y = feet height, ht = body height. returns the deepest contact normal or null
  W.collide = (p, rad, y = 0, ht = 1.8) => {
    let hit = null;
    near(p.x - rad, p.z - rad, p.x + rad, p.z + rad, b => {
      if (b.y0 > y + ht || b.h < y + .35) return;
      const cx = Z.clamp(p.x, b.x0, b.x1), cz = Z.clamp(p.z, b.z0, b.z1);
      let dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 > rad * rad) return;
      let nx, nz, pen;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = dx / d; nz = dz / d; pen = rad - d; }
      else { // centre inside the box: leave by the nearest face
        const l = p.x - b.x0, rr = b.x1 - p.x, t = p.z - b.z0, bb = b.z1 - p.z, m = Math.min(l, rr, t, bb);
        if (m === l) { nx = -1; nz = 0; } else if (m === rr) { nx = 1; nz = 0; } else if (m === t) { nx = 0; nz = -1; } else { nx = 0; nz = 1; }
        pen = m + rad;
      }
      p.x += nx * pen; p.z += nz * pen;
      if (!hit || pen > hit.pen) hit = { nx, nz, pen, b };
    });
    // the island edge / airfield edge
    const land = W.isLand(p.x, p.z);
    if (!land && !p.fly) {
      const q = W.clampLand(p.x, p.z); const nx = q.x - p.x, nz = q.z - p.z, d = Math.hypot(nx, nz) || 1;
      p.x = q.x; p.z = q.z; hit = { nx: nx / d, nz: nz / d, pen: d, edge: true };
    }
    return hit;
  };
  W.isLand = (x, z) => (Math.abs(x) < PROM - .5 && Math.abs(z) < PROM - .5) || (x > AIR.x0 && x < AIR.x1 - .5 && z > AIR.z0 + .5 && z < AIR.z1 - .5);
  W.clampLand = (x, z) => {
    const a = { x: Z.clamp(x, -PROM + .6, PROM - .6), z: Z.clamp(z, -PROM + .6, PROM - .6) };
    const b = { x: Z.clamp(x, AIR.x0, AIR.x1 - .6), z: Z.clamp(z, AIR.z0 + .6, AIR.z1 - .6) };
    return Z.dist2(x, z, a.x, a.z) < Z.dist2(x, z, b.x, b.z) ? a : b;
  };
  // ray vs the city boxes. returns hit distance or Infinity
  W.ray = (ox, oy, oz, dx, dy, dz, max) => {
    let best = max; stamp++;
    const step = 4, n = Math.ceil(max / step) + 1;
    const test = b => {
      if (b.s === stamp || b.dead) return; b.s = stamp;
      let t0 = 0, t1 = best;
      for (const [o, d, lo, hi] of [[ox, dx, b.x0, b.x1], [oy, dy, b.y0, b.h], [oz, dz, b.z0, b.z1]]) {
        if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return; continue; }
        let a = (lo - o) / d, c = (hi - o) / d; if (a > c) { const s = a; a = c; c = s; }
        if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return;
      }
      if (t0 < best) best = t0;
    };
    for (let k = 0; k < n; k++) {
      const t = Math.min(k * step, max), x = ox + dx * t, z = oz + dz * t;
      const cx = Math.floor(x / GC), cz = Math.floor(z / GC);
      for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const l = grid.get(key(cx + a, cz + c)); if (l) l.forEach(test); }
      if (best < t) break;
    }
    if (dy < 0) { const tg = (oy - 0.05) / -dy; if (tg < best) best = tg; }
    return best;
  };
  W.los = (ax, ay, az, bx, by, bz) => { const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz) || 1; return W.ray(ax, ay, az, dx / d, dy / d, dz / d, d) >= d - .3; };
  // ground height for walking/driving (curbs, ramps)
  W.blockAt = (x, z) => {
    const i = Math.floor((x + HALF) / CELL), j = Math.floor((z + HALF) / CELL);
    if (i < 0 || j < 0 || i >= NB || j >= NB) return null;
    const lx = x + HALF - i * CELL, lz = z + HALF - j * CELL;
    return (lx > ROAD / 2 && lx < CELL - ROAD / 2 && lz > ROAD / 2 && lz < CELL - ROAD / 2) ? { i, j } : null;
  };
  W.groundAt = (x, z) => {
    let g = 0;
    if (W.blockAt(x, z) || (Math.abs(x) > EDGE || Math.abs(z) > EDGE)) g = CURB;
    if (!W.isLand(x, z)) g = -1.2;
    for (const rp of W.ramps) {
      const dx = x - rp.x, dz = z - rp.z, u = dx * rp.dx + dz * rp.dz, v = dx * -rp.dz + dz * rp.dx;
      if (u > -rp.L / 2 && u < rp.L / 2 && Math.abs(v) < rp.W / 2) { const h = rp.H * (u + rp.L / 2) / rp.L; if (h > g) g = h; }
    }
    return g;
  };
  // roof height under a point (for aircraft and landing on buildings)
  W.solidAt = (x, z) => { let h = W.groundAt(x, z); near(x, z, x, z, b => { if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.h > h && b.y0 < 1) h = b.h; }); return h; };

  /* ---------- road graph ---------- */
  for (let i = 0; i <= NB; i++) for (let j = 0; j <= NB; j++) W.nodes.push({ i, j, x: rc(i), z: rc(j) });
  W.node = (i, j) => (i < 0 || j < 0 || i > NB || j > NB) ? null : W.nodes[i * (NB + 1) + j];
  W.nearestNode = (x, z) => W.node(Z.clamp(Math.round((x + HALF) / CELL), 0, NB), Z.clamp(Math.round((z + HALF) / CELL), 0, NB));
  W.neighbours = n => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => W.node(n.i + a, n.j + b)).filter(Boolean);
  W.path = (a, b) => { // BFS on the grid, returns list of nodes from a to b
    if (!a || !b) return [];
    const prev = new Map([[a, null]]), q = [a];
    while (q.length) { const n = q.shift(); if (n === b) break; for (const m of W.neighbours(n)) if (!prev.has(m)) { prev.set(m, n); q.push(m); } }
    const out = []; for (let n = b; n; n = prev.get(n)) out.unshift(n); return out;
  };

  /* ---------- materials ---------- */
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const M = W.mat = {
    road: std({ map: T.asphalt, roughness: .92, metalness: 0 }),
    walk: std({ map: T.sidewalk, roughness: .9 }),
    grass: std({ map: T.grass, roughness: 1 }),
    sand: std({ map: T.sand, roughness: 1 }),
    roof: std({ map: T.roof, roughness: .95, vertexColors: true }),
    concrete: std({ map: T.concrete, roughness: .9, vertexColors: true }),
    lines: std({ vertexColors: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    dark: std({ color: 0x2b2d31, roughness: .6, metalness: .5 }),
    lampHead: new THREE.MeshBasicMaterial({ color: 0xfff1cc }),
    shop: std({ map: T.shop, emissiveMap: T.shopEmi, emissive: 0xffffff, emissiveIntensity: 0, roughness: .5 }),
    stripes: std({ map: T.stripes, roughness: .7 }),
    runway: std({ map: T.runway, roughness: .9 }),
    trim: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    props: std({ vertexColors: true, roughness: .55, metalness: .2 }),
    neon: new THREE.MeshBasicMaterial({ map: T.signs, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  };
  M.facade = {};
  for (const s of ['glass', 'office', 'brick', 'stucco', 'deco']) M.facade[s] = std({ map: T.facade[s].col, emissiveMap: T.facade[s].emi, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, roughness: s === 'glass' ? .18 : .85, metalness: s === 'glass' ? .55 : 0, envMapIntensity: s === 'glass' ? 1.4 : .5 });
  W.nightMats = [...Object.values(M.facade), M.shop];

  const gb = { glass: new GB(), office: new GB(), brick: new GB(), stucco: new GB(), deco: new GB(), trim: new GB(), props: new GB(), roof: new GB(), walk: new GB(), grass: new GB(), concrete: new GB(), lines: new GB(), dark: new GB(), lamp: new GB(), shop: new GB(), neon: new GB(), stripes: new GB(), sand: new GB() };
  const FS = { su: 24, sv: 28 };

  /* ---------- ground: island, promenade, seawall, airfield ---------- */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(EDGE * 2, EDGE * 2), M.road);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  M.road.map.repeat.set(EDGE * 2 / 10, EDGE * 2 / 10); scene.add(ground);
  // promenade ring
  [[-PROM, -PROM, PROM, -EDGE], [-PROM, EDGE, PROM, PROM], [-PROM, -EDGE, -EDGE, EDGE], [EDGE, -EDGE, PROM, EDGE]].forEach(([a, b, c, d]) => gb.walk.box(a, 0, b, c, CURB, d, { su: 4, tu: 4, sides: false }));
  gb.concrete.box(-PROM, -3, -PROM, PROM, 0, PROM, { su: 6, sv: 3, top: false, col: [.85, .82, .78] });
  // a strip of beach under the south seawall
  gb.sand.box(-PROM + 30, -1.25, PROM, PROM - 30, -0.9, PROM + 26, { su: 6, tu: 6, col: [1, 1, 1], n: false });
  // airfield: concrete apron + runway
  gb.concrete.box(AIR.x0, -3, AIR.z0, AIR.x1, CURB - .01, AIR.z1, { su: 8, sv: 3, tu: 8, col: [.75, .75, .74] });
  const runway = new THREE.Mesh(new THREE.PlaneGeometry(26, AIR.z1 - AIR.z0 - 20), M.runway);
  runway.rotation.x = -Math.PI / 2; runway.position.set(AIR.x0 + 40, CURB + .01, 0); runway.receiveShadow = true;
  M.runway.map.repeat.set(1, 6); scene.add(runway);
  W.poi.runway = { x: AIR.x0 + 40, z: AIR.z1 - 30, h: Math.PI }; // plane spawns facing north (-z)
  // hangars + control tower
  const hangar = (x, z, w, d, h) => { gb.concrete.box(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, { su: 8, sv: 4, col: [.62, .66, .7], topGB: gb.roof, topCol: [.7, .72, .75] }); addBox(x - w / 2, z - d / 2, x + w / 2, z + d / 2, h); };
  hangar(AIR.x1 - 18, -120, 30, 44, 14); hangar(AIR.x1 - 18, -60, 30, 44, 14); hangar(AIR.x1 - 14, 60, 22, 22, 9);
  gb.concrete.box(AIR.x1 - 22, 0, 120, AIR.x1 - 14, 26, 128, { su: 8, sv: 4, col: [.85, .85, .85] }); addBox(AIR.x1 - 22, 120, AIR.x1 - 14, 128, 26);
  gb.glass.box(AIR.x1 - 25, 26, 117, AIR.x1 - 11, 31, 131, { ...FS, col: [.7, .9, 1], topGB: gb.roof });
  // helipads (one at the airfield, one on the police roof later)
  const pad = (x, z, y) => { gb.stripes.box(x - 6, y, z - 6, x + 6, y + .06, z + 6, { su: 12, tu: 12, sides: false }); };
  pad(AIR.x0 + 72, 10, CURB); W.poi.helipad = { x: AIR.x0 + 72, z: 10 };
  // military depot fence + tank spot
  W.poi.tank = { x: AIR.x0 + 74, z: 180, h: -Math.PI / 2 };
  for (const [a, b, c, d] of [[AIR.x0 + 58, 160, AIR.x1 - 2, 161], [AIR.x0 + 58, 205, AIR.x1 - 2, 206], [AIR.x1 - 3, 160, AIR.x1 - 2, 206]]) { gb.dark.box(a, 0, b, c, 2.4, d); addBox(a, b, c, d, 2.4); }
  gb.stripes.box(AIR.x0 + 60, CURB, 172, AIR.x0 + 88, CURB + .03, 188, { su: 6, tu: 6, sides: false });

  /* ---------- lane markings ---------- */
  const YEL = [.95, .76, .2], WHT = [.92, .92, .9];
  for (let i = 0; i <= NB; i++) for (let j = 0; j < NB; j++) {
    const a = bx0(j), b = bx1(j), x = rc(i);
    // north-south road i (x fixed), segment between blocks j
    gb.lines.flat(x - .3, a, x - .14, b, .02, YEL); gb.lines.flat(x + .14, a, x + .3, b, .02, YEL);
    gb.lines.flat(x - 6.9, a, x - 6.75, b, .02, WHT); gb.lines.flat(x + 6.75, a, x + 6.9, b, .02, WHT);
    // east-west road i (z fixed)
    gb.lines.flat(a, x - .3, b, x - .14, .02, YEL); gb.lines.flat(a, x + .14, b, x + .3, .02, YEL);
    gb.lines.flat(a, x - 6.9, b, x - 6.75, .02, WHT); gb.lines.flat(a, x + 6.75, b, x + 6.9, .02, WHT);
    // zebra crossings at both ends
    for (const zc of [a + 1.5, b - 1.5]) for (let s = -7; s < 7; s += 1.2) { gb.lines.flat(x + s, zc - 1.4, x + s + .6, zc + 1.4, .021, WHT); gb.lines.flat(zc - 1.4, x + s, zc + 1.4, x + s + .6, .021, WHT); }
  }

  /* ---------- blocks ---------- */
  const SPECIAL = {
    '3,3': 'plaza', '1,5': 'park', '6,1': 'park', '4,2': 'bank', '2,4': 'jewel', '5,6': 'police', '2,1': 'hospital', '0,6': 'hideout', '6,5': 'diner', '5,3': 'arcade'
  };
  const pastel = [[1, .72, .66], [.62, .88, 1], [1, .9, .58], [.64, 1, .82], [1, .66, .84], [.8, .72, 1], [.96, .96, .94], [.58, .96, .92]];
  const NEONC = [[1, .3, .66], [.2, .95, .85], [.7, .42, 1], [.3, .8, 1], [1, .62, .3]];
  const tint = () => { const k = .82 + r() * .18; return [k, k, k]; };
  const signTex = (text, bg, fg, font) => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 512, 128); g.fillStyle = fg; g.font = font || '900 64px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  // a sign plane on a building face (front = 'n','s','e','w')
  const signs = [];
  const sign = (tex, x, y, z, w, h, face, glow = .9) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .25, roughness: .6 }));
    m.position.set(x, y, z); m.rotation.y = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 }[face];
    scene.add(m); signs.push(m); W.nightMats.push(m.material); m.material.userData.glow = glow;
  };
  const bldg = (x0, z0, x1, z1, h, style, o = {}) => {
    const col = style === 'stucco' || style === 'deco' ? Z.pick(r, pastel) : tint();
    const uo = Math.floor(r() * 8) / 8, vo = Math.floor(r() * 8) / 8;
    const shopH = o.shop ? 4.4 : 0;
    if (shopH) gb.shop.box(x0 - .05, 0, z0 - .05, x1 + .05, shopH, z1 + .05, { su: 32, sv: shopH, top: false, uo: r() });
    gb[style].box(x0, shopH, z0, x1, h, z1, { ...FS, uo, vo, col, vBase: 0, topGB: gb.roof, topCol: [.9, .9, .9] });
    addBox(x0, z0, x1, z1, h);
    if (style === 'deco' && r() < .75) { // neon roof-line and a corner strip, the beachfront look
      const nc = Z.pick(r, NEONC), t = .12, y = h - .55;
      gb.trim.box(x0 - t, y, z0 - t, x1 + t, y + .22, z1 + t, { col: nc, top: false });
      if (h > 8) { const c = Z.pick(r, [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]); gb.trim.box(c[0] - .2, shopH + 1, c[1] - .2, c[0] + .2, h - 1, c[1] + .2, { col: Z.pick(r, NEONC), top: false }); }
    }
    // rooftop clutter
    if (h > 8 && !o.flat) for (let k = 0; k < 2 + r() * 3; k++) { const w = 1.5 + r() * 3, cx = Z.lerp(x0 + w, x1 - w, r()), cz = Z.lerp(z0 + w, z1 - w, r()); gb.concrete.box(cx - w / 2, h, cz - w / 2, cx + w / 2, h + 1 + r() * 2, cz + w / 2, { su: 4, sv: 4, col: [.7, .7, .72] }); }
    // a setback tier on tall towers
    if (h > 60 && r() < .7) { const s = 3 + r() * 3, h2 = h + 10 + r() * 30; gb[style].box(x0 + s, h, z0 + s, x1 - s, h2, z1 - s, { ...FS, uo, vo, col, vBase: 0, topGB: gb.roof, topCol: [.9, .9, .9] }); if (r() < .5) gb.dark.box((x0 + x1) / 2 - .3, h2, (z0 + z1) / 2 - .3, (x0 + x1) / 2 + .3, h2 + 12, (z0 + z1) / 2 + .3); }
    return { x0, z0, x1, z1, h };
  };
  // walk-in building: walls with a doorway on one side, a roof, and a floor
  const hollow = (x0, z0, x1, z1, h, door, style, doorW = 5) => {
    const t = .5, col = tint(), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const wall = (a, b, c, d) => { gb[style].box(a, 0, b, c, h, d, { ...FS, col, vBase: 0, top: true, topGB: gb.roof }); addBox(a, b, c, d, h); };
    if (door === 'n') { wall(x0, z0, cx - doorW / 2, z0 + t); wall(cx + doorW / 2, z0, x1, z0 + t); gb[style].box(cx - doorW / 2, 3.6, z0, cx + doorW / 2, h, z0 + t, { ...FS, col, vBase: 0, topGB: gb.roof }); addBox(cx - doorW / 2, z0, cx + doorW / 2, z0 + t, h, 3.6); }
    else wall(x0, z0, x1, z0 + t);
    wall(x0, z1 - t, x1, z1); wall(x0, z0, x0 + t, z1); wall(x1 - t, z0, x1, z1);
    gb.roof.box(x0, h, z0, x1, h + .4, z1, { su: 6, tu: 6, col: [.9, .9, .9] }); addBox(x0, z0, x1, z1, h + .4, h - .2);
    gb.concrete.box(x0 + t, CURB, z0 + t, x1 - t, CURB + .02, z1 - t, { su: 3, tu: 3, sides: false, col: [.95, .93, .9] });
    // ceiling lights inside so it is never pitch black
    const L = new THREE.PointLight(0xfff0d8, 30, Math.max(x1 - x0, z1 - z0) * 1.2, 1.6); L.position.set(cx, h - 1, cz); scene.add(L);
  };

  for (let i = 0; i < NB; i++) for (let j = 0; j < NB; j++) {
    const x0 = bx0(i), x1 = bx1(i), z0 = bx0(j), z1 = bx1(j), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const d = Math.max(Math.abs(i - 3.5), Math.abs(j - 3.5)), sp = SPECIAL[i + ',' + j];
    const ix0 = x0 + SW, ix1 = x1 - SW, iz0 = z0 + SW, iz1 = z1 - SW; // inside the sidewalk
    gb.walk.box(x0, 0, z0, x1, CURB, z1, { su: 4, sv: 1, tu: 4 });
    W.lamps.push(...[[x0 + .8, z0 + 12], [x1 - .8, z0 + 40], [x0 + 12, z1 - .8], [x0 + 40, z0 + .8], [x1 - 12, z1 - .8], [x0 + .8, z1 - 16], [x1 - .8, z0 + 14]].map(([x, z]) => ({ x, z, side: x <= x0 + 1 ? 'w' : x >= x1 - 1 ? 'e' : z <= z0 + 1 ? 'n' : 's' })));
    if (sp === 'park' || sp === 'plaza') {
      if (sp === 'park') {
        gb.grass.box(ix0, CURB, iz0, ix1, CURB + .05, iz1, { su: 6, tu: 6, sides: false });
        for (let k = 0; k < 16; k++) W.dyn.push({ tree: true, x: Z.lerp(ix0 + 3, ix1 - 3, r()), z: Z.lerp(iz0 + 3, iz1 - 3, r()), s: .8 + r() * .6 });
        // pond
        const pond = new THREE.Mesh(new THREE.CircleGeometry(7, 28), new THREE.MeshStandardMaterial({ color: 0x2f6f86, roughness: .1, metalness: .3 }));
        pond.rotation.x = -Math.PI / 2; pond.position.set(cx + 6, CURB + .07, cz - 6); scene.add(pond);
      } else {
        gb.concrete.box(ix0, CURB, iz0, ix1, CURB + .03, iz1, { su: 3, tu: 3, sides: false, col: [.95, .9, .85] });
        // fountain
        gb.concrete.box(cx - 6, 0, cz - 6, cx + 6, .8, cz + 6, { su: 3, sv: 1, col: [.92, .9, .87] }); addBox(cx - 6, cz - 6, cx + 6, cz + 6, .8);
        gb.concrete.box(cx - 1, .8, cz - 1, cx + 1, 3.2, cz + 1, { su: 2, sv: 2, col: [.92, .9, .87] }); addBox(cx - 1, cz - 1, cx + 1, cz + 1, 3.2);
        const wat = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), new THREE.MeshStandardMaterial({ color: 0x48a7c9, roughness: .05, metalness: .2 }));
        wat.rotation.x = -Math.PI / 2; wat.position.set(cx, .75, cz); scene.add(wat); W.fountain = { x: cx, z: cz };
        for (const [tx, tz] of [[ix0 + 4, iz0 + 4], [ix1 - 4, iz0 + 4], [ix0 + 4, iz1 - 4], [ix1 - 4, iz1 - 4], [cx, iz0 + 3], [cx, iz1 - 3]]) W.dyn.push({ tree: true, x: tx, z: tz, s: 1 });
        W.poi.spawn = { x: cx, z: cz + 12 };
      }
      continue;
    }
    if (sp === 'bank') {
      bldg(ix0, iz0 + 26, ix1, iz1, 34, 'office', { flat: true });
      hollow(ix0 + 4, iz0 + 2, ix1 - 4, iz0 + 26, 9, 'n', 'office', 6);
      // columns
      for (let k = 0; k < 6; k++) { const x = Z.lerp(ix0 + 6, ix1 - 6, k / 5); if (Math.abs(x - cx) < 3.5) continue; gb.concrete.box(x - .5, CURB, iz0 - .2, x + .5, 9, iz0 + .8, { su: 2, sv: 3, col: [.95, .93, .88] }); addBox(x - .5, iz0 - .2, x + .5, iz0 + .8, 9); }
      gb.concrete.box(ix0 + 3, 9, iz0 - .6, ix1 - 3, 10.4, iz0 + 2, { su: 4, sv: 2, col: [.95, .93, .88] });
      sign(T.bank, cx, 7.2, iz0 + 1.9 - 2.6, 14, 3.5, 'n', .8);
      W.poi.bank = { x: cx, z: iz0 - 2, vault: { x: cx, z: iz0 + 22 }, inside: { x0: ix0 + 4, z0: iz0 + 2, x1: ix1 - 4, z1: iz0 + 26 } };
      // vault door
      const vd = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, .5, 24), std({ color: 0xb8bcc4, metalness: .9, roughness: .3 })); vd.rotation.x = Math.PI / 2; vd.position.set(cx, 2.6, iz0 + 25.4); scene.add(vd); W.poi.bank.door = vd;
      // counters
      for (const x of [cx - 8, cx + 8]) { gb.concrete.box(x - 4, 0, iz0 + 12, x + 4, 1.2, iz0 + 13.2, { su: 2, sv: 1, col: [.55, .4, .3] }); addBox(x - 4, iz0 + 12, x + 4, iz0 + 13.2, 1.2); }
      continue;
    }
    if (sp === 'jewel') {
      bldg(ix0, iz0 + 22, ix1, iz1, 22, 'brick');
      hollow(ix0 + 6, iz0 + 1, ix1 - 6, iz0 + 22, 5.5, 'n', 'stucco', 4);
      sign(T.jewel, cx, 4.6, iz0 + .4, 12, 1.6, 'n', 1);
      const cases = [];
      for (let k = 0; k < 6; k++) { const x = cx + (k % 3 - 1) * 9, z = iz0 + 8 + Math.floor(k / 3) * 7; gb.concrete.box(x - 1.6, 0, z - .8, x + 1.6, 1, z + .8, { su: 2, sv: 1, col: [.3, .2, .35] }); cases.push({ x, z, box: addBox(x - 1.6, z - .8, x + 1.6, z + .8, 1.5) }); }
      W.poi.jewel = { x: cx, z: iz0 - 2, cases, inside: { x0: ix0 + 6, z0: iz0 + 1, x1: ix1 - 6, z1: iz0 + 22 } };
      continue;
    }
    if (sp === 'police') {
      const b = bldg(ix0 + 2, iz0 + 6, ix1 - 2, iz1 - 10, 18, 'office', { flat: true });
      pad((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 18);
      sign(signTex('AZURA POLICE', '#1d3b8f', '#ffffff'), cx, 6, b.z0 - .06, 16, 3, 'n');
      W.poi.police = { x: cx, z: iz0 + 2, roof: { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, y: 18 } };
      gb.lines.flat(ix0 + 2, iz1 - 9, ix1 - 2, iz1 - 1, CURB + .02, [.25, .25, .28]);
      W.poi.policeLot = { x: cx, z: iz1 - 5 };
      continue;
    }
    if (sp === 'hospital') {
      const b = bldg(ix0 + 2, iz0 + 4, ix1 - 2, iz1 - 2, 26, 'stucco', { flat: true });
      sign(signTex('✚ HOSPITAL', '#ffffff', '#d62839'), cx, 6, b.z1 + .06, 16, 3, 's');
      W.poi.hospital = { x: cx, z: z1 + 2 };
      continue;
    }
    if (sp === 'hideout') {
      bldg(ix0, iz0, ix1, iz0 + 20, 12, 'brick', { flat: true });
      hollow(ix0 + 4, iz1 - 20, ix1 - 14, iz1, 7, 'n', 'brick', 8);
      // the garage is entered from the south road through a gap: rebuild as open-front
      sign(signTex('GARAGE', '#222', '#ffb36b'), (ix0 + ix1 - 10) / 2, 8.2, iz1 - 20 - .3, 8, 1.6, 'n');
      W.poi.hideout = { x: (ix0 + ix1 - 10) / 2, z: iz1 - 12 };
      continue;
    }
    if (sp === 'arcade') {
      bldg(ix0, iz0 + 20, ix1, iz1, 30, 'office', { shop: true });
      bldg(ix0 + 4, iz0 + 2, ix1 - 4, iz0 + 18, 7, 'brick', { flat: true });
      W.neon.push({ x: cx, y: 5.2, z: iz0 + 2 - .06, face: 'n', k: 4, w: 12 });
      const door = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.2), new THREE.MeshStandardMaterial({ color: 0x110818, emissive: 0x7a2cff, emissiveIntensity: .6 }));
      door.position.set(cx, CURB + 1.6, iz0 + 2 - .05); door.rotation.y = Math.PI; scene.add(door); W.nightMats.push(door.material); door.material.userData.glow = 1;
      W.poi.arcade = { x: cx, z: iz0 - 1 };
      continue;
    }
    if (sp === 'diner') {
      bldg(ix0, iz0 + 18, ix1, iz1, 14, 'stucco');
      gb.stucco.box(ix0 + 8, 0, iz0 + 3, ix1 - 8, 5, iz0 + 16, { ...FS, col: [1, .75, .8], topGB: gb.roof }); addBox(ix0 + 8, iz0 + 3, ix1 - 8, iz0 + 16, 5);
      signs.push(0); W.neon.push({ x: cx, y: 6.4, z: iz0 + 3.2, face: 'n', k: 6, w: 10 });
      W.poi.diner = { x: cx, z: iz0 + 0.5 };
      continue;
    }
    // regular blocks
    const style = d < 1 ? 'glass' : d < 2 ? (r() < .45 ? 'glass' : r() < .6 ? 'office' : 'deco') : d < 3 ? (r() < .5 ? 'deco' : r() < .6 ? 'brick' : 'office') : (r() < .6 ? 'deco' : 'stucco');
    const n = d < 1 ? 2 : d < 2 ? 2 : d < 3 ? (r() < .5 ? 2 : 3) : 3;
    const lw = (ix1 - ix0) / n;
    for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) {
      if (d >= 3 && r() < .15) { W.dyn.push({ tree: true, x: ix0 + (a + .5) * lw, z: iz0 + (c + .5) * lw, s: 1 }); continue; } // empty lot -> tree
      const m = d < 2 ? .6 : 1.2 + r() * 1.5;
      const h = d < 1 ? 45 + r() * 80 : d < 2 ? 18 + r() * 40 : d < 3 ? 9 + r() * 18 : 5 + r() * 6;
      const bx = ix0 + a * lw, bz = iz0 + c * lw;
      bldg(bx + m, bz + m, bx + lw - m, bz + lw - m, h, style, { shop: d < 2 && (a === 0 || c === 0 || a === n - 1 || c === n - 1) });
    }
    if (d < 3 && r() < .55) { const face = Z.pick(r, ['n', 's']); W.neon.push({ x: cx + (r() - .5) * 20, y: 6 + r() * 3, z: face === 'n' ? iz0 + .5 - .9 : iz1 - .5 + .9, face, k: Math.floor(r() * 8), w: 7 }); }
  }
  // neon signs (one merged mesh)
  for (const s of W.neon) {
    const u0 = (s.k % 2) * .5, v1 = 1 - Math.floor(s.k / 2) * .25, v0 = v1 - .25, hw = s.w / 2, hh = s.w / 8;
    const z = s.z, y = s.y, x = s.x;
    if (s.face === 'n') gb.neon.quad([x + hw, y - hh, z], [x - hw, y - hh, z], [x - hw, y + hh, z], [x + hw, y + hh, z], 0, 0, -1, [u0, v0, u0 + .5, v0, u0 + .5, v1, u0, v1], [1, 1, 1]);
    else gb.neon.quad([x - hw, y - hh, z], [x + hw, y - hh, z], [x + hw, y + hh, z], [x - hw, y + hh, z], 0, 0, 1, [u0, v0, u0 + .5, v0, u0 + .5, v1, u0, v1], [1, 1, 1]);
  }

  /* ---------- street lamps ---------- */
  for (const L of W.lamps) {
    const ax = L.side === 'w' ? -1 : L.side === 'e' ? 1 : 0, az = L.side === 'n' ? -1 : L.side === 's' ? 1 : 0;
    gb.dark.box(L.x - .09, CURB, L.z - .09, L.x + .09, 6.4, L.z + .09);
    const ex = L.x + ax * 1.8, ez = L.z + az * 1.8;
    gb.dark.box(Math.min(L.x, ex) - .06, 6.3, Math.min(L.z, ez) - .06, Math.max(L.x, ex) + .06, 6.42, Math.max(L.z, ez) + .06);
    gb.lamp.box(ex - .3, 6.1, ez - .3, ex + .3, 6.3, ez + .3);
    L.hx = ex; L.hz = ez;
  }
  // street furniture next to the lamps: hydrants, bins, benches, paper boxes, bus shelters
  { const pr = Z.rng(4242);
    W.lamps.forEach((L, k) => {
      const ax = L.side === 'w' ? -1 : L.side === 'e' ? 1 : 0, az = L.side === 'n' ? -1 : L.side === 's' ? 1 : 0;
      const tx = az ? 1 : 0, tz = ax ? 1 : 0; // along the sidewalk
      const at = (d, off = 0) => [L.x + tx * d - ax * off, L.z + tz * d - az * off];
      const kind = Math.floor(pr() * 6), P = (x0, y0, z0, x1, y1, z1, col) => gb.props.box(x0, CURB + y0, z0, x1, CURB + y1, z1, { col });
      if (kind === 0) { const [x, z] = at(2.2); P(x - .14, 0, z - .14, x + .14, .62, z + .14, [.85, .12, .1]); P(x - .1, .62, z - .1, x + .1, .74, z + .1, [.85, .12, .1]); P(x - .22, .36, z - .05, x + .22, .46, z + .05, [.7, .7, .7]); }
      else if (kind === 1) { const [x, z] = at(-2.4); P(x - .28, 0, z - .28, x + .28, .9, z + .28, [.16, .32, .2]); P(x - .31, .9, z - .31, x + .31, .98, z + .31, [.1, .2, .12]); }
      else if (kind === 2) { const [x, z] = at(3, 1.3), lx = tz ? .25 : .9, lz = tz ? .9 : .25; P(x - lx, .42, z - lz, x + lx, .5, z + lz, [.55, .36, .2]); P(x - (tz ? .05 : lx), .5, z - (tz ? lz : .05), x + (tz ? .05 : lx), .9, z + (tz ? lz : .05), [.55, .36, .2]); P(x - lx * .9, 0, z - lz * .9, x + lx * .9, .42, z + lz * .9, [.2, .2, .22]); }
      else if (kind === 3) { const [x, z] = at(1.8); const c = [[.2, .4, .9], [.9, .75, .1], [.85, .2, .25]][k % 3]; P(x - .22, 0, z - .2, x + .22, 1.05, z + .2, c); P(x - .18, .7, z - .21, x + .18, .95, z + .21, [.9, .92, .95]); }
      else if (kind === 4 && k % 3 === 0) { // bus shelter
        const [x, z] = at(4, 1.5), lx = tz ? .7 : 1.8, lz = tz ? 1.8 : .7;
        P(x - lx, 2.5, z - lz, x + lx, 2.62, z + lz, [.9, .9, .92]);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P(x + sx * lx * .92 - .05, 0, z + sz * lz * .92 - .05, x + sx * lx * .92 + .05, 2.5, z + sz * lz * .92 + .05, [.3, .3, .32]);
        const bx = x + ax * lx * .8 * (tz ? 0 : 1), bz = z + az * lz * .8 * (tz ? 1 : 0);
        P(bx - (tz ? .04 : lx * .9), .3, bz - (tz ? lz * .9 : .04), bx + (tz ? .04 : lx * .9), 2.3, bz + (tz ? lz * .9 : .04), [.3, .75, .85]);
        P(x - lx * .7, .45, z - lz * .7, x + lx * .7, .52, z + lz * .7, [.3, .3, .32]);
      }
    });
  }
  // palms along the promenade
  for (let s = -PROM + 20; s < PROM - 10; s += 26) for (const [x, z] of [[s, -EDGE - 9], [s + 13, EDGE + 9], [-EDGE - 9, s + 6], [EDGE + 9, s + 19]]) if (!(x > EDGE && Math.abs(z) < 250)) W.dyn.push({ palm: true, x, z, s: .9 + r() * .4 });

  // ramps: on road centre lines (traffic lanes are ±3.5 m) plus a mega ramp at the airfield
  const rampSpots = [[2, 1, 'x'], [5, 3, 'z'], [1, 6, 'z'], [6, 7, 'x'], [7, 2, 'z'], [3, 6, 'x'], [0, 3, 'z'], [8, 5, 'z']];
  for (const [i, j, ax] of rampSpots) {
    const m = (bx0(j) + bx1(j)) / 2, s = r() < .5 ? 1 : -1;
    const x = ax === 'z' ? rc(i) : m, z = ax === 'z' ? m : rc(i);
    W.ramps.push({ x, z, dx: ax === 'x' ? s : 0, dz: ax === 'z' ? s : 0, L: 11, H: 2.3, W: 4.2 });
  }
  W.ramps.push({ x: AIR.x0 + 74, z: -200, dx: 0, dz: -1, L: 26, H: 7, W: 12, mega: true });
  W.ramps.push({ x: 0, z: -EDGE - 7, dx: 1, dz: 0, L: 12, H: 2.6, W: 6 });
  for (const rp of W.ramps) {
    const g = new THREE.BufferGeometry(), L = rp.L / 2, w = rp.W / 2, H = rp.H;
    const P = [[-w, 0, -L], [w, 0, -L], [w, H, L], [-w, H, L], [-w, 0, L], [w, 0, L]];
    const tri = (a, b, c, uv) => [a, b, c].map((k, n) => [...P[k], ...uv[n]]);
    const faces = [...tri(0, 3, 2, [[0, 0], [0, 4], [1, 4]]), ...tri(0, 2, 1, [[0, 0], [1, 4], [1, 0]]), ...tri(4, 5, 2, [[0, 0], [1, 0], [1, 1]]), ...tri(4, 2, 3, [[0, 0], [1, 1], [0, 1]]), ...tri(0, 4, 3, [[0, 0], [1, 0], [1, 1]]), ...tri(1, 2, 5, [[0, 0], [1, 1], [1, 0]])];
    g.setAttribute('position', new THREE.Float32BufferAttribute(faces.flatMap(f => f.slice(0, 3)), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(faces.flatMap(f => f.slice(3)), 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, M.stripes); m.position.set(rp.x, rp.mega ? CURB : 0, rp.z); m.rotation.y = Math.atan2(rp.dx, rp.dz); m.castShadow = m.receiveShadow = true; scene.add(m);
  }

  // build merged meshes
  W.meshes = [];
  const add = (b, mat, sh = true) => { if (!b.p.length) return; const m = b.mesh(THREE, mat, sh); scene.add(m); W.meshes.push(m); return m; };
  for (const s of ['glass', 'office', 'brick', 'stucco', 'deco']) add(gb[s], M.facade[s]);
  add(gb.trim, M.trim, false); add(gb.props, M.props);
  add(gb.roof, M.roof, false); add(gb.walk, M.walk, false); add(gb.grass, M.grass, false); add(gb.concrete, M.concrete); add(gb.sand, M.sand, false);
  add(gb.lines, M.lines, false); add(gb.dark, M.dark); add(gb.lamp, M.lampHead, false); add(gb.shop, M.shop); add(gb.stripes, M.stripes, false);
  const neon = add(gb.neon, M.neon, false); if (neon) neon.renderOrder = 4;

  /* ---------- trees & palms (instanced) ---------- */
  const trees = W.dyn.filter(d => d.tree), palms = W.dyn.filter(d => d.palm);
  const trunkG = new THREE.CylinderGeometry(.18, .28, 3, 6); trunkG.translate(0, 1.5, 0);
  const crownG = new THREE.IcosahedronGeometry(2.2, 1); crownG.translate(0, 4.4, 0);
  const trunkM = std({ color: 0x6b4a32, roughness: 1 }), crownM = std({ color: 0xffffff, roughness: .9, flatShading: true });
  const it = new THREE.InstancedMesh(trunkG, trunkM, trees.length + palms.length), ic = new THREE.InstancedMesh(crownG, crownM, trees.length);
  const palmTrunk = new THREE.CylinderGeometry(.16, .26, 7, 6); palmTrunk.translate(0, 3.5, 0);
  const leaf = new THREE.PlaneGeometry(.9, 4.4); leaf.translate(0, 2.2, 0); leaf.rotateX(-Math.PI / 2 + .45);
  const leaves = []; for (let k = 0; k < 7; k++) { const l = leaf.clone(); l.rotateY(k / 7 * Math.PI * 2); l.translate(0, 7, 0); leaves.push(l); }
  const palmCrownG = mergeGeoms(THREE, leaves);
  const ip = new THREE.InstancedMesh(palmCrownG, std({ color: 0x3d8b3a, roughness: .9, side: THREE.DoubleSide }), palms.length);
  const ipt = new THREE.InstancedMesh(palmTrunk, std({ color: 0x8a6a4a, roughness: 1 }), palms.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3(), col = new THREE.Color();
  trees.forEach((t, k) => {
    q.setFromEuler(new THREE.Euler(0, r() * 6, 0)); sc.set(t.s, t.s * (.9 + r() * .3), t.s); pv.set(t.x, CURB, t.z);
    m4.compose(pv, q, sc); it.setMatrixAt(k, m4); ic.setMatrixAt(k, m4);
    ic.setColorAt(k, col.setHSL(.26 + r() * .08, .45 + r() * .2, .26 + r() * .12));
    addBox(t.x - .35, t.z - .35, t.x + .35, t.z + .35, 4, 0, 'tree');
  });
  palms.forEach((t, k) => { q.setFromEuler(new THREE.Euler((r() - .5) * .12, r() * 6, (r() - .5) * .12)); sc.set(t.s, t.s, t.s); pv.set(t.x, CURB, t.z); m4.compose(pv, q, sc); ipt.setMatrixAt(k, m4); ip.setMatrixAt(k, m4); addBox(t.x - .3, t.z - .3, t.x + .3, t.z + .3, 7, 0, 'tree'); });
  it.count = trees.length;
  [it, ic, ip, ipt].forEach(m => { m.castShadow = true; m.receiveShadow = true; scene.add(m); W.meshes.push(m); });

  /* ---------- lamp glows + light pools ---------- */
  const gpos = new Float32Array(W.lamps.length * 3); W.lamps.forEach((L, k) => { gpos[k * 3] = L.hx; gpos[k * 3 + 1] = 6.0; gpos[k * 3 + 2] = L.hz; });
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(gpos, 3));
  W.lampGlow = new THREE.Points(gg, new THREE.PointsMaterial({ map: T.glow, size: 3.2, color: 0xffd9a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, sizeAttenuation: true }));
  scene.add(W.lampGlow);
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: T.glow, color: 0xffc070, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 }), W.lamps.length);
  W.lamps.forEach((L, k) => { m4.makeTranslation(L.hx, .2, L.hz); pool.setMatrixAt(k, m4); });
  pool.renderOrder = 1; scene.add(pool); W.lampPool = pool;

  /* ---------- water, distant hills, boats ---------- */
  const waterMat = std({ color: 0x1f5f7a, roughness: .08, metalness: .25, bumpMap: T.water, bumpScale: .6, envMapIntensity: 1.2 });
  T.water.repeat.set(120, 120);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = -1.2; water.receiveShadow = true; scene.add(water);
  W.water = water;
  const hillM = std({ color: 0x4d6a5a, roughness: 1, flatShading: true });
  for (let k = 0; k < 22; k++) {
    const a = k / 22 * Math.PI * 2 + r() * .2, d = 1500 + r() * 900, h = 120 + r() * 380;
    const m = new THREE.Mesh(new THREE.ConeGeometry(220 + r() * 300, h, 7), hillM); m.position.set(Math.cos(a) * d, h / 2 - 10, Math.sin(a) * d); m.rotation.y = r() * 3; scene.add(m);
  }
  W.boats = [];
  const hullM = std({ color: 0xf4f4f4, roughness: .4 }), cabM = std({ color: 0x2c3e50, roughness: .3, metalness: .4 });
  for (let k = 0; k < 9; k++) {
    const b = new THREE.Group(), L = 8 + r() * 10;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(L * .35, 1.4, L), hullM); hull.position.y = .3; b.add(hull);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(L * .25, 1.4, L * .35), cabM); cab.position.set(0, 1.6, -L * .1); b.add(cab);
    const a = r() * Math.PI * 2, d = PROM + 40 + r() * 260; b.position.set(Math.cos(a) * d, -1.2, Math.sin(a) * d);
    if (b.position.x > AIR.x0 - 10 && Math.abs(b.position.z) < AIR.z1 + 20) b.position.x += 160;
    b.rotation.y = r() * 6; hull.castShadow = true; scene.add(b); W.boats.push({ m: b, ph: r() * 6 });
  }

  /* ---------- minimap base image ---------- */
  const MS = 1.3, mx0 = -PROM - 30, mz0 = -PROM - 30, mw = (AIR.x1 + 30 - mx0) * MS, mh = (PROM * 2 + 60) * MS;
  const mc = document.createElement('canvas'); mc.width = mw; mc.height = mh; const g = mc.getContext('2d');
  const X = x => (x - mx0) * MS, Y = z => (z - mz0) * MS;
  g.fillStyle = '#1d4e68'; g.fillRect(0, 0, mw, mh);
  g.fillStyle = '#c9c1b0'; g.fillRect(X(-PROM), Y(-PROM), PROM * 2 * MS, PROM * 2 * MS); g.fillRect(X(AIR.x0), Y(AIR.z0), (AIR.x1 - AIR.x0) * MS, (AIR.z1 - AIR.z0) * MS);
  g.fillStyle = '#3a3c44'; g.fillRect(X(-EDGE), Y(-EDGE), EDGE * 2 * MS, EDGE * 2 * MS);
  g.fillRect(X(AIR.x0 + 27), Y(AIR.z0 + 10), 26 * MS, (AIR.z1 - AIR.z0 - 20) * MS);
  for (let i = 0; i < NB; i++) for (let j = 0; j < NB; j++) { const sp = SPECIAL[i + ',' + j]; g.fillStyle = sp === 'park' ? '#4f8a43' : sp === 'plaza' ? '#d8cbb3' : '#8d8a86'; g.fillRect(X(bx0(i)), Y(bx0(j)), (bx1(i) - bx0(i)) * MS, (bx1(j) - bx0(j)) * MS); }
  g.fillStyle = '#5e5d63'; for (const b of W.boxes) if (b.h > 3 && b.tag !== 'tree' && b.y0 < 1) g.fillRect(X(b.x0), Y(b.z0), (b.x1 - b.x0) * MS, (b.z1 - b.z0) * MS);
  W.minimap = { canvas: mc, X, Y, S: MS };

  W.signs = signs;
  return W;
};

// merge a few non-indexed/indexed geometries that share attributes (position, normal, uv)
function mergeGeoms(THREE, list) {
  const P = [], N = [], U = [];
  for (let g of list) { g = g.index ? g.toNonIndexed() : g; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); U.push(...g.attributes.uv.array); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return out;
}
Z.mergeGeoms = mergeGeoms;

/* ---------- sky + sun + day/night ---------- */
Z.buildSky = (G) => {
  const { THREE, scene, mob } = G;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: new THREE.Vector3(0, 1, 0) }, top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, night: { value: 0 }, sunCol: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 sunDir, top, mid, low, sunCol; uniform float night; varying vec3 vP;
      float hash(vec3 p){ p=fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main(){ vec3 d=normalize(vP); float h=d.y;
        vec3 c=mix(low,mid,smoothstep(-0.02,0.18,h)); c=mix(c,top,smoothstep(0.18,0.75,h));
        float s=max(dot(d,sunDir),0.0);
        c+=sunCol*(pow(s,900.0)*3.0+pow(s,12.0)*0.35+pow(s,3.0)*0.12);
        vec3 md=normalize(-sunDir+vec3(0.3,0.25,0.0)); float m=max(dot(d,md),0.0); c+=vec3(.75,.8,.95)*pow(m,2400.0)*2.0*night;
        if(h>0.0){ vec3 q=floor(d*420.0); float st=step(0.9975,hash(q)); c+=vec3(st)*night*smoothstep(0.0,0.3,h)*0.9; }
        c=mix(c,low,(1.0-smoothstep(-0.05,0.04,h))*0.6);
        gl_FragColor=vec4(c,1.0); }`
  }));
  sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
  const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x4a4036, 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2); scene.add(sun); scene.add(sun.target);
  if (!mob) {
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const s = sun.shadow.camera; s.left = -85; s.right = 85; s.top = 85; s.bottom = -85; s.near = 10; s.far = 600;
    sun.shadow.bias = -.0005; sun.shadow.normalBias = .6;
  }
  scene.fog = new THREE.Fog(0xffffff, 180, 1400);
  const K = [ // hour: sky top, mid, low, sun colour, sun intensity, hemi intensity, fog
    [0, '#060b1c', '#0d1630', '#1c2540', '#8090c0', .0, .35],
    [5, '#0e1632', '#2a2f55', '#6a4a6a', '#ff9a6a', .0, .4],
    [6.5, '#3c6fb0', '#e7a37a', '#ffb27a', '#ffb070', .9, .8],
    [9, '#2f6fc4', '#8fc1ec', '#d8e7f2', '#fff2dc', 2.2, 1.1],
    [16, '#2e6bc0', '#90c2ec', '#e0ebf2', '#fff0d6', 2.2, 1.1],
    [18.3, '#3b3f9a', '#f07fa0', '#ffb27a', '#ff8a5a', 1.25, .85],
    [19.5, '#241a5a', '#8a3e8e', '#ff6f8a', '#ff6a5a', .2, .6],
    [21, '#0e0b2e', '#22184a', '#4a2a62', '#9a90d0', 0, .55],
    [24, '#0a0a26', '#181a44', '#2c2a56', '#8a90d0', 0, .52]
  ].map(k => [k[0], new THREE.Color(k[1]), new THREE.Color(k[2]), new THREE.Color(k[3]), new THREE.Color(k[4]), k[5], k[6]]);
  const S = { sky, sun, hemi, night: 0, dir: new THREE.Vector3() };
  const tc = new THREE.Color();
  S.set = (t, focus) => {
    let a = K[0], b = K[1]; for (let k = 0; k < K.length - 1; k++) if (t >= K[k][0] && t <= K[k + 1][0]) { a = K[k]; b = K[k + 1]; break; }
    const f = (t - a[0]) / (b[0] - a[0] || 1), u = sky.material.uniforms;
    u.top.value.copy(a[1]).lerp(b[1], f); u.mid.value.copy(a[2]).lerp(b[2], f); u.low.value.copy(a[3]).lerp(b[3], f); u.sunCol.value.copy(a[4]).lerp(b[4], f);
    const ang = (t - 6) / 12 * Math.PI, el = Math.sin(ang);
    S.dir.set(Math.cos(ang) * .8, Math.max(el, -.3), .45).normalize();
    u.sunDir.value.copy(S.dir);
    const night = Z.clamp((0.12 - el) / .3, 0, 1); S.night = night; u.night.value = night;
    const si = Z.lerp(a[5], b[5], f);
    // at night the "sun" light is the moon from the other side
    const L = night > .5 ? S.dir.clone().set(-S.dir.x, Math.max(-S.dir.y, .35), -S.dir.z).normalize() : S.dir.clone().setY(Math.max(S.dir.y, .12)).normalize();
    sun.position.copy(focus).addScaledVector(L, 300); sun.target.position.copy(focus);
    sun.color.copy(night > .5 ? tc.set('#8fa6d8') : u.sunCol.value); sun.intensity = night > .5 ? .7 : si;
    hemi.intensity = Z.lerp(a[6], b[6], f) * 1.1; hemi.color.copy(u.mid.value).lerp(tc.set('#ffffff'), .5); hemi.groundColor.set(night > .5 ? '#202436' : '#5a4c3e');
    scene.fog.color.copy(u.low.value).lerp(u.mid.value, .35);
    sky.position.copy(focus);
  };
  return S;
};
})();
