/* apps/sigkill.js — SIGKILL, a small retro corridor shooter.
   This file is tiny on purpose: it registers the desktop app and exposes window.RetroShooter.
   The engine, art, sound and maps live in apps/sigkill/ and are only fetched the first time someone plays.

   Embedding (used by the Arcade, the desktop app, and anything else that wants a mission):
     const h = RetroShooter.start({ container, level, onComplete, onExit, isActive });
       container   element to fill (it gets an absolutely positioned child)
       level       'mission' for the short standalone level, 1-4 for one campaign level, omitted for the full game with menus
       onComplete  called once with { won, score, kills, totalKills, secrets, time } when a mission or single level ends
       onExit      called when the player quits from the title/pause menu (full game only)
       isActive    optional () => boolean; keyboard input is ignored while it returns false
     h.stop()      tears everything down; safe to call twice */
(() => {
const here = (document.currentScript && document.currentScript.src) || '';
const BASE = here ? here.replace(/[^/]*$/, '') + 'sigkill/' : 'apps/sigkill/';
const PARTS = ['levels.js', 'art.js', 'audio.js', 'game.js'];
let loading = null;
const loadAll = () => loading || (loading = PARTS.reduce((p, f) => p.then(() => new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = BASE + f; s.onload = ok; s.onerror = () => no(new Error('could not load ' + f));
  document.head.appendChild(s);
})), Promise.resolve()).catch(e => { loading = null; throw e; }));

function start(opts = {}) {
  const box = opts.container; if (!box) throw new Error('RetroShooter.start needs a container');
  let inner = null, dead = false;
  const note = document.createElement('div');
  note.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;background:#000;color:#ff9a5a;font:600 12px "JetBrains Mono",ui-monospace,monospace;letter-spacing:2px;z-index:1';
  note.textContent = 'LOADING SIGKILL…';
  if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
  box.appendChild(note);
  loadAll().then(() => { if (dead) return; note.remove(); inner = window.OS.SK.start(box, opts); })
    .catch(() => { if (!dead) note.textContent = 'COULD NOT LOAD THE GAME FILES. CHECK YOUR CONNECTION.'; });
  return { _peek: () => inner && inner._peek(), stop() { if (dead) return; dead = true; note.remove(); inner && inner.stop(); inner = null; } };
}
window.RetroShooter = { start, preload: loadAll };

if (window.OS && OS.app) OS.app({ id: 'sigkill', title: 'SIGKILL', icon: '👹', label: 'SIGKILL', sub: 'retro shooter', color: '#c0392b', order: 42, w: 900, h: 600, bodyCls: 'bg-crust',
  render(b, win) {
    b.style.position = 'relative'; b.style.overflow = 'hidden';
    const h = start({ container: b, isActive: () => OS.isActive('sigkill'), onExit: () => OS.close('sigkill') });
    win.addEventListener('close', () => h.stop());
  } });
})();
