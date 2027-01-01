"""python3 -I src/living/film.py rec.json out.mp4 x0 z0 [metres wide, 120] [title]     the living morning from above, from what film.mjs wrote. Outlines to scale, not bodies."""
import json,sys,math,subprocess,os; import numpy as np; from PIL import Image,ImageDraw,ImageFont
R=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../..')); J=json.load(open(sys.argv[1])); OUT=sys.argv[2]; X0,Z0=float(sys.argv[3]),float(sys.argv[4]); WM=float(sys.argv[5]) if len(sys.argv)>5 else 120; TITLE=sys.argv[6] if len(sys.argv)>6 else ''
MW,PW,HT=960,320,720; S=MW/WM; X1,Z1=X0+WM,Z0+HT/S; P=lambda x,z:((x-X0)*S,(z-Z0)*S); FONT={}
def F(n):
    if n not in FONT: FONT[n]=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf'%('-Bold' if n<0 else ''),abs(n))
    return FONT[n]
d=np.load(R+'/parts/world/plants.npz',allow_pickle=True); w=json.load(open(R+'/parts/world/world.json')); H=np.load(R+'/parts/world/height.npy'); W=np.load(R+'/parts/world/pool.npy'); nm=d['names'][d['name']]; x,z,t,h=d['x'],-d['y'],d['trunk_cm'],d['height_m']
def ground(x0,z0,s,mw,ht):
    xs=x0+np.arange(mw)/s; zs=z0+np.arange(ht)/s; I=np.clip(((xs+170)*4).round().astype(int),0,H.shape[1]-1); K=np.clip(((-zs+112)*4).round().astype(int),0,H.shape[0]-1); hh=H[np.ix_(K,I)]; ww=W[np.ix_(np.minimum(K//2,W.shape[0]-1),np.minimum(I//2,W.shape[1]-1))]; c=np.stack([np.clip(k+(hh-3)*9,90,250) for k in(206,201,180)],-1); c[ww>hh]=(143,176,203); return Image.fromarray(c.astype('u1'))
bg=ground(X0,Z0,S,MW,HT); g=ImageDraw.Draw(bg,'RGBA'); st=np.array([n.rsplit('_',2)[1] if n.count('_')>1 else '' for n in nm]); see=(x>X0-3)&(x<X1+3)&(z>Z0-3)&(z<Z1+3)
for k in np.where(see&np.isin(st,('young','shrub')))[0]: a=P(x[k],z[k]); r=(.3+.2*h[k])*S; g.ellipse([a[0]-r,a[1]-r,a[0]+r,a[1]+r],fill=(110,150,70,40))
pp=np.array(w['walk']['points'])*[1,-1]; g.line([P(*q) for q in pp],fill=(240,222,176,170),width=int(1.8*S))
for k in np.where(see&(t>8))[0]:
    if 'deadwood_thin' in nm[k]: continue
    a=P(x[k],z[k]); r=max(t[k]/200*S,2); g.ellipse([a[0]-r,a[1]-r,a[0]+r,a[1]+r],fill=(58,46,36,255) if t[k]>20 else (120,100,70,255))
s2=300/340; small=ground(-170,-68,s2,300,int(210*s2)); q=ImageDraw.Draw(small); q.line([((a+170)*s2,(b+68)*s2) for a,b in pp],fill=(240,222,176),width=2); q.rectangle([(X0+170)*s2,(Z0+68)*s2,(X1+170)*s2,(Z1+68)*s2],outline=(60,60,60))
COL=[(66,122,74),(196,160,40),(230,130,30),(218,84,40),(190,20,40)]; NAME=['calm','notices','watches','moves away','flees']; HUNT=(92,34,116); DEAD=(90,80,76); what={'trex':'Tyrannosaurus','edmonto':'Edmontosaurus','edmonto_young':'young Edmontosaurus','thescelo':'Thescelosaurus','trike':'Triceratops','trike_young':'young Triceratops','ornitho':'ornithomimid','anzu':'Anzu','ankylo':'Ankylosaurus','pachy':'Pachycephalosaurus'}; DOT={'bird':(240,240,240),'shorebird':(250,250,255),'lizard':(200,150,60),'mammal':(150,100,60),'turtle':(40,90,60),'croc':(40,70,40),'champso':(40,70,40),'softshell':(60,100,70),'frog':(90,170,60),'midges':(180,180,160)}
def wrap(s,n):
    o=[''];
    for k in s.split():
        if len(o[-1])+len(k)+1>n and o[-1]: o.append(k)
        else: o[-1]=(o[-1]+' '+k).strip()
    return o
ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','%dx%d'%(MW+PW,HT),'-r',str(J['fps']),'-i','-','-c:v','libx264','-crf','19','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',OUT],stdin=subprocess.PIPE); words={}; wi=0; place={}; shot=[int(q) for q in os.environ.get('STILLS','').split(',') if q]; only=os.environ.get('ONLY'); T0=J['rows'][0][0]
for fi,(T,vx,vz,face,wind,ws,L,need,act) in enumerate(J['rows']):
    while wi<len(J['words']) and J['words'][wi][0]<=fi: words[J['words'][wi][1]]=J['words'][wi][2]; wi+=1
    if only and fi not in shot: continue
    im=bg.copy(); g=ImageDraw.Draw(im,'RGBA'); big=[q for q in L if J['kinds'][q[0]]['kg']>90]; ins=small.copy(); gi=ImageDraw.Draw(ins)
    # what they can see: the hunter always, plant eaters while the head is up
    for i,X,Z,tn,v,step,up,_,_ in big:
        k=J['kinds'][i]; tx=k['kind']=='trex'
        if step==9 or not up: continue
        a=P(X-math.sin(tn)*k['snout']*.8,Z-math.cos(tn)*k['snout']*.8); r=(34 if tx else 11)*S; mid=-90-math.degrees(tn); g.pieslice([a[0]-r,a[1]-r,a[0]+r,a[1]+r],mid-k['view']/2,mid+k['view']/2,fill=(120,50,150,38) if tx else (255,255,255,26))
    for i,X,Z,tn,v,step,up,fl,_ in L:
        k=J['kinds'][i]
        if k['kg']>90: continue
        a=P(X,Z); r=3 if k['kind']!='midges' else 5; g.ellipse([a[0]-r,a[1]-r,a[0]+r,a[1]+r],fill=DOT.get(k['kind'],(200,200,200))+((90,) if k['kind']=='midges' else (255,)),outline=(40,40,40,120))
    for i,X,Z,tn,v,step,up,_,tail in big:
        k=J['kinds'][i]; f=np.array([-math.sin(tn),-math.cos(tn)]); r=np.array([-f[1],f[0]]); q=np.array([X,Z]); wd=k['wide']; c=DEAD if step==9 else HUNT if k['kind']=='trex' else COL[step]; b=-k['tail']*np.array([math.sin(tn+tail)*-1,math.cos(tn+tail)*-1])
        o=[q+f*u+r*w for u,w in k['line']]+[q+f*u-r*w for u,w in reversed(k['line'])]; g.polygon([P(*p) for p in o],fill=c+(240,),outline=(20,20,20,255)); e=((X+170)*s2,(Z+68)*s2); n=3 if k['kind']=='trex' else 2; gi.ellipse([e[0]-n,e[1]-n,e[0]+n,e[1]+n],fill=c)
    a=P(vx,vz); f=(-math.sin(face)*14,-math.cos(face)*14); g.line([a[0],a[1],a[0]+f[0],a[1]+f[1]],fill=(20,90,200,255),width=3); g.ellipse([a[0]-6,a[1]-6,a[0]+6,a[1]+6],fill=(20,90,200,255),outline=(255,255,255,255),width=2); g.text((a[0]+9,a[1]-7),'visitor',fill=(10,60,150),font=F(-13),stroke_width=2,stroke_fill=(255,255,255,200)); e=((vx+170)*s2,(vz+68)*s2); gi.ellipse([e[0]-3,e[1]-3,e[0]+3,e[1]+3],fill=(20,90,200),outline=(255,255,255))
    # reasons: hunter first, then the most excited; a sentence that already stands near is not written twice
    used=[(a[0]-10,a[1]-12,a[0]+70,a[1]+12)]; said=[]
    for i,X,Z,tn,v,step,up,_,_ in sorted(big,key=lambda q:(J['kinds'][q[0]]['kind']!='trex',-q[5] if q[5]<9 else -3.5,-J['kinds'][q[0]]['kg'])):
        k=J['kinds'][i]; s=words.get(i,''); a=P(X,Z); key=''.join(c for c in s if not c.isdigit())
        if not (-20<a[0]<MW+20 and -20<a[1]<HT+20) or any(key==u and math.hypot(X-p,Z-q)<22 for u,p,q in said): continue
        tx=k['kind']=='trex'; font=F(-14) if tx else F(12); l=[what[k['kind']]] if tx or step==9 else []; l+=wrap(s,30); lh=17 if tx else 15; ww=max(font.getlength(u) for u in l)+8; hh=lh*len(l)+5; best=None
        for n,(ox,oy) in enumerate([place.get(i,(16,-hh-14)),(16,-hh-14),(16,14),(-ww-16,-hh-14),(-ww-16,14),(34,-hh/2),(-ww-34,-hh/2),(-ww/2,-hh-44),(-ww/2,44),(50,-hh-60),(-ww-50,60),(50,60),(-ww-50,-hh-60)]):
            bx=(min(max(a[0]+ox,2),MW-ww-2),min(max(a[1]+oy,2),HT-hh-2)); bx=(*bx,bx[0]+ww,bx[1]+hh); bad=sum(max(0,min(bx[2],u[2])-max(bx[0],u[0]))*max(0,min(bx[3],u[3])-max(bx[1],u[1])) for u in used)+(0 if n==0 else 60)
            if best is None or bad<best[0]: best=(bad,bx,(ox,oy))
        if best[0]>900 and not tx and step<3: place.pop(i,None); continue
        bx=best[1]; place[i]=best[2]; used.append(bx); said.append((key,X,Z)); g.line([a[0],a[1],min(max(a[0],bx[0]),bx[2]),min(max(a[1],bx[1]),bx[3])],fill=(30,30,30,150)); g.rectangle(bx,fill=(255,253,246,226),outline=(HUNT if tx else DEAD if step==9 else COL[step])+(255,),width=2 if tx else 1)
        for n,u in enumerate(l): g.text((bx[0]+4,bx[1]+2+n*lh),u,fill=(20,20,20),font=font)
    k=(MW-24-10*S,HT-22); g.line([k[0],k[1],k[0]+10*S,k[1]],fill=(30,30,30),width=3); g.text((k[0],k[1]-17),'10 m',fill=(30,30,30),font=F(12),stroke_width=2,stroke_fill=(255,255,255,180))
    full=Image.new('RGB',(MW+PW,HT),(24,26,24)); full.paste(im,(0,0)); g=ImageDraw.Draw(full); X=MW+10; y=12; g.text((X,y),TITLE or 'A living morning',fill=(240,240,230),font=F(-17)); y+=24; g.text((X,y),'Nothing here is scripted. Outlines,',fill=(170,170,160),font=F(12)); y+=15; g.text((X,y),'to scale, are stand-ins, not bodies.',fill=(170,170,160),font=F(12)); y+=24
    g.text((X,y),'minute %d:%02d'%(T//60,T%60),fill=(255,255,255),font=F(-28)); g.text((X+200,y+10),'%gx speed'%J['speed'],fill=(170,170,160),font=F(13)); y+=44; full.paste(ins,(X,y)); y+=ins.size[1]+12
    c=(X+34,y+30); f=(-math.sin(wind)*24,-math.cos(wind)*24); g.ellipse([c[0]-29,c[1]-29,c[0]+29,c[1]+29],outline=(120,130,140)); g.line([c[0]-f[0],c[1]-f[1],c[0]+f[0],c[1]+f[1]],fill=(150,200,240),width=3); r=(-f[1]/24,f[0]/24); e=(c[0]+f[0],c[1]+f[1]); g.polygon([e,(e[0]-f[0]*.4+r[0]*7,e[1]-f[1]*.4+r[1]*7),(e[0]-f[0]*.4-r[0]*7,e[1]-f[1]*.4-r[1]*7)],fill=(150,200,240)); g.text((X+74,y+12),'wind blows this way',fill=(210,215,220),font=F(13)); g.text((X+74,y+30),'%.1f m/s, carries smells'%ws,fill=(170,175,180),font=F(12)); y+=72
    g.text((X,y),'Tyrannosaurus',fill=(214,170,232),font=F(-14)); y+=20
    if act:
        for n,(s,u) in enumerate(zip(('hunger','thirst','tired','breath'),need)): g.text((X,y),s,fill=(200,200,190),font=F(12)); g.rectangle([X+62,y+3,X+300,y+11],outline=(90,90,84)); g.rectangle([X+62,y+3,X+62+238*u,y+11],fill=(160,100,190) if n<3 else (110,170,220)); y+=17
    else: g.text((X,y),'not on this land now',fill=(200,200,190),font=F(12)); y+=68
    y+=10; g.text((X,y),'what happened',fill=(200,200,190),font=F(-13)); y+=18
    for s in [q for q in J['news'] if q[0]<=T][-7:]: g.text((X,y),('%d:%02d  %s: %s %s'%(s[0]//60,s[0]%60,s[2],s[1],s[3] if s[3]!='visitor' else 'the visitor'))[:44],fill=(180,190,180),font=F(12)); y+=16
    for i,(cc,n) in enumerate(zip(COL+[HUNT],NAME+['hunter'])): g.rectangle([X+(i%3)*102,HT-40+(i//3)*18,X+10+(i%3)*102,HT-30+(i//3)*18],fill=cc); g.text((X+14+(i%3)*102,HT-42+(i//3)*18),n,fill=(210,210,200),font=F(11))
    if fi in shot: full.save(OUT.replace('.mp4','_%d.png'%fi))
    if not only: ff.stdin.write(full.tobytes())
ff.stdin.close(); ff.wait(); print(OUT)
