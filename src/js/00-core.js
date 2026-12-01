  var $=function(i){return document.getElementById(i)};
  var HTTP=/^https?:$/.test(location.protocol);
  // Login token for the online door. Kept in this tab (sessionStorage) because embedded pages often cannot keep cookies.
  var TOKEN=null; try{TOKEN=sessionStorage.getItem("cerebro.t");}catch(e){} try{if(!TOKEN)TOKEN=localStorage.getItem("cerebro.t");}catch(e){}   // 28 Nov 2026 (39): cerebro-26 is the owner stage; the sign-in made inside the Wix frame is remembered on that device
  var EMBEDDED=(function(){try{return window.self!==window.top;}catch(e){return true;}})();
  function withT(u){return TOKEN?u+(u.indexOf("?")>=0?"&":"?")+"t="+TOKEN:u;}
  var URL=(new URLSearchParams(location.search)).get("brain")||(HTTP?(location.protocol==="https:"?"wss://":"ws://")+location.host:"ws://localhost:8787");
  var REDUCED=matchMedia("(prefers-reduced-motion: reduce)").matches;
  /* ================= READING TIME (26 Nov 2026, Tarek's order) =================
     Text that changes by itself (the introduction verses, the stage captions) stays on screen long enough to be read before the next one replaces it.
     hold = max(min, base + perWord * words), in seconds. Tune the four numbers here and nowhere else.
       min        shortest time any text stays up
       base       a fixed part, for finding the text
       perWordEn  per English word
       perWordAr  per Arabic word (a little longer) */
  var HZ_READING={min:2.0,base:1.0,perWordEn:.30,perWordAr:.35};
  function hzReadSecs(text){var t=String(text||"").trim();if(!t)return 0;var n=t.split(/\s+/).filter(Boolean).length,
      ar=(t.match(/[\u0600-\u06ff]/g)||[]).length>(t.match(/[A-Za-z]/g)||[]).length;
    return Math.max(HZ_READING.min,HZ_READING.base+n*(ar?HZ_READING.perWordAr:HZ_READING.perWordEn));}
  // v1.10 LOOK: "glass" is the cinematic liquid-glass look from CRB_NJR_26 (spheres, nodes, connectors, UI). Preview until Tarek approves.
  var LOOK="glass"; // v1.18: glass is the only look
  var GLASS=LOOK==="glass",glassMats=[],cardiacMats=[],beads=[];
  // v1.10 language: English or Egyptian Arabic (Arabic UI wording is a draft for Tarek's approval). Agent names stay in Latin letters.
  var LANG=(function(){try{return localStorage.getItem("cerebro.lang")==="ar"?"ar":"en";}catch(e){return "en";}})();
  function L(en,ar){return LANG==="ar"?ar:en;}if(GLASS)document.documentElement.classList.add("look-glass");
  var ACOL={KR:0xd4af37,GD:0xe9eef5,BL:0x4c8dff,EG:0xff7a3d,MN:0x2ec4b6,DR:0x7bd88f,FK:0xffd23f,KT:0xf4a261,BN:0x8ecae6,ZB:0xc7f464,MU:0x00b4d8,RS:0xff9ecd,SM:0xffb703,DW:0x90be6d,HR:0xff6b6b,WS:0x06d6a0,AM:0xe76f51,HS:0xa7c957,BI:0xb08d57,MZ:0x6ec9ff,PP:0xa3fffc};
  var COL={idle:0x3c4a66,working:0xffb454,done:0x4f9dff,blocked:0xff5a64,core:0x5ee1ff,wire:0x5a7fc0};
  var statusEl=$("status"), holdBox=$("hold"), holdTxt=$("holdtxt"), actions=$("actions"), noteEl=$("note"),
      acard=$("acard"), log=$("log"), who=$("who"), c1=$("c1"), c2=$("c2"), ws, heldChain=null, soundOn=(function(){try{return localStorage.getItem("cerebro.sound")!=="off";}catch(e){return true;}})();
  var agents=[], nodes={};
  function say(t){var d=document.createElement("div");d.textContent=t;log.prepend(d);while(log.children.length>60)log.lastChild.remove();try{hqActivityTick();}catch(e){}}
  var PHONE=window.matchMedia("(max-width:640px)").matches;if(PHONE){$("tog").textContent="Menu";}
  $("tog").onclick=function(){if(!$("more").classList.contains("open")){try{Object.keys(HQ.st).forEach(function(k){if(HQ.st[k].open)hqClose(k);});var lq=$("hqlaunch");if(lq)lq.classList.remove("open");}catch(e){}}$("more").classList.toggle("open");document.body.classList.toggle("showlog",$("more").classList.contains("open"));$("top").classList.toggle("menu",$("more").classList.contains("open"));if(PHONE){var o=$("top").classList.toggle("expanded");$("tog").textContent=o?L("Close","اقفل"):L("Menu","القايمة");}};

