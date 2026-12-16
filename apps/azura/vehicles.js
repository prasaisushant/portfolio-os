/* Port Azura — vehicles: cars (tyre-model physics), tank, helicopter, plane, traffic + chase AI. */
(() => {
const Z = OS.AZ;
// L length, W width, h0 sill, h1 beltline, nose/tail drop, cabin (cr/cf = base inset from rear/front as a fraction of L, rw/fw = top inset in metres, ch = height)
const CARS = {
  compact: { name: 'Pip', L: 3.9, W: 1.76, h0: .32, h1: .9, nose: .2, tail: .1, cr: .1, cf: .3, rw: .3, fw: .55, ch: .62, wr: .32, wb: 2.45, eng: 7600, top: 40, mass: 1050, grip: 1.0, hp: 80, drive: 'f' },
  sedan: { name: 'Corsa', L: 4.6, W: 1.84, h0: .32, h1: .92, nose: .22, tail: .12, cr: .15, cf: .32, rw: .38, fw: .6, ch: .58, wr: .34, wb: 2.75, eng: 9200, top: 45, mass: 1350, grip: 1.0, hp: 100, drive: 'f' },
  taxi: { name: 'Cabbie', L: 4.6, W: 1.84, h0: .32, h1: .92, nose: .22, tail: .12, cr: .15, cf: .32, rw: .38, fw: .6, ch: .58, wr: .34, wb: 2.75, eng: 9200, top: 45, mass: 1350, grip: 1.0, hp: 100, drive: 'f', color: '#f2c230' },
  police: { name: 'Interceptor', L: 4.85, W: 1.9, h0: .32, h1: .92, nose: .2, tail: .1, cr: .17, cf: .33, rw: .4, fw: .6, ch: .56, wr: .35, wb: 2.85, eng: 13500, top: 54, mass: 1500, grip: 1.08, hp: 150, drive: 'r' },
  muscle: { name: 'Bruiser', L: 4.8, W: 1.96, h0: .3, h1: .9, nose: .12, tail: .1, cr: .2, cf: .42, rw: .42, fw: .55, ch: .5, wr: .36, wb: 2.85, eng: 14500, top: 56, mass: 1500, grip: .96, hp: 120, drive: 'r' },
  sports: { name: 'Vela GT', L: 4.4, W: 1.98, h0: .26, h1: .72, nose: .24, tail: .04, cr: .24, cf: .34, rw: .55, fw: .8, ch: .46, wr: .34, wb: 2.6, eng: 16500, top: 64, mass: 1250, grip: 1.2, hp: 90, drive: 'r' },
  van: { name: 'Hauler', L: 5.1, W: 2.02, h0: .36, h1: 1.1, nose: .32, tail: .04, cr: .02, cf: .2, rw: .05, fw: .45, ch: 1.0, wr: .36, wb: 3.1, eng: 8600, top: 37, mass: 2100, grip: .95, hp: 150, drive: 'r', boxy: true }
};
Z.CARS = CARS;
const PAINT = ['#c0392b', '#2e86de', '#f5f6fa', '#2d3436', '#16a085', '#e67e22', '#8e44ad', '#bdc3c7', '#1e3799', '#b33939', '#218c74', '#40407a', '#d1ccc0', '#0a3d62'];

Z.initVehicles = (G) => {
  const { THREE, scene, W } = G;
  const r = Math.random;
  const geoCache = {};
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0x0d141c, metalness: .2, roughness: .05, clearcoat: 1, envMapIntensity: 1.6 });
  const tyreM = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: .9 }), rimM = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: .9, roughness: .25 });
  const trimM = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: .6 }), chromeM = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 1, roughness: .15 });
  const headM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3d6, emissiveIntensity: .4 }), tailM = new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff1a1a, emissiveIntensity: .6 });
  const blobM = new THREE.MeshBasicMaterial({ map: G.T.blob, transparent: true, depthWrite: false });
  G.vehMats = { headM, tailM };

  const ext = (pts, depth, bevel = .06) => {
    const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) s.lineTo(p[0], p[1]);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, steps: 1, curveSegments: 1 });
    g.translate(0, 0, -depth / 2); g.rotateY(-Math.PI / 2); return g;
  };
  const carGeos = type => {
    if (geoCache[type]) return geoCache[type];
    const d = CARS[type], L = d.L / 2, h0 = d.h0, h1 = d.h1;
    const body = ext([[-L, h0 + .1], [-L, h1 - d.tail], [-L + .3, h1], [L - .6, h1 - d.nose * .3], [L, h1 - d.nose], [L, h0 + .14], [L - .3, h0], [-L + .3, h0]], d.W - .14);
    const zr = -L + d.L * d.cr, zf = L - d.L * d.cf;
    const cabPts = [[zr, h1 - .02], [zf, h1 - d.nose * .3 - .02], [zf - d.fw, h1 + d.ch], [zr + d.rw, h1 + d.ch]];
    const cab = ext(cabPts, d.W * (d.boxy ? .96 : .84) - .1, .05);
    const roof = new THREE.BoxGeometry(d.W * (d.boxy ? .96 : .84) + .02, .07, (zf - d.fw) - (zr + d.rw) + .06); roof.translate(0, h1 + d.ch + .02, ((zf - d.fw) + (zr + d.rw)) / 2);
    const tyre = new THREE.CylinderGeometry(d.wr, d.wr, .28, 16).rotateZ(Math.PI / 2), rim = new THREE.CylinderGeometry(d.wr * .62, d.wr * .62, .3, 10).rotateZ(Math.PI / 2);
    return geoCache[type] = { body, cab, roof, tyre, rim, zr, zf };
  };

  G.vehicles = [];
  const mk = (kind, def, m) => ({ kind, def, m, x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, vy: 0, w: 0, pitch: 0, roll: 0, steer: 0, hp: def.hp, maxHp: def.hp, air: false, driver: null, ai: null, rpm: 0, thr: 0, brk: 0, hand: 0, slip: 0, t: 0 });

  G.spawnCar = (type, x, z, h, o = {}) => {
    const d = CARS[type], gg = carGeos(type), g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const color = o.color || d.color || (type === 'police' ? '#111418' : Z.pick(r, PAINT));
    const paint = new THREE.MeshPhysicalMaterial({ color, metalness: .55, roughness: .3, clearcoat: 1, clearcoatRoughness: .06 });
    const add = (geo, mat, parent = body) => { const m = new THREE.Mesh(geo, mat); m.castShadow = !G.mob; m.receiveShadow = false; parent.add(m); return m; };
    add(gg.body, paint); add(gg.cab, d.boxy ? paint : glassM); add(gg.roof, paint);
    const L = d.L / 2, ny = (d.h0 + .14 + d.h1 - d.nose) / 2 + .04, ty = d.h1 - d.tail - .14;
    if (d.boxy) { const ws = new THREE.Mesh(new THREE.PlaneGeometry(d.W * .86, d.ch * .7), glassM); ws.position.set(0, d.h1 + d.ch * .5, gg.zf - d.fw * .5 + .03); ws.rotation.x = -Math.atan2(d.fw, d.ch); body.add(ws); for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(1.2, d.ch * .55), glassM); sw.position.set(s * (d.W * .48 + .02), d.h1 + d.ch * .55, gg.zf - d.fw - .7); sw.rotation.y = s * Math.PI / 2; body.add(sw); } }
    if (type === 'police') { const door = new THREE.Mesh(new THREE.BoxGeometry(d.W + .02, .34, 1.9), G.mat('#f4f4f4', { roughness: .4 })); door.position.set(0, (d.h0 + d.h1) / 2 + .05, 0); body.add(door); }
    for (const s of [-1, 1]) {
      const hl = add(new THREE.BoxGeometry(.38, .13, .06), headM); hl.position.set(s * (d.W / 2 - .3), ny, L + .03);
      const tl = add(new THREE.BoxGeometry(.4, .12, .06), tailM); tl.position.set(s * (d.W / 2 - .28), ty, -L - .03);
      const mir = add(new THREE.BoxGeometry(.18, .1, .12), paint); mir.position.set(s * (d.W / 2 + .06), d.h1 + .12, gg.zf - .05);
    }
    const bf = add(new THREE.BoxGeometry(d.W - .1, .16, .14), trimM); bf.position.set(0, d.h0 + .1, L + .02);
    const br = add(new THREE.BoxGeometry(d.W - .1, .16, .14), trimM); br.position.set(0, d.h0 + .1, -L - .02);
    const gr = add(new THREE.BoxGeometry(d.W * .45, .12, .05), chromeM); gr.position.set(0, ny + .02, L + .04);
    let bar = null;
    if (type === 'police') { bar = { r: new THREE.Mesh(new THREE.BoxGeometry(.45, .12, .28), new THREE.MeshBasicMaterial({ color: 0xff2222 })), b: new THREE.Mesh(new THREE.BoxGeometry(.45, .12, .28), new THREE.MeshBasicMaterial({ color: 0x2255ff })) }; bar.r.position.set(-.24, d.h1 + d.ch + .12, -.1); bar.b.position.set(.24, d.h1 + d.ch + .12, -.1); body.add(bar.r, bar.b); }
    if (type === 'taxi') { const s = new THREE.Mesh(new THREE.BoxGeometry(.7, .2, .3), new THREE.MeshStandardMaterial({ color: 0xfff6c0, emissive: 0xffd34d, emissiveIntensity: .8 })); s.position.set(0, d.h1 + d.ch + .14, -.1); body.add(s); }
    if (type === 'sports' || type === 'muscle') { const sp = add(new THREE.BoxGeometry(d.W - .3, .05, .3), type === 'sports' ? trimM : paint); sp.position.set(0, d.h1 + .2, -L + .2); for (const s of [-1, 1]) { const st = add(new THREE.BoxGeometry(.05, .2, .1), trimM); st.position.set(s * .5, d.h1 + .08, -L + .2); } }
    const wheels = [];
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const piv = new THREE.Group(); piv.position.set(sx * (d.W / 2 - .17), d.wr, sz * d.wb / 2 + (type === 'van' ? .25 : 0)); g.add(piv);
      const spin = new THREE.Group(); piv.add(spin); add(gg.tyre, tyreM, spin); const rm = add(gg.rim, rimM, spin); rm.position.x = sx * .01;
      wheels.push({ piv, spin, front: sz > 0 });
    }
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(d.W * 1.35, d.L * 1.12).rotateX(-Math.PI / 2), blobM); blob.position.y = .04; blob.renderOrder = 1; g.add(blob);
    scene.add(g);
    const v = mk('car', d, g); v.type = type; v.paint = paint; v.wheels = wheels; v.body = body; v.bar = bar;
    v.x = x; v.z = z; v.h = h; v.y = W.groundAt(x, z); v.mass = d.mass; v.I = d.mass * (d.L * d.L) / 12 * 1.1;
    v.a = d.wb * .48; v.b = d.wb * .52; v.cd = d.eng / (d.top * d.top);
    v.lights = [[-(d.W / 2 - .3), ny, L + .1, 1], [(d.W / 2 - .3), ny, L + .1, 1], [-(d.W / 2 - .28), ty, -L - .1, 0], [(d.W / 2 - .28), ty, -L - .1, 0]];
    v.seatY = d.h1 - .2;
    Object.assign(v, o.v || {});
    if (o.ai) v.ai = o.ai;
    G.vehicles.push(v); return v;
  };

  /* ---------- tank ---------- */
  G.spawnTank = (x, z, h) => {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const olive = G.mat('#4b5a32', { roughness: .85 }), dark = G.mat('#22261a', { roughness: .9 });
    const m = (geo, mat, p = body) => { const o = new THREE.Mesh(geo, mat); o.castShadow = !G.mob; p.add(o); return o; };
    m(new THREE.BoxGeometry(3.2, .9, 6.6), olive).position.y = 1.15;
    const glacis = m(new THREE.BoxGeometry(3.1, .7, 1.4), olive); glacis.position.set(0, 1.3, 3.2); glacis.rotation.x = .5;
    for (const s of [-1, 1]) { const tr = m(new THREE.BoxGeometry(.75, 1.0, 6.9), dark); tr.position.set(s * 1.75, .55, 0); for (let k = -3; k <= 3; k++) { const wh = m(new THREE.CylinderGeometry(.38, .38, .78, 12).rotateZ(Math.PI / 2), G.mat('#333')); wh.position.set(s * 1.75, .42, k * .95); } }
    const turret = new THREE.Group(); turret.position.y = 1.6; body.add(turret);
    m(new THREE.CylinderGeometry(1.35, 1.5, .75, 10), olive, turret).position.y = .35;
    const hatch = m(new THREE.CylinderGeometry(.35, .35, .15, 10), dark, turret); hatch.position.set(.4, .8, -.3);
    const gunP = new THREE.Group(); gunP.position.set(0, .4, 1.1); turret.add(gunP);
    const barrel = m(new THREE.CylinderGeometry(.13, .16, 4.4, 10).rotateX(Math.PI / 2), dark, gunP); barrel.position.z = 2.2;
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 8).rotateX(-Math.PI / 2), blobM); blob.position.y = .04; g.add(blob);
    scene.add(g);
    const v = mk('tank', { name: 'Rhino Mk II', L: 6.8, W: 3.4, hp: 1500 }, g); v.turret = turret; v.gunP = gunP; v.body = body; v.mass = 40000; v.I = 1e6;
    v.x = x; v.z = z; v.h = h; v.y = W.groundAt(x, z); v.spd = 0; v.tYaw = 0; v.tPitch = 0; v.cool = 0; v.seatY = 2.2; v.lights = [];
    G.vehicles.push(v); return v;
  };

  /* ---------- helicopter ---------- */
  G.spawnHeli = (x, z, h, o = {}) => {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const paint = new THREE.MeshPhysicalMaterial({ color: o.color || '#d93a3a', metalness: .4, roughness: .35, clearcoat: 1 }), white = G.mat('#f2f2f2', { roughness: .4 });
    const m = (geo, mat, p = body) => { const k = new THREE.Mesh(geo, mat); k.castShadow = !G.mob; p.add(k); return k; };
    const cab = m(new THREE.SphereGeometry(1.3, 16, 12), paint); cab.scale.set(1, .95, 1.6); cab.position.y = 1.7;
    const glass = m(new THREE.SphereGeometry(1.0, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), glassM); glass.scale.set(1.05, .9, 1.1); glass.position.set(0, 1.85, .85); glass.rotation.x = .9;
    const boom = m(new THREE.CylinderGeometry(.18, .38, 5, 8).rotateX(Math.PI / 2), paint); boom.position.set(0, 2.0, -3.6);
    const fin = m(new THREE.BoxGeometry(.1, 1.3, .8), white); fin.position.set(0, 2.6, -5.9);
    const stab = m(new THREE.BoxGeometry(1.6, .08, .5), white); stab.position.set(0, 2.1, -5.4);
    for (const s of [-1, 1]) { const sk = m(new THREE.BoxGeometry(.1, .1, 3.2), trimM); sk.position.set(s * 1.0, .1, 0); for (const zz of [-.8, .8]) { const st = m(new THREE.BoxGeometry(.08, .8, .08), trimM); st.position.set(s * .9, .5, zz); } }
    const mast = m(new THREE.CylinderGeometry(.12, .12, .5, 6), trimM); mast.position.y = 3.0;
    const rotor = new THREE.Group(); rotor.position.y = 3.25; body.add(rotor);
    for (let k = 0; k < 4; k++) { const bl = m(new THREE.BoxGeometry(.32, .04, 5.4), trimM, rotor); bl.position.z = 2.7; const p = new THREE.Group(); p.rotation.y = k * Math.PI / 2; p.add(bl); rotor.add(p); }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(5.4, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0, depthWrite: false })); disc.position.y = 3.26; body.add(disc);
    const tail = new THREE.Group(); tail.position.set(.15, 2.6, -5.9); body.add(tail);
    for (let k = 0; k < 2; k++) { const tb = m(new THREE.BoxGeometry(.04, 1.1, .12), trimM, tail); tb.rotation.x = k * Math.PI / 2; }
    let spot = null;
    if (o.police) { spot = new THREE.SpotLight(0xe8f0ff, 0, 140, .2, .5, 1.2); spot.position.set(0, .3, 1.2); body.add(spot); body.add(spot.target); }
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(4, 6).rotateX(-Math.PI / 2), blobM); scene.add(blob);
    scene.add(g);
    const v = mk('heli', { name: o.police ? 'Police Heli' : 'Skylark', L: 6, W: 3, hp: o.police ? 500 : 350 }, g);
    v.rotor = rotor; v.tail = tail; v.disc = disc; v.body = body; v.blob = blob; v.paint = paint; v.spot = spot;
    v.x = x; v.z = z; v.h = h; v.y = W.solidAt(x, z); v.spin = 0; v.mass = 2500; v.I = 1e5; v.cool = 0; v.rcool = 0; v.seatY = 1.4; v.lights = [];
    G.vehicles.push(v); return v;
  };

  /* ---------- plane ---------- */
  G.spawnPlane = (x, z, h) => {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const white = new THREE.MeshPhysicalMaterial({ color: '#f4f4f0', metalness: .3, roughness: .35, clearcoat: 1 }), stripe = G.mat('#ff7a59', { roughness: .4 });
    const m = (geo, mat, p = body) => { const k = new THREE.Mesh(geo, mat); k.castShadow = !G.mob; p.add(k); return k; };
    const fus = m(new THREE.CylinderGeometry(.75, .45, 7.5, 12).rotateX(Math.PI / 2), white); fus.position.set(0, 1.6, -.4);
    const nose = m(new THREE.SphereGeometry(.75, 12, 10), white); nose.scale.set(1, 1, 1.2); nose.position.set(0, 1.6, 3.3);
    const st = m(new THREE.CylinderGeometry(.77, .5, 5, 12, 1, true).rotateX(Math.PI / 2), stripe); st.scale.set(1.01, .2, 1); st.position.set(0, 1.45, 0);
    const canopy = m(new THREE.SphereGeometry(.65, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), glassM); canopy.scale.set(1, .8, 1.8); canopy.position.set(0, 2.15, 1.2);
    const wing = m(new THREE.BoxGeometry(11, .14, 1.7), white); wing.position.set(0, 2.25, .9);
    for (const s of [-1, 1]) { const tip = m(new THREE.BoxGeometry(.6, .16, 1.72), stripe); tip.position.set(s * 5.3, 2.25, .9); }
    const ht = m(new THREE.BoxGeometry(3.8, .1, 1), white); ht.position.set(0, 1.8, -4);
    const vt = m(new THREE.BoxGeometry(.1, 1.5, 1.2), stripe); vt.position.set(0, 2.5, -4.1);
    const prop = new THREE.Group(); prop.position.set(0, 1.6, 4.25); body.add(prop);
    for (let k = 0; k < 2; k++) { const b = m(new THREE.BoxGeometry(.14, 2.2, .05), trimM, prop); b.rotation.z = k * Math.PI / 2; }
    const pdisc = new THREE.Mesh(new THREE.CircleGeometry(1.1, 24), new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0, depthWrite: false })); pdisc.position.z = .05; prop.add(pdisc);
    for (const [xx, zz] of [[-1.4, .9], [1.4, .9], [0, 3]]) { const leg = m(new THREE.BoxGeometry(.08, .9, .08), trimM); leg.position.set(xx, .75, zz); const wh = m(new THREE.CylinderGeometry(.3, .3, .2, 12).rotateZ(Math.PI / 2), tyreM); wh.position.set(xx, .3, zz); }
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(11, 8).rotateX(-Math.PI / 2), blobM); scene.add(blob);
    scene.add(g);
    const v = mk('plane', { name: 'Gull 2', L: 8, W: 11, hp: 250 }, g); v.prop = prop; v.pdisc = pdisc; v.body = body; v.blob = blob;
    v.x = x; v.z = z; v.h = h; v.y = W.groundAt(x, z); v.spd = 0; v.thrL = 0; v.mass = 1200; v.I = 1e5; v.cool = 0; v.seatY = 1.7; v.lights = [];
    G.vehicles.push(v); return v;
  };

  G.removeVehicle = v => { scene.remove(v.m); if (v.blob && v.blob.parent === scene) scene.remove(v.blob); v.removed = true; v.paint && v.paint.dispose(); };

  /* ---------- damage + explosions ---------- */
  G.damageVehicle = (v, dmg, src) => {
    if (v.wrecked || v.god) return;
    v.hp -= dmg;
    if (src === G.player && v.ai && (v.ai.mode === 'police' || v.type === 'police') && G.wanted.level < 2) G.crime('copcar', v);
    if (v.hp <= 0 && !v.burn) { v.burn = v.kind === 'car' ? 3.5 : .01; v.burnSrc = src; if (v.ai && v.ai.mode !== 'player') v.ai.mode = 'none'; }
  };
  G.explode = (x, y, z, power = 1, src = null, ignore = null) => {
    G.fx.boom(x, y, z, power); G.fx.decal(x, z, 'scorch', 3 * power);
    const camD = Math.hypot(G.cam.position.x - x, G.cam.position.z - z); G.A.boom(camD); G.shake(Z.clamp(1.2 - camD / 60, 0, 1) * power);
    const R = 8 * power;
    for (const hu of G.humans) {
      if (hu.dead || (hu === G.player && G.player.car)) continue;
      const d = Math.hypot(hu.x - x, hu.z - z, (hu.y + 1) - y); if (d > R) continue;
      const k = 1 - d / R, dx = (hu.x - x) / (d || 1), dz = (hu.z - z) / (d || 1);
      G.hurt(hu, 220 * k * power, src, { force: [dx * 14 * k, 6 + 8 * k, dz * 14 * k], from: { x, z } });
    }
    for (const v of G.vehicles) {
      if ((v.wrecked && v.boomed) || v === ignore) continue;
      const d = Math.hypot(v.x - x, v.z - z, v.y - y); if (d > R * 1.3) continue;
      const k = 1 - d / (R * 1.3);
      G.damageVehicle(v, (v.kind === 'tank' ? 90 : 160) * k * power, src);
      if (v.kind === 'car') { v.air = true; v.vy = Math.max(v.vy, 5 + 7 * k); v.vx += (v.x - x) / (d || 1) * 6 * k; v.vz += (v.z - z) / (d || 1) * 6 * k; v.w += (r() - .5) * 6 * k; v.tumble = (r() < .5 ? 1 : -1) * 8 * k; }
    }
    G.panic(x, z, 45);
    if (src === G.player) G.crime('boom', { x, z });
    G.onExplosion && G.onExplosion(x, y, z, power);
  };
  const wreck = v => {
    v.wrecked = true; v.boomed = true; v.burn = 0; v.smokeT = 30;
    G.explode(v.x, v.y + 1, v.z, v.kind === 'tank' ? 1.6 : v.kind === 'car' ? 1 : 1.3, v.burnSrc);
    if (v.paint) { v.paint.color.set('#1a1715'); v.paint.roughness = 1; v.paint.clearcoat = 0; v.paint.metalness = .2; }
    if (v.bar) { v.bar.r.visible = v.bar.b.visible = false; }
    if (v.driver === G.player) G.exitVehicle(true);
    else if (v.driver && v.driver !== G.player) v.driver = null;
    if (v.kind === 'heli' || v.kind === 'plane') { v.falling = true; }
    v.ai = null;
    G.onWreck && G.onWreck(v);
  };

  /* ---------- AI drivers ---------- */
  const LANE = 3.4;
  const segInfo = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len; return { ux, uz, len, rx: -uz, rz: ux }; };
  const pickNext = (from, to, avoid) => {
    const opts = W.neighbours(to).filter(n => n !== from);
    if (!opts.length) return from;
    if (avoid) { opts.sort((p, q) => Z.dist2(q.x, q.z, avoid.x, avoid.z) - Z.dist2(p.x, p.z, avoid.x, avoid.z)); return r() < .75 ? opts[0] : opts[Math.floor(r() * opts.length)]; }
    // mostly straight on
    const s = segInfo(from, to), straight = opts.find(n => { const t = segInfo(to, n); return t.ux * s.ux + t.uz * s.uz > .9; });
    return straight && r() < .55 ? straight : opts[Math.floor(r() * opts.length)];
  };
  G.trafficAI = (from, to, o = {}) => ({ mode: 'traffic', from, to, next: pickNext(from, to), spd: o.spd || 11 + r() * 3, ...o });
  // steer toward a world point with a target speed, using the same controls a player has
  const drive = (v, tx, tz, tspd, dt) => {
    const want = Math.atan2(tx - v.x, tz - v.z), vf = v.vx * Math.sin(v.h) + v.vz * Math.cos(v.h);
    let da = Z.wrapA(want - v.h);
    const ai = v.ai;
    if (ai.reverse > 0) { ai.reverse -= dt; return { thr: 0, brk: 1, steer: -Math.sign(da), hand: 0 }; }
    if (ai.wantMove && Math.abs(vf) < 1 && tspd > 2) { ai.stuck = (ai.stuck || 0) + dt; if (ai.stuck > 1.6) { ai.stuck = 0; ai.reverse = 1.2; } } else ai.stuck = 0;
    ai.wantMove = tspd > 2;
    const steer = Z.clamp(da * 2.2, -1, 1);
    let thr = 0, brk = 0;
    const lim = tspd * (Math.abs(da) > .9 ? .5 : 1);
    if (vf < lim - .5) thr = Z.clamp((lim - vf) / 4, .25, 1); else if (vf > lim + 1.5) brk = Z.clamp((vf - lim) / 6, .2, 1);
    return { thr, brk, steer, hand: 0 };
  };
  G.drive = drive;
  const blocked = (v, look) => { // something in front? returns distance
    const sh = Math.sin(v.h), ch = Math.cos(v.h); let best = Infinity;
    const chk = (x, z, rad) => { const dx = x - v.x, dz = z - v.z, f = dx * sh + dz * ch, l = Math.abs(dx * ch - dz * sh); if (f > 1 && f < look && l < 1.4 + rad) best = Math.min(best, f); };
    for (const o of G.vehicles) if (o !== v && !o.removed && (o.kind === 'car' || o.kind === 'tank')) chk(o.x, o.z, o.def.W / 2);
    for (const hu of G.humans) if (!hu.dead && !hu.removed && !hu.hidden && Z.dist2(hu.x, hu.z, v.x, v.z) < look * look) chk(hu.x, hu.z, .3);
    return best;
  };
  G.updateAI = (v, dt) => {
    const ai = v.ai, P = G.player, tgt = P.car || P;
    if (ai.mode === 'traffic') {
      const s = segInfo(ai.from, ai.to), px = ai.from.x + s.rx * LANE, pz = ai.from.z + s.rz * LANE;
      const along = (v.x - px) * s.ux + (v.z - pz) * s.uz, vf = Math.hypot(v.vx, v.vz), look = 6 + vf * .5;
      if (along > s.len - 2) { ai.from = ai.to; ai.to = ai.next; ai.next = pickNext(ai.from, ai.to); return G.updateAI(v, dt); }
      let tx, tz; const t = along + look;
      if (t < s.len) { tx = px + s.ux * t; tz = pz + s.uz * t; }
      else { const n = segInfo(ai.to, ai.next), k = t - s.len; tx = ai.to.x + n.rx * LANE + n.ux * k + (s.ux * -1) * 0; tz = ai.to.z + n.rz * LANE + n.uz * k; }
      const n = segInfo(ai.to, ai.next), turning = s.ux * n.ux + s.uz * n.uz < .5;
      let spd = ai.spd; if (turning && s.len - along < 22) spd = 6.5;
      const b = blocked(v, 5 + vf * 1.3);
      if (b < Infinity) { spd = b < 6 ? 0 : Math.min(spd, b * .6); if (b < 9 && P.car && Z.dist2(P.car.x, P.car.z, v.x, v.z) < 120 && r() < dt * .4) v.honk = .4; }
      return drive(v, tx, tz, spd, dt);
    }
    if (ai.mode === 'police' || ai.mode === 'chaser') {
      ai.t = (ai.t || 0) - dt;
      const d = Math.hypot(tgt.x - v.x, tgt.z - v.z);
      if (ai.mode === 'police' && !P.car && d < 16 && !ai.unloaded) { ai.unloaded = true; G.copsExit && G.copsExit(v); }
      if (ai.unloaded && !P.car) return { thr: 0, brk: 1, steer: 0, hand: 0 };
      if (ai.unloaded && P.car && d > 30) ai.unloaded = false;
      let tx = tgt.x + (tgt.vx || 0) * .6, tz = tgt.z + (tgt.vz || 0) * .6;
      if (d > 26 && !W.los(v.x, 1, v.z, tgt.x, 1, tgt.z)) {
        if (ai.t <= 0 || !ai.route) { ai.t = .8; ai.route = W.path(W.nearestNode(v.x, v.z), W.nearestNode(tgt.x, tgt.z)); ai.ri = 0; }
        while (ai.route.length > ai.ri + 1 && Z.dist2(ai.route[ai.ri].x, ai.route[ai.ri].z, v.x, v.z) < 14 * 14) ai.ri++;
        const n = ai.route[ai.ri]; if (n) { tx = n.x; tz = n.z; }
      }
      return drive(v, tx, tz, d < 12 && !P.car ? 3 : ai.spd || 40, dt);
    }
    if (ai.mode === 'flee') {
      if (!ai.from) { ai.from = W.nearestNode(v.x, v.z); ai.to = pickNext(null, ai.from, tgt); }
      const n = ai.to; if (Z.dist2(n.x, n.z, v.x, v.z) < 12 * 12) { const nx = pickNext(ai.from, ai.to, tgt); ai.from = ai.to; ai.to = nx; }
      const spd = (ai.spd || 30) * (Z.dist2(tgt.x, tgt.z, v.x, v.z) > 250 * 250 ? .6 : 1);
      return drive(v, ai.to.x, ai.to.z, spd, dt);
    }
    if (ai.mode === 'race') {
      const pts = ai.pts; let p = pts[ai.i % pts.length];
      if (Z.dist2(p.x, p.z, v.x, v.z) < 14 * 14) { ai.i++; G.onRaceCp && G.onRaceCp(v, ai.i); p = pts[ai.i % pts.length]; }
      if (ai.i >= ai.total) return { thr: 0, brk: .6, steer: 0, hand: 0 };
      const q = pts[(ai.i + 1) % pts.length], dist = Math.hypot(p.x - v.x, p.z - v.z);
      const a1 = Math.atan2(p.x - v.x, p.z - v.z), a2 = Math.atan2(q.x - p.x, q.z - p.z), turn = Math.abs(Z.wrapA(a2 - a1));
      const vTurn = Z.lerp(ai.top, 13, Z.clamp(turn / 1.5, 0, 1)), lim = Math.sqrt(vTurn * vTurn + 2 * 11 * Math.max(0, dist - 6));
      // blend toward the next point as we arrive so it takes a racing line through the corner
      const k = Z.clamp(1 - dist / 22, 0, .5), tx = Z.lerp(p.x, q.x, k), tz = Z.lerp(p.z, q.z, k);
      return drive(v, tx, tz, Math.min(ai.top * (ai.band || 1), lim), dt);
    }
    if (ai.mode === 'goto') { const d = Math.hypot(ai.x - v.x, ai.z - v.z); return drive(v, ai.x, ai.z, d < 8 ? 0 : ai.spd || 14, dt); }
    return { thr: 0, brk: 1, steer: 0, hand: 0 };
  };

  /* ---------- physics ---------- */
  const carStep = (v, c, dt) => {
    const d = v.def, m = v.mass, sh = Math.sin(v.h), ch = Math.cos(v.h);
    let vf = v.vx * sh + v.vz * ch, vl = v.vx * ch - v.vz * sh;
    const spd = Math.hypot(v.vx, v.vz);
    // steering: smoothed and reduced with speed so the car stays drivable at 200 km/h
    const maxSt = .6 / (1 + Math.abs(vf) / 16);
    v.steer = Z.lerp(v.steer, c.steer * maxSt, Math.min(1, dt * (c.analog ? 12 : 5)));
    if (v.air) {
      v.vx *= 1 - .05 * dt; v.vz *= 1 - .05 * dt; v.w *= 1 - .5 * dt; v.h += v.w * dt; v.slip = 0;
      return;
    }
    const wF = m * 9.8 * v.b / (v.a + v.b), wR = m * 9.8 - wF, grip = d.grip * (v.wrecked ? .6 : 1);
    const hand = c.hand > 0;
    const CF = wF * grip * 7.5, CR = wR * grip * 7.5 * (hand ? .35 : 1);
    const gF = wF * grip * 1.05, gR = wR * grip * 1.05 * (hand ? .45 : 1);
    const sd = v.steer, cs = Math.cos(sd), sn = Math.sin(sd);
    const vlF = vl + v.w * v.a, vlR = vl - v.w * v.b;
    const longF = vf * cs + vlF * sn, latF = -vf * sn + vlF * cs;
    const slipF = Math.atan2(latF, Math.max(Math.abs(longF), 1.5));
    let FyF = Z.clamp(-CF * slipF, -gF, gF); FyF = Z.clamp(FyF, -m * .5 * Math.abs(latF) / dt, m * .5 * Math.abs(latF) / dt);
    const slipR = Math.atan2(vlR, Math.max(Math.abs(vf), 1.5));
    let FyR = Z.clamp(-CR * slipR, -gR * 1.2, gR * 1.2); FyR = Z.clamp(FyR, -m * .5 * Math.abs(vlR) / dt, m * .5 * Math.abs(vlR) / dt);
    // longitudinal
    let Fx = 0;
    const eng = d.eng * (v.wrecked ? .3 : 1) * (v.boost || 1);
    if (c.thr > 0) Fx += eng * c.thr * (vf < -1 ? 2 : 1);
    if (c.brk > 0) { if (vf > .8) Fx -= m * 10 * c.brk; else if (vf > -10) Fx -= eng * .55 * c.brk; }
    if (hand) Fx -= Math.sign(vf) * Math.min(m * 4, m * Math.abs(vf) / dt * .5);
    if (!c.thr && !c.brk) Fx -= Math.sign(vf) * Math.min(m * 1.2, m * Math.abs(vf) / dt);
    // friction circle on the driven axle -> wheelspin and power oversteer
    const lim = d.drive === 'r' ? gR * 1.15 : gF * 1.15, tot = Math.hypot(Fx, d.drive === 'r' ? FyR : FyF);
    let spin = 0; if (tot > lim) { const k = lim / tot; spin = 1 - k; Fx *= Math.max(k, .55); if (d.drive === 'r') FyR *= k; else FyF *= k; }
    const drag = v.cd * spd;
    const Ff = Fx - FyF * sn - drag * vf - 30 * vf;
    const Fl = FyF * cs + FyR - drag * vl;
    const torque = v.a * FyF * cs - v.b * FyR;
    const ax = (Ff * sh + Fl * ch) / m, az = (Ff * ch - Fl * sh) / m;
    v.vx += ax * dt; v.vz += az * dt; v.w += torque / v.I * dt; v.w *= 1 - 1.2 * dt;
    v.h += v.w * dt;
    v.accF = Z.lerp(v.accF || 0, Ff / m, .1); v.accL = Z.lerp(v.accL || 0, Fl / m, .1);
    v.slip = Math.max(Math.abs(slipR) * (spd > 4 ? 1 : 0) * 2.2 + (hand && spd > 5 ? .6 : 0), spin * (spd < 25 ? 1.4 : .5), c.brk && vf > 12 ? .25 : 0);
    if (spd < .3 && !c.thr && !c.brk) { v.vx *= .8; v.vz *= .8; v.w *= .8; }
  };

  const vertical = (v, dt) => {
    const g = W.groundAt(v.x, v.z);
    if (v.air) {
      v.vy -= 20 * dt; v.y += v.vy * dt;
      if (v.tumble) v.roll += v.tumble * dt;
      if (v.y <= g) {
        const impact = -v.vy; v.y = g; v.air = false; v.vy = 0;
        if (v.tumble) { v.tumble = 0; v.roll = 0; }
        if (impact > 5) { G.A.thud(Z.clamp(impact / 14, 0, 1)); if (v.driver === G.player) G.shake(impact / 30); if (impact > 13) G.damageVehicle(v, (impact - 13) * 4, null); }
        G.fx.dust(v.x, v.y + .2, v.z);
        if (v.driver === G.player && v.airT > .6) G.onLanding && G.onLanding(v, v.airT);
        v.airT = 0;
      } else v.airT = (v.airT || 0) + dt;
    } else {
      if (g >= v.y - .35) { const ny = g; v.vy = Z.lerp(v.vy, (ny - v.y) / dt, .5); v.y = ny; }
      else { v.air = true; v.airT = 0; v.y += v.vy * dt; }
    }
  };

  // circles along the body for contacts
  const circles = v => {
    const d = v.def, sh = Math.sin(v.h), ch = Math.cos(v.h), rad = d.W / 2, n = v.kind === 'tank' ? 3 : 3, out = [];
    const span = d.L / 2 - rad;
    for (let k = 0; k < n; k++) { const o = -span + (2 * span) * k / (n - 1); out.push({ x: v.x + sh * o, z: v.z + ch * o, o, r: rad }); }
    return out;
  };
  const perpDot = (fx, fz, rx, rz) => fx * rz - fz * rx; // torque sign convention: w>0 turns forward toward the car's left

  const groundCollide = (v, dt) => {
    let worst = 0;
    for (const c of circles(v)) {
      const p = { x: c.x, z: c.z }; const hit = W.collide(p, c.r, v.y, 1.4);
      if (!hit) continue;
      const nx = hit.nx, nz = hit.nz, dx = p.x - c.x, dz = p.z - c.z;
      v.x += dx; v.z += dz;
      const rx = c.x - v.x, rz = c.z - v.z;
      const pvx = v.vx + v.w * rz, pvz = v.vz - v.w * rx, vn = pvx * nx + pvz * nz;
      if (vn < 0) {
        const j = -(1.25) * vn * v.mass * .7;
        v.vx += nx * j / v.mass; v.vz += nz * j / v.mass; v.w += perpDot(nx * j, nz * j, rx, rz) / v.I * .5;
        // scrub speed along the wall too
        v.vx *= .97; v.vz *= .97;
        worst = Math.max(worst, -vn);
      }
    }
    if (worst > 3) {
      G.A.crash(Z.clamp(worst / 25, 0, 1), Math.hypot(G.cam.position.x - v.x, G.cam.position.z - v.z));
      if (worst > 7) { G.damageVehicle(v, (worst - 7) * (v.kind === 'tank' ? .3 : 3.2), null); G.fx.spark(v.x + Math.sin(v.h) * v.def.L / 2, v.y + .6, v.z + Math.cos(v.h) * v.def.L / 2, 10); if (v.driver === G.player) G.shake(worst / 40); }
    }
  };

  const vehiclePairs = () => {
    const L = G.vehicles.filter(v => !v.removed && (v.kind === 'car' || v.kind === 'tank') && !(v.air && v.y > 2.5));
    for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) {
      const a = L[i], b = L[k]; if (Z.dist2(a.x, a.z, b.x, b.z) > 64) continue;
      if (Math.abs(a.y - b.y) > 2) continue;
      for (const ca of circles(a)) for (const cb of circles(b)) {
        const dx = cb.x - ca.x, dz = cb.z - ca.z, d = Math.hypot(dx, dz), R = ca.r + cb.r;
        if (d >= R || d < 1e-4) continue;
        const nx = dx / d, nz = dz / d, pen = R - d, ia = 1 / a.mass, ib = 1 / b.mass, s = ia + ib;
        a.x -= nx * pen * ia / s; a.z -= nz * pen * ia / s; b.x += nx * pen * ib / s; b.z += nz * pen * ib / s;
        const rax = ca.x - a.x, raz = ca.z - a.z, rbx = cb.x - b.x, rbz = cb.z - b.z;
        const vax = a.vx + a.w * raz, vaz = a.vz - a.w * rax, vbx = b.vx + b.w * rbz, vbz = b.vz - b.w * rbx;
        const vn = (vbx - vax) * nx + (vbz - vaz) * nz;
        if (vn >= 0) continue;
        const j = -(1.3) * vn / s;
        a.vx -= nx * j * ia; a.vz -= nz * j * ia; b.vx += nx * j * ib; b.vz += nz * j * ib;
        a.w -= perpDot(nx * j, nz * j, rax, raz) / a.I * .6; b.w += perpDot(nx * j, nz * j, rbx, rbz) / b.I * .6;
        const hard = -vn;
        if (hard > 3) {
          G.A.crash(Z.clamp(hard / 22, 0, 1), Math.hypot(G.cam.position.x - a.x, G.cam.position.z - a.z));
          const mid = { x: (ca.x + cb.x) / 2, z: (ca.z + cb.z) / 2 }; G.fx.spark(mid.x, a.y + .7, mid.z, 8);
          const dmg = Math.max(0, hard - 5) * 2.6;
          const whoA = a.driver === G.player ? G.player : null, whoB = b.driver === G.player ? G.player : null;
          G.damageVehicle(a, dmg * (b.kind === 'tank' ? 4 : 1) * (a.kind === 'tank' ? .05 : 1), whoB);
          G.damageVehicle(b, dmg * (a.kind === 'tank' ? 4 : 1) * (b.kind === 'tank' ? .05 : 1), whoA);
          if (a.driver === G.player || b.driver === G.player) { G.shake(hard / 35); G.onCarHit && G.onCarHit(a.driver === G.player ? b : a, hard); }
          // an angry driver who just got rammed by the player may chase them
          for (const [me, other] of [[a, b], [b, a]]) if (other.driver === G.player && me.ai && me.ai.mode === 'traffic' && hard > 8 && r() < .25) { me.ai = { mode: 'chaser', spd: 30 }; me.angry = 12; }
        }
        // tanks crush
        if (a.kind === 'tank' && Math.abs(a.spd || 0) > 2) G.damageVehicle(b, 60 * 0.016, a.driver);
        if (b.kind === 'tank' && Math.abs(b.spd || 0) > 2) G.damageVehicle(a, 60 * 0.016, b.driver);
      }
    }
  };

  const hitPeople = v => {
    const spd = Math.hypot(v.vx, v.vz); if (spd < 2.5 || v.y > 2.5) return;
    const sh = Math.sin(v.h), ch = Math.cos(v.h), d = v.def;
    for (const hu of G.humans) {
      if (hu.dead || hu.hidden || hu.removed) continue;
      const dx = hu.x - v.x, dz = hu.z - v.z; if (dx * dx + dz * dz > 30) continue;
      const f = dx * sh + dz * ch, l = dx * ch - dz * sh;
      if (Math.abs(f) > d.L / 2 + .3 || Math.abs(l) > d.W / 2 + .3) continue;
      if (hu === G.player) { // don't run yourself over getting out
        if (v.driver === G.player) continue;
        G.hurt(hu, spd * 3, v.driver, { force: null, from: v }); hu.x += Math.sign(l || 1) * ch * 1.2; hu.z -= Math.sign(l || 1) * sh * 1.2; continue;
      }
      const src = v.driver === G.player ? G.player : null;
      if (spd > 6 || v.kind === 'tank') G.hurt(hu, 40 + spd * 8, src, { force: [v.vx * 1.1 + (r() - .5) * 3, 3 + spd * .25, v.vz * 1.1 + (r() - .5) * 3], from: v });
      else { G.hurt(hu, spd * 5, src, { from: v }); hu.x += Math.sign(l || 1) * ch; hu.z -= Math.sign(l || 1) * sh; }
      G.A.thud(.6);
      v.vx *= .96; v.vz *= .96;
      if (src && hu.dead) G.onRunOver && G.onRunOver(hu);
    }
  };

  /* ---------- per-type updates ---------- */
  const updCar = (v, c, dt) => {
    const steps = 2, h = dt / steps;
    for (let s = 0; s < steps; s++) { carStep(v, c, h); v.x += v.vx * h; v.z += v.vz * h; }
    vertical(v, dt);
    groundCollide(v, dt);
    // visuals
    const sh = Math.sin(v.h), ch = Math.cos(v.h), vf = v.vx * sh + v.vz * ch, d = v.def;
    const gF = W.groundAt(v.x + sh * d.wb / 2, v.z + ch * d.wb / 2), gR = W.groundAt(v.x - sh * d.wb / 2, v.z - ch * d.wb / 2);
    let slope = Math.atan2(gF - gR, d.wb);
    if (v.air) { v.pitchA = Z.lerp(v.pitchA || 0, Z.clamp(Math.atan2(v.vy, Math.max(Math.abs(vf), 5)) * .7, -.6, .6), dt * 2); slope = v.pitchA; } else v.pitchA = slope;
    const susP = Z.clamp(-(v.accF || 0) * .006, -.05, .05), susR = Z.clamp((v.accL || 0) * .01, -.07, .07);
    v.pitch = Z.lerp(v.pitch, susP, dt * 6); if (!v.tumble) v.roll = Z.lerp(v.roll, susR, dt * 6);
    v.m.position.set(v.x, v.y, v.z); v.m.rotation.set(-slope, v.h, 0, 'YXZ');
    v.body.rotation.set(v.pitch, 0, v.roll);
    for (const w of v.wheels) { w.spin.rotation.x += vf / d.wr * dt; if (w.front) w.piv.rotation.y = v.steer; }
    if (v.bar) { const t = G.time * 8; v.bar.r.material.color.setScalar(0).setRGB(Math.sin(t) > 0 ? 1 : .15, 0, 0); v.bar.b.material.color.setRGB(0, .1, Math.sin(t) > 0 ? .15 : 1); }
    // tyre marks + smoke when sliding
    if (v.slip > .45 && !v.air && Math.hypot(v.vx, v.vz) > 4) { G.skid && G.skid(v); if (r() < .5) G.fx.smoke(v.x - sh * d.wb / 2, v.y + .2, v.z - ch * d.wb / 2, .85, .6); }
    v.speed = Math.hypot(v.vx, v.vz); v.vf = vf;
  };

  const updTank = (v, c, dt) => {
    const target = c.thr > 0 ? 10 * c.thr : c.brk > 0 ? -4.5 * c.brk : 0;
    v.spd = Z.lerp(v.spd, target, Math.min(1, dt * (target === 0 ? 3 : 2)));
    v.h += c.steer * .8 * dt * (v.spd < -.5 ? -1 : 1);
    v.vx = Math.sin(v.h) * v.spd; v.vz = Math.cos(v.h) * v.spd; v.w = 0;
    v.x += v.vx * dt; v.z += v.vz * dt;
    v.y = W.groundAt(v.x, v.z); v.air = false;
    const pre = v.spd; groundCollide(v, dt); if (Math.hypot(v.vx, v.vz) < Math.abs(pre) * .5) v.spd *= .5;
    if (c.aimYaw !== undefined) { const want = Z.wrapA(c.aimYaw - v.h); v.tYaw += Z.clamp(Z.wrapA(want - v.tYaw), -1.4 * dt, 1.4 * dt); v.tPitch = Z.lerp(v.tPitch, Z.clamp(c.aimPitch || 0, -.12, .35), dt * 4); }
    v.m.position.set(v.x, v.y, v.z); v.m.rotation.set(0, v.h, 0); v.turret.rotation.y = v.tYaw; v.gunP.rotation.x = -v.tPitch;
    v.body.rotation.x = Z.lerp(v.body.rotation.x, -(target - v.spd) * .004, dt * 4);
    v.speed = Math.abs(v.spd); v.slip = 0; v.cool -= dt;
  };

  const updHeli = (v, c, dt) => {
    const pilot = !!v.driver && !v.wrecked;
    v.spin = Z.clamp(v.spin + (pilot ? dt * .5 : -dt * .25), 0, 1);
    const lift = v.spin > .7;
    const sh = Math.sin(v.h), ch = Math.cos(v.h);
    if (v.falling || (!lift && v.y > W.solidAt(v.x, v.z) + .2)) { v.vy -= 15 * dt; v.vx *= 1 - .3 * dt; v.vz *= 1 - .3 * dt; v.h += (v.falling ? 2.5 : 0) * dt; }
    else if (lift) {
      const tvx = (sh * c.thr - ch * (c.strafe || 0)) * 42, tvz = (ch * c.thr + sh * (c.strafe || 0)) * 42;
      v.vx = Z.lerp(v.vx, tvx, dt * 1.1); v.vz = Z.lerp(v.vz, tvz, dt * 1.1);
      v.vy = Z.lerp(v.vy, (c.lift || 0) * 11, dt * 2.5);
      v.w = Z.lerp(v.w, c.steer * 1.3, dt * 4); v.h += v.w * dt;
    }
    v.x += v.vx * dt; v.y += v.vy * dt; v.z += v.vz * dt;
    const floor = W.solidAt(v.x, v.z);
    if (v.y < floor) { const imp = -v.vy; v.y = floor; v.vy = 0; v.vx *= .6; v.vz *= .6; if (imp > 9 || v.falling) G.damageVehicle(v, v.falling ? 999 : (imp - 9) * 25, null); }
    if (v.y > 420) { v.y = 420; v.vy = Math.min(v.vy, 0); }
    // body hits buildings
    const p = { x: v.x, z: v.z, fly: true }, hit = W.collide(p, 3.2, v.y + .5, 3);
    if (hit) { const sp = Math.hypot(v.vx, v.vz); v.x = p.x; v.z = p.z; const vn = v.vx * hit.nx + v.vz * hit.nz; if (vn < 0) { v.vx -= hit.nx * vn * 1.5; v.vz -= hit.nz * vn * 1.5; } if (sp > 8) { G.damageVehicle(v, sp * 2.5, null); G.A.crash(.7, 0); G.fx.spark(v.x, v.y + 3, v.z, 14); } }
    const lf = (sh * v.vx + ch * v.vz), ll = (ch * v.vx - sh * v.vz);
    v.pitch = Z.lerp(v.pitch, Z.clamp(lf / 42 * .35, -.35, .35), dt * 3); v.roll = Z.lerp(v.roll, Z.clamp(-ll / 42 * .35 - v.w * .15, -.4, .4), dt * 3);
    v.m.position.set(v.x, v.y, v.z); v.m.rotation.set(0, v.h, 0); v.body.rotation.set(v.pitch, 0, v.roll);
    v.rotor.rotation.y += v.spin * 30 * dt; v.tail.rotation.x += v.spin * 40 * dt; v.disc.material.opacity = v.spin * .25;
    v.blob.position.set(v.x, floor + .05, v.z); v.blob.material.opacity = Z.clamp(1 - (v.y - floor) / 40, 0, 1);
    v.speed = Math.hypot(v.vx, v.vz); v.slip = 0; v.cool -= dt; v.rcool -= dt; v.air = v.y > floor + .3;
    if (v.spin > .3 && v.y - floor < 8) for (let k = 0; k < 2; k++) G.fx.dust(v.x + (r() - .5) * 10, floor + .2, v.z + (r() - .5) * 10);
  };

  const updPlane = (v, c, dt) => {
    const pilot = !!v.driver && !v.wrecked;
    v.thrL = Z.clamp(v.thrL + (pilot ? (c.thr - c.brk) * dt * .6 : -dt), 0, 1);
    const floor = W.solidAt(v.x, v.z), onGround = v.y <= floor + .05;
    const sh = Math.sin(v.h), ch = Math.cos(v.h);
    // thrust, drag, gravity along the flight path
    v.spd += (v.thrL * 26 - v.spd * v.spd * .0036 - Math.sin(v.pitch) * 9.8 - (onGround && c.brk > 0 && v.thrL < .05 ? 12 : 0) - (onGround ? .8 : 0)) * dt;
    v.spd = Math.max(0, v.spd);
    const flying = v.spd > 32;
    if (onGround) {
      v.h += c.steer * .7 * dt * Z.clamp(v.spd / 8, 0, 1);
      v.pitch = Z.lerp(v.pitch, flying && c.pitch > 0 ? .25 : 0, dt * 2);
      v.roll = Z.lerp(v.roll, 0, dt * 4);
    } else {
      v.roll = Z.lerp(v.roll, c.steer * 1.05, dt * 2.2);
      v.pitch += (c.pitch || 0) * 1.1 * dt;
      if (!flying) v.pitch = Z.lerp(v.pitch, -.7, dt * (1 - v.spd / 32) * 1.5); // stall: nose drops
      v.pitch = Z.clamp(v.pitch, -1.2, 1.2);
      v.h += Math.sin(v.roll) * dt * Z.clamp(v.spd / 40, .3, 1.4) * .9;
    }
    const cp = Math.cos(v.pitch);
    let vy = Math.sin(v.pitch) * v.spd; if (!flying && !onGround) vy -= (32 - v.spd) * .35;
    if (onGround && !flying) vy = Math.max(vy, 0) * 0;
    v.vx = sh * cp * v.spd; v.vz = ch * cp * v.spd; v.vy = vy;
    v.x += v.vx * dt; v.z += v.vz * dt; v.y += vy * dt;
    const fl2 = W.solidAt(v.x, v.z);
    if (v.y < fl2) {
      const hard = v.pitch < -.3 || vy < -9 || Math.abs(v.roll) > .6 || fl2 > W.groundAt(v.x, v.z) + 1 || !W.isLand(v.x, v.z);
      if (hard && !v.wrecked) { G.damageVehicle(v, 999, null); }
      v.y = fl2; if (v.pitch < 0) v.pitch = 0;
    }
    if (v.y > 600) { v.y = 600; v.pitch = Math.min(v.pitch, 0); }
    if (v.falling) { v.pitch = Z.lerp(v.pitch, -1, dt); }
    v.m.position.set(v.x, v.y, v.z); v.m.rotation.set(-v.pitch, v.h, -v.roll, 'YXZ');
    v.prop.rotation.z += v.thrL * 60 * dt + (pilot ? 5 * dt : 0); v.pdisc.material.opacity = v.thrL * .3;
    v.blob.position.set(v.x, fl2 + .05, v.z); v.blob.rotation.y = v.h; v.blob.material.opacity = Z.clamp(1 - (v.y - fl2) / 40, 0, 1);
    v.speed = v.spd; v.slip = 0; v.cool -= dt; v.air = !onGround;
  };

  // car light glows (one Points object for every car)
  const MAXL = 4 * 60, lpos = new Float32Array(MAXL * 3), lcol = new Float32Array(MAXL * 3);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lpos, 3)); lg.setAttribute('color', new THREE.BufferAttribute(lcol, 3));
  const lpts = new THREE.Points(lg, new THREE.PointsMaterial({ map: G.T.glow, size: 2.2, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  lpts.frustumCulled = false; lpts.renderOrder = 3; scene.add(lpts);
  const tv = new THREE.Vector3();

  G.updateVehicles = (dt) => {
    const idle = { thr: 0, brk: 0, steer: 0, hand: 0 };
    for (const v of G.vehicles) {
      if (v.removed) continue;
      let c = idle;
      if (v.driver === G.player) c = G.playerControls || idle;
      else if (v.ai && !v.wrecked) c = G.updateAI(v, dt);
      else if (v.kind === 'car') c = { thr: 0, brk: v.driver ? 1 : .3, steer: 0, hand: v.wrecked ? 1 : 0 };
      v.thr = c.thr; v.brk = c.brk;
      if (v.kind === 'car') updCar(v, c, dt); else if (v.kind === 'tank') updTank(v, c, dt); else if (v.kind === 'heli') updHeli(v, c, dt); else updPlane(v, c, dt);
      if (v.kind === 'car' || v.kind === 'tank') hitPeople(v);
      // damage smoke / fire / explode
      if (!v.wrecked) {
        const f = v.hp / v.maxHp;
        if (f < .45 && r() < dt * 12) G.fx.smoke(v.x + Math.sin(v.h) * (v.def.L * .35), v.y + 1.1, v.z + Math.cos(v.h) * (v.def.L * .35), f < .25 ? .12 : .6, .8);
        if (v.burn > 0) { v.burn -= dt; for (let k = 0; k < 3; k++) G.fx.flame(v.x + Math.sin(v.h) * v.def.L * .3, v.y + 1.1, v.z + Math.cos(v.h) * v.def.L * .3); if (v.burn <= 0) wreck(v); }
      } else if (v.smokeT > 0) { v.smokeT -= dt; if (r() < dt * 6) G.fx.smoke(v.x, v.y + 1, v.z, .1, 1.2); if (v.smokeT > 22 && r() < dt * 20) G.fx.flame(v.x, v.y + .8, v.z, 1.3); }
      if (v.honk > 0) { v.honk -= dt; }
    }
    vehiclePairs();
    // light glows: headlights (white) at night, tail lights (red) always a little
    let n = 0; const night = G.sky.night;
    for (const v of G.vehicles) {
      if (v.removed || v.wrecked || !v.lights.length || n >= MAXL - 4) continue;
      if (Z.dist2(v.x, v.z, G.cam.position.x, G.cam.position.z) > 220 * 220) continue;
      v.m.updateMatrixWorld();
      for (const L of v.lights) {
        tv.set(L[0], L[1], L[2]).applyMatrix4(v.m.matrixWorld); lpos[n * 3] = tv.x; lpos[n * 3 + 1] = tv.y; lpos[n * 3 + 2] = tv.z;
        const brake = v.brk > 0 ? 1 : 0;
        if (L[3]) { lcol[n * 3] = lcol[n * 3 + 1] = night * .9; lcol[n * 3 + 2] = night * .75; }
        else { const k = .05 + night * .22 + brake * .35; lcol[n * 3] = k; lcol[n * 3 + 1] = k * .05; lcol[n * 3 + 2] = k * .05; }
        n++;
      }
    }
    for (let k = n; k < MAXL; k++) lcol[k * 3] = lcol[k * 3 + 1] = lcol[k * 3 + 2] = 0;
    lg.attributes.position.needsUpdate = lg.attributes.color.needsUpdate = true; lg.setDrawRange(0, n);
    headM.emissiveIntensity = .3 + night * 2.2; tailM.emissiveIntensity = .5 + night * 1.2;
  };
};
})();
