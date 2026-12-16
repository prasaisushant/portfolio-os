# sushant@arch — Portfolio OS

A portfolio that boots like a Linux desktop. Static files only: no build step, no framework.
Open `index.html` in a browser, or deploy the folder to GitHub Pages / Vercel / Netlify as is.

```
index.html        shell markup + styles (top bar, desk, dock, lock screen, boot) + Content Security Policy
css/tailwind.css  prebuilt Tailwind stylesheet (generated, committed). Source: css/tailwind.src.css + tailwind.config.js
data.js           ALL CONTENT. This is the only file you edit to update the portfolio
os.js             core: window manager, top bar, launcher, notifications, Kubi, chaos, easter eggs
apps/*.js         one file per app; each registers itself with OS.app({...})
                  (f1-3d.js = 3D renderer for the race; rack.js = 3D Server Room;
                   quiz.js = On-Call Quiz; photos.js = project photo viewer)
apps/learn-data.js  Server Room teaching content: OSI layers, gear, cables, racks, packet journey
apps/rootcause/   Root Cause quiz data: catalog.js + tier-t1..t5.js (1,000 incidents) + notes-t1..t5.js (study notes)
images/           project screenshots (see images/README.txt)
favicon.svg       tab icon (Kubi); apple-touch-icon.png for phones
preview.html      single-file copy for viewers that open one file (not needed online)
```

## Updating content (data.js)

Everything renders from `window.PORTFOLIO` in `data.js`. Add an item to a list and it appears
in every app that uses it (Files, Terminal, Resume, Server Room, Stack Smash, launcher, top bar).

**New job** → add to the top of `experience` (newest first). `end: null` means "Present".
```js
{ company: 'Acme Cloud', role: 'Senior DevOps Engineer', start: '2027-01', end: null, location: 'Remote',
  points: ['Did a big thing.', 'Did another thing.'], stack: ['Kubernetes', 'Terraform'] },
```
The top-bar "career uptime", the terminal `experience` git log, the resume and Files → Experience all update.

**New project** → add to `projects`. It gets a folder in Files, a row in
`projects` / `kubectl get pods`, a resume entry and a launcher result.
```js
{ id: 'my-tool', name: 'My Tool', kind: 'svc', icon: '🧰', color: '#6cb6ff', status: 'LIVE', year: 2027, role: 'Author',
  summary: 'One line.', description: 'A paragraph.', highlights: ['Impact 1', 'Impact 2'],
  stack: ['Go', 'Docker'], arch: [['Client', '🖥️'], ['API', '⚡'], ['DB', '🗄️']],
  links: { live: 'https://…', repo: 'https://github.com/…' } },   // links are optional
```

**New skill** → add to `skills`. It becomes a 3D sphere in Stack Smash.
```js
{ name: 'Pulumi', cat: 'CI/CD', slug: 'pulumi', color: '#8a3391', does: 'plan' },
```
- `slug`: the logo name on https://simpleicons.org (lowercase). Leave `''` if there is none.
- `logo`: optional image URL, used instead of `slug` (handy for brands Simple Icons removed, e.g. AWS).
- No logo at all → the name is drawn on the sphere.
- `does`: the click/hover behaviour. Pick any key from `BEHAVIOURS` in `apps/stacksmash.js`
  (explode, pipeline, idempotent, plan, sync, rewind, autoscale, float, dive, oracle, snapshot, replicate,
  containerize, vortex, scrape, trails, logs, scan, shield, firewall, slither, dash, nan, goroutines,
  shockwave, penguin, update, balance, ping). Leave it empty and one is chosen from the category.
- A new `cat` value simply creates a new category everywhere.

**New certification** → add to `certs` with its `verify` link.
**New website** → add to `websites`. It shows in the Browser app, the launcher and `websites` in the terminal.
**New terminal command (text only)** → add to `commands`: `'ping': 'pong 🏓'`.
**New pit-wall radio message** → add a string to `radio`.

**Project photos** → put files in `images/<project-id>/` and list them on the project:
```js
images: [{ src: 'images/2klips/dashboard.png', caption: 'Admin dashboard' }, { src: 'images/2klips/mobile.png' }],
```
They appear in the Photos app (album per project, lightbox, slideshow), in Files → case study → photos, and from
the Server Room panel. A project with no images shows a generated poster until you add some.

## Root Cause quiz (apps/rootcause/)

The Quiz app is the Root Cause game from the DevOpsHub 403 page: 5 tiers x 20 levels x 10 incidents, study notes
per tier and topic, XP, 7/10 to clear a level, placement tests with skip codes, per-topic skills. Progress is kept
in the visitor's browser (`localStorage['oa-rootcause-v1']`, same format as the original). Questions for a tier
load only when that tier is played (tier-tN.js), notes when opened (notes-tN.js). To add a level: add it to a
tier in `catalog.js` and its `{ id, questions: [...] }` to that tier's file (same shape as the others).

## Easter eggs + visitor IP (apps/eggs.js)

- 45 easter eggs across the terminal and desktop. `EGGS` in apps/eggs.js lists them `[id, name, hint]`; call `OS.egg(id)` to award one.
  The full list with exact triggers is the file `easter-eggs.md` in the Trash (Files → Trash); it is built from `EGGS`, whose 4th field is the trigger.
  Visitors track progress with the terminal command `eggs` (or `os.eggs()` in the console). Progress is saved in the browser.
- Add terminal eggs with `OS.termCmds` (new commands) or `OS.termRaw` (regex on the whole line).
- The journal widget shows `visitor@<their IP>` plus a first line with city / ISP. The lookup (ipapi.co, falling back to ipify)
  runs in the visitor's own browser and is only shown to them. Switch it off in data.js → `visitorIp.enabled = false`.

## Linux lessons in the Terminal (apps/linux-data.js)

`window.LINUX` turns the terminal into a Linux classroom. Edit it like data.js:
- `fs` = real Linux folders (`/`, `/etc`, `/var/log`, `/opt` …). `cd` into one prints its lesson; `ls` lists `ls`; `key` entries become clickable.
- `files` = files you can `cat` (`/etc/passwd`, `/etc/fstab`, `/var/log/auth.log` …): `c` = sample content, `d` = the explanation.
- `cmds` = teaching commands (ufw, iptables, nft, systemctl, journalctl, ps, chmod, ip, ss, dig, curl, apt …). `sim` maps what the
  user typed after the command to `{ o: output, tip }` (`''` = no args, `*` = anything else). `man <cmd>` shows `t`, `d`, `use`, `ex`.
- `~/linux-guide.md` in the terminal is generated from this file, so it always lists every command, folder and file.
- `modules` = the `learn` course; every step is a clickable command and progress is saved in the browser.

## Teaching content (apps/learn-data.js)

`window.LEARN` feeds the Server Room learning layer. Edit it like data.js.
- `racks` = the generic server racks in the middle of the Server Room (add one and it appears); `anatomy` = what is inside a server;
- `osi` = the 7 layers (protocols, PDU, which devices work there), `devices` = info cards for the gear in the room,
  `cables` = cable types and colours, `journey` = the steps of the 📦 Packet journey (`at` = device id).
- The journey runs laptop → home Wi-Fi → ISP → DNS → backbone → CDN edge → data centre (router, firewall, load balancer,
  web/edge, app, database + Redis, storage) and back; steps with `dir:'back'` are the response. Device ids include the
  internet zone: `user`, `homerouter`, `isp`, `dns`, `cdn`, `backbone`, plus `rack:<id>` for the racks.
- `hops` = the 🧬 Hop by hop view: the same request as real headers at each device (`reads` = highest OSI layer the device opens,
  `set` = header fields it rewrites: l1, l2t, l2s, l2d, l3s, l3d, ttl, l4, l6, l7). The last step is a generated cheat sheet.
- `failures` = the 🔥 Break it scenarios (`at` = devices that go red, `timeline`, `design`, `rto`, `rpo`, `line` = interview takeaway).
  Add one and it shows in the menu.

## Adding an app

Create `apps/myapp.js` and add `<script src="apps/myapp.js"></script>` to `index.html` (before `OS.start()`).
```js
OS.app({ id: 'myapp', title: 'My App', icon: '🧪', label: 'My App', sub: 'tagline', color: '#a6e3a1',
  order: 65, w: 600, h: 400,           // order = position on desktop + dock
  desktop: true, dock: true,           // where it appears (phone grid follows desktop)
  render(body, win, args) { body.innerHTML = '<div class="p-4">Hello</div>'; } });
```
It is automatically added to the desktop, dock, phone home screen, launcher (Alt+Space) and `go myapp` in the terminal.

## Adding a game

Push an entry to `GAMES` in `apps/arcade.js`: `{ id, name, icon, color, desc, start(el, api) { …; return stop; } }`.
`api.overlay(html)` shows an end screen, `api.menu()` goes back to the game list.

The F1 race has its own physics and renderer: four real-layout circuits built from OpenStreetMap circuit geometry — Kathmandu/Baku-style home street GP, Everest/Monza-style speed temple, Monsoon/Shanghai-style night GP, and Ridgeway/Sepang-style endurance loop (5.4–5.8 km each, 1–3 laps) — with start lights, DRS zones, ERS deployment (Shift) and seven cameras (`C` cycles chase, far chase, T-cam, cockpit, TV, helicopter and a showroom orbit).

The car model is grip-circle based: lateral grip rises with downforce, throttle past the traction limit breaks the rear loose (RWD especially), the velocity heading lags the car heading so you can see and feel slip angle, ABS stops lock-ups, and braking, tyre temperature/wear (soft/medium/hard), fuel load and bodywork damage all feed back into lap time. Barriers are solid; `R` drops you back on the track but invalidates the lap.

The setup screen saves RWD/AWD, TCS, ABS, racing line, tyre compound and race length in `localStorage` (`f1setup`). The HUD shows km/h, gear, a rev strip, S1/S2/S3 with best-sector deltas, last/best/optimal/predicted lap, tyre wear and temperature, fuel, damage and ERS, plus `LAST`/`BEST` race and lap records per track (`f1race2_*`, `f1lap2_*`).

The 3D scene in `apps/f1-3d.js` draws each circuit with its own sky/grass/asphalt theme, grandstands, pit complex, sponsor boards and cars built from lofted superellipse bodywork (smooth nose, sidepods with undercut, engine cover, airbox, shark fin, halo, multi-element front/rear wings with DRS flap, wishbones), rounded-shoulder lathe tyres with compound rings, ten-spoke rim faces, team livery decals, clearcoat paint, wheel blur, brake glow and PMREM environment reflections, plus sun shadows that follow the player, clouds/stars, skid marks and particles. If three.js or WebGL is unavailable the same race falls back to the 2D view in `apps/arcade.js`.

## Visitor files and wallpapers (apps/userfs.js, apps/editor.js, apps/wallpapers.js)

- Visitors get their own space under `~` (Desktop, Documents, Downloads, Pictures, plus any folder they make). It is stored in their browser with IndexedDB, so it survives closing the tab and can hold large uploads. Nothing is sent to a server.
- Files → "My files" has New folder, New file, Upload (works with a phone's photo picker too) and drag-and-drop. Each item has a ⋯ menu: open, rename, download, set as wallpaper, delete.
- Text files open in the Text Editor (`apps/editor.js`), Ctrl+S saves. Pictures, audio and video get a preview.
- The desktop right-click menu creates folders and files in `~/Desktop`, and they show up as desktop icons. Dropping files on the desktop saves them there.
- The Terminal sees the same files: `ls`, `cd`, `cat`, `mkdir -p`, `touch`, `rm -r`, `rmdir`, `mv`, `cp -r`, `nano <file>`, `echo text > file` (or `>>`), `upload [folder]`, `open <file>`.
- Portfolio content stays read-only: `OS.fs.BUILTIN` lists the names in `~` that visitors can't create, change or delete. System paths like `/etc` are read-only too.
- `apps/wallpapers.js` draws the extra wallpapers as SVG in the browser (no image files). Add one by writing a generator and an entry in `NEW`. Visitors can upload their own picture in the Wallpapers app; it is saved to `~/Pictures/Wallpapers`.

## Notes

- `preview.html` is a single-file copy of everything (for viewers that open one file only). Regenerate it after edits with `python3 build-preview.py . preview.html`. Deploy the normal files; you don't need preview.html online.

- 3D (race + Server Room) uses three.js, loaded on demand from jsDelivr. Without WebGL the race drops to the 2D view and the Server Room shows a list.
- Tailwind is prebuilt into `css/tailwind.css` (the Play CDN compiles CSS in the visitor's browser and is not meant for production).
  The site still needs no build to run or deploy, but **after adding Tailwind classes that aren't used anywhere yet, rebuild the stylesheet**:
  `npm install` once, then `npm run build:css`, and commit `css/tailwind.css`. Colours (a neutral GNOME/KDE-style dark palette with Breeze
  blue accent) and fonts live in `tailwind.config.js`. Classes built at runtime from a colour name (`bg-${c}`, `text-${col}`, `bg-${c}/15`)
  are kept by the `safelist` there; add new runtime patterns to it.

## Content Security Policy

`index.html` has a CSP `<meta>` tag (GitHub Pages can't send headers) that only lets the page load scripts from this site and jsDelivr
(three.js), and only connect, frame or load images from the hosts it lists. Keep it in sync when you change `data.js`:

- **New website** in another domain → add its origin to `frame-src`. If you forget, the Browser app falls back to its "Open site" card.
- **Skill `logo`** from a new host → add the host to `img-src`.
- **`visitorIp.lookups`** pointing elsewhere → add the host to `connect-src`.
- **Editing the inline `OS.start()` script** at the bottom of `index.html` changes its hash: update the `'sha256-…'` value in `script-src`
  (Chrome's console prints the new hash when it blocks the script), or the desktop won't boot.

`build-preview.py` strips the CSP and inlines `css/tailwind.css`, so `preview.html` keeps working as one file.
- High scores and the chosen wallpaper are stored in the visitor's localStorage; visitor files live in IndexedDB.
- Phone (≤ 767px) gets a lock screen, app grid, full-screen apps and touch controls automatically.
- Some sites refuse to load inside the Browser app (X-Frame-Options); the "open ↗" button covers that.
