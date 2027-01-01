"""python3 src/living/seemap.py out.png part.json [part.json ...]     map from above: share of time in which the visitor SEES nothing alive, per 10 m square (parts written by out/see.mjs)"""
import json,sys,os,collections; import numpy as np; from PIL import Image,ImageDraw,ImageFont
R=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../..')); OUT=sys.argv[1]; J=[json.load(open(f)) for f in sys.argv[2:]]
C=collections.defaultdict(lambda:collections.Counter()); WHY=collections.Counter()
for j in J:
    for k,c in j['cells'].items():
        for q in('t','still','none','noneStill','soon','den'): C[k][q]+=c[q]
        for w,s in c['why'].items(): C[k][w]+=s; WHY[w]+=s
n=sum(len(j['rows']) for j in J); X0,Z0,X1,Z1=-120,-45,105,142; S=6; W,H=int((X1-X0)*S)+330,int((Z1-Z0)*S); P=lambda x,z:((x-X0)*S,(z-Z0)*S)
hh=np.load(R+'/parts/world/height.npy'); pool=np.load(R+'/parts/world/pool.npy'); w=json.load(open(R+'/parts/world/world.json'))
xs=X0+np.arange(int((X1-X0)*S))/S; zs=Z0+np.arange(H)/S; I=np.clip(((xs+170)*4).round().astype(int),0,hh.shape[1]-1); K=np.clip(((-zs+112)*4).round().astype(int),0,hh.shape[0]-1); h=hh[np.ix_(K,I)]; ww=pool[np.ix_(np.minimum(K//2,pool.shape[0]-1),np.minimum(I//2,pool.shape[1]-1))]; c=np.stack([np.clip(k+(h-3)*7,120,245) for k in(214,210,194)],-1); c[ww>h]=(158,190,214)
im=Image.new('RGB',(W,H),(250,248,242)); im.paste(Image.fromarray(c.astype('u1')),(0,0)); g=ImageDraw.Draw(im,'RGBA'); F=lambda s,b=0:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf'%('-Bold' if b else ''),s)
# one hue, light to dark: the darker, the more often nothing is seen
ramp=[(255,245,235),(254,217,180),(253,174,107),(241,120,40),(190,70,10),(110,35,5)]; col=lambda v:ramp[min(5,int(v*6))]
for k,q in C.items():
    if q['t']<n*.4: continue
    a,b=map(int,k.split(',')); x,y=P(a*10,b*10); v=q['soon']/q['t']; g.rectangle([x+1,y+1,x+10*S-1,y+10*S-1],fill=col(v)+(205,)); t=f'{v*100:.0f}'; s=15; l=g.textlength(t,font=F(s,1)); g.text((x+5*S-l/2,y+4*S-12),t,font=F(s,1),fill=(255,255,255) if v>.5 else (60,40,30)); m=q['t']/n; t=f'{m:.0f} s'; l=g.textlength(t,font=F(11)); g.text((x+5*S-l/2,y+4*S+10),t,font=F(11),fill=(255,255,255) if v>.5 else (90,70,60))
pp=np.array(w['walk']['points'])*[1,-1]; g.line([P(*q) for q in pp],fill=(40,60,90,200),width=3)
x=int((X1-X0)*S)+18; y=18; T=sum(q['t'] for q in C.values()); N=sum(q['soon'] for q in C.values()); st=sum(q['still'] for q in C.values())
def say(t,s=14,b=0,c=(40,40,40),gap=6):
    global y; g.text((x,y),t,font=F(s,b),fill=c); y+=s+gap
say('Nothing alive in sight',20,1); say(f'{n} mornings of 15 minutes',14); say(f'large number: % of the time',13); say('small number: seconds a morning',13); say('a visitor spends in this square',13,gap=14)
for i,r in enumerate(ramp): g.rectangle([x,y,x+26,y+18],fill=r,outline=(120,110,100)); g.text((x+34,y+1),f'{i*100//6} to {(i+1)*100//6} %',font=F(13),fill=(40,40,40)); y+=22
y+=8; g.line([x,y+8,x+26,y+8],fill=(40,60,90),width=3); g.text((x+34,y),'the way',font=F(13),fill=(40,40,40)); y+=32; say(f'All squares: {N/T:.0%}',16,1,gap=12); say('Why nothing is seen',14,1)
for q,s in WHY.most_common(): 
    t=f'{s/N:.0%} {q}'; words=t.split(' '); line=''
    for u in words:
        if g.textlength(line+' '+u,font=F(12))>290: say(line,12,gap=3); line='    '+u
        else: line=(line+' '+u).strip() if line else u
    say(line,12,gap=7)
im.save(OUT); print(OUT,im.size,f'{N/T:.1%}',dict((k,round(v/N,3)) for k,v in WHY.most_common()))
