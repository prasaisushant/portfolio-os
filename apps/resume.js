/* apps/resume.js — printable resume, generated from data.js. */
OS.app({ id: 'resume', title: 'Resume.pdf — Document Viewer', icon: '📄', label: 'Resume', sub: 'Resume.pdf', color: '#6cb6ff', order: 10, w: 740, h: 580,
  render(b) {
    const D = OS.D, P = D.profile, esc = OS.esc, cats = [...new Set(D.skills.map(s => s.cat))];
    b.innerHTML = `<div class="flex flex-col h-full"><div class="flex items-center gap-2 px-3 py-2 text-[12px] border-b border-surface">
        <span class="font-mono text-overlay truncate">Resume.pdf · generated from data.js</span>
        <a href="${P.resumePdf}" target="_blank" rel="noopener" class="ml-auto px-3 py-1 rounded-lg bg-mauve text-crust font-bold shrink-0">⬇ PDF</a>
        <button data-print class="px-3 py-1 rounded-lg bg-surface hidden sm:block">🖨 Print</button><button data-zoom class="px-2 py-1 rounded-lg bg-surface hidden sm:block">🔍</button></div>
      <div class="flex-1 overflow-auto bg-[#454545] p-3 md:p-6"><article data-paper class="paper max-w-[700px] mx-auto rounded shadow-2xl p-6 md:p-10 text-[13px] leading-relaxed origin-top transition-transform">
        <h1 class="text-3xl font-extrabold tracking-tight">${esc(P.name)}</h1>
        <div class="font-semibold text-[#2563a6]">${esc(P.role)}</div>
        <div class="text-[12px] text-zinc-600 mt-1">${esc(P.location)} · <a class="underline" href="mailto:${P.email}">${P.email}</a>${P.socials.map(s => ` · <a class="underline" href="${s.url}" target="_blank" rel="noopener">${s.label}</a>`).join('')}</div>
        <h3>Summary</h3><p class="mt-2">${P.summary}</p>
        <h3>Experience</h3>${D.experience.map(e => `<div class="mt-3"><div class="flex justify-between gap-2 flex-wrap"><b>${esc(e.role)} · ${esc(e.company)}</b><span class="text-zinc-500 text-[12px]">${OS.fmtYM(e.start)} – ${OS.fmtYM(e.end)}</span></div><ul class="list-disc pl-5 mt-1 space-y-0.5">${e.points.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('')}
        <h3>Projects</h3>${D.projects.map(p => `<div class="mt-2"><b>${esc(p.name)}</b> <span class="text-zinc-500 text-[12px]">· ${p.stack.slice(0, 4).join(', ')}</span><div>${p.summary} ${p.highlights[0]}.</div></div>`).join('')}
        <h3>Skills</h3><div class="mt-2 grid sm:grid-cols-2 gap-x-6 gap-y-1">${cats.map(k => `<div><b>${k}:</b> ${D.skills.filter(s => s.cat === k).map(s => s.name).join(', ')}</div>`).join('')}</div>
        <h3>Certifications</h3><ul class="list-disc pl-5 mt-2 sm:columns-2 gap-6">${D.certs.map(c => `<li><a class="hover:underline" href="${c.verify}" target="_blank" rel="noopener">${esc(c.name)}</a> <span class="text-zinc-500">(${c.issuer})</span></li>`).join('')}</ul>
        <h3>Speaking & Education</h3>${D.activities.map(a => `<p class="mt-2"><b>${esc(a.title)}</b>: ${a.detail}</p>`).join('')}${D.education.map(e => `<p class="mt-1">${esc(e.degree)}, ${esc(e.school)}, ${e.start}–${e.end}.</p>`).join('')}
      </article></div></div>`;
    b.querySelector('[data-print]').onclick = () => print();
    let z = 1; b.querySelector('[data-zoom]').onclick = () => { z = z === 1 ? 1.25 : z === 1.25 ? .8 : 1; b.querySelector('[data-paper]').style.transform = `scale(${z})`; };
  } });
