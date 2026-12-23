"""Read saved browser screenshots to verify local, reversible illumination."""
import json
from pathlib import Path
import numpy as np
from PIL import Image

folder = Path(__file__).parent
qa = json.loads((folder / 'cloud-light-qa.json').read_text(encoding='utf-8'))
rect = qa['rect']
box = tuple(round(v) for v in (rect['x'], rect['y'], rect['x']+rect['width'], rect['y']+rect['height']))
def pixels(name):
    return np.asarray(Image.open(folder / name).convert('RGB').crop(box))
a, b, again = [pixels(name) for name in ['cloud-light-A.png', 'cloud-light-B.png', 'cloud-light-A-return.png']]
yy, xx = np.indices(a.shape[:2])
affected = np.zeros(a.shape[:2], dtype=bool)
for case in qa['cases'][:2]:
    lens = case['clouds']['reveal']['lens']
    affected |= (xx-lens['x'])**2 + (yy-lens['y'])**2 <= (lens['radiusPx']+2)**2
changed = np.any(a != b, axis=2)
delta = np.max(np.abs(a.astype(int)-b.astype(int)), axis=2)
# Browser premultiplied-alpha rounding/edge sampling may differ by 2/255.
result = dict(returnIdentical=bool(np.array_equal(a, again)), outsideCircleChangedPixels=int(np.count_nonzero(changed & ~affected)), outsideCircleSignificantChanges=int(np.count_nonzero((delta > 2) & ~affected)), outsideDeltaMax=int(delta[~affected].max()), colorTolerance=2, insideCircleChangedPixels=int(np.count_nonzero(changed & affected)))
assert result['returnIdentical'], result
assert result['outsideCircleSignificantChanges'] == 0, result
assert result['insideCircleChangedPixels'] > 100, result
(folder / 'cloud-light-pixels.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
print(json.dumps(result))
