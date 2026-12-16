/* Port Azura — core helpers: random numbers, canvas textures, sound, input, particles. */
(() => {
const Z = OS.AZ = OS.AZ || {};

/* ---------- math ---------- */
Z.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
Z.lerp = (a, b, t) => a + (b - a) * t;
Z.wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
Z.rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
Z.pick = (r, arr) => arr[Math.floor(r() * arr.length)];
Z.dist2 = (ax, az, bx, bz) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz);
Z.money = n => '$' + Math.round(n).toLocaleString('en-US');

/* ---------- canvas textures ---------- */
Z.textures = (THREE, renderer) => {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = (w, h, draw, srgb = true) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
    return t;
  };
  const r = Z.rng(7);
  const speckle = (g, w, h, n, cols, a0, a1, s0, s1) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.globalAlpha = a0 + r() * (a1 - a0); const s = s0 + r() * (s1 - s0); g.fillRect(r() * w, r() * h, s, s); } g.globalAlpha = 1; };
  const T = {};
  T.asphalt = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#3b3b40'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 26000, ['#55555b', '#2a2a2e', '#47474c'], .1, .5, .7, 2.2);
    // patches + cracks so the road isn't a flat grey sheet
    for (let i = 0; i < 9; i++) { g.fillStyle = r() < .5 ? '#33333a' : '#45454a'; g.globalAlpha = .35; g.fillRect(r() * w, r() * h, 30 + r() * 90, 20 + r() * 60); }
    g.globalAlpha = .5; g.strokeStyle = '#26262a'; g.lineWidth = 1;
    for (let i = 0; i < 14; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - .5) * 30; y += (r() - .5) * 30; g.lineTo(x, y); } g.stroke(); }
    g.globalAlpha = 1;
  });
  T.sidewalk = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#a9a49b'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 5000, ['#8f8a82', '#bdb8ae'], .1, .4, 1, 2);
    g.strokeStyle = '#7d786f'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); }
  });
  T.grass = tex(256, 256, (g, w, h) => { g.fillStyle = '#4c8a3c'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, ['#3b7330', '#5fa24a', '#2f5f27'], .2, .6, 1, 3); });
  T.sand = tex(256, 256, (g, w, h) => { g.fillStyle = '#e2cf9e'; g.fillRect(0, 0, w, h); speckle(g, w, h, 8000, ['#cdb784', '#f2e2b8'], .2, .6, 1, 2); });
  T.roof = tex(256, 256, (g, w, h) => { g.fillStyle = '#5a5856'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, ['#474543', '#6d6a67'], .2, .6, 1, 3); });
  T.concrete = tex(256, 256, (g, w, h) => { g.fillStyle = '#8c8984'; g.fillRect(0, 0, w, h); speckle(g, w, h, 6000, ['#77746f', '#9e9b95'], .15, .5, 1, 3); });
  T.stripes = tex(128, 128, (g, w, h) => { g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, h); g.fillStyle = '#1c1c1c'; for (let i = -2; i < 6; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 16, 0); g.lineTo(i * 32 + 16 + 64, h); g.lineTo(i * 32 + 64, h); g.fill(); } });
  T.water = tex(256, 256, (g, w, h) => { g.fillStyle = '#7f7f7f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { g.strokeStyle = r() < .5 ? '#9a9a9a' : '#666'; g.globalAlpha = .5; g.lineWidth = 1 + r() * 2; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y - 3, x + 14, y); g.stroke(); } g.globalAlpha = 1; }, false);

  // building facades: colour map + matching "lit windows" emissive map. 8 columns x 8 floors per tile.
  // 'deco' is the pastel beachfront style: ribbon windows, eyebrow ledges and vertical fins.
  const facade = (style) => {
    const W = 512, H = 512, cw = W / 8, fh = H / 8, lit = [], curtain = [], ac = [];
    for (let i = 0; i < 64; i++) { lit.push(r() < (style === 'glass' ? .45 : .35)); curtain.push(r() < .45 ? Z.pick(r, ['#c9a37a', '#e8dcc0', '#8fa9b8', '#b87a7a', '#d8c27a', '#9a8fb8']) : null); ac.push(r() < .12); }
    const win = (fx, fy) => style === 'glass' ? [fx * cw + 2, fy * fh + 3, cw - 4, fh - 6]
      : style === 'deco' ? [fx * cw + (fx % 4 === 0 ? 10 : 0), fy * fh + fh * .3, cw - (fx % 4 === 0 ? 10 : 0) - (fx % 4 === 3 ? 10 : 0), fh * .42]
      : [fx * cw + cw * .2, fy * fh + fh * .22, cw * .6, fh * .58];
    const col = tex(W, H, (g) => {
      const P = { glass: ['#5c7f93', '#20313d', '#7fa9bf'], office: ['#c9c2b4', '#2c3640', '#b5ad9d'], brick: ['#9c4f3c', '#2a2f37', '#874232'], stucco: ['#f2efe8', '#334250', '#e4ded2'], deco: ['#fbf8f2', '#2d6f78', '#efe9df'] }[style];
      g.fillStyle = P[0]; g.fillRect(0, 0, W, H);
      if (style === 'brick') { g.globalAlpha = .25; g.fillStyle = '#5a2a1f'; for (let y = 0; y < H; y += 8) for (let x = (y / 8) % 2 * 8; x < W; x += 16) g.fillRect(x, y, 15, 1); g.globalAlpha = 1; }
      speckle(g, W, H, 4000, [P[2], '#00000033'], .05, .2, 1, 3);
      // grime streaks running down from the ledges
      g.globalAlpha = .06; g.fillStyle = '#000'; for (let i = 0; i < 40; i++) g.fillRect(r() * W, r() * H, 1 + r() * 3, 20 + r() * 60); g.globalAlpha = 1;
      if (style === 'deco') {
        for (let fy = 0; fy < 8; fy++) { const y = fy * fh; g.fillStyle = '#00000026'; g.fillRect(0, y + fh * .74, W, 5); g.fillStyle = '#ffffff'; g.fillRect(0, y + fh * .72, W, 3); } // eyebrow ledges
        for (let fx = 0; fx < 8; fx += 4) { g.fillStyle = '#ffffff'; g.fillRect(fx * cw - 4, 0, 8, H); g.fillStyle = '#0000002a'; g.fillRect(fx * cw + 4, 0, 5, H); } // fins
      }
      for (let fy = 0; fy < 8; fy++) for (let fx = 0; fx < 8; fx++) {
        const [x, y, w, h] = win(fx, fy), i = fy * 8 + fx;
        if (style === 'glass') { g.fillStyle = P[1]; g.fillRect(x, y, w, h); const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#9cc7dd66'); gr.addColorStop(1, '#0000'); g.fillStyle = gr; g.fillRect(x, y, w, h); g.fillStyle = '#ffffff18'; g.fillRect(x, y + h - 2, w, 2); continue; }
        g.fillStyle = '#00000040'; g.fillRect(x - 2, y - 2, w + 4, h + 4); // frame shadow
        g.fillStyle = style === 'deco' ? '#e9f3f2' : style === 'brick' ? '#d8d2c4' : '#ece8de'; g.fillRect(x - 1, y - 1, w + 2, h + 2); // frame
        g.fillStyle = P[1]; g.fillRect(x + 1, y + 1, w - 2, h - 2);
        if (curtain[i]) { g.fillStyle = curtain[i]; g.globalAlpha = .75; g.fillRect(x + 1, y + 1, w * .3, h - 2); g.fillRect(x + w * .7 - 1, y + 1, w * .3, h - 2); g.globalAlpha = 1; }
        const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#bfe6ff40'); gr.addColorStop(.5, '#0000'); g.fillStyle = gr; g.fillRect(x + 1, y + 1, w - 2, h - 2);
        g.fillStyle = style === 'deco' ? '#dfeeee' : '#d6d0c4'; // mullions
        if (style === 'deco') { g.fillRect(x + w / 2 - 1, y, 2, h); } else { g.fillRect(x + w / 2 - 1, y, 2, h); g.fillRect(x, y + h * .4, w, 2); }
        if (style !== 'deco') { g.fillStyle = '#00000055'; g.fillRect(x - 4, y + h + 1, w + 8, 4); g.fillStyle = '#e9e4da'; g.fillRect(x - 4, y + h, w + 8, 2); } // sill
        if (ac[i] && style !== 'deco') { g.fillStyle = '#c7c9cc'; g.fillRect(x + w * .25, y + h + 5, w * .5, 10); g.fillStyle = '#7c8084'; for (let k = 0; k < 4; k++) g.fillRect(x + w * .28 + k * w * .11, y + h + 7, w * .06, 6); g.fillStyle = '#0000003a'; g.fillRect(x + w * .25, y + h + 15, w * .5, 3); }
        if (style === 'stucco' && fy % 2 === 0 && fx % 2 === 0) { g.fillStyle = '#00000044'; g.fillRect(x - 6, y + h + 2, w + cw + 12, 5); g.strokeStyle = '#3a3a3a'; g.lineWidth = 1.5; g.strokeRect(x - 6, y + h * .55, w + cw + 12, h * .45 + 2); for (let k = 0; k < 10; k++) { const xx = x - 6 + k * (w + cw + 12) / 9; g.beginPath(); g.moveTo(xx, y + h * .55); g.lineTo(xx, y + h + 2); g.stroke(); } } // balconies
      }
    });
    const emi = tex(W, H, (g) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      for (let fy = 0; fy < 8; fy++) for (let fx = 0; fx < 8; fx++) {
        const i = fy * 8 + fx; if (!lit[i]) continue;
        const [x, y, w, h] = win(fx, fy), warm = r();
        g.fillStyle = curtain[i] ? '#ffc070' : warm < .6 ? '#ffd38a' : warm < .85 ? '#fff1c9' : '#9fd8ff';
        g.globalAlpha = .55 + r() * .45;
        g.fillRect(x + 1, y + 1, w - 2, h - 2);
        if (r() < .25) { g.globalAlpha = .7; g.fillStyle = '#000'; g.fillRect(x + w * (.2 + r() * .5), y + h * .35, w * .12, h * .65); } // someone at the window
      }
      g.globalAlpha = 1;
    });
    return { col, emi };
  };
  T.facade = { glass: facade('glass'), office: facade('office'), brick: facade('brick'), stucco: facade('stucco'), deco: facade('deco') };
  // shop fronts for the ground floor of downtown blocks
  T.shop = tex(512, 128, (g, w, h) => {
    g.fillStyle = '#2b2733'; g.fillRect(0, 0, w, h);
    const cols = ['#e0457b', '#ffb36b', '#3fd0c9', '#a98bff', '#ffd75e'];
    for (let i = 0; i < 4; i++) { const x = i * 128; g.fillStyle = cols[i % cols.length]; g.fillRect(x + 6, 8, 116, 22); g.fillStyle = '#9fc6d8'; g.globalAlpha = .7; g.fillRect(x + 10, 40, 108, 80); g.globalAlpha = 1; g.fillStyle = '#1a1820'; g.fillRect(x + 54, 54, 20, 66); }
  });
  T.shopEmi = tex(512, 128, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const cols = ['#ff4f8b', '#ffb36b', '#3ff0e9', '#b99bff', '#ffe36e'];
    for (let i = 0; i < 4; i++) { const x = i * 128; g.fillStyle = cols[i % cols.length]; g.fillRect(x + 6, 8, 116, 22); g.fillStyle = '#ffe6b0'; g.globalAlpha = .6; g.fillRect(x + 10, 40, 108, 80); g.globalAlpha = 1; }
  });
  // neon sign atlas, 2 x 4 cells
  const SIGNS = ['NOODLES', 'HOTEL', '24/7', 'AZURA', 'ARCADE', 'TACOS', 'DINER', 'BAR'];
  T.signs = tex(1024, 512, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const cols = ['#ff4f8b', '#3ff0e9', '#ffe36e', '#b99bff', '#ff8a3d', '#5cff9d', '#ff4f8b', '#3ff0e9'];
    SIGNS.forEach((s, i) => { const x = (i % 2) * 512, y = Math.floor(i / 2) * 128; g.strokeStyle = cols[i]; g.lineWidth = 6; g.strokeRect(x + 12, y + 12, 488, 104); g.fillStyle = cols[i]; g.shadowColor = cols[i]; g.shadowBlur = 18; g.font = '900 70px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x + 256, y + 66); g.shadowBlur = 0; });
  });
  T.signs.wrapS = T.signs.wrapT = THREE.ClampToEdgeWrapping;
  T.bank = tex(512, 128, (g, w, h) => { g.fillStyle = '#1b2a44'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd75e'; g.font = '900 64px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('AZURA BANK', w / 2, h / 2 + 4); });
  T.jewel = tex(512, 128, (g, w, h) => { g.fillStyle = '#2a1030'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffb3f0'; g.font = 'italic 800 58px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Lumière Jewels', w / 2, h / 2 + 4); });
  [T.bank, T.jewel].forEach(t => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; });
  T.runway = tex(256, 1024, (g, w, h) => { g.fillStyle = '#2f3034'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, ['#3f4045', '#27282b'], .2, .5, 1, 2); g.fillStyle = '#eeeeee'; for (let y = 0; y < h; y += 128) g.fillRect(w / 2 - 4, y, 8, 64); g.fillRect(8, 0, 6, h); g.fillRect(w - 14, 0, 6, h); });
  T.glow = tex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  T.glow.wrapS = T.glow.wrapT = THREE.ClampToEdgeWrapping;
  T.blob = tex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  return T;
};

/* ---------- sound: everything is synthesised, no audio files ---------- */
Z.audio = () => {
  const A = { on: true, ctx: null, vol: .7 };
  try { const v = localStorage.getItem('azura_vol'); if (v !== null) A.vol = +v; } catch (e) {}
  let master, noiseBuf, eng, screech, siren, wind, horn, heli;
  A.init = () => {
    if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = A.ctx = new AC();
    master = c.createGain(); master.gain.value = A.vol; master.connect(c.destination);
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = () => { const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(); return s; };
    // engine: two detuned oscillators through a low-pass
    eng = { o1: c.createOscillator(), o2: c.createOscillator(), f: c.createBiquadFilter(), g: c.createGain() };
    eng.o1.type = 'sawtooth'; eng.o2.type = 'square'; eng.f.type = 'lowpass'; eng.f.frequency.value = 900; eng.g.gain.value = 0;
    eng.o1.connect(eng.f); eng.o2.connect(eng.f); eng.f.connect(eng.g); eng.g.connect(master); eng.o1.start(); eng.o2.start();
    screech = { f: c.createBiquadFilter(), g: c.createGain() }; screech.f.type = 'bandpass'; screech.f.frequency.value = 1800; screech.f.Q.value = 6; screech.g.gain.value = 0;
    noise().connect(screech.f); screech.f.connect(screech.g); screech.g.connect(master);
    wind = { f: c.createBiquadFilter(), g: c.createGain() }; wind.f.type = 'lowpass'; wind.f.frequency.value = 500; wind.g.gain.value = 0;
    noise().connect(wind.f); wind.f.connect(wind.g); wind.g.connect(master);
    siren = { o: c.createOscillator(), g: c.createGain() }; siren.o.type = 'triangle'; siren.g.gain.value = 0; siren.o.connect(siren.g); siren.g.connect(master); siren.o.start();
    horn = { o1: c.createOscillator(), o2: c.createOscillator(), g: c.createGain() }; horn.o1.type = horn.o2.type = 'square'; horn.o1.frequency.value = 392; horn.o2.frequency.value = 494; horn.g.gain.value = 0;
    horn.o1.connect(horn.g); horn.o2.connect(horn.g); horn.g.connect(master); horn.o1.start(); horn.o2.start();
    heli = { f: c.createBiquadFilter(), g: c.createGain(), lfo: c.createOscillator(), lg: c.createGain() };
    heli.f.type = 'lowpass'; heli.f.frequency.value = 300; heli.g.gain.value = 0; heli.lfo.frequency.value = 14; heli.lg.gain.value = 0;
    noise().connect(heli.f); heli.f.connect(heli.g); heli.lfo.connect(heli.lg); heli.lg.connect(heli.g.gain); heli.g.connect(master); heli.lfo.start();
    // soft city hum
    const amb = c.createBiquadFilter(), ag = c.createGain(); amb.type = 'lowpass'; amb.frequency.value = 220; ag.gain.value = .05; noise().connect(amb); amb.connect(ag); ag.connect(master);
  };
  const T = () => A.ctx.currentTime;
  const set = (p, v, k = .05) => { if (isFinite(v)) p.setTargetAtTime(v, T(), k); };
  A.setVol = v => { A.vol = v; try { localStorage.setItem('azura_vol', v); } catch (e) {} if (master) set(master.gain, A.on ? v : 0); };
  A.toggle = () => { A.on = !A.on; if (master) set(master.gain, A.on ? A.vol : 0); return A.on; };
  // continuous sounds, called every frame
  A.engine = (rpm, load, kind) => { if (!A.ctx) return; const base = kind === 'tank' ? 22 : kind === 'van' ? 34 : 42; const f = base + rpm * (kind === 'tank' ? 50 : 110); set(eng.o1.frequency, f); set(eng.o2.frequency, f * .5 + 1.5); set(eng.f.frequency, 380 + load * 1600 + rpm * 500); set(eng.g.gain, rpm > 0 ? .05 + load * .08 : 0, .08); };
  A.screech = v => { if (A.ctx) set(screech.g.gain, Z.clamp(v, 0, 1) * .16, .04); };
  A.wind = v => { if (A.ctx) { set(wind.g.gain, Z.clamp(v, 0, 1) * .12); set(wind.f.frequency, 300 + v * 900); } };
  A.siren = (v, t) => { if (!A.ctx) return; set(siren.g.gain, Z.clamp(v, 0, 1) * .07, .1); siren.o.frequency.setValueAtTime(t % 1.2 < .6 ? 760 + (t % .6) * 600 : 1120 - (t % .6) * 600, T()); };
  A.horn = on => { if (A.ctx) set(horn.g.gain, on ? .09 : 0, .02); };
  A.rotor = (v, rate) => { if (!A.ctx) return; set(heli.g.gain, v * .22, .1); set(heli.lg.gain, v * .2, .1); set(heli.lfo.frequency, rate || 14); };
  // one-shots
  const burst = (dur, freq, vol, type = 'lowpass', q = 1, pan = 0) => {
    if (!A.ctx) return; const c = A.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, T()); g.gain.exponentialRampToValueAtTime(.001, T() + dur);
    s.connect(f); f.connect(g);
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(master); } else g.connect(master);
    s.start(T(), Math.random()); s.stop(T() + dur + .05);
  };
  const tone = (freq, dur, vol, type = 'sine', when = 0, slide) => {
    if (!A.ctx) return; const c = A.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, T() + when);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, T() + when + dur);
    g.gain.setValueAtTime(0, T() + when); g.gain.linearRampToValueAtTime(vol, T() + when + .01); g.gain.exponentialRampToValueAtTime(.001, T() + when + dur);
    o.connect(g); g.connect(master); o.start(T() + when); o.stop(T() + when + dur + .05);
  };
  A.shot = (kind, d = 0, pan = 0) => {
    const v = Z.clamp(1 - d / 140, .05, 1);
    if (kind === 'pistol') { burst(.18, 2400, .5 * v, 'lowpass', 1, pan); tone(160, .08, .25 * v, 'square', 0, 60); }
    else if (kind === 'smg') { burst(.09, 3000, .35 * v, 'lowpass', 1, pan); }
    else if (kind === 'shotgun') { burst(.4, 1300, .8 * v, 'lowpass', 1, pan); tone(90, .2, .4 * v, 'square', 0, 40); }
    else if (kind === 'rifle') { burst(.14, 3600, .45 * v, 'lowpass', 1, pan); tone(220, .05, .2 * v, 'square', 0, 80); }
    else if (kind === 'cannon') { burst(.9, 500, 1 * v, 'lowpass', 1, pan); tone(70, .5, .6 * v, 'sine', 0, 30); }
    else if (kind === 'rocket') { burst(.6, 900, .5 * v, 'bandpass', 2, pan); }
    else if (kind === 'punch') { burst(.08, 600, .4 * v, 'lowpass', 1, pan); }
  };
  A.boom = (d = 0) => { const v = Z.clamp(1 - d / 260, .05, 1); burst(1.8, 380, 1.1 * v); burst(.5, 1400, .5 * v); tone(55, 1.2, .7 * v, 'sine', 0, 25); };
  A.crash = (s, d = 0) => { const v = Z.clamp(s, 0, 1) * Z.clamp(1 - d / 80, 0, 1); if (v < .03) return; burst(.35, 900 + s * 900, .55 * v); tone(120, .15, .2 * v, 'square', 0, 50); };
  A.thud = v => burst(.12, 300, .4 * v);
  A.pick = () => { tone(880, .12, .2, 'sine'); tone(1320, .18, .2, 'sine', .08); };
  A.cash = () => { [988, 1319, 1568].forEach((f, i) => tone(f, .15, .15, 'triangle', i * .07)); };
  A.click = () => tone(1200, .04, .1, 'square');
  A.beep = (hi) => tone(hi ? 1320 : 880, .15, .2, 'square');
  A.pass = () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .35, .18, 'triangle', i * .11)); };
  A.fail = () => { [392, 330, 262].forEach((f, i) => tone(f, .4, .2, 'sawtooth', i * .18)); };
  A.alarm = (t) => { if (A.ctx && Math.floor(t * 4) % 2 === 0) tone(1450, .12, .05, 'square'); };
  A.reload = () => { tone(500, .05, .15, 'square'); tone(300, .05, .15, 'square', .15); };
  A.empty = () => tone(1800, .03, .1, 'square');
  A.whoosh = () => burst(.4, 700, .35, 'bandpass', 1.5);
  A.dispose = () => { try { A.ctx && A.ctx.close(); } catch (e) {} A.ctx = null; };
  return A;
};

/* ---------- input: keyboard, mouse (pointer lock), gamepad, touch ---------- */
Z.input = (el, isActive) => {
  const I = { keys: {}, pressed: {}, mx: 0, my: 0, fire: false, aim: false, wheel: 0, locked: false,
    touch: { on: false, mx: 0, my: 0, lookX: 0, lookY: 0, fire: false, jump: false }, pad: null };
  const kd = e => {
    if (!isActive()) return;
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (!I.keys[e.code]) I.pressed[e.code] = true;
    I.keys[e.code] = true;
    if (/^(Arrow|Space|Tab)/.test(e.code) || e.code === 'KeyF' || e.code === 'KeyE') e.preventDefault();
  };
  const ku = e => { I.keys[e.code] = false; };
  const mm = e => { if (I.locked) { I.mx += e.movementX || 0; I.my += e.movementY || 0; } };
  const md = e => { if (!isActive()) return; if (e.button === 0) I.fire = true; if (e.button === 2) I.aim = true; };
  const mu = e => { if (e.button === 0) I.fire = false; if (e.button === 2) I.aim = false; };
  const wh = e => { if (I.locked) { I.wheel += Math.sign(e.deltaY); e.preventDefault(); } };
  const plc = () => { I.locked = document.pointerLockElement === el; if (!I.locked) { I.fire = false; I.aim = false; } I.onLock && I.onLock(I.locked); };
  const blur = () => { I.keys = {}; I.fire = false; I.aim = false; };
  addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('mousemove', mm);
  el.addEventListener('mousedown', md); addEventListener('mouseup', mu); el.addEventListener('wheel', wh, { passive: false });
  el.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('pointerlockchange', plc); addEventListener('blur', blur);
  I.lock = () => { if (!I.locked && el.requestPointerLock && !I.touch.on) { try { const p = el.requestPointerLock(); p && p.catch && p.catch(() => {}); } catch (e) {} } };
  I.unlock = () => { if (document.pointerLockElement === el) document.exitPointerLock(); };
  I.down = c => !!I.keys[c];
  I.hit = c => { if (I.pressed[c]) { I.pressed[c] = false; return true; } return false; };
  I.endFrame = () => { I.pressed = {}; I.mx = 0; I.my = 0; I.wheel = 0; I.touch.lookX = 0; I.touch.lookY = 0; };
  // gamepad, polled each frame
  let padPrev = {};
  I.pollPad = () => {
    const ps = navigator.getGamepads ? navigator.getGamepads() : []; let p = null;
    for (const q of ps) if (q && q.connected) { p = q; break; }
    if (!p) { I.pad = null; return; }
    const dz = v => Math.abs(v) < .15 ? 0 : v, b = i => p.buttons[i] && p.buttons[i].pressed, bv = i => p.buttons[i] ? p.buttons[i].value : 0;
    const now = {}; [0, 1, 2, 3, 4, 5, 8, 9, 12, 13, 14, 15].forEach(i => now[i] = b(i));
    I.pad = { lx: dz(p.axes[0]), ly: dz(p.axes[1]), rx: dz(p.axes[2] || 0), ry: dz(p.axes[3] || 0), rt: bv(7), lt: bv(6), hit: i => now[i] && !padPrev[i], held: i => now[i] };
    padPrev = now;
  };
  I.dispose = () => {
    removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('mousemove', mm); removeEventListener('mouseup', mu);
    document.removeEventListener('pointerlockchange', plc); removeEventListener('blur', blur); I.unlock();
  };
  return I;
};

/* ---------- particles: one draw call for fire/sparks (additive), one for smoke ---------- */
Z.particles = (THREE, scene, max, additive) => {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 4), size = new Float32Array(max);
  const P = []; for (let i = 0; i < max; i++) P.push({ life: 0 });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('rgba', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { scale: { value: 400 }, light: { value: 1 } },
    vertexShader: 'attribute vec4 rgba; attribute float size; uniform float scale; uniform float light; varying vec4 vC; void main(){ vC=rgba; vec4 mv=modelViewMatrix*vec4(position,1.0); float z=-mv.z; vC.a*=clamp((z-0.6)/2.4,0.0,1.0); vC.rgb*=(rgba.r+rgba.g+rgba.b>2.4?1.0:light); gl_PointSize=min(size*scale/max(z,0.5),220.0); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'varying vec4 vC; void main(){ float d=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.05,d)*vC.a; if(a<0.01) discard; gl_FragColor=vec4(vC.rgb,a); }'
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = additive ? 3 : 2; scene.add(pts);
  let cursor = 0;
  const S = { mat };
  S.emit = (x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a = 1, grav = 0, drag = 0) => {
    const p = P[cursor]; cursor = (cursor + 1) % max;
    Object.assign(p, { x, y, z, vx, vy, vz, life, max: life, s0, s1, r, g, b, a, grav, drag });
  };
  S.update = dt => {
    for (let i = 0; i < max; i++) {
      const p = P[i];
      if (p.life <= 0) { size[i] = 0; col[i * 4 + 3] = 0; continue; }
      p.life -= dt; const k = 1 - p.life / p.max;
      p.vy -= p.grav * dt; const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vy *= dr; p.vz *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.05) { p.y = 0.05; p.vy *= -.3; }
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
      size[i] = p.s0 + (p.s1 - p.s0) * k;
      col[i * 4] = p.r; col[i * 4 + 1] = p.g; col[i * 4 + 2] = p.b; col[i * 4 + 3] = p.a * (1 - k) * (k < .1 ? k * 10 : 1);
    }
    geo.attributes.position.needsUpdate = geo.attributes.rgba.needsUpdate = geo.attributes.size.needsUpdate = true;
  };
  S.dispose = () => { scene.remove(pts); geo.dispose(); mat.dispose(); };
  return S;
};
})();
