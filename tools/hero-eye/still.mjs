// Draws the still pictures of the eye with heroEye.ts itself, so they match the first moving frame.
// Needs puppeteer-core and Edge: node tools/hero-eye/still.mjs 1 <output prefix> 1000
// then save the two PNGs as public/hero/eye-dark.webp and eye-light.webp (quality 84).
import p from "puppeteer-core"; import fs from "fs"; import http from "http"; import {createRequire} from "module";
const R=process.cwd().replaceAll("\\","/")+"/"; const es=createRequire(R+"package.json")("typescript");
const tr=f=>es.transpileModule(fs.readFileSync(R+f,'utf8'),{compilerOptions:{target:'ES2022',module:'ESNext'}}).outputText; const js=tr('src/lib/webgl.ts')+tr('src/components/experience/heroEye.ts').replace(/^import .*webgl.*$/m,'');
const srv=http.createServer((q,a)=>{if(q.url=="/e.js"){a.setHeader("content-type","text/javascript");a.end(js)}else if(q.url=="/hero/eye.bin")a.end(fs.readFileSync(R+"public/hero/eye.bin"));else{a.setHeader("content-type","text/html");a.end("<body>")}}).listen(4977);
const [,,times,out,size=1200]=process.argv; const exe=["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe","C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(f=>fs.existsSync(f));
const b=await p.launch({executablePath:exe,headless:true,args:["--use-angle=d3d11","--enable-gpu","--ignore-gpu-blocklist"]}); const pg=await b.newPage(); pg.on("console",m=>console.log(m.text())); await pg.setViewport({width:1300,height:1300}); await pg.goto("http://localhost:4977/");
for(const theme of ["dark","light"])for(const t of times.split(",")){const d=await pg.evaluate(async(theme,t,size)=>{const {startHeroEye}=await import("/e.js");const c=document.createElement("canvas");c.style.cssText=`position:absolute;left:0;top:0;width:${size}px;height:${size}px`;document.body.append(c);let u;const e=await startHeroEye(c,c,{theme,still:t,signal:new AbortController().signal,onFirstFrame:()=>{u=c.toDataURL()},onGiveUp(){}});e?.destroy();c.remove();return u},theme,+t,+size); if(!d){console.log("no frame");continue} fs.writeFileSync(`${out}-${theme}-${t}.png`,Buffer.from(d.split(",")[1],"base64"))}
await b.close(); srv.close();
