#!/usr/bin/env python3
"""prune_monsters.py - run once, on the list of 500: keeps only the monsters named below (nothing from the ordinary Doom family, no second copies, no soldiers, no jokes),
measures what can be seen in every frame, marks those with no death of their own (they shatter instead), and gives each its own voice. No downloads: new sounds are made from the ones that are there.
python3 tools/prune_monsters.py [--dry]"""
import json, os, subprocess, sys, tempfile, zlib
import numpy as np
from PIL import Image
KEEP = """
0 Amethyst Golem m|1 Wyrmling b|2 Crimson Lich g|3 Bone Abhorrent b|4 Maw Slug p|5 Pale Arachnoid i|6 Cerberus b|7 Rose Gargoyle b|35 Werewolf b|10 Verdigris Drake b|12 Tar Lurker p|13 Pitfiend b
20 Magma Hound f|22 Emerald Widow i|23 Nightmare Shade g|25 Sand Golem m|26 Spider Mother i|28 Iron Maw m|29 Tomb Ghoul h|31 Gill Beast b|32 Grey Visitor h|33 Bat Familiar a|37 Horned Apprentice h|39 Butcher Ghoul h|41 Yeti b|42 Tentacle p|47 Gill Strider b|48 Flesh Barbarian h|49 Crawler Tank m
50 Plated Colossus m|52 Moss Arachnopod i|53 Frost Arachnopod i|54 Magma Arachnopod i|55 Afrit f|61 Brass Titan m|65 Bone Piranha b|66 Moloch Wraith g|67 Night Crow a|69 Black Widow i|71 Dust Spider i|72 Swarm Pod p|75 Nosferatu g|76 Skull Totem g|77 Veiled Phantom g|79 Horned Sentinel m|82 Dusk Phantom g|83 Flesh Spawn p|84 Flame Dancer f|87 Blood Hound b|89 Mummy h
90 Red Ripper b|91 Drift Kraken p|93 Clay Gargoyle b|96 Ember Acolyte g|98 Metamind Spider m|106 Black Stalker i|107 Cyborg Master m|108 Gas Bag Nursery p|110 Matango p|111 Vinaya g|112 Twin-Headed Mauler b|114 Hooded Reaper g|118 Grey Reaper g|119 Shial Mastermind i|120 Sloth h|125 Pink Horror b|126 Spined Brute b|129 Ra-Sep-Re-Tep h
130 Marble Golem m|131 Balrog f|134 Coffin Lord g|135 The Watcher in Black g|136 Serpent Rider b|138 Bishop of Storms g|140 Weredragon b|151 Eldritch Head i|157 Moss Gargoyle b|158 Mother Brain p|159 Bullskull m|162 Gasbag p|163 Gemini b|167 Head in a Jar m|169 Deathknight h
171 Affrit f|172 Winged Balrog b|173 Coal Hound b|174 Chrome Beast m|177 Bone Knight h|179 Rust Chaos Serpent b|180 Centaur h|182 Ettin b|186 Jade Chaos Serpent b|187 Wendigo b|189 Cave Bat a|192 Ash Witch g|193 Fire Gargoyle f|203 Violet Wizard g|208 Plague Destroyer m|209 Larry the Chimera b
210 Lucy b|211 Bloated Butcher h|212 Split Butcher h|217 Satyr b|219 Iron Golem m|220 Night Satyr b|221 Bone Walker h|222 Stone Golem m|223 Bone Fiend h|224 Slayer Knight h|225 Knuckle Brute b|227 Chryssalid i|228 Chainsaw Ogre h|229 The Beggar h|233 Teal Kraken p|238 Slate Drake b|239 Lava Pod p|241 Storm Reaper g|243 Tchernobog f|249 Assault Crab m
250 Bone Dog b|251 Scabbie Savage h|255 Overseer h|262 Mist Wraith g|264 Storm Bishop g|266 Yellow-Eyed Kraken p|267 Iron Lich m|274 Jade Bramble p|275 Magma Bramble p|277 Probe Droid m|279 The Avatar g|280 Moloch m|286 Mad Chicken a|287 Cave Pig a|290 Feral Hound a|293 Snake Fiend b|296 Archon f|297 Gatekeeper i|299 Haunt g
306 The Black Knight h|308 Rad Roach i|309 Chrysalid Pod p|311 Paladin Mech m|313 Swamp Devil b|314 Killer Rabbit a|316 The Reaper g|321 Dune Gargoyle b|323 Owlbear b|324 Azazel b|325 Bormereth b|330 Emerald Hood g|331 Maulotaur b|332 Scrag g|335 Beast Rider b|338 Torch Gargoyle f|339 Canyon Gargoyle b
342 Thunder Priest g|344 Frost Bramble p|345 Volcabus f|346 Pale Ghost g|349 Red Sorcerer g|353 Reiver g|362 Cave Mole a|365 Archer Knight h|369 Blood Gargoyle b|371 Korax i|373 Shaggy Horror b|377 Skeleton Archer h|384 Grey Wolf a|385 Black Warg a|388 Night Walker b|395 Heresiarch g
405 Dog Guardian b|408 Carrion Crow a|414 Track Bot m|415 Clink i|424 Golden Seraph f|426 Giant Rat a|435 Trite i|442 Tiger a|443 One-Eyed Elephant a|446 Heavy Powersuit m|450 Skeleton Knight h|456 Ophidian b|459 Horned Tyrant b|460 Skull Cube m|462 Pit Guardian i|478 Death Cube m|482 Thorn Abominant i|492 Juggernaut m|495 Ghost Biker m|498 Bone Runner h
"""
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public'); DRY = '--dry' in sys.argv; SR = 32000
J = os.path.join(ROOT, 'arsenal/monsters.json'); L = json.load(open(J)); assert len(L) == 500, 'already done'
keep = []
for s in KEEP.replace('\n', '|').split('|'):
    s = s.strip()
    if s: i, rest = s.split(' ', 1); keep.append((int(i), rest[:-2], rest[-1]))
assert len({k[0] for k in keep}) == len(keep) and len({k[1] for k in keep}) == len(keep)
print(len(keep), 'of', len(L))
FLAT = {42, 77, 163, 192, 243, 280, 297, 299, 306, 330, 331, 346, 414, 424, 462, 478}          # looked at one by one: they are still standing in their last picture, or it is of something else
GROUND = {'Maw Slug', 'Tentacle', 'Swarm Pod', 'Skull Totem', 'Chrome Beast', 'Assault Crab', 'Torch Gargoyle'}; SLOW = {'Tentacle', 'Swarm Pod', 'Lava Pod', 'Chrysalid Pod', 'Skull Totem', 'Jade Bramble', 'Magma Bramble', 'Frost Bramble'}
def bounds(im, w, h, c, f):
    a = im[f // c * h:f // c * h + h, f % c * w:f % c * w + w, 3] > 90
    if not a.any(): return None
    x, y = np.where(a.any(0))[0], np.where(a.any(1))[0]; return (x[0] / w, (x[-1] + 1) / w, 1 - (y[-1] + 1) / h, 1 - y[0] / h, a.sum() / (w * h))
def sound(u):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(ROOT, u), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout; a = np.frombuffer(r, np.float32).astype(np.float64); p = np.abs(a).max() if len(a) else 0
    if p < 1e-4: return np.zeros(1)
    a = a / p; n = np.where(np.abs(a) > .02)[0]; return a[n[0]:n[-1] + 1]
def warp(a, r0, r1):          # played faster or slower, sliding from r0 to r1
    n = int(len(a) * 2 / (r0 + r1)); t = np.cumsum(np.linspace(r0, r1, n)); return np.interp(t[t < len(a) - 1], np.arange(len(a)), a)
def mix(a, b, k, at=0): n = max(len(a), len(b) + at); o = np.zeros(n); o[:len(a)] += a; o[at:at + len(b)] += b * k; return o
def voice(R, kind, what, h, pool):
    big = np.clip(1.32 - h * .2, .62, 1.3); a, b = pool[R.integers(len(pool))], pool[R.integers(len(pool))]; r = big * R.uniform(.88, 1.14)
    a = warp(a, r, r * (R.uniform(.55, .75) if what == 'die' else R.uniform(.88, 1.12))); b = warp(b, r * R.uniform(.5, .8), r * R.uniform(.45, .8)); a = mix(a, b, .55, int(R.uniform(0, .08) * SR)); t = np.arange(len(a)) / SR
    if kind == 'm': a = a * (.55 + .45 * np.sign(np.sin(2 * np.pi * R.uniform(38, 95) * t))) + .25 * np.round(a * 5) / 5
    elif kind == 'i': a = a * (.5 + .5 * np.abs(np.sin(2 * np.pi * R.uniform(14, 32) * t)))
    elif kind == 'g':
        e = np.zeros(len(a) + SR); e[:len(a)] = a[::-1] if what == 'see' else a
        for d in R.uniform(.05, .6, 9): k = int(d * SR); e[k:k + len(a)] += a * (.42 * (1 - d))
        a = e
    elif kind == 'f': a = a + np.convolve(R.normal(0, 1, len(a)), np.ones(14) / 14, 'same') * np.sqrt(np.abs(a)) * .5
    elif kind == 'p': a = a * (.6 + .4 * np.sin(2 * np.pi * (R.uniform(5, 10) * t + 1.4 * np.sin(2 * np.pi * 2.3 * t))))
    a = a[:int(SR * {'see': 2.2, 'atk': 1.1, 'die': 2.6}[what])]; a = a / (np.abs(a).max() + 1e-9); a = np.tanh(a * 1.5) * .8; n = min(len(a) // 3, int(.18 * SR)); a[-n:] *= np.linspace(1, 0, n); return a
from collections import Counter
used = Counter(u for i, _, _ in keep for u in set(L[i]['s'].values())); every = Counter(u for m in L for u in m['s'].values()); byk = {k: [] for k in 'bigmhapdf'}; seen = set(); common = []
cache = {}; get = lambda u: cache.setdefault(u, sound(u))
if not DRY:
    for i, _, k in keep:
        for u in L[i]['s'].values():
            if u not in seen and SR * .18 < len(get(u)) < SR * 4: seen.add(u); (common if '/m_' in u else byk[k]).append(get(u))
raw = lambda u: open(os.path.join(ROOT, u), 'rb').read(); bytes_seen = set()
out, made, sh, taken = [], 0, 0, set()
for n, (i, name, kind) in enumerate(keep):
    m = L[i]; w, h, c = m['box']; im = np.array(Image.open(os.path.join(ROOT, m['spr'])).convert('RGBA')); fr = {f: bounds(im, w, h, c, f) for f in sorted({m['idle'], *(x[0] for x in m['w'] + m['a'] + m['d'])})}
    live = [fr[f] for f in {m['idle'], *(x[0] for x in m['w'])} if fr[f]]; hb = [round(float(np.median([b[j] for b in live])), 3) for j in range(4)]
    m['sh'] = int(i in FLAT or len(m['d']) < 3); sh += m['sh']
    m.update(name=name, hb=hb, fb={str(f): [round(float(v), 3) for v in fr[f][:4]] for f in sorted({m['idle'], *(x[0] for x in m['w'] + m['a'])}) if fr[f]}, kind=kind, hp=int(min(900, m['hp'] if m['hp'] <= 240 else 240 + (m['hp'] - 240) * .5)))
    if len(m['fb']) == 0: print('empty', i, name)
    for what in ('see', 'atk', 'die'):
        u = m['s'][what]
        if not DRY and (len(get(u)) < SR * .12 or raw(u) in bytes_seen): u = '/m_'          # silent, or the same recording under another name
        if '/m_' not in u: bytes_seen.add(raw(u))
        if '/m_' not in u and used[u] == 1 and list(m['s'].values()).count(u) == 1 and u not in taken: taken.add(u); continue
        made += 1; v = f'arsenal/msnd/v_{i:03d}_{what}.mp3'
        if not DRY:
            pool = byk[kind] + common if len(byk[kind]) < 8 else byk[kind] + common[:6]; R = np.random.default_rng(zlib.crc32(f'{i}{what}'.encode())); a = voice(R, kind, what, m['h'], pool)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '64k', os.path.join(ROOT, v)], input=a.astype(np.float32).tobytes(), check=True)
        m['s'][what] = v; taken.add(v)
    if name in GROUND: m['fly'] = 0
    if name in SLOW: m['spd'] = 1
    m['idx'] = n; out.append(m)
print('shatter', sh, 'new sounds', made, Counter(m['hab'] for m in out), Counter(m['beh'] for m in out)); print('hb', [(m['name'], m['h'], m['hb']) for m in out][:12])
if not DRY:
    json.dump(out, open(J, 'w'), separators=(',', ':')); want = {m['spr'] for m in out} | {u for m in out for u in m['s'].values()}
    for d in ('mspr', 'msnd'):
        for f in os.listdir(os.path.join(ROOT, 'arsenal', d)):
            if f'arsenal/{d}/{f}' not in want: os.remove(os.path.join(ROOT, 'arsenal', d, f))
