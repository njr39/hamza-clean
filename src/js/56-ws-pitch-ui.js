  /* ================= v1.60 PITCH STUDIO INTERFACE LAYER (Wasla, 25 Nov 2026) =================
     Cinematic, Live-Edit and Open-Library Standard v1, item 3 (Wasla builds the tweaks panel and the double-click behaviour).
     Scope: ONLY the world "pitch-studio" (Banna's scene, vendor/env/pitch-studio.js). Nothing here touches a 3D model, another world, the camera or an approval.
     1. Spatial glass card (Status / Metrics / Physics / Workflow tabs) tethered by an SVG filament to the selected object (Core, node 1-6, headline, table, scene).
     2. Corner-bracket reticle on the selected object.
     3. Double-click (double-tap on touch) on an object opens the TWEAKS panel for that object only: text (words, font, colour), colour (palette chips + picker),
        number (slider, presets), toggle. Smart tips, what-changed list, undo / redo, draft until 39 presses Lock. Values live in vendor/env/pitch-studio.settings.json.
     4. Live preview: the draft is merged into the settings fetch the scene already does, then the stage's own world rebuild (same path as the "world" event) re-reads it.
     5. Lock needs a real press (isTrusted). A pinch-click, a swipe or a voice command never locks: no gesture approves.
     6. Voice: stageShow action "pitch_ui" (ops select, tweak, close, tab, next, prev, set, undo, redo, discard, export, enter, leave, status).
        Gesture: every control is a real button, so the pinch-click in 17-hands.js presses it.
     7. stage_state: wspuPanels() is added to the panels list the brain gets (23-hq-panels.js hqReport).
     Palette: locked tokens. Fonts: Vonca, GE, JetBrains Mono. No WebGL: card docks in a column, tweaks panel still works. */
  var WSPU={ID:"pitch-studio",layer:null,svg:null,card:null,pan:null,ret:null,chip:null,sel:null,tab:"status",open:false,
    meta:null,order:[],draft:{},locked:{},undo:[],redo:[],cx:0,cy:0,off:{x:0,y:0},pdrag:null,t:0,ap:0,apBusy:false,lastSig:"",lastPan:"",
    v:GL_OK?new THREE.Vector3():null,nat:null,exportedAt:0,msg:""};
  var WSPU_PAL=["#F4F7FB","#5EE1FF","#89CFF0","#B4DDFF","#E6F6FF","#7FE9FF","#3A6FB0","#4A7FC0","#7DB4FF","#8CE6FF"];
  var WSPU_FONTS=[["Vonca","Vonca (English)"],["GE","GE (Arabic)"],["JetBrains Mono","JetBrains Mono (numbers)"]];
  var WSPU_RNG={"shader.coreDrift":[0,1.5,.01],"shader.coreAtmosphere":[0,1.5,.01],"shader.coreScale":[.5,1.6,.01],"shader.nodeScale":[.5,1.4,.01],"shader.floorPulse":[0,2,.01],"shader.dust":[0,900,10],
    "post.bloom":[0,1,.01],"post.grain":[0,.12,.005],"physics.spread":[0,1,.01],"physics.stiffness":[8,90,1],"physics.neighbour":[0,40,1],"physics.spin":[0,.6,.01],"camera.filmSeconds":[6,40,1]};
  var WSPU_TARGETS=["core","node1","node2","node3","node4","node5","node6","headline","table","scene"];
  function wspuEsc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function wspuLs(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem(k)||"null");if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v));}catch(_){}return null;}
  WSPU.draft=wspuLs("wspu.draft")||{};WSPU.locked=wspuLs("wspu.locked")||{};
  /* the scene reads its settings with fetch: hand it the base file with the locked values and the draft laid over it. The base file itself is never edited here. */
  var WSPU_FETCH=window.fetch?window.fetch.bind(window):null;
  if(WSPU_FETCH&&!window.__wspuFetch){window.__wspuFetch=1;window.fetch=function(u,o){
    try{var s=typeof u==="string"?u:(u&&u.url)||"";if(s.indexOf("vendor/env/pitch-studio.settings.json")>=0&&!(o&&o.__wspu)){
      return WSPU_FETCH(u,o).then(function(r){return r.clone().json().then(function(j){(j.objects||[]).forEach(function(ob){var v=wspuEff(ob.id,ob);if(v!==undefined&&v!==null)ob.value=v;});
        return new Response(JSON.stringify(j),{status:200,headers:{"Content-Type":"application/json"}});}).catch(function(){return r;});});}}catch(_){}
    return WSPU_FETCH(u,o);};}
  function wspuBase(id){var m=WSPU.meta&&WSPU.meta[id];return m?(m.value!=null?m.value:m.default):undefined;}
  function wspuEff(id,ob){if(id in WSPU.draft)return WSPU.draft[id];if(id in WSPU.locked)return WSPU.locked[id];return ob?(ob.value!=null?ob.value:ob.default):wspuBase(id);}
  function wspuLoadMeta(cb){if(WSPU.meta)return cb&&cb();if(!WSPU_FETCH)return;
    WSPU_FETCH("vendor/env/pitch-studio.settings.json?t="+Date.now(),{cache:"no-store",__wspu:1}).then(function(r){return r.json();}).then(function(j){WSPU.meta={};WSPU.order=[];(j.objects||[]).forEach(function(o){WSPU.meta[o.id]=o;WSPU.order.push(o.id);});WSPU.lastSig="";cb&&cb();}).catch(function(){});}
  /* no WebGL: the stage builds no worlds, so the card reads the world definition itself and "inside" is a flag set by the chip */
  function wspuEnv(){var e=(window.__envList||[]).filter(function(x){return x.id===WSPU.ID;})[0];if(e||GL_OK)return e||null;
    if(!WSPU.fbw&&!WSPU.fbf&&WSPU_FETCH){WSPU.fbf=1;WSPU_FETCH("/api/world",{cache:"no-store",__wspu:1}).then(function(r){return r.json();}).then(function(w){var x=(w.environments||[]).filter(function(q){return (q.id||q.name)===WSPU.ID;})[0];if(x)WSPU.fbw={id:WSPU.ID,name:x.name,workflow:x.workflow||[],g:null};}).catch(function(){});}
    return WSPU.fbw||null;}
  function wspuInside(){if(!GL_OK)return !!WSPU.fb;try{return !!(HZORB&&HZORB.id===WSPU.ID);}catch(_){return false;}}
  function wspuNodeName(i){var v=wspuEff("node"+i+".name");return v||("Node "+i);}
  function wspuTName(t){if(t==="core")return L("HAMZA Core","نواة حمزة");if(t==="headline")return L("Headline card","كارت العنوان");if(t==="table")return L("Pitch table","طاولة العرض");if(t==="scene")return L("Whole scene","المشهد كله");
    var i=+t.slice(4);return L("Node ","عقدة ")+i+" · "+wspuNodeName(i);}
  function wspuKeys(t){var k=WSPU.order,pre=function(p){return k.filter(function(x){return x.indexOf(p)===0;});};
    if(t==="core")return ["color.core","shader.coreScale","shader.coreDrift","shader.coreAtmosphere"].filter(function(x){return k.indexOf(x)>=0;});
    if(/^node\d$/.test(t))return pre(t+".").concat(["color.node","shader.nodeScale"].filter(function(x){return k.indexOf(x)>=0;}));
    if(t==="headline")return pre("headline.");
    if(t==="table")return ["color.floor","shader.floorPulse","shader.dust","floor.visible"].filter(function(x){return k.indexOf(x)>=0;});
    return pre("physics.").concat(pre("post."),pre("camera."),["color.rim"].filter(function(x){return k.indexOf(x)>=0;}));}
  function wspuDirty(){return Object.keys(WSPU.draft).filter(function(k){return String(WSPU.draft[k])!==String(WSPU.locked[k]!==undefined?WSPU.locked[k]:wspuBase(k));});}
  /* ---- tone and palette gate for colours: purple, magenta, gold, brown, bright green and royal blue are snapped to the nearest locked colour ---- */
  function wspuHsv(h){h=String(h).replace("#","");if(h.length===3)h=h.replace(/./g,"$&$&");var r=parseInt(h.substr(0,2),16)/255,g=parseInt(h.substr(2,2),16)/255,b=parseInt(h.substr(4,2),16)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn,H=0;
    if(d){if(mx===r)H=((g-b)/d)%6;else if(mx===g)H=(b-r)/d+2;else H=(r-g)/d+4;H*=60;if(H<0)H+=360;}return [H,mx?d/mx:0,mx];}
  function wspuBanned(h){var a=wspuHsv(h),H=a[0],S=a[1],V=a[2];if(S<.18)return false;if(H>=255&&H<=345)return "purple or magenta";if(H>=25&&H<=70)return V<.62?"brown":"gold or cream";if(H>=85&&H<=160&&S>.5&&V>.55)return "bright green";if(H>=212&&H<=235&&S>.85&&V>.85)return "royal blue";return false;}
  function wspuNearest(h){var a=wspuHsv(h),best=WSPU_PAL[0],bd=9;WSPU_PAL.forEach(function(p){var b=wspuHsv(p),dh=Math.min(Math.abs(a[0]-b[0]),360-Math.abs(a[0]-b[0]))/180,d=dh+Math.abs(a[1]-b[1])*.4+Math.abs(a[2]-b[2])*.4;if(d<bd){bd=d;best=p;}});return best;}
  function wspuNorm(h){h=String(h||"").trim();if(h[0]!=="#")h="#"+h;if(/^#[0-9a-f]{3}$/i.test(h))h=h.replace(/./g,function(c,i){return i?c+c:c;});return /^#[0-9a-f]{6}$/i.test(h)?h.toUpperCase():null;}
  /* ---- the draft: set, undo, redo, discard, lock, export ---- */
  function wspuSet(id,val,why){if(!WSPU.meta||!(id in WSPU.meta))return "No setting called "+id+".";var m=WSPU.meta[id],cur=wspuEff(id),note="";
    if(m.type==="number"){var r=WSPU_RNG[id]||[-1e9,1e9,1];val=Number(val);if(isNaN(val))return "That is not a number.";var c=Math.max(r[0],Math.min(r[1],val));if(c!==val)note=" Kept inside "+r[0]+" to "+r[1]+".";val=c;}
    else if(m.type==="toggle")val=(val===true||val==="true"||val==="on"||val==="yes");
    else if(m.type==="colour"){var n=wspuNorm(val);if(!n)return "That colour is not valid.";var bn=wspuBanned(n);if(bn){var np=wspuNearest(n);note=" "+n+" is "+bn+", outside the locked palette; used "+np+" instead.";n=np;}val=n;}
    else val=String(val==null?"":val).slice(0,400);
    if(String(cur)===String(val))return note?note.trim():"No change.";
    var top=WSPU.undo[WSPU.undo.length-1],now=Date.now();
    if(top&&top.id===id&&now-top.t<900&&why!=="step"){top.to=val;top.t=now;}else{WSPU.undo.push({id:id,from:cur,to:val,t:now});if(WSPU.undo.length>80)WSPU.undo.shift();}
    WSPU.redo=[];WSPU.draft[id]=val;wspuPersist();wspuPreview();return "Draft: "+(m.label||id)+" is now "+val+"."+note;}
  function wspuApplyRaw(id,val){if(String(val)===String(WSPU.locked[id]!==undefined?WSPU.locked[id]:wspuBase(id)))delete WSPU.draft[id];else WSPU.draft[id]=val;}
  function wspuUndo(){var e=WSPU.undo.pop();if(!e)return "Nothing to undo.";WSPU.redo.push(e);wspuApplyRaw(e.id,e.from);wspuPersist();wspuPreview();return "Undone: "+((WSPU.meta[e.id]||{}).label||e.id)+".";}
  function wspuRedo(){var e=WSPU.redo.pop();if(!e)return "Nothing to redo.";WSPU.undo.push(e);wspuApplyRaw(e.id,e.to);wspuPersist();wspuPreview();return "Redone: "+((WSPU.meta[e.id]||{}).label||e.id)+".";}
  function wspuReset(id){var b=WSPU.locked[id]!==undefined?WSPU.locked[id]:wspuBase(id);var cur=wspuEff(id);if(String(cur)===String(b))return;WSPU.undo.push({id:id,from:cur,to:b,t:0});WSPU.redo=[];delete WSPU.draft[id];wspuPersist();wspuPreview();}
  function wspuDiscard(){var n=Object.keys(WSPU.draft).length;if(!n)return "No draft to discard.";Object.keys(WSPU.draft).forEach(function(k){WSPU.undo.push({id:k,from:WSPU.draft[k],to:WSPU.locked[k]!==undefined?WSPU.locked[k]:wspuBase(k),t:0});});WSPU.redo=[];WSPU.draft={};wspuPersist();wspuPreview();return "Draft discarded ("+n+").";}
  function wspuPersist(){wspuLs("wspu.draft",Object.keys(WSPU.draft).length?WSPU.draft:null);WSPU.lastSig="";try{hqReport();}catch(_){}wspuRender();}
  function wspuFile(){var out={id:WSPU.ID,note:"Edited and locked from the stage tweaks panel. Value is the locked value; default is the shipped value.",objects:[]};
    WSPU.order.forEach(function(k){var o=Object.assign({},WSPU.meta[k]);var v=k in WSPU.locked?WSPU.locked[k]:o.value;o.value=v;out.objects.push(o);});return JSON.stringify(out,null,1);}
  function wspuLock(ev){if(!ev||ev.isTrusted!==true){wspuToast(L("Lock needs your own press (mouse or touch). A pinch, swipe or voice cannot lock.","القفل محتاج ضغطتك أنت (ماوس أو لمس). القرص أو السحب أو الصوت ما يقفلوش."));return "Lock needs 39's own press on the Lock button.";}
    var d=wspuDirty();if(!d.length){WSPU.draft={};wspuPersist();return "Nothing to lock.";}
    d.forEach(function(k){WSPU.locked[k]=WSPU.draft[k];});WSPU.draft={};WSPU.undo=[];WSPU.redo=[];wspuLs("wspu.locked",WSPU.locked);wspuPersist();
    var body=wspuFile();try{WSPU_FETCH("/api/env-settings/"+WSPU.ID,{method:"POST",headers:{"Content-Type":"application/json"},body:body,__wspu:1}).then(function(r){WSPU.msg=r.ok?L("Locked and saved to vendor/env/pitch-studio.settings.json.","اتقفل واتحفظ في ملف الإعدادات."):L("Locked on this Mac. The brain has no save route yet: use Export file.","اتقفل على الجهاز ده. المخ مفيهوش مسار حفظ لسه: استعمل تصدير الملف.");wspuRender();}).catch(function(){WSPU.msg=L("Locked on this Mac. The brain has no save route yet: use Export file.","اتقفل على الجهاز ده. المخ مفيهوش مسار حفظ لسه: استعمل تصدير الملف.");wspuRender();});}catch(_){}
    wspuBeep();return "Locked "+d.length+" change"+(d.length>1?"s":"")+" by 39.";}
  function wspuExport(){try{var b=new Blob([wspuFile()],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="pitch-studio.settings.json";document.body.append(a);a.click();setTimeout(function(){a.remove();URL.revokeObjectURL(a.href);},800);}catch(_){}
    try{navigator.clipboard&&navigator.clipboard.writeText(wspuFile());}catch(_){}WSPU.exportedAt=Date.now();return "Settings file exported (the locked values) and copied.";}
  function wspuToast(t){try{toast(t);}catch(_){}}
  function wspuBeep(){try{if(soundOn&&typeof tick==="function")tick("KR");}catch(_){}try{if(soundOn&&navigator.vibrate)navigator.vibrate(10);}catch(_){}}
  /* live preview: the stage's own world rebuild, debounced. It reads the draft through the settings fetch above. The camera is not touched. */
  var wspuPrevT=null;
  function wspuPreview(){clearTimeout(wspuPrevT);wspuPrevT=setTimeout(function(){if(WSPU.apBusy||!WSPU_FETCH||!GL_OK)return;WSPU.apBusy=true;
    WSPU_FETCH("/api/world",{cache:"no-store",__wspu:1}).then(function(r){return r.json();}).then(function(w){try{applyWorld(w);}catch(_){}}).catch(function(){}).then(function(){setTimeout(function(){WSPU.apBusy=false;},500);});},800);}
  /* ---- DOM ---- */
  function wspuMount(){if(WSPU.layer||!document.body)return;var l=document.createElement("div");l.id="wspu";
    l.innerHTML='<svg id="wspuT" aria-hidden="true"><path class="tt"></path><circle class="td" r="3"></circle></svg><div id="wspuR" aria-hidden="true"><i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i><span></span></div>'+
      '<section id="wspuC" role="group" aria-label="Pitch Studio card"></section><section id="wspuP" role="dialog" aria-label="Tweaks" hidden></section><button type="button" id="wspuChip" data-op="enter"></button>';
    document.body.append(l);WSPU.layer=l;WSPU.svg=l.querySelector("#wspuT");WSPU.card=l.querySelector("#wspuC");WSPU.pan=l.querySelector("#wspuP");WSPU.ret=l.querySelector("#wspuR");WSPU.chip=l.querySelector("#wspuChip");
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){[WSPU.card,WSPU.pan,WSPU.chip].forEach(function(e){e.addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});});
    WSPU.chip.onclick=function(ev){ev.stopPropagation();try{userInput();}catch(_){}wspuOp("enter");};
    WSPU.card.addEventListener("click",function(ev){var b=ev.target.closest("[data-op]");if(!b)return;ev.stopPropagation();try{userInput();}catch(_){}wspuOp(b.getAttribute("data-op"),b.getAttribute("data-a"));});
    WSPU.pan.addEventListener("click",function(ev){var b=ev.target.closest("[data-op]");if(!b)return;ev.stopPropagation();try{userInput();}catch(_){}var op=b.getAttribute("data-op"),a=b.getAttribute("data-a"),k=b.getAttribute("data-k");
      if(op==="lock")return void wspuToast(wspuLock(ev));if(op==="set"){wspuSet(k,a);return;}if(op==="reset")return void wspuReset(k);wspuOp(op,a);});
    WSPU.pan.addEventListener("input",function(ev){var e=ev.target,k=e.getAttribute("data-k");if(!k)return;var f=e.getAttribute("data-f");
      if(f==="num"||f==="rng"){wspuSet(k,e.value);var o=WSPU.pan.querySelector('[data-k="'+k+'"][data-f="'+(f==="rng"?"num":"rng")+'"]');if(o)o.value=wspuEff(k);}
      else if(f==="txt")wspuSet(k,e.value);else if(f==="chk")wspuSet(k,e.checked);else if(f==="col"){wspuSet(k,e.value);}});
    WSPU.pan.addEventListener("change",function(ev){var e=ev.target,k=e.getAttribute("data-k"),f=e.getAttribute("data-f");if(!k)return;
      if(f==="hex"){var m=wspuSet(k,e.value);if(/palette|not valid/.test(m))wspuToast(m);wspuRender(true);}else if(f==="font")wspuSet(k+".font",e.value);else if(f==="tcol")wspuSet(k+".color",e.value);});
    wspuDrag(WSPU.pan,".th",function(){return {x:"px",y:"py"};});wspuDrag(WSPU.card,".ch",null);
    var dz=WSPU.pan;["dragover","drop"].forEach(function(n){dz.addEventListener(n,function(ev){ev.preventDefault();if(n==="drop"){wspuToast(L("This world has no image, video or PDF cards. Nothing to replace.","العالم ده مفيهوش كروت صور أو فيديو. مفيش حاجة تتبدل."));}});});}
  function wspuDrag(el,hs,keys){var d=null;el.addEventListener("pointerdown",function(ev){var h=ev.target.closest(hs);if(!h||ev.target.closest("button,input,select,textarea"))return;ev.stopPropagation();d={x:ev.clientX,y:ev.clientY,ox:el===WSPU.card?WSPU.off.x:(parseFloat(el.style.left)||el.getBoundingClientRect().left),oy:el===WSPU.card?WSPU.off.y:(parseFloat(el.style.top)||el.getBoundingClientRect().top),id:ev.pointerId};try{el.setPointerCapture(ev.pointerId);}catch(_){}el.classList.add("drag");});
    el.addEventListener("pointermove",function(ev){if(!d||ev.pointerId!==d.id)return;var nx=d.ox+ev.clientX-d.x,ny=d.oy+ev.clientY-d.y;
      if(el===WSPU.card){WSPU.off.x=nx;WSPU.off.y=ny;}else{var W=innerWidth,H=innerHeight,w=el.offsetWidth,h=el.offsetHeight;el.style.left=Math.max(4,Math.min(W-w-4,nx))+"px";el.style.top=Math.max(60,Math.min(H-h-70,ny))+"px";el.style.right=el.style.bottom="auto";el.classList.add("placed");}});
    var end=function(ev){if(!d)return;d=null;el.classList.remove("drag");try{el.releasePointerCapture(ev.pointerId);}catch(_){}if(el===WSPU.pan)wspuLs("wspu.pos",{l:el.style.left,t:el.style.top});else wspuLs("wspu.off",WSPU.off);};
    el.addEventListener("pointerup",end);el.addEventListener("pointercancel",end);}
  /* ---- data for the card ---- */
  function wspuData(){var en=wspuEnv(),st=[],wf=en?en.workflow||[]:[],cp=null;try{st=(window.__hamza&&__hamza.envSteps?__hamza.envSteps(WSPU.ID):[])||[];}catch(_){}
    var done=0,ask=0,work=0;wf.forEach(function(w,i){var s=st[i]||"next";if(s==="done")done++;else if(s==="asking")ask++;else if(s==="working")work++;});
    var nodes=(window.__pitchStudio&&__pitchStudio.nodes)||[],stretch=0,held=0;nodes.forEach(function(n){if(n.held)held++;});
    var ni=/^node\d$/.test(WSPU.sel||"")?+WSPU.sel.slice(4)-1:-1;if(ni>=0&&nodes[ni]){stretch=nodes[ni].p.distanceTo(nodes[ni].home);}else nodes.forEach(function(n){stretch=Math.max(stretch,n.p.distanceTo(n.home));});
    var off=0;try{var o=window.Elastic&&Elastic.offset?Elastic.offset("env:"+WSPU.ID):null;if(o)off=Math.sqrt(o.x*o.x+o.y*o.y+o.z*o.z);}catch(_){}
    return {en:en,wf:wf,st:st,done:done,ask:ask,work:work,total:wf.length,stretch:stretch,held:held,off:off,ni:ni};}
  function wspuStateOf(d){if(!d.total)return ["queued",L("Queued","في الطابور")];if(d.ni>=0){var s=d.st[d.ni]||"next";return s==="asking"?["hold",L("Needs you","محتاجك")]:s==="working"?["running",L("Running","شغال")]:s==="done"?["audit",L("Done, for audit","خلص، للمراجعة")]:s==="stopped"?["stop",L("Stopped","واقف")]:["queued",L("Queued","في الطابور")];}
    if(d.ask)return ["hold",L("Needs you","محتاجك")];if(d.work)return ["running",L("Running","شغال")];if(d.done===d.total)return ["audit",L("Ready for audit","جاهز للمراجعة")];return ["queued",L("Queued","في الطابور")];}
  function wspuTabs(){return [["status",L("Status","الحالة")],["metrics",L("Metrics","القياسات")],["physics",L("Physics","الفيزياء")],["workflow",L("Workflow","المسار")]];}
  function wspuRender(force){if(!WSPU.layer||!WSPU.meta)return;var d=wspuData(),stt=wspuStateOf(d),dirty=wspuDirty().length;
    var sig=[WSPU.sel,WSPU.tab,WSPU.open,stt[0],d.done,d.work,d.ask,d.total,dirty,LANG,WSPU.undo.length,WSPU.redo.length,WSPU.msg,Math.round(d.stretch*10),d.held,Object.keys(WSPU.draft).join()+Object.keys(WSPU.locked).join()].join("|");
    if(!force&&sig===WSPU.lastSig)return;WSPU.lastSig=sig;
    if(WSPU.sel){var t=WSPU.sel,ni=d.ni,e=wspuEff,body="";
      if(WSPU.tab==="status"){var nm=ni>=0?e("node"+(ni+1)+".name"):(t==="headline"?e("headline.title"):wspuTName(t)),dt=ni>=0?e("node"+(ni+1)+".detail"):(t==="headline"?e("headline.detail"):"");
        body='<div class="st"><span class="stp s-'+stt[0]+'">'+stt[1]+'</span>'+(ni>=0&&d.wf[ni]?'<small>'+wspuEsc(d.wf[ni].agent||"")+'</small>':'')+'</div><h4>'+wspuEsc(nm)+'</h4><p>'+wspuEsc(dt||L("Select a node, or press Tweak to edit this object.","اختار عقدة، أو دوس تعديل."))+'</p>'+(dirty?'<p class="dr">'+L("Draft: ","مسودة: ")+dirty+L(" change(s) wait for Lock."," تعديل مستني القفل.")+'</p>':'');}
      else if(WSPU.tab==="metrics")body='<div class="mx"><div><small>'+L("Steps","الخطوات")+'</small><b>'+d.done+' / '+d.total+'</b></div><div><small>'+L("Working","شغال")+'</small><b>'+d.work+'</b></div><div><small>'+L("Needs you","محتاجك")+'</small><b>'+d.ask+'</b></div><div><small>'+L("Draft","مسودة")+'</small><b>'+dirty+'</b></div><div><small>'+L("Held","ماسك")+'</small><b>'+d.held+'</b></div><div><small>'+L("Locked","مقفول")+'</small><b>'+Object.keys(WSPU.locked).length+'</b></div></div>';
      else if(WSPU.tab==="physics")body='<ul class="ph"><li><small>'+L("Tether stretch","مط الربط")+'</small><b>'+d.stretch.toFixed(2)+' u</b></li><li><small>'+L("Stiffness","الصلابة")+'</small><b>'+e("physics.stiffness")+'</b></li><li><small>'+L("Neighbour spring","نابض الجار")+'</small><b>'+e("physics.neighbour")+'</b></li><li><small>'+L("Open (0 to 1)","الفتح")+'</small><b>'+e("physics.spread")+'</b></li><li><small>'+L("Tether to Core","الربط بالنواة")+'</small><b>'+d.off.toFixed(2)+' u</b></li></ul><p class="ph2">'+L("Let go of a node and it settles back in about a second.","سيب العقدة وترجع في حوالي ثانية.")+'</p>';
      else body='<ol class="wf">'+d.wf.map(function(w,i){var s=d.st[i]||"next";return '<li class="w-'+s+(i===ni?" cur":"")+'"><button type="button" data-op="select" data-a="node'+(i+1)+'"><i>'+(i+1)+'</i><span><b>'+wspuEsc(e("node"+(i+1)+".name")||w.title)+'</b><small>'+wspuEsc((w.agent?w.agent+" · ":"")+(w.title||""))+'</small></span></button></li>';}).join("")+'</ol>';
      WSPU.card.className="wspu-card k-"+stt[0]+(wspuInside()?" in":" tag");
      WSPU.card.innerHTML='<header class="ch"><b>'+wspuEsc(wspuTName(t))+'</b><em class="stp s-'+stt[0]+'">'+stt[1]+'</em></header><nav class="tb" role="tablist">'+wspuTabs().map(function(x){return '<button type="button" role="tab" aria-selected="'+(WSPU.tab===x[0])+'" class="'+(WSPU.tab===x[0]?"on":"")+'" data-op="tab" data-a="'+x[0]+'">'+x[1]+'</button>';}).join("")+'</nav><div class="bd">'+body+'</div>'+
        '<div class="ct"><button type="button" data-op="prev" aria-label="'+L("Previous object","الشيء اللي قبله")+'">&lsaquo;</button><button type="button" data-op="next" aria-label="'+L("Next object","الشيء اللي بعده")+'">&rsaquo;</button><button type="button" class="pr" data-op="tweak">'+L("Tweak","تعديل")+'</button><button type="button" data-op="leave">'+L("Back to stage","ارجع للمسرح")+'</button></div>';}
    wspuRenderPanel();}
  function wspuTips(t,keys){var tips=[],S=wspuEff;
    keys.forEach(function(k){var m=WSPU.meta[k],v=S(k);if(!m)return;
      if(m.type==="text"&&String(v).length>(/title|name/.test(k)?24:140))tips.push(L("Shorter reads better: ","الأقصر أوضح: ")+(m.label||k)+" "+String(v).length+L(" characters."," حرف."));
      if(m.type==="text"&&/\b(guarantee|best|revolutionary)\b/i.test(String(v)))tips.push(L("Claim wording: label it sourced or assumed.","صياغة ادعاء: حدد مصدر أو افتراض."));});
    if(keys.indexOf("physics.stiffness")>=0&&+S("physics.stiffness")>70)tips.push(L("Very stiff tethers feel rigid. Try 30 to 50.","الربط الصلب جامد. جرب 30 لـ 50."));
    if(keys.indexOf("physics.neighbour")>=0&&+S("physics.neighbour")>+S("physics.stiffness"))tips.push(L("Neighbour spring above stiffness makes nodes jitter.","نابض الجار أعلى من الصلابة بيهز العقد."));
    if(keys.indexOf("post.bloom")>=0&&+S("post.bloom")>.75)tips.push(L("High bloom washes out the glass. The stage caps it anyway.","البلوم العالي بيبهت الزجاج. المسرح بيحدّه."));
    if(keys.indexOf("shader.dust")>=0&&+S("shader.dust")>600)tips.push(L("Over 600 dust points can slow phones.","فوق 600 نقطة غبار ممكن تبطئ الموبايل."));
    if(keys.indexOf("shader.nodeScale")>=0&&+S("shader.nodeScale")>1.15)tips.push(L("Large nodes crowd the Core when the table is open.","العقد الكبيرة بتزحم النواة."));
    if(t==="scene"&&S("camera.filmEnabled")===false)tips.push(L("Film off: the camera stays on the free orbit.","الفيلم مقفول: الكاميرا على المدار الحر."));
    return tips.slice(0,3);}
  function wspuField(k){var m=WSPU.meta[k],v=wspuEff(k),b=WSPU.locked[k]!==undefined?WSPU.locked[k]:wspuBase(k),ch=String(v)!==String(b),h='<div class="fd'+(ch?" chg":"")+'"><label><span>'+wspuEsc(m.label||k)+'</span>'+(ch?'<button type="button" class="rs" data-op="reset" data-k="'+k+'" aria-label="'+L("Reset","رجّع")+'">'+L("Reset","رجّع")+'</button>':'')+'</label>';
    if(m.type==="text"){var long=String(v).length>50||/detail/.test(k),fnt=wspuEff(k+".font")||"Vonca",tc=wspuEff(k+".color")||"#EEF4F7";
      h+=(long?'<textarea rows="3" data-k="'+k+'" data-f="txt" maxlength="400">'+wspuEsc(v)+'</textarea>':'<input type="text" data-k="'+k+'" data-f="txt" maxlength="120" value="'+wspuEsc(v)+'">')+
        '<div class="row2"><select data-k="'+k+'" data-f="font" aria-label="Font">'+WSPU_FONTS.map(function(f){return '<option value="'+f[0]+'"'+(f[0]===fnt?" selected":"")+'>'+f[1]+'</option>';}).join("")+'</select><input type="color" data-k="'+k+'" data-f="tcol" value="'+tc.toLowerCase()+'" aria-label="Text colour"></div>';}
    else if(m.type==="colour"){h+='<div class="chips">'+WSPU_PAL.slice(0,8).map(function(p){return '<button type="button" class="sw'+(String(v).toUpperCase()===p?" on":"")+'" style="--c:'+p+'" data-op="set" data-k="'+k+'" data-a="'+p+'" aria-label="'+p+'"></button>';}).join("")+'</div><div class="row2"><input type="color" data-k="'+k+'" data-f="col" value="'+String(v).toLowerCase()+'" aria-label="Picker"><input type="text" data-k="'+k+'" data-f="hex" value="'+wspuEsc(String(v).toUpperCase())+'" maxlength="7" spellcheck="false"></div>';}
    else if(m.type==="number"){var r=WSPU_RNG[k]||[0,Math.max(10,v*2),1];h+='<div class="row2"><input type="range" min="'+r[0]+'" max="'+r[1]+'" step="'+r[2]+'" value="'+v+'" data-k="'+k+'" data-f="rng"><input type="number" min="'+r[0]+'" max="'+r[1]+'" step="'+r[2]+'" value="'+v+'" data-k="'+k+'" data-f="num"></div><div class="chips pre"><button type="button" data-op="set" data-k="'+k+'" data-a="'+r[0]+'">'+L("Min","أقل")+'</button><button type="button" data-op="set" data-k="'+k+'" data-a="'+(m.default!=null?m.default:b)+'">'+L("Default","الأصلي")+'</button><button type="button" data-op="set" data-k="'+k+'" data-a="'+r[1]+'">'+L("Max","أعلى")+'</button></div>';}
    else if(m.type==="toggle"){h+='<label class="sw2"><input type="checkbox" data-k="'+k+'" data-f="chk"'+(v===true||v==="true"?" checked":"")+'><i></i><span>'+(v===true||v==="true"?L("On","شغال"):L("Off","مقفول"))+'</span></label>';}
    return h+'</div>';}
  function wspuRenderPanel(){var p=WSPU.pan;if(!WSPU.open||!WSPU.sel){p.hidden=true;return;}
    var act=document.activeElement,keep=act&&p.contains(act)&&/INPUT|TEXTAREA|SELECT/.test(act.tagName)?act:null;
    if(keep&&WSPU.keepSig===WSPU.lastSig)return;
    var t=WSPU.sel,keys=wspuKeys(t),ch=wspuDirty().length,tips=wspuTips(t,keys);
    var chg=Object.keys(WSPU.draft).map(function(k){var m=WSPU.meta[k]||{},b=WSPU.locked[k]!==undefined?WSPU.locked[k]:wspuBase(k);return String(WSPU.draft[k])===String(b)?"":'<li><b>'+wspuEsc(m.label||k)+'</b><small>'+wspuEsc(String(b).slice(0,24))+' &rarr; '+wspuEsc(String(WSPU.draft[k]).slice(0,24))+'</small></li>';}).join("");
    if(keep){/* do not rebuild a field the person is typing in: update only the footer */var f=p.querySelector(".ft");if(f)f.innerHTML=wspuFoot(ch);return;}
    p.hidden=false;p.innerHTML='<header class="th"><b>'+L("Tweaks","تعديلات")+' · '+wspuEsc(wspuTName(t))+'</b><em class="'+(ch?"dft":"")+'">'+(ch?L("DRAFT","مسودة"):L("LOCKED","مقفول"))+'</em><button type="button" class="x" data-op="close" aria-label="'+L("Close","اقفل")+'">&times;</button></header>'+
      '<div class="tb2">'+(tips.length?'<ul class="tips">'+tips.map(function(x){return '<li>'+wspuEsc(x)+'</li>';}).join("")+'</ul>':'')+keys.map(wspuField).join("")+(chg?'<h5>'+L("What changed","اللي اتغير")+'</h5><ul class="chg">'+chg+'</ul>':'')+'</div><footer class="ft">'+wspuFoot(ch)+'</footer>';
    var pos=wspuLs("wspu.pos");if(pos&&pos.l&&innerWidth>640){p.style.left=pos.l;p.style.top=pos.t;p.style.right=p.style.bottom="auto";p.classList.add("placed");}}
  function wspuFoot(ch){return '<div class="msg">'+(WSPU.msg?wspuEsc(WSPU.msg):(ch?L("Draft: nothing is saved until 39 presses Lock.","مسودة: مفيش حاجة بتتحفظ لحد ما 39 يدوس قفل."):L("Matches the locked file.","زي الملف المقفول.")))+'</div><div class="bt"><button type="button" data-op="undo"'+(WSPU.undo.length?"":" disabled")+'>'+L("Undo","تراجع")+'</button><button type="button" data-op="redo"'+(WSPU.redo.length?"":" disabled")+'>'+L("Redo","إعادة")+'</button><button type="button" data-op="discard"'+(ch?"":" disabled")+'>'+L("Discard","إلغاء")+'</button><button type="button" data-op="export">'+L("Export file","تصدير الملف")+'</button><button type="button" class="pr" data-op="lock"'+(ch?"":" disabled")+'>'+L("Lock","قفل")+'</button></div>';}
  /* ---- operations (used by clicks, pinch-clicks and voice) ---- */
  function wspuResolve(q){q=String(q||"").trim().toLowerCase();if(!q)return null;if(WSPU_TARGETS.indexOf(q)>=0)return q;var m=q.match(/(\d)/);if(m&&+m[1]>=1&&+m[1]<=6&&/node|عقدة|step|خطوة|^\d$/.test(q))return "node"+m[1];
    if(/core|نواة/.test(q))return "core";if(/head|title|عنوان/.test(q))return "headline";if(/table|floor|طاولة/.test(q))return "table";if(/scene|world|whole|مشهد/.test(q))return "scene";
    for(var i=1;i<=6;i++){var n=wspuNodeName(i).toLowerCase();if(n&&(q.indexOf(n)>=0||n.indexOf(q)===0))return "node"+i;}return null;}
  function wspuOp(op,a){op=String(op||"").toLowerCase();wspuLoadMeta();
    if(op==="enter"){var en=wspuEnv();if(!en)return "The Pitch Studio world is not on the stage yet.";if(!GL_OK)WSPU.fb=true;else try{/* 57-ws-pitch-lab.js makes a click on this world open Tarek's lab page; this path keeps the in-stage scene reachable for editing */(typeof plabEnter==="function"?plabEnter:hzOrbEnter)(en);}catch(_){return "Could not fly in.";}WSPU.sel=WSPU.sel||"core";WSPU.lastSig="";hqReportSafe();return "Entering Pitch Studio.";}
    if(op==="leave"){WSPU.fb=false;try{if(GL_OK)hzOrbLeave();}catch(_){}WSPU.sel=null;WSPU.open=false;WSPU.lastSig="";hqReportSafe();wspuRender(true);return "Back on the stage.";}
    if(op==="select"){var t=wspuResolve(a)||WSPU.sel||"core";WSPU.sel=t;WSPU.lastSig="";hqReportSafe();wspuRender(true);return wspuTName(t)+" selected.";}
    if(op==="tweak"||op==="open"){if(a){var t2=wspuResolve(a);if(t2)WSPU.sel=t2;}WSPU.sel=WSPU.sel||"core";WSPU.open=true;WSPU.lastSig="";WSPU.keepSig=null;hqReportSafe();wspuRender(true);return "Tweaks open for "+wspuTName(WSPU.sel)+".";}
    if(op==="close"){WSPU.open=false;WSPU.lastSig="";hqReportSafe();wspuRender(true);return "Tweaks closed.";}
    if(op==="tab"){var tb=String(a||"status");if(["status","metrics","physics","workflow"].indexOf(tb)<0)return "No tab "+tb;WSPU.tab=tb;WSPU.lastSig="";wspuRender(true);return "Tab "+tb+".";}
    if(op==="next"||op==="prev"){var i=Math.max(0,WSPU_TARGETS.indexOf(WSPU.sel||"core")),n=WSPU_TARGETS.length;WSPU.sel=WSPU_TARGETS[(i+(op==="next"?1:n-1))%n];WSPU.lastSig="";WSPU.keepSig=null;hqReportSafe();wspuRender(true);return wspuTName(WSPU.sel)+" selected.";}
    if(op==="undo"){var r=wspuUndo();WSPU.keepSig=null;wspuRender(true);return r;}if(op==="redo"){var r2=wspuRedo();WSPU.keepSig=null;wspuRender(true);return r2;}
    if(op==="discard"){var r3=wspuDiscard();WSPU.keepSig=null;wspuRender(true);return r3;}
    if(op==="export")return wspuExport();
    if(op==="lock"||op==="approve")return "Lock needs 39's own press on the Lock button in the tweaks panel. Voice, pinch and swipe cannot lock.";
    return "Unknown op "+op;}
  function hqReportSafe(){try{hqReport();}catch(_){}}
  function wspuVoice(p){p=p||{};var op=String(p.op||p.operation||"status").toLowerCase();wspuLoadMeta();
    if(op==="status"){var d=wspuData();return "Pitch Studio: "+(wspuInside()?"inside":"outside")+"; "+(WSPU.sel?wspuTName(WSPU.sel)+" selected":"nothing selected")+"; tweaks "+(WSPU.open?"open":"closed")+"; "+wspuDirty().length+" draft change(s); steps "+d.done+"/"+d.total+".";}
    if(op==="set"){if(!WSPU.meta)return "Settings are still loading, try again.";var k=String(p.key||p.field||p.setting||"").trim(),val=p.value;if(!(k in WSPU.meta)){var kk=Object.keys(WSPU.meta).filter(function(x){return (WSPU.meta[x].label||"").toLowerCase().indexOf(k.toLowerCase())>=0&&k;})[0];if(kk)k=kk;}
      if(!(k in WSPU.meta)&&p.target&&p.field){var t=wspuResolve(p.target);if(t){var fk=wspuKeys(t).filter(function(x){return x.toLowerCase().indexOf(String(p.field).toLowerCase())>=0;})[0];if(fk)k=fk;}}
      var r=wspuSet(k,val);wspuRender(true);return r;}
    if(p.target&&(op==="select"||op==="tweak"||op==="open"))return wspuOp(op,p.target);
    return wspuOp(op,p.tab||p.target||p.value);}
  try{window.__hamza=window.__hamza||{};window.__hamza.pitchUi=wspuVoice;}catch(_){}
  /* stage_state: what is open here goes to the brain through hqReport */
  function wspuPanels(){if(!WSPU.sel&&!WSPU.open)return [];var d=wspuDirty().length;return [{id:"pitch-card",title:"Pitch Studio card",state:WSPU.sel?"open":"hidden",focus:!WSPU.open,detail:(WSPU.sel?wspuTName(WSPU.sel)+" · "+WSPU.tab:"")},{id:"pitch-tweaks",title:"Pitch Studio tweaks",state:WSPU.open?"open":"hidden",focus:WSPU.open,detail:WSPU.open?wspuTName(WSPU.sel)+" · "+d+" draft, "+Object.keys(WSPU.locked).length+" locked":""}];}
  try{window.__hamza.pitchPanels=wspuPanels;}catch(_){}
  /* ---- double-click / double-tap on an object: nearest object on screen ---- */
  function wspuPts(){var en=wspuEnv(),W=innerWidth,H=innerHeight,out=[];if(!en||!en.g||!GL_OK)return out;var ps=window.__pitchStudio,nodes=ps&&ps.nodes||[],v=new THREE.Vector3();
    function pr(x,y,z,local){if(local)v.set(x,y,z),en.g.localToWorld(v);else v.set(x,y,z);v.project(camera);return {x:(v.x*.5+.5)*W,y:(-v.y*.5+.5)*H,f:v.z<1};}
    nodes.forEach(function(n,i){n.g.getWorldPosition(v);var w=v.clone();v.project(camera);out.push({t:"node"+(i+1),x:(v.x*.5+.5)*W,y:(-v.y*.5+.5)*H,r:58,f:v.z<1});});
    if(nodes[0]&&nodes[0].g.parent){nodes[0].g.parent.getWorldPosition(v);v.project(camera);out.push({t:"core",x:(v.x*.5+.5)*W,y:(-v.y*.5+.5)*H,r:96,f:v.z<1});}else{var c=pr(0,.2,0,true);out.push({t:"core",x:c.x,y:c.y,r:96,f:c.f});}
    var hd=pr(0,-3.1,2.4,true);out.push({t:"headline",x:hd.x,y:hd.y,r:90,f:hd.f});var tb=pr(0,-2.25,0,true);out.push({t:"table",x:tb.x,y:tb.y,r:130,f:tb.f});var sc=pr(0,0,0,true);out.push({t:"scene",x:sc.x,y:sc.y,r:9999,f:sc.f});return out;}
  function wspuHit(x,y){var best=null,bd=1e9,pri={node:0,core:1,headline:2,table:3,scene:4};wspuPts().forEach(function(p){if(!p.f)return;var d=Math.hypot(p.x-x,p.y-y);if(d>p.r)return;if(p.t==="scene")d=5000;var key=d+(p.t.indexOf("node")===0?0:p.t==="core"?30:80);if(key<bd){bd=key;best=p.t;}});return best;}
  var wspuLast={t:0,x:0,y:0};
  function wspuDbl(x,y){if(!wspuInside())return false;wspuLoadMeta();var t=wspuHit(x,y)||"scene";WSPU.sel=t;WSPU.tab="status";WSPU.open=true;WSPU.lastSig="";WSPU.keepSig=null;hqReportSafe();wspuRender(true);wspuBeep();return true;}
  window.addEventListener("dblclick",function(ev){if(!ev.target||ev.target.tagName!=="CANVAS")return;if(wspuDbl(ev.clientX,ev.clientY)){ev.preventDefault();ev.stopImmediatePropagation();/* this world has its own tweaks panel: the generic one (56-ws-tweaks.js) stays shut here */}},true);
  window.addEventListener("hz-tweak",function(ev){var d=ev.detail||{};if(typeof d.x==="number"&&wspuDbl(d.x,d.y))ev.stopImmediatePropagation();},true);   // hand double-pinch
  window.addEventListener("pointerup",function(ev){if(ev.pointerType==="mouse"||!ev.target||ev.target.tagName!=="CANVAS")return;var n=Date.now();if(n-wspuLast.t<360&&Math.hypot(ev.clientX-wspuLast.x,ev.clientY-wspuLast.y)<28){wspuLast.t=0;wspuDbl(ev.clientX,ev.clientY);}else{wspuLast={t:n,x:ev.clientX,y:ev.clientY};}},true);
  window.addEventListener("keydown",function(ev){if(!WSPU.open)return;var tg=ev.target;if(ev.key==="Escape"){WSPU.open=false;WSPU.lastSig="";wspuRender(true);}
    else if((ev.metaKey||ev.ctrlKey)&&ev.key.toLowerCase()==="z"&&!(tg&&/INPUT|TEXTAREA/.test(tg.tagName)&&tg.type==="text")){ev.preventDefault();wspuOp(ev.shiftKey?"redo":"undo");}},true);
  /* ---- per-frame: follow the object, tether, reticle, layering ---- */
  function wspuTick(){requestAnimationFrame(wspuTick);if(document.hidden)return;WSPU.t++;if(WSPU.t%2)return;wspuMount();if(!WSPU.layer)return;
    var en=wspuEnv(),inside=wspuInside(),W=innerWidth,H=innerHeight,phone=W<640;
    if(en&&!WSPU.meta)wspuLoadMeta();
    if(inside&&!WSPU.sel&&WSPU.meta){WSPU.sel="core";WSPU.lastSig="";}
    if(!inside&&WSPU.sel&&GL_OK){/* left the world: the card and panel go with it */WSPU.sel=null;WSPU.open=false;WSPU.lastSig="";hqReportSafe();}
    var show=!!(en&&WSPU.sel&&WSPU.meta&&(inside||!GL_OK)),rt=WSPU.ret,card=WSPU.card,tt=WSPU.svg.querySelector(".tt"),td=WSPU.svg.querySelector(".td");
    var chipOn=!!(en&&!inside);WSPU.chip.style.display=chipOn?"":"none";if(chipOn)WSPU.chip.textContent=L("Pitch Studio tweaks","تعديلات ستوديو العرض");
    if(!show){card.style.display="none";rt.style.display="none";tt.style.display=td.style.display="none";WSPU.pan.hidden=true;document.body.classList.remove("wspu-in");return;}
    document.body.classList.add("wspu-in");wspuRender();card.style.display=(phone&&WSPU.open)?"none":"";if(WSPU.open)WSPU.pan.hidden=false;
    var pt=null,pts=GL_OK?wspuPts():[];for(var i=0;i<pts.length;i++)if(pts[i].t===WSPU.sel){pt=pts[i];break;}
    var ax=W*.5,ay=H*.5,vis=false;if(pt&&pt.f&&WSPU.sel!=="scene"){ax=pt.x;ay=pt.y;vis=true;}else if(pt&&WSPU.sel==="scene"){ax=pt.x;ay=pt.y;vis=false;}
    var cw=card.offsetWidth||250,ch=card.offsetHeight||150,tx,ty;
    if(!GL_OK){tx=12;ty=86;}else if(phone){tx=(W-cw)/2;ty=H-ch-(WSPU.open?Math.min(H*.6,420):96);}else{tx=ax+34+WSPU.off.x;ty=ay-ch-20+WSPU.off.y;if(tx+cw>W-8)tx=ax-cw-34+WSPU.off.x;}
    tx=Math.max(8,Math.min(W-cw-8,tx));ty=Math.max(70,Math.min(H-ch-80,ty));
    if(!WSPU.cx&&!WSPU.cy){WSPU.cx=tx;WSPU.cy=ty;}WSPU.cx+=(tx-WSPU.cx)*(REDUCED?1:.22);WSPU.cy+=(ty-WSPU.cy)*(REDUCED?1:.22);
    card.style.transform="translate3d("+WSPU.cx.toFixed(1)+"px,"+WSPU.cy.toFixed(1)+"px,0)";
    var showT=GL_OK&&vis&&!phone&&!(ax>WSPU.cx&&ax<WSPU.cx+cw&&ay>WSPU.cy&&ay<WSPU.cy+ch);tt.style.display=td.style.display=showT?"":"none";
    if(showT){var sx=Math.max(WSPU.cx,Math.min(WSPU.cx+cw,ax)),sy=ay<WSPU.cy?WSPU.cy:(ay>WSPU.cy+ch?WSPU.cy+ch:WSPU.cy+ch/2),mx=(sx+ax)/2,my=(sy+ay)/2-14;tt.setAttribute("d","M"+sx.toFixed(1)+" "+sy.toFixed(1)+" Q"+mx.toFixed(1)+" "+my.toFixed(1)+" "+ax.toFixed(1)+" "+ay.toFixed(1));td.setAttribute("cx",ax.toFixed(1));td.setAttribute("cy",ay.toFixed(1));}
    if(GL_OK&&vis){var sz=/^node/.test(WSPU.sel)?84:WSPU.sel==="core"?150:120;rt.style.cssText="display:block;width:"+sz+"px;height:"+sz+"px;transform:translate3d("+(ax-sz/2).toFixed(1)+"px,"+(ay-sz/2).toFixed(1)+"px,0)";rt.querySelector("span").textContent=wspuTName(WSPU.sel);}else rt.style.display="none";
    var sg=wspuPanels().map(function(p){return p.state+p.detail;}).join("|");if(sg!==WSPU.lastPan){WSPU.lastPan=sg;hqReportSafe();}}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){requestAnimationFrame(wspuTick);});else requestAnimationFrame(wspuTick);
  try{var wo=wspuLs("wspu.off");if(wo&&typeof wo.x==="number")WSPU.off=wo;}catch(_){}
