#!/usr/bin/env python3
"""python3 scripts/avif.py <folder of the web version> [threads = 12] [only this prefix]: packs every picture of data/ as AVIF from the original in public/data, into the cache out/avif (one file per picture and setting, so a second run takes seconds).
A picture that gets less than a tenth smaller stays as it is. The names stay (.webp): the game looks into the file. Report: out/avif/report.json (bytes before, after, mean error 0..255, error of the clear-cut alpha)"""
import hashlib, io, json, os, sys, threading, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None; HOME = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); web = os.path.abspath(sys.argv[1]) + '/data'; N = int(sys.argv[2]) if len(sys.argv) > 2 else 12; only = sys.argv[3] if len(sys.argv) > 3 else ''; cache = HOME + '/out/avif'; os.makedirs(cache, exist_ok=True)
def setting(f, alpha):
    """quality: directions of light (N) show blocks sooner than colour; cut-out leaves need a clean edge"""
    n = os.path.basename(f)[:-5]; plain = n[-1] in 'NRMZS' and not n.endswith('_C') or n in ('N2', 'tex_n')
    if f.startswith(('orcs/', 'wyrm/')): return 62 if plain else 60
    if plain and f.startswith(('ground/', 'plants/bark')): return 66
    return 66 if alpha else 60 if plain else 58
def one(f):
    src = HOME + '/public/data/' + f; src = src if os.path.exists(src) else web + '/' + f; raw = open(src, 'rb').read(); i = Image.open(io.BytesIO(raw)); i.load(); alpha = i.mode in ('RGBA', 'LA', 'PA') or 'transparency' in i.info; i = i.convert('RGBA' if alpha else 'RGB')
    if alpha and np.asarray(i)[..., 3].min() == 255: i = i.convert('RGB'); alpha = False
    q = setting(f, alpha); key = hashlib.sha256(raw + f'q{q} 444 s6 v1'.encode()).hexdigest()[:24]; to = f'{cache}/{key}.avif'
    if not os.path.exists(to):
        big = i.width * i.height > 4e6; tmp = f'{to}.{threading.get_ident()}'; i.save(tmp, 'AVIF', quality=q, subsampling='4:4:4', range='full', speed=6, max_threads=2 if big else 1); os.replace(tmp, to)
    if (f, key) in OLD and os.path.exists(to): return OLD[f, key]
    was = os.path.getsize(web + '/' + f) if os.path.exists(web + '/' + f) else len(raw); r = {'f': f, 'key': key, 'q': q, 'size': i.size, 'alpha': alpha, 'was': was, 'is': os.path.getsize(to)}
    o = Image.open(to).convert(i.mode); s = max(1, i.width // 1024); a, b = (np.asarray(x)[::s, ::s].astype(np.int16) for x in (i, o)); d = np.abs(a - b); r['err'] = round(float(d[..., :3][a[..., 3] > 0].mean() if alpha else d.mean()), 2)
    if alpha: r['cut'] = round(float(((a[..., 3] > 127) != (b[..., 3] > 127)).mean() * 100), 3)
    return r
OLD = {(r['f'], r['key']): r for r in json.load(open(cache + '/report.json'))} if os.path.exists(cache + '/report.json') else {}
files = sorted((os.path.relpath(os.path.join(d, x), web) for d, _, n in os.walk(web) for x in n if x.endswith('.webp')), key=lambda f: -os.path.getsize(web + '/' + f)); files = [f for f in files if f.startswith(only)]
# the map itself stays as it is: masks and zones have to be exact
files = [f for f in files if not f.startswith('world/')]; t = time.time(); done = []
with ThreadPoolExecutor(N) as p:
    for r in p.map(one, files): done.append(r); len(done) % 40 == 0 and print(len(done), 'of', len(files), round(time.time() - t), 's', flush=True)
json.dump(done, open(cache + '/report.json', 'w')); print(f"{len(done)} pictures {sum(r['was'] for r in done) / 1e6:.1f} -> {sum(min(r['was'], r['is']) for r in done) / 1e6:.1f} MB in {time.time() - t:.0f} s")
