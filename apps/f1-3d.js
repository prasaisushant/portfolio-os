/* apps/f1-3d.js — high-detail three.js renderer for F1 Grand Prix.
   Race physics/AI/laps live in arcade.js; this file draws the state it exposes.
   Loaded on demand; arcade.js falls back to its 2D view if WebGL/CDN fails. */
OS.F1_3D = (THREE, T, el) => {
  const mob = OS.isMobile(), dpr = Math.min(devicePixelRatio || 1, mob ? 1.0 : 1.35);
  const TH = T.theme || {}, NIGHT = !!TH.night;
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = NIGHT ? 1.25 : 1.1;
  renderer.shadowMap.enabled = !mob;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'absolute inset-0 w-full h-full block';
  el.prepend(renderer.domElement);

  const HORIZON = TH.sky ?? 0xa9cbea;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HORIZON);
  scene.fog = new THREE.Fog(HORIZON, NIGHT ? 1600 : 2200, NIGHT ? 12000 : 15500);
  const cam = new THREE.PerspectiveCamera(60, 1, 1, 30000);
  const P = T.pts, N = T.N, HW = T.W / 2, cx = T.worldW / 2, cz = T.worldH / 2;
  const nrm = i => [-Math.sin(T.head[i]), Math.cos(T.head[i])];
  const rnd = (a, b) => a + Math.random() * (b - a);
  let frame = 0;
  const glsl = v => { const h = typeof v === 'number' ? v : parseInt(String(v).replace('#', ''), 16); return `vec3(${(((h >> 16) & 255) / 255).toFixed(3)},${(((h >> 8) & 255) / 255).toFixed(3)},${((h & 255) / 255).toFixed(3)})`; };

  /* ---------- canvas textures ---------- */
  const canvasTex = (w, h, draw, rep) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  };
  const noiseTex = (base, fleck, repeat, stripes) => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    if (stripes) for (let y = 0; y < h; y += 64) { g.fillStyle = stripes; g.fillRect(0, y, w, 32); }
    for (let i = 0; i < 4200; i++) { g.fillStyle = fleck; g.globalAlpha = rnd(.05, .35); g.fillRect(Math.random() * w, Math.random() * h, rnd(1, 3), rnd(1, 3)); }
    g.globalAlpha = 1;
  }, repeat);
  const asphaltTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = TH.asphalt || '#3a3a3c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < .5 ? '#4a4a4d' : '#2e2e31'; g.globalAlpha = rnd(.08, .4); g.fillRect(Math.random() * w, Math.random() * h, rnd(.6, 2.4), rnd(.6, 2.4)); }
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(20,20,22,.18)'; g.lineWidth = 1;
    for (let y = 8; y < h; y += 22) { g.beginPath(); g.moveTo(0, y + Math.sin(y) * 2); g.lineTo(w, y - Math.sin(y) * 2); g.stroke(); }
  }, [1, 1]);
  const gravelTex = noiseTex(NIGHT ? '#7a756d' : '#cbb98d', NIGHT ? '#403d39' : '#6b5a3e', [1, 1], null);
  const grassTex = noiseTex(TH.grass || '#3f7d36', TH.grassFleck || '#204d22', [55, 55], TH.grassStripe || '#387430');

  /* ---------- sky + lighting ---------- */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(22000, 20, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; void main(){ float h=clamp(vP.y/22000.0*.5+.5,0.0,1.0); vec3 low=${glsl(TH.skyLow || (NIGHT ? '#5b6b86' : '#f9e0bf'))}; vec3 mid=${glsl(TH.skyMid || (NIGHT ? '#33445f' : '#9ec8ee'))}; vec3 top=${glsl(TH.skyTop || (NIGHT ? '#111c33' : '#2f71c4'))}; vec3 c=mix(low,mid,smoothstep(.42,.54,h)); c=mix(c,top,smoothstep(.54,.95,h)); gl_FragColor=vec4(c,1.0); }`
  }));
  scene.add(sky);
  scene.add(new THREE.HemisphereLight(NIGHT ? 0x93a9d4 : 0xe8f4ff, NIGHT ? 0x243a2a : 0x40642f, NIGHT ? .85 : 1.35));
  const sun = new THREE.DirectionalLight(TH.sun ?? 0xfff0d4, NIGHT ? .8 : 2.15);
  sun.position.set(cx + 900, 1700, cz + 450);
  if (!mob) {
    // tight shadow frustum that follows the player, so 1536px covers ~±260 units only
    sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536);
    const s = sun.shadow.camera;
    s.left = -260; s.right = 260; s.top = 260; s.bottom = -260; s.near = 60; s.far = 2200;
    sun.shadow.bias = -.0004; sun.shadow.normalBias = 2.5;
    scene.add(sun.target);
  }
  scene.add(sun);
  const fill = new THREE.DirectionalLight(NIGHT ? 0x6f8fd8 : 0x9fc8ff, NIGHT ? .7 : .45); fill.position.set(cx - 800, 600, cz - 900); scene.add(fill);
  const envTex = canvasTex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, NIGHT ? '#0a1222' : '#2f71c4'); gr.addColorStop(.46, NIGHT ? '#22304a' : '#a9cbea');
    gr.addColorStop(.5, NIGHT ? '#141b28' : '#e4dccb'); gr.addColorStop(.54, NIGHT ? '#101720' : '#6f7a5c');
    gr.addColorStop(1, NIGHT ? '#0b100d' : '#3d5c33');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // a soft sun blob so paintwork catches a highlight
    const sun = g.createRadialGradient(w * .68, h * .24, 2, w * .68, h * .24, 46);
    sun.addColorStop(0, NIGHT ? 'rgba(190,210,255,.9)' : 'rgba(255,246,214,1)'); sun.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = sun; g.fillRect(w * .68 - 46, h * .24 - 46, 92, 92);
    if (!NIGHT) for (let i = 0; i < 9; i++) { // a few cloud bands reflected in the bodywork
      const x = Math.random() * w, y = h * (.12 + Math.random() * .22), r = 18 + Math.random() * 30;
      const cg = g.createRadialGradient(x, y, 1, x, y, r); cg.addColorStop(0, 'rgba(255,255,255,.55)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = cg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer); pmrem.compileEquirectangularShader();
    const envRT = pmrem.fromEquirectangular(envTex);
    scene.environment = envRT.texture;
    if ('environmentIntensity' in scene) scene.environmentIntensity = NIGHT ? .55 : .85;
    pmrem.dispose();
  } catch (e) { console.warn('env reflections unavailable', e); }
  const glowTex = canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,248,220,1)'); gr.addColorStop(.18, 'rgba(255,226,160,.75)'); gr.addColorStop(1, 'rgba(255,210,140,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  sunSprite.scale.set(900, 900, 1); sunSprite.position.set(cx + 2600, 2100, cz - 2400);
  if (NIGHT) { sunSprite.material.color.setHex(0xbcd2ff); sunSprite.material.opacity = .5; }
  scene.add(sunSprite);

  /* ---------- clouds (day) / stars (night) ---------- */
  if (!NIGHT) {
    const cloudTex = canvasTex(256, 128, (g, w, h) => {
      for (let i = 0; i < 26; i++) {
        const x = rnd(20, w - 20), y = rnd(24, h - 24), r = rnd(14, 34);
        const cg = g.createRadialGradient(x, y, 1, x, y, r);
        cg.addColorStop(0, 'rgba(255,255,255,.62)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = cg; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    });
    for (let i = 0; i < 18; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: rnd(.45, .8), depthWrite: false, fog: false }));
      sp.scale.set(rnd(900, 2000), rnd(280, 620), 1);
      sp.position.set(cx + rnd(-9000, 9000), rnd(1500, 3200), cz + rnd(-9000, 9000));
      scene.add(sp);
    }
  } else {
    const sp = [], st = new THREE.BufferGeometry();
    for (let i = 0; i < 900; i++) { const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random()), r = 17000; sp.push(Math.cos(th) * Math.sin(ph) * r, Math.cos(ph) * r, Math.sin(th) * Math.sin(ph) * r); }
    st.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    scene.add(new THREE.Points(st, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 34, sizeAttenuation: true, fog: false, transparent: true, opacity: .9 })));
  }

  /* ---------- ground ---------- */
  const GS = Math.max(24000, Math.max(T.worldW, T.worldH) * 2.6);
  grassTex.repeat.set(GS / 220, GS / 220);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(GS, GS), new THREE.MeshLambertMaterial({ map: grassTex }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(cx, -.1, cz); ground.receiveShadow = true; scene.add(ground);

  /* ---------- ribbon builder ---------- */
  const strip = (o1, o2, y1, y2, colorAt, filter = () => true, mat, uvScale = 90) => {
    const pos = [], col = [], uv = [], c = new THREE.Color(); let dist = 0;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, a = P[i], b = P[j], na = nrm(i), nb = nrm(j);
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (filter(i)) {
        const v1 = [[a[0] + na[0] * o1, y1, a[1] + na[1] * o1], [a[0] + na[0] * o2, y2, a[1] + na[1] * o2], [b[0] + nb[0] * o1, y1, b[1] + nb[1] * o1], [b[0] + nb[0] * o2, y2, b[1] + nb[1] * o2]];
        [0, 1, 2, 2, 1, 3].forEach((k, q) => {
          pos.push(...v1[k]); c.set(colorAt(i)); col.push(c.r, c.g, c.b);
          uv.push(k === 0 || k === 2 ? 0 : 1, (q < 3 ? dist : dist + seg) / uvScale);
        });
      }
      dist += seg;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat || new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.receiveShadow = true; scene.add(m); return m;
  };
  const paintStrip = (o1, o2, y1, y2, color, filter, opts = {}) => strip(o1, o2, y1, y2, () => color, filter,
    new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .93, metalness: 0, side: THREE.DoubleSide }, opts)), opts.uv || 90);

  /* ---------- circuit ---------- */
  strip(-HW - 58, HW + 58, .13, .13, () => 0xffffff, () => true, new THREE.MeshLambertMaterial({ map: gravelTex, side: THREE.DoubleSide }), 60);
  strip(-HW - 15, HW + 15, .25, .25, () => 0xffffff, () => true, new THREE.MeshLambertMaterial({ color: 0x77736c, side: THREE.DoubleSide }), 40);
  strip(-HW, HW, .42, .42, () => 0xffffff, () => true, new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: .96, metalness: 0, side: THREE.DoubleSide }), 78);
  strip(-6, 6, .44, .44, () => 0x242426, () => true, new THREE.MeshBasicMaterial({ color: 0x222224, transparent: true, opacity: .22, depthWrite: false }), 90);
  [-1, 1].forEach(sd => paintStrip(sd * (HW - 3.5), sd * (HW - 1.2), .47, .47, 0xf2f2f2));
  const corner = i => T.curv[i] > .24 || T.curv[(i + N - 7) % N] > .24;
  [-1, 1].forEach(sd => strip(sd * (HW - 1), sd * (HW + 10), .52, .84, i => (Math.floor(i / 2) % 2 ? 0xe0112b : 0xf5f5f5), corner));
  T.drs.forEach(([a, b]) => [-1, 1].forEach(sd => strip(sd * (HW - 5), sd * (HW + 1), .56, .56, () => 0x3daee9,
    i => i / N >= a && i / N <= b, new THREE.MeshBasicMaterial({ color: 0x3daee9, transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false }))));
  /* racing line overlay (enabled from the setup screen) */
  const lineMesh = (() => {
    const pos = [], idx = [];
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, a = P[i], b = P[j], na = nrm(i), o = T.line[i] || 0;
      const vx = b[0] - a[0], vy = b[1] - a[1], L = Math.hypot(vx, vy) || 1, w = 1.7;
      const px = -vy / L * w, pz = vx / L * w;
      const lx = a[0] + na[0] * o, lz = a[1] + na[1] * o;
      pos.push(lx - px, .62, lz - pz, lx + px, .62, lz + pz);
      const k = 2 * i, k2 = 2 * j;
      idx.push(k, k + 1, k2, k2, k + 1, k2 + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x57d98b, transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false }));
    m.visible = false; m.renderOrder = 2; scene.add(m); return m;
  })();

  [-1, 1].forEach(sd => {
    strip(sd * (HW + 52), sd * (HW + 52), .4, 10, i => (Math.floor(i / 6) % 2 ? 0xf0f0f0 : 0x1e66f5));
    strip(sd * (HW + 52), sd * (HW + 48), 10, 10, () => 0xcfd3da);
    strip(sd * (HW + 53), sd * (HW + 53), 10, 23, () => 0xffffff, i => i % 2 === 0, new THREE.MeshBasicMaterial({ color: 0xcfe3ff, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false }));
  });

  /* sponsor boards along the barriers */
  {
    const ads = TH.sponsors || ['KUBI RACING', 'MOMO ☕', 'HYPRGRID', 'NEPAL 🇳🇵', 'GIT OPS', 'CLOUD NINE', 'PIT WALL FM', 'SUSHIANT'];
    const mats = ads.map(txt => new THREE.MeshBasicMaterial({ map: canvasTex(512, 64, (g, w, h) => {
      g.fillStyle = ['#1e66f5', '#e0112b', '#111111', '#e8a05c'][ads.indexOf(txt) % 4]; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff'; g.font = '800 34px Inter,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 2);
    }) }));
    const bo = new THREE.Object3D(), buckets = mats.map(() => []);
    for (let i = 0; i < N; i += 40) {
      const sd = (i / 40) % 2 ? 1 : -1, p = P[i], n = nrm(i);
      buckets[(i / 40) % mats.length].push([p[0] + n[0] * sd * (HW + 51), p[1] + n[1] * sd * (HW + 51), -T.head[i] + (sd > 0 ? 0 : Math.PI)]);
    }
    buckets.forEach((arr, k) => {
      if (!arr.length) return;
      const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(78, 6), mats[k], arr.length);
      arr.forEach(([x, z, r], j) => { bo.position.set(x, 5.5, z); bo.rotation.set(0, r, 0); bo.updateMatrix(); im.setMatrixAt(j, bo.matrix); });
      im.instanceMatrix.needsUpdate = true; scene.add(im);
    });
  }

  /* start/finish, grid, gantry */
  const lights = [];
  {
    const p = P[0], h = T.head[0];
    const line = new THREE.Mesh(new THREE.PlaneGeometry(12, T.W), new THREE.MeshBasicMaterial({ map: canvasTex(160, 16, (g, w, ht) => { for (let x = 0; x < w; x += 10) for (let y = 0; y < ht; y += 8) { g.fillStyle = ((x + y) / 8) % 2 ? '#111' : '#fff'; g.fillRect(x, y, 10, 8); } }) }));
    line.rotation.x = -Math.PI / 2; line.position.set(p[0], .62, p[1]); line.rotation.z = -h; scene.add(line);
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: .55, metalness: .4 });
    const gantry = new THREE.Group();
    [-1, 1].forEach(sd => { const post = new THREE.Mesh(new THREE.BoxGeometry(3.4, 50, 3.4), dark); post.position.set(0, 25, sd * (HW + 15)); gantry.add(post); });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.5, 9, T.W + 34), dark); beam.position.set(0, 49, 0); gantry.add(beam);
    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3.8, .7, 8, 18), dark); ring.position.set(-2.5, 49, (i - 2) * 11); ring.rotation.y = Math.PI / 2; gantry.add(ring);
      const l = new THREE.Mesh(new THREE.CircleGeometry(3.2, 20), new THREE.MeshBasicMaterial({ color: 0x3a1418 })); l.position.set(-2.9, 49, (i - 2) * 11); l.rotation.y = -Math.PI / 2; gantry.add(l); lights.push(l);
    }
    const sponsor = new THREE.Mesh(new THREE.PlaneGeometry(T.W + 26, 7), new THREE.MeshBasicMaterial({ map: canvasTex(640, 40, (g, w, ht) => { g.fillStyle = '#3daee9'; g.fillRect(0, 0, w, ht); g.fillStyle = '#111'; g.font = '800 22px Inter,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${T.name.toUpperCase()}  ·  ${T.tag.toUpperCase()}`, w / 2, ht / 2 + 1); }) }));
    sponsor.position.set(-3, 60, 0); sponsor.rotation.y = -Math.PI / 2; gantry.add(sponsor);
    gantry.position.set(p[0], 0, p[1]); gantry.rotation.y = -h; scene.add(gantry);
    /* grid boxes */
    for (let slot = 0; slot < 5; slot++) {
      const i = (N - 8 - slot * 6 + N) % N, q = P[i], hh = T.head[i], sd = slot % 2 ? 1 : -1;
      const box = new THREE.Mesh(new THREE.PlaneGeometry(30, 15), new THREE.MeshBasicMaterial({ color: 0xf2f2f2, transparent: true, opacity: .5 }));
      box.rotation.x = -Math.PI / 2; box.rotation.z = -hh;
      box.position.set(q[0] - Math.sin(hh) * sd * 26, .65, q[1] + Math.cos(hh) * sd * 26); scene.add(box);
    }
  }

  /* ---------- grandstands + crowd ---------- */
  const runs = []; {
    let s = -1; for (let i = 0; i <= N; i++) { const st = i < N && T.curv[i] < .10; if (st && s < 0) s = i; if ((!st || i === N) && s >= 0) { if (i - s > 24) runs.push([s, i]); s = -1; } }
    runs.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])); runs.length = Math.min(runs.length, 5);
  }
  const crowdCols = [0xe0112b, 0x6cb6ff, 0xe8c468, 0x57d98b, 0xffffff, 0xf5a25d, 0x3daee9, 0xf06a5a];
  const crowd = [], standGroup = new THREE.Group(); scene.add(standGroup);
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x5a5a5a, roughness: .8 }), roofMat = new THREE.MeshStandardMaterial({ color: 0xdde2ea, roughness: .5, metalness: .2 });
  runs.forEach(([s, e]) => {
    const m = Math.floor((s + e) / 2), len = Math.min(560, (e - s - 8) * T.step), p = P[m], n = nrm(m);
    const outward = Math.sign((p[0] - cx) * n[0] + (p[1] - cz) * n[1]) || 1;
    const g = new THREE.Group();
    for (let k = 0; k < 7; k++) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(len, 5 + k * 5, 10), seatMat);
      tier.position.set(0, (5 + k * 5) / 2, (HW + 66 + k * 10) * outward); tier.receiveShadow = true; g.add(tier);
      for (let q = 0; q < len / 9 && crowd.length < 620; q++) crowd.push({ g, x: -len / 2 + 4 + q * 9, y: 5 + k * 5 + 2.2, z: (HW + 66 + k * 10) * outward, ph: Math.random() * 6.28 });
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(len + 6, 1.6, 74), roofMat); roof.position.set(0, 58, (HW + 92) * outward); roof.rotation.x = .07 * outward; g.add(roof);
    for (let q = -len / 2; q <= len / 2; q += 64) { const col = new THREE.Mesh(new THREE.BoxGeometry(2.2, 58, 2.2), roofMat); col.position.set(q, 29, (HW + 120) * outward); g.add(col); }
    g.position.set(p[0], 0, p[1]); g.rotation.y = -T.head[m]; standGroup.add(g);
  });
  standGroup.updateMatrixWorld(true);
  const crowdMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 3.8, 2.6), new THREE.MeshLambertMaterial(), crowd.length);
  const M4 = new THREE.Matrix4(), col3 = new THREE.Color(), v3 = new THREE.Vector3();
  const paintCrowd = () => crowd.forEach((p, i) => {
    v3.set(p.x, p.y + Math.sin(frame * .09 + p.ph) * 1.6, p.z).applyMatrix4(p.g.matrixWorld);
    M4.makeTranslation(v3.x, v3.y, v3.z); crowdMesh.setMatrixAt(i, M4);
    crowdMesh.setColorAt(i, col3.set(crowdCols[i % crowdCols.length]));
  });
  paintCrowd(); crowdMesh.instanceMatrix.needsUpdate = true; scene.add(crowdMesh);

  /* pit complex */
  if (runs.length) {
    const [s, e] = runs[0], m = Math.floor((s + e) / 2), len = (e - s - 10) * 8, p = P[m], n = nrm(m);
    const inward = -(Math.sign((p[0] - cx) * n[0] + (p[1] - cz) * n[1]) || 1);
    const tex = canvasTex(640, 80, (g, w, h) => {
      g.fillStyle = '#e6e9ef'; g.fillRect(0, 0, w, h);
      for (let x = 8; x < w; x += 30) { g.fillStyle = '#25354d'; g.fillRect(x, 12, 20, 24); g.fillStyle = '#555'; g.fillRect(x, 44, 20, 28); }
    });
    tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(len / 240, 1);
    const pit = new THREE.Mesh(new THREE.BoxGeometry(len, 34, 34), [new THREE.MeshStandardMaterial({ color: 0xd8dbe2 }), new THREE.MeshStandardMaterial({ color: 0xd8dbe2 }), new THREE.MeshStandardMaterial({ color: 0xc8ccd4 }), new THREE.MeshStandardMaterial({ color: 0xd8dbe2 }), new THREE.MeshStandardMaterial({ map: tex }), new THREE.MeshStandardMaterial({ map: tex })]);
    pit.position.set(p[0] + n[0] * inward * (HW + 78), 17, p[1] + n[1] * inward * (HW + 78)); pit.rotation.y = -T.head[m]; pit.receiveShadow = true; scene.add(pit);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 4, 3), new THREE.MeshStandardMaterial({ color: 0xe0112b }));
    wall.position.set(p[0] + n[0] * inward * (HW + 55), 2, p[1] + n[1] * inward * (HW + 55)); wall.rotation.y = -T.head[m]; scene.add(wall);
  }

  /* ---------- scenery ---------- */
  {
    const far = (x, z) => { for (let i = 0; i < N; i += 5) if ((P[i][0] - x) ** 2 + (P[i][1] - z) ** 2 < 210 ** 2) return false; return true; };
    const spots = []; for (let k = 0; k < 3600 && spots.length < (mob ? 160 : 420); k++) { const x = rnd(-1000, T.worldW + 1000), z = rnd(-1000, T.worldH + 1000); if (far(x, z)) spots.push([x, z, rnd(.7, 1.7)]); }
    const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(15, 48, 7), new THREE.MeshLambertMaterial({ color: 0x2f5d2a, flatShading: true }), spots.length);
    const q0 = new THREE.Quaternion(), sc = new THREE.Vector3();
    spots.forEach(([x, z, s], i) => { M4.compose(v3.set(x, 24 * s, z), q0, sc.set(s, s, s)); trees.setMatrixAt(i, M4); }); scene.add(trees);
    const rock = new THREE.MeshLambertMaterial({ color: 0x7c7c7c, flatShading: true }), snow = new THREE.MeshLambertMaterial({ color: 0xf4f7fb, flatShading: true });
    const span = Math.max(T.worldW, T.worldH), NM = 22;
    const rocks = new THREE.InstancedMesh(new THREE.ConeGeometry(.9, 1, 6), rock, NM), caps = new THREE.InstancedMesh(new THREE.ConeGeometry(.29, .32, 6), snow, NM);
    const mo = new THREE.Object3D();
    for (let k = 0; k < NM; k++) {
      const a = k / NM * Math.PI * 2, r = span * rnd(.68, .92), hh = rnd(550, 1250), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      mo.position.set(x, hh / 2 - 30, z); mo.rotation.set(0, 0, 0); mo.scale.set(hh, hh, hh); mo.updateMatrix(); rocks.setMatrixAt(k, mo.matrix);
      mo.position.set(x, hh - hh * .16 - 22, z); mo.updateMatrix(); caps.setMatrixAt(k, mo.matrix);
    }
    rocks.instanceMatrix.needsUpdate = caps.instanceMatrix.needsUpdate = true; scene.add(rocks, caps);
    /* marshals' posts and corner boards */
    const boardMat = new THREE.MeshBasicMaterial({ map: canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#e8c468'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.font = '800 72px Inter'; g.textAlign = 'center'; g.fillText('»»', w / 2, 88); }), side: THREE.DoubleSide });
    const mpos = [];
    for (let i = 0; i < N; i += 22) if (T.curv[i] > .3) { const p = P[i], n = nrm(i), sd = Math.sign(T.curv[(i + 7) % N] - T.curv[(i + N - 7) % N]) || 1;
      mpos.push([p[0] + n[0] * sd * (HW + 32), p[1] + n[1] * sd * (HW + 32), -T.head[i] + (sd > 0 ? 0 : Math.PI)]); }
    if (mpos.length) {
      const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(22, 11), boardMat, mpos.length);
      mpos.forEach(([x, z, r], j) => { mo.position.set(x, 7, z); mo.rotation.set(0, r, 0); mo.scale.set(1, 1, 1); mo.updateMatrix(); im.setMatrixAt(j, mo.matrix); });
      im.instanceMatrix.needsUpdate = true; scene.add(im);
    }
  }

  /* ---------- car model ---------- */
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: .95 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x9aa0aa, roughness: .35, metalness: .7 });
  const carbon = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: .45, metalness: .35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x101010, roughness: .8 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xc8ccd4, roughness: .2, metalness: .9 });
  const brakeMat = new THREE.MeshBasicMaterial({ color: 0xff5a3c });
  const box = (g, mat, sx, sy, sz, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); b.position.set(x, y, z); b.castShadow = !mob; g.add(b); return b; };
  /* tapered body panel: +x is the front */
  const tapered = (wF, hF, wB, hB, len, mat) => {
    const xF = len / 2, xB = -len / 2;
    const v = [xF, -hF / 2, -wF / 2, xF, -hF / 2, wF / 2, xF, hF / 2, wF / 2, xF, hF / 2, -wF / 2,
      xB, -hB / 2, -wB / 2, xB, -hB / 2, wB / 2, xB, hB / 2, wB / 2, xB, hB / 2, -wB / 2];
    const idx = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 3, 2, 6, 3, 6, 7, 1, 5, 6, 1, 6, 2, 0, 3, 7, 0, 7, 4];
    for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.castShadow = !mob; return m;
  };
  const label = txt => { const t = canvasTex(256, 64, (g, w, h) => { g.fillStyle = 'rgba(17,17,17,.8)'; g.beginPath(); g.roundRect ? g.roundRect(18, 8, 220, 46, 14) : g.rect(18, 8, 220, 46); g.fill(); g.fillStyle = '#fff'; g.font = '700 26px JetBrains Mono,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 1); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(60, 15, 1); s.position.y = 32; return s; };
  const makeCar = c => {
    const g = new THREE.Group();
    const base = new THREE.Color(c.col);
    const paint = new THREE.MeshPhysicalMaterial({ color: base, roughness: .30, metalness: .55, clearcoat: 1, clearcoatRoughness: .10, envMapIntensity: 1.15 });
    const brakeGlow = new THREE.SpriteMaterial({ map: glowTex, color: 0xff6a2a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const blurMat = new THREE.MeshBasicMaterial({ color: 0x26262c, transparent: true, opacity: 0, depthWrite: false });
    const accent = new THREE.MeshStandardMaterial({ color: base.clone().lerp(new THREE.Color(0xffffff), .55), roughness: .3, metalness: .4 });
    const black = carbon;
    const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); g.add(mesh); return mesh; };
    add(tapered(21, 1.4, 27, 1.4, 52, black), -2, 2.2, 0);                    // floor (2026 longer)
    add(tapered(9, 4.2, 16, 4.8, 28, paint), 3, 5.1, 0);                       // tub
    add(tapered(3.2, 2.1, 7.8, 3.0, 24, paint), 26, 4.1, 0);                   // nose (narrower)
    [-1, 1].forEach(sd => {
      const side = add(tapered(7, 4.5, 9, 5.2, 21, paint), -2, 5.4, sd * 10.5);
      side.rotation.y = sd * .02;
      add(tapered(4, 2.2, 5, 2.6, 16, black), -3, 2.6, sd * 10.5);            // undercut
      box(g, accent, 18, .5, 2.4, -2, 8.1, sd * 10.6);                         // sidepod stripe
      box(g, black, 5.5, 1.1, 3.4, 7, 8.4, sd * 8.2);                          // mirror
    });
    add(tapered(6.5, 6.5, 11, 8.5, 17, paint), -11, 8.6, 0);                   // engine cover
    add(tapered(3.8, 4, 5.5, 5, 9, black), -7, 13.6, 0);                       // airbox
    box(g, accent, 12, .5, 5, 1, 7.6, 0);                                      // spine
    /* front wing (2026) */
    box(g, black, 6, 1.0, 34, 34, 2.4, 0);
    box(g, accent, 4.2, .7, 31, 33.2, 3.2, 0);
    box(g, black, 3.6, .5, 28, 32.2, 4.0, 0);
    [-1, 1].forEach(sd => box(g, paint, 7, 3.4, 1.2, 32.5, 3.8, sd * 17.2));
    /* rear wing + DRS flap */
    const flap = box(g, accent, 3.4, .8, 28, -24, 16.2, 0);
    box(g, black, 4.8, 1.2, 28, -22, 14.2, 0);
    box(g, black, 3.2, .7, 24, -21, 10.4, 0);                                    // beam wing
    [-1, 1].forEach(sd => box(g, paint, 5.8, 7.4, 1.2, -23.5, 13.1, sd * 14.6));
    /* diffuser */
    add(tapered(11, 2.6, 18, 4.2, 13, black), -21, 2.6, 0);
    for (let i = -2; i <= 2; i++) box(g, black, 10, 3.2, .5, -20, 2.8, i * 3.2);
    box(g, new THREE.MeshBasicMaterial({ color: 0xff2a3a }), .9, 1.8, 2.6, -22.5, 7, 0); // rain light
    const exhaust = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x6cb6ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    exhaust.scale.set(13, 7, 1); exhaust.position.set(-25, 6, 0); exhaust.visible = false; g.add(exhaust);
    /* cockpit + halo */
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 12), new THREE.MeshStandardMaterial({ color: c.player ? 0xe8c468 : 0xf2f2f2, roughness: .28 }));
    helmet.position.set(1.5, 10.2, 0); g.add(helmet);
    const visor = new THREE.Mesh(new THREE.SphereGeometry(3.05, 16, 12, -.9, 1.8, .8, 1.1), dark); visor.position.copy(helmet.position); g.add(visor);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(4.7, .65, 7, 16, Math.PI), carbon);
    halo.rotation.set(-Math.PI / 2, 0, Math.PI / 2); halo.position.set(2.5, 11.4, 0); g.add(halo);
    box(g, carbon, 4, .8, .8, -1.6, 11, 0);
    /* wheels: steering group → spin group → tyre */
    const wheels = [], fronts = [];
    const compCol = { soft: 0xe0112b, medium: 0xe8c468, hard: 0xd7dbe2 }[c.compKey] || 0xe8c468;
    [[16, 11, 4.8, 4.8, true], [16, -11, 4.8, 4.8, true], [-14, 11.5, 5.5, 7, false], [-14, -11.5, 5.5, 7, false]].forEach(([x, z, r, w, front]) => {
      const steerG = new THREE.Group(); steerG.position.set(x, r, z);
      const spinG = new THREE.Group();
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 18), tyreMat); tyre.rotation.x = Math.PI / 2; tyre.castShadow = !mob; spinG.add(tyre);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * .58, r * .58, w + .2, 12), rimMat); rim.rotation.x = Math.PI / 2; spinG.add(rim);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * .4, r * .4, w + .4, 12), brakeMat); disc.rotation.x = Math.PI / 2; disc.visible = false; spinG.add(disc);
      for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(r * .85, .5, .6), chrome); sp.rotation.z = k * Math.PI * 2 / 5; sp.position.z = (z > 0 ? w / 2 : -w / 2) + .2; spinG.add(sp); }
      const band = new THREE.Mesh(new THREE.RingGeometry(r * .60, r * .95, 18), new THREE.MeshBasicMaterial({ color: compCol, side: THREE.DoubleSide }));
      band.position.z = (z > 0 ? 1 : -1) * (w / 2 + .06); spinG.add(band);
      // wheel-motion blur disc + brake heat glow
      const blur = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, w * 1.02, 18, 1, true), blurMat);
      blur.rotation.x = Math.PI / 2; blur.visible = false; spinG.add(blur);
      const glow = new THREE.Sprite(brakeGlow.clone()); glow.scale.set(13, 13, 1); glow.position.set(0, 0, (z > 0 ? w / 2 : -w / 2) + 1.2); spinG.add(glow);
      steerG.add(spinG); g.add(steerG);
      wheels.push({ spinG, disc, blur, glow }); if (front) fronts.push(steerG);
      box(g, chrome, 7, .6, .6, x - 4, r + (front ? 2 : 3), z * .68);
    });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(58, 30), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .34, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = .72; shadow.visible = mob; g.add(shadow);
    if (!c.player) g.add(label(c.drv));
    g.userData = { wheels, fronts, helmet, visor, flap, exhaust, accel: 0, blurMat };
    g.traverse(o => { if (o.isMesh && o !== shadow) o.castShadow = !mob; });
    g.scale.setScalar(.55);
    scene.add(g); return g;
  };
  const models = new Map();

  /* ---------- effects: skids, smoke, sparks ---------- */
  const MAXSKID = 900, skids = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.4, 1.6), new THREE.MeshBasicMaterial({ color: 0x101010, transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide }), MAXSKID);
  let skidAt = 0; const dummy = new THREE.Object3D(); dummy.rotation.order = 'YXZ';
  for (let i = 0; i < MAXSKID; i++) { dummy.position.set(0, -500, 0); dummy.updateMatrix(); skids.setMatrixAt(i, dummy.matrix); }
  skids.instanceMatrix.needsUpdate = true; scene.add(skids);
  const dropSkid = (x, y, a) => {
    dummy.position.set(x, .68, y); dummy.rotation.set(-Math.PI / 2, -a, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    skids.setMatrixAt(skidAt % MAXSKID, dummy.matrix); skidAt++; skids.instanceMatrix.needsUpdate = true;
  };
  const particleTex = canvasTex(64, 64, (g, w) => { const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.45, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const parts = (n, size, color, additive) => {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos[i * 3 + 1] = -999;
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ map: particleTex, color, size, transparent: true, opacity: additive ? .8 : .45, depthWrite: false, sizeAttenuation: true, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    const pts = new THREE.Points(geo, mat); scene.add(pts);
    return { pts, pos, life: new Float32Array(n), vel: new Float32Array(n * 3), at: 0, n };
  };
  const smoke = parts(mob ? 90 : 260, 17, 0xd8d8d8, false);
  const sparks = parts(mob ? 40 : 120, 7, 0xffa64d, true);
  const emit = (sys, x, y, z, vx, vy, vz, life) => {
    const i = sys.at++ % sys.n; sys.pos[i * 3] = x; sys.pos[i * 3 + 1] = y; sys.pos[i * 3 + 2] = z;
    sys.vel[i * 3] = vx; sys.vel[i * 3 + 1] = vy; sys.vel[i * 3 + 2] = vz; sys.life[i] = life;
  };
  const updateParts = (sys, dt, gravity) => {
    for (let i = 0; i < sys.n; i++) {
      if (sys.life[i] <= 0) continue;
      sys.life[i] -= dt;
      sys.pos[i * 3] += sys.vel[i * 3] * dt; sys.pos[i * 3 + 1] += sys.vel[i * 3 + 1] * dt; sys.pos[i * 3 + 2] += sys.vel[i * 3 + 2] * dt;
      sys.vel[i * 3 + 1] += gravity * dt;
      if (sys.life[i] <= 0) sys.pos[i * 3 + 1] = -999;
    }
    sys.pts.geometry.attributes.position.needsUpdate = true;
  };

  /* ---------- cameras ---------- */
  const CAMS = [
    { n: 'chase cam', back: 66, up: 23, ahead: 50, ly: 6, damp: .13 },
    { n: 'far chase', back: 138, up: 78, ahead: 30, ly: 4, damp: .08 },
    { n: 'onboard', back: 3, up: 7, ahead: 95, ly: 5, damp: .55 },
    { n: 'TV cam', back: 0, up: 0, ahead: 0, ly: 6, damp: .07 },
    { n: 'helicopter', back: 0, up: 320, ahead: 0, ly: 0, damp: .06 }
  ];
  let camMode = 0, first = true;
  const cp = new THREE.Vector3(), lk = new THREE.Vector3(), tmp = new THREE.Vector3(), shake = new THREE.Vector3();

  let lastW = 0, lastH = 0;
  const fit = () => {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h || (w === lastW && h === lastH)) return;
    lastW = w; lastH = h;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  };

  return {
    camName: () => CAMS[camMode].n,
    cycleCam() { camMode = (camMode + 1) % CAMS.length; first = true; return CAMS[camMode].n; },
    setCam(i) { if (CAMS[i]) { camMode = i; first = true; } return CAMS[camMode].n; },
    cams: CAMS.map(c => c.n),
    render(G) {
      fit(); frame++;
      const dt = 1;
      G.cars.forEach(c => {
        let m = models.get(c); if (!m) { m = makeCar(c); models.set(c, m); }
        const u = m.userData, fx = Math.cos(c.a), fz = Math.sin(c.a);
        m.position.set(c.x, 0, c.y); m.rotation.y = -c.a;
        m.rotation.z = -(c.steer || 0) * .05 * Math.min(1, c.v / 5);
        const spd = Math.abs(c.v), glowK = c.braking && spd > 1.5 ? Math.min(1, spd / 5) : 0;
        u.wheels.forEach((w, i) => {
          w.spinG.rotation.z -= c.v * .22 * (i > 1 ? 1.1 : 1) * dt;
          w.disc.visible = !!c.braking;
          w.blur.visible = spd > 2.2;
          w.glow.material.opacity = glowK * .5;
          w.glow.scale.setScalar(11 + glowK * 7);
        });
        u.blurMat.opacity = Math.min(.55, Math.max(0, (spd - 2.2) / 8) * .55);
        u.fronts.forEach(w => w.rotation.y = (c.steer || 0) * .38);
        u.helmet.visible = !(c.player && camMode === 2);
        u.visor.visible = u.helmet.visible;
        u.flap.rotation.z = c.drs ? -.25 : 0;
        u.accel = ((c.boost || 0) > .05 && c.throttle) ? 1 : 0;
        u.exhaust.visible = u.accel > 0;
        if (u.accel) u.exhaust.material.opacity = .55 + Math.sin(frame * .8 + c.idx) * .2;
        if (c.braking || (c.slip > .28 && c.v > 2)) {
          const bx = c.x - fx * 11, by = c.y - fz * 11;
          dropSkid(bx + fz * 5.5, by - fx * 5.5, c.a); dropSkid(bx - fz * 5.5, by + fx * 5.5, c.a);
          if (c.offTrack || c.slip > .45) for (let k = 0; k < 2; k++) emit(smoke, bx + rnd(-8, 8), 2, by + rnd(-8, 8), rnd(-1, 1), rnd(1, 3), rnd(-1, 1), rnd(25, 50));
        }
        if (c.hit && performance.now() - c.hit < 180) for (let k = 0; k < 3; k++) emit(sparks, c.x + rnd(-6, 6), 3, c.y + rnd(-6, 6), rnd(-4, 4), rnd(2, 7), rnd(-4, 4), rnd(10, 22));
        const lb = m.children[m.children.length - 1];
        if (!c.player && lb.isSprite) lb.visible = Math.hypot(c.x - G.me.x, c.y - G.me.y) > 90 && camMode !== 2;
      });
      if (frame % 8 === 0) { paintCrowd(); crowdMesh.instanceMatrix.needsUpdate = true; }
      updateParts(smoke, dt, .012); updateParts(sparks, dt, -.16);
      lights.forEach((l, i) => l.material.color.setHex(G.phase === 'lights' && i < G.lights ? 0xff2030 : 0x3a1418));
      const me = G.me, C = CAMS[camMode], fx = Math.cos(me.a), fz = Math.sin(me.a), sp = me.v || 0;
      if (camMode === 3) {
        const i = (me.idx + 70) % N, p = P[i], n = nrm(i);
        tmp.set(p[0] + n[0] * (HW + 34), 46, p[1] + n[1] * (HW + 34));
      } else if (camMode === 4) {
        tmp.set(me.x + Math.cos(frame * .012) * 240, 320, me.y + Math.sin(frame * .012) * 240);
      } else tmp.set(me.x - fx * C.back, C.up, me.y - fz * C.back);
      const damp = camMode < 2 ? C.damp + Math.min(.34, sp * .022) : C.damp;
      if (first) { cp.copy(tmp); first = false; } else cp.lerp(tmp, damp);
      lk.set(me.x + fx * C.ahead, C.ly, me.y + fz * C.ahead);
      shake.set((Math.random() - .5) * sp * .06, (Math.random() - .5) * sp * .05, (Math.random() - .5) * sp * .06);
      cam.position.copy(cp); if (camMode < 2) cam.position.add(shake);
      cam.fov = 60 + Math.min(16, sp * 1.5) * (camMode === 3 || camMode === 4 ? 0 : 1);
      cam.updateProjectionMatrix(); cam.lookAt(lk);
      sky.position.copy(cam.position);
      if (!mob) { sun.position.set(me.x + 420, 820, me.y + 240); sun.target.position.set(me.x, 0, me.y); sun.target.updateMatrixWorld(); }
      lineMesh.visible = !!G.line;
      renderer.render(scene, cam);
    },
    dispose() {
      const seen = new Set();
      scene.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
        (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach(m => { if (seen.has(m)) return; seen.add(m); if (m.map && !seen.has(m.map)) { seen.add(m.map); m.map.dispose(); } m.dispose(); }); });
      renderer.dispose(); renderer.domElement.remove();
    }
  };
};
