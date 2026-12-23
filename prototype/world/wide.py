# Lines the wider painting up with the original and blends in only its new sides.
from PIL import Image, ImageFilter
import numpy as np
P='../parts/'; O=Image.open(P+'scenery.png').convert('RGB'); Wd=Image.open(P+'wide2.png').convert('RGB')
D=8; g=lambda i:np.asarray(i.convert('L').filter(ImageFilter.GaussianBlur(1)),float)
def fit(x0,x1):   # best scale and shift for one side strip of the original (y 300..1380)
    t=g(O.resize((2720//D,1536//D),Image.LANCZOS))[300//D:1380//D,x0//D:x1//D]; t=(t-t.mean())/t.std(); best=(-9,)
    for sc in np.arange(1.08,1.26,.005):
        w=g(Wd.resize((round(3120*sc/D),round(1328*sc/D)),Image.LANCZOS)); H,W=w.shape; F=np.fft.rfft2(w,(H,W)); h,k=t.shape
        c=np.fft.irfft2(F*np.conj(np.fft.rfft2(t,(H,W))),(H,W)); one=np.conj(np.fft.rfft2(np.ones_like(t),(H,W)))
        m=np.fft.irfft2(F*one,(H,W))/t.size; v=np.fft.irfft2(np.fft.rfft2(w*w,(H,W))*one,(H,W))/t.size-m*m
        n=(c/t.size/np.sqrt(np.maximum(v,1)))[:H-h+1,:W-k+1]; j=np.unravel_index(n.argmax(),n.shape)
        if n[j]>best[0]: best=(n[j],sc,j[1]*D-x0,j[0]*D-300)
    return best
L,Rr=fit(0,820),fit(1900,2720); print('left',L,'right',Rr)
M=365; out=np.zeros((1536,2720+2*M,3)); o=np.asarray(O,float)
def layer(b):
    _,sc,tx,ty=b; i=Wd.resize((round(3120*sc),round(1328*sc)),Image.LANCZOS); a=np.asarray(i,float); c=np.zeros_like(out); ys=np.clip(np.arange(1536)+ty,0,a.shape[0]-1).astype(int); xs=np.clip(np.arange(out.shape[1])-M+tx,0,a.shape[1]-1).astype(int); return a[ys][:,xs]
l,r=layer(L),layer(Rr); X=np.arange(out.shape[1])-M; F=150
# match colour to the original in the overlap
for s,(a,b) in ((l,(0,F)),(r,(2720-F,2720))): s+= (np.median(o[300:1380,a:b],(0,1))-np.median(s[300:1380,a+M:b+M],(0,1)))
full=np.zeros_like(out); full[:,M:M+2720]=o; al=np.clip(1-X/F,0,1)[None,:,None]; ar=np.clip((X-(2720-F))/F,0,1)[None,:,None]; full=full*(1-al)+l*al; full=full*(1-ar)+r*ar
# summer: the persimmons are still green
z=full[:,:M+300]; R,G,B=z[...,0],z[...,1],z[...,2]; k=(np.clip((R-G-4)/22,0,1)*np.clip((R-B-40)/40,0,1))[...,None]; k[930:]=0; k[:560]=0
z[:]=z*(1-k)+np.stack([R*.50,R*.66,R*.30],-1)*k
i=Image.fromarray(np.uint8(np.clip(full,0,255))); i.save(P+'scenery_wide.webp',quality=84); i.resize((1500,630)).save('/tmp/wide.png'); print(i.size)
