# Cuts the painted push buttons and sign plates off their magenta card, and stretches the plates to sign length without stretching the screws.
from PIL import Image
from scipy import ndimage as nd
import numpy as np
im=Image.open('parts.png').convert('RGB'); a=np.asarray(im,float); r,g,b=a[...,0],a[...,1],a[...,2]
m=~((r-g>28)&(b-g>18)); m=nd.binary_opening(m,iterations=4); lab,n=nd.label(m); sz=np.bincount(lab.ravel()); sz[0]=0
objs=[]
for i in np.argsort(sz)[::-1][:5]:
    o=nd.binary_erosion(nd.binary_fill_holes(lab==i),iterations=2); y,x=np.where(o); objs.append((y.min()>800,x.min(),(x.min(),y.min(),x.max()+1,y.max()+1),o))
objs.sort(key=lambda t:(t[0],t[1]))
out=[]
for _,_,bx,o in objs:
    al=np.uint8(nd.gaussian_filter(o*1.,1.2)*255); q=Image.fromarray(np.dstack([a.astype('uint8'),al])).crop(bx); out.append(q); print(bx,q.size)
for (_,_,bx,o),n in zip(objs[:3],('day','night','cyber')):   # a true circle, so no scrap of the painted shadow comes along
    D=548; Y,X=np.mgrid[:D,:D]; al=np.clip(D/2-3-np.hypot(X-D/2+.5,Y-D/2+.5),0,1)*255; Image.fromarray(np.dstack([a[bx[1]:bx[1]+D,bx[0]:bx[0]+D],al]).astype('uint8')).resize((190,190),Image.LANCZOS).save(f'btn_{n}.webp',quality=92)
def green(q):   # the third plate is the red one repainted
    v=np.asarray(q).astype(float); w=np.clip((v[...,0]-v[...,1]-45)/60,0,1)[...,None]; l=v[...,:3].max(2,keepdims=True)/225; v[...,:3]=v[...,:3]*(1-w)+np.array([58,132,84])*l*w; return Image.fromarray(np.uint8(np.clip(v,0,255)))
for q,n,blue,tot in ((out[3],'cold',146,290),(out[4],'hot',138,226),(green(out[4]),'room',88,232)):
    S=3; h=42*S; q=q.resize((round(q.width*h/q.height),h),Image.LANCZOS); arr=np.asarray(q)[h//2-18,:,:3].astype(int); jump=int(np.abs(np.diff(arr,axis=0)).sum(1)[60:-60].argmax()+60); cap=26*S
    p=Image.new('RGBA',(tot*S,h)); p.paste(q.crop((0,0,cap,h)),(0,0)); p.paste(q.crop((cap,0,jump-4,h)).resize((blue*S-cap,h)),(cap,0)); p.paste(q.crop((jump-4,0,q.width-cap,h)).resize(((tot-blue)*S-cap,h)),(blue*S,0)); p.paste(q.crop((q.width-cap,0,q.width,h)),((tot*S-cap),0)); p.save(f'plate_{n}.webp',quality=92); print(n,jump,p.size)
