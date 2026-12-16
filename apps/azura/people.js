/* Port Azura — people: jointed, textured characters (hips, knees, elbows, faces, clothes) and their animation. */
(() => {
const Z = OS.AZ;
const SKIN = ['#f3cfae', '#e0b08a', '#c68e63', '#a8704a', '#7d5136', '#5a3a26'];
const SHIRT = ['#e0457b', '#3fa7d6', '#f6ae2d', '#7bc47f', '#f4f4f4', '#2d2d34', '#a26ee0', '#ef6f3c', '#3d5a80', '#c9c9c9', '#e9d8a6', '#94d2bd', '#ffd1dc', '#b5e48c'];
const PANTS = ['#2b3a67', '#3d405b', '#5c4b3b', '#1d3557', '#6b705c', '#222222', '#8d99ae', '#c2b280', '#4a4e69'];
const HAIR = ['#151515', '#2b1d14', '#5a3a1e', '#a0703c', '#d9b76e', '#8c8c8c', '#7a2a1a'];
const SHOES = ['#f2f2f2', '#1a1a1a', '#6b4226', '#c0392b', '#2e4a7a'];

Z.initPeople = (G) => {
  const { THREE, scene } = G;
  const r = Math.random;
  const aniso = Math.min(4, G.renderer.capabilities.getMaxAnisotropy());

  /* ---------- textures (canvas, cached) ---------- */
  const texCache = new Map();
  const ctex = (key, w, h, draw) => {
    if (texCache.has(key)) return texCache.get(key);
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
    texCache.set(key, t); return t;
  };
  const noise = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 1); } };
  // shirts are drawn light so the material colour tints them
  const SHIRT_STYLES = ['plain', 'stripes', 'floral', 'print', 'polo', 'check'];
  const shirtTex = style => ctex('shirt_' + style, 128, 128, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    if (style === 'stripes') { g.fillStyle = '#9a9a9a'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 6); }
    if (style === 'check') { g.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 7); for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 7, h); }
    if (style === 'floral') { for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = Math.random() * h, c = ['#ff6b6b', '#ffd93d', '#4d96ff', '#6bcb77', '#ffffff'][i % 5]; g.fillStyle = c; for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28; g.beginPath(); g.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3.5, 0, 7); g.fill(); } g.fillStyle = '#333'; g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); g.strokeStyle = '#2f7d32'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 6, y + 6); g.quadraticCurveTo(x + 14, y + 4, x + 18, y + 12); g.stroke(); } }
    if (style === 'print') { g.fillStyle = '#5a5a5a'; g.beginPath(); g.arc(w * .25, h * .45, 16, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.font = '900 13px system-ui'; g.textAlign = 'center'; g.fillText(['AZ', '808', 'NP', '★'][Math.floor(Math.random() * 4)], w * .25, h * .45 + 5); }
    if (style === 'polo') { g.fillStyle = '#8a8a8a'; g.fillRect(w * .18, 0, w * .14, h * .3); g.fillStyle = '#555'; for (let k = 0; k < 3; k++) g.fillRect(w * .245, 8 + k * 10, 3, 3); }
    // seams + collar + fabric grain
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, w, 4); g.fillRect(w * .5 - 1, 0, 2, h);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.beginPath(); g.arc(w * .25, -6, 14, 0, Math.PI); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, h - 6, w, 6);
    noise(g, w, h, 2500, .06);
  });
  const pantsTex = kind => ctex('pants_' + kind, 64, 128, (g, w, h) => {
    g.fillStyle = kind === 'jeans' ? '#c8d4ea' : '#f0f0f0'; g.fillRect(0, 0, w, h);
    if (kind === 'jeans') { for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(30,50,90,${Math.random() * .25})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 3 + Math.random() * 6); } g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(w * .25, h * .2, w * .4, h * .25); }
    g.strokeStyle = kind === 'jeans' ? 'rgba(200,140,40,.8)' : 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.setLineDash([3, 2]); g.beginPath(); g.moveTo(w * .15, 0); g.lineTo(w * .15, h); g.moveTo(w * .85, 0); g.lineTo(w * .85, h); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, w, 5);
    noise(g, w, h, 1200, .05);
  });
  const hairTex = ctex('hair', 128, 64, (g, w, h) => { g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { g.strokeStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${.1 + Math.random() * .25})`; g.lineWidth = 1; const x = Math.random() * w; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + (Math.random() - .5) * 8, h * .5, x + (Math.random() - .5) * 6, h); g.stroke(); } });
  // faces: skin tone baked in so the eyes stay white. u=0.25 is the front of a SphereGeometry
  const faceTex = (skin, v) => ctex(`face_${skin}_${v}`, 256, 128, (g, w, h) => {
    g.fillStyle = skin; g.fillRect(0, 0, w, h);
    const fx = w * .25;
    const sh = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
    // soft cheek / jaw shading
    const gr = g.createRadialGradient(fx, h * .55, 4, fx, h * .55, 40); gr.addColorStop(0, 'rgba(255,190,170,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(fx + 34, 0, w - fx - 34 - (w - fx - 34) * 0, h); g.fillRect(0, 0, Math.max(0, fx - 34), h); // sides of the head darker
    for (const s of [-1, 1]) {
      sh(fx + s * 11, h * .49, 6.5, 3.6, '#fafafa');
      sh(fx + s * 11 + (v === 2 ? 1 : 0), h * .49, 3, 3.2, ['#3b2a1a', '#2a4a6a', '#3a5a2a'][v % 3]);
      sh(fx + s * 11, h * .49, 1.4, 1.5, '#050505');
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(fx + s * 11 - 7, h * .49 - 4.6, 14, 1.4); // lash line
      g.fillStyle = ['#2a1a10', '#4a3020', '#1a1a1a'][v % 3]; g.save(); g.translate(fx + s * 11, h * .4); g.rotate(s * -.12); g.fillRect(-8, -1.6, 16, 3.2); g.restore(); // brows
    }
    g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.moveTo(fx, h * .5); g.lineTo(fx - 4, h * .62); g.lineTo(fx + 4, h * .62); g.fill(); // nose
    sh(fx - 3, h * .625, 1.6, 1, 'rgba(0,0,0,.35)'); sh(fx + 3, h * .625, 1.6, 1, 'rgba(0,0,0,.35)');
    sh(fx, h * .705, 8, 2.4, v === 1 ? '#a04050' : 'rgba(120,40,40,.55)'); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(fx - 8, h * .7, 16, 1.2); // mouth
    if (v === 2) { g.fillStyle = 'rgba(30,20,15,.35)'; g.beginPath(); g.ellipse(fx, h * .76, 20, 12, 0, 0, Math.PI); g.fill(); } // stubble
    noise(g, w, h, 1500, .03);
  });
  const shoeTex = ctex('shoe', 64, 32, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, h - 7, w, 7); g.fillStyle = 'rgba(0,0,0,.2)'; for (let x = 18; x < 44; x += 6) g.fillRect(x, 6, 3, 10); });

  const matCache = new Map();
  const M = (key, make) => { if (!matCache.has(key)) matCache.set(key, make()); return matCache.get(key); };
  const cloth = (tex, color, rough = .85) => M('c' + tex.uuid + color, () => new THREE.MeshStandardMaterial({ map: tex, color, roughness: rough }));
  const skinM = c => M('s' + c, () => new THREE.MeshStandardMaterial({ color: c, roughness: .6 }));
  const faceM = (c, v) => M('f' + c + v, () => new THREE.MeshStandardMaterial({ map: faceTex(c, v), roughness: .6 }));
  const hairM = c => M('h' + c, () => new THREE.MeshStandardMaterial({ map: hairTex, color: c, roughness: .7 }));
  const shoeM = c => M('sh' + c, () => new THREE.MeshStandardMaterial({ map: shoeTex, color: c, roughness: .55 }));
  const gunM = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, metalness: .7, roughness: .35 });
  const blobM = new THREE.MeshBasicMaterial({ map: G.T.blob, transparent: true, depthWrite: false });

  /* ---------- shared geometry ---------- */
  const cyl = (rt, rb, h, y, sz = 1, seg = 10) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.scale(1, 1, sz); g.translate(0, y, 0); return g; };
  const cap = (rad, len, y) => { const g = new THREE.CapsuleGeometry(rad, len, 3, 8); g.translate(0, y, 0); return g; };
  const HG = {
    pelvis: cyl(.165, .155, .2, 0, .68), belly: cyl(.16, .165, .24, .12, .64), chest: cyl(.205, .165, .3, .38, .6),
    shoulder: new THREE.SphereGeometry(.07, 8, 6), neck: cyl(.052, .058, .12, 0, 1, 8),
    head: (() => { const g = new THREE.SphereGeometry(.118, 18, 14); g.scale(.9, 1.1, 1); return g; })(),
    hair: (() => { const g = new THREE.SphereGeometry(.128, 16, 10, 0, Math.PI * 2, 0, Math.PI * .5); g.rotateX(-.5); g.scale(.93, 1.08, 1.04); g.translate(0, .03, -.014); return g; })(),
    hairLong: (() => { const g = new THREE.CylinderGeometry(.118, .13, .2, 14, 1, true, Math.PI * .32, Math.PI * 1.36); g.scale(.92, 1, 1); g.translate(0, -.04, -.012); return g; })(),
    cap: (() => { const g = new THREE.SphereGeometry(.13, 14, 8, 0, Math.PI * 2, 0, Math.PI * .5); g.rotateX(-.3); g.translate(0, .035, -.01); return g; })(),
    brim: (() => { const g = new THREE.CylinderGeometry(.13, .13, .015, 14, 1, false, -Math.PI * .5, Math.PI); g.scale(1, 1, 1.3); g.translate(0, .045, .04); return g; })(),
    ear: (() => { const g = new THREE.SphereGeometry(.026, 6, 5); g.scale(.5, 1, .8); return g; })(),
    nose: (() => { const g = new THREE.ConeGeometry(.018, .05, 6); g.rotateX(Math.PI / 2 + .3); return g; })(),
    upper: cap(.058, .2, -.14), fore: cap(.048, .19, -.13), hand: (() => { const g = new THREE.SphereGeometry(.045, 8, 6); g.scale(.75, 1.1, .5); g.translate(0, -.29, 0); return g; })(),
    thigh: cap(.074, .3, -.2), shin: cap(.056, .32, -.2), shoe: (() => { const g = new THREE.BoxGeometry(.1, .08, .26, 1, 1, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { if (p.getZ(i) > 0 && p.getY(i) > 0) p.setY(i, p.getY(i) - .03); } g.computeVertexNormals(); g.translate(0, -.43, .05); return g; })(),
    skirt: cyl(.17, .26, .36, -.12, .8, 12),
    gun: (() => { const g = new THREE.BoxGeometry(.05, .12, .26); g.translate(0, -.32, .1); return g; })(),
    rifle: (() => { const g = new THREE.BoxGeometry(.06, .13, .78); g.translate(0, -.3, .28); return g; })(),
    blob: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  };
  // merge parts that share a material so each person is ~18 draw calls instead of ~30
  const flatUV = (g, u, v) => { g = g.index ? g.toNonIndexed() : g.clone(); const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, u, v); return g; };
  const mv = (g, x, y, z) => { g = g.clone(); g.translate(x, y, z); return g; };
  const MG = Z.mergeGeoms;
  HG.torso = MG(THREE, [HG.belly, HG.chest]);
  HG.headFull = MG(THREE, [HG.head, flatUV(mv(HG.nose, 0, -.005, .112), .25, .95), flatUV(mv(HG.ear, .106, 0, -.005), .25, .95), flatUV(mv(HG.ear, -.106, 0, -.005), .25, .95), flatUV(mv(HG.neck, 0, -.14, 0), .25, .95)]);
  HG.hairFull = MG(THREE, [HG.hair, HG.hairLong]);
  HG.capFull = MG(THREE, [HG.cap, HG.brim]);
  HG.upperFull = MG(THREE, [HG.shoulder, HG.upper]);
  HG.sleeve = MG(THREE, [(() => { const g = new THREE.SphereGeometry(.068, 8, 6); return g; })(), cyl(.064, .06, .15, -.07, 1, 10)]);
  HG.foreHand = MG(THREE, [HG.fore, HG.hand]);

  G.makeHuman = (look = {}, kind = 'ped') => {
    const female = look.female ?? (kind === 'ped' && r() < .45);
    const L = {
      skin: look.skin || Z.pick(r, SKIN), shirt: look.shirt || Z.pick(r, SHIRT), pants: look.pants || Z.pick(r, PANTS), shoes: look.shoes || Z.pick(r, SHOES),
      hair: look.hair || Z.pick(r, HAIR), hat: look.hat, jacket: look.jacket, style: look.style || Z.pick(r, SHIRT_STYLES), face: look.face ?? Math.floor(r() * 3),
      sleeves: look.sleeves ?? (look.jacket || r() < .3), jeans: look.jeans ?? r() < .55, skirt: look.skirt ?? (female && r() < .45), longHair: look.longHair ?? (female && r() < .8)
    };
    if (female && L.face === 2) L.face = 1;
    const hgt = look.height || (female ? .93 : 1) * (.95 + r() * .1), wid = look.build || (.92 + r() * .2);
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.scale.set(wid, hgt, wid);
    const shirtM = cloth(shirtTex(L.style), L.shirt), jacketM = L.jacket ? cloth(shirtTex('plain'), L.jacket === true ? '#2a2f3a' : L.jacket, .7) : null;
    const pantsM = cloth(pantsTex(L.jeans ? 'jeans' : 'chino'), L.pants), sk = skinM(L.skin);
    const mesh = (g, m, parent, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
    const meshes = [];
    const add = (...a) => { const o = mesh(...a); meshes.push(o); return o; };
    const hips = new THREE.Group(); hips.position.y = .93; body.add(hips);
    add(HG.pelvis, pantsM, hips);
    const spine = new THREE.Group(); spine.position.y = .08; hips.add(spine);
    const chest = add(HG.torso, jacketM || shirtM, spine);
    if (female) chest.scale.set(.94, 1, 1.06);
    const neckG = new THREE.Group(); neckG.position.y = .55; spine.add(neckG);
    const head = new THREE.Group(); head.position.y = .14; neckG.add(head);
    add(HG.headFull, faceM(L.skin, L.face), head);
    if (L.hat) add(HG.capFull, cloth(shirtTex('plain'), L.hat, .7), head);
    else add(L.longHair ? HG.hairFull : HG.hair, hairM(L.hair), head);
    const sleeved = !!(jacketM || L.sleeves), armM = jacketM || shirtM;
    // arms: shoulder -> elbow -> hand
    const arm = (s) => {
      const sh = new THREE.Group(); sh.position.set(s * .225, .5, 0); spine.add(sh);
      add(HG.upperFull, sleeved ? armM : sk, sh);
      if (!sleeved) add(HG.sleeve, shirtM, sh);
      const el = new THREE.Group(); el.position.y = -.29; sh.add(el);
      if (sleeved) { add(HG.fore, armM, el); add(HG.hand, sk, el); } else add(HG.foreHand, sk, el);
      return { sh, el };
    };
    const aL = arm(-1), aR = arm(1);
    const leg = (s) => {
      const hp = new THREE.Group(); hp.position.set(s * .088, -.02, 0); hips.add(hp);
      add(HG.thigh, pantsM, hp);
      const kn = new THREE.Group(); kn.position.y = -.42; hp.add(kn);
      add(HG.shin, L.skirt ? sk : pantsM, kn); add(HG.shoe, shoeM(L.shoes), kn);
      return { hp, kn };
    };
    const lL = leg(-1), lR = leg(1);
    if (L.skirt) add(HG.skirt, cloth(pantsTex('chino'), Z.pick(r, ['#e0457b', '#2d2d34', '#3d5a80', '#f6ae2d', '#7bc47f']), .8), hips);
    const gun = new THREE.Mesh(HG.gun, gunM); gun.visible = false; aR.el.add(gun);
    const rifle = new THREE.Mesh(HG.rifle, gunM); rifle.visible = false; aR.el.add(rifle);
    const blob = new THREE.Mesh(HG.blob, blobM); blob.position.y = .03; blob.renderOrder = 1; root.add(blob);
    scene.add(root);
    return { m: root, body, hips, spine, head, neckG, aL, aR, lL, lR, gun, rifle, blob, meshes, kind, female, hgt,
      x: 0, y: 0, z: 0, vy: 0, h: 0, spd: 0, vx: 0, vz: 0, hp: 100, maxHp: 100, dead: false, ph: r() * 6, state: 'walk', t: 0, aim: 0, armed: null, ground: true,
      idle: r() * 10, shadow: null, fall: 0, fallDir: r() < .5 ? 1 : -1 };
  };
  G.removeHuman = hu => { scene.remove(hu.m); hu.removed = true; };

  /* ---------- animation ---------- */
  const set = (g, x, y = 0, z = 0) => g.rotation.set(x, y, z);
  const lerpR = (g, x, y, z, k) => { g.rotation.x += (x - g.rotation.x) * k; g.rotation.y += (y - g.rotation.y) * k; g.rotation.z += (z - g.rotation.z) * k; };
  G.animHuman = (hu, dt) => {
    const m = hu.m;
    // only near people cast shadows; far people get hidden (fog hides them anyway)
    const cd = Z.dist2(hu.x, hu.z, G.cam.position.x, G.cam.position.z);
    const sh = !G.mob && cd < 35 * 35;
    if (sh !== hu.shadow) { hu.shadow = sh; for (const o of hu.meshes) o.castShadow = sh; }
    m.visible = !hu.hidden && cd < (hu.kind === 'ped' ? 95 : 140) ** 2 && !(hu === G.player && G.camMode === 'fp' && !G.player.car);
    if (!m.visible) { m.position.set(hu.x, hu.y, hu.z); return; }
    const k = Math.min(1, dt * 12);
    if (hu.dead) {
      hu.blob.visible = false;
      if (hu.fly) { // tumbling through the air after a car or blast
        const f = hu.fly; f.vy -= 20 * dt; hu.x += f.vx * dt; hu.z += f.vz * dt; hu.y += f.vy * dt; f.vx *= .99; f.vz *= .99;
        m.rotation.x += f.spin * dt; m.rotation.z += f.spin * .35 * dt;
        set(hu.aL.sh, -2.4, 0, -.6); set(hu.aR.sh, -2.4, 0, .6); set(hu.lL.hp, -.6); set(hu.lR.hp, .4); set(hu.lL.kn, .9); set(hu.lR.kn, .4);
        const gr = G.W.groundAt(hu.x, hu.z);
        if (hu.y <= gr) { hu.y = gr; if (Math.abs(f.vy) > 4) { f.vy *= -.3; f.vx *= .5; f.vz *= .5; G.fx.dust(hu.x, gr + .2, hu.z); } else { hu.fly = null; hu.fall = 1; hu.fallDir = Math.cos(m.rotation.x) > 0 ? 1 : -1; } }
        const p = { x: hu.x, z: hu.z }; if (G.W.collide(p, .3, hu.y)) { hu.x = p.x; hu.z = p.z; f.vx *= -.3; f.vz *= -.3; }
        m.position.set(hu.x, hu.y + .25, hu.z); return;
      }
      // crumple: knees give, then fall on the back or the front
      hu.fall = Math.min(1, hu.fall + dt * 2.2);
      const e = hu.fall < .35 ? 0 : (hu.fall - .35) / .65, ease = e * e * (3 - 2 * e);
      m.rotation.set(-Math.PI / 2 * ease * hu.fallDir, hu.h, 0, 'YXZ');
      m.position.set(hu.x, hu.y + .12 * ease, hu.z);
      hu.hips.position.y = .93 - .35 * Math.min(1, hu.fall * 3) * (1 - ease) ;
      lerpR(hu.lL.hp, -.9 * (1 - ease) - .1, 0, -.1, k); lerpR(hu.lR.hp, -.5 * (1 - ease), 0, .15, k);
      lerpR(hu.lL.kn, 1.6 * (1 - ease) + .2, 0, 0, k); lerpR(hu.lR.kn, 1.2 * (1 - ease) + .4, 0, 0, k);
      lerpR(hu.aL.sh, -.4 - ease * 2, 0, -.5 - ease * .6, k); lerpR(hu.aR.sh, -.2 - ease * 1.2, 0, .9, k);
      lerpR(hu.aL.el, -.6, 0, 0, k); lerpR(hu.aR.el, -.3, 0, 0, k); lerpR(hu.head, -.2 * hu.fallDir, .4, 0, k);
      return;
    }
    m.position.set(hu.x, hu.y, hu.z); m.rotation.set(0, hu.h, 0);
    hu.hips.position.y = .93; hu.fall = 0;
    const s = hu.spd, run = Z.clamp((s - 2.5) / 3.5, 0, 1), walk = Z.clamp(s / 1.4, 0, 1);
    hu.ph += dt * (s > .1 ? 3.6 + s * 1.15 : 0);
    const p = hu.ph, A = .42 * walk + .38 * run;
    // legs: thigh swings, knee bends through the swing phase
    const kneeL = Math.max(0, Math.sin(p + 1.9)) * (.55 * walk + .9 * run) + .05, kneeR = Math.max(0, Math.sin(p + 1.9 + Math.PI)) * (.55 * walk + .9 * run) + .05;
    let tl = -Math.sin(p) * A, tr = Math.sin(p) * A, kl = kneeL, kr = kneeR;
    const bob = Math.abs(Math.cos(p)) * (.025 * walk + .05 * run);
    hu.body.position.y = bob - (run * .03);
    let lean = run * .22 + walk * .03, twist = Math.sin(p) * .12 * walk;
    let sl = [Math.sin(p) * (A * 1.1), 0, -.08], sr = [-Math.sin(p) * (A * 1.1), 0, .08], el = -.25 - run * 1.2, er = -.25 - run * 1.2;
    hu.gun.visible = hu.armed === 'pistol' || hu.armed === 'smg';
    hu.rifle.visible = hu.armed === 'shotgun' || hu.armed === 'launcher' || hu.armed === 'rifle';
    let headX = 0, headY = 0;
    if (s < .1) { // idle: breathing and looking around
      hu.idle += dt; const br = Math.sin(hu.idle * 1.6) * .015;
      hu.spine.scale.set(1, 1 + br * .5, 1 + br);
      headY = Math.sin(hu.idle * .37) * .5 * Math.max(0, Math.sin(hu.idle * .13)); headX = Math.sin(hu.idle * .5) * .05;
      sl = [.05, 0, -.12]; sr = [.05, 0, .12]; el = -.15; er = -.15; tl = -.02; tr = .04; kl = .06; kr = .02; twist = 0; lean = 0;
    } else hu.spine.scale.set(1, 1, 1);
    if (hu.aim > 0 && hu.armed && hu.armed !== 'fists') {
      const ap = -(hu.aimPitch || 0);
      if (hu.rifle.visible) { sr = [-Math.PI / 2 + ap, 0, .1]; er = 0; sl = [-Math.PI / 2 + ap + .25, .5, -.1]; el = -.9; }
      else { sr = [-Math.PI / 2 + ap, 0, -.05]; er = 0; sl = [-Math.PI / 2 + ap + .15, .45, .1]; el = -.5; }
      twist = 0; headX = ap * .5;
    } else if (hu.punch > 0) { const t = Math.sin(hu.punch / .3 * Math.PI); sr = [-Math.PI / 2 * t, 0, 0]; er = -1.4 * (1 - t); sl = [-1, 0, -.2]; el = -1.8; twist = -.3 * t; }
    else if (hu.cower) { hu.hips.position.y = .58; tl = -1.5; tr = -1.4; kl = 2.2; kr = 2.3; lean = .6; sl = [-2.7, 0, .5]; sr = [-2.7, 0, -.5]; el = -1.8; er = -1.8; headX = .5; }
    else if (hu.kind === 'ped' && hu.state === 'flee' && s > 3) { sl = [-2.4 + Math.sin(p * 2) * .3, 0, -.3]; sr = [-2.2 - Math.sin(p * 2) * .3, 0, .3]; el = -.6; er = -.6; }
    if (!hu.ground) { tl = -.7; tr = .1; kl = 1.2; kr = .5; sl = [-.6, 0, -.6]; sr = [-.4, 0, .6]; }
    if (hu.chute) { sl = [-2.9, 0, -.3]; sr = [-2.9, 0, .3]; el = -.3; er = -.3; tl = -.3; tr = -.1; kl = .5; kr = .3; }
    lerpR(hu.lL.hp, tl, 0, -.03, k); lerpR(hu.lR.hp, tr, 0, .03, k); lerpR(hu.lL.kn, kl, 0, 0, k); lerpR(hu.lR.kn, kr, 0, 0, k);
    lerpR(hu.aL.sh, sl[0], sl[1], sl[2], k); lerpR(hu.aR.sh, sr[0], sr[1], sr[2], k); lerpR(hu.aL.el, el, 0, 0, k); lerpR(hu.aR.el, er, 0, 0, k);
    lerpR(hu.spine, lean, twist, 0, k); lerpR(hu.hips, 0, -twist * .5, 0, k); lerpR(hu.head, headX - lean * .6, headY - twist, 0, k * .5);
    hu.blob.visible = true; hu.blob.position.y = .03 - (hu.y - G.W.groundAt(hu.x, hu.z)); hu.blob.scale.setScalar(.9);
  };
};
})();
