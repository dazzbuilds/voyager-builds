"""scripts q.sh python3 src/sound/check.py <folder made by check.mjs>   measures what check.mjs rendered: loudness per station, true peak, clicks, gaps, direction, foot timing, doubled voices; pictures of five moments."""
import sys,os,json,wave,numpy as np
from scipy import signal
D=sys.argv[1]; C=343.
def read(f):
    with wave.open(f) as w: sr=w.getframerate(); x=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).astype(float)/32768
    return sr,x
def kw(x,sr):
    """K weighting of BS.1770, coefficients by the usual analog prototype"""
    def biq(kind,f,Q,G=0):
        K=np.tan(np.pi*f/sr); 
        if kind=='shelf':
            Vh=10**(G/20); Vb=Vh**0.4996667741545416; a0=1+K/Q+K*K; return [(Vh+Vb*K/Q+K*K)/a0,2*(K*K-Vh)/a0,(Vh-Vb*K/Q+K*K)/a0],[1,2*(K*K-1)/a0,(1-K/Q+K*K)/a0]
        a0=1+K/Q+K*K; return [1,-2,1],[1,2*(K*K-1)/a0,(1-K/Q+K*K)/a0]
    for b,a in (biq('shelf',1681.97,.7071752,3.999843),biq('hp',38.135,.5003270)): x=signal.lfilter(b,a,x,axis=0)
    return x
def lufs(y): return -0.691+10*np.log10(np.mean(y**2,0).sum()+1e-12)
def blocks(y,sr,win,hop):
    n,h=int(win*sr),int(hop*sr); c=np.r_[0,np.cumsum((y**2).sum(1))]; i=np.arange(0,len(y)-n+1,h); return i/sr, -0.691+10*np.log10((c[i+n]-c[i])/n+1e-12)
def truepeak(x): return 20*np.log10(max(np.abs(signal.resample_poly(x[a:a+960000],4,1,axis=0)).max() for a in range(0,len(x),960000))+1e-12)
def clicks(x,sr):
    """a jump between two samples that stands far out of the 20 ms around it"""
    out=[]
    for ch in range(2):
        d=np.abs(np.diff(x[:,ch],2)); n=int(.02*sr); c=np.r_[0,np.cumsum(d**2)]; lo=np.clip(np.arange(len(d))-n//2,0,len(d)-n); r=np.sqrt((c[lo+n]-c[lo])/n)
        bad=np.where((d>.25)&(d>12*r))[0]
        for i in bad:
            if not out or i-out[-1]>n: out.append(int(i))
    return sorted(out)
def wav_report(name):
    sr,x=read(f'{D}/{name}.wav'); tp=truepeak(x); ck=clicks(x,sr); t,l=blocks(x,sr,.1,.05); quiet=t[(l<-70)&(t>2.5)&(t<len(x)/sr-.5)]
    print(f'{name}: {len(x)/sr:.1f} s, whole {lufs(kw(x,sr)):.1f} LUFS, true peak {tp:.2f} dB, clicks {len(ck)} {[round(i/sr,2) for i in ck[:6]]}, silent 100 ms windows after the fade in {len(quiet)}, quietest {l[t>2.5].min():.1f} dB')
    return sr,x
if os.path.exists(f'{D}/parts.wav'):
    sr,x=wav_report('parts'); J=json.load(open(f'{D}/parts.json')); E=J['events']
    print('  foot sounds, the file laid over the output: ms from contact + flight:',[f[2] for f in J['fit']])
    for e in E:
        if e['label'] in ('left','right','ahead'):
            a=int((e['t']+e['d']/C)*sr); s=x[a:a+int(1.0*sr)]; L,R=np.sqrt((s**2).mean(0)); print(f"  {e['label']}: left - right = {20*np.log10(L/R):+.1f} dB")
    log=J['log']; bad=[l for l in log if l['kind'].startswith(('me_','step_walk','step_run')) and abs(l['t']-l['contact']-l['d']/C)>.02]
    print(f"  scheduled: {len(log)} sounds, foot sounds off by more than 20 ms: {len(bad)}")
if os.path.exists(f'{D}/walk.wav'):
    sr,x=wav_report('walk'); J=json.load(open(f'{D}/walk.json')); log=J['log']; track=np.array(J['track']); y=kw(x,sr)
    land=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/data/world/land.json'))); st=[(q['metre'],q['name'][:18]) for q in land['stations']]
    print('  station (metre +-5)      s   LUFS  loudest .4 s  quietest 3 s  true peak  L-R dB  loudest kinds')
    for m,name in st:
        sel=track[np.abs(track[:,1]-m)<=5]
        if not len(sel): continue
        a,b=max(2.5,sel[0,0]),sel[-1,0]
        if b-a<1: continue
        i,j=int(a*sr),int(b*sr); _,mo=blocks(y[i:j],sr,.4,.1); _,s3=blocks(y[i:j],sr,min(3,b-a),.5); s=x[i:j]
        kinds={}
        for l in log:
            if a<=l['t']<=b: kinds[l['kind']]=max(kinds.get(l['kind'],-99),l['db']+16)
        top=sorted(kinds.items(),key=lambda k:-k[1])[:3]
        print(f"  {m:3d} {name:18s} {b-a:4.0f} {lufs(y[i:j]):6.1f} {mo.max():8.1f} {s3.min():12.1f} {truepeak(s):10.1f} {10*np.log10((s[:,0]**2).mean()/(s[:,1]**2).mean()):+6.1f}   "+', '.join(f'{k} {v:.0f}' for k,v in top))
    feet=[l for l in log if l['kind'].startswith(('me_','step_walk','step_run'))]; off=np.array([(l['t']-l['contact']-l['d']/C)*1000 for l in feet])
    own=[s for s in J['steps'] if s['who']=='visitor']; mine=[l for l in feet if l['who']=='visitor']
    print(f"  foot sounds {len(feet)}: scheduled {np.abs(off).max() if len(off) else 0:.1f} ms at most from contact + flight; visitor steps {len(own)}, sounded {len(mine)}; animal steps {len(J['steps'])-len(own)}, sounded {len({(l['who'],l['contact']) for l in feet if l['who']!='visitor'})} contacts")
    # doubled voices: the same animal speaking twice at once
    V={}; dbl=0
    for l in sorted(log,key=lambda l:l['t']):
        if l['who'] and l['who']!='visitor' and not l['kind'].startswith(('step','hand','splash','mud','brush','drop')):
            if l['t']<V.get(l['who'],-1): dbl+=1
            V[l['who']]=l['t']+l['dur']
    from collections import Counter
    print('  voices of one animal overlapping:',dbl); print('  played:',dict(Counter(l['kind'].rstrip('_0123456789') for l in log).most_common()))
    # pictures
    from PIL import Image,ImageDraw
    def first(pred,default):
        for l in log:
            if pred(l): return l['t']
        return default
    moments=[('the nest: she notices (start)',2.0),('river window',None),('herd passes',first(lambda l:l['kind']=='step_walk_edmonto' and l['d']<25,60)-1),('pond',None),('far bank / chase place',None)]
    for k,m in ((1,42),(3,135),(4,227)):
        sel=track[np.abs(track[:,1]-m)<=3]; moments[k]=(moments[k][0],float(sel[0,0]) if len(sel) else 60*k)
    W,H=900,260; img=Image.new('RGB',(W,H*5),(0,0,0)); d=ImageDraw.Draw(img)
    for k,(label,t0) in enumerate(moments):
        i=int(max(0,t0)*sr); s=x[i:i+10*sr].mean(1); f,tt,S=signal.spectrogram(s,sr,nperseg=2048,noverlap=1536); S=10*np.log10(S+1e-14)
        fl=np.geomspace(30,15000,H-20); rows=np.array([np.interp(fl,f,S[:,c]) for c in range(S.shape[1])]).T[::-1]; v=np.clip((rows+115)/70,0,1)
        rgb=np.stack([np.clip(v*2.2,0,1),np.clip(v*1.8-.5,0,1),np.clip(np.where(v<.5,v*1.2,1.1-v*1.2)+np.maximum(0,v-.85)*5,0,1)],2)
        img.paste(Image.fromarray((rgb*255).astype(np.uint8)).resize((W,H-20)),(0,k*H+20)); d.text((6,k*H+4),f'{label}: from {t0:.1f} s, 10 s, 30 Hz (bottom) to 15 kHz, log',fill=(255,255,255))
        for hz in (100,1000,5000): yy=k*H+20+int((H-20)*(1-np.log(hz/30)/np.log(500))); d.line([(0,yy),(10,yy)],fill=(255,255,255)); d.text((14,yy-6),f'{hz}',fill=(200,200,200))
    img.save(f'{D}/spectrograms.png'); print('  pictures',f'{D}/spectrograms.png')
