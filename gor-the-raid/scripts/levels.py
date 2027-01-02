# python3 scripts/levels.py <film or sound...>: loudness (dB) of every half second, to see gaps and jumps
import sys, subprocess, numpy as np
for f in sys.argv[1:]:
    d = np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','1','-ar','48000','-']), np.float32); print(f, ' '.join('%.0f' % (20*np.log10(np.sqrt((d[i:i+24000]**2).mean())+1e-9)) for i in range(0, len(d), 24000)))
