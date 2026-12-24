#!/usr/bin/env python3
# build_bakersfield.py v1.0 - turns the Bakersfield blueprints (footprints, heights, names) into one small file per map tile for the game.
# python3 -I tools/build_bakersfield.py <folder with bakersfield-blueprint-*.html> <output folder> [palettes.json]
# A tile file: u16 count, then per building: corners u8, kind u8, wall colour 3 x u8, height u8 (0.2 m), roof u8, flags u8, name u16, corners as i16 x, y in quarter tile units
import cmath, collections, html, json, math, os, re, struct, sys
N, E = 16384, 4096
KINDS = ['house', 'shed', 'flats', 'shop', 'office', 'works', 'church', 'school', 'store', 'diner', 'fuel', 'hotel', 'clinic', 'civic', 'bank']
K = {k: i for i, k in enumerate(KINDS)}
OF = {'place_of_worship': 'church', 'church': 'church', 'school': 'school', 'university': 'school', 'college': 'school', 'gymnasium': 'school', 'kindergarten': 'school', 'supermarket': 'store', 'department_store': 'store', 'doityourself': 'store', 'wholesale': 'store', 'variety_store': 'store', 'fast_food': 'diner', 'restaurant': 'diner', 'cafe': 'diner', 'bar': 'diner', 'pub': 'diner', 'ice_cream': 'diner', 'fuel': 'fuel', 'hotel': 'hotel', 'motel': 'hotel', 'hospital': 'clinic', 'clinic': 'clinic', 'doctors': 'clinic', 'dentist': 'clinic', 'veterinary': 'clinic', 'library': 'civic', 'townhall': 'civic', 'courthouse': 'civic', 'museum': 'civic', 'theatre': 'civic', 'cinema': 'civic', 'community_centre': 'civic', 'fire_station': 'civic', 'police': 'civic', 'government': 'office', 'post_office': 'civic', 'arts_centre': 'civic', 'events_venue': 'civic', 'bank': 'bank', 'office': 'office', 'company': 'office', 'lawyer': 'office', 'insurance': 'office', 'estate_agent': 'office', 'tax_advisor': 'office', 'storage_rental': 'works', 'warehouse': 'works', 'industrial': 'works', 'hangar': 'works', 'car_repair': 'works', 'craft': 'works', 'house': 'house', 'residential': 'flats'}
SKIP = {'park', 'parking', 'pitch', 'bench', 'charging_station', 'swimming_pool', 'playground', 'golf_course', 'vending_machine', 'dog_park', 'picnic_site', 'nature_reserve', 'grave_yard', 'camp_site', 'caravan_site', 'weighbridge', 'memorial', 'artwork', 'sign', 'payment_terminal', 'shelter', 'attraction'}
src, out = sys.argv[1:3]; pals = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else []
B, named, places = [], [], []
for q in ['NE', 'NW', 'SE', 'SW']:
    t = open(f'{src}/bakersfield-blueprint-{q}.html', encoding='utf8').read(); m = t.index('const B=') + 8; b, _ = json.JSONDecoder().raw_decode(t[m:]); B += b
    for title, L in (('Named buildings', named), ('Named places', places)):
        k = t.index(title + ' (OSM'); table = re.search(r'<table>(.*?)</table>', t[k:], re.S).group(1)
        for r in re.findall(r'<tr>(.*?)</tr>', table, re.S)[1:]: L.append([html.unescape(re.sub(r'<[^>]+>', '', c)).strip() for c in re.findall(r'<td>(.*?)</td>', r, re.S)])
uv = lambda lon, lat: ((lon + 180) / 360 * N, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * N)
MU = 40030173.6 / N * math.cos(math.radians(35.37))                      # metres per tile
bl, seen = [], set()
for ring, h, area in B:
    p = [uv(ring[i], ring[i + 1]) for i in range(0, len(ring), 2)]; p = [(x * MU, y * MU) for x, y in p]
    if len(p) > 3 and p[0] == p[-1]: p.pop()
    if len(p) < 3: continue
    c = (sum(x for x, _ in p) / len(p), sum(y for _, y in p) / len(p)); key = (round(c[0]), round(c[1]), round(area / 20))
    if key in seen: continue                                             # the four sheets overlap at their edges
    seen.add(key); s = sum(abs(z := complex(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])) ** 2 * cmath.exp(4j * cmath.phase(z)) for i in range(len(p)) if p[i] != p[i - 1]); bl.append(dict(p=p, c=c, h=h, a=area, s=s))
print(len(bl), 'buildings after joining the sheets')
grid = collections.defaultdict(list); G = 60
for i, b in enumerate(bl): grid[int(b['c'][0] // G), int(b['c'][1] // G)].append(i)
def near(x, y, r):
    for gy in range(int((y - r) // G), int((y + r) // G) + 1):
        for gx in range(int((x - r) // G), int((x + r) // G) + 1): yield from grid.get((gx, gy), ())
def inside(p, x, y):
    ins, j = False, len(p) - 1
    for i in range(len(p)):
        if (p[i][1] > y) != (p[j][1] > y) and x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]: ins = not ins
        j = i
    return ins
poly = lambda p: sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))) / 2
# the corners are rounded to about a metre: make the walls straight and square again, along the direction the neighbours share
def square(p, th):
    rot = cmath.exp(-1j * th); q = [complex(*v) for v in p]; o = q[0]; q = [(v - o) * rot for v in q]; n = len(q); E2 = []
    for i in range(n):
        a, b = q[i], q[(i + 1) % n]; d = b - a; l = abs(d)
        if l < .6: continue
        x = abs(d.real) >= abs(d.imag); off = min(abs(d.real), abs(d.imag)) / l
        if off > .5 and l > 3: return None                               # a slanted wall: leave this one alone
        E2.append([x, (a.imag + b.imag) / 2 if x else (a.real + b.real) / 2, l])
    M2 = []
    for e in E2:
        if M2 and M2[-1][0] == e[0]: f = M2[-1]; f[1] = (f[1] * f[2] + e[1] * e[2]) / (f[2] + e[2]); f[2] += e[2]
        else: M2.append(e[:])
    while len(M2) > 4 and M2[0][0] == M2[-1][0]: f, e = M2[0], M2.pop(); f[1] = (f[1] * f[2] + e[1] * e[2]) / (f[2] + e[2]); f[2] += e[2]
    if len(M2) < 4 or len(M2) % 2: return None
    r = []
    for i in range(len(M2)):
        a, b = M2[i - 1], M2[i]; r.append(complex(b[1], a[1]) if a[0] else complex(a[1], b[1]))
    r = [v / rot + o for v in r]; r = [(v.real, v.imag) for v in r]; A, B2 = poly(p), poly(r); return r if A * B2 > 0 and abs(B2 / A - 1) < .16 else None
sq = 0
for b in bl:
    x, y = b['c']; me = cmath.phase(b['s']); s = b['s']
    for i in near(x, y, 60):
        o = bl[i]
        if o is not b and abs(o['c'][0] - x) < 60 and abs(o['c'][1] - y) < 60 and abs(cmath.phase(o['s'] / b['s'])) < .55: s += o['s'] / abs(o['s']) * min(abs(o['s']), 400)
    r = square(b['p'], cmath.phase(s) / 4)
    if r: b['q'] = r; sq += 1
for b in bl: b['p'] = b.pop('q', None) or b['p']
print(sq, 'squared up')
# what each one is: its name on the map first, then what its size and its street say
names = ['']; nid = {'': 0}
def tag(name, kind, at, lv, pull):
    la, lo = map(float, at.split(',')); x, y = uv(lo, la); x *= MU; y *= MU; best, bd = None, pull
    for i in near(x, y, pull):
        b = bl[i]; d = 0 if inside(b['p'], x, y) else min(math.hypot(px - x, py - y) for px, py in b['p'])
        if b['a'] > 45 and d < bd: best, bd = b, d
        if not d: break
    if not best: return
    if name and not best.get('n'):
        if name not in nid: nid[name] = len(names); names.append(name)
        best['n'] = nid[name]
    if kind in OF and 'k' not in best: best['k'] = K[OF[kind]]
    elif kind not in ('yes', 'no', 'roof') and 'k' not in best: best['k'] = K['shop']
    if lv: best['lv'] = max(best.get('lv', 0), float(lv.split(';')[0]))
for n in named: tag(n[0], n[1], n[4], n[2] if n[1] != 'school' else '1', 14)
for p in places:
    if p[1] not in SKIP: tag(p[0], p[1], p[2], '', 45)
biz = collections.defaultdict(int)
for b in bl:
    if b.get('k', 0) > 2: biz[int(b['c'][0] // 90), int(b['c'][1] // 90)] += 1
hist = collections.Counter(); sheds = 0
for b in bl:
    if 'k' in b: continue
    x, y = b['c']; a = b['a']; home = big = 0
    for i in near(x, y, 60):
        o = bl[i]['a']; home += 80 < o < 420; big += o > 900
    com = sum(biz.get((int(x // 90) + i, int(y // 90) + j), 0) for i in (-1, 0, 1) for j in (-1, 0, 1)); quiet = home > 9 and home > big * 4
    b['k'] = K['shed'] if a < 62 else K['house'] if a < 420 and (quiet or not com) else (K['flats'] if home > 5 else K['shop'] if com or a < 1600 else K['works']) if a < 2600 else K['store'] if com > 1 else K['works']
    b['g'] = 1                                                           # a guess: the land use on the street map may know better
# wall colours: what the street photos nearest to the building show, else what is common in town
BASE = {'house': [(196, 180, 152), (214, 204, 184), (182, 160, 130), (170, 142, 112), (205, 196, 180), (160, 150, 134), (188, 172, 156), (150, 128, 104), (222, 216, 202), (166, 172, 158)], 'shop': [(204, 188, 160), (186, 152, 118), (212, 206, 194), (164, 104, 78), (196, 172, 140), (150, 88, 66), (176, 176, 166), (218, 206, 178)], 'works': [(186, 186, 182), (204, 198, 184), (164, 172, 176), (190, 176, 152)], 'office': [(196, 184, 164), (168, 160, 150), (210, 204, 192), (146, 116, 94)]}
G2 = collections.defaultdict(list)
for q in pals: x, y = uv(q[1], q[0]); G2[int(x * MU // 900), int(y * MU // 900)].append((x * MU, y * MU, q[2]))
h01 = lambda a, b: (math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1
def colour(b):
    x, y = b['c']; kn = KINDS[b['k']]; pal = BASE.get(kn, BASE['house'] if kn in ('shed', 'flats') else BASE['office'] if kn in ('hotel', 'clinic', 'civic', 'bank', 'school') else BASE['shop']); u, v, w = h01(round(x), round(y)), h01(round(y), round(x) + 3), h01(round(x) + 7, round(y)); best = None; bd = 900
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            for q in G2.get((int(x // 900) + i, int(y // 900) + j), ()):
                d = math.hypot(q[0] - x, q[1] - y)
                if d < bd: best, bd = q, d
    c = pal[int(u * len(pal))]
    if best and v < (.75 if bd < 250 else .45): c = best[2][int(u * len(best[2]))]
    return [max(40, min(238, round(t * (.93 + .12 * w)))) for t in c]
tiles = collections.defaultdict(list)
for b in bl: tiles[int(b['c'][0] / MU // 1), int(b['c'][1] / MU // 1)].append(b)
os.makedirs(out, exist_ok=True); total = 0
for f in os.listdir(out):
    if re.fullmatch(r'\d+_\d+\.bin', f): os.remove(f'{out}/{f}')
for (tx, ty), L in tiles.items():
    o = [struct.pack('<H', len(L))]
    for b in sorted(L, key=lambda b: -b['a']):
        kn = KINDS[b['k']]; h = b['h'] or 0; lv = b.get('lv', 0)
        if lv > 1 or lv and lv * 3.5 > h: h = lv * 3.5 + .6
        elif kn in ('house', 'shed'): h = 2.4 if kn == 'shed' else 5.9 if h > 5.6 else 2.75 + .1 * int(h01(b['c'][0], 5) * 4)
        else: h = max(h or 4.2 + 1.4 * h01(b['c'][0], 9), {'store': 6.4, 'works': 5.2, 'church': 6, 'hotel': 6.8, 'school': 4.2}.get(kn, 3.9))
        u = [(round((x / MU - tx) * E * 4), round((y / MU - ty) * E * 4)) for x, y in b['p']]
        if poly(u) < 0: u.reverse()                                      # clockwise on the map, like the tiles
        u = u[:60]; n = len(u); r, g, bb = colour(b); roof = int(h01(b['c'][1], b['c'][0]) * 256); flags = (1 if b.get('g') else 0) | (2 if n == 4 else 0); hist[kn] += 1
        o.append(struct.pack('<BBBBBBBBH', n, b['k'], r, g, bb, min(255, round(h * 5)), roof, flags, b.get('n', 0)) + b''.join(struct.pack('<hh', max(-32768, min(32767, x)), max(-32768, min(32767, y))) for x, y in u))
    d = b''.join(o); total += len(d); open(f'{out}/{tx}_{ty}.bin', 'wb').write(d)
xs = [t[0] for t in tiles]; ys = [t[1] for t in tiles]
json.dump(dict(names=names, box=[min(xs), min(ys), max(xs), max(ys)], tiles=[f'{x}_{y}' for x, y in sorted(tiles)]), open(f'{out}/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(tiles), 'tiles', round(total / 1e6, 2), 'MB', dict(hist), len(names) - 1, 'names')
