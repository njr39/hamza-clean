  /* ================= v1.49 BN MOBILE + HAPTICS (Banna with Wasla, 19 Nov 2026, Tarek's zero-stop prompt) =================
     1. Haptics: bridge only. The utility is bnHap in 37-bn-haptics.js; here the scene switch fires bnHap.scene and a failed hand start fires bnHap.error.
     2. Mobile (max-width 768px): one top rail, one bottom dock, and the Worlds pills, Scene switcher and Gesture guide live in ONE slide-up sheet (max-height 45dvh, tap outside or swipe down to close).
        The Media Panels launcher (#hqlaunch) stays its own sheet and is mutually exclusive with this one. Media panels themselves are not touched.
     3. Hand status: the "Loading the hand model" line hides on the first tracker frame, or becomes a one-line retry message after 15 s.
     Not tested in a browser, on a phone or with a camera. Nothing here approves, sends or publishes. */
  var BNM={ac:null,mq:null,sheet:null,scrim:null,home:{},secs:{}},bnmFirst=false,bnmWatchT=0;
  // haptics and the contact ripple live in 37-bn-haptics.js (bnHap, loads first). This file only bridges: the scene switch and the retry error use it, and the old wsxHap routes through it.
  function bnmHap(kind){try{if(typeof bnHap!=="undefined"&&bnHap&&bnHap[kind])bnHap[kind]();}catch(e){}}
  window.HamzaHaptics=(typeof bnHap!=="undefined")?bnHap:null;
  window.addEventListener("hamza-scene",function(){bnmHap("scene");});

  /* ---------- hand status ---------- */
  function bnmHandReady(){var st=$("hstat");if(st){st.textContent="";st.style.display="none";}if(bnmWatchT){clearTimeout(bnmWatchT);bnmWatchT=0;}}
  /* 25 Nov 2026: the old watchdog fired after a flat 15 s, which a first start over the funnel (9.5 MB engine + 7.8 MB model) can exceed while everything is still loading, and it never said which step was slow.
     Now it polls: it gives up only when the tracker has made no progress for 30 s (or 150 s in all), and the message names the step it stopped at. hands.js reports the step and progress itself. */
  /* 25 Nov 2026 (Windows Chrome over the online door: "stopped at: wasm (hand engine)" while the engine was still arriving, then the real error under it):
     there is no limit on the total time any more, only on time without progress: 30 s during the downloads, 75 s while the model starts (Step 5 has no
     progress of its own and its two tries take up to 65 s). When the tracker has already reported its own error, that line stays: it says more. */
  function bnmHandWatch(){if(bnmWatchT)clearTimeout(bnmWatchT);var t0=Date.now();
    (function tick(){bnmWatchT=setTimeout(function(){bnmWatchT=0;if(bnmFirst||!HANDS||HANDS.error)return;
      var idle=Date.now()-(HANDS.progressAt||t0),lim=/model init|first detect/.test(HANDS.step||"")?75000:30000;if(idle<lim){tick();return;}
      var st=$("hstat"),step=HANDS.step||"unknown";if(st){st.style.display="block";st.textContent=L("The camera or hand model did not start. It stopped at: "+step+". Tap Camera to try again.","الكاميرا أو موديل اليد مابدأوش. وقفت عند: "+step+". دوس على الكاميرا تاني.");}try{bnmHap("error");}catch(e){}},1000);})();}

  /* ---------- mobile sheet ---------- */
  var BNM_CSS="@media (max-width:768px){"+
    "html body #wsA{flex-wrap:nowrap!important;gap:6px!important;max-width:calc(100vw - 24px)!important}"+
    "html body #wsA #bnmMenu{display:inline-flex}"+
    "html body.wshud #hstat{top:auto!important;bottom:calc(env(safe-area-inset-bottom,0px) + var(--dockb,0px) + var(--dockh,56px) + 10px)!important;left:12px!important;right:12px!important;max-width:none!important;text-align:center}"+
    "html body.wshud #wsB{top:calc(var(--hz-safe-top,0px) + 64px)!important}"+
    "html body #hqlaunch{max-height:45dvh!important}"+
    "html body #wsS{display:none!important}html body #bnmSheet #wsS{display:flex!important;position:static!important;transform:none!important;flex-direction:row!important;gap:8px!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}"+
    "html body #wsS .tip{display:none!important}"+
    "html body #glegend{display:none!important}html body #bnmSheet #glegend{display:block!important;position:static!important;transform:none!important;opacity:1!important;visibility:visible!important;width:auto!important;max-width:none!important;max-height:none!important;border:0!important;background:none!important;box-shadow:none!important;padding:0!important}"+
    "html body #wsenv{display:none!important}html body #bnmSheet #wsenv{display:flex!important;flex-wrap:wrap;gap:8px;position:static!important;transform:none!important}"+
    "#bnmSheet{position:fixed;z-index:58;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + var(--dockb,0px) + var(--dockh,56px) + 10px);max-height:45dvh;overflow-y:auto;overscroll-behavior:contain;padding:14px;border-radius:22px;background:rgba(10,14,22,.90);border:1px solid rgba(180,221,255,.22);color:#f4f7fb;-webkit-backdrop-filter:blur(20px) saturate(145%);backdrop-filter:blur(20px) saturate(145%);box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 24px 60px rgba(0,0,0,.58);transform:translateY(18px);opacity:0;pointer-events:none;transition:transform .22s ease,opacity .22s ease}"+
    "body.bnmopen #bnmSheet{transform:none;opacity:1;pointer-events:auto}"+
    "#bnmSheet h4{margin:10px 0 8px;font:600 10.5px/1 'JetBrains Mono',monospace;letter-spacing:.16em;text-transform:uppercase;color:#89cff0}#bnmSheet h4:first-child{margin-top:0}"+
    "#bnmScrim{position:fixed;inset:0;z-index:57;display:none;background:transparent}body.bnmopen #bnmScrim{display:block}"+
    "#bnmMenu{display:none;align-items:center;justify-content:center;width:44px;height:44px;min-height:44px;padding:0;border-radius:999px;border:1px solid rgba(180,221,255,.22);background:rgba(10,14,22,.90);color:#5ee1ff;cursor:pointer}"+
    "#bnmMenu svg{width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round}#bnmMenu[aria-expanded=true]{border-color:#5ee1ff;box-shadow:0 0 0 1px rgba(94,225,255,.25),0 0 16px rgba(94,225,255,.25)}"+
    "}@media (min-width:769px){#bnmSheet,#bnmScrim,#bnmMenu{display:none!important}}";
  function bnmClose(){document.body.classList.remove("bnmopen");var b=$("bnmMenu");if(b)b.setAttribute("aria-expanded","false");}
  function bnmOpen(){var hl=$("hqlaunch");if(hl)hl.classList.remove("open");document.body.classList.add("bnmopen");var b=$("bnmMenu");if(b)b.setAttribute("aria-expanded","true");}
  function bnmIsMobile(){return !!(window.matchMedia&&window.matchMedia("(max-width:768px)").matches);}
  function bnmPlace(){var mob=bnmIsMobile();[["wsenv","w",L("Worlds","العوالم")],["wsS","s",L("Scene","المشهد")],["glegend","g",L("Gestures","الإيماءات")]].forEach(function(d){var el=$(d[0]),sec=BNM.secs[d[1]];if(!el||!sec)return;
      if(mob){if(el.parentNode!==sec){BNM.home[d[0]]={p:el.parentNode,n:el.nextSibling};sec.append(el);}}
      else if(el.parentNode===sec&&BNM.home[d[0]]&&BNM.home[d[0]].p&&BNM.home[d[0]].p.isConnected){BNM.home[d[0]].p.insertBefore(el,BNM.home[d[0]].n&&BNM.home[d[0]].n.parentNode===BNM.home[d[0]].p?BNM.home[d[0]].n:null);}});
    var heads=BNM.sheet?BNM.sheet.querySelectorAll("h4"):[];[L("Worlds","العوالم"),L("Scene","المشهد"),L("Gestures","الإيماءات")].forEach(function(t,i){if(heads[i])heads[i].textContent=t;});}
  function bnmMount(){if(true)return;   // v1.50 (Wasla): the one mobile sheet is #wsmSheet (38-ws-mobile.js). This twin is retired so two sheets never fight over #wsS and #glegend; the haptics bridge and the hand-status watchdog above stay live.
    if(!document.body)return;
    if(!$("bnmStyle")){var s=document.createElement("style");s.id="bnmStyle";s.textContent=BNM_CSS;document.head.append(s);}   // appended last, so it wins over zz-zz-system.css at equal specificity
    if(!BNM.sheet){var sh=document.createElement("div");sh.id="bnmSheet";sh.setAttribute("role","dialog");sh.setAttribute("aria-label",L("Menu","القايمة"));
      ["w","s","g"].forEach(function(k){var h=document.createElement("h4"),d=document.createElement("div");d.className="bnmsec";BNM.secs[k]=d;sh.append(h,d);});
      var sc=document.createElement("div");sc.id="bnmScrim";sc.addEventListener("pointerdown",function(ev){ev.stopPropagation();bnmClose();});
      var y0=null;sh.addEventListener("touchstart",function(e){y0=e.touches[0].clientY;},{passive:true});
      sh.addEventListener("touchend",function(e){if(y0!=null&&e.changedTouches[0].clientY-y0>60&&sh.scrollTop<=0)bnmClose();y0=null;},{passive:true});
      document.body.append(sc,sh);BNM.sheet=sh;BNM.scrim=sc;
      var hl=$("hqlaunch");if(hl&&window.MutationObserver)new MutationObserver(function(){if(hl.classList.contains("open"))bnmClose();}).observe(hl,{attributes:true,attributeFilter:["class"]});}
    var A=$("wsA");if(A&&!$("bnmMenu")){var b=document.createElement("button");b.id="bnmMenu";b.type="button";b.setAttribute("aria-label",L("Menu","القايمة"));b.setAttribute("aria-expanded","false");
      b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
      ["pointerdown","mousedown","touchstart"].forEach(function(e){b.addEventListener(e,function(ev){ev.stopPropagation();},{passive:true});});
      b.addEventListener("click",function(ev){ev.stopPropagation();if(document.body.classList.contains("bnmopen"))bnmClose();else bnmOpen();});A.append(b);}
    bnmPlace();}
  document.addEventListener("keydown",function(ev){if(ev.key==="Escape")bnmClose();});
  (function(){function go(){try{bnmMount();}catch(e){}setInterval(function(){try{bnmMount();}catch(e){}},1000);}
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else setTimeout(go,0);})();
