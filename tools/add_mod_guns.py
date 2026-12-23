# add_mod_guns.py v1.0 - the three guns voted in from the QCDE mod: Unreal Tournament's sniper rifle, the Half-Life lightning gun, the Quake 2 gauntlet.
# python -I tools/add_mod_guns.py <folder with QCDEv3.0.pk3 and QCDE_UT_Weapons_v3.0.pk3>   ->  public/tex/guns3.webp, src/gundata3.js, public/snd/bd_*.mp3
import sys, os, io, json, struct, base64, zipfile, subprocess
from PIL import Image
src, here = sys.argv[1], os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
Z = {k: zipfile.ZipFile(os.path.join(src, n)) for k, n in (('qc', 'QCDEv3.0.pk3'), ('ut', 'QCDE_UT_Weapons_v3.0.pk3'))}
def load(k, n):
    b = Z[k].read(n); im = Image.open(io.BytesIO(b)).convert('RGBA'); i = b.find(b'grAb'); return im, struct.unpack('>ii', b[i + 4:i + 12]) if i > 0 else (0, 0)
UT, HL, Q2 = 'Sprites/Weapons/SniperRifle/', 'Sprites/Weapons/LightningGun/Half-Life/', 'Sprites/Weapons/Gauntlet/Quake 2/'
# name in the game, archive, file, moved by x, y. The gauntlet is pushed up and left while it cuts, so those pictures are cut lower down
WANT = [(f'UTSP{c}', 'ut', f'{UT}UTSP{c}0.png', 0, 0) for c in 'ABCDEFGHIJK'] + [(f'HLG6{c}', 'qc', f'{HL}HLG6{c}0.png', 0, 0) for c in 'AGHIJKL'] \
     + [(f'Q2G1{n}', 'qc', f'{Q2}Q2G1{c}0.png', x, y) for n, c, x, y in (('A', 'A', 0, 0), ('B', 'B', -1, -2), ('E', 'B', -3, -11), ('F', 'A', -12, -20), ('C', 'C', -12, -20), ('D', 'D', -12, -20))]
ims, at = {}, {}
for name, k, n, x, y in WANT:                               # everything outside the 560 x 230 canvas of gun.js is cut away
    im, o = load(k, n); X, Y = x - o[0], y + 32 - o[1]; bb = im.getchannel('A').getbbox(); bb = (bb[0], bb[1], min(bb[2], 440 - X), min(bb[3], 200 - Y)); ims[name] = im.crop(bb); at[name] = (X + bb[0], Y + bb[1])
pos, x, y, h, W = {}, 2, 2, 0, 2048
for k in sorted(ims, key=lambda k: (-ims[k].height, k)):
    w, hh = ims[k].size
    if x + w + 2 > W: x, y, h = 2, y + h + 2, 0
    pos[k] = (x, y); x += w + 2; h = max(h, hh)
sheet = Image.new('RGBA', (W, (y + h + 5) // 4 * 4))
for k, p in pos.items(): sheet.paste(ims[k], p)
sheet.save(f'{here}/public/tex/guns3.webp', quality=90, alpha_quality=95, method=6)
G = {k: [*pos[k], *ims[k].size, *at[k], 2] for k in ims}                       # the last 2: third sheet
def side(k, n, flip=False):
    im, _ = load(k, n); im = im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im; im = im.crop(im.getchannel('A').getbbox()); return [*im.size, base64.b64encode(im.tobytes()).decode()]
SIDE = [side('ut', UT + 'UTSPY0.png', True), side('qc', 'Sprites/Weapons/QCG6Y0.png'), side('qc', 'Sprites/Weapons/QCG1Y0.png')]
with open(f'{here}/src/gundata3.js', 'w', newline='\n') as f:
    f.write('// gundata3.js - written by tools/add_mod_guns.py from Quake Champions: Doom Edition v3.0. Do not edit.\n')
    for n, v in (('G3', G), ('SIDE3', SIDE)): f.write(f'export const {n} = {json.dumps(v, separators=(",", ":"))};\n')
GA, LG = 'Sounds/Weapons/Gauntlet/Quake2/Gaunt_', 'Sounds/Weapons/LightningGun/HalfLife/LG_'
SND = {'sniper': ('ut', 'Sounds/Weapons/SP_Fire'), 'snipload': ('ut', 'Sounds/Weapons/SP_Reload'), 'snipin': ('ut', 'Sounds/Weapons/SP_ZoomIn'), 'snipout': ('ut', 'Sounds/Weapons/SP_ZoomOut'),
       'lgloop': ('qc', LG + 'Start_Loop'), 'lgend': ('qc', LG + 'End'), 'gauntloop': ('qc', GA + 'Start_Loop'), 'gauntend': ('qc', GA + 'End'), 'gaunthit': ('qc', GA + 'Hit1')}
for out, (k, n) in SND.items():
    p = next(x for x in Z[k].namelist() if x.lower().startswith(n.lower() + '.'))
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-threads', '4', '-i', 'pipe:0', '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '96k', f'{here}/public/snd/bd_{out}.mp3'], input=Z[k].read(p), check=True)
p = f'{here}/public/snd/index.json'; L = sorted(set(json.load(open(p))) | {'bd_' + n for n in SND}); json.dump(L, open(p, 'w'))
print('frames', len(G), sheet.size, os.path.getsize(f'{here}/public/tex/guns3.webp') // 1024, 'KB, sides', [s[:2] for s in SIDE])
