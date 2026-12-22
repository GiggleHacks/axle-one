#!/usr/bin/env python3
"""fetch_tle.py v1.0 - all active satellites from CelesTrak -> sats.tle (one fetch per run, please keep it to a few per day)"""
import sys, urllib.request, os
out = sys.argv[1] if len(sys.argv) > 1 else 'sats.tle'; seen = {}
for g in ('active', 'visual', 'stations'):
    try: t = urllib.request.urlopen(urllib.request.Request(f'https://celestrak.org/NORAD/elements/gp.php?GROUP={g}&FORMAT=tle', headers={'User-Agent': 'galaxy-game'}), timeout=60).read().decode()
    except Exception as e: print('skip', g, e); continue
    L = [x.rstrip() for x in t.splitlines() if x.strip()]
    for i in range(0, len(L) - 2, 3):
        if L[i+1].startswith('1 ') and L[i+2].startswith('2 '): seen.setdefault(L[i+1][2:7], (L[i], L[i+1], L[i+2]))
if len(seen) < 5000: sys.exit(f'only {len(seen)} objects, keeping the old file')
open(out + '.tmp', 'w').write('\n'.join('\n'.join(v) for v in seen.values())); os.replace(out + '.tmp', out); print('ok', len(seen))
