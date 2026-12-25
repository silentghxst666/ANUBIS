// mesh + textures -> compressed GLB. Target: a few hundred KB of geometry, WebP textures.
import fs from "node:fs"; import sharp from "sharp";
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTTextureWebP } from "@gltf-transform/extensions";
import { weld, simplify, normals, meshopt } from "@gltf-transform/functions";
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const W=940,H=870,CX=470,CY=432,SC=1.76/903;
const buf=(n,T)=>{const b=fs.readFileSync(n);return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
const pos=buf("tee2/pos.bin",Float32Array); let f=buf("tee2/f.bin",Uint32Array); const part=buf("tee2/part.bin",Uint8Array);
const P=new Float32Array(pos.length);
for(let i=0;i<pos.length;i+=3){P[i]=(pos[i]-CX)*SC;P[i+1]=-(pos[i+1]-CY)*SC;P[i+2]=pos[i+2]*SC}
// orient outward: signed volume
let vol=0; for(let i=0;i<f.length;i+=3){const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3;vol+=P[a]*(P[b+1]*P[c+2]-P[b+2]*P[c+1])-P[a+1]*(P[b]*P[c+2]-P[b+2]*P[c])+P[a+2]*(P[b]*P[c+1]-P[b+1]*P[c])}
if(vol<0) for(let i=0;i<f.length;i+=3){const t=f[i+1];f[i+1]=f[i+2];f[i+2]=t}
console.log("volume",vol);
// simplify the whole shell first so parts stay watertight, then split; majority part per new face via nearest old vertex label
const vp=new Uint8Array(P.length/3); const cnt=[new Uint16Array(vp.length),new Uint16Array(vp.length),new Uint16Array(vp.length)];
for(let i=0;i<part.length;i++)for(let k=0;k<3;k++)cnt[part[i]][f[i*3+k]]++;
for(let i=0;i<vp.length;i++){let m=0;for(let k=1;k<3;k++)if(cnt[k][i]>cnt[m][i])m=k;vp[i]=m}
const split=(which)=>{const o=[];for(let i=0;i<part.length;i++)if(part[i]===which)o.push(f[i*3],f[i*3+1],f[i*3+2]);return new Uint32Array(o)};
// smooth normals on the full mesh
const N=new Float32Array(P.length);
for(let i=0;i<f.length;i+=3){const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3;const u=[P[b]-P[a],P[b+1]-P[a+1],P[b+2]-P[a+2]],v=[P[c]-P[a],P[c+1]-P[a+1],P[c+2]-P[a+2]];const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];for(const q of[a,b,c]){N[q]+=n[0];N[q+1]+=n[1];N[q+2]+=n[2]}}
for(let i=0;i<N.length;i+=3){const l=Math.hypot(N[i],N[i+1],N[i+2])||1;N[i]/=l;N[i+1]/=l;N[i+2]/=l}
const doc=new Document(); const buffer=doc.createBuffer(); doc.createExtension(EXTTextureWebP).setRequired(true);
const tex=async(file,q,name)=>doc.createTexture(name).setMimeType("image/webp").setImage(new Uint8Array(await sharp(file).resize(2048,1895,{fit:"fill"}).webp({quality:q,smartSubsample:true}).toBuffer()));
const mesh=doc.createMesh("tee");
const targets=[26000,24000,14000], names=["front","back","lining"];
for(let k=0;k<3;k++){
  let idx=split(k); const [s,err]=MeshoptSimplifier.simplify(idx,P,3,targets[k]*3,0.01,["LockBorder"]); idx=s; console.log(names[k],idx.length/3,err);
  const map=new Map(),pp=[],nn=[],uv=[],ii=[];
  for(const i of idx){let j=map.get(i);if(j===undefined){j=map.size;map.set(i,j);pp.push(P[i*3],P[i*3+1],P[i*3+2]);nn.push(N[i*3],N[i*3+1],N[i*3+2]);uv.push(pos[i*3]/W,pos[i*3+1]/H)}ii.push(j)}
  const m=doc.createMaterial(names[k]).setRoughnessFactor(.93).setMetallicFactor(0);
  if(k<2) m.setBaseColorTexture(await tex("tee2/"+names[k]+".png",86,names[k])).setNormalTexture(await tex("tee2/"+names[k]+"_n.png",72,names[k]+"_n"));
  else m.setBaseColorFactor([.0055,.0055,.0062,1]).setRoughnessFactor(1);
  const pr=doc.createPrimitive().setMaterial(m).setIndices(doc.createAccessor().setType("SCALAR").setArray(new Uint32Array(ii)).setBuffer(buffer))
   .setAttribute("POSITION",doc.createAccessor().setType("VEC3").setArray(new Float32Array(pp)).setBuffer(buffer))
   .setAttribute("NORMAL",doc.createAccessor().setType("VEC3").setArray(new Float32Array(nn)).setBuffer(buffer));
  if(k<2) pr.setAttribute("TEXCOORD_0",doc.createAccessor().setType("VEC2").setArray(new Float32Array(uv)).setBuffer(buffer));
  mesh.addPrimitive(pr);
}
const sc=doc.createScene(); sc.addChild(doc.createNode("tee").setMesh(mesh)); doc.getRoot().setDefaultScene(sc);
await doc.transform(meshopt({encoder:MeshoptEncoder,level:"medium"}));
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.encoder":MeshoptEncoder,"meshopt.decoder":MeshoptDecoder});
await io.write("tee2/tee.glb",doc); console.log("glb KB",Math.round(fs.statSync("tee2/tee.glb").size/1024));
