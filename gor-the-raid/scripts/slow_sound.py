#!/usr/bin/env python3
# scripts/slow_sound.py <folder of the same scene at normal speed> <folder of the slow film> '<[[from,to,speed],..] as in PLACE.slow>' [pitch in the slow part .72]: the sound of the normal take, stretched in step with the slow picture, into <slow folder>/sound.wav (the recorded one is kept as sound_running.wav)
import json, os, subprocess, sys
import numpy as np
A, B, SL = sys.argv[1], sys.argv[2], json.loads(sys.argv[3]); PI = float(sys.argv[4]) if len(sys.argv) > 4 else .72; R = 48000
def read(f): return np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','2','-ar',str(R),'-']), np.float32).reshape(-1, 2)
def stretch(x, n, pitch): # to n samples
    t = len(x)/n; o = subprocess.run(['ffmpeg','-v','error','-f','f32le','-ac','2','-ar',str(R),'-i','-','-af',f'rubberband=tempo={t:.6f}:pitch={pitch}:transients=mixed:detector=compound:window=long','-f','f32le','-'],input=x.astype(np.float32).tobytes(),stdout=subprocess.PIPE,check=True).stdout
    y = np.frombuffer(o, np.float32).reshape(-1, 2); return np.pad(y, ((0, max(0, n-len(y))), (0, 0)))[:n]
S = lambda x: (lambda v: v*v*(3-2*v))(min(1, max(0, x)))
def speed(t):
    v = 1
    for a, b, k in SL: v = min(v, 1-(1-k)*S((t-a+.12)/.12)*S((b+.12-t)/.12))
    return v
src = read(A+'/sound.wav'); run = B+'/sound_running.wav'
if not os.path.exists(run) and os.path.exists(B+'/sound.wav'): os.rename(B+'/sound.wav', run)
total = int(float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',B+'/picture.mp4']))*R); film, w = [0.], 0.
while len(film) <= total*60/R: w += speed(w)/60; film.append(w)            # world second at every picture
film = np.array(film); at = lambda world: int(np.interp(world, film, np.arange(len(film)))*R/60)
cuts = [0.]
for a, b, k in SL: cuts += [a-.06, b+.06]
cuts = [c for c in cuts if c < film[-1]] + [min(film[-1], len(src)/R)]; out = np.zeros((total+R, 2), np.float32); F = int(.03*R)
for i, (a, b) in enumerate(zip(cuts, cuts[1:])):
    x = src[int(max(0, a-.0)*R):int(min(len(src)/R, b+.03)*R)]; n = at(b)-at(a)+F; y = (stretch(x, n, PI) if i % 2 else np.pad(x, ((0, max(0, n-len(x))), (0, 0)))[:n]).copy()
    r = np.linspace(0, 1, F)[:, None]**.5
    if i: y[:F] *= r
    if i < len(cuts)-2: y[-F:] *= r[::-1]
    out[at(a):at(a)+len(y)] += y[:len(out)-at(a)]
out = out[:total]; subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ac','2','-ar',str(R),'-i','-','-c:a','pcm_f32le',B+'/sound.wav'],input=out.tobytes(),check=True); print(B, 'film', round(total/R, 2), 's, world', round(film[-1], 2), 's, cuts at', [round(at(c)/R, 2) for c in cuts])
