#!/usr/bin/env python3
"""python3 scripts/ground_small.py: a small picture (64 points) of every layer of the ground, all in one file: the title picture wears them until the large ones have come (ground/stack.ts)"""
import json, os
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public/data/'); m = json.load(open(D + 'manifest.json')); out = {}
for e in 'CN':
    L = sorted(f for f in m['files'] if f.startswith('ground/ground_') and f.endswith(f'_{e}.webp')); s = {Image.open(D + f).size for f in L}; assert len(s) == 1, s
    im = Image.new('RGBA', (64, 64 * len(L)))
    for i, f in enumerate(L): im.paste(Image.open(D + f).convert('RGBA').resize((64, 64), Image.BOX), (0, 64 * i))
    im.save(D + f'ground/small_{e}.webp', 'WEBP', lossless=True, exact=True); out[e] = dict(size=list(s)[0], names=[f[:-5] for f in L])
json.dump(out, open(D + 'ground/small.json', 'w'))
for f in ('small_C.webp', 'small_N.webp', 'small.json'): m['files']['ground/' + f] = os.path.getsize(D + 'ground/' + f)
json.dump(m, open(D + 'manifest.json', 'w')); print(out['C']['size'], len(out['C']['names']), [m['files']['ground/' + f] for f in ('small_C.webp', 'small_N.webp')])
