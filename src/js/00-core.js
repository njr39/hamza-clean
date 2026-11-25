  var $=function(i){return document.getElementById(i)};
  var HTTP=/^https?:$/.test(location.protocol);
  // Login token for the online door. Kept in this tab (sessionStorage) because embedded pages often cannot keep cookies.
  var TOKEN=null; try{TOKEN=sessionStorage.getItem("cerebro.t");}catch(e){}
  var EMBEDDED=(function(){try{return window.self!==window.top;}catch(e){return true;}})();
  // v1.96 embedded/Wix performance mode. IS_EMBEDDED = framed (cross-origin counts). ?full=1 keeps full quality in a frame, ?lite=1 forces the no-post-processing lite mode.
  var IS_EMBEDDED=EMBEDDED, FULLQ=/[?&]full=1/.test(location.search), PERF_EMB=IS_EMBEDDED&&!FULLQ;
  var MAX_DPR=PERF_EMB?1.25:1.5;   // v1.97 BN: hard cap 1.5 (was 1.75 with ?full=1)
  try{document.documentElement.classList.toggle("is-embedded",PERF_EMB);}catch(e){}
  // HZP: render lifecycle. paused = tab hidden or the frame scrolled out of view; idle throttling drops to ~24fps after 4s of calm; any input, SSE event or camera move wakes it.
  var HZP={inView:true,lastInput:performance.now(),lastRender:0,fbN:0,fbChk:0,trimN:0,moving:false,throttled:false,glLost:false};
  // device-aware pixel ratio: phone 1.0 (framed) / 1.5, tablet and desktop MAX_DPR, and a pixel budget so a tall phone or a 4K desktop never overruns fill-rate. Called at init and on every resize/rotation.
  function hzDpr(){var w=innerWidth||1,h=innerHeight||1,d=Math.min(window.devicePixelRatio||1,MAX_DPR);if(!FULLQ&&w<640)d=Math.min(d,PERF_EMB?1:1.5);var budget=FULLQ?4.2e6:PERF_EMB?2.0e6:3.2e6;d=Math.min(d,Math.sqrt(budget/(w*h)));return Math.max(.75,d);}
  function hzpWake(){HZP.lastInput=performance.now();}
  function hzpPaused(){if(document.hidden||!HZP.inView||HZP.glLost)return true;var f=document.getElementById("mwfs");return !!(f&&f.classList.contains("show"));}   // v1.97 BN: also paused behind the opaque full-screen media player
  ["pointerdown","pointermove","wheel","touchstart","touchmove","keydown"].forEach(function(t){addEventListener(t,hzpWake,{passive:true,capture:true});});
  try{if(window.IntersectionObserver){var hzpIO=new IntersectionObserver(function(es){var e=es[es.length-1];HZP.inView=EMBEDDED?!!(e&&e.isIntersecting):true;   /* v1.97 BN: a top-level page cannot scroll its fixed canvas away, so a stray observer result never pauses it (black-screen guard) */if(HZP.inView)hzpWake();},{threshold:0});var hzpEl=document.getElementById("gl")||document.body;hzpIO.observe(hzpEl);}}catch(e){}
  function withT(u){return TOKEN?u+(u.indexOf("?")>=0?"&":"?")+"t="+TOKEN:u;}
  var URL=(new URLSearchParams(location.search)).get("brain")||(HTTP?(location.protocol==="https:"?"wss://":"ws://")+location.host:"ws://localhost:8787");
  var REDUCED=matchMedia("(prefers-reduced-motion: reduce)").matches;
  // v1.10 LOOK: "glass" is the cinematic liquid-glass look from CRB_NJR_26 (spheres, nodes, connectors, UI). Preview until Tarek approves.
  var LOOK="glass"; // v1.18: glass is the only look
  var GLASS=LOOK==="glass",glassMats=[],cardiacMats=[],beads=[];
  // v1.10 language: English or Egyptian Arabic (Arabic UI wording is a draft for Tarek's approval). Agent names stay in Latin letters.
  var LANG=(function(){try{return localStorage.getItem("cerebro.lang")==="ar"?"ar":"en";}catch(e){return "en";}})();
  function L(en,ar){return LANG==="ar"?ar:en;}if(GLASS)document.documentElement.classList.add("look-glass");
  var ACOL={KR:0xd4af37,GD:0xe9eef5,BL:0x4c8dff,EG:0xff7a3d,MN:0x2ec4b6,DR:0x7bd88f,FK:0xffd23f,KT:0xf4a261,BN:0x8ecae6,ZB:0xc7f464,MU:0x00b4d8,RS:0xff9ecd,SM:0xffb703,DW:0x90be6d,HR:0xff6b6b,WS:0x06d6a0,AM:0xe76f51,HS:0xa7c957,BI:0xb08d57,MZ:0x6ec9ff};
  var COL={idle:0x3c4a66,working:0xffb454,done:0x4f9dff,blocked:0xff5a64,core:0x5ee1ff,wire:0x5a7fc0};
  var statusEl=$("status"), holdBox=$("hold"), holdTxt=$("holdtxt"), actions=$("actions"), noteEl=$("note"),
      acard=$("acard"), log=$("log"), who=$("who"), c1=$("c1"), c2=$("c2"), ws, heldChain=null, soundOn=(function(){try{return localStorage.getItem("cerebro.sound")!=="off";}catch(e){return true;}})();
  var agents=[], nodes={};
  function say(t){var d=document.createElement("div");d.textContent=t;log.prepend(d);while(log.children.length>60)log.lastChild.remove();try{hqActivityTick();}catch(e){}}
  var PHONE=window.matchMedia("(max-width:640px)").matches;if(PHONE){$("tog").textContent="Menu";}
  $("tog").onclick=function(){if(!$("more").classList.contains("open")){try{Object.keys(HQ.st).forEach(function(k){if(HQ.st[k].open)hqClose(k);});var lq=$("hqlaunch");if(lq)lq.classList.remove("open");}catch(e){}}$("more").classList.toggle("open");document.body.classList.toggle("showlog",$("more").classList.contains("open"));$("top").classList.toggle("menu",$("more").classList.contains("open"));if(PHONE){var o=$("top").classList.toggle("expanded");$("tog").textContent=o?L("Close","اقفل"):L("Menu","القايمة");}};

