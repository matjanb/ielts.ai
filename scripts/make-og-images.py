#!/usr/bin/env python3
"""The picture of a link preview (1200x630) in a language: public/og/ru.png and so on.

    python3 scripts/make-og-images.py ru kz kg uz

Takes the words from locales/<lang>.json (home.h1a, h1b, h1c and home.ogDesc),
so run it again when those change. Needs Google Chrome on this Mac and the
internet for the two fonts. The English picture, app/opengraph-image.png, was
drawn before this script and is not made by it.
"""
import json, os, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = tempfile.mkdtemp()
ICON=open(f'{ROOT}/app/icon.svg').read().replace('width="32" height="32"','width="64" height="64"')
# the size of the heading that keeps it on two lines in each language
SIZE = {'en': 92, 'ru': 92, 'kz': 80, 'kg': 80, 'uz': 82}
for l in sys.argv[1:]:
    h=json.load(open(f'{ROOT}/locales/{l}.json'))['home']
    lang={'kz':'kk','kg':'ky'}.get(l,l)
    html=f'''<!doctype html><html lang="{lang}"><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400;14..32,500;14..32,700&family=Lora:ital,wght@1,500&display=block" rel="stylesheet">
<style>
*{{box-sizing:border-box;margin:0}}
html,body{{width:1200px;height:630px;overflow:hidden}}
body{{font-family:Inter,sans-serif;color:#0c1b4d;background:
 radial-gradient(520px 380px at 1120px 20px,#dfe8ff 0,rgba(223,232,255,0) 70%),
 radial-gradient(480px 360px at 0 640px,#fdeecb 0,rgba(253,238,203,0) 70%),#faf9f5;position:relative}}
.logo{{position:absolute;left:72px;top:64px;display:flex;align-items:center;gap:20px;font-weight:700;font-size:44px;letter-spacing:-.02em;color:#001a55}}
h1{{position:absolute;left:72px;top:{'206' if SIZE[l]>=90 else '204'}px;width:1070px;font-size:{SIZE[l]}px;line-height:1.1;font-weight:700;letter-spacing:-.028em;color:#0c1b4d;text-wrap:balance}}
h1 em{{font-family:Lora,serif;font-style:italic;font-weight:500;letter-spacing:-.01em;color:#001a55;white-space:nowrap;background:linear-gradient(#e7b84b,#e7b84b) 0 100%/100% 4px no-repeat;padding-bottom:0}}
.sub{{position:absolute;left:72px;bottom:66px;width:575px;font-size:28px;line-height:1.35;color:#4b5676;font-weight:400}}
.band{{position:absolute;right:72px;bottom:70px;display:flex;align-items:center;gap:26px}}
.dots{{display:flex;gap:9px}}.dots i{{width:27px;height:27px;border-radius:50%;background:#001a55}}
.dots i.y{{background:#e7b84b}}.dots i.o{{background:#dfe4f0}}
.num{{font-size:74px;font-weight:700;letter-spacing:-.025em;line-height:1;color:#0c1b4d}}
</style>
<div class="logo">{ICON}<span>ielts.camp</span></div>
<h1>{h['h1a']} {h['h1b']} <em>{h['h1c']}</em></h1>
<p class="sub">{h['ogDesc']}</p>
<div class="band"><div class="dots"><i></i><i></i><i></i><i></i><i></i><i></i><i class="y"></i><i class="o"></i><i class="o"></i></div><div class="num">7.5</div></div>
</html>'''
    open(f'{D}/{l}.html','w').write(html)
    subprocess.run(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','--headless=new','--disable-gpu','--hide-scrollbars','--force-device-scale-factor=1',f'--user-data-dir={D}/profile','--window-size=1200,630','--virtual-time-budget=8000',f'--screenshot={ROOT}/public/og/{l}.png',f'file://{D}/{l}.html'],capture_output=True,timeout=90)
    print(l, os.path.getsize(f'{ROOT}/public/og/{l}.png'))
