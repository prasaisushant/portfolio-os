/* apps/terminal.js — behaves like a real terminal: the prompt sits inline in the scrollback,
   output prints under the command, and the next prompt appears under the output.
   Add simple commands in data.js → commands. Add code commands to CMDS below.
   Linux lessons (folders, files, teaching commands, the `learn` course) live in apps/linux-data.js. */
OS.app({ id: 'terminal', title: 'foot — bash', icon: '⌨️', label: 'Terminal', sub: 'bash', color: '#3daee9', order: 30, w: 740, h: 480, bodyCls: 'bg-crust/85', cls: '80×24',
  render(b, win) {
    const D = OS.D, P = D.profile, esc = OS.esc, user = 'guest', host = P.handle + '.dev';
    const BANNER = "                    __                __ \n   _______  _______/ /_  ____ _____  / /_\n  / ___/ / / / ___/ __ \\/ __ `/ __ \\/ __/\n (__  ) /_/ (__  ) / / / /_/ / / / / /_  \n/____/\\__,_/____/_/ /_/\\__,_/_/ /_/\\__/";
    const DOG = ['   / \\__        ', '  (    @\\___    ', '  /         O   ', ' /   (_____/    ', '/_____/   U     ', '  kubi.service  '];
    const PUP = ['    __      _   ', '  o\'\')}____//   ', '   `_/      )   ', '   (_(_/-(_/    ', '  zoomies mode  '];
    b.innerHTML = `<div class="term h-full flex flex-col"><div data-out class="flex-1 overflow-auto p-3 cursor-text"></div>
      <div data-chips class="mob-only gap-1.5 overflow-x-auto px-3 pb-2">${['learn', 'help', 'about', 'projects', 'skills', 'experience', 'neofetch', 'contacts', 'sudo rm -rf /'].map(c => `<button class="chip">${c}</button>`).join('')}</div></div>`;
    const out = b.querySelector('[data-out]');
    let cwd = '~', hist = [], hi = 0, inp = null, trap = null;
    const c = (col, t) => `<span class="text-${col}">${t}</span>`;
    const p = (html = '') => { out.insertAdjacentHTML('beforeend', `<pre>${html}</pre>`); };
    const promptHTML = () => `${c('green', user + '@' + host)}${c('overlay', ':')}${c('blue', cwd)}${c('overlay', '$')} `;
    const table = (rows, pad) => rows.map(([a, b]) => `  ${c('mauve', a.padEnd(pad))} ${b}`).join('\n');
    const dirs = { '~': ['projects/', 'experience/', 'certifications/', 'websites/', 'linux-guide.md', 'resume.md', 'contact.txt', '.secrets', '.kubi_treats'], '~/projects': D.projects.map(x => x.id + '/'), '~/experience': D.experience.map(e => e.company.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.log'), '~/certifications': D.certs.map(x => x.code.toLowerCase() + '.crt'), '~/websites': D.websites.map(s => s.name + '.url') };
    D.projects.forEach(x => dirs['~/projects/' + x.id] = ['README.md', 'architecture.txt', 'stack.txt']);
    // real Linux tree for the lessons (apps/linux-data.js); /home/<handle> is ~
    const LX = window.LINUX || { fs: {}, files: {}, cmds: {}, modules: [] }, HOME = '/home/' + P.handle;
    Object.entries(LX.fs).forEach(([k, v]) => dirs[k] = k === '/home' ? [P.handle + '/'] : v.ls || []);
    // the visitor's own files (apps/userfs.js) are merged into ~ next to the read-only portfolio entries
    const UF = OS.fs;
    const userNode = d => UF && d.startsWith('~') ? UF.get(d) : null;
    const dirOf = d => { const base = dirs[d], u = userNode(d), mine = u && u.type === 'dir' ? UF.list(d).map(n => UF.base(n.path) + (n.type === 'dir' ? '/' : '')) : null;
      if (!base && !mine) return undefined; return [...(base || []), ...(mine || []).filter(x => !(base || []).includes(x))]; };
    const shq = x => /[\s'"\\]/.test(x) ? x.replace(/([\s'"\\])/g, '\\$1') : x;
    // split a command line like a shell: "quoted words", 'single', and back\ slashes
    const tokens = line => { const out = []; let cur = '', q = null, any = false;
      for (let i = 0; i < line.length; i++) { const ch = line[i];
        if (q) { if (ch === q) q = null; else if (ch === '\\' && q === '"' && i + 1 < line.length) cur += line[++i]; else cur += ch; }
        else if (ch === '"' || ch === "'") { q = ch; any = true; }
        else if (ch === '\\' && i + 1 < line.length) { cur += line[++i]; any = true; }
        else if (/\s/.test(ch)) { if (cur || any) out.push(cur); cur = ''; any = false; }
        else cur += ch; }
      if (cur || any) out.push(cur); return out; };
    const resolve = a => {
      if (a == null || a === '' || a === '.') return cwd;
      const hr = new RegExp('^' + HOME + '(?=/|$)'); a = a.replace(hr, '~');
      let root, parts;
      if (a.startsWith('~')) { root = '~'; parts = []; a = a.slice(1); } else if (a.startsWith('/')) { root = '/'; parts = []; }
      else { root = cwd.startsWith('~') ? '~' : '/'; parts = cwd.split('/').filter(x => x && x !== '~'); }
      a.split('/').forEach(seg => { if (!seg || seg === '.') return; if (seg === '..') { if (parts.length) parts.pop(); else if (root === '~') { root = '/'; parts = ['home']; } } else parts.push(seg); });
      const r = root === '~' ? ['~', ...parts].join('/') : '/' + parts.join('/');
      return r.replace(hr, '~'); };
    // learning helpers
    const KEY = 'term-learn-v1'; let LS = {}; try { LS = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { }
    LS.done = LS.done || {}; if (LS.lessons == null) LS.lessons = true;
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(LS)); } catch (e) { } };
    const norm = x => x.trim().replace(/^sudo\s+/, '').replace(/\s+/g, ' ');
    const runLink = (cmd, label) => `<span data-run="${esc(cmd)}" class="cursor-pointer text-yellow underline decoration-dotted underline-offset-2 hover:text-peach">${esc(label || cmd)}</span>`;
    const tipBox = t => p(`${c('teal', '💡 ')}${c('subtext0', esc(t))}`);
    const lesson = path => { const L = LX.fs[path]; if (!L || !LS.lessons) return;
      const key = (L.key || []).map(k => k.endsWith('/') ? runLink('cd ' + (path === '/' ? '' : path) + '/' + k.slice(0, -1), k) : runLink('cat ' + path + '/' + k, k)).join('  ');
      p(`${c('blue', '┌ 📘 ' + esc(L.t))}\n${c('blue', '│')} ${esc(L.d)}${key ? `\n${c('blue', '│')} ${c('overlay', 'look at:')} ${key}` : ''}\n${c('blue', '└')} ${c('overlay', 'ls to look around · ')}${runLink('learn', 'learn')}${c('overlay', ' for the course · ')}${runLink('learn off', 'learn off')}${c('overlay', ' hides these notes')}`); };
    const lxCmd = n => LX.cmds[n] || LX.cmds[n + '_'];
    // rm, rmdir, cp, mv and touch share the mkdir lesson (its title lists them all), so `man rm` finds it too
    const MAN_ALIAS = { rm: 'mkdir', rmdir: 'mkdir', cp: 'mkdir', mv: 'mkdir', touch: 'mkdir' };
    const manPage = n => { const m = lxCmd(n) || (MAN_ALIAS[n] && lxCmd(MAN_ALIAS[n])); if (!m) return false;
      p(`${c('mauve', '━━ ' + esc(m.t) + ' ━━')}\n${esc(m.d)}\n\n${c('yellow', 'USAGE')}  ${esc(m.use)}\n\n${c('yellow', 'EXAMPLES')} ${c('overlay', '(click to run)')}\n${(m.ex || []).map(([x, w]) => `  ${runLink(x)}${w ? c('overlay', '  # ' + esc(w)) : ''}`).join('\n')}${m.mod ? `\n\n${c('overlay', 'part of the course: ')}${runLink('learn ' + m.mod)}` : ''}`); return true; };
    const simFor = (n, args) => { const m = lxCmd(n); if (!m || !m.sim) return null; let a = args.join(' ').trim();
      if (n === 'ip') a = a.replace(/^(addr|address)\b/, 'a').replace(/^route\b/, 'r');
      const S = m.sim; if (S[a]) return S[a]; if (a === '' && S['']) return S[''];
      const k = Object.keys(S).filter(k => k && k !== '*' && (a === k || a.startsWith(k + ' '))).sort((x, y) => y.length - x.length)[0];
      return k ? S[k] : S['*'] || null; };
    const teach = (n, args) => { const r = simFor(n, args); if (!r) return manPage(n);
      if (r.o) p(esc(r.o.replace('(your browser)', OS.visitor && OS.visitor.ip ? '(' + OS.visitor.ip + ')' : '(your browser)'))); if (r.tip) tipBox(r.tip);
      if (!LS.seen) LS.seen = {}; if (!LS.seen[n]) { LS.seen[n] = 1; save(); p(c('overlay', `(new command! `) + runLink('man ' + n) + c('overlay', ' for the full lesson)')); } return true; };
    // ~/linux-guide.md: generated from linux-data.js, so it always lists everything available
    const guide = () => { const groups = {}, names = { basics: 'Shell basics', permissions: 'Files & permissions', users: 'Users & sudo', processes: 'Processes & resources', services: 'Services & logs', disks: 'Disks', network: 'Networking', firewall: 'Firewalls', packages: 'Packages', text: 'Text, search & scheduling' };
      Object.entries(LX.cmds).forEach(([k, v]) => (groups[v.mod || 'basics'] = groups[v.mod || 'basics'] || []).push([k.replace(/_$/, ''), v.t.split(' — ')[1] || v.t]));
      const al = {}; Object.entries(ALIAS).forEach(([a2, t]) => { if (LX.cmds[t]) (al[t] = al[t] || []).push(a2); });
      const h = t => c('mauve', '## ' + t), dirsL = Object.keys(LX.fs).sort();
      p(`${c('mauve', '# 🐧 Linux guide: everything this terminal can teach you')}
${c('overlay', 'Everything below is clickable. Real commands run here as a safe simulation: realistic output plus a 💡 tip.')}

${h('Start here')}
  ${runLink('learn')}${c('overlay', '              the hands-on course (' + LX.modules.length + ' modules, progress is saved)')}
  ${runLink('cd /')}${c('overlay', '               walk the filesystem; every system folder explains itself')}
  ${runLink('man ufw')}${c('overlay', '            full lesson for any command below (also: &lt;cmd&gt; --help)')}
  ${runLink('help')}${c('overlay', '               portfolio commands (about, projects, skills…)')}
  ${c('overlay', 'Tab completes · ↑↓ history · Ctrl+L clears · ')}${runLink('learn off')}${c('overlay', ' hides folder notes')}

${h('Course modules')}
${LX.modules.map((m2, i) => `  ${String(i + 1).padStart(2)}. ${runLink('learn ' + m2.id, m2.title)}${c('overlay', ' · ' + m2.steps.length + ' steps')}`).join('\n')}

${h('Commands with lessons (' + Object.keys(LX.cmds).length + ')')}
${Object.entries(groups).map(([g, list]) => `${c('yellow', names[g] || g)}\n${list.map(([n, t]) => `  ${runLink('man ' + n, n) + ' '.repeat(Math.max(1, 14 - n.length))}${c('overlay', esc(t))}${al[n] || al[n + '_'] ? c('overlay', '  (also: ' + (al[n] || al[n + '_']).join(', ') + ')') : ''}`).join('\n')}`).join('\n\n')}

${h('Folders to explore (' + dirsL.length + ')')}
${dirsL.map(d => `  ${runLink('cd ' + d, d) + ' '.repeat(Math.max(1, 22 - d.length))}${c('overlay', esc(LX.fs[d].t.split(' — ')[1] || ''))}`).join('\n')}

${h('Files to read (' + Object.keys(LX.files).length + ')')}
${Object.keys(LX.files).sort().map(f => `  ${runLink('cat ' + f, f)}`).join('\n')}

${c('overlay', 'Safe to experiment: nothing here touches a real system.')}`); };
    const learn = a => { const M = LX.modules, arg = (a[0] || '').toLowerCase();
      if (arg === 'off' || arg === 'on') { LS.lessons = arg === 'on'; save(); return p(c('green', `directory lessons ${arg}`)); }
      if (arg === 'reset') { LS.done = {}; save(); return p(c('green', 'progress reset')); }
      const m = M.find(x => x.id === arg) || M[+arg - 1];
      if (!m) { if (arg === 'guide') return guide(); const tot = M.reduce((t, x) => t + x.steps.length, 0), dn = M.reduce((t, x) => t + x.steps.filter(s2 => LS.done[norm(s2[0])]).length, 0);
        return p(`${c('mauve', '🎓 Linux for beginners')} ${c('overlay', `· ${dn}/${tot} steps done`)}\n${c('overlay', 'A hands-on course. Open a module, then click (or type) each command. Lessons also pop up whenever you cd into a system folder.')}\n\n${M.map((x, i) => { const d = x.steps.filter(s2 => LS.done[norm(s2[0])]).length, all = d === x.steps.length;
          return `  ${c(all ? 'green' : 'overlay', all ? ' ✓' : String(i + 1).padStart(2))}  ${runLink('learn ' + x.id, x.title.padEnd(30))} ${c('overlay', `${d}/${x.steps.length}`)}`; }).join('\n')}\n\n${c('overlay', 'also: ')}${runLink('man ufw')}${c('overlay', ' · any command + ')}--help${c('overlay', ' · ')}${runLink('learn off')}${c('overlay', ' · ')}${runLink('learn reset')}`); }
      const i = M.indexOf(m);
      p(`${c('mauve', `🎓 ${i + 1}. ${esc(m.title)}`)}\n${esc(m.d)}\n\n${m.steps.map(([x, w], k) => `  ${c(LS.done[norm(x)] ? 'green' : 'overlay', LS.done[norm(x)] ? ' ✓' : String(k + 1).padStart(2))}  ${runLink(x)}${c('overlay', '  # ' + esc(w))}`).join('\n')}${M[i + 1] ? `\n\n${c('overlay', 'next module → ')}${runLink('learn ' + M[i + 1].id, M[i + 1].title)}` : `\n\n${c('green', 'Last module. You now know more Linux than most job descriptions ask for. 🐧')}`}`); };
    const project = id => D.projects.find(x => x.id === id);
    // can the visitor write here? prints the error the way coreutils would if not
    const writable = (f, cmd, arg, verb = 'cannot create', quiet) => {
      if (!UF) { p(`${cmd}: file storage is not available in this browser`); return false; }
      if (UF.canWrite(f) && f.startsWith('~/')) return true;
      if (quiet && !f.startsWith('~')) { if (dirOf(f) || LX.files[f] || (dirOf(f.split('/').slice(0, -1).join('/') || '/') || []).some(x => x.replace(/\/$/, '') === f.split('/').pop())) { p(`${cmd}: ${verb} '${esc(arg)}': Permission denied`); tipBox('Only root can change system folders. Your own files live under ~ (try: cd ~/Documents).'); return false; } return true; }
      p(`${cmd}: ${verb} '${esc(arg)}': Permission denied`);
      tipBox(f.startsWith('~') ? 'That belongs to the portfolio, so it is read-only. Make your own files in ~/Documents, ~/Desktop or any new folder in ~.' : 'Only root can change system folders. Your own files live under ~ (try: cd ~/Documents).');
      return false; };
    const fsErr = (cmd, arg, e, verb) => { const m = { EEXIST: 'File exists', ENOENT: 'No such file or directory', ENOTDIR: 'Not a directory', EISDIR: 'Is a directory', EACCES: 'Permission denied', EINVAL: 'Invalid argument', ENOTEMPTY: 'Directory not empty', EQUOTA: 'No space left on device', EFBIG: 'File too large' }[e && e.code] || (e && e.message) || 'error';
      api.p(`${cmd}: ${verb ? verb + ' ' : ''}'${esc(arg)}': ${m}`); api.scroll(); };

    const CMDS = {
      help: () => p(`${c('yellow', 'Available commands')}\n${table([['go [page]', 'open an app: ' + Object.keys(OS.apps).join(', ')], ['about', 'who is this guy'], ['skills', 'list skill modules'], ['projects', 'kubectl get workloads'], ['certifications', 'kubectl get certificates'], ['experience', 'git log --career'], ['contacts', 'how to reach me'], ['websites', 'my other sites'], ['neofetch', 'system info (dog edition)'], ['learn', '🎓 hands-on Linux course (start here)'], ['cat linux-guide.md', 'every Linux command, folder and file to explore'], ['man [cmd]', 'lesson for a command: man ufw, man chmod…'], ['ls / cd / cat', 'browse ~/projects, or the real Linux tree: cd /etc'], ['mkdir · touch · rm · mv · cp', 'your own files, saved in this browser (try cd ~/Documents)'], ['nano [file]', 'edit a text file in the Text Editor'], ['echo hi > note.txt', 'write text to a file (>> appends)'], ['upload [folder]', 'pick files from your computer or phone'], ['echo [text]', 'print text'], ['pwd · whoami · date', 'the classics'], ['history · clear', 'Ctrl+L also clears'], ['eggs', '🥚 easter egg tracker (there are a lot)']], 20)}\n\n${c('overlay', 'Tab autocompletes · ↑↓ history · there are hidden commands 🐾')}`),
      about: () => p(`${c('mauve', P.name)} — ${P.role}\n📍 ${P.location} · ${c('green', '● ' + P.status)}\n\n${P.summary}\n\n${c('overlay', 'Hobbies: F1 (box box), dogs, breaking staging so prod never breaks.')}`),
      skills: a => { const cats = [...new Set(D.skills.map(s => s.cat))]; const f = (a[0] || '').toLowerCase();
        p(cats.filter(k => !f || k.toLowerCase().includes(f)).map(k => `${c('yellow', k + '/')}\n  ${D.skills.filter(s => s.cat === k).map(s => s.name).join(c('overlay', ' · '))}`).join('\n') + `\n\n${c('overlay', D.skills.length + ' modules loaded · try `skills cloud` or `go stacksmash`')}`); },
      projects: () => p(`${c('overlay', 'NAME'.padEnd(24) + 'KIND'.padEnd(10) + 'STATUS'.padEnd(18) + 'AGE')}\n` + D.projects.map(x => `${c('mauve', (x.kind + '/' + x.id).padEnd(24))}${x.kind.padEnd(10)}${c('green', x.status.padEnd(18))}${new Date().getFullYear() - x.year}y`).join('\n') + `\n\n${c('overlay', 'cat projects/<name>/README.md · or `go files`')}`),
      certifications: () => p(`${c('overlay', 'NAME'.padEnd(46) + 'ISSUER'.padEnd(11) + 'READY')}\n` + D.certs.map(x => `${x.name.slice(0, 44).padEnd(46)}${x.issuer.padEnd(11)}${c('green', 'True')}  <a class="underline text-blue" href="${x.verify}" target="_blank" rel="noopener">verify</a>`).join('\n')),
      experience: () => p(D.experience.map((e, i) => `${c('yellow', 'commit ' + (0xa1b2c3 * (i + 7)).toString(16).slice(0, 7))}${i === 0 ? c('blue', ' (HEAD -> main)') : ''}\nAuthor: ${P.name}\nDate:   ${OS.fmtYM(e.start)} – ${OS.fmtYM(e.end)}\n\n    ${c('mauve', e.role)} @ ${e.company}\n${e.points.slice(0, 3).map(x => '    • ' + x).join('\n')}\n`).join('\n') + D.education.map(e => `${c('yellow', 'commit 0000000')} ${c('overlay', '(initial commit)')}\n    🎓 ${e.degree}, ${e.start}–${e.end}`).join('\n')),
      contacts: () => p(`✉️  <a class="underline text-blue" href="mailto:${P.email}">${P.email}</a>\n` + P.socials.map(s => `${s.icon}  <a class="underline text-blue" href="${s.url}" target="_blank" rel="noopener">${s.label}</a>`).join('\n')),
      websites: () => p(D.websites.map(s => `${s.icon}  <a class="underline text-blue" href="${s.url}" target="_blank" rel="noopener">${s.name}</a>  ${c('overlay', s.desc)}`).join('\n')),
      go: a => { if (a[0] && UF) { const f = resolve(a[0]); if (userNode(f) && f !== '~') { UF.open(f); return p(c('overlay', `xdg-open ${esc(f)} ✓`)); } } const t = (a[0] || '').toLowerCase(); const alias = { physics: 'stacksmash', f1: 'arcade', race: 'arcade', games: 'arcade', projects: 'files', '3d': 'rack', cv: 'resume', sites: 'sites', monitor: 'sysmon', btop: 'sysmon', about: 'welcome' };
        const id = OS.apps[t] ? t : alias[t]; if (id) { OS.open(id, t === 'race' || t === 'f1' ? { game: 'race' } : {}); p(c('overlay', `xdg-open ${t} ✓`)); } else if (project(t)) { OS.open('files', { project: t }); p(c('overlay', `opening case study ${t} ✓`)); } else p(`usage: go [page]\npages: ${Object.keys(OS.apps).join(', ')}`); },
      echo: a => { const k = a.findIndex(x => x === '>' || x === '>>'); if (k < 0) return p(esc(a.join(' ')));
        const text = a.slice(0, k).join(' ') + '\n', tgt = a[k + 1]; if (!tgt) return p('bash: syntax error near unexpected token `newline\'');
        const f = resolve(tgt); if (!writable(f, 'echo', tgt)) return; const old = userNode(f);
        if (old && old.type === 'dir') return p(`bash: ${esc(tgt)}: Is a directory`);
        const prev = a[k] === '>>' && old ? (typeof old.data === 'string' ? Promise.resolve(old.data) : UF.readText(f)) : Promise.resolve('');
        prev.then(t => UF.write(f, t + text)).catch(e => fsErr('bash', tgt, e)); }, pwd: () => p(cwd.replace('~', '/home/' + P.handle)), whoami: () => p(`${user}  ${c('overlay', '(but this machine belongs to ' + P.name + ')')}${OS.visitor && OS.visitor.ip ? '\n' + c('overlay', 'connected from ') + c('yellow', esc(OS.visitor.ip)) + c('overlay', [OS.visitor.city, OS.visitor.country].filter(Boolean).length ? ' (' + esc([OS.visitor.city, OS.visitor.country].filter(Boolean).join(', ')) + ')' : '') : ''}`), date: () => p(new Date().toLocaleString('en-GB', { timeZone: P.timezone }) + ' ' + P.tzLabel),
      history: () => p(hist.map((h, i) => `  ${String(i + 1).padStart(3)}  ${esc(h)}`).join('\n')),
      clear: () => { out.innerHTML = ''; },
      ls: a => { const tgt = a.filter(x => !x.startsWith('-'))[0], d = resolve(tgt); const L = dirOf(d); if (!L) return p(`ls: cannot access '${esc(tgt || d)}': No such file or directory`);
        if ((LX.fs[d] || {}).locked) return p(`ls: cannot open directory '${esc(tgt || d)}': Permission denied\n${c('overlay', 'only root may look in here (try it with sudo on a real box)')}`);
        const fl = a.filter(x => x.startsWith('-')).join(''), all = fl.includes('a'), long = fl.includes('l'), sys = !d.startsWith('~');
        const items = L.filter(x => all || !x.startsWith('.'));
        if (!long) return p(items.map(x => x.endsWith('/') ? c('blue', esc(x)) : x.startsWith('.') ? c('overlay', esc(x)) : esc(x)).join('  ') || c('overlay', '(empty)'));
        const own = sys ? 'root     root    ' : 'guest    guest   ';
        const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], stamp = t => { const D2 = new Date(t); return `${MON[D2.getMonth()]} ${String(D2.getDate()).padStart(2)} ${String(D2.getHours()).padStart(2, '0')}:${String(D2.getMinutes()).padStart(2, '0')}`; };
        p(`total ${items.length * 4}\n` + items.map(x => { const dir = x.endsWith('/'), sec = /shadow|sudoers|\.secrets|_key$/.test(x), un = !sys && userNode(d === '~' ? '~/' + x.replace(/\/$/, '') : d + '/' + x.replace(/\/$/, ''));
          if (un && !(dirs[d] || []).includes(x)) return `${dir ? 'drwxr-xr-x' : '-rw-r--r--'} ${dir ? 2 : 1} guest    guest   ${String(dir ? 4096 : un.size || 0).padStart(8)} ${stamp(un.mtime)} ${dir ? c('blue', esc(x)) : esc(x)}`;
          return `${dir ? 'drwxr-xr-x' : sec ? '-rw-r-----' : x.endsWith('.sh') ? '-rwxr-xr-x' : '-rw-r--r--'} ${dir ? 2 : 1} ${own}${String(dir ? 4096 : 120 + (x.length * 97) % 4000).padStart(5)} Dec 14 07:00 ${dir ? c('blue', x) : x}`; }).join('\n'));
        if (!LS.seenLs) { LS.seenLs = 1; save(); tipBox('drwxr-xr-x = d (directory) + rwx for owner, r-x for group, r-x for others. Then: links, owner, group, size, date, name. See: man chmod'); } },
      cd: a => { if (!a[0] || a[0] === '~') { cwd = '~'; return; } if (a[0] === '-') { const o = LS.prev || '~'; LS.prev = cwd; cwd = o; return p(cwd.replace('~', HOME)); } const d = resolve(a[0]);
        if (dirOf(d) && (LX.fs[d] || {}).locked) return p(`bash: cd: ${esc(a[0])}: Permission denied`) || tipBox(LX.fs[d].d);
        if (dirOf(d)) { LS.prev = cwd; cwd = d; lesson(d); } else if ((dirOf(d.split('/').slice(0, -1).join('/')) || []).includes(d.split('/').pop())) p(`bash: cd: ${esc(a[0])}: Not a directory`); else p(`bash: cd: ${esc(a[0])}: No such file or directory`); },
      cat: a => { const f = resolve(a[0] || ''); const m = f.match(/^~\/projects\/([^/]+)\/(README\.md|architecture\.txt|stack\.txt)$/);
        if (m && project(m[1])) { const x = project(m[1]); return p(m[2] === 'README.md' ? `${c('mauve', '# ' + x.name)}\n\n${x.description}\n\n${x.highlights.map(h => c('green', '✓ ') + h).join('\n')}${x.links.live ? `\n\n▶ <a class="underline text-blue" href="${x.links.live}" target="_blank" rel="noopener">${x.links.live}</a>` : ''}` : m[2] === 'stack.txt' ? x.stack.join('\n') : x.arch.map(([l, i]) => `${i} ${l}`).join(c('overlay', '\n   │\n   ▼\n'))); }
        const un = userNode(f);
        if (un && un.type === 'file') { if (typeof un.data === 'string') return p(esc(un.data.replace(/\n$/, '')) || c('overlay', '(empty file)'));
          if (UF.isText(un)) { UF.readText(f).then(t => { api.p(esc(t.replace(/\n$/, ''))); api.scroll(); }); return; }
          return p(`${c('overlay', `cat: ${esc(a[0])}: binary file (${esc(un.mime || 'data')}, ${UF.fmtSize(un.size || 0)}) · `)}${runLink('open ' + shq(f))}`); }
        if (f === '~/resume.md') { p(c('overlay', 'opening Resume.pdf…')); return OS.open('resume'); }
        if (f === '~/contact.txt') return CMDS.contacts();
        if (f === '~/linux-guide.md') return guide();
        if (f === '~/.kubi_treats') return p(`🦴 🦴 🦴 🥩 🧀 🦴\n${c('overlay', 'Kubi’s secret stash. 6 treats. He counts them every night. Do not tell him.')}`);
        if (f === '~/.secrets') return p(`${c('red', 'Permission denied.')} ${c('overlay', 'Secrets live in a vault, not in ~. Least privilege 🛡️')}`);
        if (f === '/etc/shadow' || a[0] === '/etc/shadow') { p(c('red', 'cat: /etc/shadow: Permission denied') + '\n' + c('overlay', 'nice try. this incident has been reported to Kubi. 🐕')); return tipBox(LX.files['/etc/shadow'] ? LX.files['/etc/shadow'].d : ''); }
        const F = LX.files[f]; if (F) { if (F.locked) { p(c('red', `cat: ${esc(a[0])}: Permission denied`)); return tipBox(F.d); } p(esc(F.c)); return tipBox(F.d); }
        if (dirOf(f)) return p(`cat: ${esc(a[0])}: Is a directory ${c('overlay', '· try ')}${runLink('cd ' + a[0])}`);
        if (!f.startsWith('~') && (dirOf(f.split('/').slice(0, -1).join('/') || '/') || []).includes(f.split('/').pop())) return p(c('overlay', `(${esc(f)} exists on a real system; this demo has no sample of it yet)`));
        p(`cat: ${esc(a[0] || '')}: No such file or directory`); },
      neofetch: a => { const art = a.includes('--pup') ? PUP : DOG; const exp = (Date.now() - new Date(D.experience.map(e => e.start).sort()[0] + '-01')) / 3.15576e10;
        const info = [`${c('mauve', user)}@${c('blue', host)}`, '─────────────────────', `${c('blue', 'OS')}: HumanOS (Arch btw) x86_64`, `${c('blue', 'Host')}: ${P.location} 🇳🇵`, `${c('blue', 'Kernel')}: 6.12-cis-hardened (score 83)`, `${c('blue', 'Uptime')}: ${exp.toFixed(1)} years in prod`, `${c('blue', 'Packages')}: ${D.skills.length} skills · ${D.certs.length} certs`, `${c('blue', 'Shell')}: bash (caffeinated)`, `${c('blue', 'WM')}: Hyprland`, `${c('blue', 'CPU')}: Powered by Momo & Chaos @ 4.20GHz`, `${c('blue', 'Pet')}: Kubi the shiba (sudoer)`, `${c('blue', 'Hobby')}: F1 🏎️`, '', '<span class="bg-red"> </span><span class="bg-peach"> </span><span class="bg-yellow"> </span><span class="bg-green"> </span><span class="bg-blue"> </span><span class="bg-mauve"> </span><span class="bg-pink"> </span>'];
        const A = OS.isMobile() ? [] : art, L = Math.max(A.length, info.length);
        p(Array.from({ length: L }, (_, i) => A.length ? `${c('peach', esc(A[i] || '').padEnd(16))}  ${info[i] || ''}` : (info[i] || '')).join('\n')); },
      sudo: a => { const s = a.join(' '); if (/rm\s+-rf\s+\/?\*?$/.test(s) || s === 'rm -rf /') { p(c('red', `[sudo] password for ${user}: ********\nDeleting everything…`)); setTimeout(OS.rmrf, 400); }
        else if (s.startsWith('hire')) { p(c('green', 'Permission granted. Opening contact…')); OS.open('contact'); }
        else if (a[0] && (lxCmd(a[0]) || ['cat', 'ls', 'cd'].includes(a[0]))) { if (!LS.sudoTip) { LS.sudoTip = 1; save(); tipBox('sudo runs one command as root (the superuser) and logs it in /var/log/auth.log. man sudo for more.'); } run(a.join(' '), true); }
        else p(`${user} is not in the sudoers file. This incident will be reported. 🐕`); },
      vim: () => { p(`${c('overlay', '~\n~\n~                  VIM - Vi IMproved\n~         you are now trapped. type :q to escape\n~')}`); trap = 'vim'; },
      sl: () => { OS.f1car(); p(c('overlay', 'you meant `ls`. have an F1 car instead. 🏎️💨')); },
      ssh: a => p(a[0] === 'prod' ? `${c('red', 'ssh: connect to host prod port 22: Connection refused')}\n${c('overlay', 'we use GitOps here. open a PR. 🙂')}` : `ssh: Could not resolve hostname ${esc(a[0] || '')}`),
      git: a => p(a[0] === 'blame' ? `${c('yellow', '^a1b2c3d')} (${P.name} 2023-09-04) # it worked on my machine\n${c('yellow', '^e4f5a6b')} (Kubi       2026-01-01) # 🐾🐾🐾 (sat on keyboard)` : a[0] === 'push' && a.includes('--force') ? c('red', 'remote: force push to main denied. Branch protection is a love language.') : `git: '${esc(a[0] || '')}' is not a git command. Try \`experience\` for my git log.`),
      kubectl: a => { const s = a.join(' ');
        if (s.startsWith('get pod')) p(`${c('overlay', 'NAME'.padEnd(30) + 'READY  STATUS     RESTARTS')}\n` + D.projects.map(x => `${(x.id + '-' + x.year.toString(36) + 'x7f').padEnd(30)}1/1    ${c('green', 'Running'.padEnd(11))}0`).join('\n') + `\n${'kubi-good-boy-0'.padEnd(30)}1/1    ${c('green', 'Running'.padEnd(11))}0 (needs walkies)`);
        else if (s.includes('delete')) p(c('red', 'Error from server (Forbidden): visitors cannot delete. RBAC says no.'));
        else p('try: kubectl get pods'); },
      terraform: a => p(a[0] === 'destroy' ? `${c('red', 'Plan: 0 to add, 0 to change, ∞ to destroy.')}\n\nDo you really want to destroy all resources?\n  Enter a value: ${c('green', 'no')} ${c('overlay', '(Kubi answered for you)')}` : `Terraform v1.9 · try \`terraform destroy\` (it's safe here)`),
      box: a => { if (a[0] === 'box') { p(c('red', '📻 Box box! Box box! Pitting for fresh tyres…')); setTimeout(() => OS.open('arcade', { game: 'race' }), 600); } else p('box: did you mean `box box`?'); },
      mkdir: a => { if (a.includes('--help')) return manPage('mkdir'); const fl = a.filter(x => x.startsWith('-')).join(''), names = a.filter(x => !x.startsWith('-'));
        if (!names.length) return p('mkdir: missing operand');
        names.forEach(n => { const f = resolve(n); if (!writable(f, 'mkdir', n, 'cannot create directory')) return; UF.mkdir(f, { parents: fl.includes('p') }).catch(e => fsErr('mkdir', n, e, 'cannot create directory')); }); },
      touch: a => { const names = a.filter(x => !x.startsWith('-')); if (!names.length) return p('touch: missing file operand');
        names.forEach(n => { const f = resolve(n); if (!writable(f, 'touch', n, 'cannot touch')) return; UF.touch(f).catch(e => fsErr('touch', n, e, 'cannot touch')); }); },
      rm: a => { if (a.includes('--help')) return manPage('mkdir'); const fl = a.filter(x => x.startsWith('-')).join(''), names = a.filter(x => !x.startsWith('-')), rec = /r|R/.test(fl), force = fl.includes('f');
        if (!names.length) return p('rm: missing operand');
        names.forEach(n => { const f = resolve(n), u = userNode(f);
          if (f === '~') return p(`rm: refusing to remove home directory '${esc(n)}'`);
          if (!u) { if (!writable(f, 'rm', n, 'cannot remove', true)) return; return force ? null : p(`rm: cannot remove '${esc(n)}': No such file or directory`); }
          if (u.type === 'dir' && !rec) return p(`rm: cannot remove '${esc(n)}': Is a directory ${c('overlay', '· use rm -r')}`);
          UF.remove(f).catch(e => fsErr('rm', n, e, 'cannot remove')); }); },
      rmdir: a => { const names = a.filter(x => !x.startsWith('-')); if (!names.length) return p('rmdir: missing operand');
        names.forEach(n => { const f = resolve(n), u = userNode(f); if (!u) { if (!writable(f, 'rmdir', n, 'failed to remove', true)) return; return p(`rmdir: failed to remove '${esc(n)}': No such file or directory`); }
          if (u.type !== 'dir') return p(`rmdir: failed to remove '${esc(n)}': Not a directory`); UF.remove(f, { recursive: false }).catch(e => fsErr('rmdir', n, e, 'failed to remove')); }); },
      mv: a => { const x = a.filter(y => !y.startsWith('-')); if (x.length < 2) return p(`mv: missing ${x.length ? 'destination' : ''} file operand`);
        const dst = resolve(x[x.length - 1]); if (!writable(dst, 'mv', x[x.length - 1], 'cannot move to')) return;
        x.slice(0, -1).forEach(n => { const f = resolve(n); if (!userNode(f)) return p(`mv: cannot stat '${esc(n)}': ${dirOf(f) || LX.files[f] ? 'Permission denied (read-only)' : 'No such file or directory'}`); UF.move(f, dst).catch(e => fsErr('mv', n, e, 'cannot move')); }); },
      cp: a => { const fl = a.filter(y => y.startsWith('-')).join(''), x = a.filter(y => !y.startsWith('-')); if (x.length < 2) return p(`cp: missing ${x.length ? 'destination' : ''} file operand`);
        const dst = resolve(x[x.length - 1]); if (!writable(dst, 'cp', x[x.length - 1], 'cannot create')) return;
        x.slice(0, -1).forEach(n => { const f = resolve(n), u = userNode(f); if (!u) return p(`cp: cannot stat '${esc(n)}': No such file or directory`);
          if (u.type === 'dir' && !/r|R/.test(fl)) return p(`cp: -r not specified; omitting directory '${esc(n)}'`); UF.copy(f, dst).catch(e => fsErr('cp', n, e, 'cannot copy')); }); },
      nano: a => { const n = a.filter(x => !x.startsWith('-'))[0]; if (!n) { OS.open('editor', { blank: true }); return p(c('overlay', 'opened the Text Editor')); }
        const f = resolve(n); if (userNode(f) && userNode(f).type === 'dir') return p(`nano: ${esc(n)}: Is a directory`);
        if (!userNode(f) && !writable(f, 'nano', n, 'cannot open')) return; OS.open('editor', { path: f }); p(c('overlay', `editing ${esc(f)} in the Text Editor · Ctrl+S saves`)); },
      upload: a => { const d = resolve(a[0] || '.'), u = userNode(d); if (!u || u.type !== 'dir' || !UF.canWrite(UF.join(d, 'x'))) return p(`upload: ${esc(a[0] || d)}: not one of your folders ${c('overlay', '· try ')}${runLink('upload ~/Downloads')}`);
        p(c('overlay', 'choose files to upload…')); UF.upload(d).then(done => { if (done.length) { api.p(c('green', `saved ${done.length} file${done.length > 1 ? 's' : ''} to ${esc(d)}`) + '\n' + done.map(x => '  ' + esc(UF.base(x))).join('\n')); api.scroll(); } }); },
      ll: a => CMDS.ls(['-la', ...a]), la: a => CMDS.ls(['-a', ...a]),
      learn: a => learn(a),
      man: a => { if (!a[0]) return p('What manual page do you want?\nFor example, try \'man man\'. Or start the course: ' + runLink('learn')); if (!manPage(a[0].toLowerCase())) p(`No manual entry for ${esc(a[0])} ${c('overlay', '· lessons exist for: ')}${Object.keys(LX.cmds).map(k => k.replace(/_$/, '')).sort().map(k => runLink('man ' + k, k)).join(' ')}`); },
      exit: () => { p(c('overlay', 'logout')); setTimeout(() => OS.close('terminal'), 500); },
      fetch: () => p('🎾 Kubi fetched: 1 stick, 0 bugs, 3 recruiter emails'), woof: () => { p('🐕 WOOF!'); OS.say('WOOF! Who said my name?!'); }, pet: () => { p('🐕 *happy tail noises*'); OS.say('Pets acknowledged. Uptime +1 🐾'); },
      chaos: () => { OS.setChaos(!OS.chaos); p(OS.chaos ? c('red', 'chaos mode: ON (Esc or the 🧯 button stops it)') : c('green', 'chaos mode: off')); },
      hire: () => { p(c('green', 'Excellent decision. Opening contact…')); OS.open('contact'); }
    };
    const api = { p: html => { const ln = inp && inp.isConnected && inp.closest('div'); if (ln && ln.parentNode === out) ln.insertAdjacentHTML('beforebegin', `<pre>${html}</pre>`); else p(html); }, c, esc, link: x => runLink(x), run: x => run(x, true), scroll: () => { out.scrollTop = out.scrollHeight; } };
    Object.entries(OS.termCmds || {}).forEach(([k, f]) => { if (!CMDS[k]) CMDS[k] = a => f(a, api); });
    const ALIAS = { tldr: 'man', info: 'man', htop: 'top', w: 'who', last: 'who', mtr: 'traceroute', head: 'tail', more: 'less', edit: 'nano', vi: 'nano', gedit: 'nano', code: 'nano', 'xdg-open': 'go', adduser: 'useradd', usermod: 'useradd', userdel: 'useradd', type: 'which', 'fail2ban-client': 'fail2ban', netstat: 'ss', ifconfig: 'ip', umount: 'mount', findmnt: 'mount', certs: 'certifications', contact: 'contacts', open: 'go', cls: 'clear', 'neofetch --pup': 'neofetch' };
    Object.keys(D.commands || {}).forEach(k => { if (!CMDS[k]) CMDS[k] = () => p(D.commands[k].split('\n').map(l => l.startsWith('#') ? c('mauve', esc(l)) : esc(l)).join('\n')); });

    const run = (raw, inner) => {
      const s = raw.trim(); if (!s) return; if (!inner) { hist.push(s); hi = hist.length; OS.log(`$ <span class="text-green">${esc(s)}</span>`); LS.done[norm(s)] = 1; save(); }
      if (OS.eggCheck) OS.eggCheck(s);
      if (trap === 'vim') { if (/^:(q!?|wq!?|x)$/.test(s)) { trap = null; p(c('green', 'you escaped vim. put that on your resume. 🎉')); } else p(c('overlay', 'E37: still in vim. try :q')); return; }
      for (const [rx, fn] of (OS.termRaw || [])) if (rx.test(s) && fn(api, s) !== false) return;
      if (s === 'rm -rf /' || s === 'rm -rf /*') return p(`rm: it is dangerous to operate recursively on '/'\n${c('overlay', 'hint: real chaos engineers use sudo')}`);
      const [cmd0, ...args] = tokens(s), cmd = (ALIAS[cmd0] || cmd0).toLowerCase();
      if (args.includes('--help') && lxCmd(cmd)) return manPage(cmd);
      if (cmd0 === 'rm' && /-r/.test(args.join(' ')) && /(^|\s)\/(\s|$)/.test(args.join(' '))) return CMDS.sudo(['rm', '-rf', '/']);
      if (CMDS[cmd] && !(cmd === 'ssh' && lxCmd('ssh') && !args.length)) { try { CMDS[cmd](args); } catch (e) { p(c('red', 'segfault (core dumped). Kubi is investigating.')); console.error(e); } }
      else if (LX.cmds[cmd]) { const r = cmd === 'chmod' && args[0] === '777' ? LX.cmds.chmod.sim['777'] : null; if (r) { tipBox(r.tip); } else teach(cmd, args); }
      else if (cmd === 'ssh') manPage('ssh')
      else p(`bash: ${esc(cmd0)}: command not found ${c('overlay', '· type `help`')}`);
    };
    const lcp = L => L.reduce((a, b) => { let k = 0; while (k < a.length && a[k] === b[k]) k++; return a.slice(0, k); });
    // returns { value, list } — value = new input text, list = candidates to print when ambiguous
    const complete = v => {
      const parts = ['']; for (let i = 0; i < v.length; i++) { if (v[i] === '\\' && i + 1 < v.length) parts[parts.length - 1] += v[i] + v[++i]; else if (v[i] === ' ') parts.push(''); else parts[parts.length - 1] += v[i]; }
      const last = parts.pop(), cmd = parts[0];
      let pool, prefix = '', base = last;
      if (!parts.length) pool = [...new Set([...Object.keys(CMDS), ...Object.keys(ALIAS), ...Object.keys(LX.cmds).filter(k => !k.endsWith('_'))])].map(k => k + ' ');
      else if (cmd === 'man' || cmd === 'tldr') pool = Object.keys(LX.cmds).map(k => k.replace(/_$/, ''));
      else if (cmd === 'learn') pool = [...LX.modules.map(x => x.id), 'off', 'on', 'reset'];
      else if ((cmd === 'go' || cmd === 'open') && !last.includes('/')) pool = [...Object.keys(OS.apps), ...D.projects.map(x => x.id)];
      else { const k = last.lastIndexOf('/'); prefix = k >= 0 ? last.slice(0, k + 1) : ''; base = last.slice(k + 1);
        pool = (dirOf(resolve(prefix.replace(/\\(.)/g, '$1') || '.')) || []).map(shq).filter(e => cmd !== 'cd' || e.endsWith('/')); if (!base.startsWith('.')) pool = pool.filter(e => !e.startsWith('.')); }
      pool = [...new Set(pool)]; const m = pool.filter(e => e.startsWith(base)).sort();
      if (!m.length) return { value: v };
      const join = t => [...parts, prefix + t].join(' ');
      if (m.length === 1) return { value: join(m[0]) };
      const c = lcp(m); return c.length > base.length ? { value: join(c) } : { value: v, list: m };
    };

    const newPrompt = () => {
      const line = OS.h(`<div class="flex flex-wrap items-baseline"><pre class="shrink-0">${promptHTML()}</pre><input class="flex-1 min-w-[40px] bg-transparent outline-none p-0 m-0 text-text caret-mauve" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="terminal input"/></div>`);
      out.appendChild(line); inp = line.querySelector('input');
      inp.onkeydown = e => {
        if (e.key === 'Enter') { const v = inp.value; line.innerHTML = `<pre>${promptHTML()}${esc(v)}</pre>`; run(v); newPrompt(); }
        else if (e.key === 'ArrowUp') { if (hi > 0) inp.value = hist[--hi]; e.preventDefault(); }
        else if (e.key === 'ArrowDown') { hi = Math.min(hist.length, hi + 1); inp.value = hist[hi] || ''; e.preventDefault(); }
        else if (e.key === 'Tab') { e.preventDefault(); const r = complete(inp.value); if (r.list) { const v = inp.value; line.remove(); p(promptHTML() + esc(v)); p(r.list.map(x => x.endsWith('/') ? c('blue', esc(x)) : esc(x.trim())).join('  ')); out.appendChild(line); inp.value = v; inp.focus(); } else inp.value = r.value; }
        else if (e.key.toLowerCase() === 'l' && e.ctrlKey) { e.preventDefault(); out.innerHTML = ''; newPrompt(); }
        else if (e.key.toLowerCase() === 'c' && e.ctrlKey && !getSelection().toString()) { line.innerHTML = `<pre>${promptHTML()}${esc(inp.value)}^C</pre>`; newPrompt(); }
        out.scrollTop = out.scrollHeight;
      };
      out.scrollTop = out.scrollHeight; if (!OS.isMobile() || win._typed) inp.focus({ preventScroll: true });
    };
    out.addEventListener('click', e => { const r = e.target.closest('[data-run]'); if (r) { win._typed = true; return win._run(r.dataset.run); } if (!getSelection().toString() && inp) inp.focus({ preventScroll: true }); });
    b.querySelectorAll('[data-chips] .chip').forEach(ch => ch.onclick = () => { win._typed = true; inp.value = ch.textContent; inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); });
    p(c('mauve', OS.isMobile() ? P.handle.toUpperCase() : BANNER));
    p(`\n${c('text', P.name + ' — Infrastructure Console')}\n${c('overlay', "Type 'help' for a command list. Press TAB to autocomplete. Use ↑↓ for history.")}\n${c('overlay', 'New to Linux? Read ')}${runLink('cat linux-guide.md', 'linux-guide.md')}${c('overlay', ', type ')}${runLink('learn')}${c('overlay', ' or just ')}${runLink('cd /')}${c('overlay', ' and explore: every system folder explains itself.')}\n`);
    newPrompt();
    win._run = cmd => { inp.value = cmd; inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); };
  } });
