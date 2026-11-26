  /* ================= v1.61 PITCH STUDIO LAB LAUNCH (25 Nov 2026, Tarek's order) =================
     The world "pitch-studio" opens the Pitch Studio page in a new tab: vendor/pitch-studio-v3.html (V3, 25 Nov 2026; V2 stays beside it). Tarek's original, untouched, stays beside it as vendor/pitch-studio-v1.html. Entering that world
     (a click on it, or the Enter button of its card) does this instead of flying in. The page file is a byte-for-byte copy and is never edited.
     Full screen: the new tab goes full screen on the first real click or key press inside it. The page itself is not touched: this stage tab is on the
     same origin, so it listens in the new tab's document and asks for full screen there. A browser only allows full screen after a real press.
     A voice command is not a press, so it shows a button on the stage instead of opening a tab the browser would block; pressing that button opens it.
     The in-stage Pitch Studio scene files stay where they are. Remove the "pitch-studio" line from PLAB to use them again.
     Nothing else changes: other worlds, the camera, approvals. Palette: locked tokens. */
  var PLAB={"pitch-studio":{url:"/vendor/pitch-studio-v3.html",name:"Pitch Studio"}},plabWin=null,plabPill=null,plabTm=0;
  function plabOf(env){var id=env&&(env.id||env.name);return id&&PLAB.hasOwnProperty(id)?{id:id,cfg:PLAB[id]}:null;}
  function plabStyle(){if(document.getElementById("plab-css"))return;var s=document.createElement("style");s.id="plab-css";
    s.textContent="#plab{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:60;display:flex;gap:8px;align-items:center;max-width:calc(100vw - 32px);"+
      "background:rgba(20,38,50,.88);border:1px solid rgba(180,221,255,.22);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);border-radius:999px;padding:4px;box-shadow:0 18px 50px rgba(0,0,0,.42)}"+
      "#plab button{font:600 13px/1 inherit;font-family:inherit;color:#eef4f7;background:rgba(180,221,255,.12);border:1px solid rgba(180,221,255,.22);border-radius:999px;min-height:48px;padding:0 20px;cursor:pointer;white-space:nowrap}"+
      "#plab button:focus-visible{outline:2px solid #5ee1ff;outline-offset:2px}#plab .plx{min-width:48px;padding:0;color:#9fb3c2}";
    document.head.appendChild(s);}
  function plabHide(){clearTimeout(plabTm);if(plabPill){try{plabPill.remove();}catch(_){}plabPill=null;}}
  function plabShow(l){plabStyle();plabHide();var box=document.createElement("div");box.id="plab";box.setAttribute("role","group");
    var b=document.createElement("button");b.type="button";b.textContent=L("Open "+l.cfg.name+" (new tab)","افتح "+l.cfg.name+" (تاب جديد)");b.onclick=function(){plabOpen(l);};
    var x=document.createElement("button");x.type="button";x.className="plx";x.setAttribute("aria-label",L("Close","اقفل"));x.textContent="×";x.onclick=plabHide;
    box.appendChild(b);box.appendChild(x);document.body.appendChild(box);plabPill=box;plabTm=setTimeout(plabHide,30000);}
  // Listen in the new tab's own document (same origin) and request full screen on the first real press there. The page file is not edited.
  function plabHook(w){var hooked=null,t=setInterval(function(){try{if(!w||w.closed){clearInterval(t);return;}
      var d=w.document;if(!d||d===hooked||!d.documentElement||String(w.location.pathname).indexOf("pitch-studio-v")<0)return;hooked=d;
      var n=0,ev=["pointerdown","click","keydown","touchend"],off=function(){ev.forEach(function(k){try{d.removeEventListener(k,go,true);}catch(_){}});},
          go=function(e){if(e&&e.isTrusted===false)return;try{if(d.fullscreenElement){off();return;}var el=d.documentElement,fn=el.requestFullscreen||el.webkitRequestFullscreen;if(!fn)return;n++;
            var r=fn.call(el);if(r&&r.then)r.then(off,function(){if(n>=6)off();});else off();}catch(_){if(n>=6)off();}};
      ev.forEach(function(k){d.addEventListener(k,go,true);});}catch(_){/* page not ready yet */}},200);}
  function plabOpen(l){
    if(plabWin&&!plabWin.closed){try{plabWin.focus();}catch(_){}plabHide();window.__hzLab={id:l.id,at:performance.now(),state:"opened"};return true;}
    var w=null;try{w=window.open(l.cfg.url,"_blank");}catch(_){}
    if(!w){plabShow(l);window.__hzLab={id:l.id,at:performance.now(),state:"held"};return false;}
    plabWin=w;try{w.focus();}catch(_){}plabHook(w);plabHide();window.__hzLab={id:l.id,at:performance.now(),state:"opened"};
    try{toast(L(l.cfg.name+" opened in a new tab. Click or press a key in it for full screen.",l.cfg.name+" اتفتحت في تاب جديد. دوس في أي حتة أو اضغط أي زرار فيها وتبقى full screen."));}catch(_){}
    return true;}
  var plabEnter=hzOrbEnter;
  hzOrbEnter=function(env,fromP){var l=plabOf(env);if(!l)return plabEnter.apply(this,arguments);
    var ua=navigator.userActivation;
    if(ua&&!ua.isActive&&!(plabWin&&!plabWin.closed)){plabShow(l);window.__hzLab={id:l.id,at:performance.now(),state:"held"};return;}   // no real press: show the button instead of a blocked tab
    plabOpen(l);};

  /* ================= v1.62 PITCH STUDIO BUTTON (26 Nov 2026, Tarek: "nothing I see there allows me to click to open") =================
     The world orb was the only way in: a small orb in the sphere (owner stage only; a partner or guest session has no world list at all) and a row in the globe menu.
     An always-visible button now sits at the top of the stage, and the same entry is the first row of the mobile menu sheet. Both are real links
     (target _blank), so a browser or an embed that blocks window.open still opens the page; when window.open works the new tab goes full screen on the first press, as before.
     It is hidden only while the intro film runs and while the access screens cover the stage. The world entry above still works. Palette: locked tokens. */
  (function(){
    var URL_=PLAB["pitch-studio"].url,ICON='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';
    function css(){if(document.getElementById("pstudio-css"))return;var s=document.createElement("style");s.id="pstudio-css";
      s.textContent="#pstudio{position:fixed;top:calc(max(env(safe-area-inset-top),0px) + 104px);left:50%;transform:translateX(-50%);z-index:45;display:inline-flex;align-items:center;gap:9px;min-height:48px;padding:0 20px;border-radius:999px;"+
        "background:rgba(20,38,50,.88);border:1px solid rgba(180,221,255,.22);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);color:#eef4f7;font-weight:600;font-size:14px;line-height:1;font-family:inherit;text-decoration:none;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent;box-shadow:0 12px 34px rgba(0,0,0,.35)}"+
        "#pstudio svg,.pstudio-row svg{color:#5ee1ff;flex:none}#pstudio:focus-visible,.pstudio-row:focus-visible{outline:2px solid #5ee1ff;outline-offset:2px}body.jyfilm #pstudio{display:none}"+
        ".pstudio-row{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;padding:0 16px;margin:0 0 10px;border-radius:14px;background:rgba(20,38,50,.88);border:1px solid rgba(180,221,255,.22);color:#eef4f7;font-weight:600;font-size:14px;line-height:1;font-family:inherit;text-decoration:none;box-sizing:border-box}";
      document.head.appendChild(s);}
    function go(ev){var w=null;try{if(plabWin&&!plabWin.closed){plabWin.focus();ev.preventDefault();return;}w=window.open(URL_,"_blank");}catch(_){}
      if(w){plabWin=w;try{w.focus();}catch(_){}plabHook(w);ev.preventDefault();}}   // no window handle (blocked or embedded): the link itself opens the tab
    function make(cls,id){var a=document.createElement("a");if(id)a.id=id;a.className=cls||"";a.href=URL_;a.target="_blank";a.rel="noopener";a.innerHTML=ICON+"<span>"+L("Pitch Studio","Pitch Studio")+"</span>";
      a.setAttribute("aria-label",L("Open Pitch Studio in a new tab","افتح Pitch Studio في تاب جديد"));a.addEventListener("click",go);a.addEventListener("pointerdown",function(e){e.stopPropagation();});return a;}
    function mount(){if(!document.body)return;css();if(!document.getElementById("pstudio"))document.body.appendChild(make("","pstudio"));
      var sh=document.getElementById("wsmSheet");if(sh&&!sh.querySelector(".pstudio-row"))sh.insertBefore(make("pstudio-row"),sh.firstChild);}
    mount();setInterval(mount,1500);   // the mobile sheet is built later and may be rebuilt; this keeps both entries present
  })();
