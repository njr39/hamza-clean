(async()=>{
 const c=window.__ironoj,cinema=window.__hzCinema,wait=ms=>new Promise(r=>setTimeout(r,ms));
 const hand=(x,side)=>{
  const points=[[0,.15],[-.04,.08],[-.07,.03],[-.1,-.01],[-.12,-.05],[-.06,0],[-.07,-.04],[-.07,-.08],[-.07,-.12],[0,-.01],[0,-.06],[0,-.1],[0,-.14],[.05,0],[.05,-.05],[.05,-.09],[.05,-.12],[.1,.02],[.1,-.02],[.1,-.06],[.1,-.09]];
  return {landmarks:points.map(p=>({x:x+p[0],y:.5+p[1],z:0})),handed:side,score:.95,g:{name:"open",size:.15}};
 };
 if(!c||!cinema||cinema.maskReady)throw Error("Expected an unavailable cinema mask");
 document.getElementById("bMode").click();
 c.feed([hand(.3,"Left"),hand(.7,"Right")]);
 await wait(500);
 const legacy=[c.TAT.dbg(0).vis,c.TAT.dbg(1).vis];
 document.getElementById("bMode").click();
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 const afterSwitch=[c.TAT.dbg(0).vis,c.TAT.dbg(1).vis];
 const before=cinema.tatOptIn;
 document.getElementById("bGlove").click();
 const message=document.getElementById("toast").textContent;
 const ok=legacy.every(v=>v>.1)&&afterSwitch.every(v=>v===0)&&cinema.tatOptIn===before&&message==="Tattoos unavailable: hand mask not established.";
 c.feed([]);
 return {ok,legacy,afterSwitch,message,maskReady:cinema.maskReady,note:"Synthetic transition check only; no hand mask or face-exclusion validation."};
})().catch(error=>({ok:false,error:String(error&&error.stack||error)}));
