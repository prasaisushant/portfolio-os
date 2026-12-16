/* apps/userfs.js — the visitor's own files.
   Folders, text files and uploads live in this browser (IndexedDB), so they survive closing the
   tab. Everything sits under ~ next to the portfolio content, which stays read-only.
   A copy of every node is kept in memory so the terminal can read it synchronously.

   OS.fs API (paths look like "~/Documents/notes.txt"):
     ready                        promise, resolves once saved files are loaded
     get(p) list(dir) isDir(p)    reads (sync)
     mkdir write remove move copy writes (async, throw errors with .code like EEXIST)
     importFiles(dir, files)      store File objects from an <input type=file> or a drop
     open(p) url(p) readText(p)   helpers used by Files, the editor, the desktop and the terminal
     on(fn)                       called after any change                                   */
(() => {
const DB_NAME = 'portfolio-userfs', STORE = 'nodes', SEED_KEY = 'userfs-seeded-v1';
// names the portfolio already uses in ~ (see apps/terminal.js); visitors can't create or delete these
const BUILTIN = ['projects', 'experience', 'certifications', 'websites', 'skills', 'linux-guide.md', 'resume.md', 'contact.txt', '.secrets', '.kubi_treats'];
const DEFAULT_DIRS = ['Desktop', 'Documents', 'Downloads', 'Pictures'];
const TEXT_EXT = /\.(txt|md|markdown|json|js|mjs|ts|css|scss|html?|xml|svg|csv|tsv|log|ya?ml|toml|ini|conf|cfg|env|sh|bash|zsh|py|rb|go|rs|java|c|h|cpp|hpp|sql|tf|hcl|dockerfile|gitignore)$/i;
const TEXT_INLINE_MAX = 2 * 1024 * 1024; // text files up to 2 MB are kept as plain strings
const FILE_MAX = 300 * 1024 * 1024;

const nodes = new Map(); // path -> { path, type: 'dir'|'file', mime, size, mtime, data }
const listeners = new Set(), urls = new Map();
let db = null;

const err = (code, msg) => Object.assign(new Error(msg), { code });
const norm = p => {
  p = String(p || '~').trim().replace(/\/+/g, '/');
  if (p !== '~' && !p.startsWith('~/')) p = '~/' + p.replace(/^\/+/, '');
  const out = [];
  p.slice(1).split('/').forEach(s => { if (!s || s === '.') return; if (s === '..') out.pop(); else out.push(s); });
  return ['~', ...out].join('/');
};
const parent = p => { p = norm(p); return p === '~' ? '~' : p.slice(0, p.lastIndexOf('/')) || '~'; };
const base = p => { p = norm(p); return p === '~' ? '~' : p.slice(p.lastIndexOf('/') + 1); };
const join = (d, n) => norm(norm(d) + '/' + n);
const validName = n => typeof n === 'string' && n.length > 0 && n.length <= 120 && n !== '.' && n !== '..' && !/[\/\x00-\x1f]/.test(n);
const topName = p => norm(p).split('/')[1];
const isBuiltin = p => { const t = topName(p); return t != null && BUILTIN.includes(t); };
const canWrite = p => { p = norm(p); return p !== '~' && !isBuiltin(p); };
const isText = n => !!n && n.type === 'file' && (typeof n.data === 'string' || /^text\/|json|javascript|xml|yaml|x-sh/.test(n.mime || '') || TEXT_EXT.test(n.path));
const isImage = n => !!n && n.type === 'file' && /^image\//.test(n.mime || '');
const mimeFor = name => {
  const e = (name.split('.').pop() || '').toLowerCase();
  return ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', avif: 'image/avif', bmp: 'image/bmp',
    pdf: 'application/pdf', json: 'application/json', md: 'text/markdown', html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript', csv: 'text/csv', mp3: 'audio/mpeg', mp4: 'video/mp4', zip: 'application/zip' })[e]
    || (TEXT_EXT.test(name) ? 'text/plain' : 'application/octet-stream');
};
const icon = n => !n ? '❔' : n.type === 'dir' ? ({ Desktop: '🖥️', Documents: '📂', Downloads: '📥', Pictures: '🖼️', Wallpapers: '🎨' }[base(n.path)] || '📁')
  : isImage(n) ? '🖼️' : /pdf/.test(n.mime) ? '📕' : /^audio\//.test(n.mime) ? '🎵' : /^video\//.test(n.mime) ? '🎬' : /zip|tar|gzip/.test(n.mime) ? '🗜️' : isText(n) ? '📝' : '📄';
const fmtSize = b => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(b < 10240 ? 1 : 0) + ' KB' : (b / 1048576).toFixed(1) + ' MB';

/* ---------- IndexedDB (falls back to memory only, e.g. some private windows) ---------- */
const openDB = () => new Promise((res, rej) => {
  if (!window.indexedDB) return rej(new Error('no indexedDB'));
  const r = indexedDB.open(DB_NAME, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'path' });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
});
const tx = (mode, fn) => !db ? Promise.resolve() : new Promise((res, rej) => {
  const t = db.transaction(STORE, mode), s = t.objectStore(STORE); fn(s);
  t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('aborted'));
});
const putAll = list => tx('readwrite', s => list.forEach(n => s.put(n)));
const delAll = paths => tx('readwrite', s => paths.forEach(p => s.delete(p)));
const loadAll = () => !db ? Promise.resolve([]) : new Promise((res, rej) => { const r = db.transaction(STORE).objectStore(STORE).getAll(); r.onsuccess = () => res(r.result || []); r.onerror = () => rej(r.error); });

const bc = 'BroadcastChannel' in window ? new BroadcastChannel('portfolio-userfs') : null;
const emit = (remote) => { listeners.forEach(f => { try { f(); } catch (e) { console.error(e); } }); if (!remote && bc) bc.postMessage('changed'); };
const dropUrl = p => { if (urls.has(p)) { URL.revokeObjectURL(urls.get(p)); urls.delete(p); } };
const persistFail = e => {
  const quota = e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''));
  OS.notify && OS.notify('Storage', quota ? 'Your browser is out of storage space for this site. Delete a few big files and try again.' : 'Could not save to browser storage. Changes will be lost when you close the tab.', '💾');
  throw err(quota ? 'EQUOTA' : 'EIO', quota ? 'No space left on device' : 'Input/output error');
};
let askedPersist = false;
const askPersist = () => { if (askedPersist) return; askedPersist = true; try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { } };

const reload = async () => {
  const all = await loadAll(); nodes.clear(); [...urls.keys()].forEach(dropUrl);
  all.forEach(n => { if (n && n.path) nodes.set(n.path, n); });
};

/* ---------- reads ---------- */
const get = p => { p = norm(p); return p === '~' ? { path: '~', type: 'dir', mtime: 0, size: 0 } : nodes.get(p) || null; };
const isDir = p => { const n = get(p); return !!n && n.type === 'dir'; };
const list = d => { d = norm(d); const pre = d === '~' ? '~/' : d + '/';
  return [...nodes.values()].filter(n => n.path.startsWith(pre) && !n.path.slice(pre.length).includes('/'))
    .sort((a, b) => (a.type === b.type ? 0 : a.type === 'dir' ? -1 : 1) || a.path.localeCompare(b.path, undefined, { numeric: true, sensitivity: 'base' })); };
const descendants = p => { const pre = p + '/'; return [...nodes.values()].filter(n => n.path.startsWith(pre)); };
const readText = async p => { const n = get(p); if (!n) throw err('ENOENT', 'No such file or directory'); if (n.type === 'dir') throw err('EISDIR', 'Is a directory');
  return typeof n.data === 'string' ? n.data : n.data && n.data.text ? n.data.text() : ''; };
const blobOf = n => typeof n.data === 'string' ? new Blob([n.data], { type: n.mime || 'text/plain' }) : n.data;
const url = p => { p = norm(p); const n = nodes.get(p); if (!n || n.type !== 'file') return null; if (!urls.has(p)) urls.set(p, URL.createObjectURL(blobOf(n))); return urls.get(p); };
const taken = (d, n) => !!get(join(d, n)) || (norm(d) === '~' && BUILTIN.includes(n));
const uniqueName = (d, name) => { if (!taken(d, name)) return name;
  const m = name.match(/^(.*?)(\.[^.]*)?$/), stem = m[1] ? m[1] : name, ext = m[1] ? m[2] || '' : ''; let i = 1;
  while (taken(d, `${stem} (${i})${ext}`)) i++; return `${stem} (${i})${ext}`; };
const usage = () => { let bytes = 0, files = 0, dirs = 0; nodes.forEach(n => { if (n.type === 'dir') dirs++; else { files++; bytes += n.size || 0; } }); return { bytes, files, dirs }; };

/* ---------- writes ---------- */
const checkTarget = (p, verb) => {
  p = norm(p); const name = base(p);
  if (p === '~') throw err('EEXIST', 'File exists');
  if (isBuiltin(p)) throw err('EACCES', `Permission denied (part of the portfolio, read-only)`);
  if (!validName(name)) throw err('EINVAL', 'Invalid file name');
  const d = parent(p), pd = get(d);
  if (!pd) throw err('ENOENT', 'No such file or directory');
  if (pd.type !== 'dir') throw err('ENOTDIR', 'Not a directory');
  return p;
};
const mkdir = async (p, opt = {}) => {
  p = norm(p);
  if (opt.parents) { const parts = p.split('/'); const made = [];
    for (let i = 2; i <= parts.length; i++) { const q = parts.slice(0, i).join('/'), n = get(q);
      if (n) { if (n.type !== 'dir') throw err('ENOTDIR', 'Not a directory'); continue; }
      checkTarget(q); const nd = { path: q, type: 'dir', mtime: Date.now(), size: 0 }; nodes.set(q, nd); made.push(nd); }
    if (made.length) { emit(); askPersist(); await putAll(made).catch(persistFail); } return p; }
  checkTarget(p); if (get(p)) throw err('EEXIST', 'File exists');
  const n = { path: p, type: 'dir', mtime: Date.now(), size: 0 }; nodes.set(p, n); emit(); askPersist();
  await putAll([n]).catch(persistFail); return p;
};
const write = async (p, data, opt = {}) => {
  p = checkTarget(p); const old = get(p);
  if (old && old.type === 'dir') throw err('EISDIR', 'Is a directory');
  if (old && opt.exclusive) throw err('EEXIST', 'File exists');
  const size = typeof data === 'string' ? new Blob([data]).size : data.size || 0;
  if (size > FILE_MAX) throw err('EFBIG', 'File too large');
  const n = { path: p, type: 'file', mime: opt.mime || (old && old.mime) || mimeFor(base(p)), size, mtime: Date.now(), data };
  nodes.set(p, n); dropUrl(p); emit(); askPersist();
  await putAll([n]).catch(e => { if (old) nodes.set(p, old); else nodes.delete(p); emit(); persistFail(e); }); return p;
};
const touch = async p => { const n = get(p); if (n) { if (n.type === 'file') { n.mtime = Date.now(); emit(); await putAll([n]).catch(persistFail); } return p; } return write(p, ''); };
const remove = async (p, opt = {}) => {
  p = norm(p); const n = get(p);
  if (p === '~') throw err('EACCES', 'Refusing to remove home');
  if (isBuiltin(p)) throw err('EACCES', 'Permission denied (part of the portfolio, read-only)');
  if (!n) throw err('ENOENT', 'No such file or directory');
  const kids = n.type === 'dir' ? descendants(p) : [];
  if (n.type === 'dir' && kids.length && opt.recursive === false) throw err('ENOTEMPTY', 'Directory not empty');
  const gone = [n, ...kids].map(x => x.path); gone.forEach(q => { nodes.delete(q); dropUrl(q); }); emit();
  await delAll(gone).catch(persistFail); return gone.length;
};
const move = async (from, to) => {
  from = norm(from); const n = get(from); if (!n) throw err('ENOENT', 'No such file or directory');
  if (isBuiltin(from)) throw err('EACCES', 'Permission denied (part of the portfolio, read-only)');
  if (isDir(to)) to = join(to, base(from)); to = norm(to);
  if (to === from) return to;
  if (to.startsWith(from + '/')) throw err('EINVAL', 'Cannot move a folder into itself');
  checkTarget(to); const ex = get(to);
  if (ex && (ex.type === 'dir' || n.type === 'dir')) throw err('EEXIST', 'File exists');
  const moved = [n, ...(n.type === 'dir' ? descendants(from) : [])].map(x => ({ ...x, path: to + x.path.slice(from.length) }));
  const gone = [from, ...(n.type === 'dir' ? descendants(from).map(x => x.path) : [])];
  gone.forEach(q => { nodes.delete(q); dropUrl(q); }); moved.forEach(x => nodes.set(x.path, x)); emit();
  await delAll(gone.filter(q => !moved.some(m => m.path === q))).then(() => putAll(moved)).catch(persistFail); return to;
};
const copy = async (from, to) => {
  from = norm(from); const n = get(from); if (!n) throw err('ENOENT', 'No such file or directory');
  if (isDir(to)) to = join(to, base(from)); to = norm(to);
  if (to === from || to.startsWith(from + '/')) throw err('EINVAL', 'Cannot copy a folder into itself');
  checkTarget(to); if (get(to) && (get(to).type === 'dir' || n.type === 'dir')) throw err('EEXIST', 'File exists');
  const now = Date.now(), made = [n, ...(n.type === 'dir' ? descendants(from) : [])].map(x => ({ ...x, path: to + x.path.slice(from.length), mtime: now }));
  made.forEach(x => { dropUrl(x.path); nodes.set(x.path, x); }); emit(); askPersist();
  await putAll(made).catch(persistFail); return to;
};
const importFiles = async (dir, files) => {
  dir = norm(dir); if (!isDir(dir)) throw err('ENOTDIR', 'Not a directory');
  if (!canWrite(join(dir, 'x'))) throw err('EACCES', 'Permission denied');
  const done = [];
  for (const f of [...files]) {
    if (f.size > FILE_MAX) { OS.notify && OS.notify('Upload', `${OS.esc(f.name)} is over ${fmtSize(FILE_MAX)}, skipped.`, '⚠️'); continue; }
    const name = uniqueName(dir, (f.name || 'file').replace(/[\/\x00-\x1f]/g, '_').slice(0, 120));
    const mime = f.type || mimeFor(name), texty = /^text\/|json|xml|yaml/.test(mime) || TEXT_EXT.test(name);
    const data = texty && f.size <= TEXT_INLINE_MAX ? await f.text() : f.slice(0, f.size, mime);
    try { await write(join(dir, name), data, { mime }); done.push(join(dir, name)); } catch (e) { if (e.code === 'EQUOTA') break; }
  }
  return done;
};
const open = p => { const n = get(p); if (!n) return false;
  if (n.type === 'dir' || !isText(n)) OS.open('files', { path: n.path });
  else OS.open('editor', { path: n.path });
  return true; };
const download = p => { const n = get(p); if (!n || n.type !== 'file') return; const a = document.createElement('a'); a.href = url(p); a.download = base(p); document.body.appendChild(a); a.click(); a.remove(); };

OS.fs = { BUILTIN, DEFAULT_DIRS, norm, parent, base, join, validName, canWrite, isBuiltin, isText, isImage, mimeFor, icon, fmtSize,
  get, isDir, list, readText, url, uniqueName, usage, mkdir, write, touch, remove, move, copy, importFiles, open, download,
  on: f => { listeners.add(f); return () => listeners.delete(f); }, persistent: false };

OS.fs.ready = (async () => {
  try { db = await openDB(); await reload(); OS.fs.persistent = true; }
  catch (e) { db = null; console.warn('userfs: browser storage unavailable, keeping files in memory only', e); }
  let seeded = false; try { seeded = localStorage.getItem(SEED_KEY) === '1'; } catch (e) { }
  if (!seeded || !nodes.size) {
    const now = Date.now(), made = DEFAULT_DIRS.filter(d => !nodes.has('~/' + d)).map(d => ({ path: '~/' + d, type: 'dir', mtime: now, size: 0 }));
    if (!seeded) made.push({ path: '~/Documents/README.txt', type: 'file', mime: 'text/plain', mtime: now, size: 0,
      data: 'Hi! This folder is yours.\n\nAnything you create or upload here (folders, notes, photos) is saved in your own browser,\nnot on a server, and it will still be here next time you open the site.\n\n- Files: use New folder, New file and Upload in the toolbar, or drop files onto the window.\n- Terminal: ls, cd, cat, mkdir, touch, rm, mv, cp, nano <file>, echo "text" > file.txt\n- Wallpapers: upload your own picture in the Wallpapers app.\n\nClearing your browser data for this site will delete these files.\n' });
    made.forEach(n => { if (n.type === 'file') n.size = n.data.length; nodes.set(n.path, n); });
    await putAll(made).catch(() => { });
    try { localStorage.setItem(SEED_KEY, '1'); } catch (e) { }
  }
  if (bc) bc.onmessage = () => reload().then(() => emit(true)).catch(() => { });
  emit(true);
})();

/* ---------- small dialogs shared by Files, the editor and the desktop ---------- */
const dialog = ({ title, body = '', input, value = '', okLabel = 'OK', danger }) => new Promise(resolve => {
  const ov = OS.h(`<div class="fixed inset-0 z-[120] bg-crust/60 grid place-items-center p-4"><form class="glass pop rounded-2xl w-[min(380px,100%)] p-4 shadow-2xl text-[13px]">
    <div class="font-semibold text-[14px]">${title}</div>${body ? `<div class="mt-1 text-sub">${body}</div>` : ''}
    ${input ? `<input class="mt-3 w-full rounded-lg bg-crust/70 border border-surface px-3 py-2 outline-none focus:border-mauve font-mono text-[13px]" autocomplete="off" autocapitalize="off" spellcheck="false"/>` : ''}
    <div class="mt-4 flex justify-end gap-2"><button type="button" data-x class="chip !px-4 !py-1.5">Cancel</button><button class="chip !px-4 !py-1.5 font-bold ${danger ? '!bg-red' : '!bg-mauve'} !text-crust">${okLabel}</button></div></form></div>`);
  document.body.appendChild(ov);
  const inp = ov.querySelector('input'), done = v => { ov.remove(); removeEventListener('keydown', esc, true); resolve(v); };
  const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); done(input ? null : false); } };
  addEventListener('keydown', esc, true);
  ov.querySelector('[data-x]').onclick = () => done(input ? null : false);
  ov.onclick = e => { if (e.target === ov) done(input ? null : false); };
  ov.querySelector('form').onsubmit = e => { e.preventDefault(); done(input ? inp.value.trim() : true); };
  if (inp) { inp.value = value; inp.focus(); const dot = value.lastIndexOf('.'); inp.setSelectionRange(0, dot > 0 ? dot : value.length); }
  else ov.querySelector('form button:not([data-x])').focus();
});
OS.ask = (title, value, okLabel) => dialog({ title, input: true, value, okLabel });
OS.confirmBox = (title, body, okLabel = 'Delete', danger = true) => dialog({ title, body, okLabel, danger });
OS.pickFiles = (accept = '', multiple = true) => new Promise(resolve => {
  const i = document.createElement('input'); i.type = 'file'; i.multiple = multiple; if (accept) i.accept = accept;
  i.style.display = 'none'; document.body.appendChild(i);
  i.onchange = () => { resolve([...i.files]); i.remove(); };
  i.addEventListener('cancel', () => { resolve([]); i.remove(); });
  i.click();
});
// friendly message for errors thrown by OS.fs
OS.fs.explain = e => ({ EEXIST: 'Something with that name already exists here.', EACCES: 'That part of the system belongs to the portfolio and is read-only.', EINVAL: 'That name is not allowed. Avoid "/" and keep it under 120 characters.', ENOENT: 'That item no longer exists.', ENOTDIR: 'That is not a folder.', EISDIR: 'That is a folder.', EFBIG: 'That file is too large.', EQUOTA: 'Browser storage is full.' }[e && e.code] || (e && e.message) || 'Something went wrong.');

/* create helpers with a name prompt, used by Files and the desktop menu */
OS.fs.newFolder = async dir => { const name = await OS.ask('New folder', uniqueName(dir, 'New folder'), 'Create'); if (!name) return null;
  try { return await mkdir(join(dir, name)); } catch (e) { OS.notify('Files', OS.fs.explain(e), '⚠️'); return null; } };
OS.fs.newFile = async dir => { const name = await OS.ask('New text file', uniqueName(dir, 'untitled.txt'), 'Create'); if (!name) return null;
  try { const p = await write(join(dir, name), '', { exclusive: true }); OS.open('editor', { path: p }); return p; } catch (e) { OS.notify('Files', OS.fs.explain(e), '⚠️'); return null; } };
OS.fs.upload = async dir => { const files = await OS.pickFiles(); if (!files.length) return [];
  try { const done = await importFiles(dir, files); if (done.length) OS.notify('Files', `Saved ${done.length} file${done.length > 1 ? 's' : ''} to ${OS.esc(dir)}`, '📥'); return done; }
  catch (e) { OS.notify('Files', OS.fs.explain(e), '⚠️'); return []; } };
OS.fs.rename = async p => { const name = await OS.ask('Rename', base(p), 'Rename'); if (!name || name === base(p)) return null;
  try { return await move(p, join(parent(p), name)); } catch (e) { OS.notify('Files', OS.fs.explain(e), '⚠️'); return null; } };
OS.fs.trash = async p => { const n = get(p); if (!n) return false; const kids = n.type === 'dir' ? descendants(n.path).length : 0;
  if (!await OS.confirmBox(`Delete "${OS.esc(base(p))}"?`, (kids ? `It contains ${kids} item${kids > 1 ? 's' : ''}. ` : '') + 'This removes it from your browser for good.')) return false;
  try { await remove(p); return true; } catch (e) { OS.notify('Files', OS.fs.explain(e), '⚠️'); return false; } };
})();
