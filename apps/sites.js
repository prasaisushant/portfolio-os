/* apps/sites.js — "Browser": your other websites (data.js → websites).
   Sites load as a live preview. If the preview is blocked, an "Open site" card is shown instead.
   Set embed: false on a site in data.js to always show the card (for sites that refuse framing). */
OS.app({ id: 'sites', title: 'Browser', icon: '🌐', label: 'Browser', sub: 'my websites', color: '#89dceb', order: 70, w: 860, h: 560,
  onArgs(win, a) { a.url && win._load(a.url); },
  render(b, win, args) {
    const S = OS.D.websites, esc = OS.esc;
    b.innerHTML = `<div class="flex h-full flex-col sm:flex-row">
      <aside class="sm:w-60 shrink-0 bg-mantle/60 p-2 flex sm:flex-col gap-1 overflow-auto">${S.map((s, i) => `<button data-s="${i}" class="site text-left px-2.5 py-2 rounded-lg hover:bg-surface shrink-0 sm:shrink"><div class="text-[13px] font-semibold">${s.icon} ${esc(s.name)}</div><div class="text-[11px] text-overlay hidden sm:block leading-snug">${s.desc}</div></button>`).join('')}</aside>
      <div class="flex-1 min-w-0 flex flex-col"><div class="flex items-center gap-2 px-2 py-1.5 border-b border-surface"><button data-rl class="chip" title="reload">⟳</button>
        <div data-url class="flex-1 truncate font-mono text-[12px] bg-surface/60 rounded-full px-3 py-1">🔒 pick a site</div><a data-ext target="_blank" rel="noopener" class="chip">open ↗</a></div>
        <div class="relative flex-1"><iframe data-f class="absolute inset-0 w-full h-full bg-white hidden" referrerpolicy="no-referrer" loading="lazy"></iframe>
          <div data-warn class="hidden absolute bottom-2 left-1/2 -translate-x-1/2 glass rounded-full px-3 py-1.5 text-[11px] font-mono whitespace-nowrap">not loading? → <a data-ext2 target="_blank" rel="noopener" class="text-mauve underline">open in new tab ↗</a></div>
          <div data-card class="hidden absolute inset-0 overflow-auto grid place-items-center p-6 text-center bg-base"></div></div></div></div>`;
    const f = b.querySelector('[data-f]'), url = b.querySelector('[data-url]'), card = b.querySelector('[data-card]'), warn = b.querySelector('[data-warn]');
    const setUrl = u => { url.textContent = '🔒 ' + u.replace(/^https?:\/\//, '').replace(/\/$/, ''); b.querySelectorAll('[data-ext],[data-ext2]').forEach(a => a.href = u); b.querySelectorAll('.site').forEach((x, i) => x.classList.toggle('bg-surface', S[i].url === u)); };
    let cur = null;
    const showCard = (u, why) => {
      const s = S.find(x => x.url === u) || { name: u, url: u, icon: '🌐', desc: '' };
      f.classList.add('hidden'); f.removeAttribute('src'); warn.classList.add('hidden'); card.classList.remove('hidden');
      card.innerHTML = `<div class="max-w-sm"><div class="text-6xl">${s.icon}</div><h2 class="text-2xl font-extrabold mt-3">${esc(s.name)}</h2><div class="font-mono text-[12px] text-blue mt-1">${esc(u.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</div>
        <p class="mt-3 text-[14px] text-sub">${s.desc}</p>
        <a href="${u}" target="_blank" rel="noopener" class="inline-block mt-5 px-5 py-2.5 rounded-xl bg-mauve text-crust font-bold text-[14px]">Open site ↗</a>
        <p class="mt-3 text-[11px] font-mono text-overlay">${why || 'this site can\'t be previewed inside another page'}</p></div>`;
    };
    win._load = u => {
      const s = S.find(x => x.url === u) || {}; cur = u; setUrl(u); OS.log(`browsed ${esc(u)}`);
      if (s.embed === false) return showCard(u);
      card.classList.add('hidden'); f.classList.remove('hidden'); f.src = u;
      warn.classList.remove('hidden'); clearTimeout(win._wt); win._wt = setTimeout(() => warn.classList.add('hidden'), 7000);
    };
    // the page hosting this site may forbid iframes (CSP frame-src): detect it and fall back to the card
    const onCSP = e => { if (cur && /frame|child/.test(e.violatedDirective || e.effectiveDirective || '') && (e.blockedURI || '').startsWith(cur.replace(/\/$/, '').slice(0, 20))) showCard(cur, 'preview blocked here, open it in a new tab'); };
    document.addEventListener('securitypolicyviolation', onCSP); win.addEventListener('close', () => document.removeEventListener('securitypolicyviolation', onCSP));
    b.querySelectorAll('[data-s]').forEach(x => x.onclick = () => win._load(S[x.dataset.s].url));
    b.querySelector('[data-rl]').onclick = () => { if (f.getAttribute('src')) f.src = f.src; };
    win._load((args && args.url) || S[0].url);
  } });
