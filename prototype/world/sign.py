# The name, painted by hand on the sign panel: brush edges, thin paint, chips and one rust run.
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
W,H=1204,244
def sign(font,sub,out,s1=150,dy=0,index=0,c1=(38,62,116),c2=(150,52,40)):
    f=ImageFont.truetype(font,s1,index=index); g=ImageFont.truetype(sub,56); rng=np.random.default_rng(11)
    n=Image.new('L',(W,H),0); d=ImageDraw.Draw(n); word='Ping Chun Lui'; tot=sum(f.getlength(c) for c in word); x=(W-tot)/2-26; tail=[]
    for ch in word:
        t=Image.new('L',(260,300),0); ImageDraw.Draw(t).text((50,30),ch,font=f,fill=255); t=t.rotate(rng.uniform(-1.6,1.6),Image.BICUBIC); ch=='g' and tail.append(x); n.paste(255,(int(x-50),int(-8+dy+rng.uniform(-3,3))),t); x+=f.getlength(ch)
    gx=tail[0]; gw=f.getlength('g'); pts=[]
    for i in range(41):
        a=i/40; pts.append((gx+gw*(.80-.02*a) if a<.35 else gx+gw*(.79-.86*((a-.35)/.65)), (156+dy+a/.35*34) if a<.35 else 192+dy+22*np.sin((a-.35)/.65*np.pi*.92)))
    for i,(px,py) in enumerate(pts):
        r0=13-5*max(0,(i-20)/20); d.ellipse((px-r0,py-r0,px+r0,py+r0),fill=255)
    m=Image.new('L',(W,H),0); ImageDraw.Draw(m).text((520,172),'Software developer',font=g,fill=255); m=m.rotate(.8,Image.BICUBIC,center=(760,200))
    noise=lambda a,b: np.asarray(Image.fromarray(np.uint8(rng.random((H//b+2,W//a+2))*255)).resize((W,H),Image.BICUBIC),float)/255
    out_=np.zeros((H,W,4))
    for lay,col,chipAt in ((n,c1,.09),(m,c2,.06)):
        e=np.asarray(lay.filter(ImageFilter.GaussianBlur(2.2)),float)/255+(noise(9,9)-.5)*.3
        a=np.clip((e-.5)*6,0,1); streak=.55*noise(60,4)+.45*noise(26,9); chip=.6*noise(16,16)+.4*noise(5,5)
        a*=np.clip(.62+streak*.6,0,1)*np.clip((chip-chipAt)*9,0,1); fade=np.linspace(0,1,W)[None,:]*.22; a*=1-fade*noise(200,120)*1.4
        c=np.array(col)[None,None,:]*(.88+.3*noise(40,6)[...,None]); k=a[...,None]; out_[...,:3]=out_[...,:3]*(1-k)+c*k; out_[...,3]=1-(1-out_[...,3])*(1-a)
    out_[...,:3]/=np.maximum(out_[...,3:],.02); Image.fromarray(np.uint8(np.clip(np.dstack([out_[...,:3],out_[...,3]*255]),0,255))).save(out)

for t,a,b in (('day',(38,62,116),(150,52,40)),('night',(238,228,202),(236,150,112)),('cyber',(255,138,112),(140,226,214))):
    sign('Potta+One.ttf','Yusei+Magic.ttf','s.png',140,-20,0,a,b); Image.open('s.png').save(f'../themes/{t}_sign.webp',quality=92)
import os; os.remove('s.png')
