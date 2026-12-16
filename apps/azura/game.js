/* Port Azura — the game: renderer, player, camera, weapons, wanted level, spawning, HUD, menus, loop. */
(() => {
const Z = OS.AZ;
const WEAPONS = {
  fists: { name: 'Fists', icon: '👊', dmg: 24, rate: .42, melee: true },
  pistol: { name: 'Pistol', icon: '🔫', dmg: 34, rate: .22, mag: 12, spread: .012, range: 140, snd: 'pistol', start: 60 },
  smg: { name: 'SMG', icon: '🔫', dmg: 17, rate: .075, mag: 32, spread: .035, auto: true, range: 100, snd: 'smg', start: 160 },
  shotgun: { name: 'Shotgun', icon: '💥', dmg: 13, pellets: 9, rate: .85, mag: 6, spread: .085, range: 45, snd: 'shotgun', start: 30 },
  rifle: { name: 'Carbine', icon: '🎯', dmg: 30, rate: .11, mag: 30, spread: .013, auto: true, range: 200, snd: 'rifle', start: 150 },
  launcher: { name: 'Launcher', icon: '🚀', rate: 1.0, mag: 1, rocket: true, snd: 'rocket', start: 8 }
};
const WORDER = ['fists', 'pistol', 'smg', 'shotgun', 'rifle', 'launcher'];
Z.WEAPONS = WEAPONS;

Z.start = (THREE, root, win, opts = {}) => {
  const APP = opts.appId || 'arcade', TITLE = opts.title || 'Port Azura';
  const coarse = matchMedia('(pointer:coarse)').matches;
  const mob = OS.isMobile() || coarse;
  const save = (() => { try { return JSON.parse(localStorage.getItem('azura_save')) || {}; } catch (e) { return {}; } })();
  const settings = Object.assign({ quality: mob ? 'low' : 'high', sens: 1, invert: false, fpv: false }, save.settings || {});

  /* ---------- renderer ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: !mob, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, settings.quality === 'high' ? 1.5 : 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = settings.quality === 'high'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const cv = renderer.domElement; cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:none'; cv.tabIndex = 0;
  root.appendChild(cv);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .1, 6000);
  const G = Z.G = { THREE, scene, renderer, cam, mob: settings.quality !== 'high', touch: coarse || 'ontouchstart' in window, humans: [], time: 0, stats: { kills: 0, jumps: 0, best: {} }, settings };
  G.T = Z.textures(THREE, renderer);
  G.A = Z.audio();
  const W = G.W = Z.buildWorld(G);
  const sky = G.sky = Z.buildSky(G);
  Z.initActors(G); Z.initVehicles(G);
  // environment reflections from the sky, refreshed as the day moves on
  const pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(sky.sky.geometry, sky.sky.material));
  let envRT = null, envT = -99;
  const refreshEnv = () => { const old = envRT; envRT = pmrem.fromScene(envScene, 0, .1, 5000); scene.environment = envRT.texture; old && old.dispose(); };

  /* ---------- state ---------- */
  const P = G.player = G.makeHuman(Z.LOOKS.player, 'player');
  const spawn = W.poi.spawn;
  P.x = spawn.x; P.z = spawn.z; P.y = W.groundAt(P.x, P.z); P.hp = P.maxHp = 100; P.h = Math.PI;
  G.cash = save.cash ?? 500; G.armor = 0; G.clock = save.clock ?? 17.2;
  G.inv = save.inv || { fists: { mag: 0, ammo: 0 }, pistol: { mag: 12, ammo: 48 } }; G.inv.fists = { mag: 0, ammo: 0 };
  G.wi = 'pistol'; G.reloadT = 0; G.fireCool = 0;
  G.wanted = { level: 0, heat: 0, unseen: 0, lock: false, seen: false };
  G.yaw = 0; G.pitch = .25; G.camMode = settings.fpv ? 'fp' : 'tp';
  G.paused = true; G.started = false; G.dead = false;
  G.done = save.done || {}; G.tags = save.tags || [];
  G.cop = []; G.pickups = []; G.projectiles = [];
  let shakeK = 0; G.shake = k => { shakeK = Math.min(1.2, shakeK + k); };
  G.persist = () => { try { localStorage.setItem('azura_save', JSON.stringify({ cash: G.cash, done: G.done, tags: G.tags, inv: G.inv, clock: G.clock, settings, best: G.stats.best })); } catch (e) {} };
  G.stats.best = save.best || {};

  const I = G.I = Z.input(cv, () => OS.isActive(APP) && G.started && !G.inShooter);

  /* ---------- HUD ---------- */
  const hud = document.createElement('div');
  hud.style.cssText = 'position:absolute;inset:0;pointer-events:none;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#fff;user-select:none;-webkit-user-select:none';
  const sm = mob ? .8 : 1;
  hud.innerHTML = `
  <style>
    .az-sh{text-shadow:0 2px 0 #000a,0 0 8px #0008}
    .az-btn{pointer-events:auto;cursor:pointer;border:0;border-radius:12px;padding:9px 16px;font:800 13px system-ui;background:#ffffff1a;color:#fff;transition:background .15s}
    .az-btn:hover{background:#ffffff33}.az-btn.on{background:#ff7a59;color:#160d18}
    .az-tab{pointer-events:auto;cursor:pointer;border:0;background:none;color:#f6d6ffaa;font:800 13px system-ui;padding:8px 10px;border-bottom:2px solid transparent}.az-tab.on{color:#fff;border-color:#ff7a59}
    .az-k{display:inline-block;min-width:22px;padding:1px 6px;margin-right:6px;border-radius:5px;background:#ffffff22;font:700 11px ui-monospace,monospace;text-align:center}
    .az-tb{position:absolute;pointer-events:auto;border-radius:50%;background:#ffffff22;border:2px solid #ffffff55;color:#fff;font:800 12px system-ui;display:grid;place-items:center;touch-action:none;backdrop-filter:blur(2px)}
    .az-tb:active,.az-tb.on{background:#ff7a5999}
    @keyframes azpop{0%{transform:translate(-50%,-50%) scale(1.6);opacity:0}15%{transform:translate(-50%,-50%) scale(1);opacity:1}85%{opacity:1}100%{opacity:0}}
    @keyframes azblink{50%{opacity:.25}}
  </style>
  <div data-vig style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%,#0000 55%,#0007 100%)"></div>
  <div data-hurt style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%,#0000 40%,#c0101099 100%);opacity:0;transition:opacity .25s"></div>
  <div data-tr style="position:absolute;top:${12 * sm}px;right:${14 * sm}px;text-align:right" class="az-sh">
    <div data-clock style="font:700 ${13 * sm}px ui-monospace,monospace;opacity:.85">17:00</div>
    <div data-cash style="font:900 ${26 * sm}px/1.05 system-ui;color:#9dffb0;letter-spacing:.02em">$0</div>
    <div data-stars style="font-size:${20 * sm}px;letter-spacing:2px;margin-top:2px"></div>
    <div data-weap style="margin-top:6px;display:inline-flex;align-items:center;gap:8px;background:#0006;border-radius:10px;padding:4px 10px"><span data-wi style="font-size:${20 * sm}px">🔫</span><span><div data-wn style="font:800 ${12 * sm}px system-ui">Pistol</div><div data-wa style="font:700 ${12 * sm}px ui-monospace,monospace;opacity:.85">12 | 48</div></span></div>
  </div>
  <div data-tl style="position:absolute;top:${12 * sm}px;left:${14 * sm}px;max-width:${mob ? 230 : 360}px">
    <div data-obj class="az-sh" style="display:none;background:#0009;border-left:3px solid #ffb36b;border-radius:8px;padding:8px 12px;font:700 ${13 * sm}px/1.35 system-ui"></div>
    <div data-tmr class="az-sh" style="display:none;margin-top:6px;font:900 ${22 * sm}px ui-monospace,monospace;color:#ffe08a"></div>
    <div data-msgs style="margin-top:8px;display:flex;flex-direction:column;gap:6px"></div>
  </div>
  <div data-mm style="position:absolute;left:${14 * sm}px;bottom:${(coarse ? 185 : 14) * sm}px;width:${(mob ? 120 : 176)}px">
    <canvas data-mmc width="${mob ? 240 : 352}" height="${mob ? 240 : 352}" style="width:${mob ? 120 : 176}px;height:${mob ? 120 : 176}px;border-radius:50%;box-shadow:0 0 0 3px #0008,0 4px 16px #0008;display:block"></canvas>
    <div style="display:flex;gap:4px;margin-top:6px"><div style="flex:1;height:7px;border-radius:4px;background:#0008;overflow:hidden"><div data-hp style="height:100%;width:100%;background:linear-gradient(90deg,#3ddc84,#9dffb0)"></div></div><div style="flex:1;height:7px;border-radius:4px;background:#0008;overflow:hidden"><div data-ar style="height:100%;width:0%;background:linear-gradient(90deg,#3f8cff,#8fc0ff)"></div></div></div>
  </div>
  <div data-veh class="az-sh" style="position:absolute;right:${16 * sm}px;bottom:${(coarse ? 200 : 16) * sm}px;text-align:right;display:none">
    <div data-vn style="font:800 ${12 * sm}px system-ui;opacity:.8"></div>
    <div><span data-spd style="font:900 ${40 * sm}px/1 system-ui;font-style:italic">0</span><span data-unit style="font:800 ${12 * sm}px system-ui;opacity:.8"> km/h</span></div>
    <div data-alt style="font:700 ${12 * sm}px ui-monospace,monospace;opacity:.85"></div>
    <div style="width:${130 * sm}px;height:5px;border-radius:3px;background:#0008;overflow:hidden;margin-left:auto;margin-top:4px"><div data-vhp style="height:100%;width:100%;background:#ffb36b"></div></div>
  </div>
  <div data-xh style="position:absolute;left:50%;top:50%;width:26px;height:26px;transform:translate(-50%,-50%);display:none">
    <div style="position:absolute;left:12px;top:0;width:2px;height:8px;background:#fff;box-shadow:0 0 2px #000"></div><div style="position:absolute;left:12px;bottom:0;width:2px;height:8px;background:#fff;box-shadow:0 0 2px #000"></div>
    <div style="position:absolute;top:12px;left:0;height:2px;width:8px;background:#fff;box-shadow:0 0 2px #000"></div><div style="position:absolute;top:12px;right:0;height:2px;width:8px;background:#fff;box-shadow:0 0 2px #000"></div>
    <div data-hitm style="position:absolute;inset:-4px;border:2px solid #ff4f6b;border-radius:50%;opacity:0;transition:opacity .15s"></div>
  </div>
  <div data-prompt class="az-sh" style="position:absolute;left:50%;bottom:${(coarse ? 210 : 60) * sm}px;transform:translateX(-50%);background:#000a;border-radius:10px;padding:7px 14px;font:700 ${13 * sm}px system-ui;display:none;white-space:nowrap"></div>
  <div data-banner style="position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);text-align:center;display:none;white-space:nowrap"></div>
  <div data-hitdir style="position:absolute;left:50%;top:50%;width:0;height:0"></div>
  <div data-dead style="position:absolute;inset:0;display:none;place-items:center;background:#0006"><div data-deadt class="az-sh" style="font:900 ${64 * sm}px system-ui;letter-spacing:.1em"></div></div>
  `;
  root.appendChild(hud);
  const $ = s => hud.querySelector(`[data-${s}]`);
  const mmc = $('mmc'), mctx = mmc.getContext('2d');

  const msgBox = $('msgs');
  const H = G.hud = {
    hurt(d) { $('hurt').style.opacity = Z.clamp(d / 25, .3, .9); clearTimeout(H._h); H._h = setTimeout(() => $('hurt').style.opacity = 0, 180); },
    hitDir(from) {
      const a = Math.atan2(from.x - P.x, from.z - P.z) - (G.yaw + Math.PI), el = document.createElement('div');
      el.style.cssText = `position:absolute;left:-60px;top:-60px;width:120px;height:120px;border-radius:50%;border-top:5px solid #ff3b3bcc;transform:rotate(${-a}rad);transition:opacity .6s`;
      $('hitdir').appendChild(el); setTimeout(() => el.style.opacity = 0, 250); setTimeout(() => el.remove(), 900);
    },
    banner(big, small, color = '#ffb36b', ms = 2800) {
      const b = $('banner'); b.innerHTML = `<div style="font:900 ${48 * sm}px system-ui;letter-spacing:.06em;color:${color};text-shadow:0 3px 0 #000,0 0 24px ${color}88">${big}</div>${small ? `<div class="az-sh" style="font:700 ${16 * sm}px system-ui;margin-top:6px">${small}</div>` : ''}`;
      b.style.display = 'block'; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = `azpop ${ms}ms ease forwards`;
      clearTimeout(H._b); H._b = setTimeout(() => b.style.display = 'none', ms);
    },
    msg(from, text, ico = '📱') {
      const el = document.createElement('div'); el.className = 'az-sh';
      el.style.cssText = `background:#000b;border-radius:10px;padding:7px 10px;font:600 ${12 * sm}px/1.35 system-ui;transition:opacity .5s`;
      el.innerHTML = `<b style="color:#ffb36b">${ico} ${from}</b><br>${text}`;
      msgBox.prepend(el); while (msgBox.children.length > 3) msgBox.lastChild.remove();
      setTimeout(() => el.style.opacity = 0, 7000); setTimeout(() => el.remove(), 7600);
    },
    objective(t) { const o = $('obj'); if (!t) { o.style.display = 'none'; return; } o.innerHTML = t; o.style.display = 'block'; },
    timer(t) { const e = $('tmr'); if (t == null) { e.style.display = 'none'; return; } e.style.display = 'block'; e.textContent = typeof t === 'string' ? t : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; e.style.color = typeof t === 'number' && t < 10 ? '#ff6b6b' : '#ffe08a'; },
    hitMark() { const m = $('hitm'); m.style.opacity = 1; clearTimeout(H._m); H._m = setTimeout(() => m.style.opacity = 0, 120); }
  };

  /* ---------- markers (beams) ---------- */
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true); beamGeo.translate(0, .5, 0);
  const beamMat = c => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(c) }, t: { value: 0 }, k: { value: 1 } },
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 c; uniform float t, k; varying vec2 vU; void main(){ float a=(1.0-vU.y)*(0.5+0.15*sin(t*4.0+vU.y*12.0))*k; gl_FragColor=vec4(c*a,a); }' });
  const beams = new Set();
  G.beam = (x, z, color = '#ffd75e', o = {}) => {
    const m = new THREE.Mesh(beamGeo, beamMat(color)); const rad = o.r || 1.6, ht = o.h || 40; m.scale.set(rad, ht, rad);
    const ring = new THREE.Mesh(new THREE.RingGeometry(rad * .8, rad, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending }));
    const g = new THREE.Group(); g.add(m, ring); scene.add(g);
    const b = { g, m, color, x, z, y: o.y, set(x, z, y) { b.x = x; b.z = z; b.y = y; g.position.set(x, y ?? W.groundAt(x, z) + .05, z); }, remove() { scene.remove(g); m.material.dispose(); ring.material.dispose(); beams.delete(b); } };
    b.set(x, z, o.y); beams.add(b); return b;
  };
  // ring checkpoint for races and stunts
  G.ring = (x, z, h, color = '#3ff0e9', y, op = .85) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(7, .45, 8, 36), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.set(x, (y ?? 0) + 6, z); m.rotation.y = h; scene.add(m);
    return { m, remove() { scene.remove(m); m.material.dispose(); m.geometry.dispose(); } };
  };

  /* ---------- crimes + wanted ---------- */
  const copsNear = (x, z, d) => G.humans.some(h => h.kind === 'cop' && !h.dead && Z.dist2(h.x, h.z, x, z) < d * d) || G.vehicles.some(v => v.type === 'police' && !v.wrecked && v.ai && Z.dist2(v.x, v.z, x, z) < d * d);
  G.crime = (type, where) => {
    if (G.noCrime) return;
    const w = G.wanted, wx = where ? where.x : P.x, wz = where ? where.z : P.z;
    const seen = copsNear(wx, wz, 55);
    const add = { shots: seen ? .6 : 0, assault: 1, kill: seen ? 1 : .5, copkill: 2, copcar: 1, boom: seen ? .8 : .3, jack: seen ? 1 : 0, fight: .3 }[type] || 0;
    if (!add) return;
    w.heat += add; const lv = Math.min(5, Math.max(w.level, Math.floor(w.heat)));
    if (lv > w.level) { G.setWanted(lv); }
    w.unseen = 0;
  };
  G.setWanted = (n, lock) => {
    const w = G.wanted, before = w.level; w.level = Z.clamp(n, 0, 5); w.heat = Math.max(w.heat, w.level); if (n === 0) w.heat = 0; w.unseen = 0;
    if (lock !== undefined) w.lock = lock;
    if (w.level > before) { G.A.beep(true); if (before === 0) H.msg('Scanner', 'Dispatch: all units, suspect on the move.', '📻'); }
  };

  /* ---------- weapons ---------- */
  const wdef = () => WEAPONS[G.wi];
  G.giveWeapon = (id, ammo) => {
    const d = WEAPONS[id]; if (!G.inv[id]) G.inv[id] = { mag: Math.min(d.mag, ammo ?? d.start), ammo: Math.max(0, (ammo ?? d.start) - d.mag) };
    else G.inv[id].ammo += ammo ?? d.start;
    G.wi = id; G.A.pick();
  };
  const cycleWeapon = (dir) => {
    const have = WORDER.filter(k => G.inv[k] && (k === 'fists' || G.inv[k].mag + G.inv[k].ammo > 0));
    let i = have.indexOf(G.wi); i = (i + dir + have.length) % have.length; G.wi = have[i]; G.reloadT = 0; G.A.click();
  };
  const reload = () => { const d = wdef(), s = G.inv[G.wi]; if (!d.mag || s.mag >= d.mag || s.ammo <= 0 || G.reloadT > 0) return; G.reloadT = d.rocket ? .9 : 1.3; G.A.reload(); };
  const tv = new THREE.Vector3(), tv2 = new THREE.Vector3();
  // hit test a ray against people + vehicles + city. returns nearest hit
  G.rayHit = (ox, oy, oz, dx, dy, dz, max, ignore) => {
    let best = { t: W.ray(ox, oy, oz, dx, dy, dz, max), kind: 'world' };
    const sphere = (cx, cy, cz, rad) => { const lx = cx - ox, ly = cy - oy, lz = cz - oz, tc = lx * dx + ly * dy + lz * dz; if (tc < 0) return Infinity; const d2 = lx * lx + ly * ly + lz * lz - tc * tc; if (d2 > rad * rad) return Infinity; return tc - Math.sqrt(rad * rad - d2); };
    for (const hu of G.humans) {
      if (hu === ignore || hu.removed || hu.hidden || (hu.dead && !hu.fly)) continue;
      if (Z.dist2(hu.x, hu.z, ox, oz) > max * max) continue;
      const head = sphere(hu.x, hu.y + 1.72, hu.z, .2), body = Math.min(sphere(hu.x, hu.y + 1.25, hu.z, .34), sphere(hu.x, hu.y + .7, hu.z, .3));
      if (head < best.t) best = { t: head, kind: 'human', hu, head: true }; if (body < best.t) best = { t: body, kind: 'human', hu };
    }
    for (const v of G.vehicles) {
      if (v === ignore || v.removed) continue;
      if (Z.dist2(v.x, v.z, ox, oz) > (max + 6) * (max + 6)) continue;
      const sh = Math.sin(v.h), ch = Math.cos(v.h), rad = v.kind === 'plane' ? 2.5 : v.def.W / 2 + .1, span = v.def.L / 2 - rad;
      for (const o of [-span, 0, span]) { const t = sphere(v.x + sh * o, v.y + (v.kind === 'car' ? .8 : 1.6), v.z + ch * o, rad); if (t < best.t) best = { t, kind: 'veh', v }; }
    }
    best.x = ox + dx * best.t; best.y = oy + dy * best.t; best.z = oz + dz * best.t;
    return best;
  };
  const aimAssist = (dir, origin) => { // light snap for touch / gamepad
    if (!(G.touch || I.pad)) return dir;
    let best = null, bd = .18;
    for (const hu of G.humans) { if (hu.dead || hu.hidden || hu === P) continue; const hostile = hu.kind === 'cop' || hu.kind === 'gang' || hu.kind === 'guard' || hu.target; if (!hostile) continue;
      tv2.set(hu.x - origin.x, hu.y + 1.2 - origin.y, hu.z - origin.z); const d = tv2.length(); if (d > 60) continue; tv2.normalize(); const a = Math.acos(Z.clamp(tv2.dot(dir), -1, 1)); if (a < bd) { bd = a; best = tv2.clone(); } }
    return best ? dir.clone().lerp(best, .8).normalize() : dir;
  };
  G.spawnProjectile = (x, y, z, dx, dy, dz, spd, src, o = {}) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.08, .12, .7, 6).rotateX(Math.PI / 2), G.mat('#ddd', { emissive: 0xff6a00, emissiveIntensity: .5 }));
    m.position.set(x, y, z); scene.add(m); m.lookAt(x + dx, y + dy, z + dz);
    G.projectiles.push({ m, x, y, z, vx: dx * spd, vy: dy * spd, vz: dz * spd, life: 5, src, power: o.power || 1, grav: o.grav ?? 1.5, ignore: o.ignore });
    G.A.shot(o.snd || 'rocket', Math.hypot(x - cam.position.x, z - cam.position.z));
  };
  const updProjectiles = dt => {
    for (const p of G.projectiles) {
      p.life -= dt; p.vy -= p.grav * dt;
      const sp = Math.hypot(p.vx, p.vy, p.vz), dx = p.vx / sp, dy = p.vy / sp, dz = p.vz / sp, step = sp * dt;
      const hit = G.rayHit(p.x, p.y, p.z, dx, dy, dz, step + .5, p.ignore);
      if (hit.t <= step + .5 || p.life <= 0) { G.explode(hit.t <= step + .5 ? hit.x : p.x, hit.t <= step + .5 ? hit.y : p.y, hit.t <= step + .5 ? hit.z : p.z, p.power, p.src, p.ignore && p.ignore.kind ? p.ignore : null); p.dead = true; scene.remove(p.m); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.m.position.set(p.x, p.y, p.z); p.m.lookAt(p.x + dx, p.y + dy, p.z + dz);
      G.fx.smoke(p.x, p.y, p.z, .7, .35); G.fx.flame(p.x, p.y, p.z, .3);
    }
    G.projectiles = G.projectiles.filter(p => !p.dead);
  };
  // shooting from the player: origin = camera, damage what the crosshair is on
  const playerShoot = (d, origin, dir, muzzle, vehicle) => {
    const n = d.pellets || 1;
    for (let k = 0; k < n; k++) {
      tv.copy(dir); tv.x += (Math.random() - .5) * d.spread * 2; tv.y += (Math.random() - .5) * d.spread * 2; tv.z += (Math.random() - .5) * d.spread * 2; tv.normalize();
      const hit = G.rayHit(origin.x, origin.y, origin.z, tv.x, tv.y, tv.z, d.range, vehicle || P);
      G.fx.tracer(muzzle.x, muzzle.y, muzzle.z, hit.x, hit.y, hit.z);
      if (hit.kind === 'human') { G.hurt(hit.hu, d.dmg * (hit.head ? 2.5 : 1), P, { from: P }); H.hitMark(); }
      else if (hit.kind === 'veh') { G.damageVehicle(hit.v, d.dmg * .45, P); G.fx.spark(hit.x, hit.y, hit.z, 4); H.hitMark(); }
      else if (hit.t < d.range) G.fx.spark(hit.x, hit.y, hit.z, 4);
      G.onShotHit && G.onShotHit(hit);
    }
    G.fx.muzzle(muzzle.x, muzzle.y, muzzle.z);
    G.A.shot(d.snd, 0);
    G.panic(P.x, P.z, 35);
    if (!G.noCrime && copsNear(P.x, P.z, 45)) G.crime('shots');
  };
  const tryFire = (dt, firing, origin, dir) => {
    const d = wdef(), s = G.inv[G.wi];
    G.fireCool -= dt; if (G.reloadT > 0) { G.reloadT -= dt; if (G.reloadT <= 0) { const need = d.mag - s.mag, take = Math.min(need, s.ammo); s.mag += take; s.ammo -= take; } return; }
    if (!firing || G.fireCool > 0) return;
    if (!d.auto && G.semiHeld) return;
    G.semiHeld = true; G.fireCool = d.rate;
    if (d.melee) { // punch
      P.punch = .3; G.A.shot('punch', 0);
      for (const hu of G.humans) { if (hu === P || hu.dead || hu.hidden) continue; const dx = hu.x - P.x, dz = hu.z - P.z; if (dx * dx + dz * dz > 2.6) continue; const f = (dx * Math.sin(P.h) + dz * Math.cos(P.h)); if (f < .2) continue; G.hurt(hu, d.dmg, P, { force: hu.hp <= d.dmg ? [Math.sin(P.h) * 5, 3, Math.cos(P.h) * 5] : null, from: P }); H.hitMark(); if (hu.kind === 'ped' && !hu.dead) G.scare(hu, P, 10); G.crime(hu.kind === 'cop' ? 'assault' : 'fight', hu); break; }
      return;
    }
    if (s.mag <= 0) { G.A.empty(); reload(); return; }
    s.mag--;
    const hand = tv2.set(.3, 1.45, .55).applyAxisAngle(new THREE.Vector3(0, 1, 0), P.h).add(new THREE.Vector3(P.x, P.y, P.z)).clone();
    const aimDir = aimAssist(dir, origin);
    if (d.rocket) G.spawnProjectile(hand.x, hand.y, hand.z, aimDir.x, aimDir.y, aimDir.z, 60, P, { ignore: P });
    else playerShoot(d, origin, aimDir, hand);
    P.aimT = 1.2;
    if (s.mag <= 0 && s.ammo > 0) reload();
  };

  /* ---------- vehicles: enter / exit ---------- */
  const nearestVehicle = () => {
    let best = null, bd = 1e9;
    for (const v of G.vehicles) { if (v.removed || v.wrecked) continue; const d = Math.hypot(v.x - P.x, v.z - P.z) - v.def.L / 2; const lim = v.kind === 'plane' ? 4 : v.kind === 'heli' ? 3.5 : 2.2; if (d < lim && Math.abs(v.y - P.y) < 3 && d < bd) { bd = d; best = v; } }
    return best;
  };
  G.enterVehicle = (v, instant) => {
    if (v.ai && v.ai.mode !== 'player' && v.kind === 'car') { // pull the driver out
      const sh = Math.sin(v.h), ch = Math.cos(v.h), dx = v.x + ch * 2, dz = v.z - sh * 2;
      if (v.type === 'police' || v.ai.mode === 'police') { const c = G.spawnArmed('cop', dx, dz); G.crime('jack', v); G.setWanted(Math.max(1, G.wanted.level)); c.home = { x: dx, z: dz }; }
      else if (v.ai.mode === 'traffic' || v.ai.mode === 'chaser') { const p = G.spawnPed(dx, dz, 0, 0, 0); Object.assign(p, G.nearestCorner(dx, dz)); G.scare(p, P, 10); G.crime('jack', v); if (Math.random() < .2) { p.kind = 'ped'; } }
    }
    v.ai = { mode: 'player' }; v.driver = P; P.car = v; P.hidden = true; P.m.visible = false;
    if (G.camMode === 'tp') G.yaw = v.h + Math.PI; G.camOrbit = 0;
    if (!instant) G.A.click();
    if (v.kind === 'heli' || v.kind === 'plane') H.msg('Tip', v.kind === 'heli' ? 'Space climbs, Shift drops, W/S tilt, A/D turn, Q/E strafe. Click to fire.' : 'W/S throttle, A/D bank, mouse or ↑↓ pitch. Reach ~120 km/h on the runway and pull up.', '✈️');
    if (v.kind === 'tank') H.msg('Tip', 'Aim the turret with the mouse, click to fire the cannon.', '🪖');
    G.onEnter && G.onEnter(v);
  };
  G.exitVehicle = (forced) => {
    const v = P.car; if (!v) return;
    const sh = Math.sin(v.h), ch = Math.cos(v.h), side = v.kind === 'tank' ? 2.6 : v.kind === 'plane' ? 2.5 : v.def.W / 2 + .7;
    let x = v.x + ch * side, z = v.z - sh * side;
    const p = { x, z }; W.collide(p, .35, v.y); x = p.x; z = p.z;
    P.x = x; P.z = z; P.y = v.y + (v.kind === 'car' ? 0 : v.seatY * .5); P.vy = 0; P.h = v.h; P.vx = v.vx * .5; P.vz = v.vz * .5;
    v.driver = null; v.ai = null; P.car = null; P.hidden = false; P.m.visible = true;
    if (v.speed > 14 && v.kind === 'car' && !forced) { G.hurt(P, v.speed * 1.2, null, { silent: false }); P.tumble = .8; }
    if (forced) G.hurt(P, v.kind === 'car' ? 30 : 45, null);
    G.yaw = v.h + Math.PI;
    G.onExit && G.onExit(v);
  };

  /* ---------- pickups ---------- */
  const pickGeo = { cash: new THREE.BoxGeometry(.5, .25, .3), health: null, armor: new THREE.BoxGeometry(.55, .6, .25), weapon: new THREE.BoxGeometry(.18, .25, .9), tag: new THREE.CylinderGeometry(.12, .12, .5, 10) };
  const crossGeo = Z.mergeGeoms(THREE, [new THREE.BoxGeometry(.6, .2, .2), new THREE.BoxGeometry(.2, .6, .2)]);
  G.addPickup = (kind, x, z, o = {}) => {
    const col = { cash: '#46d17a', health: '#ff4f5a', armor: '#3f8cff', weapon: '#ffcf4a', tag: '#ff4fd8' }[kind];
    const m = new THREE.Mesh(kind === 'health' ? crossGeo : pickGeo[kind], G.mat(col, { emissive: col, emissiveIntensity: .6 }));
    const y = o.y ?? W.groundAt(x, z); m.position.set(x, y + .9, z); scene.add(m);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: G.T.glow, color: col, transparent: true, opacity: .7, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(2, 2, 1); m.add(glow);
    const p = { kind, x, z, m, ...o, y }; G.pickups.push(p); return p;
  };
  G.dropCash = (x, z, amt) => G.addPickup('cash', x, z, { amount: amt, life: 30 });
  const fixedPickups = () => {
    const pp = W.poi;
    G.addPickup('health', pp.hospital.x, pp.hospital.z + 4, { respawn: 30 });
    G.addPickup('armor', pp.policeLot.x, pp.policeLot.z, { respawn: 60 });
    G.addPickup('weapon', pp.hideout.x, pp.hideout.z, { weapon: 'smg', respawn: 60 });
    G.addPickup('weapon', pp.diner.x + 10, pp.diner.z - 1, { weapon: 'shotgun', respawn: 60 });
    G.addPickup('weapon', pp.tank.x - 8, pp.tank.z + 14, { weapon: 'rifle', respawn: 60 });
    G.addPickup('weapon', pp.tank.x + 8, pp.tank.z + 14, { weapon: 'launcher', respawn: 90 });
    G.addPickup('armor', W.fountain.x + 18, W.fountain.z - 18, { respawn: 90 });
    G.addPickup('health', W.rc(1) + 12, W.rc(7) - 12, { respawn: 45 });
    // spray-can tags hidden around town. some need a ramp, some need a helicopter
    const roof = pp.police.roof;
    const TAGS = [[W.fountain.x, W.fountain.z + 30], [W.rc(0) - 12, W.rc(0) - 12], [W.rc(8) + 12, W.rc(8) + 12], [W.rc(0) - 12, W.rc(8) + 12], [Z.CITY.AIR.x1 - 8, -230], [pp.tank.x, pp.tank.z + 20],
      [roof.x + 4, roof.z + 4, roof.y], [pp.jewel.x, pp.jewel.z + 18], [pp.bank.vault.x - 6, pp.bank.vault.z - 2], [W.ramps[8].x, W.ramps[8].z - 30, 0], [W.rc(4) + 30, W.rc(6) + 30], [W.rc(7) + 26, W.rc(1) + 10]];
    TAGS.forEach(([x, z, y], i) => { if (!G.tags.includes(i)) G.addPickup('tag', x, z, { tag: i, y }); });
  };
  const updPickups = dt => {
    const px = P.car ? P.car.x : P.x, pz = P.car ? P.car.z : P.z, py = P.car ? P.car.y : P.y;
    for (const p of G.pickups) {
      if (p.gone) { if (p.respawn) { p.rt -= dt; if (p.rt <= 0) { p.gone = false; p.m.visible = true; } } continue; }
      p.m.rotation.y += dt * 2; p.m.position.y = p.y + .9 + Math.sin(G.time * 3 + p.x) * .12;
      if (p.life !== undefined) { p.life -= dt; if (p.life <= 0) { p.gone = true; p.dead = true; scene.remove(p.m); continue; } }
      const r = P.car ? 3 : 1.4;
      if (Z.dist2(px, pz, p.x, p.z) > r * r || Math.abs(py - p.y) > 2.5) continue;
      if (P.car && (p.kind === 'weapon' || p.kind === 'armor')) continue;
      if (p.kind === 'cash') { G.cash += p.amount; G.A.cash(); }
      else if (p.kind === 'health') { if (P.hp >= P.maxHp) continue; P.hp = P.maxHp; G.A.pick(); }
      else if (p.kind === 'armor') { if (G.armor >= 100) continue; G.armor = 100; G.A.pick(); }
      else if (p.kind === 'weapon') { G.giveWeapon(p.weapon); H.msg('Picked up', WEAPONS[p.weapon].name, WEAPONS[p.weapon].icon); }
      else if (p.kind === 'tag') { G.tags.push(p.tag); G.cash += 250; G.A.cash(); H.banner('TAG FOUND', `${G.tags.length} / 12 neon tags · +$250`, '#ff4fd8', 2200); if (G.tags.length === 12) { G.cash += 10000; H.msg('Mama Dee', 'You found every tag in the city? Here\'s $10,000. Respect.'); } G.persist(); }
      p.gone = true; p.m.visible = false; p.rt = p.respawn || 0; if (!p.respawn) { p.dead = true; scene.remove(p.m); }
    }
    G.pickups = G.pickups.filter(p => !p.dead);
  };

  /* ---------- skid marks ---------- */
  const SK = 400, skPos = new Float32Array(SK * 12), skGeo = new THREE.BufferGeometry(); let skI = 0;
  skGeo.setAttribute('position', new THREE.BufferAttribute(skPos, 3)); const skIdx = []; for (let k = 0; k < SK; k++) skIdx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); skGeo.setIndex(skIdx);
  const skMesh = new THREE.Mesh(skGeo, new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); skMesh.frustumCulled = false; scene.add(skMesh);
  G.skid = v => {
    if (!v.lastSkid) v.lastSkid = {};
    const sh = Math.sin(v.h), ch = Math.cos(v.h), d = v.def;
    for (const s of [-1, 1]) {
      const x = v.x - sh * d.wb / 2 + ch * s * (d.W / 2 - .2), z = v.z - ch * d.wb / 2 - sh * s * (d.W / 2 - .2), y = W.groundAt(x, z) + .025;
      const last = v.lastSkid[s];
      if (last && Z.dist2(last.x, last.z, x, z) < 4 && Z.dist2(last.x, last.z, x, z) > .04) {
        const k = skI; skI = (skI + 1) % SK; const w = .13, px = ch * w, pz = -sh * w;
        skPos.set([last.x - px, last.y, last.z - pz, last.x + px, last.y, last.z + pz, x + px, y, z + pz, x - px, y, z - pz], k * 12);
      }
      v.lastSkid[s] = { x, y, z };
    }
    skGeo.attributes.position.needsUpdate = true;
  };

  /* ---------- spawning ---------- */
  const desired = { peds: settings.quality === 'high' ? 28 : 12, traffic: settings.quality === 'high' ? 18 : 9, parked: settings.quality === 'high' ? 8 : 3 };
  const camFwd = new THREE.Vector3();
  const outOfView = (x, z, minD = 60) => { cam.getWorldDirection(camFwd); const dx = x - cam.position.x, dz = z - cam.position.z, d = Math.hypot(dx, dz); return d > minD || (dx * camFwd.x + dz * camFwd.z) / (d || 1) < .2; };
  const TYPES = ['sedan', 'sedan', 'compact', 'compact', 'taxi', 'van', 'muscle', 'sports', 'sedan'];
  const spawnTraffic = (near) => {
    for (let k = 0; k < 12; k++) {
      const a = W.nodes[Math.floor(Math.random() * W.nodes.length)], nb = W.neighbours(a), b = nb[Math.floor(Math.random() * nb.length)];
      const t = .25 + Math.random() * .5, dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
      const x = a.x + dx * t - uz * 3.4, z = a.z + dz * t + ux * 3.4, d = Math.hypot(x - P.x, z - P.z);
      if (near ? (d < 25 || d > 140) : (d < 70 || d > 170)) continue;
      if (!near && !outOfView(x, z, 90)) continue;
      if (G.vehicles.some(v => !v.removed && Z.dist2(v.x, v.z, x, z) < 100)) continue;
      const v = G.spawnCar(Z.pick(Math.random, TYPES), x, z, Math.atan2(ux, uz), { ai: G.trafficAI(a, b) });
      v.traffic = true; v.vx = ux * 8; v.vz = uz * 8; return v;
    }
  };
  const spawnParked = (near) => {
    for (let k = 0; k < 10; k++) {
      const a = W.nodes[Math.floor(Math.random() * W.nodes.length)], nb = W.neighbours(a), b = nb[Math.floor(Math.random() * nb.length)];
      const t = .3 + Math.random() * .4, dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
      const x = a.x + dx * t - uz * 6.4, z = a.z + dz * t + ux * 6.4, d = Math.hypot(x - P.x, z - P.z);
      if (near ? (d < 12 || d > 110) : (d < 60 || d > 140)) continue;
      if (!near && !outOfView(x, z, 70)) continue;
      if (W.ramps.some(r => Z.dist2(r.x, r.z, x, z) < 200) || G.vehicles.some(v => !v.removed && Z.dist2(v.x, v.z, x, z) < 64)) continue;
      const v = G.spawnCar(Z.pick(Math.random, TYPES), x, z, Math.atan2(ux, uz)); v.parked = true; return v;
    }
  };
  const spawnPeds = (near) => {
    const s = G.randomSidewalk(P.x, P.z, near ? 8 : 50, near ? 90 : 120); if (!s) return;
    if (!near && !outOfView(s.x, s.z, 50)) return;
    G.spawnPed(s.x, s.z, s.bi, s.bj, s.bc);
  };
  // the fun stuff parked at the airfield + plaza
  const specials = [];
  const spawnSpecial = (kind) => {
    const pp = W.poi; let v;
    if (kind === 'tank') v = G.spawnTank(pp.tank.x, pp.tank.z, pp.tank.h);
    if (kind === 'plane') v = G.spawnPlane(pp.runway.x, pp.runway.z, pp.runway.h);
    if (kind === 'heli') v = G.spawnHeli(pp.helipad.x, pp.helipad.z, Math.PI);
    if (kind === 'heli2') v = G.spawnHeli(pp.police.roof.x, pp.police.roof.z, 0, { color: '#2a3f7a' });
    if (kind === 'sports') v = G.spawnCar('sports', W.fountain.x + 16, W.fountain.z + 22, Math.PI / 2, { color: '#ff7a59' });
    if (kind === 'muscle') v = G.spawnCar('muscle', pp.hideout.x, pp.hideout.z + 2, Math.PI, { color: '#ffd23f' });
    v.special = kind; specials.push(v); return v;
  };
  let spawnT = 0;
  const manageSpawns = (dt) => {
    spawnT -= dt; if (spawnT > 0) return; spawnT = .35;
    const px = P.car ? P.car.x : P.x, pz = P.car ? P.car.z : P.z;
    // humans
    for (const hu of G.humans) {
      if (hu === P || hu.removed) continue;
      const d = Math.hypot(hu.x - px, hu.z - pz);
      if ((hu.kind === 'ped' && d > 150) || (hu.dead && hu.t > 12 && (d > 40 || outOfView(hu.x, hu.z, 30))) || (hu.kind === 'cop' && d > 200)) G.removeHuman(hu);
    }
    G.humans = G.humans.filter(h => !h.removed);
    const peds = G.humans.filter(h => h.kind === 'ped' && !h.dead).length;
    if (peds < desired.peds && P.y < 30) spawnPeds(false);
    // vehicles
    for (const v of G.vehicles) {
      if (v.removed || v.driver === P || v.special || v.keep) continue;
      const d = Math.hypot(v.x - px, v.z - pz);
      if ((v.traffic || v.parked || v.ai?.mode === 'chaser') && d > 220) G.removeVehicle(v);
      else if (v.wrecked && d > 120 && outOfView(v.x, v.z)) G.removeVehicle(v);
      else if (v.copCar && d > 280) G.removeVehicle(v);
      else if (!v.ai && !v.parked && !v.traffic && d > 200 && !v.mission) G.removeVehicle(v);
    }
    G.vehicles = G.vehicles.filter(v => !v.removed);
    const traffic = G.vehicles.filter(v => v.traffic && v.ai && v.ai.mode === 'traffic').length, parked = G.vehicles.filter(v => v.parked && !v.driver).length;
    if (traffic < desired.traffic) spawnTraffic(false);
    if (parked < desired.parked) spawnParked(false);
    for (const k of ['tank', 'plane', 'heli', 'heli2', 'sports', 'muscle']) { const v = specials.find(s => s.special === k && !s.removed); if (!v) { const pp = { tank: W.poi.tank, plane: W.poi.runway, heli: W.poi.helipad, heli2: W.poi.police.roof, sports: W.fountain, muscle: W.poi.hideout }[k]; if (Math.hypot(pp.x - px, pp.z - pz) > 150) spawnSpecial(k); } else if ((v.wrecked || v.driver === P) && v.special) { v.special = null; if (v.wrecked) v.keep = false; } }
    specials.splice(0, specials.length, ...specials.filter(s => !s.removed && s.special));
  };

  /* ---------- police ---------- */
  let copSpawnT = 0, heli = null, heliT = 0;
  G.copsExit = (v) => {
    const sh = Math.sin(v.h), ch = Math.cos(v.h);
    for (const s of [1, -1]) { if (G.humans.filter(h => h.kind === 'cop' && !h.dead).length > 9) break; const c = G.spawnArmed('cop', v.x + ch * s * 1.8, v.z - sh * s * 1.8, { weapon: G.wanted.level >= 4 ? 'smg' : G.wanted.level >= 3 && s > 0 ? 'shotgun' : 'pistol' }); c.home = { x: v.x, z: v.z }; }
  };
  const updPolice = (dt) => {
    const w = G.wanted, px = P.car ? P.car.x : P.x, pz = P.car ? P.car.z : P.z, py = P.car ? P.car.y : P.y;
    // can any cop see the player?
    let seen = false;
    for (const h of G.humans) if (h.kind === 'cop' && !h.dead && Z.dist2(h.x, h.z, px, pz) < 55 * 55 && W.los(h.x, h.y + 1.6, h.z, px, py + 1, pz)) { seen = true; break; }
    if (!seen) for (const v of G.vehicles) if (v.copCar && !v.wrecked && Z.dist2(v.x, v.z, px, pz) < 70 * 70 && W.los(v.x, v.y + 1.4, v.z, px, py + 1, pz)) { seen = true; break; }
    if (!seen && heli && !heli.wrecked && Z.dist2(heli.x, heli.z, px, pz) < 120 * 120) seen = true;
    w.seen = seen;
    if (w.level > 0 && !w.lock) { if (seen) w.unseen = 0; else { w.unseen += dt; if (w.unseen > 7 + w.level * 4) { G.setWanted(0); H.msg('Scanner', 'Dispatch: suspect lost. Resume patrol.', '📻'); G.onLostCops && G.onLostCops(); } } }
    // cars
    const want = w.level === 0 ? 0 : Math.min(w.level + (w.level >= 3 ? 1 : 0), G.mob ? 3 : 5);
    const cars = G.vehicles.filter(v => v.copCar && !v.wrecked && v.ai && v.ai.mode === 'police');
    copSpawnT -= dt;
    if (cars.length < want && copSpawnT <= 0) {
      copSpawnT = 2.5;
      const near = W.nodes.filter(n => { const d = Math.hypot(n.x - px, n.z - pz); return d > 90 && d < 170; });
      const n = near[Math.floor(Math.random() * near.length)];
      if (n) { const h = Math.atan2(px - n.x, pz - n.z); const v = G.spawnCar('police', n.x + 3, n.z, h, { ai: { mode: 'police', spd: 32 + w.level * 4 } }); v.copCar = true; v.vx = Math.sin(h) * 15; v.vz = Math.cos(h) * 15; }
    }
    if (w.level === 0) for (const v of cars) { v.ai = G.trafficAI(W.nearestNode(v.x, v.z), W.neighbours(W.nearestNode(v.x, v.z))[0]); v.traffic = true; }
    // siren volume from the nearest chasing car
    let sd = 1e9; for (const v of cars) sd = Math.min(sd, Math.hypot(v.x - cam.position.x, v.z - cam.position.z));
    G.A.siren(w.level > 0 ? Z.clamp(1 - sd / 160, 0, 1) : 0, G.time);
    // helicopter from 3 stars
    heliT -= dt;
    if (w.level >= 3 && (!heli || heli.removed) && heliT <= 0) { heli = G.spawnHeli(px + 150, pz + 150, 0, { police: true, color: '#1f2f5a' }); heli.y = 60; heli.spin = 1; heli.copHeli = true; heli.driver = { ai: true }; heli.ai = null; }
    if (heli && !heli.removed) {
      if (heli.wrecked) { if (!heli.downT) { heli.downT = 1; heliT = 40; H.msg('Scanner', 'Air unit down! Air unit down!', '📻'); } if (heli.y <= W.solidAt(heli.x, heli.z) + .1 || Math.hypot(heli.x - px, heli.z - pz) > 300) { G.removeVehicle(heli); heli = null; } }
      else if (w.level < 3) { heli.ctrl = { tx: heli.x + 400, tz: heli.z + 400 }; if (Math.hypot(heli.x - px, heli.z - pz) > 300) { G.removeVehicle(heli); heli = null; } }
      else {
        const a = G.time * .35, tx = px + Math.cos(a) * 32, tz = pz + Math.sin(a) * 32, ty = Math.max(W.solidAt(tx, tz), py) + 26;
        heli.vx = Z.lerp(heli.vx, Z.clamp((tx - heli.x) * .8, -30, 30), dt); heli.vz = Z.lerp(heli.vz, Z.clamp((tz - heli.z) * .8, -30, 30), dt); heli.vy = Z.lerp(heli.vy, Z.clamp(ty - heli.y, -8, 8), dt * 2);
        const want = Math.atan2(px - heli.x, pz - heli.z); heli.h += Z.wrapA(want - heli.h) * dt * 1.5;
        if (heli.spot) { heli.spot.intensity = sky.night * 400; heli.spot.target.position.set(0, -10, 4); heli.spot.target.updateMatrixWorld(); heli.body.worldToLocal(heli.spot.target.position.set(px, py, pz)); }
        heli.cool -= dt; if (heli.cool <= 0 && w.level >= 3) { heli.cool = 1.6; const fake = { x: heli.x, y: heli.y - 2.5, z: heli.z, h: heli.h }; G.npcShoot(fake, px, py + 1, pz, { dmg: 7, acc: .35, snd: 'rifle' }); }
      }
    }
    // arrest on 1 star: cop grabs a slow player on foot
    if (w.level >= 1 && !P.car && !G.dead) {
      const close = G.humans.find(h => h.kind === 'cop' && !h.dead && Z.dist2(h.x, h.z, P.x, P.z) < 1.8 * 1.8);
      if (close && P.spd < 2.5 && w.level <= 2) { G.bustT = (G.bustT || 0) + dt; if (G.bustT > 1.2) G.onBusted(); } else G.bustT = 0;
    }
  };
  // the heli is not driven by the vehicle update's AI, so steer it here: let updateVehicles run its physics with these controls
  const heliCtrl = v => {
    if (!v.copHeli) return null;
    return { thr: 0, steer: 0, lift: 0 };
  };

  /* ---------- death / arrest ---------- */
  G.onPlayerDeath = () => { if (G.dead) return; G.dead = true; G.A.fail(); showDead('FLATLINED', '#ff4f5a', W.poi.hospital, 'Hospital bill', .1); };
  G.onBusted = () => { if (G.dead) return; G.dead = true; G.A.fail(); showDead('NABBED', '#5aa9ff', { x: W.poi.police.x, z: W.poi.police.z - 6 }, 'Bail', .08, true); };
  const showDead = (word, col, at, why, frac, busted) => {
    G.missionFail && G.missionFail(word === 'NABBED' ? 'You got arrested.' : 'You died.');
    const d = $('dead'); d.style.display = 'grid'; $('deadt').textContent = word; $('deadt').style.color = col;
    cv.style.filter = 'grayscale(1) contrast(1.1)';
    setTimeout(() => {
      if (P.car) G.exitVehicle(true);
      const fee = Math.min(Math.round(G.cash * frac), 2000); G.cash = Math.max(0, G.cash - fee);
      if (busted) { for (const k of Object.keys(G.inv)) if (k !== 'fists' && k !== 'pistol') delete G.inv[k]; G.wi = 'pistol'; }
      P.dead = false; P.hp = P.maxHp; G.armor = 0; P.fly = null; P.x = at.x; P.z = at.z; P.y = W.groundAt(at.x, at.z); P.vy = 0; P.m.rotation.set(0, 0, 0);
      G.setWanted(0, false); G.dead = false; G.bustT = 0;
      for (const h of G.humans) if (h.kind === 'cop' || h.kind === 'gang') G.removeHuman(h);
      G.humans = G.humans.filter(h => !h.removed);
      for (const v of G.vehicles) if (v.copCar) G.removeVehicle(v);
      d.style.display = 'none'; cv.style.filter = '';
      H.msg(why, `-${Z.money(fee)}`, busted ? '🚓' : '🏥');
    }, 3200);
  };

  /* ---------- camera ---------- */
  let camOrbitT = 0;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), desiredPos = new THREE.Vector3(), lookAt = new THREE.Vector3();
  const updCamera = (dt, look) => {
    const v = P.car;
    let dist, height, tx, ty, tz, fov = 62;
    if (look.x || look.y) camOrbitT = 1.8;
    camOrbitT -= dt;
    if (G.camMode === 'fp') {
      if (v) {
        const sh = Math.sin(v.h), ch = Math.cos(v.h);
        const eye = v.kind === 'car' ? [.38, v.def.h1 + .55, (v.def.L / 2) * .05] : v.kind === 'tank' ? [0, 3.1, .5] : v.kind === 'heli' ? [.4, 2.1, .9] : [0, 2.3, 1.1];
        v.m.updateMatrixWorld(); camPos.set(eye[0], eye[1], eye[2]).applyMatrix4(v.m.matrixWorld);
        if (camOrbitT < 0) { G.yaw = Z.lerp(G.yaw, v.h + Math.PI, dt * 6); G.pitch = Z.lerp(G.pitch, v.kind === 'plane' ? -v.pitch : 0.05, dt * 4); }
        cam.position.copy(camPos);
        const fy = G.yaw + Math.PI; lookAt.set(camPos.x + Math.sin(fy) * Math.cos(G.pitch), camPos.y - Math.sin(G.pitch), camPos.z + Math.cos(fy) * Math.cos(G.pitch));
        cam.lookAt(lookAt); if (v.kind === 'plane') cam.rotateZ(-v.roll);
      } else {
        camPos.set(P.x, P.y + 1.68, P.z); cam.position.copy(camPos);
        const fy = G.yaw + Math.PI; cam.lookAt(camPos.x + Math.sin(fy) * Math.cos(G.pitch), camPos.y - Math.sin(G.pitch), camPos.z + Math.cos(fy) * Math.cos(G.pitch));
        P.m.visible = false;
      }
      { const f = Z.lerp(cam.fov, P.aiming ? 50 : 70 + (v ? Math.min((v.speed || 0) * .3, 18) : 0), dt * 6); cam.fov = isFinite(f) ? f : 70; } cam.updateProjectionMatrix();
      return;
    }
    if (!P.hidden && !P.car) P.m.visible = true;
    if (v) {
      const big = v.kind === 'heli' ? 1 : v.kind === 'plane' ? 1 : 0;
      dist = v.kind === 'tank' ? 11 : v.kind === 'heli' ? 15 : v.kind === 'plane' ? 18 : 5.2 + v.def.L * .45; height = v.kind === 'plane' ? 4.5 : big ? 4.5 : v.kind === 'tank' ? 4 : 1.9;
      tx = v.x; ty = v.y + (v.kind === 'car' ? 1.2 : 2.2); tz = v.z;
      if (v.kind === 'tank') { /* free orbit, turret follows */ }
      else if (camOrbitT < 0) {
        const vel = Math.hypot(v.vx, v.vz), dirH = vel > 3 && v.kind === 'car' && v.vf > -1 ? Math.atan2(v.vx, v.vz) : v.kind === 'car' && v.vf < -2 ? v.h : v.h;
        const target = (v.kind === 'car' ? Z.lerp(v.h, v.h + Z.wrapA(dirH - v.h), .5) : v.h) + Math.PI;
        G.yaw += Z.wrapA(target - G.yaw) * Math.min(1, dt * (v.kind === 'car' ? 3.5 : 2.5));
        G.pitch = Z.lerp(G.pitch, v.kind === 'plane' ? .12 - v.pitch * .8 : .16, dt * 2);
      }
      fov = 62 + Math.min((v.speed || 0) * (v.kind === 'plane' ? .12 : .35), 22);
    } else {
      const aiming = P.aiming;
      dist = aiming ? 2.3 : 4.3; height = .25;
      const rx = Math.cos(G.yaw), rz = -Math.sin(G.yaw), sho = aiming ? .62 : .45;
      tx = P.x + rx * sho; ty = P.y + 1.62; tz = P.z + rz * sho;
      fov = aiming ? 46 : 62 + (P.spd > 6 ? 5 : 0);
    }
    const cp = Math.cos(G.pitch), sp = Math.sin(G.pitch);
    desiredPos.set(tx + Math.sin(G.yaw) * dist * cp, ty + height + sp * dist, tz + Math.cos(G.yaw) * dist * cp);
    // keep the camera out of walls
    const dx = desiredPos.x - tx, dy = desiredPos.y - ty, dz = desiredPos.z - tz, dl = Math.hypot(dx, dy, dz);
    const hit = W.ray(tx, ty, tz, dx / dl, dy / dl, dz / dl, dl);
    if (hit < dl) {
      const d = Math.max(hit - .35, 0); desiredPos.set(tx + dx / dl * d, ty + dy / dl * d, tz + dz / dl * d);
      // pinned against a wall: rise up over the car instead of ending up inside it
      const minD = v ? 3 : .9;
      if (d < minD) { const up = W.ray(tx, ty, tz, 0, 1, 0, 6), lift = Math.min((minD - d) * 1.4, up - .4); if (lift > 0) desiredPos.y += lift; }
    }
    desiredPos.y = Math.max(desiredPos.y, W.groundAt(desiredPos.x, desiredPos.z) + .3);
    const k = v ? 1 - Math.exp(-dt * 14) : 1 - Math.exp(-dt * 28);
    cam.position.lerp(desiredPos, k);
    camLook.set(tx, ty, tz);
    if (shakeK > .01) { cam.position.x += (Math.random() - .5) * shakeK * .6; cam.position.y += (Math.random() - .5) * shakeK * .6; shakeK *= Math.exp(-dt * 6); }
    cam.lookAt(camLook);
    if (v && v.kind === 'plane') cam.rotateZ(-v.roll * .4);
    { const f = Z.lerp(cam.fov, fov, dt * 5); cam.fov = isFinite(f) ? f : 62; } cam.updateProjectionMatrix();
  };

  /* ---------- player update ---------- */
  const pc = { thr: 0, brk: 0, steer: 0, hand: 0 };
  let lastInteract = null;
  const supportAt = (x, z, y) => { let g = W.groundAt(x, z); W.near(x, z, x, z, b => { if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.h <= y + .5 && b.h > g) g = b.h; }); return g; };
  G.supportAt = supportAt;
  const updPlayer = (dt) => {
    const pad = I.pad, t = I.touch;
    const k = c => I.down(c);
    // movement axes
    let mx = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0);
    let mz = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0);
    if (pad) { mx += pad.lx; mz -= pad.ly; } if (t.on) { mx += t.mx; mz += t.my; }
    mx = Z.clamp(mx, -1, 1); mz = Z.clamp(mz, -1, 1);
    // look
    const sens = .0022 * settings.sens;
    let lx = I.mx * sens + (pad ? pad.rx * 2.6 * dt : 0) + t.lookX * .006 * settings.sens, ly = I.my * sens * (settings.invert ? -1 : 1) + (pad ? pad.ry * 2 * dt : 0) + t.lookY * .006 * settings.sens;
    const v = P.car;
    const planeMouse = v && v.kind === 'plane';
    if (!planeMouse) { G.yaw -= lx; G.pitch = Z.clamp(G.pitch + ly, -1.1, 1.2); }
    const firing = I.fire || (pad && pad.rt > .5 && !v) || t.fire;
    if (!firing) G.semiHeld = false;
    if (I.hit('KeyC') || I.hit('KeyV') || (pad && pad.hit(8))) { G.camMode = G.camMode === 'tp' ? 'fp' : 'tp'; settings.fpv = G.camMode === 'fp'; }
    if (I.hit('KeyM')) { G.A.toggle(); }
    if (P.dead || G.dead) { pc.thr = pc.brk = pc.steer = 0; pc.hand = 1; G.playerControls = pc; return { x: lx, y: ly }; }

    if (I.hit('KeyF') || I.hit('Enter') || (pad && pad.hit(3)) || t.enter) {
      t.enter = false;
      if (v) { if (v.kind === 'car' ? v.speed < 30 : v.kind === 'tank' ? true : v.kind === 'heli' ? true : v.speed < 15 || v.y - W.solidAt(v.x, v.z) > 3) G.exitVehicle(); }
      else { const n = nearestVehicle(); if (n && !(n.mission && n.locked)) G.enterVehicle(n); }
    }
    if (v) {
      const hb = k('Space') || (pad && pad.held(0)) || t.jump;
      if (v.kind === 'car') {
        pc.thr = Math.max(0, mz) + (pad ? pad.rt : 0); pc.brk = Math.max(0, -mz) + (pad ? pad.lt : 0); pc.steer = -mx; pc.hand = hb ? 1 : 0; pc.analog = !!(pad && pad.lx) || t.on;
        pc.thr = Z.clamp(pc.thr, 0, 1); pc.brk = Z.clamp(pc.brk, 0, 1);
        G.A.horn(k('KeyH') || (pad && pad.held(10)));
        if (k('KeyH') && G.wanted.level === 0) for (const h of G.humans) if (h.kind === 'ped' && Z.dist2(h.x, h.z, v.x, v.z) < 100 && Math.random() < dt * 2) G.scare(h, v, 3);
      } else if (v.kind === 'tank') {
        pc.thr = Math.max(0, mz); pc.brk = Math.max(0, -mz); pc.steer = -mx; pc.aimYaw = G.yaw + Math.PI; pc.aimPitch = -G.pitch + .32;
        if (firing && v.cool <= 0) { v.cool = 1.4; const fy = v.h + v.tYaw, tp = v.tPitch; const dx = Math.sin(fy) * Math.cos(tp), dy = Math.sin(tp), dz = Math.cos(fy) * Math.cos(tp); G.spawnProjectile(v.x + dx * 5, v.y + 2.1 + dy * 5, v.z + dz * 5, dx, dy, dz, 120, P, { power: 1.4, grav: 3, ignore: v, snd: 'cannon' }); G.shake(.4); G.fx.boom(v.x + dx * 5.5, v.y + 2.1, v.z + dz * 5.5, .25); v.body.position.z = -.25; }
        v.body.position.z = Z.lerp(v.body.position.z, 0, dt * 4);
      } else if (v.kind === 'heli') {
        pc.thr = mz; pc.steer = -mx * .9 - lx * 4; pc.strafe = (k('KeyE') ? 1 : 0) - (k('KeyQ') ? 1 : 0);
        pc.lift = (k('Space') ? 1 : 0) - (k('ShiftLeft') || k('ShiftRight') ? 1 : 0) + (pad ? pad.rt - pad.lt : 0) + (t.up ? 1 : 0) - (t.down ? 1 : 0);
        if (!planeMouse) G.yaw += lx * .6; // camera follows the turn
        if (firing && v.cool <= 0) { v.cool = .08; const fy = v.h; cam.getWorldDirection(tv); const sh = Math.sin(fy), ch = Math.cos(fy); for (const s of [-1, 1]) { const m = { x: v.x + sh * 2 + ch * s * 1.2, y: v.y + 1, z: v.z + ch * 2 - sh * s * 1.2 }; playerShoot({ dmg: 14, spread: .02, range: 160, snd: 'smg' }, cam.position, tv, m, v); } }
        if ((I.aim || (pad && pad.hit(5))) && v.rcool <= 0) { v.rcool = 1.2; cam.getWorldDirection(tv); G.spawnProjectile(v.x + Math.sin(v.h) * 3, v.y + .8, v.z + Math.cos(v.h) * 3, tv.x, tv.y, tv.z, 80, P, { ignore: v, grav: .5 }); }
      } else if (v.kind === 'plane') {
        pc.thr = Math.max(0, mz) + (pad ? pad.rt : 0); pc.brk = Math.max(0, -mz) + (pad ? pad.lt : 0); pc.steer = -mx;
        const pitchKeys = (k('ArrowUp') ? -1 : 0) + (k('ArrowDown') ? 1 : 0); // arrows: down = pull up, like a stick
        pc.pitch = -(I.my * .02 * (settings.invert ? -1 : 1)) * 6 + pitchKeys + (pad ? -pad.ry : 0) + (t.on ? t.my * 1.0 : 0);
        if (t.on) { pc.thr = .8; pc.brk = 0; } // phones: auto throttle, stick flies
        pc.pitch = Z.clamp(pc.pitch, -1.2, 1.2);
        G.yaw -= I.mx * sens * .5;
        if (firing && v.cool <= 0) { v.cool = .07; const sh = Math.sin(v.h), ch = Math.cos(v.h), cp = Math.cos(v.pitch), dir = tv.set(sh * cp, Math.sin(v.pitch), ch * cp); for (const s of [-1, 1]) { const m = { x: v.x + ch * s * 2.5 + sh * 1.5, y: v.y + 2.2, z: v.z - sh * s * 2.5 + ch * 1.5 }; playerShoot({ dmg: 16, spread: .015, range: 200, snd: 'smg' }, m, dir, m, v); } }
      }
      G.playerControls = pc;
      P.x = v.x; P.z = v.z; P.y = v.y; P.vx = v.vx; P.vz = v.vz;
      // engine sound
      if (v.kind === 'car') { const sp = v.speed || 0, gears = [0, 10, 19, 28, 38, 50, 80], gi = Math.max(1, gears.findIndex(g => g > sp)); const lo = gears[gi - 1], hi = gears[gi], rpm = Z.clamp((sp - lo) / (hi - lo), 0, 1) * .7 + .3 + (v.slip > .8 ? .2 : 0); G.A.engine(rpm, pc.thr, v.type === 'van' ? 'van' : 'car'); G.A.screech(v.slip > .5 ? (v.slip - .5) * 1.2 : 0); }
      else if (v.kind === 'tank') { G.A.engine(.3 + Math.abs(v.spd || 0) / 10 * .6, pc.thr + pc.brk, 'tank'); G.A.screech(0); }
      else { G.A.engine(0, 0); G.A.screech(0); }
      G.A.rotor(v.kind === 'heli' ? v.spin : v.kind === 'plane' ? v.thrL * .6 : 0, v.kind === 'plane' ? 40 : 14);
      G.A.wind((v.speed || 0) / (v.kind === 'plane' || v.kind === 'heli' ? 70 : 80));
      P.aiming = false;
      return { x: lx, y: ly };
    }
    G.A.engine(0, 0); G.A.screech(0); G.A.rotor(0); G.A.horn(false);
    pc.thr = pc.brk = pc.steer = 0; G.playerControls = pc;
    // on foot
    if (I.hit('KeyQ') || I.wheel > 0 || (pad && pad.hit(5)) || t.next) { t.next = false; cycleWeapon(1); }
    if (I.wheel < 0 || (pad && pad.hit(4))) cycleWeapon(-1);
    for (let n = 1; n <= 6; n++) if (I.hit('Digit' + n)) { const id = WORDER[n - 1]; if (G.inv[id]) { G.wi = id; G.reloadT = 0; G.A.click(); } }
    if (I.hit('KeyR') || (pad && pad.hit(2))) reload();
    if (!G.inv[G.wi]) G.wi = 'fists';
    const d = wdef();
    P.aiming = (I.aim || (pad && pad.lt > .5) || t.aim) && !d.melee;
    const fy = G.yaw + Math.PI, fx = Math.sin(fy), fz = Math.cos(fy), rx = Math.cos(G.yaw), rz = -Math.sin(G.yaw);
    let dx = fx * mz + rx * mx, dz = fz * mz + rz * mx; const ml = Math.hypot(dx, dz); if (ml > 1) { dx /= ml; dz /= ml; }
    const sprint = k('ShiftLeft') || k('ShiftRight') || (pad && pad.held(10)) || (t.on && ml > .9);
    let spd = (P.aiming ? 2.6 : sprint ? 7.6 : 4.4) * Math.min(1, ml);
    if (P.tumble > 0) { P.tumble -= dt; spd = 0; }
    const wantFace = P.aiming || firing || P.aimT > 0;
    P.aimT = (P.aimT || 0) - dt;
    // velocity with a little inertia
    P.vx = Z.lerp(P.vx, dx * spd, Math.min(1, dt * (P.ground ? 12 : 2))); P.vz = Z.lerp(P.vz, dz * spd, Math.min(1, dt * (P.ground ? 12 : 2)));
    const p = { x: P.x + P.vx * dt, z: P.z + P.vz * dt }; W.collide(p, .34, P.y); P.x = p.x; P.z = p.z;
    P.spd = Math.hypot(P.vx, P.vz);
    if (wantFace) P.h = fy; else if (ml > .1) P.h += Z.wrapA(Math.atan2(dx, dz) - P.h) * Math.min(1, dt * 12);
    // vertical: jump, gravity, standing on roofs, parachute
    const ground = supportAt(P.x, P.z, P.y);
    if ((I.hit('Space') || (pad && pad.hit(0)) || t.jumpHit) && P.ground) { P.vy = 5.4; P.ground = false; }
    if (!P.ground && (I.pressed.Space || t.jumpHit) && !P.chute && P.y - ground > 15 && P.vy < -4) openChute();
    t.jumpHit = false;
    P.vy -= (P.chute ? 4 : 18) * dt; if (P.chute) { P.vy = Math.max(P.vy, -4.5); P.vx += fx * dt * 6; P.vz += fz * dt * 6; }
    P.y += P.vy * dt;
    if (P.y <= ground) {
      if (P.vy < -14 && !P.chute) G.hurt(P, (-P.vy - 14) * 9, null, { silent: true });
      P.y = ground; P.vy = 0; P.ground = true; if (P.chute) closeChute();
    } else if (P.y > ground + .35) P.ground = false;
    else if (P.vy <= 0) { P.y = Z.lerp(P.y, ground, Math.min(1, dt * 14)); P.ground = true; }
    if (P.y < -1) { P.y = W.groundAt(P.x, P.z); }
    if (P.chute) { G.chuteMesh.position.set(P.x, P.y + 4.2, P.z); G.chuteMesh.rotation.y = P.h; }
    // weapons
    P.armed = G.wi; P.aim = (P.aiming || P.aimT > 0) ? 1 : 0; P.aimPitch = -G.pitch * .9 + .1;
    if (P.punch > 0) P.punch -= dt;
    cam.getWorldDirection(tv);
    tryFire(dt, firing && !G.uiOpen, cam.position.clone(), tv.clone());
    return { x: lx, y: ly };
  };
  const openChute = () => {
    if (!G.chuteMesh) { G.chuteMesh = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.6), G.mat('#ff7a59', { side: THREE.DoubleSide })); G.chuteMesh.scale.set(1, .5, .8); }
    scene.add(G.chuteMesh); P.chute = true; G.A.whoosh();
  };
  const closeChute = () => { P.chute = false; scene.remove(G.chuteMesh); };

  /* ---------- interactables (mission starts, special actions) ---------- */
  G.interactables = [];
  const updInteract = () => {
    if (G.dead) { $('prompt').style.display = 'none'; return; }
    let best = null, bd = 1e9;
    const px = P.car ? P.car.x : P.x, pz = P.car ? P.car.z : P.z;
    for (const it of G.interactables) { if (it.hidden || (it.onFoot && P.car) || (it.cond && !it.cond())) continue; const d = Math.hypot(it.x - px, it.z - pz); if (d < (it.r || 2.5) && d < bd) { bd = d; best = it; } }
    let text = null;
    if (best) text = `<span class="az-k">E</span>${best.text}`;
    else if (!P.car) { const v = nearestVehicle(); if (v) text = `<span class="az-k">F</span>${v.ai && v.ai.mode !== 'player' && v.kind === 'car' ? 'Steal' : 'Enter'} ${v.def.name}`; }
    else if (P.car && P.car.kind === 'heli' && P.car.spin < .7) text = 'Rotor spinning up…';
    const pr = $('prompt');
    if (text) { if (pr.innerHTML !== text) pr.innerHTML = text; pr.style.display = 'block'; } else pr.style.display = 'none';
    if ((I.hit('KeyE') || (I.pad && I.pad.hit(2)) || I.touch.act) && best) { I.touch.act = false; best.fn(); }
    I.touch.act = false;
    if (G.touchUI) G.touchUI.act.style.display = best ? 'grid' : 'none';
    lastInteract = best;
  };

  /* ---------- minimap ---------- */
  const mm = W.minimap; let route = [], routeT = 0;
  const blips = [];
  G.blip = (x, z, color, label) => { const b = { x, z, color, label }; blips.push(b); return { set(x, z) { b.x = x; b.z = z; }, remove() { const i = blips.indexOf(b); if (i >= 0) blips.splice(i, 1); } }; };
  const drawMinimap = (dt) => {
    const S = mmc.width, c = mctx, px = P.car ? P.car.x : P.x, pz = P.car ? P.car.z : P.z;
    const zoom = (P.car ? (P.car.kind === 'plane' || P.car.kind === 'heli' ? .45 : Z.clamp(1.4 - P.car.speed / 50, .7, 1.4)) : 1.6) * (S / 352);
    const rot = G.yaw; // map up = camera forward
    c.save(); c.clearRect(0, 0, S, S); c.beginPath(); c.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); c.clip();
    c.fillStyle = '#1d4e68'; c.fillRect(0, 0, S, S);
    c.translate(S / 2, S / 2); c.rotate(rot); c.scale(zoom, zoom); c.translate(-mm.X(px), -mm.Y(pz));
    c.drawImage(mm.canvas, 0, 0);
    // GPS route
    const tgt = G.target || G.waypoint;
    routeT -= dt; if (tgt && routeT <= 0) { routeT = 1; route = W.path(W.nearestNode(px, pz), W.nearestNode(tgt.x, tgt.z)); }
    if (tgt && !(P.car && (P.car.kind === 'heli' || P.car.kind === 'plane'))) { c.strokeStyle = G.target ? '#ffd75e' : '#c58cff'; c.lineWidth = 5 / zoom * (S / 352); c.lineJoin = 'round'; c.beginPath(); c.moveTo(mm.X(px), mm.Y(pz)); for (const n of route.slice(1)) c.lineTo(mm.X(n.x), mm.Y(n.z)); c.lineTo(mm.X(tgt.x), mm.Y(tgt.z)); c.stroke(); }
    const dot = (x, z, col, rad, lbl) => { c.save(); c.translate(mm.X(x), mm.Y(z)); c.rotate(-rot); c.scale(1 / zoom, 1 / zoom); c.fillStyle = col; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, rad, 0, Math.PI * 2); c.fill(); c.stroke(); if (lbl) { c.fillStyle = '#000'; c.font = `900 ${rad * 1.2}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(lbl, 0, 1); } c.restore(); };
    for (const b of blips) dot(b.x, b.z, b.color, 9 * S / 352, b.label);
    if (tgt) dot(tgt.x, tgt.z, G.target ? '#ffd75e' : '#c58cff', 8 * S / 352);
    for (const v of G.vehicles) if (v.copCar && !v.wrecked) dot(v.x, v.z, G.time % .5 < .25 ? '#ff3b3b' : '#3b6bff', 5 * S / 352);
    for (const h of G.humans) if (!h.dead && (h.kind === 'gang' || h.kind === 'guard' || h.target)) dot(h.x, h.z, '#ff4f5a', 4 * S / 352);
    c.restore();
    // player arrow (always pointing along the body, map rotates with camera)
    c.save(); c.translate(S / 2, S / 2); c.rotate(-(P.car ? P.car.h : P.h) + rot + Math.PI);
    c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2; const a = 11 * S / 352; c.beginPath(); c.moveTo(0, -a); c.lineTo(a * .7, a * .8); c.lineTo(0, a * .4); c.lineTo(-a * .7, a * .8); c.closePath(); c.fill(); c.stroke(); c.restore();
    // north marker
    c.save(); c.translate(S / 2 + Math.sin(rot) * -(S / 2 - 14) * -1, S / 2 - Math.cos(rot) * (S / 2 - 14)); c.fillStyle = '#fff'; c.font = `900 ${14 * S / 352}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', 0, 0); c.restore();
  };

  /* ---------- HUD update ---------- */
  let hudT = 0;
  const updHud = (dt) => {
    hudT -= dt; if (hudT > 0) return; hudT = .1;
    const hh = Math.floor(G.clock), mi = Math.floor((G.clock % 1) * 60);
    $('clock').textContent = `${String(hh).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
    $('cash').textContent = Z.money(G.cash);
    const w = G.wanted; let s = ''; for (let i = 0; i < 5; i++) s += `<span style="color:${i < w.level ? '#fff' : '#ffffff30'};${i < w.level && !w.seen ? 'animation:azblink .6s infinite' : ''}">★</span>`;
    $('stars').innerHTML = s;
    const d = wdef(), sl = G.inv[G.wi] || { mag: 0, ammo: 0 };
    $('wi').textContent = d.icon; $('wn').textContent = d.name; $('wa').textContent = d.melee ? '' : G.reloadT > 0 ? 'reloading…' : `${sl.mag} | ${sl.ammo}`;
    $('weap').style.display = P.car ? 'none' : 'inline-flex';
    $('hp').style.width = Z.clamp(P.hp / P.maxHp * 100, 0, 100) + '%'; $('ar').style.width = Z.clamp(G.armor, 0, 100) + '%';
    const v = P.car;
    $('veh').style.display = v ? 'block' : 'none';
    if (v) { $('vn').textContent = v.def.name; $('spd').textContent = Math.round(v.speed * 3.6); $('vhp').style.width = Z.clamp(v.hp / v.maxHp * 100, 0, 100) + '%'; $('alt').textContent = v.kind === 'heli' || v.kind === 'plane' ? `ALT ${Math.round(v.y)} m${v.kind === 'plane' ? ` · THR ${Math.round(v.thrL * 100)}%` : ''}` : ''; }
    if (G.touchUI) { const air = v && v.kind === 'heli'; G.touchUI.up.style.display = G.touchUI.dn.style.display = air ? 'grid' : 'none'; }
    $('xh').style.display = (!v && d.melee) || G.dead ? 'none' : (!v || v.kind !== 'car') ? 'block' : 'none';
  };

  /* ---------- touch controls ---------- */
  if (G.touch) {
    const T = document.createElement('div'); T.style.cssText = 'position:absolute;inset:0;pointer-events:none'; root.appendChild(T);
    const stick = document.createElement('div'); stick.style.cssText = 'position:absolute;left:0;bottom:0;width:45%;height:60%;pointer-events:auto;touch-action:none'; T.appendChild(stick);
    const base = document.createElement('div'); base.style.cssText = 'position:absolute;width:120px;height:120px;border-radius:50%;background:#ffffff18;border:2px solid #ffffff44;left:30px;bottom:30px;display:grid;place-items:center'; stick.appendChild(base);
    const knob = document.createElement('div'); knob.style.cssText = 'width:52px;height:52px;border-radius:50%;background:#ffffff55;transform:translate(0,0)'; base.appendChild(knob);
    const look = document.createElement('div'); look.style.cssText = 'position:absolute;right:0;top:0;width:55%;height:100%;pointer-events:auto;touch-action:none'; T.appendChild(look);
    const btn = (label, right, bottom, size, fn, up) => { const b = document.createElement('div'); b.className = 'az-tb'; b.style.cssText += `right:${right}px;bottom:${bottom}px;width:${size}px;height:${size}px`; b.innerHTML = label; T.appendChild(b);
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); fn(true); }); const off = e => { b.classList.remove('on'); up && up(false); }; b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off); return b; };
    const t = I.touch; t.on = true;
    let sid = null, sx = 0, sy = 0;
    stick.addEventListener('pointerdown', e => { sid = e.pointerId; const r = base.getBoundingClientRect(); sx = r.left + r.width / 2; sy = r.top + r.height / 2; stick.setPointerCapture(sid); move(e); });
    const move = e => { if (e.pointerId !== sid) return; let dx = e.clientX - sx, dy = e.clientY - sy; const l = Math.hypot(dx, dy), m = 50; if (l > m) { dx *= m / l; dy *= m / l; } knob.style.transform = `translate(${dx}px,${dy}px)`; t.mx = dx / m; t.my = -dy / m; };
    stick.addEventListener('pointermove', move);
    const end = e => { if (e.pointerId !== sid) return; sid = null; t.mx = t.my = 0; knob.style.transform = ''; };
    stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    const looks = new Map();
    look.addEventListener('pointerdown', e => { looks.set(e.pointerId, [e.clientX, e.clientY]); look.setPointerCapture(e.pointerId); G.A.init(); });
    look.addEventListener('pointermove', e => { const p = looks.get(e.pointerId); if (!p) return; t.lookX += e.clientX - p[0]; t.lookY += e.clientY - p[1]; looks.set(e.pointerId, [e.clientX, e.clientY]); });
    const lend = e => looks.delete(e.pointerId); look.addEventListener('pointerup', lend); look.addEventListener('pointercancel', lend);
    const fire = btn('FIRE', 24, 110, 78, v => t.fire = v, v => t.fire = v);
    btn('JUMP', 112, 40, 62, () => { t.jump = true; t.jumpHit = true; }, () => t.jump = false);
    btn('🚗', 24, 30, 62, () => t.enter = true);
    btn('AIM', 112, 120, 52, () => { t.aim = !t.aim; }, null);
    btn('⇄', 186, 176, 46, () => t.next = true);
    const up = btn('▲', 180, 110, 50, () => t.up = true, () => t.up = false), dn = btn('▼', 180, 50, 50, () => t.down = true, () => t.down = false);
    const act = btn('E', 112, 190, 56, () => t.act = true); act.style.display = 'none';
    const cb = btn('🎥', 0, 0, 40, () => { G.camMode = G.camMode === 'tp' ? 'fp' : 'tp'; }); cb.style.cssText += 'right:auto;bottom:auto;left:calc(50% + 28px);top:8px';
    const pb = document.createElement('div'); pb.className = 'az-tb'; pb.style.cssText += 'right:auto;left:50%;top:8px;bottom:auto;width:40px;height:40px;transform:translateX(-50%)'; pb.textContent = '❚❚'; T.appendChild(pb); pb.addEventListener('pointerdown', e => { e.stopPropagation(); setPause(true); });
    G.touchUI = { act, up, dn, fire, root: T };
  }

  /* ---------- menus ---------- */
  const menu = document.createElement('div');
  menu.style.cssText = 'position:absolute;inset:0;display:none;place-items:center;background:radial-gradient(ellipse at 50% 120%,#ff7a5966 0%,#2a103acc 45%,#0b0814ee 80%);pointer-events:auto;font-family:system-ui,sans-serif;color:#fff;z-index:5';
  root.appendChild(menu);
  let tab = 'play';
  const keyRows = [['WASD / Arrows', 'Move · drive'], ['Mouse', 'Look (click the game to lock the mouse)'], ['Left click', 'Shoot · punch'], ['Right click', 'Aim'], ['Shift', 'Sprint · heli down'], ['Space', 'Jump · handbrake · heli up · parachute'], ['F', 'Enter / exit / steal a vehicle'], ['E', 'Start a job · interact'], ['Q / wheel / 1-6', 'Switch weapon'], ['R', 'Reload'], ['C', 'First / third person'], ['H', 'Horn'], ['M', 'Mute'], ['Esc / P', 'Pause']];
  const drawMenu = () => {
    const jobs = Z.MISSIONS || [];
    const doneN = jobs.filter(m => G.done[m.id]).length;
    const body = {
      play: `<div style="text-align:center"><div style="font:900 ${mob ? 38 : 60}px/1 system-ui;letter-spacing:.08em;background:linear-gradient(#ffe08a,#ff7a59 55%,#e0457b);-webkit-background-clip:text;color:transparent">${TITLE.toUpperCase()}</div>
        <div style="margin:10px auto 0;max-width:460px;font:500 14px/1.5 system-ui;color:#f6d6ff">An island city that never sleeps. Run jobs for Mama Dee, race the night crews, crack a bank, borrow a tank. Try not to get nabbed.</div>
        <div style="margin-top:14px;font:700 12px ui-monospace,monospace;color:#ffb36b">${doneN} / ${jobs.length} jobs done · ${G.tags.length} / 12 tags · ${Z.money(G.cash)}</div>
        <button data-go class="az-btn on" style="margin-top:18px;font-size:16px;padding:12px 34px">${G.started ? 'Resume' : 'Play'}</button>
        <div style="margin-top:10px;font:500 11px system-ui;opacity:.6">${G.touch ? 'Left stick moves, drag on the right to look.' : 'Click Play, then the mouse steers the camera. Esc to pause.'}</div></div>`,
      jobs: `${G.mission ? `<div style="text-align:center;margin-bottom:10px"><button data-abandon class="az-btn" style="background:#ff4f5a44">Quit current job: ${G.mission.def.name}</button></div>` : ''}<div style="max-height:52vh;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;padding-right:4px">${jobs.map(m => `<button data-job="${m.id}" class="az-btn" style="text-align:left;padding:10px 12px;line-height:1.35"><div style="font:800 14px system-ui">${m.icon} ${m.name} ${G.done[m.id] ? '<span style="color:#9dffb0">✓</span>' : ''}</div><div style="font:500 11px system-ui;opacity:.75;margin-top:2px">${m.desc}</div><div style="font:700 11px ui-monospace,monospace;color:#ffb36b;margin-top:4px">${Z.money(m.reward)} · set GPS</div></button>`).join('')}</div>`,
      map: `<canvas data-map style="max-width:100%;max-height:56vh;border-radius:12px;cursor:crosshair;display:block;margin:auto"></canvas><div style="text-align:center;font:500 11px system-ui;opacity:.7;margin-top:6px">Click the map to set a GPS waypoint. Yellow = jobs, pink = tags you found.</div>`,
      keys: `<div style="display:grid;grid-template-columns:auto 1fr;gap:6px 14px;font:500 13px system-ui;max-width:520px">${keyRows.map(([k, d]) => `<div><span class="az-k">${k}</span></div><div style="opacity:.85">${d}</div>`).join('')}</div>
        <div style="margin-top:10px;font:500 12px/1.5 system-ui;opacity:.75;max-width:520px">Helicopter: Space/Shift up/down, W/S tilt, A/D turn, Q/E strafe, right click rockets. Plane: W/S throttle, A/D bank, mouse or ↑↓ pitch. Gamepads work too.</div>`,
      settings: `<div style="display:grid;gap:12px;font:600 13px system-ui;min-width:280px">
        <label>Graphics <select data-q style="margin-left:8px;background:#0006;color:#fff;border-radius:6px;padding:3px"><option value="high" ${settings.quality === 'high' ? 'selected' : ''}>High (shadows)</option><option value="low" ${settings.quality === 'low' ? 'selected' : ''}>Fast</option></select> <span style="opacity:.6;font-weight:400">(applies on reopen)</span></label>
        <label>Mouse sensitivity <input data-sens type="range" min=".3" max="2.5" step=".1" value="${settings.sens}" style="vertical-align:middle"></label>
        <label>Volume <input data-vol type="range" min="0" max="1" step=".05" value="${G.A.vol}" style="vertical-align:middle"></label>
        <label><input data-inv type="checkbox" ${settings.invert ? 'checked' : ''}> Invert mouse Y</label>
        <label><input data-tod type="checkbox" ${G.freezeTime ? 'checked' : ''}> Freeze time of day</label>
        <div><button data-time="9" class="az-btn">Morning</button> <button data-time="18.4" class="az-btn">Sunset</button> <button data-time="22" class="az-btn">Night</button></div>
        <button data-reset class="az-btn" style="background:#ff4f5a33">Reset progress</button></div>`
    }[tab];
    menu.innerHTML = `<div style="width:min(760px,94%);">
      <div style="display:flex;gap:4px;justify-content:center;margin-bottom:14px;flex-wrap:wrap">${['play', 'jobs', 'map', 'keys', 'settings'].map(t => `<button data-tab="${t}" class="az-tab ${t === tab ? 'on' : ''}">${{ play: 'Game', jobs: 'Jobs', map: 'Map', keys: 'Controls', settings: 'Settings' }[t]}</button>`).join('')}</div>
      <div style="display:grid;place-items:center">${body}</div>
      <div style="text-align:center;margin-top:14px">${tab !== 'play' ? '<button data-go class="az-btn on">Resume</button> ' : ''}${opts.onQuit ? '<button data-quit class="az-btn">Back to Arcade</button>' : ''}</div></div>`;
    menu.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; drawMenu(); });
    menu.querySelectorAll('[data-go]').forEach(b => b.onclick = () => setPause(false));
    menu.querySelectorAll('[data-quit]').forEach(b => b.onclick = () => { G.persist(); opts.onQuit(); });
    menu.querySelectorAll('[data-job]').forEach(b => b.onclick = () => { const m = Z.MISSIONS.find(x => x.id === b.dataset.job); const at = G.missionGiver(m); G.waypoint = { x: at.x, z: at.z }; setPause(false); H.msg('GPS', `Route set to ${m.name}.`, '🧭'); });
    const q = s => menu.querySelector(s);
    if (q('[data-abandon]')) q('[data-abandon]').onclick = () => { G.missionFail('You walked away.'); setPause(false); };
    if (q('[data-q]')) {
      q('[data-q]').onchange = e => { settings.quality = e.target.value; G.persist(); };
      q('[data-sens]').oninput = e => { settings.sens = +e.target.value; G.persist(); };
      q('[data-vol]').oninput = e => G.A.setVol(+e.target.value);
      q('[data-inv]').onchange = e => { settings.invert = e.target.checked; G.persist(); };
      q('[data-tod]').onchange = e => { G.freezeTime = e.target.checked; };
      menu.querySelectorAll('[data-time]').forEach(b => b.onclick = () => { G.clock = +b.dataset.time; envT = -99; });
      q('[data-reset]').onclick = () => { if (!confirm('Reset all Sudo Streets progress?')) return; localStorage.removeItem('azura_save'); G.cash = 500; G.done = {}; G.tags = []; G.inv = { fists: { mag: 0, ammo: 0 }, pistol: { mag: 12, ammo: 48 } }; G.wi = 'pistol'; drawMenu(); };
    }
    const mc = q('[data-map]');
    if (mc) {
      mc.width = mm.canvas.width; mc.height = mm.canvas.height; const c = mc.getContext('2d'); c.drawImage(mm.canvas, 0, 0);
      const dot = (x, z, col, r, lbl) => { c.fillStyle = col; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.arc(mm.X(x), mm.Y(z), r, 0, 7); c.fill(); c.stroke(); if (lbl) { c.fillStyle = '#000'; c.font = `900 ${r * 1.1}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(lbl, mm.X(x), mm.Y(z) + 1); } };
      for (const b of blips) dot(b.x, b.z, b.color, 11, b.label);
      if (G.waypoint) dot(G.waypoint.x, G.waypoint.z, '#c58cff', 9);
      dot(P.x, P.z, '#fff', 8);
      c.font = '800 14px system-ui'; c.fillStyle = '#fff'; c.fillText('AIRFIELD', mm.X(Z.CITY.AIR.x0 + 20), mm.Y(-260));
      mc.onclick = e => { const r = mc.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * mc.width / mm.S + (-Z.CITY.PROM - 30), z = (e.clientY - r.top) / r.height * mc.height / mm.S + (-Z.CITY.PROM - 30); G.waypoint = { x, z }; drawMenu(); };
    }
  };
  const setPause = (on) => {
    if (on === G.paused && G.started) return;
    G.paused = on;
    if (on) { G.uiOpen = true; menu.style.display = 'grid'; drawMenu(); I.unlock(); G.A.engine(0, 0); G.A.screech(0); G.A.siren(0, 0); G.A.rotor(0); G.A.wind(0); G.A.horn(false); }
    else { menu.style.display = 'none'; G.A.init(); if (!G.started) { G.started = true; G.onFirstStart && G.onFirstStart(); } I.lock(); setTimeout(() => { G.uiOpen = false; }, 150); cv.focus(); }
  };
  G.setPause = setPause;
  I.onLock = locked => { if (!locked && G.started && !G.paused && !G.touch && !G.inShooter) setPause(true); };
  cv.addEventListener('click', () => { if (!G.paused && !I.locked) I.lock(); });
  // fallback look by dragging if pointer lock is refused
  let drag = null; cv.addEventListener('pointerdown', e => { if (!I.locked && !G.touch) drag = [e.clientX, e.clientY]; });
  addEventListener('pointerup', () => drag = null);
  const dragMove = e => { if (drag && !I.locked && !G.touch) { I.mx += e.clientX - drag[0]; I.my += e.clientY - drag[1]; drag = [e.clientX, e.clientY]; } }; addEventListener('pointermove', dragMove);

  /* ---------- missions ---------- */
  Z.initMissions(G);

  /* ---------- initial population ---------- */
  fixedPickups();
  ['tank', 'plane', 'heli', 'heli2', 'sports', 'muscle'].forEach(spawnSpecial);
  for (let k = 0; k < desired.peds; k++) spawnPeds(true);
  for (let k = 0; k < desired.traffic; k++) spawnTraffic(true);
  for (let k = 0; k < desired.parked; k++) spawnParked(true);
  G.yaw = Math.PI; // face north toward downtown

  /* ---------- loop ---------- */
  const ro = new ResizeObserver(() => { const r = root.getBoundingClientRect(); if (!r.width) return; renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); });
  ro.observe(root);
  let last = performance.now(), saveT = 0, fpsT = 0, frames = 0;
  G.fps = 60;
  const loop = () => {
    const now = performance.now(); let dt = Math.min(.05, (now - last) / 1000); last = now;
    if (win && win.classList.contains('min')) return;
    const active = OS.isActive(APP);
    if (G.started && !active && !G.paused) setPause(true);
    if (G.inShooter) { I.endFrame(); return; }
    frames++; fpsT += dt; if (fpsT > 1) { G.fps = frames / fpsT; frames = 0; fpsT = 0; }
    if (!G.paused) try {
      I.pollPad();
      if (I.hit('Escape') || I.hit('KeyP') || (I.pad && I.pad.hit(9))) { setPause(true); I.endFrame(); return; }
      G.time += dt;
      if (!G.freezeTime) G.clock = (G.clock + dt * 24 / 720) % 24; // 12 real minutes per day
      const look = updPlayer(dt);
      // NPCs
      for (const hu of G.humans) {
        if (hu === P || hu.removed) continue;
        if (hu.dead) { hu.t += dt; G.animHuman(hu, dt); continue; }
        const far = Z.dist2(hu.x, hu.z, P.x, P.z) > 140 * 140;
        if (hu.kind === 'ped') G.updatePed(hu, dt); else G.updateArmed(hu, dt);
        if (!far) G.animHuman(hu, dt);
      }
      if (!P.hidden) G.animHuman(P, dt);
      // the police heli is flown by updPolice, so make sure the vehicle step doesn't overwrite it
      for (const v of G.vehicles) if (v.copHeli && !v.wrecked) { v._d = v.driver; }
      G.updateVehicles(dt); G.updateDebris && G.updateDebris(dt);
      updProjectiles(dt);
      updPolice(dt);
      G.updateMissions && G.updateMissions(dt);
      updPickups(dt); updInteract(); manageSpawns(dt);
      updCamera(dt, look);
      G.fx.update(dt);
      for (const b of beams) { const u = b.m.material.uniforms; u.t.value = G.time; u.k.value = Z.clamp((Math.hypot(b.x - cam.position.x, b.z - cam.position.z) - 3) / 14, .12, 1); }
      for (const b of W.boats) { b.ph += dt; b.m.position.y = -1.2 + Math.sin(b.ph) * .15; b.m.rotation.z = Math.sin(b.ph * .8) * .04; }
      W.water.material.bumpMap.offset.set(G.time * .01, G.time * .006);
      drawMinimap(dt); updHud(dt);
      saveT += dt; if (saveT > 20) { saveT = 0; G.persist(); }
    } catch (e) { if (!G._errT || G.time - G._errT > 5) { console.error(e); G._errT = G.time; } } else { G.A.siren(0, 0); }
    I.endFrame();
    // lighting for the time of day
    sky.set(G.clock, tv.set(P.x, 0, P.z));
    const n = sky.night;
    if (G.fxSmoke) G.fxSmoke.mat.uniforms.light.value = 1 - n * .7;
    for (const m of W.nightMats) m.emissiveIntensity = (m.userData.glow ? .25 + n * 1.2 : n * (m === W.mat.shop ? .55 : .7));
    W.lampGlow.material.opacity = n; W.lampPool.material.opacity = n * .55; W.mat.lampHead.color.setScalar(.5 + n * 1.5); W.mat.neon.color.setScalar(.35 + n * .9); W.mat.trim.color.setScalar(.3 + n * 1.1);
    renderer.toneMappingExposure = 1.0 + n * .25;
    if (Math.abs(G.clock - envT) > .5 && Math.abs(G.clock - envT) < 23.5) { envT = G.clock; refreshEnv(); }
    // player headlights at night
    if (!G.headSpot) { G.headSpot = new THREE.SpotLight(0xfff1d0, 0, 60, .55, .5, 1.2); scene.add(G.headSpot); scene.add(G.headSpot.target); }
    const pv = P.car;
    if (pv && pv.kind === 'car' && n > .2 && !pv.wrecked) { const sh = Math.sin(pv.h), ch = Math.cos(pv.h); G.headSpot.position.set(pv.x + sh * 2.3, pv.y + .8, pv.z + ch * 2.3); G.headSpot.target.position.set(pv.x + sh * 20, pv.y, pv.z + ch * 20); G.headSpot.intensity = 220 * n; } else G.headSpot.intensity = 0;
    renderer.render(scene, cam);
  };
  renderer.setAnimationLoop(loop);
  setPause(true);

  return {
    G,
    dispose() {
      renderer.setAnimationLoop(null); ro.disconnect(); I.dispose(); G.A.dispose(); G.persist();
      removeEventListener('pointermove', dragMove);
      G.endShooter && G.endShooter();
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => { for (const k in x) if (x[k] && x[k].isTexture) x[k].dispose(); x.dispose(); }); });
      envRT && envRT.dispose(); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss();
      root.innerHTML = '';
    }
  };
};
})();
