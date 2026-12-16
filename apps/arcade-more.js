/* apps/arcade-more.js — more Arcade games: Minesweeper, Merge Conflict (2048), Stack Overflow (falling blocks)
   and Firewall Breaker (brick breaker). Each one is a GAMES entry: start(el, api) returns a stop() function. */
(() => {
if (!OS.GAMES) return;
const now = () => performance.now();
const best = (k, v, lower = true) => { let b; try { b = +localStorage.getItem('arc_' + k) || null; } catch (e) {} if (v != null && (b == null || (lower ? v < b : v > b))) { try { localStorage.setItem('arc_' + k, v); } catch (e) {} return { best: v, isNew: true }; } return { best: b, isNew: false }; };
const active = () => OS.isActive('arcade');
const canvasIn = (el) => {
  const cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none'; el.appendChild(cv);
  const ctx = cv.getContext('2d'), st = { W: 0, H: 0 };
  const fit = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); st.W = r.width; st.H = r.height; cv.width = Math.max(1, st.W * d); cv.height = Math.max(1, st.H * d); ctx.setTransform(d, 0, 0, d, 0, 0); st.dirty = true; };
  const ro = new ResizeObserver(fit); ro.observe(cv); fit(); return { cv, ctx, st, ro };
};
const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); };
const endCard = (api, icon, title, line, again, againLabel = '↻ play again') => api.overlay(
  `<div class="text-4xl">${icon}</div><div class="text-xl font-extrabold mt-1">${title}</div><div class="font-mono text-[12px] mt-1 text-overlay">${line}</div><div class="mt-4 flex gap-2 justify-center"><button data-again class="chip !bg-mauve !text-crust font-bold">${againLabel}</button><button data-menu class="chip">← games</button></div>`,
  o => { o.querySelector('[data-again]').onclick = () => { api.overlay(null); again(); }; o.querySelector('[data-menu]').onclick = api.menu; });
const shell = (el, bar) => {
  el.innerHTML = `<div style="position:absolute;inset:0;display:flex;flex-direction:column"><div data-bar class="font-mono text-[12px]" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 10px">${bar}</div><div data-play style="position:relative;flex:1;min-height:0"></div></div>`;
  return { bar: el.querySelector('[data-bar]'), play: el.querySelector('[data-play]') };
};
// swipe helper: calls fn(dx, dy) with -1/0/1 for a clear swipe
const onSwipe = (cv, fn) => { let sx, sy; cv.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; }); cv.addEventListener('pointerup', e => { if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; Math.abs(dx) > Math.abs(dy) ? fn(Math.sign(dx), 0) : fn(0, Math.sign(dy)); }); };

/* ======================= MINESWEEPER ======================= */
const MS_LEVELS = { easy: { c: 9, r: 9, m: 10, label: 'Easy' }, medium: { c: 16, r: 16, m: 40, label: 'Medium' }, hard: { c: 30, r: 16, m: 99, label: 'Hard' } };
function minesweeper(el, api) {
  let lvl = 'easy';
  try { lvl = localStorage.getItem('arc_ms_level') || 'easy'; if (!MS_LEVELS[lvl]) lvl = 'easy'; } catch (e) {}
  const { bar, play } = shell(el, `${Object.entries(MS_LEVELS).map(([k, v]) => `<button data-lv="${k}" class="chip !text-[11px]">${v.label}</button>`).join('')}
    <span style="flex:1"></span><button data-flag class="chip !text-[11px]" title="Tap mode: dig or flag">⛏️ dig</button><span data-mines>💣 0</span><span data-time>⏱ 0</span><button data-face class="chip !text-[13px]" title="New game">🙂</button>`);
  const { cv, ctx, st, ro } = canvasIn(play);
  let C, R, M, cells, started, over, won, t0, tEnd, flagMode = false, hover = -1, boom = -1, opened, flags;
  const idx = (x, y) => y * C + x;
  const around = (i, f) => { const x = i % C, y = (i / C) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < C && ny < R) f(idx(nx, ny)); } };
  const reset = () => {
    const L = MS_LEVELS[lvl], tall = st.H > st.W * 1.15 && L.c > L.r; C = tall ? L.r : L.c; R = tall ? L.c : L.r; M = L.m;
    cells = Array.from({ length: C * R }, () => ({ mine: false, open: false, flag: false, n: 0 }));
    started = over = won = false; boom = -1; opened = 0; flags = 0; t0 = 0; tEnd = 0;
    bar.querySelectorAll('[data-lv]').forEach(b => { b.classList.toggle('!bg-mauve', b.dataset.lv === lvl); b.classList.toggle('!text-crust', b.dataset.lv === lvl); });
    face('🙂'); api.overlay(null);
  };
  const face = f => bar.querySelector('[data-face]').textContent = f;
  const layMines = safe => {
    const ban = new Set([safe]); around(safe, j => ban.add(j));
    let left = M; while (left > 0) { const i = Math.floor(Math.random() * C * R); if (cells[i].mine || ban.has(i)) continue; cells[i].mine = true; left--; }
    cells.forEach((c, i) => { let n = 0; around(i, j => n += cells[j].mine); c.n = n; });
  };
  const reveal = i => {
    const stack = [i];
    while (stack.length) { const k = stack.pop(), c = cells[k]; if (c.open || c.flag) continue; c.open = true; opened++; if (!c.mine && c.n === 0) around(k, j => { if (!cells[j].open) stack.push(j); }); }
  };
  const lose = i => { over = true; boom = i; tEnd = now(); face('😵'); cells.forEach(c => { if (c.mine) c.open = true; });
    setTimeout(() => endCard(api, '💥', 'Kaboom.', `${MS_LEVELS[lvl].label} · cleared ${Math.round(opened / (C * R - M) * 100)}% of the board`, reset, '↻ new board'), 700); };
  const checkWin = () => { if (opened !== C * R - M) return; over = won = true; tEnd = now(); face('😎'); cells.forEach(c => { if (c.mine) c.flag = true; }); flags = M;
    const secs = Math.round((tEnd - t0) / 100) / 10, b = best('ms_' + lvl, secs);
    setTimeout(() => endCard(api, '🏆', `Cleared in ${secs}s`, `${MS_LEVELS[lvl].label} best ${b.best}s${b.isNew ? ' (new!)' : ''}`, reset, '↻ new board'), 400); };
  const dig = i => {
    if (over) return; const c = cells[i];
    if (!started) { started = true; t0 = now(); layMines(i); }
    if (c.flag) return;
    if (c.open) { // chord: open the neighbours once the right number of flags are down
      if (!c.n) return; let f = 0; around(i, j => f += cells[j].flag); if (f !== c.n) return;
      let hit = -1; around(i, j => { if (!cells[j].open && !cells[j].flag) { if (cells[j].mine) hit = j; else reveal(j); } }); if (hit >= 0) { cells[hit].open = true; return lose(hit); }
      return checkWin();
    }
    if (c.mine) { c.open = true; return lose(i); }
    reveal(i); checkWin();
  };
  const flag = i => { if (over) return; const c = cells[i]; if (c.open) return; c.flag = !c.flag; flags += c.flag ? 1 : -1; };
  // layout
  let cs = 24, ox = 0, oy = 0;
  const layout = () => { cs = Math.floor(Math.min((st.W - 16) / C, (st.H - 16) / R)); cs = Math.max(12, Math.min(44, cs)); ox = Math.floor((st.W - cs * C) / 2); oy = Math.floor((st.H - cs * R) / 2); };
  const cellAt = e => { const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left - ox) / cs), y = Math.floor((e.clientY - r.top - oy) / cs); return x >= 0 && y >= 0 && x < C && y < R ? idx(x, y) : -1; };
  let pressT = null, pressI = -1, longDone = false;
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    const i = cellAt(e); if (i < 0) return;
    if (e.button === 2) { flag(i); return; }
    if (!over) face('😮'); pressI = i; longDone = false;
    clearTimeout(pressT); pressT = setTimeout(() => { if (pressI === i && !cells[i].open) { flag(i); longDone = true; navigator.vibrate && navigator.vibrate(20); } }, 380);
  });
  cv.addEventListener('pointerup', e => {
    clearTimeout(pressT); if (e.button === 2) return; const i = cellAt(e); if (!over) face('🙂');
    if (i < 0 || i !== pressI || longDone) { pressI = -1; return; } pressI = -1;
    if (flagMode && !cells[i].open) flag(i); else dig(i);
  });
  cv.addEventListener('pointermove', e => { hover = cellAt(e); if (pressI >= 0 && hover !== pressI) clearTimeout(pressT); });
  cv.addEventListener('pointerleave', () => { hover = -1; });
  bar.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { lvl = b.dataset.lv; try { localStorage.setItem('arc_ms_level', lvl); } catch (e) {} reset(); });
  bar.querySelector('[data-face]').onclick = reset;
  const fb = bar.querySelector('[data-flag]'); fb.onclick = () => { flagMode = !flagMode; fb.textContent = flagMode ? '🚩 flag' : '⛏️ dig'; };
  const kd = e => { if (!active()) return; if (e.key === 'f' || e.key === 'F') fb.onclick(); if (e.key === 'n' || e.key === 'N') reset(); };
  addEventListener('keydown', kd);
  const NUM = ['', '#5aa9ff', '#5fd38d', '#ff6b6b', '#b48cff', '#ff9f43', '#3fd6d0', '#e8e8e8', '#9a9a9a'];
  const draw = () => {
    const { W, H } = st; layout(); ctx.fillStyle = '#111114'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#0a0a0c'; rr(ctx, ox - 6, oy - 6, cs * C + 12, cs * R + 12, 10); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
      const i = idx(x, y), c = cells[i], px = ox + x * cs, py = oy + y * cs;
      if (c.open) {
        ctx.fillStyle = i === boom ? '#a8262f' : (x + y) % 2 ? '#24242b' : '#202027'; ctx.fillRect(px, py, cs, cs);
        if (c.mine) { ctx.font = `${cs * .62}px serif`; ctx.fillText('💣', px + cs / 2, py + cs / 2 + 1); }
        else if (c.n) { ctx.fillStyle = NUM[c.n]; ctx.font = `800 ${Math.round(cs * .58)}px JetBrains Mono, ui-monospace, monospace`; ctx.fillText(c.n, px + cs / 2, py + cs / 2 + 1); }
      } else {
        const hot = i === hover && !over;
        ctx.fillStyle = hot ? '#4b4b5c' : (x + y) % 2 ? '#3b3b4a' : '#373745'; ctx.fillRect(px, py, cs, cs);
        ctx.fillStyle = 'rgba(255,255,255,.09)'; ctx.fillRect(px, py, cs, 2); ctx.fillRect(px, py, 2, cs);
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(px, py + cs - 2, cs, 2); ctx.fillRect(px + cs - 2, py, 2, cs);
        if (c.flag) { ctx.font = `${cs * .6}px serif`; ctx.fillText('🚩', px + cs / 2, py + cs / 2 + 1); }
        if (over && c.flag && !c.mine) { ctx.strokeStyle = '#ff5a6a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px + 4, py + 4); ctx.lineTo(px + cs - 4, py + cs - 4); ctx.stroke(); }
      }
    }
    bar.querySelector('[data-mines]').textContent = `💣 ${M - flags}`;
    bar.querySelector('[data-time]').textContent = `⏱ ${started ? Math.floor(((over ? tEnd : now()) - t0) / 1000) : 0}`;
  };
  let alive = true; reset(); (function loop() { if (!alive) return; draw(); requestAnimationFrame(loop); })();
  return () => { alive = false; ro.disconnect(); clearTimeout(pressT); removeEventListener('keydown', kd); };
}

/* ======================= MERGE CONFLICT (2048) ======================= */
function mergeConflict(el, api) {
  const { bar, play } = shell(el, `<span data-score>score 0</span><span data-best class="text-overlay">best 0</span><span style="flex:1"></span><span class="text-overlay">arrows / WASD / swipe</span><button data-undo class="chip !text-[11px]">↶ revert</button><button data-new class="chip !text-[11px]">↻ new</button>`);
  const { cv, ctx, st, ro } = canvasIn(play);
  const N = 4; let tiles, score, over, wonShown, idc = 0, anim = 0, undo = null;
  const at = (x, y) => tiles.find(t => !t.gone && t.x === x && t.y === y);
  const spawn = () => { const free = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!at(x, y)) free.push([x, y]); if (!free.length) return; const [x, y] = free[Math.floor(Math.random() * free.length)]; tiles.push({ id: idc++, x, y, px: x, py: y, v: Math.random() < .9 ? 2 : 4, born: now() }); };
  const reset = () => { tiles = []; score = 0; over = false; wonShown = false; undo = null; spawn(); spawn(); api.overlay(null); upd(); };
  const upd = () => { bar.querySelector('[data-score]').textContent = 'score ' + score; bar.querySelector('[data-best]').textContent = 'best ' + (best('2048', score, false).best || 0); };
  const snapshot = () => ({ tiles: tiles.filter(t => !t.gone).map(t => ({ ...t, px: t.x, py: t.y, merged: 0, born: 0 })), score });
  const canMove = () => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const t = at(x, y); if (!t) return true; const r = at(x + 1, y), d = at(x, y + 1); if ((r && r.v === t.v) || (d && d.v === t.v)) return true; } return false; };
  const move = (dx, dy) => {
    if (over) return; const snap = snapshot();
    tiles = tiles.filter(t => !t.gone); tiles.forEach(t => { t.px = t.x; t.py = t.y; t.merged = 0; });
    let moved = false; const order = [0, 1, 2, 3]; if (dx > 0 || dy > 0) order.reverse();
    for (const a of order) for (const b of order) {
      const x = dx ? a : b, y = dy ? a : b, t = at(x, y); if (!t) continue;
      let nx = x, ny = y;
      while (true) { const tx = nx + dx, ty = ny + dy; if (tx < 0 || ty < 0 || tx >= N || ty >= N) break; const o = at(tx, ty); if (!o) { nx = tx; ny = ty; continue; } if (o.v === t.v && !o.merged && !t.merged) { nx = tx; ny = ty; t.gone = true; o.v *= 2; o.merged = now(); score += o.v; } break; }
      if (nx !== x || ny !== y) { t.x = nx; t.y = ny; moved = true; }
    }
    if (!moved) return; undo = snap; anim = now(); spawn(); upd();
    const top = Math.max(...tiles.filter(t => !t.gone).map(t => t.v));
    if (top >= 2048 && !wonShown) { wonShown = true; const b = best('2048', score, false); setTimeout(() => api.overlay(`<div class="text-4xl">🚀</div><div class="text-xl font-extrabold mt-1">2048! Shipped to prod.</div><div class="font-mono text-[12px] mt-1 text-overlay">score ${score} · best ${b.best}</div><div class="mt-4 flex gap-2 justify-center"><button data-go class="chip !bg-mauve !text-crust font-bold">keep merging</button><button data-menu class="chip">← games</button></div>`, o => { o.querySelector('[data-go]').onclick = () => api.overlay(null); o.querySelector('[data-menu]').onclick = api.menu; }), 250); }
    if (!canMove()) { over = true; const b = best('2048', score, false); setTimeout(() => endCard(api, '🧱', 'Merge conflict!', `no moves left · score ${score} · best ${b.best}${b.isNew ? ' (new!)' : ''}`, reset, '↻ git reset --hard'), 400); }
  };
  const kd = e => { if (!active()) return; const m = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] }[e.key.toLowerCase()]; if (m) { e.preventDefault(); move(m[0], m[1]); } if (e.key.toLowerCase() === 'z' && undo) bar.querySelector('[data-undo]').onclick(); };
  addEventListener('keydown', kd); onSwipe(cv, move);
  bar.querySelector('[data-new]').onclick = reset;
  bar.querySelector('[data-undo]').onclick = () => { if (!undo || over) return; tiles = undo.tiles; score = undo.score; undo = null; anim = 0; upd(); };
  const COL = { 2: ['#2e2e38', '#e8e8ee'], 4: ['#38384a', '#e8e8ee'], 8: ['#5a3d8f', '#fff'], 16: ['#6d43b8', '#fff'], 32: ['#8a4fd6', '#fff'], 64: ['#b04fd6', '#fff'], 128: ['#d6568f', '#fff'], 256: ['#e8645a', '#fff'], 512: ['#f08a3c', '#1a1a1a'], 1024: ['#f2b53c', '#1a1a1a'], 2048: ['#57d98b', '#111'] };
  const LABEL = { 2: 'commit', 4: 'commit', 8: 'branch', 16: 'PR', 32: 'review', 64: 'merge', 128: 'build', 256: 'test', 512: 'stage', 1024: 'canary', 2048: 'prod' };
  const draw = () => {
    const { W, H } = st, t = now(), k = anim ? Math.min(1, (t - anim) / 110) : 1, e = 1 - (1 - k) * (1 - k);
    ctx.fillStyle = '#111114'; ctx.fillRect(0, 0, W, H);
    const S = Math.min(W - 20, H - 20, 460), gap = S * .025, cs = (S - gap * (N + 1)) / N, ox = (W - S) / 2, oy = (H - S) / 2;
    ctx.fillStyle = '#1c1c24'; rr(ctx, ox, oy, S, S, 12); ctx.fill();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { ctx.fillStyle = '#25252f'; rr(ctx, ox + gap + x * (cs + gap), oy + gap + y * (cs + gap), cs, cs, 8); ctx.fill(); }
    const list = tiles.filter(tt => !tt.gone || k < 1).sort((a, b) => (a.gone ? 0 : 1) - (b.gone ? 0 : 1));
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const tt of list) {
      const gx = tt.px + (tt.x - tt.px) * e, gy = tt.py + (tt.y - tt.py) * e;
      let sc = 1; if (tt.born && t - tt.born < 140 && k >= 1) sc = .4 + .6 * ((t - tt.born) / 140); if (tt.born && t - tt.born < 110) sc = .4;
      if (tt.merged && t - tt.merged < 220 && k >= 1) sc = 1 + .12 * Math.sin((t - tt.merged) / 220 * Math.PI);
      const c = COL[tt.v] || ['#57d98b', '#111'], px = ox + gap + gx * (cs + gap) + cs * (1 - sc) / 2, py = oy + gap + gy * (cs + gap) + cs * (1 - sc) / 2, w = cs * sc;
      ctx.fillStyle = c[0]; rr(ctx, px, py, w, w, 8); ctx.fill();
      ctx.fillStyle = c[1]; const digits = String(tt.v).length; ctx.font = `800 ${w * (digits < 3 ? .4 : digits < 4 ? .32 : .26)}px system-ui`; ctx.fillText(tt.v, px + w / 2, py + w * .44);
      ctx.globalAlpha = .7; ctx.font = `600 ${w * .12}px JetBrains Mono, monospace`; ctx.fillText(LABEL[tt.v] || 'legend', px + w / 2, py + w * .8); ctx.globalAlpha = 1;
    }
  };
  let alive = true; reset(); (function loop() { if (!alive) return; draw(); requestAnimationFrame(loop); })();
  return () => { alive = false; ro.disconnect(); removeEventListener('keydown', kd); };
}

/* ======================= STACK OVERFLOW (falling blocks) ======================= */
const PIECES = {
  I: { c: '#3fd6d0', s: [[0, 1], [1, 1], [2, 1], [3, 1]] }, O: { c: '#f2c94c', s: [[1, 0], [2, 0], [1, 1], [2, 1]] }, T: { c: '#b48cff', s: [[1, 0], [0, 1], [1, 1], [2, 1]] },
  S: { c: '#5fd38d', s: [[1, 0], [2, 0], [0, 1], [1, 1]] }, Z: { c: '#ff6b6b', s: [[0, 0], [1, 0], [1, 1], [2, 1]] }, J: { c: '#5aa9ff', s: [[0, 0], [0, 1], [1, 1], [2, 1]] }, L: { c: '#ff9f43', s: [[2, 0], [0, 1], [1, 1], [2, 1]] }
};
function stackOverflow(el, api) {
  const touch = matchMedia('(pointer: coarse)').matches;
  const { bar, play } = shell(el, `<span data-score>score 0</span><span data-lines class="text-overlay">lines 0</span><span data-level class="text-overlay">lvl 1</span><span style="flex:1"></span><span class="text-overlay">${touch ? 'buttons below' : '←→ move · ↑ rotate · ↓ soft · space drop · C hold · P pause'}</span>`);
  const { cv, ctx, st, ro } = canvasIn(play);
  const BW = 10, BH = 20; let board, cur, next, hold, held, bag, score, lines, level, over, paused, acc, lockT, last, flash = [];
  const newBag = () => { const b = Object.keys(PIECES); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const take = () => { if (bag.length < 4) bag.push(...newBag()); return bag.shift(); };
  const make = k => ({ k, cells: PIECES[k].s.map(p => [...p]), x: 3, y: k === 'I' ? -1 : 0 });
  const fits = (cells, x, y) => cells.every(([cx, cy]) => { const bx = x + cx, by = y + cy; return bx >= 0 && bx < BW && by < BH && (by < 0 || !board[by][bx]); });
  const rotate = (dir) => {
    if (cur.k === 'O') return; const n = cur.k === 'I' ? 4 : 3;
    const cells = cur.cells.map(([x, y]) => dir > 0 ? [n - 1 - y, x] : [y, n - 1 - x]);
    for (const [kx, ky] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [-1, -1], [1, -1]]) if (fits(cells, cur.x + kx, cur.y + ky)) { cur.cells = cells; cur.x += kx; cur.y += ky; lockT = 0; return; }
  };
  const spawnNext = () => { cur = make(next); next = take(); held = false; lockT = 0; if (!fits(cur.cells, cur.x, cur.y)) gameOver(); };
  const reset = () => { board = Array.from({ length: BH }, () => Array(BW).fill(null)); bag = newBag(); next = take(); hold = null; score = 0; lines = 0; level = 1; over = false; paused = false; acc = 0; flash = []; spawnNext(); api.overlay(null); hud(); };
  const hud = () => { bar.querySelector('[data-score]').textContent = 'score ' + score; bar.querySelector('[data-lines]').textContent = 'lines ' + lines; bar.querySelector('[data-level]').textContent = 'lvl ' + level; };
  const gravity = () => Math.max(55, 800 * Math.pow(.83, level - 1));
  const lock = () => {
    for (const [cx, cy] of cur.cells) { const by = cur.y + cy; if (by < 0) return gameOver(); board[by][cur.x + cx] = PIECES[cur.k].c; }
    const full = []; for (let y = 0; y < BH; y++) if (board[y].every(Boolean)) full.push(y);
    if (full.length) { flash = full.map(y => ({ y, t: now() })); for (const y of full) { board.splice(y, 1); board.unshift(Array(BW).fill(null)); }
      lines += full.length; score += [0, 100, 300, 500, 800][full.length] * level; level = 1 + Math.floor(lines / 10); }
    hud(); spawnNext();
  };
  const gameOver = () => { if (over) return; over = true; const b = best('stack', score, false);
    setTimeout(() => endCard(api, '📚', 'Stack overflow!', `${lines} lines · score ${score} · best ${b.best}${b.isNew ? ' (new!)' : ''}`, reset, '↻ clear the stack'), 300); };
  const shift = d => { if (fits(cur.cells, cur.x + d, cur.y)) { cur.x += d; lockT = 0; } };
  const soft = () => { if (fits(cur.cells, cur.x, cur.y + 1)) { cur.y++; score += 1; acc = 0; hud(); } };
  const hard = () => { let n = 0; while (fits(cur.cells, cur.x, cur.y + 1)) { cur.y++; n++; } score += n * 2; lock(); };
  const doHold = () => { if (held) return; const k = cur.k; if (hold) { cur = make(hold); } else spawnNext(); hold = k; held = true; };
  const act = a => { if (over) return; if (a === 'pause') { paused = !paused; return; } if (paused) return; ({ left: () => shift(-1), right: () => shift(1), down: soft, rot: () => rotate(1), ccw: () => rotate(-1), drop: hard, hold: doHold })[a](); };
  const kd = e => { if (!active()) return; const a = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowdown: 'down', s: 'down', arrowup: 'rot', w: 'rot', x: 'rot', z: 'ccw', ' ': 'drop', c: 'hold', shift: 'hold', p: 'pause', escape: 'pause' }[e.key.toLowerCase()]; if (!a) return; e.preventDefault(); if (e.repeat && (a === 'drop' || a === 'rot' || a === 'ccw' || a === 'hold')) return; act(a); };
  addEventListener('keydown', kd);
  if (touch) { // on-screen pad
    const pad = document.createElement('div'); pad.style.cssText = 'position:absolute;left:0;right:0;bottom:6px;display:flex;justify-content:center;gap:8px;z-index:2';
    pad.innerHTML = [['left', '◀'], ['rot', '⟳'], ['down', '▼'], ['drop', '⤓'], ['hold', 'hold'], ['right', '▶']].map(([a, l]) => `<button data-a="${a}" class="chip" style="min-width:46px;min-height:42px;font-size:16px;touch-action:none">${l}</button>`).join('');
    play.appendChild(pad);
    pad.querySelectorAll('[data-a]').forEach(b => { let iv; const go = e => { e.preventDefault(); act(b.dataset.a); if (['left', 'right', 'down'].includes(b.dataset.a)) iv = setInterval(() => act(b.dataset.a), 110); }; b.addEventListener('pointerdown', go); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => clearInterval(iv))); });
  }
  const cell = (x, y, s, col, ghost) => {
    if (ghost) { ctx.strokeStyle = col; ctx.globalAlpha = .45; ctx.lineWidth = 2; ctx.strokeRect(x + 2, y + 2, s - 4, s - 4); ctx.globalAlpha = 1; return; }
    ctx.fillStyle = col; ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(x + 1, y + 1, s - 2, 3); ctx.fillRect(x + 1, y + 1, 3, s - 2);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(x + 1, y + s - 4, s - 2, 3); ctx.fillRect(x + s - 4, y + 1, 3, s - 2);
  };
  const mini = (k, x, y, s, label) => {
    ctx.fillStyle = '#9a9aa8'; ctx.font = '600 11px JetBrains Mono, monospace'; ctx.textAlign = 'left'; ctx.fillText(label, x, y - 6);
    ctx.fillStyle = '#18181f'; rr(ctx, x, y, s * 4.6, s * 3, 6); ctx.fill(); if (!k) return;
    const p = PIECES[k], w = Math.max(...p.s.map(c => c[0])) + 1, h = Math.max(...p.s.map(c => c[1])) + 1 - Math.min(...p.s.map(c => c[1])), my = Math.min(...p.s.map(c => c[1]));
    for (const [cx, cy] of p.s) cell(x + (s * 4.6 - w * s) / 2 + cx * s, y + (s * 3 - h * s) / 2 + (cy - my) * s, s, p.c);
  };
  const draw = () => {
    const { W, H } = st, t = now(); ctx.fillStyle = '#111114'; ctx.fillRect(0, 0, W, H);
    const avail = H - (touch ? 62 : 12), s = Math.floor(Math.min(avail / BH, (W - 150) / BW, 32)), bw = s * BW, bh = s * BH, ox = Math.floor((W - bw) / 2) - (W > bw + 300 ? 40 : 0), oy = Math.floor((avail - bh) / 2) + 4;
    ctx.fillStyle = '#0a0a0c'; ctx.fillRect(ox - 4, oy - 4, bw + 8, bh + 8);
    ctx.fillStyle = '#16161c'; ctx.fillRect(ox, oy, bw, bh);
    ctx.strokeStyle = '#1f1f27'; ctx.lineWidth = 1; for (let x = 1; x < BW; x++) { ctx.beginPath(); ctx.moveTo(ox + x * s + .5, oy); ctx.lineTo(ox + x * s + .5, oy + bh); ctx.stroke(); } for (let y = 1; y < BH; y++) { ctx.beginPath(); ctx.moveTo(ox, oy + y * s + .5); ctx.lineTo(ox + bw, oy + y * s + .5); ctx.stroke(); }
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) if (board[y][x]) cell(ox + x * s, oy + y * s, s, board[y][x]);
    if (!over) {
      let gy = cur.y; while (fits(cur.cells, cur.x, gy + 1)) gy++;
      for (const [cx, cy] of cur.cells) if (gy + cy >= 0) cell(ox + (cur.x + cx) * s, oy + (gy + cy) * s, s, PIECES[cur.k].c, true);
      for (const [cx, cy] of cur.cells) if (cur.y + cy >= 0) cell(ox + (cur.x + cx) * s, oy + (cur.y + cy) * s, s, PIECES[cur.k].c);
    }
    flash = flash.filter(f => t - f.t < 250); for (const f of flash) { ctx.fillStyle = `rgba(255,255,255,${.6 * (1 - (t - f.t) / 250)})`; ctx.fillRect(ox, oy + f.y * s, bw, s); }
    const ms = Math.max(10, Math.floor(s * .6)), sx = ox + bw + 16;
    if (sx + ms * 4.6 < W) { mini(next, sx, oy + 18, ms, 'NEXT'); mini(hold, sx, oy + 18 + ms * 3 + 34, ms, 'HOLD'); }
    if (paused) { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(ox, oy, bw, bh); ctx.fillStyle = '#fff'; ctx.font = '800 20px system-ui'; ctx.textAlign = 'center'; ctx.fillText('PAUSED', ox + bw / 2, oy + bh / 2); }
  };
  let alive = true; reset(); last = now();
  (function loop() {
    if (!alive) return; const t = now(), dt = Math.min(100, t - last); last = t;
    if (!over && !paused && active()) {
      acc += dt;
      const grounded = !fits(cur.cells, cur.x, cur.y + 1);
      if (grounded) { lockT += dt; if (lockT > 480) lock(); } else if (acc > gravity()) { acc = 0; cur.y++; }
    }
    draw(); requestAnimationFrame(loop);
  })();
  return () => { alive = false; ro.disconnect(); removeEventListener('keydown', kd); };
}

/* ======================= FIREWALL BREAKER (brick breaker) ======================= */
function firewallBreaker(el, api) {
  const { bar, play } = shell(el, `<span data-score>score 0</span><span data-lives>❤️❤️❤️</span><span data-level class="text-overlay">firewall 1</span><span style="flex:1"></span><span class="text-overlay">mouse / drag / ←→ · click or space to launch</span>`);
  const { cv, ctx, st, ro } = canvasIn(play);
  let pad, balls, bricks, drops, score, lives, level, over, held, sparks = [];
  const G = { W: 480, H: 600 }; // logical playfield, scaled to fit
  const ROWC = ['#ff6b6b', '#ff9f43', '#f2c94c', '#5fd38d', '#3fd6d0', '#5aa9ff', '#b48cff'];
  const build = () => {
    bricks = []; const rows = Math.min(7, 4 + level), cols = 10, bw = (G.W - 40) / cols, bh = 20;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (level % 3 === 2 && (r + c) % 4 === 0) continue; // patterns on some levels
      if (level % 3 === 0 && Math.abs(c - 4.5) < r * .6 - 1) continue;
      const hp = r < Math.floor(level / 2) ? 2 : 1, steel = level >= 3 && r === 0 && c % 3 === 1;
      bricks.push({ x: 20 + c * bw, y: 70 + r * (bh + 6), w: bw - 4, h: bh, hp: steel ? 99 : hp, max: hp, steel, col: ROWC[r % ROWC.length] });
    }
  };
  const newBall = () => ({ x: pad.x, y: pad.y - 12, vx: 0, vy: 0, r: 7, stuck: true });
  const reset = () => { score = 0; lives = 3; level = 1; over = false; drops = []; pad = { x: G.W / 2, y: G.H - 40, w: 90, wide: 0 }; balls = [newBall()]; build(); api.overlay(null); hud(); };
  const hud = () => { bar.querySelector('[data-score]').textContent = 'score ' + score; bar.querySelector('[data-lives]').textContent = '❤️'.repeat(Math.max(0, lives)) || '—'; bar.querySelector('[data-level]').textContent = 'firewall ' + level; };
  const launch = () => { for (const b of balls) if (b.stuck) { b.stuck = false; const a = -Math.PI / 2 + (Math.random() - .5) * .6, sp = speed(); b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; } };
  const speed = () => 330 + level * 25;
  // input
  let view = { s: 1, ox: 0, oy: 0 };
  const toG = e => { const r = cv.getBoundingClientRect(); return (e.clientX - r.left - view.ox) / view.s; };
  cv.addEventListener('pointermove', e => { pad.x = toG(e); });
  cv.addEventListener('pointerdown', e => { pad.x = toG(e); launch(); });
  const kd = e => { if (!active()) return; if (e.key === ' ') { e.preventDefault(); launch(); } };
  addEventListener('keydown', kd);
  const keys = {}; const kd2 = e => { if (active()) keys[e.key] = true; }, ku = e => { keys[e.key] = false; }; addEventListener('keydown', kd2); addEventListener('keyup', ku);
  const burst = (x, y, col) => { for (let i = 0; i < 10; i++) sparks.push({ x, y, vx: (Math.random() - .5) * 260, vy: (Math.random() - .5) * 260, t: .5, col }); };
  const step = dt => {
    if (keys.ArrowLeft || keys.a) pad.x -= 520 * dt; if (keys.ArrowRight || keys.d) pad.x += 520 * dt;
    pad.wide = Math.max(0, pad.wide - dt); const pw = pad.w * (pad.wide > 0 ? 1.6 : 1); pad.x = Math.max(pw / 2, Math.min(G.W - pw / 2, pad.x));
    for (const b of balls) {
      if (b.stuck) { b.x = pad.x; b.y = pad.y - 12; continue; }
      const n = Math.ceil(Math.hypot(b.vx, b.vy) * dt / 4);
      for (let k = 0; k < n; k++) {
        const h = dt / n; b.x += b.vx * h; b.y += b.vy * h;
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); } if (b.x > G.W - b.r) { b.x = G.W - b.r; b.vx = -Math.abs(b.vx); } if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); }
        if (b.vy > 0 && b.y + b.r >= pad.y && b.y + b.r <= pad.y + 14 && Math.abs(b.x - pad.x) <= pw / 2 + b.r) { // paddle: angle depends on where it hits
          const off = Z((b.x - pad.x) / (pw / 2), -1, 1), a = -Math.PI / 2 + off * 1.05, sp = Math.hypot(b.vx, b.vy); b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.y = pad.y - b.r;
        }
        for (const br of bricks) {
          if (br.hp <= 0) continue;
          const cx = Z(b.x, br.x, br.x + br.w), cy = Z(b.y, br.y, br.y + br.h), dx = b.x - cx, dy = b.y - cy;
          if (dx * dx + dy * dy > b.r * b.r) continue;
          if (Math.abs(dx) > Math.abs(dy)) { b.vx = Math.sign(dx || -b.vx) * Math.abs(b.vx); b.x = cx + Math.sign(dx || 1) * b.r; } else { b.vy = Math.sign(dy || -b.vy) * Math.abs(b.vy); b.y = cy + Math.sign(dy || 1) * b.r; }
          if (br.steel) { burst(b.x, b.y, '#cfd3d8'); break; }
          br.hp--; score += 10; if (br.hp <= 0) { score += 15; burst(br.x + br.w / 2, br.y + br.h / 2, br.col); if (Math.random() < .14) drops.push({ x: br.x + br.w / 2, y: br.y, k: ['wide', 'multi', 'life', 'slow'][Math.floor(Math.random() * 4)] }); }
          hud(); break;
        }
      }
      if (b.y > G.H + 20) b.dead = true;
    }
    balls = balls.filter(b => !b.dead);
    if (!balls.length) { lives--; hud(); if (lives <= 0) { over = true; const bb = best('breaker', score, false); setTimeout(() => endCard(api, '🔥', 'Breach failed.', `firewall ${level} · score ${score} · best ${bb.best}${bb.isNew ? ' (new!)' : ''}`, reset), 300); return; } balls = [newBall()]; }
    for (const d of drops) { d.y += 140 * dt; if (d.y > pad.y - 6 && d.y < pad.y + 14 && Math.abs(d.x - pad.x) < pw / 2 + 10) { d.got = true; score += 50;
      if (d.k === 'wide') pad.wide = 12; if (d.k === 'life') lives = Math.min(5, lives + 1); if (d.k === 'slow') balls.forEach(b => { b.vx *= .7; b.vy *= .7; });
      if (d.k === 'multi') { const src = balls.find(b => !b.stuck) || balls[0]; for (const s of [-1, 1]) { const sp = speed(), a = -Math.PI / 2 + s * .5; balls.push({ x: src.x, y: src.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 7, stuck: false }); } }
      hud(); } }
    drops = drops.filter(d => !d.got && d.y < G.H + 20);
    for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.t -= dt; } sparks = sparks.filter(s => s.t > 0);
    if (!bricks.some(b => b.hp > 0 && !b.steel)) { level++; score += 250; build(); balls = [newBall()]; drops = []; hud(); }
  };
  const Z = (v, a, b) => v < a ? a : v > b ? b : v;
  const draw = () => {
    const { W, H } = st; ctx.fillStyle = '#0c0c10'; ctx.fillRect(0, 0, W, H);
    view.s = Math.min(W / G.W, H / G.H); view.ox = (W - G.W * view.s) / 2; view.oy = (H - G.H * view.s) / 2;
    ctx.save(); ctx.translate(view.ox, view.oy); ctx.scale(view.s, view.s);
    ctx.fillStyle = '#14141b'; ctx.fillRect(0, 0, G.W, G.H);
    ctx.strokeStyle = '#1c1c26'; for (let x = 0; x < G.W; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, G.H); ctx.stroke(); }
    for (const br of bricks) { if (br.hp <= 0) continue; ctx.fillStyle = br.steel ? '#8a9099' : br.col; ctx.globalAlpha = br.steel ? 1 : br.hp < br.max ? .55 : 1; rr(ctx, br.x, br.y, br.w, br.h, 4); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(br.x + 3, br.y + 2, br.w - 6, 3); if (br.max > 1 && !br.steel) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.font = '700 10px monospace'; ctx.textAlign = 'center'; ctx.fillText(br.hp, br.x + br.w / 2, br.y + br.h - 5); } }
    ctx.font = '16px serif'; ctx.textAlign = 'center'; for (const d of drops) ctx.fillText({ wide: '↔️', multi: '⚪', life: '❤️', slow: '🐢' }[d.k], d.x, d.y);
    const pw = pad.w * (pad.wide > 0 ? 1.6 : 1); const gr = ctx.createLinearGradient(0, pad.y, 0, pad.y + 12); gr.addColorStop(0, '#d6d9ff'); gr.addColorStop(1, '#6b6fd6'); ctx.fillStyle = gr; rr(ctx, pad.x - pw / 2, pad.y, pw, 12, 6); ctx.fill();
    for (const b of balls) { ctx.fillStyle = '#fff'; ctx.shadowColor = '#9fd8ff'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); ctx.shadowBlur = 0; }
    for (const s of sparks) { ctx.globalAlpha = s.t * 2; ctx.fillStyle = s.col; ctx.fillRect(s.x - 2, s.y - 2, 4, 4); } ctx.globalAlpha = 1;
    if (balls.some(b => b.stuck) && !over) { ctx.fillStyle = '#9a9aa8'; ctx.font = '600 13px JetBrains Mono, monospace'; ctx.fillText('click / tap / space to launch', G.W / 2, G.H - 80); }
    ctx.restore();
  };
  let alive = true, last = now(); reset();
  (function loop() { if (!alive) return; const t = now(), dt = Math.min(.033, (t - last) / 1000); last = t; if (!over && active()) step(dt); draw(); requestAnimationFrame(loop); })();
  return () => { alive = false; ro.disconnect(); removeEventListener('keydown', kd); removeEventListener('keydown', kd2); removeEventListener('keyup', ku); };
}

OS.GAMES.push(
  { id: 'mines', name: 'Minesweeper', icon: '💣', color: '#9aa4b8', desc: 'Classic minesweeper, three sizes. Right click or long-press to flag.', start: minesweeper },
  { id: '2048', name: 'Merge Conflict', icon: '🧩', color: '#b48cff', desc: '2048 with git vibes. Merge commits all the way to prod.', start: mergeConflict },
  { id: 'stack', name: 'Stack Overflow', icon: '📚', color: '#3fd6d0', desc: 'Falling blocks. Clear lines before the stack overflows.', start: stackOverflow },
  { id: 'breaker', name: 'Firewall Breaker', icon: '🧱', color: '#ff9f43', desc: 'Brick breaker. Smash firewalls, catch power-ups.', start: firewallBreaker }
);
})();
