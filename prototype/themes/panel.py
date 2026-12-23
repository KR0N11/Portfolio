# Puts the painted card reader, speaker and three service buttons on the empty plate of all three machines.
# The day painting says how much each spot got lighter or darker; night and city get the same change in their own light.
from PIL import Image
from scipy import ndimage as nd
import numpy as np
B=(60,640,800,960); S=3; w,h=740*S,320*S
A=np.asarray(Image.open('old_v2/day_machine.webp').convert('RGB').crop(B).resize((w,h),Image.LANCZOS),float); src=Image.open('panel_new.png').convert('RGB')
g=lambda a:nd.gaussian_filter(np.asarray(a,float).mean(-1),1.5)[::S,::S]; T=g(A); best=(-9,)
use=np.ones(T.shape,bool); use[25:190,60:375]=False                     # line it up on everything except the plate itself
for sy in np.arange(.97,1.035,.005):
    for sx in np.arange(.97,1.035,.005):
        W2,H2=round(w*sx/S),round(h*sy/S); P=np.asarray(src.resize((W2,H2),Image.LANCZOS),float).mean(-1); P=nd.gaussian_filter(P,.5)
        for dy in range(-6,7,2):
            for dx in range(-6,7,2):
                Q=nd.shift(P,((T.shape[0]-H2)/2+dy,(T.shape[1]-W2)/2+dx),order=0,mode='nearest',output_shape=None) if 0 else None
                y0=(H2-T.shape[0])//2-dy; x0=(W2-T.shape[1])//2-dx; yy=np.clip(np.arange(T.shape[0])+y0,0,H2-1); xx=np.clip(np.arange(T.shape[1])+x0,0,W2-1); q=P[yy][:,xx][use]; t=T[use]; c=np.corrcoef(q,t)[0,1]
                if c>best[0]: best=(c,sx,sy,x0,y0,W2,H2)
c,sx,sy,x0,y0,W2,H2=best; print('fit',best); big=np.asarray(src.resize((W2*S,H2*S),Image.LANCZOS),float); N=big[np.clip(np.arange(h)+y0*S,0,H2*S-1)][:,np.clip(np.arange(w)+x0*S,0,W2*S-1)]
N=np.asarray(Image.fromarray(np.uint8(N)).resize((740,320),Image.LANCZOS),float); D=np.asarray(Image.open('old_v2/day_machine.webp').convert('RGB').crop(B),float)
m=np.zeros((320,740)); m[44:178,84:352]=1; m=nd.gaussian_filter(m,3)[...,None]
flat=lambda a:np.median(a[60:170,230:240].reshape(-1,3),0)
N*=flat(D)/flat(N); base=nd.gaussian_filter(D,(5,5,0)); ratio=N/np.maximum(base,1)
for t in ('day','night','cyber'):
    im=Image.open(('' if t=='cyber' else 'old_v2/')+t+'_machine.webp').convert('RGBA'); a=np.asarray(im,float).copy(); z=a[640:960,60:800,:3]; new=N if t=='day' else nd.gaussian_filter(z,(5,5,0))*ratio
    if t!='day': new=np.where(N.max(-1,keepdims=True)-N.min(-1,keepdims=True)>90,N*.95,new)      # the little lamp stays lit
    a[640:960,60:800,:3]=z*(1-m)+new*m; Image.fromarray(np.uint8(np.clip(a,0,255))).save(t+'_machine.webp',quality=90)
