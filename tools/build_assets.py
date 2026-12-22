"""build_assets.py v1.0 - raw/ -> public/tex, public/data. Usage: build_assets.py planets|moons|height|sky|geo|stars"""
import sys, json, csv, gzip, numpy as np, cv2, subprocess, os
R, T, D = 'raw/', 'public/tex/', 'public/data/'
def save(name, im, q=86): cv2.imwrite(T + name, im, [cv2.IMWRITE_JPEG_QUALITY, q, cv2.IMWRITE_JPEG_PROGRESSIVE, 0])
def rs(im, w): return cv2.resize(im, (w, w // 2), interpolation=cv2.INTER_AREA)

def planets():
    for src, dst, w, q in [('8k_earth_daymap', 'earth', 8192, 84), ('8k_earth_nightmap', 'earth_night', 4096, 84), ('8k_earth_clouds', 'earth_clouds', 4096, 82),
                        ('8k_mercury', 'mercury', 4096, 84), ('4k_venus_atmosphere', 'venus', 2048, 88), ('8k_venus_surface', 'venus_surface', 4096, 80),
                        ('8k_mars', 'mars', 4096, 86), ('8k_moon', 'moon', 4096, 84), ('8k_jupiter', 'jupiter', 4096, 88), ('8k_saturn', 'saturn', 2048, 90),
                        ('2k_uranus', 'uranus', 1024, 92), ('2k_neptune', 'neptune', 2048, 90), ('8k_sun', 'sun', 2048, 86)]:
        im = cv2.imread(R + src + '.jpg'); im = rs(im, w) if im.shape[1] != w else im
        if dst == 'mars': g = im.mean(2, keepdims=True); im = ((im * .72 + g * .28) * np.array([1.05, 1.06, 1.0])).clip(0, 255).astype(np.uint8)
        save(dst + '.jpg', im, q)
    ring = cv2.imread(R + '8k_saturn_ring_alpha.png', cv2.IMREAD_UNCHANGED)
    cv2.imwrite(T + 'saturn_ring.png', cv2.resize(ring[ring.shape[0]//2:ring.shape[0]//2+1], (4096, 1), interpolation=cv2.INTER_AREA)); print('ring', ring.shape)

# tint: dark colour -> mid -> bright colour (RGB), gamma, from published true-colour views
MO = dict(io=None, europa=((92,58,38),(196,176,150),(240,234,222)), ganymede=((62,54,46),(140,128,112),(226,220,210)), callisto=((40,34,28),(112,98,82),(222,212,196)),
  titan=((70,44,18),(170,116,52),(226,172,96)), enceladus=((150,158,166),(224,230,234),(255,255,255)), rhea=((84,80,76),(172,168,162),(238,236,232)), dione=((84,82,80),(178,176,172),(244,243,240)),
  tethys=((104,102,98),(196,194,188),(248,247,243)), iapetus=((34,24,16),(134,118,98),(238,234,224)), mimas=((74,73,72),(166,164,162),(232,230,228)), triton=None,
  pluto=((58,30,18),(196,160,124),(250,238,220)), charon=((64,58,54),(140,132,126),(206,200,194)), ceres=((40,38,36),(92,88,84),(200,198,196)), vesta=((60,56,52),(132,126,118),(214,208,200)),
  phobos=((44,38,32),(104,92,80),(168,152,136)), deimos=((62,54,44),(132,118,98),(190,174,150)))
def moons():
    rng = np.random.default_rng(3)
    for k, ramp in MO.items():
        im = cv2.imread(R + f'moon_{k}.jpg'); g = im.max(2).astype(int); lo = im.min(2)
        hole = ((g < 18) | (lo > 246)).astype(np.uint8)
        hole = cv2.morphologyEx(hole, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); hole = cv2.dilate(hole, np.ones((13, 13), np.uint8))
        n, lab, st, _ = cv2.connectedComponentsWithStats(hole)
        for i in range(1, n):
            if st[i, 4] < 900 or (st[i, 1] > 90 and st[i, 1] + st[i, 3] < im.shape[0] - 90): hole[lab == i] = 0
        if hole.any():                                   # unseen terrain: mirror known latitudes in, then blend
            f = im.copy(); H = im.shape[0]
            for x in range(im.shape[1]):
                bad = np.where(hole[:, x])[0]; good = np.where(hole[:, x] == 0)[0]
                if len(bad) == 0 or len(good) < 50: continue
                a, b = good[0], good[-1]
                up = bad[bad < a]; dn = bad[bad > b]
                f[up, x] = im[np.clip(a + (a - up), a, b), x]; f[dn, x] = im[np.clip(b - (dn - b), a, b), x]
            # never-imaged ground fades to a smooth neutral tone within ~5 deg so no invented features are shown
            far = np.clip(cv2.distanceTransform(hole, cv2.DIST_L2, 5) / 30, 0, 1)[..., None]
            soft = cv2.GaussianBlur(f, (0, 0), 28); g2 = rng.normal(0, 1, (im.shape[0]//4, im.shape[1]//4)).astype(np.float32)
            soft = soft + cv2.resize(cv2.GaussianBlur(g2, (0, 0), 2), (im.shape[1], im.shape[0]))[..., None] * 26
            im = (f * (1 - far) + soft * far).clip(0, 255).astype(np.uint8)
            print(k, 'gap filled', round(hole.mean() * 100, 1), '%')
        if k == 'io':                                    # drop the seam line, calm the false-colour saturation
            x = 1023; im[:, x-4:x+5] = np.linspace(im[:, x-5].astype(float), im[:, x+6].astype(float), 9, axis=1)
            h = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(float); h[..., 1] *= .62; im = cv2.cvtColor(h.clip(0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR)
        elif k == 'triton':
            l = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(float); l = (l - np.percentile(l, 1)) / np.ptp(np.percentile(l, [1, 99])); l = np.clip(l, 0, 1)[..., None]
            im = ((1 - l) * np.array([120, 136, 160]) + l * np.array([222, 230, 246])).astype(np.uint8)
        if ramp:
            l = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32); a, b = np.percentile(l, [.6, 99.4]); l = np.clip((l - a) / (b - a), 0, 1)
            med = np.median(l); l = l ** (np.log(.5) / np.log(np.clip(med, .05, .95)))
            c = np.array(ramp, float)[:, ::-1]; l = l[..., None]
            im = np.where(l < .5, c[0] + (c[1] - c[0]) * l * 2, c[1] + (c[2] - c[1]) * (l * 2 - 1)).clip(0, 255).astype(np.uint8)
        save(k + '.jpg', im, 85)

def height():
    W, H = 2048, 1024
    m = np.fromfile(R + 'mola16_00n.img', '>i2').reshape(2880, 5760).astype(np.float32); m = np.roll(m, 2880, 1)       # to lon -180..180
    l = np.fromfile(R + 'ldem16.img', '<i2').reshape(2880, 5760).astype(np.float32) * .5; l = np.roll(l, 2880, 1)
    for k, a in (('mars', m), ('moon', l)):
        b = cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA).round().astype('<i2'); print(k, a.min(), a.max(), b[H//2, W//2])
        open(D + k + '_h.bin.gz', 'wb').write(gzip.compress(b.tobytes(), 9))

def sky():
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-threads', '8', '-i', R + 'milkyway.exr', '-pix_fmt', 'rgb48le', R + 'mw.png'], check=True)
    a = cv2.imread(R + 'mw.png', cv2.IMREAD_UNCHANGED).astype(np.float32) / 65535; print('mw', a.shape, a.max(), a.mean(), np.percentile(a, [50, 90, 99, 99.9]))
    a = a / np.percentile(a, 99.7); a = np.clip(a, 0, 1) ** .62
    save('milkyway.jpg', (a * 255).astype(np.uint8), 88)

def geo():
    out = []
    for f in json.load(open(R + 'countries50.json', encoding='utf8'))['features']:
        p = f['properties']; g = f['geometry']; P = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        polys = []
        for poly in P:
            rings = []
            for r in poly:
                q = np.round(np.array(r)[:, :2] * 100).astype(int); keep = np.r_[True, (np.abs(np.diff(q, axis=0)).sum(1) > 6)]; q = q[keep]
                if len(q) > 3: rings.append(np.vstack([q[:1], np.diff(q, axis=0)]).ravel().tolist())
            if rings: polys.append(rings)
        n = p['NAME_LONG'] if len(p['NAME_LONG']) < 28 else p['NAME']
        out.append(dict(n=n, i=p['ISO_A2_EH'], c=p['CONTINENT'], pop=int(p['POP_EST'] or 0), la=round(p['LABEL_Y'], 2), lo=round(p['LABEL_X'], 2), r=p['LABELRANK'], p=polys))
    json.dump(out, open(D + 'countries.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    pl = [[p['name'], p['adm0name'], round(f['geometry']['coordinates'][1], 3), round(f['geometry']['coordinates'][0], 3), int(p['pop_max']), int(p['adm0cap'] or 0)] for f in json.load(open(R + 'places50.json', encoding='utf8'))['features'] for p in [f['properties']]]
    json.dump(pl, open(D + 'places.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); print(len(out), 'countries', len(pl), 'places')

def stars():
    S, names = [], []
    PC = 3.2615638
    for r in csv.DictReader(open(R + 'hyg.csv', encoding='utf8')):
        d = float(r['dist']); m = float(r['mag'])
        if r['proper'] == 'Sol' or d <= 0: continue
        near = d < 25
        if m > 8.0 and not near and not r['proper']: continue
        if d >= 99999: d = 1500.; k = d / 99999.                                      # parallax unknown: park at 1500 pc
        else: k = 1.
        ci = float(r['ci']) if r['ci'] else .65
        nm = r['proper'] or (f"{r['bayer']} {r['con']}" if r['bayer'] else '') or (r['gl'] if near else '') or (f"HIP {r['hip']}" if r['hip'] else (f"HD {r['hd']}" if r['hd'] else ''))
        S.append((float(r['x'])*k*PC, float(r['y'])*k*PC, float(r['z'])*k*PC, m, ci, r['proper'], nm, r['spect'][:8]))
    S.sort(key=lambda s: s[3])
    a = np.array([s[:5] for s in S], '<f4'); a.tofile(D + 'stars.bin')
    json.dump(dict(n=[s[6] for s in S], s=[s[7] for s in S], p=[i for i, s in enumerate(S) if s[5]]), open(D + 'stars.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(len(S), 'stars', sum(1 for s in S if s[5]), 'named')
globals()[sys.argv[1]]()
