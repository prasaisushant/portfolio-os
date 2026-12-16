/* apps/files.js — file manager. Projects, Experience, Certifications, Skills, Trash.
   Everything renders from data.js; adding an item there adds a folder/entry here. */
OS.app({ id: 'files', title: 'Files — ~/Projects', icon: '📁', label: 'Projects', sub: '~/Projects', color: '#e8c468', order: 20, w: 780, h: 520,
  onArgs(win, a) { win._go && win._go(a); },
  render(b, win, args) {
    const D = OS.D, esc = OS.esc;
    const fs = OS.fs, mine = [['~', '🏠', 'Home'], ['~/Desktop', '🖥️', 'Desktop'], ['~/Documents', '📂', 'Documents'], ['~/Downloads', '📥', 'Downloads'], ['~/Pictures', '🖼️', 'Pictures']];
    const places = [['projects', '📁', 'Projects', D.projects.length], ['experience', '💼', 'Experience', D.experience.length], ['certs', '🎓', 'Certifications', D.certs.length], ['skills', '🧰', 'Skills', D.skills.length], ['trash', '🗑️', 'Trash', 5]];
    b.innerHTML = `<div class="flex h-full">
      <aside class="w-44 shrink-0 bg-mantle/60 p-2 text-[13px] hidden sm:block"><div class="text-[10px] uppercase tracking-widest text-overlay px-2 py-1">Places</div>
        ${places.map(([k, i, l, n]) => `<button data-pl="${k}" class="w-full text-left px-2 py-1.5 rounded-lg hover:bg-surface flex gap-2"><span>${i}</span><span class="flex-1">${l}</span><span class="text-[10px] font-mono text-overlay">${n}</span></button>`).join('')}
        ${fs ? `<div class="text-[10px] uppercase tracking-widest text-overlay px-2 py-1 mt-3">My files</div>
        ${mine.map(([p, i, l]) => `<button data-up="${p}" class="w-full text-left px-2 py-1.5 rounded-lg hover:bg-surface flex gap-2"><span>${i}</span><span class="flex-1">${l}</span><span data-n="${p}" class="text-[10px] font-mono text-overlay"></span></button>`).join('')}` : ''}
        <div class="text-[10px] uppercase tracking-widest text-overlay px-2 py-1 mt-3">Bookmarks</div>
        <button data-open="sites" class="w-full text-left px-2 py-1.5 rounded-lg hover:bg-surface flex gap-2"><span>🌐</span>Browser</button>
        <button data-open="resume" class="w-full text-left px-2 py-1.5 rounded-lg hover:bg-surface flex gap-2"><span>📄</span>Resume.pdf</button></aside>
      <div class="flex-1 min-w-0 flex flex-col">
        <div class="flex items-center gap-2 px-3 py-2 border-b border-surface text-[12px] font-mono"><button data-back class="px-2 rounded hover:bg-surface">←</button><span data-path class="truncate text-overlay">~/Projects</span>
          <select data-mob class="sm:hidden ml-auto bg-surface rounded px-1 max-w-[45%]"><optgroup label="Portfolio">${places.map(([k, , l]) => `<option value="${k}">${l}</option>`).join('')}</optgroup>${fs ? `<optgroup label="My files">${mine.map(([p, , l]) => `<option value="u:${p}">${l}</option>`).join('')}</optgroup>` : ''}</select></div>
        <div data-view class="flex-1 overflow-auto p-4"></div></div></div>`;
    const view = b.querySelector('[data-view]'), path = b.querySelector('[data-path]'), mob = b.querySelector('[data-mob]'); let stack = [];
    const MOBV = { '~/Projects': 'projects', '~/Experience': 'experience', '~/Certifications': 'certs', '~/Skills': 'skills', '~/.local/share/Trash': 'trash' };
    const show = (fn, p, live) => { stack.push([fn, p, live]); path.textContent = p; fn(); view.scrollTop = 0;
      const v = live ? 'u:' + p : MOBV[p]; if (v && [...mob.options].some(o => o.value === v)) mob.value = v; };
    const grid = () => { view.innerHTML = `<div class="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3">${D.projects.map(p => `
        <button data-p="${p.id}" class="group rounded-2xl p-3 hover:bg-surface/70 text-center transition"><div class="text-5xl group-hover:scale-110 transition">📁</div><div class="-mt-6 text-xl">${p.icon}</div>
        <div class="mt-2 text-[13px] font-semibold leading-tight">${esc(p.name)}</div><div class="text-[10px] font-mono mt-0.5" style="color:${p.color}">${p.status} · ${p.year}</div></button>`).join('')}
        <div class="col-span-full text-[11px] font-mono text-overlay mt-2">${D.projects.length} folders · single click is fine, this isn't 1998</div></div>`;
      view.querySelectorAll('[data-p]').forEach(x => x.onclick = () => openCase(x.dataset.p)); };
    const openCase = id => { const p = D.projects.find(x => x.id === id); if (!p) return; show(() => {
      const links = [p.links.live && `<a class="chip !bg-mauve !text-crust font-bold" href="${p.links.live}" target="_blank" rel="noopener">▶ live site ↗</a>`, p.links.repo && `<a class="chip" href="${p.links.repo}" target="_blank" rel="noopener">🐙 repo ↗</a>`].filter(Boolean).join('');
      view.innerHTML = `<div class="max-w-2xl"><div class="flex items-center gap-3"><div class="w-12 h-12 rounded-xl grid place-items-center text-2xl" style="background:${p.color}33">${p.icon}</div>
        <div class="min-w-0"><h2 class="text-xl font-extrabold">${esc(p.name)}</h2><div class="font-mono text-[11px] text-overlay">${p.kind}/${p.id} · ${p.role} · ${p.year}</div></div></div>
        <p class="mt-3 text-[14px] text-sub">${p.summary}</p>
        <div class="mt-4 flex gap-1 text-[12px] font-mono">${['README', 'architecture', 'impact', 'stack', 'photos'].map((t, i) => `<button data-t="${i}" class="px-3 py-1 rounded-lg ${i ? '' : 'bg-surface'}">${t}</button>`).join('')}</div>
        <div data-tab class="mt-4"></div>${links ? `<div class="mt-5 flex gap-2">${links}</div>` : ''}</div>`;
      const tabs = [
        () => `<p class="text-[14px] leading-relaxed">${p.description}</p>`,
        () => `<div class="flex flex-wrap items-center gap-2">${p.arch.map(([l, i], k) => `<button data-node="${esc(l)}" class="rounded-xl border border-surface px-3 py-2 text-center hover:border-mauve hover:-translate-y-1 transition"><div class="text-xl">${i}</div><div class="text-[11px] font-mono mt-1">${esc(l)}</div></button>${k < p.arch.length - 1 ? '<span class="text-overlay">→</span>' : ''}`).join('')}</div><p class="mt-3 text-[11px] font-mono text-overlay">click a node to send a test packet</p>`,
        () => `<ul class="space-y-1.5 text-[14px]">${p.highlights.map(d => `<li class="flex gap-2"><span class="text-green">✓</span>${d}</li>`).join('')}</ul>`,
        () => `<div class="flex flex-wrap gap-1.5">${p.stack.map(s => `<span class="chip">${esc(s)}</span>`).join('')}</div>`,
        () => `<div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${(OS.photosOf ? OS.photosOf(p) : []).map((ph, i) => `<button data-open="photos" data-args='{"project":"${p.id}","index":${i}}' class="rounded-lg overflow-hidden aspect-[16/10] bg-surface/50 hover:ring-2 ring-mauve"><img src="${ph.src}" loading="lazy" class="w-full h-full object-cover" alt="${esc(ph.caption || p.name)}"/></button>`).join('')}</div><p class="mt-2 text-[11px] font-mono text-overlay">${(p.images || []).length ? 'click to open in Photos' : 'no screenshots yet · add them in data.js → images'}</p>`];
      const tab = view.querySelector('[data-tab]'); const setT = i => { view.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('bg-surface', x.dataset.t == i)); tab.innerHTML = tabs[i]();
        tab.querySelectorAll('[data-node]').forEach(n => n.onclick = () => { n.animate([{ boxShadow: '0 0 0 0 #3daee9' }, { boxShadow: '0 0 0 10px transparent' }], { duration: 500 }); OS.notify('tcpdump', `packet → ${n.dataset.node}: 200 OK in ${3 + Math.floor(Math.random() * 40)}ms`, '📦'); }); };
      view.querySelectorAll('[data-t]').forEach(t => t.onclick = () => setT(+t.dataset.t)); setT(0);
      OS.log(`read case study <span class="text-mauve">${esc(p.name)}</span>`);
    }, `~/Projects/${p.id}/README.md`); };
    /* ---------- the visitor's own files (apps/userfs.js) ---------- */
    const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
    const crumbs = d => { const parts = d.split('/'); return parts.map((x, i) => `<button data-cr="${esc(parts.slice(0, i + 1).join('/'))}" class="hover:text-mauve">${esc(x)}</button>`).join('<span class="text-overlay">/</span>'); };
    const itemMenu = (anchor, p) => { const n = fs.get(p); if (!n) return; const M = document.getElementById('ctxmenu');
      const items = [['📂', 'Open', () => openUser(p)], ['✏️', 'Rename', () => fs.rename(p)], ...(n.type === 'file' ? [['⬇️', 'Download', () => fs.download(p)]] : []),
        ...(fs.isImage(n) ? [['🎨', 'Set as wallpaper', () => OS.setWall('file:' + p)]] : []), ...(fs.parent(p) !== '~/Desktop' && n.type === 'file' ? [['🖥️', 'Copy to Desktop', () => fs.copy(p, '~/Desktop').catch(e => OS.notify('Files', fs.explain(e), '⚠️'))]] : []), ['🗑️', 'Delete', () => fs.trash(p)]];
      M.innerHTML = items.map(([i, l], k) => `<button class="menu-item" data-k="${k}"><span>${i}</span>${l}</button>`).join('');
      M.querySelectorAll('[data-k]').forEach(x => x.onclick = () => { M.classList.add('hidden'); items[x.dataset.k][2](); });
      const r = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: anchor.x, bottom: anchor.y };
      M.style.left = Math.max(8, Math.min(r.left, innerWidth - 220)) + 'px'; M.style.top = Math.max(8, Math.min(r.bottom + 4, innerHeight - items.length * 34 - 16)) + 'px'; M.classList.remove('hidden'); };
    const openUser = p => { const n = fs.get(p); if (!n) return; if (n.type === 'dir') browse(p); else if (fs.isText(n)) OS.open('editor', { path: p }); else viewFile(p); };
    const browse = dir => { dir = fs.norm(dir); show(() => {
      if (!fs.isDir(dir)) { view.innerHTML = `<div class="text-overlay text-[13px]">This folder no longer exists. <button data-cr="~" class="underline">Go home</button></div>`; view.querySelector('[data-cr]').onclick = () => browse('~'); return; }
      const items = fs.list(dir), writable = fs.canWrite(fs.join(dir, 'x')), home = dir === '~';
      const builtins = home ? [['projects', '📁', 'projects', 'portfolio'], ['experience', '💼', 'experience', 'portfolio'], ['certs', '🎓', 'certifications', 'portfolio'], ['skills', '🧰', 'skills', 'portfolio']] : [];
      view.innerHTML = `<div class="flex flex-wrap items-center gap-1.5 mb-3">
          <button data-act="mkdir" class="chip">📁 New folder</button><button data-act="touch" class="chip">📝 New file</button><button data-act="upload" class="chip !bg-mauve !text-crust font-bold">⬆ Upload</button>
          <span class="ml-auto font-mono text-[11px] text-overlay truncate hidden sm:inline">${crumbs(dir)}</span></div>
        <div data-drop class="relative min-h-[70%] rounded-xl transition">
        <div class="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-2">
          ${builtins.map(([pl, i, l, sub]) => `<button data-pl2="${pl}" class="group rounded-2xl p-2 hover:bg-surface/70 text-center transition"><div class="h-16 grid place-items-center text-4xl">${i}</div><div class="mt-1 text-[12px] font-semibold truncate">${l}</div><div class="text-[10px] font-mono text-overlay">🔒 ${sub}</div></button>`).join('')}
          ${items.map(n => { const nm = fs.base(n.path), img = fs.isImage(n) && n.size < 15e6;
            return `<div class="group relative rounded-2xl hover:bg-surface/70 transition"><button data-u="${esc(n.path)}" class="w-full p-2 text-center" title="${esc(nm)}">
              <div class="h-16 grid place-items-center">${img ? `<img src="${fs.url(n.path)}" alt="" loading="lazy" class="max-h-16 max-w-full rounded-md object-cover shadow"/>` : `<span class="text-4xl">${fs.icon(n)}</span>`}</div>
              <div class="mt-1 text-[12px] font-semibold leading-tight break-words line-clamp-2">${esc(nm)}</div><div class="text-[10px] font-mono text-overlay truncate">${n.type === 'dir' ? fs.list(n.path).length + ' items' : fs.fmtSize(n.size || 0)} · ${ago(n.mtime)}</div></button>
              <button data-more="${esc(n.path)}" class="absolute top-1 right-1 w-7 h-7 rounded-full hover:bg-surface text-[14px] sm:opacity-0 group-hover:opacity-100 focus:opacity-100" title="more" aria-label="more actions for ${esc(nm)}">⋯</button></div>`; }).join('')}
        </div>
        ${items.length ? '' : `<div class="mt-6 text-center text-[13px] text-overlay">${home ? '' : 'This folder is empty.<br/>'}<span class="hidden sm:inline">Drop files from your computer here, or use </span><span class="sm:hidden">Tap </span><b>Upload</b> to add files${OS.isMobile() ? ' from your phone' : ''}.</div>`}
        <div class="mt-4 text-[10px] font-mono text-overlay">${items.length} item${items.length === 1 ? '' : 's'} · ${fs.persistent ? 'saved in this browser, still here after you close the tab' : 'browser storage is unavailable (private window?), files last until the tab closes'}</div>
        <div data-hint class="hidden absolute inset-0 rounded-xl border-2 border-dashed border-mauve bg-mauve/10 grid place-items-center text-[14px] font-semibold pointer-events-none">Drop to upload into ${esc(fs.base(dir))}</div></div>`;
      view.querySelectorAll('[data-cr]').forEach(x => x.onclick = () => browse(x.dataset.cr));
      view.querySelectorAll('[data-pl2]').forEach(x => x.onclick = () => PL[x.dataset.pl2]());
      view.querySelectorAll('[data-u]').forEach(x => { x.onclick = () => openUser(x.dataset.u); x.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); itemMenu({ x: e.clientX, y: e.clientY }, x.dataset.u); }; });
      view.querySelectorAll('[data-more]').forEach(x => x.onclick = e => { e.stopPropagation(); itemMenu(x, x.dataset.more); });
      const act = { mkdir: () => fs.newFolder(dir), touch: () => fs.newFile(dir), upload: () => fs.upload(dir) };
      view.querySelectorAll('[data-act]').forEach(x => { if (!writable) x.disabled = true; x.onclick = () => act[x.dataset.act](); });
      const drop = view.querySelector('[data-drop]'), hint = view.querySelector('[data-hint]');
      drop.ondragover = e => { if (![...(e.dataTransfer.types || [])].includes('Files')) return; e.preventDefault(); e.stopPropagation(); hint.classList.remove('hidden'); };
      drop.ondragleave = e => { if (!drop.contains(e.relatedTarget)) hint.classList.add('hidden'); };
      drop.ondrop = e => { e.preventDefault(); e.stopPropagation(); hint.classList.add('hidden'); if (!e.dataTransfer.files.length) return;
        fs.importFiles(dir, e.dataTransfer.files).then(d => d.length && OS.notify('Files', `Saved ${d.length} file${d.length > 1 ? 's' : ''} to ${esc(dir)}`, '📥')).catch(err => OS.notify('Files', fs.explain(err), '⚠️')); };
    }, dir, true); };
    const viewFile = p => { show(() => {
      const n = fs.get(p); if (!n) { view.innerHTML = `<div class="text-overlay text-[13px]">This file no longer exists.</div>`; return; }
      const nm = fs.base(p), img = fs.isImage(n), vid = /^video\//.test(n.mime), aud = /^audio\//.test(n.mime), pdf = /pdf/.test(n.mime);
      view.innerHTML = `<div class="flex flex-wrap items-center gap-1.5 mb-3"><button data-x="up" class="chip">← ${esc(fs.base(fs.parent(p)))}</button><b class="text-[13px] truncate">${esc(nm)}</b>
          <span class="font-mono text-[11px] text-overlay">${fs.fmtSize(n.size || 0)} · ${esc(n.mime || '')}</span></div>
        <div class="rounded-xl bg-crust/60 p-2 grid place-items-center min-h-[200px]">${img ? `<img src="${fs.url(p)}" alt="${esc(nm)}" class="max-w-full max-h-[55vh] rounded-lg object-contain"/>`
          : vid ? `<video src="${fs.url(p)}" controls class="max-w-full max-h-[55vh] rounded-lg"></video>` : aud ? `<audio src="${fs.url(p)}" controls class="w-full"></audio>`
          : `<div class="text-center p-6"><div class="text-6xl">${fs.icon(n)}</div><div class="mt-2 text-[13px] text-sub">No preview for this kind of file.</div></div>`}</div>
        <div class="mt-3 flex flex-wrap gap-2">${img ? `<button data-x="wall" class="chip !bg-mauve !text-crust font-bold">🎨 Set as wallpaper</button>` : ''}${pdf || vid || aud || img ? `<a class="chip" href="${fs.url(p)}" target="_blank" rel="noopener">↗ Open in new tab</a>` : ''}
          <button data-x="dl" class="chip">⬇ Download</button><button data-x="ren" class="chip">✏️ Rename</button><button data-x="del" class="chip !text-red">🗑️ Delete</button></div>`;
      const X = { up: () => browse(fs.parent(p)), wall: () => { OS.setWall('file:' + p); OS.notify('Wallpapers', `${esc(nm)} is your wallpaper now.`, '🎨'); }, dl: () => fs.download(p),
        ren: async () => { const q = await fs.rename(p); if (q) { stack.pop(); viewFile(q); } }, del: async () => { if (await fs.trash(p)) { stack.pop(); browse(fs.parent(p)); } } };
      view.querySelectorAll('[data-x]').forEach(x => x.onclick = () => X[x.dataset.x]());
    }, p, true); };
    const counts = () => b.querySelectorAll('[data-n]').forEach(x => { x.textContent = fs.isDir(x.dataset.n) ? fs.list(x.dataset.n).length : ''; });
    if (fs) {
      b.querySelectorAll('[data-up]').forEach(x => x.onclick = () => browse(x.dataset.up));
      const off = fs.on(() => { if (!win.isConnected) return; counts(); const top = stack[stack.length - 1]; if (top && top[2]) { const st = view.scrollTop; top[0](); view.scrollTop = st; } });
      win.addEventListener('close', off); fs.ready.then(counts);
    }

    const PL = {
      home: () => fs && browse('~'),
      projects: () => show(grid, '~/Projects'),
      experience: () => show(() => view.innerHTML = D.experience.map(e => `<div class="relative pl-5 pb-5 border-l-2 border-mauve/40"><span class="absolute -left-[7px] top-1 w-3 h-3 rounded-full ${e.end ? 'bg-overlay' : 'bg-green animate-pulse'}"></span>
          <div class="font-mono text-[11px] text-overlay">${OS.fmtYM(e.start)} – ${OS.fmtYM(e.end)} · ${esc(e.location)}</div><div class="font-bold">${esc(e.role)} · <span class="text-blue">${esc(e.company)}</span></div>
          <ul class="mt-1 text-[13px] space-y-1 text-sub">${e.points.map(x => `<li>• ${x}</li>`).join('')}</ul><div class="mt-2 flex flex-wrap gap-1">${(e.stack || []).map(s => `<span class="chip !text-[10px] !py-0.5">${esc(s)}</span>`).join('')}</div></div>`).join('')
        + D.education.map(e => `<div class="relative pl-5 pb-5 border-l-2 border-blue/40"><span class="absolute -left-[7px] top-1 w-3 h-3 rounded-full bg-blue"></span><div class="font-mono text-[11px] text-overlay">${e.start} – ${e.end}</div><div class="font-bold">🎓 ${esc(e.degree)}</div><div class="text-[13px] text-sub">${esc(e.school)}</div></div>`).join('')
        + D.activities.map(a => `<div class="relative pl-5 pb-2 border-l-2 border-pink/40"><span class="absolute -left-[7px] top-1 w-3 h-3 rounded-full bg-pink"></span><div class="font-bold">🎤 ${esc(a.title)}</div><div class="text-[13px] text-sub">${a.detail}</div></div>`).join(''), '~/Experience'),
      certs: () => show(() => view.innerHTML = `<div class="grid sm:grid-cols-2 gap-2">${D.certs.map(c => `<a href="${c.verify}" target="_blank" rel="noopener" class="group rounded-xl bg-surface/60 hover:bg-surface p-3 text-[13px] flex gap-2.5"><span class="text-xl">🎓</span><span class="min-w-0"><b class="block leading-tight">${esc(c.name)}</b><span class="font-mono text-[10px] text-overlay">${c.issuer} · ${c.code} · ${c.year}</span><span class="block text-[10px] text-green opacity-0 group-hover:opacity-100">verify ↗</span></span></a>`).join('')}</div>`, '~/Certifications'),
      skills: () => show(() => { const cats = [...new Set(D.skills.map(s => s.cat))];
        view.innerHTML = cats.map(k => `<div class="mb-3"><div class="font-mono text-[11px] text-mauve">${k}/</div><div class="flex flex-wrap gap-1.5 mt-1">${D.skills.filter(s => s.cat === k).map(s => `<span class="chip" style="box-shadow:inset 3px 0 0 ${s.color}">${esc(s.name)}</span>`).join('')}</div></div>`).join('')
          + `<button data-open="stacksmash" class="chip mt-2">🎱 play with these in Stack Smash →</button>`; }, '~/Skills'),
      eggs: () => show(() => { if (OS.egg) OS.egg('spoiler'); const E = OS.EGGS || [], F = OS.eggsFound ? OS.eggsFound() : {}, n = E.filter(e => F[e[0]]).length;
        const row = ([id, nm, , how]) => { const term = how.startsWith('terminal: '), cmd = term ? how.slice(10) : '', run = cmd.split(',')[0];
          return `<div class="flex items-start gap-2 px-2 py-1.5 rounded-lg ${F[id] ? 'bg-green/10' : 'bg-surface/40'}"><span class="w-4 shrink-0">${F[id] ? '✅' : '🥚'}</span><div class="min-w-0 flex-1"><b class="text-[13px]">${esc(nm)}</b><div class="font-mono text-[11px] text-sub break-words">${term ? '⌨️ ' + esc(cmd) : esc(how)}</div></div>${term ? `<button data-try="${esc(run)}" class="chip !text-[10px] shrink-0">▶ try</button>` : ''}</div>`; };
        view.innerHTML = `<div class="font-mono text-[11px] text-overlay">easter-eggs.md · rescued from the Trash</div><h2 class="text-lg font-bold mt-1">🥚 Every easter egg, and how to trigger it</h2>
          <p class="text-[12px] text-sub mt-1">Spoilers ahead. You have found <b class="text-yellow">${n}/${E.length}</b>. Terminal ones have a ▶ try button. Progress is also shown by the terminal command <span class="font-mono">eggs</span>.</p>
          <div class="mt-3 font-mono text-[11px] text-mauve">## in the terminal</div><div class="mt-1 space-y-1">${E.filter(e => e[3].startsWith('terminal: ')).map(row).join('')}</div>
          <div class="mt-4 font-mono text-[11px] text-mauve">## on the desktop</div><div class="mt-1 space-y-1">${E.filter(e => !e[3].startsWith('terminal: ')).map(row).join('')}</div>`;
        view.querySelectorAll('[data-try]').forEach(x => x.onclick = () => { OS.open('terminal'); setTimeout(() => { const w = OS.wins.terminal; if (w && w._run) w._run(x.dataset.try); }, 250); }); }, '~/.local/share/Trash/easter-eggs.md'),
      trash: () => show(() => { view.innerHTML = `<button data-eggs class="w-full text-left flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-yellow/10 text-[13px] font-mono">🥚 easter-eggs.md<span class="ml-auto text-[10px] text-yellow">open (definitely not deleting this one)</span></button>` + [['Jenkinsfile.old', 'Migrated to GitHub Actions. Rest in pipelines.'], ['cis-score-45.txt', 'Superseded by cis-score-83.txt'], ['kubeconfig-prod-FINAL(2).yaml', 'Rotated. Nice try.'], ['sleep_schedule.ics', 'Corrupted by on-call rotation.']].map(([f, m]) => `<button data-tr="${m}" class="w-full text-left flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-surface text-[13px] font-mono">🗒️ ${f}<span class="ml-auto text-[10px] text-overlay">restore</span></button>`).join('');
        view.querySelectorAll('[data-tr]').forEach(x => x.onclick = () => { OS.notify('Trash', x.dataset.tr, '🗑️'); x.remove(); }); view.querySelector('[data-eggs]').onclick = () => PL.eggs(); }, '~/.local/share/Trash')
    };
    b.querySelectorAll('[data-pl]').forEach(x => x.onclick = () => PL[x.dataset.pl]());
    mob.onchange = e => { const v = e.target.value; if (v.startsWith('u:')) browse(v.slice(2)); else PL[v](); };
    b.querySelector('[data-back]').onclick = () => { if (stack.length > 1) { stack.pop(); const [fn, p] = stack.pop(); show(fn, p); } };
    win._go = a => { if (a.project) openCase(a.project); else if (a.place && PL[a.place]) PL[a.place]();
      else if (a.path && fs) fs.ready.then(() => { const n = fs.get(a.path); if (!n) browse('~'); else if (n.type === 'dir') browse(n.path); else viewFile(n.path); }); };
    PL.projects(); win._go(args || {});
  } });
