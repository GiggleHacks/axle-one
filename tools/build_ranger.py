# build_ranger.py v1.0 - the original Quake player (progs/player.mdl, id Software) -> public/data/ranger.bin, public/tex/ranger*.png
# python -I tools/build_ranger.py <id1 folder with PAK0.PAK>
import sys, os, struct, json
import numpy as np
from PIL import Image
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with open(os.path.join(sys.argv[1], 'PAK0.PAK'), 'rb') as f:
    _, o, l = struct.unpack('<4sii', f.read(12)); f.seek(o); d = f.read(l); F = {}
    for i in range(l // 64):
        n, a, b = struct.unpack_from('<56sii', d, i * 64); F[n.split(b'\0')[0].decode()] = (a, b)
    def lump(n): f.seek(F[n][0]); return f.read(F[n][1])
    B, pal = lump('progs/player.mdl'), np.frombuffer(lump('gfx/palette.lmp'), np.uint8).reshape(256, 3)
SC, OR = struct.unpack_from('<3f', B, 8), struct.unpack_from('<3f', B, 20); ns, W, H, nv, nt, nf = struct.unpack_from('<6i', B, 48); assert ns == 1 and nv == 212
o = 88; skin = np.frombuffer(B, np.uint8, W * H, o).reshape(H, W); o += W * H
st = np.frombuffer(B, '<i4', nv * 3, o).reshape(-1, 3); o += nv * 12; tri = np.frombuffer(B, '<i4', nt * 4, o).reshape(-1, 4); o += nt * 16
names, raw = [], []
for _ in range(nf): o += 12; names.append(B[o:o + 16].split(b'\0')[0].decode()); o += 16; raw.append(np.frombuffer(B, np.uint8, nv * 4, o).reshape(-1, 4)[:, :3]); o += nv * 4
# which corner belongs to what: his body, the gun, the axe are separate shells
p = list(range(nv))
def root(x):
    while p[x] != x: x = p[x]
    return x
for t in tri:
    for a in t[2:]: p[root(a)] = root(t[1])
size = {}
for i in range(nv): size[root(i)] = size.get(root(i), 0) + 1
part = lambda v: {149: 0, 38: 1}.get(size[root(v)], 2)
key, idx = {}, [[], [], []]
for front, a, b, c in tri:                                 # Quake winds its triangles the other way round
    for v in (a, c, b):
        s = st[v][1] + (W // 2 if st[v][0] and not front else 0); idx[part(v)].append(key.setdefault((v, int(s), int(st[v][2])), len(key)))
V = np.array([k[0] for k in key]); uv = np.array([[(k[1] + .5) / W, (k[2] + .5) / H] for k in key], '<f4')
use = [n for n in names if n.rstrip('0123456789') in ('axrun', 'rockrun', 'stand', 'axstnd', 'shotatt')]; P, N, head = [], [], []
xyz = lambda r: np.stack([(r[:, 1] * SC[1] + OR[1]), (r[:, 2] * SC[2] + OR[2]) + 24, (r[:, 0] * SC[0] + OR[0])], 1) / 32        # metres, feet at 0, y up, looking along +z
hv = [i for i in range(nv) if part(i) == 0 and raw[names.index('stand1')][i][2] * SC[2] + OR[2] > 21.2]      # the top of his head only, his shoulders come close
def turn(a, b):                                            # the shortest turn from one direction to another
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + k + k @ k / (1 + a @ b)
def sit(q):                                                # Quake has no sitting frame: bend each leg of a standing one at the hip and the knee
    q = q.copy(); sm = lambda x: np.clip(x, 0, 1)
    for s, hip, knee, ank in ((1, (.12, .72, -.1), (.17, .42, .07), (.26, .12, .05)), (-1, (-.12, .72, -.2), (-.24, .37, -.24), (-.25, .1, -.46))):
        hip, knee, ank = map(np.array, (hip, knee, ank)); t2, s2 = np.array([.12 * s, .1, .38]), np.array([.02 * s, -.2, .26]); A, C = turn(knee - hip, t2), turn(ank - knee, s2); k2 = hip + t2
        for i in range(nv):
            v = q[i].copy()
            if part(i) or v[0] * s <= 0 or v[1] > .74 or abs(v[0]) > .4: continue
            a, b = hip + A @ (v - hip), k2 + C @ (v - knee); w = sm((knee[1] + .05 - v[1]) / .1); u = sm((.74 - v[1]) / .14); q[i] = v * (1 - u) + (a * (1 - w) + b * w) * u
    return q
use.append('sit1')
for n in use:
    q = xyz(raw[names.index('axstnd1' if n == 'sit1' else n)].astype(float)); q = sit(q) if n == 'sit1' else q; g = np.zeros((nv, 3))
    for _, a, b, c in tri:
        k = np.cross(q[c] - q[a], q[b] - q[a])
        for v in (a, b, c): g[v] += k
    g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9); P.append(np.round(q[V] * 16000)); N.append(np.round(g[V] * 127)); m = (q[hv].min(0) + q[hv].max(0)) / 2; m[1] = q[hv, 1].max() - .13; head.append([round(float(x), 3) for x in m])
seq = {}
for i, n in enumerate(use): seq.setdefault(n.rstrip('0123456789'), [i, 0])[1] += 1
I = np.array(idx[0] + idx[1] + idx[2], '<u2'); hd = json.dumps({'nv': len(key), 'nf': len(use), 'ni': [len(x) for x in idx], 'seq': seq, 'head': head, 'scale': 1 / 16000}, separators=(',', ':')).encode(); hd += b' ' * (-len(hd) % 4)
assert abs(np.array(P)).max() < 32767
pos = np.array(P, '<i2').tobytes(); nor = np.array(N, 'i1').tobytes(); blob = uv.tobytes() + pos + nor; blob += b'\0' * (-len(blob) % 2)
open(f'{here}/public/data/ranger.bin', 'wb').write(struct.pack('<I', len(hd)) + hd + blob + I.tobytes())
# the skin, once as it is and once for each team colour. Quake dyes rows 1 (shirt) and 6 (trousers) of its palette; rows 8 to 13 run the other way, bright to dark
def dye(row): m = np.arange(256); k = np.arange(16); r = row * 16 + (k if row < 8 else 15 - k); m[16:32] = r; m[96:112] = r; return m
for n, m in (('', np.arange(256)), ('_red', dye(4)), ('_blue', dye(13)), ('_green', dye(3)), ('_yellow', dye(12))):
    rgb = pal[m[skin]].astype(float) / 255; Image.fromarray((255 * np.clip(rgb ** .72 * 1.05, 0, 1)).astype(np.uint8)).save(f'{here}/public/tex/ranger{n}.png', optimize=True)      # a little brighter than Quake drew him, for the open sky
print(len(key), 'corners', len(use), 'frames', [len(x) // 3 for x in idx], seq, 'head', head[seq['stand'][0]], os.path.getsize(f'{here}/public/data/ranger.bin'))
