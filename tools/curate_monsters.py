# curate_monsters.py v1.0 - only the creatures that are sharp, distinct and belong here. Recolours, jokes and blurs go, with their pictures and voices. Health comes from size.
# The number of a creature is its place in the list, so the ones left are counted again. Run it once on a full list. python3 tools/curate_monsters.py
import json, os
KEEP = {  # by id number in the list of 191
  'surface': [3, 5, 6, 9, 20, 28, 30, 34, 41, 53, 56, 57, 58, 63, 72, 77, 82, 84, 90, 97, 110, 111, 118, 119, 120, 121, 125, 128, 130, 135, 138, 151, 157, 164, 177, 180, 183, 185, 188],
  'underground': [1, 2, 7, 12, 13, 16, 17, 19, 52, 68, 74, 88, 89, 92, 108, 142, 147, 148, 150, 155, 160, 190],
  'deep': [26, 29, 43, 48, 51, 60, 80, 117, 136, 145, 181],
  'ultra_rare': [54, 62, 95, 170, 182, 187],
}
F = 'public/arsenal/monsters.json'; M = json.load(open(F)); assert len(M) == 191, 'already done'
# 48 a metre squared: a hound 60, a man 170, something three metres high 430, the biggest 850 and more. A gun does about 200 a second
def health(m): return int(min(1000, max(45, round(48 * m['h'] ** 2 * {'boss': 1.3, 'grunt': .85}.get(m['role'], 1) * (.8 if m['fly'] else 1) / 5) * 5)))
keep = {i: hab for hab, L in KEEP.items() for i in L}; out = []
for m in M:
    if m['idx'] not in keep:
        for p in (m['spr'], *m['s'].values()):
            if os.path.exists('public/' + p): os.remove('public/' + p)
        continue
    assert m['hab'] == keep[m['idx']], (m['idx'], m['name'], m['hab'])
    m['hp'] = health(m); m['spd'] = round(min(8, max(1 if m['spd'] <= 1 else 2.6, m['spd'])), 1); m['idx'] = len(out); out.append(m)
json.dump(out, open(F, 'w'), separators=(',', ':'), ensure_ascii=False); print(len(out), 'creatures')
