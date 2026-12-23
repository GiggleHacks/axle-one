# decorate_sim.py v1.0 - plays a ZDoom weapon script far enough to know which pictures and sounds one trigger pull gives, and when.
import re
STATE = re.compile(r'^("?[\w#]{4}"?)\s+("[^"]+"|[\w#\[\]\\^]+)\s+(-?\d+|random\s*\([^)]*\))\s*(.*)$', re.I)
def actors(text):
    text = re.sub(r'/\*.*?\*/', '', text, flags=re.S); text = re.sub(r'//[^\n]*', '', text); out = {}
    for m in re.finditer(r'(?im)^\s*actor\s+(\w+)\s*(?::\s*(\w+))?[^{\n]*', text):
        i = text.find('{', m.end() - 1 if text[m.end() - 1:m.end()] == '{' else m.end()); d, j = 0, i
        while j < len(text):
            d += text[j] == '{'; d -= text[j] == '}'; j += 1
            if d == 0: break
        body = text[i:j]; s = re.search(r'(?i)\bstates\b\s*\{', body)
        out[m.group(1).lower()] = {'name': m.group(1), 'base': (m.group(2) or '').lower(), 'body': body, 'code': parse(body[s.end():].rsplit('}', 2)[0]) if s else ([], {})}
    return out
def parse(t):
    code, lab = [], {}
    for l in t.splitlines():
        l = l.strip()
        while (m := re.match(r'^([A-Za-z_][\w.]*)\s*:(?!:)\s*(.*)$', l)): lab[m.group(1).lower()] = len(code); l = m.group(2).strip()
        if not l: continue
        if (m := re.match(r'(?i)^goto\s+([\w.:]+)\s*(?:\+\s*(\d+))?', l)): code.append(('goto', m.group(1).lower().split('::')[-1], int(m.group(2) or 0))); continue
        if re.match(r'(?i)^(loop|wait|stop|fail)\b', l): code.append((l.split()[0].lower(),)); continue
        m = STATE.match(l)
        if not m: continue
        spr, fr, tics, rest = m.group(1).strip('"').upper(), m.group(2).strip('"').upper(), m.group(3), m.group(4)
        tics = int(tics) if re.match(r'-?\d+$', tics) else 4
        o = re.search(r'(?i)\boffset\s*\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)', rest); act = re.sub(r'(?i)\boffset\s*\([^)]*\)|\blight\s*\([^)]*\)', '', rest); act = re.sub(r'(?i)^\s*(bright|fast|nodelay|canraise)\b', '', act.strip()).strip()
        for c in fr: code.append(('st', spr, c, tics, (int(o.group(1)), int(o.group(2))) if o else None, act, bool(re.search(r'(?i)\bbright\b', rest))))
    return code, lab
STOP = ('ready', 'readycont', 'postfireready', 'postfirereadysimple', 'readylooper')
def play(A, name, start, skin=0, has=(), refire=4, cap=80, spr='TNT1'):
    """-> frames [(sprite+letter, tics, x, y)], sounds [(tic, name, looped)], flash [(tic, frames)]"""
    chain, n = [], name.lower()
    while n in A: chain.append(A[n]); n = A[n]['base']
    def find(l):
        for a in chain:
            if l in a['code'][1]: return a['code'], a['code'][1][l]
        return None
    fr, snd, fl = [], [], []; at = find(start.lower())
    if not at: return fr, snd, fl
    (code, lab), i = at; t, off, used, guard, letter, begin = 0, (0, 32), 0, 0, 'A', i
    def go(l):
        nonlocal code, lab, i, begin
        if l in STOP and start.lower() not in STOP: return False
        f = find(l)
        if not f: return False
        (code, lab), i = f; begin = i; return True
    while i < len(code) and t < cap and guard < 4000:
        guard += 1; c = code[i]; i += 1
        if c[0] == 'goto':
            if not go(c[1]): break
            i += c[2]; continue
        if c[0] in ('stop', 'fail', 'wait'): break
        if c[0] == 'loop':
            if t == 0: break
            i = begin; continue
        _, s, l, tics, o, act, br = c
        if '#' not in s: spr = s
        if l != '#': letter = l
        if o: off = o
        jumped = False
        if (m := re.match(r'(?i)A_JumpIfInventory\s*\(\s*"(\w+)"\s*,\s*(\d+)\s*,\s*("?[\w.]+"?)', act)):
            tok, num, to = m.group(1), int(m.group(2)), m.group(3).strip('"').lower()
            if (skin >= num > 0) if tok.lower().endswith('skin') else tok.lower() in has:
                if to.isdigit(): i += int(to) - 1; jumped = True
                else: jumped = go(to)
                if not jumped: break
        elif (m := re.match(r'(?i)A_Jump\s*\(\s*256\s*,\s*("?[\w.]+"?)', act)):
            to = m.group(1).strip('"').lower(); jumped = go(to) if not to.isdigit() else False
        elif (m := re.match(r'(?i)A_ReFire\s*(?:\(\s*(?:"([\w.]+)")?\s*\))?', act)):
            if tics > 0: fr.append((spr + letter, tics, *off)); t += tics
            if used < refire: used += 1; go((m.group(1) or 'fire').lower())
            continue
        elif (m := re.match(r'(?i)A_GunFlash\s*(?:\(\s*(?:"([\w.]+)")?)?', act)):
            f2, s2, _ = play(A, name, m.group(1) or 'Flash', skin, has, 0, 40); snd += [(t + a, b, c2) for a, b, c2 in s2]; f2 = [f for f in f2]
            if any(f[0][:4] != 'TNT1' for f in f2): fl.append((t, f2))
        elif (m := re.match(r'(?i)A_PlaySound(?:Ex)?\s*\(\s*"([^"]+)"\s*(?:,\s*[\w|]+\s*(?:,\s*[\d.]+\s*(?:,\s*(\w+))?)?)?', act)): snd.append((t, m.group(1), (m.group(2) or '0').lower() in ('1', 'true')))
        if jumped: continue
        if tics < 0: tics = 10
        if tics: fr.append((spr + letter, tics, *off)); t += tics
    return fr, snd, fl
