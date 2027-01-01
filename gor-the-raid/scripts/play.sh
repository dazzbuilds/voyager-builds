#!/bin/bash
# scripts/play.sh <name> <beat> <seconds> [picture every n s] ["query"] [WxH]    plays by itself (play.mjs), then out/<name>/sheet.jpg
cd "$(dirname "$0")/.."; mkdir -p out/$1; rm -f out/$1/*.jpg
(flock 9; scripts/gpu.sh node scripts/play.mjs out/$1 "$2" "$3" "${4:-6}" "$5" "${6:-960x540}" 2>&1 | grep -av '^$' | cut -c1-300 | tee out/$1/log.txt | tail -${LINES_OUT:-90}) 9>out/.card.lock
python3 - out/$1 <<'P'
import sys,glob,os
from PIL import Image,ImageDraw
d=sys.argv[1]; f=sorted(x for x in glob.glob(d+'/*.jpg') if 'sheet' not in x); n=len(f)
if n:
    k=max(1,-(-n//24)); f=f[::k]; n=len(f); c=3 if n<7 else 4; r=-(-n//c); w=2400//c; h=w*9//16; o=Image.new('RGB',(w*c,h*r)); q=ImageDraw.Draw(o)
    for i,x in enumerate(f): o.paste(Image.open(x).resize((w,h),Image.LANCZOS),(i%c*w,i//c*h)); q.text((i%c*w+6,i//c*h+4),os.path.basename(x)[:-4],fill=(255,240,200))
    o.save(d+'/sheet.jpg',quality=88)
P
