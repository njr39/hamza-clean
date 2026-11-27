/* npm run test:spatial | bench:spatial | bench:spatial:stress | test:spatial:infer-fault
   Every mode exits nonzero on failure and writes machine-readable JSON to vendor/pitch-v3/tests/results/. All modes here use Playwright Chromium with a FAKE camera and SwiftShader: they are KIND=synthetic. They are never hardware or physical-camera results. */
import { spawnSync } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url)); const mode=process.argv[2]||'smoke';
const M={ smoke:{probe:'bench-spatial.js',warm:2000,ms:5000,vw:480,vh:270},
 bench:{probe:'bench-spatial.js',warm:+(process.env.BENCH_WARMUP_MS||10000),ms:+(process.env.BENCH_MS||60000),vw:+(process.env.VW||1280),vh:+(process.env.VH||720)},
 stress:{probe:'bench-spatial.js',warm:10000,ms:120000,vw:+(process.env.VW||1280),vh:+(process.env.VH||720)},
 'infer-fault':{probe:'infer-fault.js',warm:0,ms:0,vw:480,vh:270,notest:true} }[mode];
if(!M){console.log('FAIL: unknown mode '+mode);process.exit(2);}
const r=spawnSync(process.execPath,[path.join(HERE,'load.mjs')],{stdio:'inherit',env:{...process.env,PROBE:path.join(HERE,M.probe),REQUIRE_OK:'1',KIND:'synthetic',VW:M.vw,VH:M.vh,BENCH_WARMUP_MS:M.warm,BENCH_MS:M.ms,...((M.notest||process.env.MODEL)?{NOTEST:'1'}:{}),JSON_OUT:path.join(HERE,'results',`${mode}-${new Date().toISOString().replace(/[:.]/g,'-')}.json`)}});
process.exit(r.status==null?1:r.status);
