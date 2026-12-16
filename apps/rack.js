/* apps/rack.js — "Server Room": a 3D data hall (three.js) that teaches how a data centre works.
   Generic server racks come from LEARN.racks (apps/learn-data.js). Click a rack to fly in: the door
   swings open, servers slide out labelled, and a panel explains the tier and what is inside a server.
   Learning layer (content in apps/learn-data.js): network rack, storage, UPS, internet and colour-coded
   cables are clickable info cards; 📦 Packet journey walks one HTTPS request hop by hop with OSI layers;
   🧱 OSI layers lights up the gear at each layer; 🔌 Cables explains each cable type.
   Kubi patrols the cold aisle. Falls back to a simple list if WebGL / the CDN is unavailable. */
OS.app({ id: 'rack', title: 'Server Room — 3D', icon: '🗄️', label: 'Server Room', sub: '3D data hall', color: '#3fc9c9', order: 60, w: 900, h: 580, bodyCls: 'bg-crust',
  render(body, win) {
    const D = OS.D, esc = OS.esc;
    body.innerHTML = `<div class="relative h-full overflow-hidden"><div data-stage class="absolute inset-0 cursor-grab touch-none"></div>
      <div data-hint class="absolute top-2 left-3 font-mono text-[11px] text-overlay pointer-events-none">booting data hall…</div>
      <div data-tip class="absolute hidden pointer-events-none glass rounded-lg px-2 py-1 text-[12px] font-semibold"></div>
      <aside data-panel class="absolute top-0 right-0 h-full w-full sm:w-[330px] glass p-4 overflow-auto translate-x-full transition-transform duration-300 text-[13px]"></aside>
      <button data-back class="hidden absolute top-2 left-2 chip !bg-crust/80">← back to the room</button>
      <div data-learn class="absolute left-2 right-2 bottom-2 sm:right-auto flex flex-col gap-2 items-start pointer-events-none">
        <div data-lcard class="hidden pointer-events-auto glass rounded-xl p-3 w-full sm:w-[380px] text-[12px] max-h-[34vh] sm:max-h-[46vh] overflow-auto"></div>
        <div data-modes class="hidden pointer-events-auto flex gap-1 flex-wrap"><button data-mode="journey" class="chip !bg-crust/80">📦 Packet journey</button><button data-mode="hops" class="chip !bg-crust/80">🧬 Hop by hop</button><button data-mode="cables" class="chip !bg-crust/80">🔌 Cables</button><button data-mode="break" class="chip !bg-crust/80">🔥 Break it</button><button data-mode="labels" class="chip !bg-crust/80">🏷️ Labels</button></div></div></div>`;
    const stage = body.querySelector('[data-stage]'), hint = body.querySelector('[data-hint]'), tip = body.querySelector('[data-tip]'), panel = body.querySelector('[data-panel]'), backBtn = body.querySelector('[data-back]'), lcard = body.querySelector('[data-lcard]'), modesEl = body.querySelector('[data-modes]');
    let alive = true, cleanup = () => {}; win.addEventListener('close', () => { alive = false; cleanup(); });
    const fallback = () => { hint.remove(); stage.className = 'absolute inset-0 overflow-auto p-4';
      stage.innerHTML = `<p class="text-overlay text-[12px] mb-3">3D needs WebGL. Here's what the room teaches instead:</p><div class="grid sm:grid-cols-2 gap-2">${[...((window.LEARN || {}).racks || []).map(r => [r.icon, r.name, r.what]), ...Object.values((window.LEARN || {}).devices || {}).map(d => [d.icon, d.name, d.what])].map(([i, n2, w]) => `<div class="rounded-xl bg-surface/60 p-3"><b>${i} ${esc(n2)}</b><div class="text-[12px] text-overlay">${w}</div></div>`).join('')}</div><button data-open="quiz" class="chip mt-3">📟 test yourself in the On-Call Quiz</button>`; };
    if (!OS.three) return fallback();
    OS.three().then(THREE => { if (alive) try { build(THREE); } catch (e) { console.warn(e); fallback(); } }).catch(fallback);

    function build(THREE) {
      const mob = OS.isMobile();
      const renderer = new THREE.WebGLRenderer({ antialias: !mob }); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mob ? 1.5 : 2));
      renderer.domElement.className = 'absolute inset-0 w-full h-full block'; stage.appendChild(renderer.domElement);
      const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0b0b); scene.fog = new THREE.Fog(0x0b0b0b, 1500, 3600);
      const cam = new THREE.PerspectiveCamera(50, 1, 1, 8000);
      scene.add(new THREE.HemisphereLight(0x8ab6ff, 0x101010, .9));
      const key = new THREE.DirectionalLight(0xc8d6ff, 1.1); key.position.set(300, 600, 500); scene.add(key);
      const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
      const sprite = (txt, sub, col = '#eaeaea', w = 150) => { const t = tex(512, 128, (g) => { g.fillStyle = 'rgba(17,17,27,.82)'; g.beginPath(); g.roundRect ? g.roundRect(8, 8, 496, 112, 26) : g.rect(8, 8, 496, 112); g.fill(); g.strokeStyle = col; g.lineWidth = 4; g.stroke();
          g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '800 44px Inter,sans-serif'; g.fillText(txt, 256, sub ? 62 : 80); if (sub) { g.fillStyle = col; g.font = '600 26px JetBrains Mono,monospace'; g.fillText(sub, 256, 100); } });
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(w, w / 4, 1); return s; };

      /* room: raised floor tiles, glowing seams, ceiling light strips */
      const floorTex = tex(256, 256, (g, w, h) => { g.fillStyle = '#151827'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2b3150'; g.lineWidth = 6; g.strokeRect(0, 0, w, h); g.fillStyle = '#1c2034'; for (let x = 28; x < w; x += 28) for (let y = 28; y < h; y += 28) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } });
      floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(40, 40);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshLambertMaterial({ map: floorTex })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
      const grid = new THREE.GridHelper(4000, 40, 0x6cb6ff, 0x313a66); grid.material.transparent = true; grid.material.opacity = .25; grid.position.y = .5; scene.add(grid);


      /* racks: generic server racks from LEARN.racks */
      const items = ((window.LEARN || {}).racks || []).map(r => ({ ...r, kind: 'rack', col: r.color }));
      const n = items.length, cols = Math.min(4, Math.ceil(n / 2)) || 1, rows = Math.ceil(n / cols), SX = 150, SZ = 300;
      const racks = [], ledMats = [], hits = [];
      const metal = new THREE.MeshStandardMaterial({ color: 0x1d1d1d, metalness: .6, roughness: .45 }), dark = new THREE.MeshStandardMaterial({ color: 0x0e0e0e, metalness: .3, roughness: .7 });
      items.forEach((it, i) => {
        // first row of LEARN.racks stands at the front (+z, the side the camera faces); later rows go behind it
        const r = Math.floor(i / cols), c = i % cols, inRow = Math.min(cols, n - r * cols);
        const g = new THREE.Group(); g.position.set((c - (inRow - 1) / 2) * SX, 0, ((rows - 1) / 2 - r) * SZ); scene.add(g);
        const col = new THREE.Color(it.col);
        [[3, 210, 84, -30.5, 105, 0], [3, 210, 84, 30.5, 105, 0], [64, 210, 3, 0, 105, -40.5], [64, 6, 84, 0, 207, 0], [64, 10, 84, 0, 5, 0]].forEach(([a, b, c2, x, y, z]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c2), metal); m.position.set(x, y, z); g.add(m); }); // open-front frame
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(110, 130), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .16, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 1; g.add(glow);
        const topBar = new THREE.Mesh(new THREE.BoxGeometry(64, 3, 84), new THREE.MeshBasicMaterial({ color: col })); topBar.position.y = 211; g.add(topBar);
        // server units (slide out when the rack is opened)
        const U = Math.max(6, Math.min(12, it.units.length)), units = [];
        for (let u = 0; u < U; u++) { const ug = new THREE.Group(), y = 20 + (U - 1 - u) * (180 / U);
          const sb = new THREE.Mesh(new THREE.BoxGeometry(54, 180 / U - 4, 74), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: .5, roughness: .4 })); ug.add(sb);
          const face = new THREE.Mesh(new THREE.BoxGeometry(54, 180 / U - 4, 1), new THREE.MeshStandardMaterial({ color: 0x343434, metalness: .4, roughness: .5 })); face.position.z = 37.5; ug.add(face);
          for (let l = 0; l < 4; l++) { const m = new THREE.MeshBasicMaterial({ color: l === 0 ? col : (Math.random() < .5 ? 0x40a02b : 0x6cb6ff) }); const led = new THREE.Mesh(new THREE.BoxGeometry(3, 2, 1), m); led.position.set(-20 + l * 6, 0, 38.2); ug.add(led); ledMats.push({ m, base: m.color.clone(), sp: 2 + Math.random() * 6, ph: Math.random() * 7 }); }
          const bar = new THREE.Mesh(new THREE.BoxGeometry(22, 2, 1), new THREE.MeshBasicMaterial({ color: col })); bar.position.set(14, 0, 38.2); ug.add(bar);
          ug.position.set(0, y, 0); g.add(ug); units.push({ g: ug, label: it.units[u] ? sprite(it.units[u].slice(0, 22), null, it.col, 90) : null, out: 0 }); }
        units.forEach(u => { if (u.label) { u.label.position.set(78, 0, 40); u.label.visible = false; u.g.add(u.label); } });
        // glass door on a hinge
        const hinge = new THREE.Group(); hinge.position.set(-32, 0, 43); g.add(hinge);
        const door = new THREE.Mesh(new THREE.BoxGeometry(64, 206, 2), new THREE.MeshStandardMaterial({ color: 0x6cb6ff, transparent: true, opacity: .18, metalness: .9, roughness: .1 })); door.position.set(32, 105, 0); hinge.add(door);
        const frame = new THREE.LineSegments(new THREE.EdgesGeometry(door.geometry), new THREE.LineBasicMaterial({ color: col })); frame.position.copy(door.position); hinge.add(frame);
        const label = sprite(`${it.icon} ${it.name.length > 18 ? it.name.slice(0, 17) + '…' : it.name}`, it.sub, it.col); label.position.y = 252; label.scale.multiplyScalar(.85); g.add(label);
        const hit = new THREE.Mesh(new THREE.BoxGeometry(70, 220, 90), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 110; hit.userData.i = i; g.add(hit); hits.push(hit);
        racks.push({ it, g, glow, hinge, units, label, open: 0, want: 0, hover: 0 });
      });

      /* overhead cable trays with data packets flowing between racks */
      const curves = [];
      for (let i = 0; i < n; i++) { const a = racks[i].g.position, b = racks[(i + 1) % n].g.position;
        curves.push(new THREE.CatmullRomCurve3([new THREE.Vector3(a.x, 212, a.z), new THREE.Vector3(a.x, 300, a.z), new THREE.Vector3((a.x + b.x) / 2, 330, (a.z + b.z) / 2), new THREE.Vector3(b.x, 300, b.z), new THREE.Vector3(b.x, 212, b.z)])); }
      curves.forEach(cv => scene.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 40, 1.6, 6, false), new THREE.MeshBasicMaterial({ color: 0x454545 }))));
      const packets = []; const pg = new THREE.SphereGeometry(3.4, 10, 8);
      for (let k = 0; k < n * 4; k++) { const m = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: racks[k % n].it.col })); scene.add(m); packets.push({ m, c: curves[k % n], t: Math.random(), sp: .15 + Math.random() * .25 }); }

      /* ---------- learning layer: network rack, storage, power, internet, colour-coded cables ---------- */
      const L = window.LEARN || { devices: {}, cables: [], osi: [], journey: [] };
      const devs = {}, infraHits = [], cableSets = {}, W2 = cols * SX / 2, D2 = rows * SZ / 2;
      const faceTex = (kind, col, title) => tex(256, 64, (g, w, h) => { g.fillStyle = '#262a3e'; g.fillRect(0, 0, w, h); g.fillStyle = col; g.fillRect(0, 0, 6, h);
        g.fillStyle = '#eaeaea'; g.font = '600 13px JetBrains Mono,monospace'; g.fillText(title, 14, 18);
        if (kind === 'ports') for (let r = 0; r < 2; r++) for (let k = 0; k < 16; k++) { g.fillStyle = '#111111'; g.fillRect(14 + k * 14, 26 + r * 17, 11, 12); g.fillStyle = Math.random() < .7 ? '#57d98b' : '#e8c468'; g.fillRect(16 + k * 14, 27 + r * 17, 3, 2); }
        if (kind === 'sfp') for (let k = 0; k < 12; k++) { g.fillStyle = '#5a5a5a'; g.fillRect(14 + k * 19, 30, 15, 20); g.fillStyle = '#3fc9c9'; g.fillRect(18 + k * 19, 34, 7, 3); }
        if (kind === 'fw') { g.fillStyle = '#f06a5a'; g.font = '800 22px Inter,sans-serif'; g.fillText('🧱 DENY ALL · ALLOW 443', 14, 50); }
        if (kind === 'lb') { g.fillStyle = '#6cb6ff'; g.font = '700 18px JetBrains Mono,monospace'; g.fillText('POOL web: 3/3 UP  ⚖', 14, 50); }
        if (kind === 'rtr') { g.fillStyle = '#e8c468'; g.font = '700 16px JetBrains Mono,monospace'; g.fillText('BGP: 2 peers ESTABLISHED', 14, 48); }
        if (kind === 'disk') for (let k = 0; k < 12; k++) { g.fillStyle = '#3b3f58'; g.fillRect(8 + k * 20.5, 6, 17, 52); g.fillStyle = Math.random() < .85 ? '#57d98b' : '#6cb6ff'; g.fillRect(12 + k * 20.5, 50, 4, 3); }
        if (kind === 'ups') { g.fillStyle = '#0d2b1a'; g.fillRect(14, 24, 150, 32); g.fillStyle = '#57d98b'; g.font = '700 15px JetBrains Mono,monospace'; g.fillText('ONLINE  load 42%', 20, 45); } });
      const ringAt = (x, z, r, col) => { const m = new THREE.Mesh(new THREE.RingGeometry(r, r + 6, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 2, z); m.visible = false; scene.add(m); return m; };
      const addDev = (id, obj, pos, hitSize, col, labelTxt) => { const info = L.devices[id] || {};
        const hit = new THREE.Mesh(new THREE.BoxGeometry(...hitSize), new THREE.MeshBasicMaterial({ visible: false })); hit.position.copy(pos); hit.userData.dev = id; scene.add(hit); infraHits.push(hit);
        const lb = sprite(labelTxt || `${info.icon || ''} ${info.name || id}`, info.layer ? `OSI L${info.layer}` : null, col, 105); lb.position.set(pos.x, pos.y + 4, pos.z + 62); lb.visible = false; scene.add(lb);
        (devs[id] = devs[id] || { ids: [], pos, rings: [], labels: [] }); devs[id].rings.push(ringAt(pos.x, pos.z, 48, col)); devs[id].labels.push(lb); devs[id].obj = obj; return devs[id]; };
      const frameRack = (x, z, title, col) => { const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
        [[3, 210, 84, -30.5, 105, 0], [3, 210, 84, 30.5, 105, 0], [64, 210, 3, 0, 105, -40.5], [64, 6, 84, 0, 207, 0], [64, 10, 84, 0, 5, 0]].forEach(([a, b2, c2, px, py, pz]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b2, c2), metal); m.position.set(px, py, pz); g.add(m); });
        const top = new THREE.Mesh(new THREE.BoxGeometry(64, 3, 84), new THREE.MeshBasicMaterial({ color: col })); top.position.y = 211; g.add(top);
        if (title) { const lab = sprite(title, null, col, 120); lab.position.y = 245; g.add(lab); } return g; };
      const unit = (g, y, h, face, col) => { const u = new THREE.Mesh(new THREE.BoxGeometry(56, h, 74), [metal, metal, metal, metal, new THREE.MeshBasicMaterial({ map: face }), metal]); u.position.set(0, y, 2); g.add(u); return u; };
      // the request path, back to front down the left of the hall, one stop per device so the packet visibly moves:
      // edge router (network rack) → firewall → core switch → load balancer → web rack (front row)
      const NX = -W2 - 175, NZ = -110, FWZ = 20, COREZ = 150, LBX = NX + 120, LBZ = 150, net = frameRack(NX, NZ, '🌐 Network edge', '#89dceb');
      [['patch', 190, 'ports', '#3daee9', 'PATCH-PANEL-A'], ['router', 160, 'rtr', '#e8c468', 'EDGE-RTR-01']].forEach(([id, y, kind, col, title]) => {
        unit(net, y, 22, faceTex(kind, col, title), col); addDev(id, net, new THREE.Vector3(NX, y, NZ + 40), [70, 26, 30], col); });
      const shortRack = (id, x, z, kind, col, titles) => { const g = frameRack(x, z, '', col); g.scale.set(.8, .6, .8);
        titles.forEach((title, k) => unit(g, 110 - k * 40, 26, faceTex(kind, col, title), col)); addDev(id, g, new THREE.Vector3(x, 54, z + 34), [60, 130, 80], col); return g; };
      shortRack('firewall', NX, FWZ, 'fw', '#f06a5a', ['FW-01 ACTIVE', 'FW-02 STANDBY']);
      shortRack('core', NX, COREZ, 'sfp', '#3fc9c9', ['SPINE-01 100G', 'SPINE-02 100G']);
      shortRack('lb', LBX, LBZ, 'lb', '#6cb6ff', ['LB-01 (L4/L7) ACTIVE', 'LB-02 (L4/L7) STANDBY']);
      // storage array + UPS (right of the hall)
      const SXp = W2 + 175, stor = frameRack(SXp, -70, '', '#e8c468');
      for (let k = 0; k < 8; k++) unit(stor, 28 + k * 22, 20, faceTex('disk', '#e8c468', ''), '#e8c468');
      addDev('storage', stor, new THREE.Vector3(SXp, 110, -30), [70, 210, 90], '#e8c468');
      const ups = new THREE.Mesh(new THREE.BoxGeometry(70, 110, 80), [metal, metal, metal, metal, new THREE.MeshBasicMaterial({ map: faceTex('ups', '#57d98b', 'UPS-A  ·  PDU A+B') }), metal]); ups.position.set(SXp, 55, 90); scene.add(ups);
      addDev('ups', ups, new THREE.Vector3(SXp, 60, 130), [76, 116, 86], '#57d98b');
      // the internet (and you)
      /* ---------- the internet side: laptop → home router → ISP (+ DNS) → backbone → CDN → our edge router ---------- */
      const GX = NX - 270, IX = NX - 520, HX = NX - 760, LX = NX - 960;
      const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(52, 1), new THREE.MeshBasicMaterial({ color: 0x89dceb, wireframe: true })); globe.position.set(GX, 170, 0); scene.add(globe);
      addDev('backbone', globe, new THREE.Vector3(GX, 170, 0), [120, 120, 120], '#89dceb');
      const solid = c => new THREE.MeshStandardMaterial({ color: c, metalness: .3, roughness: .6 });
      const box = (w, h, d, x, y, z, m, par = scene) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); par.add(o); return o; };
      // ISP building with antenna
      box(80, 130, 70, IX, 65, 0, solid(0x2a2a2a)); for (let r2 = 0; r2 < 5; r2++) for (let c2 = 0; c2 < 3; c2++) box(14, 10, 1, IX - 22 + c2 * 22, 20 + r2 * 22, 35.6, new THREE.MeshBasicMaterial({ color: Math.random() < .7 ? 0xe8c468 : 0x303030 }));
      box(4, 70, 4, IX, 165, 0, metal); const beacon = box(8, 8, 8, IX, 202, 0, new THREE.MeshBasicMaterial({ color: 0xf06a5a }));
      addDev('isp', null, new THREE.Vector3(IX, 70, 40), [90, 140, 80], '#f5a25d');
      // DNS hierarchy: resolver, root, TLD, authoritative
      const DZ = -250, dnsCols = [['resolver', 0x3fc9c9, 60], ['root .', 0xf06a5a, 110], ['.np TLD', 0xf5a25d, 90], ['authoritative', 0x57d98b, 75]];
      dnsCols.forEach(([nm, c, h], k) => { const x = IX - 90 + k * 60; box(36, h, 36, x, h / 2, DZ, solid(0x1d1d1d)); box(36, 3, 36, x, h + 1, DZ, new THREE.MeshBasicMaterial({ color: c })); const lb = sprite(nm, null, '#' + c.toString(16).padStart(6, '0'), 70); lb.position.set(x, h + 22, DZ); scene.add(lb); });
      addDev('dns', null, new THREE.Vector3(IX, 70, DZ + 30), [260, 120, 60], '#3fc9c9');
      // CDN edge PoP: a short rack with a cache glow
      const cdnG = frameRack(GX, 260, '', '#e8c468'); cdnG.scale.set(.8, .6, .8); for (let k = 0; k < 4; k++) unit(cdnG, 30 + k * 26, 20, faceTex('disk', '#e8c468', ''), '#e8c468');
      addDev('cdn', cdnG, new THREE.Vector3(GX, 70, 290), [60, 140, 80], '#e8c468');
      // home Wi-Fi router with antennas + wifi rings toward the laptop
      box(50, 12, 34, HX, 6, 0, solid(0x303030)); [-16, 16].forEach(dx => { const a = box(3, 40, 3, HX + dx, 30, -12, metal); a.rotation.z = dx > 0 ? -.2 : .2; });
      for (let k = 0; k < 3; k++) box(4, 2, 1, HX - 14 + k * 8, 8, 17.2, new THREE.MeshBasicMaterial({ color: 0x57d98b }));
      addDev('homerouter', null, new THREE.Vector3(HX, 20, 20), [70, 50, 50], '#57d98b');
      const wifi = [0, 1, 2].map(k => { const m = new THREE.Mesh(new THREE.TorusGeometry(20 + k * 22, 1.2, 6, 24, Math.PI * .6), new THREE.MeshBasicMaterial({ color: 0x57d98b, transparent: true, opacity: .7 })); m.position.set(HX - 30, 30, 0); m.rotation.set(0, Math.PI / 2, Math.PI / 2 + Math.PI * .7); scene.add(m); return m; });
      // your laptop on a little desk
      box(90, 4, 60, LX, 40, 0, solid(0x454545)); [-38, 38].forEach(dx => box(4, 38, 50, LX + dx, 19, 0, solid(0x303030)));
      box(54, 3, 36, LX, 43.5, 4, solid(0x939393)); const scr = box(54, 36, 2, LX, 62, -14, new THREE.MeshBasicMaterial({ map: tex(256, 170, (g, w, h) => { g.fillStyle = '#1e1e1e'; g.fillRect(0, 0, w, h); g.fillStyle = '#303030'; g.fillRect(0, 0, w, 26); g.fillStyle = '#eaeaea'; g.font = '600 16px Inter,sans-serif'; g.fillText('🔒 sushantprasai.com.np', 12, 19); g.fillStyle = '#e2a7c9'; g.fillRect(12, 40, 120, 14); g.fillStyle = '#454545'; for (let k = 0; k < 4; k++) g.fillRect(12, 66 + k * 22, 200 - k * 30, 10); }) }));
      scr.rotation.x = -.12; addDev('user', null, new THREE.Vector3(LX, 55, 10), [100, 60, 70], '#3daee9');
      // a person-sized sign so the zone reads as "the internet"
      const zl = sprite('🌐 The internet', 'outside our data centre', '#89dceb', 120); zl.position.set((LX + GX) / 2, 330, 0); scene.add(zl);
      const dc = sprite('🏭 Our data centre', 'origin servers', '#3daee9', 120); dc.position.set(0, 330, 0); scene.add(dc);
      // a top-of-rack switch on every project rack
      racks.forEach((r, i) => { const t = new THREE.Mesh(new THREE.BoxGeometry(56, 6, 70), [metal, metal, metal, metal, new THREE.MeshBasicMaterial({ map: faceTex('ports', '#6cb6ff', 'ToR') }), metal]); t.position.set(0, 201, 2); r.g.add(t);
        const wp = r.g.position; addDev('tor', t, new THREE.Vector3(wp.x, 201, wp.z + 40), [66, 10, 30], '#6cb6ff'); if (i === 0) devs.tor.pos = new THREE.Vector3(wp.x, 201, wp.z + 40); });
      racks.forEach(r => { const p2 = r.g.position; devs['rack:' + r.it.id] = { pos: new THREE.Vector3(p2.x, 110, p2.z + 40), rings: [ringAt(p2.x, p2.z, 52, r.it.col)], labels: [] }; });
      devs.web = devs['rack:app'] || devs[Object.keys(devs).find(k => k.startsWith('rack:'))];
      // cables: tube + fat invisible hit tube, grouped by type
      const cableCol = id => (L.cables.find(c => c.id === id) || { color: '#888' }).color;
      const addCable = (id, pts, rad = 1.8) => { const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); const m = new THREE.Mesh(new THREE.TubeGeometry(cv, Math.max(20, pts.length * 12), rad, 6, false), new THREE.MeshBasicMaterial({ color: cableCol(id), transparent: true, opacity: 1 }));
        scene.add(m); const hit = new THREE.Mesh(new THREE.TubeGeometry(cv, 20, 7, 5, false), new THREE.MeshBasicMaterial({ visible: false })); hit.userData.cable = id; scene.add(hit); infraHits.push(hit); (cableSets[id] = cableSets[id] || []).push({ m, cv }); return cv; };
      addCable('sm', [[GX, 120, 0], [GX + 90, 60, 30], [NX - 60, 160, NZ + 60], [NX - 20, 160, NZ + 44]], 2.2);   // backbone → our edge router
      addCable('sm', [[IX + 40, 120, 0], [(IX + GX) / 2, 190, 0], [GX - 50, 170, 0]], 2.2);               // ISP → backbone
      addCable('sm', [[HX + 25, 6, 0], [(HX + IX) / 2, 4, 30], [IX - 40, 10, 20]], 2);                    // home fiber → ISP
      addCable('cat6', [[IX - 30, 40, -35], [IX - 30, 20, DZ + 60], [IX - 90, 20, DZ + 20]], 1.6);       // ISP → its DNS resolver
      addCable('sm', [[GX, 118, 50], [GX, 60, 180], [GX, 60, 240]], 2);                                    // backbone → CDN PoP
      [cableSets.sm[1], cableSets.sm[2], cableSets.sm[0]].forEach(({ cv }) => { for (let q = 0; q < 2; q++) { const m = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: 0xe8c468 })); scene.add(m); packets.push({ m, c: cv, t: Math.random(), sp: .25 + Math.random() * .2 }); } });
      addCable('cat6', [[NX + 22, 190, NZ + 41], [NX + 40, 175, NZ + 58], [NX + 22, 160, NZ + 41]], 1.4);   // patch panel → router
      // router → firewall → core → load balancer → web rack ToR, with request packets flowing along them
      const webP = (racks.find(r => r.it.id === 'web') || racks[0]).g.position;
      [[[NX + 26, 160, NZ + 41], [NX + 55, 110, (NZ + FWZ) / 2 + 30], [NX + 40, 70, FWZ + 36], [NX + 20, 66, FWZ + 31]],
       [[NX + 20, 44, FWZ + 31], [NX + 45, 30, FWZ + 70], [NX + 45, 40, COREZ + 10], [NX + 20, 66, COREZ + 31]],
       [[NX + 20, 44, COREZ + 31], [(NX + LBX) / 2, 30, COREZ + 60], [LBX - 20, 66, LBZ + 31]],
       [[LBX + 20, 44, LBZ + 31], [(LBX + webP.x) / 2, 70, LBZ + 70], [webP.x - 26, 196, webP.z + 44]]].forEach(pts => { const cv = addCable('cat6', pts, 1.6);
        for (let q = 0; q < 2; q++) { const m = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: 0x6cb6ff })); scene.add(m); packets.push({ m, c: cv, t: q / 2, sp: .3 }); } });
      racks.forEach(r => { const p = r.g.position; addCable('fiber', [[NX, 128, COREZ], [NX, 290, COREZ], [(NX + p.x) / 2, 305, (COREZ + p.z) / 2], [p.x, 290, p.z], [p.x, 204, p.z]], 1.6);
        addCable('dac', [[p.x + 26, 200, p.z + 44], [p.x + 30, 120, p.z + 48], [p.x + 26, 26, p.z + 44]], 1.3);
        addCable('power', [[SXp, 4, 90], [SXp - 60, 4, p.z + 60], [p.x + 40, 4, p.z + 60], [p.x + 30, 4, p.z - 30]], 2); });
      addCable('power', [[SXp, 4, 90], [(SXp + NX) / 2, 4, D2 + 80], [NX + 40, 4, NZ + 60], [NX + 30, 4, NZ - 30]], 2);
      addCable('fiber', [[NX, 128, COREZ], [NX, 290, COREZ], [(NX + SXp) / 2, 310, -40], [SXp, 290, -70], [SXp, 214, -70]], 1.6);
      (cableSets.fiber || []).forEach(({ cv }, k) => { for (let q = 0; q < 2; q++) { const m = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: 0x3fc9c9 })); scene.add(m); packets.push({ m, c: cv, t: Math.random(), sp: .2 + Math.random() * .2 }); } });
      // highlight helpers
      let hl = new Set(), labelsOn = false;
      const setHL = (ids = [], cablesOnly) => { hl = new Set(ids); Object.entries(devs).forEach(([id, d]) => { const on = hl.has(id); d.rings.forEach(r => r.visible = on); d.labels.forEach(l => l.visible = on || (labelsOn && id !== 'tor')); });
        Object.entries(cableSets).forEach(([id, arr]) => arr.forEach(({ m }) => m.material.opacity = (!cablesOnly || cablesOnly.includes(id)) ? 1 : .12)); };
      const showLabels = on => { labelsOn = on; setHL([...hl]); };
      // journey packet
      const jp = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 12), new THREE.MeshBasicMaterial({ color: 0xe8c468 })); jp.visible = false; scene.add(jp);
      const jpGlow = new THREE.Mesh(new THREE.SphereGeometry(16, 16, 12), new THREE.MeshBasicMaterial({ color: 0xe8c468, transparent: true, opacity: .25, depthWrite: false })); jp.add(jpGlow);
      const J = { on: false, i: 0, from: null, to: null, k: 1, auto: null };
      const H = { i: 0, from: null, to: null, k: 1, auto: null, reads: 7, arrived: 0, st: {}, prev: {} };
      // monitoring: dashed telemetry lines from every device in the data centre to the ops rack, with metric dots flowing in
      const opsR = racks.find(r => r.it.id === 'ops'), tele = [];
      if (opsR) { const o = opsR.g.position.clone().setY(225);
        ['router', 'firewall', 'lb', 'core', 'storage', 'ups', 'rack:web', 'rack:app', 'rack:db'].forEach(id => { const d = devs[id]; if (!d) return; const a = d.pos.clone().setY(Math.max(d.pos.y, 150)), mid = a.clone().lerp(o, .5).setY(360);
          const cv = new THREE.QuadraticBezierCurve3(a, mid, o), geo = new THREE.BufferGeometry().setFromPoints(cv.getPoints(30)), ln = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: 0x3daee9, dashSize: 8, gapSize: 6, transparent: true, opacity: .35 })); ln.computeLineDistances(); scene.add(ln);
          const dot = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3daee9 })); scene.add(dot); tele.push({ ln, dot, cv, t: Math.random() }); }); }
      // Break it: red pulsing markers on failed parts, turning green once the design has recovered
      const failMarks = []; const clearFail = () => { failMarks.splice(0).forEach(m => { scene.remove(m.ring); scene.remove(m.lb); }); };
      const markFail = ids => { clearFail(); ids.forEach(id => { const d = devs[id]; if (!d) return;
        const ring = new THREE.Mesh(new THREE.RingGeometry(58, 66, 40), new THREE.MeshBasicMaterial({ color: 0xf06a5a, transparent: true, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(d.pos.x, 3, d.pos.z - 40 * (id.startsWith('rack:') ? 1 : 0)); scene.add(ring);
        const lb = sprite('💥 FAILED', null, '#f06a5a', 90); lb.position.set(d.pos.x, Math.max(d.pos.y, 120) + 150, d.pos.z); scene.add(lb); failMarks.push({ ring, lb, ok: false }); }); };
      const recoverFail = () => failMarks.forEach(m => { m.ok = true; m.ring.material.color.setHex(0x57d98b); scene.remove(m.lb); m.lb = sprite('✅ RECOVERED', null, '#57d98b', 100); m.lb.position.copy(m.ring.position).setY(260); scene.add(m.lb); });
      const teleOn = on => tele.forEach(x => { x.ln.material.opacity = on ? .95 : .35; x.dot.scale.setScalar(on ? 1.8 : 1); });
      // OSI towers: sender (your laptop) and receiver (the server), a packet wraps / unwraps on the way
      const ep = new THREE.Group(); scene.add(ep); const epCore = new THREE.Mesh(new THREE.BoxGeometry(14, 10, 14), new THREE.MeshBasicMaterial({ color: 0xe8c468 })); ep.add(epCore);
      const shells = L.osi.slice().sort((a, b) => b.n - a.n).map((o, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(18 + k * 6, 13 + k * 2.4, 18 + k * 6), new THREE.MeshBasicMaterial({ color: o.color, transparent: true, opacity: .28, depthWrite: false })); m.userData.n = o.n; m.visible = false; ep.add(m); return m; });
      ep.visible = false; const E = { sel: 0 };


      /* Kubi: low-poly shiba patrolling the aisle */
      const kubi = new THREE.Group(); const fur = new THREE.MeshLambertMaterial({ color: 0xe8a05c }), cream = new THREE.MeshLambertMaterial({ color: 0xfff4e6 }), ink = new THREE.MeshBasicMaterial({ color: 0x111111 });
      const kb = (m, sx, sy, sz, x, y, z, p = kubi) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); p.add(b); return b; };
      kb(fur, 30, 14, 14, 0, 16, 0); kb(cream, 22, 6, 12, 0, 10, 0); const head = new THREE.Group(); head.position.set(18, 26, 0); kubi.add(head);
      kb(fur, 14, 13, 13, 0, 0, 0, head); kb(cream, 7, 6, 9, 8, -3, 0, head); kb(ink, 2, 2, 3, 12, -1, 0, head); kb(ink, 1, 2, 2, 7, 3, 4, head); kb(ink, 1, 2, 2, 7, 3, -4, head);
      [-4, 4].forEach(z => { const e = kb(fur, 4, 7, 4, -2, 9, z, head); e.rotation.x = z > 0 ? -.2 : .2; });
      const tail = kb(fur, 4, 4, 12, -17, 24, 0); tail.rotation.x = .6; const legs = [[10, 6], [10, -6], [-10, 6], [-10, -6]].map(([x, z]) => kb(fur, 4, 10, 4, x, 5, z));
      const headset = new THREE.Mesh(new THREE.TorusGeometry(8, 1, 6, 12, Math.PI), new THREE.MeshLambertMaterial({ color: 0x303030 })); headset.rotation.y = Math.PI / 2; headset.position.set(0, 3, 0); head.add(headset);
      kubi.scale.setScalar(1.4); scene.add(kubi);
      const hall = { w: cols * SX / 2 + 40, d: rows * SZ / 2 + 40 }, kubiHit = new THREE.Mesh(new THREE.BoxGeometry(60, 50, 40), new THREE.MeshBasicMaterial({ visible: false })); kubiHit.position.y = 22; kubi.add(kubiHit);
      let kubiT = 0, kubiSit = 0;

      /* camera: custom orbit + fly-to */
      const orbit = { tx: -380, ty: 90, tz: 60, r: 1500, th: .5, ph: 1.05 }, cur = { ...orbit }; let focus = -1, drag = null, moved = 0;
      const place = () => { const R = cur.r * Math.max(1, (focus < 0 ? .9 : .55) / (cam.aspect || 1)); cam.position.set(cur.tx + R * Math.sin(cur.ph) * Math.sin(cur.th), cur.ty + R * Math.cos(cur.ph), cur.tz + R * Math.sin(cur.ph) * Math.cos(cur.th)); cam.lookAt(cur.tx, cur.ty, cur.tz); };
      const el = renderer.domElement, ray = new THREE.Raycaster(), mp = new THREE.Vector2();
      const pick = e => { const r = el.getBoundingClientRect(); mp.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(mp, cam); const h = ray.intersectObjects([...hits, kubiHit, ...infraHits])[0]; if (!h) return null; if (h.object === kubiHit) return 'kubi'; const u = h.object.userData; return u.i !== undefined ? u.i : u.dev ? { dev: u.dev } : u.cable ? { cable: u.cable } : u.osi ? { osi: u.osi } : null; };
      let pinch = null; const pts = new Map();
      el.addEventListener('pointerdown', e => { pts.set(e.pointerId, e); el.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY }; moved = 0; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); } });
      el.addEventListener('pointermove', e => {
        if (pts.has(e.pointerId)) pts.set(e.pointerId, e);
        if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); orbit.r = Math.max(250, Math.min(2200, orbit.r * pinch / d)); pinch = d; moved = 99; return; }
        if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved += Math.abs(dx) + Math.abs(dy); drag = { x: e.clientX, y: e.clientY }; if (focus < 0) { orbit.th -= dx * .006; orbit.ph = Math.max(.35, Math.min(1.45, orbit.ph - dy * .005)); } return; }
        const p = pick(e); racks.forEach((r, i) => r.hover = p === i ? 1 : 0); Object.values(devs).forEach(d => d.hov = 0); if (p && p.dev && devs[p.dev]) devs[p.dev].hov = 1; el.style.cursor = p !== null ? 'pointer' : 'grab';
        if (p !== null && focus < 0) { const r = el.getBoundingClientRect(); tip.textContent = p === 'kubi' ? '🐕 Kubi (on patrol): click to pet' : p.dev ? `${(L.devices[p.dev] || {}).icon || ''} ${(L.devices[p.dev] || {}).name || p.dev} ${(L.devices[p.dev] || {}).layer ? ` · OSI L${L.devices[p.dev].layer}` : ''}: click to learn` : p.osi ? `🧱 L${p.osi} ${osiOf(p.osi).name}: click to learn` : p.cable ? `🔌 ${cab(p.cable).name}: click for specs` : `${racks[p].it.icon} ${racks[p].it.name}: click to open`; tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 240) + 'px'; tip.style.top = (e.clientY - r.top + 14) + 'px'; tip.classList.remove('hidden'); } else tip.classList.add('hidden');
      });
      el.addEventListener('pointerup', e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (drag && moved < 6) { const p = pick(e); if (p === 'kubi') petKubi(); else if (p && p.dev) showDev(p.dev); else if (p && p.cable) showCable(p.cable); else if (p !== null) openRack(p); else if (focus >= 0) closeRack(); } drag = null; });
      el.addEventListener('pointerleave', () => tip.classList.add('hidden'));
      el.addEventListener('wheel', e => { e.preventDefault(); if (focus < 0) orbit.r = Math.max(250, Math.min(2200, orbit.r * (1 + e.deltaY * .001))); }, { passive: false });
      const petKubi = () => { kubiSit = 2.5; OS.say(OS.rand(['Woof! The servers are fine. I checked. 🐾', 'You found me! I guard the cold aisle.', '*wags at 99.9% uptime*'])); OS.notify('kubi', 'Kubi received 1 pet. Morale: maximum.', '🐕'); };
      function openRack(i) {
        setMode(null); lcard.classList.add('hidden'); racks.forEach((r, k) => r.want = k === i ? 1 : 0); focus = i; const p = racks[i].g.position;
        Object.assign(orbit, { tx: p.x + (mob ? 0 : 55), ty: 125, tz: p.z, r: mob ? 600 : 520, th: .42, ph: 1.3 });
        const it = racks[i].it; backBtn.classList.remove('hidden'); hint.classList.add('hidden'); tip.classList.add('hidden');
        const AN = (window.LEARN || {}).anatomy || [];
        panel.innerHTML = `<div class="flex items-center gap-2"><span class="text-3xl">${it.icon}</span><span class="chip !text-[10px]" style="color:${it.col}">${esc(it.sub)}</span></div><h2 class="text-xl font-extrabold mt-1">${esc(it.name)}</h2>
          <p class="mt-2 text-sub">${it.what}</p><ul class="mt-3 space-y-1">${it.facts.map(f => `<li class="flex gap-2"><span class="text-teal">›</span>${f}</li>`).join('')}</ul>
          <div class="mt-4 font-mono text-[11px] text-mauve">in this rack (top → bottom)</div><div class="mt-1 space-y-1">${it.units.map((u, k) => `<div class="rounded-lg bg-surface/60 px-2 py-1 font-mono text-[11px]"><span class="text-overlay">U${String(40 - k * 2).padStart(2, '0')}</span> ${esc(u)}</div>`).join('')}</div>
          <div class="mt-4 font-mono text-[11px] text-mauve">inside one server</div><div class="mt-1 grid grid-cols-2 gap-1.5">${AN.map(([ic, t, d]) => `<div class="rounded-lg bg-surface/60 p-2"><b>${ic} ${t}</b><div class="text-overlay text-[11px]">${d}</div></div>`).join('')}</div>
          <div class="mt-3 text-overlay text-[11px]">every rack has a 🔀 top-of-rack switch and A + B power feeds. Try 📦 Packet journey below.</div>`;
        panel.classList.remove('translate-x-full'); if (mob) panel.style.top = '45%', panel.style.height = '55%';
        OS.log(`opened rack: ${esc(it.name)}`);
      }
      function closeRack() { racks.forEach(r => r.want = 0); focus = -1; Object.assign(orbit, { tx: -380, ty: 90, tz: 60, r: 1500, ph: 1.05 }); panel.classList.add('translate-x-full'); backBtn.classList.add('hidden'); }
      backBtn.onclick = closeRack;
      const esc2 = e => { if (!OS.isActive('rack')) return; if (e.key === 'Escape') { if (focus >= 0) closeRack(); else if (mode) setMode(null, true); } if (mode === 'hops' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { stopHop(); hopStep(H.i + (e.key === 'ArrowRight' ? 1 : -1)); } if (mode === 'journey' && e.key === 'ArrowRight') { stopAuto(); journeyStep(J.i + 1); } if (mode === 'journey' && e.key === 'ArrowLeft') { stopAuto(); journeyStep(J.i - 1); } }; addEventListener('keydown', esc2);

      /* ---------- learning UI: info cards, packet journey, OSI tower, cables legend ---------- */
      const cab = id => L.cables.find(c => c.id === id) || { name: id, color: '#888', speed: '', reach: '', use: '' };
      const osiOf = n => L.osi.find(o => o.n === n) || {};
      const badge = n => { const o = osiOf(n); return `<span class="inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-bold text-crust" style="background:${o.color}">L${n} ${o.name || ''}</span>`; };
      const closeX = `<button data-lx class="float-right text-overlay hover:text-text px-1">✕</button>`;
      let mode = null;
      const card = html => { lcard.innerHTML = closeX + html; lcard.classList.remove('hidden'); lcard.querySelector('[data-lx]').onclick = () => setMode(null, true); };
      const flyTo = (pos, r = 520) => { if (focus >= 0) { racks.forEach(x => x.want = 0); focus = -1; panel.classList.add('translate-x-full'); backBtn.classList.add('hidden'); } const th = Math.max(-1, Math.min(1, pos.x / (W2 + 300))) * .9; let d = (th - orbit.th) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; const nth = orbit.th + d, off = mob ? 0 : r * .3; Object.assign(orbit, { tx: pos.x - Math.cos(nth) * off, ty: Math.min(170, Math.max(80, pos.y)) - (mob ? 70 : 0), tz: pos.z + Math.sin(nth) * off, r, ph: 1.2, th: nth }); };
      function showDev(id) { const d = L.devices[id]; if (!d) return; setMode('dev'); setHL([id]); if (devs[id]) flyTo(devs[id].pos, 560);
        const lays = L.osi.filter(o => o.devices.includes(id)).map(o => o.n); if (d.layer && !lays.includes(d.layer)) lays.push(d.layer);
        card(`<div class="flex items-center gap-2"><span class="text-2xl">${d.icon}</span><b class="text-[15px]">${esc(d.name)}</b></div><div class="mt-1 flex flex-wrap gap-1">${lays.length ? lays.sort((a, b) => b - a).map(badge).join('') : '<span class="chip !text-[10px]">infrastructure · keeps the OSI stack alive</span>'}</div>
          <p class="mt-2 text-sub">${d.what}</p><ul class="mt-2 space-y-1">${d.facts.map(f => `<li class="flex gap-2"><span class="text-teal">›</span>${f}</li>`).join('')}</ul>
          <div class="mt-2 text-overlay text-[11px]">tip: try 📦 Packet journey to see where it sits in a real request</div>`); OS.log(`learned: ${d.name}`); }
      function showCable(id) { const c = cab(id); setMode('cables', false, id);
        card(`<div class="flex items-center gap-2"><span class="w-6 h-2 rounded" style="background:${c.color}"></span><b class="text-[15px]">${esc(c.name)}</b></div>
          <div class="mt-2 grid grid-cols-2 gap-2"><div class="rounded-lg bg-surface/60 p-2"><div class="text-overlay text-[10px]">SPEED</div><b>${c.speed}</b></div><div class="rounded-lg bg-surface/60 p-2"><div class="text-overlay text-[10px]">REACH</div><b>${c.reach}</b></div></div>
          <p class="mt-2 text-sub">${c.use}</p>${legend(id)}`); bindLegend(); }
      const legend = sel => `<div class="mt-3 font-mono text-[10px] text-overlay">CABLES IN THIS ROOM · click one</div><div class="mt-1 flex flex-wrap gap-1">${L.cables.map(c => `<button data-cab="${c.id}" class="chip !text-[10px] ${sel === c.id ? '!ring-1 !ring-text' : ''}"><span class="inline-block w-3 h-1.5 rounded mr-1" style="background:${c.color}"></span>${esc(c.name.split(' (')[0])}</button>`).join('')}</div>`;
      const bindLegend = () => lcard.querySelectorAll('[data-cab]').forEach(b => b.onclick = () => showCable(b.dataset.cab));


      /* hop by hop: the same request as real headers, device by device */
      const HB = L.hopBytes || {};
      const hopRows = (st, ch, reads) => { const row = (n, name, body, keys) => { const o = osiOf(n), on = n <= reads, hot = keys.some(k => ch.has(k));
          return `<div class="flex items-stretch rounded overflow-hidden ${on ? '' : 'opacity-35'}" style="background:${o.color}1f"><div class="w-12 shrink-0 font-mono text-[10px] font-bold text-crust px-1 py-1 flex flex-col justify-center" style="background:${o.color}">L${n}<span class="font-normal text-[9px]">${on ? '👁 read' : 'skip'}</span></div><div class="px-2 py-1 min-w-0 flex-1"><div class="flex justify-between gap-1"><b style="color:${o.color}">${name}</b>${hot ? '<span class="text-[9px] font-mono text-yellow">✎ changed</span>' : ''}</div><div class="font-mono text-[10px] leading-snug break-words">${body}</div></div></div>`; };
        const f = (k, v) => `<span class="${ch.has(k) ? 'bg-yellow/25 text-yellow rounded px-0.5' : 'text-sub'}">${esc(String(v ?? ''))}</span>`;
        return `<div class="space-y-0.5">${[
          row(1, 'Signal', f('l1', st.l1), ['l1']),
          row(2, f('l2t', st.l2t) + ' frame', `${f('l2s', st.l2s)} → ${f('l2d', st.l2d)}`, ['l2t', 'l2s', 'l2d']),
          row(3, 'IP packet', `${f('l3s', st.l3s)} → ${f('l3d', st.l3d)} · TTL ${f('ttl', st.ttl)}`, ['l3s', 'l3d', 'ttl']),
          row(4, 'TCP segment', `ports ${f('l4', st.l4)}`, ['l4']),
          row(6, 'TLS (L5–6)', f('l6', st.l6), ['l6']),
          row(7, 'HTTP data', f('l7', st.l7), ['l7'])].join('')}</div>`; };
      function hopSheet() { const hs = L.hops || [];
        return `<table class="w-full mt-2 text-[10.5px] border-separate border-spacing-y-0.5"><tr class="text-overlay text-left"><th>layer</th><th>adds</th><th>protocols</th><th>who reads up to here</th></tr>${L.osi.slice().sort((a, b) => b.n - a.n).map(o => { const who = [...new Set(hs.filter(h => h.reads === o.n).map(h => info(h.at).name || h.at))];
          return `<tr style="background:${o.color}1f"><td class="px-1 font-bold whitespace-nowrap" style="color:${o.color}">L${o.n} ${o.name}</td><td class="px-1 text-overlay">${o.pdu}${HB[o.n] ? `<br>${HB[o.n]}` : ''}</td><td class="px-1">${o.protocols.slice(0, 3).join(', ')}</td><td class="px-1">${who.join(', ') || `<span class="text-overlay">${o.n === 1 ? 'every device (cables and patch panels are pure L1)' : 'endpoints and proxies, as part of L7 work'}</span>`}</td></tr>`; }).join('')}</table>
          <div class="mt-2 rounded-lg bg-mauve/15 border border-mauve/30 p-2"><b class="text-mauve">Interview takeaways</b><ul class="mt-1 space-y-0.5 list-disc pl-4"><li>Switch = L2 (MAC), router = L3 (IP), firewall = L4 (ports), load balancer / CDN / proxy = L7.</li><li>MACs change at every hop; IPs stay end to end, except where NAT or a proxy starts a new connection.</li><li>TTL drops by 1 per router; traceroute uses that.</li><li>Every proxy (CDN, LB) means a separate TCP + TLS connection, so the real client IP travels in X-Forwarded-For.</li></ul></div>`; }
      function hopStep(i) { const hs = L.hops || []; if (!hs.length) return; const N = hs.length + 1; i = (i + N) % N; if (mode !== 'hops') setMode('hops'); H.i = i;
        lcard.style.maxHeight = mob ? '50vh' : '64vh'; if (!mob) lcard.style.width = i === hs.length ? '560px' : '440px';
        const head = `<div class="flex items-center justify-between"><b class="text-[14px]">🧬 Hop by hop: what each device reads and rewrites</b><span class="font-mono text-overlay text-[11px] mr-2">${i + 1}/${N}</span></div><div class="mt-1 h-1 rounded bg-surface overflow-hidden"><div class="h-full bg-yellow" style="width:${(i + 1) / N * 100}%"></div></div>`;
        const nav = `<div class="mt-3 flex gap-1 flex-wrap"><button data-h="-1" class="chip">← prev</button><button data-h="0" class="chip">${H.auto ? '⏸ pause' : '▶ autoplay'}</button><button data-h="1" class="chip !bg-yellow !text-crust font-bold">next →</button></div>`;
        const bind = () => lcard.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { const v = b.dataset.h; if (+v) { stopHop(); hopStep(H.i + +v); } else { if (H.auto) { stopHop(); hopStep(H.i); } else { H.auto = setInterval(() => hopStep(H.i + 1), 7000); hopStep(H.i); } } });
        if (i === hs.length) { setHL(hs.map(h => h.at).filter(a => devs[a])); Object.assign(orbit, { tx: -380, ty: 90, tz: 60, r: 1500, ph: 1.05 }); H.reads = 7;
          card(head + `<div class="mt-2 font-bold">📋 Cheat sheet: layers, protocols and devices</div>${hopSheet()}` + nav); return bind(); }
        const st = {}; hs.slice(0, i + 1).forEach(h => Object.assign(st, h.set)); const prev = {}; hs.slice(0, i).forEach(h => Object.assign(prev, h.set));
        const ch = new Set(i === 0 ? [] : Object.keys(hs[i].set).filter(k => prev[k] !== st[k])); const h = hs[i], d = devs[h.at] || devs.user;
        H.reads = h.reads; H.from = ep.position.clone(); H.to = d.pos.clone().add(new THREE.Vector3(0, 40, 10)); H.k = i === 0 ? .99 : 0; H.arrived = 0; if (i === 0) H.from = H.to.clone();
        setHL([h.at]); flyTo(d.pos, ['user', 'homerouter', 'isp', 'backbone', 'cdn'].includes(h.at) ? 640 : 560);
        const kind = h.reads === 7 ? (i === 0 ? 'builds all 7 layers' : 'opens all 7 layers') : `opens up to L${h.reads}`;
        card(head + `<div class="mt-2 flex items-center gap-2"><span class="text-xl">${info(h.at).icon || '📍'}</span><b class="text-[14px]">${esc(h.title)}</b><span class="ml-auto chip !text-[10px] !text-yellow whitespace-nowrap">${kind}</span></div>
          <div class="mt-1 flex flex-wrap gap-1">${h.proto.map(x => `<span class="chip !text-[10px]">${esc(x)}</span>`).join('')}</div>
          <div class="mt-2 flex justify-between text-overlay text-[10px]"><span>the packet as it leaves this device (outside → inside)</span><span>${ch.size ? `<span class="text-yellow">${ch.size} field${ch.size > 1 ? 's' : ''} changed</span>` : i ? 'nothing changed' : ''}</span></div>
          ${hopRows(st, ch, h.reads)}
          <p class="mt-2 text-sub">${esc(h.text)}</p>` + nav); bind(); }
      const stopHop = () => { clearInterval(H.auto); H.auto = null; };
      function journeyStep(i) { const js = L.journey; J.i = (i + js.length) % js.length; const st = js[J.i], d = devs[st.at] || devs.user; teleOn(st.at === 'rack:ops');
        J.from = jp.visible ? jp.position.clone() : d.pos.clone(); J.to = d.pos.clone().add(new THREE.Vector3(0, 30, 10)); J.k = 0; jp.visible = true; setHL([st.at]); flyTo(d.pos, ['user', 'homerouter', 'isp', 'dns', 'backbone', 'cdn'].includes(st.at) ? 640 : st.at === 'rack:ops' ? 900 : 560);
        card(`<div class="flex items-center justify-between"><b class="text-[14px]">📦 Packet journey: your laptop → our servers → back</b><span class="font-mono text-overlay text-[11px] mr-2">${J.i + 1}/${js.length}</span></div>
          <div class="mt-1 h-1 rounded bg-surface overflow-hidden"><div class="h-full bg-yellow" style="width:${(J.i + 1) / js.length * 100}%"></div></div>
          <div class="mt-2 flex items-center gap-2"><span class="text-xl">${info(st.at).icon || '📍'}</span><b class="text-[14px]">${esc(st.title)}</b><span class="ml-auto chip !text-[10px] ${st.dir === 'back' ? '!text-green' : '!text-blue'}">${st.dir === 'back' ? '↩ response' : '→ request'}</span></div>
          <div class="mt-1 flex flex-wrap gap-1">${st.layers.map(badge).join('')}<span class="chip !text-[10px] !text-yellow">${esc(st.proto)}</span></div>
          <p class="mt-2 text-sub">${st.text}</p>
          <div class="mt-3 flex gap-1"><button data-j="-1" class="chip">← prev</button><button data-j="0" class="chip">${J.auto ? '⏸ pause' : '▶ autoplay'}</button><button data-j="1" class="chip !bg-yellow !text-crust font-bold">next →</button></div>`);
        lcard.querySelectorAll('[data-j]').forEach(b => b.onclick = () => { const v = +b.dataset.j; if (v) { stopAuto(); journeyStep(J.i + v); } else { J.auto ? stopAuto() : (J.auto = setInterval(() => journeyStep(J.i + 1), 6500)); journeyStep(J.i); } }); }
      const stopAuto = () => { clearInterval(J.auto); J.auto = null; };
      const info = id => L.devices[id] || ((L.racks || []).find(r => 'rack:' + r.id === id)) || {};
      let brkT = [];
      const stopBrk = () => { brkT.forEach(clearTimeout); brkT = []; };
      function breakMenu() { setMode('break'); clearFail();
        card(`<b class="text-[14px]">🔥 Break it: how the design survives failure</b><div class="text-overlay text-[11px]">Pick something to break. Watch what fails, how it is detected and what keeps users online. This is what system-design interviews ask about.</div>
          <div class="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1">${(L.failures || []).map(f => `<button data-f="${f.id}" class="text-left rounded-lg bg-surface/60 hover:bg-red/20 px-2 py-1.5 text-[12px]">${f.icon} ${esc(f.title)}</button>`).join('')}</div>`);
        lcard.querySelectorAll('[data-f]').forEach(x => x.onclick = () => breakIt(x.dataset.f)); }
      function breakIt(id) { const f = (L.failures || []).find(x => x.id === id); if (!f) return; stopBrk(); setMode('break'); markFail(f.at); setHL(f.at); teleOn(true);
        const d = devs[f.at[0]]; if (d) flyTo(d.pos, f.at.length > 1 ? 900 : 620);
        card(`<div class="flex items-center gap-2"><span class="text-xl">${f.icon}</span><b class="text-[14px]">${esc(f.title)}</b></div>
          <p class="mt-1 text-red/90 text-[12px]">💥 ${esc(f.symptom)}</p>
          <div class="mt-2 font-mono text-[10px] text-overlay">WHAT HAPPENS</div><ol data-tl class="mt-1 space-y-1 text-[12px]">${f.timeline.map(t => `<li class="opacity-20 transition-opacity duration-500 flex gap-2"><span class="text-yellow">▸</span>${esc(t)}</li>`).join('')}</ol>
          <div data-after class="opacity-0 transition-opacity duration-500"><div class="mt-2 font-mono text-[10px] text-overlay">THE DESIGN THAT SAVES YOU</div><ul class="mt-1 space-y-0.5 text-[12px]">${f.design.map(x => `<li class="flex gap-2"><span class="text-green">✓</span>${esc(x)}</li>`).join('')}</ul>
          <div class="mt-2 flex gap-2 font-mono text-[11px]"><span class="chip">RTO: ${esc(f.rto)}</span><span class="chip">RPO: ${esc(f.rpo)}</span></div>
          <div class="mt-2 rounded-lg bg-mauve/15 border border-mauve/30 p-2 text-[12px]"><b class="text-mauve">Interview takeaway:</b> ${esc(f.line)}</div></div>
          <div class="mt-3 flex gap-1 flex-wrap"><button data-bm class="chip">← all failures</button><button data-again class="chip">↻ replay</button></div>`);
        const lis = [...lcard.querySelectorAll('[data-tl] li')];
        lis.forEach((li, k) => brkT.push(setTimeout(() => { li.classList.remove('opacity-20'); if (k === lis.length - 1) { recoverFail(); lcard.querySelector('[data-after]').classList.remove('opacity-0'); } }, 700 + k * 1300)));
        lcard.querySelector('[data-bm]').onclick = () => { stopBrk(); breakMenu(); }; lcard.querySelector('[data-again]').onclick = () => breakIt(id); OS.log(`broke: ${f.title}`); }
      function setMode(m, close, cableSel) { if (m !== 'break') { stopBrk(); clearFail(); } if (m !== 'journey') { stopAuto(); jp.visible = false; teleOn(false); } if (m !== 'hops') { stopHop(); lcard.style.maxHeight = ''; lcard.style.width = ''; } if (!m || m === 'dev' || m === 'cables') E.sel = 0; mode = m;
        modesEl.querySelectorAll('[data-mode]').forEach(b => { const on = b.dataset.mode === m || (b.dataset.mode === 'labels' && labelsOn); b.style.cssText = ''; if (on) { b.style.setProperty('background', '#3daee9', 'important'); b.style.setProperty('color', '#111111', 'important'); b.style.fontWeight = '700'; } });
        if (m === 'cables') setHL([], cableSel ? [cableSel] : null); else if (!m) setHL([]);
        if (close) { lcard.classList.add('hidden'); Object.assign(orbit, { tx: -380, ty: 90, tz: 60, r: 1500, ph: 1.05 }); } }
      modesEl.classList.remove('hidden');
      modesEl.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { const m = b.dataset.mode;
        if (m === 'labels') { showLabels(!labelsOn); return setMode(mode); }
        if (mode === m) return setMode(null, true);
        if (m === 'journey') { setMode('journey'); journeyStep(0); }
        else if (m === 'hops') hopStep(0);
        else if (m === 'break') breakMenu();
        else if (m === 'cables') { setMode('cables'); card(`<b class="text-[14px]">🔌 Cable types</b><div class="text-overlay text-[11px]">Every cable here is colour-coded. Click a type (or a cable in the room) to see speed, reach and where it's used.</div>${legend()}`); bindLegend(); } });
      if (!mob) showLabels(true);

      /* loop */
      hint.textContent = 'drag to orbit · zoom · click anything to learn · try 📦 journey and 🔥 break it';
      let last = performance.now();
      const fit = () => { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; const s = renderer.getSize(new THREE.Vector2()); if (s.x !== w || s.y !== h) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } };
      const frame = t => {
        const dt = Math.max(0, Math.min(.05, (t - last) / 1000)); last = Math.max(last, t); fit();
        if (focus < 0 && !drag) orbit.th += dt * .05;
        ['tx', 'ty', 'tz', 'r', 'th', 'ph'].forEach(k => cur[k] += (orbit[k] - cur[k]) * Math.min(1, dt * 4)); place();
        racks.forEach(r => { r.open += (r.want - r.open) * Math.min(1, dt * 5); r.hinge.rotation.y = -r.open * 1.9;
          r.units.forEach((u, k) => { const target = r.open > .6 ? Math.min(1, (r.open - .6) * 2.5 - k * .04) : 0; u.out += (Math.max(0, target) - u.out) * Math.min(1, dt * 6); u.g.position.z = u.out * 46; if (u.label) u.label.visible = u.out > .5; });
          r.glow.material.opacity = .14 + r.hover * .2 + r.open * .2 + Math.sin(t / 600) * .03; r.label.visible = focus < 0 || racks[focus] === r; r.label.position.y = 252 + r.hover * 8 + Math.sin(t / 700 + r.g.position.x) * 3; });
        ledMats.forEach(l => { const on = Math.sin(t / 1000 * l.sp + l.ph) > -.2; l.m.color.copy(l.base).multiplyScalar(on ? 1 : .25); });
        packets.forEach(p => { p.t = (p.t + dt * p.sp) % 1; p.m.position.copy(p.c.getPointAt(p.t)); });
        globe.rotation.y += dt * .3; beacon.material.color.setHex(Math.sin(t / 300) > 0 ? 0xf06a5a : 0x454545);
        wifi.forEach((w, k) => w.material.opacity = .25 + .6 * Math.max(0, Math.sin(t / 250 - k * .9)));
        failMarks.forEach(m => { const k = 1 + Math.sin(t / (m.ok ? 400 : 140)) * .12; m.ring.scale.set(k, k, k); });
        tele.forEach(x => { x.t = (x.t + dt * .25) % 1; x.dot.position.copy(x.cv.getPoint(x.t)); });
        ep.visible = mode === 'hops' && !!H.to;
        if (mode === 'hops' && H.to) { H.k = Math.min(1, H.k + dt * 1.1); const hk = H.k * H.k * (3 - 2 * H.k); ep.position.lerpVectors(H.from, H.to, hk); ep.position.y += Math.sin(hk * Math.PI) * 70; ep.scale.setScalar(1.5);
          if (H.k >= 1) { H.arrived += dt; const ph = H.arrived % 3.2, open = ph > .3 && ph < 1.9; shells.forEach(m => m.visible = !open || m.userData.n > H.reads); E.sel = open ? H.reads : 0; } else { shells.forEach(m => m.visible = true); E.sel = 0; } }

        ep.rotation.y += dt * .8; 
        Object.values(devs).forEach(d => d.rings.forEach(r => { r.scale.setScalar(1 + Math.sin(t / 250) * .08); r.material.opacity = .6 + Math.sin(t / 250) * .3; }));
        if (jp.visible && J.to) { J.k = Math.min(1, J.k + dt * 1.4); const e2 = J.k * J.k * (3 - 2 * J.k); jp.position.lerpVectors(J.from, J.to, e2); jp.position.y += Math.sin(e2 * Math.PI) * 80; jpGlow.scale.setScalar(1 + Math.sin(t / 120) * .25); }
        // Kubi walks a loop around the hall, sits when petted
        if (kubiSit > 0) { kubiSit -= dt; tail.rotation.y = Math.sin(t / 60) * .9; legs.forEach(l => l.rotation.z = 0); head.rotation.z = Math.sin(t / 200) * .1; }
        else { kubiT += dt * .05; const a = kubiT * Math.PI * 2, x = Math.cos(a) * hall.w, z = Math.sin(a) * hall.d; kubi.position.set(x, 0, z); kubi.rotation.y = -Math.atan2(Math.cos(a) * hall.d, -Math.sin(a) * hall.w);
          legs.forEach((l, k) => l.rotation.z = Math.sin(t / 90 + (k % 2) * Math.PI) * .5); tail.rotation.y = Math.sin(t / 120) * .5; }
        renderer.render(scene, cam);
      };
      renderer.setAnimationLoop(t => { if (!alive) return; if (!win.classList.contains('min')) frame(t); });
      win._room = { hopStep, breakIt, open: openRack, close: closeRack, showDev, showCable, journeyStep, setMode, frame: t => frame(t ?? performance.now()), racks };
      cleanup = () => { stopAuto(); stopBrk(); stopHop(); renderer.setAnimationLoop(null); removeEventListener('keydown', esc2); renderer.dispose(); scene.traverse(o => { o.geometry && o.geometry.dispose(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => { x.map && x.map.dispose(); x.dispose(); }); }); };
    }
  } });
