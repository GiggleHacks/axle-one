# add_guns.py v1.0 - five more guns from Brutal Doom v21, packed beside the first sheet so build_guns.py and the Duke folder are not needed again.
# python -I tools/add_guns.py <unpacked Brutal Doom pk3>   ->  public/tex/guns2.png, src/gundata2.js, public/snd/bd_*.mp3
import sys, os, struct, json, base64, subprocess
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
def load(k):
    p = idx[k]; b = open(p, 'rb').read(); i = b.find(b'grAb'); o = struct.unpack('>ii', b[i + 4:i + 12]) if i > 0 else (0, 0)
    im = Image.open(p); im.load(); return im.convert('RGBA'), o
def seq(s, f): return [f'{s}{c}0' for c in f]
def pack(items, W, pad=2):
    pos, x, y, h = {}, pad, pad, 0
    for k in sorted(items, key=lambda k: (-items[k].size[1], k)):
        w, hh = items[k].size
        if x + w + pad > W: x, y, h = pad, y + h + pad, 0
        pos[k] = (x, y); x += w + pad; h = max(h, hh)
    sheet = Image.new('RGBA', (W, (y + h + pad + 3) // 4 * 4))
    for k, p in pos.items(): sheet.paste(items[k], p)
    return sheet, pos
GUN = seq('SHT5', 'ABCDE') + seq('SHTZ', 'A') + seq('SHOF', 'ABCDEFGHI') + seq('SHT7', 'LMNOP') \
    + seq('RIFG', 'A') + seq('RIFS', 'ABC') + seq('RIFF', 'ABC') + seq('RIFR', 'ABCDEFGHIKLMNOPQRST') \
    + seq('CHGS', 'ABCD') + seq('CHAF', 'ABCD') + seq('CHSP', 'ABCDEFG') \
    + seq('REVO', 'ABCDEFGHIJKLMNOPQR') + seq('REVR', 'ABCDEFGHIJKLM') \
    + seq('FLMT', 'ABCDE')
ims, at, miss = {}, {}, []
for k in GUN:
    try: im, o = load(k)
    except Exception: miss.append(k); continue
    bb = im.getchannel('A').getbbox() or (0, 0, 1, 1); ims[k[:5]] = im.crop(bb); at[k[:5]] = (bb[0] - o[0], bb[1] + 32 - o[1])
sheet, pos = pack(ims, 2048); sheet.save(f'{here}/public/tex/guns2.png', optimize=True)
G = {k: [*pos[k], *ims[k].size, *at[k], 1] for k in ims}                       # the last 1: second sheet
def side(k):
    im, _ = load(k); im = im.crop(im.getchannel('A').getbbox())
    if k == 'FLMTF0': im = im.crop((19, 0, *im.size)); im = im.crop(im.getchannel('A').getbbox())          # the fuel tank stays on the floor
    w, h = im.size; return [w, h, base64.b64encode(im.tobytes()).decode()]
SIDE = [side(k) for k in ('RIFLA0', 'SGN2A0', 'MGUNA0', 'REVPA0', 'FLMTF0')]
with open(f'{here}/src/gundata2.js', 'w', newline='\n') as f:
    f.write('// gundata2.js - written by tools/add_guns.py from Brutal Doom v21 by Sergeant Mark IV. Do not edit.\n')
    for n, v in (('G2', G), ('SIDE2', SIDE)): f.write(f'export const {n} = {json.dumps(v, separators=(",", ":"))};\n')
SND = {'rifle': 'DSRIFLE', 'minifire': 'MINIGN1', 'minispin': 'MINIGEN', 'revofir': 'REVOFIR', 'flamer': 'FLAMER', 'clipin': 'CLIPIN', 'revoham': 'REVOHAM'}
bad = []
for out, n in SND.items():
    if n not in sidx: bad.append(n); continue
    o = f'{here}/public/snd/bd_{out}.mp3'; b = open(sidx[n], 'rb').read(); src, inp = ['-i', sidx[n]], None
    if b[:2] == b'\x03\x00':
        rate, cnt = struct.unpack('<HI', b[2:8]); inp = b[24:8 + cnt - 16]; src = ['-f', 'u8', '-ar', str(rate), '-ac', '1', '-i', 'pipe:0']
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-threads', '1', *src, '-c:a', 'libmp3lame', '-b:a', '128k', o], input=inp, check=True)
L = sorted(set(json.load(open(f'{here}/public/snd/index.json'))) | {'bd_' + n for n in SND if os.path.exists(f'{here}/public/snd/bd_{n}.mp3')}); json.dump(L, open(f'{here}/public/snd/index.json', 'w'))
print('frames', len(G), sheet.size, 'missing', miss, bad)
print('canvas x', min(v[4] for v in G.values()), max(v[4] + v[2] for v in G.values()), 'y', min(v[5] for v in G.values()), max(v[5] + v[3] for v in G.values()))
