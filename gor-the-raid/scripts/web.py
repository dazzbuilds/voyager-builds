#!/usr/bin/env python3
"""python3 scripts/web.py <folder of the build>: puts the pictures packed by scripts/avif.py (run before, it keeps them in out/avif) in the place of the originals, under their names, and writes the new sizes into manifest.json. What gets less than a tenth smaller stays as it is"""
import json, os, shutil, sys
HOME = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); root = os.path.abspath(sys.argv[1]) + '/data/'; m = json.load(open(root + 'manifest.json')); a = b = n = 0
if os.path.realpath(root).rstrip('/').endswith('/public/data'): sys.exit('this folder is the original')
for r in json.load(open(HOME + '/out/avif/report.json')):
    f = root + r['f']
    if not os.path.exists(f): continue
    was = os.path.getsize(f); a += was
    if r['is'] < .9 * was: shutil.copyfile(f"{HOME}/out/avif/{r['key']}.avif", f); m['files'][r['f']] = r['is']; n += 1
    b += os.path.getsize(f)
json.dump(m, open(root + 'manifest.json', 'w')); print(n, 'pictures', round(a / 1e6), '->', round(b / 1e6), 'MB')
