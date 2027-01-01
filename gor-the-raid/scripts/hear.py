"""scripts/hear.py <folder with day.wav, events.txt>: what a mixer would write down: loudness (LUFS-like, K-weighted) of every half minute and of every spoken line against what lies under it, peaks, clipping, holes of silence; picture of it all in hear.png"""
import sys, subprocess, numpy as np, os
from scipy.signal import lfilter
d = sys.argv[1]; raw = subprocess.run(['ffmpeg','-v','error','-i',d+'/day.wav','-f','f32le','-ar','48000','-'],capture_output=True).stdout; x = np.frombuffer(raw,np.float32).reshape(-1,2); R = 48000
b1,a1=[1.53512485958697,-2.69169618940638,1.19839281085285],[1,-1.69065929318241,.73248077421585]; b2,a2=[1,-2,1],[1,-1.99004745483398,.99007225036621]
k = lfilter(b2,a2,lfilter(b1,a1,x,axis=0),axis=0); h = 4800; n = len(k)//h; p = (k[:n*h]**2).reshape(n,h,2).mean(1).sum(1); L = lambda a,b: -0.691+10*np.log10(max(1e-9,p[max(0,int(a*10)):max(1,int(b*10))].mean()))
ev = [(float(l.split(' ',1)[0]), l.split(' ',1)[1]) for l in open(d+'/events.txt').read().split('\n') if l]
print(f'{len(x)/R:.0f} s, whole {L(0,1e6):.1f} LUFS, peak {20*np.log10(abs(x).max()+1e-9):.1f} dBFS, over 0 dB: {(abs(x)>1).sum()}')
print('every 15 s:', ' '.join(f'{L(t,t+15):.0f}' for t in range(0,int(len(x)/R),15)))
for t,e in ev:
    if e.startswith('SAY'):
        _,name,s = e.split(); s=float(s); q=p[int(t*10):int((t+s)*10)]; top=-0.691+10*np.log10(np.percentile(q,75)+1e-9); under=-0.691+10*np.log10(min(np.percentile(p[max(0,int(t*10)-15):max(1,int(t*10))],50), np.percentile(p[int((t+s)*10)+3:int((t+s)*10)+18],50) if int((t+s)*10)+18<n else 9)+1e-9); print(f'{t:7.1f} {name:11s} voice {top:6.1f}  under it {under:6.1f}  stands out by {top-under:5.1f}' + ('   <-- drowned' if top-under<5 else ''))
    else: print(f'{t:7.1f} {e:22s} loud now {L(t,t+1.2):6.1f}, before {L(t-1.5,t-.1):6.1f}')
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from scipy.signal import spectrogram
f,t,S = spectrogram(x.mean(1),R,nperseg=4096,noverlap=0); f1,ax=plt.subplots(2,1,figsize=(24,9),sharex=True,gridspec_kw={'height_ratios':[1,2]}); ax[0].plot(np.arange(n)/10,-0.691+10*np.log10(p+1e-9),lw=.6); ax[0].set_ylim(-60,0); ax[0].grid(alpha=.3)
for q,e in ev: ax[0].text(q,-3 if not e.startswith('SAY') else -55,e.replace('SAY ',''),rotation=90,fontsize=7,va='top' if not e.startswith('SAY') else 'bottom')
ax[1].pcolormesh(t,f,10*np.log10(S+1e-12),vmin=-110,vmax=-35,cmap='magma'); ax[1].set_yscale('symlog',linthresh=200); ax[1].set_ylim(30,16000); plt.tight_layout(); plt.savefig(d+'/hear.png',dpi=80)
