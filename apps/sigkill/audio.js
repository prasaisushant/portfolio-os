/* apps/sigkill/audio.js — all SIGKILL sound is synthesised with WebAudio: no sample files.
   play(name, volume, pitch, pan) for effects, music(n) for a small step-sequenced soundtrack per level. */
(() => {
const SK = (window.OS = window.OS || {}).SK = window.OS.SK || {};
let ac = null, out, sfx, mus, noise, timer = 0, song = null, step = 0, nextT = 0;
const A = SK.audio = { musicOn: true, muted: false };
try { A.musicOn = localStorage.getItem('sk_music') !== '0'; } catch (e) {}

A.init = () => {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try { ac = new AC(); } catch (e) { return; }
  out = ac.createGain(); out.gain.value = .5;
  const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
  sfx = ac.createGain(); sfx.connect(out); mus = ac.createGain(); mus.gain.value = .3; mus.connect(out);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  if (A._pending != null) { const n = A._pending; A._pending = null; A.music(n); }
};
const env = (at, vol, a, d, dest) => { const g = ac.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + a); g.gain.exponentialRampToValueAtTime(.0008, at + a + d); g.connect(dest); return g; };
function osc(type, f0, f1, at, dur, vol, dest, a = .005) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, at); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), at + dur);
  o.connect(env(at, vol, a, dur, dest)); o.start(at); o.stop(at + a + dur + .05); }
function nz(at, dur, vol, type, f0, f1, dest, q = 1, a = .003) { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, at); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur); s.connect(f); f.connect(env(at, vol, a, dur, dest)); s.start(at, Math.random() * .5); s.stop(at + a + dur + .05); }

A.play = (name, vol = 1, p = 1, pan = 0) => {
  if (!ac || A.muted || vol <= .02) return;
  const t = ac.currentTime, v = Math.min(1, vol); let d = sfx;
  if (pan && ac.createStereoPanner) { const sp = ac.createStereoPanner(); sp.pan.value = Math.max(-.9, Math.min(.9, pan)); sp.connect(sfx); d = sp; }
  switch (name) {
    case 'pistol': nz(t, .12, .5 * v, 'bandpass', 2400, 600, d, .8); osc('square', 220, 60, t, .09, .22 * v, d); break;
    case 'shotgun': nz(t, .38, .9 * v, 'lowpass', 3200, 180, d, .7); osc('sawtooth', 120, 35, t, .25, .4 * v, d); nz(t + .34, .04, .22 * v, 'highpass', 3000, 3000, d); nz(t + .46, .05, .25 * v, 'highpass', 2500, 2500, d); break;
    case 'nail': nz(t, .05, .32 * v, 'highpass', 3200, 1500, d); osc('square', 900, 300, t, .04, .1 * v, d); break;
    case 'arc': osc('sawtooth', 300, 1400, t, .09, .16 * v, d); osc('sine', 1800, 600, t, .1, .14 * v, d); break;
    case 'swing': nz(t, .18, .3 * v, 'bandpass', 600, 1800, d, 2, .05); break;
    case 'clang': osc('triangle', 900, 860, t, .25, .22 * v, d); nz(t, .05, .3 * v, 'highpass', 4000, 4000, d); break;
    case 'thud': nz(t, .12, .55 * v, 'lowpass', 900, 200, d); osc('sine', 110, 60, t, .1, .3 * v, d); break;
    case 'pickup': osc('square', 660, 660, t, .05, .13 * v, d); osc('square', 990, 990, t + .06, .08, .13 * v, d); break;
    case 'weapon': [440, 554, 660, 880].forEach((f, i) => osc('square', f, f, t + i * .05, .07, .13 * v, d)); break;
    case 'key': [784, 1046, 1318].forEach((f, i) => osc('triangle', f, f, t + i * .06, .12, .2 * v, d)); break;
    case 'secret': [392, 494, 587, 784, 988].forEach((f, i) => osc('triangle', f, f, t + i * .07, .14, .2 * v, d)); break;
    case 'door': nz(t, .6, .32 * v, 'lowpass', 420, 140, d, 1, .05); osc('sawtooth', 55, 48, t, .55, .1 * v, d, .05); break;
    case 'deny': osc('square', 160, 150, t, .12, .18 * v, d); osc('square', 120, 110, t + .13, .16, .18 * v, d); break;
    case 'bump': osc('sine', 120, 70, t, .12, .3 * v, d); break;
    case 'switch': nz(t, .05, .3 * v, 'highpass', 2000, 2000, d); osc('square', 300, 300, t, .05, .18 * v, d); osc('square', 600, 600, t + .08, .25, .18 * v, d); break;
    case 'hurt': osc('sawtooth', 180, 90, t, .2, .28 * v, d); nz(t, .12, .2 * v, 'bandpass', 900, 400, d, 1.5); break;
    case 'pdie': osc('sawtooth', 200, 40, t, 1.1, .32 * v, d, .02); nz(t, .8, .25 * v, 'lowpass', 1200, 100, d); break;
    case 'alert': osc('sawtooth', 140 * p, 90 * p, t, .45, .2 * v, d, .04); osc('square', 210 * p, 120 * p, t + .02, .4, .1 * v, d, .04); nz(t, .4, .16 * v, 'bandpass', 500 * p, 300 * p, d, 3, .04); break;
    case 'pain': osc('sawtooth', 260 * p, 140 * p, t, .16, .2 * v, d); break;
    case 'die': osc('sawtooth', 220 * p, 40 * p, t, .6, .24 * v, d, .01); nz(t, .45, .2 * v, 'lowpass', 1500 * p, 120, d); break;
    case 'bite': nz(t, .08, .3 * v, 'bandpass', 1500, 800, d, 2); osc('square', 300, 200, t, .06, .1 * v, d); break;
    case 'claw': nz(t, .15, .4 * v, 'bandpass', 1200, 400, d, 1); break;
    case 'bolt': osc('square', 700, 250, t, .12, .13 * v, d); break;
    case 'orb': osc('sine', 300, 600, t, .25, .2 * v, d); osc('sine', 450, 900, t, .25, .1 * v, d); break;
    case 'fire': nz(t, .35, .4 * v, 'lowpass', 1800, 300, d, 1, .02); osc('sawtooth', 90, 60, t, .3, .14 * v, d); break;
    case 'zap': nz(t, .12, .28 * v, 'bandpass', 2500, 1200, d, 2); break;
    case 'explode': nz(t, 1, v, 'lowpass', 2200, 60, d, .7); osc('sine', 90, 28, t, .8, .5 * v, d); break;
    case 'roar': osc('sawtooth', 70, 45, t, 1.4, .38 * v, d, .1); osc('sawtooth', 105, 60, t, 1.3, .22 * v, d, .1); nz(t, 1.2, .3 * v, 'bandpass', 300, 120, d, 2, .1); break;
    case 'spawn': osc('sine', 200, 1200, t, .3, .14 * v, d); break;
    case 'beep': osc('square', 880, 880, t, .05, .1 * v, d); break;
  }
};

/* ---- music: one loop per level. Steps are 16ths; prog shifts the bass root per bar. ---- */
const SONGS = [
  { bpm: 148, root: 40, prog: [0, 0, -4, -2], bass: [0, null, 0, 12, 0, null, 0, 10, 0, null, 0, 7, 0, 5, 3, 2], kick: 'x...x.x.x...x.x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    lead: { 3: [12, null, 15, null, 17, null, 15, 12, null, 10, null, 12, null, null, null, null] } },
  { bpm: 126, root: 45, prog: [0, 0, 5, 3], bass: [0, null, 12, null, 0, 12, null, 0, null, 0, 12, null, 3, null, 5, 7], kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.',
    lead: { 1: [24, null, null, 19, null, null, 22, null, 24, null, null, 27, null, 26, null, null], 3: [19, null, 22, null, 24, null, null, null, 22, null, 19, null, 17, null, null, null] } },
  { bpm: 108, root: 38, prog: [0, 0, 0, -2], bass: [0, 0, 0, null, 1, null, 0, null, 0, 0, 0, null, 6, null, 5, null], kick: 'x..x..x...x..x..', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    lead: { 2: [12, null, null, null, 13, null, null, null, 18, null, 17, null, 13, null, null, null] } },
  { bpm: 168, root: 37, prog: [0, 0, -3, -1], bass: [0, 12, 0, 12, 0, 12, 3, 15, 0, 12, 0, 12, 5, 17, 6, 18], kick: 'x.x.x.x.x.x.x.x.', snare: '....x.......x..x', hat: 'xxxxxxxxxxxxxxxx',
    lead: { 1: [24, null, 27, null, 24, null, 30, null, 29, null, 27, null, 24, null, 22, null], 3: [24, 24, 27, 24, 30, 24, 29, 27, 24, null, null, null, 22, null, 24, null] } }
];
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function bassNote(f, at, dur) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 6;
  fl.frequency.setValueAtTime(1400, at); fl.frequency.exponentialRampToValueAtTime(220, at + dur); o.connect(fl); fl.connect(env(at, .32, .004, dur, mus)); o.start(at); o.stop(at + dur + .05); }
function playStep(s, at, sp) { const bar = (s >> 4) & 3, i = s & 15;
  if (song.kick[i] === 'x') osc('sine', 150, 40, at, .18, .55, mus);
  if (song.snare[i] === 'x') { nz(at, .14, .24, 'bandpass', 1800, 900, mus, .8); osc('triangle', 220, 180, at, .07, .1, mus); }
  if (song.hat[i] === 'x') nz(at, .03, .06, 'highpass', 7000, 7000, mus);
  const b = song.bass[i]; if (b != null) bassNote(mtof(song.root + song.prog[bar] + b), at, sp * 1.6);
  const L = song.lead[bar]; if (L && L[i] != null) osc('square', mtof(song.root + 12 + song.prog[bar] + L[i]), mtof(song.root + 12 + song.prog[bar] + L[i]), at, sp * 1.8, .06, mus, .01);
}
function tick() { if (!song || !ac) return; const sp = 60 / song.bpm / 4; while (nextT < ac.currentTime + .2) { playStep(step, nextT, sp); step = (step + 1) & 63; nextT += sp; } }
A.music = n => { A.stopMusic(); if (!A.musicOn) return; if (!ac) { A._pending = n; return; } song = SONGS[n % SONGS.length]; step = 0; nextT = ac.currentTime + .1; timer = setInterval(tick, 60); };
A.stopMusic = () => { clearInterval(timer); timer = 0; song = null; A._pending = null; };
A.setMusic = (on, n) => { A.musicOn = on; try { localStorage.setItem('sk_music', on ? '1' : '0'); } catch (e) {} if (on) A.music(n || 0); else A.stopMusic(); };
})();
