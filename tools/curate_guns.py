# curate_guns.py v1.0 - the found weapons: only these are in the game, with numbers set by hand. Everything else goes, pictures and sounds too.
# Numbers (idx) never change: saved arsenals and other players use them. Run it again after changing the table. python3 tools/curate_guns.py
# Yardstick, against monsters: the LMG does about 150 a second, the AK-47 230, the AWP 240 with one shot a second and a half. Found ones: plain 150-190, good 170-230, rare 220-290, legendary 280-350.
# tier: 0 plain, 1 good, 2 rare, 3 legendary. cr: how big a hole it digs (0 none, 1 a shovelful, 2 a room, 3 a hall). Digging is what the grenade launcher, rockets and BFG are for: only few of these do
import json, os
BRASS, FIRE, RED, BLUE, ICE, GREEN, VIOLET = (1, .78, .42), (1, .5, .14), (1, .18, .22), (.35, .6, 1), (.45, .88, 1), (.3, 1, .38), (.62, .4, 1)
#    idx: name, kind, damage, pieces, rate (35ths of a second), ammo, speed m/s, spread, tier, colour, what it says, and the rest
T = {
  240: ('Pump Shotgun', 'hitscan', 13, 10, 24, 60, 0, 4.6, 0, BRASS, 'Ten pellets, close up', {}),
  144: ('Battle Rifle', 'hitscan', 32, 1, 7, 160, 0, .5, 0, BRASS, 'Accurate, hits hard', {}),
  146: ('Military Rifle', 'hitscan', 17, 1, 4, 300, 0, 1.3, 0, BRASS, 'Full auto', {}),
  124: ('Stake Gun', 'bullet', 78, 1, 16, 80, 105, .3, 0, BRASS, 'Heavy stakes, go through things', {'prc': 1}),
  84: ('Crossbow', 'bullet', 125, 1, 28, 45, 120, 0, 0, BRASS, 'One bolt, dead straight, goes through things', {'prc': 1}),
  39: ('Sledgehammer', 'melee', 95, 1, 20, 250, 0, 0, 0, BRASS, 'Breaks bones and rock', {'cr': 1, 'slow': 3}),
  98: ('Drum Shotgun', 'hitscan', 9, 8, 13, 100, 0, 6.2, 1, BRASS, 'Automatic shotgun', {}),
  160: ('Triple Sawed-Off', 'hitscan', 15, 15, 40, 45, 0, 8, 1, FIRE, 'Three barrels at once', {'slow': 2}),
  113: ('Minigun', 'hitscan', 15, 1, 3, 450, 0, 2.6, 1, BRASS, 'Sprays, never stops', {}),
  223: ('Laser Gun', 'plasma', 34, 1, 6, 200, 130, .3, 1, RED, 'Fast bolts, no recoil', {}),
  159: ('Plasma Rifle', 'plasma', 36, 1, 6, 180, 90, 1, 1, GREEN, 'Steady plasma', {}),
  167: ('Needler', 'bullet', 12, 2, 4, 300, 95, 2, 1, BLUE, 'Pairs of needles', {}),
  32: ('Frost Gun', 'plasma', 28, 1, 5, 220, 80, 1.6, 1, ICE, 'Shards of ice', {}),
  156: ('Marksman Rifle', 'rail', 125, 1, 24, 50, 0, 0, 1, FIRE, 'Long range, one clean hole', {}),
  75: ('Mini-Missile Launcher', 'homing', 62, 1, 15, 60, 55, 1.2, 1, FIRE, 'Small missiles that follow', {'cr': 1}),
  142: ('Sawblade Launcher', 'blade', 85, 1, 22, 60, 60, 0, 1, BRASS, 'Blades that bounce off walls', {'bnc': 4, 'prc': 1}),
  243: ('Power Saw', 'melee', 34, 1, 6, 600, 0, 0, 1, BRASS, 'Hold it against something. Cuts rock', {'cr': 1}),
  209: ('Super Shotgun', 'hitscan', 15, 18, 38, 50, 0, 7, 2, ICE, 'Everything at once', {'slow': 2}),
  118: ('Zaiger Rifle', 'bullet', 24, 1, 3, 330, 130, 1.2, 2, RED, 'Fast and accurate', {}),
  245: ('Gatling Fury', 'hitscan', 24, 1, 3, 420, 0, 1.8, 2, FIRE, 'A steadier minigun', {}),
  74: ('Plasma Refractor', 'plasma', 18, 3, 8, 160, 85, 4, 2, BLUE, 'Three bolts side by side', {}),
  103: ('Tesla Cannon', 'beam', 21, 1, 3, 320, 0, 0, 2, ICE, 'Close range lightning', {}),
  88: ('Railgun', 'rail', 230, 1, 34, 40, 0, 0, 2, BLUE, 'One slug, no travel time', {}),
  131: ('Hurricane Cannon', 'rocket', 74, 1, 11, 80, 70, 2, 2, FIRE, 'Rocket after rocket', {'cr': 1}),
  151: ('Cluster Bomb Launcher', 'rocket', 90, 1, 38, 30, 48, 0, 2, FIRE, 'Bursts into four more', {'cr': 1, 'cl': 4}),
  56: ('Dynamite', 'grenade', 210, 1, 46, 25, 20, 0, 2, FIRE, 'Opens a room in the rock', {'cr': 2, 'bnc': 1}),
  3: ('Skull Staff', 'plasma', 120, 1, 17, 90, 70, 0, 2, RED, 'It screams at them', {}),
  176: ('Dragon King Shotgun', 'hitscan', 17, 20, 38, 45, 0, 7.5, 3, FIRE, 'Two barrels of fire', {'slow': 2}),
  163: ('Burst Laser Rifle', 'rail', 145, 2, 32, 60, 0, .4, 3, RED, 'Two beams, through armour', {}),
  31: ('Ruby Staff', 'nova', 48, 6, 34, 50, 60, 14, 3, RED, 'A fan of fire', {}),
  161: ("Hell's Reign", 'vortex', 220, 1, 52, 20, 26, 0, 3, VIOLET, 'Pulls them in, then goes off', {'cr': 2}),
  14: ('Unmaker', 'rail', 74, 4, 32, 45, 0, 3.4, 3, RED, 'Four beams at once', {}),
  18: ('BFG 10K', 'bfg', 420, 1, 56, 15, 42, 0, 3, GREEN, 'Opens a hall in the rock', {'cr': 3}),
}
KICK = {'melee': 2, 'beam': .5, 'bullet': 1.1, 'plasma': 1.1, 'blade': 2.6, 'homing': 2.8, 'rocket': 3.6, 'grenade': 2.4, 'nova': 4, 'vortex': 5, 'bfg': 7}
F = 'public/arsenal/weapons.json'; out = []
for w in json.load(open(F)):
    if w['idx'] not in T:
        for k in ('spr', 'snd'):
            if os.path.exists('public/' + w[k]): os.remove('public/' + w[k])
        continue
    name, kind, dmg, cnt, rate, ammo, spd, sprd, tier, col, say, more = T[w['idx']]; big = dmg * cnt; more = dict(more); slow = more.pop('slow', 1)
    if slow > 1 and not w.get('slow'): w['f'] = [[s[0], s[1] * slow, *s[2:]] for s in w['f']]; w['slow'] = slow          # a swing or a kick over in a fifth of a second looks like a flicker
    rec = KICK.get(kind) or min(6.5, .7 + big / 45)
    w.update(name=name, kind=kind, dmg=dmg, cnt=cnt, rate=rate, ammo=ammo, spd=spd, sprd=sprd, rec=round(rec, 1), col=list(col), brt=[1.3, 1.6, 2, 2.4][tier], scl=2 if kind == 'bfg' else 1.5 if kind == 'vortex' else .9 if tier < 2 else 1.1, cr=0, cl=0, bnc=0, prc=0, op=int(tier == 3), tier=tier, traits=say); w.update(more); out.append(w)
missing = set(T) - {w['idx'] for w in out}; assert not missing, missing
json.dump(out, open(F, 'w'), separators=(',', ':'), ensure_ascii=False)
for w in out: print(f"{w['tier']} {w['idx']:>3} {w['name']:<24}{w['kind']:<9}{w['dmg'] * w['cnt']:>4} a shot {w['dmg'] * w['cnt'] * 35 // w['rate']:>4} a second, {w['ammo'] * w['rate'] // 35:>3} s of fire") if __name__ == '__main__' else None
print(len(out), 'weapons')
