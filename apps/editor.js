/* apps/editor.js — a small text editor for the visitor's own files (see apps/userfs.js).
   Opened from Files, the desktop, or the terminal (nano / edit <file>). Ctrl+S saves. */
OS.app({ id: 'editor', title: 'Text Editor', icon: '📝', label: 'Text Editor', sub: 'gedit', color: '#57d98b', order: 72, w: 680, h: 480, desktop: false, dock: false,
  onArgs(win, a) { win._load && win._load(a); },
  beforeClose(win) {
    if (!win._dirty || !win._dirty()) return true;
    OS.confirmBox('Close without saving?', 'Your unsaved changes will be lost.', 'Discard').then(ok => { if (ok) OS.close('editor', true); });
    return false;
  },
  render(b, win, args) {
    const fs = OS.fs, esc = OS.esc;
    b.innerHTML = `<div class="h-full flex flex-col">
      <div class="flex items-center gap-1.5 px-2 py-1.5 border-b border-surface text-[12px] flex-wrap">
        <button data-a="new" class="chip">＋ New</button><button data-a="save" class="chip !bg-mauve !text-crust font-bold">💾 Save</button><button data-a="saveas" class="chip">Save as…</button>
        <button data-a="dl" class="chip hidden sm:inline-block">⬇ Download</button><button data-a="files" class="chip">📁 Show in Files</button>
        <span data-st class="ml-auto font-mono text-[11px] text-overlay truncate"></span></div>
      <textarea data-t spellcheck="false" class="flex-1 min-h-0 w-full resize-none bg-crust/60 p-3 font-mono text-[13px] leading-relaxed outline-none text-text" placeholder="Start typing…"></textarea>
      <div class="flex items-center gap-3 px-3 py-1 border-t border-surface font-mono text-[10px] text-overlay"><span data-path class="truncate flex-1"></span><span data-count></span></div></div>`;
    const ta = b.querySelector('[data-t]'), st = b.querySelector('[data-st]'), pathEl = b.querySelector('[data-path]'), countEl = b.querySelector('[data-count]');
    const titleEl = win.querySelector('.titlebar .flex-1');
    let path = null, saved = '';
    const dirty = () => ta.value !== saved;
    win._dirty = dirty;
    const paint = () => {
      const name = path ? fs.base(path) : 'untitled';
      st.textContent = dirty() ? '● unsaved changes' : path ? 'saved' : '';
      st.classList.toggle('text-yellow', dirty());
      pathEl.textContent = path ? path + (fs.persistent ? '  ·  stored in this browser' : '  ·  browser storage unavailable, kept until the tab closes') : 'not saved yet';
      const lines = ta.value ? ta.value.split('\n').length : 0, words = (ta.value.match(/\S+/g) || []).length;
      countEl.textContent = `${lines} lines · ${words} words · ${ta.value.length} chars`;
      if (titleEl) titleEl.lastChild.textContent = ` ${dirty() ? '● ' : ''}${name} — Text Editor`;
    };
    const set = (p, text) => { path = p; saved = text; ta.value = text; ta.scrollTop = 0; paint(); };
    const load = async a => {
      if (!a || (!a.path && !a.blank)) return;
      if (a.path && fs.norm(a.path) === path) return;
      if (dirty() && !await OS.confirmBox('Discard unsaved changes?', `${esc(path ? fs.base(path) : 'untitled')} has changes that are not saved.`, 'Discard')) return;
      if (a.blank) return set(null, '');
      await fs.ready; const p = fs.norm(a.path), n = fs.get(p);
      if (!n) { set(p, ''); saved = null; paint(); return; } // nano newfile.txt: created on first save
      if (n.type === 'dir') { OS.open('files', { path: p }); return; }
      try { set(p, await fs.readText(p)); OS.log(`editing <span class="text-mauve">${esc(fs.base(p))}</span>`); }
      catch (e) { OS.notify('Text Editor', fs.explain(e), '⚠️'); }
    };
    win._load = load;
    const saveTo = async p => {
      try { await fs.write(p, ta.value, { mime: fs.get(p) ? undefined : fs.mimeFor(fs.base(p)) }); path = fs.norm(p); saved = ta.value; paint(); OS.log(`saved <span class="text-mauve">${esc(fs.base(p))}</span>`); return true; }
      catch (e) { OS.notify('Text Editor', fs.explain(e), '⚠️'); return false; }
    };
    const saveAs = async () => {
      const dir = path && fs.isDir(fs.parent(path)) ? fs.parent(path) : '~/Documents';
      const name = await OS.ask('Save as', path ? fs.base(path) : 'untitled.txt', 'Save'); if (!name) return false;
      const p = name.startsWith('~') ? fs.norm(name) : fs.join(dir, name);
      if (fs.get(p) && p !== path && !await OS.confirmBox(`Replace "${esc(fs.base(p))}"?`, 'A file with that name already exists in this folder.', 'Replace')) return false;
      if (!fs.isDir(fs.parent(p))) { OS.notify('Text Editor', `Folder ${esc(fs.parent(p))} does not exist.`, '⚠️'); return false; }
      return saveTo(p);
    };
    const save = () => path && fs.canWrite(path) && fs.isDir(fs.parent(path)) ? saveTo(path) : saveAs();
    ta.addEventListener('input', paint);
    ta.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); e.shiftKey ? saveAs() : save(); }
      else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); paint(); }
    });
    b.querySelector('[data-a=new]').onclick = () => load({ blank: true });
    b.querySelector('[data-a=save]').onclick = save;
    b.querySelector('[data-a=saveas]').onclick = saveAs;
    b.querySelector('[data-a=dl]').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ta.value], { type: 'text/plain' })); a.download = path ? fs.base(path) : 'untitled.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
    b.querySelector('[data-a=files]').onclick = () => OS.open('files', { path: path && fs.get(path) ? fs.parent(path) : '~/Documents' });
    const guard = e => { if (win.isConnected && dirty()) { e.preventDefault(); e.returnValue = ''; } };
    addEventListener('beforeunload', guard); win.addEventListener('close', () => removeEventListener('beforeunload', guard));
    paint(); load(args && (args.path || args.blank) ? args : { blank: true });
    if (!OS.isMobile()) setTimeout(() => ta.focus(), 50);
  } });
