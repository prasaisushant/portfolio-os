/* =============================================================================
   os.js — the desktop core: window manager, top bar, dock, notifications,
   helper pup, easter eggs, phone shell, boot.
   Apps live in /apps and register themselves with OS.app({...}).
   You normally never need to touch this file to add content (see data.js).
   ============================================================================= */
(() => {
const D = window.PORTFOLIO;
const $ = id => document.getElementById(id);
const h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const isMobile = () => matchMedia('(max-width: 767px)').matches;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtYM = ym => { if (!ym) return 'Present'; const [y, m] = ym.split('-'); return m ? `${MONTHS[+m - 1]} ${y}` : y; };
const rand = a => a[Math.floor(Math.random() * a.length)];

const OS = window.OS = { D, $, h, esc, isMobile, fmtYM, rand, apps: {}, wins: {}, z: 20, hooks: { open: [] }, chaos: false };

/* ---------- three.js, loaded only when a 3D app needs it ---------- */
OS.THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
let threeP = null;
OS.three = () => threeP || (threeP = import(OS.THREE_URL).catch(e => { threeP = null; throw e; }));

/* ---------- app registry ---------- */
OS.app = def => { OS.apps[def.id] = Object.assign({ w: 640, h: 440, order: 50, desktop: true, dock: true }, def); };
const appList = () => Object.values(OS.apps).sort((a, b) => a.order - b.order);

/* ---------- journal + notifications ---------- */
const history = []; let dnd = false;
OS.log = msg => {
  const t = new Date().toLocaleTimeString('en-GB', { hour12: false });
  $('jlog').insertAdjacentHTML('afterbegin', `<div><span class="text-surface">${t}</span> <span class="text-teal jwho">${OS.visitor && OS.visitor.short ? 'visitor@' + OS.visitor.short : 'visitor'}</span>: ${msg}</div>`);
  while ($('jlog').children.length > 9) $('jlog').lastChild.remove();
};
OS.notify = (title, body, ico = '🔔', onClick, quiet) => {
  history.unshift({ title, body, ico, t: new Date() }); if (history.length > 30) history.pop();
  $('bell').textContent = '🔔' + (history.length ? ' ' + Math.min(history.length, 99) : '');
  if (dnd && quiet !== false) return;
  const n = h(`<div class="note glass rounded-xl p-3 text-[12px] cursor-pointer shadow-2xl"><div class="flex items-center gap-2"><span>${ico}</span><b class="flex-1">${title}</b><span class="text-overlay">now</span></div><div class="mt-1 text-sub leading-snug">${body}</div></div>`);
  n.onclick = () => { onClick && onClick(); n.remove(); };
  $('notes').prepend(n); setTimeout(() => n.remove(), 6500);
  while ($('notes').children.length > 3) $('notes').lastChild.remove();
};

/* ---------- window manager ---------- */
OS.open = (id, args = {}) => {
  const app = OS.apps[id]; if (!app) return;
  if (OS.wins[id]) { const w = OS.wins[id]; w.classList.remove('min'); OS.focus(w); app.onArgs && app.onArgs(w, args); renderDock(); return w; }
  const R = $('desk').getBoundingClientRect(), n = Object.keys(OS.wins).length;
  const w = Math.min(app.w, R.width - 40), hh = Math.min(app.h, R.height - 24);
  const x = args.x ?? Math.max(10, Math.min(R.width - w - 10, (R.width - w) / 2 + (n % 5) * 28 - 56));
  const y = args.y ?? Math.max(6, Math.min(R.height - hh - 6, (R.height - hh) / 2 + (n % 5) * 24 - 48));
  const el = h(`<section class="win opening pointer-events-auto" data-app="${id}" style="left:${x}px;top:${y}px;width:${w}px;height:${hh}px">
      <div class="titlebar"><button class="dot r bg-red" data-a="close" title="close"></button><button class="dot y bg-yellow" data-a="min" title="minimise"></button><button class="dot g bg-green" data-a="max" title="maximise"></button>
        <span class="flex-1 text-center truncate"><button data-a="ico" class="hover:scale-125 transition inline-block">${app.icon}</button> ${app.title}</span><span class="w-14 text-right text-overlay hidden sm:inline">${app.cls || ''}</span></div>
      <div class="wbody ${app.bodyCls || ''}"></div><div class="resize"></div></section>`);
  $('windows').appendChild(el); OS.wins[id] = el;
  el.addEventListener('animationend', () => el.classList.remove('opening'), { once: true });
  el.addEventListener('pointerdown', () => OS.focus(el));
  el.querySelector('[data-a=close]').onclick = e => { e.stopPropagation(); OS.close(id); };
  el.querySelector('[data-a=min]').onclick = e => { e.stopPropagation(); el.classList.add('min'); renderDock(); };
  el.querySelector('[data-a=max]').onclick = e => { e.stopPropagation(); clearSnap(el); el.classList.toggle('max'); };
  el.querySelector('[data-a=ico]').onclick = e => { e.stopPropagation(); el.classList.remove('wiggle'); void el.offsetWidth; el.classList.add('wiggle'); OS.notify('xdg-shell', `${app.title}: toplevel 0x${(id.length * 2749).toString(16)} · pid ${1000 + id.length * 37} · not a button, but thanks for clicking`, app.icon); };
  el.querySelector('.titlebar').ondblclick = () => { clearSnap(el); el.classList.toggle('max'); };
  dragify(el); OS.focus(el);
  app.render(el.querySelector('.wbody'), el, args);
  renderDock(); OS.log(`opened <span class="text-mauve">${esc(app.title)}</span>`);
  OS.hooks.open.forEach(f => f(id));
  return el;
};
OS.close = (id, force) => { const w = OS.wins[id]; if (!w) return; if (!force && OS.apps[id].beforeClose && OS.apps[id].beforeClose(w) === false) return; w.dispatchEvent(new Event('close')); w.remove(); delete OS.wins[id]; renderDock(); OS.log(`closed ${esc(OS.apps[id].title)}`); };
OS.focus = el => { Object.values(OS.wins).forEach(w => w.classList.remove('active')); el.classList.add('active'); el.style.zIndex = ++OS.z; };
OS.isActive = id => OS.wins[id] && OS.wins[id].classList.contains('active') && !OS.wins[id].classList.contains('min');
/* ---------- edge snapping (left / right half, like a real WM) ---------- */
const SNAP_EDGE = 14, snapPreview = $('snapPreview');
const snapRect = (zone, R) => ({ left: (zone === 'left' ? 0 : R.width / 2) + 'px', top: '0px', width: R.width / 2 + 'px', height: R.height + 'px' });
const applySnap = (el, zone, R) => Object.assign(el.style, snapRect(zone, R));
const showSnap = (zone, R) => { Object.assign(snapPreview.style, snapRect(zone, R)); snapPreview.classList.remove('hidden'); };
const hideSnap = () => snapPreview.classList.add('hidden');
const clearSnap = el => { delete el.dataset.snap; delete el._snapRestore; };
function dragify(el) {
  const bar = el.querySelector('.titlebar'), rz = el.querySelector('.resize'); let mode = null, sx, sy, ox, oy, ow, oh;
  const down = m => e => {
    if (isMobile() || e.target.closest('button') || el.classList.contains('max')) return;
    mode = m; sx = e.clientX; sy = e.clientY; ox = el.offsetLeft; oy = el.offsetTop; ow = el.offsetWidth; oh = el.offsetHeight;
    if (m === 'move' && !el.dataset.snap) el._snapRestore = { left: ox, top: oy, width: ow, height: oh };
    e.target.setPointerCapture(e.pointerId);
  };
  const move = e => { if (!mode) return; const dx = e.clientX - sx, dy = e.clientY - sy, R = $('desk').getBoundingClientRect();
    if (mode === 'size') { el.style.width = Math.max(280, ow + dx) + 'px'; el.style.height = Math.max(180, oh + dy) + 'px'; return; }
    const px = e.clientX - R.left;
    const zone = px <= SNAP_EDGE ? 'left' : px >= R.width - SNAP_EDGE ? 'right' : null;
    if (zone) {
      el._snapRestore = el._snapRestore || { left: ox, top: oy, width: ow, height: oh };
      el.dataset.snap = zone; applySnap(el, zone, R); showSnap(zone, R);
    } else {
      if (el.dataset.snap) { delete el.dataset.snap; const g = el._snapRestore || { width: ow, height: oh }; el.style.width = g.width + 'px'; el.style.height = g.height + 'px'; }
      hideSnap();
      el.style.left = Math.max(-el.offsetWidth + 80, Math.min(R.width - 80, ox + dx)) + 'px';
      el.style.top = Math.max(0, Math.min(R.height - 40, oy + dy)) + 'px';
    }
  };
  const up = () => { mode = null; hideSnap(); };
  [bar, rz].forEach((t, i) => { t.addEventListener('pointerdown', down(i ? 'size' : 'move')); t.addEventListener('pointermove', move); t.addEventListener('pointerup', up); t.addEventListener('pointercancel', up); });
}
OS.tile = () => {
  const vis = Object.values(OS.wins).filter(w => !w.classList.contains('min')); if (!vis.length || isMobile()) return;
  const R = $('desk').getBoundingClientRect(), g = 10, cols = Math.ceil(Math.sqrt(vis.length)), rows = Math.ceil(vis.length / cols);
  vis.forEach((w, i) => { clearSnap(w); w.classList.remove('max'); const c = i % cols, r = Math.floor(i / cols), cw = (R.width - g * (cols + 1)) / cols, rh = (R.height - g * (rows + 1)) / rows;
    Object.assign(w.style, { transition: 'all .35s cubic-bezier(.2,1,.3,1)', left: g + c * (cw + g) + 'px', top: g + r * (rh + g) + 'px', width: cw + 'px', height: rh + 'px' }); setTimeout(() => w.style.transition = '', 400); });
  OS.notify('hyprland', `tiled ${vis.length} window(s) · dwindle · gaps_in = 10`, '🪟'); OS.log('tiled windows (Alt+T)');
};

/* ---------- desktop icons, dock, phone app grid ---------- */
const ICON_KEY = 'portfolioIconPos';
const readIconPos = () => { try { return JSON.parse(localStorage.getItem(ICON_KEY)) || {}; } catch (e) { return {}; } };
const writeIconPos = p => { try { localStorage.setItem(ICON_KEY, JSON.stringify(p)); } catch (e) {} };
const iconSlots = (n, R) => { const perCol = Math.max(1, Math.floor((R.height - 12) / 98)); return Array.from({ length: n }, (_, i) => ({ x: 8 + Math.floor(i / perCol) * 96, y: 8 + (i % perCol) * 98 })); };
const clampIcons = () => {
  if (isMobile()) return;
  const R = $('desk').getBoundingClientRect();
  $('desktop-icons').querySelectorAll('.dicon').forEach(el => {
    el.style.left = Math.max(0, Math.min(R.width - el.offsetWidth - 4, parseFloat(el.style.left) || 0)) + 'px';
    el.style.top = Math.max(0, Math.min(R.height - el.offsetHeight - 4, parseFloat(el.style.top) || 0)) + 'px';
  });
};
function saveIconPos() {
  const p = {};
  $('desktop-icons').querySelectorAll('.dicon').forEach(el => p[el.dataset.icon] = { x: parseFloat(el.style.left) || 0, y: parseFloat(el.style.top) || 0 });
  writeIconPos(p);
}
function makeIconsDraggable() {
  $('desktop-icons').querySelectorAll('.dicon').forEach(el => {
    let sx, sy, ox, oy, dragging = false;
    el.addEventListener('pointerdown', e => {
      if (isMobile() || e.button !== 0) return;
      sx = e.clientX; sy = e.clientY; ox = parseFloat(el.style.left) || 0; oy = parseFloat(el.style.top) || 0; dragging = false; el._moved = false;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', e => {
      if (sx === undefined) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!dragging && Math.hypot(dx, dy) < 5) return;
      dragging = true; el._moved = true; el.classList.add('dragging');
      const R = $('desk').getBoundingClientRect();
      el.style.left = Math.max(0, Math.min(R.width - el.offsetWidth - 2, ox + dx)) + 'px';
      el.style.top = Math.max(0, Math.min(R.height - el.offsetHeight - 2, oy + dy)) + 'px';
    });
    const end = () => { if (sx === undefined) return; sx = sy = undefined; if (dragging) { dragging = false; el.classList.remove('dragging'); saveIconPos(); } };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('click', e => { if (el._moved) { e.stopPropagation(); e.preventDefault(); el._moved = false; } }, true);
  });
}
function renderIcons() {
  const L = appList().filter(a => a.desktop);
  const F = OS.D.folders || [];
  const folderArgs = f => ` data-open="files" data-args='{"place":"${f.id}"}'`;
  const U = OS.fs ? OS.fs.list('~/Desktop') : [];
  const R = $('desk').getBoundingClientRect(), slots = iconSlots(F.length + L.length + U.length, R), saved = readIconPos(); let n = 0;
  const dicon = (key, attrs, ico, label, sub, color) => {
    const slot = slots[n++], p = saved[key] || slot;
    return `<button class="dicon" data-icon="${esc(key)}"${attrs} style="left:${p.x}px;top:${p.y}px"><div class="ico" style="background:${color.startsWith('url') ? color + ' center/cover' : `linear-gradient(135deg,${color},#2563a6)`}">${ico}</div><div class="lbl">${esc(label || '')}</div><div class="sub">${esc(sub || '')}</div></button>`;
  };
  const userIcon = u => { const img = OS.fs.isImage(u) && u.size < 8e6 ? OS.fs.url(u.path) : null;
    return dicon(`user:${u.path}`, ` data-upath="${esc(u.path)}"`, img ? '' : OS.fs.icon(u), OS.fs.base(u.path), u.type === 'dir' ? 'folder' : OS.fs.fmtSize(u.size || 0), img ? `url("${img}")` : u.type === 'dir' ? '#e8c468' : '#7c7c7c'); };
  $('desktop-icons').innerHTML = F.map(f => dicon(`folder:${f.id}`, folderArgs(f), f.icon, f.label, f.sub, f.color)).join('')
    + L.map(a => dicon(`app:${a.id}`, ` data-open="${a.id}"`, a.icon, a.label || a.title, a.sub, a.color)).join('')
    + U.map(userIcon).join('');
  $('appgrid').innerHTML = F.map(f => `<button class="text-center w-16"${folderArgs(f)}><div class="w-14 h-14 mx-auto rounded-2xl grid place-items-center text-2xl shadow-lg" style="background:linear-gradient(135deg,${f.color},#2563a6)">${f.icon}</div><div class="mt-1.5 text-[11px] font-semibold drop-shadow truncate">${f.label}</div></button>`).join('')
    + appList().filter(a => a.desktop || a.phone).map(a => `<button class="text-center w-16" data-open="${a.id}"><div class="w-14 h-14 mx-auto rounded-2xl grid place-items-center text-2xl shadow-lg" style="background:linear-gradient(135deg,${a.color},#2563a6)">${a.icon}</div><div class="mt-1.5 text-[11px] font-semibold drop-shadow truncate">${a.label || a.title}</div></button>`).join('');
  makeIconsDraggable();
}
function renderDock() {
  $('dock').innerHTML = appList().filter(a => a.dock).map(a => `<button class="dock-btn ${OS.wins[a.id] ? 'running' : ''}" data-dock="${a.id}"><span>${a.icon}</span><span class="tip">${a.label || a.title}</span></button>`).join('')
    + `<div class="w-px h-9 bg-surface mx-1 self-center"></div><button class="dock-btn" data-trash><span>🗑️</span><span class="tip">Trash</span></button>`;
}
document.addEventListener('click', e => {
  const u = e.target.closest('[data-upath]'); if (u) { OS.fs.open(u.dataset.upath); return; }
  const o = e.target.closest('[data-open]'); if (o) { OS.open(o.dataset.open, o.dataset.args ? JSON.parse(o.dataset.args) : {}); return; }
  const d = e.target.closest('[data-dock]'); if (d) { const w = OS.wins[d.dataset.dock]; if (w && OS.isActive(d.dataset.dock)) { w.classList.add('min'); renderDock(); } else OS.open(d.dataset.dock); return; }
  if (e.target.closest('[data-trash]')) OS.open('files', { place: 'trash' });
});

/* ---------- workspaces ---------- */
const WS = [['About', ['welcome', 'resume']], ['Projects', ['files', 'rack']], ['Terminal', ['terminal']], ['Play', ['arcade', 'stacksmash']], ['Resume', ['resume']]];
let curWS = 0;
OS.gotoWS = i => {
  curWS = i; renderWS(); const want = WS[i][1].filter(id => OS.apps[id]);
  Object.keys(OS.wins).forEach(id => { if (!want.includes(id)) OS.wins[id].classList.add('min'); });
  want.forEach(id => OS.open(id));
  if (want.length > 1) setTimeout(OS.tile, 60); else if (OS.wins[want[0]]) OS.wins[want[0]].classList.add('max');
  renderDock(); OS.log(`workspace ${i + 1}: ${WS[i][0]}`);
};
function renderWS() { $('workspaces').innerHTML = WS.map(([n], i) => `<button class="ws ${i === curWS ? 'on' : ''}" data-ws="${i}" title="${n} (Alt+${i + 1})">${i + 1}</button>`).join(''); $('workspaces').querySelectorAll('[data-ws]').forEach(x => x.onclick = () => OS.gotoWS(+x.dataset.ws)); }

/* ---------- popovers (used by every top-bar item) ---------- */
OS.pop = (anchor, html, onMount, width = 300) => {
  const P = $('popover'); if (P.dataset.for === anchor.id && !P.classList.contains('hidden')) { closePop(); return; }
  P.dataset.for = anchor.id; P.innerHTML = `<div class="glass pop rounded-2xl p-3 shadow-2xl text-[13px]" style="width:${Math.min(width, innerWidth - 16)}px">${html}</div>`;
  P.classList.remove('hidden'); const r = anchor.getBoundingClientRect();
  P.style.top = r.bottom + 8 + 'px'; P.style.left = Math.max(8, Math.min(innerWidth - Math.min(width, innerWidth - 16) - 8, r.left + r.width / 2 - width / 2)) + 'px';
  onMount && onMount(P.firstChild);
};
const closePop = () => { $('popover').classList.add('hidden'); $('popover').dataset.for = ''; };
document.addEventListener('pointerdown', e => { if (!e.target.closest('#popover') && !e.target.closest('#topbar')) closePop(); if (!e.target.closest('#ctxmenu')) $('ctxmenu').classList.add('hidden'); });

/* ---------- TOP BAR: everything does something ---------- */
const TZ = D.profile.timezone;
const careerStart = () => { const s = D.experience.map(e => e.start).sort()[0]; const [y, m] = s.split('-'); return new Date(+y, +m - 1, 1); };
let coffee = 87, ramBoost = 0, clockRace = false;
function tick() {
  const d = new Date();
  const t = d.toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
  const dt = d.toLocaleDateString('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' });
  $('clock').textContent = clockRace ? `🏁 lights out in 00:0${5 - (d.getSeconds() % 6)}` : (isMobile() ? `${t} ${D.profile.tzLabel}` : `${dt}  ${t} ${D.profile.tzLabel}`);
  $('lockTime').textContent = t; $('lockDate').textContent = d.toLocaleDateString('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }) + ' · ' + D.profile.location.split(',')[0];
  const cpu = OS.chaos ? 97 + Math.floor(Math.random() * 3) : 3 + Math.floor(Math.random() * 12);
  $('cpu').textContent = `cpu ${cpu}%`; $('cpu').classList.toggle('text-red', OS.chaos); OS.cpu = cpu;
  $('ram').textContent = `ram ${(OS.chaos ? 15.6 : 2 + ramBoost + Math.random() * .4).toFixed(1)}G`;
  const yrs = (d - careerStart()) / 3.15576e10; $('uptime').textContent = `up ${yrs.toFixed(2)}y`;
}
setInterval(tick, 1000);
setInterval(() => { coffee = Math.max(0, coffee - 1); paintCoffee(); if (coffee === 15) OS.notify('upower', 'Coffee at 15%. Engineer will hibernate soon. Click ☕ to refill.', '☕'); }, 45000);
const paintCoffee = () => { $('coffee').textContent = `${coffee < 20 ? '🫗' : '☕'} ${coffee}%`; $('coffee').classList.toggle('text-red', coffee < 20); };

$('archBtn').onclick = () => openLauncher();
$('clock').onclick = () => {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth(), first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
  const cells = Array(first).fill('').concat(Array.from({ length: days }, (_, i) => i + 1));
  OS.pop($('clock'), `<div class="flex justify-between items-center"><b>${now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b><span class="font-mono text-[11px] text-overlay">${TZ}</span></div>
    <div class="grid grid-cols-7 gap-1 mt-2 text-center font-mono text-[11px]">${'SMTWTFS'.split('').map(c => `<span class="text-overlay">${c}</span>`).join('')}${cells.map(c => `<span class="py-1 rounded ${c === now.getDate() ? 'bg-mauve text-crust font-bold' : c && (new Date(y, m, c).getDay() === 0) ? 'text-red' : ''}">${c}</span>`).join('')}</div>
    <div class="mt-3 grid grid-cols-2 gap-2 text-[12px] font-mono"><div class="rounded-lg bg-surface/60 p-2">🇳🇵 ${now.toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })}<div class="text-overlay text-[10px]">Kathmandu</div></div><div class="rounded-lg bg-surface/60 p-2">🌐 ${now.toLocaleTimeString('en-GB', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit' })}<div class="text-overlay text-[10px]">UTC</div></div></div>
    <div class="mt-2 flex gap-2"><button data-open="arcade" data-args='{"game":"race"}' class="chip flex-1">🏎️ race now</button><button id="raceClock" class="chip flex-1">🏁 race clock</button></div>`, P => {
      P.querySelector('#raceClock').onclick = () => { clockRace = !clockRace; tick(); closePop(); }; }, 280);
};
$('cpu').onclick = () => OS.open('sysmon');
$('ram').onclick = () => OS.pop($('ram'), `<pre class="font-mono text-[11px] leading-relaxed">$ free -h
       total   used   free
Mem:    16Gi   ${(2 + ramBoost).toFixed(1)}Gi  ${(14 - ramBoost).toFixed(1)}Gi
Swap:   ∞      0      (anxiety)

top consumers:
  chrome        1.4Gi  (12 tabs about K8s)
  kubelet       0.4Gi
  f1_highlights 0.3Gi</pre><button id="dlram" class="chip w-full mt-2">⬇ download more RAM</button><div id="dlbar" class="hidden h-2 mt-2 rounded bg-surface overflow-hidden"><div class="h-full bg-green w-0 transition-all duration-[1800ms]"></div></div>`, P => {
    P.querySelector('#dlram').onclick = () => { const bar = P.querySelector('#dlbar'); bar.classList.remove('hidden'); requestAnimationFrame(() => bar.firstChild.style.width = '100%');
      setTimeout(() => { ramBoost += 8; tick(); OS.notify('kernel', '8 GiB of RAM downloaded. (It\'s placebo. It\'s always placebo.)', '🧠'); setTimeout(() => { ramBoost = 0; }, 20000); }, 1900); };
  }, 280);
$('uptime').onclick = () => {
  const P0 = careerStart();
  OS.pop($('uptime'), `<div class="font-mono text-[11px] text-overlay">career uptime since ${MONTHS[P0.getMonth()]} ${P0.getFullYear()}</div><div id="upLive" class="font-mono text-xl font-extrabold mt-1"></div>
    <div class="mt-3 space-y-1.5">${D.experience.map(e => `<div class="flex justify-between gap-3 text-[12px]"><span class="truncate">${e.end ? '⚪' : '🟢'} ${esc(e.company)}</span><span class="font-mono text-overlay shrink-0">${fmtYM(e.start)}–${fmtYM(e.end)}</span></div>`).join('')}</div>
    <p class="mt-2 text-[11px] text-overlay">0 unplanned career outages. 1 planned migration per job.</p>`, P => {
      const live = () => { if (!P.isConnected) return; const s = Math.floor((Date.now() - P0) / 1000); P.querySelector('#upLive').textContent = `${Math.floor(s / 86400)}d ${String(Math.floor(s % 86400 / 3600)).padStart(2, '0')}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; setTimeout(live, 1000); }; live(); }, 300);
};
$('wifi').onclick = () => OS.pop($('wifi'), `<b>Wi-Fi</b><div class="mt-2 space-y-1">${[['pit-wall-5G', '▂▄▆█', true], ['FBI Surveillance Van #7', '▂▄▆_'], ['Pretty Fly for a WiFi', '▂▄__'], ['It Hurts When IP', '▂___'], ['kubectl-get-internet', '▂▄▆_']].map(([n, s, on]) => `<button class="menu-item" data-net="${n}"><span class="font-mono text-[11px] w-10">${s}</span><span class="flex-1">${n}</span>${on ? '<span class="text-green text-[11px]">connected</span>' : '🔒'}</button>`).join('')}</div>`, P => {
    P.querySelectorAll('[data-net]').forEach(b => b.onclick = () => { const n = b.dataset.net; OS.notify('NetworkManager', n === 'pit-wall-5G' ? 'Already connected. Latency 4ms. Engineer happy.' : `Connecting to "${n}"… WPA handshake failed. Probably for the best.`, '📶'); closePop(); }); }, 290);
$('coffee').onclick = () => { if (coffee >= 100) { OS.notify('upower', 'Coffee already at 100%. Any more and the engineer starts writing Rust.', '☕'); return; } const s = coffee; let k = 0; const iv = setInterval(() => { coffee = Math.min(100, s + (++k) * 4); paintCoffee(); if (coffee >= 100) { clearInterval(iv); OS.notify('upower', 'Refilled to 100%. *slurp* Deploy velocity restored.', '☕'); OS.say('Coffee?! Can I have some? …no? okay 🐾'); } }, 40); };
$('bell').onclick = () => OS.pop($('bell'), `<div class="flex justify-between items-center"><b>Notifications</b><label class="flex items-center gap-1 text-[11px] font-mono cursor-pointer"><input id="dndT" type="checkbox" ${dnd ? 'checked' : ''}/> do not disturb</label></div>
  <div class="mt-2 max-h-72 overflow-auto space-y-1.5">${history.length ? history.map(n => `<div class="rounded-lg bg-surface/50 p-2 text-[12px]"><b>${n.ico} ${esc(n.title)}</b> <span class="text-overlay font-mono text-[10px]">${n.t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span><div class="text-sub">${n.body}</div></div>`).join('') : '<div class="text-overlay text-[12px]">Inbox zero. Suspicious.</div>'}</div>
  <button id="clrN" class="chip w-full mt-2">clear all</button>`, P => {
    P.querySelector('#dndT').onchange = e => { dnd = e.target.checked; OS.say(dnd ? 'DND on. I\'ll guard the door. 🐕' : 'DND off! Woof!'); };
    P.querySelector('#clrN').onclick = () => { history.length = 0; $('bell').textContent = '🔔'; closePop(); }; }, 320);
$('journal').onclick = () => { const l = $('jlog'); l.style.height = l.style.height === '0px' ? '' : '0px'; };

/* ---------- launcher (rofi-style): apps + projects + sites ---------- */
function openLauncher() {
  const items = [
    ...appList().map(a => ({ t: a.title, ico: a.icon, k: 'app', go: () => OS.open(a.id) })),
    ...D.projects.map(p => ({ t: p.name, ico: p.icon, k: 'project', go: () => OS.open('files', { project: p.id }) })),
    ...D.websites.map(s => ({ t: s.name, ico: s.icon, k: 'site', go: () => OS.open('sites', { url: s.url }) })),
    { t: 'Toggle chaos mode', ico: '⚡', k: 'action', go: () => OS.setChaos(!OS.chaos) }, { t: 'Tile windows', ico: '🪟', k: 'action', go: OS.tile }
  ];
  const ov = h(`<div class="fixed inset-0 z-[110] bg-crust/50 grid place-items-start justify-center pt-[12vh]"><div class="glass pop rounded-2xl w-[min(560px,92vw)] p-2 shadow-2xl">
    <input class="w-full bg-transparent outline-none px-3 py-2.5 text-[15px] font-mono" placeholder="▲ search apps, projects, sites…" autocomplete="off"/><div class="max-h-[50vh] overflow-auto mt-1" data-list></div>
    <div class="px-3 py-1.5 font-mono text-[10px] text-overlay">↑↓ navigate · enter open · esc close</div></div></div>`);
  document.body.appendChild(ov); const inp = ov.querySelector('input'), list = ov.querySelector('[data-list]'); let sel = 0, shown = items;
  const draw = () => { const q = inp.value.toLowerCase(); shown = items.filter(i => i.t.toLowerCase().includes(q) || i.k.includes(q)); sel = Math.min(sel, Math.max(0, shown.length - 1));
    list.innerHTML = shown.map((i, k) => `<button class="menu-item ${k === sel ? 'sel' : ''}" data-i="${k}"><span>${i.ico}</span><span class="flex-1">${esc(i.t)}</span><span class="font-mono text-[10px] text-overlay">${i.k}</span></button>`).join('') || '<div class="px-3 py-2 text-overlay">no matches. try "f1"</div>'; };
  const close = () => ov.remove(), go = k => { const i = shown[k]; close(); i && i.go(); };
  inp.oninput = () => { sel = 0; draw(); };
  inp.onkeydown = e => { if (e.key === 'ArrowDown') { sel = (sel + 1) % shown.length; draw(); e.preventDefault(); } if (e.key === 'ArrowUp') { sel = (sel - 1 + shown.length) % shown.length; draw(); e.preventDefault(); } if (e.key === 'Enter') go(sel); if (e.key === 'Escape') close(); };
  list.onclick = e => { const b = e.target.closest('[data-i]'); if (b) go(+b.dataset.i); };
  ov.onclick = e => { if (e.target === ov) close(); };
  draw(); inp.focus(); OS.log('opened launcher');
}
OS.launcher = openLauncher;

/* ---------- desktop right-click menu ---------- */
$('desk').addEventListener('contextmenu', e => {
  if (e.target.closest('.win') || isMobile()) return; e.preventDefault();
  const ui = e.target.closest('[data-upath]'), up = ui && ui.dataset.upath, un = up && OS.fs.get(up);
  const M = $('ctxmenu'); const items = un ? [['📂', 'Open', () => OS.fs.open(up)], ['✏️', 'Rename', () => OS.fs.rename(up)],
    ...(un.type === 'file' ? [['⬇️', 'Download', () => OS.fs.download(up)]] : []), ...(OS.fs.isImage(un) ? [['🎨', 'Set as wallpaper', () => OS.setWall('file:' + up)]] : []), ['🗑️', 'Delete', () => OS.fs.trash(up)]]
  : [['📁', 'New folder', () => OS.fs.newFolder('~/Desktop')], ['📝', 'New text file', () => OS.fs.newFile('~/Desktop')], ['⬆️', 'Upload files here', () => OS.fs.upload('~/Desktop')],
    ['⌨️', 'Open terminal here', () => OS.open('terminal')], ['🎨', 'Change wallpaper', () => OS.open('wallpaper')], ['🪟', 'Tile windows', OS.tile],
    ['🔄', 'Refresh', () => document.querySelectorAll('.dicon .ico').forEach(i => i.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 600 }))],
    ['📐', 'Reset icon positions', () => { writeIconPos({}); renderIcons(); OS.notify('xfce4-desktop', 'Icons reset to auto-arrange.', '📐'); }],
    ['⚡', OS.chaos ? 'Stop chaos' : 'Start chaos', () => OS.setChaos(!OS.chaos)], ['🐕', 'Pet Kubi', () => petKubi(innerWidth - 60, innerHeight - 120, 6)]];
  M.innerHTML = items.map(([i, l], k) => `<button class="menu-item" data-k="${k}"><span>${i}</span>${l}</button>`).join('');
  M.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { M.classList.add('hidden'); items[b.dataset.k][2](); });
  M.style.left = Math.min(e.clientX, innerWidth - 220) + 'px'; M.style.top = Math.max(8, Math.min(e.clientY, innerHeight - items.length * 34 - 16)) + 'px'; M.classList.remove('hidden');
});
/* drop files from your computer onto the desktop → saved to ~/Desktop */
$('desk').addEventListener('dragover', e => { if (OS.fs && [...(e.dataTransfer.types || [])].includes('Files') && !e.target.closest('.win')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
$('desk').addEventListener('drop', e => { if (!OS.fs || e.target.closest('.win') || !e.dataTransfer.files.length) return; e.preventDefault();
  OS.fs.importFiles('~/Desktop', e.dataTransfer.files).then(d => d.length && OS.notify('Files', `Saved ${d.length} file${d.length > 1 ? 's' : ''} to your Desktop`, '📥')).catch(err => OS.notify('Files', OS.fs.explain(err), '⚠️')); });
$('desk').addEventListener('dblclick', e => { if (e.target.closest('.win,.dicon,#helper,#journal')) return; const vis = Object.values(OS.wins).filter(w => !w.classList.contains('min')); vis.forEach(w => w.classList.add('min')); renderDock(); if (vis.length) OS.notify('hyprland', 'Show desktop. Double-click again? Nothing to bring back, they\'re in the dock.', '🖥️'); });

/* ---------- Kubi: the SysAdmin pup (original art) ---------- */
const KUBI = `<svg viewBox="0 0 64 64" class="w-full h-full drop-shadow-lg"><path d="M14 22 L10 4 L26 16Z" fill="#e8a05c"/><path d="M50 22 L54 4 L38 16Z" fill="#e8a05c"/><path d="M15 18 L13 8 L22 15Z" fill="#ffd9b3"/><path d="M49 18 L51 8 L42 15Z" fill="#ffd9b3"/>
  <ellipse cx="32" cy="34" rx="21" ry="19" fill="#e8a05c"/><path d="M14 38 Q20 54 32 54 Q44 54 50 38 Q44 44 32 44 Q20 44 14 38Z" fill="#fff4e6"/><ellipse cx="32" cy="42" rx="11" ry="8" fill="#fff4e6"/>
  <ellipse cx="24" cy="32" rx="3" ry="3.6" fill="#1e1e1e"/><ellipse cx="40" cy="32" rx="3" ry="3.6" fill="#1e1e1e"/><circle cx="25" cy="30.8" r="1.1" fill="#fff"/><circle cx="41" cy="30.8" r="1.1" fill="#fff"/>
  <ellipse cx="32" cy="39" rx="3.2" ry="2.3" fill="#1e1e1e"/><path d="M28 43 Q32 47 36 43" stroke="#1e1e1e" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M31 45 Q32 50 34 46" fill="#f06a5a"/>
  <ellipse cx="18" cy="39" rx="3" ry="1.6" fill="#f5a3b8" opacity=".6"/><ellipse cx="46" cy="39" rx="3" ry="1.6" fill="#f5a3b8" opacity=".6"/>
  <path d="M12 30 Q12 12 32 12 Q52 12 52 30" stroke="#303030" stroke-width="3" fill="none"/><rect x="8" y="27" width="7" height="11" rx="3" fill="#303030"/><rect x="49" y="27" width="7" height="11" rx="3" fill="#303030"/><path d="M52 37 Q51 47 41 48" stroke="#303030" stroke-width="2" fill="none"/><circle cx="41" cy="48" r="2" fill="#3daee9"/></svg>`;
const DUCK = `<svg viewBox="0 0 64 64" class="w-full h-full drop-shadow-lg"><ellipse cx="32" cy="46" rx="24" ry="13" fill="#e8c468"/><circle cx="38" cy="25" r="14" fill="#e8c468"/><path d="M50 25 L62 28 L50 32Z" fill="#f5a25d"/><circle cx="42" cy="22" r="2.4" fill="#111111"/></svg>`;
let duck = false, kl = 0, pets = 0;
const KUBI_LINES = ['Woof! I\'m Kubi, the SysAdmin pup. Hover to pet me, click for tips 🐾', 'Pro tip: Alt+T tiles all windows. Very Hyprland. Much wow.', 'Click the ▲ arch logo. It finds anything. Like me with treats.', 'Every pill in the top bar does something. Yes, even the coffee.', 'The ⚡ chaos button is dangerous. The 🧯 button stops it. Or press Esc.', 'Fun fact: Sushant raised a CIS score from 45 to 83. I guarded the server room.', 'Type `help` in the terminal. There are hidden commands. I buried them.', 'Psst. Konami code. ↑↑↓↓←→←→BA. You didn\'t hear it from me.'];
const DUCK_LINES = ['Quack. (Explain your bug to me.)', 'Have you checked the YAML indentation? Quack.', 'It\'s DNS. 🦆', 'Quack quack. (rotate your secrets)'];
OS.say = t => { if (duck) t = 'Quack. (' + t.replace(/woof!?/gi, '') + ')'; const s = $('helperSays'); s.textContent = t; s.classList.remove('hidden'); clearTimeout(s._t); s._t = setTimeout(() => s.classList.add('hidden'), 5200); };
const paintHelper = () => $('helperBtn').innerHTML = duck ? DUCK : KUBI;
function petKubi(x, y, n = 1) { for (let i = 0; i < n; i++) setTimeout(() => { const ht = h(`<div class="heart text-xl" style="left:${x + (Math.random() - .5) * 40}px;top:${y}px">${duck ? '🫧' : '💜'}</div>`); document.body.appendChild(ht); setTimeout(() => ht.remove(), 1000); }, i * 120); }
$('helperBtn').onclick = () => { const L = duck ? DUCK_LINES : KUBI_LINES; const s = $('helperSays'); s.textContent = L[kl++ % L.length]; s.classList.remove('hidden'); clearTimeout(s._t); s._t = setTimeout(() => s.classList.add('hidden'), 5200); };
$('helperBtn').ondblclick = () => { duck = !duck; paintHelper(); const s = $('helperSays'); s.textContent = duck ? 'Quack. Kubi went for a walk. I\'m the rubber duck now.' : 'Woof! I\'m back from my walk! Did anyone page me? 🐕'; s.classList.remove('hidden'); };
let petT = 0;
$('helperBtn').addEventListener('pointermove', e => { if (Date.now() - petT < 260) return; petT = Date.now(); petKubi(e.clientX, e.clientY); if (++pets === 25) OS.say('Okay that\'s enough pets for a production system. …just kidding, more please 🐾'); });
OS.hooks.open.push(id => { const r = { resume: 'Recruiter detected! *tail wags at 99.9% uptime* Download button is top right 🐾', terminal: 'A terminal enjoyer! Try `neofetch`. I\'m in it. Good boy edition.', arcade: 'Race time! Arrow keys or WASD. I\'ll be in the pit lane 🏎️', stacksmash: 'Every ball does something different. Click Kubernetes. Trust me.', sites: 'These are all Sushant\'s sites. I helped. (I sat on the keyboard.)' }[id]; if (r) OS.say(r); });

/* ---------- chaos mode (clear exit: 🔥 button, 🧯 STOP button, Esc, auto-stop) ---------- */
let chaosSaved = [], chaosTimer, chaosAuto;
OS.setChaos = on => {
  if (on === OS.chaos) return; OS.chaos = on;
  document.body.classList.toggle('chaos', on); OS.favicon(on ? '🔥' : null); $('chaosBtn').textContent = on ? '🔥 stop chaos' : '⚡ chaos'; $('stopChaos').classList.toggle('hidden', !on);
  if (on) {
    chaosSaved = Object.values(OS.wins).map(w => [w, w.style.left, w.style.top, w.style.transform]);
    const R = $('desk').getBoundingClientRect();
    chaosTimer = setInterval(() => Object.values(OS.wins).forEach(w => { if (w.classList.contains('max') || isMobile()) return; const t = parseFloat(w.style.top) || 0, mx = R.height - 40; if (t < mx) { w.style.top = Math.min(mx, t + 3 + Math.random() * 4) + 'px'; w.style.transform = `rotate(${Math.sin(t / 30) * 3}deg)`; } }), 30);
    chaosAuto = setTimeout(() => { OS.setChaos(false); OS.notify('systemd', 'chaos.service hit its 25s timeout and was stopped. Self-healing ✔', '🛑'); }, 25000);
    OS.notify('thermald', 'CPU at 99°C. Thermal throttling. Press 🧯 STOP CHAOS or Esc to end it.', '🌡️'); OS.say('AWOO! Production is on fire! Hit the 🧯 button!'); OS.log('<span class="text-red">CHAOS MODE ON</span>');
  } else {
    clearInterval(chaosTimer); clearTimeout(chaosAuto);
    chaosSaved.forEach(([w, l, t, tr]) => { w.style.transition = 'all .5s cubic-bezier(.2,1.3,.4,1)'; w.style.left = l; w.style.top = t; w.style.transform = tr || ''; setTimeout(() => w.style.transition = '', 520); });
    OS.notify('kubelet', 'Reconciled to desired state. Chaos test passed ✔', '☸️'); OS.log('chaos off, desired state restored');
  }
};
$('chaosBtn').onclick = () => OS.setChaos(!OS.chaos);
$('stopChaos').onclick = () => OS.setChaos(false);

/* ---------- sudo rm -rf / → everything falls → Velero restore ---------- */
OS.rmrf = () => {
  const R = $('desk').getBoundingClientRect();
  const items = [...Object.values(OS.wins), ...document.querySelectorAll('.dicon')].filter(el => el.offsetParent).map(el => { const r = el.getBoundingClientRect(); return { el, x: 0, y: 0, vy: -Math.random() * 6, vx: (Math.random() - .5) * 6, rot: 0, vr: (Math.random() - .5) * 6, floor: R.bottom - r.bottom, orig: el.style.transform }; });
  OS.say('AWOOOO! Who gave the visitor sudo?!'); const t0 = performance.now();
  (function fall(t) {
    items.forEach(o => { o.vy += .9; o.x += o.vx; o.y += o.vy; o.rot += o.vr; if (o.y > o.floor) { o.y = o.floor; o.vy *= -.35; o.vx *= .8; o.vr *= .6; } o.el.style.transform = `translate(${o.x}px,${o.y}px) rotate(${o.rot}deg)`; });
    if (t - t0 < 2600) return requestAnimationFrame(fall);
    const ov = h(`<div class="fixed inset-0 z-[120] bg-crust/90 grid place-items-center p-6"><pre class="term text-[13px] text-green max-w-lg w-full">$ velero restore create --from-backup daily-$(date +%F)
Restore request "restore-portfolio" submitted successfully.
  ✓ namespace/desktop       restored
  ✓ deployment/windows      restored
  ✓ configmap/personality   restored
  ✓ secret/sense-of-humor   restored

Lesson: never give visitors sudo. Least privilege, always. 🛡️</pre></div>`);
    document.body.appendChild(ov);
    setTimeout(() => { items.forEach(o => { o.el.style.transition = 'transform .6s cubic-bezier(.2,1.3,.4,1)'; o.el.style.transform = o.orig || ''; setTimeout(() => o.el.style.transition = '', 650); }); ov.remove(); OS.notify('Velero', 'Desktop restored from backup. RPO: 0. RTO: 3 seconds.', '♻️'); }, 2600);
  })(t0);
};

/* ---------- other eggs ---------- */
OS.sakura = () => { OS.setWall('wp-sakura'); for (let i = 0; i < 70; i++) setTimeout(() => { const p = document.createElement('div'); p.className = 'petal'; p.style.left = Math.random() * 100 + 'vw'; p.style.setProperty('--dx', (Math.random() * 200 - 60) + 'px'); p.style.animationDuration = (4 + Math.random() * 4) + 's'; document.body.appendChild(p); setTimeout(() => p.remove(), 9000); }, i * 90);
  OS.say('Sakura mode! 🌸 I\'m going to chase every single petal.'); OS.notify('systemd', 'sakura.service started. Petals: 70/70 Ready.', '🌸'); };
OS.f1car = () => { const c = h(`<div class="fixed z-[130] text-6xl pointer-events-none" style="top:60%;left:-140px;transform:scaleX(-1)">🏎️💨</div>`); document.body.appendChild(c); c.animate([{ left: '-140px' }, { left: '110vw' }], { duration: 1100, easing: 'cubic-bezier(.5,0,.8,.6)' }).onfinish = () => c.remove(); };
setInterval(() => { if (!document.hidden && Math.random() < .55) OS.notify('Pit Wall Radio', rand(D.radio), '📻', () => OS.notify('You', 'Copy.', '🎙️')); }, 40000);
const KON = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']; let kk = 0;
addEventListener('keydown', e => {
  kk = e.key === KON[kk] ? kk + 1 : (e.key === KON[0] ? 1 : 0); if (kk === KON.length) { kk = 0; OS.sakura(); }
  if (e.key === 'Escape') { if (OS.chaos) OS.setChaos(false); closePop(); $('ctxmenu').classList.add('hidden'); }
  if (e.altKey && e.key.toLowerCase() === 't') { e.preventDefault(); OS.tile(); }
  if (e.altKey && e.code === 'Space') { e.preventDefault(); openLauncher(); }
  if (e.altKey && /^[1-5]$/.test(e.key)) { e.preventDefault(); OS.gotoWS(+e.key - 1); }
});
console.log('%c sushant@arch ', 'background:#3daee9;color:#111111;font:800 18px JetBrains Mono,monospace;padding:6px 12px;border-radius:8px');
console.log('%cA fellow inspector of elements 👀 Try:\n  os.chaos()   os.rmrf()   os.sakura()   os.hire()\nAll content lives in data.js. Feel free to read it.', 'color:#6cb6ff;font-family:monospace');
window.os = { chaos: () => OS.setChaos(!OS.chaos), rmrf: OS.rmrf, sakura: OS.sakura, hire: () => OS.open('contact'), open: OS.open, tile: OS.tile };

/* ---------- favicon + tab title react too ---------- */
const FAV = document.getElementById('favicon'), FAV_BASE = FAV ? FAV.getAttribute('href') : '', TITLE = document.title;
const favEmoji = e => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="#1e1e1e"/><text x="32" y="46" font-size="40" text-anchor="middle">${e}</text></svg>`);
OS.favicon = e => { if (FAV) FAV.href = e ? favEmoji(e) : FAV_BASE; };
document.addEventListener('visibilitychange', () => { document.title = document.hidden ? '🐕 Kubi misses you… come back!' : TITLE; });
OS.hooks.open.push(id => { if (id === 'arcade') { OS.favicon('🏎️'); setTimeout(() => !OS.chaos && OS.favicon(), 4000); } });

/* ---------- wallpapers ---------- */
OS.walls = [['wp-night', 'Neon Night', 'cyber city'], ['wp-sakura', 'Sakura Dusk', 'anime sunset'], ['wp-race', 'Night Race', 'under the lights'], ['wp-grid', 'Retrowave', 'synth grid'], ['wp-himal', 'Himalaya', 'home ridge']];
// c is a CSS class from OS.walls, or "file:<path>" for a picture the visitor uploaded (apps/userfs.js)
const applyWall = c => {
  const W = $('wall');
  if (c && c.startsWith('file:')) { const u = OS.fs && OS.fs.isImage(OS.fs.get(c.slice(5))) && OS.fs.url(c.slice(5)); if (!u) return false; W.className = 'wp-custom'; W.style.backgroundImage = `url("${u}")`; }
  else { if (!c || !OS.walls.some(w => w[0] === c)) return false; W.className = c; W.style.backgroundImage = ''; }
  W.dataset.wall = c; return true;
};
OS.setWall = c => { if (!applyWall(c)) return false; try { localStorage.setItem('wall', c); } catch (e) {} OS.log(`wallpaper → ${esc(c.startsWith('file:') ? OS.fs.base(c.slice(5)) : c)}`); return true; };
OS.currentWall = () => $('wall').dataset.wall || 'wp-night';

/* ---------- phone shell + boot ---------- */
const applyMode = () => document.body.classList.toggle('mobile', isMobile());
addEventListener('resize', () => {
  applyMode(); clampIcons();
  if (!isMobile()) { const R = $('desk').getBoundingClientRect(); Object.values(OS.wins).forEach(w => { if (w.dataset.snap) applySnap(w, w.dataset.snap, R); }); }
});
$('homeBtn').onclick = () => { Object.values(OS.wins).forEach(w => w.classList.add('min')); renderDock(); };
function showLock() {
  const L = $('lock'); L.style.display = 'flex'; L.className = $('wall').className + ' text-center'; L.style.backgroundImage = $('wall').style.backgroundImage; L.style.position = 'fixed';
  $('lockNotes').innerHTML = [['📻 Pit Wall', 'now', 'Box box. Your recruiter is waiting on lap 1.'], ['🐕 Kubi', '1m', 'Woof. Swipe up, I\'ll show you around.']].map(([a, t, b]) => `<div class="glass rounded-2xl p-3 text-left text-[13px]"><b>${a}</b> · ${t}<br/>${b}</div>`).join('');
  let sy = null;
  L.onpointerdown = e => sy = e.clientY;
  L.onpointermove = e => { if (sy !== null) L.style.transform = `translateY(${Math.min(0, e.clientY - sy)}px)`; };
  L.onpointerup = e => { const dy = sy === null ? 0 : e.clientY - sy; sy = null; if (dy < -80 || Math.abs(dy) < 6) { L.style.transform = 'translateY(-110%)'; setTimeout(() => L.style.display = 'none', 450); setTimeout(() => OS.say('Woof! Tap an app. Resume is the first one 🐾'), 600); } else L.style.transform = ''; };
}
OS.start = () => {
  applyMode(); renderIcons(); renderDock(); renderWS(); paintHelper(); paintCoffee(); tick();
  let saved = null; try { saved = localStorage.getItem('wall'); } catch (e) {}
  if (saved && !saved.startsWith('file:')) applyWall(saved);
  if (OS.fs) {
    OS.fs.ready.then(() => { if (saved && saved.startsWith('file:') && !applyWall(saved)) applyWall('wp-night'); });
    // keep desktop icons in sync with ~/Desktop, and drop a custom wallpaper whose file was deleted
    OS.fs.on(() => { renderIcons(); const c = OS.currentWall(); if (c.startsWith('file:') && !OS.fs.get(c.slice(5))) OS.setWall('wp-night'); });
  }
  const BOOT = [`[    0.000000] Linux version 6.12-cis-hardened (${D.profile.handle}@kathmandu)`, '[    0.120331] Command line: quiet splash mitigations=auto audit=1', '[  OK  ] Started Journal Service.', `[  OK  ] Mounted /home/${D.profile.handle}/Projects (${D.projects.length} projects).`, `[  OK  ] Loaded ${D.skills.length} skill modules, ${D.certs.length} certificates.`, '[  OK  ] Started containerd.service and kubelet.service.', '[  OK  ] Reached target Coffee (☕ 87%).', '[  OK  ] Started Hyprland compositor.', '[  OK  ] Started kubi.service – SysAdmin pup 🐕', '', 'Arch Linux 6.12 (tty1)', `${D.profile.handle}-arch login: visitor (auto-login)`];
  let booted = false;
  const finish = () => { if (booted) return; booted = true; $('boot').style.opacity = 0; setTimeout(() => $('boot').remove(), 400);
    if (isMobile()) showLock(); else { OS.open('welcome'); setTimeout(() => OS.say(KUBI_LINES[0]), 900); }
    setTimeout(() => OS.notify('Pit Wall Radio', 'Radio check. Lights out whenever you\'re ready.', '📻'), 2500); };
  BOOT.forEach((l, i) => setTimeout(() => { if (!booted) $('bootLog').textContent += l + '\n'; }, i * 110));
  setTimeout(finish, BOOT.length * 110 + 500);
  $('boot').onclick = finish; addEventListener('keydown', function sk() { finish(); removeEventListener('keydown', sk); });
};
})();
