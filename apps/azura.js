/* apps/azura.js — Port Azura, an open-world city game.
   This file stays tiny on purpose: the game itself (apps/azura/*.js) and three.js
   only download the first time the window is opened, so the desktop boots as fast as before. */
(() => {
const FILES = ['core', 'world', 'actors', 'vehicles', 'missions', 'game'];
const VER = 1;
let loading = null;
const loadAll = () => loading || (loading = FILES.reduce((p, f) => p.then(() => new Promise((res, rej) => {
  const s = document.createElement('script');
  s.src = `apps/azura/${f}.js?v=${VER}`;
  s.onload = res;
  s.onerror = () => { loading = null; rej(new Error('could not load ' + f + '.js')); };
  document.head.appendChild(s);
})), Promise.resolve()));

OS.app({ id: 'azura', title: 'Port Azura', icon: '🌆', label: 'Port Azura', sub: 'open-world city', color: '#ff7a59', order: 41, w: 1120, h: 690, bodyCls: 'bg-crust',
  render(b, win) {
    b.innerHTML = `<div data-root style="position:relative;width:100%;height:100%;overflow:hidden;user-select:none;background:#120f1f">
      <div data-load style="position:absolute;inset:0;display:grid;place-items:center;text-align:center;background:radial-gradient(ellipse at 50% 120%,#ff7a59 0%,#7b2d6b 35%,#120f1f 75%)">
        <div><div style="font:900 44px/1 system-ui,sans-serif;letter-spacing:.08em;background:linear-gradient(#ffe08a,#ff7a59 60%,#e0457b);-webkit-background-clip:text;color:transparent">PORT AZURA</div>
        <div class="mt-3 font-mono text-[12px]" style="color:#f6d6ff">loading the city…</div>
        <div class="mt-3 mx-auto w-48 h-1 rounded-full overflow-hidden" style="background:#ffffff22"><div data-bar class="h-full" style="width:10%;background:#ffb36b;transition:width .3s"></div></div></div>
      </div></div>`;
    const root = b.querySelector('[data-root]'), load = b.querySelector('[data-load]'), bar = b.querySelector('[data-bar]');
    let game = null, closed = false;
    win.addEventListener('close', () => { closed = true; game && game.dispose(); });
    const t3 = OS.three().then(T => { bar.style.width = '60%'; return T; });
    Promise.all([t3, loadAll()]).then(([THREE]) => {
      if (closed) return;
      bar.style.width = '100%';
      try { game = OS.AZ.start(THREE, root, win); load.remove(); }
      catch (e) { console.error(e); load.querySelector('.font-mono').textContent = 'This game needs WebGL. Try another browser.'; }
    }).catch(e => { console.warn(e); load.querySelector('.font-mono').textContent = 'Could not download the game. Check your connection and reopen.'; });
  } });
})();
