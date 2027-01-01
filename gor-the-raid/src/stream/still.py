# still.py picture.png kilobytes: writes .avif and .jpg beside it, the best quality that stays under so many kilobytes, and removes the .png
import io, os, sys
from PIL import Image
f, most = sys.argv[1], int(sys.argv[2]) * 1000; im = Image.open(f).convert('RGB'); said = []
for end, kind, qs, o in (('avif', 'AVIF', range(72, 20, -4), dict(subsampling='4:2:0', speed=5)), ('jpg', 'JPEG', range(82, 20, -4), dict(progressive=True, optimize=True))):
    for q in qs:
        b = io.BytesIO(); im.save(b, kind, quality=q, **o)
        if b.tell() <= most: break
    open(f[:-3] + end, 'wb').write(b.getvalue()); said.append(f'{end} {b.tell() // 1000} KB (quality {q})')
os.remove(f); print(', '.join(said))
