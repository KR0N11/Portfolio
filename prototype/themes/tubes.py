# Redraws two small neon pictures by hand: the red sign on the left (a drink with a straw) and the cyan one behind it (a bottle).
# In: new_cyber_bg_ai.png (the repainted street). Out: new_cyber_bg.png. Run before layers.py cyber.
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
from scipy import ndimage as nd
a = np.asarray(Image.open('new_cyber_bg_ai.png').convert('RGB'), float).copy()
def wipe(x0, y0, x1, y1, over):   # take the old glyph out: fill it from the sign's own glowing board around it
    p = a[y0:y1, x0:x1]; l = p.min(-1); hole = nd.binary_dilation(l > over, iterations=4); k = (~hole).astype(float)[..., None]
    fill = nd.gaussian_filter(p * k, (9, 9, 0)) / np.maximum(nd.gaussian_filter(k, (9, 9, 0)), 1e-3); m = nd.gaussian_filter(hole.astype(float), 1.5)[..., None]; p[:] = p * (1 - m) + fill * m
def tube(lines, core, glow, w):    # each line is a list of points; tube with even width, pale core, light on the board
    S = 6; im = Image.new('L', (200 * S, 260 * S)); d = ImageDraw.Draw(im); ox, oy = lines[0][0][0] - 100, lines[0][0][1] - 130
    for q in lines:
        r = [((x - ox) * S, (y - oy) * S) for x, y in q]; d.line(r, fill=255, width=int(w * S), joint='curve')
        for x, y in (r[0], r[-1]): d.ellipse([x - w * S / 2, y - w * S / 2, x + w * S / 2, y + w * S / 2], fill=255)
    t = np.asarray(im.resize((200, 260), Image.LANCZOS), float) / 255; g = nd.gaussian_filter(t, 5) * 1.5 + nd.gaussian_filter(t, 1.6) * .7; y, x = int(oy), int(ox); p = a[y:y + 260, x:x + 200]
    p[:] = 255 - (255 - p) * (1 - np.clip(g, 0, 1)[..., None] * np.array(glow) / 255 * .8); p[:] = p * (1 - t[..., None]) + np.array(core) * t[..., None]
wipe(582, 594, 651, 714, 118)
cx = 616
tube([[(cx - 22, 646), (cx + 22, 646)], [(cx - 19, 646), (cx - 14, 700), (cx + 14, 700), (cx + 19, 646)], [(cx + 3, 645), (cx + 9, 612), (cx + 22, 607)], [(cx - 17, 664), (cx + 17, 664)]], (255, 206, 176), (255, 60, 70), 4.6)
wipe(791, 804, 829, 846, 205)
cx = 812
tube([[(cx - 3, 796), (cx + 3, 796), (cx + 3, 808), (cx + 7, 817), (cx + 7, 848), (cx - 7, 848), (cx - 7, 817), (cx - 3, 808), (cx - 3, 796)], [(cx - 7, 829), (cx + 7, 829)]], (238, 255, 252), (70, 225, 220), 2.6)
S = 6; im = Image.new('L', (110 * S, 110 * S)); d = ImageDraw.Draw(im); d.polygon([(int(x * S), int(y * S)) for x, y in [(33, 40), (77, 28), (80, 75), (35, 78)]], fill=255)   # the triangle sign: now a plain lit box
k = nd.gaussian_filter(np.asarray(im.resize((110, 110), Image.LANCZOS), float) / 255, .9)[..., None]; g = nd.gaussian_filter(k[..., 0], 7)[..., None]; p = a[890:1000, 1780:1890]; yy = np.linspace(1.12, .8, 110)[:, None, None]; lit = np.array([112, 232, 224]) * yy; p[:] = p * (1 - k) + lit * k; p[:] = np.minimum(255, p + g * (1 - k) * np.array([6, 34, 32]))
# the upper moon on the right-hand sign was half painted out: a whole one
def moon(cx, cy, r):
    t = np.linspace(-2.35, 2.35, 40) + .55; o = [(cx - 0 + r * np.cos(q + np.pi / 2), cy + r * np.sin(q + np.pi / 2)) for q in t]; (x0, y0), (x1, y1) = o[0], o[-1]; mx, my = (x0 + x1) / 2, (y0 + y1) / 2; ix, iy = cx + (mx - cx) * .1, cy + (my - cy) * .1
    inner = [((1 - s) ** 2 * x1 + 2 * s * (1 - s) * (2 * ix - mx) + s * s * x0, (1 - s) ** 2 * y1 + 2 * s * (1 - s) * (2 * iy - my) + s * s * y0) for s in np.linspace(0, 1, 30)]; return o + inner
wipe(1862, 604, 1896, 662, 190)
tube([moon(1879, 634, 15)], (255, 240, 214), (90, 230, 225), 3)
o = Image.fromarray(np.uint8(np.clip(a, 0, 255))); o.save('new_cyber_bg.png')
s = Image.new('RGB', (1300, 880)); s.paste(o.crop((540, 540, 720, 760)).resize((720, 880)), (0, 0)); s.paste(o.crop((1770, 880, 1900, 1010)).resize((560, 560)), (730, 0)); s.save('/tmp/sg.png')
