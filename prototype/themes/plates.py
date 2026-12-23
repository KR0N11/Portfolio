# One solid enamel colour per plate, so the English word sits on one ground. Made from the painted plates: the coloured end, stretched, and mirrored for the other end.
from PIL import Image, ImageOps
import numpy as np
S=3; h=42*S
for n,tot in (('cold',196),('hot',150),('room',176)):
    q=Image.open(f'old_v2/plates/plate_{n}.webp').convert('RGBA'); cap=26*S; c=q.crop((0,0,cap,h)); mid=q.crop((cap,0,cap+34*S,h)).resize((tot*S-2*cap,h),Image.LANCZOS); p=Image.new('RGBA',(tot*S,h)); p.paste(c,(0,0)); p.paste(mid,(cap,0)); p.paste(ImageOps.mirror(c),(tot*S-cap,0)); p.save(f'plate_{n}.webp',quality=93)

# the same plates with the colour switched off: a dark display window, bezel and screws kept
for n in ('cold','hot','room'):
    q=np.asarray(Image.open(f'plate_{n}.webp').convert('RGBA')).astype(float); s=q[...,:3].max(-1)-q[...,:3].min(-1); w=np.clip((s-28)/40,0,1)[...,None]; l=q[...,:3].max(-1,keepdims=True)/255; q[...,:3]=q[...,:3]*(1-w)+np.array([17,24,30])*(.55+.6*l)*w; Image.fromarray(np.uint8(np.clip(q,0,255))).save(f'plate_{n}.webp',quality=94)
