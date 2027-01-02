#!/usr/bin/env python3
# scripts/join4k.py <plan.json>: one film of several recordings of teaser.mjs, hard cuts. plan = { "out": "x.mp4", "scenes": [{ "dir": "out/a", "from": .1, "to": 2.9, "words": true, "gain": 0 }], "end": { "png": "out/plates/name.png", "from": 12.5 }, "crf": 16, "loud": -14 }
# words: what the game wrote on the screen (ui/words.txt), at the moments it stood there. Sound: the game's own, every scene brought to about the same loudness first, 15 ms soft at the cuts
import json, os, re, subprocess, sys
P = json.load(open(sys.argv[1])); run = lambda c: subprocess.run(c, check=True); S = P['scenes']; W = P.get('width', 3840); T = str(P.get('threads', 12))
def loud(f, a, n):
    t = subprocess.run(['ffmpeg','-hide_banner','-nostats','-ss',str(a),'-t',str(n),'-i',f,'-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr; return float(re.findall(r'I:\s+(-?[\d.]+|-inf)', t)[-1])
cmd, f, k, total = ['ffmpeg','-v','error','-y'], [], 0, 0
for i, s in enumerate(S):
    n = s['to'] - s['from']; d = s['dir']; cmd += ['-ss',f"{s['from']:.4f}",'-t',f'{n:.4f}','-i',d+'/picture.mp4','-ss',f"{s['from']:.4f}",'-t',f'{n:.4f}','-i',d+'/sound.wav']; v, a = k, k+1; k += 2; last = f'{v}:v'
    if W != 3840: f.append(f'[{last}]scale={W}:-2:flags=area[s{i}]'); last = f's{i}'
    L = loud(d+'/sound.wav', s['from'], n); g = max(-12, min(24, -16 - L)) + s.get('gain', 0); print(d, 'loudness', L, 'gain', round(g, 1))
    if s.get('words') and os.path.exists(d+'/ui/words.txt'):
        for w in open(d+'/ui/words.txt'):
            if not w.strip(): continue
            name, x, y = w.split(); x, y = float(x) - s['from'], float(y) - s['from']
            if x >= n - .25 or y <= .2 or s.get('only') and name not in s['only']: continue
            if name in s.get('at', {}): x, y = (q - s['from'] for q in s['at'][name])
            cmd += ['-loop','1','-framerate','60','-t',f'{n:.3f}','-i',f'{d}/ui/{name}.png']; x = max(x, 0)
            B = s.get('big', 1); Z = f'crop=iw*.5:ih*.14:iw*.25:ih*.795,scale={W}*.5*{B}:-1:flags=lanczos' if B != 1 else f'scale={W}:-1:flags=lanczos'; f.append(f'[{k}:v]{Z},format=rgba,fade=t=in:st={x:.3f}:d=0.14:alpha=1,fade=t=out:st={y:.3f}:d=0.16:alpha=1[w{k}]'); f.append(f"[{last}][w{k}]overlay={"(W-w)/2:H*.865-h/2" if B != 1 else "0:0"}:format=auto[o{k}]"); last = f'o{k}'; k += 1
    f.append(f'[{last}]trim=duration={n:.4f},setpts=PTS-STARTPTS,fps=60,format=yuv420p[v{i}]'); f.append(f'[{a}:a]volume={g:.2f}dB,atrim=duration={n:.4f},asetpts=PTS-STARTPTS,afade=t=in:d=0.015,afade=t=out:st={n-.015:.4f}:d=0.015[a{i}]'); total += n
f.append(''.join(f'[v{i}][a{i}]' for i in range(len(S))) + f'concat=n={len(S)}:v=1:a=1[vc][ac]'); last = 'vc'
end = P.get('end')
if P.get('mark'): # the sponsor's mark, top right, until the title comes
    cmd += ['-i', P['mark']]; u = f":enable='lt(t,{end['from'] + .2})'" if end else ''
    f.append(f'[{k}:v]crop=1400:220:2440:40,scale=iw*{W}/3840:-1,format=yuva420p[m]'); f.append(f'[{last}][m]overlay={2440*W//3840}:{40*W//3840}{u}[vm]'); last = 'vm'; k += 1
if end: # one picture held in memory, not read anew sixty times a second
    n = total - end['from']; cmd += ['-framerate','60','-i',end['png']]
    f.append(f"[{k}:v]crop=1440:800:2400:380,scale=iw*{W}/3840:-1,format=yuva420p,loop=loop=-1:size=1,trim=duration={n + .1:.3f},setpts=PTS-STARTPTS,fade=t=in:st=0:d={end.get('in', .5)}:alpha=1,setpts=PTS+{end['from']}/TB[e]"); f.append(f"[{last}][e]overlay={2400*W//3840}:{380*W//3840}:eof_action=pass:enable='gte(t,{end['from']})'[ve]"); last = 've'; k += 1
f.append(f'[{last}]fade=t=out:st={total-P.get("out_fade", .05):.3f}:d={P.get("out_fade", .05)},format=yuv420p[v]'); f.append(f'[ac]afade=t=out:st={total-.3:.3f}:d=0.3[a]')
tmp = P['out'] + '.tmp.mp4'; cmd += ['-filter_complex_threads','4','-filter_complex',';'.join(f),'-map','[v]','-map','[a]','-t',f'{total:.4f}','-r','60','-c:v','libx264','-crf',str(P.get('crf', 16)),'-preset',P.get('preset','medium'),'-threads',T,'-rc-lookahead','20','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:a','pcm_s24le','-f','mov',tmp]; run(cmd)
L = loud(tmp, 0, total); G = P.get('loud', -14) - L; run(['ffmpeg','-v','error','-y','-i',tmp,'-c:v','copy','-af',f'volume={G:.2f}dB,alimiter=limit=0.7:attack=2:release=60:level=false','-c:a','aac','-b:a','256k','-ar','48000','-movflags','+faststart',P['out']]); os.remove(tmp)
print(P['out'], f'{total:.2f} s', 'loudness', loud(P['out'], 0, total), f"{os.path.getsize(P['out'])/1e6:.0f} MB")
