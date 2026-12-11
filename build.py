"""Reface versiunea „din Claude” (un singur fișier, cu totul inclus, fără sesiuni/clasă):
   python3 build.py  →  dist/simulator-expunere.html (română) și dist/simulator-expunere-en.html (engleză)"""
import os, re
R = os.path.dirname(os.path.abspath(__file__))
rd = lambda p: open(os.path.join(R, p), encoding='utf-8').read()
html = rd('index.html')
css = rd('css/app.css').split('/* ---------- versiunea web')[0]
parts = [rd('js/lang.js'), rd('js/scenes.js'), rd('js/scenes-extra.js'), rd('js/engine.js'), rd('js/challenges.js'), rd('js/app.js')]
scripts = ''.join(f'<script>\n{x}\n</script>\n' for x in parts)
html = re.sub(r'<link rel="stylesheet"[^>]*>', lambda m: '<style>' + css + '</style>', html, count=1)
html = re.sub(r'<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n?|<meta name="(mobile-web-app-capable|apple-mobile-web-app-capable)"[^>]*>\n?', '', html)
html = re.sub(r'<script src="[^"]+"></script>\n?', '', html)
html = html.replace('</body>', scripts + '</body>')
os.makedirs(os.path.join(R, 'dist'), exist_ok=True)
ro = html.replace('<script>', '<script>window.LC_FORCE_LANG = "ro";</script>\n<script>', 1)
open(os.path.join(R, 'dist/simulator-expunere.html'), 'w', encoding='utf-8').write(ro)
# în engleză: limba fixă (în Claude nu se poate reîncărca pagina cu alt parametru)
en = html.replace('<script>', '<script>window.LC_FORCE_LANG = "en";</script>\n<script>', 1).replace('<html lang="ro">', '<html lang="en">').replace('<title>Simulator de expunere</title>', '<title>Exposure simulator</title>')
open(os.path.join(R, 'dist/simulator-expunere-en.html'), 'w', encoding='utf-8').write(en)
print('dist/simulator-expunere.html + -en.html', len(ro))
