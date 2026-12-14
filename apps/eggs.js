/* =============================================================================
   apps/eggs.js — easter eggs + the visitor's IP in the journal.
   - OS.egg(id) marks an egg as found (saved in the browser) and shows a toast.
   - EGGS below is the full list: [id, name, hint]. The terminal command `eggs` shows progress.
   - OS.termCmds: extra terminal commands. OS.termRaw: [regex, fn] matched against the whole line.
   Visitor IP: data.js → visitorIp (set enabled: false to switch it off). The lookup runs in the
   visitor's browser and is only shown to them; nothing is stored or sent anywhere else.
   ============================================================================= */
(() => {
  const D = OS.D, esc = OS.esc, $ = id => document.getElementById(id);
  const EGGS = [
    ['sudo-rmrf', 'Deleted production', 'the most dangerous command, with sudo', 'terminal: sudo rm -rf /'], ['vim', 'Escaped vim', 'open the editor nobody can quit, then quit', 'terminal: vim, then :q'], ['sl', 'Choo choo', 'typo the most common command', 'terminal: sl'],
    ['ssh-prod', 'Tried to SSH into prod', 'ssh somewhere you should not', 'terminal: ssh prod'], ['blame', 'git blame', 'find out whose fault it is', 'terminal: git blame'], ['destroy', 'terraform destroy', 'the IaC command of doom', 'terminal: terraform destroy'],
    ['boxbox', 'Box box', 'what an F1 engineer says on the radio', 'terminal: box box'], ['cowsay', 'Dogsay', 'a classic that says things (with a cow, usually)', 'terminal: cowsay hire me'], ['fortune', 'Fortune teller', 'ask the terminal about your future', 'terminal: fortune'],
    ['sandwich', 'Make me a sandwich', 'ask nicely, then with authority', 'terminal: sudo make me a sandwich'], ['matrix', 'Follow the white rabbit', 'the green rain', 'terminal: cmatrix'], ['forkbomb', 'Fork bomb defused', 'the famous one-liner with lots of colons', 'terminal: :(){ :|:& };:'],
    ['barrel', 'Barrel roll', 'what a certain search engine does when asked', 'terminal: do a barrel roll'], ['lights', 'Lights out', 'start an F1 race from the shell', 'terminal: lightsout'], ['ping-kubi', 'Pinged the dog', 'ping someone furry', 'terminal: ping kubi'],
    ['localhost', 'No place like home', 'ping yourself', 'terminal: ping localhost'], ['hack', 'Hacker mode', 'type what movies think hackers type', 'terminal: hack'], ['yes', 'Infinite yes', 'a command that only agrees', 'terminal: yes'],
    ['coffee', 'HTTP 418', 'ask the machine to brew', 'terminal: make coffee'], ['excuse', 'BOFH excuse', 'need an excuse for the outage?', 'terminal: excuse'], ['treats', 'Found the treat jar', 'a hidden file in ~', 'terminal: cat .kubi_treats'],
    ['shadow', 'Password thief', 'read the file with the hashes', 'terminal: cat /etc/shadow'], ['secrets', 'Secret hunter', 'the hidden file in ~', 'terminal: cat .secrets'], ['nodemods', 'Heaviest object in the universe', 'delete the JavaScript black hole', 'terminal: rm -rf node_modules'],
    ['please', 'Magic word', 'say please', 'terminal: please sudo ufw status'], ['answer', 'Don’t panic', 'life, the universe and everything', 'terminal: 42'], ['editor-war', 'Editor wars', 'open the other famous editor', 'terminal: emacs'],
    ['hello-docker', 'Hello from Docker', 'run the first container everyone runs', 'terminal: docker run hello-world'], ['shutdown', 'Power off', 'turn the machine off', 'terminal: shutdown'], ['weather', 'Weather report', 'curl the weather site', 'terminal: curl wttr.in'],
    ['pup', 'Puppy neofetch', 'neofetch has a hidden flag', 'terminal: neofetch --pup'], ['force-push', 'Force push', 'the git command that ends friendships', 'terminal: git push --force'], ['sudo-bang', 'sudo !!', 'repeat the last command, but angrier', 'terminal: sudo !!'],
    ['konami', 'Konami code', '↑↑↓↓←→←→ B A, anywhere', 'keyboard, anywhere on the desktop: ↑ ↑ ↓ ↓ ← → ← → B A'], ['duck', 'Rubber duck', 'double-click the helper', 'double-click Kubi (bottom right)'], ['console', 'Element inspector', 'open the browser console and call os.*', 'open the browser console (F12) and run os.kubi() or os.matrix()'],
    ['tab', 'Come back!', 'switch to another tab for a bit', 'switch to another browser tab for 5+ seconds, then come back'], ['type-kubi', 'Zoomies', 'type the dog’s name on the desktop', 'click the desktop, then type: kubi'], ['type-f1', 'Drive-by', 'type the name of the sport on the desktop', 'click the desktop, then type: f1'],
    ['type-dns', 'It was DNS', 'type the usual root cause on the desktop', 'click the desktop, then type: dns'], ['night', 'Night owl', 'visit between midnight and 5 AM', 'visit between 00:00 and 05:00 your time'], ['friday', 'Read-only Friday', 'visit on deploy-freeze day', 'visit on a Friday'],
    ['idle', 'Nap time', 'leave the desktop alone for a minute', 'leave the mouse and keyboard alone for 60 seconds'], ['copy', 'Copy-paste engineer', 'copy some text from the site', 'select some text and copy it (Ctrl+C)'], ['arch', 'I use Arch btw', 'click the arch logo many times, fast', 'click ▲ arch in the top bar 5 times within 1.5 s'],
    ['spoiler', 'Spoiler alert', 'something in the Trash was not deleted', 'open easter-eggs.md in the Trash (you are here)'],
  ];
  const KEY = 'os-eggs-v1'; let found = {}; try { found = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { }
  OS.EGGS = EGGS;
  OS.egg = id => { if (found[id] || !EGGS.some(e => e[0] === id)) return; found[id] = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(found)); } catch (e) { }
    const e = EGGS.find(x => x[0] === id), n = Object.keys(found).length; OS.notify('Easter egg found', `${e[1]} · ${n}/${EGGS.length}${n === EGGS.length ? ' · ALL FOUND! 🏆' : ''}`, '🥚'); OS.log(`found easter egg: <span class="text-yellow">${esc(e[1])}</span>`); };
  OS.eggsFound = () => found;

  /* ---------- visitor IP in the journal ---------- */
  OS.visitor = { ip: null };
  const V = D.visitorIp || { enabled: true };
  if (V.enabled !== false) {
    const urls = V.lookups || ['https://ipapi.co/json/', 'https://api.ipify.org?format=json'];
    const tryUrl = i => { if (i >= urls.length) return; const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 5000);
      fetch(urls[i], { signal: ctl.signal }).then(r => r.ok ? r.json() : Promise.reject()).then(j => { clearTimeout(to); if (!j || !j.ip) return Promise.reject();
        OS.visitor = { ip: j.ip, city: j.city, country: j.country_code || j.country, org: j.org };
        const short = j.ip.length > 18 ? j.ip.slice(0, 16) + '…' : j.ip; OS.visitor.short = short;
        document.querySelectorAll('.jwho').forEach(s => s.textContent = 'visitor@' + short);
        const where = [j.city, OS.visitor.country].filter(Boolean).join(', ');
        OS.log(`sshd: accepted connection from <span class="text-yellow">${esc(j.ip)}</span>${where ? ` (${esc(where)}${j.org ? ' · ' + esc(j.org) : ''})` : ''}`);
      }).catch(() => { clearTimeout(to); tryUrl(i + 1); }); };
    tryUrl(0);
  }

  /* ---------- desktop eggs ---------- */
  const typing = e => e.target.closest && e.target.closest('input,textarea,[contenteditable]');
  let buf = '';
  addEventListener('keydown', e => { if (typing(e) || e.key.length !== 1) return; buf = (buf + e.key.toLowerCase()).slice(-12);
    if (buf.endsWith('kubi')) { zoomies(); OS.egg('type-kubi'); buf = ''; }
    else if (buf.endsWith('f1')) { OS.f1car && OS.f1car(); OS.egg('type-f1'); buf = ''; }
    else if (buf.endsWith('dns')) { OS.notify('🧯 incident bot', 'Root cause found: it was DNS. It is always DNS.', '📖'); OS.egg('type-dns'); buf = ''; } });
  const zoomies = () => { const d = OS.h(`<div class="fixed z-[130] pointer-events-none text-5xl" style="bottom:70px;left:-80px">🐕💨</div>`); document.body.appendChild(d);
    d.animate([{ left: '-80px', transform: 'translateY(0)' }, { left: '30vw', transform: 'translateY(-60px)' }, { left: '60vw', transform: 'translateY(0)' }, { left: '110vw', transform: 'translateY(-40px)' }], { duration: 1800, easing: 'ease-in-out' }).onfinish = () => d.remove();
    OS.say('ZOOMIES! 🐾🐾🐾'); };
  OS.zoomies = zoomies;
  let arch = [];
  const ab = $('archBtn'); if (ab) ab.addEventListener('click', () => { const t = Date.now(); arch = arch.filter(x => t - x < 1500).concat(t); if (arch.length >= 5) { arch = []; OS.notify('neofetch', 'I use Arch btw. (You have now been told.)', '🐧'); OS.egg('arch'); } });
  const hb = $('helperBtn'); if (hb) hb.addEventListener('dblclick', () => OS.egg('duck'));
  let away = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) away = Date.now(); else if (away && Date.now() - away > 4000) OS.egg('tab'); });
  document.addEventListener('copy', () => { const s = String(getSelection() || ''); if (s.trim().length > 3) { OS.notify('clipboard', 'Ctrl+C detected. Copying is fine, hiring the original is better. 😉', '📋'); OS.egg('copy'); } });
  let idleT; const idle = () => { clearTimeout(idleT); idleT = setTimeout(() => { if (document.hidden) return idle(); OS.say('zzz… 💤 (Kubi fell asleep. Move the mouse to wake him.)'); OS.egg('idle'); }, 60000); };
  ['pointermove', 'keydown', 'pointerdown'].forEach(ev => addEventListener(ev, idle, { passive: true })); idle();
  setTimeout(() => { const d = new Date(), h = d.getHours();
    if (h < 5) { OS.notify('pagerduty', 'It is ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) + '. Prod is fine. Go to sleep. 🌙', '🦉'); OS.egg('night'); }
    else if (d.getDay() === 5) { OS.notify('change-advisory-board', 'Read-only Friday: deploys are frozen. Browsing is still allowed. 😇', '🧊'); OS.egg('friday'); } }, 9000);
  if (window.os) { const o = window.os; Object.keys(o).forEach(k => { const f = o[k]; o[k] = (...a) => { OS.egg('console'); return f(...a); }; });
    o.kubi = () => { OS.egg('console'); zoomies(); }; o.matrix = () => { OS.egg('console'); matrix(); }; o.roll = () => { OS.egg('console'); roll(); }; o.eggs = () => `${Object.keys(found).length}/${EGGS.length} easter eggs found`; }

  /* ---------- effects ---------- */
  const matrix = () => { const cv = OS.h('<canvas class="fixed inset-0 z-[140] cursor-pointer" title="click to exit"></canvas>'); document.body.appendChild(cv);
    const g = cv.getContext('2d'), W = cv.width = innerWidth, H = cv.height = innerHeight, cols = Math.floor(W / 14), y = Array(cols).fill(0).map(() => Math.random() * -50); let run = true;
    const chars = 'アカサタナハマヤラワ0123456789KUBI$#{}<>/'; const t0 = performance.now();
    (function draw(t) { if (!run) return; g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 0, W, H); g.fillStyle = '#57d98b'; g.font = '14px JetBrains Mono, monospace';
      y.forEach((v, i) => { g.fillText(chars[Math.floor(Math.random() * chars.length)], i * 14, v * 14); y[i] = v * 14 > H && Math.random() > .975 ? 0 : v + 1; });
      if (t - t0 > 7000) return stop(); requestAnimationFrame(draw); })(t0);
    const stop = () => { run = false; cv.remove(); OS.say('Wake up, visitor… the Matrix has you. (it is just YAML all the way down)'); }; cv.onclick = stop; };
  const roll = () => document.body.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 1600, easing: 'ease-in-out' });
  const shutdown = () => { const o = OS.h(`<div class="fixed inset-0 z-[150] bg-black text-[#eaeaea] font-mono text-[13px] p-6 cursor-pointer"><pre class="whitespace-pre-wrap">[  OK  ] Stopped kubi.service (he did not want to).\n[  OK  ] Stopped f1-highlights.service.\n[  OK  ] Unmounted /home/visitor.\n[  OK  ] Reached target Power-Off.\n\nSystem halted. It is now safe to close this tab.\n\n<span class="text-[#7c7c7c]">(or click anywhere to boot again)</span></pre></div>`);
    document.body.appendChild(o); o.onclick = () => { o.remove(); OS.notify('systemd', 'Booted in 0.42s. Kubi is back on patrol.', '🐕'); }; };

  /* ---------- terminal eggs ---------- */
  const FORTUNES = ['It works on my machine. Ship the machine.', 'There are two hard things in computer science: cache invalidation, naming things, and off-by-one errors.', 'A YAML file is just a Python file that lost its confidence.', 'You will be paged at 3 AM. It will be DNS.', 'The cloud is just someone else’s computer. Be nice to it.', 'Today’s lucky port: 443.', 'Never deploy on a Friday. Never test in prod. Never say never.', '99 little bugs in the code. Take one down, patch it around. 127 little bugs in the code.', 'chmod 777 is not a permission model, it is a cry for help.', 'Your next commit message will be "fix". And then "fix again".'];
  const EXCUSES = ['solar flares hit the load balancer', 'a backhoe found our fiber', 'BGP is having a moment', 'the intern rebased main', 'someone tripped over the UPS cable', 'certificate expired at exactly 00:00 UTC', 'cosmic ray flipped a bit in prod', 'it was DNS', 'the cache was too warm', 'Kubi chewed through the patch cable'];
  const dogsay = t => { const m = t || 'Woof. Hire Sushant.', line = '─'.repeat(Math.min(m.length + 2, 60));
    return `╭${line}╮\n│ ${esc(m.slice(0, 58))} │\n╰${line}╯\n   \\\n    \\   / \\__\n       (    @\\___\n       /         O\n      /   (_____/\n     /_____/   U`; };
  OS.termRaw = [
    [/^:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:$/, (t) => { t.p(t.c('red', 'bash: fork: retry: Resource temporarily unavailable') + '\n' + t.c('green', '🐕 Kubi defused the fork bomb (ulimit -u 512). Good boy.')); OS.egg('forkbomb'); }],
    [/^sudo make me a sandwich$/i, t => { t.p('Okay. 🥪'); OS.egg('sandwich'); }],
    [/^make me a sandwich$/i, t => t.p('What? Make it yourself.')],
    [/^do a barrel roll$/i, t => { roll(); t.p('🌀 wheee'); OS.egg('barrel'); }],
    [/^sudo !!$/, t => { t.p(`${t.c('red', 'bash: !!: event not found')}\n${t.c('overlay', '…fine. sudo would not have helped anyway. 🐕')}`); OS.egg('sudo-bang'); }],
    [/^please\s+/i, (t, s) => { t.p(t.c('green', 'Since you asked nicely… ✨')); OS.egg('please'); t.run(s.replace(/^please\s+/i, '').replace(/^sudo\s+/, '')); }],
    [/^rm\s+-rf\s+(\.\/)?node_modules\/?$/, t => { t.p(`removed 184,302 files\n${t.c('green', 'freed 4.2 TB. The universe’s heaviest object is gone.')}`); OS.egg('nodemods'); }],
    [/^git push (-f|--force)/, t => { t.p(`${t.c('red', '+ a1b2c3d...e4f5a6b main -> main (forced update)')}\n${t.c('overlay', '3 colleagues have left the chat. Next time: --force-with-lease. 🙏')}`); OS.egg('force-push'); }],
    [/^curl\s+(https?:\/\/)?wttr\.in/, t => { t.p(`Weather report: Kathmandu\n\n     \\   /     Sunny\n      .-.      18 °C\n   ― (   ) ―   ↗ 6 km/h\n      \`-’      AQI: "it is fine" 😷\n     /   \\     Visibility: Himalayas, on a good day`); OS.egg('weather'); }],
    [/^docker run hello-world$/, t => { t.p(`Unable to find image 'hello-world:latest' locally\nlatest: Pulling from library/hello-world\nStatus: Downloaded newer image\n\nHello from Docker!\nThis message shows that your installation appears to be working correctly.\n\n${t.c('peach', '   🐳 + 🐕 = a very good container')}`); OS.egg('hello-docker'); }],
    [/^ping\s+(-c\s*\d+\s+)?kubi$/i, t => { t.p('PING kubi (10.0.0.42): 56 data bytes\n64 bytes from kubi: woof_seq=1 ttl=64 time=0.2 ms\n64 bytes from kubi: woof_seq=2 ttl=64 time=0.1 ms (tail wag detected)\n64 bytes from kubi: woof_seq=3 ttl=64 time=0.1 ms\n--- kubi ping statistics ---\n3 woofs transmitted, 3 received, 0% treat loss'); OS.say('WOOF! Who pinged me?'); OS.egg('ping-kubi'); }],
    [/^ping\s+(-c\s*\d+\s+)?(localhost|127\.0\.0\.1)$/, t => { t.p('PING localhost (127.0.0.1) 56(84) bytes of data.\n64 bytes from localhost: icmp_seq=1 ttl=64 time=0.03 ms\n\n🏠 There’s no place like 127.0.0.1'); OS.egg('localhost'); }],
    [/^(neofetch\s+--pup)$/, (t, s) => { OS.egg('pup'); return false; }],
  ];
  OS.termCmds = {
    cowsay: (a, t) => { t.p(dogsay(a.join(' '))); OS.egg('cowsay'); }, dogsay: (a, t) => { t.p(dogsay(a.join(' '))); OS.egg('cowsay'); },
    fortune: (a, t) => { t.p('🔮 ' + FORTUNES[Math.floor(Math.random() * FORTUNES.length)]); OS.egg('fortune'); },
    cmatrix: (a, t) => { t.p(t.c('green', 'Wake up, visitor…')); setTimeout(matrix, 300); OS.egg('matrix'); },
    lightsout: (a, t) => { OS.egg('lights'); let k = 0; t.p(t.c('overlay', 'formation lap complete…')); const iv = setInterval(() => { k++; t.p(t.c('red', '● '.repeat(k)) + t.c('surface', '● '.repeat(5 - k))); t.scroll();
      if (k === 5) { clearInterval(iv); setTimeout(() => { t.p(t.c('green', '🏁 IT’S LIGHTS OUT AND AWAY WE GO!')); t.scroll(); OS.f1car && OS.f1car(); }, 700 + Math.random() * 1500); } }, 800); },
    hack: (a, t) => { OS.egg('hack'); const L = ['bypassing firewall… (ufw status: politely asked)', 'decrypting mainframe… 23%', 'decrypting mainframe… 87%', 'injecting SQL into the coffee machine…', 'downloading more RAM…', t.c('green', 'ACCESS GRANTED ✓') + ' to: Kubi’s treat jar 🦴']; L.forEach((x, i) => setTimeout(() => { t.p(x); t.scroll(); }, 450 * (i + 1))); },
    yes: (a, t) => { t.p(Array(150).fill(esc(a.join(' ') || 'y')).join('\n') + '\n' + t.c('overlay', '^C (Kubi stepped on the keyboard)')); OS.egg('yes'); },
    excuse: (a, t) => { t.p('🛎️ Today’s outage was caused by: ' + t.c('yellow', EXCUSES[Math.floor(Math.random() * EXCUSES.length)])); OS.egg('excuse'); },
    bofh: (a, t) => OS.termCmds.excuse(a, t),
    make: (a, t) => { if (/coffee|tea/.test(a.join(' '))) { t.p(t.c('red', 'HTTP/1.1 418 I\'m a teapot') + '\nThe server refuses to brew coffee because it is, permanently, a teapot. (RFC 2324)'); OS.egg('coffee'); } else t.p(`make: *** No rule to make target '${esc(a.join(' '))}'.  Stop.`); },
    '42': (a, t) => { t.p('Don’t panic. 🐬 The answer is 42. The question is still being computed (ETA: 7.5 million years).'); OS.egg('answer'); }, answer: (a, t) => OS.termCmds['42'](a, t),
    emacs: (a, t) => { t.p('emacs: this is a vim household. 🙅  (just kidding, M-x butterfly is beautiful)'); OS.egg('editor-war'); },
    nano: (a, t) => t.p('GNU nano: respect. Ctrl+X to exit, no tutorial needed. 🫡'),
    shutdown: (a, t) => { t.p('Broadcast message from guest@' + D.profile.handle + '.dev: The system is going down for poweroff NOW!'); setTimeout(shutdown, 700); OS.egg('shutdown'); },
    poweroff: (a, t) => OS.termCmds.shutdown(a, t), halt: (a, t) => OS.termCmds.shutdown(a, t),
    reboot: (a, t) => { t.p('Rebooting… see you in 0.42 s'); setTimeout(() => location.reload(), 900); },
    hostname: (a, t) => t.p(D.profile.handle + '.dev'),
    hello: (a, t) => t.p('👋 Hi! I’m the terminal. Try ' + t.link('learn') + ', ' + t.link('fortune') + ' or ' + t.link('eggs') + '.'), hi: (a, t) => OS.termCmds.hello(a, t),
    eggs: (a, t) => { const n = Object.keys(found).length;
      t.p(`${t.c('yellow', `🥚 ${n}/${EGGS.length} easter eggs found`)}${n === EGGS.length ? t.c('green', ' · 🏆 completionist!') : ''}\n${t.c('overlay', 'Found ones show their name; the rest show a hint. They are hiding in this terminal and all over the desktop.')}\n\n${EGGS.map(([id, nm, hint]) => found[id] ? `  ${t.c('green', '✓')} ${esc(nm)}` : `  ${t.c('overlay', '? ' + esc(hint))}`).join('\n')}`); },
  };
  OS.eggCheck = s => { const map = [[/^sudo rm -rf \/?\*?$/, 'sudo-rmrf'], [/^:(q!?|wq!?|x)$/, 'vim'], [/^sl$/, 'sl'], [/^ssh prod/, 'ssh-prod'], [/^git blame/, 'blame'], [/^terraform destroy/, 'destroy'], [/^box box$/, 'boxbox'], [/^cat (~\/|\/home\/\w+\/)?\.kubi_treats$/, 'treats'], [/^(sudo )?cat \/etc\/shadow$/, 'shadow'], [/^cat (~\/)?\.secrets$/, 'secrets']];
    map.forEach(([r, id]) => { if (r.test(s)) setTimeout(() => OS.egg(id), 300); }); };
  const KON = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']; let kk = 0;
  addEventListener('keydown', e => { kk = e.key === KON[kk] ? kk + 1 : (e.key === KON[0] ? 1 : 0); if (kk === KON.length) { kk = 0; OS.egg('konami'); } });
})();
