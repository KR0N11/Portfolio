# Road colour matched to the scene, the worn painted name, and the label paper.
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
P='../parts/'
r=Image.open(P+'road.png').convert('RGB'); s=Image.open(P+'scenery.png').convert('RGB')
R=np.asarray(r,float); S=np.asarray(s.crop((0,1430,2720,1536)),float)
print(r.size,'road mean',R.mean((0,1)),'scene road mean',S.mean((0,1)))
R=np.clip(R*(np.median(S,(0,1))/np.median(R,(0,1))),0,255)
Image.fromarray(np.uint8(R)).save(P+'road.webp',quality=86)
# the name, stretched away from the viewer the way real road lettering is
f=ImageFont.truetype('/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf',300)
def lettering(rows,W,H,out,least=.3):
    n=Image.new('L',(W,H),0); rh=H//len(rows)
    for i,row in enumerate(rows):
        t=Image.new('L',(2400,400),0); d=ImageDraw.Draw(t); x=20
        for ch in row: d.text((x,20),ch,font=f,fill=255); x+=f.getlength(ch)+16
        t=t.filter(ImageFilter.MaxFilter(9)); t=t.crop(t.getbbox()).resize((W-60,rh-60),Image.LANCZOS); n.paste(t,(30,i*rh+30))
    rng=np.random.default_rng(6)
    noise=lambda k: np.asarray(Image.fromarray(np.uint8(rng.random((H//k+2,W//k+2))*255)).resize((W,H),Image.BICUBIC),float)/255
    crop=np.asarray(r.crop((300,300,300+W,300+H)).convert('L'),float); rough=crop-np.asarray(Image.fromarray(np.uint8(crop)).filter(ImageFilter.GaussianBlur(14)),float)
    wear=.45*noise(70)+.3*noise(18)+.25*noise(5)
    e=np.asarray(n.filter(ImageFilter.GaussianBlur(5)),float)/255+(noise(9)-.5)*.16
    a=np.clip((e-.5)*9,0,1)*np.clip((wear-.27)*8,least,1)*np.clip(1+rough/26,least if least>.5 else 0,1)
    Image.fromarray(np.dstack([np.full((H,W,3),(240,237,224),np.uint8),np.uint8(a*235)])).save(P+out,quality=90)
lettering(['PING CHUN LUI'],1500,520,'name.webp'); lettering(['PING','CHUN','LUI'],760,1200,'name_tall.webp'); lettering(['BACK TO THE MACHINE'],2200,600,'back.webp',.8); b=Image.open(P+'back.webp'); b.resize((1100,300),Image.LANCZOS).save(P+'back.webp',quality=92)
p=np.asarray(Image.open(P+'paper.png').convert('RGB').resize((1600,670)),float); p=p/np.percentile(p,85,axis=(0,1))*250
Image.fromarray(np.uint8(np.clip(p,0,255))).save(P+'paper.webp',quality=88)
