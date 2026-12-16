/* apps/f1-3d.js — high-detail three.js renderer for F1 Grand Prix.
   Race physics/AI/laps live in arcade.js; this file draws the state it exposes.
   Loaded on demand; arcade.js falls back to its 2D view if WebGL/CDN fails. */
OS.F1_3D = (THREE, T, el) => {
  const mob = OS.isMobile(), dpr = Math.min(devicePixelRatio || 1, mob ? 1.0 : 1.35);
  const TH = T.theme || {}, NIGHT = !!TH.night;
  const renderer = new THREE.WebGLRenderer({ antialias: !mob, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = NIGHT ? 1.3 : 1.05;
  renderer.shadowMap.enabled = !mob;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'absolute inset-0 w-full h-full block';
  el.prepend(renderer.domElement);
  // soft lens vignette between the 3D view and the HUD (pure CSS, costs nothing per frame)
  const vignette = document.createElement('div');
  vignette.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 55%,rgba(0,0,0,0) 58%,rgba(0,0,0,.34) 100%)';
  renderer.domElement.after(vignette);

  const HORIZON = TH.sky ?? 0xa9cbea;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HORIZON);
  // fog fades to the sky's horizon colour so distant hills melt into the sky instead of a flat blue wall
  scene.fog = new THREE.Fog(new THREE.Color(TH.skyLow || (NIGHT ? '#5b6b86' : '#f9e0bf')).lerp(new THREE.Color(HORIZON), .45), NIGHT ? 1400 : 2600, NIGHT ? 11000 : 16000);
  const cam = new THREE.PerspectiveCamera(60, 1, 1.5, 30000);
  const P = T.pts, N = T.N, HW = T.W / 2, cx = T.worldW / 2, cz = T.worldH / 2;
  const nrm = i => [-Math.sin(T.head[i]), Math.cos(T.head[i])];
  const _turn = i => { let d = T.head[(i + 8) % N] - T.head[(i - 8 + N) % N]; return Math.atan2(Math.sin(d), Math.cos(d)); }; // + = left turn
  const rnd = (a, b) => a + Math.random() * (b - a);
  let frame = 0, clock = 0; // clock advances in 60 Hz frame units, so animations keep the same speed at any frame rate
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
    uniforms: { sunDir: { value: new THREE.Vector3(.55, .32, -.5).normalize() } },
    fragmentShader: `uniform vec3 sunDir; varying vec3 vP; void main(){ vec3 d=normalize(vP); float h=clamp(vP.y/22000.0*.5+.5,0.0,1.0); vec3 low=${glsl(TH.skyLow || (NIGHT ? '#5b6b86' : '#f9e0bf'))}; vec3 mid=${glsl(TH.skyMid || (NIGHT ? '#33445f' : '#9ec8ee'))}; vec3 top=${glsl(TH.skyTop || (NIGHT ? '#111c33' : '#2f71c4'))}; vec3 c=mix(low,mid,smoothstep(.42,.56,h)); c=mix(c,top,smoothstep(.56,.95,h)); float s=max(dot(d,sunDir),0.0); c+=${NIGHT ? 'vec3(.55,.62,.8)*pow(s,900.0)+vec3(.10,.12,.18)*pow(s,8.0)' : 'vec3(1.0,.93,.78)*pow(s,700.0)*1.4+vec3(.35,.25,.12)*pow(s,10.0)'}; c=mix(c,low,exp(-abs(d.y)*14.0)*.55); gl_FragColor=vec4(c,1.0); }`
  }));
  scene.add(sky);
  scene.add(new THREE.HemisphereLight(NIGHT ? 0x9fb4dc : 0xe8f4ff, NIGHT ? 0x2a3a30 : 0x40642f, NIGHT ? 1.25 : 1.35));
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
  // kept well below the gravel so high cameras do not z-fight between grass and run-off
  ground.rotation.x = -Math.PI / 2; ground.position.set(cx, -.8, cz); ground.receiveShadow = true; scene.add(ground);

  /* ---------- ribbon builder ---------- */
  /* per-point barrier offsets from the sim ([right, left]); anything wider is pulled in to match,
     so ribbons can't fold over on the inside of hairpins or poke into a neighbouring part of the track */
  const WALL = T.wall || P.map(() => [HW + 50, HW + 50]);
  const lim = (i, o) => o > 0 ? Math.min(o, WALL[i][1] + 6) : Math.max(o, -(WALL[i][0] + 6));
  const off = (o, i) => lim(i, typeof o === 'function' ? o(i) : o);
  const strip = (o1, o2, y1, y2, colorAt, filter = () => true, mat, uvScale = 90) => {
    const pos = [], col = [], uv = [], c = new THREE.Color(); let dist = 0;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, a = P[i], b = P[j], na = nrm(i), nb = nrm(j);
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (filter(i)) {
        const a1 = off(o1, i), a2 = off(o2, i), b1 = off(o1, j), b2 = off(o2, j);
        const v1 = [[a[0] + na[0] * a1, y1, a[1] + na[1] * a1], [a[0] + na[0] * a2, y2, a[1] + na[1] * a2], [b[0] + nb[0] * b1, y1, b[1] + nb[1] * b1], [b[0] + nb[0] * b2, y2, b[1] + nb[1] * b2]];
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
  strip(i => -(WALL[i][0] + 5), i => WALL[i][1] + 5, .13, .13, () => 0xffffff, () => true, new THREE.MeshLambertMaterial({ map: gravelTex, side: THREE.DoubleSide }), 60);
  strip(-HW - 15, HW + 15, .25, .25, () => 0xffffff, () => true, new THREE.MeshLambertMaterial({ color: 0x77736c, side: THREE.DoubleSide }), 40);
  strip(-HW, HW, .42, .42, () => 0xffffff, () => true, new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: .96, metalness: 0, side: THREE.DoubleSide }), 78);
  strip(-6, 6, .44, .44, () => 0x242426, () => true, new THREE.MeshBasicMaterial({ color: 0x222224, transparent: true, opacity: .22, depthWrite: false }), 90);
  /* rubbered-in racing line: a soft dark band that follows the ideal line */
  {
    const rub = canvasTex(64, 8, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    strip(i => (T.line[i] || 0) - 17, i => (T.line[i] || 0) + 17, .435, .435, () => 0xffffff, () => true,
      new THREE.MeshBasicMaterial({ map: rub, color: 0x000000, transparent: true, opacity: .2, depthWrite: false }), 1e6);
  }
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
      const vx = b[0] - a[0], vy = b[1] - a[1], L = Math.hypot(vx, vy) || 1, w = 1.05;
      const px = -vy / L * w, pz = vx / L * w;
      const lx = a[0] + na[0] * o, lz = a[1] + na[1] * o;
      pos.push(lx - px, .62, lz - pz, lx + px, .62, lz + pz);
      const k = 2 * i, k2 = 2 * j;
      idx.push(k, k + 1, k2, k2, k + 1, k2 + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x57d98b, transparent: true, opacity: .30, side: THREE.DoubleSide, depthWrite: false }));
    m.visible = false; m.renderOrder = 2; scene.add(m); return m;
  })();

  [-1, 1].forEach(sd => {
    const w = sd > 0 ? 1 : 0, at = d => i => sd * (WALL[i][w] + d);
    strip(at(5), at(5), .4, 10, i => (Math.floor(i / 6) % 2 ? 0xf0f0f0 : 0x1e66f5));
    strip(at(5), at(1), 10, 10, () => 0xcfd3da);
    strip(at(6), at(6), 10, 23, () => 0xffffff, i => i % 2 === 0 && WALL[i][w] > HW + 40, new THREE.MeshBasicMaterial({ color: 0xcfe3ff, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false }));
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
      const sd = (i / 40) % 2 ? 1 : -1, p = P[i], n = nrm(i), wl = WALL[i][sd > 0 ? 1 : 0];
      if (wl < HW + 46) continue; // shared/pulled-in barrier: no room for a board
      buckets[(i / 40) % mats.length].push([p[0] + n[0] * sd * (wl + 4), p[1] + n[1] * sd * (wl + 4), -T.head[i] + (sd > 0 ? 0 : Math.PI)]);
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
      box.position.set(q[0] - Math.sin(hh) * sd * 13, .65, q[1] + Math.cos(hh) * sd * 13); scene.add(box);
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
    let outward = Math.sign((p[0] - cx) * n[0] + (p[1] - cz) * n[1]) || 1;
    const clear = sd => { for (let i = s; i < e; i++) if (WALL[i][sd > 0 ? 1 : 0] < HW + 48) return false; return true; };
    if (!clear(outward)) { if (clear(-outward)) outward = -outward; else return; }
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
    v3.set(p.x, p.y + Math.sin(clock * .09 + p.ph) * 1.6, p.z).applyMatrix4(p.g.matrixWorld);
    M4.makeTranslation(v3.x, v3.y, v3.z); crowdMesh.setMatrixAt(i, M4);
  });
  crowd.forEach((_, i) => crowdMesh.setColorAt(i, col3.set(crowdCols[i % crowdCols.length])));
  paintCrowd(); crowdMesh.instanceMatrix.needsUpdate = true; scene.add(crowdMesh);

  /* pit complex */
  if (runs.length) {
    const [s, e] = runs[0], m = Math.floor((s + e) / 2), len = (e - s - 10) * 8, p = P[m], n = nrm(m);
    let inward = -(Math.sign((p[0] - cx) * n[0] + (p[1] - cz) * n[1]) || 1);
    const pitClear = sd => { for (let i = Math.max(0, m - Math.ceil(len / 2 / T.step)); i < Math.min(N, m + Math.ceil(len / 2 / T.step)); i++) if (WALL[i][sd > 0 ? 1 : 0] < HW + 48) return false; return true; };
    if (!pitClear(inward)) inward = -inward;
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
    /* trees: conifers and round broadleaf trees with a trunk, tinted per instance (3 draw calls total) */
    const q0 = new THREE.Quaternion(), sc = new THREE.Vector3(), tc = new THREE.Color();
    const leafMat = new THREE.MeshLambertMaterial({ flatShading: true });
    const pine = spots.filter((_, i) => i % 3), round = spots.filter((_, i) => !(i % 3));
    const pines = new THREE.InstancedMesh(new THREE.ConeGeometry(15, 52, 7).translate(0, 30, 0), leafMat, pine.length);
    const balls = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(17, 0).translate(0, 30, 0), leafMat, round.length);
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.8, 2.6, 14, 5).translate(0, 7, 0), new THREE.MeshLambertMaterial({ color: 0x4a3524 }), spots.length);
    const leafCols = NIGHT ? [0x1d3a26, 0x24442c, 0x1a3322] : [0x2f5d2a, 0x3b6e2f, 0x2a5226, 0x4c7a35, 0x355f2c];
    [[pines, pine], [balls, round]].forEach(([im, list]) => list.forEach(([x, z, s2], i) => {
      M4.compose(v3.set(x, 0, z), q0.setFromAxisAngle(sc.set(0, 1, 0), x * 7.13), sc.set(s2, s2 * rnd(.85, 1.25), s2)); im.setMatrixAt(i, M4);
      im.setColorAt(i, tc.setHex(leafCols[Math.floor(Math.abs(x * 13 + z * 7)) % leafCols.length]).multiplyScalar(rnd(.85, 1.12)));
    }));
    spots.forEach(([x, z, s2], i) => { M4.compose(v3.set(x, 0, z), q0.identity(), sc.set(s2, s2, s2)); trunks.setMatrixAt(i, M4); });
    if (!mob) { pines.castShadow = balls.castShadow = true; }
    scene.add(pines, balls, trunks);
    /* distant mountain ridge: one low-poly ring, rock to snow by height, fades into the fog */
    {
      const span = Math.max(T.worldW, T.worldH), SEG = 160, R0 = span * .95 + 3000, pos = [], col = [], idx = [];
      const rockC = new THREE.Color(NIGHT ? 0x2c3442 : 0x6f7480), grassC = new THREE.Color(NIGHT ? 0x1b2a22 : 0x4d6b3c), snowC = new THREE.Color(NIGHT ? 0x9aa8c2 : 0xf4f7fb), c = new THREE.Color();
      const hAt = a => { let h = 0; [[3, 900], [7, 520], [13, 300], [29, 150], [53, 70]].forEach(([f, amp], k) => { h += Math.max(0, Math.sin(a * f + k * 1.7)) * amp + Math.sin(a * f * 1.9 + k) * amp * .25; }); return 260 + h; };
      for (let i = 0; i <= SEG; i++) {
        const a = i / SEG * Math.PI * 2, h = hAt(a), rr = R0 + Math.sin(a * 5) * 900, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
        const xb = cx + Math.cos(a) * (rr - 2600), zb = cz + Math.sin(a) * (rr - 2600);
        pos.push(xb, -20, zb, x, h, z);
        col.push(grassC.r, grassC.g, grassC.b); c.copy(h > 1250 ? snowC : h > 700 ? rockC : rockC.clone().lerp(grassC, .5)); col.push(c.r, c.g, c.b);
        if (i < SEG) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      // sits past the fog range, so it is pre-blended toward the horizon colour instead of fogged out
      const haze = scene.fog.color; for (let k = 0; k < col.length; k += 3) { col[k] += (haze.r - col[k]) * .32; col[k + 1] += (haze.g - col[k + 1]) * .32; col[k + 2] += (haze.b - col[k + 2]) * .32; }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      scene.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, fog: false })));
    }
    /* tyre walls on the outside of the corners, in front of the barrier (one textured ribbon per side) */
    {
      const tyreTex = canvasTex(64, 64, (g, w, h) => {
        g.fillStyle = '#121214'; g.fillRect(0, 0, w, h);
        for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { const x = k * 16 + (r % 2) * 8 + 8, y = r * 21 + 11; g.fillStyle = '#26272b'; g.beginPath(); g.ellipse(x, y, 7.5, 9, 0, 0, 7); g.fill(); g.fillStyle = '#0b0b0c'; g.beginPath(); g.ellipse(x, y, 3, 4, 0, 0, 7); g.fill(); }
        g.fillStyle = 'rgba(230,230,230,.85)'; g.fillRect(0, 28, w, 6); // white belt strap
      });
      tyreTex.wrapS = tyreTex.wrapT = THREE.RepeatWrapping;
      [-1, 1].forEach(sd => {
        const w = sd > 0 ? 1 : 0;
        strip(i => sd * (WALL[i][w] + 1.5), i => sd * (WALL[i][w] + 1.5), .3, 5.8, () => 0xffffff,
          i => T.curv[i] > .3 && Math.sign(_turn(i)) === -sd && WALL[i][w] > HW + 40,
          new THREE.MeshLambertMaterial({ map: tyreTex, side: THREE.DoubleSide }), 6);
      });
    }
    /* floodlights for night races: poles + glowing heads (no real lights, so it stays cheap) */
    if (NIGHT) {
      const lp = [];
      for (let i = 0; i < N; i += 30) { const sd = (i / 30) % 2 ? 1 : -1, wl = WALL[i][sd > 0 ? 1 : 0]; if (wl < HW + 40) continue; const p = P[i], n = nrm(i); lp.push([p[0] + n[0] * sd * (wl + 14), p[1] + n[1] * sd * (wl + 14)]); }
      const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(.9, 1.3, 70, 6).translate(0, 35, 0), new THREE.MeshLambertMaterial({ color: 0x3a3f48 }), lp.length);
      const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(9, 3, 9), new THREE.MeshBasicMaterial({ color: 0xfff4d6 }), lp.length);
      const glowM = new THREE.SpriteMaterial({ map: glowTex, color: 0xfff0c8, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending });
      lp.forEach(([x, z], j) => { M4.makeTranslation(x, 0, z); poles.setMatrixAt(j, M4); M4.makeTranslation(x, 71, z); heads.setMatrixAt(j, M4); const g = new THREE.Sprite(glowM); g.scale.set(70, 70, 1); g.position.set(x, 71, z); scene.add(g); });
      scene.add(poles, heads);
    }
    const mo = new THREE.Object3D();
    /* marshals' posts and corner boards */
    const boardMat = new THREE.MeshBasicMaterial({ map: canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#e8c468'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.font = '800 72px Inter'; g.textAlign = 'center'; g.fillText('»»', w / 2, 88); }), side: THREE.DoubleSide });
    const mpos = [];
    for (let i = 0; i < N; i += 22) if (T.curv[i] > .3) { const p = P[i], n = nrm(i), sd = Math.sign(T.curv[(i + 7) % N] - T.curv[(i + N - 7) % N]) || 1;
      if (WALL[i][sd > 0 ? 1 : 0] < HW + 40) continue;
      mpos.push([p[0] + n[0] * sd * (HW + 32), p[1] + n[1] * sd * (HW + 32), -T.head[i] + (sd > 0 ? 0 : Math.PI)]); }
    if (mpos.length) {
      const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(22, 11), boardMat, mpos.length);
      mpos.forEach(([x, z, r], j) => { mo.position.set(x, 7, z); mo.rotation.set(0, r, 0); mo.scale.set(1, 1, 1); mo.updateMatrix(); im.setMatrixAt(j, mo.matrix); });
      im.instanceMatrix.needsUpdate = true; scene.add(im);
    }
  }

  /* ---------- static mesh merge ----------
     Each car was ~130 separate meshes (every box, wing and wishbone its own draw call, twice with
     shadows), so five cars cost ~650 draw calls a frame. Children of one parent that never move on
     their own are baked into one mesh per material; what animates (wheels, DRS flap, helmet) is left out. */
  const mergeStatic = (parent, skip = new Set()) => {
    const byMat = new Map();
    parent.children.slice().forEach(o => {
      if (!o.isMesh || o.isInstancedMesh || skip.has(o) || Array.isArray(o.material)) return;
      o.updateMatrix();
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(o.matrix);
      if (!byMat.has(o.material)) byMat.set(o.material, []);
      byMat.get(o.material).push([o, g]);
    });
    byMat.forEach((list, mat) => {
      if (list.length < 2) { list[0][1].dispose(); return; }
      const names = ['position', 'normal', 'uv'].filter(n => list.every(([, g]) => g.attributes[n]));
      const total = list.reduce((a, [, g]) => a + g.attributes.position.count, 0), geo = new THREE.BufferGeometry();
      names.forEach(n => {
        const size = list[0][1].attributes[n].itemSize, arr = new Float32Array(total * size); let at = 0;
        list.forEach(([, g]) => { arr.set(g.attributes[n].array, at); at += g.attributes[n].count * size; });
        geo.setAttribute(n, new THREE.BufferAttribute(arr, size));
      });
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = list.some(([o]) => o.castShadow); m.receiveShadow = list.some(([o]) => o.receiveShadow);
      list.forEach(([o, g]) => { parent.remove(o); o.geometry.dispose(); g.dispose(); });
      parent.add(m);
    });
  };

  /* ---------- car model ---------- */
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: .95 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: .38, metalness: .65 });
  const carbon = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: .45, metalness: .35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x101010, roughness: .8 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0x8a9098, roughness: .25, metalness: .85 });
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
  /* ---- car body: lofted superellipse sections (smooth nose, sidepods, engine cover) ---- */
  const loft = (st, mat, zOff = 0) => {
    const SEG = 18, n = 2.2, pos = [], idx = [];
    st.forEach(s => {
      for (let k = 0; k < SEG; k++) {
        const t = k / SEG * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
        const z = Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * s.w;
        const y = Math.sign(sn) * Math.pow(Math.abs(sn), 2 / n) * s.h * .5;
        pos.push(s.x, s.y + y, z + zOff);
      }
    });
    for (let i = 0; i < st.length - 1; i++) for (let k = 0; k < SEG; k++) {
      const a = i * SEG + k, b = i * SEG + (k + 1) % SEG, c = (i + 1) * SEG + k, d = (i + 1) * SEG + (k + 1) % SEG;
      idx.push(a, b, c, b, d, c);
    }
    const capA = pos.length / 3; pos.push(st[0].x, st[0].y, zOff);
    for (let k = 0; k < SEG; k++) idx.push(capA, (k + 1) % SEG, k);
    const capB = pos.length / 3, base = (st.length - 1) * SEG; pos.push(st[st.length - 1].x, st[st.length - 1].y, zOff);
    for (let k = 0; k < SEG; k++) idx.push(capB, base + k, base + (k + 1) % SEG);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.castShadow = !mob; return m;
  };
  /* wheel face texture: ten tapered spokes, rim lip and a centre nut */
  const rimTex = canvasTex(256, 256, (g, w) => {
    const c = w / 2, R = w * .48;
    g.clearRect(0, 0, w, w);
    g.fillStyle = '#0d0e10'; g.beginPath(); g.arc(c, c, R, 0, 7); g.fill();
    g.strokeStyle = '#33373d'; g.lineWidth = w * .035; g.beginPath(); g.arc(c, c, R * .93, 0, 7); g.stroke();
    for (let k = 0; k < 10; k++) {
      const a = k * Math.PI / 5, a2 = a + Math.PI / 5 * .42;
      g.fillStyle = '#23262b';
      g.beginPath(); g.moveTo(c + Math.cos(a) * R * .26, c + Math.sin(a) * R * .26);
      g.lineTo(c + Math.cos(a2) * R * .90, c + Math.sin(a2) * R * .90);
      g.lineTo(c + Math.cos(a2 + .07) * R * .90, c + Math.sin(a2 + .07) * R * .90);
      g.lineTo(c + Math.cos(a + .12) * R * .26, c + Math.sin(a + .12) * R * .26);
      g.closePath(); g.fill();
    }
    g.fillStyle = '#2c3036'; g.beginPath(); g.arc(c, c, R * .24, 0, 7); g.fill();
    g.fillStyle = '#c8a23c'; g.beginPath(); g.arc(c, c, R * .12, 0, 7); g.fill();
    g.fillStyle = '#4a3a12'; g.beginPath(); g.arc(c, c, R * .045, 0, 7); g.fill();
  });
  const rimFaceMat = new THREE.MeshStandardMaterial({ map: rimTex, transparent: true, roughness: .55, metalness: .45 });

  const makeCar = c => {
    const g = new THREE.Group();
    const base = new THREE.Color(c.col);
    const paint = new THREE.MeshPhysicalMaterial({ color: base, roughness: .30, metalness: .30, clearcoat: 1, clearcoatRoughness: .12, envMapIntensity: .9 });
    const accent = new THREE.MeshPhysicalMaterial({ color: base.clone().lerp(new THREE.Color(0xffffff), .6), roughness: .28, metalness: .25, clearcoat: .9, envMapIntensity: .8 });
    const brakeGlow = new THREE.SpriteMaterial({ map: glowTex, color: 0xff6a2a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const blurMat = new THREE.MeshBasicMaterial({ color: 0x26262c, transparent: true, opacity: 0, depthWrite: false });
    const black = carbon;
    const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); g.add(mesh); return mesh; };
    const compCol = { soft: 0xd0182c, medium: 0xd8b74a, hard: 0xbfc4cc }[c.compKey] || 0xd8b74a;
    const bandMat = new THREE.MeshBasicMaterial({ color: compCol, side: THREE.DoubleSide }); // one per car so both sidewall rings merge

    /* --- floor: wide ground-effect underbody with plank and fences --- */
    add(tapered(8.2, .26, 10.7, .26, 21.6, black), -1.4, .56, 0);
    add(tapered(4.8, .38, 8.2, .38, 2.6, black), -13.4, .58, 0);
    for (let i = -2; i <= 2; i++) box(g, black, 1.0, .44, .14, -14.2, .78, i * 1.35);
    [-1, 1].forEach(sd => {
      box(g, black, 15.0, .16, .5, -1.4, .74, sd * 5.15);                    // floor edge wing
      box(g, black, 4.6, .55, .13, 5.2, .82, sd * 4.15);                     // bargeboard
      box(g, black, 3.2, .40, .12, 7.6, .80, sd * 4.75);
      box(g, black, 2.4, .30, .10, 8.4, 1.02, sd * 4.55);
      for (let k = 0; k < 3; k++) box(g, black, 1.7, .10, .40, -3.0 - k * 1.8, 1.02, sd * 4.35);
    });

    /* --- monocoque: nose cone → cockpit → engine cover, one smooth loft --- */
    add(loft([
      { x: 16.3, w: .56, h: .32, y: 1.36 },
      { x: 15.2, w: .68, h: .44, y: 1.40 },
      { x: 13.6, w: .82, h: .60, y: 1.50 },
      { x: 11.6, w: 1.00, h: .86, y: 1.63 },
      { x: 9.4, w: 1.24, h: 1.10, y: 1.82 },
      { x: 7.0, w: 1.50, h: 1.38, y: 2.07 },
      { x: 4.6, w: 1.85, h: 1.74, y: 2.33 },
      { x: 2.4, w: 2.14, h: 2.10, y: 2.67 },
      { x: 0.4, w: 2.34, h: 2.30, y: 2.91 },
      { x: -1.6, w: 2.42, h: 2.45, y: 3.28 },
      { x: -4.0, w: 2.36, h: 2.55, y: 3.68 },
      { x: -6.5, w: 2.10, h: 2.50, y: 3.85 },
      { x: -9.0, w: 1.70, h: 2.20, y: 3.80 },
      { x: -11.4, w: 1.18, h: 1.70, y: 3.45 },
      { x: -13.2, w: .66, h: 1.00, y: 3.10 },
      { x: -14.2, w: .22, h: .36, y: 2.98 }
    ], paint), 0, 0, 0);

    /* --- sidepods: rounded, undercut, tapering hard to the rear --- */
    [-1, 1].forEach(sd => {
      add(loft([
        { x: 3.9, w: .46, h: .70, y: 2.62 },
        { x: 3.1, w: 1.02, h: 1.62, y: 2.66 },
        { x: 1.2, w: 1.28, h: 1.94, y: 2.72 },
        { x: -1.4, w: 1.32, h: 1.86, y: 2.74 },
        { x: -3.8, w: 1.14, h: 1.40, y: 2.68 },
        { x: -5.9, w: .82, h: .92, y: 2.60 },
        { x: -6.8, w: .68, h: .74, y: 2.56 }
      ], paint, sd * 3.34), 0, 0, 0); // position was missing (NaN), so the sidepods never rendered
      add(loft([
        { x: 3.3, w: .34, h: .07, y: 3.46 },
        { x: 1.2, w: .52, h: .07, y: 3.68 },
        { x: -1.4, w: .52, h: .07, y: 3.66 },
        { x: -3.6, w: .38, h: .07, y: 3.38 }
      ], accent, sd * 3.34), 0, 0, 0);
      box(g, dark, .20, 1.12, .92, 3.98, 2.78, sd * 3.34);                    // inlet mouth
      box(g, accent, 7.6, .06, .24, -.6, 3.66, sd * 3.34);                    // top highlight strip
      box(g, black, 3.4, .06, .20, -4.2, 2.86, sd * 4.02);
    });

    /* --- airbox / roll hoop --- */
    add(loft([
      { x: -2.05, w: .42, h: .46, y: 5.30 },
      { x: -2.9, w: .88, h: 1.08, y: 5.50 },
      { x: -4.1, w: 1.04, h: 1.22, y: 5.44 },
      { x: -5.3, w: .76, h: .74, y: 5.18 }
    ], paint), 0, 0, 0);
    const intake = new THREE.Mesh(new THREE.CircleGeometry(.42, 18), dark);
    intake.rotation.y = Math.PI / 2; intake.position.set(-2.03, 5.56, 0); g.add(intake);
    box(g, black, .9, .16, .8, -2.3, 6.06, 0);                                // T-cam
    box(g, accent, .5, .12, .3, -2.3, 6.16, 0);
    /* shark fin */
    const fin = add(tapered(.10, 1.15, .10, .18, 7.4, paint), -8.6, 4.72, 0);

    /* --- cockpit opening, headrest, driver --- */
    box(g, dark, 4.1, .16, 2.40, 1.05, 4.14, 0);
    box(g, black, 1.9, .34, 2.82, -1.3, 4.34, 0);                             // headrest
    box(g, dark, 2.7, .10, 2.3, .9, 3.98, 0);                                 // seat back
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(1.0, 22, 18), new THREE.MeshStandardMaterial({ color: c.player ? 0xe8c468 : 0xf2f2f2, roughness: .28, metalness: .12 }));
    helmet.position.set(1.15, 4.62, 0); helmet.scale.set(1.14, 1.0, .97); g.add(helmet);
    const visor = new THREE.Mesh(new THREE.SphereGeometry(1.03, 22, 18, -1.0, 2.0, .74, 1.02), new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: .12, metalness: .75 }));
    visor.position.copy(helmet.position); visor.scale.copy(helmet.scale); g.add(visor);

    /* --- halo: ring on the deck + centre pillar --- */
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.62, .19, 10, 30), carbon);
    halo.rotation.x = -Math.PI / 2; halo.position.set(.95, 4.76, 0); halo.scale.set(1.46, 1.24, 1); halo.castShadow = !mob; g.add(halo);
    const hp = new THREE.Mesh(new THREE.BoxGeometry(2.6, .18, .24), carbon);
    hp.position.set(3.6, 4.28, 0); hp.rotation.z = -.42; hp.castShadow = !mob; g.add(hp);
    [-1, 1].forEach(sd => {
      box(g, carbon, .95, .34, .26, 2.75, 4.18, sd * 2.9);                     // mirror pod
      box(g, carbon, .70, .10, .10, 3.0, 4.14, sd * 3.04);
      box(g, black, .24, .55, .24, 1.9, 4.44, sd * 1.5);                       // halo mount
    });

    /* --- front wing: three elements, curved endplates, footplate --- */
    const wing = (mat, sx, sy, sz, x, y, z, ang) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); m.geometry.rotateZ(ang);
      m.position.set(x, y, z); m.castShadow = !mob; g.add(m); return m;
    };
    wing(paint, 3.2, .13, 12.7, 15.05, .74, 0, .05);
    wing(black, 2.5, .11, 12.1, 14.85, 1.00, 0, .14);
    wing(paint, 2.0, .09, 11.4, 14.62, 1.24, 0, .22);
    [-1, 1].forEach(sd => {
      wing(paint, 2.9, 1.85, .12, 15.0, 1.14, sd * 6.22, 0);
      wing(black, 1.15, .10, .95, 15.55, .52, sd * 6.22, .22);              // footplate
      box(g, carbon, 1.0, .38, .10, 13.9, 1.5, sd * 5.5);                      // upper flap support
    });

    /* --- rear wing: endplates, main plane, DRS flap, beam wing, pylons --- */
    [-1, 1].forEach(sd => wing(carbon, 2.7, 2.10, .12, -15.35, 5.62, sd * 5.62, 0));
    wing(black, 1.7, .14, 11.2, -15.25, 6.02, 0, -.16);
    const flap = wing(paint, 1.05, .11, 10.7, -16.05, 6.48, 0, -.30);
    wing(black, 1.3, .10, 10.0, -14.7, 4.78, 0, .18);
    [-1, 1].forEach(sd => box(g, carbon, .34, 1.9, .34, -14.95, 5.10, sd * 1.15));

    /* --- rear light + exhaust --- */
    box(g, new THREE.MeshBasicMaterial({ color: 0xff2a3a }), .42, .72, 1.05, -14.95, 3.55, 0);
    const exhaust = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x8ec8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    exhaust.scale.set(6, 3.4, 1); exhaust.position.set(-14.8, 3.5, 0); exhaust.visible = false; g.add(exhaust);

    /* --- livery decals: driver name on the engine cover, number on the nose --- */
    const decal = (txt, fs, dw = 512, dh = 128) => canvasTex(dw, dh, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#f4f4f4'; g.font = `800 ${fs}px Inter,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(txt, w / 2, h / 2 + 2);
    });
    {
      const nm = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 1.7), new THREE.MeshBasicMaterial({ map: decal((c.team || '').toUpperCase(), 62), transparent: true, depthWrite: false }));
      nm.rotation.x = -Math.PI / 2; nm.position.set(-6.6, 5.12, 0); g.add(nm);
      if (c.no) {
        const num = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: decal(String(c.no), 150, 256, 256), transparent: true, depthWrite: false }));
        num.rotation.x = -Math.PI / 2; num.position.set(10.4, 2.06, 0); g.add(num);
      }
    }

    /* --- suspension wishbones + pushrods --- */
    const arm = (x1, y1, z1, x2, y2, z2) => {
      const dx = x2 - x1, dz = z2 - z1, dy = y2 - y1, L = Math.hypot(dx, dz);
      const m = new THREE.Mesh(new THREE.BoxGeometry(L, .11, .11), carbon);
      m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
      m.rotation.y = -Math.atan2(dz, dx);
      m.rotation.z = Math.atan2(dy, Math.max(.001, L));
      m.castShadow = !mob; g.add(m);
    };
    [[10.6, 2.2, 5.0, 7.9], [-10.9, 2.4, 4.95, 8.2]].forEach(([x, y, z, cx]) => [-1, 1].forEach(sd => {
      arm(cx, y + .55, sd * 1.2, x, y + .70, sd * z);
      arm(cx, y - .40, sd * 1.2, x, y - .55, sd * z);
      arm(cx - 1.4, y + .95, sd * 1.3, x, y + .25, sd * z);
      arm(cx + 1.0, y - .70, sd * 1.4, x, y - .75, sd * z);
    }));

    /* --- wheels: steering group → spin group → tyre --- */
    const wheels = [], fronts = [];
    [[10.6, 5.0, 2.2, 1.72, true], [10.6, -5.0, 2.2, 1.72, true], [-10.9, 4.95, 2.4, 2.3, false], [-10.9, -4.95, 2.4, 2.3, false]].forEach(([x, z, r, w, front]) => {
      const steerG = new THREE.Group(); steerG.position.set(x, r, z);
      const spinG = new THREE.Group(); steerG.add(spinG);
      /* rounded-shoulder tyre built from a lathe profile (axis along z) */
      const prof = [
        [r * .60, -w / 2], [r * .86, -w / 2 - .02], [r * .965, -w / 2 + .07], [r, -w / 2 + .2],
        [r, w / 2 - .2], [r * .965, w / 2 - .07], [r * .86, w / 2 + .02], [r * .60, w / 2]
      ].map(([a, b]) => new THREE.Vector2(a, b));
      const tyre = new THREE.Mesh(new THREE.LatheGeometry(prof, 26), tyreMat);
      tyre.rotation.x = Math.PI / 2; tyre.castShadow = !mob; spinG.add(tyre);
      /* barrel + rim face */
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(r * .62, r * .62, w - .05, 20, 1, true), rimMat);
      barrel.rotation.x = Math.PI / 2; spinG.add(barrel);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * .46, r * .46, w * .6, 16), brakeMat);
      disc.rotation.x = Math.PI / 2; disc.visible = false; spinG.add(disc);
      [-1, 1].forEach(side => {
        const face = new THREE.Mesh(new THREE.CircleGeometry(r * .60, 22), rimFaceMat);
        face.position.z = side * (w / 2 - .01); if (side < 0) face.rotation.y = Math.PI; spinG.add(face);
        /* compound ring on the sidewall */
        const band = new THREE.Mesh(new THREE.RingGeometry(r * .79, r * .90, 26), bandMat);
        band.position.z = side * (w / 2 + .015); if (side < 0) band.rotation.y = Math.PI; spinG.add(band);
      });
      const blur = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, w * 1.02, 22, 1, true), blurMat);
      blur.rotation.x = Math.PI / 2; blur.visible = false; spinG.add(blur);
      const glow = new THREE.Sprite(brakeGlow.clone()); glow.scale.set(4.5, 4.5, 1); glow.position.set(0, 0, 0); glow.visible = false; spinG.add(glow);
      tyre.castShadow = barrel.castShadow = !mob;
      mergeStatic(spinG, new Set([disc, blur]));
      g.add(steerG);
      wheels.push({ spinG, disc, blur, glow }); if (front) fronts.push(steerG);
    });

    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(32, 14.5), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .32, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = .05; shadow.visible = mob; g.add(shadow);
    let lb = null; if (!c.player) { lb = label(c.drv); lb.scale.set(22, 5.5, 1); lb.position.y = 9; g.add(lb); }
    g.traverse(o => { if (o.isMesh && o !== shadow) o.castShadow = !mob; });
    mergeStatic(g, new Set([helmet, visor, flap, shadow]));
    g.userData = { wheels, fronts, helmet, visor, flap, exhaust, label: lb, accel: 0, blurMat };
    scene.add(g); return g;
  };

  const models = new Map();

  /* ---------- effects: skids, smoke, sparks ---------- */
  const MAXSKID = 900, skids = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.4, 1.6), new THREE.MeshBasicMaterial({ color: 0x101010, transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide }), MAXSKID);
  let skidAt = 0, skidDirty = false; const dummy = new THREE.Object3D(); dummy.rotation.order = 'YXZ';
  for (let i = 0; i < MAXSKID; i++) { dummy.position.set(0, -500, 0); dummy.updateMatrix(); skids.setMatrixAt(i, dummy.matrix); }
  skids.instanceMatrix.needsUpdate = true; scene.add(skids);
  const dropSkid = (x, y, a) => {
    dummy.position.set(x, .68, y); dummy.rotation.set(-Math.PI / 2, -a, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    skids.setMatrixAt(skidAt % MAXSKID, dummy.matrix); skidAt++; skidDirty = true; // uploaded once per frame in render()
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
    { n: 'chase cam', back: 40, up: 12, ahead: 30, ly: 3.4, damp: .14 },
    { n: 'far chase', back: 96, up: 48, ahead: 22, ly: 2.4, damp: .09 },
    { n: 'T-cam', back: 2.2, up: 6.6, ahead: 60, ly: 3.2, damp: .55 },
    { n: 'cockpit', cockpit: true, ahead: 85, ly: 4.25, damp: .9 },
    { n: 'TV cam', back: 0, up: 0, ahead: 0, ly: 4, damp: .07 },
    { n: 'helicopter', back: 0, up: 190, ahead: 0, ly: 0, damp: .06 },
    { n: 'showroom', showroom: true, damp: .16 }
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
    render(G, dt0 = 1) {
      fit(); frame++;
      const dt = Math.max(.25, Math.min(3, dt0)); clock += dt; // dt in 60 Hz frames, as passed by the sim loop
      G.cars.forEach(c => {
        let m = models.get(c); if (!m) { m = makeCar(c); models.set(c, m); }
        const u = m.userData, fx = Math.cos(c.a), fz = Math.sin(c.a);
        m.position.set(c.x, 0, c.y); m.rotation.y = -c.a;
        m.rotation.z = -(c.steer || 0) * .05 * Math.min(1, c.v / 5);
        const spd = Math.abs(c.v), glowK = c.braking && spd > 1.5 ? Math.min(1, spd / 5) : 0;
        u.wheels.forEach((w, i) => {
          w.spinG.rotation.z -= c.v * (i > 1 ? .42 : .45) * dt;
          w.disc.visible = !!c.braking;
          w.blur.visible = spd > 2.2;
          w.glow.visible = glowK > 0; // an invisible-but-drawn additive sprite still costs a draw call
          if (glowK > 0) { w.glow.material.opacity = glowK * .5; w.glow.scale.setScalar(4.5 + glowK * 3.5); }
        });
        u.blurMat.opacity = Math.min(.55, Math.max(0, (spd - 2.2) / 8) * .55);
        u.fronts.forEach(w => w.rotation.y = -(c.steer || 0) * .38); // +steer = right turn = negative yaw in three.js
        u.helmet.visible = !(c.player && (camMode === 2 || camMode === 3));
        u.visor.visible = u.helmet.visible;
        u.flap.rotation.z = c.drs ? -.25 : 0;
        u.accel = ((c.boost || 0) > .05 && c.throttle) ? 1 : 0;
        u.exhaust.visible = u.accel > 0;
        if (u.accel) u.exhaust.material.opacity = .55 + Math.sin(clock * .8 + c.idx) * .2;
        if (c.braking || (c.slip > .28 && c.v > 2)) {
          const bx = c.x - fx * 11, by = c.y - fz * 11;
          dropSkid(bx + fz * 5.5, by - fx * 5.5, c.a); dropSkid(bx - fz * 5.5, by + fx * 5.5, c.a);
          if (c.offTrack || c.slip > .45) for (let k = 0; k < 2; k++) emit(smoke, bx + rnd(-8, 8), 2, by + rnd(-8, 8), rnd(-1, 1), rnd(1, 3), rnd(-1, 1), rnd(25, 50));
        }
        if (c.hit && performance.now() - c.hit < 180) for (let k = 0; k < 3; k++) emit(sparks, c.x + rnd(-6, 6), 3, c.y + rnd(-6, 6), rnd(-4, 4), rnd(2, 7), rnd(-4, 4), rnd(10, 22));
        const lb = u.label;
        if (lb) lb.visible = Math.hypot(c.x - G.me.x, c.y - G.me.y) > 65 && camMode !== 2 && camMode !== 3;
      });
      if (skidDirty) { skids.instanceMatrix.needsUpdate = true; skidDirty = false; }
      if (frame % 8 === 0) { paintCrowd(); crowdMesh.instanceMatrix.needsUpdate = true; }
      updateParts(smoke, dt, .012); updateParts(sparks, dt, -.16);
      lights.forEach((l, i) => l.material.color.setHex(G.phase === 'lights' && i < G.lights ? 0xff2030 : 0x3a1418));
      const me = G.me, C = CAMS[camMode], fx = Math.cos(me.a), fz = Math.sin(me.a), sp = me.v || 0;
      if (camMode === 4) {
        const i = (me.idx + 70) % N, p = P[i], n = nrm(i);
        tmp.set(p[0] + n[0] * (HW + 34), 46, p[1] + n[1] * (HW + 34));
      } else if (camMode === 5) {
        tmp.set(me.x + Math.cos(clock * .012) * 190, 190, me.y + Math.sin(clock * .012) * 190);
      } else if (C.cockpit) {
        tmp.set(me.x + fx * .8, 4.58, me.y + fz * .8);
      } else if (C.showroom) {
        const r = 50, a = 1.15 + clock * .0018;
        tmp.set(me.x + Math.cos(a) * r, 5.0, me.y + Math.sin(a) * r);
      } else tmp.set(me.x - fx * C.back, C.up, me.y - fz * C.back);
      const damp = camMode < 2 ? C.damp + Math.min(.34, sp * .022) : C.damp;
      if (first) { cp.copy(tmp); first = false; } else cp.lerp(tmp, 1 - Math.pow(1 - Math.min(.99, damp), dt)); // same follow speed at 30, 60 or 144 fps
      if (C.cockpit) lk.set(me.x + fx * C.ahead, C.ly, me.y + fz * C.ahead);
      else if (C.showroom) lk.set(me.x, 3.1, me.y);
      else lk.set(me.x + fx * C.ahead, C.ly, me.y + fz * C.ahead);
      shake.set((Math.random() - .5) * sp * .06, (Math.random() - .5) * sp * .05, (Math.random() - .5) * sp * .06);
      cam.position.copy(cp); if (camMode < 2) cam.position.add(shake);
      cam.fov = C.cockpit ? 70 : C.showroom ? 30 : 60 + Math.min(16, sp * 1.5) * (camMode === 4 || camMode === 5 ? 0 : 1);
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
      renderer.dispose(); renderer.domElement.remove(); vignette.remove();
    }
  };
};
