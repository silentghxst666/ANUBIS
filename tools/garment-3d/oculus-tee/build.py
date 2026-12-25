"""Oversized T-shirt from one flat picture (source.jpg, front left / back right, 2000x2000) ->
hollow mesh + textures. The picture is almost pure black, so cut and seams are measured from it,
soft folds are modelled, and the prints are taken from the picture pixel for pixel.
Units: source pixels; u = distance from the centre line, Y = picture row."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
from skimage import measure
from skimage.draw import polygon2mask
import scipy.sparse as sp
from scipy.sparse.csgraph import connected_components
CF,CB=484.,1515.; U0,Y0,W,H=-470,700,940,870; TW,TH_=2048,1895; S=TW/W; HEM=1550.
IMG=np.asarray(Image.open("tee2/source.jpg").convert("RGB")).astype(np.float32)
sm=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
# ---------------- relief: soft folds, rib collar, hems (front-view maps, 1 px)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); yy+=Y0; xx+=U0
rng=np.random.default_rng(11)
def fold(x0,y0,x1,y1,w,a): # soft ridge along a segment, fading at both ends
    dx,dy=x1-x0,y1-y0; l=np.hypot(dx,dy); s=((xx-x0)*dx+(yy-y0)*dy)/l; d=((xx-x0)*-dy+(yy-y0)*dx)/l+14*np.sin(np.pi*s/l)*np.sign(a)
    return a*np.exp(-(d/w)**2)*sm(s/(l*.35))*sm((l-s)/(l*.45))
def drape(seed,k):
    r=np.random.default_rng(seed); n=nd.gaussian_filter(r.normal(size=(H,W)),(75,24)); n/=n.std()
    o=n*1.1*sm((yy-1150)/300)*k
    for g in(-1,1):
        j=lambda:r.uniform(-14,14)
        o=o+fold(g*268,1095+j(),g*120,1330+j(),15,3.4)+fold(g*272,1120+j(),g*205,1440+j(),14,-3.)+fold(g*262,1060+j(),g*150,1010+j(),13,2.2)
        o=o+fold(g*285,1085+j(),g*395,985+j(),13,3.6)+fold(g*300,1105+j(),g*420,1050+j(),11,-2.8)+fold(g*270,900+j(),g*390,960+j(),15,2.4)+fold(g*110,760+j(),g*250,860+j(),14,1.8)
    return o*1.9
fr=lambda r:1-.7*r
box=nd.gaussian_filter(((np.abs(xx-3)<200)&(yy>835)&(yy<1240)).astype(np.float32),14)
rF,rB=drape(3,1)*fr(box),drape(8,1)*fr(box)
fn=np.array([(-66,712),(-61,740),(-51,768),(-37,786),(-19,796),(0,799),(19,796),(37,786),(51,768),(61,740),(66,712)],float)
bn=np.array([(-66,712),(-50,722),(-30,728),(0,730),(30,728),(50,722),(66,712)],float)
def opening(p): q=np.r_[p,[(66,650),(-66,650)]]; return polygon2mask((H+60,W),np.c_[q[:,1]-Y0+60,q[:,0]-U0])
def ring(p): return nd.distance_transform_edt(~opening(p))[60:]
dF,dB=ring(fn),ring(bn); band=lambda d,w:np.clip((w-d)/3,0,1)
sleeveS=np.abs(xx)*.942+yy*.339; CUFF=732.; seamx=np.interp(yy[:,0],[815,860,940,1040,1112],[281,271,262,264,279])[:,None]
line=lambda d,w:np.exp(-(d/w)**2)
onS=np.abs(xx)>seamx; hemF=line(yy-(HEM-24),1.6)+onS*line(sleeveS-(CUFF-22),1.6)+line(np.abs(xx)-seamx,1.8)*(yy<1114)*(yy>815)
ext=lambda d,w:nd.gaussian_filter(band(d,w)*2.6-hemF*1.6,.8)
eF,eB=ext(dF,30),ext(dB,22)
# ---------------- shape
P=3.6; xs=np.arange(U0+4,U0+W-3,P); ys=np.arange(Y0+4,Y0+H-8,P); zs=np.arange(-122,122.1,P)
Y=ys[:,None,None]; X=xs[None,:,None]; Z=zs[None,None,:]; A=np.abs(X); r=np.arange(600,1700)
def at(p,s=6): p=np.array(p,float); return np.interp(ys,r,nd.gaussian_filter1d(np.interp(r,p[:,0],p[:,1]),s,mode="nearest"))[:,None,None]
def ell(x,z,c,w,D,p):
    w=np.maximum(w,1e-3); D=np.maximum(D,1e-3); q=np.maximum(((x-c)/w)**2+(z/D)**2,1e-9)
    R=(np.abs((x-c)/w)**p+np.abs(z/D)**p)**(1/p); return (1-R)*np.sqrt(q)/np.sqrt(((x-c)/w**2)**2+(z/D**2)**2+1e-9)
def smax(a,b,k): h=np.clip(.5+.5*(a-b)/k,0,1); return b+(a-b)*h+k*h*(1-h)
T=ell(X,Z,0.,at([(700,56),(714,69),(730,86),(760,146),(820,276),(860,279),(940,272),(1040,273),(1112,281),(1300,283),(1550,283)],5),
      at([(700,38),(730,50),(780,66),(850,82),(960,97),(1200,99),(1550,97)],10),at([(700,2.),(800,2.),(920,2.5),(1550,2.6)],10))
s=A*.942+Y*.339; v=-.339*A+.942*Y; I=lambda a,b:np.interp(s,a,b)
v0=I([430,500,543,640,732],[676,674,678,689,701]); v1=I([430,540,639,732],[985,975,953,928])
L=np.minimum(ell(v,Z,(v0+v1)/2,(v1-v0)/2,I([400,480,543,610,732],[14,46,64,71,66]),2.2),(s-400)*.8)
Fo=smax(T,L,12.)
gy,gx=np.meshgrid(ys-Y0,xs-U0,indexing="ij"); samp=lambda a:nd.map_coordinates(a,[gy,gx],order=1)[...,None]
Fo=Fo+np.where(Z>0,samp(rF+eF),samp(rB+eB))*np.clip(np.abs(Z)/18,0,1)
Fo=nd.gaussian_filter(Fo,.5); gm=np.sqrt(sum(g*g for g in np.gradient(Fo,P))); Fo=Fo/np.clip(gm,.35,4)
depth=nd.gaussian_filter(nd.distance_transform_edt(np.pad(Fo>0,1))[1:-1,1:-1,1:-1]*P-P/2,1.)
neck=lambda p:np.interp(np.abs(xs),np.r_[p[len(p)//2:,0],72],np.r_[p[len(p)//2:,1],600])[None,:,None]
t=sm((Z+15)/30); yc=neck(bn)*(1-t)+neck(fn)*t; wall=7.5
solid=np.minimum.reduce([Fo,wall-depth,np.broadcast_to(HEM-Y,Fo.shape),np.maximum(CUFF-s,292-A)*np.ones_like(Fo),np.broadcast_to(Y-yc,Fo.shape)])
solid=nd.gaussian_filter(np.pad(solid,1,constant_values=-6),.45)
V,f,_,_=measure.marching_cubes(solid,0.,spacing=(P,)*3); V-=P; V+=np.array([ys[0],xs[0],zs[0]])
adj=lambda f:sp.coo_matrix((np.ones(len(f)*6),(np.r_[f[:,0],f[:,1],f[:,2],f[:,1],f[:,2],f[:,0]],np.r_[f[:,1],f[:,2],f[:,0],f[:,0],f[:,1],f[:,2]])),shape=(len(V),)*2).tocsr()
k,lab=connected_components(adj(f),False); f=f[lab[f[:,0]]==np.bincount(lab).argmax()]; M=adj(f); M.data[:]=1; dg=np.maximum(np.asarray(M.sum(1)),1)
for _ in range(18): V=V+.5*(M@V/dg-V); V=V-.52*(M@V/dg-V)
pos=np.c_[V[:,1]-U0,V[:,0]-Y0,V[:,2]]; ce=pos[f].mean(1)
Fi=nd.map_coordinates(depth,[(ce[:,1]+Y0-ys[0])/P,(ce[:,0]+U0-xs[0])/P,(ce[:,2]-zs[0])/P],order=1); part=np.where(Fi>wall*.55,2,np.where(ce[:,2]>=0,0,1))
print("faces",len(f),np.bincount(part),"comp",k)
pos.astype("<f4").tofile("tee2/pos.bin"); f.astype("<u4").tofile("tee2/f.bin"); part.astype("u1").tofile("tee2/part.bin")
# ---------------- prints, straight from the picture
ty,tx=np.mgrid[0:TH_,0:TW].astype(np.float32); ty=(ty+.5)/S+Y0-.5; tx=(tx+.5)/S+U0
def ink(cx,flip,boxes):
    m=np.zeros(IMG.shape[:2],np.float32)
    for x0,y0,x1,y1 in boxes: m[y0:y1,x0:x1]=1
    q=[ty,(cx-tx if flip else cx+tx)-.5]; c=np.stack([nd.map_coordinates(IMG[...,k]*m,q,order=3) for k in range(3)],-1)
    l=c.max(-1); l=l+.6*(l-nd.gaussian_filter(l,1.6)); a=np.clip((l-15)/(225-15),0,1)**.85
    tint=nd.gaussian_filter(c,(2,2,0)); sat=1-tint.min(-1)/np.maximum(tint.max(-1),1); col=np.where((sat>.05)[...,None]&(l>120)[...,None],c/np.maximum(c.max(-1,keepdims=True),1),1.)
    return a,col*232
aF,cF=ink(CF,False,[(297,838,697,1236),(680,1236,712,1268)]); aB,cB=ink(CB,True,[(1318,838,1716,1237)])
# ANUBIS under the frame, flush with its right edge, in the brand typeface (replaces the old label)
def word(text,right,top,width,k=8):
    font=ImageFont.truetype("tee2/spectral-500.ttf",400); b=font.getbbox(text); font=ImageFont.truetype("tee2/spectral-500.ttf",int(400*width*k/(b[2]-b[0]))); b=font.getbbox(text)
    m=Image.new("L",(b[2]-b[0]+4*k,b[3]-b[1]+4*k)); ImageDraw.Draw(m).text((2*k-b[0],2*k-b[1]),text,255,font=font); m=nd.gaussian_filter(np.asarray(m).astype(np.float32)/255,k*.22)
    print("word height",(b[3]-b[1])/k); return nd.map_coordinates(m,[(ty-top+2)*k,(CB-tx-(right-m.shape[1]/k+2))*k],order=1)
aB=np.maximum(aB,word("ANUBIS",1710,1254,136))
# ---------------- textures
up=lambda a:np.asarray(Image.fromarray(a.astype(np.float32)).resize((TW,TH_),Image.BICUBIC)); BASE=18.
def tex(name,a,col,rel,d,w):
    n=np.random.default_rng(5).normal(size=(TH_,TW)); g=nd.gaussian_filter(n,(.6,.9)); g/=g.std()
    rib=band(d,w); ribs=up(rib)*np.sin(up(np.arctan2(xx,yy-(730 if name=="front" else 690)))*260)
    base=BASE+up(rel)*.9+g*1.2-up(rib)*3+ribs*.8-up(hemF)*5-up(line(d-w,1.6))*6
    out=base[...,None]*np.array([.99,.985,1.03])*(1-a[...,None])+(col+g[...,None]*4)*a[...,None]
    Image.fromarray(np.clip(out,0,255).astype(np.uint8)).save(f"tee2/{name}.png")
    h=g*.13+ribs*.5-up(hemF)*1.1; gx=nd.gaussian_filter(h,1,order=(0,1)); gy=nd.gaussian_filter(h,1,order=(1,0)); nr=np.dstack([-gx*1.6,gy*1.6,np.ones_like(gx)]); nr/=np.linalg.norm(nr,axis=2,keepdims=True)
    Image.fromarray(((nr*.5+.5)*255).astype(np.uint8)).save(f"tee2/{name}_n.png")
tex("front",aF,cF,rF,dF,30); tex("back",aB,cB,rB,dB,22)
