#!/usr/bin/env python3
# scripts/collage.py <plan.json>: 4K film in two rows. Top: reference picture, then the bare model (bare.mjs). Bottom: the same character in the game. plan = { "out", "still", "at", "seconds", "plate", "columns": [{ "ref": png|null, "until": s, "bare": mp4, "game": mp4, "from": s, "x": 0..1 middle of the cut-out, "slow": 1, "zoom": 1, "y": .5 }], "sound": [wav, from] }
import json, subprocess, sys
P = json.load(open(sys.argv[1])); D = P['seconds']; C = P['columns']; cmd, f, k = ['ffmpeg','-v','error','-y'], [], 0
for i, c in enumerate(C):
    cmd += ['-ss',str(c.get('bare_from',0)),'-t',str(D),'-i',c['bare']]; f.append(f'[{k}:v]scale=960:968,fps=60,setsar=1[b{i}]'); k += 1; top = f'b{i}'
    if c.get('ref'): cmd += ['-loop','1','-framerate','60','-t',str(c['until']+.5),'-i',c['ref']]; f.append(f'[{k}:v]split[p{i}][q{i}];[p{i}]scale=64:64:flags=area,gblur=sigma=12,scale=960:968:flags=bicubic[P{i}];[q{i}]scale=960:968:force_original_aspect_ratio={c.get("fit","increase")}:flags=lanczos,crop=min(iw\\,960):min(ih\\,968)[Q{i}]'); f.append(f"[P{i}][Q{i}]overlay=(W-w)/2:(H-h)/2,setsar=1,format=yuva420p,fade=t=out:st={c['until']}:d=0.4:alpha=1[r{i}]"); f.append(f'[b{i}][r{i}]overlay=eof_action=pass[t{i}]'); k += 1; top = f't{i}'
    z = c.get('zoom', 1); cmd += ['-ss',str(c['from']),'-t',str(D/c.get('slow',1)+.1),'-i',c['game']]
    f.append(f"[{k}:v]setpts={c.get('slow',1)}*(PTS-STARTPTS),fps=60,crop=ih*960/968/{z}:ih/{z}:(iw-ow)*{c.get('x',.5)}:(ih-oh)*{c.get('y',.5)},scale=960:968:flags=lanczos,setsar=1,tpad=stop_mode=clone:stop_duration=9[g{i}]"); k += 1
    f.append(f'[{top}]trim=duration={D}[T{i}]'); f.append(f'[g{i}]trim=duration={D}[G{i}]')
n = len(C); f.append(''.join(f'[T{i}]' for i in range(n))+f'hstack={n}[A]'); f.append(''.join(f'[G{i}]' for i in range(n))+f'hstack={n}[B]')
f.append(f'[A]pad=3840:2160:0:112:0x0b0d10[a]'); f.append('[a][B]overlay=0:1192[c]'); cmd += ['-loop','1','-framerate','60','-t',str(D),'-i',P['plate']]; f.append(f'[c][{k}:v]overlay=format=auto,format=yuv420p[v]'); k += 1
snd = []
if P.get('sound'): cmd += ['-ss',str(P['sound'][1]),'-t',str(D),'-i',P['sound'][0]]; f.append(f'[{k}:a]apad,atrim=duration={D},afade=t=in:d=0.4,afade=t=out:st={D-.8}:d=0.8,loudnorm=I=-16:TP=-2[a1]'); snd = ['-map','[a1]','-c:a','aac','-b:a','256k','-ar','48000']
subprocess.run(cmd+['-filter_complex_threads','4','-filter_complex',';'.join(f),'-map','[v]',*snd,'-t',str(D),'-r','60','-c:v','libx264','-crf',str(P.get('crf',16)),'-preset',P.get('preset','medium'),'-threads','10','-rc-lookahead','20','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-movflags','+faststart',P['out']],check=True)
if P.get('still'): subprocess.run(['ffmpeg','-v','error','-y','-ss',str(P['at']),'-i',P['out'],'-frames:v','1','-q:v','1',P['still']],check=True)
print(P['out'])
