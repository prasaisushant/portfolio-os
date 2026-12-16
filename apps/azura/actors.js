/* Port Azura — people: models + animation, pedestrians, cops, gangs, damage, effects. */
(() => {
const Z = OS.AZ;
const SKIN = ['#f1c9a5', '#d9a77e', '#b07a52', '#8a5a3b', '#5e3b26', '#f7dcc4'];
const SHIRT = ['#e0457b', '#3fa7d6', '#f6ae2d', '#7bc47f', '#ffffff', '#2d2d34', '#a26ee0', '#ef6f3c', '#3d5a80', '#c9c9c9', '#e9d8a6', '#94d2bd'];
const PANTS = ['#2b2d42', '#3d405b', '#5c4b3b', '#1d3557', '#6b705c', '#222', '#8d99ae', '#b5838d'];
const HAIR = ['#1b1b1b', '#3b2a20', '#6b4423', '#c19a6b', '#e8d08f', '#9a9a9a', '#a33b2a'];
Z.LOOKS = {
  player: { skin: '#c68e63', shirt: '#17a398', pants: '#1f2a44', shoes: '#f2f2f2', hair: '#121212', jacket: true },
  cop: { skin: null, shirt: '#22356b', pants: '#1a2547', shoes: '#111', hair: '#1b1b1b', hat: '#1a2547' },
  gang: { skin: null, shirt: '#b3202a', pants: '#1b1b1b', shoes: '#111', hair: '#111', hat: '#b3202a' },
  guard: { skin: null, shirt: '#4a4a4a', pants: '#2a2a2a', shoes: '#111', hair: '#222', hat: '#2a2a2a' },
  crew: { skin: null, shirt: '#1b1b1b', pants: '#1b1b1b', shoes: '#111', hair: '#111', hat: '#1b1b1b' }
};

Z.initActors = (G) => {
  const { THREE, scene, W } = G;
  const r = Math.random;
  const mats = new Map();
  G.mat = (c, o = {}) => { const k = c + JSON.stringify(o); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: .8, ...o })); return mats.get(k); };
  const box = (w, h, d, y) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, y, 0); return g; };
  const HG = {
    hips: box(.34, .2, .22, 0), torso: box(.42, .56, .25, .28), jacket: box(.46, .5, .29, .3), head: new THREE.SphereGeometry(.125, 12, 10),
    hair: box(.26, .08, .26, .1), hat: box(.28, .08, .29, .12), brim: box(.28, .02, .14, .07),
    arm: box(.12, .62, .13, -.31), hand: box(.1, .1, .1, -.66), leg: box(.15, .84, .17, -.42), shoe: box(.16, .1, .26, -.86),
    gun: box(.06, .12, .32, -.66), rifle: box(.07, .14, .8, -.62), blob: new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2)
  };
  HG.shoe.translate(0, 0, .04); HG.gun.translate(0, 0, .14); HG.rifle.translate(0, 0, .3);
  const blobM = new THREE.MeshBasicMaterial({ map: G.T.blob, transparent: true, depthWrite: false });
  const gunM = G.mat('#1a1a1a', { metalness: .6, roughness: .4 });

  G.makeHuman = (look = {}, kind = 'ped') => {
    const L = { skin: look.skin || Z.pick(r, SKIN), shirt: look.shirt || Z.pick(r, SHIRT), pants: look.pants || Z.pick(r, PANTS), shoes: look.shoes || '#222', hair: look.hair || Z.pick(r, HAIR), hat: look.hat, jacket: look.jacket };
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const mesh = (g, c, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(g, G.mat(c)); m.position.set(x, y, z); m.castShadow = !G.mob; parent.add(m); return m; };
    const hips = mesh(HG.hips, L.pants, body, 0, .95);
    const torso = new THREE.Group(); torso.position.y = 1.03; body.add(torso);
    mesh(HG.torso, L.shirt, torso); if (L.jacket) mesh(HG.jacket, '#2a2f3a', torso).scale.set(1, 1, 1);
    const head = mesh(HG.head, L.skin, torso, 0, .72);
    if (L.hat) { mesh(HG.hat, L.hat, head, 0, .04); mesh(HG.brim, L.hat, head, 0, .04, .12); } else mesh(HG.hair, L.hair, head, 0, .02, -.01);
    const limb = (g, c, x, y, parent) => { const p = new THREE.Group(); p.position.set(x, y, 0); parent.add(p); mesh(g, c, p); return p; };
    const armL = limb(HG.arm, L.jacket ? '#2a2f3a' : L.shirt, -.28, .52, torso), armR = limb(HG.arm, L.jacket ? '#2a2f3a' : L.shirt, .28, .52, torso);
    mesh(HG.hand, L.skin, armL); mesh(HG.hand, L.skin, armR);
    const legL = limb(HG.leg, L.pants, -.1, .92, body), legR = limb(HG.leg, L.pants, .1, .92, body);
    mesh(HG.shoe, L.shoes, legL); mesh(HG.shoe, L.shoes, legR);
    const gun = new THREE.Mesh(HG.gun, gunM); gun.visible = false; armR.add(gun);
    const rifle = new THREE.Mesh(HG.rifle, gunM); rifle.visible = false; armR.add(rifle);
    const blob = new THREE.Mesh(HG.blob, blobM); blob.position.y = .03; blob.renderOrder = 1; root.add(blob);
    scene.add(root);
    const hu = { m: root, body, torso, head, armL, armR, legL, legR, gun, rifle, blob, kind, x: 0, y: 0, z: 0, vy: 0, h: 0, spd: 0, vx: 0, vz: 0,
      hp: 100, maxHp: 100, dead: false, ph: r() * 6, state: 'walk', t: 0, aim: 0, armed: null, ground: true };
    return hu;
  };
  G.removeHuman = hu => { scene.remove(hu.m); hu.removed = true; };

  G.animHuman = (hu, dt) => {
    const m = hu.m; m.position.set(hu.x, hu.y, hu.z);
    if (hu.dead) {
      if (hu.fly) { // tumbling after a hit
        const f = hu.fly; f.vy -= 20 * dt; hu.x += f.vx * dt; hu.z += f.vz * dt; hu.y += f.vy * dt; f.vx *= .99; f.vz *= .99;
        m.rotation.x += f.spin * dt; m.rotation.z += f.spin * .4 * dt;
        const gr = W.groundAt(hu.x, hu.z);
        if (hu.y <= gr) { hu.y = gr; if (Math.abs(f.vy) > 4) { f.vy *= -.3; f.vx *= .5; f.vz *= .5; } else { hu.fly = null; m.rotation.set(-Math.PI / 2, hu.h, 0, 'YXZ'); } }
        const p = { x: hu.x, z: hu.z }; if (W.collide(p, .3, hu.y)) { hu.x = p.x; hu.z = p.z; f.vx *= -.3; f.vz *= -.3; }
        m.position.set(hu.x, hu.y + .2, hu.z);
      } else { m.rotation.set(-Math.PI / 2, hu.h, 0, 'YXZ'); m.position.y = hu.y + .14; }
      hu.blob.visible = false; return;
    }
    m.rotation.set(0, hu.h, 0);
    const s = hu.spd, run = Z.clamp(s / 6, 0, 1), walk = Z.clamp(s / 1.6, 0, 1);
    hu.ph += dt * (s > .1 ? 2.2 + s * 1.25 : 0);
    const sw = Math.sin(hu.ph) * (0.45 * walk + 0.4 * run);
    hu.legL.rotation.x = sw; hu.legR.rotation.x = -sw;
    hu.body.position.y = Math.abs(Math.cos(hu.ph)) * .05 * walk * (1 + run);
    hu.torso.rotation.x = run * .18;
    if (!hu.ground) { hu.legL.rotation.x = .6; hu.legR.rotation.x = -.3; }
    hu.gun.visible = hu.armed === 'pistol' || hu.armed === 'smg';
    hu.rifle.visible = hu.armed === 'shotgun' || hu.armed === 'launcher' || hu.armed === 'rifle';
    if (hu.aim > 0 && hu.armed && hu.armed !== 'fists') {
      const p = -Math.PI / 2 - (hu.aimPitch || 0);
      hu.armR.rotation.set(p, 0, 0); hu.armL.rotation.set(hu.rifle.visible ? p + .1 : -.3, 0, hu.rifle.visible ? -.6 : 0);
    } else if (hu.punch > 0) { hu.armR.rotation.set(-Math.PI / 2 * Math.sin(hu.punch / .3 * Math.PI), 0, 0); hu.armL.rotation.set(sw * .6, 0, 0); }
    else if (hu.cower) { hu.armL.rotation.set(-2.6, 0, .4); hu.armR.rotation.set(-2.6, 0, -.4); }
    else { hu.armL.rotation.set(-sw * .8, 0, .06); hu.armR.rotation.set(sw * .8, 0, -.06); }
    hu.blob.visible = true; hu.blob.position.y = .03 - (hu.y - W.groundAt(hu.x, hu.z));
  };

  /* ---------- effects ---------- */
  const fire = G.fxFire = Z.particles(THREE, scene, G.mob ? 400 : 900, true);
  const smoke = G.fxSmoke = Z.particles(THREE, scene, G.mob ? 300 : 700, false);
  // tracers: pooled line segments
  const TN = 48, tpos = new Float32Array(TN * 6), tcol = new Float32Array(TN * 6), tl = new Float32Array(TN); let tc = 0;
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tpos, 3)); tg.setAttribute('color', new THREE.BufferAttribute(tcol, 3));
  const tlines = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  tlines.frustumCulled = false; scene.add(tlines);
  const flash = new THREE.PointLight(0xffaa55, 0, 40, 1.5); scene.add(flash);
  const muzzle = new THREE.PointLight(0xffd080, 0, 12, 2); scene.add(muzzle);
  const FX = G.fx = {
    tracer(ax, ay, az, bx, by, bz, c = [1, .85, .5]) { const k = tc; tc = (tc + 1) % TN; tpos.set([ax, ay, az, bx, by, bz], k * 6); tcol.set([...c, ...c.map(v => v * .2)], k * 6); tl[k] = .06; },
    muzzle(x, y, z) { muzzle.position.set(x, y, z); muzzle.intensity = 25; for (let i = 0; i < 3; i++) fire.emit(x, y, z, (r() - .5) * 2, (r() - .5) * 2, (r() - .5) * 2, .06, .5, .1, 1, .8, .4); },
    spark(x, y, z, n = 6) { for (let i = 0; i < n; i++) fire.emit(x, y, z, (r() - .5) * 8, r() * 6, (r() - .5) * 8, .3 + r() * .2, .15, .02, 1, .8, .4, 1, 18); smoke.emit(x, y, z, 0, .6, 0, .7, .3, 1.4, .6, .6, .6, .5); },
    blood(x, y, z, n = 8) { for (let i = 0; i < n; i++) smoke.emit(x, y, z, (r() - .5) * 3, r() * 2.5, (r() - .5) * 3, .5 + r() * .3, .18, .08, .55, .03, .05, 1, 12); },
    glass(x, y, z) { for (let i = 0; i < 18; i++) fire.emit(x, y, z, (r() - .5) * 6, r() * 4, (r() - .5) * 6, .6 + r() * .4, .12, .05, .7, .9, 1, .9, 15); },
    smoke(x, y, z, dark = .25, s = 1) { smoke.emit(x + (r() - .5) * .6, y, z + (r() - .5) * .6, (r() - .5) * .6, 1.5 + r(), (r() - .5) * .6, 2.2 + r(), .8 * s, 4 * s, dark, dark, dark, .55); },
    flame(x, y, z, s = 1) { fire.emit(x + (r() - .5) * .8 * s, y, z + (r() - .5) * .8 * s, (r() - .5) * .5, 2 + r() * 2, (r() - .5) * .5, .5 + r() * .4, 1.3 * s, .3, 1, .45 + r() * .3, .1); },
    dust(x, y, z) { smoke.emit(x, y, z, (r() - .5), .4, (r() - .5), 1.2, .5, 2.2, .55, .5, .45, .35); },
    boom(x, y, z, s = 1) {
      flash.position.set(x, y + 2, z); flash.intensity = 400 * s;
      for (let i = 0; i < 70 * s; i++) { const a = r() * 6.28, e = r() * 1.4, v = 4 + r() * 12 * s; fire.emit(x, y + .5, z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v + 2, Math.sin(a) * Math.cos(e) * v, .5 + r() * .5, 2.5 * s, .5, 1, .55 + r() * .3, .15, 1, 4, 2.5); }
      for (let i = 0; i < 35 * s; i++) smoke.emit(x + (r() - .5) * 3, y + r() * 3, z + (r() - .5) * 3, (r() - .5) * 5, 2 + r() * 5, (r() - .5) * 5, 2.5 + r() * 2, 2 * s, 9 * s, .12, .11, .1, .8, -1, 1.2);
      for (let i = 0; i < 24; i++) fire.emit(x, y + 1, z, (r() - .5) * 30, r() * 20, (r() - .5) * 30, 1 + r(), .25, .1, 1, .7, .3, 1, 20);
    },
    update(dt) {
      fire.update(dt); smoke.update(dt);
      flash.intensity *= Math.exp(-dt * 9); muzzle.intensity *= Math.exp(-dt * 40);
      for (let k = 0; k < TN; k++) { if (tl[k] > 0) { tl[k] -= dt; if (tl[k] <= 0) { tpos.fill(0, k * 6, k * 6 + 6); } } }
      tg.attributes.position.needsUpdate = true; tg.attributes.color.needsUpdate = true;
    }
  };
  // scorch / blood decals, recycled
  const decalM = { blood: new THREE.MeshBasicMaterial({ color: 0x5a0a0a, transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), scorch: new THREE.MeshBasicMaterial({ map: G.T.blob, color: 0x000000, transparent: true, opacity: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }) };
  const decals = []; const dg = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
  FX.decal = (x, z, kind, s = 1) => { let d = decals.length >= 40 ? decals.shift() : new THREE.Mesh(dg, decalM[kind]); d.material = decalM[kind]; d.position.set(x, W.groundAt(x, z) + .03, z); d.scale.set(s, 1, s * (.7 + r() * .6)); d.rotation.y = r() * 6; scene.add(d); decals.push(d); };

  /* ---------- damage ---------- */
  G.hurt = (hu, dmg, src, o = {}) => {
    if (hu.dead || hu.god) return;
    if (hu === G.player && G.armor > 0) { const a = Math.min(G.armor, dmg * .7); G.armor -= a; dmg -= a; }
    hu.hp -= dmg;
    if (!o.silent) FX.blood(hu.x, hu.y + 1.3, hu.z, dmg > 30 ? 12 : 6);
    if (hu === G.player) { G.hud.hurt(dmg); if (o.from) G.hud.hitDir(o.from); }
    if (hu.hp <= 0) G.killHuman(hu, src, o);
    else if (hu.kind === 'ped') G.scare(hu, src && src.x !== undefined ? src : hu, 10);
    else if ((hu.kind === 'cop' || hu.kind === 'guard') && src === G.player && G.wanted.level < 2) G.crime('assault', hu);
  };
  G.killHuman = (hu, src, o = {}) => {
    if (hu.dead) return;
    hu.dead = true; hu.hp = 0; hu.state = 'dead'; hu.t = 0; hu.cower = false; hu.aim = 0;
    if (o.force) hu.fly = { vx: o.force[0], vy: o.force[1], vz: o.force[2], spin: (r() - .5) * 10 };
    FX.decal(hu.x, hu.z, 'blood', .7 + r() * .5);
    if (hu === G.player) return G.onPlayerDeath();
    if (src === G.player) {
      G.crime(hu.kind === 'cop' ? 'copkill' : hu.kind === 'ped' ? 'kill' : 'fight', hu);
      if (r() < .5 || hu.kind !== 'ped') G.dropCash(hu.x, hu.z, hu.kind === 'ped' ? 20 + Math.floor(r() * 60) : 80);
      G.stats.kills++;
    }
    G.panic(hu.x, hu.z, 25);
    hu.onDeath && hu.onDeath(hu, src);
  };
  G.scare = (hu, from, t = 8) => { if (hu.dead || hu.kind !== 'ped') return; hu.state = 'flee'; hu.t = t; hu.fx = from.x; hu.fz = from.z; hu.cower = r() < .15; };
  G.panic = (x, z, rad) => { for (const p of G.humans) if (p.kind === 'ped' && !p.dead && Z.dist2(p.x, p.z, x, z) < rad * rad) G.scare(p, { x, z }, 6 + r() * 6); };

  // NPC fires at a target position; accuracy falls with distance and the target's speed
  G.npcShoot = (hu, tx, ty, tz, o = {}) => {
    const ox = hu.x + Math.sin(hu.h) * .4, oy = hu.y + 1.45, oz = hu.z + Math.cos(hu.h) * .4;
    const d = Math.hypot(tx - ox, tz - oz), tgtSpd = G.player.car ? Math.hypot(G.player.car.vx, G.player.car.vz) : G.player.spd;
    const acc = Z.clamp((o.acc ?? .75) - d / 70 - tgtSpd / 40, .06, .9);
    const hit = r() < acc && W.los(ox, oy, oz, tx, ty, tz);
    const miss = hit ? 0 : 1.5 + r() * 2;
    const ex = tx + (r() - .5) * miss * 2, ey = ty + (r() - .5) * miss, ez = tz + (r() - .5) * miss * 2;
    FX.tracer(ox, oy, oz, ex, ey, ez, [1, .6, .3]); FX.muzzle(ox, oy, oz);
    G.A.shot(o.snd || 'pistol', Math.hypot(hu.x - G.cam.position.x, hu.z - G.cam.position.z));
    if (hit) {
      if (G.player.car) G.damageVehicle(G.player.car, (o.dmg || 8) * .6, hu);
      else G.hurt(G.player, o.dmg || 8, hu, { from: hu });
    } else FX.spark(ex, ey, ez, 3);
  };

  /* ---------- pedestrians ---------- */
  const NB = Z.CITY.NB, inset = 2;
  const corner = (i, j, c) => { const x0 = W.bx0(i) + inset, x1 = W.bx1(i) - inset, z0 = W.bx0(j) + inset, z1 = W.bx1(j) - inset; return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]][c]; };
  const nextCorner = (p) => {
    const opts = [];
    opts.push({ i: p.bi, j: p.bj, c: (p.bc + 1) % 4 }, { i: p.bi, j: p.bj, c: (p.bc + 3) % 4 });
    const sx = (p.bc === 1 || p.bc === 2) ? 1 : -1, sz = p.bc >= 2 ? 1 : -1;
    if (r() < .35) {
      const fx = [1, 0, 3, 2][p.bc], fz = [3, 2, 1, 0][p.bc];
      if (p.bi + sx >= 0 && p.bi + sx < NB) opts.push({ i: p.bi + sx, j: p.bj, c: fx, cross: true });
      if (p.bj + sz >= 0 && p.bj + sz < NB) opts.push({ i: p.bi, j: p.bj + sz, c: fz, cross: true });
    }
    const o = opts[Math.floor(r() * opts.length)];
    p.bi = o.i; p.bj = o.j; p.bc = o.c; const [x, z] = corner(o.i, o.j, o.c);
    // walk somewhere along the edge, not only corner to corner
    p.tx = x; p.tz = z;
  };
  G.spawnPed = (x, z, bi, bj, bc) => {
    const p = G.makeHuman({}, 'ped');
    p.x = x; p.z = z; p.y = W.groundAt(x, z); p.bi = bi; p.bj = bj; p.bc = bc; p.walkSpd = 1.2 + r() * .5;
    p.hp = p.maxHp = 50; nextCorner(p); G.humans.push(p); return p;
  };
  G.randomSidewalk = (nearX, nearZ, minD, maxD) => {
    for (let k = 0; k < 40; k++) {
      const bi = Math.floor(r() * NB), bj = Math.floor(r() * NB), bc = Math.floor(r() * 4);
      const [x0, z0] = corner(bi, bj, bc), [x1, z1] = corner(bi, bj, (bc + 1) % 4), t = r();
      const x = Z.lerp(x0, x1, t), z = Z.lerp(z0, z1, t);
      const d = Math.hypot(x - nearX, z - nearZ);
      if (d > minD && d < maxD) return { x, z, bi, bj, bc: (bc + 1) % 4 };
    }
    return null;
  };

  const moveHuman = (hu, dx, dz, spd, dt) => {
    const d = Math.hypot(dx, dz);
    if (d > .01) { const th = Math.atan2(dx, dz); hu.h += Z.wrapA(th - hu.h) * Math.min(1, dt * 10); }
    const k = d > .01 ? spd / d : 0;
    hu.vx = Z.lerp(hu.vx, dx * k, Math.min(1, dt * 8)); hu.vz = Z.lerp(hu.vz, dz * k, Math.min(1, dt * 8));
    const p = { x: hu.x + hu.vx * dt, z: hu.z + hu.vz * dt };
    const hit = W.collide(p, .32, hu.y);
    hu.x = p.x; hu.z = p.z; hu.spd = Math.hypot(hu.vx, hu.vz);
    const g = W.groundAt(hu.x, hu.z); hu.y = Z.lerp(hu.y, g, Math.min(1, dt * 14));
    return hit;
  };
  G.moveHuman = moveHuman;

  G.updatePed = (p, dt) => {
    if (p.state === 'walk') {
      const dx = p.tx - p.x, dz = p.tz - p.z;
      if (dx * dx + dz * dz < 1) nextCorner(p);
      if (moveHuman(p, dx, dz, p.walkSpd, dt)) { p.stuck = (p.stuck || 0) + dt; if (p.stuck > 2) { p.stuck = 0; nextCorner(p); } }
    } else if (p.state === 'flee') {
      p.t -= dt;
      if (p.cower) { p.spd = 0; p.vx = p.vz = 0; if (p.t < 3) p.cower = false; }
      else {
        let dx = p.x - p.fx, dz = p.z - p.fz; const d = Math.hypot(dx, dz) || 1;
        dx = dx / d + Math.sin(p.ph * .1) * .3; dz = dz / d + Math.cos(p.ph * .1) * .3;
        if (moveHuman(p, dx, dz, 5.2, dt)) { p.fx += (r() - .5) * 20; p.fz += (r() - .5) * 20; }
      }
      if (p.t <= 0) { p.state = 'walk'; p.cower = false; const s = G.nearestCorner(p.x, p.z); Object.assign(p, s); }
    }
  };
  G.nearestCorner = (x, z) => {
    const b = W.blockAt(x, z) || { i: Z.clamp(Math.floor((x + Z.CITY.HALF) / Z.CITY.CELL), 0, NB - 1), j: Z.clamp(Math.floor((z + Z.CITY.HALF) / Z.CITY.CELL), 0, NB - 1) };
    let best = 0, bd = 1e9; for (let c = 0; c < 4; c++) { const [cx, cz] = corner(b.i, b.j, c), d = Z.dist2(x, z, cx, cz); if (d < bd) { bd = d; best = c; } }
    const [tx, tz] = corner(b.i, b.j, best); return { bi: b.i, bj: b.j, bc: best, tx, tz };
  };

  /* ---------- armed NPCs: cops, gang members, guards ---------- */
  G.spawnArmed = (kind, x, z, o = {}) => {
    const hu = G.makeHuman(Z.LOOKS[kind] || {}, kind);
    hu.x = x; hu.z = z; hu.y = W.groundAt(x, z); hu.state = 'hunt'; hu.armed = o.weapon || 'pistol';
    hu.hp = hu.maxHp = o.hp || (kind === 'cop' ? 80 : 70); hu.cool = 1 + r(); hu.strafe = r() < .5 ? 1 : -1; hu.range = o.range || 16;
    hu.hostile = o.hostile ?? (kind !== 'cop'); hu.home = { x, z }; hu.alert = o.alert ?? true;
    G.humans.push(hu); return hu;
  };
  G.updateArmed = (hu, dt) => {
    const P = G.player, tgt = P.car || P, tx = tgt.x, tz = tgt.z, ty = (P.car ? P.car.y + 1 : P.y + 1.2);
    const dx = tx - hu.x, dz = tz - hu.z, d = Math.hypot(dx, dz);
    const hostile = hu.kind === 'cop' ? G.wanted.level > 0 : (hu.hostile && (hu.alert || d < 25));
    if (!hostile || P.dead) {
      hu.aim = 0;
      if (hu.kind === 'cop') { // calm down: wander back toward a sidewalk and disappear when out of sight
        hu.t += dt; moveHuman(hu, hu.home.x - hu.x, hu.home.z - hu.z, 1.4, dt); if (hu.t > 20 && d > 60) G.removeHuman(hu);
      } else { hu.spd = 0; hu.vx = hu.vz = 0; if (d < 40) hu.h += Z.wrapA(Math.atan2(dx, dz) - hu.h) * dt * 2; }
      return;
    }
    hu.alert = true;
    const shootStars = hu.kind !== 'cop' || G.wanted.level >= 2;
    const see = d < 70 && W.los(hu.x, hu.y + 1.5, hu.z, tx, ty, tz);
    hu.cool -= dt;
    if (!shootStars) { // arrest attempt: run straight at the player
      hu.aim = 0; if (d > 1.2) moveHuman(hu, dx, dz, 5.4, dt); else { hu.spd = 0; hu.h = Math.atan2(dx, dz); }
      return;
    }
    if (see && d < hu.range) {
      // strafe while shooting
      hu.h = Math.atan2(dx, dz); hu.aim = 1; hu.aimPitch = Math.atan2(ty - (hu.y + 1.4), d) * .8;
      const sx = -dz / d * hu.strafe, sz = dx / d * hu.strafe;
      if (moveHuman(hu, sx, sz, 1.6, dt)) hu.strafe *= -1; hu.h = Math.atan2(dx, dz);
      if (r() < dt * .3) hu.strafe *= -1;
      if (hu.cool <= 0) {
        const auto = hu.armed === 'smg' || hu.armed === 'rifle';
        hu.cool = auto ? (hu.burst = (hu.burst || 0) + 1) % 5 === 0 ? 1.4 : .12 : .9 + r() * .8;
        G.npcShoot(hu, tx, ty, tz, { dmg: hu.armed === 'shotgun' ? 16 : auto ? 5 : 9, snd: auto ? 'smg' : hu.armed === 'shotgun' ? 'shotgun' : 'pistol', acc: hu.kind === 'cop' ? .7 : .6 });
      }
    } else { hu.aim = see ? 1 : 0; moveHuman(hu, dx, dz, 5, dt); }
  };
};
})();
