/* apps/sigkill/game.js — SIGKILL engine: raycaster, doors and secrets, monsters, weapons, HUD and menus.
   Entry point: OS.SK.start(container, opts) → { stop }. See apps/sigkill.js for the options. */
(() => {
const SK = window.OS.SK;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rr = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rr(a, b + 1));
const store = { get(k, d) { try { const v = localStorage.getItem('sk_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('sk_' + k, JSON.stringify(v)); } catch (e) {} } };

// size = world height of the 64px frame; r = body radius; pitch tunes their voice
const ENEMY = {
  z: { name: 'HUSK', hp: 30, speed: 1.5, r: .3, size: 1.05, pitch: 1, pain: .7, drop: 'c', keep: 2.5, ranged: { proj: 'bolt', speed: 8, dmg: [5, 10], wind: .4, cd: [1.4, 2.4], snd: 'bolt' } },
  k: { name: 'SKITTER', hp: 22, speed: 3.4, r: .28, size: .95, pitch: 1.7, pain: .5, melee: { dmg: [5, 10], range: .95, cd: .7, snd: 'bite' } },
  g: { name: 'GAZER', hp: 70, speed: 1.2, r: .35, size: .9, z: .28, pitch: 1.3, pain: .4, keep: 3.5, ranged: { proj: 'orb', speed: 5.5, dmg: [10, 16], wind: .5, cd: [2, 3.2], snd: 'orb' } },
  u: { name: 'BRUTE', hp: 220, speed: 1.9, r: .4, size: 1.3, pitch: .6, pain: .25, melee: { dmg: [15, 25], range: 1.15, cd: 1, snd: 'claw' }, ranged: { proj: 'fire', speed: 9, dmg: [14, 20], wind: .45, cd: [1.6, 2.6], count: 2, spread: .1, snd: 'fire' } },
  V: { name: 'ROOT DAEMON', hp: 2400, speed: 1.1, r: .85, size: 2.6, pitch: .4, pain: .04, boss: true, keep: 6, ranged: { proj: 'root', speed: 7.5, dmg: [12, 18], wind: .6, cd: [1.3, 2], count: 3, spread: .2, snd: 'fire' } }
};
const MAXAMMO = { b: 200, s: 50, c: 300 };
const DIFF = [{ name: 'INTERN', dmg: .5, hp: .8 }, { name: 'SYSADMIN', dmg: 1, hp: 1 }, { name: 'ON-CALL', dmg: 1.5, hp: 1.25 }];
const KEYNAME = { r: 'RED', b: 'BLUE', y: 'YELLOW' };
const WALLCH = { '#': 'tech', '%': 'brick', '&': 'server', '|': 'pipes', '*': 'flesh', '+': 'stone', X: 'exit' };

SK.start = (box, opts = {}) => {
  const art = SK.art || (SK.art = SK.buildArt());
  const A = SK.audio, { tex, texId, spr, wpn, GLYPHS, C } = art;
  const embedded = opts.level != null;
  let alive = true, raf = 0, completed = false;

  /* ================= DOM ================= */
  const root = document.createElement('div');
  root.style.cssText = 'position:absolute;inset:0;overflow:hidden;background:#000;touch-action:none;user-select:none;-webkit-user-select:none;outline:none;z-index:2';
  root.tabIndex = 0; box.appendChild(root);
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;image-rendering:pixelated;cursor:crosshair';
  root.appendChild(cv);
  const ctx = cv.getContext('2d'), buf = document.createElement('canvas'), bctx = buf.getContext('2d');
  const ui = document.createElement('div');
  ui.style.cssText = 'position:absolute;inset:0;display:none;align-items:center;justify-content:center;font-family:"JetBrains Mono",ui-monospace,monospace;color:#eee;background:rgba(8,2,2,.74);z-index:4;text-align:center;padding:14px;overflow:auto';
  root.appendChild(ui);
  const css = document.createElement('style');
  css.textContent = `.sk-p{max-width:470px;width:100%;margin:auto}.sk-logo{font:800 60px/1 "JetBrains Mono",monospace;letter-spacing:4px;color:#ffcf6b;text-shadow:3px 3px 0 #8a1a0c,6px 6px 0 #3a0905,0 0 26px rgba(255,80,30,.5);transform:skewX(-8deg)}
  .sk-h{font:800 26px/1.1 "JetBrains Mono",monospace;letter-spacing:3px;color:#ffcf6b;text-shadow:2px 2px 0 #8a1a0c}.sk-t{margin-top:6px;font-size:11px;letter-spacing:3px;color:#ff7a4a;text-transform:uppercase}
  .sk-s{font-size:12px;color:#cdbbb2;margin:14px auto;line-height:1.55;max-width:410px}.sk-b{display:block;width:250px;max-width:100%;margin:8px auto 0;padding:9px 12px;background:#1d0a07;border:2px solid #8a2a16;color:#ffb070;font:800 13px "JetBrains Mono",monospace;letter-spacing:2px;cursor:pointer;box-shadow:3px 3px 0 #000}
  .sk-b:hover,.sk-b:focus{background:#3a120b;color:#fff1c8;border-color:#ff6a3a;outline:none}.sk-d{opacity:.75}.sk-r{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin:10px 0 4px}
  .sk-c{padding:5px 9px;background:#140806;border:1px solid #6a2a1a;color:#d99a70;font:700 11px "JetBrains Mono",monospace;letter-spacing:1px;cursor:pointer}.sk-c.on{background:#ff6a3a;color:#1a0500;border-color:#ffb070}.sk-c:focus{outline:1px solid #ffcf6b}
  .sk-g{display:grid;grid-template-columns:auto auto;gap:5px 16px;justify-content:center;text-align:left;font-size:12px;margin:14px auto;color:#ddd}.sk-g b{color:#ffb070;font-weight:700}
  .sk-k{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;text-align:left;font-size:11px;margin:12px auto;max-width:360px;color:#ccc}.sk-k b{color:#ffcf6b;white-space:nowrap}
  @media (max-width:520px){.sk-logo{font-size:42px}.sk-h{font-size:20px}}`;
  root.appendChild(css);

  /* ================= buffer sizing ================= */
  const W = 320, HUD = 30;
  let H = 200, VH = 170, img, px, zbuf, proj = 160, planeLen = .66;
  const view = { x: 0, y: 0, w: 1, h: 1 };
  function resize() {
    const r = root.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
    const asp = clamp(r.width / r.height, .75, 2.4);
    H = Math.round(W / asp); VH = H - HUD;
    buf.width = W; buf.height = H; img = bctx.createImageData(W, H); px = new Uint32Array(img.data.buffer); zbuf = new Float32Array(W);
    planeLen = clamp(W / (1.9 * VH), .55, 1); proj = (W / 2) / planeLen;
    const d = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
    const s = Math.min(cv.width / W, cv.height / H); view.w = W * s; view.h = H * s; view.x = (cv.width - view.w) / 2; view.y = (cv.height - view.h) / 2;
  }
  const ro = new ResizeObserver(resize); ro.observe(root); resize();

  /* ================= state ================= */
  let mode = 'title', diff = store.get('diff', 1), L = null, snap = null, msgs = [], center = null, mapOn = false, modeT = 0, single = false;
  const P = { x: 2, y: 2, a: 0, r: .26, hp: 100, armor: 0, armorType: 0, ammo: { b: 50, s: 0, c: 0 }, has: [1, 1, 0, 0, 0], cur: 1, prev: 0, keys: {}, wT: 0, fireT: 9, shots: 0, swap: 0, swapTo: -1,
    bob: 0, move: 0, flash: 0, hurt: 0, bonus: 0, dead: 0, melee: 0, beat: 0, score: 0 };
  const keys = {}, inp = { mdx: 0, mouse: false, tfire: false, tx: 0, ty: 0, tturn: 0 };
  const isActive = () => alive && document.contains(root) && (opts.isActive ? opts.isActive() : document.hasFocus());
  let FR = 0, FG = 0, FB = 0;

  /* ================= level loading ================= */
  function levelDef(n) { return n === 'mission' ? SK.MISSION : SK.LEVELS[n]; }
  function load(n) {
    const def = levelDef(n), rows = def.map, h = rows.length, w = rows[0].length, tmap = Object.assign({}, WALLCH, def.tex || {});
    L = { n, def, w, h, wall: new Int16Array(w * h), door: new Array(w * h).fill(null), doors: [], seen: new Uint8Array(w * h), things: [], proj: [], puffs: [], flow: new Int16Array(w * h), q: new Int32Array(w * h), flowAt: -1,
      kills: 0, nKills: 0, items: 0, nItems: 0, secrets: 0, nSecrets: 0, time: 0, exit: -1, exitOn: false, exitT: 0, boss: null, spawnT: 8,
      floor: tex[texId[def.floor]], ceil: tex[texId[def.ceil]], fogDist: def.fogDist || 14, jamb: texId.jamb };
    [FR, FG, FB] = def.fog || [0, 0, 0];
    const isW = c => !!tmap[c] || c === '$';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = rows[y][x], i = y * w + x, cx = x + .5, cy = y + .5;
      if (tmap[c]) { L.wall[i] = texId[tmap[c]] + 1; if (c === 'X') L.exit = i; }
      else if ('DRBY'.includes(c)) { const d = { i, x, y, axis: isW(rows[y][x - 1]) && isW(rows[y][x + 1]) ? 'y' : 'x', pos: .5, open: 0, st: 0, t: 0, key: { R: 'r', B: 'b', Y: 'y' }[c] || null, tex: texId[{ D: 'door', R: 'doorR', B: 'doorB', Y: 'doorY' }[c]] }; L.door[i] = d; L.doors.push(d); }
      else if (c === '$') { const d = { i, x, y, axis: 'x', pos: 0, open: 0, st: 0, t: 0, key: null, secret: true, tex: texId[(def.secret || tmap['#']) + '_s'] }; L.door[i] = d; L.doors.push(d); L.nSecrets++; }
      else if (c === '@') { P.x = cx; P.y = cy; P.a = def.face || 0; }
      else if (ENEMY[c]) { spawn(c, cx, cy, true); }
      else if ('hHaAcserby345'.includes(c)) { L.things.push({ kind: 'item', ch: c, x: cx, y: cy, counted: true }); L.nItems++; }
      else if (c === 'o') L.things.push({ kind: 'barrel', x: cx, y: cy, r: .3, hp: 20, solid: true });
      else if (c === 'i' || c === 'l') L.things.push({ kind: 'decor', ch: c, x: cx, y: cy, r: .3, solid: true });
    }
    P.keys = {}; P.dead = 0; P.hurt = P.bonus = P.flash = 0; P.swap = 0; P.swapTo = -1; P.wT = .3; P.melee = 0; msgs = []; mapOn = false;
  }
  function spawn(c, x, y, counted) {
    const t = ENEMY[c], e = { kind: 'enemy', c, t, x, y, r: t.r, solid: true, hp: Math.round(t.hp * DIFF[diff].hp), st: 'idle', timer: 0, cd: rr(.6, 1.6), anim: rr(0, 2), look: rr(0, .3), seeT: 0, see: false, dead: false, deadT: 0, fired: 0, counted, stuck: 0, side: Math.random() < .5 ? 1 : -1 };
    L.things.push(e); if (counted) L.nKills++; if (t.boss) L.boss = e; return e;
  }

  /* ================= grid queries ================= */
  const hit = { d: 0, tex: 0, u: 0, side: 0 };
  function cast(ox, oy, dx, dy, mark) {
    let mx = ox | 0, my = oy | 0, side = 0, prevDoor = false;
    const ddx = dx === 0 ? 1e30 : Math.abs(1 / dx), ddy = dy === 0 ? 1e30 : Math.abs(1 / dy), sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1;
    let sdx = dx < 0 ? (ox - mx) * ddx : (mx + 1 - ox) * ddx, sdy = dy < 0 ? (oy - my) * ddy : (my + 1 - oy) * ddy;
    for (let n = 0; n < 160; n++) {
      let tIn; if (sdx < sdy) { tIn = sdx; sdx += ddx; mx += sx; side = 0; } else { tIn = sdy; sdy += ddy; my += sy; side = 1; }
      if (mx < 0 || my < 0 || mx >= L.w || my >= L.h) { hit.d = tIn; hit.tex = 0; hit.u = 0; hit.side = side; return tIn; }
      const i = my * L.w + mx, wv = L.wall[i], d = L.door[i];
      if (wv || (d && d.secret && d.st === 0)) {
        if (mark) L.seen[i] = 1;
        let u = side === 0 ? oy + tIn * dy : ox + tIn * dx; u -= Math.floor(u);
        if ((side === 0 && dx > 0) || (side === 1 && dy < 0)) u = 1 - u;
        hit.d = tIn; hit.u = u; hit.side = side; hit.tex = d ? d.tex : prevDoor ? L.jamb : wv - 1; return tIn;
      }
      if (d) {
        if (mark) L.seen[i] = 1;
        const tOut = Math.min(sdx, sdy); let t, al;
        if (d.axis === 'x') { if (dx !== 0) { t = (mx + d.pos - ox) / dx; al = oy + t * dy - my; } }
        else if (dy !== 0) { t = (my + d.pos - oy) / dy; al = ox + t * dx - mx; }
        if (t !== undefined && t >= tIn - 1e-6 && t <= tOut + 1e-6 && al >= d.open && al <= 1) { hit.d = t; hit.tex = d.tex; hit.u = al - d.open; hit.side = d.axis === 'x' ? 0 : 1; return t; }
        prevDoor = !d.secret; continue;
      }
      prevDoor = false;
    }
    hit.d = 1e9; return 1e9;
  }
  const los = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy); return d < .05 || cast(ax, ay, dx / d, dy / d, false) >= d - .05; };
  function solidCell(cx, cy) { if (cx < 0 || cy < 0 || cx >= L.w || cy >= L.h) return true; const i = cy * L.w + cx; if (L.wall[i]) return true; const d = L.door[i]; return !!d && d.open < .7; }
  function blockedAt(o, x, y, isP) {
    const r = o.r;
    for (let cy = Math.floor(y - r); cy <= Math.floor(y + r); cy++) for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) if (solidCell(cx, cy)) return { door: L.door[cy * L.w + cx] };
    for (const t of L.things) if (t !== o && t.solid && !t.dead) { const q = t.r + r, d2 = (t.x - x) ** 2 + (t.y - y) ** 2; if (d2 < q * q && d2 < (t.x - o.x) ** 2 + (t.y - o.y) ** 2) return t; }
    if (!isP) { const q = P.r + r, d2 = (P.x - x) ** 2 + (P.y - y) ** 2; if (d2 < q * q && d2 < (P.x - o.x) ** 2 + (P.y - o.y) ** 2) return P; }
    return null;
  }
  function tryMove(o, dx, dy, isP) { const a = blockedAt(o, o.x + dx, o.y, isP); if (!a) o.x += dx; const b = blockedAt(o, o.x, o.y + dy, isP); if (!b) o.y += dy; return a || b; }
  function occupied(d) { const cx = d.x + .5, cy = d.y + .5; const inC = (o, r) => Math.abs(o.x - cx) < .5 + r && Math.abs(o.y - cy) < .5 + r;
    if (inC(P, P.r)) return true; for (const t of L.things) if (t.kind === 'enemy' && !t.dead && inC(t, t.r)) return true; return false; }

  /* ================= sound + messages ================= */
  function snd(name, x, y, pitch = 1, vol = 1) {
    if (x == null) return A.play(name, vol, pitch);
    const dx = x - P.x, dy = y - P.y, dist = Math.hypot(dx, dy); if (dist > 22) return;
    const rel = Math.atan2(dy, dx) - P.a; A.play(name, vol * clamp(1.15 - dist / 20, 0, 1), pitch, Math.sin(rel) * .7);
  }
  function say(t) { if (msgs.length && msgs[msgs.length - 1].t === t) { msgs[msgs.length - 1].life = 3; return; } msgs.push({ t, life: 3 }); if (msgs.length > 3) msgs.shift(); }

  /* ================= doors, switches ================= */
  function tryDoor(d, loud) {
    if (d.st === 1) return; if (d.st === 2) { d.t = 4; return; }
    if (d.key && !P.keys[d.key]) { if (loud) { say(`YOU NEED THE ${KEYNAME[d.key]} KEYCARD`); snd('deny'); } return; }
    if (d.secret) { if (d.st !== 0) return; const dx = P.x - (d.x + .5), dy = P.y - (d.y + .5); if (Math.abs(dx) > Math.abs(dy)) { d.axis = 'x'; d.pos = dx < 0 ? 0 : 1; } else { d.axis = 'y'; d.pos = dy < 0 ? 0 : 1; }
      L.secrets++; P.score += 500; say('SECRET FOUND!'); snd('secret'); }
    d.st = 1; snd('door', d.x + .5, d.y + .5);
  }
  function use() {
    for (const dist of [.75, 1.25]) {
      const cx = Math.floor(P.x + Math.cos(P.a) * dist), cy = Math.floor(P.y + Math.sin(P.a) * dist); if (cx < 0 || cy < 0 || cx >= L.w || cy >= L.h) return;
      const i = cy * L.w + cx, d = L.door[i];
      if (d) { if (d.st === 2 && !d.secret) return; tryDoor(d, true); return; }
      if (i === L.exit) { flipExit(); return; }
      if (L.wall[i]) { snd('bump'); return; }
    }
  }
  function flipExit() {
    if (L.exitOn) return;
    if (L.boss && !L.boss.dead) { say('THE ROOT DAEMON IS STILL RUNNING'); snd('deny'); return; }
    L.exitOn = true; L.wall[L.exit] = texId.exit_on + 1; L.exitT = .9; snd('switch');
  }
  function updDoors(dt) {
    for (const d of L.doors) {
      if (d.st === 1) { d.open += dt * (d.secret ? 1 : 1.7); if (d.open >= 1) { d.open = 1; if (d.secret) { d.st = 9; L.door[d.i] = null; } else { d.st = 2; d.t = 4; } } }
      else if (d.st === 2) { d.t -= dt; if (d.t <= 0) { if (occupied(d)) d.t = .6; else { d.st = 3; snd('door', d.x + .5, d.y + .5, 1, .7); } } }
      else if (d.st === 3) { if (occupied(d)) d.st = 1; else { d.open -= dt * 1.7; if (d.open <= 0) { d.open = 0; d.st = 0; } } }
    }
    if (L.doors.some(d => d.st === 9)) L.doors = L.doors.filter(d => d.st !== 9);
  }

  /* ================= pathing: BFS flow field from the player's cell ================= */
  function updFlow() {
    const pc = (P.y | 0) * L.w + (P.x | 0); if (pc === L.flowAt) return; L.flowAt = pc;
    const f = L.flow, q = L.q, w = L.w; f.fill(32767); let hd = 0, tl = 0; f[pc] = 0; q[tl++] = pc;
    while (hd < tl) { const i = q[hd++], v = f[i] + 1;
      for (const j of [i + 1, i - 1, i + w, i - w]) { if (j < 0 || j >= f.length || f[j] <= v || L.wall[j]) continue; const d = L.door[j]; if (d && ((d.secret && d.st === 0) || (d.key && d.open < .7))) continue; f[j] = v; q[tl++] = j; } }
  }
  function alertNoise() { for (const t of L.things) if (t.kind === 'enemy' && !t.dead && t.st === 'idle' && L.flow[(t.y | 0) * L.w + (t.x | 0)] < 14) wake(t); }

  /* ================= monsters ================= */
  function wake(e) { if (e.st !== 'idle') return; e.st = 'chase'; e.cd = rr(.4, 1.2); snd(e.t.boss ? 'roar' : 'alert', e.x, e.y, e.t.pitch * rr(.9, 1.1)); }
  function updEnemy(e, dt) {
    if (e.dead) { e.deadT += dt; return; }
    const T = e.t, dx = P.x - e.x, dy = P.y - e.y, dist = Math.hypot(dx, dy);
    e.cd -= dt;
    if (e.st === 'idle') { if ((e.look -= dt) <= 0) { e.look = rr(.2, .4); if (dist < 22 && P.hp > 0 && los(e.x, e.y, P.x, P.y)) wake(e); } return; }
    if (e.st === 'pain') { if ((e.timer -= dt) <= 0) e.st = 'chase'; return; }
    if (e.st === 'attack') {
      e.timer -= dt;
      if (!e.fired && e.timer <= e.fireAt) { e.fired = 1;
        if (e.atk === 'melee') { if (dist < T.melee.range + P.r + .2 && P.hp > 0) hurtPlayer(ri(...T.melee.dmg), e); snd(T.melee.snd, e.x, e.y); }
        else enemyFire(e); }
      if (e.timer <= 0) e.st = 'chase'; return;
    }
    if ((e.seeT -= dt) <= 0) { e.seeT = .2; e.see = P.hp > 0 && los(e.x, e.y, P.x, P.y); }
    if (e.cd <= 0 && e.see && P.hp > 0) {
      if (T.melee && dist < T.melee.range + P.r) { e.st = 'attack'; e.atk = 'melee'; e.timer = .45; e.fireAt = .2; e.fired = 0; e.cd = T.melee.cd; return; }
      if (T.ranged && dist < 20 && Math.random() < (T.boss ? .9 : .55)) { e.st = 'attack'; e.atk = 'ranged'; e.timer = T.ranged.wind + .25; e.fireAt = .25; e.fired = 0; e.cd = rr(...T.ranged.cd); return; }
      e.cd = .3;
    }
    if (P.hp <= 0) return;
    let tx, ty;
    if (e.see && e.stuck <= 0) {
      if (T.keep && dist < T.keep) { tx = e.x - dy / dist * e.side; ty = e.y + dx / dist * e.side; if (Math.random() < dt * .5) e.side *= -1; }
      else { tx = P.x; ty = P.y; }
    } else {
      const cx = e.x | 0, cy = e.y | 0, w = L.w; let best = L.flow[cy * w + cx], bx = cx, by = cy;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = L.flow[(cy + oy) * w + cx + ox]; if (v < best) { best = v; bx = cx + ox; by = cy + oy; } }
      if (best >= 32767) return; tx = bx + .5; ty = by + .5;
      if (bx === cx && by === cy) { tx = P.x; ty = P.y; }
    }
    const mx = tx - e.x, my = ty - e.y, ml = Math.hypot(mx, my); if (ml < .01) return;
    const sp = T.speed * dt; e.anim += dt * T.speed * 1.6;
    const ob = tryMove(e, mx / ml * sp, my / ml * sp, false);
    if (ob) { if (ob.door && !ob.door.key && !ob.door.secret) tryDoor(ob.door, false); e.stuck = .8; }
    else e.stuck -= dt;
  }
  function enemyFire(e) {
    const R = e.t.ranged, n = R.count || 1, base = Math.atan2(P.y - e.y, P.x - e.x), z = (e.t.z || 0) + e.t.size * .5;
    for (let k = 0; k < n; k++) { const a = base + (n > 1 ? (k - (n - 1) / 2) * R.spread : 0) + rr(-.04, .04);
      L.proj.push({ x: e.x + Math.cos(a) * (e.r + .15), y: e.y + Math.sin(a) * (e.r + .15), vx: Math.cos(a) * R.speed, vy: Math.sin(a) * R.speed, type: R.proj, dmg: R.dmg, foe: true, z: Math.min(.7, z), life: 6 }); }
    snd(R.snd, e.x, e.y);
  }
  function hurtEnemy(e, dm) {
    if (e.dead) return; e.hp -= dm; if (e.st === 'idle') wake(e);
    if (e.hp <= 0) {
      e.dead = true; e.solid = false; e.deadT = 0; e.st = 'dead'; snd('die', e.x, e.y, e.t.pitch);
      if (e.counted) { L.kills++; P.score += Math.round(e.t.hp); }
      if (e.t.drop) L.things.push({ kind: 'item', ch: e.t.drop, x: e.x, y: e.y, amt: 5 });
      if (e.t.boss) { say('ROOT DAEMON TERMINATED. EXIT UNLOCKED.'); P.score += 5000; for (let i = 0; i < 6; i++) setTimeout(() => alive && L && puff('boom', e.x + rr(-1, 1), e.y + rr(-1, 1), rr(.3, 1.6)), i * 160); snd('explode'); snd('roar', null, null, .7); A.stopMusic(); }
      return;
    }
    if (Math.random() < e.t.pain && e.st !== 'pain') { e.st = 'pain'; e.timer = .25; snd('pain', e.x, e.y, e.t.pitch); }
  }

  /* ================= projectiles, puffs, canisters ================= */
  function puff(type, x, y, z) { L.puffs.push({ type, x, y, z, age: 0 }); }
  function updProj(dt) {
    for (const p of L.proj) {
      const n = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vy) * dt / .15));
      for (let s = 0; s < n && p.life > 0; s++) {
        p.x += p.vx * dt / n; p.y += p.vy * dt / n;
        if (solidCell(p.x | 0, p.y | 0)) { p.life = 0; impact(p); break; }
        if (p.foe) { if ((P.x - p.x) ** 2 + (P.y - p.y) ** 2 < (P.r + .12) ** 2 && P.hp > 0) { p.life = 0; hurtPlayer(ri(...p.dmg), null); impact(p); } }
        else for (const t of L.things) { if (!((t.kind === 'enemy' && !t.dead) || (t.kind === 'barrel' && !t.gone))) continue;
          if ((t.x - p.x) ** 2 + (t.y - p.y) ** 2 < (t.r + .1) ** 2) { p.life = 0; t.kind === 'enemy' ? hurtEnemy(t, ri(...p.dmg)) : hurtBarrel(t, ri(...p.dmg)); impact(p); break; } }
      }
      p.life -= dt;
    }
    L.proj = L.proj.filter(p => p.life > 0);
  }
  function impact(p) { const bx = p.x - p.vx * .01, by = p.y - p.vy * .01;
    if (p.type === 'fire' || p.type === 'root') { puff('boom', bx, by, p.z - .3); snd('fire', bx, by, 1.4, .6); }
    else { puff(p.type === 'arc' ? 'zap' : 'spark', bx, by, p.z); snd('zap', bx, by, 1, .6); } }
  function hurtBarrel(b, dm) { if (b.gone || b.fuse) return; b.hp -= dm; if (b.hp <= 0) b.fuse = .12; }
  function explode(b) {
    b.gone = true; b.solid = false; puff('boom', b.x, b.y, .05); snd('explode', b.x, b.y); const R = 2.6;
    for (const t of L.things) { const d = Math.hypot(t.x - b.x, t.y - b.y); if (d >= R || !los(b.x, b.y, t.x, t.y)) continue; const dm = Math.round(90 * (1 - d / R));
      if (t.kind === 'enemy' && !t.dead) hurtEnemy(t, dm); else if (t.kind === 'barrel' && !t.gone && t !== b) hurtBarrel(t, dm); }
    const d = Math.hypot(P.x - b.x, P.y - b.y); if (d < R && los(b.x, b.y, P.x, P.y)) hurtPlayer(Math.round(70 * (1 - d / R)), null);
  }

  /* ================= player ================= */
  function hurtPlayer(dm, src) {
    if (P.hp <= 0) return; dm = Math.max(1, Math.round(dm * DIFF[diff].dmg));
    if (P.armor > 0) { const ab = Math.min(P.armor, Math.floor(dm * (P.armorType === 2 ? .5 : .34))); P.armor -= ab; dm -= ab; if (!P.armor) P.armorType = 0; }
    P.hp -= dm; P.hurt = Math.min(1, P.hurt + .35 + dm / 40);
    if (P.hp <= 0) { P.hp = 0; die(); } else snd('hurt');
  }
  function die() { mode = 'dead'; modeT = 0; P.dead = .001; snd('pdie'); A.stopMusic(); exitLock(); }
  const ITEM = {
    h: { n: 'HEALTH VIAL', f: () => P.hp < 200 && (P.hp = Math.min(200, P.hp + 10), true) },
    H: { n: 'MEDKIT', f: () => P.hp < 100 && (P.hp = Math.min(100, P.hp + 25), true) },
    a: { n: 'KEVLAR VEST', f: () => P.armor < 100 && (P.armor = 100, P.armorType = 1, true) },
    A: { n: 'HARDSHELL ARMOR', f: () => P.armor < 200 && (P.armor = 200, P.armorType = 2, true) },
    c: { n: 'BOX OF ROUNDS', f: t => giveAmmo('b', t.amt || 10) },
    s: { n: 'SHELLS', f: () => giveAmmo('s', 4) },
    e: { n: 'ENERGY CELL', f: () => giveAmmo('c', 40) },
    r: { n: 'RED KEYCARD', f: () => (P.keys.r = 1, true), snd: 'key' }, b: { n: 'BLUE KEYCARD', f: () => (P.keys.b = 1, true), snd: 'key' }, y: { n: 'YELLOW KEYCARD', f: () => (P.keys.y = 1, true), snd: 'key' },
    3: { n: 'SCATTERGUN', f: () => giveWeapon(2, 's', 8), snd: 'weapon' }, 4: { n: 'NAILER', f: () => giveWeapon(3, 'b', 40), snd: 'weapon' }, 5: { n: 'ARC CASTER', f: () => giveWeapon(4, 'c', 60), snd: 'weapon' }
  };
  function giveAmmo(k, n) { if (P.ammo[k] >= MAXAMMO[k]) return false; P.ammo[k] = Math.min(MAXAMMO[k], P.ammo[k] + n); return true; }
  function giveWeapon(i, k, n) { const had = P.has[i]; giveAmmo(k, n); if (had && P.ammo[k] >= MAXAMMO[k]) return false; P.has[i] = 1; if (!had) selectWeapon(i); return true; }
  function pickup(t) { const I = ITEM[t.ch]; if (!I.f(t)) return; t.taken = true; if (t.counted) L.items++; P.score += 25; P.bonus = .6; say(I.n); snd(I.snd || 'pickup'); }

  const WEAPONS = [
    { n: 'PIPE', ammo: null, rate: .5, fire() { P.melee = .11; snd('swing'); } },
    { n: 'PISTOL', ammo: 'b', rate: .34, fire() { shoot(.012, 40, [10, 15]); snd('pistol'); P.flash = .7; alertNoise(); } },
    { n: 'SCATTERGUN', ammo: 's', rate: .95, fire() { for (let i = 0; i < 7; i++) shoot(.085, 30, [7, 12]); snd('shotgun'); P.flash = 1; alertNoise(); } },
    { n: 'NAILER', ammo: 'b', rate: .09, fire() { shoot(.035, 40, [8, 12]); snd('nail'); P.flash = .5; alertNoise(); } },
    { n: 'ARC CASTER', ammo: 'c', rate: .11, fire() { const a = P.a + rr(-.02, .02); L.proj.push({ x: P.x + Math.cos(a) * .3, y: P.y + Math.sin(a) * .3, vx: Math.cos(a) * 19, vy: Math.sin(a) * 19, type: 'arc', dmg: [14, 22], foe: false, z: .42, life: 3 }); snd('arc'); P.flash = .6; alertNoise(); } }
  ];
  function shoot(spread, range, dmg, wide = 1.15) {
    const a = P.a + rr(-spread, spread), dx = Math.cos(a), dy = Math.sin(a), wd = Math.min(range, cast(P.x, P.y, dx, dy, false));
    let best = null, bt = wd;
    for (const t of L.things) { if (!((t.kind === 'enemy' && !t.dead) || (t.kind === 'barrel' && !t.gone))) continue;
      const ox = t.x - P.x, oy = t.y - P.y, al = ox * dx + oy * dy; if (al <= 0 || al >= bt) continue; if (Math.abs(ox * dy - oy * dx) < t.r * wide) { best = t; bt = al; } }
    if (best) { const hx = P.x + dx * (bt - .2), hy = P.y + dy * (bt - .2);
      if (best.kind === 'enemy') { hurtEnemy(best, ri(...dmg)); puff(best.c === 'g' ? 'goo' : 'blood', hx, hy, (best.t.z || 0) + best.t.size * .4); } else { hurtBarrel(best, ri(...dmg)); puff('spark', hx, hy, .25); }
      return best; }
    if (wd < range) puff('spark', P.x + dx * (wd - .05), P.y + dy * (wd - .05), .45 + rr(-.08, .08));
    return null;
  }
  function selectWeapon(i) { if (i < 0 || i > 4 || !P.has[i] || (i === P.cur && P.swapTo < 0) || P.swap > 0) return; P.swap = .3; P.swapTo = i; }
  function cycleWeapon(dir) { for (let k = 1; k <= 5; k++) { const i = (P.cur + dir * k + 10) % 5; if (P.has[i] && (!WEAPONS[i].ammo || P.ammo[WEAPONS[i].ammo] > 0)) return selectWeapon(i); } }
  function autoSwitch() { for (const i of [4, 3, 2, 1, 0]) if (P.has[i] && (!WEAPONS[i].ammo || P.ammo[WEAPONS[i].ammo] > 0)) { if (i !== P.cur) selectWeapon(i); return; } }
  function fire() { const w = WEAPONS[P.cur]; if (w.ammo && P.ammo[w.ammo] < 1) { autoSwitch(); P.wT = .25; return; } if (w.ammo) P.ammo[w.ammo]--; P.wT = w.rate; P.fireT = 0; P.shots++; w.fire(); }

  function updPlayer(dt) {
    const run = keys.ShiftLeft || keys.ShiftRight;
    let turn = 0; if (keys.ArrowLeft) turn--; if (keys.ArrowRight) turn++;
    P.a += turn * dt * (run ? 3.2 : 2.5) + inp.mdx * .0026 + inp.tturn; inp.mdx = 0; inp.tturn = 0;
    let f = 0, s = 0; if (keys.KeyW || keys.ArrowUp) f++; if (keys.KeyS || keys.ArrowDown) f--; if (keys.KeyA) s--; if (keys.KeyD) s++;
    f -= inp.ty; s += inp.tx; const len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
    const sp = (run || Math.hypot(inp.tx, inp.ty) > .85 ? 5.4 : 3.6) * dt, ca = Math.cos(P.a), sa = Math.sin(P.a);
    if (f || s) { const ob = tryMove(P, (ca * f - sa * s) * sp, (sa * f + ca * s) * sp, true); if (ob && ob.door && !ob.door.secret) tryDoor(ob.door, true); }
    P.move += (Math.min(1, Math.hypot(f, s)) * (run ? 1.3 : 1) - P.move) * Math.min(1, dt * 10); P.bob += dt * 9 * P.move;
    for (const t of L.things) if (t.kind === 'item' && !t.taken && (t.x - P.x) ** 2 + (t.y - P.y) ** 2 < .42) pickup(t);
    P.wT -= dt; P.fireT += dt;
    if (P.melee > 0 && (P.melee -= dt) <= 0) { const t = shoot(.05, 1.45, [15, 25], 1.8); if (t) snd('thud'); else if (cast(P.x, P.y, ca, sa, false) < 1.3) snd('clang'); }
    if (P.swap > 0) { P.swap -= dt; if (P.swap <= .15 && P.swapTo >= 0) { if (P.swapTo !== P.cur) P.prev = P.cur; P.cur = P.swapTo; P.swapTo = -1; } if (P.swap < 0) P.swap = 0; }
    else if ((keys.Space || inp.mouse || inp.tfire || inp.latch) && P.wT <= 0) { inp.latch = false; fire(); }
  }

  /* ================= main update ================= */
  function update(dt) {
    L.time += dt; updFlow(); updPlayer(dt); updDoors(dt); world(dt);
    if (L.exitT > 0 && (L.exitT -= dt) <= 0) levelDone();
  }
  function world(dt) {
    for (const t of L.things) { if (t.kind === 'enemy') updEnemy(t, dt); else if (t.kind === 'barrel' && t.fuse && !t.gone && (t.fuse -= dt) <= 0) explode(t); }
    for (let i = 0; i < L.things.length; i++) { const a = L.things[i]; if (a.kind !== 'enemy' || a.dead) continue;  // keep monsters from stacking
      for (let j = i + 1; j < L.things.length; j++) { const b = L.things[j]; if (b.kind !== 'enemy' || b.dead) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
        if (d < m && d > .001) { const push = (m - d) * .5; tryMove(a, -dx / d * push, -dy / d * push, false); tryMove(b, dx / d * push, dy / d * push, false); } } }
    if (L.boss && !L.boss.dead && L.boss.st !== 'idle' && (L.spawnT -= dt) <= 0) {
      L.spawnT = rr(7, 10); const live = L.things.filter(t => t.c === 'k' && !t.dead).length;
      if (live < 6) for (let k = 0; k < 2; k++) { const a = rr(0, Math.PI * 2), x = L.boss.x + Math.cos(a) * 1.6, y = L.boss.y + Math.sin(a) * 1.6;
        if (!solidCell(x | 0, y | 0)) { const e = spawn('k', x, y, false); e.st = 'chase'; puff('spawn', x, y, .3); snd('spawn', x, y); } }
    }
    updProj(dt);
    for (const p of L.puffs) p.age += dt; L.puffs = L.puffs.filter(p => p.age < (p.type === 'boom' ? .45 : .2));
    if (L.things.length > 160) L.things = L.things.filter(t => !t.taken && !(t.kind === 'barrel' && t.gone));
    P.flash = Math.max(0, P.flash - dt * 7); P.hurt = Math.max(0, P.hurt - dt * 1.4); P.bonus = Math.max(0, P.bonus - dt * 2.5);
    for (const m of msgs) m.life -= dt; msgs = msgs.filter(m => m.life > 0); if (center && (center.life -= dt) <= 0) center = null;
  }

  /* ================= rendering ================= */
  const fog = (c, s) => { const t = 256 - s; return 0xff000000 | (((((c >>> 16) & 255) * s + FB * t) >> 8) << 16) | (((((c >>> 8) & 255) * s + FG * t) >> 8) << 8) | (((c & 255) * s + FR * t) >> 8); };
  const shadeAt = (d, light) => Math.min(256, Math.max(14, (1 - d / L.fogDist) * 256 * light)) | 0;
  function render(time) {
    const light = 1 + P.flash * .45, ca = Math.cos(P.a), sa = Math.sin(P.a), plX = -sa * planeLen, plY = ca * planeLen, half = VH >> 1;
    const camZ = P.dead > 0 ? Math.max(.12, .5 - P.dead * .45) : .5 + Math.sin(P.bob) * .018 * P.move;
    const fl = L.floor, ce = L.ceil, r0x = ca - plX, r0y = sa - plY, r1x = ca + plX, r1y = sa + plY;
    for (let y = 0; y < VH; y++) {
      const isF = y > half, dy = isF ? y - half : half - y + 1, rd = (isF ? camZ : 1 - camZ) * proj / dy, s = shadeAt(rd, light), T = isF ? fl : ce;
      let fx = P.x + rd * r0x, fy = P.y + rd * r0y; const sx = rd * (r1x - r0x) / W, sy = rd * (r1y - r0y) / W; let o = y * W;
      for (let x = 0; x < W; x++) { px[o++] = fog(T[((fy * 64) & 63) * 64 + ((fx * 64) & 63)], s); fx += sx; fy += sy; }
    }
    for (let x = 0; x < W; x++) {
      const k = 2 * x / W - 1, d = cast(P.x, P.y, ca + plX * k, sa + plY * k, true); zbuf[x] = d; if (d > 1e8) continue;
      const lh = proj / d, top = half - (1 - camZ) * lh, bot = half + camZ * lh, T = tex[hit.tex], tx = Math.min(63, (hit.u * 64) | 0), s = shadeAt(d, light * (hit.side ? .8 : 1));
      const y0 = Math.max(0, Math.ceil(top)), y1 = Math.min(VH, Math.ceil(bot)), st = 64 / (bot - top); let tp = (y0 - top) * st;
      for (let y = y0; y < y1; y++) { px[y * W + x] = fog(T[((tp | 0) & 63) * 64 + tx], s); tp += st; }
    }
    // sprites
    const list = [];
    for (const t of L.things) { if (t.taken || t.gone) continue; let im, h, z = 0, full = false;
      if (t.kind === 'enemy') { const S = spr[t.c], T = t.t; h = T.size;
        if (t.dead) { im = S.die[Math.min(2, (t.deadT / .13) | 0)]; z = Math.max(0, (T.z || 0) - t.deadT * 2); }
        else { im = t.st === 'pain' ? S.pain : t.st === 'attack' ? S.atk : S.walk[(t.anim | 0) & 1]; z = T.z ? T.z + Math.sin(time * 2 + t.x) * .04 : 0; } }
      else if (t.kind === 'item') { im = spr.item[t.ch]; h = .5; if ('rby'.includes(t.ch)) z = .06 + Math.sin(time * 3) * .04; }
      else if (t.kind === 'barrel') { im = spr.decor.o; h = .62; }
      else { im = spr.decor[t.ch]; h = 1; }
      list.push({ x: t.x, y: t.y, im, h, z, full });
    }
    for (const p of L.proj) list.push({ x: p.x, y: p.y, im: spr.proj[p.type][((time * 12) | 0) & 1], h: .25, z: p.z - .125, full: true });
    for (const p of L.puffs) { const fr = spr.puff[p.type], boom = p.type === 'boom', h = boom ? 1.1 : .22; list.push({ x: p.x, y: p.y, im: fr[Math.min(fr.length - 1, (p.age / (boom ? .15 : .1)) | 0)], h, z: Math.max(0, p.z - h / 2), full: !p.type.match(/blood|goo/) }); }
    for (const s of list) s.d = (s.x - P.x) ** 2 + (s.y - P.y) ** 2;
    list.sort((a, b) => b.d - a.d);
    const inv = 1 / (plX * sa - ca * plY);
    for (const s of list) {
      const sx = s.x - P.x, sy = s.y - P.y, tX = inv * (sa * sx - ca * sy), tY = inv * (-plY * sx + plX * sy); if (tY < .12) continue;
      const scx = (W / 2) * (1 + tX / tY), hp = proj * s.h / tY, wp = hp * s.im.w / s.im.h, bottom = half + (camZ - s.z) * proj / tY, top = bottom - hp, left = scx - wp / 2;
      const x0 = Math.max(0, Math.ceil(left)), x1 = Math.min(W, Math.ceil(scx + wp / 2)), y0 = Math.max(0, Math.ceil(top)), y1 = Math.min(VH, Math.ceil(bottom)); if (x0 >= x1 || y0 >= y1) continue;
      const sh = shadeAt(tY, light), im = s.im, iw = im.w, ih = im.h, D = im.d;
      for (let x = x0; x < x1; x++) { if (tY >= zbuf[x]) continue; const u = Math.min(iw - 1, ((x - left) * iw / wp) | 0);
        for (let y = y0; y < y1; y++) { const c = D[Math.min(ih - 1, ((y - top) * ih / hp) | 0) * iw + u]; if (c) px[y * W + x] = s.full ? c : fog(c, sh); } }
    }
    if (mode !== 'title') { drawWeapon(light); drawHUD(time); }
    bctx.putImageData(img, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buf, view.x, view.y, view.w, view.h);
    const vh = view.h * VH / H;
    if (P.hurt > 0) { ctx.fillStyle = `rgba(200,0,0,${P.hurt * .45})`; ctx.fillRect(view.x, view.y, view.w, vh); }
    if (P.bonus > 0) { ctx.fillStyle = `rgba(255,210,90,${P.bonus * .22})`; ctx.fillRect(view.x, view.y, view.w, vh); }
    if (P.dead > 0) { ctx.fillStyle = `rgba(120,0,0,${Math.min(.5, P.dead * .4)})`; ctx.fillRect(view.x, view.y, view.w, vh); }
    if (mode === 'title') { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(view.x, view.y, view.w, view.h); }
    if (mapOn && mode === 'play') drawMap();
  }
  function blit(im, x0, y0, k, s) {
    const w = Math.round(im.w * k), h = Math.round(im.h * k);
    for (let y = Math.max(0, y0); y < Math.min(VH, y0 + h); y++) { const v = ((y - y0) / k) | 0; for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x++) { const c = im.d[v * im.w + (((x - x0) / k) | 0)]; if (c) px[y * W + x] = s >= 256 ? c : fog(c, s); } }
  }
  function drawWeapon(light) {
    if (P.dead > 0) return; const fr = wpn[P.cur], t = P.fireT; let f = 0;
    if (P.cur === 0) f = t < .11 ? 1 : t < .3 ? 2 : 0; else if (P.cur === 1) f = t < .07 ? 1 : t < .15 ? 2 : 0;
    else if (P.cur === 2) f = t < .08 ? 1 : (t > .28 && t < .62) ? 2 : 0; else if (P.cur === 3) f = t < .05 ? 1 + (P.shots & 1) : 0; else f = t < .06 ? 1 : 0;
    const im = fr[Math.min(fr.length - 1, f)], k = VH / 150, sw = P.swap > 0 ? (P.swap > .15 ? (.3 - P.swap) / .15 : P.swap / .15) : 0;
    const bx = Math.sin(P.bob * .5) * 7 * P.move, by = Math.abs(Math.cos(P.bob * .5)) * 5 * P.move + sw * 70 * k + 4;
    blit(im, Math.round(W / 2 - im.w * k / 2 + bx), Math.round(VH - im.h * k + by), k, Math.min(256, (.8 + P.flash * .35) * 256 * Math.min(1, light)) | 0);
  }
  function text(str, x, y, col, s = 1, shadow = true) {
    str = String(str).toUpperCase(); x = Math.round(x); y = Math.round(y);
    for (const pass of shadow ? [1, 0] : [0]) { let cx = x;
      for (const ch of str) { const g = GLYPHS[ch] || GLYPHS['?'], c = pass ? 0xff000000 : col;
        for (let i = 0; i < 15; i++) if (g[i] === '1') { const gx = cx + (i % 3) * s + pass, gy = y + ((i / 3) | 0) * s + pass; for (let a = 0; a < s; a++) for (let b = 0; b < s; b++) { const X = gx + b, Y = gy + a; if (X >= 0 && Y >= 0 && X < W && Y < H) px[Y * W + X] = c; } }
        cx += 4 * s; } }
  }
  const tw = (s, k = 1) => String(s).length * 4 * k - k;
  const COL = { red: C(255, 90, 60), org: C(255, 170, 80), yel: C(255, 220, 90), grn: C(100, 255, 130), wht: C(240, 240, 240), dim: C(120, 110, 104), cyan: C(110, 220, 255), blu: C(90, 150, 255) };
  function drawHUD(time) {
    const ht = tex[texId.hud];
    for (let y = VH; y < H; y++) for (let x = 0; x < W; x++) px[y * W + x] = fog(ht[((y - VH) & 63) * 64 + (x & 63)], 200);
    for (let x = 0; x < W; x++) { px[VH * W + x] = C(120, 60, 40); px[(VH + 1) * W + x] = C(20, 10, 8); }
    const sep = [58, 120, 180, 244, 284]; for (const s of sep) for (let y = VH + 3; y < H - 2; y++) { px[y * W + s] = C(20, 14, 12); px[y * W + s + 1] = C(90, 70, 60); }
    const y0 = VH + 5, w = WEAPONS[P.cur], am = w.ammo ? P.ammo[w.ammo] : null;
    text(am == null ? '--' : am, 29 - tw(am == null ? '--' : am, 3) / 2, y0, am != null && am < 10 ? COL.red : COL.org, 3); text('AMMO', 21, y0 + 17, COL.dim);
    text(P.hp + '%', 89 - tw(P.hp + '%', 3) / 2, y0, P.hp <= 25 ? COL.red : COL.org, 3); text('HEALTH', 78, y0 + 17, COL.dim);
    text(P.armor + '%', 150 - tw(P.armor + '%', 3) / 2, y0, P.armorType === 2 ? COL.blu : COL.org, 3); text('ARMOR', 140, y0 + 17, COL.dim);
    // vitals monitor: an ECG trace whose rate climbs as health drops
    const mx0 = 186, mw = 54, my0 = VH + 5, mh = 18; for (let y = my0; y < my0 + mh; y++) for (let x = mx0; x < mx0 + mw; x++) px[y * W + x] = ((x - mx0) % 9 === 0 || (y - my0) % 6 === 0) ? C(10, 34, 20) : C(4, 18, 10);
    const bps = (P.hp > 0 ? 70 + (100 - Math.min(100, P.hp)) * 1.1 : 0) / 60, col = P.hp > 50 ? COL.grn : P.hp > 25 ? COL.yel : COL.red, mid = my0 + mh / 2 + 3;
    const ecg = ph => ph < .1 ? 0 : ph < .18 ? Math.sin((ph - .1) / .08 * Math.PI) * .15 : ph < .26 ? 0 : ph < .29 ? -.2 : ph < .33 ? 1 : ph < .37 ? -.4 : ph < .48 ? 0 : ph < .62 ? Math.sin((ph - .48) / .14 * Math.PI) * .28 : 0;
    let prev = null; for (let i = 0; i < mw; i++) { const v = P.hp > 0 ? ecg((((P.beat - (mw - i) * .013) % 1) + 1) % 1) : 0, y = Math.round(mid - v * 9);
      if (prev != null) for (let yy = Math.min(prev, y); yy <= Math.max(prev, y); yy++) px[yy * W + mx0 + i] = col; prev = y; }
    text(P.hp > 0 ? Math.round(bps * 60) + ' BPM' : 'FLATLINE', 188, VH + 25 - 1, COL.dim);
    for (let i = 0; i < 5; i++) text(i + 1, 250 + i * 6, VH + 7, i === P.cur ? COL.wht : P.has[i] ? COL.yel : C(60, 52, 48));
    text('ARMS', 255, VH + 21, COL.dim);
    [['r', C(220, 50, 50)], ['b', C(60, 120, 240)], ['y', C(240, 200, 50)]].forEach(([k, c], i) => { const x = 291 + i * 9, y = VH + 7; for (let a = 0; a < 7; a++) for (let b = 0; b < 6; b++) px[(y + a) * W + x + b] = P.keys[k] ? (a === 2 ? C(240, 240, 240) : c) : C(30, 24, 22); });
    text('KEYS', 294, VH + 21, COL.dim);
    // crosshair, messages, title card
    const cx = W >> 1, cy = VH >> 1; for (const [dx, dy] of [[-3, 0], [-2, 0], [2, 0], [3, 0], [0, -3], [0, -2], [0, 2], [0, 3]]) px[(cy + dy) * W + cx + dx] = C(255, 220, 160);
    msgs.forEach((m, i) => text(m.t, 4, 4 + i * 8, m.life < .5 && ((time * 10) | 0) & 1 ? COL.dim : COL.yel));
    if (center) { const a = center.t, b = center.sub; text(a, (W - tw(a, 3)) / 2, (VH * .28) | 0, COL.org, 3); if (b) text(b, (W - tw(b)) / 2, ((VH * .28) | 0) + 20, COL.wht); }
    if (L.boss && !L.boss.dead && L.boss.st !== 'idle') { const bw = 120, bx = (W - bw) / 2, by = 14, f = L.boss.hp / Math.round(L.boss.t.hp * DIFF[diff].hp);
      for (let x = 0; x < bw; x++) for (let y = 0; y < 4; y++) px[(by + y) * W + bx + x] = x / bw < f ? C(220, 30, 40) : C(40, 10, 10); text('ROOT DAEMON', (W - tw('ROOT DAEMON')) / 2, by - 7, COL.red); }
  }
  function drawMap() {
    const s = Math.min((view.w * .9) / L.w, (view.h * .8) / L.h), ox = view.x + (view.w - L.w * s) / 2, oy = view.y + (view.h - L.h * s) / 2 + view.h * .03;
    ctx.fillStyle = 'rgba(0,0,0,.78)'; ctx.fillRect(view.x, view.y, view.w, view.h);
    ctx.lineWidth = Math.max(1, s / 6);
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const i = y * L.w + x; if (!L.seen[i]) continue; const d = L.door[i];
      if (L.wall[i] || (d && d.secret)) { ctx.strokeStyle = i === L.exit ? '#5dff8a' : '#c8643c'; ctx.beginPath();
        const open = (nx, ny) => nx >= 0 && ny >= 0 && nx < L.w && ny < L.h && !L.wall[ny * L.w + nx] && !(L.door[ny * L.w + nx] && L.door[ny * L.w + nx].secret);
        if (open(x, y - 1)) { ctx.moveTo(ox + x * s, oy + y * s); ctx.lineTo(ox + x * s + s, oy + y * s); } if (open(x, y + 1)) { ctx.moveTo(ox + x * s, oy + y * s + s); ctx.lineTo(ox + x * s + s, oy + y * s + s); }
        if (open(x - 1, y)) { ctx.moveTo(ox + x * s, oy + y * s); ctx.lineTo(ox + x * s, oy + y * s + s); } if (open(x + 1, y)) { ctx.moveTo(ox + x * s + s, oy + y * s); ctx.lineTo(ox + x * s + s, oy + y * s + s); }
        ctx.stroke(); }
      else if (d) { ctx.fillStyle = { r: '#e04040', b: '#4a7cff', y: '#f0c840' }[d.key] || '#d8d8d8'; d.axis === 'y' ? ctx.fillRect(ox + x * s, oy + y * s + s * .4, s, s * .2) : ctx.fillRect(ox + x * s + s * .4, oy + y * s, s * .2, s); } }
    const px0 = ox + P.x * s, py0 = oy + P.y * s, r = Math.max(4, s * .6); ctx.fillStyle = '#ffd34a'; ctx.beginPath();
    ctx.moveTo(px0 + Math.cos(P.a) * r, py0 + Math.sin(P.a) * r); ctx.lineTo(px0 + Math.cos(P.a + 2.5) * r * .7, py0 + Math.sin(P.a + 2.5) * r * .7); ctx.lineTo(px0 + Math.cos(P.a - 2.5) * r * .7, py0 + Math.sin(P.a - 2.5) * r * .7); ctx.fill();
    ctx.fillStyle = '#ffb070'; ctx.font = `700 ${Math.round(view.h / 26)}px "JetBrains Mono",monospace`; ctx.textAlign = 'center';
    ctx.fillText(`${L.def.name}   KILLS ${L.kills}/${L.nKills}   ITEMS ${L.items}/${L.nItems}   SECRETS ${L.secrets}/${L.nSecrets}`, view.x + view.w / 2, view.y + view.h * .06);
  }

  /* ================= flow: menus, levels, results ================= */
  const lvlCount = SK.LEVELS.length;
  function menu(html, bind) { ui.innerHTML = `<div class="sk-p">${html}</div>`; ui.style.display = 'flex'; bind && bind(ui); const b = ui.querySelector('.sk-b'); b && b.focus({ preventScroll: true }); setTouch(false); }
  function hideMenu() { ui.style.display = 'none'; ui.innerHTML = ''; root.focus({ preventScroll: true }); }
  const on = (sel, fn) => ui.querySelectorAll(sel).forEach(b => b.onclick = e => { A.init(); A.play('beep', .6); fn(e, b); });
  function exitLock() { if (document.pointerLockElement === cv) document.exitPointerLock(); }
  function applyKit(def) { const k = def.kit || {}; P.hp = 100; P.armor = k.armor || 0; P.armorType = P.armor ? 1 : 0; P.ammo = Object.assign({ b: 50, s: 0, c: 0 }, k.ammo); P.has = (k.has || [1, 1, 0, 0, 0]).slice(); P.cur = P.has[2] ? 2 : 1; P.prev = 0; P.score = 0; }
  function startLevel(n, fresh) {
    load(n); if (fresh) applyKit(L.def);
    snap = { hp: P.hp, armor: P.armor, armorType: P.armorType, ammo: Object.assign({}, P.ammo), has: P.has.slice(), cur: P.cur, score: P.score };
    mode = 'play'; hideMenu(); setTouch(true); center = { t: L.def.name, sub: L.def.sub, life: 3.2 }; A.music(n === 'mission' ? 0 : n);
  }
  function retry() { Object.assign(P, { hp: snap.hp, armor: snap.armor, armorType: snap.armorType, ammo: Object.assign({}, snap.ammo), has: snap.has.slice(), cur: snap.cur, score: snap.score }); startLevel(L.n, false); }
  const fmtT = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const result = won => ({ won, score: P.score, kills: L.kills, totalKills: L.nKills, secrets: L.secrets, time: Math.round(L.time) });
  function finish(won) { if (completed) return; completed = true; exitLock(); A.stopMusic(); const r = result(won); setTimeout(() => opts.onComplete && opts.onComplete(r), 0); }
  function stats() { const par = L.def.par || 0;
    return `<div class="sk-g"><span>KILLS</span><b>${L.kills} / ${L.nKills}</b><span>ITEMS</span><b>${L.items} / ${L.nItems}</b><span>SECRETS</span><b>${L.secrets} / ${L.nSecrets}</b><span>TIME</span><b>${fmtT(L.time)}${par ? ` <span style="color:#998">(par ${fmtT(par)})</span>` : ''}</b><span>SCORE</span><b>${P.score}</b></div>`; }
  function levelDone() {
    mode = 'done'; exitLock(); setTouch(false); A.stopMusic(); P.score += Math.max(0, Math.round(((L.def.par || 0) - L.time) * 10));
    if (embedded) { menu(`<div class="sk-h">${L.def.name} CLEARED</div>${stats()}<button class="sk-b" data-ok>CONTINUE</button>`, () => on('[data-ok]', () => finish(true))); return; }
    const next = L.n + 1; if (next < lvlCount && next > store.get('unlocked', 0)) store.set('unlocked', next);
    if (next >= lvlCount) { menu(`<div class="sk-logo" style="font-size:40px">SIGKILL</div><div class="sk-t">ALL PROCESSES TERMINATED</div>
        <p class="sk-s">The root daemon is gone and the racks have gone quiet. Someone will still ask you to write the postmortem.</p>${stats()}<button class="sk-b" data-t>BACK TO TITLE</button>`, () => on('[data-t]', title)); return; }
    menu(`<div class="sk-h">${L.def.name} CLEARED</div>${stats()}<button class="sk-b" data-n>NEXT: ${SK.LEVELS[next].name}</button><button class="sk-b sk-d" data-t>TITLE</button>`,
      () => { on('[data-n]', () => startLevel(next, false)); on('[data-t]', title); });
  }
  function showDead() {
    menu(`<div class="sk-h" style="color:#ff5a4a">PROCESS TERMINATED</div><p class="sk-s">${L.def.name} · ${L.kills}/${L.nKills} kills</p><button class="sk-b" data-r>RETRY LEVEL</button>${embedded ? '<button class="sk-b sk-d" data-q>GIVE UP</button>' : '<button class="sk-b sk-d" data-t>TITLE</button>'}`,
      () => { on('[data-r]', retry); on('[data-t]', title); on('[data-q]', () => finish(false)); });
  }
  function pause() {
    if (mode !== 'play') return; mode = 'paused'; exitLock(); setTouch(false); keys.Space = false; inp.mouse = false;
    menu(`<div class="sk-h">PAUSED</div><p class="sk-s">${L.def.name} · kills ${L.kills}/${L.nKills} · secrets ${L.secrets}/${L.nSecrets}</p>
      <button class="sk-b" data-c>RESUME</button><button class="sk-b sk-d" data-m>MUSIC: ${A.musicOn ? 'ON' : 'OFF'}</button><button class="sk-b sk-d" data-r>RESTART LEVEL</button><button class="sk-b sk-d" data-h>CONTROLS</button>
      ${embedded ? '<button class="sk-b sk-d" data-q>ABANDON MISSION</button>' : '<button class="sk-b sk-d" data-t>QUIT TO TITLE</button>'}`,
      () => { on('[data-c]', resume); on('[data-m]', () => { A.setMusic(!A.musicOn, L.n === 'mission' ? 0 : L.n); mode = 'play'; pause(); }); on('[data-r]', retry); on('[data-t]', title); on('[data-q]', () => finish(false)); on('[data-h]', () => help(() => { mode = 'play'; pause(); })); });
  }
  function resume() { mode = 'play'; hideMenu(); setTouch(true); last = performance.now(); }
  function help(back) {
    menu(`<div class="sk-h">CONTROLS</div><div class="sk-k">
      <b>W A S D</b><span>move and strafe</span><b>← →  /  MOUSE</b><span>turn (click the view to capture the mouse)</span><b>SPACE / CLICK</b><span>fire</span>
      <b>E / ENTER</b><span>open doors, flip switches, push secret walls</span><b>SHIFT</b><span>run</span><b>1-5 · WHEEL · Q</b><span>weapons · cycle · last weapon</span>
      <b>TAB</b><span>automap</span><b>M</b><span>music on/off</span><b>ESC / P</b><span>pause</span><b>TOUCH</b><span>left thumb moves, drag right side to turn, buttons fire/use</span></div>
      <p class="sk-s">Shoot the orange canisters. Walls with a hairline crack are worth pressing E on.</p><button class="sk-b" data-b>BACK</button>`, () => on('[data-b]', back));
  }
  function title() {
    if (embedded) return;
    mode = 'title'; exitLock(); A.stopMusic(); load(0); P.a = 0; P.hp = 100; const un = store.get('unlocked', 0);
    menu(`<div class="sk-logo">SIGKILL</div><div class="sk-t">terminate with prejudice</div>
      <p class="sk-s">Something crawled out of the deep racks under the Meridian-9 data centre. The daemons run as root now. You have a pipe, a pistol and no change ticket.</p>
      <div class="sk-r">${DIFF.map((d, i) => `<button class="sk-c ${i === diff ? 'on' : ''}" data-d="${i}">${d.name}</button>`).join('')}</div>
      <button class="sk-b" data-n>NEW GAME</button>
      ${un > 0 ? `<div class="sk-r" style="margin-top:12px">${SK.LEVELS.slice(0, un + 1).map((l, i) => `<button class="sk-c" data-l="${i}">${i + 1}. ${l.name}</button>`).join('')}</div>` : ''}
      <button class="sk-b sk-d" data-h>CONTROLS</button>${opts.onExit ? '<button class="sk-b sk-d" data-x>QUIT</button>' : ''}
      <p class="sk-s" style="font-size:10px;color:#8a7a72;margin-top:12px">WASD to move · mouse or arrows to turn · space or click to fire · E to use</p>`,
      () => { on('[data-d]', (e, b) => { diff = +b.dataset.d; store.set('diff', diff); title(); }); on('[data-n]', () => startLevel(0, true)); on('[data-l]', (e, b) => startLevel(+b.dataset.l, true)); on('[data-h]', () => help(title)); on('[data-x]', () => opts.onExit()); });
  }

  /* ================= input ================= */
  const GAMEKEYS = ['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE'];
  const onKey = e => {
    if (!alive) return; const down = e.type === 'keydown';
    if (!down) { keys[e.code] = false; return; }
    if (!isActive()) return;
    const t = e.target; if (t && t !== root && /INPUT|TEXTAREA/.test(t.tagName)) return;
    A.init();
    if (mode === 'play') {
      keys[e.code] = true; if (GAMEKEYS.includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'KeyE' || e.code === 'Enter') use();
      else if (/^Digit[1-5]$/.test(e.code)) selectWeapon(+e.code[5] - 1);
      else if (e.code === 'KeyQ') selectWeapon(P.prev);
      else if (e.code === 'Tab') mapOn = !mapOn;
      else if (e.code === 'KeyM') { A.setMusic(!A.musicOn, L.n === 'mission' ? 0 : L.n); say(A.musicOn ? 'MUSIC ON' : 'MUSIC OFF'); }
      else if (e.code === 'Escape' || e.code === 'KeyP') pause();
    } else if (ui.style.display !== 'none') {
      const bs = [...ui.querySelectorAll('button')]; const i = bs.indexOf(document.activeElement);
      if (e.code === 'ArrowDown' || e.code === 'ArrowRight') { e.preventDefault(); (bs[i + 1] || bs[0]).focus(); }
      else if (e.code === 'ArrowUp' || e.code === 'ArrowLeft') { e.preventDefault(); (bs[i - 1] || bs[bs.length - 1]).focus(); }
      else if (e.code === 'Space') e.preventDefault();
      else if ((e.code === 'Escape' || e.code === 'KeyP') && mode === 'paused') resume();
    }
  };
  addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  const touch = matchMedia('(pointer: coarse)').matches;
  let wasLocked = false;
  cv.addEventListener('mousedown', e => { if (mode !== 'play' || touch) return; A.init(); root.focus({ preventScroll: true });
    if (document.pointerLockElement !== cv && cv.requestPointerLock) { try { const p = cv.requestPointerLock(); p && p.catch && p.catch(() => {}); } catch (err) {} }
    if (e.button === 0) { inp.mouse = true; inp.latch = true; } });
  const onUp = e => { if (e.button === 0) inp.mouse = false; };
  const onMove = e => { if (document.pointerLockElement === cv && mode === 'play') inp.mdx += e.movementX || 0; };
  const onLock = () => { const locked = document.pointerLockElement === cv; if (!locked && wasLocked && mode === 'play') pause(); wasLocked = locked; };
  addEventListener('mouseup', onUp); document.addEventListener('mousemove', onMove); document.addEventListener('pointerlockchange', onLock);
  cv.addEventListener('wheel', e => { if (mode === 'play') { e.preventDefault(); cycleWeapon(e.deltaY > 0 ? 1 : -1); } }, { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());

  // touch: left thumb is a floating stick, right side drags to turn, buttons on the right edge
  const tl = document.createElement('div'), tr = document.createElement('div'), stick = document.createElement('div'), knob = document.createElement('div');
  tl.style.cssText = 'position:absolute;left:0;top:0;bottom:0;width:45%;z-index:3;display:none;touch-action:none';
  tr.style.cssText = 'position:absolute;right:0;top:0;bottom:0;width:55%;z-index:3;display:none;touch-action:none';
  stick.style.cssText = 'position:absolute;width:96px;height:96px;margin:-48px 0 0 -48px;border-radius:50%;border:2px solid rgba(255,170,100,.35);background:rgba(0,0,0,.2);display:none;pointer-events:none';
  knob.style.cssText = 'position:absolute;left:30px;top:30px;width:36px;height:36px;border-radius:50%;background:rgba(255,150,80,.45)'; stick.appendChild(knob); tl.appendChild(stick);
  const tbtn = (label, css, down, up) => { const b = document.createElement('div'); b.textContent = label;
    b.style.cssText = `position:absolute;display:grid;place-items:center;border-radius:50%;border:2px solid rgba(255,170,100,.55);background:rgba(40,10,5,.55);color:#ffcf9a;font:800 12px "JetBrains Mono",monospace;letter-spacing:1px;touch-action:none;${css}`;
    b.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); A.init(); b.setPointerCapture && b.setPointerCapture(e.pointerId); b.style.background = 'rgba(255,110,50,.6)'; down(); });
    const rel = e => { e.stopPropagation(); b.style.background = 'rgba(40,10,5,.55)'; up && up(); }; b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel); tr.appendChild(b); return b; };
  tbtn('FIRE', 'right:18px;bottom:22px;width:82px;height:82px;font-size:14px', () => { inp.tfire = true; inp.latch = true; }, () => inp.tfire = false);
  tbtn('USE', 'right:112px;bottom:30px;width:58px;height:58px', use);
  tbtn('WPN', 'right:30px;bottom:118px;width:54px;height:54px', () => cycleWeapon(1));
  tbtn('MAP', 'right:14px;top:14px;width:46px;height:46px;font-size:10px', () => mapOn = !mapOn);
  tbtn('II', 'right:68px;top:14px;width:46px;height:46px', pause);
  let sId = null, sx0 = 0, sy0 = 0, lId = null, lx = 0;
  tl.addEventListener('pointerdown', e => { e.preventDefault(); A.init(); sId = e.pointerId; tl.setPointerCapture && tl.setPointerCapture(e.pointerId); const r = tl.getBoundingClientRect(); sx0 = e.clientX; sy0 = e.clientY; stick.style.left = (e.clientX - r.left) + 'px'; stick.style.top = (e.clientY - r.top) + 'px'; stick.style.display = 'block'; });
  tl.addEventListener('pointermove', e => { if (e.pointerId !== sId) return; const dx = clamp((e.clientX - sx0) / 40, -1, 1), dy = clamp((e.clientY - sy0) / 40, -1, 1); inp.tx = dx; inp.ty = dy; knob.style.left = (30 + dx * 28) + 'px'; knob.style.top = (30 + dy * 28) + 'px'; });
  const sEnd = e => { if (e.pointerId !== sId) return; sId = null; inp.tx = inp.ty = 0; stick.style.display = 'none'; knob.style.left = knob.style.top = '30px'; };
  tl.addEventListener('pointerup', sEnd); tl.addEventListener('pointercancel', sEnd);
  tr.addEventListener('pointerdown', e => { e.preventDefault(); lId = e.pointerId; lx = e.clientX; tr.setPointerCapture && tr.setPointerCapture(e.pointerId); });
  tr.addEventListener('pointermove', e => { if (e.pointerId !== lId) return; inp.tturn += (e.clientX - lx) * .009; lx = e.clientX; });
  const lEnd = e => { if (e.pointerId === lId) lId = null; }; tr.addEventListener('pointerup', lEnd); tr.addEventListener('pointercancel', lEnd);
  root.appendChild(tl); root.appendChild(tr);
  function setTouch(v) { const d = touch && v ? 'block' : 'none'; tl.style.display = tr.style.display = d; if (!v) { inp.tfire = false; inp.latch = false; inp.tx = inp.ty = 0; } }

  /* ================= loop ================= */
  let last = performance.now();
  function frame(now) {
    if (!alive) return; raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now; modeT += dt;
    if (!img) { resize(); if (!img) return; }
    if (mode === 'play') { if (!isActive()) { for (const k in keys) keys[k] = false; inp.mouse = false; pause(); } else update(dt); }
    else if (mode === 'title') P.a += dt * .14;
    else if (mode === 'dead') { P.dead += dt; world(dt); if (modeT > 1.3 && ui.style.display === 'none') showDead(); }
    P.beat += dt * (P.hp > 0 ? (70 + (100 - Math.min(100, P.hp)) * 1.1) / 60 : 0);
    render(now / 1000);
  }
  if (opts.level === 'mission') startLevel('mission', true);
  else if (embedded) { const n = clamp((+opts.level | 0) - 1, 0, lvlCount - 1); startLevel(n, true); }
  else title();
  raf = requestAnimationFrame(frame);

  return {
    _peek: () => ({ P, L, mode, use, hurtPlayer }),
    stop() { if (!alive) return; alive = false; cancelAnimationFrame(raf); ro.disconnect(); exitLock(); A.stopMusic();
      removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); removeEventListener('mouseup', onUp); document.removeEventListener('mousemove', onMove); document.removeEventListener('pointerlockchange', onLock);
      root.remove(); }
  };
};
})();
