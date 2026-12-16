"""Builds preview.html: a single-file copy of the site (scripts + favicon inlined).
usage: python3 build-preview.py . preview.html"""
import re, sys, os, urllib.parse
d, out = sys.argv[1:3]
rd = lambda *p: open(os.path.join(d, *p), encoding='utf-8').read()
s = rd('index.html')
# the CSP meta only allows the external scripts of the normal site; the single file inlines everything, so drop it
s = re.sub(r'<!-- CSP:.*?-->\n?', '', s, flags=re.S)
s = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>\n?', '', s)
# inline the prebuilt Tailwind stylesheet
css = os.path.join(d, 'css', 'tailwind.css')
if os.path.exists(css):
    s = s.replace('<link rel="stylesheet" href="css/tailwind.css" />', '<style>' + rd('css', 'tailwind.css') + '</style>')
s = re.sub(r'<script src="((?!http)[^"]+)"></script>', lambda m: '<script>' + rd(m.group(1)).replace('</script', '<\\/script') + '</script>', s)
# Root Cause quiz data is lazy-loaded online; in the single file it is inlined up front
rc = os.path.join(d, 'apps', 'rootcause')
if os.path.isdir(rc):
    extra = ''.join('<script>' + rd('apps', 'rootcause', f).replace('</script', '<\\/script') + '</script>\n'
                    for f in sorted(os.listdir(rc)) if f.endswith('.js') and f != 'catalog.js')
    s = s.replace('<script>/* apps/quiz.js', extra + '<script>/* apps/quiz.js', 1)
fav = os.path.join(d, 'favicon.svg')
if os.path.exists(fav):
    s = s.replace('href="favicon.svg"', 'href="data:image/svg+xml,' + urllib.parse.quote(rd('favicon.svg')) + '"')
open(out, 'w', encoding='utf-8').write(s)
