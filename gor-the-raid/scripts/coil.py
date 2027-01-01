#!/usr/bin/env python3
"""python3 scripts/coil.py <folder of the web version> [name part]: the files of numbers as they travel (src/core/coil.ts undoes it). Shapes and movements first lose the digits nobody sees (places .12 mm, pictures on shapes 1/8192 or 1/4096, directions 1/256, turns of bones 1/8192, baked light 9 bits); everything else stays exact.
Each file keeps the check number of the bytes that must come out again; scripts/coil_check.mjs compares"""
import json, os, struct, sys, zlib
from concurrent.futures import ProcessPoolExecutor
import numpy as np
web = os.path.abspath(sys.argv[1]) + '/data/'; only = sys.argv[2] if len(sys.argv) > 2 else ''
if os.path.islink(web.rstrip('/')) or os.path.realpath(web).rstrip('/').endswith('/public/data'): sys.exit('this folder is the original, not a web version')
T = dict(f32=np.float32, u32=np.uint32, i32=np.int32, u16=np.uint16, i16=np.int16, u8=np.uint8, i8=np.int8); G = {5126: 'f32', 5125: 'u32', 5123: 'u16', 5121: 'u8', 5122: 'i16', 5120: 'i8'}; N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
STEP = {'POSITION': 8192, 'NORMAL': 256, 'TANGENT': 256, 'TEXCOORD_0': 8192, 'WEIGHTS_0': 256, 'rotation': 8192, 'translation': 4096}
def parts(f, b):
    """(type, offset, count, likely stride, steps per 1, width of a grid, kind)"""
    if f.endswith('.glb'):
        l = struct.unpack_from('<I', b, 12)[0]; j = json.loads(bytes(b[20:20 + l])); at = 28 + l; use = {}; out = {}
        for m in j.get('meshes', []):
            for p in m['primitives']:
                for k, a in p['attributes'].items(): use[a] = k
        for a in j.get('animations', []):
            for c in a['channels']: use[a['samplers'][c['sampler']]['output']] = c['target']['path']
        for i, a in enumerate(j['accessors']):
            v = j['bufferViews'][a['bufferView']]; o = at + v.get('byteOffset', 0) + a.get('byteOffset', 0)
            if 'byteStride' in v: continue
            k = use.get(i); t = G[a['componentType']]; out[o] = (t, o, a['count'] * N[a['type']], N[a['type']] if k else 1, STEP.get(k, 0) if t == 'f32' else 0, 0, k)
        return list(out.values())
    j = json.load(open(f[:-4] + '.json')); r = os.path.relpath(f, web); out = []
    for p in j['parts']:
        n = p['name'].split('.')[-1]; q = {'p': 8192, 'u': 4096, 'q': 8192}.get(n, 0) if r in ('fort/mesh.bin', 'ward/mesh.bin') and p['type'] == 'f32' else 0
        out.append((p['type'], p['offset'], p['count'], {'p': 3, 'u': 2, 'q': 3, 'n': 4, 'c': 4, 'a': 2, 'i': 3}.get(n, 1), q, j['nx'] if r == 'world/land.bin' and n == 'height' else 0, 'light' if r == 'light.bin' and p['type'] == 'u16' else None))
    return out
def coil(v, s, q, w):
    k = v.itemsize; a = np.round(v.astype(np.float64) * q).astype(np.int64) if q else (v.view(np.int32) if k == 4 else v).astype(np.int64); d = a.copy()
    if w: g = a.reshape(-1, w); d = g.copy(); d[:, 1:] -= g[:, :-1]; d[1:] -= g[:-1]; d[1:, 1:] += g[:-1, :-1]; d = d.ravel()
    else: d[s:] -= a[:-s]
    m = 8 * k; d = ((d + (1 << m - 1)) & (1 << m) - 1) - (1 << m - 1); z = ((d << 1) ^ (d >> 63)) & (1 << m) - 1
    return z.astype({4: '<u4', 2: '<u2', 1: 'u1'}[k]).view(np.uint8).reshape(-1, k).T.tobytes()
def one(f):
    b = bytearray(open(f, 'rb').read()); was = len(zlib.compress(bytes(b), 1)); out = None; L = []
    if b[:4] == b'COIL': return f, 0, 0
    todo = []
    for t, o, n, s, q, w, kind in parts(f, b):
        if n < 64 or o % np.dtype(T[t]).itemsize: continue
        v = np.frombuffer(b, T[t], n, o)
        if q:
            r = np.round(v.astype(np.float64) * q)
            if np.abs(r).max() > 1e9: q = 0
            else:
                if kind == 'WEIGHTS_0': r = r.reshape(-1, 4); k = r.argmax(1); r[np.arange(len(r)), k] += q - r.sum(1); r = r.ravel()
                v[:] = (r / q + 0.).astype(np.float32)   # + 0.: no minus zero
        if kind == 'light': v[:] = np.minimum((v.astype(np.uint32) + 2) >> 2 << 2, 31743).astype(np.uint16) if v.max() < 31744 else (v.astype(np.uint32) >> 15 << 15 | ((v & 32767).astype(np.uint32) + 2) >> 2 << 2)
        todo.append((t, o, n, s, q, w))
    out = bytearray(b)
    for t, o, n, s, q, w in todo:
        v = np.frombuffer(b, T[t], n, o); k = v.itemsize; best = len(zlib.compress(v.tobytes(), 1)) * .97, None, None
        for s1 in sorted({s, 1, 2, 3, 4, 8} if not w else {1}):
            c = coil(v, s1, q, w); z = len(zlib.compress(c, 1))
            if z < best[0]: best = z, c, s1
        if best[1]: out[o:o + n * k] = best[1]; L.append(dict(t=t, o=o, n=n, s=best[2], q=q, w=w))
    if not L: open(f, 'wb').write(b); return f, was, was
    h = json.dumps(dict(sum=zlib.crc32(b), parts=L), separators=(',', ':')).encode(); h += b' ' * (-len(h) % 8); r = b'COIL' + struct.pack('<I', len(h)) + h + bytes(out); open(f, 'wb').write(r); return f, was, len(zlib.compress(r, 1))
if __name__ == '__main__':
    F = [os.path.join(d, x) for d, _, n in os.walk(web) for x in n if x.endswith('.glb') and '/orcs' in d or x.endswith('.bin') and os.path.exists(os.path.join(d, x[:-4] + '.json'))]
    F = [f for f in F if only in f and not os.path.relpath(f, web).startswith(('sound/', 'osound/', 'animals/'))]
    F = [f for f in F if f.endswith('.glb') or all(k in json.load(open(f[:-4] + '.json')).get('parts', [{}])[0] for k in ('type', 'offset', 'count'))]
    with ProcessPoolExecutor(6) as p: R = list(p.map(one, F, chunksize=4))
    m = json.load(open(web + 'manifest.json'))
    for f in F: m['files'][os.path.relpath(f, web)] = os.path.getsize(f)
    json.dump(m, open(web + 'manifest.json', 'w')); d = {}
    for f, a, b in R: k = os.path.relpath(f, web).split('/')[0]; d[k] = [d.get(k, [0, 0])[0] + a, d.get(k, [0, 0])[1] + b]
    print(len(F), 'files coiled, packed roughly (MB):', {k: [round(a / 1e6, 1), round(b / 1e6, 1)] for k, (a, b) in d.items()})
