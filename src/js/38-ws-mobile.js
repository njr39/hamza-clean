  /* ================= v1.50 WS MOBILE RAIL + BOTTOM SHEETS (Wasla, 19 Nov 2026, Tarek's zero-stop prompt) =================
     At 768px and below the HUD is two single rows (top rail, bottom command bar) and ONE bottom sheet that is closed by default.
     The sheet has four mutually exclusive panels: Scenes (the 4-icon #wsS, never beside a text twin), Worlds (UNMADE, El Batron and the rest),
     Gestures (#glegend) and Media Panels (#mpl chips). Max height 45dvh, scrolls, closes on a tap outside, a swipe down, Esc or the Menu button.
     Real DOM buttons throughout, so the hand pinch-click and voice-driven clicks reach them. Worlds are proxy buttons that click the real pills,
     so 32-ws-hud.js keeps ownership of #wsenv and #wscore. Banna's bnHap (37-bn-haptics.js) gives the tap, scene-switch and dismiss feedback.
     Reach by API: WsMobile.open("scenes"|"worlds"|"gestures"|"media"), WsMobile.close(). Nothing here approves, sends or publishes.
     Browser-smoke-tested; physical-device validation is still required. */
  var WSM={mq:null,sheet:null,menu:null,tab:"",open:false,panels:{},tabs:{},home:{},t0:0,y0:0,lastSig:"",guideDismissed:false,
    list:[["scenes","Scenes","المشاهد"],["worlds","Worlds","العوالم"],["gestures","Gestures","الإيماءات"],["media","Media Panels","الميديا"]]};
  function wsmIsMobile(){return WSM.mq?WSM.mq.matches:innerWidth<=768;}
  function wsmGuideSync(){if(!wsmIsMobile()||WSM.guideDismissed)return;var seen=false;try{seen=localStorage.getItem("cerebro.mobile.guide.v1")==="1";}catch(e){}
    if(!seen)document.body.classList.add("wsguide");}
  function wsmGuideDismiss(){if(!document.body.classList.contains("wsguide"))return;WSM.guideDismissed=true;document.body.classList.remove("wsguide");try{localStorage.setItem("cerebro.mobile.guide.v1","1");}catch(e){}}
  function wsmEl(t,c,tx){var e=document.createElement(t);if(c)e.className=c;if(tx!=null)e.textContent=tx;return e;}
  function wsmHap(k){try{if(typeof bnHap!=="undefined"&&bnHap&&bnHap[k])bnHap[k]();}catch(e){}}
  function wsmToast(text){
    if(!wsmIsMobile())return;
    var e=$("wsmToast");if(!e){e=document.createElement("div");e.id="wsmToast";e.setAttribute("role","status");e.setAttribute("aria-live","polite");document.body.append(e);}
    e.textContent=String(text||"");e.classList.add("on");clearTimeout(e._t);e._t=setTimeout(function(){e.classList.remove("on");},2500);
  }
  function wsmClearSurface(kind){
    if(!wsmIsMobile())return;
    try{if(kind!=="menu"&&WSM.open)wsmClose();}catch(e){}
    try{var eh=$("envph");if(eh&&kind!=="environment")eh.classList.remove("show");}catch(e){}
    try{var ehud=$("envhud");if(ehud&&kind!=="environment")ehud.classList.remove("show");}catch(e){}
    try{if(kind!=="handoff"&&$("wsB")){$("wsB").classList.remove("new");$("wsB").classList.add("min");var bc=$("wsB").querySelector(".wsbc");if(bc)bc.remove();}}catch(e){}
    try{if(kind!=="media"){MPDEF.forEach(function(d){if(MP[d.id]&&MP[d.id].open)mpOpen(d.id,false);});}}catch(e){}
    try{if(kind!=="studio"&&$("envhud")){$("envhud").classList.remove("show");}}catch(e){}
  }
  window.WsmToast=wsmToast;
  function wsmBuild(){
    if(WSM.sheet||!document.body)return;
    var s=wsmEl("div");s.id="wsmSheet";s.setAttribute("role","dialog");s.setAttribute("aria-label",L("Menu","القائمة"));
    var h=wsmEl("div","wsmh");h.append(wsmEl("i","wsmg"));s.append(h);
    var tb=wsmEl("div","wsmt");tb.setAttribute("role","tablist");
    WSM.list.forEach(function(x){var b=wsmEl("button","",L(x[1],x[2]));b.type="button";b.setAttribute("role","tab");b.setAttribute("data-t",x[0]);b.setAttribute("aria-selected","false");
      b.onclick=function(ev){ev.stopPropagation();wsmOpen(x[0]);wsmHap("tap");};tb.append(b);WSM.tabs[x[0]]=b;});
    s.append(tb);
    var body=wsmEl("div","wsmb");s.append(body);
    WSM.list.forEach(function(x){var p=wsmEl("div","wsmp");p.setAttribute("data-p",x[0]);p.setAttribute("role","tabpanel");body.append(p);WSM.panels[x[0]]=p;});
    // language and full screen: proxies for the real controls (they stay in Zone A on desktop)
    var ft=wsmEl("div","wsmf");
    [["en","EN"],["ar","ع"]].forEach(function(l){var b=wsmEl("button","",l[1]);b.type="button";b.setAttribute("data-l",l[0]);b.onclick=function(ev){ev.stopPropagation();var r=document.querySelector('#langb button[data-l="'+l[0]+'"]');if(r)r.click();};ft.append(b);});
    var fb=wsmEl("button","",L("Full screen","ملء الشاشة"));fb.type="button";fb.setAttribute("data-f","1");fb.onclick=function(ev){ev.stopPropagation();var r=$("wsxfull");if(r)r.click();};ft.append(fb);
    s.append(ft);
    ["pointerdown","mousedown","touchstart","wheel"].forEach(function(e){s.addEventListener(e,function(ev){ev.stopPropagation();},{passive:true});});
    // swipe down to close (only from the top of the scroll)
    s.addEventListener("touchstart",function(e){WSM.y0=e.touches[0].clientY;WSM.t0=body.scrollTop;},{passive:true});
    s.addEventListener("touchmove",function(e){if(!WSM.open)return;var dy=e.touches[0].clientY-WSM.y0;if(dy>64&&body.scrollTop<=0&&WSM.t0<=0){wsmClose();wsmHap("error");}},{passive:true});
    document.body.append(s);WSM.sheet=s;
    var m=$("wsmMenu");
    if(!m){m=wsmEl("button");m.id="wsmMenu";m.type="button";m.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14"/></svg>';document.body.append(m);}
    m.setAttribute("aria-haspopup","dialog");m.setAttribute("aria-expanded","false");m.setAttribute("aria-controls","wsmSheet");m.setAttribute("aria-label",L("Menu","القائمة"));
    m.onclick=function(ev){ev.stopPropagation();try{userInput();}catch(e){}
      if(wsmIsMobile()){wsmHap("tap");if(WSM.open)wsmClose();else wsmOpen(WSM.tab||"scenes");}
      else if(typeof wsK==="function")wsK();};
    ["pointerdown","mousedown","touchstart"].forEach(function(e){m.addEventListener(e,function(ev){ev.stopPropagation();},{passive:true});});
    WSM.menu=m;
    document.addEventListener("pointerdown",function(e){if(!WSM.open)return;var t=e.target;if(t.closest&&(t.closest("#wsmSheet")||t.closest("#wsmMenu")))return;wsmClose();},true);
    document.addEventListener("keydown",function(e){if(e.key==="Escape"&&WSM.open)wsmClose();});
    // a scene press is a scene switch: Banna's pattern
    document.addEventListener("click",function(e){if(e.target.closest&&e.target.closest("#wsS .wssb"))wsmHap("scene");},true);
    // HUD glass shimmer on touch (pointer) for every HUD control; hand hover has its own CSS (.hz-gesture-hover)
    document.addEventListener("pointerdown",function(e){var c=e.target.closest&&e.target.closest("#wsA button,#wsA .wsp,#wsD button,#wsS .wssb,#wsmSheet button,#wsmMenu,#wsB .wsbp,#mpl button,[role=tab]");
      if(!c)return;c.classList.remove("wsm-sh");void c.offsetWidth;c.classList.add("wsm-sh");setTimeout(function(){c.classList.remove("wsm-sh");},340);},true);
    document.addEventListener("pointerdown",function(e){if(e.target.closest&&e.target.closest("#wsA button,#wsA .wsp,#wsD button,#wsmMenu"))wsmGuideDismiss();},true);
  }
  function wsmWorlds(){var p=WSM.panels.worlds;if(!p)return;var src=[];var core=$("wscore");if(core)src.push(core);var box=$("wsenv");if(box)Array.prototype.forEach.call(box.querySelectorAll("button"),function(b){src.push(b);});
    var sig=LANG+"|"+src.map(function(b){return (b.getAttribute("data-id")||"")+(b.classList.contains("on")?"*":"");}).join(",");if(sig===WSM.lastSig)return;WSM.lastSig=sig;
    p.innerHTML="";var row=wsmEl("div","wsmw");
    src.forEach(function(b){var x=wsmEl("button","wsp"+(b.classList.contains("on")?" on":""));x.type="button";x.textContent=(b.textContent||"").replace(/\s+/g," ").trim();x.setAttribute("aria-pressed",b.classList.contains("on")?"true":"false");
      x.onclick=function(ev){ev.stopPropagation();wsmHap("scene");b.click();wsmClose();};row.append(x);});
    if(!src.length)row.append(wsmEl("span","wsme",L("No worlds are loaded yet.","مفيش عوالم متحمّلة لسه.")));
    p.append(row);}
  function wsmAdopt(){
    if(!WSM.sheet)return;
    [["scenes","wsS"],["gestures","glegend"],["media","mpl"]].forEach(function(a){var e=$(a[1]);if(e&&e.parentNode!==WSM.panels[a[0]]){if(!WSM.home[a[1]])WSM.home[a[1]]=e.parentNode;WSM.panels[a[0]].append(e);}});
    wsmWorlds();}
  function wsmBidi(){
    if(!wsmIsMobile())return;
    document.querySelectorAll(".tx,.bd,.md,.wsk span,.wsme span,.envrows p,.envhud .st,#envph p,#envph b,#wsB .wsbc>.sc").forEach(function(el){
      if(!el.getAttribute("dir"))el.setAttribute("dir","auto");
      el.style.unicodeBidi="plaintext";
    });
  }
  function wsmRestore(){
    ["wsS","glegend","mpl"].forEach(function(id){var e=$(id),h=WSM.home[id]||document.body;if(e&&e.parentNode&&e.parentNode.classList&&e.parentNode.classList.contains("wsmp"))h.append(e);});}
  function wsmOpen(t){
    if(!wsmIsMobile())return;wsmBuild();wsmAdopt();
    if(!WSM.panels[t])t="scenes";
    wsmClearSurface("menu");
    try{if(typeof WSH!=="undefined"&&WSH.kopen)wsK(false);}catch(e){}   // one sheet at a time: the Workspace closes first
    WSM.tab=t;WSM.open=true;
    Object.keys(WSM.panels).forEach(function(k){var on=k===t;WSM.panels[k].classList.toggle("on",on);WSM.tabs[k].classList.toggle("on",on);WSM.tabs[k].setAttribute("aria-selected",on?"true":"false");});
    WSM.sheet.classList.add("on");document.body.classList.add("wsmopen");WSM.menu.setAttribute("aria-expanded","true");
    try{if(window.CerebroSpaceAudio)window.CerebroSpaceAudio.playDrawer();}catch(e){}
    var b=WSM.sheet.querySelector(".wsmb");if(b)b.scrollTop=0;}
  function wsmClose(){if(!WSM.sheet||!WSM.open)return;WSM.open=false;WSM.sheet.classList.remove("on");document.body.classList.remove("wsmopen");if(WSM.menu)WSM.menu.setAttribute("aria-expanded","false");try{if(window.CerebroSpaceAudio)window.CerebroSpaceAudio.playDrawer();}catch(e){}}
  function wsmText(){if(!WSM.sheet)return;WSM.list.forEach(function(x){WSM.tabs[x[0]].textContent=L(x[1],x[2]);});WSM.menu.setAttribute("aria-label",L("Menu","القائمة"));WSM.sheet.setAttribute("aria-label",L("Menu","القائمة"));
    var f=WSM.sheet.querySelector('[data-f]');if(f)f.textContent=L("Full screen","ملء الشاشة");}
  function wsmSync(){try{
    wsmBidi();
    var was=document.body.classList.contains("wsm");
    if(wsmIsMobile()){wsmBuild();wsmAdopt();wsmText();if(WSM.menu)WSM.menu.setAttribute("aria-controls","wsmSheet");document.body.classList.add("wsm");wsmGuideSync();   // body.wsm gates every mobile rule in zz-zz-system.css: no sheet built, no rules
      if(WSM.open&&document.body.classList.contains("wsk"))wsmClose();}   // the Workspace opened: the sheet steps aside
    else{if(WSM.open)wsmClose();wsmRestore();if(WSM.menu){WSM.menu.setAttribute("aria-controls","wsKt");WSM.menu.setAttribute("aria-expanded",typeof WSH!=="undefined"&&WSH.kopen?"true":"false");}document.body.classList.remove("wsm","wsguide");}
    if(was!==document.body.classList.contains("wsm")){try{MPDEF.forEach(function(d){var p=MP[d.id];if(p&&p.open)mpFit(p);});}catch(e){}}   // panels re-clamp when the layout flips
  }catch(e){}}
  window.WsMobile={open:function(t){wsmOpen(String(t||"scenes").toLowerCase());return WSM.open;},close:function(){wsmClose();return true;},isOpen:function(){return WSM.open;}};
  (function(){function go(){try{WSM.mq=window.matchMedia("(max-width:768px)");}catch(e){}
      if(WSM.mq&&WSM.mq.addEventListener)WSM.mq.addEventListener("change",wsmSync);else addEventListener("resize",wsmSync);
      wsmSync();setInterval(wsmSync,1000);}
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else setTimeout(go,0);})();
