# The two layers that pass close to the camera in the opening. Magenta above and below becomes clear. usage: python near.py <folder>
from PIL import Image
import numpy as np, sys, os
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
for n in ('city', 'country'):
    a = np.asarray(Image.open(f'{sys.argv[1]}/{n}.png').convert('RGB').resize((1600, 900), Image.LANCZOS), float); R, G, B = a[..., 0], a[..., 1], a[..., 2]
    m = step(20, 80, np.minimum(R, B) - G) * step(.45, .6, B / np.maximum(R, 1)); c = np.clip((a - m[..., None] * np.array([250, 10, 250.])) / np.maximum(1 - m[..., None], .05), 0, 255); al = (1 - m) * 255
    c[..., 0] = np.minimum(c[..., 0], np.where(m > .02, c[..., 1] * 1.1 + 6, 255)); c[..., 2] = np.minimum(c[..., 2], np.where(m > .02, c[..., 1] * 1.2 + 10, 255))
    if n == 'city': e = np.maximum(step(.01, .06, m), step(1, 7, np.minimum(c[..., 0], c[..., 2]) - c[..., 1]) * (c[..., 0] < c[..., 2] * 1.9))[..., None]; g = (c @ [.3, .5, .2])[..., None]; c = c * (1 - e) + g * np.array([.62, .92, 1.]) * e   # cut edges go back to wet steel
    y0, y1, fill = {'city': (190, 706, (20, 30, 34)), 'country': (290, 590, (22, 44, 30))}[n]; t = (al[y0:y1] / 255)[..., None]; c[y0:y1] = c[y0:y1] * t + np.array(fill) * (1 - t); al[y0:y1] = 255   # no peeping through the middle
    rows = (al.min(1) > 250).nonzero()[0]; o = Image.fromarray(np.uint8(np.dstack([c, al])), 'RGBA'); p = os.path.join(os.path.dirname(os.path.abspath(__file__)), f'near_{n}.webp'); o.save(p, quality=78, alpha_quality=85, method=6); print(n, 'solid rows', rows.min() if len(rows) else None, rows.max() if len(rows) else None, len(rows), os.path.getsize(p) // 1024, 'KB')
