  /* ================= v1.45 MEDIA PANELS: four separate draggable portfolio channels (Wasla, 19 Nov 2026) =================
     Tarek's order, 19 Nov 2026: four independent panels, each bound to one portfolio/ folder, mounted at the viewport root
     (#hud-root, else document.body), never inside the Workspace. Free drag anywhere (pointer capture, clamped to the live viewport),
     z-index 9200+ with bring-to-front, S / M / L sizes on a locked 16:9 stage, own playlist controls, layout kept in
     localStorage "hamza_media_panels_v1" as { open, x, y, size, index } per panel. A compact launcher "Media Panels" opens, hides
     or raises each one. Hamza reaches them through cerebroWidget(): "channel 2412", "unmade examples", "panel insights", "media panels".
     The two older docked widgets (#mwrail) are untouched. Media is muted on start (browsers require it); Unmute is one tap.
     Nothing here approves, sends or publishes. */
  var MPDEF=[{id:"c2412",ch:"Channel 2412",key:"channel2412",say:"channel 2412"},{id:"ins",ch:"Insights",key:"insights",say:"insights"},
    {id:"noj",ch:"NOJARA",key:"nojara",say:"nojara",corner:"tl"},{id:"trk",ch:"The Founder",dir:"Tarek",key:"tarek",say:"the founder",corner:"br",sound:true},{id:"unm",ch:"UNMADE Examples",key:"unmadeexamples",say:"unmade examples",corner:"bl"}];
  /* v2.1 (Wasla, 23 Nov 2026, Tarek's order): NOJARA, Tarek and UNMADE Examples open by themselves on desktop and tablet-landscape, one per
     screen corner, never on top of each other. Only Tarek starts with sound. Every panel moves freely (mouse, touch, the glove's pinch-drag),
     has three real sizes (S / M / L), and Hamza moves, sizes, mutes and tidies each one by voice or text while his hand does the move.
     Channel 2412 and Insights stay available but closed. Layout key bumped to v2 so the new corners apply once. */
  var MPK="hamza_media_panels_v2",MPSZ={S:220,M:320,L:440},MPM={x:16,top:72,bot:88,gap:12},MP={},MPZ=42,MPREDUCE=false,MPGEST=false,MPDUCK=false;
  try{MPREDUCE=!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches);}catch(e){}
  var MPIC={prev:'<path d="M15 5l-7 7 7 7"/>',next:'<path d="M9 5l7 7-7 7"/>',play:'<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
    pause:'<path d="M8 5v14M16 5v14"/>',snd:'<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
    mute:'<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/><path d="M15 9.5l5 5M20 9.5l-5 5"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',
    grid:'<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 9h16"/>'};
  function mpSvg(p){return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';}
  function mpNorm(s){return String(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");}
  function mpRoot(){return document.getElementById("hud-root")||document.body;}
  function mpBuzz(){try{if(typeof bnHap!=="undefined"&&bnHap)bnHap.tap();else if(window.CerebroHaptic)window.CerebroHaptic.buzz(8);else if(navigator.vibrate)navigator.vibrate(8);}catch(e){}}
  function mpLoad(){var o=null;try{o=JSON.parse(localStorage.getItem(MPK)||"null");}catch(e){}return o&&typeof o==="object"?o:{};}
  function mpSave(){var o={};MPDEF.forEach(function(d){var p=MP[d.id];if(p)o[d.id]={open:!!p.open,x:p.x,y:p.y,size:p.size,index:p.i,corner:p.corner||null,muted:!!p.muted};});try{localStorage.setItem(MPK,JSON.stringify(o));}catch(e){}}
  function mpUrl(u){return u?withT(BASE+u):"";}

  /* ---------- build ---------- */
  function mpBuild(d,k,saved){
    var el=document.createElement("section");el.className="mp";el.id="mp-"+d.id;el.setAttribute("role","dialog");el.setAttribute("aria-label",d.ch+" media panel");el.tabIndex=-1;
    el.innerHTML='<header class="mph"><span class="mpt"></span><span class="mpsz" role="group" aria-label="Size"><button type="button" data-z="S" aria-label="Small size"><i></i></button><button type="button" data-z="M" aria-label="Medium size"><i></i></button><button type="button" data-z="L" aria-label="Expand"><i></i></button></span>'+
      '<button type="button" class="mppin" aria-label="Pin panel" aria-pressed="false">'+mpSvg(MPIC.grid)+'</button>'+
      '<button type="button" class="mpx" aria-label="Close '+d.ch+'">'+mpSvg(MPIC.x)+'</button></header>'+
      '<div class="mps"><div class="mpm"></div></div>'+
      '<footer class="mpc"><button type="button" class="pv" aria-label="Previous">'+mpSvg(MPIC.prev)+'</button><span class="ct" aria-live="polite">0 / 0</span><button type="button" class="nx" aria-label="Next">'+mpSvg(MPIC.next)+'</button>'+
      '<button type="button" class="pp" aria-label="Play" aria-pressed="false">'+mpSvg(MPIC.play)+'</button><button type="button" class="mt" aria-label="Unmute" aria-pressed="true">'+mpSvg(MPIC.mute)+'</button></footer>';
    el.querySelector(".mpt").textContent=d.ch;
    var p=MP[d.id]={id:d.id,def:d,el:el,items:[],sig:"",i:Math.max(0,saved.index|0),open:!!saved.open,x:typeof saved.x==="number"?saved.x:null,y:typeof saved.y==="number"?saved.y:null,
      size:(saved.size==="S"||saved.size==="L")?saved.size:"M",muted:typeof saved.muted==="boolean"?saved.muted:!d.sound,media:null,
      corner:("corner" in saved)?saved.corner:(d.corner||null)};
    mpRoot().append(el);
    // nothing that happens on a panel reaches the 3D canvas behind it
    ["pointerdown","pointermove","pointerup","pointercancel","mousedown","mouseup","click","dblclick","wheel","touchstart","touchmove","touchend","contextmenu"].forEach(function(ev){
      el.addEventListener(ev,function(e){e.stopPropagation();},{passive:true});});
    el.addEventListener("pointerdown",function(){mpFront(p);},true);
    el.querySelector(".mpx").onclick=function(){mpBuzz();mpOpen(d.id,false);};
    el.querySelector(".mppin").onclick=function(){var b=el.querySelector(".mppin"),on=b.getAttribute("aria-pressed")!=="true";b.setAttribute("aria-pressed",on?"true":"false");el.classList.toggle("pinned",on);mpFront(p);mpBuzz();};
    el.querySelectorAll(".mpsz button").forEach(function(b){b.onclick=function(){mpBuzz();mpSize(p,b.getAttribute("data-z"));};});
    el.querySelector(".pv").onclick=function(){mpBuzz();mpGo(p,p.i-1);};el.querySelector(".nx").onclick=function(){mpBuzz();mpGo(p,p.i+1);};
    el.querySelector(".pp").onclick=function(){mpBuzz();mpPlayToggle(p);};el.querySelector(".mt").onclick=function(){mpBuzz();mpMute(p,!p.muted);};
    el.addEventListener("keydown",function(e){if(e.target&&/INPUT|TEXTAREA/.test(e.target.tagName||""))return;
      if(e.key==="ArrowRight"){e.preventDefault();mpGo(p,p.i+1);}else if(e.key==="ArrowLeft"){e.preventDefault();mpGo(p,p.i-1);}else if(e.key==="Escape"){e.stopPropagation();mpOpen(d.id,false);}});
    mpDrag(p);mpApplySize(p);
    el.style.zIndex=String(MPZ+k);
    return p;}

  /* ---------- drag: header handle, pointer capture, clamped to the live viewport ---------- */
  function mpDrag(p){var h=p.el,d=null;   // v1.46: the whole frame is the drag handle (buttons excepted)
    h.addEventListener("pointerdown",function(e){if(e.button!==0||e.target.closest("button"))return;var r=p.el.getBoundingClientRect();
      d={dx:e.clientX-r.left,dy:e.clientY-r.top,id:e.pointerId,sx:e.clientX,sy:e.clientY,mv:false};try{h.setPointerCapture(e.pointerId);}catch(_){}e.preventDefault();});
    h.addEventListener("pointermove",function(e){if(!d||e.pointerId!==d.id)return;if(!d.mv&&Math.abs(e.clientX-d.sx)+Math.abs(e.clientY-d.sy)<4)return;d.mv=true;p.corner=null;p.el.classList.remove("fly");p.el.classList.add("grab");mpPlace(p,e.clientX-d.dx,e.clientY-d.dy);});
    var end=function(e){if(!d)return;var tap=!d.mv;d=null;p.el.classList.remove("grab");try{h.releasePointerCapture(e.pointerId);}catch(_){}
      if(tap){p.el.classList.add("ctl");clearTimeout(p.ct);p.ct=setTimeout(function(){p.el.classList.remove("ctl");},3500);}   // tap/touch reveals the controls
      mpSave();};
    h.addEventListener("pointerup",end);h.addEventListener("pointercancel",end);}
  function mpVW(){return document.documentElement.clientWidth||innerWidth;}
  function mpW(z){var vw=mpVW(),vh=innerHeight,w=MPSZ[z]||MPSZ.M;   // real S / M / L, capped so two panels always fit side by side and one above the other
    var capW=Math.floor((vw-MPM.x*2-MPM.gap)/2),capH=Math.floor(((vh-MPM.top-MPM.bot-MPM.gap)/2-76)*16/9);return Math.max(160,Math.min(w,capW,capH));}
  function mpSet(p,x,y){p.x=Math.round(x);p.y=Math.round(y);p.el.style.setProperty("left",p.x+"px","important");p.el.style.setProperty("top",p.y+"px","important");}
  function mpBox(p){var w=mpW(p.size),st=p.open?p.el.querySelector(".mps"):null;if(st&&st.offsetHeight)p.chrome=Math.max(0,p.el.offsetHeight-st.offsetHeight);return {w:w,h:Math.round(w*9/16)+(p.chrome||0)};}
  function mpTop(x,w){var t=MPM.top;try{var a=document.getElementById("wsA"),r=a&&a.getBoundingClientRect();if(r&&r.width>0&&x<r.right+8&&r.left-8<x+w)t=Math.max(t,Math.round(r.bottom)+10);}catch(_){}return t;}   // a panel wide enough to reach the control strip sits under it
  function mpPlace(p,x,y){var b=mpBox(p),vw=mpVW(),vh=innerHeight;
    x=Math.max(MPM.x/2,Math.min(Math.max(MPM.x/2,vw-b.w-MPM.x/2),x));var T=mpTop(x,b.w);y=Math.max(T,Math.min(Math.max(T,vh-b.h-MPM.bot),y));mpSet(p,x,y);}
  function mpCornerXY(p,c){var b=mpBox(p),vw=mpVW(),vh=innerHeight,L=MPM.x,R=vw-b.w-MPM.x,B=vh-b.h-MPM.bot;
    if(c==="tl")return {x:L,y:mpTop(L,b.w)};if(c==="tr")return {x:R,y:mpTop(R,b.w)};if(c==="bl")return {x:L,y:B};if(c==="br")return {x:R,y:B};
    if(c==="center")return {x:(vw-b.w)/2,y:(vh-b.h)/2};return null;}
  function mpHit(a,b){return a.x<b.x+b.w+MPM.gap&&b.x<a.x+a.w+MPM.gap&&a.y<b.y+b.h+MPM.gap&&b.y<a.y+a.h+MPM.gap;}
  function mpRect(p){var b=mpBox(p);return {x:p.x,y:p.y,w:b.w,h:b.h};}
  function mpOthers(p){return MPDEF.map(function(d){return MP[d.id];}).filter(function(q){return q&&q!==p&&q.open&&q.x!=null;});}
  function mpFreeCorner(p){var used={};mpOthers(p).forEach(function(q){if(q.corner)used[q.corner]=1;});
    var order=[p.def.corner,"tl","br","bl","tr"].filter(Boolean);for(var i=0;i<order.length;i++){var c=order[i];if(used[c])continue;var xy=mpCornerXY(p,c),b=mpBox(p),r={x:xy.x,y:xy.y,w:b.w,h:b.h};
      if(!mpOthers(p).some(function(q){return mpHit(r,mpRect(q));}))return c;}return null;}
  function mpToCorner(p,c,fly){var xy=mpCornerXY(p,c);if(!xy)return false;p.corner=c==="center"?null:c;p.el.classList.toggle("fly",!!fly&&!MPREDUCE);mpPlace(p,xy.x,xy.y);
    if(fly){clearTimeout(p.ft);p.ft=setTimeout(function(){p.el.classList.remove("fly");},700);}return true;}
  function mpDefaultPos(p){var c=mpFreeCorner(p);if(c){p.corner=c;return mpCornerXY(p,c);}return {x:MPM.x+40*mpOthers(p).length,y:MPM.top+40*mpOthers(p).length};}
  function mpFit(p){if(!p.open)return;p.el.style.setProperty("width",mpW(p.size)+"px","important");p.el.style.setProperty("max-width",mpW(p.size)+"px","important");
    if(p.corner){var xy=mpCornerXY(p,p.corner);mpPlace(p,xy.x,xy.y);return;}
    if(p.x==null||p.y==null){var q=mpDefaultPos(p);p.x=q.x;p.y=q.y;}mpPlace(p,p.x,p.y);}
  // a panel that grew into a neighbour (size change, smaller window) takes the nearest free corner instead of covering it
  function mpUnstack(p){if(!p.open)return;if(!mpOthers(p).some(function(q){return mpHit(mpRect(p),mpRect(q));}))return;var c=mpFreeCorner(p);if(c)mpToCorner(p,c,true);}
  function mpFront(p){MPZ+=1;if(MPZ>55)MPZ=42;p.el.style.zIndex=String(MPZ);MP.__top=p.id;
    MPDEF.forEach(function(d){var q=MP[d.id];if(q)q.el.classList.toggle("top",q===p);});mpChips();}

  /* ---------- size ---------- */
  function mpApplySize(p){p.el.style.setProperty("width",mpW(p.size)+"px","important");p.el.style.setProperty("max-width",mpW(p.size)+"px","important");p.el.querySelectorAll(".mpsz button").forEach(function(b){var on=b.getAttribute("data-z")===p.size;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on?"true":"false");});}
  function mpSize(p,z){if(!MPSZ[z])return;p.size=z;mpApplySize(p);mpFit(p);mpUnstack(p);mpSave();}

  /* ---------- open / hide ---------- */
  function mpOpen(id,on){var p=MP[id];if(!p)return false;p.open=!!on;p.el.classList.toggle("on",p.open);
    if(p.open){if(p.corner&&mpOthers(p).some(function(q){return q.corner===p.corner;}))p.corner=null,p.x=p.y=null;mpFit(p);mpUnstack(p);mpFront(p);mpShow(p);}else{mpKill(p);MP[id].el.classList.remove("top");}
    mpChips();mpSave();return true;}
  function mpChips(){var l=document.getElementById("mpl");if(!l)return;MPDEF.forEach(function(d){var b=l.querySelector('[data-p="'+d.id+'"]'),p=MP[d.id];if(!b||!p)return;
    b.classList.toggle("on",p.open);b.classList.toggle("top",p.open&&MP.__top===d.id);b.setAttribute("aria-pressed",p.open?"true":"false");});
  }
  function mpLauncher(){var l=document.createElement("div");l.id="mpl";l.setAttribute("role","group");l.setAttribute("aria-label","Channels");
    l.innerHTML='<div class="mplc" role="group"></div>';
    var c=l.querySelector(".mplc");MPDEF.forEach(function(d){var b=document.createElement("button");b.type="button";b.setAttribute("data-p",d.id);b.textContent=d.ch;
      b.title=L("Open, raise or hide ","افتح أو قدّم أو اخفي ")+d.ch;
      b.onclick=function(){mpBuzz();var p=MP[d.id];if(!p)return;if(!p.open)mpOpen(d.id,true);else if(MP.__top!==d.id)mpFront(p);else mpOpen(d.id,false);};c.append(b);});
    ["pointerdown","pointermove","wheel","touchstart","touchmove","mousedown"].forEach(function(ev){l.addEventListener(ev,function(e){e.stopPropagation();},{passive:true});});
    mpRoot().append(l);return l;}

  /* ---------- content: each panel plays its own folder ---------- */
  function mpOverview(ch){ch=ch||{};var map={};Object.keys(ch).forEach(function(k){map[mpNorm(k)]=ch[k];});
    MPDEF.forEach(function(d){var p=MP[d.id];if(!p)return;var c=map[d.key]||null;if(!c){Object.keys(map).forEach(function(k){if(!c&&d.key==="channel2412"&&k.indexOf("2412")>=0)c=map[k];});}
      var items=((c&&c.items)||[]).slice(0,60),sig=JSON.stringify(items.map(function(x){return [x.url,x.poster,x.web,x.kind];}));p.missing=!c;
      if(sig===p.sig)return;var keep=p.items[p.i]&&p.items[p.i].url;p.sig=sig;p.items=items;
      var f=keep?items.findIndex(function(x){return x.url===keep;}):-1;p.i=f>=0?f:Math.min(Math.max(0,p.i),Math.max(0,items.length-1));if(p.open)mpShow(p);else mpCount(p);});}
  function mpCount(p){var n=p.items.length;p.el.querySelector(".ct").textContent=(n?p.i+1:0)+" / "+n;
    p.el.querySelectorAll(".pv,.nx").forEach(function(b){b.disabled=n<2;});}
  function mpKill(p){var m=p.media;if(m&&m.pause){try{m.pause();m.removeAttribute("src");m.load();}catch(e){}}p.media=null;p.el.querySelector(".mpm").innerHTML="";}
  function mpGo(p,i){var n=p.items.length;if(!n)return;p.i=((i%n)+n)%n;mpShow(p);mpSave();}
  /* 26 Nov 2026: the Tarek panel takes the shape of its media (portrait clips are not cropped to 16:9). Ratio clamped 9:16 to 16:9 so the panel stays on screen. */
  function mpFitAR(p,w,h){if(p.id!=="trk")return;var r=(w&&h)?Math.max(9/16,Math.min(16/9,w/h)):16/9;p.el.style.setProperty("--mp-ar",r.toFixed(4));}
  function mpShow(p){mpKill(p);mpCount(p);var box=p.el.querySelector(".mpm"),n=p.items.length,it=p.items[p.i],pp=p.el.querySelector(".pp"),mt=p.el.querySelector(".mt");
    box.classList.toggle("none",!n);
    if(!n){var em=document.createElement("div");em.className="empty";em.textContent=p.missing?L("The folder portfolio/"+(p.def.dir||p.def.ch)+" is not reported by the brain yet.","الفولدر portfolio/"+(p.def.dir||p.def.ch)+" لسه مش ظاهر من الـ brain."):L("No media yet. Drop files into portfolio/"+(p.def.dir||p.def.ch)+".","مفيش ميديا لسه. حط ملفات في portfolio/"+(p.def.dir||p.def.ch)+".");
      box.append(em);pp.disabled=mt.disabled=true;mpSync(p);return;}
    mpFitAR(p,null);pp.disabled=false;var poster=it.poster?mpUrl(it.poster):(it.kind==="image"?mpUrl(it.url):"");
    if(it.kind==="video"||it.kind==="audio"){var v=document.createElement(it.kind==="audio"?"audio":"video");var quiet=p.muted||MPDUCK||!MPGEST&&!mpCanSound();v.muted=quiet;v.defaultMuted=quiet;v.autoplay=true;v.preload="metadata";   /* 25 Nov 2026: "auto" pulled the whole file (43, 84, 176 MB) for a 320 px panel; the browser now reads the index and streams as it plays */
      
      if(it.kind==="video"){v.playsInline=true;v.setAttribute("playsinline","");v.setAttribute("webkit-playsinline","");if(poster)v.poster=poster;}
      v.loop=n<2;v.src=mpUrl(it.web||it.url)+((it.kind==="video"&&!poster)?"#t=0.1":"");   // no poster: ask for the first frame, so a panel that is not allowed to autoplay shows a picture, not black
      v.onended=function(){if(n>1&&MP[p.id].media===v)mpGo(p,p.i+1);};
      v.onplay=v.onpause=v.onvolumechange=function(){mpSync(p);};v.onerror=function(){mpSync(p);if(n>1)setTimeout(function(){if(MP[p.id]&&MP[p.id].media===v&&v.error)mpGo(p,p.i+1);},1500);};
      if(it.kind==="audio"){var ph=document.createElement("div");ph.className="ph";ph.textContent="AUDIO";box.append(ph);}
      v.addEventListener("loadedmetadata",function(){mpFitAR(p,v.videoWidth,v.videoHeight);});
      box.append(v);p.media=v;mt.disabled=false;var pr=v.play();if(pr&&pr.catch)pr.catch(function(){if(!v.muted){v.muted=true;var p2=v.play();if(p2&&p2.catch)p2.catch(function(){});}mpSync(p);});
      (function(vv,tries){var chk=function(){if(!vv.isConnected||p.media!==vv||!p.open||p.hold||vv.ended)return;if(!vv.paused&&vv.readyState>=2)return;if(tries++>=2)return;   // 26 Nov: not playing after 3 s, reload once and play muted
        try{if(vv.readyState<2){var t=vv.currentTime;vv.load();if(t)vv.currentTime=t;}}catch(_){}vv.muted=true;var r3=vv.play();if(r3&&r3.catch)r3.catch(function(){});mpSync(p);setTimeout(chk,3000);};setTimeout(chk,3000);})(v,0);}
    else{var im=document.createElement("img");im.alt=it.name||"";im.decoding="async";im.onload=function(){mpFitAR(p,im.naturalWidth,im.naturalHeight);};im.src=mpUrl(it.url);box.append(im);mt.disabled=true;pp.disabled=true;}
    mpSync(p);}
  function mpSync(p){var v=p.media,pp=p.el.querySelector(".pp"),mt=p.el.querySelector(".mt"),playing=!!(v&&!v.paused&&!v.ended);
    pp.innerHTML=mpSvg(playing?MPIC.pause:MPIC.play);pp.setAttribute("aria-label",playing?"Pause":"Play");pp.setAttribute("aria-pressed",playing?"true":"false");
    var wait=!p.muted&&v&&v.muted&&!MPDUCK;p.el.classList.toggle("sndwait",!!wait);mt.innerHTML=mpSvg(p.muted?MPIC.mute:MPIC.snd);mt.setAttribute("aria-label",p.muted?"Unmute":"Mute");mt.setAttribute("aria-pressed",p.muted?"true":"false");}
  function mpPlayToggle(p){var v=p.media;if(!v)return;if(v.paused){p.hold=false;var r=v.play();if(r&&r.catch)r.catch(function(){});}else{p.hold=true;v.pause();}mpSync(p);}
  function mpKick(){MPDEF.forEach(function(d){var p=MP[d.id],v=p&&p.open&&p.media;if(!v||!v.paused||p.hold||v.ended)return;var r=v.play();if(r&&r.catch)r.catch(function(){});});}
  function mpCanSound(){try{return !!(navigator.userActivation&&navigator.userActivation.hasBeenActive);}catch(e){return false;}}
  function mpSoundApply(){MPDEF.forEach(function(d){var p=MP[d.id];if(!p||!p.media)return;var want=p.muted||MPDUCK||!(MPGEST||mpCanSound());if(p.media.muted!==want){p.media.muted=want;if(!want&&p.media.paused){var r=p.media.play();if(r&&r.catch)r.catch(function(){});}}mpSync(p);});}
  ["pointerdown","keydown","touchend"].forEach(function(ev){document.addEventListener(ev,function(){mpKick();if(MPGEST)return;MPGEST=true;setTimeout(mpSoundApply,0);},true);});   // browsers allow sound only after the first touch or key
  setInterval(function(){var d=document.body.classList.contains("hzon");if(d!==MPDUCK){MPDUCK=d;mpSoundApply();}},400);                                   // every panel goes quiet while a call with Hamza is on
  function mpMute(p,on){p.muted=!!on;mpSave();if(p.media){p.media.muted=p.muted||MPDUCK;if(!p.muted&&p.media.paused){var r=p.media.play();if(r&&r.catch)r.catch(function(){});}}mpSync(p);}

  /* ---------- one control door for Hamza and tests ---------- */
  var MPAL={noj:["nojara","showreel","reel","نجارة","نوجارا","الشوريل"],trk:["tarek","tarik","39","my media","طارق","المحتوى الشيك","المحتوي الشيك"],unm:["unmade","unmade examples","examples","أنميد","انميد"],c2412:["2412","channel 2412","القناة"],ins:["insights media","insights panel"]};
  function mpFind(s){var raw=String(s||"").toLowerCase().replace(/\b(the|media|panel|panels|widget|screen)\b/g," ").replace(/(لوحة|بانل|شاشة)/g," ").replace(/\s+/g," ").trim(),n=mpNorm(raw);if(!raw)return null;var hit=null;
    MPDEF.forEach(function(d){if(hit)return;if(mpNorm(d.ch)===n||mpNorm(d.say)===n||(MPAL[d.id]||[]).some(function(a){return a===raw||mpNorm(a)===n&&n;}))hit=d;});return hit;}
  function mpCornerOf(t){t=" "+String(t||"").toLowerCase().replace(/[_-]+/g," ")+" ";
    var top=/\b(top|upper|up)\b|فوق/.test(t),bot=/\b(bottom|lower|down)\b|تحت/.test(t),lf=/\b(left)\b|شمال|يسار/.test(t),rt=/\b(right)\b|يمين/.test(t);
    if(/\b(tl)\b/.test(t))return "tl";if(/\b(tr)\b/.test(t))return "tr";if(/\b(bl)\b/.test(t))return "bl";if(/\b(br)\b/.test(t))return "br";
    if(/\b(cent(er|re)|middle)\b|النص|الوسط/.test(t)&&!top&&!bot&&!lf&&!rt)return "center";
    if(top&&lf)return "tl";if(top&&rt)return "tr";if(bot&&lf)return "bl";if(bot&&rt)return "br";return null;}
  var MPCN={tl:"top left",tr:"top right",bl:"bottom left",br:"bottom right",center:"centre"};
  function mpCentre(p){var r=p.el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};}
  // Hamza's hand goes to the panel and stays on it while it moves or changes
  function mpHand(p,label,pose){try{if(!p.open)return;var c=mpCentre(p);hzHandAt(c.x,c.y,label||p.def.ch,pose||"point",function(){return p.open?mpCentre(p):null;});}catch(_){}}
  function mpMove(p,c){if(!p.open)mpOpen(p.id,true);if(c!=="center"){var cur=mpOthers(p).filter(function(q){return q.corner===c;})[0];
      if(cur){var back=p.corner||mpFreeCorner(cur);if(back&&back!==c)mpToCorner(cur,back,true);else{cur.corner=null;}}}   // the panel already in that corner swaps places
    mpHand(p,p.def.ch,"pinch");mpFront(p);mpToCorner(p,c,true);setTimeout(function(){mpUnstack(p);mpSave();mpHand(p,p.def.ch,"point");},720);mpSave();return p.def.ch+" panel is moving to the "+MPCN[c]+".";}
  function mpTidy(){var open=MPDEF.map(function(d){return MP[d.id];}).filter(function(p){return p&&p.open;});open.forEach(function(p){p.corner=null;p.x=p.y=null;});
    open.forEach(function(p){var c=mpFreeCorner(p);if(c)mpToCorner(p,c,true);else mpFit(p);});mpSave();return open.length?"Media panels are back in their corners: "+open.map(function(p){return p.def.ch+" "+(MPCN[p.corner]||"free");}).join(", ")+".":"No media panel is open.";}
  function mpDefaultOpen(){["noj","trk","unm"].forEach(function(id){if(MP[id]&&!MP[id].open)mpOpen(id,true);});return mpTidy();}
  function mpState(){return MPDEF.map(function(d){var p=MP[d.id];return d.ch+": "+(p.open?"open, "+(MPCN[p.corner]||"free position")+", size "+p.size+", sound "+(p.muted?"off":"on"):"closed");}).join("; ")+".";}
  function mpVoice(name,op,item){var n=String(name||"").toLowerCase().trim(),m=n.match(/^(?:media\s+)?panels?[\s:]+(.+)$/),d=null;op=String(op||"show").toLowerCase().trim().replace(/[\s-]+/g,"_");
    if(/^(media\s+panels|panels\s+media|media_panels|all\s+media)$/.test(n)){
      if(/^(tidy|arrange|corners|reset|organi[sz]e)$/.test(op))return mpTidy();if(op==="list"||op==="state")return mpState();
      if(op==="show"||op==="open")return mpDefaultOpen();
      if(op==="mute"||op==="unmute"||op==="sound_off"||op==="sound_on"){MPDEF.forEach(function(x){mpMute(MP[x.id],op==="mute"||op==="sound_off");});return "Media panels: sound "+(op==="mute"||op==="sound_off"?"off":"on")+".";}
      MPDEF.forEach(function(x){if(op==="hide"||op==="close")mpOpen(x.id,false);});return "Media panels: "+op+".";}
    d=m?mpFind(m[1]):mpFind(n);if(!d)return "";var p=MP[d.id];if(!p)return "";
    var corner=mpCornerOf(op)||((op==="move"||op==="move_to"||op==="put"||op==="place"||op==="corner"||op==="dock")?mpCornerOf(item):null);
    if(corner)return mpMove(p,corner);
    if(op==="move"||op==="move_to"||op==="put"||op==="place"||op==="corner"||op==="dock")return "Say where: top left, top right, bottom left, bottom right or centre.";
    if(op==="show"||op==="open"){mpOpen(d.id,true);mpHand(p);return d.ch+" panel is open"+(p.corner?" in the "+MPCN[p.corner]:"")+".";}
    if(op==="hide"||op==="close"){mpHand(p);mpOpen(d.id,false);return d.ch+" panel is hidden.";}
    if(op==="toggle"){mpOpen(d.id,!p.open);return d.ch+" panel is "+(p.open?"open":"hidden")+".";}
    if(op==="front"||op==="raise"){if(!p.open)mpOpen(d.id,true);mpFront(p);mpHand(p);return d.ch+" panel is in front.";}
    if(op==="size"||op==="resize"){var z=String(item||"").toLowerCase().trim();op=/^(s|small|صغير)/.test(z)?"small":/^(l|large|big|كبير)/.test(z)?"large":/^(m|medium|normal|وسط)/.test(z)?"medium":/bigger|larger|أكبر|اكبر/.test(z)?"bigger":/smaller|أصغر|اصغر/.test(z)?"smaller":"";if(!op)return "Say the size: small, medium or large.";}
    if(op==="bigger"||op==="grow"||op==="larger"){op=p.size==="S"?"medium":"large";}else if(op==="smaller"||op==="reduce"){op=p.size==="L"?"medium":"small";}
    if(op==="small"||op==="shrink"||op==="medium"||op==="normal"||op==="large"||op==="expand"||op==="big"||op==="enlarge"){if(!p.open)mpOpen(d.id,true);var zz=(op==="small"||op==="shrink")?"S":(op==="medium"||op==="normal")?"M":"L";
      mpHand(p,d.ch,"pinch");mpSize(p,zz);setTimeout(function(){mpHand(p,d.ch,"point");},500);return d.ch+" is "+(zz==="S"?"small":zz==="M"?"medium":"large")+".";}
    if(op==="next"||op==="prev"||op==="previous"){mpHand(p);mpGo(p,p.i+(op==="next"?1:-1));return d.ch+": "+(p.i+1)+" / "+p.items.length;}
    if(op==="play"||op==="pause"){mpHand(p);if(p.media&&(op==="play")===p.media.paused)mpPlayToggle(p);return d.ch+": "+op+".";}
    if(op==="mute"||op==="unmute"||op==="sound_off"||op==="sound_on"){var off=op==="mute"||op==="sound_off";mpHand(p);mpMute(p,off);return d.ch+": sound "+(off?"off":"on")+(!off&&MPDUCK?" (it plays again when the call ends)":"")+".";}
    if(op==="list")return d.ch+": "+(p.items.length?p.items.map(function(x,k){return (k+1)+". "+x.name;}).join(", "):"no media yet");
    if(op==="state")return mpState();
    return "Unknown op "+op+" for "+d.ch+".";}
  /* typed commands, English and Masri: "move tarek top left", "nojara bottom right", "make unmade large", "tarek smaller", "mute tarek", "tidy panels" */
  function mpText(t){var s=String(t||"").toLowerCase().replace(/[.!؟?]+$/,"").replace(/\s+/g," ").trim(),m,d,c;if(!s||s.length>80)return null;
    if(/^(tidy|arrange|reset|organi[sz]e)( up)?( the)?( media)? panels$|^panels (to|in)( their)? corners$|^(رتّب|رتب|ظبّط|ظبط)\s+(اللوحات|البانلز|الميديا)$/.test(s))return mpTidy();
    if(/^(open|show)( the)?( three| 3| all)? media panels$|^(افتح|وريني)\s+(لوحات الميديا|الميديا كلها)$/.test(s))return mpDefaultOpen();
    if((m=s.match(/^(?:move|put|send|place|dock|حط|حرّك|حرك|انقل|ودّي|ودي)\s+(.+?)\s+(?:to\s+|in\s+|at\s+)?(?:the\s+)?((?:top|bottom|upper|lower|up|down|cent(?:er|re)|middle|فوق|تحت|النص|الوسط).*)$/))||(m=s.match(/^(.+?)\s+(?:to\s+|in\s+|at\s+)?(?:the\s+)?((?:top|bottom|upper|lower)\s+(?:left|right)|cent(?:er|re)|فوق\s+(?:شمال|يمين)|تحت\s+(?:شمال|يمين))$/))){
      d=mpFind(m[1]);c=mpCornerOf(m[2]);if(d&&c)return mpMove(MP[d.id],c);}
    if((m=s.match(/^(?:make\s+)?(.+?)\s+(small|medium|large|big|bigger|smaller|larger|صغير|وسط|كبير|أكبر|اكبر|أصغر|اصغر)$/))){d=mpFind(m[1]);if(d)return mpVoice(d.say,"size",m[2]);}
    if((m=s.match(/^(كبّر|كبر|صغّر|صغر|enlarge|shrink)\s+(.+)$/))){d=mpFind(m[2]);if(d)return mpVoice(d.say,/كب|enlarge/.test(m[1])?"bigger":"smaller");}
    if((m=s.match(/^(mute|unmute|اكتم|سكّت|سكت)\s+(.+)$/))){d=mpFind(m[2]);if(d)return mpVoice(d.say,m[1]==="unmute"?"unmute":"mute");}
    if((m=s.match(/^(?:sound on|turn on sound|unmute|شغّل صوت|شغل صوت)\s+(?:for\s+|on\s+)?(.+)$/))){d=mpFind(m[1]);if(d)return mpVoice(d.say,"unmute");}
    if((m=s.match(/^(open|show|close|hide|افتح|وريني|اقفل|اخفي)\s+(.+)$/))&&/panel|لوحة|بانل|unmade|nojara|2412|نجارة|انميد|أنميد/.test(m[2])){d=mpFind(m[2]);if(d&&d.id!=="ins")return mpVoice(d.say,/open|show|افتح|وريني/.test(m[1])?"show":"hide");}
    return null;}
  addEventListener("resize",function(){MPDEF.forEach(function(d){var p=MP[d.id];if(p&&p.open)mpFit(p);});MPDEF.forEach(function(d){var p=MP[d.id];if(p&&p.open)mpUnstack(p);});});
  document.addEventListener("visibilitychange",function(){if(!document.hidden)return;MPDEF.forEach(function(d){var p=MP[d.id];if(p&&p.media&&p.media.pause)p.media.pause();});});
  try{window.__cerebro=window.__cerebro||{};window.__cerebro.mpanel=mpVoice;window.__cerebro.mp=MP;window.__cerebro.mpText=mpText;window.__cerebro.mpFeed=mpOverview;window.__cerebro.mpState=mpState;}catch(e){}

  /* v2.1 a media panel never covers a work panel: while an agent card, an HQ panel, the agent chat, the references, a world station, the Hamza chat
     or the Workspace needs the same patch of screen, the media panel there steps aside (hidden and paused) and comes back when that panel closes. */
  var MPYSEL="#acard.show,.mw.hq:not(.off),#wsChat.show,#envph.show,#hzw.show,#wsKs,#wsKt,#wsB.has .wsbc,#wsmSheet.on,#lightbox.show,#mwfs,#rvq.show";
  function mpYield(){var blocks=[];try{[].forEach.call(document.querySelectorAll(MPYSEL),function(el){if(el.closest(".mp"))return;var cs=getComputedStyle(el);if(cs.display==="none"||cs.visibility==="hidden"||parseFloat(cs.opacity||"1")<.2)return;
        var r=el.getBoundingClientRect();if(r.width>40&&r.height>40)blocks.push({x:r.left,y:r.top,w:r.width,h:r.height});});
      if(document.body.classList.contains("refson")){var rf=document.getElementById("refs"),rr=rf&&rf.getBoundingClientRect();if(rr&&rr.width>40)blocks.push({x:rr.left,y:rr.top,w:rr.width,h:rr.height});}}catch(_){}
    var intro=document.body.classList.contains("jyfilm");   // the introduction film hides every media panel (and pauses its video)
    MPDEF.forEach(function(d){var p=MP[d.id];if(!p||!p.open||p.x==null)return;var me=mpRect(p),hit=intro||blocks.some(function(b){return me.x<b.x+b.w&&b.x<me.x+me.w&&me.y<b.y+b.h&&b.y<me.y+me.h;});
      if(hit===!!p.away)return;p.away=hit;p.el.classList.toggle("away",hit);var v=p.media;
      if(v&&v.pause){if(hit){p.wasPlaying=!v.paused;try{v.pause();}catch(_){}}else if(p.wasPlaying){var r=v.play();if(r&&r.catch)r.catch(function(){});}}});}
  setInterval(function(){try{mpYield();}catch(_){}},350);
  // build every panel, restore the layout (first run: NOJARA, Tarek and UNMADE Examples open in their corners), then the launcher
  (function(){var saved=mpLoad(),first=!Object.keys(saved).length,small=innerWidth<=768;
    if(first)MPDEF.forEach(function(d){saved[d.id]={open:!!d.corner&&!small};});
    if(small)MPDEF.forEach(function(d){saved[d.id]=Object.assign({},saved[d.id]||{},{open:false});});
    MPDEF.forEach(function(d,k){mpBuild(d,k,saved[d.id]||{});});mpLauncher();
    MPDEF.forEach(function(d){var p=MP[d.id];p.el.classList.toggle("on",p.open);mpCount(p);if(p.open){mpFit(p);mpShow(p);}});
    MPDEF.forEach(function(d){var p=MP[d.id];if(p.open)mpUnstack(p);});mpChips();
    try{var l0=hzLocal;hzLocal=function(t){var r=null;try{r=mpText(t);}catch(_){}return r||l0(t);};window.__hamza=window.__hamza||{};window.__hamza.local=hzLocal;}catch(_){}
    try{var s0=srPanelEl;srPanelEl=function(id){var d=null;try{d=mpFind(String(id||"").replace(/^(media\s+)?panels?[\s:]+/i,""));}catch(_){}if(d&&MP[d.id]&&MP[d.id].open)return MP[d.id].el;if(/^(media[\s_]+panels|panels[\s_]+media|all[\s_]+media)$/i.test(String(id||"").trim())){var o=MPDEF.map(function(x){return MP[x.id];}).filter(function(q){return q&&q.open;})[0];if(o)return o.el;}return s0(id);};}catch(_){}
  })();
