#!/usr/bin/env python3
"""Owner W7. Pictures for the far wood (sky.ts): 32 trees of our own, seen from the side, 128 x 256 each, 8 beside and 4 above each other.
   python3 src/air/wood.py      again whenever the plants are packed anew. Writes wood_C.webp, wood_N.webp, wood.json beside this file.
   Leaves get the measured green of docs/light/LEAF_COLOUR.json (6 parts upper side, 4 parts under side: a crown shows both), whatever the packed picture had. Points between light and shade stay as they are."""
import json, os
import numpy as np
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(H, '../../public/data/plants/'); P = os.path.realpath(os.path.join(W, '../../../../..')); P = P if os.path.exists(P + '/docs/light') else os.path.realpath(H + '/../../../..')
kinds = json.load(open(P + '/docs/light/LEAF_COLOUR.json'))['kinds']
# 16 broadleaf trees, 8 conifers, 8 young ones for the undergrowth: kind, row, view
PICK = [('platanites', r, v) for r, v in ((9, 1), (9, 6), (11, 0), (11, 5), (15, 1), (15, 4), (8, 5), (10, 3), (14, 0), (12, 1))] + [('erlingdorfia', r, v) for r, v in ((2, 1), (2, 5), (3, 4), (4, 0), (5, 3), (5, 7))] \
     + [('taxodium', r, v) for r, v in ((3, 0), (3, 3), (5, 2), (6, 3), (4, 5))] + [('metasequoia', r, v) for r, v in ((0, 0), (0, 5), (1, 2))] \
     + [('platanites', 2, 2), ('platanites', 4, 0), ('platanites', 6, 1), ('platanites', 3, 5), ('erlingdorfia', 0, 0), ('erlingdorfia', 1, 4), ('erlingdorfia', 6, 2), ('taxodium', 1, 1)]
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055)
def spread(rgb, a):
    """colour runs on under the empty points, otherwise the small copies get dark edges"""
    s, w = rgb * a[..., None], a.copy(); out = rgb.copy(); hole = a < .02
    for k in (1, 2, 4, 8, 16, 32):
        S, Q = s.copy(), w.copy()
        for ax in (0, 1):
            for d in (-k, k): S += np.roll(s, d, ax); Q += np.roll(w, d, ax)
        s, w = S / 5, Q / 5; f = hole & (w > 1e-4); out[f] = (s / np.maximum(w, 1e-6)[..., None])[f]; hole &= ~f
    return out
C, N, size, open_ = np.zeros((1024, 1024, 4)), np.zeros((1024, 1024, 3)), [], {}
for i, (kind, row, view) in enumerate(PICK):
    if kind not in open_: open_[kind] = [np.asarray(m if q == 'C' else m.resize(whole, Image.BILINEAR)) / 255. for q in 'CN' for m in [Image.open(f'{W}{kind}_far_{q}.webp').convert('RGBA')] for whole in [Image.open(f'{W}{kind}_far_C.webp').size]] + [{v['far']['row']: v['far'] for v in json.load(open(f'{W}{kind}.json'))['variants'] if v.get('far')}]
    c, n, far = open_[kind]; cut = (slice(row * 256, row * 256 + 256), slice(view * 128, view * 128 + 128)); c, n = c[cut], n[cut]; a, rgb = c[..., 3], lin(c[..., :3]); m = kinds[kind]['measured']; want = .6 * np.array(m['upper']) + .4 * np.array(m['under'])
    n = n.copy(); n[n[..., :3].sum(-1) < .06, :3] = (.5, .5, .45)      # taxodium_far_N was packed without the colours of its wood
    leaf = (n[..., 3] > .1) & (a > .3); rgb = rgb.copy(); rgb[n[..., 3] > .1] *= want / rgb[leaf].mean(0)
    at = (slice(i // 8 * 256, i // 8 * 256 + 256), slice(i % 8 * 128, i % 8 * 128 + 128)); C[at] = np.dstack([srgb(spread(rgb, a)), a]); N[at] = spread(n[..., :3], a); f = far[row]; size.append([round(f['width'], 1), round(f['high'], 1)])
for q, x, k in (('C', C, 74), ('N', N.reshape(512, 2, 512, 2, 3).mean((1, 3)), 70)): Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{H}/wood_{q}.webp', quality=k, method=6, alpha_quality=70, exact=True)
json.dump(dict(size=size, trees=[f'{k} {r}/{v}' for k, r, v in PICK]), open(H + '/wood.json', 'w')); print([os.path.getsize(f'{H}/wood_{q}.webp') for q in 'CN'], size)
