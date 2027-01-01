#!/usr/bin/env python3
"""python3 scripts/web.py <folder of the build>: packs the large lossless normal maps of the characters tighter (WebP 95, mean error 2.2 degrees; the 2048 map the game takes at middle quality has 2.4) and writes their new size into manifest.json"""
import glob, io, json, os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
Image.MAX_IMAGE_PIXELS = None; root = sys.argv[1]; files = [f for f in glob.glob(root + '/data/orcs/*/N*.webp') if b'VP8L' in open(f, 'rb').read(40)]
def pack(f):
    a = os.path.getsize(f); b = io.BytesIO(); Image.open(f).convert('RGB').save(b, 'WEBP', quality=95, method=5)
    if len(b.getvalue()) < a: open(f + '.new', 'wb').write(b.getvalue()); os.replace(f + '.new', f)
    return a, os.path.getsize(f)
with ThreadPoolExecutor(5) as t: r = list(t.map(pack, files))
m = json.load(open(root + '/data/manifest.json'))
for f in files: m['files'][os.path.relpath(f, root + '/data')] = os.path.getsize(f)
json.dump(m, open(root + '/data/manifest.json', 'w')); print(len(r), 'normal maps', round(sum(a for a, _ in r) / 1e6), '->', round(sum(b for _, b in r) / 1e6), 'MB')
