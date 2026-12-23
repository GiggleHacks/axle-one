# build_ranger.py v2.0 - the original Quake player (progs/player.mdl, id Software) -> public/data/ranger.bin: all his frames, his skin, and where his head, back and hands are in each
# python -I tools/build_ranger.py <id1 folder with PAK0.PAK>
import sys, os, struct, json
import numpy as np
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
use = list(names); P, N = [], []                          # every frame he has
xyz = lambda r: np.stack([(r[:, 1] * SC[1] + OR[1]), (r[:, 2] * SC[2] + OR[2]) + 24, (r[:, 0] * SC[0] + OR[0])], 1) / 32        # metres, feet at 0, y up, looking along +z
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
use.append('sit1'); Q = []
for n in use:
    q = xyz(raw[names.index('axstnd1' if n == 'sit1' else n)].astype(float)); q = sit(q) if n == 'sit1' else q; g = np.zeros((nv, 3)); Q.append(q)
    for _, a, b, c in tri:
        k = np.cross(q[c] - q[a], q[b] - q[a])
        for v in (a, b, c): g[v] += k
    g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9); P.append(np.round(q[V] * 8000)); N.append(np.round(g[V] * 127))
seq = {}
for i, n in enumerate(use): seq.setdefault(n.rstrip('0123456789'), [i, 0])[1] += 1
# ---- where his head, his back and his hands are in every frame: a turn and a place, so helmets, air packs and any gun can be fastened there
def rigid(A, B):                                           # the turn and shift that bring points A closest to B
    a, b = A.mean(0), B.mean(0); U, _, Vt = np.linalg.svd((A - a).T @ (B - b)); R = Vt.T @ np.diag([1, 1, np.sign(np.linalg.det(Vt.T @ U.T))]) @ U.T; return R, b - R @ a
def quat(R):
    x, y, z = R[0, 0], R[1, 1], R[2, 2]; f = lambda v: np.sqrt(max(0, 1 + v)) / 2
    return [np.copysign(f(x - y - z), R[2, 1] - R[1, 2]), np.copysign(f(y - x - z), R[0, 2] - R[2, 0]), np.copysign(f(z - x - y), R[1, 0] - R[0, 1]), f(x + y + z)]
# the skin shows him from the front on the left and, seen through him, from behind on the right: across and up on it are across and up on him
on = lambda f: np.array([(v, s % 148 - 87, t, s >= 148) for v, s, t in key if part(v) == 0 and f(s % 148, t)], float)
def axes(s, q): C = np.linalg.lstsq(np.c_[s[:, 1], -s[:, 2], np.ones(len(s))], q[s[:, 0].astype(int)], rcond=None)[0]; y = C[1] / np.linalg.norm(C[1]); x = C[0] - y * (C[0] @ y); x /= np.linalg.norm(x); return np.stack([x, y, np.cross(x, y)], 1), C
hs = on(lambda x, y: 72 < x < 102 and y < 31); hv = np.unique(hs[:, 0].astype(int)); q = Q[use.index('axstnd1')]; R = axes(hs, q)[0]; h0 = q[hv] @ R; h0 -= (h0.min(0) + h0.max(0)) / 2
bs = on(lambda x, y: 53 < x < 121 and 27 < y < 82); bs = bs[bs[:, 3] > 0]; bv = bs[:, 0].astype(int); gv = [i for i in range(nv) if part(i) == 1]; g0 = Q[use.index('shotatt1')][gv] - np.array([-9.6, 33, -4.2]) / 32       # the gun: its zero point is where his right hand holds it
at = []
for q in Q:
    Rh, th = rigid(h0, q[hv]); Rb, C = axes(bs, q); c = np.array([0, -54, 1]) @ C; c = c + Rb[:, 2] * (np.percentile(((q[bv] - c) @ Rb)[:, 2], 25) + .215); Rg, tg = rigid(g0, q[gv]); at += [quat(Rh) + list(th), quat(Rb) + list(c), quat(Rg) + list(tg)]
# ---- which part of him each corner is, for painting and for padding a suit
AREA = ['gear', 'head', 'torso', 'shoulder', 'arm', 'hand', 'belt', 'leg', 'boot']
def area(x, y):
    x %= 148
    if x < 58 and ((x < 37 and not (x > 33 and y < 107)) if y > 62 else (x < 48 and not (x > 38 and y > 31))): return 0
    if y > 112 and x < 58: return 0
    if y < 34 and 72 < x < 102: return 1
    if x < 66 or x > 106:
        if 26 < y < 55: return 2 if 60 < x < 112 and y < 28 else 3
        if y < 89 and (x < 57 or x > 117): return 4
        if y < 110 and (x < 51 or x > 121): return 5
    return 2 if y < 74 else 6 if y < 83 else 7 if y < 138 else 8
first = {}
for v, s, t in key: first.setdefault(v, area(s, t))
reg = bytes(first[v] for v, _, _ in key); spots = bytes(area(x, y) for y in range(H) for x in range(W))
I = np.array(idx[0] + idx[1] + idx[2], '<u2'); hd = json.dumps({'nv': len(key), 'nf': len(use), 'ni': [len(x) for x in idx], 'seq': seq, 'W': W, 'H': H, 'area': AREA, 'scale': 1 / 8000}, separators=(',', ':')).encode(); hd += b' ' * (-len(hd) % 4)
assert abs(np.array(P)).max() < 32767
# biggest numbers first, so that everything starts on a multiple of its own size
blob = uv.tobytes() + np.array(at, '<f4').tobytes() + np.array(P, '<i2').tobytes() + I.tobytes() + np.array(N, 'i1').tobytes() + reg + skin.tobytes() + spots + pal.tobytes()
open(f'{here}/public/data/ranger.bin', 'wb').write(struct.pack('<I', len(hd)) + hd + blob)
print(len(key), 'corners', len(use), 'frames', [len(x) // 3 for x in idx], seq, os.path.getsize(f'{here}/public/data/ranger.bin'))
