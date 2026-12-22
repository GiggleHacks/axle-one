# build_duke.py v1.0 - Duke's Mighty Boot and one-liners (Brutal Duke Nukem 3D), and the kick sounds (Brutal Doom).
# python -I tools/build_duke.py <unpacked Brutal Doom pk3> <folder with the unpacked Duke pk3s>  ->  public/tex/kick.png, src/kickdata.js, public/snd/bd_kick*.mp3, dk_*.mp3
import sys, os, json, struct, subprocess
from PIL import Image
pk3, duke, root = sys.argv[1], sys.argv[2], os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
snd = os.path.join(root, 'public', 'snd')
idx = {f.split('.')[0].upper(): os.path.join(r, f) for d in (os.path.join(duke, 'DarkBlueMarineLegs'), os.path.join(duke, 'DukeNukemTaunts'), os.path.join(pk3, 'SOUNDS', 'COMBAT', 'MELEE')) for r, _, fs in os.walk(d) for f in fs}
ims, at = {}, {}
for c in 'JLMNO':                                           # the boot comes up, the leg goes out
    k = 'KICK' + c; p = idx[k + '0']; b = open(p, 'rb').read(); i = b.find(b'grAb'); o = struct.unpack('>ii', b[i + 4:i + 12]) if i > 0 else (0, 0)
    im = Image.open(p).convert('RGBA'); bb = im.getchannel('A').getbbox(); ims[k] = im.crop(bb); at[k] = (bb[0] - o[0], bb[1] + 32 - o[1])
sheet = Image.new('RGBA', (sum(i.width + 2 for i in ims.values()), max(i.height for i in ims.values()))); G, x = {}, 0
for k, im in ims.items(): sheet.paste(im, (x, 0)); G[k] = [x, 0, im.width, im.height, *at[k]]; x += im.width + 2
sheet.save(os.path.join(root, 'public', 'tex', 'kick.png'), optimize=True)
open(os.path.join(root, 'src', 'kickdata.js'), 'w', newline='\n').write('// kickdata.js - written by tools/build_duke.py. Do not edit.\nexport const KICK = %s;\n' % json.dumps(G, separators=(',', ':')))
S = {'bd_kickswing': 'DSSWING', 'bd_kickhit': 'KICK', **{f'dk_quip{i}': f'ONELIN{i:02}' for i in range(1, 13)}, **{f'dk_taunt{i}': f'TAUNT{i:02}' for i in range(1, 13)}}
for name, src in S.items(): subprocess.run(['ffmpeg', '-y', '-v', 'error', '-threads', '4', '-i', idx[src], '-ac', '1', '-ar', '44100', '-b:a', '64k', os.path.join(snd, name + '.mp3')], check=True)
p = os.path.join(snd, 'index.json'); L = sorted(set(json.load(open(p))) | set(S)); open(p, 'w').write(json.dumps(L))
print(len(S), 'sounds,', sheet.size)
