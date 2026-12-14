/* apps/quiz.js — "Root Cause": learn DevOps by fixing incidents (ported from the DevOpsHub 403 game).
   Data lives in apps/rootcause/: catalog.js (always loaded), tier-tN.js (questions, loaded when a tier is
   played) and notes-tN.js (study notes, loaded when opened). 5 tiers x 20 levels x 10 incidents.
   Rules, same as the original: clear a level with 7/10 (+50 XP), +10 XP x difficulty for each incident
   solved the first time, a 12-question placement test (75%) skips a tier (+100 XP) and shows its skip code,
   per-question memory drives the per-topic skill bars, a run in progress resumes. Saved in localStorage. */
OS.app({ id: 'quiz', title: 'Root Cause · Ops Arcade', icon: '📟', label: 'Root Cause', sub: 'DevOps incident quiz', color: '#e8c468', order: 45, w: 880, h: 620, bodyCls: 'bg-crust',
  render(b, win) {
    const RC = window.RC || {}, CAT = RC.catalog, esc = OS.esc;
    if (!CAT) { b.innerHTML = '<p class="p-6 text-overlay">Quiz data did not load (apps/rootcause/catalog.js).</p>'; return; }
    const qs = document.querySelector('script[src$="apps/quiz.js"]'), base = qs ? qs.src.replace(/quiz\.js.*$/, 'rootcause/') : 'apps/rootcause/';
    const loaded = {};
    const need = (kind, tid) => { const ok = kind === 'tier' ? CAT.tiers.find(t => t.id === tid).levels.every(l => RC.levels[l.id]) : RC.notes[tid];
      if (ok) return Promise.resolve(); const f = `${kind}-${tid}.js`; return loaded[f] || (loaded[f] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = base + f; s.onload = res; s.onerror = () => { delete loaded[f]; rej(new Error('could not load ' + f)); }; document.head.appendChild(s); })); };
    const CODES = { t1: 'TURN-IT-OFF-AND-ON', t2: 'WORKS-ON-MY-MACHINE', t3: 'IT-WAS-DNS', t4: 'NEVER-DEPLOY-ON-FRIDAY', t5: 'BLAMELESS-POSTMORTEM' };
    const KEY = 'oa-rootcause-v1';
    const fresh = () => ({ v: 1, xp: 0, levels: {}, topics: {}, placed: {}, q: {} });
    let P = (() => { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.v === 1) return s; } catch (e) {} return fresh(); })();
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} const x = b.querySelector('[data-xp]'); if (x) x.textContent = P.xp; };
    const md = s => esc(s).replace(/`([^`]+)`/g, '<code class="font-mono text-[0.92em] bg-surface/70 rounded px-1">$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const all = () => CAT.tiers.flatMap(t => t.levels.map(l => ({ ...l, tier: t.id })));
    const tierOf = lid => (CAT.tiers.find(t => t.levels.some(l => l.id === lid)) || CAT.tiers[0]).id;
    const done = id => { const s = P.levels[id]; return !!(s && (s.best >= 7 || s.placed)); };
    const tName = k => (CAT.topics[k] || {}).name || k, tCol = k => { const c = (CAT.topics[k] || {}).color || '#3daee9', n = parseInt(c.slice(1), 16), mix = v => Math.round(v + (255 - v) * .45); return `rgb(${mix(n >> 16)},${mix((n >> 8) & 255)},${mix(n & 255)})`; }; // lightened for the dark theme
    const curTier = () => (CAT.tiers.find(t => !P.placed[t.id] && t.levels.some(l => !done(l.id))) || CAT.tiers[CAT.tiers.length - 1]).id;
    const placeTier = tid => { const idx = CAT.tiers.findIndex(t => t.id === tid); CAT.tiers.slice(0, idx + 1).forEach(t => { P.placed[t.id] = 1; t.levels.forEach(l => { const s = P.levels[l.id] || (P.levels[l.id] = { best: 0, att: 0 }); s.placed = 1; }); }); };
    const norm = c => String(c).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const btn = 'rounded-lg px-3 py-1.5 text-[13px] font-semibold transition', ghost = btn + ' bg-surface/60 hover:bg-surface', primary = btn + ' bg-blue text-crust hover:brightness-110';
    const card = 'rounded-2xl bg-base/70 border border-surface p-4';
    const tierCol = t => t.color || '#6cb6ff';

    b.innerHTML = `<div class="h-full flex flex-col"><div class="flex items-center gap-2 px-4 py-2 border-b border-surface text-[13px]">
        <b class="mr-2">📟 Root Cause</b><button data-nav="play" class="${ghost}">Play</button><button data-nav="notes" class="${ghost}">Study notes</button>
        <span class="ml-auto font-mono text-[12px] text-yellow">⚡ <span data-xp>${P.xp}</span> XP</span></div>
      <div data-view class="flex-1 overflow-auto p-4 sm:p-5"></div></div>`;
    const view = b.querySelector('[data-view]');
    const nav = k => b.querySelectorAll('[data-nav]').forEach(x => { x.classList.toggle('!bg-mauve', x.dataset.nav === k); x.classList.toggle('!text-crust', x.dataset.nav === k); });
    const show = h => { view.innerHTML = h; view.scrollTop = 0; };
    const fail = e => show(`<div class="${card} text-red">Could not load (${esc(e.message)}). <button data-back class="${ghost}">Back</button></div>`);

    /* ---------- home ---------- */
    function skills() {
      const scored = []; let rows = '';
      Object.keys(CAT.topics).forEach(k => { const s = P.topics[k] || { c: 0, t: 0 }, pct = s.t ? Math.round(s.c / s.t * 100) : null; if (s.t >= 4) scored.push({ k, p: pct });
        rows += `<div class="flex items-center gap-2 text-[12px] ${s.t ? '' : 'opacity-50'}"><span class="w-28 truncate">${esc(tName(k))}</span><span class="flex-1 h-1.5 rounded bg-crust overflow-hidden"><i class="block h-full" style="width:${pct || 0}%;background:${pct === null ? 'transparent' : pct >= 80 ? '#57d98b' : pct >= 60 ? '#6cb6ff' : '#f06a5a'}"></i></span><span class="w-16 text-right font-mono text-[10px] text-overlay">${s.t ? pct + '% · ' + s.t : '–'}</span></div>`; });
      const strong = scored.filter(s => s.p >= 80).sort((a, c) => c.p - a.p).slice(0, 3), weak = scored.filter(s => s.p < 60).sort((a, c) => a.p - c.p).slice(0, 3);
      let tip = ''; if (weak.length) { const w = weak[0].k, lv = all().find(l => l.ready && (l.topics || []).includes(w) && !(P.levels[l.id] && P.levels[l.id].best >= 9)); if (lv) tip = `<div class="mt-2 text-[12px]">Practise <b>${esc(tName(w))}</b> next: <button data-play="${lv.id}" class="${ghost} !text-[12px]">Level ${lv.n} · ${esc(lv.title)}</button></div>`; }
      return `<div class="${card}"><div class="font-mono text-[11px] text-overlay mb-2">SKILLS BY TOPIC</div><div class="space-y-1">${rows}</div>
        ${scored.length ? `<div class="mt-3 flex gap-4 text-[12px]"><div><div class="text-overlay text-[10px]">STRONG</div>${strong.map(s => `<span class="chip !text-[10px] !text-green">${esc(tName(s.k))}</span>`).join(' ') || '<span class="chip !text-[10px]">keep going</span>'}</div><div><div class="text-overlay text-[10px]">NEEDS WORK</div>${weak.map(s => `<span class="chip !text-[10px] !text-red">${esc(tName(s.k))}</span>`).join(' ') || '<span class="chip !text-[10px]">nothing yet</span>'}</div></div>${tip}` : '<div class="mt-2 text-[12px] text-overlay">Answer a few questions per topic to see your strong and weak areas.</div>'}</div>`;
    }
    function home() {
      nav('play'); R = null; const L = all(), avail = L.filter(l => l.ready), dn = avail.filter(l => done(l.id)), next = avail.find(l => !done(l.id));
      let ans = 0, cor = 0; Object.values(P.topics).forEach(s => { ans += s.t; cor += s.c; });
      const run = P.run && P.run.i < P.run.qs.length ? L.find(l => l.id === P.run.id) : null;
      let h = `<h2 class="text-2xl font-extrabold">Root Cause</h2><p class="text-sub text-[13px] max-w-2xl">Learn DevOps by fixing incidents. Each level has 10 incidents. Read the timeline, pick the root cause, and learn the concept behind it. Levels get harder as you go. Jump to any level, or take a placement test to skip a whole tier.</p>
        <div class="mt-4 grid md:grid-cols-2 gap-3"><div class="${card}"><div class="font-mono text-[11px] text-overlay">PROGRESS</div>
          <div class="mt-2 flex gap-6"><div><div class="text-3xl font-extrabold">${dn.length}<span class="text-base text-overlay">/${L.length}</span></div><div class="text-[11px] text-overlay">levels cleared</div></div><div><div class="text-3xl font-extrabold">${ans ? Math.round(cor / ans * 100) : 0}%</div><div class="text-[11px] text-overlay">accuracy</div></div><div><div class="text-3xl font-extrabold text-yellow">${P.xp}</div><div class="text-[11px] text-overlay">XP</div></div></div>
          <div class="mt-3 h-2 rounded bg-crust overflow-hidden"><i class="block h-full bg-gradient-to-r from-green to-blue" style="width:${dn.length / L.length * 100}%"></i></div>
          <div class="mt-3">${run ? `<button data-play="${run.id}" class="${primary}">Resume: Level ${run.n} (${P.run.i}/${P.run.qs.length} done)</button> <span class="text-[12px] text-overlay">${esc(run.title)}</span>` : next ? `<button data-play="${next.id}" class="${primary}">${dn.length ? 'Continue' : 'Start'}: Level ${next.n}</button> <span class="text-[12px] text-overlay">${esc(next.title)}</span>` : '<b class="text-green">Every level cleared. 🏆</b>'}</div></div>${skills()}</div>
        <div class="mt-3 grid md:grid-cols-2 gap-3"><div class="${card}"><div class="font-mono text-[11px] text-overlay">HAVE A CODE?</div><div class="mt-2 flex gap-2"><input data-code placeholder="e.g. TURN-IT-OFF-AND-ON" spellcheck="false" class="flex-1 min-w-0 rounded-lg bg-crust border border-surface px-2 py-1.5 font-mono text-[12px] outline-none focus:border-mauve"><button data-redeem class="${ghost}">Skip ahead</button></div><div data-codemsg class="mt-1 text-[12px]"></div><div class="text-[11px] text-overlay mt-1">Passing a placement test gives you a code to skip that tier on another browser.</div></div>
          <div class="${card}"><div class="font-mono text-[11px] text-overlay">NEW TO A TOPIC?</div><p class="mt-1 text-[12px] text-sub">Read the study notes before a level: concept recaps, a command cheat sheet, common mistakes and links. They don't spoil any question.</p><button data-notes="plan" class="${ghost} mt-2">📖 Open study notes</button></div></div>`;
      CAT.tiers.forEach(t => {
        h += `<section class="mt-5"><div class="flex flex-wrap items-center gap-2"><h3 class="text-lg font-extrabold flex items-center gap-2"><i class="inline-block w-2.5 h-2.5 rounded-full" style="background:${tierCol(t)}"></i>${esc(t.name)}</h3><span class="text-[11px] text-overlay font-mono">levels ${t.levels[0].n}–${t.levels[t.levels.length - 1].n}</span>
          <button data-place="${t.id}" class="${ghost} ml-auto !text-[12px]">${P.placed[t.id] ? 'Placement passed ✓' : 'Placement test: skip this tier'}</button></div>
          <p class="text-[12px] text-overlay">${esc(t.blurb)}</p>${P.placed[t.id] ? `<div class="text-[12px] text-sub">Skip code: <b class="font-mono text-yellow">${CODES[t.id]}</b></div>` : ''}
          <div class="mt-2 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2">${t.levels.map(l => { const s = P.levels[l.id]; let st, cls = '';
            if (!l.ready) { st = 'coming soon'; cls = 'opacity-40'; } else if (s && s.best >= 7) { st = `best ${s.best}/10 ✓`; cls = 'border-green/50 bg-green/10'; } else if (s && s.placed) { st = 'placed out ✓'; cls = 'border-green/30 bg-green/5'; }
            else if (run && l.id === run.id) st = `in progress ${P.run.i}/${P.run.qs.length}`; else if (s) st = `best ${s.best}/10`; else st = '10 incidents';
            if (next && l.id === next.id) cls += ' ring-2 ring-blue';
            const prep = (l.topics || []).filter(k => k !== 'ir')[0];
            return `<div class="relative rounded-xl border border-surface ${cls} hover:border-mauve transition"><button ${l.ready ? `data-play="${l.id}"` : 'disabled'} class="w-full text-left p-2.5"><div class="font-mono text-[10px] text-overlay">LEVEL ${l.n}</div><div class="text-[12.5px] font-semibold leading-tight mt-0.5">${esc(l.title)}</div><div class="text-[10.5px] text-overlay mt-1">${st}</div></button>${prep ? `<button data-notes="${prep}" data-ntier="${t.id}" class="block w-full text-left px-2.5 pb-2 -mt-1 text-[10px] text-mauve hover:underline">Prepare: ${esc(tName(prep))} →</button>` : ''}</div>`; }).join('')}</div></section>`; });
      h += `<div class="mt-6 flex flex-wrap items-center gap-2"><button data-reset class="${ghost} !text-[12px]">Reset my progress</button><span class="text-[11px] text-overlay">Progress is saved in this browser only.</span></div>`;
      show(h);
    }

    /* ---------- study notes ---------- */
    let NT = null;
    const cheat = (txt, plain) => { const lines = String(txt).split('\n');
      if (plain || !lines.some(l => /\s#\s/.test(l))) return '<div class="space-y-1.5">' + lines.filter(l => l.trim()).map(l => { const t = l.trim(), m = t.match(/^\[([^\]]+)\]\s*(.*)$/); if (m) return `<div class="mt-2"><span class="chip !text-[10px]">${esc(m[1])}</span> <b>${esc(m[2])}</b></div>`; if (/^[-•*]\s/.test(t)) return `<div class="pl-3">• ${md(t.replace(/^[-•*]\s+/, ''))}</div>`; return `<p>${md(t)}</p>`; }).join('') + '</div>';
      return '<div class="space-y-1">' + lines.filter(l => l.trim()).map(l => { const t = l.trim(); if (t[0] === '#') return `<div class="mt-3 font-mono text-[11px] text-mauve">${esc(t.replace(/^#+\s*/, ''))}</div>`; const m = t.match(/^(.*?)\s+#\s*(.*)$/), c = m ? m[1] : t, d = m ? m[2] : '';
        return `<div class="grid sm:grid-cols-[1fr_1.2fr] gap-2 items-center text-[12px]"><span class="text-sub">${esc(d)}</span><div class="flex items-center gap-1 rounded bg-crust px-2 py-1"><code class="font-mono text-[11.5px] text-green flex-1 overflow-x-auto whitespace-pre">${esc(c)}</code><button data-cp="${esc(c)}" class="text-[10px] text-overlay hover:text-text">copy</button></div></div>`; }).join('') + '</div>'; };
    const paras = b2 => String(b2).split(/\n\n+/).map(p => /^(Rule of thumb|Rules? |Rule:|In short|Remember|Takeaway|Mental model)/.test(p) ? `<p class="border-l-2 border-yellow pl-2 text-yellow/90">${md(p)}</p>` : `<p>${md(p)}</p>`).join('');
    function notes(topic, tier) {
      nav('notes'); R = null; NT = tier || NT || curTier(); const cur = topic || 'plan';
      show('<p class="text-overlay">Loading notes…</p>');
      need('notes', NT).then(() => {
        const N = RC.notes[NT], T = CAT.tiers.find(t => t.id === NT), keys = Object.keys(CAT.topics), idx = CAT.tiers.indexOf(T);
        let h = `<div class="flex flex-wrap items-center gap-2"><h2 class="text-2xl font-extrabold">Study notes</h2><button data-back class="${ghost} ml-auto">Back to levels</button></div>
          <div class="mt-2 flex flex-wrap gap-1">${CAT.tiers.map(t => `<button data-ntier="${t.id}" data-notes="${cur}" class="${ghost} !text-[12px] ${t.id === NT ? '!bg-mauve !text-crust' : ''}"><i class="inline-block w-2 h-2 rounded-full mr-1" style="background:${tierCol(t)}"></i>${esc(t.name)}</button>`).join('')}</div>
          <div class="mt-3 grid sm:grid-cols-[170px_1fr] gap-4"><div class="flex sm:flex-col gap-1 overflow-x-auto sm:overflow-visible"><button data-notes="plan" class="text-left rounded-lg px-2 py-1 text-[12px] ${cur === 'plan' ? 'bg-surface font-bold' : 'hover:bg-surface/50'}">Lesson plan</button>${keys.map(k => `<button data-notes="${k}" class="text-left rounded-lg px-2 py-1 text-[12px] whitespace-nowrap ${cur === k ? 'bg-surface font-bold' : 'hover:bg-surface/50'} ${N.topics[k] ? '' : 'opacity-40'}">${esc(tName(k))}</button>`).join('')}</div><div class="min-w-0 text-[13px] leading-relaxed">`;
        if (cur === 'plan') {
          h += `<h3 class="text-xl font-extrabold">${esc(T.name)} lesson plan</h3><p class="text-sub mt-1">${md(N.intro || '')}</p><div class="mt-3 space-y-2">${(N.steps || []).map((st, i) => { const s2 = P.topics[st.topic], ok = s2 && s2.t >= 10 && s2.c / s2.t >= .8, n2 = N.topics[st.topic];
            return `<div class="flex items-center gap-3 rounded-xl bg-surface/40 p-2.5"><i class="w-7 h-7 shrink-0 rounded-full grid place-items-center font-bold text-[12px] ${ok ? 'bg-green text-crust' : 'bg-surface'}">${ok ? '✓' : i + 1}</i><div class="flex-1 min-w-0"><b>${esc(n2 && n2.title || tName(st.topic))}</b><div class="text-[11px] text-overlay">${esc(tName(st.topic))} → levels ${esc(st.levels)} · ${esc(st.time || '')}</div></div>${n2 ? `<button data-notes="${st.topic}" class="${ghost} !text-[12px]">Read</button>` : ''}</div>`; }).join('')}</div>
            <div class="mt-3 flex justify-between">${idx > 0 ? `<button data-notes="plan" data-ntier="${CAT.tiers[idx - 1].id}" class="${ghost}">← ${esc(CAT.tiers[idx - 1].name)}</button>` : '<span></span>'}${idx < CAT.tiers.length - 1 ? `<button data-notes="plan" data-ntier="${CAT.tiers[idx + 1].id}" class="${ghost}">${esc(CAT.tiers[idx + 1].name)} →</button>` : ''}</div>`;
        } else { const n2 = N.topics[cur];
          if (!n2) h += `<h3 class="text-xl font-extrabold">${esc(tName(cur))}</h3><p class="text-sub">This tier has no ${esc(tName(cur))} levels, so there are no notes for it here. Try another tier above.</p>`;
          else { const ck = (P.check || {})[NT + '.' + cur] || [], lv = T.levels.filter(l => l.ready && (l.topics || []).includes(cur)), up = CAT.tiers[idx + 1], dn2 = CAT.tiers[idx - 1];
            h += `<span class="chip !text-[10px]" style="color:${tCol(cur)}">${esc(tName(cur))} · ${esc(T.name)}</span><h3 class="text-xl font-extrabold mt-1">${esc(n2.title || tName(cur))}</h3><p class="text-sub mt-1">${md(n2.why || '')}</p>
              <div class="mt-4 font-mono text-[11px] text-mauve">CORE CONCEPTS</div>${(n2.concepts || []).map((c, i) => `<div class="mt-2 rounded-xl bg-surface/30 p-3"><div class="flex gap-2"><i class="font-mono text-overlay">${i + 1}</i><b>${md(c.t)}</b></div><div class="mt-1 space-y-2 text-sub">${paras(c.b)}</div></div>`).join('')}
              ${n2.commands ? `<div class="mt-4 font-mono text-[11px] text-mauve">${cur === 'ir' ? 'STEPS TO KNOW' : 'COMMANDS TO KNOW'}</div><div class="mt-1">${cheat(n2.commands, cur === 'ir')}</div>` : ''}
              ${(n2.mistakes || []).length ? `<div class="mt-4 font-mono text-[11px] text-mauve">COMMON MISTAKES</div><ul class="mt-1 space-y-1">${n2.mistakes.map(m => `<li class="flex gap-2"><span class="text-red">✗</span><span>${md(m)}</span></li>`).join('')}</ul>` : ''}
              ${(n2.deep || []).length ? `<div class="mt-4 font-mono text-[11px] text-mauve">GOING DEEPER</div>${n2.deep.map(d => `<details class="mt-1 rounded-lg bg-surface/30 p-2"><summary class="cursor-pointer font-semibold">${md(d.t)}</summary><div class="mt-1 space-y-2 text-sub">${paras(d.b)}</div></details>`).join('')}` : ''}
              ${(n2.checklist || []).length ? `<div class="mt-4 font-mono text-[11px] text-mauve">BEFORE YOU PLAY, CAN YOU…</div><ul class="mt-1 space-y-1">${n2.checklist.map((m, i) => `<li><label class="flex gap-2 cursor-pointer"><input type="checkbox" data-ck="${i}" ${ck.includes(i) ? 'checked' : ''} class="mt-1"><span>${md(m)}</span></label></li>`).join('')}</ul>` : ''}
              ${(n2.links || []).length ? `<div class="mt-4 font-mono text-[11px] text-mauve">LEARN MORE</div><div class="mt-1 grid sm:grid-cols-2 gap-1">${n2.links.map(l => `<a href="${esc(l.u)}" target="_blank" rel="noopener noreferrer" class="rounded-lg bg-surface/40 hover:bg-surface p-2 text-[12px]">${esc(l.t)}<div class="text-[10px] text-overlay">${esc(l.u.replace(/^https?:\/\//, '').split('/')[0])} ↗</div></a>`).join('')}</div>` : ''}
              ${lv.length ? `<div class="mt-4 font-mono text-[11px] text-mauve">PRACTISE WITH</div><div class="mt-1 flex flex-wrap gap-1">${lv.slice(0, 8).map(l => `<button data-play="${l.id}" class="${ghost} !text-[12px]">Level ${l.n} · ${esc(l.title)}</button>`).join('')}</div>` : ''}
              <div class="mt-4 flex justify-between gap-2">${dn2 ? `<button data-notes="${cur}" data-ntier="${dn2.id}" class="${ghost} !text-[12px]">← ${esc(tName(cur))} at ${esc(dn2.name)}</button>` : '<span></span>'}${up ? `<button data-notes="${cur}" data-ntier="${up.id}" class="${ghost} !text-[12px]">${esc(tName(cur))} at ${esc(up.name)} →</button>` : ''}</div>`; } }
        show(h + '</div></div>');
        view.querySelectorAll('[data-ck]').forEach(x => x.onchange = () => { P.check = P.check || {}; const k = NT + '.' + cur, a = new Set(P.check[k] || []); x.checked ? a.add(+x.dataset.ck) : a.delete(+x.dataset.ck); P.check[k] = [...a]; save(); });
      }).catch(fail);
    }

    /* ---------- play ---------- */
    let R = null;
    function play(id) {
      show('<p class="text-overlay">Loading level…</p>');
      need('tier', tierOf(id)).then(() => { const d = RC.levels[id], meta = all().find(l => l.id === id), title = `Level ${meta.n} · ${meta.title}`, byId = {}; d.questions.forEach(q => byId[q.id] = q);
        const run = P.run;
        if (run && run.id === id && run.i < run.qs.length && run.qs.every(x => byId[x])) R = { mode: 'level', id, meta, qs: run.qs.map(x => byId[x]), i: run.i, res: run.res.slice(), title };
        else { R = { mode: 'level', id, meta, qs: d.shuffle === false ? d.questions.slice() : shuffle(d.questions), i: 0, res: [], title }; P.run = { id, qs: R.qs.map(x => x.id), i: 0, res: [] }; save(); }
        question(); }).catch(fail);
    }
    function placement(tid) {
      const t = CAT.tiers.find(x => x.id === tid); show('<p class="text-overlay">Building placement test…</p>');
      need('tier', tid).then(() => { const ds = t.levels.filter(l => l.ready).map(l => RC.levels[l.id]); let pool = ds.flatMap(d => d.questions.filter(q => q.diff >= 2)); if (pool.length < 12) pool = ds.flatMap(d => d.questions);
        R = { mode: 'place', tier: t, qs: shuffle(pool).slice(0, 12), i: 0, res: [], title: 'Placement test · ' + t.name }; question(); }).catch(fail);
    }
    function question() {
      const q = R.qs[R.i], n = R.qs.length; R.order = q.shuffleOptions === false ? q.options.map((o, k) => k) : shuffle(q.options.map((o, k) => k));
      const dots = R.qs.map((x, k) => `<i class="inline-block w-2.5 h-2.5 rounded-full ${k < R.i ? (R.res[k] ? 'bg-green' : 'bg-red') : k === R.i ? 'bg-yellow' : 'bg-surface'}"></i>`).join('');
      const sevC = { SEV1: '#f06a5a', SEV2: '#f5a25d', SEV3: '#e8c468' }[q.sev] || '#e8c468';
      show(`<div class="flex flex-wrap items-center gap-2"><div><div class="font-mono text-[11px] text-overlay">${esc(R.title)}</div><div class="flex gap-1 mt-1">${dots}</div></div><div class="ml-auto flex gap-1">${R.mode === 'level' && R.i > 0 ? `<button data-restart class="${ghost} !text-[12px]">Restart level</button>` : ''}<button data-back class="${ghost} !text-[12px]">Quit</button></div></div>
        <article data-doc class="relative mt-3 ${card}"><div class="flex flex-wrap gap-2 items-center font-mono text-[11px] pr-28"><span class="rounded px-1.5 py-0.5 font-bold text-crust" style="background:${sevC}">${esc(q.sev || 'SEV3')}</span><span style="color:${tCol(q.topic)}">${esc(tName(q.topic))}</span><span class="text-overlay">incident <b>${esc(q.id)}</b></span><span class="text-overlay">${R.i + 1} of ${n}</span><span class="text-overlay" title="difficulty">${'●'.repeat(q.diff || 1)}${'○'.repeat(Math.max(0, 3 - (q.diff || 1)))}</span></div>
          <h3 class="text-lg sm:text-xl font-bold mt-2 leading-snug">${md(q.title)}</h3>
          ${(q.timeline || []).length ? `<ul class="mt-3 rounded-xl bg-crust p-3 font-mono text-[11.5px] space-y-1">${q.timeline.map(l => { const m = l.match(/^(\S+)\s(.*)$/); return `<li class="flex gap-2"><span class="text-overlay shrink-0">${m ? esc(m[1]) : ''}</span><span class="text-sub">${md(m ? m[2] : l)}</span></li>`; }).join('')}</ul>` : ''}
          <div class="mt-3 font-semibold">${md(q.q || 'What is the root cause?')}</div>
          <div class="mt-2 grid gap-2">${R.order.map((oi, k) => `<button data-o="${oi}" class="opt text-left rounded-xl px-3 py-2.5 bg-surface/50 hover:bg-surface border border-transparent transition"><div class="flex gap-3"><kbd class="font-mono text-[11px] text-overlay mt-0.5">${k + 1}</kbd><span class="text-[13px]">${md(q.options[oi].t)}</span></div></button>`).join('')}</div>
          <div data-after></div></article>`);
    }
    function answer(oi) {
      const q = R.qs[R.i], doc = view.querySelector('[data-doc]'); if (!doc || doc.dataset.done) return; doc.dataset.done = 1;
      const ok = oi === q.answer; R.res.push(ok);
      P.q = P.q || {}; const prev = P.q[q.id], t = P.topics[q.topic] || (P.topics[q.topic] = { c: 0, t: 0 });
      if (prev === undefined) { t.t++; if (ok) t.c++; } else { if (prev === 1 && !ok) t.c--; if (prev === 0 && ok) t.c++; }
      let gain = 0; if (ok && prev !== 1) { gain = 10 * (q.diff || 1); P.xp += gain; }
      P.q[q.id] = ok ? 1 : 0;
      if (R.mode === 'level') P.run = { id: R.id, qs: R.qs.map(x => x.id), i: R.i + 1, res: R.res.slice() };
      save();
      doc.querySelectorAll('.opt').forEach(x => { const j = +x.dataset.o; x.disabled = true; x.classList.remove('hover:bg-surface');
        if (j === q.answer) { x.classList.add('!bg-green/15', '!border-green'); x.insertAdjacentHTML('beforeend', `<div class="mt-1 pl-6 text-[12px] text-green"><b>Right.</b> ${md(q.options[j].why.replace(/^Right\.\s*/, ''))}</div>`); }
        else if (j === oi) { x.classList.add('!bg-red/15', '!border-red'); x.insertAdjacentHTML('beforeend', `<div class="mt-1 pl-6 text-[12px] text-red"><b>Why not.</b> ${md(q.options[j].why)}</div>`); }
        else { x.classList.add('opacity-60'); if (!ok) x.insertAdjacentHTML('beforeend', `<div class="mt-1 pl-6 text-[12px] text-overlay">${md(q.options[j].why)}</div>`); } });
      doc.insertAdjacentHTML('afterbegin', `<div class="absolute top-3 right-3 rotate-6 border-2 rounded px-2 py-0.5 font-mono font-extrabold text-[13px] tracking-wider ${ok ? 'border-green text-green' : 'border-red text-red'}">${ok ? 'RESOLVED' : 'WRONG CAUSE'}</div>`);
      const c = q.concept || {};
      doc.querySelector('[data-after]').innerHTML = (c.title ? `<div class="mt-4 rounded-xl bg-blue/10 border border-blue/30 p-3"><span class="chip !text-[10px] !text-blue">Concept</span><h4 class="font-bold mt-1">${md(c.title)}</h4><p class="text-[13px] text-sub mt-1">${md(c.body || '')}</p>${c.try ? `<div class="mt-2 chip !text-[10px]">Try it yourself</div><pre class="mt-1 rounded-lg bg-crust p-2 font-mono text-[11.5px] text-green overflow-x-auto">${esc(c.try)}</pre>` : ''}</div>` : '')
        + `<div class="mt-3 flex items-center justify-end gap-3">${gain ? `<span class="font-mono text-[12px] text-yellow">+${gain} XP</span>` : ''}<button data-next class="${primary}">${R.i + 1 < R.qs.length ? 'Next incident' : 'Finish'} <span class="opacity-60 text-[11px]">(Enter)</span></button></div>`;
      if (!ok) doc.querySelector('[data-after]').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    function finish() {
      const score = R.res.filter(Boolean).length, n = R.qs.length, wrong = {}; R.qs.forEach((q, k) => { if (!R.res[k]) wrong[q.topic] = (wrong[q.topic] || 0) + 1; });
      const wt = Object.keys(wrong).sort((a, c) => wrong[c] - wrong[a]); let h;
      if (R.mode === 'level') { const s = P.levels[R.id] || (P.levels[R.id] = { best: 0, att: 0 }); s.att++; s.best = Math.max(s.best, score); let bonus = 0; if (score >= 7 && !s.cleared) { P.xp += 50; bonus = 50; s.cleared = 1; } delete P.run; save();
        const av = all().filter(l => l.ready), nx = av[av.findIndex(l => l.id === R.id) + 1];
        if (score >= 7) OS.say(score === 10 ? 'Flawless! Kubi approves this postmortem. 🐾' : 'Level cleared! Woof!');
        h = `<div class="${card} text-center"><div class="font-mono text-[11px] text-overlay">${esc(R.title)}</div><div class="text-6xl font-extrabold mt-2 ${score >= 7 ? 'text-green' : 'text-red'}">${score}/${n}</div><h3 class="text-xl font-bold mt-1">${score === 10 ? 'Flawless. Blameless postmortem, nothing to blame.' : score >= 7 ? 'Level cleared.' : 'Not cleared yet. You need 7 of 10.'}</h3>${bonus ? '<div class="font-mono text-yellow text-[12px] mt-1">+50 XP level bonus</div>' : ''}
          ${wt.length ? `<p class="mt-2 text-[13px]">Missed most in: ${wt.map(k => `<span class="chip !text-[10px] !text-red">${esc(tName(k))}</span>`).join(' ')}</p>` : ''}
          <div class="mt-4 flex flex-wrap gap-2 justify-center">${nx ? `<button data-play="${nx.id}" class="${primary}">Next: Level ${nx.n}</button>` : ''}<button data-play="${R.id}" class="${ghost}">Retry level</button><button data-back class="${ghost}">All levels</button></div></div>`;
      } else { const pass = score >= Math.ceil(n * .75); if (pass) { placeTier(R.tier.id); P.xp += 100; save(); } const after = CAT.tiers[CAT.tiers.indexOf(R.tier) + 1];
        h = `<div class="${card} text-center"><div class="font-mono text-[11px] text-overlay">${esc(R.title)}</div><div class="text-6xl font-extrabold mt-2 ${pass ? 'text-green' : 'text-red'}">${score}/${n}</div><h3 class="text-xl font-bold mt-1">${pass ? 'Placed out of ' + esc(R.tier.name) + '.' : `Not quite. You need ${Math.ceil(n * .75)} of ${n}.`}</h3><p class="text-[13px] text-sub">${pass ? 'Every level in this tier is marked as placed. You can still play them for practice.' : 'Play through the tier to build up, then try again.'}</p>
          ${pass ? `<div class="mt-3 inline-block rounded-xl bg-crust p-3"><div class="text-[11px] text-overlay">Your skip code for ${esc(R.tier.name)}</div><div class="font-mono text-xl text-yellow font-bold">${CODES[R.tier.id]}</div><button data-copycode="${R.tier.id}" class="${ghost} !text-[12px] mt-1">Copy code</button></div>` : ''}
          <div class="mt-4 flex flex-wrap gap-2 justify-center">${pass && after ? `<button data-play="${after.levels[0].id}" class="${primary}">Start ${esc(after.name)}</button>` : ''}<button data-back class="${ghost}">All levels</button></div></div>`; }
      show(h);
    }

    /* ---------- events ---------- */
    b.addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.nav) return t.dataset.nav === 'play' ? home() : notes('plan');
      if (t.dataset.notes) { e.stopPropagation(); return notes(t.dataset.notes, t.dataset.ntier); }
      if (t.dataset.play) return play(t.dataset.play);
      if (t.dataset.place) return placement(t.dataset.place);
      if (t.dataset.o !== undefined && !t.disabled) return answer(+t.dataset.o);
      if (t.hasAttribute('data-next')) { R.i++; return R.i < R.qs.length ? question() : finish(); }
      if (t.hasAttribute('data-back')) return home();
      if (t.hasAttribute('data-restart')) { delete P.run; save(); return play(R.id); }
      if (t.dataset.cp || t.dataset.copycode) { const txt = t.dataset.cp || CODES[t.dataset.copycode]; if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => { t.textContent = 'copied'; }, () => {}); return; }
      if (t.hasAttribute('data-redeem')) { const inp = view.querySelector('[data-code]'), msg = view.querySelector('[data-codemsg]'), tid = Object.keys(CODES).find(k => norm(CODES[k]) === norm(inp.value));
        if (!tid) { msg.className = 'mt-1 text-[12px] text-red'; msg.textContent = "That code doesn't match any tier."; return; }
        placeTier(tid); save(); home(); const m2 = view.querySelector('[data-codemsg]'); m2.className = 'mt-1 text-[12px] text-green'; m2.textContent = `Done. ${CAT.tiers.find(x => x.id === tid).name} and the tiers below it are marked as passed.`; return; }
      if (t.hasAttribute('data-reset')) { if (t.dataset.sure) { P = fresh(); save(); return home(); } t.dataset.sure = 1; t.textContent = 'Click again to erase all progress'; }
    });
    const kd = e => { if (!OS.isActive('quiz') || !R || /input|textarea/i.test((document.activeElement || {}).tagName || '')) return; const doc = view.querySelector('[data-doc]'); if (!doc) return;
      if (/^[1-4]$/.test(e.key) && !doc.dataset.done) { const o = doc.querySelectorAll('.opt')[+e.key - 1]; if (o) o.click(); }
      if (e.key === 'Enter' && doc.dataset.done) { const nb = view.querySelector('[data-next]'); if (nb) nb.click(); } };
    addEventListener('keydown', kd); win.addEventListener('close', () => removeEventListener('keydown', kd));
    win._quiz = { home, play, placement, notes, answer, get R() { return R; }, get P() { return P; } };
    home();
  } });
