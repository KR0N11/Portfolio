# Cuts the painted can out of its magenta card. Only magenta reachable from the outside counts as background, so grey metal stays.
from PIL import Image, ImageFilter
from scipy import ndimage as nd
import numpy as np, sys
src,dst=sys.argv[1:]
c=np.asarray(Image.open(src).convert('RGB'),float); bg=np.median(c[:200].reshape(-1,3),0)
near=np.sqrt(((c-bg)**2).sum(2))<70; lab,_=nd.label(near); out=lab==lab[5,5]
Y,X=np.mgrid[:c.shape[0],:c.shape[1]]; out|=(X<430)|(X>1336)|(Y<378)|(Y>1992)
body=nd.binary_opening(nd.binary_fill_holes(~out),iterations=3); lab,n=nd.label(body); body=lab==np.argmax(np.bincount(lab.ravel())[1:])+1
body=nd.binary_erosion(body,iterations=1); edge=body&~nd.binary_erosion(body,iterations=4)
pink=edge&((c[...,0]-c[...,1])>45); c[pink]=(58,44,40)           # leftover pink on the rim of the ink line
al=nd.gaussian_filter(body*1.,1.); c[~body]=(58,44,40)
Image.fromarray(np.uint8(np.dstack([c,al*255]))).crop((420,370,1344,2000)).save(dst,quality=90); print('pink px fixed',pink.sum())
