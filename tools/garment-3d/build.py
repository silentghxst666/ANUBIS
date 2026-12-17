"""Builds a hollow 3D hoodie from one photo showing front and back.
Shape: implicit super-ellipse tubes (torso, sleeves, hood) whose outline follows the photo
silhouette -> marching cubes. Colour: photo projected front/back, prints redrawn sharp.
Units: photo pixels of a 425x560 crop, y down, z toward the viewer of the front."""
import numpy as np, json
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
from skimage import measure
from skimage.draw import polygon2mask
W,H=425,560
src=Image.open("src.jpg").convert("RGB")
def crop(x0): return np.asarray(src.crop((x0,295,x0+W,295+H))).astype(np.float32)
# centre columns: front 224-10=214, back 640 -> mirror so both share x
F=crop(10); B=crop(430)[:, ::-1]
def mask(a):
    m=nd.gaussian_filter(a.mean(2),.6)<92
    l,n=nd.label(m); s=nd.sum(m,l,range(1,n+1)); m=l==(np.argmax(s)+1)
    return nd.binary_fill_holes(m)
mF,mB=mask(F),mask(B)
cF=np.where(mF)[1]; cB=np.where(mB)[1]
sh=int(round((cF.min()+cF.max())/2-(cB.min()+cB.max())/2)); B=np.roll(B,sh,1); mB=np.roll(mB,sh,1)
print("back shift",sh)

# ---------------------------------------------------------------- prints -> masks at texture scale
S=4
def up(a,s=S): return np.asarray(Image.fromarray(a).resize((W*s,H*s),Image.LANCZOS))
txt=Image.new("L",(W*S*2,H*S*2),0); d=ImageDraw.Draw(txt); K=S*2
f1=ImageFont.truetype("C:/Windows/Fonts/times.ttf",1000); fs=int(115*K*1000/d.textlength("FRATERNITÉ",font=f1))
font=ImageFont.truetype("C:/Windows/Fonts/times.ttf",fs)
for t,cx,b in [("FRATERNITÉ",216,260),("DE",209.2,282.3),("SANG",209.2,304)]:
    d.text((cx*K,b*K),t,font=font,fill=255,anchor="ms")
pF=np.asarray(txt.resize((W*S,H*S),Image.LANCZOS)).astype(np.float32)/255
Bg=src.convert("L").crop((430,295,430+W,295+H)).resize((W*S*2,H*S*2),Image.LANCZOS)
g=nd.gaussian_filter(np.asarray(Bg).astype(np.float32),1.7)
p=np.clip((g-116)/22,0,1)
box=np.zeros_like(p); box[int(190*K):int(440*K),int(134*K):int(284*K)]=1; p*=box
p=np.asarray(Image.fromarray((p*255).astype(np.uint8)).resize((W*S,H*S),Image.LANCZOS)).astype(np.float32)/255
pB=np.roll(p[:, ::-1],sh*S,1)
def small(p): return np.asarray(Image.fromarray((p*255).astype(np.uint8)).resize((W,H),Image.BOX))>6

# ---------------------------------------------------------------- clean fabric photo (no print, no background)
def clean(a,m,pr):
    bad=~nd.binary_erosion(m,iterations=3)|nd.binary_dilation(pr,iterations=6)
    idx=nd.distance_transform_edt(bad,return_distances=False,return_indices=True)
    o=a[idx[0],idx[1]]
    for _ in range(2):
        s=np.stack([nd.gaussian_filter(o[...,c],3) for c in range(3)],-1); o=np.where(bad[...,None],s,o)
    return o
Fc,Bc=clean(F,mF,small(pF)),clean(B,mB,small(pB))
lum=lambda a:a.mean(2)
def relief(a): # folds/seams as height, photo px
    l=lum(a); return np.clip((nd.gaussian_filter(l,1.6)-nd.gaussian_filter(l,16))/9,-1,1)
rF,rB=relief(Fc),relief(Bc)

# ---------------------------------------------------------------- outline tables per row
P=2.0 # voxel
pad=8
xs=np.arange(-pad,W+pad,P); ys=np.arange(-pad,H+pad,P); zs=np.arange(-76,78,P)
M=mF|mB
M=mF
cx=214.
L=np.full(H,np.nan); R=np.full(H,np.nan)
for y in range(H):
    q=np.where(M[y])[0]
    if len(q): L[y],R[y]=q[0],q[-1]+1
def tab(pts,sm=3):
    pts=np.array(pts,float); t=np.interp(np.arange(H),pts[:,0],pts[:,1]); return nd.gaussian_filter1d(t,sm,mode="nearest")
def sym(a): return (a-cx)
yy=np.arange(H)
outer=np.nan_to_num((cx-L+R-cx)/2,nan=0) # symmetric half width of silhouette
Lg=nd.gaussian_filter1d(np.interp(yy,yy[~np.isnan(L)],L[~np.isnan(L)]),2); Rg=nd.gaussian_filter1d(np.interp(yy,yy[~np.isnan(R)],R[~np.isnan(R)]),2)
# seam between sleeve and body (left side, distance from centre)
seam=tab([(0,106),(225,106),(243,106),(300,125),(333,138),(417,134),(480,124),(516,112),(560,112)],4)
HEM=509.; 
def ell(x,z,c,w,D,p=2.3):
    w=np.maximum(w,1e-3); D=np.maximum(D,1e-3)
    r=(np.abs((x-c)/w)**p+np.abs(z/D)**p)**(1/p)
    # distance-like near the surface
    s=np.sqrt(((x-c)/w**2)**2+(z/D**2)**2+1e-9)/np.maximum(np.sqrt(((x-c)/w)**2+(z/D)**2),1e-3)
    return (1-r)/s
def smax(a,b,k):
    h=np.clip(.5+.5*(a-b)/k,0,1); return b+(a-b)*h+k*h*(1-h)
Y=ys[:,None,None]; X=xs[None,:,None]; Z=zs[None,None,:]
iy=np.clip(ys,0,H-1)
at=lambda t:np.interp(iy,yy,t)[:,None,None]
# torso
shoulderL=np.where(yy<160,np.interp(yy,[0,150,160],[160,158,145]),Lg); shoulderR=np.where(yy<160,np.interp(yy,[0,150,160],[270,272,284]),Rg)
blend=np.clip((yy-190)/72,0,1); blend=blend*blend*(3-2*blend)
tl=shoulderL*(1-blend)+(cx-seam-5)*blend; tr=shoulderR*(1-blend)+(cx+seam+5)*blend
tl=nd.gaussian_filter1d(tl,4); tr=nd.gaussian_filter1d(tr,4)
Dt=tab([(0,34),(150,36),(185,46),(250,56),(330,58),(430,56),(468,52),(480,47),(560,46)],5)
T=ell(X,Z,at((tl+tr)/2),at((tr-tl)/2),at(Dt),at(tab([(0,2.0),(200,2.0),(290,2.5),(560,2.5)],8)))
T=np.minimum(T,(Y-152)*.9)
# sleeves
def sleeve(side):
    o=Lg if side<0 else Rg
    inn=cx+side*(seam-tab([(0,16),(440,16),(475,2),(560,0)],5))
    gapstart=484
    # below the gap follow the photo's inner sleeve edge
    inn2=inn.copy()
    for y in range(gapstart,H):
        q=np.where(M[y])[0]
        if not len(q): inn2[y]=inn2[y-1]; continue
        half=q[q<150] if side<0 else q[q>280]
        inn2[y]=(half.max()+1 if side<0 else half.min()) if len(half) else inn2[y-1]
    inn2=nd.gaussian_filter1d(inn2,4)
    a,b=np.minimum(o,inn2),np.maximum(o,inn2)
    c=(a+b)/2; w=np.maximum((b-a)/2,2)
    D=np.minimum(w*.86,tab([(0,20),(200,30),(300,33),(430,31),(500,28),(514,24),(560,23)],5))
    e=ell(X,Z,at(c),at(w),at(D),2.15)
    return np.minimum(e,(Y-178)*.8)
SL,SR=sleeve(-1),sleeve(1)
# hood
top=13.
hw=(Rg-Lg)/2; hc=(Rg+Lg)/2
hl=np.where(yy>148,np.interp(yy,[0,148,190],[0,(Rg[148]-Lg[148])/2,66]),hw); hcc=np.where(yy>146,hc[140],hc)
hl=np.where(yy<top,0.5,hl); hl=np.where(yy<40,nd.gaussian_filter1d(hl,1.5),nd.gaussian_filter1d(hl,5))
Dh=np.minimum(hl*.9,tab([(0,64),(110,66),(150,56),(190,46),(560,46)],6))
Hd=np.where(Z>0,ell(X,Z,at(hcc),at(hl),at(Dh),3.3),ell(X,Z,at(hcc),at(hl),at(Dh),2.2))
Hd=np.minimum(Hd,(190-Y)*.9); Hd=np.minimum(Hd,(Y-top+1)*1.)
body=smax(T,smax(SL,SR,1),5.)
Fo=smax(body,Hd,6.)
# surface relief
samp=lambda r:nd.map_coordinates(r,np.meshgrid(iy,np.clip(xs,0,W-1),indexing="ij"),order=1)[...,None]
pocket=np.array([(1100,450),(1100,835),(1310,905),(1405,870),(1405,405),(1310,380)])/3.
pm=polygon2mask((H,W),pocket).astype(float); pm=nd.gaussian_filter(pm,1.2)*3.0
rib=np.zeros((H,W)); 
for y0,x0,x1 in [(474,85,345)]: rib[y0-1:y0+2,x0:x1]=-1.6
rib=nd.gaussian_filter(rib,1.2)
front=(Z>0)
Fo=Fo+np.where(front,samp(rF*2.2+pm+rib),samp(rB*2.2+rib))*np.clip(np.abs(Z)/10,0,1)
# cut lines
bot=np.zeros(W)
for x in range(W):
    q=np.where(M[:,x])[0]; bot[x]=q[-1] if len(q) else 0
hemline=np.full(len(xs),0.)
for i,x in enumerate(xs):
    if 92<x<338: hemline[i]=HEM
    else: hemline[i]=546 if x<92 or x>338 else HEM
cut=hemline[None,:,None]-Y
# hood opening
op=np.array([(235,440),(205,505),(189,580),(184,650),(188,715),(200,790),(220,845),(262,862),(300,852),(345,812),(385,765),(440,715),(485,682),(532,648),(532,640),(500,620),(440,568),(390,522),(350,478),(315,450),(270,438)])/3.
om=polygon2mask((H*4,W*4),op*4); sd=(nd.distance_transform_edt(om)-nd.distance_transform_edt(~om))/4
sd=nd.gaussian_filter(sd,3)[::4,::4]
Gs=samp(sd)
opening=smax(-Gs,-(Z-30)*.8,16.)
TH=4.6
Fo=nd.gaussian_filter(Fo,.5)
gm=np.sqrt(sum(g*g for g in np.gradient(Fo,P))); Fo=Fo/np.clip(gm,.35,4)
depth=nd.distance_transform_edt(np.pad(Fo>0,1))[1:-1,1:-1,1:-1]*P-P/2
depth=nd.gaussian_filter(depth,1.0)
solid=np.minimum(np.minimum(np.minimum(Fo,(TH-depth)),cut),opening)
solid=np.pad(solid,1,constant_values=-5)
solid=nd.gaussian_filter(solid,.45)
v,f,n,_=measure.marching_cubes(solid,0.,spacing=(P,P,P))
v-=P; v+=np.array([ys[0],xs[0],zs[0]])
l=measure.label
print("raw",v.shape,f.shape)
# keep biggest component
import scipy.sparse as sp
from scipy.sparse.csgraph import connected_components
A=sp.coo_matrix((np.ones(len(f)*2),(np.r_[f[:,0],f[:,1]],np.r_[f[:,1],f[:,2]])),shape=(len(v),)*2)
k,lab=connected_components(A,False); big=np.bincount(lab).argmax(); f=f[lab[f[:,0]]==big]; print("components",k)
# Taubin smoothing
A=sp.coo_matrix((np.ones(len(f)*6),(np.r_[f[:,0],f[:,1],f[:,2],f[:,1],f[:,2],f[:,0]],np.r_[f[:,1],f[:,2],f[:,0],f[:,0],f[:,1],f[:,2]])),shape=(len(v),)*2).tocsr(); A.data[:]=1
dg=np.maximum(np.asarray(A.sum(1)),1)
for _ in range(8):
    v=v+.5*(A@v/dg-v); v=v-.52*(A@v/dg-v)
pos=np.c_[v[:,1],v[:,0],v[:,2]] # x,y(down),z
# classify faces
c=pos[f].mean(1)
Fi=nd.map_coordinates(depth,[(c[:,1]-ys[0])/P,(c[:,0]-xs[0])/P,(c[:,2]-zs[0])/P],order=1)
inside=Fi>TH*.55
fr=(~inside)&(c[:,2]>=0); ba=(~inside)&(c[:,2]<0)
print("front/back/inside",fr.sum(),ba.sum(),inside.sum())
np.savez("mesh.npz",pos=pos,f=f,part=np.where(inside,2,np.where(fr,0,1)))

# ---------------------------------------------------------------- textures
rng=np.random.default_rng(3)
def grain(h,w):
    n=rng.normal(size=(h,w)).astype(np.float32)
    fine=nd.gaussian_filter(n,(.7,1.1)); med=nd.gaussian_filter(rng.normal(size=(h,w)).astype(np.float32),(1.2,5))
    return fine/fine.std()*.6+med/med.std()*.4
MB=np.concatenate([lum(Fc)[nd.binary_erosion(mF,iterations=6)],lum(Bc)[nd.binary_erosion(mF,iterations=6)]]); BASE=float(np.median(MB)); print("base",BASE)
edge=np.clip((nd.distance_transform_edt(mF)-2)/16,0,1); edge=edge*edge*(3-2*edge); edgeU=up(edge.astype(np.float32))
def texture(a,pr,name):
    l=lum(a); low=nd.gaussian_filter(l,22); base=BASE; me=float(np.median(l[nd.binary_erosion(mF,iterations=6)])); l=l*base/me; low=low*base/me
    lf=base*(l/np.maximum(low,6))**.75*(low/base)**.30       # keep folds, flatten studio light
    lf=base*.97*(1-edge)+lf*edge   # both photos meet in the same tone at the sides
    lf=up(lf.astype(np.float32)); tint=np.array([.985,.985,1.04])
    gn=grain(H*S,W*S)*(.15+.85*edgeU)
    col=(lf*.86+2+gn*1.5)[...,None]*tint
    ink=(224+gn*5+ (lf-base)*.5)[...,None]*np.array([1,1,.99])
    out=col*(1-pr[...,None])+ink*pr[...,None]
    Image.fromarray(np.clip(out,0,255).astype(np.uint8)).save(name+".png")
    # normal map: photo detail + fleece grain
    hgt=up(np.clip((nd.gaussian_filter(l,.8)-nd.gaussian_filter(l,6))/5,-1.5,1.5).astype(np.float32))*1.5*edgeU+gn*.2-pr*.25
    gx=nd.gaussian_filter(hgt,1,order=(0,1)); gy=nd.gaussian_filter(hgt,1,order=(1,0))
    nr=np.dstack([-gx*1.6,gy*1.6,np.ones_like(gx)]); nr/=np.linalg.norm(nr,axis=2,keepdims=True)
    Image.fromarray(((nr*.5+.5)*255).astype(np.uint8)).save(name+"_n.png")
texture(Fc,pF,"front"); texture(Bc,pB,"back")
