  /* ================= 60-ws-onboard-ui.js (Wasla, 27 Nov 2026) =================
     The front end of the cinematic onboarding. Prefix wob / WOB so nothing clashes in the shared scope. It reads Banna's module (59-bn-onboarding.js) and the film in 31-journey.js and changes neither.
       1. Controls   a glass pill at the top of the story (the caption owns the bottom): Back, Pause or Play, Next, Skip, Edit. Real buttons (48px), so the hand layer's pinch-click presses them. ArrowLeft / ArrowRight work too.
       2. Tweaks     double-tap (or double-click, or a hand double-pinch that sends hz-tweak) on a caption, a hierarchy or workflow card, or a loader line opens ONE panel for THAT object:
                     words in a text box, colour from the locked tokens, numbers with a slider. The film pauses while it is open and a corner-bracket reticle sits on the object.
                     The panel shows what changed ("was"), suggests, undoes, resets, and is draggable by its header.
       3. Drafts     every edit is a draft on this device (localStorage wob.draft), laid over vendor/env/onboarding.settings.json when the story loads. Only a trusted click on Lock sends them
                     to POST /api/onboarding/lock (owner session only), which writes the file. No voice, hook or script can press Lock.
       4. Voice      stage_show {action:"onboarding", op:"next"|"back"|"pause"|"play"|"skip"|"edit"|"undo"|"close"|"set", id, value}. A draft only, never a lock.
     Only the owner session gets the panel; a partner or guest keeps the old behaviour (double-tap skips). No WebGL needed: this is all DOM. */
  var WOB={defs:null,draft:{},undo:[],id:null,el:null,ret:null,bar:null,tgt:null,raf:0,owner:null,paused:false,all:false,note:"",lastLive:null,tap:{t:0,x:0,y:0}};
  var WOB_TOK=[["Ice-cyan","#7FE9FF"],["Cobalt","#2F7BFF"],["Cyan","#5EE1FF"],["Ice","#B4DDFF"],["White","#F4F7FB"],["UI cobalt","#3A6FB0"]];
  var WOB_RG={"loader.bloom":[0,1.5,.05],"loader.grain":[0,.12,.01],"loader.seconds":[0,10,.5],"loader.maxSeconds":[4,30,1]};
  var WOB_CAM={"dist":[6,40,.5],"lift":[-5,20,.5],"yaw":[-180,180,5],"dur":[1,12,.5]};
  try{WOB.draft=JSON.parse(localStorage.getItem("wob.draft")||"{}")||{};}catch(_){WOB.draft={};}
  function wobSave(){try{if(Object.keys(WOB.draft).length)localStorage.setItem("wob.draft",JSON.stringify(WOB.draft));else localStorage.removeItem("wob.draft");}catch(_){}}
  function wobE(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
  function wobBtn(text,cls,fn,label){var b=wobE("button",cls,text);b.type="button";if(label)b.setAttribute("aria-label",label);b.onclick=fn;return b;}
  function wobDefs(){   // the shipped file again, for each id's type, label, default and locked value
    if(WOB.defs)return Promise.resolve(WOB.defs);
    return fetch("vendor/env/onboarding.settings.json",{cache:"no-store",credentials:"include"}).then(function(r){return r.ok?r.json():null;}).then(function(j){
      var d={};((j&&j.objects)||[]).forEach(function(o){d[o.id]=o;});WOB.defs=d;return d;}).catch(function(){WOB.defs={};return WOB.defs;});}
  function wobBase(id){var o=(WOB.defs||{})[id];return o?(o.value!=null?o.value:o.default):undefined;}
  function wobCur(id){return id in WOB.draft?WOB.draft[id]:(BNO.vals[id]!==undefined?BNO.vals[id]:wobBase(id));}
  function wobIsOwner(){   // owner session only: a partner or guest never gets the panel
    if(WOB.owner!==null)return Promise.resolve(WOB.owner);
    return fetch("/api/whoami",{cache:"no-store",credentials:"include"}).then(function(r){return r.json();}).then(function(j){WOB.owner=!!(j&&j.authed&&j.scope!=="partner");return WOB.owner;}).catch(function(){WOB.owner=false;return false;});}
  // drafts lie over the shipped values the moment the story is built from the file
  (function(){var orig=bnoApplyFilm;bnoApplyFilm=function(){try{Object.keys(WOB.draft).forEach(function(k){BNO.vals[k]=WOB.draft[k];});}catch(_){}return orig.apply(this,arguments);};})();

  /* ---------- finding the object under a tap ---------- */
  function wobFilmIx(bid){for(var i=0;i<JY_FILM.length;i++)if(JY_FILM[i].id===bid)return i;return -1;}
  function wobCamKeys(bid){return ["beat."+bid+".d","beat."+bid+".cam.dist","beat."+bid+".cam.lift","beat."+bid+".cam.yaw","beat."+bid+".cam.dur"];}
  function wobFind(t){   // {title, keys, extra, el}: the keys are ids in the settings file; extra are shown under "All values"
    if(!t||!t.closest)return null;var el;
    if((el=t.closest(".jycapline"))&&typeof JYF!=="undefined"&&JYF.on){var c=JY_FILM[JYF.ch];if(!c||JYF.line<0)return null;var base="beat."+c.id;
      return {el:el,title:(L("Caption","الكابشن")+" · "+c.name),keys:[base+".l"+JYF.line],extra:[base+".l"+JYF.line+".t",base+".name"].concat(wobCamKeys(c.id)),bid:c.id};}
    if((el=t.closest(".jywc"))){var b=el.querySelector("b"),tx=b?b.textContent:"",k=null;
      Object.keys(BNO.vals).forEach(function(id){if(!k&&/^(hier|flow)\.[a-z]+$/.test(id)&&String(BNO.vals[id])===tx)k=id;});
      return k?{el:el,title:tx,keys:[k,k+".d"],extra:[]}:null;}
    if((el=t.closest("#jylp")))return {el:el,title:L("Loader caption","كابشن اللودر"),keys:["loader.label"],extra:["loader.haze","loader.line","loader.bloom","loader.grain","loader.seconds","loader.maxSeconds"]};
    if((el=t.closest("#jysnd")))return {el:el,title:L("Loader sound hint","تلميح الصوت"),keys:["loader.sound"],extra:[]};
    if((el=t.closest("#jyskipl")))return {el:el,title:L("Loader skip button","زر التخطي"),keys:["loader.skip"],extra:[]};
    if((el=t.closest("#jygl,.jyline,.jyglyphfb")))return {el:el,title:L("Loader look","شكل اللودر"),keys:["loader.haze","loader.line","loader.bloom","loader.grain"],extra:["loader.seconds","loader.maxSeconds","loader.glyph"]};
    return null;}

  /* ---------- showing a change at once ---------- */
  function wobApply(id,v,prev){
    BNO.vals[id]=v;var m,live=false;
    try{
      if((m=/^beat\.([a-z]+)\.l(\d+)$/.exec(id))){var i=wobFilmIx(m[1]);if(i>=0){var c=JY_FILM[i];if(c.lines[+m[2]])c.lines[+m[2]][1]=String(v);c.ks=null;
        if(JYF.on&&JYF.ch===i&&JYF.line===+m[2]&&JYF.el&&JYF.el.cap){JYF.el.cap.textContent=String(v);}live=true;}}
      else if((m=/^beat\.([a-z]+)\.l(\d+)\.t$/.exec(id))){var j=wobFilmIx(m[1]);if(j>=0&&JY_FILM[j].lines[+m[2]]){JY_FILM[j].lines[+m[2]][0]=+v;JY_FILM[j].ks=null;live=true;}}
      else if((m=/^beat\.([a-z]+)\.name$/.exec(id))){var n=wobFilmIx(m[1]);if(n>=0){JY_FILM[n].name=String(v);if(JYF.on&&JYF.ch===n&&JYF.el&&JYF.el.name)JYF.el.name.textContent=String(v);live=true;}}
      else if((m=/^beat\.([a-z]+)\.d$/.exec(id))){var q=wobFilmIx(m[1]);if(q>=0){JY_FILM[q].d=+v;JY_FILM[q].ks=null;live=true;}}
      else if((m=/^beat\.([a-z]+)\.cam\.(dist|lift|yaw|dur|ease)$/.exec(id))){var r=wobFilmIx(m[1]);if(r>=0){JY_FILM[r].cam[m[2]]=m[2]==="ease"?String(v):+v;
        if(JYF.on&&JYF.ch===r)live=!!bnoRig(JY_FILM[r]);else live=true;}}
      else if(/^(hier|flow)\.[a-z]+$/.test(id)){[].forEach.call(document.querySelectorAll("#jy .jywc b"),function(b){if(b.textContent===String(prev)){b.textContent=String(v);live=true;}});}
      else if(/^(hier|flow)\.[a-z]+\.d$/.test(id)){var own=String(BNO.vals[id.slice(0,-2)]);[].forEach.call(document.querySelectorAll("#jy .jywc"),function(card){var b=card.querySelector("b"),s=card.querySelector("span");if(b&&s&&b.textContent===own){s.textContent=String(v);live=true;}});}
      else if(id==="loader.label"){var a=$("jylp");if(a){a.textContent=String(v);live=true;}}
      else if(id==="loader.sound"){var s2=$("jysnd");if(s2){s2.textContent=String(v);live=true;}}
      else if(id==="loader.skip"){var s3=$("jyskipl");if(s3){s3.textContent=String(v);live=true;}}
    }catch(_){}
    return live;}
  function wobSet(id,v,noUndo){var prev=wobCur(id);if(String(prev)===String(v))return false;if(!noUndo){WOB.undo.push({id:id,v:prev});if(WOB.undo.length>60)WOB.undo.shift();}
    var b=wobBase(id);if(String(b)===String(v))delete WOB.draft[id];else WOB.draft[id]=v;wobSave();WOB.note="";WOB.lastKey=id;WOB.lastLive=wobApply(id,v,prev);wobRender();return WOB.lastLive;}
  function wobUndo(){var u=WOB.undo.pop();if(!u)return false;wobSet(u.id,u.v,true);return true;}
  function wobSug(id,v){var s=String(v);
    if(/^beat\.[a-z]+\.l\d+$/.test(id)){
      if(/حمزة/.test(s))return {t:L("Hamza is said همزة, with an initial ه, not ح.","همزة بهاء في الأول، مش حاء."),fix:s.replace(/حمزة/g,"همزة")};
      if(s.length>90)return {t:L("Long for one caption. Under 90 characters reads in one breath.","طويل على كابشن. أقل من 90 حرف أوضح.")};}
    if(id==="loader.bloom"&&+v>1)return {t:L("Bloom above 1 washes out the mark. Around 0.85 is the shipped look.","البلوم فوق 1 بيطمّس العلامة. 0.85 هو الأصلي.")};
    if(id==="loader.grain"&&+v>.08)return {t:L("Grain above 0.08 reads as noise.","الحبيبات فوق 0.08 تشويش.")};
    if(id==="loader.seconds"&&+v<2)return {t:L("Under 2 seconds the loader flashes past before the mark draws.","أقل من ثانيتين واللودر بيعدّي قبل ما العلامة تترسم.")};
    if(/\.cam\.dur$/.test(id)&&+v<2)return {t:L("A camera move under 2 seconds feels like a cut.","حركة كاميرا أقل من ثانيتين بتبان قطع.")};
    if(/\.cam\.dist$/.test(id)&&+v<9)return {t:L("Closer than 9 can put the camera inside the nodes.","أقرب من 9 ممكن تدخل الكاميرا جوه العقد.")};
    return null;}

  /* ---------- the panel ---------- */
  function wobMount(){if(WOB.el||!document.body)return;
    var r=wobE("div");r.id="wobR";r.setAttribute("aria-hidden","true");r.innerHTML="<i></i><i></i><i></i><i></i>";document.body.append(r);WOB.ret=r;
    var p=wobE("section");p.id="wobp";p.setAttribute("role","dialog");p.setAttribute("aria-label",L("Tweaks","تعديلات"));document.body.append(p);WOB.el=p;
    ["pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu","click","keydown"].forEach(function(t){p.addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});
    var d=null;   // drag by the header
    p.addEventListener("pointerdown",function(e){var h=e.target.closest&&e.target.closest("header");if(!h||e.target.closest("button"))return;var rc=p.getBoundingClientRect();d={dx:e.clientX-rc.left,dy:e.clientY-rc.top};
      p.classList.add("moved","drag");p.style.left=rc.left+"px";p.style.top=rc.top+"px";p.style.right="auto";p.style.bottom="auto";try{h.setPointerCapture(e.pointerId);}catch(_){}e.stopPropagation();});
    p.addEventListener("pointermove",function(e){if(!d)return;var w=p.offsetWidth,h=p.offsetHeight;p.style.left=Math.max(4,Math.min(innerWidth-w-4,e.clientX-d.dx))+"px";p.style.top=Math.max(4,Math.min(innerHeight-h-4,e.clientY-d.dy))+"px";});
    var end=function(){d=null;p.classList.remove("drag");};p.addEventListener("pointerup",end);p.addEventListener("pointercancel",end);
    window.addEventListener("keydown",function(e){if(e.key==="Escape"&&p.classList.contains("show")){e.stopPropagation();wobClose();}},true);}
  function wobKeys(){var k=WOB.tgt?WOB.tgt.keys.slice():[];if(WOB.all&&WOB.tgt)k=k.concat(WOB.tgt.extra);return k.filter(function(x){return (WOB.defs||{})[x];});}
  function wobRow(k){
    var o=WOB.defs[k],v=wobCur(k),was=wobBase(k),chg=String(v)!==String(was),row=wobE("div","rw"+(chg?" ch":"")),lab=wobE("label",null,o.label||k);row.append(lab);
    var inp=null,t=o.type;
    if(t==="colour"){var sw=wobE("div","sw");WOB_TOK.forEach(function(c){var b=wobE("button","c"+(String(v).toUpperCase()===c[1]?" on":""));b.type="button";b.title=c[0];b.setAttribute("aria-label",c[0]);b.style.background=c[1];b.onclick=function(){wobSet(k,c[1]);};sw.append(b);});row.append(sw);}
    else if(typeof o.default==="number"){var rg=WOB_RG[k]||(/\.cam\.(\w+)$/.exec(k)&&WOB_CAM[/\.cam\.(\w+)$/.exec(k)[1]])||(/\.l\d+\.t$/.test(k)?[0,40,.5]:/\.d$/.test(k)?[4,40,.5]:[0,Math.max(1,o.default*3),Math.max(.01,o.default/20)]);
      inp=wobE("input");inp.type="range";inp.min=rg[0];inp.max=rg[1];inp.step=rg[2];inp.value=v;var out=wobE("output",null,String(v));inp.oninput=function(){out.textContent=inp.value;};inp.onchange=function(){wobSet(k,parseFloat(inp.value));};row.append(inp,out);}
    else if(typeof o.default==="boolean"){inp=wobE("input");inp.type="checkbox";inp.checked=v===true||v==="true";inp.onchange=function(){wobSet(k,inp.checked);};row.append(inp);}
    else if(/^beat\.[a-z]+\.l\d+$/.test(k)||/\.d$/.test(k)){inp=wobE("textarea");inp.maxLength=240;inp.value=String(v);inp.setAttribute("aria-label",o.label||k);if(/[؀-ۿ]/.test(String(v)))inp.dir="rtl";inp.onchange=function(){wobSet(k,inp.value);};row.append(inp);}
    else{inp=wobE("input");inp.type="text";inp.maxLength=120;inp.value=String(v);inp.onchange=function(){wobSet(k,inp.value);};row.append(inp);}
    if(chg)row.append(wobE("small","was",L("was","كان")+": "+String(was)));
    var sg=wobSug(k,v);if(sg){var s=wobE("small","sg",sg.t);if(sg.fix){var fx=wobBtn(L("Fix it","صلّحها"),"c",function(){wobSet(k,sg.fix);});fx.style.cssText="width:auto;height:32px;border-radius:10px;margin-left:8px;padding:0 10px;font:inherit;background:rgba(180,221,255,.12);color:#eef4f7;border:1px solid rgba(180,221,255,.22)";s.append(fx);}row.append(s);}
    if(chg&&WOB.lastKey===k)row.append(wobE("small","lv",WOB.lastLive?L("Shown on screen now.","ظاهر على الشاشة دلوقتي."):L("Draft only. The loader shows it the next time it plays.","مسودة. اللودر هيعرضها في المرة الجاية.")));
    return row;}
  function wobRender(){var p=WOB.el;if(!p||!WOB.tgt)return;var ch=Object.keys(WOB.draft).length;p.textContent="";
    var h=wobE("header");h.append(wobE("b",null,WOB.tgt.title),wobE("span","st",ch?L("Draft","مسودة")+" · "+ch:L("No changes","مفيش تغيير")));var x=wobBtn("×","x",wobClose,L("Close","اقفل"));h.append(x);p.append(h);
    var bd=wobE("div","bd"),ks=wobKeys();if(!ks.length)bd.append(wobE("p","mt",L("No editable values for this object yet.","مفيش قيم قابلة للتعديل للعنصر ده لسه.")));ks.forEach(function(k){bd.append(wobRow(k));});
    if(WOB.note)bd.append(wobE("small","sg",WOB.note));p.append(bd);
    var f=wobE("footer"),al=wobBtn(WOB.all?L("This object","العنصر ده"):L("All values","كل القيم"),"al",function(){WOB.all=!WOB.all;wobRender();}),
      un=wobBtn(L("Undo","تراجع"),"un",function(){wobUndo();}),rs=wobBtn(L("Reset","رجّع"),"rs",function(){Object.keys(WOB.draft).slice().forEach(function(k){wobSet(k,wobBase(k));});}),
      lk=wobBtn(L("Lock","اقفل القيم"),"lk",function(e){wobLock(e);});
    un.disabled=!WOB.undo.length;rs.disabled=!ch;lk.disabled=!ch;f.append(al,un,rs,lk);p.append(f);p.classList.add("show");}
  function wobLock(e){if(!e||!e.isTrusted||!Object.keys(WOB.draft).length)return;   // 39's own click only: not voice, not the hook, not a script
    var vals=JSON.parse(JSON.stringify(WOB.draft));WOB.note=L("Saving to the settings file…","بيتسجّل في ملف الإعدادات…");wobRender();
    fetch("/api/onboarding/lock",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({values:vals})}).then(function(r){return r.json().then(function(j){return {ok:r.ok,j:j};});}).then(function(r){
      if(r.ok&&r.j&&r.j.ok){Object.keys(vals).forEach(function(k){if(WOB.defs&&WOB.defs[k])WOB.defs[k].value=vals[k];if(String(WOB.draft[k])===String(vals[k]))delete WOB.draft[k];});WOB.undo=[];wobSave();
        WOB.note=L("Locked: "+r.j.saved+" values written to onboarding.settings.json.","اتقفل: "+r.j.saved+" قيمة اتكتبت في ملف الإعدادات.");}
      else WOB.note=L("Not locked: the brain refused it ("+((r.j&&r.j.error)||"error")+"). Your draft is kept.","ماتقفلش: المخ رفض ("+((r.j&&r.j.error)||"خطأ")+"). المسودة محفوظة.");
      wobRender();}).catch(function(){WOB.note=L("Not locked: the brain is not reachable. Your draft is kept.","ماتقفلش: المخ مش متاح. المسودة محفوظة.");wobRender();});}
  function wobClose(){if(WOB.el)WOB.el.classList.remove("show");if(WOB.ret)WOB.ret.classList.remove("show");WOB.tgt=null;cancelAnimationFrame(WOB.raf);
    if(WOB.paused){WOB.paused=false;try{if(JYF.on&&JYF.paused&&JYF.pp)JYF.pp.click();}catch(_){}}wobSync();}
  function wobTrack(){cancelAnimationFrame(WOB.raf);var t=WOB.tgt;if(!t||!t.el||!WOB.ret)return;
    if(!document.body.contains(t.el)){WOB.ret.classList.remove("show");}else{var b=t.el.getBoundingClientRect(),pad=8,s=WOB.ret.style;WOB.ret.classList.add("show");
      s.left=(b.left-pad)+"px";s.top=(b.top-pad)+"px";s.width=Math.max(28,b.width+pad*2)+"px";s.height=Math.max(28,b.height+pad*2)+"px";}
    WOB.raf=requestAnimationFrame(wobTrack);}
  function wobOpen(tgt){wobMount();WOB.tgt=tgt;WOB.all=false;WOB.undo=[];WOB.note="";WOB.lastKey=null;
    if(typeof JYF!=="undefined"&&JYF.on&&!JYF.paused&&JYF.pp){WOB.paused=true;JYF.pp.click();wobSync();}
    wobDefs().then(function(){wobRender();wobTrack();});}
  function wobOpenAt(x,y){var el=document.elementFromPoint(x,y),t=wobFind(el);if(!t)return "no editable object under the pointer";
    return wobIsOwner().then(function(ok){if(!ok)return "owner session only";wobOpen(t);return "ok";});}

  /* ---------- a double-tap on an editable object opens the panel; on empty space the old double-tap (skip) still runs ---------- */
  document.addEventListener("pointerup",function(e){
    var ov=e.target&&e.target.closest&&e.target.closest("#jy");if(!ov||e.button>0)return;var t=wobFind(e.target);if(!t){WOB.tap.t=0;return;}
    var now=performance.now(),tp=WOB.tap;
    if(now-tp.t<380&&Math.hypot(e.clientX-tp.x,e.clientY-tp.y)<40){tp.t=0;
      if(WOB.owner===false)return;   // known guest: keep the old behaviour
      e.stopPropagation();wobIsOwner().then(function(ok){if(ok)wobOpen(t);else if(typeof JYF!=="undefined"&&JYF.on)jySkipFilm();});}
    else{tp.t=now;tp.x=e.clientX;tp.y=e.clientY;}},true);
  window.addEventListener("hz-tweak",function(e){var d=e.detail||{};if(!document.body.classList.contains("jyfilm")&&!($("jyload")&&$("jyload").classList.contains("on")))return;try{wobOpenAt(d.x,d.y);}catch(_){}});

  /* ---------- the controls: Back, Pause, Next, Skip, Edit ---------- */
  function wobLive(){return typeof JYF!=="undefined"&&JYF.on&&document.body.classList.contains("jyfilm");}
  function wobBack(){if(!wobLive())return;if(JYF.t>2.5)jyChapter(JYF.ch);else jyChapter(Math.max(0,JYF.ch-1));}
  function wobNext(){if(!wobLive())return;if(JYF.ch<JY_FILM.length-1)jyChapter(JYF.ch+1);else jySkipFilm();}
  function wobPause(on){if(!wobLive()||!JYF.pp)return;if(JYF.paused!==on)JYF.pp.click();wobSync();}
  function wobSync(){if(!WOB.bar)return;var b=WOB.bar.querySelector(".pp");if(!b)return;var pz=!!(typeof JYF!=="undefined"&&JYF.paused);b.textContent=pz?L("Play","شغّل"):L("Pause","وقّف");b.setAttribute("aria-pressed",pz?"true":"false");}
  function wobBar(){if(WOB.bar||!document.body)return;var bar=wobE("div");bar.id="wobc";bar.setAttribute("role","toolbar");bar.setAttribute("aria-label",L("Story controls","تحكم القصة"));
    var gr=wobE("span","gr","⋮⋮");gr.setAttribute("aria-hidden","true");gr.title=L("Drag","اسحب");
    var pp=wobBtn(L("Pause","وقّف"),"pp",function(){wobPause(!JYF.paused);},null);pp.setAttribute("aria-pressed","false");
    var ed=wobBtn(L("Edit","عدّل"),"ed",function(){document.body.classList.toggle("wobedit");ed.setAttribute("aria-pressed",document.body.classList.contains("wobedit")?"true":"false");},L("Show what can be edited","وريني اللي ينفع يتعدّل"));ed.setAttribute("aria-pressed","false");
    bar.append(wobBtn(L("Skip","تخطّي"),"sk",function(){if(wobLive())jySkipFilm();}));   // 28 Nov 2026 (39): only Skip, as one button top right. Back, Pause, Next, Edit and the drag handle are gone (arrow keys still step).
    var d=null;gr.addEventListener("pointerdown",function(e){var rc=bar.getBoundingClientRect();d={dx:e.clientX-rc.left,dy:e.clientY-rc.top};bar.classList.add("moved");bar.style.left=rc.left+"px";bar.style.top=rc.top+"px";bar.style.bottom="auto";try{gr.setPointerCapture(e.pointerId);}catch(_){}});
    gr.addEventListener("pointermove",function(e){if(!d)return;bar.style.left=Math.max(4,Math.min(innerWidth-bar.offsetWidth-4,e.clientX-d.dx))+"px";bar.style.top=Math.max(4,Math.min(innerHeight-bar.offsetHeight-4,e.clientY-d.dy))+"px";});
    gr.addEventListener("pointerup",function(){d=null;});gr.addEventListener("pointercancel",function(){d=null;});
    document.body.append(bar);WOB.bar=bar;setInterval(function(){if(wobLive())wobSync();else if(document.body.classList.contains("wobedit"))document.body.classList.remove("wobedit");},400);
    window.addEventListener("keydown",function(e){if(!wobLive()||(WOB.el&&WOB.el.classList.contains("show")))return;var tg=e.target&&e.target.tagName;if(tg==="INPUT"||tg==="TEXTAREA")return;
      if(e.key==="ArrowRight"){e.preventDefault();wobNext();}else if(e.key==="ArrowLeft"){e.preventDefault();wobBack();}});}
  if(document.body)wobBar();else window.addEventListener("DOMContentLoaded",wobBar);

  /* ---------- voice ---------- */
  try{window.__hamza=window.__hamza||{};window.__hamza.onboarding=function(p){p=p||{};var op=String(p.op||p.action2||p.do||"").toLowerCase();
    if(op==="next"){if(!wobLive())return "the story is not playing";wobNext();return "next part";}
    if(op==="back"||op==="previous"||op==="prev"){if(!wobLive())return "the story is not playing";wobBack();return "back";}
    if(op==="pause"){wobPause(true);return "paused";}if(op==="play"||op==="resume"){wobPause(false);return "playing";}
    if(op==="skip"){if(!wobLive())return "the story is not playing";jySkipFilm();return "skipped";}
    if(op==="edit"){var t=wobFind(document.querySelector("#jy .jycapline"));if(!t)return "no caption on screen";return wobIsOwner().then(function(ok){if(!ok)return "owner session only";wobOpen(t);return "tweaks open on the caption";});}
    if(op==="undo")return wobUndo()?"undone":"nothing to undo";if(op==="close"){wobClose();return "closed";}
    if(op==="set"&&WOB.tgt&&p.id&&(WOB.defs||{})[p.id])return wobSet(String(p.id),p.value)?"shown now, a draft":"draft only";   // a draft, never a lock
    return "ops: next, back, pause, play, skip, edit, undo, close, set";};}catch(_){}
