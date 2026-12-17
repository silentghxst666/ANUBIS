"""T-shirt from two photos (front.jpg, back.jpg) -> hollow mesh + textures. Units: front-photo pixels.
The back photo is warped onto the front outline: torso by one affine map (so the print keeps its
proportions), sleeves by landmarks."""
import numpy as np, sys
from PIL import Image
from scipy import ndimage as nd
from scipy.interpolate import RBFInterpolator
from skimage import measure
from skimage.draw import polygon2mask
import scipy.sparse as sp
from scipy.sparse.csgraph import connected_components
X0,Y0,W,H=20,236,824,680; S=2.5; TW,TH_=int(W*S),int(H*S)
F=np.asarray(Image.open("tee/front.jpg").convert("RGB")).astype(np.float32); B=np.asarray(Image.open("tee/back.jpg").convert("RGB")).astype(np.float32)
mFf,mBf=np.load("tee/front_m.npy"),np.load("tee/back_m.npy")
# ---------------- front coords -> back photo coords
aff=lambda p:np.c_[433.5-1.062*(p[:,0]-432.5),335+1.078*(p[:,1]-320)]
gx,gy=np.meshgrid(np.linspace(225,640,6),np.linspace(345,890,7)); tor=np.c_[gx.ravel(),gy.ravel()]
fl=np.array([(359,246),(505,246),(190,320),(675,320),(36,435),(827,434),(130,572),(733,571),(181,903),(684,903),(188,700),(678,700),(189,556),(675,556)],float)
bl=np.array([(500,262),(361,262),(669,331),(191,337),(832,415),(28,420),(761,571),(99,574),(701,966),(167,965),(688,742),(175,742),(683,560),(182,564)],float)
rbf=RBFInterpolator(np.r_[tor,fl],np.r_[aff(tor),bl],kernel="thin_plate_spline",smoothing=1.)
cy,cx_=np.mgrid[0:H+1:8,0:W+1:8]; c=rbf(np.c_[cx_.ravel()+X0,cy.ravel()+Y0]).reshape(cy.shape+(2,))
def warp(a,scale,order):
    yy,xx=np.mgrid[0:int(H*scale),0:int(W*scale)].astype(np.float32); yy=(yy+.5)/scale-.5; xx=(xx+.5)/scale-.5
    mx=nd.map_coordinates(c[...,0],[yy/8,xx/8],order=1); my=nd.map_coordinates(c[...,1],[yy/8,xx/8],order=1)
    f=lambda ch:nd.map_coordinates(ch,[my,mx],order=order,mode="nearest")
    return np.stack([f(a[...,k]) for k in range(a.shape[2])],-1) if a.ndim==3 else f(a)
def cropup(a,scale):
    yy,xx=np.mgrid[0:int(H*scale),0:int(W*scale)].astype(np.float32); return nd.map_coordinates(a,[(yy+.5)/scale-.5+Y0,(xx+.5)/scale-.5+X0],order=3,mode="nearest")
# ---------------- prints as alpha
def ink(a,box):
    l=a.mean(2); fab=nd.percentile_filter(nd.median_filter(l,3),20,size=45); fab=nd.gaussian_filter(fab,9)
    d=l-fab; m=np.zeros_like(d); x0,y0,x1,y1=box; m[y0:y1,x0:x1]=1
    return d*m
iF,iB=ink(F,(276,400,602,746)),ink(B,(257,371,608,712))
iF[:402]=0; iF[:720,586:]=0 # stray fold highlights outside the frame
def sharpen(d,lo,hi):
    d=d+1.1*(d-nd.gaussian_filter(d,2.2)); a=np.clip((d-lo)/(hi-lo),0,1); return a**.85
pF=sharpen(cropup(iF,S),28,150).astype(np.float32); pB=sharpen(warp(iB,S,3),28,150).astype(np.float32)
sF=nd.binary_dilation(iF>12,iterations=2); sB=nd.binary_dilation(iB>12,iterations=2)
def clean(a,m,bad,er):
    bad=bad|~nd.binary_erosion(m,iterations=er); i=nd.distance_transform_edt(bad,return_distances=False,return_indices=True); o=a[i[0],i[1]]
    for _ in range(2): o=np.where(bad[...,None],np.stack([nd.gaussian_filter(o[...,k],3) for k in range(3)],-1),o)
    return o
Fc=clean(F,mFf,sF,4)[Y0:Y0+H,X0:X0+W]; Bc=warp(clean(B,mBf,sB,4),1,1); mF=mFf[Y0:Y0+H,X0:X0+W]
lum=lambda a:a.mean(2)
relief=lambda a:np.clip((nd.gaussian_filter(lum(a),2.6)-nd.gaussian_filter(lum(a),26))/9,-1,1)
rF,rB=relief(Fc),relief(Bc)
# ---------------- shape
P=3.0; xs=np.arange(X0-9,X0+W+9,P); ys=np.arange(Y0-6,Y0+H+6,P); zs=np.arange(-99,100,P)
Y=ys[:,None,None]; X=xs[None,:,None]; Z=zs[None,None,:]; FY=np.arange(0,1152)
def tab(pts,s=4): p=np.array(pts,float); return nd.gaussian_filter1d(np.interp(FY,p[:,0],p[:,1]),s,mode="nearest")
at=lambda t:np.interp(ys,FY,t)[:,None,None]
def ell(x,z,c,w,D,p):
    w=np.maximum(w,1e-3); D=np.maximum(D,1e-3); q=np.maximum(((x-c)/w)**2+(z/D)**2,1e-9)
    r=(np.abs((x-c)/w)**p+np.abs(z/D)**p)**(1/p); return (1-r)*np.sqrt(q)/np.sqrt(((x-c)/w**2)**2+(z/D**2)**2+1e-9)
def smax(a,b,k): h=np.clip(.5+.5*(a-b)/k,0,1); return b+(a-b)*h+k*h*(1-h)
L=np.array([np.where(r)[0][0] if r.any() else np.nan for r in mFf]); R=np.array([np.where(r)[0][-1]+1 if r.any() else np.nan for r in mFf])
fill=lambda a:np.interp(FY,FY[~np.isnan(a)],a[~np.isnan(a)]); L,R=fill(L),fill(R)
sl=tab([(320,190),(350,203),(400,214),(450,215),(500,207),(545,191),(600,187),(903,181)]); sr=tab([(320,675),(350,663),(400,654),(450,652),(500,657),(545,672),(600,677),(903,684)])
b=np.clip((FY-285)/75,0,1); b=b*b*(3-2*b)
side=np.clip((FY-560)/40,0,1) # below the sleeves follow the photo edge itself
tl=(L*(1-b)+(sl-9)*b)*(1-side)+L*side; tr=(R*(1-b)+(sr+9)*b)*(1-side)+R*side
tl,tr=nd.gaussian_filter1d(tl,5),nd.gaussian_filter1d(tr,5)
D=tab([(246,40),(290,52),(340,66),(430,82),(700,80),(905,76)],8)
T=ell(X,Z,at((tl+tr)/2),at((tr-tl)/2),at(D),at(tab([(246,2.),(330,2.),(430,2.4),(905,2.4)],8)))
T=np.minimum(T,Y-240.)
def sleeve(o,u,sgn): # o outer cuff corner, u under cuff corner
    o,u=np.array(o,float),np.array(u,float); C=(o+u)/2; cv=(u-o)/np.linalg.norm(u-o); ax=np.array([cv[1],-cv[0]]); ax=ax if ax[0]*sgn>0 else -ax
    st=np.arange(-20,260,2.); v0=np.full(len(st),np.nan); v1=v0.copy(); vs=np.arange(-160,160,.5)
    for i,s in enumerate(st):
        q=C+s*ax+vs[:,None]*cv; ok=mFf[np.clip(q[:,1].round().astype(int),0,1151),np.clip(q[:,0].round().astype(int),0,863)]
        if not ok[320]: continue
        e=320
        while e>0 and ok[e]: e-=1
        v0[i]=vs[e]; e=320
        while e<len(vs)-1 and ok[e]: e+=1
        v1[i]=vs[e]
    g=(st>4)&(st<185)&~np.isnan(v0)&(v0>-130); v0=np.interp(st,st[g],v0[g]); g=(st>4)&(st<52)&~np.isnan(v1); v1=np.interp(st,np.r_[st[g],130,200],np.r_[v1[g],96,86])
    v0,v1=nd.gaussian_filter1d(v0,5),nd.gaussian_filter1d(v1,5)
    s=(X-C[0])*ax[0]+(Y-C[1])*ax[1]; v=(X-C[0])*cv[0]+(Y-C[1])*cv[1]
    I=lambda t:np.interp(s,st,t); d=np.interp(s,[-20,0,60,110,175,260],[43,45,52,50,22,14])
    return np.minimum(ell(v,Z,I((v0+v1)/2),I((v1-v0)/2),d,2.15),(182-s)*.8), s
A,sA=sleeve((36,435),(130,572),1); E,sE=sleeve((827,434),(733,571),-1)
Fo=smax(T,smax(A,E,1),9.)
gy_,gx_=np.meshgrid(np.clip(ys-Y0,0,H-1),np.clip(xs-X0,0,W-1),indexing="ij"); samp=lambda r:nd.map_coordinates(r,[gy_,gx_],order=1)[...,None]
# collar rib stands slightly proud; hems get a stitched groove
d_in=polygon2mask((1152,864),np.array([(244,359),(262,363),(290,375),(310,395),(321,420),(323,434),(319,455),(305,480),(282,497),(246,505)]))
ring=nd.distance_transform_edt(~d_in); rib=np.clip((23-ring)/3,0,1)*2.2; hem=np.zeros((1152,864)); hem[879:883,185:682]=-2.4; ext=nd.gaussian_filter(rib+hem,1.)[Y0:Y0+H,X0:X0+W]; ext2=nd.gaussian_filter(hem,1.)[Y0:Y0+H,X0:X0+W]
Fo=Fo+np.where(Z>0,samp(rF*2.0+ext),samp(rB*2.0+ext2))*np.clip(np.abs(Z)/16,0,1)
Fo=nd.gaussian_filter(Fo,.5); gm=np.sqrt(sum(g*g for g in np.gradient(Fo,P))); Fo=Fo/np.clip(gm,.35,4)
depth=nd.gaussian_filter(nd.distance_transform_edt(np.pad(Fo>0,1))[1:-1,1:-1,1:-1]*P-P/2,1.)
fc=np.interp(xs,[352,359,363,375,395,420,434,455,480,497,505,512],[150,246,262,290,310,321,323,319,305,282,246,150])
bc=np.interp(xs,[352,360,395,433,470,505,512],[150,247,261,265,261,247,150])
t=np.clip((Z+14)/28,0,1); t=t*t*(3-2*t); yc=bc[None,:,None]*(1-t)+fc[None,:,None]*t
wall=7.
solid=np.minimum.reduce([Fo,wall-depth,np.broadcast_to(905.-Y,Fo.shape),np.maximum(sA,X-at(sl)+4)*np.ones_like(Fo),np.maximum(sE,at(sr)+4-X)*np.ones_like(Fo),np.broadcast_to(Y-yc,Fo.shape)])
solid=nd.gaussian_filter(np.pad(solid,1,constant_values=-6),.45)
v,f,_,_=measure.marching_cubes(solid,0.,spacing=(P,)*3); v-=P; v+=np.array([ys[0],xs[0],zs[0]])
adj=lambda f:sp.coo_matrix((np.ones(len(f)*6),(np.r_[f[:,0],f[:,1],f[:,2],f[:,1],f[:,2],f[:,0]],np.r_[f[:,1],f[:,2],f[:,0],f[:,0],f[:,1],f[:,2]])),shape=(len(v),)*2).tocsr()
k,lab=connected_components(adj(f),False); f=f[lab[f[:,0]]==np.bincount(lab).argmax()]; A_=adj(f); A_.data[:]=1; dg=np.maximum(np.asarray(A_.sum(1)),1)
for _ in range(8): v=v+.5*(A_@v/dg-v); v=v-.52*(A_@v/dg-v)
pos=np.c_[v[:,1]-X0,v[:,0]-Y0,v[:,2]]; ce=pos[f].mean(1)
Fi=nd.map_coordinates(depth,[(ce[:,1]+Y0-ys[0])/P,(ce[:,0]+X0-xs[0])/P,(ce[:,2]-zs[0])/P],order=1); ins=Fi>wall*.55
inneck=nd.binary_dilation(d_in,iterations=5); ci=np.clip((ce[:,1]+Y0).astype(int),0,1151); cj=np.clip((ce[:,0]+X0).astype(int),0,863)
neck=ins&(ce[:,2]<0)&inneck[ci,cj] # inside of the back, seen through the collar: the front photo shows it
part=np.where(neck,0,np.where(ins,2,np.where(ce[:,2]>=0,0,1))); print("faces",len(f),np.bincount(part),"comp",k)
pos.astype("<f4").tofile("tee/pos.bin"); f.astype("<u4").tofile("tee/f.bin"); part.astype("u1").tofile("tee/part.bin")
# ---------------- textures
rng=np.random.default_rng(5); er=nd.binary_erosion(mF,iterations=10); BASE=float(np.median(np.r_[lum(Fc)[er],lum(Bc)[er]])); print("base",BASE)
edge=np.clip((nd.distance_transform_edt(mF)-3)/24,0,1); edge=edge*edge*(3-2*edge)
up=lambda a:np.asarray(Image.fromarray(a.astype(np.float32)).resize((TW,TH_),Image.BICUBIC))
eU=np.clip(up(edge),0,1)
def tex(a,pr,name):
    l=lum(a); l=l*BASE/np.median(l[er]); low=nd.gaussian_filter(l,36); lf=BASE*(l/np.maximum(low,6))**.8*(low/BASE)**.3; lf=BASE*.97*(1-edge)+lf*edge; lf=up(lf)
    n=rng.normal(size=(TH_,TW)).astype(np.float32); g1=nd.gaussian_filter(n,(.6,.9)); g1=g1/g1.std()*(.15+.85*eU)
    out=(lf*.86+2+g1*1.3)[...,None]*np.array([.985,.985,1.04])*(1-pr[...,None])+(222+g1*4)[...,None]*pr[...,None]
    Image.fromarray(np.clip(out,0,255).astype(np.uint8)).save(f"tee/{name}.png")
    h=up(np.clip((nd.gaussian_filter(l,1.)-nd.gaussian_filter(l,9))/5,-1.5,1.5))*.9*eU+g1*.14
    gx=nd.gaussian_filter(h,1,order=(0,1)); gy=nd.gaussian_filter(h,1,order=(1,0)); nr=np.dstack([-gx*1.6,gy*1.6,np.ones_like(gx)]); nr/=np.linalg.norm(nr,axis=2,keepdims=True)
    Image.fromarray(((nr*.5+.5)*255).astype(np.uint8)).save(f"tee/{name}_n.png")
tex(Fc,pF,"front"); tex(Bc,pB,"back")
