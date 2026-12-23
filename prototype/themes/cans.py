# The can paintings: magenta means "leave the metal bare". Cuts a square out of each, turns magenta into clear, keeps its shading as thin dark ink.
# usage: python cans.py <folder with the paintings> [name ...]
from PIL import Image
import numpy as np, sys, os
SRC, only = sys.argv[1], sys.argv[2:]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cans'); os.makedirs(OUT, exist_ok=True)
# centre x, centre y, zoom, push down (share of the height; the top row is stretched up to fill)
CUT = dict(sisyphus=(.48, .5, 1, 0), genetec=(.502, .5, 1, 0), loom=(.50, .5, 1.45, 0), school=(.5, .5, 1, .15), vffice=(.5, .5, 1, 0), anime=(.5, .5, 1, .1), recap=(.5, .5, 1, .14), sentinel=(.5, .5, 1, .03), waypoint=(.56, .56, 1.12, 0), travel=(.5, .5, 1, .11))
TIGHT = 'recap sisyphus mactype pixelring archlens games paultech vffice'.split()   # no purple in these, so faint magenta edges can go too
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
for f in sorted(os.listdir(SRC)):
    n = f[:-4]
    if not f.endswith('.png') or (only and n not in only): continue
    im = Image.open(os.path.join(SRC, f)).convert('RGB'); W, H = im.size; cx, cy, z, dy = CUT.get(n, (.5, .5, 1, 0)); s = H / z
    if n == 'anime_old': pad = int(H * .19); b = Image.new('RGB', (W, H + pad), (250, 20, 235)); b.paste(im, (0, pad)); im = b; H += pad; s = H   # the runner clears the shoulder
    x = min(max(cx * W - s / 2, 0), W - s); y = min(max(cy * H - s / 2, 0), H - s); a = np.asarray(im.crop((int(x), int(y), int(x + s), int(y + s))).resize((1100, 1100), Image.LANCZOS), float)
    if dy: d = int(1100 * dy); a = np.concatenate([np.repeat(a[4:5], d, 0), a[:1100 - d]])
    if n == 'mactype': t = np.asarray(Image.fromarray(np.uint8(a)).resize((704, 1100), Image.LANCZOS), float); a = np.pad(t, ((0, 0), (198, 198), (0, 0)), 'symmetric')   # all seven keys on the front
    if n == 'vffice': a = np.asarray(Image.fromarray(np.uint8(a)).resize((814, 814), Image.LANCZOS), float); [a := np.pad(a, ((143, 0), (0, 0), (0, 0)), 'symmetric') for _ in 'ab']; a = np.pad(a, ((0, 0), (208, 78), (0, 0)), 'symmetric')   # the whole door and its light on the front
    R, G, B = a[..., 0], a[..., 1], a[..., 2]; m = step(*((16, 46) if n in TIGHT else (42, 92)), np.minimum(R, B) - G) * step(.50, .62, B / np.maximum(R, 1))
    ink = np.clip((a - m[..., None] * np.array([240, 20, 230.])) / np.maximum(1 - m[..., None], .02), 0, 255); v = np.clip(R / 245, 0, 1)
    dark = m * np.clip((.97 - v) * 1.15, 0, .8); al = (1 - m) + dark; c = (ink * (1 - m)[..., None] + np.array([22, 28, 46.]) * dark[..., None]) / np.maximum(al, .001)[..., None]
    if n in TIGHT and n != 'sisyphus': q = step(2, 14, np.minimum(c[..., 0], c[..., 2]) - c[..., 1])[..., None]; c = c * (1 - q) + (c @ [.3, .5, .2])[..., None] * np.array([.9, .97, 1.08]) * q   # what is left of the magenta becomes plain shadow
    if n == 'sentinel': up = np.linspace(1, 0, 1100)[:, None, None] ** .5; c = c + (255 * (np.clip(c, 0, 255) / 255) ** .52 - c) * np.where(np.arange(1100)[:, None, None] < 420, up, 0)   # the hands must be seen
    if n == 'anime' and 0: red = step(40, 90, c[..., 0] - c[..., 1])[..., None]; c = c * (1 - red) + np.array([24, 20, 32.]) * red   # the only pink on it is the name
    o = Image.fromarray(np.uint8(np.dstack([np.clip(c, 0, 255), al * 255])), 'RGBA'); o.save(f'{OUT}/{n}.webp', quality=84, alpha_quality=88, method=6); print(n, f'{m.mean():.2f} metal', os.path.getsize(f'{OUT}/{n}.webp') // 1024, 'KB')
