# prune_guns.py v1.0 - takes the bad ones out of the found weapons and sets the rest straight in the hand. Numbers (idx) never change: saved arsenals and other players use them. python3 tools/prune_guns.py
import json, os
from PIL import Image
CUT = {
  'jokes: knives with a rude finger, blunts, a snowball, a dog, a mower, a bare hand': [211, 212, 213, 214, 215, 216, 217, 218, 237, 238, 239, 198, 232, 246, 99],
  'cartoons in white gloves, and a turquoise block': [53, 73, 109, 143, 171, 220, 230, 248],
  'at rest a scrap or a blur, or half a picture': [10, 13, 24, 100, 150, 219, 221, 45, 40, 23, 67, 91, 226],
  'cut off hands in the air, or gone while it fires': [9, 30, 55, 60, 63, 101, 106, 173, 174, 175, 178, 194, 202, 229, 234],
  'the same picture and gun a second time': [1, 70, 182, 200, 242],
}
REST = {11: 14, 12: 9, 47: 17, 52: 9, 64: 5, 68: 8, 165: 0}          # these showed a blur or a flash of a turn while doing nothing
F = 'public/arsenal/weapons.json'; W = json.load(open(F)); gone = {i for L in CUT.values() for i in L}
for w in W:
    if w['idx'] in gone:
        for k in ('spr', 'snd'):
            if os.path.exists('public/' + w[k]): os.remove('public/' + w[k])
W = [w for w in W if w['idx'] not in gone]
for w in W:
    w['r'] = REST.get(w['idx'], w['r']); bw, bh, n, x0, y0 = w['box']; f = w['r']; im = Image.open('public/' + w['spr']).convert('RGBA')
    b = im.crop((f % n * bw, f // n * bh, f % n * bw + bw, f // n * bh + bh)).getchannel('A').point(lambda a: 255 * (a > 40)).getbbox()
    gap = 230 - (y0 - (w['low'] - 185) + 45 + b[3]); mid = x0 - w['x0'] + 120 + (10 if w['x0'] == 10 else 85) + (b[0] + b[2]) / 2 - 280
    w['up'] = [round(-mid - 60) if mid < -60 else round(60 - mid) if mid > 60 else 0, max(0, gap + 1) if gap > 0 else 0]          # moves the picture so that arms reach the edge of the screen
json.dump(W, open(F, 'w'), separators=(',', ':'), ensure_ascii=False); print(len(W), 'left,', len(gone), 'gone;', sum(any(w['up']) for w in W), 'moved')
