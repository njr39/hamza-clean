  /* ================= v1.45 MEDIA PANELS: four separate draggable portfolio channels (Wasla, 19 Nov 2026) =================
     Tarek's order, 19 Nov 2026: four independent panels, each bound to one portfolio/ folder, mounted at the viewport root
     (#hud-root, else document.body), never inside the Workspace. Free drag anywhere (pointer capture, clamped to the live viewport),
     z-index 9200+ with bring-to-front, S / M / L sizes on a locked 16:9 stage, own playlist controls, layout kept in
     localStorage "hamza_media_panels_v1" as { open, x, y, size, index } per panel. A compact launcher "Media Panels" opens, hides
     or raises each one. Hamza reaches them through cerebroWidget(): "channel 2412", "unmade examples", "panel insights", "media panels".
     The two older docked widgets (#mwrail) are untouched. Media is muted on start (browsers require it); Unmute is one tap.
     Nothing here approves, sends or publishes. */
  var MPDEF=[{id:"c2412",ch:"Channel 2412",key:"channel2412",say:"channel 2412"},{id:"ins",ch:"Insights",key:"insights",say:"insights"},
    {id:"noj",ch:"NOJARA",key:"nojara",say:"nojara"},{id:"unm",ch:"UNMADE Examples",key:"unmadeexamples",say:"unmade examples"}];
  var MPK="hamza_media_panels_v1",MPSZ={S:"240px",M:"300px",L:"300px"},MP={},MPZ=42,MPREDUCE=false;
  try{MPREDUCE=!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches);}catch(e){}
  var MPIC={prev:'<path d="M15 5l-7 7 7 7"/>',next:'<path d="M9 5l7 7-7 7"/>',play:'<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
    pause:'<path d="M8 5v14M16 5v14"/>',snd:'<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
    mute:'<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/><path d="M15 9.5l5 5M20 9.5l-5 5"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',
    grid:'<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 9h16"/>'};
  function mpSvg(p){return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';}
  function mpNorm(s){return String(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");}
  function mpRoot(){return document.getElementById("hud-root")||document.body;}
  function mpBuzz(){try{if(typeof bnHap!=="undefined"&&bnHap)bnHap.tap();else if(navigator.vibrate)navigator.vibrate(8);}catch(e){}}
  function mpLoad(){var o=null;try{o=JSON.parse(localStorage.getItem(MPK)||"null");}catch(e){}return o&&typeof o==="object"?o:{};}
  function mpSave(){var o={};MPDEF.forEach(function(d){var p=MP[d.id];if(p)o[d.id]={open:!!p.open,x:p.x,y:p.y,size:p.size,index:p.i};});try{localStorage.setItem(MPK,JSON.stringify(o));}catch(e){}}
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
      size:(saved.size==="S"||saved.size==="L")?saved.size:"M",muted:true,media:null};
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
    h.addEventListener("pointermove",function(e){if(!d||e.pointerId!==d.id)return;if(!d.mv&&Math.abs(e.clientX-d.sx)+Math.abs(e.clientY-d.sy)<4)return;d.mv=true;p.el.classList.add("grab");mpPlace(p,e.clientX-d.dx,e.clientY-d.dy);});
    var end=function(e){if(!d)return;var tap=!d.mv;d=null;p.el.classList.remove("grab");try{h.releasePointerCapture(e.pointerId);}catch(_){}
      if(tap){p.el.classList.add("ctl");clearTimeout(p.ct);p.ct=setTimeout(function(){p.el.classList.remove("ctl");},3500);}   // tap/touch reveals the controls
      mpSave();};
    h.addEventListener("pointerup",end);h.addEventListener("pointercancel",end);}
  function mpPlace(p,x,y){var r=p.el.getBoundingClientRect(),w=r.width||280,hh=r.height||200,vw=document.documentElement.clientWidth||innerWidth,vh=innerHeight;
    var mob=vw<=768&&document.body.classList.contains("wsm"),yt=mob?60:96,yb=mob?76:96;
    if(vw>1100){var rail=Math.min(300,vw*.22);x=Math.max(16,Math.min(16,rail-w));}
    x=Math.max(0,Math.min(Math.max(0,vw-w),x));y=Math.max(yt,Math.min(Math.max(yt,vh-Math.min(hh,vh)-yb),y));
    p.x=Math.round(x);p.y=Math.round(y);p.el.style.left=p.x+"px";p.el.style.top=p.y+"px";}
  function mpDefaultPos(p,k){var n=MPDEF.filter(function(d){var q=MP[d.id];return q&&q.open&&q!==p;}).length;
    return {x:16,y:96+n*Math.min(210,innerHeight*.23)};}
  function mpFit(p){if(!p.open)return;var k=MPDEF.indexOf(p.def),q=mpDefaultPos(p,k);if(p.x==null||p.y==null){p.x=q.x;p.y=q.y;}mpPlace(p,p.x,p.y);}
  function mpFront(p){MPZ+=1;if(MPZ>55)MPZ=42;p.el.style.zIndex=String(MPZ);MP.__top=p.id;
    MPDEF.forEach(function(d){var q=MP[d.id];if(q)q.el.classList.toggle("top",q===p);});mpChips();}

  /* ---------- size ---------- */
  function mpApplySize(p){p.el.style.width=MPSZ[p.size];p.el.querySelectorAll(".mpsz button").forEach(function(b){var on=b.getAttribute("data-z")===p.size;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on?"true":"false");});}
  function mpSize(p,z){if(!MPSZ[z])return;p.size=z;mpApplySize(p);requestAnimationFrame(function(){mpFit(p);mpSave();});}

  /* ---------- open / hide ---------- */
  function mpOpen(id,on){var p=MP[id];if(!p)return false;p.open=!!on;p.el.classList.toggle("on",p.open);
    if(p.open){mpFit(p);mpFront(p);mpShow(p);requestAnimationFrame(function(){mpFit(p);});}else{mpKill(p);MP[id].el.classList.remove("top");}
    mpChips();mpSave();return true;}
  function mpChips(){var l=document.getElementById("mpl");if(!l)return;MPDEF.forEach(function(d){var b=l.querySelector('[data-p="'+d.id+'"]'),p=MP[d.id];if(!b||!p)return;
    b.classList.toggle("on",p.open);b.classList.toggle("top",p.open&&MP.__top===d.id);b.setAttribute("aria-pressed",p.open?"true":"false");});
    var n=MPDEF.filter(function(d){return MP[d.id]&&MP[d.id].open;}).length,c=l.querySelector(".mplt em");if(c)c.textContent=n?String(n):"";}
  function mpLauncher(){var l=document.createElement("div");l.id="mpl";l.setAttribute("role","group");l.setAttribute("aria-label","Media Panels");
    l.innerHTML='<button type="button" class="mplt" aria-expanded="false" aria-haspopup="true">'+mpSvg(MPIC.grid)+'<span>Media Panels</span><em></em></button><div class="mplc" role="group"></div>';
    var c=l.querySelector(".mplc");MPDEF.forEach(function(d){var b=document.createElement("button");b.type="button";b.setAttribute("data-p",d.id);b.textContent=d.ch;
      b.title=L("Open, raise or hide ","افتح أو قدّم أو اخفي ")+d.ch;
      b.onclick=function(){mpBuzz();var p=MP[d.id];if(!p)return;if(!p.open)mpOpen(d.id,true);else if(MP.__top!==d.id)mpFront(p);else mpOpen(d.id,false);};c.append(b);});
    var t=l.querySelector(".mplt");t.onclick=function(){var on=!l.classList.contains("open");l.classList.toggle("open",on);t.setAttribute("aria-expanded",on?"true":"false");};
    ["pointerdown","pointermove","wheel","touchstart","touchmove","mousedown"].forEach(function(ev){l.addEventListener(ev,function(e){e.stopPropagation();},{passive:true});});
    document.addEventListener("pointerdown",function(e){if(l.classList.contains("open")&&!(e.target.closest&&e.target.closest("#mpl"))){l.classList.remove("open");t.setAttribute("aria-expanded","false");}});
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
  function mpShow(p){mpKill(p);mpCount(p);var box=p.el.querySelector(".mpm"),n=p.items.length,it=p.items[p.i],pp=p.el.querySelector(".pp"),mt=p.el.querySelector(".mt");
    box.classList.toggle("none",!n);
    if(!n){var em=document.createElement("div");em.className="empty";em.textContent=p.missing?L("The folder portfolio/"+p.def.ch+" is not reported by the brain yet.","الفولدر portfolio/"+p.def.ch+" لسه مش ظاهر من الـ brain."):L("No media yet. Drop files into portfolio/"+p.def.ch+".","مفيش ميديا لسه. حط ملفات في portfolio/"+p.def.ch+".");
      box.append(em);pp.disabled=mt.disabled=true;mpSync(p);return;}
    pp.disabled=false;var poster=it.poster?mpUrl(it.poster):(it.kind==="image"?mpUrl(it.url):"");
    if(it.kind==="video"||it.kind==="audio"){var v=document.createElement(it.kind==="audio"?"audio":"video");v.muted=p.muted;v.defaultMuted=p.muted;v.autoplay=true;v.preload="auto";
      if(it.kind==="video"){v.playsInline=true;v.setAttribute("playsinline","");v.setAttribute("webkit-playsinline","");if(poster)v.poster=poster;}
      v.loop=n<2;v.src=mpUrl(it.web||it.url);v.onended=function(){if(n>1&&MP[p.id].media===v)mpGo(p,p.i+1);};
      v.onplay=v.onpause=v.onvolumechange=function(){mpSync(p);};v.onerror=function(){mpSync(p);};
      if(it.kind==="audio"){var ph=document.createElement("div");ph.className="ph";ph.textContent="AUDIO";box.append(ph);}
      box.append(v);p.media=v;mt.disabled=false;var pr=v.play();if(pr&&pr.catch)pr.catch(function(){mpSync(p);});}
    else{var im=document.createElement("img");im.alt=it.name||"";im.decoding="async";im.src=mpUrl(it.url);box.append(im);mt.disabled=true;pp.disabled=true;}
    mpSync(p);}
  function mpSync(p){var v=p.media,pp=p.el.querySelector(".pp"),mt=p.el.querySelector(".mt"),playing=!!(v&&!v.paused&&!v.ended);
    pp.innerHTML=mpSvg(playing?MPIC.pause:MPIC.play);pp.setAttribute("aria-label",playing?"Pause":"Play");pp.setAttribute("aria-pressed",playing?"true":"false");
    mt.innerHTML=mpSvg(p.muted?MPIC.mute:MPIC.snd);mt.setAttribute("aria-label",p.muted?"Unmute":"Mute");mt.setAttribute("aria-pressed",p.muted?"true":"false");}
  function mpPlayToggle(p){var v=p.media;if(!v)return;if(v.paused){var r=v.play();if(r&&r.catch)r.catch(function(){});}else v.pause();mpSync(p);}
  function mpMute(p,on){p.muted=!!on;if(p.media){p.media.muted=p.muted;if(!p.muted&&p.media.paused){var r=p.media.play();if(r&&r.catch)r.catch(function(){});}}mpSync(p);}

  /* ---------- one control door for Hamza and tests ---------- */
  function mpFind(s){s=mpNorm(s);if(!s)return null;var hit=null;MPDEF.forEach(function(d){if(!hit&&(mpNorm(d.ch)===s||mpNorm(d.say)===s||(d.id==="c2412"&&s==="2412")||(d.id==="unm"&&s==="unmade")))hit=d;});return hit;}
  function mpVoice(name,op,item){var n=String(name||"").toLowerCase().trim(),m=n.match(/^(?:media\s+)?panels?[\s:]+(.+)$/),d=null;
    if(/^(media\s+panels|panels\s+media)$/.test(n)){MPDEF.forEach(function(x){if(op==="show"||op==="open")mpOpen(x.id,true);else if(op==="hide"||op==="close")mpOpen(x.id,false);});return "Media panels: "+op+".";}
    d=m?mpFind(m[1]):mpFind(n);if(!d)return "";var p=MP[d.id];if(!p)return "";op=String(op||"show").toLowerCase().replace(/\s+/g,"_");
    if(op==="show"||op==="open"){mpOpen(d.id,true);return d.ch+" panel is open.";}
    if(op==="hide"||op==="close"){mpOpen(d.id,false);return d.ch+" panel is hidden.";}
    if(op==="toggle"){mpOpen(d.id,!p.open);return d.ch+" panel is "+(p.open?"open":"hidden")+".";}
    if(op==="front"||op==="raise"){if(!p.open)mpOpen(d.id,true);mpFront(p);return d.ch+" panel is in front.";}
    if(op==="small"||op==="shrink"){mpSize(p,"S");return d.ch+" is small.";}if(op==="medium"||op==="normal"){mpSize(p,"M");return d.ch+" is medium.";}
    if(op==="large"||op==="expand"||op==="big"||op==="enlarge"){if(!p.open)mpOpen(d.id,true);mpSize(p,"L");return d.ch+" is large.";}
    if(op==="next"||op==="prev"||op==="previous"){mpGo(p,p.i+(op==="next"?1:-1));return d.ch+": "+(p.i+1)+" / "+p.items.length;}
    if(op==="play"||op==="pause"){if(p.media&&(op==="play")===p.media.paused)mpPlayToggle(p);return d.ch+": "+op+".";}
    if(op==="mute"||op==="unmute"){mpMute(p,op==="mute");return d.ch+": "+op+"d.";}
    if(op==="list")return d.ch+": "+(p.items.length?p.items.map(function(x,k){return (k+1)+". "+x.name;}).join(", "):"no media yet");
    return "Unknown op "+op+" for "+d.ch+".";}
  addEventListener("resize",function(){MPDEF.forEach(function(d){var p=MP[d.id];if(p&&p.open)mpFit(p);});});
  document.addEventListener("visibilitychange",function(){if(!document.hidden)return;MPDEF.forEach(function(d){var p=MP[d.id];if(p&&p.media&&p.media.pause)p.media.pause();});});
  try{window.__cerebro=window.__cerebro||{};window.__cerebro.mpanel=mpVoice;window.__cerebro.mp=MP;}catch(e){}

  // build all four now (hidden unless last left open), restore layout, then launcher
  (function(){var saved=mpLoad();if(innerWidth<=768)MPDEF.forEach(function(d){saved[d.id]=Object.assign({},saved[d.id]||{},{open:false});});
    MPDEF.forEach(function(d,k){mpBuild(d,k,saved[d.id]||{});});mpLauncher();
    MPDEF.forEach(function(d){var p=MP[d.id];p.el.classList.toggle("on",p.open);mpCount(p);if(p.open){mpFit(p);mpShow(p);}});mpChips();})();
