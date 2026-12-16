/* apps/stacksmash.js — "Stack Smash": every skill in data.js becomes a 3D-shaded sphere with its logo.
   Each skill has a behaviour (data.js → skills[].does). Behaviours are defined in BEHAVIOURS below:
   add a new key there and use it in data.js. Unknown/empty → picked from the category (CAT_DEFAULT). */
(() => {
const CAT_DEFAULT = { 'CI/CD': 'pipeline', Cloud: 'autoscale', Containers: 'replicate', Observability: 'logs', Security: 'scan', Languages: 'shockwave', OS: 'penguin', Networking: 'balance' };
const hex = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(x => x + x).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mix = (h, t, k) => { const a = hex(h), b = t === 'w' ? [255, 255, 255] : [0, 0, 0]; return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`; };
const IMG = {};
// logo source: skill.logo (any image URL) → Simple Icons by slug → none (name is drawn instead).
// Every logo is tinted white on an offscreen canvas so all spheres look consistent.
const logo = s => { const src = s.logo || (s.slug ? `https://cdn.simpleicons.org/${s.slug}/ffffff` : ''); if (!src) return null; if (IMG[src]) return IMG[src];
  const i = new Image(); i.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 128, 128); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128); i.tex = c; } catch (e) { i.tex = i; } i.ok = true; };
  i.onerror = () => i.bad = true; i.src = src; return IMG[src] = i; };
const now = () => performance.now();

/* ---------- behaviour library: hv = [hover emoji, hover motion], tip = tooltip, click(b, S) ---------- */
const BEHAVIOURS = {
  explode: { hv: ['💦', 'shake'], tip: 'nervous about the build. click to run it', click(b, S) { S.burst(b.x, b.y, b.color, 18, 7); b.hideUntil = now() + 1800; S.say(b, 'Build #1337 failed 💥 retrying…'); setTimeout(() => S.say(b, 'Build #1338 passed ✅'), 1900); } },
  pipeline: { hv: ['✅', 'pulse'], tip: 'click to trigger a workflow', click(b, S) { ['lint', 'test', 'build', 'deploy'].forEach((st, i) => setTimeout(() => { S.ring(b.x, b.y, '#57d98b', 40 + i * 12); S.say(b, `✓ ${st}`); }, i * 380)); } },
  idempotent: { hv: ['🔁', 'wobble'], tip: 'click: converge everyone nearby into a neat row', click(b, S) { const n = S.near(b, 220).slice(0, 6); n.forEach((o, i) => { o.tx = b.x + (i + 1) * (b.r * 2.1) * (i % 2 ? -1 : 1) * .5 * (i + 1) / (i + 1); o.ty = b.y; o.pullUntil = now() + 900; }); S.say(b, `ok=${n.length + 1} changed=${n.length} failed=0`); } },
  plan: { hv: ['📝', 'ghost'], tip: 'shows a plan on hover; click to apply', click(b, S) { const g = b.ghost || S.randPos(b.r); S.ring(b.x, b.y, '#7b42bc', 30); b.x = g.x; b.y = g.y; b.vx = b.vy = 0; S.ring(b.x, b.y, '#3daee9', 50); b.ghost = null; S.say(b, 'Apply complete! 1 changed.'); } },
  sync: { hv: ['🔄', 'spin'], tip: 'click: everyone returns to desired state', click(b, S) { S.syncUntil = now() + 1400; S.say(b, 'Synced ✓ Healthy'); } },
  rewind: { hv: ['⏪', 'wobble'], tip: 'click to rewind its own history', click(b, S) { if (b.hist.length > 5) { b.rewind = b.hist.slice().reverse(); b.hist = []; S.say(b, 'git reset --hard HEAD~60'); } else S.say(b, 'nothing to revert (move me first)'); } },
  autoscale: { hv: ['📈', 'grow'], tip: 'click: scales out under load', click(b, S) { for (let i = 0; i < 3; i++) S.add(Object.assign({}, b.s), { x: b.x + (i - 1) * b.r, y: b.y - b.r, r: b.r * .6, temp: now() + 6000, vy: -6, vx: (i - 1) * 3 }); S.say(b, 'ASG: desired 1 → 4'); } },
  float: { hv: ['☁️', 'lift'], tip: 'click to drift up into the cloud', click(b, S) { b.floatUntil = now() + 4000; S.say(b, 'serverless mode (I have no feet)'); } },
  dive: { hv: ['🫧', 'bob'], tip: 'click to dive deep', click(b, S) { b.vy = 26; b.diving = true; S.say(b, 'Droplet deployed 🌊'); } },
  oracle: { hv: ['🔮', 'pulse'], tip: 'click for a prophecy', click(b, S) { S.say(b, OS.rand(['It\'s DNS.', 'Your next deploy is on a Friday. Don\'t.', 'You will rotate a secret today.', 'A recruiter approaches…', 'The cache is lying to you.']), 3200); } },
  snapshot: { hv: ['📸', 'flash'], tip: 'click to snapshot (freeze) it', click(b, S) { b.frozenUntil = now() + 3000; b.vx = b.vy = 0; S.flash(); S.say(b, 'snapshot-' + Date.now().toString(36)); } },
  replicate: { hv: ['☸️', 'spin'], tip: 'click: spawns pods. pop a pod and it self-heals', click(b, S) { for (let i = 0; i < 3; i++) S.add(Object.assign({}, b.s, { name: 'pod', slug: b.s.slug }), { x: b.x + Math.cos(i * 2.1) * b.r * 2, y: b.y + Math.sin(i * 2.1) * b.r * 2, r: b.r * .55, pod: true }); S.say(b, 'replicas: 3/3 Ready'); } },
  containerize: { hv: ['🐳', 'bob'], tip: 'click: packs nearby tools into containers', click(b, S) { S.near(b, 260).slice(0, 4).forEach(o => { o.boxUntil = now() + 5000; o.tx = b.x; o.ty = b.y - b.r * 2; o.pullUntil = now() + 700; }); S.say(b, 'docker build -t everything .'); } },
  vortex: { hv: ['🌀', 'spin'], tip: 'click to start a chart vortex', click(b, S) { S.vortex = { b, until: now() + 2200 }; S.say(b, 'helm upgrade --install whirlpool'); } },
  scrape: { hv: ['🎯', 'pulse'], tip: 'click to scrape every target', click(b, S) { S.links = { b, until: now() + 1800 }; S.say(b, `up{job="stack"} = ${S.bodies.length}`); } },
  trails: { hv: ['📊', 'wobble'], tip: 'click: paints a dashboard as it moves', click(b, S) { b.trailUntil = now() + 6000; b.vx += (Math.random() - .5) * 30; b.vy -= 14; S.say(b, 'panel added ✨'); } },
  logs: { hv: ['📜', 'tick'], tip: 'click to tail its logs', click(b, S) { ['INFO ready', 'WARN disk 81%', 'INFO scrape ok', 'ERROR it was DNS', 'INFO resolved'].forEach((l, i) => setTimeout(() => S.floatText(b.x, b.y - b.r, l, l.startsWith('ERR') ? '#f06a5a' : l.startsWith('WARN') ? '#e8c468' : '#57d98b'), i * 260)); } },
  scan: { hv: ['🔍', 'eye'], tip: 'click: radar scan, kills nearby bugs', click(b, S) { S.ring(b.x, b.y, '#89dceb', 220, 900); const k = S.killBugs(b.x, b.y, 220); S.say(b, k ? `${k} CVE(s) found and patched` : '0 vulnerabilities. Nice.'); } },
  shield: { hv: ['🛡️', 'pulse'], tip: 'click: hardened shield repels everything', click(b, S) { b.shieldUntil = now() + 5000; S.say(b, 'CIS score 45 → 83 🛡️'); } },
  firewall: { hv: ['🧱', 'shake'], tip: 'click: drops a firewall in the middle of the board', click(b, S) { S.wall = { x: b.x, until: now() + 5000 }; S.say(b, 'DROP all from 0.0.0.0/0'); } },
  slither: { hv: ['🐍', 'wobble'], tip: 'click to let it slither', click(b, S) { b.slitherUntil = now() + 3000; S.say(b, 'import antigravity'); } },
  dash: { hv: ['⚡', 'shake'], tip: 'click for an async sprint', click(b, S) { b.vx = (b.x < S.W / 2 ? 1 : -1) * 40; b.vy = -6; b.trailUntil = now() + 900; S.say(b, '200 OK in 3ms'); } },
  nan: { hv: ['🤔', 'wobble'], tip: 'hover: 0.1 + 0.2. click: type coercion', click(b, S) { b.color = OS.rand(['#f7df1e', '#f06a5a', '#6cb6ff', '#57d98b']); S.say(b, OS.rand(['NaN', '[object Object]', 'undefined is not a function', '"11" - 1 = 10', '[] + {} = "[object Object]"'])); } },
  goroutines: { hv: ['🐹', 'bob'], tip: 'click: go func() × 8', click(b, S) { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; S.particles.push({ x: b.x, y: b.y, vx: Math.cos(a) * 6, vy: Math.sin(a) * 6, life: 70, t: 0, txt: '🐹' }); } S.say(b, 'WaitGroup.Wait() ✓'); } },
  shockwave: { hv: ['💣', 'shake'], tip: 'click: blast radius', click(b, S) { S.ring(b.x, b.y, '#4eaa25', 260, 600); S.bodies.forEach(o => { if (o === b) return; const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy) || 1; if (d < 300) { o.vx += dx / d * (300 - d) / 12; o.vy += dy / d * (300 - d) / 12; } }); S.say(b, ':(){ :|:& };: (just kidding)'); } },
  penguin: { hv: ['🐧', 'waddle'], tip: 'click: belly slide', click(b, S) { b.slideUntil = now() + 2500; b.vx = (Math.random() < .5 ? -1 : 1) * 18; S.say(b, 'sudo slide --force'); } },
  update: { hv: ['⏳', 'pulse'], tip: 'click: installs updates (do not turn off)', click(b, S) { b.frozenUntil = now() + 3500; b.updating = now(); S.say(b, 'Updating… do not turn off your ball', 3500); } },
  balance: { hv: ['⚖️', 'wobble'], tip: 'click: round-robins packets to its neighbours', click(b, S) { S.near(b, 400).slice(0, 4).forEach((o, i) => setTimeout(() => { S.packet(b, o); o.vy -= 6; }, i * 160)); S.say(b, 'upstream backend { least_conn; }'); } },
  ping: { hv: ['📡', 'pulse'], tip: 'click: ping a random ball', click(b, S) { const o = OS.rand(S.bodies.filter(x => x !== b)); if (!o) return; S.packet(b, o, () => S.packet(o, b, () => S.say(b, `64 bytes from ${o.s.name}: time=${(Math.random() * 30 + 2).toFixed(1)}ms`))); } }
};

OS.app({ id: 'stacksmash', title: 'Stack Smash — my toolbox, but bouncy', icon: '🎱', label: 'Stack Smash', sub: 'toolbox.app', color: '#57d98b', order: 50, w: 820, h: 540,
  render(body, win) {
    body.innerHTML = `<div class="relative h-full flex flex-col"><div class="relative flex-1 min-h-0"><canvas class="absolute inset-0 w-full h-full block touch-none"></canvas>
      <div data-tip class="absolute pointer-events-none hidden glass rounded-lg px-2 py-1 text-[11px] font-mono z-10"></div>
      <div class="absolute top-2 left-3 font-mono text-[11px] text-overlay pointer-events-none" data-hint>hover a tool · click it · drag to fling · every tool does its own thing</div></div>
      <div class="flex flex-wrap gap-1.5 p-2 border-t border-surface/60"><select data-cat class="chip"><option value="">all ${OS.D.skills.length}</option>${[...new Set(OS.D.skills.map(s => s.cat))].map(c => `<option>${c}</option>`).join('')}</select>
        <button class="chip" data-a="grav">🪐 gravity: on</button><button class="chip" data-a="bugs">🐛 release bugs</button><button class="chip" data-a="quake">🌋 chaos test</button><button class="chip" data-a="tilt">📱 tilt</button><button class="chip" data-a="reset">↺ reset</button>
        <span data-score class="ml-auto font-mono text-[11px] text-overlay self-center">bugs squashed: 0</span></div></div>`;
    const cv = body.querySelector('canvas'), ctx = cv.getContext('2d'), tipEl = body.querySelector('[data-tip]');
    const S = { W: 0, H: 0, bodies: [], fx: [], particles: [], bugs: [], gy: .45, gx: 0, squashed: 0, hover: null };
    const fit = () => { const r = cv.getBoundingClientRect(); S.W = r.width; S.H = r.height; const d = Math.min(2, devicePixelRatio || 1); cv.width = S.W * d; cv.height = S.H * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    const refit = () => { fit(); const r = baseR(); S.bodies.forEach(b => { if (!b.temp && !b.pod) b.r = r; b.x = Math.max(b.r, Math.min(S.W - b.r, b.x)); if (b.y > S.H - b.r) b.y = S.H - b.r; }); };
    new ResizeObserver(() => refit()).observe(cv); fit();
    const baseR = () => Math.max(17, Math.min(34, Math.sqrt(S.W * S.H / Math.max(12, S.bodies.filter(b => !b.temp && !b.pod).length || 42)) / 3.1));
    S.add = (s, o = {}) => { const r = o.r || baseR(); const b = Object.assign({ s, x: Math.random() * (S.W - 2 * r) + r, y: -Math.random() * S.H * .8 - r, vx: (Math.random() - .5) * 4, vy: 0, r, rot: Math.random() * 6, color: s.color, img: logo(s), hist: [], trail: [] }, o);
      b.does = BEHAVIOURS[s.does] ? s.does : (CAT_DEFAULT[s.cat] || 'shockwave'); S.bodies.push(b); return b; };
    const populate = cat => { S.bodies = []; OS.D.skills.filter(s => !cat || s.cat === cat).forEach((s, i, a) => { const b = S.add(s); b.home = { x: (i % 9 + .5) / 9 * S.W, y: S.H - (Math.floor(i / 9) + .5) * b.r * 2.2 }; }); };
    S.near = (b, R) => S.bodies.filter(o => o !== b && Math.hypot(o.x - b.x, o.y - b.y) < R).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y));
    S.say = (b, t, ms = 2200) => { b.say = t; b.sayUntil = now() + ms; };
    S.ring = (x, y, col, R, ms = 500) => S.fx.push({ t0: now(), ms, draw: k => { ctx.strokeStyle = col; ctx.globalAlpha = 1 - k; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, R * k, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; } });
    S.flash = () => S.fx.push({ t0: now(), ms: 250, draw: k => { ctx.fillStyle = `rgba(255,255,255,${.5 * (1 - k)})`; ctx.fillRect(0, 0, S.W, S.H); } });
    S.burst = (x, y, col, n, sp) => { for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = Math.random() * sp + 2; S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3, life: 60, t: 0, col, r: 3 + Math.random() * 4 }); } };
    S.floatText = (x, y, txt, col) => S.particles.push({ x: x + (Math.random() - .5) * 30, y, vx: 0, vy: -1.2, life: 80, t: 0, txt, col, mono: true, g: 0 });
    S.packet = (a, b, done) => S.fx.push({ t0: now(), ms: 420, done, draw: k => { const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k; ctx.fillStyle = '#e8c468'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); } });
    S.randPos = r => ({ x: r + Math.random() * (S.W - 2 * r), y: r + Math.random() * (S.H * .6) });
    S.killBugs = (x, y, R) => { let k = 0; S.bugs = S.bugs.filter(g => { if (Math.hypot(g.x - x, g.y - y) < R) { k++; S.burst(g.x, g.y, '#57d98b', 8, 4); return false; } return true; }); S.squashed += k; score(); return k; };
    const score = () => body.querySelector('[data-score]').textContent = `bugs squashed: ${S.squashed}`;
    populate('');

    /* ---------- input: hover, click, drag-fling ---------- */
    let drag = null, down = null; const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const hit = p => { for (let i = S.bodies.length - 1; i >= 0; i--) { const b = S.bodies[i]; if (!b.hideUntil && Math.hypot(b.x - p.x, b.y - p.y) < b.r) return b; } return null; };
    cv.addEventListener('pointerdown', e => { const p = pos(e); const g = S.bugs.find(g => Math.hypot(g.x - p.x, g.y - p.y) < 16);
      if (g) { S.bugs.splice(S.bugs.indexOf(g), 1); S.squashed++; score(); S.burst(g.x, g.y, '#57d98b', 10, 5); if (S.squashed % 5 === 0) OS.notify('Stack Smash', `${S.squashed} bugs squashed. QA wants your number.`, '🐛'); return; }
      const b = hit(p); down = { p, b, t: now(), moved: false }; if (b) { cv.setPointerCapture(e.pointerId); drag = { b, lx: p.x, ly: p.y, vx: 0, vy: 0 }; } });
    cv.addEventListener('pointermove', e => { const p = pos(e);
      if (drag) { if (down && Math.hypot(p.x - down.p.x, p.y - down.p.y) > 6) down.moved = true; drag.vx = p.x - drag.lx; drag.vy = p.y - drag.ly; drag.lx = p.x; drag.ly = p.y; drag.b.x = p.x; drag.b.y = p.y; drag.b.vx = drag.b.vy = 0; }
      const h = hit(p); if (h !== S.hover) { S.hover = h; if (h && !h.ghost && h.does === 'plan') h.ghost = S.randPos(h.r); }
      cv.style.cursor = h ? 'pointer' : 'default';
      if (h) { const B = BEHAVIOURS[h.does]; tipEl.innerHTML = `<b style="color:${h.s.color === '#454545' ? '#eaeaea' : mix(h.s.color, 'w', .35)}">${OS.esc(h.s.name)}</b> <span class="text-overlay">${h.s.cat}</span><br/>${h.does === 'nan' ? '0.1 + 0.2 = 0.30000000000000004' : B.tip}`; tipEl.classList.remove('hidden'); tipEl.style.left = Math.min(p.x + 14, S.W - 230) + 'px'; tipEl.style.top = Math.max(4, p.y - 46) + 'px'; } else tipEl.classList.add('hidden'); });
    cv.addEventListener('pointerleave', () => { S.hover = null; tipEl.classList.add('hidden'); });
    cv.addEventListener('pointerup', e => { const p = pos(e);
      if (drag) { if (down && !down.moved) { const b = drag.b; if (b.pod) { S.burst(b.x, b.y, b.color, 10, 5); b.x = b.x + (Math.random() - .5) * 40; b.y = -20; S.say(b, 'CrashLoop → restarted ✓'); } else { BEHAVIOURS[b.does].click(b, S); OS.log(`stack smash: ${OS.esc(b.s.name)} → ${b.does}`); } }
        else { drag.b.vx = drag.vx * 1.3; drag.b.vy = drag.vy * 1.3; } drag = null; }
      else if (down && !down.b && OS.isMobile()) S.ring(p.x, p.y, '#3daee9', 30);
      down = null; });
    body.querySelector('[data-cat]').onchange = e => populate(e.target.value);
    // one shared listener: added once when tilt is switched on, removed when the window closes
    const onTilt = ev => { S.gx = (ev.gamma || 0) / 90; S.gy = Math.max(-1, Math.min(1, (ev.beta || 45) / 90)) * .8; };
    body.querySelectorAll('[data-a]').forEach(x => x.onclick = () => { const a = x.dataset.a;
      if (a === 'grav') { S.gy = S.gy ? 0 : .45; S.gx = 0; x.textContent = `🪐 gravity: ${S.gy ? 'on' : 'off'}`; if (!S.gy) S.bodies.forEach(b => { b.vx += (Math.random() - .5) * 6; b.vy += (Math.random() - .5) * 6; }); }
      if (a === 'bugs') { for (let i = 0; i < 6; i++) S.bugs.push({ x: Math.random() * S.W, y: Math.random() * S.H * .7, a: Math.random() * 7, born: now() }); OS.say('Bugs in prod! Click them, or click Wazuh/Trivy to scan 🐛'); }
      if (a === 'quake') { S.bodies.forEach(b => { b.vx += (Math.random() - .5) * 40; b.vy -= Math.random() * 25; }); OS.notify('Chaos Mesh', 'Injected pod-failure into the toolbox. Watch it recover.', '🌋'); }
      if (a === 'reset') populate(body.querySelector('[data-cat]').value);
      if (a === 'tilt') { const go = () => { if (S.tiltOn) return; S.tiltOn = true; addEventListener('deviceorientation', onTilt); }; if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().then(r => r === 'granted' && go()).catch(() => {}); else go(); x.textContent = '📱 tilt: on'; }
    });

    /* ---------- physics step ---------- */
    S.step = () => {
      const t = now(), W = S.W, H = S.H;
      S.bodies = S.bodies.filter(b => !b.temp || t < b.temp);
      for (const b of S.bodies) {
        if (b.hideUntil) { if (t > b.hideUntil) { b.hideUntil = 0; S.burst(b.x, b.y, b.color, 8, 3); } else continue; }
        if (drag && drag.b === b) continue;
        if (b.rewind && b.rewind.length) { const [x, y] = b.rewind.shift(); b.x = x; b.y = y; b.vx = b.vy = 0; continue; } else b.rewind = null;
        if (b.frozenUntil > t) continue;
        let gx = S.gx, gy = S.gy;
        if (b.floatUntil > t) { gy = -.12; b.vx += Math.sin(t / 300 + b.rot) * .08; }
        b.vx += gx; b.vy += gy;
        if (b.slitherUntil > t) { b.vx = Math.cos(t / 120) * 7; b.vy += Math.sin(t / 90) * 1.2 - gy * .8; }
        if (b.pullUntil > t && b.tx != null) { b.vx += (b.tx - b.x) * .02; b.vy += (b.ty - b.y) * .02; b.vx *= .85; b.vy *= .85; }
        if (S.syncUntil > t && b.home) { b.vx += (b.home.x - b.x) * .03; b.vy += (b.home.y - b.y) * .03; b.vx *= .82; b.vy *= .82; }
        if (S.vortex && S.vortex.until > t && S.vortex.b !== b) { const c = S.vortex.b, dx = b.x - c.x, dy = b.y - c.y, d = Math.hypot(dx, dy) || 1; b.vx += (-dy / d) * 1.4 - dx / d * .6; b.vy += (dx / d) * 1.4 - dy / d * .6 - gy; }
        const fr = b.slideUntil > t ? .999 : .992; b.vx *= fr; b.vy *= .992;
        b.x += b.vx; b.y += b.vy; b.rot += b.vx / b.r;
        if (b.x < b.r) { b.x = b.r; b.vx *= -.7; } if (b.x > W - b.r) { b.x = W - b.r; b.vx *= -.7; }
        if (b.y > H - b.r) { b.y = H - b.r; if (b.diving && b.vy > 8) { S.burst(b.x, H - 4, '#89dceb', 16, 6); b.diving = false; } b.vy *= -.55; b.vx *= b.slideUntil > t ? 1 : .96; }
        if (b.y > b.r) b.entered = true;
        if (b.entered && b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) * .6; }
        if (S.wall && S.wall.until > t) { const side = Math.sign(b.x - S.wall.x), was = Math.sign(b.px - S.wall.x); if (b.px != null && side !== was && was) { b.x = S.wall.x + was * b.r; b.vx *= -.8; } else if (Math.abs(b.x - S.wall.x) < b.r) { b.x = S.wall.x + (side || 1) * b.r; b.vx = (side || 1) * Math.abs(b.vx); } }
        b.px = b.x;
        if (t % 3 < 1.2 || !b.hist.length) { b.hist.push([b.x, b.y]); if (b.hist.length > 60) b.hist.shift(); }
        if (b.trailUntil > t) { b.trail.push([b.x, b.y]); if (b.trail.length > 50) b.trail.shift(); } else if (b.trail.length) b.trail.shift();
      }
      // collisions
      const L = S.bodies;
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], c = L[j]; if (a.hideUntil || c.hideUntil) continue;
        const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy), m = a.r + c.r + (a.shieldUntil > t ? 18 : 0) + (c.shieldUntil > t ? 18 : 0); if (d >= m || !d) continue;
        const nx = dx / d, ny = dy / d, ov = (m - d) / 2, fa = a.frozenUntil > t || (drag && drag.b === a), fc = c.frozenUntil > t || (drag && drag.b === c);
        if (!fa) { a.x -= nx * ov * (fc ? 2 : 1); a.y -= ny * ov * (fc ? 2 : 1); } if (!fc) { c.x += nx * ov * (fa ? 2 : 1); c.y += ny * ov * (fa ? 2 : 1); }
        const rv = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny; if (rv < 0) { const k = -rv * .9 * ((a.shieldUntil > t || c.shieldUntil > t) ? 2.5 : 1); if (!fa) { a.vx -= nx * k / 2 * (fc ? 2 : 1); a.vy -= ny * k / 2 * (fc ? 2 : 1); } if (!fc) { c.vx += nx * k / 2 * (fa ? 2 : 1); c.vy += ny * k / 2 * (fa ? 2 : 1); } } }
      // bugs wander, multiply rarely, die to shields
      S.bugs.forEach(g => { g.a += (Math.random() - .5) * .5; g.x += Math.cos(g.a) * 1.6; g.y += Math.sin(g.a) * 1.6; if (g.x < 10 || g.x > W - 10) g.a = Math.PI - g.a; if (g.y < 10 || g.y > H - 10) g.a = -g.a; g.x = Math.max(10, Math.min(W - 10, g.x)); g.y = Math.max(10, Math.min(H - 10, g.y)); });
      S.bodies.forEach(b => { if (b.shieldUntil > t) S.killBugs(b.x, b.y, b.r + 22); });
      if (S.bugs.length && S.bugs.length < 24 && Math.random() < .002) { const g = OS.rand(S.bugs); S.bugs.push({ x: g.x, y: g.y, a: Math.random() * 7 }); }
      S.particles = S.particles.filter(p => { p.t++; p.x += p.vx; p.y += p.vy; p.vy += p.g ?? .25; return p.t < p.life; });
    };

    /* ---------- render ---------- */
    const sphere = (b, t) => {
      let { x, y, r } = b; const hov = S.hover === b, B = BEHAVIOURS[b.does], mo = hov ? B.hv[1] : '';
      if (mo === 'shake') x += Math.sin(t / 25) * 2; if (mo === 'lift' || mo === 'bob') y -= Math.abs(Math.sin(t / 200)) * 6; if (mo === 'grow' || mo === 'pulse') r *= 1 + .08 * (mo === 'grow' ? 1 : Math.sin(t / 120)); if (mo === 'waddle') x += Math.sin(t / 90) * 3;
      const rot = b.rot + (mo === 'spin' ? t / 150 : 0) + (mo === 'wobble' || mo === 'waddle' ? Math.sin(t / 80) * .4 : 0);
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x + r * .15, y + r * .92, r * .8, r * .2, 0, 0, 7); ctx.fill();
      // body
      const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r * 1.05); g.addColorStop(0, mix(b.color, 'w', .45)); g.addColorStop(.5, b.color); g.addColorStop(1, mix(b.color, 'k', .6));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      // subtle surface texture: latitude band + noise dots
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 1; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(x, y + k * r * .38, r, r * .16, 0, 0, 7); ctx.stroke(); }
      ctx.beginPath(); ctx.ellipse(x + Math.sin(rot) * r * .5, y, r * Math.abs(Math.cos(rot)) * .9 + 1, r, 0, 0, 7); ctx.stroke();
      // logo / name, shifted & squashed with rotation to fake a 3D turn
      const sx = .78 + .22 * Math.cos(rot), ox = Math.sin(rot) * r * .16;
      ctx.translate(x + ox, y); ctx.scale(sx, 1);
      if (b.img && b.img.ok) { const s = r * (b.pod ? 1 : 1.05); ctx.globalAlpha = .95; ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 4; ctx.drawImage(b.img.tex || b.img, -s / 2, -s / 2, s, s); ctx.shadowBlur = 0; ctx.globalAlpha = 1; }
      else { const name = b.s.name; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; let fs = r * .5; ctx.font = `800 ${fs}px Inter,sans-serif`; const w = ctx.measureText(name).width; if (w > r * 1.6) { fs *= r * 1.6 / w; ctx.font = `800 ${fs}px Inter,sans-serif`; } ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 3; ctx.fillText(name, 0, 1); ctx.shadowBlur = 0; }
      ctx.restore();
      // specular + rim
      const sp = ctx.createRadialGradient(x - r * .38, y - r * .45, 0, x - r * .38, y - r * .45, r * .6); sp.addColorStop(0, 'rgba(255,255,255,.55)'); sp.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sp; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.strokeStyle = hov ? '#fff' : 'rgba(255,255,255,.18)'; ctx.lineWidth = hov ? 2 : 1; ctx.beginPath(); ctx.arc(x, y, r - .5, 0, 7); ctx.stroke();
      // state overlays
      if (b.boxUntil > t) { ctx.strokeStyle = '#2496ed'; ctx.lineWidth = 2; ctx.strokeRect(x - r - 4, y - r - 4, 2 * r + 8, 2 * r + 8); }
      if (b.shieldUntil > t) { ctx.strokeStyle = `rgba(148,226,213,${.5 + .3 * Math.sin(t / 100)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r + 16, 0, 7); ctx.stroke(); }
      if (b.frozenUntil > t) { ctx.strokeStyle = '#eaeaea'; ctx.setLineDash([4, 4]); ctx.strokeRect(x - r - 6, y - r - 6, 2 * r + 12, 2 * r + 12); ctx.setLineDash([]);
        if (b.updating) { const k = Math.min(1, (t - b.updating) / 3500); ctx.fillStyle = '#111111'; ctx.fillRect(x - r, y + r + 8, 2 * r, 6); ctx.fillStyle = '#0078d6'; ctx.fillRect(x - r, y + r + 8, 2 * r * k, 6); } } else b.updating = 0;
      if (hov) { ctx.font = `${r * .7}px serif`; ctx.textAlign = 'center'; ctx.fillText(B.hv[0], x + r * .8, y - r * .8 - Math.abs(Math.sin(t / 180)) * 4);
        if (mo === 'ghost' && b.ghost) { ctx.setLineDash([5, 5]); ctx.strokeStyle = '#3daee9'; ctx.beginPath(); ctx.arc(b.ghost.x, b.ghost.y, b.r, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(b.ghost.x, b.ghost.y); ctx.stroke(); ctx.setLineDash([]); ctx.font = '11px JetBrains Mono'; ctx.fillStyle = '#3daee9'; ctx.fillText('+ 1 to change', b.ghost.x, b.ghost.y - b.r - 6); }
        if (mo === 'flash' && Math.sin(t / 90) > .9) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(x, y, r + 6, 0, 7); ctx.fill(); }
        if (mo === 'eye') { ctx.strokeStyle = 'rgba(137,220,235,.5)'; ctx.beginPath(); ctx.arc(x, y, r + 8 + (t / 10) % 30, 0, 7); ctx.stroke(); }
        if (mo === 'tick') { ctx.font = '10px JetBrains Mono'; ctx.fillStyle = '#57d98b'; ctx.fillText(new Date().toISOString().slice(11, 19), x, y + r + 14); } }
      if (b.say && b.sayUntil > t) { ctx.font = '600 11px JetBrains Mono'; const w = ctx.measureText(b.say).width + 14, bx = Math.max(4, Math.min(S.W - w - 4, x - w / 2)), by = y - r - 34; ctx.fillStyle = 'rgba(17,17,27,.9)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, w, 22, 8) : ctx.rect(bx, by, w, 22); ctx.fill(); ctx.fillStyle = '#eaeaea'; ctx.textAlign = 'left'; ctx.fillText(b.say, bx + 7, by + 15); }
    };
    S.draw = () => {
      const t = now(); if (Math.abs(cv.clientWidth - S.W) > 1 || Math.abs(cv.clientHeight - S.H) > 1) refit(); ctx.clearRect(0, 0, S.W, S.H);
      ctx.strokeStyle = 'rgba(124,124,124,.08)'; ctx.lineWidth = 1; for (let x = 0; x < S.W; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S.H); ctx.stroke(); } for (let y = 0; y < S.H; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S.W, y); ctx.stroke(); }
      if (S.wall && S.wall.until > t) { ctx.fillStyle = 'rgba(243,139,168,.25)'; ctx.fillRect(S.wall.x - 4, 0, 8, S.H); ctx.font = '16px serif'; for (let y = 10; y < S.H; y += 26) ctx.fillText('🧱', S.wall.x - 9, y + 14); }
      if (S.links && S.links.until > t) { ctx.strokeStyle = 'rgba(230,82,44,.5)'; ctx.lineWidth = 1; S.bodies.forEach(o => { if (o === S.links.b) return; ctx.beginPath(); ctx.moveTo(S.links.b.x, S.links.b.y); ctx.lineTo(o.x, o.y); ctx.stroke(); }); }
      S.bodies.forEach(b => { if (b.trail.length > 1) { ctx.strokeStyle = b.color; ctx.lineWidth = b.r * .5; ctx.lineCap = 'round'; ctx.globalAlpha = .35; ctx.beginPath(); b.trail.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.stroke(); ctx.globalAlpha = 1; } });
      S.bodies.forEach(b => { if (!b.hideUntil) sphere(b, t); });
      ctx.font = '18px serif'; ctx.textAlign = 'center'; S.bugs.forEach(g => ctx.fillText('🐛', g.x, g.y + 6));
      S.particles.forEach(p => { ctx.globalAlpha = 1 - p.t / p.life; if (p.txt) { ctx.font = p.mono ? '600 11px JetBrains Mono' : '16px serif'; ctx.fillStyle = p.col || '#fff'; ctx.textAlign = 'center'; ctx.fillText(p.txt, p.x, p.y); } else { ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; });
      S.fx = S.fx.filter(f => { const k = (t - f.t0) / f.ms; if (k >= 1) { f.done && f.done(); return false; } f.draw(k); return true; });
    };
    let alive = true; win.addEventListener('close', () => { alive = false; removeEventListener('deviceorientation', onTilt); });
    win._S = S;
    (function loop() { if (!alive) return; if (!win.classList.contains('min')) { S.step(); S.draw(); } requestAnimationFrame(loop); })();
  } });
OS.BEHAVIOURS = BEHAVIOURS;
})();
