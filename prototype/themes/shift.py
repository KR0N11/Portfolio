# how far each repaint moved from the day machine (pixels), measured on edges inside the machine
from PIL import Image, ImageFilter
import numpy as np
def e(n,b): 
    a=np.asarray(Image.open(n+'.png').convert('L').crop(b).filter(ImageFilter.GaussianBlur(2)),float); g=np.hypot(*np.gradient(a)); return (g-g.mean())/g.std()
for n in ['night1','night2','cyber1','cyber2']:
    r=[]
    for b in [(960,140,1300,700),(1400,140,1780,700),(960,900,1780,1400)]:
        A,C=e('day1',b),e(n,b); f=np.fft.irfft2(np.fft.rfft2(C)*np.conj(np.fft.rfft2(A)),A.shape)/A.size; y,x=np.unravel_index(f.argmax(),f.shape); r.append((int(x-A.shape[1]*(x>A.shape[1]//2)),int(y-A.shape[0]*(y>A.shape[0]//2)),round(float(f.max()),2)))
    print(n,r)
