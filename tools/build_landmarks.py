"""build_landmarks.py v1.0 - the Bakersfield Sign and the Beale Memorial Clock Tower: writes both as Quake maps, compiles them with the mod's own
compiler and textures in a temporary folder, and hands them to build_town.py.   python tools/build_landmarks.py [sign|clock]

Feet, x east, y north, z up. The sign's measures come from the mod (source/mm_tools/bklan_sign.py). The clock tower's proportions were read off the
1900s photograph CHS-32938 (public domain); no source gives its height, 64 ft is an estimate from the door and the people-sized parts.
"""
import math, os, struct, subprocess, sys, tempfile
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_town as T

U, ERICW, WADS = 12, 'G:/Quake/Combat/tools/ericw', [T.MOD + '/source/downtown/out/' + w for w in ('bakersfieldish_all.wad', 'dt_all.wad')]
WORLD = {'classname': 'worldspawn', '_minlight': '106', '_minlight_color': '240 245 255', '_sunlight': '245', '_sunlight_mangle': '60 -50 0', '_sunlight_color': '1 0.95 0.85', '_sunlight2': '162', '_sunlight2_color': '0.87 0.93 1', '_sunlight3': '82', '_sunlight3_color': '1 0.90 0.74', '_sunlight_penumbra': '2', '_bounce': '1', '_dirt': '1', '_dirtscale': '0.35', '_sunlight_dirt': '0.2', '_sunlight2_dirt': '0.5'}


def sizes():
    o = {}
    for w in WADS:
        d = open(w, 'rb').read()
        n, at = struct.unpack_from('<ii', d, 4)
        for i in range(n):
            p, *_, nm = struct.unpack_from('<iiibbh16s', d, at + 32 * i)
            o.setdefault(nm.split(b'\0')[0].decode('latin1').lower(), struct.unpack_from('<ii', d, p + 16))
    return o


SZ = sizes()
sub = lambda a, b: [x - y for x, y in zip(a, b)]
dot = lambda a, b: sum(x * y for x, y in zip(a, b))
cross = lambda a, b: [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


class Map:
    def __init__(self):
        self.b = []

    def face(self, p, n, tex, fit=None, s=1.):
        """p: three points in feet, n: outwards. fit: (u axis, left, right, bottom, top) stretches the whole picture over that area"""
        p = [[c * U for c in q] for q in p]
        if dot(cross(sub(p[0], p[1]), sub(p[2], p[1])), n) < 0:
            p[0], p[2] = p[2], p[0]
        a = [abs(c) for c in n]
        u, v = ((1, 0, 0), (0, -1, 0)) if a[2] >= max(a[:2]) else ((0, 1, 0), (0, 0, -1)) if a[0] > a[1] else ((1, 0, 0), (0, 0, -1))
        uo = vo = 0
        su = sv = s
        if fit:
            u, l, r, z0, z1 = fit
            w, h = SZ[tex.lower()]
            su, sv = abs(r - l) * U / w, (z1 - z0) * U / h
            uo, vo = -min(l, r) * U / su, z1 * U / sv
        return ''.join('( %s ) ' % ' '.join('%.3f' % c for c in q) for q in p) + '%s [ %g %g %g %.4f ] [ %g %g %g %.4f ] 0 %.6f %.6f\n' % (tex, *u, uo, *v, vo, su, sv)

    def box(self, x0, y0, z0, x1, y1, z1, tex, **f):
        """f: another texture for a side: n s e w t b. A tuple (name, 1) stretches it over the side"""
        x0, x1 = sorted((x0, x1))
        y0, y1 = sorted((y0, y1))
        o = ''
        for k, p, n, fit in (('w', ((x0, y0, z0), (x0, y1, z0), (x0, y0, z1)), (-1, 0, 0), ((0, -1, 0), -y1, -y0, z0, z1)), ('e', ((x1, y0, z0), (x1, y1, z0), (x1, y0, z1)), (1, 0, 0), ((0, 1, 0), y0, y1, z0, z1)),
                             ('s', ((x0, y0, z0), (x1, y0, z0), (x0, y0, z1)), (0, -1, 0), ((1, 0, 0), x0, x1, z0, z1)), ('n', ((x0, y1, z0), (x1, y1, z0), (x0, y1, z1)), (0, 1, 0), ((-1, 0, 0), -x1, -x0, z0, z1)),
                             ('t', ((x0, y0, z1), (x1, y0, z1), (x0, y1, z1)), (0, 0, 1), None), ('b', ((x0, y0, z0), (x1, y0, z0), (x0, y1, z0)), (0, 0, -1), None)):
            t = f.get(k, tex)
            o += self.face(p, n, t[0], fit) if isinstance(t, tuple) else self.face(p, n, t)
        self.b.append(o)

    def roof(self, x, y, h, z0, z1, tex, under, top=0.):
        """a four sided roof over a square, h: half its width, top: half the width of the flat bit at the top"""
        o = self.face(((x - h, y - h, z0), (x + h, y - h, z0), (x - h, y + h, z0)), (0, 0, -1), under)
        d = z1 - z0
        for sx, sy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = lambda a, z, k: (x + (sx * k if sx else a * k), y + (sy * k if sy else a * k), z)
            o += self.face((q(-1, z0, h), q(1, z0, h), q(-1, z1, top) if top else (x, y, z1)), (sx * d, sy * d, h - top), tex)
        if top:
            o += self.face(((x - top, y - top, z1), (x + top, y - top, z1), (x - top, y + top, z1)), (0, 0, 1), tex)
        self.b.append(o)

    def shell(self, hx, hy, top):
        """what keeps the map closed: a floor nobody sees and sky all around, a little beyond the edge the game uses"""
        a, b, t = hx + 5, hy + 5, 2
        self.box(-a, -b, -t, a, b, 0, 'skip')
        self.box(-a, -b, top, a, b, top + t, 'sky1')
        for x in (-1, 1):
            self.box(x * a, -b, -t, x * (a + t), b, top + t, 'sky1')
        for y in (-1, 1):
            self.box(-a, y * b, -t, a, y * (b + t), top + t, 'sky1')

    def text(self, start):
        w = dict(WORLD, wad=';'.join(WADS), mapversion='220')
        # what stands goes in as detail, the shell is the world
        ent = lambda d, b: '{\n' + ''.join('"%s" "%s"\n' % kv for kv in d.items()) + ''.join('{\n' + x + '}\n' for x in b) + '}\n'
        return ent(w, self.b) + ent({'classname': 'info_player_start', 'origin': '%d %d %d' % tuple(c * U for c in start)}, [])


def sign():
    """spans Sillect Avenue from south to north, so the letters face the traffic coming from east and west"""
    m = Map()
    H, h, s2, pier = 97 / 2, 5., 4.75, 2.9
    top = lambda s: 25.0 + 5.6 * (1 - (s / H) ** 2)
    low = lambda s: 17.5 + 5.6 * (1 - (s / H) ** 2)
    for y in (-H, H):
        m.box(-h, y - h, 0, h, y + h, .3, 'bk_btan')
        for sx in (-1, 1):
            for sy in (-1, 1):
                m.box(sx * h, y + sy * h, .3, sx * (h - pier), y + sy * (h - pier), 8.6, 'bk_bstucco')
        for za, zb, w in ((7.0, 7.6, 1.95), (7.6, 8.0, 1.64), (8.0, 8.3, 1.22), (8.3, 8.6, .73)):              # the arches through the feet
            for k in (-1, 1):
                m.box(k * 2.1, y - h, za, k * w, y + h, zb, 'bk_bstucco')
                m.box(-h, y + k * 2.1, za, h, y + k * w, zb, 'bk_bstucco')
        for k in (-1, 1):
            for a, b in ((-5.15, -2.85), (2.85, 5.15)):
                m.box(a, y + k * 5 - .15, 7, b, y + k * 5 + .15, 7.7, 'bk_btan')
                m.box(k * 5 - .15, y + a, 7, k * 5 + .15, y + b, 7.7, 'bk_btan')
        m.box(-h, y - h, 8.6, h, y + h, 14.3, 'bk_bstucco')
        m.box(-5.3, y - 5.3, 14.3, 5.3, y + 5.3, 16.3, 'bk_btan')
        up = ('bk_bupper', 1)
        m.box(-s2, y - s2, 16.3, s2, y + s2, 26.4, 'bk_bstucco', e=up, w=up, **{'n' if y > 0 else 's': up})
        m.box(-5, y - 5, 26.4, 5, y + 5, 28.9, 'bk_btan')
        m.box(-7, y - 7, 28.9, 7, y + 7, 29.3, 'bk_broof')
        m.roof(0, y, 7, 29.3, 31, 'bk_broof', 'bk_broof', .3)
    n, d, a0 = 24, 1.3, H - s2
    for k in range(n):
        a, b = -a0 + 2 * a0 * k / n, -a0 + 2 * a0 * (k + 1) / n
        A0, A1, B0, B1 = low(a), top(a), low(b), top(b)
        o = m.face(((-d, a, A0), (-d, a, A1), (-d, b, B0)), (-1, 0, 0), 'bk5_bsign', ((0, -1, 0), -H, H, 17, 31))
        o += m.face(((d, a, A0), (d, a, A1), (d, b, B0)), (1, 0, 0), 'bk5_bsign', ((0, 1, 0), -H, H, 17, 31))
        o += m.face(((-d, a, A0), (d, a, A0), (-d, a, A1)), (0, -1, 0), 'bk_bband') + m.face(((-d, b, B0), (d, b, B0), (-d, b, B1)), (0, 1, 0), 'bk_bband')
        o += m.face(((-d, a, A1), (d, a, A1), (-d, b, B1)), (0, A1 - B1, b - a), 'bk_bband') + m.face(((-d, a, A0), (d, a, A0), (-d, b, B0)), (0, B0 - A0, a - b), 'bk_bband')
        m.b.append(o)
    m.shell(9 / .3048, 19 / .3048, 45)
    return m.text((15, 0, 3))


def clock():
    m = Map()
    W, h, g = 'bk_bstucco', 7.5, 'bk_btan'
    F = lambda x0, y0, z0, x1, y1, z1, t, **k: (m.box(x0, y0, z0, x1, y1, z1, t, **k))

    def four(a0, a1, z0, z1, d0, d1, t):                 # the same block on all four sides: a along the wall, d out from the middle
        for k in (-1, 1):
            F(a0, k * d0, z0, a1, k * d1, z1, t)
            F(k * d0, a0, z0, k * d1, a1, z1, t)
    F(-9.4, -9.4, 0, 9.4, 9.4, .5, g)                    # a step, then a foot one can walk through
    for sx in (-1, 1):
        for sy in (-1, 1):
            F(sx * 8.4, sy * 8.4, .5, sx * 3, sy * 3, 13, W)
    for z0, z1, w in ((9.0, 10.0, 2.8), (10.0, 10.9, 2.35), (10.9, 11.5, 1.7), (11.5, 11.9, .9)):
        for k in (-1, 1):
            F(k * 3, -8.4, z0, k * w, 8.4, z1, W)
            F(-8.4, k * 3, z0, -3, k * w, z1, W)
            F(3, k * 3, z0, 8.4, k * w, z1, W)
    F(-3, -8.4, 11.9, 3, 8.4, 13, W)
    F(-8.4, -3, 11.9, -3, 3, 13, W)
    F(3, -3, 11.9, 8.4, 3, 13, W)
    F(-8.4, -8.4, 13, 8.4, 8.4, 17, W)
    m.roof(0, 0, 8.7, 17, 18.4, 'bk_broof', g, 7.4)
    F(-h, -h, 17.6, h, h, 34, W)
    for z0, z1, w in ((24.6, 27.6, .55), (25.5, 26.7, 1.5)):                                                  # the clover window
        four(-w, w, z0, z1, h, h + .12, 'bk_brown')
    for i, r in enumerate((3.2, 3.9, 4.6, 5.2)):                                                              # balconies on stepped brackets
        four(-r, r, 31.2 + i * .7, 31.9 + i * .7, h, h + .7 + i * .55, W)
    four(-5.4, 5.4, 34, 34.4, h, h + 2.6, g)
    four(-5.4, 5.4, 37, 37.2, h + 2.4, h + 2.6, 'bk_brown')
    for i in range(13):
        a = -5.3 + i * 10.6 / 12
        four(a - .06, a + .06, 34.4, 37, h + 2.45, h + 2.55, 'bk_brown')
    for e in (-5.35, 5.35):
        four(e - .06, e + .06, 37, 37.2, h, h + 2.5, 'bk_brown')
    for sx in (-1, 1):                                                                                        # the bell room, open to all sides
        for sy in (-1, 1):
            F(sx * h, sy * h, 34, sx * 3.9, sy * 3.9, 43, W)
    four(-.35, .35, 34, 43, h - 1.1, h - .4, g)
    for z0, z1, w in ((41.2, 41.9, .35), (41.9, 42.5, .8), (42.5, 43, 1.4)):
        for c in (-2.125, 2.125):
            for k in (-1, 1):
                a, b = sorted((c + k * 1.775, c + k * (1.775 - w)))
                four(a, b, z0, z1, h - 1.2, h, W)
    F(-h, -h, 43, h, h, 60, W)
    for r, z in ((4.3, 43.2), (3.9, 44.3), (3.0, 45.3), (1.6, 46.0)):
        four(-r, r, z, z + .35, h, h + .18, g)
    F(-1.5, -1.5, 38.2, 1.5, 1.5, 40.6, 'bk_brown')
    F(-1.05, -1.05, 40.6, 1.05, 1.05, 41.4, 'bk_brown')
    F(-.12, -.12, 41.4, .12, .12, 43, 'bk_brown')
    f = ('fx_stclock', 1)
    for k in (-1, 1):
        F(-4, k * h, 50, 4, k * (h + .25), 58, 'bk_brown', **{'n' if k > 0 else 's': f})
        F(k * h, -4, 50, k * (h + .25), 4, 58, 'bk_brown', **{'e' if k > 0 else 'w': f})
    F(-8, -8, 60, 8, 8, 60.6, g)
    m.roof(0, 0, 10, 60.6, 64, 'bk_broof', g, .4)
    m.shell(9 / .3048, 9 / .3048, 80)
    return m.text((14, 14, 3))


def main(only=None):
    for key, make in (('sign', sign), ('clock', clock)):
        if only and key != only:
            continue
        with tempfile.TemporaryDirectory() as d:
            open(f'{d}/{key}.map', 'w', newline='\n').write(make())
            for exe, *a in (('qbsp', '-bsp2'), ('vis', '-fast'), ('light', '-extra4', '-lit')):
                r = subprocess.run([f'{ERICW}/{exe}.exe', *a, '-threads', '8', f'{key}.map' if exe == 'qbsp' else f'{key}.bsp'], cwd=d, capture_output=True, text=True, creationflags=0x4000 if os.name == 'nt' else 0)
                log = r.stdout + r.stderr
                bad = [x for x in log.replace('\r', '\n').split('\n') if any(w in x.lower() for w in ('leak', 'error', 'warning', 'not found'))]
                print(key, exe, r.returncode, bad[:6])
                assert r.returncode == 0 and 'leak' not in log.lower(), log[-1500:]
            T.main(key, f'{d}/{key}.bsp')


if __name__ == '__main__':
    main(*sys.argv[1:2])
