# Cuts the three scene buttons (sun, moon, city block) off their magenta card.
from PIL import Image
from scipy import ndimage as nd
import numpy as np
a=np.asarray(Image.open('keys.png').convert('RGB'),float); r,g,b=a[...,0],a[...,1],a[...,2]
m=~((r-g>12)&(b-g>6)); m=nd.binary_opening(m,iterations=5); lab,n=nd.label(m); sz=np.bincount(lab.ravel()); sz[0]=0; o=[]
for i in np.argsort(sz)[::-1][:3]:
    q=nd.binary_erosion(nd.binary_opening(nd.binary_fill_holes(nd.binary_closing(lab==i,iterations=6)),iterations=14),iterations=2); y,x=np.where(q); o.append((x.min(),q,(x.min(),y.min(),x.max()+1,y.max()+1)))
for (_,q,bx),t in zip(sorted(o,key=lambda t:t[0]),('day','night','cyber')):
    im=Image.fromarray(np.dstack([a,nd.gaussian_filter(q*1.,1.2)*255]).astype('uint8')).crop(bx); im=im.resize((round(im.width*216/im.height),216),Image.LANCZOS); im.save(f'btn_{t}.webp',quality=93); print(t,bx,im.size)
