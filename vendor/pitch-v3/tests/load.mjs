import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire('/private/tmp/pwtest/');
const { chromium } = require('playwright');
const ROOT='/Users/apple/Downloads/ELCEREBRO';
const mime={'.mjs':'text/javascript','.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.task':'application/octet-stream','.glb':'model/gltf-binary'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end('nf');}r.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);}).listen(0);
const port=srv.address().port; const file=process.argv[2]||'vendor/pitch-studio-v3.html';
const errs=[]; let b;
try{
 b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:+(process.env.VW||1280),height:+(process.env.VH||720)}});
 p.on('console',m=>{if(m.type()==='error'||/shader|THREE\.WebGL/i.test(m.text()))errs.push('console: '+m.text().slice(0,200))});
 p.on('pageerror',e=>errs.push('pageerror: '+String(e).slice(0,200)));
 p.on('requestfailed',q=>errs.push('reqfail: '+q.url().slice(0,100)));
 if(!process.env.NOTEST)await p.addInitScript(()=>{window.__IRONOJ_TEST=true;});
 const reqs=[];p.on('request',q=>{if(/mediapipe|models\/|jsdelivr|googleapis/.test(q.url()))reqs.push(q.method()+' '+q.url().replace(/^http:\/\/localhost:\d+/,''))});
 await p.goto(`http://localhost:${port}/${file}`,{waitUntil:'load',timeout:60000});
 await p.waitForTimeout(2500);
 await p.click('#live');
 await p.waitForTimeout(process.env.NOTEST?15000:5000);
 if(process.env.NOTEST)console.log('REQS\n'+reqs.join('\n')+'\nERR:'+await p.evaluate(()=>document.getElementById('err')&&document.getElementById('err').textContent));
 const mode=await p.evaluate(()=>document.body.classList.contains('core'));console.log('coreMode',mode);
 if(process.env.PROBE){const code=fs.readFileSync(process.env.PROBE,'utf8');console.log('PROBE',JSON.stringify(await p.evaluate(code)));}
 await p.screenshot({path:process.env.SHOT||'/private/tmp/claude-501/-Users-apple-Downloads-ELCEREBRO/a983213d-cd54-4a16-aa75-552aea9a136e/scratchpad/last.png'});
 const info=await p.evaluate(()=>({hasCore:!!window.__ironoj,hasSpatial:!!window.__spatial,canvas:!!document.getElementById('c')}));
 console.log(JSON.stringify(info));
}catch(e){errs.push('HARNESS: '+e.message.slice(0,200))}finally{if(b)await b.close();srv.close();}
console.log(errs.length?errs.join('\n'):'NO ERRORS');
