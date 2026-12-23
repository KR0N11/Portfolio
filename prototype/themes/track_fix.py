# The new city painting (v8) has a train painted on the bridge. Takes the strip of empty track from the old background, matches its colour, and sets it in.
import numpy as np, shutil, os
from PIL import Image, ImageFilter, ImageDraw
from scipy import ndimage as nd
W=1680; S,DX,DY=.9637,31.3,-73.; T0,T1=126,293
if not os.path.exists('v8/train_old_mask.webp'): shutil.copy('train.webp','v8/train_old_mask.webp')
TR=Image.open('v8/train_old_mask.webp').convert('RGB'); tr=np.asarray(TR.convert('L'),float); ENDS=[((343,241),(389,294)),((298,243),(352,294))]   # the wires go on down to the bridge
def wires(im):
    q=im.resize((W*4,1600),Image.LANCZOS); d=ImageDraw.Draw(q)
    for a,b in ENDS: d.line([(4*a[0],4*a[1]),(4*b[0],4*b[1])],fill=(16,30,38),width=13)
    return q.resize((W,400),Image.LANCZOS)
d=ImageDraw.Draw(TR)
for row in (266,399):
    for a,b in ENDS: d.line([(a[0],a[1]-150+row),(b[0]-9,row+132)],fill=(255,255,255),width=4)
TR.save('train.webp',quality=92)
def strip(new,old,row):                       # both 1680 x 400, wide coordinates
    n,o=np.asarray(new,float),np.asarray(old,float); occ=np.zeros((400,W)); occ[150:283]=tr[row:row+133]/255; occ[:150]=occ[150]; occ[283:]=occ[282]
    occ[:,195:352]=0; occ=np.clip(nd.gaussian_filter(nd.grey_dilation(occ,(3,3)),1.2),0,1)      # the wires come with the old strip
    if row>300: occ[:,1417:1511]=0
    g=lambda a:np.median(a[100:124],0); r=(nd.gaussian_filter1d(g(n),60,axis=0)+6)/(nd.gaussian_filter1d(g(o),60,axis=0)+6); b=(nd.gaussian_filter1d(np.median(n[296:312],0),60,axis=0)+6)/(nd.gaussian_filter1d(np.median(o[296:312],0),60,axis=0)+6)
    y=np.arange(400); k=np.clip((y-T0)/(T1-T0),0,1)[:,None,None]; m=np.clip(o*(np.clip(r,.6,1.6)*(1-k)+np.clip(b,.6,1.6)*k),0,255)
    e=(np.clip((y-T0)/8,0,1)*np.clip((T1-y)/6,0,1))[:,None]*(1-occ); e[:,:30]=0; e[:,1640:]=0; r=n*(1-e[...,None])+m*e[...,None]; q=r[150:283,54:92]; lit=nd.binary_dilation(q[...,0]-q[...,2]>8,iterations=3); q[lit]=(26,52,58)   # a sliver of the old lit window
    return wires(Image.fromarray(r.astype('uint8')))
for f in ('cyber_far','cyber_tall'):
    if not os.path.exists(f'v8/{f}_with_train.webp'): shutil.copy(f+'.webp',f'v8/{f}_with_train.webp')
n=Image.open('v8/cyber_far_with_train.webp').convert('RGB'); o=Image.open('old_v7/cyber_far.webp').convert('RGB').resize(n.size); B=(865,40,865+W,440); n.paste(strip(n.crop(B),o.crop(B),266),B[:2]); n.save('cyber_far.webp',quality=88)
t=Image.open('v8/cyber_tall_with_train.webp').convert('RGB'); sz=t.size; N=t.resize((2720,3536),Image.LANCZOS); O=Image.open('old_v7/cyber_tall.webp').convert('RGB').resize((2720,3536),Image.LANCZOS); bx=(500+DX,2040+DY); g=lambda im:im.transform((W,400),Image.AFFINE,(S,0,bx[0],0,S,bx[1]),Image.BICUBIC)
p=strip(g(N),g(O),399).resize((round(W*S),round(400*S)),Image.LANCZOS); y0,y1=round(120*S),round(298*S); N.paste(p.crop((round(30*S),y0,round(1640*S),y1)),(round(bx[0])+round(30*S),round(bx[1])+y0)); N.resize(sz,Image.LANCZOS).save('cyber_tall.webp',quality=82)
g(N).crop((0,60,W,330)).save('/tmp/tt.png')
