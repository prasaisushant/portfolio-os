/* apps/azura.js — Sudo Streets, an open-world city game that lives inside the Arcade.
   This file stays tiny on purpose: the game itself (apps/azura/*.js) and three.js
   only download the first time it's played, so the desktop boots as fast as before. */
(() => {
const TITLE = 'Sudo Streets';
const FILES = ['core', 'world', 'people', 'actors', 'vehicles', 'missions', 'game'];
const VER = 2;
let loading = null;
const loadAll = () => loading || (loading = FILES.reduce((p, f) => p.then(() => new Promise((res, rej) => {
  const s = document.createElement('script');
  s.src = `apps/azura/${f}.js?v=${VER}`;
  s.onload = res;
  s.onerror = () => { loading = null; rej(new Error('could not load ' + f + '.js')); };
  document.head.appendChild(s);
})), Promise.resolve()));

// runs inside the Arcade's stage; returns a cleanup function like the other arcade games
const start = (stage, api) => {
  stage.innerHTML = `<div data-root style="position:relative;width:100%;height:100%;overflow:hidden;user-select:none;background:#120f1f">
    <div data-load style="position:absolute;inset:0;display:grid;place-items:center;text-align:center;background:radial-gradient(ellipse at 50% 120%,#ff7a59 0%,#7b2d6b 35%,#120f1f 75%)">
      <div><div style="font:900 44px/1 system-ui,sans-serif;letter-spacing:.08em;background:linear-gradient(#ffe08a,#ff7a59 60%,#e0457b);-webkit-background-clip:text;color:transparent">${TITLE.toUpperCase()}</div>
      <div data-msg style="margin-top:12px;font:12px ui-monospace,monospace;color:#f6d6ff">loading the city…</div>
      <div style="margin:12px auto 0;width:192px;height:4px;border-radius:4px;overflow:hidden;background:#ffffff22"><div data-bar style="height:100%;width:10%;background:#ffb36b;transition:width .3s"></div></div></div>
    </div></div>`;
  const root = stage.querySelector('[data-root]'), load = stage.querySelector('[data-load]'), bar = stage.querySelector('[data-bar]'), msg = stage.querySelector('[data-msg]');
  const win = OS.wins.arcade;
  let game = null, closed = false;
  const wasMax = win && win.classList.contains('max');
  if (win && !OS.isMobile()) win.classList.add('max'); // big screen for a big city
  const t3 = OS.three().then(T => { bar.style.width = '60%'; return T; });
  Promise.all([t3, loadAll()]).then(([THREE]) => {
    if (closed) return;
    bar.style.width = '100%';
    try { game = OS.AZ.start(THREE, root, win, { appId: 'arcade', title: TITLE, onQuit: api.menu }); load.remove(); }
    catch (e) { console.error(e); msg.textContent = 'This game needs WebGL. Try another browser.'; }
  }).catch(e => { console.warn(e); msg.textContent = 'Could not download the game. Check your connection and try again.'; });
  return () => { closed = true; game && game.dispose(); if (win && !wasMax) win.classList.remove('max'); };
};

if (OS.GAMES) OS.GAMES.splice(1, 0, { id: 'azura', name: TITLE, icon: '🌆', color: '#ff7a59', desc: 'Open-world island city. Steal cars, fly a heli, drive a tank, pull off heists and street races.', start });
})();
