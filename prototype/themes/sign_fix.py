# Redraws the line under the name on the machine ("Software developer") whole, a little higher, and paints out the brown patch on the city sign.
# In: old_v3/{day,night,cyber}_sign.webp and cyber_machine.webp. Run after panel.py.
import sys, os, shutil
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
from scipy import ndimage as nd
F=sys.argv[1]
for t in ('day','night','cyber'):
    if not os.path.exists(f'old_v3/{t}_sign.webp'): shutil.copy(f'{t}_sign.webp',f'old_v3/{t}_sign.webp')
    a=np.asarray(Image.open(f'old_v3/{t}_sign.webp').convert('RGBA')).astype(float); z=a[182:244,500:1204]; col=np.median(z[z[...,3]>230][:,:3],0); z[...,3]=0
    S=3; im=Image.new('L',(1204*S,244*S),0); d=ImageDraw.Draw(im); f=ImageFont.truetype(F,41*S); w=d.textlength('Software developer',font=f); x=1092*S-w
    for c in 'Software developer':   # a hand puts each letter down a little differently
        d.text((x,214*S+((ord(c)*7)%5-2)*S*.35),c,font=f,fill=255,anchor='ls'); x+=d.textlength(c,font=f)
    m=np.asarray(im.filter(ImageFilter.GaussianBlur(2)).resize((1204,244),Image.LANCZOS),float)/255; r=np.random.RandomState(4); n=nd.gaussian_filter(r.randn(244,1204),(1.2,7)); n/=n.std(); e=nd.gaussian_filter(r.randn(244,1204),1.6); e/=e.std()
    m=np.clip((m-.5+e*.05)*5+.5,0,1); k=m[...,None]; a[...,:3]=a[...,:3]*(1-k)+(col*(1+n[...,None]*.05))*k; a[...,3]=np.maximum(a[...,3],m*250); Image.fromarray(np.uint8(np.clip(a,0,255))).save(f'{t}_sign.webp',quality=94)
if not os.path.exists('old_v3/cyber_machine_patch.webp'): shutil.copy('cyber_machine.webp','old_v3/cyber_machine_patch.webp')
i=Image.open('cyber_machine.webp').convert('RGBA'); a=np.asarray(i).astype(float); x0,y0,x1,y1=1042-920,280-150,1140-920,325-150; k=i.width/1360; x0,y0,x1,y1=[int(v*k) for v in (x0,y0,x1,y1)]
h,w=y1-y0,x1-x0; src=a[y0:y1,x1+int(20*k):x1+int(20*k)+w,:3].copy(); m=np.zeros((h,w)); b=int(5*k); m[b:-b,b:-b]=1; m=nd.gaussian_filter(m,3*k)[...,None]; ref=a[y0:y1,x0:x1,:3]; edge=np.concatenate([ref[:3].reshape(-1,3),ref[:,:3].reshape(-1,3)]).mean(0); src+=(edge-src.mean((0,1)))*.5; a[y0:y1,x0:x1,:3]=ref*(1-m)+src*m; Image.fromarray(np.uint8(np.clip(a,0,255))).save('cyber_machine.webp',quality=94)
