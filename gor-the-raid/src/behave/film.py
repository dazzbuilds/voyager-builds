"""python3 src/behave/film.py out/mind/dash.json out/mind/dash_map.mp4 [x0 z0 x1 z1] [from to]     the map from above as a film, from what check.mjs wrote. Bodies are only outlines."""
import json,sys,math,subprocess,os; import numpy as np; from PIL import Image,ImageDraw,ImageFont
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'../../../..')); J=json.load(open(sys.argv[1])); OUT=sys.argv[2]; X0,Z0,X1,Z1=map(float,sys.argv[3:7]) if len(sys.argv)>6 else (-112,6,-24,72); A,B=(float(sys.argv[7]),float(sys.argv[8])) if len(sys.argv)>8 else (0,1e9)
MW,PW,HT=960,320,720; S=min(MW/(X1-X0),HT/(Z1-Z0)); P=lambda x,z:((x-X0)*S,(z-Z0)*S); F=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf'%('-Bold' if n<0 else ''),abs(n))
d=np.load(R+'/parts/world/plants.npz',allow_pickle=True); w=json.load(open(R+'/parts/world/world.json')); H=np.load(R+'/parts/world/height.npy'); W=np.load(R+'/parts/world/pool.npy'); nm=d['names'][d['name']]; x,z,t,h=d['x'],-d['y'],d['trunk_cm'],d['height_m']
xs=X0+np.arange(MW)/S; zs=Z0+np.arange(HT)/S; I=np.clip(((xs+170)*4).round().astype(int),0,H.shape[1]-1); K=np.clip(((-zs+112)*4).round().astype(int),0,H.shape[0]-1); hh=H[np.ix_(K,I)]; ww=W[np.ix_(np.minimum(K//2,W.shape[0]-1),np.minimum(I//2,W.shape[1]-1))]; c=np.stack([np.clip(k+(hh-3)*9,90,250) for k in(202,196,172)],-1); c[ww>hh]=(140,172,200); bg=Image.fromarray(c.astype('u1')); g=ImageDraw.Draw(bg,'RGBA'); st=np.array([n.rsplit('_',2)[1] for n in nm]); see=(x>X0-3)&(x<X1+3)&(z>Z0-3)&(z<Z1+3)
for k in np.where(see&np.isin(st,('young','shrub')))[0]: a=P(x[k],z[k]); r=(.3+.2*h[k])*S; g.ellipse([a[0]-r,a[1]-r,a[0]+r,a[1]+r],fill=(110,150,70,46))
pp=np.array(w['walk']['points'])*[1,-1]; g.line([P(*q) for q in pp],fill=(236,214,160,190),width=int(2.2*S))
for k in np.where(see&(t>8))[0]:
    if 'deadwood_thin' in nm[k]: continue
    a=P(x[k],z[k]); r=max(t[k]/200*S,2); g.ellipse([a[0]-r,a[1]-r,a[0]+r,a[1]+r],fill=(58,46,36,255) if t[k]>20 else (120,100,70,255))
for m in range(0,291,10):
    a=P(*pp[m]); 
    if 0<a[0]<MW and 0<a[1]<HT: g.text((a[0]-8,a[1]-6),str(m),fill=(130,90,20),font=F(11))
COL=[(70,120,70),(214,170,40),(232,130,30),(214,80,40),(180,20,40)]; NAME=['calm','notices','watches','moves away','flees']; what={'trex':'Tyrannosaurus','edmonto':'Edmontosaurus','edmonto_young':'young Edmontosaurus','thescelo':'Thescelosaurus','bird':'bird','mammal':'small mammal','lizard':'lizard','trike':'Triceratops','ornitho':'Ornithomimus'}
ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','%dx%d'%(MW+PW,HT),'-r','15','-i','-','-c:v','libx264','-crf','20','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',OUT],stdin=subprocess.PIPE); stills=[float(q) for q in os.environ.get('STILLS','').split(',') if q]; prints=[]; si=0; ti=0; fallen={}; prev=None
for row in J['rows']:
    T,vx,vz,DT,sil,L=row
    while si<len(J['steps']) and J['steps'][si][0]<=T: prints.append(J['steps'][si]); si+=1
    while ti<len(J['trunks']) and J['trunks'][ti][0]<=T: q=J['trunks'][ti]; fallen[(q[2]['x'],q[2]['z'])]=(q[0],q[2]); ti+=1
    v=(vx-prev[0],vz-prev[1]) if prev else (0,0); prev=(vx,vz)
    if T<A or T>B: continue
    im=bg.copy(); g=ImageDraw.Draw(im,'RGBA')
    for s in prints: a=P(s[2],s[3]); r=max(1.3,s[5]*.5*S); f=(-math.sin(s[4])*r,-math.cos(s[4])*r); g.line([a[0]-f[0]*.5,a[1]-f[1]*.5,a[0]+f[0]*.5,a[1]+f[1]*.5],fill=(60,40,30,150),width=max(2,int(r*.9)))
    if DT is not None:
        for X,Z,cm in J['stems']:
            a=P(X,Z)
            if (X,Z) in fallen: t0,q=fallen[(X,Z)]; k=min(1,(T-t0)/.9); l=7*S*k*math.sin(math.radians(q['to'])); e=(a[0]+q['dx']*l,a[1]+q['dz']*l); g.line([*a,*e],fill=(150,60,30,230),width=3); g.ellipse([e[0]-1.1*S,e[1]-1.1*S,e[0]+1.1*S,e[1]+1.1*S],fill=(110,150,60,120))
            else: r=1.1*S; g.ellipse([a[0]-r,a[1]-r,a[0]+r,a[1]+r],fill=(90,140,50,110)); g.ellipse([a[0]-3,a[1]-3,a[0]+3,a[1]+3],fill=(170,70,30,255))
    names={}
    for i,X,Z,tn,sp,step,clip,up in L:
        k=J['kinds'][i]; f=np.array([-math.sin(tn),-math.cos(tn)]); r=np.array([-f[1],f[0]]); q=np.array([X,Z]); wd=k['wide']; c=(60,20,70) if k['kind']=='trex' else COL[step]
        if k['snout']<.5: a=P(X,Z); g.ellipse([a[0]-4,a[1]-4,a[0]+4,a[1]+4],fill=c+(255,)); 
        else:
            o=[q+f*k['snout'],q+f*k['snout']*.86+r*wd*.4,q+f*k['front']*1.05+r*wd*.55,q+f*k['front']*.6+r*wd,q+r*wd*.9,q-f*k['tail']*.3+r*wd*.45,q-f*k['tail'],q-f*k['tail']*.3-r*wd*.45,q-r*wd*.9,q+f*k['front']*.6-r*wd,q+f*k['front']*1.05-r*wd*.55,q+f*k['snout']*.86-r*wd*.4]; g.polygon([P(*p) for p in o],fill=c+(235,),outline=(20,20,20,255))
        names.setdefault((what.get(k['kind'],k['kind'])),[]).append((step,sp))
    a=P(vx,vz); hd=math.atan2(pp[np.argmin(np.hypot(*(pp-[vx,vz]).T))-0][1]-vz,0); g.ellipse([a[0]-6,a[1]-6,a[0]+6,a[1]+6],fill=(20,90,200,255),outline=(255,255,255,255),width=2); g.text((a[0]+9,a[1]-7),'visitor',fill=(10,60,150),font=F(-13))
    full=Image.new('RGB',(MW+PW,HT),(24,26,24)); full.paste(im,(0,0)); g=ImageDraw.Draw(full); y=16; g.text((MW+14,y),'Map from above, %s'%('station 12' if DT is not None else 'herd road'),fill=(235,235,225),font=F(-15)); y+=22; g.text((MW+14,y),'outlines are stand-ins, not bodies',fill=(230,170,90),font=F(12)); y+=30
    if DT is not None: g.text((MW+14,y),('%+.1f s'%DT) if DT>-50 else 'before',fill=(255,255,255),font=F(-34)); y+=42; g.text((MW+14,y),'0 = hunter crosses the way',fill=(170,170,160),font=F(12)); y+=26
    else: g.text((MW+14,y),'%.0f s'%T,fill=(255,255,255),font=F(-34)); y+=48
    g.text((MW+14,y),'silence of the wood',fill=(200,200,190),font=F(12)); y+=17; g.rectangle([MW+14,y,MW+300,y+9],outline=(120,120,110)); g.rectangle([MW+14,y,MW+14+286*sil,y+9],fill=(120,160,220)); y+=28
    for n,l in names.items():
        g.text((MW+14,y),n+(' x%d'%len(l) if len(l)>1 else ''),fill=(230,230,220),font=F(-13)); y+=17
        if n=='Tyrannosaurus': g.text((MW+24,y),'%.1f m/s = %.0f km/h'%(l[0][1],l[0][1]*3.6),fill=(200,160,210),font=F(13))
        else: m=max(l); g.text((MW+24,y),'%s, %.1f m/s'%(NAME[m[0]],m[1]),fill=COL[m[0]] if m[0] else (130,190,130),font=F(13))
        y+=23
    if DT is not None: y+=4; g.text((MW+14,y),'trunks down: %d of 13'%len(fallen),fill=(220,150,110),font=F(-13))
    for i,(cc,n) in enumerate(zip(COL,NAME)): g.rectangle([MW+14+(i%3)*98,HT-44+(i//3)*18,MW+24+(i%3)*98,HT-34+(i//3)*18],fill=cc); g.text((MW+28+(i%3)*98,HT-46+(i//3)*18),n,fill=(210,210,200),font=F(11))
    k=P(X1-13,Z1-2.5); full_=ImageDraw.Draw(full); full_.line([k[0]-0,k[1],k[0]+10*S,k[1]],fill=(30,30,30),width=3); full_.text((k[0],k[1]-16),'10 m',fill=(30,30,30),font=F(12))
    ff.stdin.write(full.tobytes()); q=DT if DT is not None else T
    for s_ in list(stills):
        if q>=s_>-50 and q<s_+.5: full.save(OUT.replace('.mp4','_%+.1f.png'%s_)); stills.remove(s_)
ff.stdin.close(); ff.wait(); print(OUT)
