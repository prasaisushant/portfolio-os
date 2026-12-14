/* apps/f1-3d.js — the 3D renderer for F1 Grand Prix (three.js, loaded on demand from a CDN).
   Race logic (physics, AI, laps) lives in arcade.js; this file only draws it. If WebGL or the CDN
   is unavailable, arcade.js falls back to the 2D top-down view automatically. */
OS.F1_3D = (THREE, T, el) => {
  const mob = OS.isMobile();
  const renderer = new THREE.WebGLRenderer({ antialias: !mob, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mob ? 1.5 : 2));
  renderer.domElement.className = 'absolute inset-0 w-full h-full block';
  el.prepend(renderer.domElement);
  const scene = new THREE.Scene(); const SKY = 0xa9cbea; scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 700, 3200);
  const cam = new THREE.PerspectiveCamera(62, 1, 1, 7000);
  scene.add(new THREE.HemisphereLight(0xe6f2ff, 0x4a6a32, 1.25));
  const sun = new THREE.DirectionalLight(0xfff1dc, 1.7); sun.position.set(900, 1400, 300); scene.add(sun);
  const P = T.pts, N = T.N, HW = T.W / 2, cx = T.worldW / 2, cz = T.worldH / 2;
  const nrm = i => [-Math.sin(T.head[i]), Math.cos(T.head[i])];
  const canvasTex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } t.anisotropy = 4; return t; };

  /* ground */
  const grassTex = canvasTex(256, 256, (g, w, h) => { for (let y = 0; y < h; y += 32) { g.fillStyle = (y / 32) % 2 ? '#3f7d36' : '#3a7432'; g.fillRect(0, y, w, 32); } for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${20 + Math.random() * 40},${80 + Math.random() * 60},20,.35)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, [60, 60]);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshLambertMaterial({ map: grassTex })); ground.rotation.x = -Math.PI / 2; ground.position.set(cx, 0, cz); scene.add(ground);

  /* strip builder: flat ribbons and vertical walls along the track, per-segment colours */
  const strip = (o1, o2, y1, y2, colorAt, filter = () => true, mat) => {
    const pos = [], col = [], c = new THREE.Color();
    for (let i = 0; i < N; i++) { if (!filter(i)) continue; const j = (i + 1) % N, a = P[i], b = P[j], na = nrm(i), nb = nrm(j);
      const v = [[a[0] + na[0] * o1, y1, a[1] + na[1] * o1], [a[0] + na[0] * o2, y2, a[1] + na[1] * o2], [b[0] + nb[0] * o1, y1, b[1] + nb[1] * o1], [b[0] + nb[0] * o2, y2, b[1] + nb[1] * o2]];
      [0, 1, 2, 2, 1, 3].forEach(k => pos.push(...v[k])); c.set(colorAt(i)); for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat || new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); scene.add(m); return m; };
  strip(-HW - 38, HW + 38, .15, .15, () => 0xcbb98d);                                   // gravel
  strip(-HW, HW, .4, .4, i => (i % 6 < 3 ? 0x40424d : 0x3c3e48));                       // asphalt (subtle banding = speed feel)
  [-1, 1].forEach(sd => strip(sd * (HW - 4), sd * (HW - 1.5), .5, .5, () => 0xf2f2f2)); // white lines
  const corner = i => T.curv[i] > .2 || T.curv[(i + N - 6) % N] > .2;
  [-1, 1].forEach(sd => strip(sd * HW, sd * (HW + 9), .55, .9, i => (Math.floor(i / 2) % 2 ? 0xe0112b : 0xf5f5f5), corner)); // kerbs
  [-1, 1].forEach(sd => strip(sd * (HW + 46), sd * (HW + 46), 0, 8, i => (Math.floor(i / 5) % 2 ? 0xf0f0f0 : 0x1e66f5)));  // barriers
  [-1, 1].forEach(sd => strip(sd * (HW + 47), sd * (HW + 47), 8, 22, () => 0x8e939e, i => i % 2 === 0, new THREE.MeshLambertMaterial({ color: 0x9aa0aa, transparent: true, opacity: .25, side: THREE.DoubleSide }))); // catch fence

  /* start/finish line + gantry with 5 lights */
  { const tex = canvasTex(160, 16, (g, w, h) => { for (let x = 0; x < w; x += 8) for (let y = 0; y < h; y += 8) { g.fillStyle = ((x + y) / 8) % 2 ? '#111' : '#fff'; g.fillRect(x, y, 8, 8); } });
    const line = new THREE.Mesh(new THREE.PlaneGeometry(10, T.W), new THREE.MeshLambertMaterial({ map: tex })); line.rotation.x = -Math.PI / 2; const lg = new THREE.Group(); lg.add(line); lg.position.set(P[0][0], .6, P[0][1]); lg.rotation.y = -T.head[0]; scene.add(lg); }
  const lights = [];
  { const g = new THREE.Group(), dark = new THREE.MeshLambertMaterial({ color: 0x222228 });
    [-1, 1].forEach(sd => { const post = new THREE.Mesh(new THREE.BoxGeometry(3, 46, 3), dark); post.position.set(0, 23, sd * (HW + 12)); g.add(post); });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4, 8, T.W + 28), dark); beam.position.set(0, 44, 0); g.add(beam);
    for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.CircleGeometry(3.2, 18), new THREE.MeshBasicMaterial({ color: 0x3a1418 })); l.position.set(-2.1, 44, (i - 2) * 9); l.rotation.y = -Math.PI / 2; g.add(l); lights.push(l); }
    const sponsor = new THREE.Mesh(new THREE.PlaneGeometry(T.W + 20, 6), new THREE.MeshBasicMaterial({ map: canvasTex(512, 32, (c, w, h) => { c.fillStyle = '#cba6f7'; c.fillRect(0, 0, w, h); c.fillStyle = '#11111b'; c.font = '800 17px Inter,sans-serif'; c.textAlign = 'center'; c.fillText('KATHMANDU INTERNATIONAL CIRCUIT · ☕ & MOMO', w / 2, 24); }) }));
    sponsor.position.set(-2.2, 53, 0); sponsor.rotation.y = -Math.PI / 2; g.add(sponsor);
    g.position.set(P[0][0], 0, P[0][1]); g.rotation.y = -T.head[0]; scene.add(g); }

  /* grandstands on the outside of every long straight, with an instanced crowd */
  const runs = []; { let s = -1; for (let i = 0; i <= N; i++) { const st = i < N && T.curv[i] < .06; if (st && s < 0) s = i; if ((!st || i === N) && s >= 0) { if (i - s > 34) runs.push([s, i]); s = -1; } } }
  const crowdCols = [0xf38ba8, 0x89b4fa, 0xf9e2af, 0xa6e3a1, 0xffffff, 0xfab387, 0xcba6f7, 0xe0112b];
  const seatMat = new THREE.MeshLambertMaterial({ color: 0x6c7086 }), roofMat = new THREE.MeshLambertMaterial({ color: 0xdde2ea });
  const crowd = []; const standGroup = new THREE.Group(); scene.add(standGroup);
  runs.forEach(([s, e]) => { const m = Math.floor((s + e) / 2), len = (e - s - 10) * 9, p = P[m], n = nrm(m), outward = Math.sign((p[0] - cx) * n[0] + (p[1] - cz) * n[1]) || 1;
    const g = new THREE.Group(); for (let k = 0; k < 6; k++) { const tier = new THREE.Mesh(new THREE.BoxGeometry(len, 5 + k * 5, 9), seatMat); tier.position.set(0, (5 + k * 5) / 2, (HW + 62 + k * 9) * outward); g.add(tier);
      for (let q = 0; q < len / 6; q++) crowd.push({ g, x: -len / 2 + 3 + q * 6 + Math.random() * 2, y: 5 + k * 5 + 2, z: (HW + 62 + k * 9) * outward }); }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(len, 1.5, 64), roofMat); roof.position.set(0, 52, (HW + 82) * outward); roof.rotation.x = .08 * outward; g.add(roof);
    for (let q = -len / 2; q <= len / 2; q += 60) { const col = new THREE.Mesh(new THREE.BoxGeometry(2, 52, 2), roofMat); col.position.set(q, 26, (HW + 112) * outward); g.add(col); }
    g.position.set(p[0], 0, p[1]); g.rotation.y = -T.head[m]; standGroup.add(g); });
  { const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 3.6, 2.4), new THREE.MeshLambertMaterial(), crowd.length), M = new THREE.Matrix4(), c = new THREE.Color(); standGroup.updateMatrixWorld(true);
    crowd.forEach((p, i) => { const v = new THREE.Vector3(p.x, p.y, p.z).applyMatrix4(p.g.matrixWorld); M.makeTranslation(v.x, v.y, v.z); inst.setMatrixAt(i, M); inst.setColorAt(i, c.set(crowdCols[i % crowdCols.length])); });
    inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true; scene.add(inst); }
  /* pit building along the first straight, opposite the stand */
  if (runs.length) { const [s, e] = runs[0], m = Math.floor((s + e) / 2), len = (e - s - 14) * 9, p = P[m], n = nrm(m), inward = -(Math.sign((p[0] - cx) * n[0] + (p[1] - cz) * n[1]) || 1);
    const tex = canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#e6e9ef'; g.fillRect(0, 0, w, h); for (let x = 6; x < w; x += 24) { g.fillStyle = '#2a3b55'; g.fillRect(x, 10, 16, 20); g.fillStyle = '#555'; g.fillRect(x, 38, 16, 24); } });
    tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(len / 220, 1);
    const pit = new THREE.Mesh(new THREE.BoxGeometry(len, 30, 30), [new THREE.MeshLambertMaterial({ color: 0xdfe3ea }), new THREE.MeshLambertMaterial({ color: 0xdfe3ea }), new THREE.MeshLambertMaterial({ color: 0xc8ccd4 }), new THREE.MeshLambertMaterial({ color: 0xdfe3ea }), new THREE.MeshLambertMaterial({ map: tex }), new THREE.MeshLambertMaterial({ map: tex })]);
    pit.position.set(p[0] + n[0] * inward * (HW + 70), 15, p[1] + n[1] * inward * (HW + 70)); pit.rotation.y = -T.head[m]; scene.add(pit); }

  /* scenery: trees away from the track, Himalaya-ish peaks on the horizon */
  { const far = (x, z) => { for (let i = 0; i < N; i += 4) if ((P[i][0] - x) ** 2 + (P[i][1] - z) ** 2 < 200 ** 2) return false; return true; };
    const spots = []; for (let k = 0; k < 2500 && spots.length < (mob ? 180 : 380); k++) { const x = -900 + Math.random() * (T.worldW + 1800), z = -900 + Math.random() * (T.worldH + 1800); if (far(x, z)) spots.push([x, z, .7 + Math.random() * .8]); }
    const tree = new THREE.InstancedMesh(new THREE.ConeGeometry(14, 46, 7), new THREE.MeshLambertMaterial({ color: 0x2f5d2a }), spots.length), M = new THREE.Matrix4();
    spots.forEach(([x, z, s], i) => { M.compose(new THREE.Vector3(x, 23 * s, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)); tree.setMatrixAt(i, M); }); scene.add(tree);
    const rock = new THREE.MeshLambertMaterial({ color: 0x7b8394, flatShading: true }), snow = new THREE.MeshLambertMaterial({ color: 0xf4f7fb, flatShading: true });
    for (let k = 0; k < 26; k++) { const a = k / 26 * Math.PI * 2, r = 3600 + Math.random() * 500, h = 500 + Math.random() * 700, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const mtn = new THREE.Mesh(new THREE.ConeGeometry(h * .9, h, 6), rock); mtn.position.set(x, h / 2 - 20, z); scene.add(mtn);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(h * .9 * .32, h * .32, 6), snow); cap.position.set(x, h - h * .16 - 18, z); scene.add(cap); }
    scene.fog.far = 4600; }

  /* cars */
  const tyre = new THREE.MeshLambertMaterial({ color: 0x141416 }), carbon = new THREE.MeshStandardMaterial({ color: 0x1b1b22, roughness: .6 });
  const box = (g, m, sx, sy, sz, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); g.add(b); return b; };
  const label = txt => { const t = canvasTex(256, 64, (g, w, h) => { g.fillStyle = 'rgba(17,17,27,.75)'; g.beginPath(); g.roundRect ? g.roundRect(28, 8, 200, 44, 14) : g.rect(28, 8, 200, 44); g.fill(); g.fillStyle = '#fff'; g.font = '700 26px JetBrains Mono,monospace'; g.textAlign = 'center'; g.fillText(txt, w / 2, 40); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(26, 6.5, 1); s.position.y = 24; return s; };
  const makeCar = c => {
    const g = new THREE.Group(), paint = new THREE.MeshStandardMaterial({ color: c.col, metalness: .35, roughness: .35 });
    box(g, paint, 24, 5, 8, 0, 5, 0);            // monocoque
    box(g, paint, 16, 3, 4.5, 18, 4, 0);          // nose
    box(g, carbon, 5, 1, 26, 27, 1.6, 0);         // front wing
    [-1, 1].forEach(s => box(g, paint, 6, 3.5, 1, 27, 2.6, s * 13));
    box(g, paint, 14, 4.5, 17, -3, 4.6, 0);       // sidepods
    box(g, paint, 15, 7, 5.5, -8, 8.5, 0);        // engine cover / airbox
    box(g, carbon, 5, 1.2, 21, -18, 13.5, 0);     // rear wing
    [-1, 1].forEach(s => box(g, carbon, 8, 10, 1, -18, 9, s * 10.5));
    box(g, carbon, 3, 6, 2, -17, 9, 0);
    box(g, new THREE.MeshBasicMaterial({ color: 0xff2a3a }), .8, 1.6, 2.4, -20.6, 7, 0);   // rain light
    box(g, carbon, 6, 2, 14, -15, 2, 0);          // diffuser
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(2.7, 12, 10), new THREE.MeshStandardMaterial({ color: c.player ? 0xf9e2af : 0xffffff, roughness: .3 })); helmet.position.set(1, 9.5, 0); g.add(helmet); g.userData.helmet = helmet;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(4.3, .6, 6, 14, Math.PI), carbon); halo.rotation.set(-Math.PI / 2, 0, Math.PI / 2); halo.position.set(2, 10.5, 0); g.add(halo);
    const wheels = []; [[15, 11, 4.6, 4.5], [15, -11, 4.6, 4.5], [-13, 11.5, 5.2, 6.5], [-13, -11.5, 5.2, 6.5]].forEach(([x, z, r, w]) => { const wh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16), tyre); wh.rotation.x = Math.PI / 2; wh.position.set(x, r, z); g.add(wh); wheels.push(wh); });
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(52, 28), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .32, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .8; g.add(sh);
    if (!c.player) g.add(label(c.drv));
    g.userData.wheels = wheels; scene.add(g); return g; };
  const models = new Map();

  /* cameras: chase, onboard, TV */
  const CAMS = [{ n: 'chase cam', back: 74, up: 26, ahead: 46, ly: 6 }, { n: 'T-cam onboard', back: 4, up: 19, ahead: 70, ly: 6 }, { n: 'TV cam', back: 210, up: 120, ahead: 0, ly: 0 }];
  let camMode = 0; const cp = new THREE.Vector3(), lk = new THREE.Vector3(), tmp = new THREE.Vector3(); let first = true;
  const fit = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; const s = renderer.getSize(new THREE.Vector2()); if (s.x !== w || s.y !== h) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } };
  return {
    camName: () => CAMS[camMode].n,
    cycleCam() { camMode = (camMode + 1) % CAMS.length; first = true; return CAMS[camMode].n; },
    render(G) {
      fit();
      G.cars.forEach(c => { let m = models.get(c); if (!m) { m = makeCar(c); models.set(c, m); } m.position.set(c.x, 0, c.y); m.rotation.y = -c.a; m.userData.wheels.forEach(w => w.rotation.y += c.v * .12); m.userData.helmet.visible = !(c.player && camMode === 1); const lb = m.children[m.children.length - 1]; if (!c.player && lb.isSprite) lb.visible = Math.hypot(c.x - G.me.x, c.y - G.me.y) > 70; });
      lights.forEach((l, i) => l.material.color.setHex(G.phase === 'lights' && i < G.lights ? 0xff2030 : 0x3a1418));
      const me = G.me, C = CAMS[camMode], fx = Math.cos(me.a), fz = Math.sin(me.a);
      tmp.set(me.x - fx * C.back, C.up, me.y - fz * C.back); if (first) { cp.copy(tmp); first = false; } else cp.lerp(tmp, camMode === 1 ? .6 : .14);
      lk.set(me.x + fx * C.ahead, C.ly, me.y + fz * C.ahead);
      cam.position.copy(cp); cam.fov = 62 + Math.min(14, me.v * 1.2) * (camMode === 2 ? 0 : 1); cam.updateProjectionMatrix(); cam.lookAt(lk);
      renderer.render(scene, cam);
    },
    dispose() { renderer.dispose(); scene.traverse(o => { o.geometry && o.geometry.dispose(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => { x.map && x.map.dispose(); x.dispose(); }); }); renderer.domElement.remove(); }
  };
};
