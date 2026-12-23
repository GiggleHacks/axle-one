"""build_town.py v1.0 - turns a compiled BakersfieldQuake map into a place in the game: public/town/<key>.bin, textures and light map.

  python tools/build_town.py downtown                 the map as it is installed in the mod
  python tools/build_town.py sign  path/to/sign.bsp   any other map made with the same textures

Reads the mod, never writes to it. The mod's own web exporter does the first step, into a temporary folder.
.bin (gzip): uint32 length, JSON, then the arrays the JSON points at. Lengths in map units, 12 to a foot, x east, y north, z up.
"""
import ctypes, gzip, hashlib, io, json, math, os, struct, sys, tempfile
import numpy as np
from PIL import Image

sys.dont_write_bytecode = True
MOD = 'G:/Quake/Combat/BakersfieldQuake'
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'town')
# left out: things to pick up, launch pads, weapons that stand in the map, the giant bird
SKIP = ('maps/b_', 'progs/g_', 'progs/armor', 'progs/ltg_aura', 'progs/aura', 'progs/jetpack', 'progs/eric', 'progs/john_bird')
# texture sizes on the graphics card, one array each. A texture goes into the smallest that holds it
SIZES = [(128, 128), (256, 128), (128, 256), (256, 256), (512, 128), (384, 384), (512, 256), (256, 512), (512, 512)]
STRIP = 8192          # tallest strip of layers in one picture


def raw_export(key, bsp, tmp):
    sys.path.insert(0, MOD + '/source/downtown/tools')
    import export_bd_web as X
    if bsp:
        X.BSP_PATH, X.LIT_PATH = bsp, os.path.splitext(bsp)[0] + '.lit'
    d = os.path.join(tmp, key)
    X.main(d)
    return d, X.BSP_PATH


def hulls(path):
    """the tree of the map itself (bullets, camera, ship) and the one grown by the player's size (walking)"""
    b = open(path, 'rb').read()
    assert b[:4] == b'BSP2'
    L = [struct.unpack_from('<ii', b, 4 + 8 * i) for i in range(15)]
    lump = lambda i, t: np.frombuffer(b, t, L[i][1] // np.dtype(t).itemsize, L[i][0])
    planes = lump(1, np.dtype([('n', '<f4', 3), ('d', '<f4'), ('t', '<i4')]))
    nodes = lump(5, np.dtype([('p', '<i4'), ('c', '<i4', 2), ('box', '<f4', 6), ('f', '<u4', 2)]))
    leafs = lump(10, np.dtype([('c', '<i4'), ('rest', 'V40')]))['c']
    clip = lump(9, np.dtype([('p', '<i4'), ('c', '<i4', 2)]))
    models = lump(14, np.dtype([('box', '<f4', 6), ('o', '<f4', 3), ('h', '<i4', 4), ('r', '<i4', 3)]))
    import re
    ents = [dict(re.findall(r'"([^"]*)"\s+"([^"]*)"', m)) for m in re.findall(r'\{([^}]*)\}', b[L[0][0]:L[0][0] + L[0][1]].decode('latin1'))]
    solid = [0] + [int(e['model'][1:]) for e in ents if e.get('model', '').startswith('*') and not e['classname'].startswith('trigger') and e['classname'] != 'func_illusionary']
    kids = nodes['c'].astype(np.int64)
    leaf = kids < 0
    con = leafs[np.where(leaf, -1 - kids, 0)]
    kids = np.where(leaf, np.where(con == -2, -2, -1), kids)          # only solid stops anything: the sky is open here
    pl = np.concatenate([planes['n'], planes['d'][:, None]], 1).astype('<f4')

    def tree(p, c, heads):
        keep, stack = {}, [h for h in heads if h >= 0]
        while stack:
            n = stack.pop()
            if n in keep:
                continue
            keep[n] = len(keep)
            stack += [int(k) for k in c[n] if k >= 0]
        o = np.fromiter(keep, np.int64, len(keep))
        m = np.full(len(p) + 1, -1, np.int64)
        m[o] = np.arange(len(o))
        cc = np.where(c[o] >= 0, m[c[o]], c[o])
        used, inv = np.unique(p[o], return_inverse=True)
        return dict(planes=pl[used], nodes=np.concatenate([inv[:, None], cc], 1).astype('<i4'), heads=[int(m[h]) if h >= 0 else int(h) for h in heads])
    box = [[round(float(v), 2) for v in models[i]['box']] for i in solid]
    return tree(nodes['p'], kids, [int(models[i]['h'][0]) for i in solid]), tree(clip['p'], clip['c'].astype(np.int64), [int(models[i]['h'][1]) for i in solid]), box, len(leafs)


def solid_at(H, pts):
    """is the world itself solid at these points"""
    n = np.zeros(len(pts), np.int64) + H['heads'][0]
    live = np.arange(len(pts))
    while len(live):
        q = H['nodes'][n[live]]
        pl = H['planes'][q[:, 0]]
        side = (pl[:, :3] * pts[live]).sum(1) - pl[:, 3] < 0
        n[live] = np.where(side, q[:, 2], q[:, 1])
        live = live[n[live] >= 0]
    return n == -2


def open_sky(H, pos, nor, top):
    """how much sky each point sees, 0 to 1. Keeps rooms lit and streets dark at night"""
    k = np.concatenate([np.round(pos / 24), np.round(nor * 2)], 1).astype(np.int32)
    _, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True)
    p, n = pos[first] + nor[first] * 3, nor[first]
    rays = [(0, 0, 1)] + [(.75 * math.cos(a), .75 * math.sin(a), .66) for a in np.arange(5) * 2 * math.pi / 5 + .3]
    hit, wt = np.zeros(len(p)), np.zeros(len(p))
    for r in rays:
        d = np.array(r)
        w = np.maximum(.15, n @ d + .35)
        ok = np.ones(len(p), bool)
        t = 6.
        while t < 1500:
            i = np.where(ok & (p[:, 2] + d[2] * t < top))[0]
            if not len(i):
                break
            ok[i[solid_at(H, p[i] + d * t)]] = False
            t += 12 if t < 420 else 30
        hit += ok * w
        wt += w
    return (hit / wt)[inv]


def normals(pos, idx):
    t = idx.reshape(-1, 3)
    f = np.cross(pos[t[:, 1]] - pos[t[:, 0]], pos[t[:, 2]] - pos[t[:, 0]])
    n = np.zeros_like(pos)
    for k in range(3):
        np.add.at(n, t[:, k], f)
    return n / np.maximum(1e-9, np.linalg.norm(n, axis=1))[:, None]


class Textures:
    def __init__(self, d):
        self.d, self.at, self.pics = d, {}, [[] for _ in SIZES]

    def cls(self, w, h):
        return min((a * b, i) for i, (a, b) in enumerate(SIZES) if a >= w and b >= h)[1]

    def add(self, name, c=None):
        im = Image.open(f'{self.d}/tex/{name}.png').convert('RGBA')
        c = self.cls(*im.size) if c is None else c
        self.pics[c].append(im if im.size == SIZES[c] else im.resize(SIZES[c], Image.LANCZOS))
        return c, len(self.pics[c]) - 1

    def get(self, name, glow):
        if name not in self.at:
            c, i = self.add(name)
            g = self.add(name + '_glow', c)[1] + 1 if glow and os.path.exists(f'{self.d}/tex/{name}_glow.png') else 0
            self.at[name] = (c, i, g)
        return self.at[name]

    def save(self, key):
        out = []
        for c, (w, h) in enumerate(SIZES):
            n, per, files = len(self.pics[c]), STRIP // h, []
            for s in range(0, n, per):
                part = self.pics[c][s:s + per]
                im = Image.new('RGBA', (w, h * len(part)))
                for i, p in enumerate(part):
                    im.paste(p, (0, i * h))
                clear = im.getextrema()[3][0] < 255
                f = f'{key}_{w}x{h}_{s // per}.webp'
                (im if clear else im.convert('RGB')).save(f'{OUT}/{f}', 'WEBP', quality=82, method=4, exact=True)
                files.append([f, len(part)])
            out.append(dict(w=w, h=h, n=n, files=files))
        return out


def main(key, bsp=None):
    if os.name == 'nt':
        ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f == key + '.bin' or f.startswith(key + '_'):
            os.remove(f'{OUT}/{f}')
    with tempfile.TemporaryDirectory() as tmp:
        d, bsp = raw_export(key, bsp, tmp)
        J, raw = json.load(open(d + '/map.json')), open(d + '/map.bin', 'rb').read()
        F, I = np.frombuffer(raw, '<f4'), np.frombuffer(raw, '<u4')
        point, player, box, _ = hulls(bsp)
        T, blob, arrays = Textures(d), io.BytesIO(), {}

        def put(name, a, t):
            a = np.ascontiguousarray(a).astype(t)
            blob.write(b'\0' * (-blob.tell() % 4))
            arrays[name] = [t[1:], blob.tell(), int(a.size)]
            blob.write(a.tobytes())

        # the map: everything that shares a texture array, a kind and a part of town becomes one mesh
        parts = {}
        for s in J['world']:
            c, layer, glow = T.get(s['tex'], s['glow'])
            kind = 2 if s.get('op', 1) < .99 else 1 if s['alpha'] else 0
            v = F[s['voff']:s['voff'] + s['vcnt'] * 7].reshape(-1, 7)
            parts.setdefault((kind, c, s['sec'] if kind < 2 else 0), []).append((v, I[s['ioff']:s['ioff'] + s['icnt']], layer, glow, s.get('op', 1)))
        P, U, M, Y, X, chunks = [], [], [], [], [], []
        nv = ni = 0
        for (kind, c, sec), L in sorted(parts.items()):
            v0, i0 = nv, ni
            for v, i, layer, glow, op in L:
                P.append(v[:, :3]); U.append(v[:, 3:5]); M.append(v[:, 5:7])
                Y.append(np.tile([layer, glow, round(op * 63), 0], (len(v), 1)))
                X.append(i.astype(np.int64) + nv - v0)
                nv += len(v); ni += len(i)
            chunks.append(dict(kind=kind, tex=c, v=[v0, nv - v0], i=[i0, ni - i0]))
        P, U, M, Y = (np.concatenate(a) for a in (P, U, M, Y))
        N = np.zeros_like(P)
        XI = np.concatenate(X)
        for q in chunks:
            (a, n), (b, m) = q['v'], q['i']
            N[a:a + n] = normals(P[a:a + n], XI[b:b + m])
            lo, hi = P[a:a + n].min(0), P[a:a + n].max(0)
            q['box'] = [round(float(x), 1) for x in (*lo, *hi)]
        lo, hi = P.min(0), P.max(0)
        sky = open_sky(point, P, N, float(hi[2]) + 40)
        put('pos', P, '<f4'); put('uv', U, '<f4'); put('lm', np.clip(M, 0, 1) * 65535 + .5, '<u2'); put('tex', Y[:, :3].astype(np.int64) @ np.array([[1, 0], [0, 1], [0, 1024]]), '<u2')
        put('nor', np.concatenate([np.round(N * 127), np.round(sky[:, None] * 127)], 1), '<i1'); put('idx', XI, '<u4')

        # furniture and parked cars: each shape once, the game sets out the copies
        models, inst, seen = [], [], {}
        PP, PU, PT, PX, pv, pi = [], [], [], [], 0, 0
        for it in J['instances']:
            m = J['models'][it['m']]
            if m['name'].startswith(SKIP) or m.get('add'):
                continue
            if it['m'] not in seen:
                seen[it['m']] = len(models)
                surf = []
                for s in m['surfaces']:
                    c, layer, glow = T.get(s['tex'], s.get('glow'))
                    v = F[s['voff']:s['voff'] + s['vcnt'] * 5].reshape(-1, 5)
                    PP.append(v[:, :3]); PU.append(v[:, 3:5]); PX.append(I[s['ioff']:s['ioff'] + s['icnt']])
                    surf.append(dict(tex=c, layer=layer, glow=glow, cut=1 if s.get('alpha') else 0, v=[pv, len(v)], i=[pi, s['icnt']]))
                    pv += len(v); pi += s['icnt']
                models.append(surf)
            o = np.array([it['o']], float) + [0, 0, 20]
            inst.append(dict(m=seen[it['m']], o=it['o'], a=[it.get('yaw', 0), it.get('pitch', 0), it.get('roll', 0)], s=it['s'], c=it['light'], y=round(float(open_sky(point, o, np.array([[0, 0, 1.]]), float(hi[2]) + 40)[0]), 2)))
        if models:
            put('ppos', np.concatenate(PP), '<f4'); put('puv', np.concatenate(PU), '<f4'); put('pidx', np.concatenate(PX), '<u4')
        for n, H in (('h0', point), ('h1', player)):
            put(n + 'p', H['planes'], '<f4'); put(n + 'n', H['nodes'], '<i4')
        assert len(J['lightmaps']) == 1, 'one light map page expected'
        Image.open(d + '/lightmap_0.png').save(f'{OUT}/{key}_light.webp', 'WEBP', quality=92, method=4)
        head = dict(v=1, key=key, box=[round(float(x), 1) for x in (*lo, *hi)], world=box[0], light=key + '_light.webp', tex=T.save(key), chunks=chunks, models=models, inst=inst, heads0=point['heads'], heads1=player['heads'], boxes=box, spots=J['spots'] if key == 'downtown' else [], arrays=arrays)
    m = hashlib.sha1(blob.getvalue())                    # pictures may sit in a browser's cache for a week: their addresses change with the map
    for f in sorted(os.listdir(OUT)):
        if f.startswith(key + '_'):
            m.update(open(f'{OUT}/{f}', 'rb').read())
    head['stamp'] = m.hexdigest()[:10]
    h = json.dumps(head, separators=(',', ':')).encode()
    h += b' ' * (-(len(h) + 4) % 4)
    z = gzip.compress(struct.pack('<I', len(h)) + h + blob.getvalue(), 9, mtime=0)
    open(f'{OUT}/{key}.bin', 'wb').write(z)
    size = sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT) if f == key + '.bin' or f.startswith(key + '_'))
    print(f'{key}: {nv:,} points, {len(XI) // 3:,} triangles in {len(chunks)} meshes, {len(models)} shapes {len(inst)} copies, textures {[len(p) for p in T.pics]}, .bin {len(z) / 1e6:.1f} MB, all {size / 1e6:.1f} MB')


if __name__ == '__main__':
    main(*sys.argv[1:3])
