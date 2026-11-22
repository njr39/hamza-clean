  /* ================= v1.52 CHAT ALWAYS AT THE NEWEST MESSAGE (Wasla, 21 Nov 2026) =================
     Hamza chat (#hztx), workspace / Direct DM chat (#wsChat .wscb) and any [role=log] panel open pinned to the newest message and re-pin on new messages,
     on open, on tab switch and after images or links render, unless Tarek has deliberately scrolled up (more than 80px from the bottom).
     Read-only over content: only scrollTop is touched. No approval, camera or 3D code is involved. */
  var WSCB={els:[],up:new WeakMap(),seen:new WeakSet()};
  function wscbPin(el,force){if(!el)return;if(!force&&WSCB.up.get(el))return;el.scrollTop=el.scrollHeight;}
  function wscbLater(el,force){wscbPin(el,force);requestAnimationFrame(function(){wscbPin(el,force);});setTimeout(function(){wscbPin(el,force);},250);setTimeout(function(){wscbPin(el,force);},900);}
  function wscbWatch(el){if(!el||WSCB.seen.has(el))return;WSCB.seen.add(el);WSCB.up.set(el,false);
    el.addEventListener("scroll",function(){WSCB.up.set(el,el.scrollHeight-el.scrollTop-el.clientHeight>80);},{passive:true});
    new MutationObserver(function(){wscbLater(el,false);}).observe(el,{childList:true,subtree:true,characterData:true});
    el.addEventListener("load",function(){wscbPin(el,false);},true);
    wscbLater(el,true);}
  function wscbScan(){[].slice.call(document.querySelectorAll("#hztx,#wsChat .wscb,[role=log]")).forEach(wscbWatch);}
  function wscbOpen(){WSCB.up=new WeakMap();[].slice.call(document.querySelectorAll("#hztx,#wsChat .wscb,[role=log]")).forEach(function(e){WSCB.up.set(e,false);wscbWatch(e);wscbLater(e,true);});}
  function wscbInit(){wscbScan();
    new MutationObserver(function(ms){var open=false;ms.forEach(function(m){if(m.type==="attributes"){var t=m.target;if(t.nodeType===1&&t.classList&&(t.classList.contains("show")||t.classList.contains("open")||t.id==="hamza"||t.id==="hzw")&&t.querySelector&&t.querySelector("#hztx,.wscb,[role=log]"))open=true;if(t.id==="wsChat")open=true;}else wscbScan();});if(open)wscbOpen();})
      .observe(document.body,{attributes:true,attributeFilter:["class","style","hidden"],childList:true,subtree:true});
    document.addEventListener("click",function(){setTimeout(wscbOpen,60);},true);}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",wscbInit);else wscbInit();
