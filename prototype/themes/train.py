# Takes the train out of the city background and saves it as its own strip, so it can really pass.
# Writes cyber_far.webp, cyber_tall.webp (empty track) and train.webp (rows: train tile, its shape, far mask, tall mask). Keeps the originals in keep/.
import os, shutil, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
os.makedirs('keep',exist_ok=True)
for n in ('cyber_far','cyber_tall'):
    if not os.path.exists(f'keep/{n}.webp'): shutil.copy(f'{n}.webp',f'keep/{n}.webp')
W,H0,H1=1680,150,283; H=H1-H0; far=Image.open('keep/cyber_far.webp').convert('RGB'); tall=Image.open('keep/cyber_tall.webp').convert('RGB'); X0,Y0=865,40
S,DX,DY=.9637,31.3,-73.                                             # wide crop -> tall crop
def mask(sign):                                                        # what stands in front of the train
    m=Image.new('L',(W,400),0); d=ImageDraw.Draw(m); d.polygon([(0,0),(52,0),(52,196),(98,284),(98,400),(0,400)],fill=255); d.rectangle((89,60,104,400),fill=255); d.polygon([(1612,0),(1612,186),(1584,212),(1610,240),(1624,250),(1626,400),(1680,400),(1680,0)],fill=255); d.rectangle(sign,fill=255)
    for p in wires: d.line(p,fill=255,width=4)
    return m
def bez(a,b,c): return [tuple((1-t)**2*np.array(a)+2*t*(1-t)*np.array(b)+t*t*np.array(c)) for t in np.linspace(0,1,30)]
wires=[bez((183,0),(255,140),(345,243)),bez((78,0),(140,95),(300,245))]
def clear(crop,m):                                                     # crop: 1680 x 400 in wide coordinates
    a=np.asarray(crop,float); o=a.copy(); T0,T1=138,290; row=np.median(a[112:138],axis=0); row[:115]=row[115:150].mean(0); lo,hi=row[1290:1330].mean(0),row[1530:1580].mean(0); row[1330:1620]=lo+(hi-lo)*np.linspace(0,1,290)[:,None]; row[1620:]=hi
    row=np.stack([nd.gaussian_filter1d(nd.median_filter(row[:,i],61,mode='nearest'),14) for i in range(3)],1); y=np.arange(T0,T1); k=((y-T0)/(T1-T0))[:,None,None]
    sky=a[2:T0-4][::-1]; sky=np.concatenate([sky,sky[::-1]])[:T1-T0]; x=np.arange(W); w=(np.clip((x-345)/50,0,1)*np.clip((1375-x)/60,0,1))[None,:,None]*(1-.35*k)      # the towers go on down behind the track
    tex=a[8:T0,560:1060]; hp=tex-nd.gaussian_filter(tex,(14,14,0)); hp=np.concatenate([hp,hp[::-1]])[:T1-T0]; hp=np.concatenate([hp,hp[:,::-1],hp,hp[:,::-1]],1)[:,:W]
    fill=(sky*w+(row[None]+hp)*(1-w))*(1-.3*k); e=np.clip((y-T0)/9,0,1)[:,None,None]*np.clip((T1-y)/5,0,1)[:,None,None]; occ=nd.gaussian_filter(np.asarray(m,float)[T0:T1]/255,.8)[...,None]; e=e*(1-occ)
    o[T0:T1]=a[T0:T1]*(1-e)+fill*e
    for x0,x1 in ((30,125),(1570,1640)):                               # slivers of lit window behind the roof edges
        q=o[185:255,x0:x1]; w=nd.binary_dilation((q[...,0]-q[...,2]>12)&(q[...,1]>45),iterations=3); q[w]=(24,38,42)
    im=Image.fromarray(np.clip(o,0,255).astype('uint8')); d=ImageDraw.Draw(im)
    for p in wires: d.line([q for q in p if q[1]>120],fill=(16,30,38),width=4)
    d.line((104,288,1600,288),fill=(28,44,50),width=4)
    for x in range(150,1600,118): d.line((x,262,x,290),fill=(24,38,44),width=4)
    d.line((104,262,1600,262),fill=(30,48,54),width=3); return im
def solid(sign):
    global wires; w,wires=wires,[]; m=mask(sign); wires=w; return m
mf=mask((1392,0,1490,158)); f2=far.copy(); f2.paste(clear(far.crop((X0,Y0,X0+W,Y0+400)),solid((1392,0,1490,158))),(X0,Y0)); f2.save('cyber_far.webp',quality=90)
# phone: bring its piece into wide coordinates, clear it, put it back
k=tall.width/2720; big=tall.resize((2720,3536),Image.LANCZOS); bx=(500+DX,2040+DY); w2,h2=W*S,400*S; mt=mask((1417,0,1510,240)); piece=big.transform((W,400),Image.AFFINE,(S,0,bx[0],0,S,bx[1]),Image.BICUBIC)
back=clear(piece,solid((1417,0,1510,240))).resize((round(w2),round(h2)),Image.LANCZOS); big.paste(back,(round(bx[0]),round(bx[1]))); big.resize(tall.size,Image.LANCZOS).save('cyber_tall.webp',quality=92)
# the train itself: one door bay and three windows, 523 wide, repeats
T=523; t=np.asarray(far.crop((X0+578,Y0+H0,X0+578+T+24,Y0+H1)),float); r=np.linspace(0,1,24)[None,:,None]; tile=t[:,:T].copy(); tile[:,:24]=t[:,T:T+24]*(1-r)+t[:,:24]*r
sh=Image.new('L',(T,H),0); d=ImageDraw.Draw(sh); d.rectangle((0,16,T,H),fill=255); d.polygon([(20,17),(26,7),(118,7),(124,17)],fill=255); sh=sh.filter(ImageFilter.GaussianBlur(.7))
A=Image.new('RGB',(W,H*4)); A.paste(Image.fromarray(tile.astype('uint8')),(0,0)); A.paste(sh.convert('RGB'),(0,H)); A.paste(mf.crop((0,H0,W,H1)).filter(ImageFilter.GaussianBlur(.8)).convert('RGB'),(0,2*H)); A.paste(mt.crop((0,H0,W,H1)).filter(ImageFilter.GaussianBlur(.8)).convert('RGB'),(0,3*H)); A.save('train.webp',quality=92)
