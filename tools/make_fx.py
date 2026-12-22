# make_fx.py v1.0 - the ship's laser shots (made here from scratch) and the deeper blasts (Brutal Doom's explosions, slowed, with the bass lifted).
# python -I tools/make_fx.py <unpacked Brutal Doom pk3>  ->  public/snd/laser1.mp3, laser2.mp3, boom_deep1.mp3, boom_deep2.mp3, and their names in snd/index.json
import sys, os, json, wave, subprocess
import numpy as np
pk3, root = sys.argv[1], os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
snd, SR = os.path.join(root, 'public', 'snd'), 44100
def ff(*a): subprocess.run(['ffmpeg', '-y', '-v', 'error', '-threads', '4', *a], check=True)
def laser(name, hi, lo, secs, seed):                        # a tone that drops fast, two voices a little apart, a click on the front, one short echo
    t = np.arange(int(SR * secs)) / SR; f = lo + (hi - lo) * np.exp(-t * 26); ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sign(np.sin(ph)) * .35 + np.sin(ph * 1.008) * .45 + np.sin(ph * 2.02) * .2 * np.exp(-t * 30)
    x += np.random.default_rng(seed).uniform(-1, 1, t.size) * np.exp(-t * 400) * .7
    x *= np.minimum(1, t * 2000) * np.exp(-t * 17) * np.clip((secs - t) * 60, 0, 1)
    d = int(SR * .045); x[d:] += x[:-d] * .22; x *= .85 / np.abs(x).max()
    tmp = os.path.join(snd, name + '.wav')
    with wave.open(tmp, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
    ff('-i', tmp, '-b:a', '96k', os.path.join(snd, name + '.mp3')); os.remove(tmp)
laser('laser1', 2600, 240, .24, 1); laser('laser2', 2350, 210, .24, 2)
for name, src in (('boom_deep1', 'Explode3.ogg'), ('boom_deep2', 'Explode4.ogg')):
    ff('-i', os.path.join(pk3, 'SOUNDS', 'COMBAT', 'EXPLOSIONS', src), '-ac', '1', '-af', f'aresample={SR},asetrate={SR}*0.68,aresample={SR},bass=g=9:f=90,alimiter=limit=0.95', '-b:a', '96k', os.path.join(snd, name + '.mp3'))
p = os.path.join(snd, 'index.json'); L = json.load(open(p)); L = sorted(set(L) | {'laser1', 'laser2', 'boom_deep1', 'boom_deep2'}); open(p, 'w').write(json.dumps(L))
