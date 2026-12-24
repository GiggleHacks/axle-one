# make_booms.py v1.0 - the explosion, smoke and flame pictures (made here from noise and lit balls, nobody else's art) -> public/tex/booms.webp, for src/boom.js
# python -I tools/make_booms.py [preview.png]      needs numpy and Pillow. Six workers, about a minute.
# The atlas: cells of 128 px, 24 across, 21 down. Rows 0-17: twelve explosions of 6 x 6 cells, 36 frames each, four across.
# Row 18: 24 smoke puffs. Row 19: a flame that loops over 24 frames. Row 20: a soft dot, a ring, a flash.
import os, sys
os.environ['OMP_NUM_THREADS'] = '1'
import numpy as np
from PIL import Image
from multiprocessing import Pool

C, FR, KINDS = 128, 36, 12
N = 64
VOL = np.random.default_rng(7).random((N, N, N), dtype=np.float32)

def noise(x, y, z):                                      # value noise, repeats every 64
    xi, yi, zi = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32), np.floor(z).astype(np.int32)
    fx, fy, fz = x - xi, y - yi, z - zi
    fx, fy, fz = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz)
    xi &= 63; yi &= 63; zi &= 63; x1, y1, z1 = (xi + 1) & 63, (yi + 1) & 63, (zi + 1) & 63
    a = VOL[xi, yi, zi] * (1 - fx) + VOL[x1, yi, zi] * fx; b = VOL[xi, y1, zi] * (1 - fx) + VOL[x1, y1, zi] * fx
    c = VOL[xi, yi, z1] * (1 - fx) + VOL[x1, yi, z1] * fx; d = VOL[xi, y1, z1] * (1 - fx) + VOL[x1, y1, z1] * fx
    return (a * (1 - fy) + b * fy) * (1 - fz) + (c * (1 - fy) + d * fy) * fz

def fbm(x, y, z, o=3):
    s, a, f = 0, .57, 1.0
    for _ in range(o):
        s = s + noise(x * f, y * f, z * f) * a; a *= .52; f *= 2.13
    return s

def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def ramp(stops, t):
    xs = [s[0] for s in stops]
    return np.stack([np.interp(t, xs, [s[1][i] for s in stops]) for i in range(3)], -1).astype(np.float32)

FIRE = {
    'orange': [(0, (.10, .03, .02)), (.22, (.45, .07, .02)), (.42, (.88, .24, .02)), (.62, (1, .52, .05)), (.82, (1, .82, .26)), (1, (1, .98, .80))],
    'red':    [(0, (.07, .02, .02)), (.25, (.34, .03, .02)), (.48, (.72, .11, .01)), (.70, (1, .36, .02)), (.88, (1, .66, .14)), (1, (1, .93, .62))],
    'white':  [(0, (.20, .09, .05)), (.22, (.70, .28, .08)), (.42, (1, .62, .20)), (.62, (1, .86, .52)), (.8, (1, .96, .84)), (1, (1, 1, 1))],
    'blue':   [(0, (.03, .03, .16)), (.25, (.08, .12, .55)), (.48, (.10, .42, .96)), (.68, (.30, .76, 1)), (.85, (.72, .94, 1)), (1, (1, 1, 1))],
    'green':  [(0, (.01, .09, .03)), (.25, (.03, .34, .05)), (.48, (.14, .74, .07)), (.68, (.48, 1, .16)), (.85, (.84, 1, .55)), (1, (1, 1, .94))],
}
LIGHT = np.array([-.45, .72, .53], np.float32); LIGHT /= np.linalg.norm(LIGHT)

class Frame:                                             # premultiplied colour and alpha, painted back to front
    def __init__(s): s.rgb = np.zeros((C, C, 3), np.float32); s.a = np.zeros((C, C), np.float32)
    def box(s, x, y, r):
        x0, x1 = max(0, int(x - r)), min(C, int(x + r) + 2); y0, y1 = max(0, int(y - r)), min(C, int(y + r) + 2)
        if x1 <= x0 or y1 <= y0: return None
        gy, gx = np.mgrid[y0:y1, x0:x1].astype(np.float32); return (slice(y0, y1), slice(x0, x1)), gx - x, gy - y
    def over(s, k, col, a):
        s.rgb[k] = col * a[..., None] + s.rgb[k] * (1 - a[..., None]); s.a[k] = a + s.a[k] * (1 - a)
    def add(s, k, col, a, cover=.5):                     # light: it brightens, and hides little of what is behind
        s.rgb[k] += np.asarray(col, np.float32) * a[..., None]; s.a[k] = a * cover + s.a[k] * (1 - a * cover)
    def out(s):
        a = np.clip(s.a, 0, 1); rgb = np.where(a[..., None] > 1e-3, s.rgb / np.maximum(a, 1e-3)[..., None], s.rgb)
        gy, gx = np.mgrid[0:C, 0:C].astype(np.float32); d = np.maximum(np.abs(gx - 63.5), np.abs(gy - 63.5)); a = a * (1 - ss(57, 63.5, d))          # nothing reaches the edge of its cell
        return np.dstack([np.clip(rgb, 0, 1), a])

def ball(f, x, y, r, heat, smoke, alpha, seed, t, erode=0.0, pal='orange', rough=.55, stretch=1.0):
    """one lumpy ball of fire or smoke. heat 0..1, smoke its colour, erode 0..1 eats it into wisps"""
    if r < .6 or alpha <= .004: return
    b = f.box(x, y, r * 1.45 * max(1, stretch))
    if not b: return
    k, dx, dy = b; u, v = dx / r, dy / (r * stretch)
    q = seed * 3.77
    wx = fbm(u * 1.6 + q, v * 1.6, t * 2.2 + q, 3) - .5; wy = fbm(u * 1.6, v * 1.6 + q, t * 2.2 - q, 3) - .5
    u2, v2 = u + wx * rough * 1.25, v + wy * rough * 1.25
    d = np.sqrt(u2 * u2 + v2 * v2)
    n = fbm(u2 * 2.6 + q, v2 * 2.6 - t * 1.5, q + t * 1.8, 4)
    d = d + (n - .5) * rough * 1.1
    a = ss(1.04, .70, d)
    if erode > 0: a = a * ss(erode * .78 - .16, erode * .78 + .16, fbm(u * 2.1 + q + 11, v * 2.1 + t * .9, q, 4))
    a = a * alpha
    if a.max() <= .004: return
    nz = np.sqrt(np.clip(1 - np.minimum(d, 1) ** 2, 0, 1))
    n2 = fbm(u2 * 3.4 - q, v2 * 3.4 + t * 2.4, nz * 2 + q, 3)
    lit = np.clip(u2 * LIGHT[0] - v2 * LIGHT[1] + nz * LIGHT[2], -.2, 1)
    lum = .36 + .78 * np.clip(lit, 0, 1) + (n2 - .5) * .9
    col = np.asarray(smoke, np.float32) * np.clip(lum, .12, 1.5)[..., None]
    if heat > 0:
        h = heat * (.5 + 1.25 * ss(.28, .72, n2)) * (.62 + .48 * nz)          # hot in the creases, a darker crust between
        fire = ramp(FIRE[pal], np.clip(h, 0, 1)); m = ss(.12, .42, h)[..., None]
        col = col * (1 - m) + fire * m
        col += np.asarray(FIRE[pal][2][1], np.float32) * (np.clip(v2, 0, 1) * heat * .35)[..., None] * (1 - m)          # lit from the fire below
    f.over(k, col, a)

def glow(f, x, y, r, col, a, cover=.35, p=2.0):
    b = f.box(x, y, r)
    if not b: return
    k, dx, dy = b; d = np.sqrt(dx * dx + dy * dy) / r; f.add(k, col, np.clip(1 - d, 0, 1) ** p * a, cover)

def streak(f, x0, y0, x1, y1, w, col, a):                # a flying ember: bright at the head, thin at the tail
    cx, cy, L = (x0 + x1) / 2, (y0 + y1) / 2, max(np.hypot(x1 - x0, y1 - y0), .01)
    b = f.box(cx, cy, L / 2 + w * 2 + 1)
    if not b or a <= .01: return
    k, dx, dy = b; dx, dy = dx + cx - x0, dy + cy - y0; ex, ey = (x1 - x0) / L, (y1 - y0) / L
    s = np.clip((dx * ex + dy * ey) / L, 0, 1); d = np.hypot(dx - ex * s * L, dy - ey * s * L)
    f.over(k, np.asarray(col, np.float32) * np.ones(d.shape + (3,), np.float32), np.clip(1 - d / (w * (.35 + .65 * s)), 0, 1) * a * (.25 + .75 * s))

def ring(f, x, y, r, w, col, a, flat=1.0, t=0.0, seed=0):
    b = f.box(x, y, r + w * 2)
    if not b or a <= .01: return
    k, dx, dy = b; d = np.hypot(dx, dy / flat); n = fbm(dx * .09 + seed, dy * .09, t * 3, 3)
    f.add(k, col, np.exp(-(((d - r) + (n - .5) * w * 2.4) / w) ** 2) * a * (.5 + n), .45)

def ease(t, k): return (1 - np.exp(-t * k)) / (1 - np.exp(-k))

def dirs(rng, n):
    v = rng.normal(size=(n, 3)); return v / np.linalg.norm(v, axis=1)[:, None]

def embers(f, rng_seed, t, n, cx, cy, reach, col, width=1.3, grav=18, life=(.45, 1.0), up=False):
    g = np.random.default_rng(rng_seed)
    for i in range(n):
        ang = g.random() * 6.283; el = g.random()
        if up: ang = -np.pi / 2 + (g.random() - .5) * 2.6
        sp = reach * (.35 + .75 * el); L = life[0] + g.random() * (life[1] - life[0])
        if t > L: continue
        def at(tt):
            d = sp * ease(tt, 3.2); return cx + np.cos(ang) * d, cy + np.sin(ang) * d + grav * tt * tt
        x1, y1 = at(t); x0, y0 = at(max(0, t - .09)); fade = 1 - ss(L * .55, L, t)
        streak(f, x0, y0, x1, y1, width * (.6 + g.random() * .8), col, fade)

# ------------------------------------------------------------------ the twelve. Each: frame(t 0..1) -> Frame
def cloud(f, t, seed, n, cx, cy, reach, r0, r1, pal, smoke, cool=1.0, rise=10, flat=1.0, delay=0.0, fade=(.62, 1.0), heat0=1.15, rough=.55, updir=False):
    """the usual fireball: balls flying out from the middle, cooling into smoke and breaking up"""
    g = np.random.default_rng(seed); D = dirs(g, n); S = g.random((n, 5))
    if updir: D[:, 1] = -np.abs(D[:, 1])
    tt = (t - delay) / (1 - delay)
    if tt < 0: return
    for i in np.argsort(D[:, 2]):
        d, s = D[i], S[i]; inner = s[0] ** .5
        dist = reach * inner * ease(tt, 4.6)
        x = cx + d[0] * dist + (s[3] - .5) * 5; y = cy + d[1] * dist * flat - rise * tt ** 1.4 * (.6 + s[4] * .8) + (s[4] - .5) * 5
        r = (r0 + (r1 - r0) * ease(tt, 3.0)) * (.62 + .6 * s[1]) * (1.18 - .45 * inner)
        heat = heat0 * np.exp(-tt * (2.1 + 3.2 * inner + 2.2 * s[2]) / cool) * (1 - .12 * d[1])
        ball(f, x, y, r, heat, smoke, 1 - ss(fade[0] + s[2] * .14, fade[1], tt), seed + i * 1.31, tt, ss(.28, 1.0, tt) * (.75 + .3 * s[2]), pal, rough)

def k_classic(t):
    f = Frame(); glow(f, 64, 64, 58, (1, .5, .12), .75 * np.exp(-t * 9))
    cloud(f, t, 11, 34, 64, 68, 30, 7, 21, 'orange', (.30, .27, .25), rise=12)
    embers(f, 5, t, 26, 64, 66, 56, (1, .72, .25)); return f

def k_mushroom(t):
    f = Frame(); glow(f, 64, 86, 54, (1, .5, .1), .7 * np.exp(-t * 8))
    g = np.random.default_rng(21); h = 46 * ease(t, 2.6); cy = 92 - h; smoke = (.34, .29, .26)
    cloud(f, t, 22, 12, 64, 94, 26, 4, 11, 'orange', (.36, .28, .2), rise=2, flat=.3, cool=.7)
    for i in range(12):                                  # the stem
        u = i / 11; y = 94 - h * u + g.random() * 3; x = 64 + (g.random() - .5) * 9 + np.sin(u * 5 + t * 3) * 2
        ball(f, x, y, 5 + 7 * ease(t, 2) * (1 - u * .35), 1.0 * np.exp(-t * (3.6 - u)), smoke, (1 - ss(.66, .98, t)) * ss(0, .06, t + .03), 23 + i, t, ss(.45, 1, t), 'orange')
    for i in range(18):                                  # the cap rolls over on itself
        a = i / 18 * 6.283 + g.random() * .3; roll = t * 2.2
        x = 64 + np.cos(a) * (9 + 24 * ease(t, 2.4)); y = cy + np.sin(a) * (4 + 6 * ease(t, 2)) - np.cos(roll) * 2
        ball(f, x, y, (7 + 9 * ease(t, 2.5)) * (.75 + .5 * g.random()), 1.15 * np.exp(-t * (2.6 + 1.6 * g.random())), smoke, 1 - ss(.66, 1, t), 40 + i, t, ss(.45, 1, t), 'orange')
    ball(f, 64, cy - 6, 9 + 14 * ease(t, 2.5), 1.2 * np.exp(-t * 2.6), smoke, 1 - ss(.6, .95, t), 77, t, ss(.45, 1, t), 'orange')
    embers(f, 6, t, 12, 64, 92, 46, (1, .7, .25), up=True, grav=34); return f

def k_ground(t):
    f = Frame(); dirt = (.40, .30, .20); glow(f, 64, 96, 56, (1, .55, .15), .8 * np.exp(-t * 10), p=1.6)
    g = np.random.default_rng(31)
    for i in range(16):                                  # soil thrown up in fingers, and falling back
        ang = -np.pi / 2 + (g.random() - .5) * 2.1; sp = 34 + g.random() * 58; grav = 62
        for j in range(3):
            tt = max(0, t - j * .045); d = sp * ease(tt, 2.6); x = 64 + np.cos(ang) * d; y = 98 + np.sin(ang) * d + grav * tt * tt
            ball(f, x, min(y, 100), (3.2 + 5 * ease(t, 2)) * (1 - j * .2), .35 * np.exp(-t * 9), dirt, (1 - ss(.5, .92, t)) * (1 - j * .18), 31 + i * 3 + j, t, ss(.25, 1, t), 'orange', .7)
    cloud(f, t, 33, 22, 64, 94, 30, 7, 18, 'orange', (.34, .26, .18), rise=18, updir=True, cool=.9)
    for i in range(9):                                   # the dust ring hugging the ground
        x = 64 + (i - 4) / 4 * (14 + 34 * ease(t, 3.2)); ball(f, x, 99 + (i % 2) * 3, 5 + 9 * ease(t, 2.5), 0, (.52, .42, .30), (1 - ss(.55, 1, t)) * ss(0, .1, t) * .85, 90 + i, t, ss(.3, 1, t))
    embers(f, 7, t, 18, 64, 96, 62, (1, .68, .22), up=True, grav=52); return f

def k_star(t):
    f = Frame(); glow(f, 64, 64, 60, (1, .66, .2), .95 * np.exp(-t * 7), p=1.7)
    cloud(f, t, 41, 16, 64, 64, 17, 6, 15, 'orange', (.24, .22, .22), rise=6, cool=.8)
    embers(f, 8, t, 70, 64, 64, 66, (1, .80, .36), width=1.5, grav=22, life=(.4, 1.0))
    embers(f, 9, t, 30, 64, 64, 46, (1, .48, .08), width=2.0, grav=28, life=(.3, .8))
    glow(f, 64, 64, 22, (1, .95, .75), np.exp(-t * 12), .7, 1.2); return f

def k_double(t):
    f = Frame(); glow(f, 48, 74, 46, (1, .48, .1), .7 * np.exp(-t * 10))
    cloud(f, t, 51, 20, 49, 75, 22, 6, 17, 'red', (.22, .18, .17), rise=9)
    if t > .14: glow(f, 80, 52, 46, (1, .7, .25), .85 * np.exp(-(t - .14) * 11))
    cloud(f, t, 52, 24, 79, 52, 24, 7, 19, 'orange', (.30, .26, .24), rise=10, delay=.14)
    embers(f, 10, t, 14, 50, 74, 44, (1, .65, .2)); embers(f, 11, max(0, t - .14), 18 if t > .14 else 0, 78, 52, 46, (1, .8, .4)); return f

def k_flash(t):
    f = Frame(); glow(f, 64, 64, 63, (1, .93, .78), np.exp(-t * 6), .65, 1.3)
    cloud(f, t, 61, 28, 64, 66, 27, 8, 19, 'white', (.56, .53, .50), rise=8, cool=.75, fade=(.45, .95))
    ring(f, 64, 66, 10 + 52 * ease(t, 3.6), 3.2, (1, .86, .66), 1.1 * (1 - ss(.15, .7, t)), .42, t)
    g = np.random.default_rng(62)
    for i in range(14):
        a = g.random() * 6.283; L = (26 + g.random() * 34) * ease(t * 3 if t < .33 else 1, 3)
        streak(f, 64 + np.cos(a) * L * .25, 64 + np.sin(a) * L * .25, 64 + np.cos(a) * L, 64 + np.sin(a) * L, 1.6, (1, .95, .8), np.exp(-t * 11))
    embers(f, 12, t, 20, 64, 66, 54, (1, .9, .6), width=1.1); return f

def k_oily(t):
    f = Frame(); soot = (.085, .072, .07); glow(f, 64, 80, 52, (1, .42, .06), .65 * np.exp(-t * 6))
    g = np.random.default_rng(71)
    for i in range(26):                                  # black smoke boiling up, orange licking out of it
        born = i / 26 * .42; tt = t - born
        if tt < 0: continue
        x = 64 + (g.random() - .5) * (18 + 36 * ease(tt, 2)) ; y = 92 - 62 * ease(tt, 1.5) * (.5 + g.random() * .7)
        r = 7 + 13 * ease(tt, 2.2) * (.7 + .6 * g.random())
        ball(f, x, max(y, r * .75 + 8), r, 1.05 * np.exp(-tt * (3.4 + g.random() * 3)), soot, (1 - ss(.72, 1, t)) * .97, 71 + i, t, ss(.6, 1, t) * .9, 'orange', .62)
    cloud(f, t, 73, 12, 64, 88, 24, 7, 14, 'red', soot, rise=4, flat=.6, cool=1.3, fade=(.4, .85))
    embers(f, 13, t, 16, 64, 86, 50, (1, .62, .15), up=True, grav=40); return f

def arcs(f, t, seed, cx, cy, reach, col, a, n=9):        # forked lightning thrown out of an energy blast
    g = np.random.default_rng(seed + int(t * FR) // 2)
    for i in range(n):
        ang = g.random() * 6.283; x, y = cx + np.cos(ang) * reach * .2, cy + np.sin(ang) * reach * .2
        for j in range(5):
            ang += (g.random() - .5) * 1.5; x2, y2 = x + np.cos(ang) * reach * .17, y + np.sin(ang) * reach * .17
            streak(f, x, y, x2, y2, 1.7 - j * .2, col, a * (1 - j * .14)); x, y = x2, y2

def energy(t, pal, seed, smoke, hi, spark):
    f = Frame(); mid = FIRE[pal][2][1]; glow(f, 64, 64, 63, mid, .9 * np.exp(-t * 4.2), .4, 1.6)
    ring(f, 64, 64, 8 + 50 * ease(t, 3.2), 2.6, np.asarray(mid) * .8 + .1, 1.0 * (1 - ss(.2, .75, t)), 1.0, t, seed)
    cloud(f, t, seed, 30, 64, 64, 29, 6, 17, pal, smoke, rise=3, cool=1.15, heat0=1.2, rough=.75, fade=(.5, .96))
    arcs(f, t, seed, 64, 64, 26 + 38 * ease(t, 3), hi, 1 - ss(.3, .72, t))
    glow(f, 64, 64, 26, hi, np.exp(-t * 8), .6, 1.2)
    embers(f, seed + 1, t, 30, 64, 64, 60, spark, width=1.2, grav=4); return f

def k_plasma(t): return energy(t, 'blue', 81, (.10, .14, .34), (.78, .92, 1), (.55, .85, 1))
def k_green(t):  return energy(t, 'green', 91, (.08, .22, .10), (.86, 1, .70), (.55, 1, .30))

def k_cluster(t):
    f = Frame(); g = np.random.default_rng(101)
    pops = [(64, 70, 0.0, 1.0), (40, 58, .06, .8), (88, 62, .11, .85), (56, 40, .17, .75), (82, 86, .22, .7), (38, 84, .27, .65), (72, 46, .33, .8)]
    for i, (x, y, born, s) in enumerate(pops):
        if t < born: continue
        tt = t - born; glow(f, x, y, 30 * s, (1, .7, .25), .9 * np.exp(-tt * 14))
        cloud(f, t, 102 + i, 11, x, y, 14 * s, 4 * s, 13 * s, 'orange', (.26, .23, .22), rise=10, delay=born, cool=.85)
        embers(f, 110 + i, tt, 7, x, y, 30 * s, (1, .78, .32), width=1.1, life=(.2, .55))
    return f

def k_torus(t):
    f = Frame(); glow(f, 64, 66, 60, (1, .55, .15), .75 * np.exp(-t * 8))
    g = np.random.default_rng(121); R = 8 + 40 * ease(t, 3.0)
    order = sorted(range(30), key=lambda i: np.sin(i / 30 * 6.283))
    cloud(f, t, 122, 10, 64, 66, 12, 7, 14, 'orange', (.28, .24, .22), rise=16, cool=.8, fade=(.45, .85))
    for i in order:                                      # a rolling ring of fire, seen from a little above
        a = i / 30 * 6.283 + g.random() * .12; s = g.random()
        x = 64 + np.cos(a) * R; y = 66 + np.sin(a) * R * .46 - 8 * t + np.sin(t * 9 + i) * 1.5
        ball(f, x, y, (6 + 7 * ease(t, 2.4)) * (.8 + .4 * s), 1.15 * np.exp(-t * (2.0 + 2.4 * s)), (.27, .23, .21), 1 - ss(.62, 1, t), 123 + i, t, ss(.35, 1, t), 'orange', .62)
    ring(f, 64, 66, R * 1.18, 2.4, (1, .8, .55), .7 * (1 - ss(.1, .55, t)), .46, t)
    embers(f, 14, t, 24, 64, 66, 60, (1, .74, .28), grav=16); return f

def k_pillar(t):
    f = Frame(); glow(f, 64, 98, 50, (1, .55, .12), .85 * np.exp(-t * 4.5))
    g = np.random.default_rng(131)
    cloud(f, t, 132, 18, 64, 94, 26, 8, 16, 'orange', (.2, .16, .14), rise=8, flat=.45, cool=1.4)
    for i in range(30):                                  # a jet of fire straight up, with a crown of smoke
        born = i / 30 * .45; tt = t - born
        if tt < 0: continue
        h = 84 * ease(tt, 2.3) * (.7 + .4 * g.random()); spread = (g.random() - .5) * (6 + h * .34)
        x = 64 + spread; y = 96 - h; r = 8 + 10 * ease(tt, 1.8) * (.6 + .6 * g.random())
        ball(f, x, max(y, r * .7 + 9), r, 1.2 * np.exp(-tt * (2.6 + g.random() * 2)), (.24, .20, .19), 1 - ss(.66, 1, t), 133 + i, t, ss(.5, 1, t), 'orange', .6, 1.25)
    embers(f, 15, t, 24, 64, 96, 84, (1, .72, .26), up=True, grav=46); return f

MAKE = [k_classic, k_mushroom, k_ground, k_star, k_double, k_flash, k_oily, k_plasma, k_green, k_cluster, k_torus, k_pillar]

def one(job):
    kind, i = job
    if kind < KINDS: return job, MAKE[kind](i / (FR - 1) * .985 + .015).out()
    f = Frame(); g = np.random.default_rng(200 + i)
    if kind == KINDS:                                    # smoke puffs: grey, lit from above, soft and torn at the edge
        for j in range(9):
            a, d = g.random() * 6.283, g.random() ** .5 * 24
            ball(f, 64 + np.cos(a) * d, 64 + np.sin(a) * d, 17 + g.random() * 17, 0, (.80, .80, .80), .55 + g.random() * .35, 210 + i * 11 + j, i * .13, .18, rough=.8)
        o = f.out(); gy, gx = np.mgrid[0:C, 0:C].astype(np.float32); o[..., 3] *= 1 - ss(38, 62, np.hypot(gx - 63.5, gy - 63.5)); return job, o
    if kind == KINDS + 1:                                # flame, looping: the noise scrolls up by whole repeats of itself
        gy, gx = np.mgrid[0:C, 0:C].astype(np.float32); u = (gx - 64) / 42; v = (112 - gy) / 100          # v 0 at the foot, 1 at the tip
        s = i / 24
        n1 = (fbm(u * 2 + 5, (v * 2.2 - s * 4) * 8 / 8, 3.3 + 0 * u, 1) - .5)
        a1 = noise(u * 3 + 9, v * 4 - s * 64, 1.5 + 0 * u); a2 = noise(u * 6, v * 8 - s * 128, 7.5 + 0 * u); a3 = noise(u * 12, v * 14 - s * 192, 2.5 + 0 * u)
        turb = a1 * .55 + a2 * .3 + a3 * .15
        x = u + (noise(u * 2 + 3, v * 3 - s * 64, 9.5 + 0 * u) - .5) * .85 * np.clip(v, 0, 1) + n1 * 0
        wid = np.clip(1 - v, 0, 1) ** .75 * np.clip(v * 3.5 + .35, 0, 1) + 1e-3
        body = 1 - np.abs(x) / wid
        k = body * 1.15 + (turb - .52) * 1.7 - np.clip(v - .45, 0, 1) * .5
        a = ss(.02, .42, k) * ss(-.06, .05, v) * (1 - ss(.86, 1.02, v))
        heat = np.clip(k * .95 + .12 - v * .42, 0, 1)
        col = ramp(FIRE['orange'], heat); return job, np.dstack([col, a])
    gy, gx = np.mgrid[0:C, 0:C].astype(np.float32); d = np.hypot(gx - 63.5, gy - 63.5) / 62
    if i == 0: a = np.clip(1 - d, 0, 1) ** 1.6
    elif i == 1: a = np.exp(-((d - .78) / .09) ** 2) * (.55 + .9 * fbm(gx * .08, gy * .08, gx * 0 + 4, 3))
    else: a = np.clip(1 - d, 0, 1) ** 2.4 * 1.4
    return job, np.dstack([np.ones((C, C, 3), np.float32), np.clip(a, 0, 1)])

def cell(kind, i):                                       # where frame i of a kind sits, in cells
    if kind < KINDS: return (kind % 4) * 6 + i % 6, (kind // 4) * 6 + i // 6
    return i, 18 + (kind - KINDS)

def bleed(rgb, a):                                       # colour under clear pixels, so the edges do not turn dark when filtered
    have = (a > 8).astype(np.float32); col = rgb.astype(np.float32) * have[..., None]
    for _ in range(3):
        s = col.copy(); w = have.copy()
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)): s += np.roll(col, d, ax); w += np.roll(have, d, ax)
        new = (have == 0) & (w > 0); col[new] = s[new] / w[new][:, None]; have[new] = 1
    return col.astype(np.uint8)

if __name__ == '__main__':
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    jobs = [(k, i) for k in range(KINDS) for i in range(FR)] + [(KINDS, i) for i in range(24)] + [(KINDS + 1, i) for i in range(24)] + [(KINDS + 2, i) for i in range(3)]
    only = os.environ.get('ONLY')
    if only: jobs = [j for j in jobs if j[0] in [int(x) for x in only.split(',')]]
    with Pool(6) as p: done = dict(p.map(one, jobs, chunksize=3))
    atlas = np.zeros((21 * C, 24 * C, 4), np.float32)
    for (k, i), img in done.items():
        x, y = cell(k, i); atlas[y * C:(y + 1) * C, x * C:(x + 1) * C] = img
    a8 = (np.clip(atlas, 0, 1) * 255 + .5).astype(np.uint8)
    a8[..., :3] = bleed(a8[..., :3], a8[..., 3])
    if not only:
        out = os.path.join(root, 'public', 'tex', 'booms.webp')
        Image.fromarray(a8, 'RGBA').save(out, 'WEBP', quality=78, alpha_quality=82, method=5, exact=True)
        print(out, os.path.getsize(out) // 1024, 'KB')
    if len(sys.argv) > 1:                                # a sheet to look at: every third frame of each, over a dusk sky
        kinds = sorted({k for k, _ in done if k < KINDS}); W = 12
        pv = np.zeros(((len(kinds) + (0 if only else 3)) * C, W * C, 3), np.float32) + np.array([.16, .22, .34], np.float32)
        def put(row, col, img):
            a = img[..., 3:]; pv[row * C:(row + 1) * C, col * C:(col + 1) * C] = img[..., :3] * a + pv[row * C:(row + 1) * C, col * C:(col + 1) * C] * (1 - a)
        for r, k in enumerate(kinds):
            for c in range(W): put(r, c, done[(k, min(FR - 1, c * 3 + (1 if c else 0)))])
        if not only:
            for c in range(W): put(len(kinds), c, done[(KINDS, c * 2)]); put(len(kinds) + 1, c, done[(KINDS + 1, c * 2)])
            for c in range(3): put(len(kinds) + 2, c, done[(KINDS + 2, c)])
        Image.fromarray((np.clip(pv, 0, 1) * 255).astype(np.uint8)).save(sys.argv[1])
