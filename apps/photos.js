/* apps/photos.js — Photos: a gallery of project images from data.js → projects[].images.
   Projects without images get a generated poster so the gallery never looks empty.
   Open from code with OS.open('photos', { project: 'id', index: 0 }). */
(() => {
const posterCache = {};
const poster = p => { if (posterCache[p.id]) return posterCache[p.id];
  const c = document.createElement('canvas'); c.width = 1200; c.height = 750; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 1200, 750); gr.addColorStop(0, '#1e1e1e'); gr.addColorStop(1, '#111111'); g.fillStyle = gr; g.fillRect(0, 0, 1200, 750);
  g.strokeStyle = 'rgba(124,124,124,.15)'; for (let x = 0; x < 1200; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 750); g.stroke(); } for (let y = 0; y < 750; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(1200, y); g.stroke(); }
  g.fillStyle = p.color; g.globalAlpha = .18; g.beginPath(); g.arc(1050, 120, 260, 0, 7); g.fill(); g.globalAlpha = 1;
  g.font = '110px serif'; g.fillText(p.icon, 70, 190); g.fillStyle = '#eaeaea'; g.font = '800 64px Inter,sans-serif'; g.fillText(p.name, 70, 290);
  g.fillStyle = p.color; g.font = '600 28px JetBrains Mono,monospace'; g.fillText(`${p.kind}/${p.id} · ${p.status} · ${p.year}`, 72, 340);
  const n = p.arch.length, w = Math.min(190, 1060 / n - 30); p.arch.forEach(([l, ic], i) => { const x = 70 + i * (w + 30), y = 430;
    g.fillStyle = 'rgba(48,48,48,.9)'; g.strokeStyle = p.color; g.lineWidth = 3; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, 150, 20) : g.rect(x, y, w, 150); g.fill(); g.stroke();
    g.font = '52px serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(ic, x + w / 2, y + 72); g.font = '600 20px JetBrains Mono,monospace'; g.fillStyle = '#eaeaea'; g.fillText(l.length > 14 ? l.slice(0, 13) + '…' : l, x + w / 2, y + 122); g.textAlign = 'left';
    if (i < n - 1) { g.fillStyle = '#7c7c7c'; g.font = '36px sans-serif'; g.fillText('→', x + w + 2, y + 86); } });
  g.fillStyle = '#7c7c7c'; g.font = '22px JetBrains Mono,monospace'; g.fillText('placeholder poster · add real screenshots in data.js → images', 70, 690);
  return posterCache[p.id] = c.toDataURL('image/png'); };
const photosOf = p => (p.images && p.images.length) ? p.images.map(i => typeof i === 'string' ? { src: i, caption: '' } : i) : [{ src: poster(p), caption: `${p.name}: ${p.summary}`, placeholder: true }];
OS.photosOf = photosOf;

OS.app({ id: 'photos', title: 'Photos', icon: '🖼️', label: 'Photos', sub: 'project gallery', color: '#e2a7c9', order: 65, w: 860, h: 560, bodyCls: 'bg-crust',
  onArgs(win, a) { win._go && win._go(a); },
  render(b, win, args) {
    const D = OS.D, esc = OS.esc;
    const all = () => D.projects.flatMap(p => photosOf(p).map((ph, i) => ({ ...ph, p, i })));
    b.innerHTML = `<div class="flex h-full flex-col sm:flex-row">
      <aside class="sm:w-48 shrink-0 bg-mantle/60 p-2 flex sm:flex-col gap-1 overflow-auto text-[13px]"><button data-al="" class="al text-left px-2 py-1.5 rounded-lg hover:bg-surface shrink-0">🗂️ All photos</button>
        ${D.projects.map(p => `<button data-al="${p.id}" class="al text-left px-2 py-1.5 rounded-lg hover:bg-surface shrink-0 flex gap-2"><span>${p.icon}</span><span class="flex-1 truncate">${esc(p.name)}</span><span class="text-[10px] font-mono text-overlay">${(p.images || []).length}</span></button>`).join('')}</aside>
      <div class="flex-1 min-w-0 overflow-auto p-3" data-grid></div></div>
      <div data-lb class="hidden absolute inset-0 z-10 bg-crust/95 flex flex-col select-none">
        <div class="flex items-center gap-2 px-3 py-2 text-[12px]"><span data-cap class="flex-1 truncate"></span><span data-n class="font-mono text-overlay"></span>
          <button data-play class="chip">▶ slideshow</button><a data-orig target="_blank" rel="noopener" class="chip">open ↗</a><button data-x class="chip">✕</button></div>
        <div data-view class="relative flex-1 min-h-0 overflow-hidden grid place-items-center touch-none"><img data-img class="max-w-full max-h-full object-contain transition-transform duration-200" draggable="false" alt=""/>
          <button data-prev class="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-surface/70 text-xl">‹</button><button data-next class="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-surface/70 text-xl">›</button></div>
        <div data-strip class="flex gap-1.5 overflow-x-auto p-2"></div></div>`;
    const grid = b.querySelector('[data-grid]'), lb = b.querySelector('[data-lb]'), img = b.querySelector('[data-img]');
    let list = [], idx = 0, zoom = 1, show = null;
    const album = id => { b.querySelectorAll('.al').forEach(x => x.classList.toggle('bg-surface', x.dataset.al === (id || '')));
      list = id ? photosOf(D.projects.find(p => p.id === id)).map((ph, i) => ({ ...ph, p: D.projects.find(p => p.id === id), i })) : all();
      grid.innerHTML = `<div class="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-2">${list.map((ph, k) => `<button data-k="${k}" class="group relative rounded-xl overflow-hidden bg-surface/50 aspect-[16/10]"><img src="${ph.src}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition" alt="${esc(ph.caption || ph.p.name)}"/>
          <div class="absolute inset-x-0 bottom-0 p-1.5 text-left text-[11px] bg-gradient-to-t from-crust/90 to-transparent truncate">${ph.p.icon} ${esc(ph.caption || ph.p.name)}</div>${ph.placeholder ? '<span class="absolute top-1.5 right-1.5 chip !text-[9px] !py-0.5">poster</span>' : ''}</button>`).join('')}</div>
        <p class="mt-3 font-mono text-[10px] text-overlay">add photos: data.js → projects[].images · see images/README.txt</p>`;
      grid.querySelectorAll('[data-k]').forEach(x => x.onclick = () => open(+x.dataset.k)); };
    const paint = () => { const ph = list[idx]; img.src = ph.src; img.style.transform = 'scale(1)'; zoom = 1;
      b.querySelector('[data-cap]').innerHTML = `${ph.p.icon} <b>${esc(ph.p.name)}</b> · ${esc(ph.caption || '')}`; b.querySelector('[data-n]').textContent = `${idx + 1}/${list.length}`; b.querySelector('[data-orig]').href = ph.src;
      b.querySelector('[data-strip]').innerHTML = list.map((x, k) => `<button data-s="${k}" class="shrink-0 w-16 h-10 rounded overflow-hidden border-2 ${k === idx ? 'border-mauve' : 'border-transparent opacity-60'}"><img src="${x.src}" class="w-full h-full object-cover" alt=""/></button>`).join('');
      b.querySelectorAll('[data-s]').forEach(x => x.onclick = () => { idx = +x.dataset.s; paint(); }); };
    const open = k => { idx = k; lb.classList.remove('hidden'); paint(); OS.log(`viewing photo: ${esc(list[k].p.name)}`); };
    const step = d => { idx = (idx + d + list.length) % list.length; paint(); };
    const close = () => { lb.classList.add('hidden'); clearInterval(show); show = null; b.querySelector('[data-play]').textContent = '▶ slideshow'; };
    b.querySelector('[data-prev]').onclick = () => step(-1); b.querySelector('[data-next]').onclick = () => step(1); b.querySelector('[data-x]').onclick = close;
    b.querySelector('[data-play]').onclick = e => { if (show) { clearInterval(show); show = null; e.target.textContent = '▶ slideshow'; } else { show = setInterval(() => step(1), 3000); e.target.textContent = '⏸ pause'; } };
    img.onclick = () => { zoom = zoom === 1 ? 2 : 1; img.style.transform = `scale(${zoom})`; };
    b.querySelector('[data-view]').addEventListener('wheel', e => { e.preventDefault(); zoom = Math.max(1, Math.min(4, zoom - e.deltaY * .002)); img.style.transform = `scale(${zoom})`; }, { passive: false });
    let sx = null; const v = b.querySelector('[data-view]'); v.addEventListener('pointerdown', e => sx = e.clientX); v.addEventListener('pointerup', e => { if (sx != null && zoom === 1 && Math.abs(e.clientX - sx) > 50) step(e.clientX < sx ? 1 : -1); sx = null; });
    const kd = e => { if (!OS.isActive('photos') || lb.classList.contains('hidden')) return; if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); if (e.key === 'Escape') close(); };
    addEventListener('keydown', kd); win.addEventListener('close', () => { removeEventListener('keydown', kd); clearInterval(show); });
    b.querySelectorAll('.al').forEach(x => x.onclick = () => album(x.dataset.al));
    win._go = a => { album(a.project || ''); if (a.project != null && a.index != null) open(a.index); };
    win._go(args || {});
  } });
})();
