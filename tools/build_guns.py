# build_guns.py v1.1 - packs the weapon frames, effects and sounds the game uses: Brutal Doom v21, plus the Ripper and the Devastator from Brutal Duke Nukem 3D.
# python -I tools/build_guns.py <unpacked Brutal Doom pk3> <folder with the unpacked Duke pk3s>   ->  public/tex/guns.png, public/tex/gunfx.png, src/gundata.js, public/snd/bd_*.mp3
import sys, os, struct, json, base64, subprocess
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageFile
ImageFile.LOAD_TRUNCATED_IMAGES = True
root, here = sys.argv[1], os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
idx, sidx = {}, {}
for r, _, fs in os.walk(os.path.join(root, 'SPRITES')):
    for n in fs:
        k = n.split('.')[0].upper(); w = os.path.join('SPRITES', 'WEAPONS').upper() in r.upper()
        if k not in idx or w: idx[k] = os.path.join(r, n)
for r, _, fs in os.walk(os.path.join(root, 'SOUNDS')):
    for n in fs: sidx.setdefault(n.split('.')[0].upper(), os.path.join(r, n))
for r, _, fs in os.walk(sys.argv[2]):                       # Duke's two guns
    for n in fs:
        k = n.split('.')[0].upper(); d = os.path.basename(r)
        if d == 'SPRITES' and k[:4] in ('DEVA', 'DEVS', 'RIPR'): idx[k] = os.path.join(r, n)
        if d == 'SOUNDS' and k[:3] in ('DEV', 'DFI', 'RIP'): sidx[k] = os.path.join(r, n)
def load(k):
    p = idx[k]; b = open(p, 'rb').read(); i = b.find(b'grAb'); o = struct.unpack('>ii', b[i + 4:i + 12]) if i > 0 else (0, 0)
    im = Image.open(p); im.load(); return im.convert('RGBA'), o
def seq(s, f): return [f'{s}{c}0' for c in f]
def pack(items, W, pad=2):                                   # shelf packer. items: {name: image}
    pos, x, y, h = {}, pad, pad, 0
    for k in sorted(items, key=lambda k: (-items[k].size[1], k)):
        w, hh = items[k].size
        if x + w + pad > W: x, y, h = pad, y + h + pad, 0
        pos[k] = (x, y); x += w + pad; h = max(h, hh)
    sheet = Image.new('RGBA', (W, (y + h + pad + 3) // 4 * 4))
    for k, p in pos.items(): sheet.paste(items[k], p)
    return sheet, pos
# ---- first-person frames: rect in the sheet + where Doom draws it on its 320x200 screen (weapon line at 32)
GUN = seq('SHSS', 'ABCD') + seq('SHTN', 'ABCDEFGHIJKL') + seq('SHTA', 'ABCDE') + seq('SHT8', 'ADEFGHIJKL') + seq('SSHR', 'ABCDEF') \
    + seq('RIPR', 'BCDEFHIJKLMSTUVWXY') + seq('DEVS', 'ABCDE') + seq('DEVA', 'ABCDEFGHIJKLMNOPQ') + seq('BFGS', 'ABCDE') + seq('BFGC', 'ABCD') + seq('BFGA', 'ABCD') + ['BFGNA0'] \
    + seq('MISS', 'ABCD') + seq('RLNG', 'ABCD') + seq('RLNF', 'ABCDEFGH') + seq('MISR', 'ABCDEFGHIJKLMNOPQR') + seq('MIAI', 'ABCDE') + ['SNIPA0'] \
    + seq('PLS9', 'ABC') + seq('PLSN', 'ABCDEJKL') + seq('PLST', 'ABCD') + seq('PLSA', 'ABCD') + seq('PLFA', 'AC') + seq('PLSR', 'ABCDEFGHIJKL')
ims, at = {}, {}
for k in GUN:
    im, o = load(k); bb = im.getchannel('A').getbbox() or (0, 0, 1, 1); ims[k[:5]] = im.crop(bb); at[k[:5]] = (bb[0] - o[0], bb[1] + 32 - o[1])
sheet, pos = pack(ims, 2048); os.makedirs(f'{here}/public/tex', exist_ok=True); sheet.save(f'{here}/public/tex/guns.png', optimize=True)
G = {k: [*pos[k], *ims[k].size, *at[k]] for k in ims}
# ---- effects seen in the world
SP = lambda s, f: seq(s, f)
FXN = SP('SMK3', 'BCDEFGHIJKLMN') + SP('SMOK', 'ABCDEFGHIJKLMNOPQ') + SP('EXPL', 'ABCDEFGH') + SP('FIR5', 'ABCDEFGHIJKLMNOP') + SP('SPKS', 'ABCDEFGHI') + SP('SHWK', 'ACEGIKMOQ') \
    + SP('FX57', 'ABCDEFGHIJ') + SP('FX58', 'ABCDEFGHIJ') + SP('C4S2', 'ABCDEFGHI') + SP('C4S3', 'ABCDEFGHI') + ['SPKBA0', 'SPKOB0', 'SPKGA0', 'LENBA0', 'LENGA0', 'LENRA0', 'LENYA0', 'FLARB0', 'LEYSO0', 'LEYSG0', 'BAL2A0', 'BAL2B0', 'BFS1A0', 'BFS1B0'] + SP('BFGB', 'ABCDEFG') \
    + ['MISLA1', 'MISLA2A8', 'MISLA3A7', 'MISLA4A6', 'MISLA5', 'PLMZA1', 'PLMZA3A7'] 
fi, fo, miss = {}, {}, []
for k in FXN:
    if k not in idx: miss.append(k); continue
    im, o = load(k); s = 1
    if max(im.size) > 128: s = 128 / max(im.size); w0 = im.size; im = im.resize((round(im.size[0] * s), round(im.size[1] * s)), Image.LANCZOS)
    fi[k] = im; fo[k] = s
sheet2, p2 = pack(fi, 1024); sheet2.save(f'{here}/public/tex/gunfx.png', optimize=True)
FX = {(k[:-1] if k.endswith('0') else k): [*p2[k], *fi[k].size, round(1 / fo[k], 3)] for k in fi}
# ---- side views, turned into solid guns by src/gun.js
def side(k, flip=False):
    im, _ = load(k); im = im.crop(im.getchannel('A').getbbox()); im = im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im; w, h = im.size; return [w, h, base64.b64encode(im.tobytes()).decode()]
SIDE = [side('SHTCA0'), side('RIPRA0', True), side('RLAUA0'), side('PLASA0'), side('DEVAR0', True), side('BFUGA0')]
with open(f'{here}/src/gundata.js', 'w', newline='\n') as f:
    f.write('// gundata.js - written by tools/build_guns.py from Brutal Doom v21 by Sergeant Mark IV and Brutal Duke Nukem 3D. Do not edit.\n')
    for n, v in (('G', G), ('FX', FX), ('SIDE', SIDE), ('FXS', list(sheet2.size))): f.write(f'export const {n} = {json.dumps(v, separators=(",", ":"))};\n')
# ---- sounds, unchanged apart from the file format
SND = 'SGFIRE STGNPUMP SHELL_IN DRYFIRE HMGFIRE DSRFIRE DSRLAUN RLANDRAW RELOAD PLSM9 PLSDRAW PLREADY PLSCHARG PLSFULL PLSALTFR BEPBEP FARSHT FARHMG EXPLODE1 EXPLODE2 DISTANTEXP DSCASIN1 DSCASIN2 DSCASIN3 RICOCHE1 RICOCHE2 RICOCHE3 RICOCHE4 RICOCHE5 RICOCHE6 RICOCHE7 BFGREADY BFGCHARG BFGFIRE BFGEXPLO BFGEXPL2 RIPPRPEW RIPPRSEL RIPRSEL2 DEVAFIRE DEVSELCT DFIREFAR DEVEXPL1 DEVEXPL2 DEVEXPL3 DEVEXPL4 DEVEXPL5'.split()
def conv(n):
    if n not in sidx: return n + ' MISSING'
    o = f'{here}/public/snd/bd_{n.lower()}.mp3'; b = open(sidx[n], 'rb').read(); src, inp = ['-i', sidx[n]], None
    if b[:2] == b'\x03\x00':                                # Doom's own format: 3, rate, count, 16 pad bytes, 8-bit samples
        rate, cnt = struct.unpack('<HI', b[2:8]); inp = b[24:8 + cnt - 16]; src = ['-f', 'u8', '-ar', str(rate), '-ac', '1', '-i', 'pipe:0']
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-threads', '1', *src, '-c:a', 'libmp3lame', '-b:a', '128k', o], input=inp, check=True); return None
with ThreadPoolExecutor(6) as ex: bad = [b for b in ex.map(conv, SND) if b]
L = sorted(set(json.load(open(f'{here}/public/snd/index.json'))) - {'bd_' + n for n in ('chgnpkup', 'glaunch', 'grllo1', 'grllo2')} | {'bd_' + n.lower() for n in SND}); json.dump(L, open(f'{here}/public/snd/index.json', 'w'))
print('weapon canvas x', min(v[4] for v in G.values()), max(v[4] + v[2] for v in G.values()), 'y', min(v[5] for v in G.values())); print('frames', len(G), sheet.size, 'effects', len(FX), sheet2.size, 'missing', miss, bad)
