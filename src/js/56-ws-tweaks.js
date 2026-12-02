  /* ================= v1.60 DOUBLE-CLICK TWEAKS PANEL (Wasla, 25 Nov 2026) =================
     Double-click (or a hand double-pinch that sends a dblclick) on an object inside a world opens a frosted glass card for THAT object only,
     with a corner-bracket reticle on it. Values come from vendor/env/<id>.settings.json (handed to the scene as ctx.env.settings), edits are drafts
     (localStorage, per world), undoable, and wait for Lock. The scene may expose applySetting(id,value) to show a change at once; if it does not, the
     panel says the value is a draft only. Lock needs a real, trusted click. No gesture approves anything: Lock is never reachable by voice or the hook API.
     Voice: stageShow action "tweaks" (ops open, close, undo, set). Gesture: the panel buttons are real buttons, so the hand pinch-click presses them;
     __hamza.tweakAt(x,y) opens the panel at a screen point (the glove can call it on a double pinch). Palette: locked tokens only in pickers. No WebGL: no pick, no panel. */
  var WSTW={el:null,ret:null,env:null,target:null,draft:{},base:{},defs:{},undo:[],all:false,raf:0,locked:{}};
  var WSTW_TOK=[["Cyan","#5EE1FF"],["Ice","#B4DDFF"],["Cobalt","#3A6FB0"],["White","#F4F7FB"],["Pale","#E6F6FF"],["Sky","#89CFF0"]];
  var WSTW_RANGE={"mat.sweep":[0,3,.05],"mat.hdr":[0,3,.05],"mat.roughnessScale":[0,2,.05],"mat.clearcoatBoost":[0,1,.05],"mat.envIntensity":[0,3,.05],"mat.sheenBoost":[0,1,.05],"mat.emissiveScale":[0,3,.05],"mat.rim":[0,3,.05],"mat.bloom":[0,1,.05],"shader.haze":[0,1.5,.05],"shader.cueSpeed":[.5,8,.1],"shader.floorRough":[0,1,.05],"shader.rimStrength":[0,2,.05],"shader.bloom":[0,1,.05],"shader.grain":[0,.035,.005],"shader.dof":[0,1,.05]};
  function wsTwKey(id){return "wstw."+id;}
  function wsTwLoad(id){try{return JSON.parse(localStorage.getItem(wsTwKey(id))||"{}");}catch(_){return {};}}
  function wsTwSave(){try{localStorage.setItem(wsTwKey(WSTW.env),JSON.stringify({draft:WSTW.draft,locked:!!WSTW.locked[WSTW.env]}));}catch(_){}}
  /* called by envScene before the scene file runs: the settings map {id:value}, with any saved draft laid over the shipped values */
  function wsTwSettings(id){return fetch(withT(BASE+"/vendor/env/"+id+".settings.json?v="+Date.now()),{cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;}).then(function(j){
      var m={},defs={};((j&&j.objects)||[]).forEach(function(o){defs[o.id]=o;m[o.id]=o.value!=null?o.value:o.default;});
      var sv=wsTwLoad(id);var d=sv.draft||{};Object.keys(d).forEach(function(k){if(k in m)m[k]=d[k];});WSTW.defs[id]=defs;WSTW.base[id]=JSON.parse(JSON.stringify(m));(WSTW.liveS=WSTW.liveS||{})[id]=m;(WSTW.readsLive=WSTW.readsLive||{})[id]=!!(j&&j.readsLive);return m;});}
  function wsTwLive(id,v){if(id.indexOf("matobj.")===0){try{return !!wsMatApply(id,v);}catch(_){return false;}}var a=null;try{a=ENVLIVE[WSTW.env];}catch(_){}if(a&&a.applySetting){try{return !!a.applySetting(id,v);}catch(_){}}
    var ls=WSTW.liveS&&WSTW.liveS[WSTW.env];if(ls&&a&&a.live!==false&&(id in ls)&&WSTW.defs[WSTW.env]&&WSTW.defs[WSTW.env][id]){var o=WSTW.defs[WSTW.env][id];ls[id]=(typeof o.default==='number')?parseFloat(v):(typeof o.default==='boolean'?(v===true||v==='true'):v);return WSTW.readsLive&&WSTW.readsLive[WSTW.env]===true;}return false;}
  function wsTwCur(id){return id in WSTW.draft?WSTW.draft[id]:(WSTW.base[WSTW.env]||{})[id];}
  function wsTwSet(id,v,noUndo){if(id.indexOf("matobj.")===0)wsMatEnsureBase(id);var prev=wsTwCur(id);if(String(prev)===String(v))return false;if(!noUndo)WSTW.undo.push({id:id,v:prev,g:WSTW.grp||0});if(WSTW.undo.length>60)WSTW.undo.shift();
    var b=(WSTW.base[WSTW.env]||{})[id];if(String(b)===String(v))delete WSTW.draft[id];else WSTW.draft[id]=v;WSTW.locked[WSTW.env]=false;wsTwSave();var live=wsTwLive(id,v);WSTW.lastLive=live;wsTwRender();return live;}
  function wsTwUndo(){var u=WSTW.undo.pop();if(!u)return false;wsTwSet(u.id,u.v,true);while(u.g&&WSTW.undo.length&&WSTW.undo[WSTW.undo.length-1].g===u.g){var w=WSTW.undo.pop();wsTwSet(w.id,w.v,true);}return true;}
  function wsTwSug(id,v){var n=parseFloat(v);
    if(id==="shader.bloom"&&n>.9)return L("Bloom this high washes out text. Around 0.6 reads cleanest.","البلوم العالي بيطمّس الكلام. حوالي 0.6 أوضح.");
    if(id==="shader.grain"&&n>.03)return L("Grain above 0.03 starts to read as noise. 0.02 is the shipped look.","الحبيبات فوق 0.03 بتبان تشويش. 0.02 هو الأصلي.");
    if(id==="shader.floorRough"&&n>.8)return L("A very rough floor loses the reflections of the light bars.","الأرضية الخشنة بتضيّع انعكاس الإضاءة.");
    if(id==="shader.cueSpeed"&&n<1)return L("Under 1 second the cue is too fast to follow from station to station.","أقل من ثانية والإشارة أسرع من إن حد يتابعها.");
    if(/\.title$|\.owner$|^headline/.test(id)&&String(v).length>32)return L("Long for a station label. Under 32 characters stays readable at phone width.","طويل على لافتة. أقل من 32 حرف أوضح على الموبايل.");
    return "";}
  function wsTwMount(){if(WSTW.el||!document.body)return;
    var r=document.createElement("div");r.id="wstwR";r.setAttribute("aria-hidden","true");r.innerHTML="<i></i><i></i><i></i><i></i>";document.body.append(r);WSTW.ret=r;
    var p=document.createElement("section");p.id="wstw";p.setAttribute("role","dialog");p.setAttribute("aria-label",L("Tweaks","تعديلات"));document.body.append(p);WSTW.el=p;
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){p.addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});
    window.addEventListener("keydown",function(e){if(e.key==="Escape"&&WSTW.el.classList.contains("show"))wsTwClose();});}
  function wsTwIds(){var d=WSTW.defs[WSTW.env]||{},ids=Object.keys(d);if(WSTW.all||!WSTW.target)return ids;var n=WSTW.target.n;
    if(n)return ids.filter(function(k){return k.indexOf("station"+n+".")===0;});
    var sh=ids.filter(function(k){return /^shader\.|^cue\.|^mat\./.test(k);});if(sh.length)return sh;
    /* worlds with typed objects (text.*, colour.*, number.*, toggle.*): the object under the pointer decides the group; no match shows everything */
    var nm=String(WSTW.target.label||"").toLowerCase(),isTxt=/card|text|title|label|sprite/.test(nm),isFig=/figure|person|silhouette|human/.test(nm);
    var g=ids.filter(function(k){var o=d[k]||{};if(isTxt)return o.type==="text";if(isFig)return /figure/i.test(k)||/figure/i.test(o.label||"");return o.type!=="text";});
    return g.length?g:ids;}
  function wsTwRender(){var p=WSTW.el;if(!p||!WSTW.env)return;var d=WSTW.defs[WSTW.env]||{},ids=wsTwIds(),ch=Object.keys(WSTW.draft).length;
    var h='<header><b>'+(WSTW.target&&WSTW.target.label||L("Scene values","قيم المشهد"))+'</b><span class="st">'+(WSTW.locked[WSTW.env]?L("Locked","مقفول"):ch?L("Draft","مسودة")+" · "+ch:L("No changes","مفيش تغيير"))+'</span><button type="button" class="x" aria-label="'+L("Close","اقفل")+'">&times;</button></header>'+wsMatTabs()+'<div class="bd">';
    if(WSTW.tab==="mat"){h+=wsMatBody();ids=[];}
    if(!ids.length&&WSTW.tab!=="mat")h+='<p class="mt">'+L("No editable values for this object yet.","مفيش قيم قابلة للتعديل للعنصر ده لسه.")+'</p>';
    ids.forEach(function(k){var o=d[k],v=wsTwCur(k),t=o.type,was=(WSTW.base[WSTW.env]||{})[k],chg=String(v)!==String(was);
      h+='<div class="rw'+(chg?" ch":"")+'" data-k="'+k+'"><label>'+(o.label||k)+'</label>';
      if(t==="colour"){h+='<div class="sw">'+WSTW_TOK.map(function(c){return '<button type="button" class="c'+(String(v).toUpperCase()===c[1]?" on":"")+'" data-v="'+c[1]+'" title="'+c[0]+'" aria-label="'+c[0]+'" style="background:'+c[1]+'"></button>';}).join("")+(WSTW_TOK.some(function(c){return String(o.default).toUpperCase()===c[1];})?'':'<input type="color" class="cp" aria-label="'+(o.label||k)+'" value="'+(/^#[0-9a-f]{6}$/i.test(v)?v:'#888888')+'">')+'</div>';}
      else if(t==="bool"||t==="toggle"||typeof o.default==="boolean"){h+='<input type="checkbox"'+(v===true||v==="true"?" checked":"")+'>';}
      else if(typeof o.default==="number"){var rg=WSTW_RANGE[k]||(o.min!=null&&o.max!=null?[o.min,o.max,Math.max(.005,(o.max-o.min)/100)]:[0,Math.max(1,o.default*3),Math.max(.01,o.default/20)]);h+='<input type="range" min="'+rg[0]+'" max="'+rg[1]+'" step="'+rg[2]+'" value="'+v+'"><output>'+v+'</output>';}
      else{h+='<input type="text" maxlength="120" value="'+String(v).replace(/"/g,"&quot;")+'">';}
      if(chg)h+='<small class="was">'+L("was","كان")+': '+String(was)+'</small>';
      var sg=wsTwSug(k,v);if(sg)h+='<small class="sg">'+sg+'</small>';
      if(chg&&WSTW.lastKey===k)h+='<small class="lv">'+(WSTW.lastLive?L("Shown on screen now.","ظاهر على الشاشة دلوقتي."):L("Draft only. This scene shows it after Lock and reload.","مسودة بس. المشهد هيعرضها بعد القفل وإعادة التحميل."))+'</small>';
      h+='</div>';});
    h+='</div><footer><button type="button" class="al">'+(WSTW.all?L("This object","العنصر ده"):L("All values","كل القيم"))+'</button><button type="button" class="un"'+(WSTW.undo.length?"":" disabled")+'>'+L("Undo","تراجع")+'</button><button type="button" class="rs"'+(ch?"":" disabled")+'>'+L("Reset","رجّع")+'</button><button type="button" class="lk"'+(ch&&!WSTW.locked[WSTW.env]?"":" disabled")+'>'+L("Lock","قفل")+'</button></footer>';
    p.innerHTML=h;p.classList.add("show");
    p.querySelector(".x").onclick=wsTwClose;p.querySelector(".al").onclick=function(){WSTW.all=!WSTW.all;wsTwRender();};p.querySelector(".un").onclick=function(){wsTwUndo();};
    p.querySelector(".rs").onclick=function(){Object.keys(WSTW.draft).slice().forEach(function(k){var b=(WSTW.base[WSTW.env]||{})[k];wsTwSet(k,b);});};
    p.querySelector(".lk").onclick=function(e){wsTwLock(e);};wsMatBind(p);
    Array.prototype.forEach.call(p.querySelectorAll(".rw"),function(row){var k=row.getAttribute("data-k");
      Array.prototype.forEach.call(row.querySelectorAll("button.c"),function(b){b.onclick=function(){WSTW.lastKey=k;wsTwSet(k,b.getAttribute("data-v"));};});
      var cp=row.querySelector("input.cp");if(cp){cp.oninput=function(){WSTW.lastKey=k;wsTwLive(k,cp.value.toUpperCase());};cp.onchange=function(){WSTW.lastKey=k;wsTwSet(k,cp.value.toUpperCase());};}
      var inp=row.querySelector("input:not(.cp)");if(!inp)return;
      if(inp.type==="range"){inp.oninput=function(){row.querySelector("output").textContent=inp.value;WSTW.lastKey=k;var live=wsTwLive(k,inp.value);};inp.onchange=function(){WSTW.lastKey=k;wsTwSet(k,parseFloat(inp.value));};}
      else if(inp.type==="checkbox")inp.onchange=function(){WSTW.lastKey=k;wsTwSet(k,inp.checked);};
      else inp.onchange=function(){WSTW.lastKey=k;wsTwSet(k,inp.value);};});}
  function wsTwLock(e){if(!e||!e.isTrusted||WSTW.locked[WSTW.env])return;   // Tarek's own click only: no voice, no hook, no script
    WSTW.locked[WSTW.env]=true;wsTwSave();var json=JSON.stringify({id:WSTW.env,values:WSTW.draft},null,1);
    var env=WSTW.env,vals={};Object.keys(WSTW.draft).forEach(function(k){if(k.indexOf("matobj.")!==0)vals[k]=WSTW.draft[k];});
    fetch("/api/env/settings/lock",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:env,values:vals})}).then(function(r){return r.json().catch(function(){return {};}).then(function(j){return {ok:r.ok&&j&&j.ok,j:j};});}).catch(function(){return {ok:false};}).then(function(x){
      if(x.ok){try{toast(L("Locked and saved to vendor/env/"+env+".settings.json ("+x.j.saved+" values).","اتقفل واتحفظ في ملف الإعدادات ("+x.j.saved+" قيمة)."));}catch(_){}}
      else{try{navigator.clipboard&&navigator.clipboard.writeText(json);}catch(_){}try{toast(L("Locked on this device only. The brain did not save the file (sign in as owner, or the save route is not live yet); the values are on your clipboard.","اتقفل على الجهاز ده بس. المخ ماحفظش الملف؛ القيم اتنسخت."));}catch(_){}}
      wsTwRender();});
    wsTwRender();}
  function wsTwClose(){if(WSTW.el)WSTW.el.classList.remove("show");if(WSTW.ret)WSTW.ret.classList.remove("show");WSTW.target=null;cancelAnimationFrame(WSTW.raf);}
  function wsTwTrack(){cancelAnimationFrame(WSTW.raf);var tg=WSTW.target;if(!tg||!tg.obj||!WSTW.ret)return;
    var b=new THREE.Box3().setFromObject(tg.obj),c=[],mn=b.min,mx=b.max,x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,W=innerWidth,H=innerHeight,ok=true;
    for(var i=0;i<8;i++){var v=new THREE.Vector3(i&1?mx.x:mn.x,i&2?mx.y:mn.y,i&4?mx.z:mn.z).project(camera);if(v.z>1)ok=false;var x=(v.x+1)/2*W,y=(1-v.y)/2*H;x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
    var pad=8,s=WSTW.ret.style;if(!ok||!isFinite(x0)){WSTW.ret.classList.remove("show");}else{WSTW.ret.classList.add("show");
      s.left=(x0-pad)+"px";s.top=(y0-pad)+"px";s.width=Math.max(28,x1-x0+pad*2)+"px";s.height=Math.max(28,y1-y0+pad*2)+"px";}
    WSTW.raf=requestAnimationFrame(wsTwTrack);}
  function wsTwOpenAt(cx,cy){if(!GL_OK||!HZORB)return "no world is open";wsTwMount();var id=HZORB.id;
    canvasPointer(cx,cy);raycaster.setFromCamera(mouse,camera);var h=null;try{h=envPickAt(raycaster);}catch(_){}if(!h||h.env!==id)return "no object under the pointer";
    var hits=raycaster.intersectObject(envGroup,true).filter(function(x){var o=x.object;while(o){if(o.visible===false||(o.userData&&o.userData.noPick))return false;o=o.parent;}return true;});
    var obj=hits.length?hits[0].object:null,ph=h.kind==="phase"?h.phase:null,n=ph&&ph.nums&&ph.nums[0]?ph.nums[0]:0;
    var go=function(){WSTW.env=id;WSTW.target={obj:obj,n:n,label:n?(L("Station ","محطة ")+n+(ph.meta&&ph.meta.title?" · "+ph.meta.title:"")):(obj&&obj.name)||L("Scene","المشهد")};WSTW.all=false;WSTW.undo=[];WSTW.tab=WSTW.tab||"val";wsMatTarget();
      var sv=wsTwLoad(id);WSTW.draft=sv.draft||{};WSTW.locked[id]=!!sv.locked;WSTW.lastKey=null;wsMatReapply();wsTwRender();wsTwTrack();};
    if(WSTW.defs[id]&&WSTW.base[id])go();else wsTwSettings(id).then(go);return "ok";}
  window.addEventListener("dblclick",function(e){var gl=$("gl");if(!gl||e.target!==gl)return;try{wsTwOpenAt(e.clientX,e.clientY);}catch(_){}});
  window.addEventListener("hz-material",function(e){try{wsMatOp("material",e.detail||{});}catch(_){}});
  window.addEventListener("hz-tweak",function(e){var d=e.detail||{};try{wsTwOpenAt(d.x,d.y);}catch(_){}});
  window.WSTW_PUB={cur:function(id){return (WSTW.liveS&&WSTW.liveS[id])||null;},drafts:function(id){return id===WSTW.env?Object.keys(WSTW.draft).length:0;},locked:function(id){return !!WSTW.locked[id];}};
  try{window.__hamza=window.__hamza||{};Object.assign(window.__hamza,{tweakAt:wsTwOpenAt,tweaks:function(p){p=p||{};var op=p.op||p.action||"open";
      if(op==="material"||op==="tab"||op==="library")return wsMatOp(op,p);if(op==="close")return wsTwClose(),"closed";if(op==="undo")return wsTwUndo()?"undone":"nothing to undo";
      if(op==="set"&&WSTW.env&&p.id)return wsTwSet(String(p.id),p.value)?"shown live":"draft only";   // a draft, never a lock
      if(op==="open")return wsTwOpenAt(p.x!=null?p.x:innerWidth/2,p.y!=null?p.y:innerHeight/2);return "unknown op";}});}catch(_){}
