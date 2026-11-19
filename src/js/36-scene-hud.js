  /* ================= v1.47 SCENE SWITCHER, HUD (Banna + Wasla, 19 Nov 2026) =================
     Four buttons (Orbital, Grid, Constellation, Studio) that call window.HamzaScene.set(id). The choice persists in localStorage "hamza.scene" (35-scene-controller.js).
     Real DOM buttons, so the hand pinch-click in 17-hands.js and keyboard both press them; voice and typed commands reach the same call through HamzaScene.parse.
     Presses never bubble to the 3D canvas. Hit targets are 48px. Nothing here approves, sends or publishes. */
  var BNSH={el:null,names:{orbital:["Orbital","مداري"],grid:["Grid","شبكة"],constellation:["Constellation","كوكبة"],studio:["Studio","ستوديو"]}};
  function bnShSync(){if(!BNSH.el||!window.HamzaScene)return;var cur=HamzaScene.get();[].forEach.call(BNSH.el.querySelectorAll("button"),function(b){var on=b.dataset.sc===cur;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on?"true":"false");});}
  function bnShMount(){
    if(true)return;   // Wasla (19 Nov 2026): the one HUD switcher is #wsS (36-ws-scene-switcher.js, icon buttons, tooltips, voice and tool-call reach). This text twin is retired so the HUD never shows two.
    if(BNSH.el||document.getElementById("bnsc")||!document.body||!window.HamzaScene)return;
    var d=document.createElement("div");d.id="bnsc";d.setAttribute("role","group");d.setAttribute("aria-label",L("Scene","المشهد"));
    HamzaScene.list().forEach(function(id){var b=document.createElement("button"),nm=BNSH.names[id]||[id,id];b.type="button";b.dataset.sc=id;b.textContent=L(nm[0],nm[1]);b.setAttribute("aria-pressed","false");
      b.addEventListener("click",function(ev){ev.stopPropagation();HamzaScene.set(id);bnShSync();try{toast(L("Scene: ","المشهد: ")+L(nm[0],nm[1]));}catch(_){}});d.append(b);});
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){d.addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});
    document.body.append(d);BNSH.el=d;bnShSync();}
  window.addEventListener("hamza-scene",function(){bnShSync();});   // voice, typed and agent-tool switches keep the highlighted button true
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bnShMount);else setTimeout(bnShMount,0);
  setTimeout(bnShMount,1500);   // retry once in case the controller loaded after the first call
