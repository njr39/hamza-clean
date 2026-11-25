  /* ================= GLASS V2 LAYER (Wasla, 25 Nov 2026, 39: "rebuild, do not patch 2D overlays") =================
     One set of rules for every surface, written once in zzzzzzz-glass-v2.css (tokens --g2-*). This file is the behaviour that goes with it:
       1. ONE PANEL LIST. G2_PANELS is the single list of surfaces that can be moved. Pointer drag (65-rebuild-fixes.js) and the pinch drag (17-hands.js)
          both read it, so a panel that moves by mouse also moves by hand. Grab by the header, or by the top 52px of the surface.
       2. ONE LAYER ORDER. The tiers stay as they were (panel 40, dock 48, Hamza 60, DM 62, decide 66, review 70, modal 80, menus 88+). Inside the panel
          tier, the surface you touch comes to the front (41 to 54), so nothing opens behind another panel.
       3. TOP BAR STAYS PUT. The bar's pose is pinned in CSS; here the "quiet" class is kept off it so camera moves cannot fade or shift it.
       4. CAMERA IS HEADLESS. The capture video stays a 1px invisible element; if anything resizes or shows it, it is put back. Only the 40px orb shows.
     Nothing here touches the camera, a world, an approval or a gesture decision. */
  var G2_PANELS=".mw,.mp,#mpl,#envph,#hzw,#envhud,#acard,#wsChat,#pfw,#hztc,#wsenv,#wsKt,#wsKs,#wsKm,#refs,.hq,.wdg,.g2slab";
  var G2_HANDLE=".mwh,#hzwh,.eh,.hd,.hztc-in,header,.g2head,.wsph,.mph";
  var G2={z:41,seen:0};
  function g2InHead(el,y){try{var r=el.getBoundingClientRect();return y>=r.top&&y<=r.top+52;}catch(_){return false;}}
  // raise inside the element's own tier only: one panel band, 41-55, under the dock (56). The panel you touch takes 55; the rest are renumbered 41-54 in their old order. Others at the cap step down one, so order is kept and nothing sinks below the rest.
  function g2Raise(el){try{var cur=+getComputedStyle(el).zIndex;if(!(cur>=40&&cur<=56)||G2.top===el)return;
    var all=[].slice.call(document.querySelectorAll(G2_PANELS)).filter(function(o){if(o===el)return false;var cs=getComputedStyle(o),z=+cs.zIndex;return cs.display!=="none"&&z>=40&&z<=56;})
      .map(function(o,ix){return {o:o,z:+getComputedStyle(o).zIndex,ix:ix};}).sort(function(a,b){return a.z-b.z||a.ix-b.ix;});
    all.forEach(function(r,n){r.o.style.setProperty("z-index",String(Math.min(54,41+n)),"important");});   // everyone keeps their order, renumbered 41..54
    el.style.setProperty("z-index","55","important");G2.top=el;}catch(_){}}
  document.addEventListener("pointerdown",function(e){var t=e.target;if(!t||!t.closest)return;var el=t.closest(G2_PANELS);if(el){if(G2.top&&!G2.top.isConnected)G2.top=null;g2Raise(el);}},true);
  // keep the quiet class off the top bar: it is the thing that read as flicker during camera moves
  try{RF_DRAG=G2_PANELS;RF_HANDLE=G2_HANDLE;}catch(_){}
  (function(){var cam=function(){var v=document.getElementById("hcam");if(!v)return;var s=v.style;
      if(s.width!=="1px"||s.height!=="1px"||(s.opacity!==""&&+s.opacity>.01)){s.setProperty("width","1px","important");s.setProperty("height","1px","important");s.setProperty("opacity","0","important");s.setProperty("pointer-events","none","important");}};
    setInterval(cam,1500);
    // top bar: count how many times its box moves, for the receipt
    var bar=null,last=null;setInterval(function(){bar=bar||document.getElementById("wsA")||document.getElementById("top");if(!bar)return;var r=bar.getBoundingClientRect(),k=[r.left,r.top,r.width,r.height].map(Math.round).join(",");if(last&&k!==last)G2.seen++;last=k;},250);})();
  // honest probe for the audit: returns facts, not claims
  window.__hamza=window.__hamza||{};window.__hamza.glass2={panels:G2_PANELS,
    audit:function(){var out={panels:[],camVideo:null,topBarMoves:G2.seen};
      [].slice.call(document.querySelectorAll(G2_PANELS)).forEach(function(e){var cs=getComputedStyle(e);if(cs.display==="none")return;var r=e.getBoundingClientRect();if(r.width<8)return;out.panels.push({id:e.id||e.className.toString().slice(0,24),z:cs.zIndex,bg:cs.backgroundColor,blur:cs.backdropFilter||cs.webkitBackdropFilter,rim:cs.borderTopColor});});
      var v=document.getElementById("hcam");if(v){var b=v.getBoundingClientRect(),c=getComputedStyle(v);out.camVideo={w:Math.round(b.width),h:Math.round(b.height),opacity:c.opacity};}return out;}};

  /* ---------- the More menu, rebuilt as a real glass dropdown (the old one was four absolutely positioned buttons laid over the top bar) ----------
     It proxies the stage's own controls (sound, auto-orbit, full screen, camera mode), so every one keeps its existing behaviour, keyboard and state.
     Every row has a word and a state word beside its dot. Opens by click, tap, Enter, or a hand pinch (17-hands allows .g2slab). Escape or a tap outside closes it. */
  (function(){var M=null,btn=null;
    var ROWS=[["wsxmute",["Sound","الصوت"],"aria-pressed",["On","شغال"],["Off","مقفول"]],["wsorbit",["Auto-orbit","دوران تلقائي"],"aria-pressed",["On","شغال"],["Off","مقفول"]],
      ["wsxfull",["Full screen","ملء الشاشة"],null],["handsb",["Camera mode","الكاميرا"],"aria-pressed",["Tracking","بيتتبع"],["Off","مقفولة"]]];
    function lang(a){return (typeof LANG!=="undefined"&&LANG==="ar")?a[1]:a[0];}
    function stateOf(el,attr){if(!attr||!el)return null;var v=el.getAttribute(attr);if(v==null)return null;return v==="true";}
    function paint(){if(!M)return;[].slice.call(M.querySelectorAll("button[data-for]")).forEach(function(b,i){var r=ROWS[i],el=document.getElementById(r[0]),st=stateOf(el,r[2]);
        b.querySelector("b").textContent=lang(r[1]);var s=b.querySelector("em");s.textContent=st==null?"":(st?lang(r[3]):lang(r[4]));b.setAttribute("data-on",st?"1":"0");b.disabled=!el;b.setAttribute("aria-pressed",st==null?"false":String(st));});}
    function place(){if(!M||!btn)return;var r=btn.getBoundingClientRect(),w=Math.min(236,innerWidth-16);M.style.width=w+"px";var l=Math.max(8,Math.min(innerWidth-w-8,r.right-w));M.style.left=Math.round(l)+"px";M.style.top=Math.round(r.bottom+10)+"px";}
    function open(on){if(!M)return;M.classList.toggle("show",on);if(btn)btn.setAttribute("aria-expanded",on?"true":"false");if(on){paint();place();try{rfClick(.8);}catch(_){}}}
    function build(){btn=document.getElementById("uimore");if(!btn||document.getElementById("g2more"))return !!btn;
      M=document.createElement("div");M.id="g2more";M.className="g2slab g2menu";M.setAttribute("role","menu");
      ROWS.forEach(function(r){var b=document.createElement("button");b.type="button";b.setAttribute("role","menuitemcheckbox");b.setAttribute("data-for",r[0]);b.innerHTML='<i aria-hidden="true"></i><b></b><em></em>';
        b.addEventListener("click",function(e){e.stopPropagation();var el=document.getElementById(r[0]);if(el){el.click();}setTimeout(paint,120);try{rfClick(1);}catch(_){}if(r[0]==="wsxfull")open(false);});M.append(b);});
      document.body.append(M);
      // take over the old toggle: capture phase, so the legacy dropdown never opens
      btn.addEventListener("click",function(e){e.stopImmediatePropagation();e.stopPropagation();open(!M.classList.contains("show"));},true);
      document.addEventListener("pointerdown",function(e){if(M.classList.contains("show")&&!M.contains(e.target)&&!btn.contains(e.target))open(false);},true);
      document.addEventListener("keydown",function(e){if(e.key==="Escape"&&M.classList.contains("show")){open(false);btn.focus();}});
      addEventListener("resize",place);return true;}
    var n=0,iv=setInterval(function(){if(build()||++n>80)clearInterval(iv);},300);})();
