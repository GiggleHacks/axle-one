# build_jungle.py v1.0 - packs the jungle house (dumped by tools/jungle_export.gd) for the game. python tools/build_jungle.py <folder that holds raw/ and game/>
# Writes public/town/jungle.bin and its pictures. Metres, as in the Godot project: x east, y up, z south. Two framed pictures and the calendars are painted over.
import sys, json, math, gzip, os, random
import numpy as np
from PIL import Image, ImageFilter
D = sys.argv[1]; raw = open(f'{D}/raw/raw.bin', 'rb').read(); H = json.load(open(f'{D}/raw/raw.json')); OUT = 'public/town/'
S = 1.2; SEA = -1.0; WEST, EAST, NORTH, SOUTH = -255., 98., -90., 100.                 # the land the Godot map itself covers
W, E, N, Z = -600., 160., -415., 415.                                                     # the whole island with the water round it
XS = [20., 30., 40., 50., 56., 62., 68., 74., 80., 88., 98.]
def f(a, w, s=1.): return np.frombuffer(raw, '<f4', a[1] // 4, a[0]).reshape(-1, w).astype(np.float64) * s
def art(a): return dict(p=f(a['p'], 3, 1 / S), n=f(a['m'], 3), c=f(a['c'], 4), u=f(a['u'], 2), w=f(a['w'], 2)) if a and a['n'] else None
def join(L): L = [x for x in L if x]; return {k: np.concatenate([x[k] for x in L]) for k in L[0]}

# ---- the land beyond the map: the same beach and hills, made into an island
def sm(a, b, x): t = min(1., max(0., (x - a) / (b - a))); return t * t * (3 - 2 * t)
def shape(x, z):
    if x <= 20: return 0.
    u = x - 6 * math.sin(z * .0252 + .6) * sm(40, 62, x); dunes = .34 * math.sin(x * .31 + z * .17) * math.sin(z * .23 - x * .11) * sm(20, 32, x) * (1 - sm(52, 64, u))
    if u < 53: return dunes + .4 * sm(42, 52, u)
    if u < 76: return dunes + .4 + (SEA - .4) * ((u - 53) / 23) ** 1.25
    return SEA - (u - 76) * .085
def lump(x, z): return (math.sin(x * .0131 + 1.3) * math.sin(z * .0113 + .4) + .5 * math.sin(x * .029 - z * .017) + .35 * math.sin(z * .041 + x * .013 + 2)) / 1.85
def height(x, z):
    shore = 24 * math.sin(z * .016) + 13 * math.sin(z * .043 + 1); sh2 = 20 * math.sin(x * .017 + 2) + 11 * math.sin(x * .047)
    c = min(x + 545 + shore, 372 + sh2 - abs(z)); r = 130.; a, b = x + 545 + shore, 372 + sh2 - abs(z)
    if a < r and b < r: c = r - math.hypot(r - a, r - b)                                    # round corners in the west
    e = 76 - x; 
    if e < 60 and b < 60: c = min(c, 60 - math.hypot(60 - e, 60 - b))
    away = max(-285 - x, z - 128, -118 - z); h = shape(x, z)
    if away > 0: h += max(0., sm(0, 170, away) * (30 + 24 * lump(x, z)) - .6) * sm(18, 120, c) * sm(70, 10, x) if x < 70 else 0.
    if c < 26: h = min(h, -.02 if c > 20 else (SEA + (c / 20) * .98 if c > 0 else SEA + c * .085))
    return max(h, -7.)
inner = lambda x0, z0, x1, z1: x0 >= WEST - .01 and x1 <= EAST + .01 and z0 >= NORTH - .01 and z1 <= SOUTH + .01
lin = lambda a, b, n: [a + (b - a) * i / n for i in range(n)]
gx = lin(W, WEST, 23) + lin(WEST, 20, 11) + XS[:-1] + [98., 110., 130., E]; gz = lin(N, NORTH, 22) + lin(NORTH, SOUTH, 19) + lin(SOUTH, Z, 21) + [Z]
tris = []
for i in range(len(gx) - 1):
    for j in range(len(gz) - 1):
        x0, x1, z0, z1 = gx[i], gx[i + 1], gz[j], gz[j + 1]
        if inner(x0, z0, x1, z1): continue
        a, b, c, d = [(x, height(x, z), z) for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))]; tris += [(a, c, b), (a, d, c)]
def nor(x, z): e = 4.; v = np.array([height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)]); return v / np.linalg.norm(v)
P, NO, C = [], [], []
for t in tris:
    m = np.mean([q[1] for q in t]); mz = np.mean([q[2] for q in t]); mx = np.mean([q[0] for q in t])
    for q in t:
        h = q[1]; k = .8 + .35 * lump(q[0] * 9, q[2] * 9)
        sand = m < -.15; kind = 17 if sand else 16 if mx > 40 else 21
        col = (.43, .39, .356) if kind != 21 else (.235 * k * 1.25, .305 * k * 1.25, .15 * k * 1.25)
        P.append(q); NO.append(nor(q[0], q[2])); C.append((*col, (kind * 255 // 32 + 1) / 255))
outer = dict(p=np.array(P), n=np.array(NO), c=np.array(C), u=np.zeros((len(P), 2)), w=np.zeros((len(P), 2)))

# ---- everything solid to look at, cut into squares of land
items = [i for i in H['items'] if not i['tree']]
def chunks(a, cell, name, step=.001):
    T = len(a['p']) // 3; mid = a['p'].reshape(T, 3, 3).mean(1); key = np.floor(mid[:, [0, 2]] / cell).astype(int) if cell else np.zeros((T, 2), int); out = []
    for k in np.unique(key, axis=0):
        t = np.nonzero((key == k).all(1))[0]; v = (t[:, None] * 3 + np.arange(3)).ravel(); p = a['p'][v]; lo = np.floor(p.min(0)); q = np.round((p - lo) / step); assert q.max() < 65536, (name, k, q.max())
        kind = np.floor(a['c'][v, 3] * 32 + .5) if name != 'leaf' else np.round(a['c'][v, 3] * 255); col = np.round(np.clip(a['c'][v, :3], 0, 1) * 255); uv = np.round(np.clip(a['w'][v], 0, 1) * 65535); nn = np.round(np.clip(a['n'][v], -1, 1) * 127); sway = np.round(np.clip(a['u'][v, :1], 0, 1) * 127) if name == 'leaf' else np.zeros((len(v), 1))
        R = np.concatenate([q, uv, nn, sway, col, kind[:, None]], 1).astype(np.int32); U, ix = np.unique(R, axis=0, return_inverse=True); out.append((lo, U, ix.ravel(), p.min(0), p.max(0)))
    return out
A = {k: [] for k in ('pos', 'uv', 'nor', 'col', 'idx')}; nv = ni = 0
def add(ch, kind, extra=None, step=.001):
    global nv, ni; L = []
    for lo, U, ix, a, b in ch:
        A['pos'].append(U[:, 0:3]); A['uv'].append(U[:, 3:5]); A['nor'].append(U[:, 5:9]); A['col'].append(U[:, 9:13]); A['idx'].append(ix); L.append(dict(k=kind, q=step, lo=lo.tolist(), v=[nv, len(U)], i=[ni, len(ix)], box=[*np.round(a, 3).tolist(), *np.round(b, 3).tolist()], **(extra or {}))); nv += len(U); ni += len(ix)
    return L
solid = join([art(r['art']) for r in H['rocks']] + [art(i['art']) for i in items] ); head = dict(chunks=[], doors=[], kinds=[], patches=[])
head['chunks'] += add(chunks(solid, 30., 'solid'), 0) + add(chunks(outer, 200., 'outer', .004), 0, None, .004) + add(chunks(join([art(i['leaf']) for i in items if i['leaf']]), 50., 'leaf'), 1)
for d in H['doors']: m = art(d['art']); head['doors'].append(dict(at=d['at'], shut=d['shut'], swing=d['swing'], size=d['size'], **add(chunks(m, 0, 'door'), 2)[0]))
for k in H['kinds']: head['kinds'].append([add(chunks(art(k[n]), 0, 'leaf'), 3)[0] for n in ('near', 'far')])
for m in H['patchMeshes']: head['patches'].append(add(chunks(art(m), 0, 'leaf'), 4)[0])
head['panes'] = [[round(x, 3) for x in i['pane'][0] + i['pane'][1]] for i in H['items'] if i['pane']]
head['lamps'] = [n[2] for n in H['nodes'] if len(n) > 2]

# ---- trees: kind, place, turn and size. More of them on the hills
rnd = random.Random(5); pl = []; post = []
def put(k, x, y, z, yaw, size, tall, firm):
    pl.append((k, x, y, z, yaw, size, size * tall))
for k, m, firm in H['plants']: put(k, m[9], m[10], m[11], math.atan2(-m[2], m[0]), math.hypot(m[0], m[1], m[2]), math.hypot(m[3], m[4], m[5]) / math.hypot(m[0], m[1], m[2]), firm)
border = [(p[0], p[1], p[2], p[3]) for p, q in zip(pl, H['plants']) if q[2] == -2]
for i in range(len(pl)):
    if H['plants'][i][2] == -2: k, x, y, z, *r = pl[i]; pl[i] = (k, x, height(x, z) if not inner(x, z, x, z) else y, z, *r)
n0 = len(pl); tries = 0
while len(pl) < n0 + 1150 and tries < 20000:
    tries += 1; x, z = rnd.uniform(W, 70), rnd.uniform(N, Z)
    if inner(x - 4, z - 4, x + 4, z + 4) or inner(x, z, x, z) or height(x, z) < -.1 or min(height(x + 9, z), height(x - 9, z), height(x, z + 9), height(x, z - 9)) < -.3: continue
    hill = height(x, z) > 3; k = rnd.choice([5, 6, 6, 7, 8, 0, 0, 1, 2] if hill else [0, 0, 1, 2, 2, 4, 5, 9]); put(k, x, height(x, z) - .15, z, rnd.random() * 6.283, rnd.uniform(.95, 1.4), 1, 0); border.append((k, x, height(x, z), z))
pl = [p for p in pl if p[2] > SEA + .2]
head['nplants'] = len(pl); pa = np.array(pl); head['npatch'] = len(H['patches'])
pt = np.array([[m, *t[9:12], math.atan2(-t[2], t[0]), a, b, c, d] for m, t, a, b, c, d in H['patches']])

# ---- what stops you: convex solids as lists of planes (normal, distance), in metres
B = []                                                                                    # (planes, lo, hi)
for r in H['rocks']:
    if int(r['flag']) & 1: continue
    if r['hi'][1] > 15 and r['hi'][1] - r['lo'][1] > 30: continue
    B.append((np.array(r['planes']), np.array(r['lo']), np.array(r['hi'])))
def box(t, size):
    M = np.array(t[:9]).reshape(3, 3); o = np.array(t[9:]); h = np.array(size) / 2; pls = []; r = np.abs(M.T) @ h
    for a in range(3):
        n = M[a] / np.linalg.norm(M[a])
        for s in (1, -1): pls.append([*(n * s), s * float(n @ o) + h[a]])
    return np.array(pls), o - r, o + r
for i in H['items']:
    for t, size in i['solids']: B.append(box(t, size))
for k, x, y, z in border:
    if k in (0, 1, 2, 5, 6, 7, 8): B.append(box([1, 0, 0, 0, 1, 0, 0, 0, 1, x, y + 2, z], [.34, 5, .34]))
for t in tris:
    q = np.array(t); n = np.cross(q[1] - q[0], q[2] - q[0]); n /= np.linalg.norm(n); n = n if n[1] > 0 else -n; pls = [[*n, float(n @ q[0])], [0, -1, 0, 12.]]; c = q.mean(0)
    for i in range(3): e = q[(i + 1) % 3] - q[i]; m = np.array([e[2], 0, -e[0]]); m /= np.linalg.norm(m); m = m if m @ (c - q[i]) < 0 else -m; pls.append([*m, float(m @ q[i])])
    B.append((np.array(pls), np.array([*q.min(0)[:1], -12., q.min(0)[2]]), q.max(0)))
bs = [0]; 
for p, lo, hi in B: bs.append(bs[-1] + len(p))
print('tris', ni // 3, 'verts', nv, 'chunks', len(head['chunks']), 'plants', len(pl), 'solids', len(B), 'planes', bs[-1])
# how high the land is, a number every 5 m: says what belongs to the island and what to the sea
hx, hz = int((E - W) / 5) + 1, int((Z - N) / 5) + 1; hg = np.array([[height(W + i * 5, N + j * 5) for i in range(hx)] for j in range(hz)]); head['land'] = dict(x=W, z=N, s=5, w=hx, h=hz); head['box'] = [W, E, N, Z]; head['sea'] = SEA

# ---- file
arrays = dict(pos=('u2', np.concatenate(A['pos'])), uv=('u2', np.concatenate(A['uv'])), nor=('i1', np.concatenate(A['nor'])), col=('u1', np.concatenate(A['col'])), idx=('u4', np.concatenate(A['idx'])), plants=('f4', pa), patch=('f4', pt), bp=('f4', np.concatenate([b[0] for b in B])), bs=('u4', np.array(bs)), bb=('f4', np.array([[*b[1], *b[2]] for b in B])), land=('f4', hg))
head['arrays'] = {}; body = b''
for k in sorted(arrays, key=lambda k: -int(arrays[k][0][1])): t, a = arrays[k]; b = a.ravel().astype('<' + t).tobytes(); head['arrays'][k] = [t, len(body), a.size]; body += b
head['stamp'] = format(abs(hash(body)) % 16**8, 'x') if os.environ.get('PYTHONHASHSEED') == '0' else __import__('hashlib').md5(body).hexdigest()[:8]
j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-(4 + len(j)) % 4); z = gzip.compress(len(j).to_bytes(4, 'little') + j + body, 9, mtime=0); open(OUT + 'jungle.bin', 'wb').write(z); print('jungle.bin', len(z) // 1024, 'KB')

# ---- pictures
g = D + '/game/world/maps/jungle_'; t = [Image.open(g + n + '.dat').convert('RGB') for n in ('tiles', 'land')]; s = Image.new('RGB', (512, sum(i.size[1] for i in t))); y = 0
for i in t: s.paste(i, (0, y)); y += i.size[1]
s.save(OUT + 'jungle_tiles.webp', quality=88, method=6)
ph = Image.open(g + 'photos.dat').convert('RGBA'); PW, PH = ph.size
def area(x, y, w, h, a=0, b=0, c=1, d=1): return [int((x + w * a) * PW), int((y + h * b) * PH), int((x + w * c) * PW), int((y + h * d) * PH)]
grove = Image.open(f'{D}/ref/beach.png').convert('RGBA')
for r in (area(.67407, .46582, .09717, .09961, .2, .15, .84, .88), area(.76001, .68926, .07764, .04961, .2, .2, .8, .82)):      # the two frames: the beach in front of the house
    w, h = r[2] - r[0], r[3] - r[1]; k = min(grove.size[0] / w, grove.size[1] / h); cw, chh = int(w * k), int(h * k); x0 = (grove.size[0] - cw) * 6 // 10; ph.paste(grove.crop((x0, grove.size[1] - chh, x0 + cw, grove.size[1])).resize((w, h), Image.LANCZOS), (r[0], r[1]))
for r in (area(.0022, .46582, .09326, .1168, 0, 0, 1, .28), area(.66528, .2627, .09326, .13242, 0, 0, 1, .33), area(.36743, .2627, .12451, .16367), area(.64868, .68926, .10693, .0543)): ph.paste(ph.crop(r).filter(ImageFilter.GaussianBlur(7)), (r[0], r[1]))
ph.save(OUT + 'jungle_photos.webp', quality=86, method=6); Image.open(g + 'leaves.dat').convert('RGBA').save(OUT + 'jungle_leaves.webp', quality=82, method=6)
Image.open(f'{D}/raw/cover.png').save(OUT + 'jungle_cover.webp', lossless=True, exact=True); Image.open(f'{D}/raw/grain.png').convert('RGB').save(OUT + 'jungle_grain.webp', quality=92)
ph.crop([int(.67407 * PW), int(.46582 * PH), int(.7713 * PW), int(.5655 * PH)]).convert('RGB').save(f'{D}/look/couple.png')
