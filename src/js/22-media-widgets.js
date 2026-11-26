  /* ================= v1.22 MEDIA WIDGETS =================
     Two widgets on the left, each with its own layout:
       SHOWREEL (portfolio/NOJARA): cinema player + thumbnail strip, auto-advances film to film.
       TAREK     (portfolio/Tarek):  portrait frame + inspector + story bars, auto-swipes.
     Movable (drag the header, double-click it to put it back), minimise, hide (bring back from More),
     play opens the full-screen player. Hamza and the brain drive every widget through hamzaWidget() (23-hq-panels.js). */
  var MWDEF={pfw:{ch:"NOJARA",ms:9000,label:"الإذاعة والتلفزيون"},mdw:{ch:"Tarek",ms:6500,label:"المحتوي الشيك"}},MW={},MWFS={id:null,i:0};
  var IC={film:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4"/></svg>',
    me:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c1.3-3.6 4.2-5.4 7.5-5.4s6.2 1.8 7.5 5.4"/></svg>',
    play:'<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>',
    fs:'<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    min:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 12h12"/></svg>',
    max:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 15l6-6 6 6"/></svg>',
    x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg>'};
  function mwUrl(u){return u?withT(BASE+u):"";}
  function mwPoster(it){return it.poster?mwUrl(it.poster):(it.kind==="image"?mwUrl(it.url):"");}
  function mwTime(s){if(!s&&s!==0)return "";s=Math.round(s);return ("0"+Math.floor(s/60)).slice(-2)+":"+("0"+s%60).slice(-2);}
    function mwIsSheet(){return innerWidth<=640||(innerWidth<=1100&&innerHeight>innerWidth);}

  function mwRail(){var r=document.getElementById("mwrail");if(r)return r;r=document.createElement("div");r.id="mwrail";r.setAttribute("role","group");r.setAttribute("aria-label","Media");document.body.append(r);return r;}
  function mwBuild(id){
    var d=MWDEF[id],el=document.createElement("section"),reel=id==="pfw";
    el.id=id;el.className="mw "+(reel?"mw-reel":"mw-insp");el.setAttribute("aria-label",reel?"الإذاعة والتلفزيون":"المحتوي الشيك");
    // v1.25 one full-bleed frame: the media fills it, plays muted by itself and moves on; no names, types or durations
    el.innerHTML='<header class="mwh"><span class="ic">'+(reel?IC.film:IC.me)+'</span><div class="tt"><b dir="rtl">'+(reel?"الإذاعة والتلفزيون":"المحتوي الشيك")+'</b><span class="sub">'+(reel?"NOJARA":"Tarek")+'</span></div>'+
        '<button type="button" class="mwb ex" title="'+L("Expand","كبّر")+'" aria-pressed="false">'+IC.fs+'</button><button type="button" class="mwb mn" title="'+L("Minimise","صغّر")+'">'+IC.min+'</button><button type="button" class="mwb x" title="'+L("Hide (bring it back from Panels)","اخفي (رجّعها من اللوحات)")+'">'+IC.x+'</button></header>'+
      '<div class="mwbody"><div class="scr" role="button" tabindex="0" aria-label="'+L("Play full screen","شغّل على الشاشة كلها")+'"><div class="slides"></div><div class="seg" aria-hidden="true"></div></div></div>';
    mwRail().append(el);   // Phase 0: both panels live in one fixed viewport rail, never inside the Workspace
    ["wheel","touchstart","touchmove","pointerdown","pointermove","pointerup","mousedown"].forEach(function(ev){el.addEventListener(ev,function(e){e.stopPropagation();},{passive:true});});   // never reach the 3D canvas
    var st=(lsGet("cerebro.mw")||{})[id]||{};
    var w=MW[id]={id:id,el:el,items:[],i:0,sig:"",hidden:st.p21?!!st.hidden:true   /* v2.1: the Tarek media panel (33-media-panels.js) replaces the docked Tarek widget; it stays available from Panels */,min:id==="mdw"?false:(st.p0?!!st.min:false),moved:false,x:null,y:null,paused:false,hover:false,t:null,t0:0,ms:d.ms,sheet:false,autoMin:false,audioUnlocked:false};
    el.querySelector(".mn").onclick=function(){mwMin(id,!w.min);};
    el.querySelector(".ex").onclick=function(){mwBig(id,!w.big);};
    el.querySelector(".x").onclick=function(){mwShow(id,false);};
    el.querySelector(".scr").addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();mwFs(id,w.i,true);}});
    el.addEventListener("pointerenter",function(e){if(e.pointerType==="mouse"){w.hover=true;mwPause(id);}});
    el.addEventListener("pointerleave",function(e){if(e.pointerType==="mouse"){w.hover=false;mwSched(id);}});
    // swipe the media left / right
    var sw=el.querySelector(".scr"),sx=null;
    sw.addEventListener("pointerdown",function(e){if(e.target.closest("button"))return;sx={x:e.clientX,y:e.clientY};});
    sw.addEventListener("pointerup",function(e){if(!sx)return;var dx=e.clientX-sx.x,dy=e.clientY-sx.y;sx=null;
      if(Math.abs(dx)>36&&Math.abs(dx)>Math.abs(dy))mwGo(id,w.i+(dx<0?1:-1),true);else if(Math.abs(dx)<8&&Math.abs(dy)<8)mwFs(id,w.i,true);});
    mwDrag(w);
    return w;
  }

  function mwDrag(w){var h=w.el.querySelector(".mwh"),d=null;return;   // Phase 0: docked in the rail, not draggable
    h.addEventListener("pointerdown",function(e){if(e.button!==0||e.target.closest("button")||w.sheet)return;var r=w.el.getBoundingClientRect();
      d={dx:e.clientX-r.left,dy:e.clientY-r.top,x0:e.clientX,y0:e.clientY,on:false};h.setPointerCapture(e.pointerId);});
    h.addEventListener("pointermove",function(e){if(!d)return;if(!d.on&&Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<5)return;
      if(!d.on){d.on=true;w.el.classList.add("grab");}w.moved=true;mwPlace(w,e.clientX-d.dx,e.clientY-d.dy);userInput();});
    h.addEventListener("pointerup",function(){if(d&&d.on){w.el.classList.remove("grab");mwSave();mwLayout();}d=null;});
    h.addEventListener("dblclick",function(e){if(e.target.closest("button"))return;w.moved=false;w.x=w.y=null;mwSave();mwLayout();});}
  function mwPlace(w,x,y){var r=w.el.getBoundingClientRect();x=Math.max(4,Math.min(innerWidth-Math.min(r.width,140),x));y=Math.max(4,Math.min(innerHeight-48,y));
    w.x=x;w.y=y;w.el.style.left=x+"px";w.el.style.top=y+"px";}
  function mwSave(){var o={};Object.keys(MW).forEach(function(id){var w=MW[id];o[id]={p0:1,p21:1,hidden:w.hidden,min:w.min,x:null,y:null};});lsSet("cerebro.mw",o);}

  /* ---------- content ---------- */
  function mwOverview(ch){ch=ch||{};Object.keys(MWDEF).forEach(function(id){var w=MW[id]||mwBuild(id),c=ch[MWDEF[id].ch]||{items:[],missing:true};
    var items=(c.items||[]).slice(0,40),sig=JSON.stringify(items.map(function(x){return [x.url,x.poster,x.web,x.dur];}));
    if(sig===w.sig)return;var keep=w.items[w.i]&&w.items[w.i].url;w.sig=sig;w.items=items;
    w.i=Math.max(0,items.findIndex(function(x){return x.url===keep;}));mwRender(id);});
    mwMenu();mwLayout();}
  function mwSlide(it,on){var s=document.createElement("div");s.className="sl";var p=mwPoster(it);
    s.innerHTML=p?'<img alt="" decoding="async" loading="lazy">':'<div class="ph">'+(it.kind==="video"?"VIDEO":"IMAGE")+'</div>';
    if(p)s.querySelector("img").src=p;return s;}
  function mwRender(id){var w=MW[id],el=w.el,reel=id==="pfw",n=w.items.length;
    var body=el.querySelector(".mwbody"),sl=el.querySelector(".slides");
    body.classList.toggle("none",!n);var em=body.querySelector(".empty");
    if(!n){if(!em){em=document.createElement("div");em.className="empty";body.prepend(em);}
      em.textContent=reel?L("No films yet. Drop videos or images into portfolio/NOJARA in the Hamza folder on the Mac; they appear here by themselves.","لسه مفيش أفلام. حط فيديوهات أو صور في portfolio/NOJARA في فولدر همزة على الماك."):L("Nothing yet. Drop your videos or photos into portfolio/Tarek in the Hamza folder on the Mac.","لسه مفيش حاجة. حط الفيديوهات أو الصور في portfolio/Tarek على الماك.");
      Array.prototype.forEach.call(body.children,function(c){if(c!==em)c.style.display="none";});return;}
    if(em)em.remove();Array.prototype.forEach.call(body.children,function(c){c.style.display="";});
    sl.innerHTML="";w.items.forEach(function(it){sl.append(mwSlide(it));});
    var sg=el.querySelector(".seg");sg.innerHTML="";w.items.forEach(function(){var i=document.createElement("i");i.innerHTML="<u></u>";sg.append(i);});
    mwGo(id,w.i,false,true);}
  function mwGo(id,i,user,force){var w=MW[id],n=w.items.length;if(!n)return;i=((i%n)+n)%n;w.i=i;var el=w.el,it=w.items[i];
    var sls=el.querySelectorAll(".sl");    Array.prototype.forEach.call(sls,function(s,k){var was=s.classList.contains("on");s.classList.toggle("on",k===i);s.classList.toggle("out",was&&k!==i);
      var v=s.querySelector("video");if((k!==i||w.hidden||w.min)&&v){v.pause();v.remove();}});
    // Tarek's visible panel tries audible inline autoplay; browser policy failures retry on the next user gesture.
    var cur=sls[i];if(cur&&it.kind==="video"&&!w.hidden&&!w.min&&!cur.querySelector("video")){var v=document.createElement("video"),tarek=id==="mdw";v.muted=tarek?!soundOn:true;v.defaultMuted=v.muted;v.autoplay=true;v.playsInline=true;
      if(v.muted)v.setAttribute("muted","");v.setAttribute("autoplay","");v.setAttribute("playsinline","");v.setAttribute("webkit-playsinline","");v.loop=n<2;
      v.preload="auto";v.src=mwUrl(it.web||it.url);if(it.poster)v.poster=mwUrl(it.poster);
      v.onplay=function(){if(tarek)w.el.classList.remove("audio-blocked");};v.onerror=function(){if(tarek)w.el.classList.add("audio-blocked");};
      v.onended=function(){if(n>1&&!w.paused&&!w.hover&&MW[id].i===i)mwGo(id,i+1);};
      cur.append(v);var pp=v.play();if(pp&&pp.catch)pp.catch(function(){if(tarek)w.el.classList.add("audio-blocked");mwMutedPlay(v);});   // 26 Nov: a refused audible start plays muted at once; sound comes back on the next tap (mwAudioResume)
      mwWatch(v,id,i);}
    Array.prototype.forEach.call(el.querySelectorAll(".seg i"),function(s,k){s.classList.toggle("done",k<i);var u=s.querySelector("u");u.style.transition="none";u.style.width=k<i?"100%":"0";});
    if(user){w.paused=true;clearTimeout(w.rt);w.rt=setTimeout(function(){w.paused=false;mwSched(id);},12000);userInput();}
    mwSched(id);}
  /* 26 Nov 2026 fix: a panel never stays frozen. Refused sound: play muted. Still not playing after 3 s (slow link, a stalled load): reload once, muted. */
  function mwMutedPlay(v){try{v.muted=true;v.defaultMuted=true;v.setAttribute("muted","");var q=v.play();if(q&&q.catch)q.catch(function(){});}catch(_){}}
  function mwWatch(v,id,i){var tries=0;var chk=function(){var w=MW[id];if(!v.isConnected||!w||w.hidden||w.min||MW[id].i!==i||w.paused)return;
      if(!v.paused&&v.readyState>=2)return;if(tries++>=2){w.el.classList.add("audio-blocked");return;}
      try{if(v.readyState<2){var t=v.currentTime;v.load();if(t)v.currentTime=t;}}catch(_){}mwMutedPlay(v);setTimeout(chk,3000);};
    setTimeout(chk,3000);}
  function mwBarEl(w){return w.el.querySelectorAll(".seg i u")[w.i];}
  function mwPause(id){var w=MW[id];clearTimeout(w.t);var u=mwBarEl(w);if(u){var cw=getComputedStyle(u).width;u.style.transition="none";u.style.width=cw;}}
  function mwSched(id){var w=MW[id];clearTimeout(w.t);var u=mwBarEl(w);
    if(!w.items.length||w.hidden||w.min||w.paused||w.hover||MWFS.id||w.el.classList.contains("nofit")||document.hidden){return;}
    var it=w.items[w.i],ms=it.kind==="video"?(it.dur?Math.max(4000,Math.min(60000,it.dur*1000+400)):20000):w.ms;if(w.items.length<2)ms=0;
    if(u){u.style.transition="none";u.style.width="0";u.offsetWidth;if(ms){u.style.transition="width "+ms+"ms linear";u.style.width="100%";}}
    if(ms)w.t=setTimeout(function(){mwGo(id,w.i+1);},ms);}
  document.addEventListener("visibilitychange",function(){Object.keys(MW).forEach(function(id){document.hidden?mwPause(id):mwSched(id);});});

  /* ---------- show / hide / minimise ---------- */
  function mwShow(id,on){var w=MW[id];if(!w)return;
    w.hidden=!on;w.sheetOpen=on;   // Phase 0: same rule on every screen size, the rail docks both panels
    if(on&&w.min)w.min=false;mwSave();mwMenu();mwLayout();mwGo(id,w.i);}
  function mwAudioResume(){var w=MW.mdw;if(!w)return;w.audioUnlocked=true;
    var full=$("mwfs"),v=MWFS.id==="mdw"&&full?full.querySelector("video"):null;
    if(!v)v=w.el.querySelector("video");if(!v)return;
    v.muted=!soundOn;v.defaultMuted=v.muted;if(!v.muted)v.removeAttribute("muted");
    var p=v.play();if(p&&p.catch)p.catch(function(){w.el.classList.add("audio-blocked");});}
  function mwAudioSetMuted(muted){var w=MW.mdw,v=w&&w.el.querySelector("video"),full=$("mwfs"),fv=MWFS.id==="mdw"&&full?full.querySelector("video"):null;
    [v,fv].forEach(function(media){if(!media)return;var wasMuted=media.muted;media.muted=!!muted;media.defaultMuted=media.muted;
      if(!media.muted)media.removeAttribute("muted");else media.setAttribute("muted","");
      if(wasMuted&&!media.muted&&media.paused&&!(MWFS.id==="mdw"&&media===v)){var p=media.play();if(p&&p.catch)p.catch(function(){if(w)w.el.classList.add("audio-blocked");});}});}
  try{window.CerebroTarekMediaUnlock=mwAudioResume;window.CerebroTarekMediaSetMuted=mwAudioSetMuted;}catch(e){}
  function mwMin(id,on){var w=MW[id];w.min=on;w.autoMin=false;mwSave();mwLayout();if(!on)mwGo(id,w.i);else mwPause(id);}
  function mwMenu(){try{hqLauncherSync();}catch(e){}}   // v1.25 widgets are switched from the one Panels launcher, not the menu

  /* ---------- layout: a column under LIVE on wide screens, one sheet at a time on iPad portrait and phone ---------- */
  function mwVis(el){if(!el)return false;var cs=getComputedStyle(el);if(cs.display==="none"||cs.visibility==="hidden"||+cs.opacity<.05)return false;var r=el.getBoundingClientRect();return r.height>4&&r.width>4;}
  // v1.26 expand: the widget grows to a large floating frame in the middle of the screen, and back
  function mwBig(id,on){var w=MW[id];if(!w)return;w.big=!!on;if(on){w.min=false;w.el.classList.remove("min");}w.el.classList.toggle("big",w.big);
    var b=w.el.querySelector(".ex");if(b){b.setAttribute("aria-pressed",w.big?"true":"false");b.title=w.big?L("Back to size","رجّع الحجم"):L("Expand","كبّر");}
    if(w.big){Object.keys(MW).forEach(function(k){if(k!==id&&MW[k].big)mwBig(k,false);});w.el.style.zIndex=47;}else w.el.style.zIndex="";}
  function mwLayout(){var ids=Object.keys(MW);if(!ids.length)return;var sheet=mwIsSheet(),cs=getComputedStyle(document.documentElement);
    var E=parseFloat(cs.getPropertyValue("--e"))||16,band=parseFloat(cs.getPropertyValue("--band"))||70,barh=(parseFloat(cs.getPropertyValue("--pill"))||46)+E+14;
    var anySheet=false;
    ids.forEach(function(id){var w=MW[id],el=w.el;w.sheet=sheet;el.classList.toggle("sheet",sheet);el.classList.remove("nofit");
      el.classList.toggle("off",!!w.hidden);el.classList.toggle("min",!!w.min);el.style.left=el.style.top="";});   // Phase 0: the CSS rail places them; no inline coordinates
    document.body.classList.toggle("mwsheet",false);
    ids.forEach(function(id){if(MW[id].autoMin)MW[id].autoMin=false;mwSched(id);});return;
    var live=$("live"),hz=$("hzw"),top=band,left=E;
    if(mwVis(live)&&!live.classList.contains("moved")){var lr=live.getBoundingClientRect();top=lr.bottom+12;left=lr.left;}
    var limit=innerHeight-barh-10;if((hz.classList.contains("show")&&getComputedStyle(hz).display!=="none"||mwVis(hz))&&!hz.classList.contains("moved")){var hr=hz.getBoundingClientRect();if(hr.left<left+360)limit=Math.min(limit,hr.top-12);}
    ids.forEach(function(id){var w=MW[id],el=w.el;if(w.hidden||(w.moved&&w.x!=null))return;
      el.style.left=left+"px";el.style.top=top+"px";
      if(w.autoMin&&!w.min){w.autoMin=false;}
      el.classList.toggle("min",w.min);var h=el.offsetHeight;
      if(top+h>limit&&!w.min){el.classList.add("min");w.autoMin=true;h=el.offsetHeight;}
      if(top+h>limit){el.classList.add("nofit");mwPause(id);return;}
      top+=h+12;});
    ids.forEach(function(id){var w=MW[id];if(w.autoMin)mwPause(id);else mwSched(id);});}
  var mwLT=null,mwLT2=null;function mwRelayout(){clearTimeout(mwLT);clearTimeout(mwLT2);mwLT=setTimeout(mwLayout,80);mwLT2=setTimeout(mwLayout,480);}   // second pass: panels that fade in are measured once they are visible
  addEventListener("resize",mwRelayout);
  try{var mwRO=new ResizeObserver(mwRelayout);["live","hzw"].forEach(function(k){if($(k))mwRO.observe($(k));});}catch(e){}
  try{var mwMO=new MutationObserver(mwRelayout);["live","hzw"].forEach(function(k){if($(k))mwMO.observe($(k),{attributes:true,attributeFilter:["class","style"]});});}catch(e){}

  /* ---------- full-screen player ---------- */
  function mwFsEl(){var f=$("mwfs");if(f)return f;f=document.createElement("div");f.id="mwfs";f.setAttribute("role","dialog");f.setAttribute("aria-modal","true");f.setAttribute("aria-label","Player");
    f.innerHTML='<div class="fsb"><div><b class="t"></b><span class="s"></span></div><button type="button" class="snd">Tap for sound</button><button type="button" class="cl">Close</button></div>'+
      '<div class="fsm"></div><button type="button" class="nv pv" aria-label="Previous">&#8249;</button><button type="button" class="nv nx" aria-label="Next">&#8250;</button>';
    document.body.append(f);
    f.querySelector(".cl").onclick=function(){mwFsClose();};
    f.querySelector(".pv").onclick=function(){mwFs(MWFS.id,MWFS.i-1,true);};f.querySelector(".nx").onclick=function(){mwFs(MWFS.id,MWFS.i+1,true);};
    f.querySelector(".snd").onclick=function(){var v=f.querySelector("video");if(v){v.muted=false;v.play().catch(function(){});}f.classList.remove("muted");};
    var it=null;f.addEventListener("pointermove",function(){f.classList.remove("idle");clearTimeout(it);it=setTimeout(function(){f.classList.add("idle");},2600);});
    var sx=null;f.querySelector(".fsm").addEventListener("pointerdown",function(e){sx=e.clientX;});
    f.querySelector(".fsm").addEventListener("pointerup",function(e){if(sx==null)return;var dx=e.clientX-sx;sx=null;if(Math.abs(dx)>60)mwFs(MWFS.id,MWFS.i+(dx<0?1:-1),true);});
    return f;}
  function mwDuck(on){try{if(AC&&master)master.gain.setTargetAtTime(on?0:.55,AC.currentTime,.25);}catch(e){}}
  function mwFs(id,i,user){var w=MW[id];if(!w||!w.items.length)return false;var n=w.items.length;i=((i%n)+n)%n;var it=w.items[i],f=mwFsEl(),m=f.querySelector(".fsm");
    if(id==="mdw"){var dockVideo=w.el.querySelector("video");if(dockVideo)dockVideo.pause();}
    MWFS.id=id;MWFS.i=i;Object.keys(MW).forEach(mwPause);
    f.querySelector(".t").textContent=id==="pfw"?"الإذاعة والتلفزيون":"المحتوي الشيك";f.querySelector(".s").textContent=(i+1)+" / "+n;
    f.querySelectorAll(".nv").forEach(function(b){b.style.display=n>1?"":"none";});
    var old=m.querySelector("video");if(old){old.pause();old.removeAttribute("src");old.load();}m.innerHTML="";f.classList.remove("muted");
    if(it.kind==="video"){var v=document.createElement("video");v.controls=true;v.playsInline=true;v.setAttribute("playsinline","");v.autoplay=true;v.muted=id==="mdw"?!soundOn:false;if(v.muted)v.setAttribute("muted","");v.src=mwUrl(it.web||it.url);if(it.poster)v.poster=mwUrl(it.poster);
      v.onended=function(){if(n>1)mwFs(id,i+1,false);};m.append(v);
      v.play().catch(function(){f.classList.add("muted");v.muted=true;v.setAttribute("muted","");v.play().catch(function(){});});}   // 26 Nov: Tarek's full screen plays muted too when sound is refused; the sound button unmutes
    else{var im=document.createElement("img");im.alt=it.name;im.src=mwUrl(it.url);m.append(im);}
    if(!f.classList.contains("show")){f.classList.add("show");mwDuck(true);
      if(user&&f.requestFullscreen&&!document.fullscreenElement){try{f.requestFullscreen().catch(function(){});}catch(e){}}
      else if(user&&f.webkitRequestFullscreen&&!document.webkitFullscreenElement){try{f.webkitRequestFullscreen();}catch(e){}}}
    mwGo(id,i);if(user)userInput();try{f.querySelector(".cl").focus({preventScroll:true});}catch(e){}return true;}
  function mwFsClose(){var f=$("mwfs");if(!f||!f.classList.contains("show"))return false;var v=f.querySelector("video");if(v){v.pause();v.removeAttribute("src");v.load();}
    f.querySelector(".fsm").innerHTML="";f.classList.remove("show","muted");mwDuck(false);
    MWFS.native=false;try{if(document.fullscreenElement===f)document.exitFullscreen();else if(document.webkitFullscreenElement===f)document.webkitExitFullscreen();}catch(e){}
    var id=MWFS.id;MWFS.id=null;Object.keys(MW).forEach(function(k){mwGo(k,MW[k].i);});if(id==="mdw")mwAudioResume();return true;}
  // leaving the browser's own full screen (Esc, swipe) closes the player too
  ["fullscreenchange","webkitfullscreenchange"].forEach(function(ev){document.addEventListener(ev,function(){var f=$("mwfs"),fe=document.fullscreenElement||document.webkitFullscreenElement;
    if(fe===f)MWFS.native=true;else if(MWFS.native&&f&&f.classList.contains("show")){MWFS.native=false;mwFsClose();}});});
  addEventListener("keydown",function(e){if(!MWFS.id)return;if(e.key==="Escape"){e.stopImmediatePropagation();mwFsClose();}
    else if(e.key==="ArrowRight"){e.stopImmediatePropagation();mwFs(MWFS.id,MWFS.i+1,true);}else if(e.key==="ArrowLeft"){e.stopImmediatePropagation();mwFs(MWFS.id,MWFS.i-1,true);}},true);

  /* ---------- one control door for Hamza, the brain and tests ---------- */
  function mwId(n){n=String(n||"").toLowerCase();if(/^pfw$|showreel|reel|nojara|films?|portfolio|الإذاعة|الاذاعة|التلفزيون|التليفزيون|radio|tv/.test(n))return "pfw";if(/tarek|personal|^me$|mine|39|my media|^media$|المحتوي|المحتوى|الشيك|chic|sheek/.test(n))return "mdw";return null;}
  function mwPick(w,item){if(item==null||item==="")return w.i;var s=String(item).trim().toLowerCase(),k=parseInt(s,10);
    if(!isNaN(k)&&String(k)===s.replace(/^0+(?=\d)/,""))return Math.max(0,Math.min(w.items.length-1,k-1));
    var f=w.items.findIndex(function(x){return String(x.name).toLowerCase()===s;});if(f<0)f=w.items.findIndex(function(x){return String(x.name).toLowerCase().indexOf(s)>=0;});return f<0?w.i:f;}
  function cerebroWidget(name,op,item){name=String(name||"").toLowerCase().trim();op=String(op||"show").toLowerCase().trim().replace(/\s+/g,"_");
    var mpr="";try{mpr=mpVoice(name,op,item);}catch(_){}if(mpr)return mpr;   // 19 Nov 2026: the five separate Media Panels (33-media-panels.js)
    if(name==="all"){var r=[];["pfw","mdw"].forEach(function(id){r.push(cerebroWidget(id==="pfw"?"portfolio":"tarek",op,item));});
      if(op==="hide"){$("live").classList.add("min");$("dock").classList.add("off");try{closeCard();}catch(e){}try{refsOpen(false);}catch(e){}}
      if(op==="show")$("live").classList.remove("min");if(op==="reset")mwResetAll();mwLayout();return "All widgets: "+op+".";}
    var id=mwId(name)||(MW[name]?name:null);
    if(id){var w=MW[id];if(!w)return "That widget is not ready yet.";var lab=id==="pfw"?"الإذاعة والتلفزيون":"المحتوي الشيك";
      if(op==="list")return lab+": "+(w.items.length?w.items.map(function(x,k){return (k+1)+". "+x.name+(x.kind==="video"&&x.dur?" ("+mwTime(x.dur)+")":"");}).join(", "):"no media in the folder yet");
      if(op==="restore"||op==="maximize"||op==="maximise"||op==="unminimize"||op==="unminimise"){mwShow(id,true);mwMin(id,false);mwBig(id,false);return lab+" is restored to its dock.";}   // WS Phase 0: voice "restore the showreel"
      if(op==="show"||op==="open"){mwShow(id,true);return lab+" is open.";}
      if(op==="expand"||op==="enlarge"||op==="big"){mwShow(id,true);mwBig(id,true);return lab+" is expanded.";}
      if(op==="shrink"||op==="collapse"||op==="small"){mwBig(id,false);return lab+" is back to its size.";}
      if(op==="hide"||op==="close"){if(MWFS.id===id)mwFsClose();mwShow(id,false);return lab+" is hidden. Tarek can bring it back from Panels.";}
      if(op==="toggle"){var on=mwIsSheet()?!w.sheetOpen:w.hidden;mwShow(id,on);return lab+(on?" is open.":" is hidden.");}
      if(op==="minimize"||op==="minimise"){mwMin(id,true);return lab+" is minimised.";}
      if(op==="play"||op==="fullscreen"||op==="full_screen"){if(!w.items.length)return lab+" has no media yet.";var k=mwPick(w,item);mwFs(id,k,false);return "Playing "+w.items[k].name+" full screen.";}
      if(op==="next"||op==="prev"||op==="previous"){if(MWFS.id===id){mwFs(id,MWFS.i+(op==="next"?1:-1),false);return "Next one is playing.";}mwGo(id,w.i+(op==="next"?1:-1),true);return lab+": "+(w.items[w.i]||{}).name;}
      if(op==="close_fullscreen"||op==="exit_fullscreen"){mwFsClose();return "Back to the stage.";}
      if(op==="reset"){w.moved=false;w.x=w.y=null;w.hidden=false;w.min=false;mwSave();mwLayout();return lab+" is back in its place.";}
      return "Unknown op "+op+" for "+lab+".";}
    if(name==="live"){if(/hide|minim|close/.test(op))$("live").classList.add("min");else $("live").classList.remove("min");$("livemin").textContent=$("live").classList.contains("min")?L("Show","اظهر"):L("Hide","اخفي");mwLayout();return "LIVE panel: "+op+".";}
    if(name==="hamza"){hzShow(!/hide|minim|close/.test(op));mwLayout();return "Hamza panel: "+op+".";}
    if(name==="work"||name==="dock"){return hamzaWidget("projects",op,item);}
    if(name==="references"||name==="refs"){try{refsOpen(!/hide|close|minim/.test(op));}catch(e){}return "References: "+op+".";}
    if(name==="card"){if(/hide|close/.test(op)){closeCard();return "Agent card closed.";}var c=findCode(item);if(!c)return "Say which agent.";openCard(c,"focus");return "Showing "+nodes[c].agent.name+".";}
    if(op==="close_fullscreen"){mwFsClose();return "Back to the stage.";}
    return "Unknown widget "+name+". Use projects, project, board, crew, insights, brief, calendar, media, viewer, showreel, tarek, live, hamza, references, card or all.";}
  function mwResetAll(){Object.keys(MW).forEach(function(id){var w=MW[id];w.moved=false;w.x=w.y=null;w.hidden=false;w.min=false;});mwSave();mwLayout();}
  try{window.__cerebro=window.__cerebro||{};window.__cerebro.widget=cerebroWidget;window.__cerebro.mw=MW;window.__cerebro.layout=mwLayout;}catch(e){}

  // build both now so they show their empty state before the brain answers
  Object.keys(MWDEF).forEach(function(id){if(!MW[id])mwBuild(id);mwRender(id);});mwMenu();setTimeout(mwLayout,60);
