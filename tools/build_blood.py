# build_blood.py v1.0 - Brutal Doom v21's blood: sprays, bursts, guts and the splats left on the ground.
# python -I tools/build_blood.py <unpacked Brutal Doom pk3>   ->  public/tex/blood.png, src/blooddata.js
# The pictures are stored as brightness only, so the game can give each animal its own colour of blood.
import sys, os, struct, json
from PIL import Image, ImageFile, ImageOps
ImageFile.LOAD_TRUNCATED_IMAGES = True
root, here = sys.argv[1], os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
idx = {}
for top in ('SPRITES', os.path.join('GRAPHICS', 'BLOODECAL'), os.path.join('MODELS', 'BloodSpot')):
    for r, _, fs in os.walk(os.path.join(root, top)):
        for n in fs: idx.setdefault(n.split('.')[0].upper(), os.path.join(r, n))
def load(k):
    p = idx[k]; b = open(p, 'rb').read(); i = b.find(b'grAb'); o = struct.unpack('>ii', b[i + 4:i + 12]) if i > 0 else None
    im = Image.open(p); im.load(); return im.convert('RGBA'), o
def seq(s, f): return [f'{s}{c}0' for c in f]
SPRITES = seq('BSPR', 'ABCDEFGHIJ') + seq('BLHT', 'ABCDEFGHI') + seq('XDT1', 'ABCDEFGHIJKL') + seq('GUTS', 'ABCDEFGHIJKL') + seq('BLUD', 'AB')
DECALS = ['BSPLNEW', 'BSPLNEW2', 'BSPLNEW3', 'BSPLBIG1', 'BSPLBIG2', 'BIGBLOODPOOL', 'BLOODPOOL']
def grey(im, decal):
    a = im.getchannel('A'); g = ImageOps.grayscale(im.convert('RGB'))
    lit = sorted(v for v, m in zip(g.getdata(), a.getdata()) if m > 128)
    top = lit[int(len(lit) * .95)] if lit else 255
    g = g.point(lambda v: min(255, int(v * 255 / max(top, 1))))
    if decal and top < 24: g = Image.new('L', im.size, 255)                      # a decal that is only a shape: all of it takes the colour
    return Image.merge('RGBA', (g, g, g, a))
ims, miss = {}, []
for k in SPRITES + DECALS:
    try:
        im, _ = load(k); bb = im.getchannel('A').getbbox()
        if not bb: miss.append(k); continue
        im = im.crop(bb)
        big = 256 if k.endswith('POOL') else 160
        if max(im.size) > big: im.thumbnail((big, big))
        ims[k] = grey(im, k in DECALS)
    except Exception: miss.append(k)
W, pad = 1024, 2
pos, x, y, h = {}, pad, pad, 0
for k in sorted(ims, key=lambda k: (-ims[k].size[1], k)):
    w, hh = ims[k].size
    if x + w + pad > W: x, y, h = pad, y + h + pad, 0
    pos[k] = (x, y); x += w + pad; h = max(h, hh)
sheet = Image.new('RGBA', (W, (y + h + pad + 3) // 4 * 4))
for k, p in pos.items(): sheet.paste(ims[k], p)
sheet.save(f'{here}/public/tex/blood.png', optimize=True)
BL = {(k[:-1] if k.endswith('0') else k): [*pos[k], *ims[k].size, 1] for k in ims}
with open(f'{here}/src/blooddata.js', 'w', newline='\n') as f:
    f.write('// blooddata.js - written by tools/build_blood.py from Brutal Doom v21 by Sergeant Mark IV. Do not edit.\n')
    f.write(f'export const BL = {json.dumps(BL, separators=(",", ":"))};\nexport const BLS = {json.dumps(list(sheet.size))};\n')
print('frames', len(BL), sheet.size, 'missing', miss)
