"""Packs assets/props.png from sprites in the Pixor library (https://pixor.art/library/, CC0 1.0).
Usage: python tools/build_props.py <folder>   The folder holds <name>.png for each name below, from
https://pixor.art/library/files/<name>/<name>.png, and stove-kitchen-sheet.png, which is
https://pixor.art/library/files/stove-kitchen/stove-kitchen-selout-64.png.
Prints the PROPS table for js/scene.js: x, y, width, height."""
import os, sys
from PIL import Image
src = sys.argv[1]
get = lambda n: Image.open(os.path.join(src, n + '.png')).convert('RGBA')
parts = {n: get(n) for n in ['barrel', 'crate', 'bookshelf', 'hanging-herbs', 'hanging-pots', 'spice-rack', 'bucket']}
parts = {n: im.crop(im.getbbox()) for n, im in parts.items()}
sheet, front = get('stove-kitchen-sheet'), get('stove-kitchen')
cells = lambda r: [sheet.crop((c * 64, r * 64, c * 64 + 64, r * 64 + 64)) for c in range(6)]
row = next(r for r in range(8) if any(c.tobytes() == front.tobytes() for c in cells(r)))   # the side seen from the front
box = Image.new('RGBA', (64, 64))
for c in cells(row): box.alpha_composite(c)
for i, c in enumerate(cells(row)): parts['range%d' % i] = c.crop(box.getbbox())
out = Image.new('RGBA', (sum(p.width for p in parts.values()), max(p.height for p in parts.values())))
x = 0
for n, p in parts.items():
    out.paste(p, (x, 0)); print("    '%s': [%d, 0, %d, %d]," % (n, x, p.width, p.height)); x += p.width
out.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/props.png'), optimize=True)
