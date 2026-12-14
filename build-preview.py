"""Builds preview.html: a single-file copy of the site (scripts + favicon inlined).
usage: python3 build-preview.py . preview.html"""
import re, sys, os, urllib.parse
d, out = sys.argv[1:3]
s = open(os.path.join(d, 'index.html')).read()
s = re.sub(r'<script src="((?!http)[^"]+)"></script>', lambda m: '<script>' + open(os.path.join(d, m.group(1))).read().replace('</script', '<\\/script') + '</script>', s)
# Root Cause quiz data is lazy-loaded online; in the single file it is inlined up front
rc = os.path.join(d, 'apps', 'rootcause')
if os.path.isdir(rc):
    extra = ''.join('<script>' + open(os.path.join(rc, f)).read().replace('</script', '<\\/script') + '</script>\n'
                    for f in sorted(os.listdir(rc)) if f.endswith('.js') and f != 'catalog.js')
    s = s.replace('<script>/* apps/quiz.js', extra + '<script>/* apps/quiz.js', 1)
fav = os.path.join(d, 'favicon.svg')
if os.path.exists(fav):
    s = s.replace('href="favicon.svg"', 'href="data:image/svg+xml,' + urllib.parse.quote(open(fav).read()) + '"')
open(out, 'w').write(s)
