# Turns the finished paintings into the layers the page moves: wide background, machine cut-out, road. One set per theme.
from PIL import Image, ImageFilter, ImageDraw, ImageFont
from scipy import ndimage as nd
import numpy as np, sys
W,H,M=2720,1536,365
rd=lambda n: Image.open(n).convert('RGB')
def warp(i): return i.transform((W,H),Image.AFFINE,(.948,0,1364-4.2-1364*.948,0,1,0),Image.BICUBIC)   # cyber machine is 5% narrower
def fit(o,wide,x0,x1):
    D=8; g=lambda i:np.asarray(i.convert('L').filter(ImageFilter.GaussianBlur(1)),float); t=g(o.resize((W//D,H//D),Image.LANCZOS))[200//D:1400//D,x0//D:x1//D]; t=(t-t.mean())/t.std(); best=(-9,)
    for sx in np.arange(1.0,1.3,.01):
        for sy in ([sx] if o is not CY else [sx/1.055]):
            w=g(wide.resize((round(3120*sx/D),round(1328*sy/D)),Image.LANCZOS)); h2,w2=w.shape
            if h2<t.shape[0] or w2<t.shape[1]: continue
            F=np.fft.rfft2(w); one=np.conj(np.fft.rfft2(np.ones_like(t),(h2,w2))); c=np.fft.irfft2(F*np.conj(np.fft.rfft2(t,(h2,w2))),(h2,w2)); m=np.fft.irfft2(F*one,(h2,w2))/t.size; v=np.fft.irfft2(np.fft.rfft2(w*w)*one,(h2,w2))/t.size-m*m
            n=(c/t.size/np.sqrt(np.maximum(v,1)))[:h2-t.shape[0]+1,:w2-t.shape[1]+1]; j=np.unravel_index(n.argmax(),n.shape)
            if n[j]>best[0]: best=(n[j],sx,sy,j[1]*D-x0,j[0]*D-200)
    return best
CY=None
def widen(o,wide):
    out=np.zeros((H,W+2*M,3)); O=np.asarray(o,float); X=np.arange(W+2*M)-M; F=150; sides=[]
    for x0,x1,a,b in ((0,820,0,F),(1900,W,W-F,W)):
        s,sx,sy,tx,ty=fit(o,wide,x0,x1); print('  match',round(s,2),round(sx,2),tx,ty); A=np.asarray(wide.resize((round(3120*sx),round(1328*sy)),Image.LANCZOS),float)
        L=A[np.clip(np.arange(H)+ty,0,A.shape[0]-1).astype(int)][:,np.clip(X+tx,0,A.shape[1]-1).astype(int)]; L+=np.median(O[300:1380,a:b],(0,1))-np.median(L[300:1380,a+M:b+M],(0,1)); sides.append(L)
    out[:,M:M+W]=O; al=np.clip(1-X/F,0,1)[None,:,None]; ar=np.clip((X-(W-F))/F,0,1)[None,:,None]
    return np.clip((out*(1-al)+sides[0]*al)*(1-ar)+sides[1]*ar,0,255)
def cut(machine,bg,t):
    d=np.abs(np.asarray(machine,float)-np.asarray(bg,float)).max(2); k=np.zeros((H,W),bool); k[1290:1385,935:(2260 if t=='day' else 1860)]=1
    if t=='cyber': k[190:1330,925:1830]=1
    elif t=='day': k[810:1385,1745:1850]=1
    else: k[:,1772:]=0          # late: no cable stub, no dark patch by the right foot
    m=nd.binary_opening((d>(30 if t=='day' else 34))&k,iterations=2); body=Image.new('L',(W,H),0); ImageDraw.Draw(body).rounded_rectangle((980,169,1748,1302),16,fill=255); b=np.asarray(body)>0
    m|=b; m[1300:1366,985:1745]=1; lab,_=nd.label(nd.binary_dilation(m,iterations=3)); m&=lab==lab[700,1300]; m=nd.binary_closing(m,iterations=5)
    a=np.asarray(Image.fromarray(np.maximum(np.uint8(m*255),np.asarray(body))).filter(ImageFilter.GaussianBlur(1)),float); r=machine.copy(); X=np.arange(W)[None,:]; Y=np.arange(H)[:,None]
    if t=='night':   # the machine keeps its own shadow and cable, fading into the verge
        a=np.maximum(a,255*np.clip((1995-X)/110,0,1)*np.clip((Y-790)/60,0,1)*np.clip((1398-Y)/45,0,1)*(X>1745))
    if t=='cyber':   # the umbrella leans on the machine, so it leaves with the machine
        u=np.asarray(warp(rd('cyber_crate.png')),float); v=np.asarray(warp(rd('cyber_crate2.png')),float); d=nd.gaussian_filter(np.abs(u-v).max(2),1.5)>15; z=np.zeros_like(d); z[990:1350,1700:1975]=1; d=nd.binary_opening(d&z,iterations=1); lab,_=nd.label(nd.binary_dilation(d,iterations=6)); c=np.bincount(lab.ravel()); c[0]=0; d=nd.binary_closing(d&(lab==c.argmax()),iterations=6); g=nd.gaussian_filter(d*1.,1.5)*(a<200); q=np.asarray(machine,float); w=g[...,None]; r=Image.fromarray(np.uint8(q*(1-(w>.02))+u*(w>.02))); a=np.maximum(a,g*255); print('  umbrella px',d.sum())
    v=np.asarray(r.convert('RGB'),float); z=v[728:795,1291:1640]; w=np.clip((z[...,0]-z[...,1:].max(2)-28)/35,0,1)[...,None]; z[:]=z*(1-w)+np.array([64,150,92])*(z.max(2,keepdims=True)/215)*w   # the five about-me buttons are green
    r=Image.fromarray(np.uint8(np.clip(v,0,255))); r.putalpha(Image.fromarray(np.uint8(a))); return r.crop((920,150,2280,1400))
def moths(i):   # the painted moths came out the size of birds: four small boxes, nothing else touched
    a=np.asarray(i,float).copy()
    for x,y in ((1129,442),(1249,430),(1539,444),(1565,632)):
        y0,y1,x0,x1=y-48,y+48,x-52,x+52; r=a[y0:y1,x0:x1]; med=np.stack([nd.median_filter(r[...,c],55) for c in range(3)],-1); d=(med-r).max(2)>20
        lab,_=nd.label(d); rim=set(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])); d&=~np.isin(lab,list(rim)); w=nd.gaussian_filter(nd.binary_dilation(d,iterations=5)*1.,1.5)[...,None]; print('  moth px',d.sum()); a[y0:y1,x0:x1]=r*(1-w)+med*w
    return Image.fromarray(np.uint8(a))
def crate(a,ox,oy):   # one of the two matching plants makes way for a crate of empties
    n=np.asarray(warp(rd('cyber_crate2.png')),float); x0,x1,y0,y1=1690,1960,1000,1345; m=np.zeros((H,W)); m[y0+16:y1-16,x0+16:x1-16]=1; m=nd.gaussian_filter(m,7)[...,None]; b=a[oy:oy+H,ox:ox+W]; b[:]=b*(1-m)+n*m; return a
def fresh(w,t):   # v8/: the same paintings with better light (Higgsfield edit, aligned to 2 px). They only go in the background; the machine is still cut against the old ones
    n=np.asarray(rd('v8/'+{'day':'scenery','night':'night_bg','cyber':'new_cyber_bg'}[t]+'.png') if t!='cyber' else warp(rd('v8/new_cyber_bg.png')),float); X=np.arange(W); e=150 if t=='cyber' else 0; k=np.clip(np.minimum(X-e,W-1-e-X)/160,0,1)[None,:,None]; w[:,M:M+W]=w[:,M:M+W]*(1-k)+n*k; return w
def tall(t,bg):   # portrait screens see this one: the scene plus the sky above it, bottom edge on the same line
    im=Image.open(('new_' if t=='cyber' else '')+t+'_tall.png').convert('RGB'); D=8; q=lambda i:np.asarray(i.convert('L').filter(ImageFilter.GaussianBlur(1)),float); T=q(bg.resize((W//D,H//D),Image.LANCZOS))[900//D:1400//D,300//D:2400//D]; T=(T-T.mean())/T.std(); best=(-9,)
    for s in np.arange(1.48,1.64,.01):
        sx=s*(.948 if t=='cyber' else 1); A=q(im.resize((round(1760*sx/D),round(2352*s/D)),Image.LANCZOS)); h,w=T.shape
        for y in range(A.shape[0]-h-30,A.shape[0]-h+1):
            for x in range(20,min(56,A.shape[1]-w)):
                P=A[y:y+h,x:x+w]; c=((P-P.mean())*T).mean()/(P.std()+1e-6)
                if c>best[0]: best=(c,s,sx,x*D-300,y*D-900)
    c,s,sx,tx,ty=best; print('  tall',round(c,3),round(s,2),tx,ty); im=rd('v8/'+('new_' if t=='cyber' else '')+t+'_tall.png'); A=np.asarray(im.resize((round(1760*sx),round(2352*s)),Image.LANCZOS),float)
    X=np.clip(np.arange(W)+tx,0,A.shape[1]-1); Y=np.clip(np.arange(-2000,H)+ty,0,A.shape[0]-1); o=A[Y][:,X]
    if t=='cyber': o=crate(o,0,2000)
    Image.fromarray(np.uint8(np.clip(o,0,255))).resize((2040,2652),Image.LANCZOS).save(t+'_tall.webp',quality=80)
def main(t):
    global CY
    if t=='day': m,bg,wd=rd('day1.png'),rd('../parts/scenery.png'),rd('../parts/scenery_wide.webp')
    elif t=='night': m,bg,wd=moths(rd('night1.png')),rd('night_bg.png'),rd('night_wide.png')
    else: m,bg,wd=warp(rd('cyber2.png')),warp(rd('cyber_bg.png')),rd('cyber_wide.png'); CY=bg; new=warp(rd('new_cyber_bg.png'))   # new = signs as neon pictures, no smoke on the road
    w=np.asarray(wd,float) if t=='day' else widen(bg,wd)
    if t=='cyber': w[:,M+150:M+W-150]=np.asarray(new,float)[:,150:W-150]
    w=fresh(np.array(w,float),t); w=crate(w,M,0) if t=='cyber' else w; Image.fromarray(np.uint8(w)).save(t+'_far.webp',quality=82)
    tall(t,bg); cut(m,bg,t).save(t+'_machine.webp',quality=90)
    road=np.asarray(rd('cyber_road.png' if t=='cyber' else '../parts/road.png'),float); s=np.concatenate([w[1440:,200:900],w[1440:,2600:3300]],1).reshape(-1,3); g=np.median(s.mean(1))/np.median(road.mean(2)); road*=(np.median(s,0)/np.median(road,(0,1))) if t!='cyber' else g*np.array([.94,1.02,1.08]); Image.fromarray(np.uint8(np.clip(road,0,255))).save(t+'_road.webp',quality=84); print(t,'done')
main(sys.argv[1])
