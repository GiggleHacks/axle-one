# sheet.py - lays pictures side by side: python -I tools/sheet.py out.png columns a.png b.png ...
from PIL import Image; import sys
o, c, F = sys.argv[1], int(sys.argv[2]), [Image.open(f).convert('RGB') for f in sys.argv[3:]]
w, h = F[0].size; S = Image.new('RGB', (w * c, h * -(-len(F) // c)))
for i, f in enumerate(F): S.paste(f, ((i % c) * w, (i // c) * h))
S.thumbnail((1900, 2400)); S.save(o)
