# build_hands.py v1.0 - the hands on the ship's yoke, taken out of the pilot made by build_pilot.py -> public/data/hands.bin. His jacket sleeve becomes a bare arm and his cuff a leather strap, like the Quake player's.
# python -I tools/build_hands.py <pilot.bin>
import sys, os, struct, json
import numpy as np
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); b = open(sys.argv[1], 'rb').read(); n = struct.unpack_from('<I', b)[0]; h = json.loads(b[4:4 + n]); out, parts, o = [], [], 0
for p in h['parts']:
    if p['o'] < 3: continue
    a = 4 + n + p['off']; d = bytearray(b[a:a + p['nv'] * 28 + p['nt'] * 12]); c = np.frombuffer(d, 'u1', p['nv'] * 4, p['nv'] * 16).reshape(-1, 4)
    if p['n'] in ('fpsleeve', 'fpcuff'): to = (127, 56, 32) if p['n'] == 'fpsleeve' else (46, 27, 15); l = c[:, :3].mean(1) / c[:, :3].mean(); c[:, :3] = np.clip(np.outer(l ** .5, to), 0, 255)
    parts.append({**p, 'off': o}); out.append(bytes(d)); o += len(d)
hd = json.dumps({'parts': parts}, separators=(',', ':')).encode(); hd += b' ' * (-len(hd) % 4); open(f'{here}/public/data/hands.bin', 'wb').write(struct.pack('<I', len(hd)) + hd + b''.join(out)); print(len(parts), 'parts', o)
