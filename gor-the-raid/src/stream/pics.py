# pics.py <from> <cache> file file ...   for every picture: full size, half size, tiny (long side 64..128) as avif 4:4:4 (webp halves the resolution of colour, which spoils pictures of directions). Prints: file, w, h, three files
import hashlib, io, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
V = b'3'; src, cache = sys.argv[1:3]
def small(a, k):                                                        # mean of k x k points, colour in linear light would be better but the same for C and N
    h, w = a.shape[0] // k * k, a.shape[1] // k * k; a = a[:h, :w]; return a.reshape(h // k, k, w // k, k, 4).mean((1, 3))
def one(f):
    b = open(os.path.join(src, f), 'rb').read(); s = hashlib.sha1(V + b).hexdigest()[:12]; base = os.path.join(cache, f.replace('/', '_').rsplit('.', 1)[0] + '_' + s); im = Image.open(io.BytesIO(b)); w, h = im.size; out = [base + e for e in ('_f.avif', '_h.avif', '_t.avif')]
    if not all(os.path.exists(o) for o in out):
        im = im.convert('RGBA'); a = np.asarray(im).astype(np.float32); alpha = a[..., 3].min() < 255; k = 1
        while max(w, h) // k > 128 and min(w, h) // k > 16: k *= 2
        data = '_N' in f or '_Z' in f or '_M' in f or 'mask' in f
        for o, q, p in zip(out, (62 if data else 60, 60 if data else 58, 50), (1, 2, k)):
            x = a if p == 1 or min(w, h) < 32 else small(a, p); x = Image.fromarray(np.clip(x + .5, 0, 255).astype(np.uint8)); x = x if alpha else x.convert('RGB'); x.save(o + '.tmp', 'AVIF', quality=q, subsampling='4:4:4', speed=6, max_threads=2); os.replace(o + '.tmp', o)
    return '\t'.join([f, str(w), str(h), *out])
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as p:
        for l in p.map(one, sys.argv[3:]): print(l, flush=True)
