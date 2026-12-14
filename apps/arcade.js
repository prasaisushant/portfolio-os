/* apps/arcade.js — Arcade. Games are entries in GAMES below: { id, name, icon, desc, color, start(el, api) → stop() }.
   Add a game by pushing another entry; the menu builds itself. */
(() => {
const now = () => performance.now();
const keys = {}; addEventListener('keydown', e => { if (OS.isActive('arcade')) { keys[e.key.toLowerCase()] = true; if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault(); } }); addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
const K = { up: () => keys.arrowup || keys.w, down: () => keys.arrowdown || keys.s, left: () => keys.arrowleft || keys.a, right: () => keys.arrowright || keys.d };
const best = (k, v, lower = true) => { let b; try { b = +localStorage.getItem('arc_' + k) || null; } catch (e) {} if (v != null && (b == null || (lower ? v < b : v > b))) { try { localStorage.setItem('arc_' + k, v); } catch (e) {} return { best: v, isNew: true }; } return { best: b, isNew: false }; };
const fmt = ms => { const s = ms / 1000; return `${Math.floor(s / 60)}:${(s % 60).toFixed(3).padStart(6, '0')}`; };
const canvasIn = (el, cls = '') => { const cv = OS.h(`<canvas class="absolute inset-0 w-full h-full block touch-none ${cls}"></canvas>`); el.appendChild(cv); const ctx = cv.getContext('2d'); const st = { W: 0, H: 0 }; const fit = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); st.W = r.width; st.H = r.height; cv.width = st.W * d; cv.height = st.H * d; ctx.setTransform(d, 0, 0, d, 0, 0); }; const ro = new ResizeObserver(fit); ro.observe(cv); fit(); return { cv, ctx, st, ro }; };

/* ======================= F1 GRAND PRIX ======================= */
const TRACK_PTS = [[300, 1300], [300, 500], [480, 260], [880, 240], [1060, 440], [1000, 700], [1200, 860], [1500, 720], [1600, 360], [1900, 240], [2160, 400], [2180, 800], [1920, 1000], [2120, 1200], [2000, 1420], [1500, 1440], [1200, 1260], [900, 1440], [520, 1470]];
const TEAMS = [{ team: 'Kubi Racing', drv: 'YOU', col: '#cba6f7', player: true }, { team: 'Scuderia Pipeline', drv: 'J. Enkins', col: '#e0112b', skill: .97 }, { team: 'Team Rollback', drv: 'T. Erraform', col: '#89b4fa', skill: .95 }, { team: 'Canary Racing', drv: 'A. Nsible', col: '#f9e2af', skill: .93 }, { team: 'Null Pointer F1', drv: 'K. Ubectl', col: '#fab387', skill: .9 }];
function buildTrack() {
  const P = TRACK_PTS, n = P.length, raw = [];
  for (let i = 0; i < n; i++) { const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    for (let k = 0; k < 40; k++) { const t = k / 40, t2 = t * t, t3 = t2 * t; raw.push([0, 1].map(j => .5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3))); } }
  const S = [raw[0]]; let acc = 0; for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); acc += d; while (acc >= 9) { acc -= 9; const k = 1 - acc / d; S.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } }
  let s0 = 0, bd = 1e9; S.forEach((p, i) => { const d = Math.hypot(p[0] - 300, p[1] - 1050); if (d < bd) { bd = d; s0 = i; } });
  const pts = S.slice(s0).concat(S.slice(0, s0)), N = pts.length;
  const head = pts.map((p, i) => { const q = pts[(i + 1) % N]; return Math.atan2(q[1] - p[1], q[0] - p[0]); });
  const curv = head.map((h, i) => { let d = head[(i + 14) % N] - h; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d); });
  return { pts, N, head, curv, W: 90, worldW: 2480, worldH: 1720 };
}
function drawCar(ctx, c, s = 1) {
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-17, -6, 36, 14);
  ctx.fillStyle = '#111'; [[-12, -9], [-12, 5], [9, -9.5], [9, 5.5]].forEach(([x, y]) => ctx.fillRect(x, y, 7, 4)); // tyres
  ctx.fillStyle = c.col; ctx.beginPath(); ctx.moveTo(19, -1.6); ctx.lineTo(19, 1.6); ctx.lineTo(4, 3.4); ctx.lineTo(-8, 5); ctx.lineTo(-14, 4); ctx.lineTo(-14, -4); ctx.lineTo(-8, -5); ctx.lineTo(4, -3.4); ctx.closePath(); ctx.fill(); // body
  ctx.fillRect(15, -8, 4, 16); ctx.fillStyle = '#222'; ctx.fillRect(-18, -7.5, 4, 15); // front + rear wing
  ctx.fillStyle = c.col; ctx.fillRect(-17.5, -7, 2.5, 14);
  ctx.fillStyle = '#1e1e2e'; ctx.beginPath(); ctx.ellipse(-1, 0, 4.2, 2.4, 0, 0, 7); ctx.fill(); // cockpit
  ctx.strokeStyle = '#9399b2'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(-1, 0, 3.6, -1.2, 1.2); ctx.stroke(); // halo
  ctx.fillStyle = '#fff'; ctx.fillRect(6, -.6, 7, 1.2);
  ctx.restore();
}
function f1Game(el, api) {
  const T = buildTrack(); const { cv, ctx, st, ro } = canvasIn(el);
  const bg = document.createElement('canvas'); bg.width = T.worldW; bg.height = T.worldH; const b = bg.getContext('2d');
  for (let y = 0; y < T.worldH; y += 60) { b.fillStyle = (y / 60) % 2 ? '#2f6b34' : '#2a6230'; b.fillRect(0, y, T.worldW, 60); }
  const path = () => { b.beginPath(); T.pts.forEach((p, i) => b[i ? 'lineTo' : 'moveTo'](p[0], p[1])); b.closePath(); };
  b.lineJoin = b.lineCap = 'round';
  path(); b.strokeStyle = '#c9b98f'; b.lineWidth = T.W + 70; b.stroke(); // gravel runoff
  path(); b.strokeStyle = '#3d3f52'; b.lineWidth = T.W + 6; b.stroke();
  path(); b.strokeStyle = '#45475a'; b.lineWidth = T.W; b.stroke();
  // kerbs on corners
  T.pts.forEach((p, i) => { if (T.curv[i] < .22) return; const h = T.head[i], nx = -Math.sin(h), ny = Math.cos(h); [-1, 1].forEach(sd => { b.fillStyle = (Math.floor(i / 2) % 2) ? '#e0112b' : '#f5f5f5'; b.beginPath(); b.arc(p[0] + nx * sd * T.W / 2, p[1] + ny * sd * T.W / 2, 5.5, 0, 7); b.fill(); }); });
  // dashed centre line + start/finish + grid boxes
  b.setLineDash([18, 22]); path(); b.strokeStyle = 'rgba(255,255,255,.12)'; b.lineWidth = 2; b.stroke(); b.setLineDash([]);
  { const p = T.pts[0], h = T.head[0]; b.save(); b.translate(p[0], p[1]); b.rotate(h); for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) { b.fillStyle = (i + j) % 2 ? '#111' : '#fff'; b.fillRect(j * 8 - 8, -T.W / 2 + i * T.W / 10, 8, T.W / 10); } b.restore(); }
  b.font = '700 26px Inter'; b.fillStyle = 'rgba(255,255,255,.18)'; b.fillText('KATHMANDU INTERNATIONAL CIRCUIT', 700, 1000); b.font = '600 18px Inter'; b.fillText('sponsored by ☕ & momo', 760, 1030);
  const mini = document.createElement('canvas'); mini.width = 124; mini.height = 86; const m = mini.getContext('2d'); m.beginPath(); T.pts.forEach((p, i) => m[i ? 'lineTo' : 'moveTo'](p[0] * .05, p[1] * .05)); m.closePath(); m.strokeStyle = 'rgba(205,214,244,.7)'; m.lineWidth = 3; m.stroke();

  const LAPS = 3; let G;
  const reset = () => {
    const GRID = [1, 2, 0, 3, 4]; // grid slot per team: you start P3
    const cars = TEAMS.map((t, k0) => { const k = GRID[k0]; const i = (T.N - 6 - k * 5) % T.N, p = T.pts[i], h = T.head[i], sd = k % 2 ? 1 : -1; return Object.assign({}, t, { x: p[0] - Math.sin(h) * sd * 20, y: p[1] + Math.cos(h) * sd * 20, a: h, v: 0, idx: i, lap: -1, best: null, lapStart: 0, done: null, off: sd * 18 * Math.random(), react: 120 + Math.random() * 280 }); });
    G = { cars, me: cars[0], phase: 'lights', t0: now(), lights: 0, goAt: null, jump: false, penalty: 0, msg: '', msgUntil: 0, raceStart: 0, clock: 0, finished: false };
    api.overlay(null);
  };
  const nearest = c => { let bi = c.idx, bd = 1e9; for (let k = -25; k <= 40; k++) { const i = (c.idx + k + T.N) % T.N, p = T.pts[i], d = (p[0] - c.x) ** 2 + (p[1] - c.y) ** 2; if (d < bd) { bd = d; bi = i; } } return [bi, Math.sqrt(bd)]; };
  const prog = c => (c.lap) * T.N + c.idx;
  const say = (t, ms = 1800) => { G.msg = t; G.msgUntil = now() + ms; };
  const touch = { up: false, down: false, left: false, right: false };
  const step = (dt = 1) => {
    const t = now();
    if (G.phase === 'lights') { const e = t - G.t0; G.lights = Math.min(5, Math.floor(e / 800)); if (K.up() || touch.up) { if (!G.jump) { G.jump = true; G.penalty = 5000; say('⚠️ JUMP START: +5s penalty', 2500); OS.notify('Race Control', 'Car #1 (Kubi Racing): jump start. 5 second time penalty.', '🚩'); } }
      if (G.lights === 5 && !G.goAt) G.goAt = t + 400 + Math.random() * 1800; if (G.goAt && t >= G.goAt) { G.phase = 'race'; G.lights = 0; G.raceStart = t; G.clock = 0; G.cars.forEach(c => c.lapStart = 0); say('LIGHTS OUT AND AWAY WE GO!'); } }
    const racing = G.phase === 'race' || G.phase === 'done'; if (racing) G.clock += dt * 16.667; const rc = G.clock;
    G.cars.forEach(c => {
      const [ni, dist] = nearest(c); const offTrack = dist > T.W / 2 + 4;
      if (racing && !c.done && !(!c.player && rc < c.react)) {
        let thr = 0, br = 0, steer = 0;
        if (c.player) { thr = (K.up() || touch.up) ? 1 : 0; br = (K.down() || touch.down) ? 1 : 0; steer = ((K.right() || touch.right) ? 1 : 0) - ((K.left() || touch.left) ? 1 : 0); if (G.phase === 'done') { thr = 0; br = .3; } }
        else { const la = Math.round(6 + c.v * 2.2), tp = T.pts[(ni + la) % T.N], h = T.head[(ni + la) % T.N], tx = tp[0] - Math.sin(h) * c.off, ty = tp[1] + Math.cos(h) * c.off;
          let d = Math.atan2(ty - c.y, tx - c.x) - c.a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; steer = Math.max(-1, Math.min(1, d * 3));
          let ahead = 0; for (let k = 0; k < 30; k += 3) ahead = Math.max(ahead, T.curv[(ni + k + Math.round(c.v * 3)) % T.N]); const target = 10.4 * c.skill * (1 - Math.min(.55, ahead * .8));
          thr = c.v < target ? 1 : 0; br = c.v > target + .6 ? 1 : 0; if (Math.random() < .002) c.off = (Math.random() - .5) * 40; }
        const vmax = offTrack ? 3.6 : 10.4;
        c.v += (thr * .16 - br * .32) * dt; c.v -= (c.v > vmax ? .25 : .012 + c.v * .004) * dt; c.v = Math.max(0, c.v);
        c.a += steer * .056 * Math.min(1, c.v / 2.5) * (1 - c.v / 24) * (offTrack ? .8 : 1) * dt; c.v -= Math.abs(steer) * c.v * c.v * .0006 * dt; // understeer + tyre scrub
      } else if (c.done || G.phase === 'done') c.v *= .97;
      c.x += Math.cos(c.a) * c.v * dt; c.y += Math.sin(c.a) * c.v * dt;
      c.x = Math.max(10, Math.min(T.worldW - 10, c.x)); c.y = Math.max(10, Math.min(T.worldH - 10, c.y));
      // lap counting
      if (c.idx > T.N * .85 && ni < T.N * .15) { c.lap++; if (c.lap >= 1) { const lt = rc - c.lapStart; if (!c.best || lt < c.best) c.best = lt; if (c.player && racing) { const b = best('f1lap', Math.round(lt)); say(`LAP ${c.lap}: ${fmt(lt)}${b.isNew ? ' 🟣 personal best' : ''}`); } } c.lapStart = rc;
        if (c.lap >= LAPS && !c.done) { c.done = rc + (c.player ? G.penalty : 0); if (c.player) finish(); } }
      else if (c.idx < T.N * .15 && ni > T.N * .85) c.lap--;
      c.idx = ni; c.offTrack = offTrack;
    });
    // car contact
    for (let i = 0; i < G.cars.length; i++) for (let j = i + 1; j < G.cars.length; j++) { const a = G.cars[i], c = G.cars[j], dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy); if (d < 24 && d > 0) { const o = (24 - d) / 2; a.x -= dx / d * o; a.y -= dy / d * o; c.x += dx / d * o; c.y += dy / d * o; a.v *= .97; c.v *= .97; } }
  };
  const order = () => G.cars.slice().sort((p, q) => (p.done && q.done) ? p.done - q.done : p.done ? -1 : q.done ? 1 : prog(q) - prog(p));
  const finish = () => { G.phase = 'done'; const me = G.me, pos = order().indexOf(me) + 1; const tt = me.done; const bt = best('f1race', Math.round(tt));
    OS.notify('Race Control', `Chequered flag! You finished P${pos} in ${fmt(tt)}.`, '🏁'); OS.log(`finished F1 GP in P${pos}`);
    setTimeout(() => { const rows = order().map((c, i) => { return `<tr class="${c.player ? 'text-mauve font-bold' : ''}"><td class="pr-3">P${i + 1}</td><td class="pr-3"><span class="inline-block w-2.5 h-2.5 rounded-sm mr-1" style="background:${c.col}"></span>${c.drv}</td><td class="pr-3 text-overlay">${c.team}</td><td class="text-right">${c.done ? fmt(c.done) : '+1 lap'}</td></tr>`; }).join('');
      api.overlay(`<div class="text-4xl">${pos === 1 ? '🏆' : pos <= 3 ? '🍾' : '🏁'}</div><div class="text-2xl font-extrabold mt-1">${pos === 1 ? 'P1! Get in there!' : 'P' + pos + '. ' + ['', '', 'Podium!', 'Podium!', 'Points!', 'We go again.'][pos]}</div>
        <table class="mt-3 font-mono text-[12px] mx-auto text-left">${rows}</table><div class="mt-2 font-mono text-[11px] text-overlay">best lap ${me.best ? fmt(me.best) : '—'} · best race ${fmt(bt.best)}${G.penalty ? ' · incl. 5s penalty' : ''}</div>
        <div class="mt-4 flex gap-2 justify-center"><button data-again class="chip !bg-mauve !text-crust font-bold">↻ race again</button><button data-menu class="chip">← games</button></div>`, o => { o.querySelector('[data-again]').onclick = reset; o.querySelector('[data-menu]').onclick = api.menu; });
      if (pos === 1) OS.say('P1!!! *zoomies around the paddock* 🏆🐕'); }, 900); };
  const draw = () => {
    const { W, H } = st, me = G.me;
    if (r3d) { try { r3d.render(G); } catch (e) { console.error(e); } ctx.clearRect(0, 0, W, H); } else {
    const sc = Math.max(.55, Math.min(1.1, Math.min(W, H) / 560)) * (1 - Math.min(.18, me.v / 60));
    ctx.fillStyle = '#2a6230'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(sc, sc); ctx.translate(-me.x - Math.cos(me.a) * 60, -me.y - Math.sin(me.a) * 60);
    ctx.drawImage(bg, 0, 0);
    G.cars.slice().sort((a, b) => a.player ? 1 : -1).forEach(c => drawCar(ctx, c, 1.15));
    G.cars.forEach(c => { if (c.player) return; ctx.font = '600 10px JetBrains Mono'; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.textAlign = 'center'; ctx.fillText(c.drv, c.x, c.y - 18); });
    ctx.restore(); }
    // HUD
    const pos = order().indexOf(me) + 1, lap = Math.max(1, Math.min(LAPS, me.lap + 1)), el2 = G.phase === 'done' && me.done ? me.done - G.penalty : G.clock;
    ctx.fillStyle = 'rgba(17,17,27,.78)'; ctx.fillRect(8, 8, 150, 74); ctx.fillStyle = '#cdd6f4'; ctx.textAlign = 'left';
    ctx.font = '800 22px Inter'; ctx.fillText(`P${pos}`, 16, 34); ctx.font = '600 11px JetBrains Mono'; ctx.fillStyle = '#a6adc8'; ctx.fillText(`/${G.cars.length}   LAP ${lap}/${LAPS}`, 56, 33);
    ctx.fillText(`${fmt(el2)}${G.penalty ? '  +5s' : ''}`, 16, 52); ctx.fillStyle = me.offTrack ? '#f38ba8' : '#a6e3a1'; ctx.fillText(`${Math.round(me.v * 33)} km/h${me.offTrack ? '  OFF TRACK' : ''}`, 16, 70);
    ctx.globalAlpha = .9; ctx.fillStyle = 'rgba(17,17,27,.6)'; ctx.fillRect(W - 134, 8, 126, 88); ctx.drawImage(mini, W - 132, 9); ctx.globalAlpha = 1;
    G.cars.forEach(c => { ctx.fillStyle = c.col; ctx.beginPath(); ctx.arc(W - 132 + c.x * .05, 9 + c.y * .05, c.player ? 4 : 3, 0, 7); ctx.fill(); });
    if (G.phase === 'lights' && r3d) { ctx.font = '600 12px JetBrains Mono'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText('watch the gantry… go when all 5 lights go OUT (↑ / W = throttle)', W / 2, 30); }
    else if (G.phase === 'lights') { const lw = 34, gx = W / 2 - (lw * 5 + 32) / 2; ctx.fillStyle = 'rgba(17,17,27,.9)'; ctx.fillRect(gx - 8, 40, lw * 5 + 48, lw + 22);
      for (let i = 0; i < 5; i++) { ctx.fillStyle = i < G.lights ? '#ff1f3d' : '#3a1418'; ctx.beginPath(); ctx.arc(gx + 12 + i * (lw + 8) + lw / 2 - 8, 40 + 11 + lw / 2, lw / 2, 0, 7); ctx.fill(); }
      ctx.font = '600 11px JetBrains Mono'; ctx.fillStyle = '#a6adc8'; ctx.textAlign = 'center'; ctx.fillText('wait for lights out… (↑ / W = throttle)', W / 2, 40 + lw + 40); }
    if (G.msg && now() < G.msgUntil) { ctx.font = '800 18px Inter'; ctx.textAlign = 'center'; const w = ctx.measureText(G.msg).width + 30; ctx.fillStyle = 'rgba(17,17,27,.85)'; ctx.fillRect(W / 2 - w / 2, H - 120, w, 34); ctx.fillStyle = '#f9e2af'; ctx.fillText(G.msg, W / 2, H - 97); }
  };
  // touch controls
  const pad = OS.h(`<div class="absolute bottom-2 inset-x-2 flex justify-between pointer-events-none select-none ${matchMedia('(pointer:coarse)').matches || OS.isMobile() ? '' : 'hidden'}">
    <div class="flex gap-2 pointer-events-auto"><button data-k="left" class="w-16 h-16 rounded-2xl bg-crust/70 text-2xl">◀</button><button data-k="right" class="w-16 h-16 rounded-2xl bg-crust/70 text-2xl">▶</button></div>
    <div class="flex gap-2 pointer-events-auto"><button data-k="down" class="w-16 h-16 rounded-2xl bg-red/60 text-sm font-bold">BRAKE</button><button data-k="up" class="w-16 h-16 rounded-2xl bg-green/60 text-sm font-bold text-crust">GAS</button></div></div>`);
  el.appendChild(pad); pad.querySelectorAll('[data-k]').forEach(bn => { const k = bn.dataset.k; bn.addEventListener('pointerdown', e => { e.preventDefault(); touch[k] = true; }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => bn.addEventListener(ev, () => touch[k] = false)); });
  el.appendChild(OS.h(`<div class="absolute bottom-2 left-1/2 -translate-x-1/2 font-mono text-[10px] text-text/60 pointer-events-none hidden sm:block">↑/W gas · ↓/S brake · ←→/AD steer · stay on the asphalt</div>`));
  // 3D view (three.js). Falls back to the 2D view if WebGL or the CDN is unavailable.
  let r3d = null; const camBtn = OS.h(`<button class="absolute top-[92px] left-2 chip !bg-crust/80 z-[5] hidden">🎥 <span>camera</span> <span class="text-overlay">(C)</span></button>`); el.appendChild(camBtn);
  const loading = OS.h(`<div class="absolute top-2 left-1/2 -translate-x-1/2 chip !bg-crust/80 z-[5]">loading 3D…</div>`); el.appendChild(loading);
  const cycle = () => { if (r3d) camBtn.children[0].textContent = r3d.cycleCam(); };
  camBtn.onclick = cycle; const ck = e => { if (e.key.toLowerCase() === 'c' && OS.isActive('arcade')) cycle(); }; addEventListener('keydown', ck);
  if (OS.F1_3D && OS.three) OS.three().then(THREE => { if (!alive) return; try { r3d = OS.F1_3D(THREE, T, el); cv.style.pointerEvents = 'none'; camBtn.classList.remove('hidden'); camBtn.children[0].textContent = r3d.camName(); } catch (e) { console.warn('3D unavailable, using 2D', e); } loading.remove(); }).catch(() => loading.remove());
  else loading.remove();
  reset(); let alive = true, last = now();
  (function loop() { if (!alive) return; const t = now(), dt = Math.min(3, (t - last) / 16.67); last = t; step(dt); draw(); requestAnimationFrame(loop); })();
  api.expose({ get G() { return G; }, step, draw, T, touch, get r3d() { return r3d; } });
  return () => { alive = false; ro.disconnect(); removeEventListener('keydown', ck); r3d && r3d.dispose(); };
}

/* ======================= LIGHTS OUT (reaction) ======================= */
function lightsOut(el) {
  el.innerHTML = `<div class="h-full grid place-items-center p-4 text-center select-none" data-zone><div class="w-full max-w-md">
    <div class="grid grid-cols-5 gap-3 p-4 rounded-2xl bg-crust/80">${'<div class="light"></div>'.repeat(5)}</div>
    <div data-msg class="mt-5 text-xl font-extrabold">Click / tap / Space to start</div><div data-sub class="mt-1 font-mono text-[12px] text-overlay">react when all five go out · best: ${best('react').best ? best('react').best + ' ms' : '—'}</div></div></div>`;
  const L = el.querySelectorAll('.light'), msg = el.querySelector('[data-msg]'), sub = el.querySelector('[data-sub]'); let st = 'idle', tm = [], tOut = 0;
  const clear = () => { tm.forEach(clearTimeout); tm = []; };
  const act = () => {
    if (st === 'idle' || st === 'done') { st = 'arming'; L.forEach(l => l.classList.remove('on')); msg.textContent = 'Wait for it…'; sub.textContent = 'lights out = go';
      for (let i = 0; i < 5; i++) tm.push(setTimeout(() => L[i].classList.add('on'), 900 * (i + 1)));
      tm.push(setTimeout(() => { L.forEach(l => l.classList.remove('on')); tOut = now(); st = 'go'; }, 4500 + 400 + Math.random() * 2200)); }
    else if (st === 'arming') { clear(); st = 'done'; L.forEach(l => l.classList.remove('on')); msg.textContent = '🚩 JUMP START'; sub.textContent = 'drive-through penalty. click to retry'; }
    else if (st === 'go') { const ms = Math.round(now() - tOut), b = best('react', ms); st = 'done';
      msg.textContent = `${ms} ms ${ms < 200 ? '🏆 F1-driver fast' : ms < 260 ? '🟢 race-ready' : ms < 350 ? '🟡 solid' : '🐢 pit-lane speed'}`; sub.textContent = `best: ${b.best} ms${b.isNew ? ' (new!)' : ''} · F1 drivers ≈ 200 ms · click to go again`; OS.log(`reaction time ${ms}ms`); }
  };
  const z = el.querySelector('[data-zone]'); z.onpointerdown = act; const kd = e => { if (e.key === ' ' && OS.isActive('arcade')) act(); }; addEventListener('keydown', kd);
  return () => { clear(); removeEventListener('keydown', kd); };
}

/* ======================= PACKET SNAKE ======================= */
function packetSnake(el, api) {
  const { cv, ctx, st, ro } = canvasIn(el); const C = 20; let S, dir, nd, food, walls, score, dead, acc = 0, speed;
  const cols = () => Math.max(10, Math.floor(st.W / C)), rows = () => Math.max(8, Math.floor((st.H - 30) / C));
  const free = () => { let p; do p = [Math.floor(Math.random() * cols()), Math.floor(Math.random() * rows())]; while (S.some(s => s[0] === p[0] && s[1] === p[1]) || walls.some(w => w[0] === p[0] && w[1] === p[1])); return p; };
  const reset = () => { S = [[5, 5], [4, 5], [3, 5]]; dir = [1, 0]; nd = [1, 0]; walls = []; score = 0; dead = false; speed = 7; food = free(); api.overlay(null); };
  const kd = e => { if (!OS.isActive('arcade')) return; const m = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] }[e.key.toLowerCase()]; if (m && (m[0] !== -dir[0] || m[1] !== -dir[1])) nd = m; };
  addEventListener('keydown', kd);
  let sx, sy; cv.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; }); cv.addEventListener('pointerup', e => { const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return; const m = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]; if (m[0] !== -dir[0] || m[1] !== -dir[1]) nd = m; });
  const tick = () => { if (dead) return; dir = nd; const h = [S[0][0] + dir[0], S[0][1] + dir[1]];
    if (h[0] < 0 || h[1] < 0 || h[0] >= cols() || h[1] >= rows() || S.some(s => s[0] === h[0] && s[1] === h[1]) || walls.some(w => w[0] === h[0] && w[1] === h[1])) { dead = true; const b = best('snake', score, false);
      api.overlay(`<div class="text-4xl">💥</div><div class="text-xl font-extrabold mt-1">Connection reset by peer</div><div class="font-mono text-[12px] mt-1 text-overlay">${score} packets delivered · best ${b.best}</div><div class="mt-4 flex gap-2 justify-center"><button data-again class="chip !bg-mauve !text-crust font-bold">↻ reconnect</button><button data-menu class="chip">← games</button></div>`, o => { o.querySelector('[data-again]').onclick = reset; o.querySelector('[data-menu]').onclick = api.menu; }); return; }
    S.unshift(h); if (h[0] === food[0] && h[1] === food[1]) { score++; speed = Math.min(16, speed + .4); food = free(); if (score % 4 === 0) walls.push(free()); } else S.pop(); };
  const draw = () => { const { W, H } = st; ctx.fillStyle = '#11111b'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#181825'; for (let x = 0; x < cols(); x++) for (let y = 0; y < rows(); y++) if ((x + y) % 2) ctx.fillRect(x * C, y * C, C, C);
    ctx.font = `${C - 4}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('📦', food[0] * C + C / 2, food[1] * C + C / 2 + 1); walls.forEach(w => ctx.fillText('🧱', w[0] * C + C / 2, w[1] * C + C / 2 + 1));
    S.forEach((s, i) => { ctx.fillStyle = i ? `hsl(${265 - i * 4},80%,${75 - Math.min(30, i)}%)` : '#a6e3a1'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(s[0] * C + 1, s[1] * C + 1, C - 2, C - 2, 6) : ctx.rect(s[0] * C + 1, s[1] * C + 1, C - 2, C - 2); ctx.fill(); });
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.font = '600 12px JetBrains Mono'; ctx.fillStyle = '#a6adc8'; ctx.fillText(`packets: ${score}  ·  firewalls: ${walls.length}  ·  arrows / swipe`, 8, H - 10); };
  // 3D view (three.js). Falls back to the 2D view if WebGL or the CDN is unavailable.
  let r3d = null; const camBtn = OS.h(`<button class="absolute top-[92px] left-2 chip !bg-crust/80 z-[5] hidden">🎥 <span>camera</span> <span class="text-overlay">(C)</span></button>`); el.appendChild(camBtn);
  const loading = OS.h(`<div class="absolute top-2 left-1/2 -translate-x-1/2 chip !bg-crust/80 z-[5]">loading 3D…</div>`); el.appendChild(loading);
  const cycle = () => { if (r3d) camBtn.children[0].textContent = r3d.cycleCam(); };
  camBtn.onclick = cycle; const ck = e => { if (e.key.toLowerCase() === 'c' && OS.isActive('arcade')) cycle(); }; addEventListener('keydown', ck);
  if (OS.F1_3D && OS.three) OS.three().then(THREE => { if (!alive) return; try { r3d = OS.F1_3D(THREE, T, el); cv.style.pointerEvents = 'none'; camBtn.classList.remove('hidden'); camBtn.children[0].textContent = r3d.camName(); } catch (e) { console.warn('3D unavailable, using 2D', e); } loading.remove(); }).catch(() => loading.remove());
  else loading.remove();
  reset(); let alive = true, last = now();
  (function loop() { if (!alive) return; const t = now(); acc += (t - last) / 1000; last = t; if (acc > 1 / speed) { acc = 0; tick(); } draw(); requestAnimationFrame(loop); })();
  return () => { alive = false; ro.disconnect(); removeEventListener('keydown', kd); };
}

/* ======================= WHACK-A-BUG ======================= */
function whack(el, api) {
  el.innerHTML = `<div class="h-full flex flex-col items-center justify-center p-4 select-none"><div class="font-mono text-[12px] text-overlay mb-3"><span data-s>score 0</span> · <span data-t>30s</span> · whack 🐛, never whack Kubi 🐕</div>
    <div class="grid grid-cols-3 gap-3 w-full max-w-[340px]">${Array.from({ length: 9 }, (_, i) => `<button data-h="${i}" class="aspect-square rounded-2xl bg-surface/70 border-b-4 border-crust relative overflow-hidden text-4xl"><span class="absolute inset-x-0 bottom-1 text-[9px] font-mono text-overlay">node-${i + 1}</span><span data-m class="block transition-transform duration-150 translate-y-full"></span></button>`).join('')}</div></div>`;
  let score = 0, left = 30, alive = true; const holes = [...el.querySelectorAll('[data-h]')];
  const pop = () => { if (!alive) return; const h = OS.rand(holes), m = h.querySelector('[data-m]'); if (m.dataset.v) return setTimeout(pop, 100); const v = Math.random() < .15 ? '🐕' : Math.random() < .1 ? '🪲' : '🐛'; m.dataset.v = v; m.textContent = v; m.classList.remove('translate-y-full');
    setTimeout(() => { if (m.dataset.v === v) { m.dataset.v = ''; m.classList.add('translate-y-full'); } }, Math.max(450, 1100 - (30 - left) * 20)); setTimeout(pop, Math.max(260, 700 - (30 - left) * 14)); };
  holes.forEach(h => h.onpointerdown = () => { const m = h.querySelector('[data-m]'), v = m.dataset.v; if (!v || !alive) return; m.dataset.v = ''; m.textContent = v === '🐕' ? '😢' : '💥';
    score += v === '🐕' ? -5 : v === '🪲' ? 3 : 1; if (v === '🐕') OS.say('OW! I\'m on YOUR side! 🐕'); el.querySelector('[data-s]').textContent = 'score ' + score; setTimeout(() => m.classList.add('translate-y-full'), 180); });
  const iv = setInterval(() => { left--; el.querySelector('[data-t]').textContent = left + 's'; if (left <= 0) { alive = false; clearInterval(iv); const b = best('whack', score, false);
    api.overlay(`<div class="text-4xl">🐛</div><div class="text-xl font-extrabold mt-1">Sprint over: ${score} points</div><div class="font-mono text-[12px] mt-1 text-overlay">best ${b.best}${b.isNew ? ' (new!)' : ''} · that's ${score} fewer tickets in the backlog</div><div class="mt-4 flex gap-2 justify-center"><button data-again class="chip !bg-mauve !text-crust font-bold">↻ next sprint</button><button data-menu class="chip">← games</button></div>`, o => { o.querySelector('[data-again]').onclick = () => api.play('whack'); o.querySelector('[data-menu]').onclick = api.menu; }); } }, 1000);
  setTimeout(pop, 500);
  return () => { alive = false; clearInterval(iv); };
}

const GAMES = [
  { id: 'race', name: 'F1 Grand Prix', icon: '🏎️', color: '#e0112b', desc: '3 laps, 5 cars, real start lights, 3 camera angles. Racing in 3D at the Kathmandu International Circuit.', start: f1Game, hero: true },
  { id: 'lights', name: 'Lights Out', icon: '🚦', color: '#f38ba8', desc: 'F1 reaction test. Beat 200 ms.', start: lightsOut },
  { id: 'snake', name: 'Packet Snake', icon: '🐍', color: '#a6e3a1', desc: 'Deliver packets, dodge firewalls.', start: packetSnake },
  { id: 'whack', name: 'Whack-a-Bug', icon: '🐛', color: '#f9e2af', desc: '30-second sprint. Don\'t whack the dog.', start: whack }
];
OS.GAMES = GAMES;

OS.app({ id: 'arcade', title: 'Arcade', icon: '🏎️', label: 'Arcade', sub: 'F1 + games', color: '#f38ba8', order: 40, w: 880, h: 580, bodyCls: 'bg-crust',
  onArgs(win, a) { if (a.game) win._play(a.game); },
  render(b, win, args) {
    b.innerHTML = `<div class="h-full flex flex-col"><div class="flex items-center gap-2 px-3 py-1.5 border-b border-surface text-[12px]"><button data-menu class="chip">← games</button><span data-title class="font-mono text-overlay truncate">arcade</span></div>
      <div class="relative flex-1 min-h-0"><div data-stage class="absolute inset-0"></div><div data-ov class="hidden absolute inset-0 bg-crust/80 grid place-items-center text-center p-4 z-10"></div></div></div>`;
    const stage = b.querySelector('[data-stage]'), ov = b.querySelector('[data-ov]'), title = b.querySelector('[data-title]'); let stop = null;
    const api = { overlay: (html, mount) => { if (!html) { ov.classList.add('hidden'); return; } ov.innerHTML = `<div>${html}</div>`; ov.classList.remove('hidden'); mount && mount(ov); }, menu: () => menu(), play: id => play(id), expose: o => win._game = o };
    const clean = () => { stop && stop(); stop = null; stage.innerHTML = ''; api.overlay(null); win._game = null; };
    const menu = () => { clean(); title.textContent = '~/games'; const [hero, ...rest] = GAMES;
      stage.innerHTML = `<div class="h-full overflow-auto p-4"><button data-g="${hero.id}" class="w-full text-left rounded-2xl p-5 relative overflow-hidden border border-red/40 hover:-translate-y-0.5 transition" style="background:linear-gradient(120deg,#e0112b33,#11111b 60%),repeating-linear-gradient(90deg,#fff1 0 20px,#0000 20px 40px)">
          <div class="text-5xl">${hero.icon}</div><div class="text-2xl font-extrabold mt-2">${hero.name}</div><div class="text-[13px] text-sub mt-1 max-w-md">${hero.desc}</div><div class="mt-3 chip inline-block !bg-red !text-crust font-bold">▶ lights out</div>
          <div class="absolute right-4 top-4 font-mono text-[11px] text-overlay text-right">best race<br/><b class="text-text">${best('f1race').best ? fmt(best('f1race').best) : '—'}</b></div></button>
        <div class="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">${rest.map(g => `<button data-g="${g.id}" class="text-left rounded-2xl p-4 bg-surface/50 hover:bg-surface border border-surface transition"><div class="text-3xl">${g.icon}</div><div class="font-bold mt-1">${g.name}</div><div class="text-[12px] text-overlay">${g.desc}</div></button>`).join('')}</div>
        <p class="mt-3 font-mono text-[10px] text-overlay">games live in apps/arcade.js → GAMES. high scores stay on your device.</p></div>`;
      stage.querySelectorAll('[data-g]').forEach(x => x.onclick = () => play(x.dataset.g)); };
    const play = id => { const g = GAMES.find(x => x.id === id); if (!g) return menu(); clean(); title.textContent = `${g.icon} ${g.name}`; stop = g.start(stage, api) || null; OS.log(`playing ${g.name}`); };
    b.querySelector('[data-menu]').onclick = menu; win._play = play; win.addEventListener('close', clean);
    if (args && args.game) play(args.game); else menu();
  } });
})();
