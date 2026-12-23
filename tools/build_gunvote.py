# build_gunvote.py v1.0 - one page with every gun of the QCDE mod and the nine already in the game, each playing its own firing animation and sound, with vote buttons.
# python tools/build_gunvote.py <folder with QCDEv3.0.pk3 and QCDE_UT_Weapons_v3.0.pk3> <out.html>
import sys, os, io, re, json, struct, zipfile, base64, subprocess, hashlib
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from decorate_sim import actors, play
src, out = sys.argv[1], sys.argv[2]; here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STYLE = {'Default': (0, 'Quake Champions', 'Default'), 'Quake 1': (1, 'Quake 1', 'Quake1'), 'Quake 2': (2, 'Quake 2', 'Quake2'), 'Quake 3': (3, 'Quake 3', 'Quake3'), 'Quake 4': (4, 'Quake 4', 'Quake4'), 'ET QW': (5, 'Quake Wars', 'ETQW'), 'QCDE 1.0': (6, 'First QCDE', 'Default'), 'Half-Life': (7, 'Half-Life', 'HalfLife'), 'SeriousSam': (8, 'Serious Sam', 'SeriousSam')}
ORDER = ['Quake 1', 'Quake 2', 'Quake 3', 'Quake 4', 'Default', 'QCDE 1.0', 'ET QW', 'Half-Life', 'SeriousSam']
# role, folder, script, actor, refire
QC = [('melee', 'Gauntlet', 'Gauntlet', 'QCGauntlet', 6), ('mg', 'Machinegun', 'Machinegun', 'QCMachinegun', 4), ('hmg', 'HeavyMachineGun', 'HMachinegun', 'QCHeavyMachinegun', 5), ('sg', 'Shotgun', 'Shotgun', 'QCShotgun', 0), ('ssg', 'SuperShotgun', 'SShotgun', 'QCSuperShotgun', 0),
      ('ng', 'Nailgun', 'Nailgun', 'QCNailgun', 5), ('sng', 'SuperNailgun', 'SNailgun', 'QCSuperNailgun', 6), ('rl', 'RocketLauncher', 'RocketLauncher', 'QCRocketLauncher', 0), ('gl', 'Tribolt', 'Tribolt', 'QCTribolt', 0), ('lg', 'LightningGun', 'LightningGun', 'QCLightningGun', 12), ('rg', 'Railgun', 'Railgun', 'QCRailGun', 0), ('bfg', 'BFG', 'BFG', 'QCBFG', 2)]
UT = [('melee', 'Impact Hammer', 'Gauntlet', 'QCGauntlet', 0, 24), ('mg', 'Enforcer', 'Machinegun', 'QCMachinegun', 2, 80), ('mg', 'Dispersion Pistol', 'Shotgun', 'QCShotgun', 0, 80), ('hmg', 'Minigun', 'HMachinegun', 'QCHeavyMachinegun', 5, 60), ('sg', 'Mini Flak Cannon', 'Shotgun', 'QCShotgunDM', 0, 80), ('ssg', 'Flak Cannon', 'SShotgun', 'QCSuperShotgun', 0, 80), ('ng', 'Link Gun', 'Nailgun', 'QCNailgun', 3, 80),
      ('sng', 'Pulse Gun', 'SNailgun', 'QCSuperNailgun', 4, 60), ('rl', 'UT Rocket Launcher', 'RocketLauncher', 'QCRocketLauncher', 0, 80), ('gl', 'Ripper (saw blades)', 'Tribolt', 'QCTribolt', 0, 80), ('gl', 'Bio Rifle', 'Tribolt', 'QCTriboltDM', 1, 24), ('lg', 'Shock Rifle', 'LightningGun', 'QCLightningGun', 0, 80), ('rg', 'Sniper Rifle', 'Railgun', 'QCRailGun', 0, 80), ('bfg', 'Redeemer', 'BFG', 'QCBFG', 0, 80)]
NAME = {'Gauntlet': 'Gauntlet', 'Machinegun': 'Machine Gun', 'HeavyMachineGun': 'Heavy Machine Gun', 'Shotgun': 'Shotgun', 'SuperShotgun': 'Super Shotgun', 'Nailgun': 'Nailgun', 'SuperNailgun': 'Super Nailgun', 'RocketLauncher': 'Rocket Launcher', 'Tribolt': 'Tri-bolt', 'LightningGun': 'Lightning Gun', 'Railgun': 'Railgun', 'BFG': 'BFG'}
def f(s, l, t=1, x=0, y=32): return [(s + c, t, x, y) for c in l]
NOW = [('sg', 'Shotgun', 1, 'SHTNA', f('SHTA', 'ABCDE') + f('SHTN', 'ABCDEFGHIJKLKJIHGFEDCA'), [(0, 'sgfire'), (13, 'stgnpump')]),
       ('hmg', 'Ripper', 2, 'RIPRB', (f('RIPR', 'DWHFYH')) * 4, [(i * 3, 'ripprpew') for i in range(8)]),
       ('rl', 'Rocket Launcher', 3, 'RLNGA', f('RLNF', 'ABCDEFGH') + f('RLNG', 'AAA') + f('RLNG', 'BCD', 2), [(0, 'dsrfire'), (1, 'dsrlaun')]),
       ('sng', 'Plasma Gun', 4, 'PLSNA', f('PLST', 'ABCD') * 5, [(i * 4, 'plsm9') for i in range(5)]),
       ('mg', 'Assault Rifle', 5, 'RIFGA', (f('RIFF', 'ABC') + f('RIFS', 'B')) * 5, [(i * 4, 'rifle') for i in range(5)]),
       ('bfg', 'BFG 9000', 6, 'BFGNA', f('BFGC', 'ABCD') * 7 + f('BFGA', 'ABCDCB', 2), [(0, 'bfgcharg'), (30, 'bfgfire')]),
       ('ssg', 'Super Shotgun', 7, 'SHTZA', f('SHOF', 'AB', 2) + f('SHOF', 'CDEFGHI') + f('SHT5', 'ABCD', 2) + f('SHT7', 'LMNO', 2) + f('SHT7', 'PP', 4) + f('SHT7', 'ONML', 2) + f('SHT5', 'DCBA', 2), [(0, 'sgfire'), (33, 'shell_in'), (41, 'stgnpump')]),
       ('hmg', 'Minigun', 8, 'CHGSA', f('CHSP', 'ABCDEFG') + f('CHAF', 'ABCD') * 6 + f('CHSP', 'GFEDCBA', 2), [(0, 'minispin')] + [(7 + i * 2, 'minifire') for i in range(12)]),
       ('lg', 'Flamethrower', 9, 'FLMTA', f('FLMT', 'DE', 2) * 9, [(i * 9, 'flamer') for i in range(4)])]
Z = {k: zipfile.ZipFile(os.path.join(src, n)) for k, n in (('qc', 'QCDEv3.0.pk3'), ('ut', 'QCDE_UT_Weapons_v3.0.pk3'))}
LUMP = {k: {n.rsplit('/', 1)[1].split('.')[0].upper(): n for n in z.namelist() if n.startswith('Sprites/') and not n.endswith('/') and 'brightmaps' not in n.lower()} for k, z in Z.items()}
FILES = {k: {n.lower(): n for n in z.namelist()} for k, z in Z.items()}
def sndinfo():
    M = {}
    for k, z in Z.items():
        for n in z.namelist():
            if '/' in n or not n.upper().startswith('SNDINFO'): continue
            for l in re.sub(r'//[^\n]*', '', z.read(n).decode('latin1')).splitlines():
                if (m := re.match(r'\s*\$random\s+"?([\w/.]+)"?\s*\{\s*"?([\w/.]+)', l)): M[m.group(1).lower()] = ('ref', m.group(2).lower())
                elif (m := re.match(r'\s*"?([\w/.]+)"?\s*=?\s*"([^"]+)"\s*$', l)) and not l.strip().startswith('$'): M[m.group(1).lower()] = (k, m.group(2))
    return M
SI, SND, POOL = sndinfo(), {}, ThreadPoolExecutor(6)            # six at a time, so the computer stays usable
def ff(data, cut):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-threads', '2', '-i', 'pipe:0', '-t', str(cut), '-ac', '1', '-ar', '32000', '-af', f'afade=t=out:st={cut - .15}:d=0.15', '-c:a', 'libmp3lame', '-b:a', '56k', '-f', 'mp3', 'pipe:1'], input=data, capture_output=True); return r.stdout if r.returncode == 0 else b''
def sound(name=None, own=None):
    if own: data = open(f'{here}/public/snd/bd_{own}.mp3', 'rb').read()
    else:
        e = SI.get(name.lower())
        while e and e[0] == 'ref': e = SI.get(e[1])
        if not e: print('  no sound', name); return None
        p = e[1].lower(); p = p if p in FILES[e[0]] else next((q for q in FILES[e[0]] if q.rsplit('.', 1)[0] == p.rsplit('.', 1)[0]), None)
        if not p: print('  no file', e); return None
        data = Z[e[0]].read(FILES[e[0]][p])
    h = hashlib.md5(data).hexdigest()[:10]
    if h not in SND:
        SND[h] = POOL.submit(ff, data, 2.6)
    return h
def grab(k, lump):
    b = Z[k].read(LUMP[k][lump]); im = Image.open(io.BytesIO(b)).convert('RGBA'); i = b.find(b'grAb'); g = struct.unpack('>ii', b[i + 4:i + 12]) if i > 0 else (0, 0); return im, (-g[0], 32 - g[1])
def bake(ims):                                             # one strip per gun: every frame cut to the same box
    x0 = min(o[0] for _, o in ims.values()); y0 = min(o[1] for _, o in ims.values()); x1 = max(o[0] + i.width for i, o in ims.values()); y1 = max(o[1] + i.height for i, o in ims.values())
    y1 = min(y1, 262); x0, x1 = max(x0, -60), min(x1, 410); W, H = x1 - x0, y1 - y0; full = {}
    for n, (i, o) in ims.items(): c = Image.new('RGBA', (W, H)); c.paste(i, (o[0] - x0, o[1] - y0)); full[n] = c
    bb = [c.getchannel('A').getbbox() for c in full.values()]; bb = [b for b in bb if b]; b = (min(q[0] for q in bb), min(q[1] for q in bb), max(q[2] for q in bb), max(q[3] for q in bb)); b = (b[0] - 2, b[1] - 2, b[2] + 2, b[3] + 2); w, h = b[2] - b[0], b[3] - b[1]      # a clear rim, so no frame shows its neighbour's edge
    cols = min(len(full), max(1, 4000 // w)); s = Image.new('RGBA', (cols * w, -(-len(full) // cols) * h)); at = {}
    for j, (n, c) in enumerate(full.items()): s.paste(c.crop(b), (j % cols * w, j // cols * h)); at[n] = j
    f = io.BytesIO(); s.save(f, 'WEBP', quality=82, alpha_quality=90, method=5); return base64.b64encode(f.getvalue()).decode(), at, [w, h, cols, x0 + b[0], y0 + b[1]]
G = []
def add(id, role, name, style, ims, ready, fire, snds, own=0):
    low = ims[ready][1][1] + ims[ready][0].getchannel('A').getbbox()[3]; low = min(low, 200 if own else 224); G.append(POOL.submit(finish, ims, ready, fire, snds, {'low': low, 'x0': 10 if ims[ready][1][0] + ims[ready][0].getchannel('A').getbbox()[0] < 85 else 90, 'id': id, 'role': role, 'name': name, 'style': style, 'own': own}))
def finish(ims, ready, fire, snds, g): img, at, box = bake(ims); return {**g, 'img': img, 'box': box, 'r': at[ready], 'f': [[at.get(n, -1), t, x, y - 32] for n, t, x, y in fire], 's': [s for s in snds if s[1]]}
for role, folder, script, actor, refire in QC:
    A = actors(Z['qc'].read(f'Decorate/Weapons/{script}.QCD').decode('latin1')); have = {n.split('/')[3] for n in Z['qc'].namelist() if n.lower().startswith(f'sprites/weapons/{folder.lower()}/') and n.count('/') > 3}
    for st in [s for s in ORDER if s in have]:
        k = STYLE[st][0]; ready = play(A, actor, 'Ready', k, cap=4)[0][0][0]; fire, snd, _ = play(A, actor, 'Fire', k, refire=refire, cap=70, spr=ready[:4])
        names = {n for n, *_ in fire if n[:4] != 'TNT1'} | {ready}; ims = {n: grab('qc', n + '0') for n in sorted(names)}
        snd = [(t, sound(n), int(l)) for t, n, l in snd if '/Idle' not in n and 'Switch' not in n and '/Quad/' not in n][:6]
        add(f'{folder.lower()}-{re.sub("[^a-z0-9]", "", st.lower())}', role, NAME[folder], STYLE[st][1], ims, ready, fire, snd)
for role, name, script, actor, refire, cap in UT:
    A = actors(Z['ut'].read(f'Decorate/Weapons/{script}.QCD').decode('latin1')); ready = play(A, actor, 'Ready', cap=4)[0][0][0]; fire, snd, _ = play(A, actor, 'Fire', refire=refire, cap=cap, spr=ready[:4])
    names = {n for n, *_ in fire if n[:4] != 'TNT1'} | {ready}; ims = {n: grab('ut', n + '0') for n in sorted(names)}; snd = [(t, sound(n), int(l)) for t, n, l in snd if 'Switch' not in n and '/Quad/' not in n][:6]
    add('ut-' + re.sub('[^a-z0-9]+', '-', name.lower()).strip('-'), role, name, 'Unreal Tournament', ims, ready, fire, snd)
T = {}
for n, v in (('gundata.js', 'G'), ('gundata2.js', 'G2')): T.update(json.loads(re.search(rf'export const {v} = (\{{.*?\}});', open(f'{here}/src/{n}').read()).group(1)))
sheets = [Image.open(f'{here}/public/tex/{n}').convert('RGBA') for n in ('guns.png', 'guns2.png')]; L = [min(255, int(255 * (v / 255) ** .6 * 1.06)) for v in range(256)]
for role, name, key, ready, fire, snd in NOW:
    ims = {}
    for n in sorted({x[0] for x in fire} | {ready}):
        r = T[n]; i = sheets[1 if len(r) > 6 else 0].crop((r[0], r[1], r[0] + r[2], r[1] + r[3])); q = i.split(); i = Image.merge('RGBA', [c.point(L) for c in q[:3]] + [q[3]]); ims[n] = (i, (r[4], r[5]))
    add('now-' + name.lower().replace(' ', '-'), role, name, 'In the game now', ims, ready, fire, [(t, sound(own=n), 0) for t, n in snd], key)
G = [g.result() for g in G]; SND = {k: base64.b64encode(v.result()).decode() for k, v in SND.items()}; bad = {k for k, v in SND.items() if not v}
for g in G: g['s'] = [s for s in g['s'] if s[1] not in bad]
print('sounds that would not convert:', len(bad), '| guns without sound:', [g['id'] for g in G if not g['s']])
page = open(f'{here}/tools/gunvote.html', encoding='utf-8').read(); data = json.dumps({'guns': G, 'snd': SND}, separators=(',', ':')).replace('</', '<\\/')
font = base64.b64encode(open(f'{here}/public/fonts/jbm-500.woff2', 'rb').read()).decode() if os.path.exists(f'{here}/public/fonts/jbm-500.woff2') else base64.b64encode(open(f'{here}/dist/fonts/jbm-500.woff2', 'rb').read()).decode()
open(out, 'w', encoding='utf-8', newline='\n').write(page.replace('/*FONT*/', font).replace('/*DATA*/null', data)); print(len(G), 'guns', len(SND), 'sounds', os.path.getsize(out) // 1024, 'KB')
