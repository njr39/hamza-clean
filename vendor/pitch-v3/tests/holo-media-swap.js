(async()=>{const H=window.__hzHolo,sl=ms=>new Promise(r=>setTimeout(r,ms));H.spawn('glass');await sl(2500);const o=H.list[0];
const mk=i=>{const c=document.createElement('canvas');c.width=64;c.height=36;const g=c.getContext('2d');g.fillStyle='hsl('+(i*37%360)+',60%,50%)';g.fillRect(0,0,64,36);return c.toDataURL('image/png');};
const s_pre=H.stats();await sl(500);const s0=H.stats();
for(let i=0;i<100;i++){H.swap(o,mk(i));await sl(25);}
await sl(800);const s1=H.stats();
for(let i=0;i<12;i++){H.swap(o,i%2?'vendor/env/unmade-videos/s1.mp4':'vendor/env/unmade-videos/s2.mp4');await sl(450);}
await sl(1500);const s2=H.stats();
o.dying=true;await sl(2500);const s3=H.stats();
return {before:s_pre,start:s0,after100Images:s1,after12Videos:s2,afterClose:s3};})()
