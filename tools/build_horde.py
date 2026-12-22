#!/usr/bin/env python3
"""build_horde.py - art and sound for the Uranus head aliens and the sentry gun.
Reads the finished weird head (never writes there) and the Team Fortress sentry files.
Writes public/horde/ and public/snd/.   python tools/build_horde.py"""
import json, os, struct, subprocess, wave
import numpy as np, cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HEAD = 'G:/Quake/Combat/_bakersfield_dev/weird_head/out'
TF = 'G:/Quake/Combat/_bakersfield_dev/staged_assets'
PAK = 'G:/Quake/Combat/id1/pak0.pak'
OUT, SND = f'{ROOT}/public/horde', f'{ROOT}/public/snd'
os.makedirs(OUT, exist_ok=True)


# ------------------------------------------------------------------ the head: the same mesh, thinned
def head():
    d = np.load(f'{HEAD}/head.npz')
    V, UV, NR, NC = d['v'], d['uv'], *d['grid']
    verts, uvs, tris = [], [], []

    def grid(start, nr, nc, step, flip):
        r = sorted(set(range(0, nr, step)) | {nr - 1})
        c = sorted(set(range(0, nc, step)) | {nc - 1})
        base = sum(len(a) for a in verts)
        idx = np.array([[start + i * nc + j for j in c] for i in r])
        verts.append(V[idx.ravel()]); uvs.append(UV[idx.ravel()])
        w = len(c)
        for i in range(len(r) - 1):
            for j in range(w - 1):
                a, b, cc, e = base + i * w + j, base + i * w + j + 1, base + (i + 1) * w + j + 1, base + (i + 1) * w + j
                tris.extend([(a, cc, b), (a, e, cc)] if flip else [(a, b, cc), (a, cc, e)])

    grid(0, NR, NC, 8, False)
    start = NR * NC
    while start < len(V):                       # the ears, two grids each
        grid(start, 26, 73, 4, False)
        start += 26 * 73
    v, uv, t = np.concatenate(verts), np.concatenate(uvs), np.array(tris)

    # hair: every fifth strand, as one flat ribbon, wider so the head still looks furry
    sv, suv = d['sv'].reshape(11000, 4, 3, 3), d['suv'].reshape(11000, 4, 3, 2)
    hv, huv, ht = [], [], []
    for s in range(0, 11000, 5):
        root, tip = sv[s, 0], sv[s, -1]
        side = (root[0] - root[1]) * 1.5
        a, b = root.mean(0), tip.mean(0)
        n = len(hv)
        hv.extend([a - side, a + side, b + side * .25, b - side * .25])
        huv.extend([suv[s, 0, 0]] * 4)
        ht.extend([(n, n + 1, n + 2), (n, n + 2, n + 3)])
    t = np.concatenate([t, np.array(ht) + len(v)])
    v, uv = np.concatenate([v, hv]), np.concatenate([uv, huv])

    # model axes (front -y, up z) -> game axes (front -z, up y)
    v = np.stack([-v[:, 0], v[:, 2], v[:, 1]], 1)
    v -= (v.max(0) + v.min(0)) / 2
    with open(f'{OUT}/head.bin', 'wb') as f:
        f.write(struct.pack('<II', len(v), len(t)))
        f.write(v.astype('<f4').tobytes()); f.write(uv.astype('<f4').tobytes()); f.write(t.astype('<u4').tobytes())
    tex = cv2.imread(f'{HEAD}/head_tex.png')
    cv2.imwrite(f'{OUT}/head.jpg', cv2.resize(tex, (1024, 878), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 90])
    print('head', len(v), 'verts', len(t), 'tris')


# ------------------------------------------------------------------ Quake models
def palette():
    with open(PAK, 'rb') as f:
        _, off, ln = struct.unpack('<4sii', f.read(12))
        f.seek(off)
        for _i in range(ln // 64):
            name, pos, size = struct.unpack('<56sii', f.read(64))
            if name.split(b'\0')[0] == b'gfx/palette.lmp':
                f.seek(pos)
                return np.frombuffer(f.read(768), np.uint8).reshape(256, 3)
    raise SystemExit('no palette in pak0')


def mdl(name, pal):
    b = open(f'{TF}/progs/{name}.mdl', 'rb').read()
    scale, org = np.array(struct.unpack_from('<3f', b, 8)), np.array(struct.unpack_from('<3f', b, 20))
    nskin, sw, sh, nv, nt, nf = struct.unpack_from('<6i', b, 48)
    p, skin = 84, None
    for _ in range(nskin):
        group = struct.unpack_from('<i', b, p)[0]; p += 4
        n = 1
        if group:
            n = struct.unpack_from('<i', b, p)[0]; p += 4 + 4 * n
        if skin is None:
            skin = np.frombuffer(b, np.uint8, sw * sh, p).reshape(sh, sw)
        p += sw * sh * n
    st = np.frombuffer(b, '<i4', nv * 3, p).reshape(nv, 3); p += nv * 12
    tri = np.frombuffer(b, '<i4', nt * 4, p).reshape(nt, 4); p += nt * 16
    frames = []
    for _ in range(nf):
        kind = struct.unpack_from('<i', b, p)[0]; p += 4
        n = 1
        if kind:
            n = struct.unpack_from('<i', b, p)[0]; p += 4 + 8 + 4 * n
        for _k in range(n):
            p += 24
            tv = np.frombuffer(b, np.uint8, nv * 4, p).reshape(nv, 4); p += nv * 4
            frames.append(tv[:, :3] * scale + org)
    uv, pos = [], [[] for _ in frames]
    for front, *ids in tri:
        for i in (ids[0], ids[2], ids[1]):      # Quake winds clockwise
            seam, s, t = st[i]
            if seam and not front:
                s += sw // 2
            uv += [(s + .5) / sw, (t + .5) / sh]
            for k, fr in enumerate(frames):
                x, y, z = fr[i] / 32            # Quake units to metres; forward x -> -z
                pos[k] += [round(float(-y), 4), round(float(z), 4), round(float(-x), 4)]
    cv2.imwrite(f'{OUT}/{name}.png', pal[skin][:, :, ::-1])
    json.dump({'uv': [round(float(u), 4) for u in uv], 'frames': pos}, open(f'{OUT}/{name}.json', 'w'), separators=(',', ':'))
    print(name, len(tri), 'tris', len(frames), 'frames')


# ------------------------------------------------------------------ sounds
SR = 44100
rng = np.random.default_rng(7)


def band(x, lo, hi):
    f = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR)
    f *= np.exp(-((np.log(np.maximum(q, 1)) - np.log((lo * hi) ** .5)) / (np.log(hi / lo) / 2)) ** 4)
    return np.fft.irfft(f, len(x))


def mp3(name, x, peak=.8):
    x = x / max(1e-9, np.abs(x).max()) * peak
    tmp = f'{OUT}/{name}.wav'
    with wave.open(tmp, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype('<i2').tobytes())
    ff(tmp, name)
    os.remove(tmp)


def ff(src, name):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-threads', '4', '-i', src, '-ac', '1', '-ar', '44100', '-b:a', '80k', f'{SND}/{name}.mp3'], check=True)


def gargle(dur, pitch, rate):
    t = np.arange(int(SR * dur)) / SR
    wob = 1 + .12 * np.sin(2 * np.pi * 2.3 * t) + .05 * band(rng.standard_normal(len(t)), 2, 12) * 20
    ph = np.cumsum(pitch * wob) / SR
    voice = sum(np.sin(2 * np.pi * ph * k) / k ** .7 for k in range(1, 22))
    voice = band(voice, 250, 900) + band(voice, 900, 2400) * .5 + voice * .12
    # bubbles: throat flapping plus random pops of rising tone
    flap = .25 + .75 * np.abs(np.sin(np.pi * rate * t + 2 * np.sin(2 * np.pi * 3.1 * t))) ** 2
    x = voice * flap
    for _ in range(int(dur * rate * 1.6)):
        i = rng.integers(0, len(t) - 2000); n = rng.integers(600, 1900)
        u = np.arange(n) / SR
        f0 = rng.uniform(220, 700)
        x[i:i + n] += np.sin(2 * np.pi * (f0 * u + f0 * 9 * u * u)) * np.hanning(n) * np.abs(x).max() * .35
    return x * np.minimum(1, np.minimum(t / .08, (dur - t) / .2))


def sounds():
    for i, (d, p, r) in enumerate([(1.3, 92, 17), (1.0, 128, 23), (1.6, 74, 13), (.8, 165, 27)]):
        mp3(f'h_gargle{i + 1}', gargle(d, p, r), .7)
    t = np.arange(int(SR * 1.4)) / SR
    noise = rng.standard_normal(len(t))
    sub = np.sin(2 * np.pi * np.cumsum(38 + 130 * np.exp(-t * 14)) / SR)
    boom = sub * np.exp(-t * 4) * 1.4 + band(noise, 60, 500) * 9 * np.exp(-t * 6) + band(noise, 900, 6000) * 3 * np.exp(-t * 22)
    mp3('h_boom', np.tanh(boom * 1.6), .95)
    s = np.arange(int(SR * .55)) / SR
    splat = band(rng.standard_normal(len(s)), 200, 2600) * np.exp(-s * 9) * (.4 + .6 * np.abs(np.sin(2 * np.pi * 31 * s)))
    splat += np.sin(2 * np.pi * (520 * s - 600 * s * s)) * np.exp(-s * 8) * .12
    mp3('h_splat', splat, .8)
    mp3('h_hit', gargle(.22, 190, 40), .75)
    mp3('h_bite', gargle(.5, 60, 34), .9)
    for src, name in [('turrset', 't_set'), ('turrspot', 't_spot'), ('turridle', 't_idle'), ('sniper', 't_fire')]:
        ff(f'{TF}/sound/weapons/{src}.wav', name)
    names = sorted(f[:-4] for f in os.listdir(SND) if f.endswith('.mp3'))
    json.dump(names, open(f'{SND}/index.json', 'w'), separators=(',', ':'))
    print('sounds', len(names))


head()
pal = palette()
mdl('turrbase', pal)
mdl('turrgun', pal)
sounds()
