/* apps/system.js — System Monitor (btop-style), Wallpapers, Contact. */
OS.app({ id: 'sysmon', title: 'btop — system monitor', icon: '📊', label: 'Monitor', sub: 'btop', color: '#57d98b', order: 75, w: 700, h: 470, desktop: false, dock: false, phone: true, bodyCls: 'bg-crust/80',
  render(b, win) {
    const D = OS.D;
    const procs = [...D.projects.map(p => [p.id, p.kind, p.status]), ...D.experience.filter(e => !e.end).map(e => [e.company.toLowerCase().split(' ')[0] + '-dayjob', 'svc', 'RUNNING']), ['kubi', 'pet', 'GOOD_BOY'], ['coffee-daemon', 'svc', 'BREWING'], ['f1-highlights', 'media', 'SUNDAY'], ['imposter-syndrome', 'zombie', 'IGNORED']];
    b.innerHTML = `<div class="term p-3 h-full flex flex-col gap-3 text-[12px]">
      <div class="grid sm:grid-cols-2 gap-3"><div class="rounded-lg border border-surface p-2"><div class="text-mauve">cpu <span data-cpu></span></div><canvas data-g class="w-full h-20 block"></canvas></div>
        <div class="rounded-lg border border-surface p-2 space-y-1"><div class="text-mauve">mem / disk</div>${[['brain', 72, 'green'], ['caffeine', 87, 'peach'], ['k8s knowledge', 91, 'blue'], ['free time', 6, 'red']].map(([n, v, c]) => `<div class="flex items-center gap-2"><span class="w-28 truncate">${n}</span><div class="flex-1 h-2 rounded bg-surface overflow-hidden"><div class="h-full bg-${c}" style="width:${v}%"></div></div><span class="w-9 text-right">${v}%</span></div>`).join('')}</div></div>
      <div class="rounded-lg border border-surface p-2 flex-1 overflow-auto"><div class="text-mauve mb-1">proc · click a row to send SIGTERM</div>
        <div class="grid grid-cols-[50px_1fr_70px_110px] gap-x-2 text-overlay"><span>PID</span><span>NAME</span><span>TYPE</span><span>STATE</span></div>
        ${procs.map(([n, k, s], i) => `<button data-k="${n}" class="w-full text-left grid grid-cols-[50px_1fr_70px_110px] gap-x-2 hover:bg-surface rounded"><span class="text-overlay">${1000 + i * 37}</span><span class="truncate">${n}</span><span>${k}</span><span class="text-green truncate">${s}</span></button>`).join('')}</div></div>`;
    const cv = b.querySelector('[data-g]'), ctx = cv.getContext('2d'), pts = Array(60).fill(5);
    const draw = () => { if (!win.isConnected) return; const W = cv.width = cv.clientWidth * 2, H = cv.height = 160; pts.push(OS.cpu || 5); pts.shift(); b.querySelector('[data-cpu]').textContent = (OS.cpu || 5) + '%';
      ctx.beginPath(); pts.forEach((v, i) => ctx[i ? 'lineTo' : 'moveTo'](i / 59 * W, H - v / 100 * H)); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fillStyle = OS.chaos ? '#f06a5a55' : '#57d98b44'; ctx.fill(); ctx.strokeStyle = OS.chaos ? '#f06a5a' : '#57d98b'; ctx.lineWidth = 3; ctx.stroke(); setTimeout(draw, 1000); };
    draw();
    b.querySelectorAll('[data-k]').forEach(r => r.onclick = () => { const n = r.dataset.k;
      const msg = { kubi: 'kill: cannot kill kubi: operation not permitted (he is a good boy)', 'imposter-syndrome': 'Killed. It\'ll respawn on Monday though.', 'coffee-daemon': 'SIGTERM ignored. coffee-daemon is load-bearing.' }[n] || `${n}: received SIGTERM… restarted by systemd in 0.4s (Restart=always)`;
      OS.notify('kill', msg, '💀'); r.animate([{ opacity: 1 }, { opacity: .2 }, { opacity: 1 }], { duration: 600 }); });
  } });

OS.app({ id: 'wallpaper', title: 'Wallpapers', icon: '🎨', label: 'Wallpapers', sub: 'themes', color: '#e2a7c9', order: 85, w: 640, h: 520, dock: false,
  render(b, win) {
    const fs = OS.fs, esc = OS.esc, DIR = '~/Pictures/Wallpapers';
    const tile = (key, inner, name, sub, del) => `<div class="group relative"><button data-w="${esc(key)}" class="block w-full text-left"><div class="relative overflow-hidden h-24 rounded-xl border-2 ${OS.currentWall() === key ? 'border-mauve' : 'border-transparent group-hover:border-mauve/60'} transition" ${inner}></div>
      <div class="mt-1 text-[13px] font-semibold truncate">${OS.currentWall() === key ? '✓ ' : ''}${esc(name)}</div><div class="text-[11px] text-overlay truncate">${esc(sub)}</div></button>
      ${del ? `<button data-del="${esc(del)}" title="delete" class="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-crust/80 text-[13px] sm:opacity-0 group-hover:opacity-100 transition">✕</button>` : ''}</div>`;
    const draw = () => {
      const mine = fs && fs.isDir(DIR) ? fs.list(DIR).filter(fs.isImage) : [], cur = OS.currentWall();
      if (fs && cur.startsWith('file:') && !mine.some(n => n.path === cur.slice(5)) && fs.get(cur.slice(5))) mine.unshift(fs.get(cur.slice(5)));
      b.innerHTML = `<div class="p-4">
        <div class="flex items-center gap-2"><b class="text-[13px]">Your pictures</b><span class="text-[11px] text-overlay truncate">saved in this browser · ${esc(DIR)}</span></div>
        <div class="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-3">
          <button data-up class="group text-left"><div class="h-24 rounded-xl border-2 border-dashed border-surface group-hover:border-mauve grid place-items-center text-center text-[12px] text-sub transition"><div><div class="text-2xl">＋</div>Upload an image</div></div>
            <div class="mt-1 text-[13px] font-semibold">Use your own</div><div class="text-[11px] text-overlay">JPG, PNG, WebP, GIF…</div></button>
          ${mine.map(n => tile('file:' + n.path, `style="background:#111 url('${fs.url(n.path)}') center/cover"`, fs.base(n.path), fs.fmtSize(n.size || 0), fs.parent(n.path) === DIR ? n.path : null)).join('')}</div>
        <div class="mt-5 text-[13px] font-bold">Built in</div>
        <div class="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-3">${OS.walls.map(([c, n, s]) => tile(c, '', n, s)).join('')}</div>
        <p class="mt-4 text-[11px] text-overlay">Tip: in Files, any picture has a “Set as wallpaper” button too.</p></div>`;
      // built-in thumbnails: put the wallpaper class on the preview box
      b.querySelectorAll('[data-w]').forEach(x => { const k = x.dataset.w; if (!k.startsWith('file:')) x.firstElementChild.classList.add(k); });
      b.querySelectorAll('[data-w]').forEach(x => x.onclick = () => { OS.setWall(x.dataset.w); draw(); });
      b.querySelectorAll('[data-del]').forEach(x => x.onclick = async e => { e.stopPropagation(); if (await fs.trash(x.dataset.del)) draw(); });
      const up = b.querySelector('[data-up]');
      up.onclick = async () => {
        if (!fs) return;
        const files = (await OS.pickFiles('image/*', false)).filter(f => /^image\//.test(f.type) || /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/i.test(f.name));
        if (!files.length) return;
        try { await fs.mkdir(DIR, { parents: true }); const [p] = await fs.importFiles(DIR, files); if (p) { OS.setWall('file:' + p); OS.notify('Wallpapers', 'Your picture is now the wallpaper. It stays after you close the tab.', '🎨'); } }
        catch (e) { OS.notify('Wallpapers', fs.explain(e), '⚠️'); }
        draw();
      };
    };
    draw();
    if (fs) { const off = fs.on(() => win.isConnected && draw()); win.addEventListener('close', off); }
  } });

OS.app({ id: 'contact', title: 'Contact', icon: '📨', label: 'Contact', sub: 'mailto', color: '#f5a25d', order: 80, w: 440, h: 400,
  render(b) {
    const P = OS.D.profile;
    b.innerHTML = `<div class="p-6"><div class="text-4xl">📨</div><h2 class="text-xl font-extrabold mt-2">Let's ship something.</h2><p class="text-[13px] text-overlay mt-1">${P.status}. Response time p95: under 24h.</p>
      <div class="mt-5 space-y-2 text-[13px]">
        <a class="flex items-center gap-3 p-3 rounded-xl bg-surface/60 hover:bg-surface" href="mailto:${P.email}">✉️ <span class="font-mono truncate">${P.email}</span></a>
        <button data-copy class="w-full flex items-center gap-3 p-3 rounded-xl bg-surface/60 hover:bg-surface text-left">📋 copy email address</button>
        ${P.socials.map(s => `<a class="flex items-center gap-3 p-3 rounded-xl bg-surface/60 hover:bg-surface" href="${s.url}" target="_blank" rel="noopener">${s.icon} ${s.label}</a>`).join('')}</div></div>`;
    b.querySelector('[data-copy]').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(P.email).catch(() => {}); OS.notify('wl-copy', 'Email copied to clipboard. Kubi approves this outreach.', '📋'); };
  } });
