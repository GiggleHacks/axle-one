#!/usr/bin/env python3
"""fetch_ephem.py v1.0 - live positions from JPL Horizons -> ephem.json

Moons: orbital elements (ICRF equatorial frame, parent-centred) sampled over 24 days,
       reduced to one element set + a mean-longitude rate that includes precession.
Craft: heliocentric (or planet-centred) state vectors, Hermite-interpolated by the game.
Stdlib only. Usage: fetch_ephem.py OUT.json
"""
import sys, json, re, math, time, urllib.parse, urllib.request, datetime as dt
from concurrent.futures import ThreadPoolExecutor

OUT = sys.argv[1] if len(sys.argv) > 1 else 'ephem.json'
NOW = dt.datetime.now(dt.timezone.utc)
API = 'https://ssd.jpl.nasa.gov/api/horizons.api?'

# name: (horizons id, centre, sidereal period in days, parent)
MOONS = {
    'phobos': ('401', '499', 0.31891, 'mars'), 'deimos': ('402', '499', 1.26244, 'mars'),
    'mimas': ('601', '699', 0.942422, 'saturn'), 'enceladus': ('602', '699', 1.370218, 'saturn'),
    'tethys': ('603', '699', 1.887802, 'saturn'), 'dione': ('604', '699', 2.736915, 'saturn'),
    'rhea': ('605', '699', 4.517500, 'saturn'), 'titan': ('606', '699', 15.945421, 'saturn'),
    'iapetus': ('608', '699', 79.330183, 'saturn'),
    'miranda': ('705', '799', 1.413479, 'uranus'), 'ariel': ('701', '799', 2.520379, 'uranus'),
    'umbriel': ('702', '799', 4.144177, 'uranus'), 'titania': ('703', '799', 8.705872, 'uranus'),
    'oberon': ('704', '799', 13.463239, 'uranus'), 'triton': ('801', '899', 5.876854, 'neptune'),
    'charon': ('901', '999', 6.387223, 'pluto'),
}
SMALL = {'ceres': '1;', 'vesta': '4;'}
CRAFT = {
    'voyager1': ('-31', '10', 'sun'), 'voyager2': ('-32', '10', 'sun'), 'pioneer10': ('-23', '10', 'sun'),
    'newhorizons': ('-98', '10', 'sun'), 'parker': ('-96', '10', 'sun'), 'jwst': ('-170', '399', 'earth'),
    'juno': ('-61', '599', 'jupiter'), 'europaclipper': ('-159', '10', 'sun'), 'lucy': ('-49', '10', 'sun'),
    'psychecraft': ('-255', '10', 'sun'), 'mro': ('-74', '499', 'mars'), 'lro': ('-85', '301', 'moon'),
}

def get(**kw):
    q = dict(format='text', OBJ_DATA='NO', MAKE_EPHEM='YES', REF_SYSTEM='ICRF', REF_PLANE='FRAME',
             OUT_UNITS='KM-S', CSV_FORMAT='YES', TIME_TYPE='TDB')
    q.update(kw)
    url = API + '&'.join(f"{k}={urllib.parse.quote(chr(39)+v+chr(39)) if k!='format' else v}" for k, v in q.items())
    for a in range(3):
        try:
            t = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'galaxy-game'}), timeout=25).read().decode()
            m = re.search(r'\$\$SOE\n(.*?)\$\$EOE', t, re.S)
            if m:
                return [[c.strip() for c in l.split(',')] for l in m.group(1).strip().splitlines()]
            err = t[-300:]
        except Exception as e:
            err = repr(e)
        time.sleep(1.5)
    raise RuntimeError(err)

def day(d): return d.strftime('%Y-%m-%d %H:%M')

def elements(rows):
    # JDTDB, Date, EC, QR, IN, OM, W, Tp, N(deg/s), MA, TA, A, AD, PR
    return [dict(jd=float(r[0]), e=float(r[2]), i=float(r[4]), om=float(r[5]), w=float(r[6]),
                 n=float(r[8]) * 86400, ma=float(r[9]), a=float(r[11])) for r in rows]

def moon(k):
    hid, ctr, P, parent = MOONS[k]
    t0 = NOW - dt.timedelta(days=2)
    E = elements(get(COMMAND=hid, CENTER='500@' + ctr, EPHEM_TYPE='ELEMENTS', START_TIME=day(t0),
                     STOP_TIME=day(t0 + dt.timedelta(days=24)), STEP_SIZE='12h'))
    n0 = 360 / P
    lam = [x['om'] + x['w'] + x['ma'] for x in E]
    ref = E[0]['jd']
    res = []
    for x, l in zip(E, lam):                       # residual against the known period, unwrapped
        r = (l - lam[0] - n0 * (x['jd'] - ref) + 180) % 360 - 180
        res.append(r)
    for j in range(1, len(res)):
        while res[j] - res[j-1] > 180: res[j] -= 360
        while res[j] - res[j-1] < -180: res[j] += 360
    T = [x['jd'] - ref for x in E]
    mt, mr = sum(T) / len(T), sum(res) / len(res)
    slope = sum((t - mt) * (r - mr) for t, r in zip(T, res)) / sum((t - mt) ** 2 for t in T)
    m = E[4]                                       # element set nearest to "now"
    return k, dict(parent=parent, jd=m['jd'], a=sum(x['a'] for x in E) / len(E), e=m['e'], i=m['i'], om=m['om'],
                   w=m['w'], ma=m['ma'], n=n0 + slope)

def small(k):
    m = elements(get(COMMAND=SMALL[k], CENTER='500@10', EPHEM_TYPE='ELEMENTS', START_TIME=day(NOW),
                     STOP_TIME=day(NOW + dt.timedelta(days=1)), STEP_SIZE='1d'))[0]
    m['parent'] = 'sun'
    return k, m

def craft(k):
    hid, ctr, parent = CRAFT[k]
    if parent == 'sun':
        span, step = 120, '4d'
    elif k == 'jwst':
        span, step = 120, '4d'
    elif k == 'juno':
        span, step = 40, '6h'
    else:
        span, step = 8, '6m'
    last = None
    for back in (3, 40, 400, 900):                 # some trajectories end early; walk back until one answers
        t0 = NOW - dt.timedelta(days=min(back, 3) if back == 3 and span > 30 else (0.1 if back == 3 else back))
        try:
            R = get(COMMAND=hid, CENTER='500@' + ctr, EPHEM_TYPE='VECTORS', VEC_TABLE='2', START_TIME=day(t0),
                    STOP_TIME=day(t0 + dt.timedelta(days=span)), STEP_SIZE=step)
            return k, dict(parent=parent, s=[[float(r[0])] + [round(float(v), 5) for v in r[2:8]] for r in R])
        except Exception as e:
            last = e
    raise last

out = dict(version='1.0', generated=NOW.isoformat(timespec='seconds'), moons={}, small={}, craft={})
jobs = [(moon, k, 'moons') for k in MOONS] + [(small, k, 'small') for k in SMALL] + [(craft, k, 'craft') for k in CRAFT]
def run(j):
    try:
        return j[2], j[0](j[1]), None
    except Exception as e:
        return j[2], (j[1], None), str(e)[-160:]
with ThreadPoolExecutor(4) as ex:
    for grp, (k, v), err in ex.map(run, jobs):
        if v: out[grp][k] = v
        else: print('MISSING', k, err)
try:                                               # keep the previous entry if one source failed today
    old = json.load(open(OUT))
    for g in ('moons', 'small', 'craft'):
        for k, v in old[g].items(): out[g].setdefault(k, v)
except Exception: pass
if len(out['moons']) < 10: sys.exit('too few moons, keeping the old file')
json.dump(out, open(OUT + '.tmp', 'w'), separators=(',', ':'))
import os; os.replace(OUT + '.tmp', OUT)
print('ok', {g: len(out[g]) for g in ('moons', 'small', 'craft')})
