import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
for n in("front","back"):
    im=Image.open(f"tee/{n}.jpg").convert("RGB"); print(im.size)
    g=np.asarray(im).astype(float).mean(2); m=nd.gaussian_filter(g,.8)<88
    l,k=nd.label(m); m=nd.binary_fill_holes(l==1+np.argmax(nd.sum(m,l,range(1,k+1)))); np.save(f"tee/{n}_m.npy",m)
    ys,xs=np.where(m); print(n,xs.min(),xs.max(),ys.min(),ys.max())
    for y in range(ys.min(),ys.max(),40): q=np.where(m[y])[0]; print(y,q[0],q[-1],end=" | ")
    print()
    b=im.point(lambda v:min(255,int(v*2))).resize((1728,2304),3); d=ImageDraw.Draw(b)
    for x in range(0,864,50): d.line([(x*2,0),(x*2,2304)],fill=(255,0,0) if x%100==0 else (110,0,0))
    for y in range(200,1000,50): d.line([(0,y*2),(1728,y*2)],fill=(255,0,0) if y%100==0 else (110,0,0))
    b.crop((0,460,1728,1960)).save(f"tee/{n}_g.png")
