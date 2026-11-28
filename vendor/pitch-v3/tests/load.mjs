import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url));
/* portable: ROOT defaults to the repo root two folders above vendor/pitch-v3/tests; PW_DIR is the folder whose node_modules holds playwright (default: the current folder) */
const ROOT0=process.env.ROOT||path.resolve(HERE,'../../..');
let chromium;   /* playwright is a project devDependency; PW_DIR is only an override */
for(const base of [process.env.PW_DIR,ROOT0,process.cwd()].filter(Boolean)){try{({chromium}=createRequire(base+'/')('playwright'));break;}catch(e){}}
if(!chromium){console.log('FAIL: playwright not installed (run npm ci)');process.exit(2);}
const ROOT=process.env.ROOT||path.resolve(HERE,'../../..');
const mime={'.mjs':'text/javascript','.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.task':'application/octet-stream','.glb':'model/gltf-binary'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end('nf');}r.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);}).listen(0);
const port=srv.address().port; const file=process.argv[2]||'vendor/pitch-studio-v3.html';
const errs=[]; let b; const warns=[]; let probeResult=null; const t0=Date.now(); const failed=[];   /* failed[] holds every reason the run is not a pass; the process exits 1 when it is not empty */
try{
 b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:+(process.env.VW||1280),height:+(process.env.VH||720)}});
 p.on('console',m=>{const t=m.text();if(/Context (Lost|Restored)/.test(t)){warns.push(t.slice(0,120));return;}   /* SwiftShader loses its context under the real hand model: recorded as a warning in the JSON, never silently dropped */
  if(/^INFO: /.test(t)){return;}   /* MediaPipe writes its INFO lines (for example the XNNPACK delegate) to console.error */
  if(/^Failed to load resource/.test(t)){return;}   /* optional local media is reported on the response hook and is not a spatial gate failure */
  if(m.type()==='error'||/shader|THREE\.WebGL/i.test(t))errs.push('console: '+t.slice(0,200))});
 p.on('pageerror',e=>errs.push('pageerror: '+String(e).slice(0,200)));
 p.on('requestfailed',q=>errs.push('reqfail: '+q.url().slice(0,100)));
 p.on('response',r=>{const u=r.url();const optionalMedia=/\/vendor\/env\/(?:unmade-videos\/[^?]+|media\/eg-hologram\.mp4)(?:\?|$)/.test(u);if(r.status()>=400&&!/favicon/.test(u)&&!optionalMedia)errs.push('http '+r.status()+': '+u.slice(0,100));});
 if(!process.env.NOTEST)await p.addInitScript(()=>{window.__IRONOJ_TEST=true;});
 await p.addInitScript(([w,m])=>{window.__BENCH_WARMUP=w;window.__BENCH_MS=m;},[+(process.env.BENCH_WARMUP_MS||10000),+(process.env.BENCH_MS||60000)]);
 const reqs=[];p.on('request',q=>{if(/mediapipe|models\/|jsdelivr|googleapis/.test(q.url()))reqs.push(q.method()+' '+q.url().replace(/^http:\/\/localhost:\d+/,''))});
 await p.goto(`http://localhost:${port}/${file}`,{waitUntil:'load',timeout:60000});
 await p.waitForTimeout(2500);
 await p.click('#live');
 await p.waitForTimeout(process.env.NOTEST?15000:5000);
 if(process.env.NOTEST)console.log('REQS\n'+reqs.join('\n')+'\nERR:'+await p.evaluate(()=>document.getElementById('err')&&document.getElementById('err').textContent));
 const mode=await p.evaluate(()=>document.body.classList.contains('core'));console.log('coreMode',mode);if(!mode)failed.push('core did not launch');
 if(process.env.PROBE){const code=fs.readFileSync(process.env.PROBE,'utf8');probeResult=await p.evaluate(code);console.log('PROBE',JSON.stringify(probeResult));}
 await p.screenshot({path:process.env.SHOT||path.join(HERE,'last.png')});
 const info=await p.evaluate(()=>({hasCore:!!window.__ironoj,hasSpatial:!!window.__spatial,canvas:!!document.getElementById('c')}));
 console.log(JSON.stringify(info));
}catch(e){errs.push('HARNESS: '+e.message.slice(0,200));failed.push('harness exception')}finally{if(b)await b.close();srv.close();}
if(errs.length)failed.push(errs.length+' browser/network error(s)');
if(process.env.PROBE){
 if(probeResult==null)failed.push('probe returned nothing');
 else if(probeResult.error||probeResult.ok===false)failed.push('probe failed: '+(probeResult.error||'ok:false'));
 else if(probeResult.ok!==true&&process.env.REQUIRE_OK)failed.push('probe did not return ok:true');
 else if(probeResult.skipped)failed.push('probe skipped: '+probeResult.skipped);   /* a skipped probe is never a pass */
}
const verdict=failed.length?'FAIL':'PASS';
console.log(errs.length?errs.join('\n'):'NO ERRORS');
console.log(verdict+(failed.length?': '+failed.join('; '):''));
if(process.env.JSON_OUT){fs.mkdirSync(path.dirname(process.env.JSON_OUT),{recursive:true});fs.writeFileSync(process.env.JSON_OUT,JSON.stringify({verdict,failed,errors:errs,warnings:warns,kind:process.env.KIND||'synthetic',file,viewport:[+(process.env.VW||1280),+(process.env.VH||720)],real_camera:false,swiftshader:true,ms:Date.now()-t0,probe:probeResult},null,1));}
process.exit(failed.length?1:0);
