/* apps/welcome.js — the first window visitors see. Content comes from data.js → profile. */
OS.app({ id: 'welcome', title: 'welcome.md', icon: '👋', label: 'About', sub: 'welcome.md', color: '#3daee9', order: 90, w: 600, h: 540, dock: true,
  render(b) {
    const P = OS.D.profile, doors = [['resume', '📄', 'Resume', 'the facts, fast', 'blue'], ['arcade', '🏎️', 'Arcade', 'F1 race + more games', 'red'], ['terminal', '⌨️', 'Terminal', 'for the curious', 'mauve']];
    b.innerHTML = `<div class="p-6 md:p-8">
      <div class="font-mono text-xs text-mauve">~/welcome.md</div>
      <h1 class="text-3xl md:text-4xl font-extrabold tracking-tight mt-2">Hi, I'm ${OS.esc(P.name.split(' ')[0])} <button data-wave class="inline-block hover:animate-bounce">👋</button></h1>
      <p class="mt-1 text-blue font-semibold">${P.role} · ${P.location}</p>
      <p class="mt-4 text-[14px] leading-relaxed text-sub">${P.summary}</p>
      <p class="mt-3 text-[13px] text-overlay">This portfolio is a Linux desktop. Pick a door:</p>
      <div class="mt-4 grid grid-cols-3 gap-3">${doors.map(([id, i, t, s, c]) => `<button data-open="${id}" class="rounded-2xl p-3 md:p-4 bg-${c}/15 hover:bg-${c}/25 border border-${c}/30 text-left transition hover:-translate-y-0.5"><div class="text-2xl">${i}</div><div class="font-bold mt-1">${t}</div><div class="text-[11px] text-overlay">${s}</div></button>`).join('')}</div>
      <div class="mt-5 flex flex-wrap gap-2"><span class="chip text-green">● ${P.status}</span>${P.socials.map(s => `<a class="chip" href="${s.url}" target="_blank" rel="noopener">${s.icon} ${s.label}</a>`).join('')}<button data-open="sites" class="chip">🌐 my other sites</button></div>
      <p class="mt-5 text-[11px] font-mono text-overlay">tip: click anything in the top bar · Alt+Space launcher · Alt+T tile · right-click the desktop</p></div>`;
    let waves = 0; b.querySelector('[data-wave]').onclick = () => { waves++; OS.say(waves > 3 ? 'Okay he gets it, you\'re friendly. 🐾' : 'Woof! Waving back! 🐕'); };
  } });
