#!/usr/bin/env python3
"""Short film out of a filmed day: cut.py <folder of film.mjs with STEMS=1> <out.mp4> <cuts.txt>
cuts.txt, one line per piece:   start end [name]      seconds in the filmed day
                    or          music <file> <from second> <gain dB> [at second of the film] [until second]
Pieces are joined by a blink of the eye (4 pictures closing, 5 opening), not by a visible cut. The world's own sound (world.wav) runs over each join for .35 s;
music comes from the music files themselves, so that it does not jump with the pieces."""
import subprocess, sys, tempfile, numpy as np, os
R, FPS = 48000, 30
folder, out, cuts = sys.argv[1:4]
pieces, tunes = [], []
for l in open(cuts):
    w = l.split('#')[0].split()
    if not w: continue
    if w[0] == 'music': tunes.append((w[1], float(w[2]), float(w[3]), float(w[4]) if len(w) > 4 else 0., float(w[5]) if len(w) > 5 else 1e9))
    else: pieces.append((round(float(w[0]) * FPS), round(float(w[1]) * FPS)))
def wav(p, ss=0): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(ss), '-i', p, '-f', 'f32le', '-ar', str(R), '-ac', '2', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)
world = wav(os.path.join(folder, 'world.wav')); total = sum(b - a for a, b in pieces); n = int(total / FPS * R); mix = np.zeros((n + R, 2), np.float32); over = int(.35 * R)
at = 0; marks = []
for i, (a, b) in enumerate(pieces):
    s0, s1 = int(a / FPS * R), int(b / FPS * R); pre = min(over, s0) if i else 0; post = min(over, len(world) - s1)
    x = world[s0 - pre:s1 + post].copy(); up = pre + over if i else int(.05 * R); ramp = np.sin(np.linspace(0, np.pi / 2, up))[:, None]; x[:up] *= ramp
    dn = over + max(post, 1); dn = min(dn, len(x)); x[-dn:] *= np.cos(np.linspace(0, np.pi / 2, dn))[:, None]
    o = int(at / FPS * R) - pre; e = min(len(mix), o + len(x)); mix[o:e] += x[:e - o]; at += b - a; marks.append(at)
for f, ss, db, t, end in tunes:
    m = wav(f, ss) * 10 ** (db / 20); o = int(t * R); e = int(min(len(mix), o + len(m), end * R)); m = m[:e - o].copy(); k = min(int(1.2 * R), len(m)); m[:k] *= np.linspace(0, 1, k)[:, None]; k = min(int(1.8 * R), len(m)); m[-k:] *= np.linspace(1, 0, k)[:, None]
    # the music steps back where the world is loud
    env = np.sqrt(np.convolve((mix[o:e] ** 2).mean(1), np.ones(R // 5) / (R // 5), 'same') + 1e-9); m *= (1 / (1 + (env / .16) ** 2) ** .35)[:, None]; mix[o:e] += m
mix = mix[:n]; k = int(1.6 * R); mix[-k:] *= np.linspace(1, 0, k)[:, None]
tmp = out + '.wav'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', 'pipe:0', '-af', 'loudnorm=I=-15:TP=-1.5:LRA=14', '-ar', str(R), tmp], input=mix.tobytes(), check=True)
# picture: each piece by itself with its half of the blink (4 pictures closing, 5 opening), then all in a row
tmpd = tempfile.mkdtemp(dir=os.path.dirname(os.path.abspath(out))); names = []
for i, (a, b) in enumerate(pieces):
    n_, f = b - a, []
    f.append('fade=t=in:s=0:n=14' if i == 0 else 'fade=t=in:s=0:n=5'); f.append(f'fade=t=out:s={n_ - 36}:n=36' if i == len(pieces) - 1 else f'fade=t=out:s={n_ - 4}:n=4')
    name = os.path.join(tmpd, f'{i:03d}.mkv'); names.append(name)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{max(0, a / FPS - .5 / FPS):.4f}', '-i', os.path.join(folder, 'picture.mp4'), '-frames:v', str(n_), '-vf', ','.join(f), '-an', '-c:v', 'libx264', '-crf', '8', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', name], check=True)
lst = os.path.join(tmpd, 'list.txt'); open(lst, 'w').write(''.join(f"file '{n}'\n" for n in names))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-r', str(FPS), '-i', lst, '-i', tmp, '-r', str(FPS), '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', out], check=True)
for f in names + [lst]: os.remove(f)
os.rmdir(tmpd)
os.remove(tmp); print(f'{total / FPS:.1f} s, {len(pieces)} pieces')
