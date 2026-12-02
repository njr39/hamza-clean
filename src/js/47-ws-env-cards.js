  /* ================= v1.51 WORLD SPATIAL CARDS + RETICLE (Wasla, 21 Nov 2026) =================
     Film Studio, Wonderlab and Young and Human each get frosted-glass spatial cards (status, metrics, physics, workflow) that are tethered to the world:
     a thin SVG filament runs from the card to the world's projected position, and the selected world wears a corner-bracket reticle (cobalt/ice-cyan).
     Read-only over the stage: nothing here changes a 3D model, a camera, or an approval. The state is the agents' own (ENVCP / stepState), polled each second.
     Voice: stageShow action "env_ui" (ops select, enter, leave, next, prev, close) so the ElevenLabs layer drives it. Gesture: every control is a real button,
     so the hand pinch-click in 17-hands.js presses it; thumbs and fist behaviour are untouched. No WebGL: cards dock in a column and the tether is hidden. */
  var WSEC={ids:["eea-awards-sphere","cistern-hall","elbatron-pitch"],   /* 25 Nov 2026 Tarek removed Film Studio, Wonderlab, Young and Human and Arc Showcase */layer:null,svg:null,cards:{},sel:null,step:0,last:{},v:GL_OK?new THREE.Vector3():null,t:0};
  var WSEC_N={"eea-awards-sphere":["EEA Awards","جوائز EEA"],"cistern-hall":["The Cistern","الصهريج"],"elbatron-pitch":["El Batron Talent (Pitch copy)","البطرون تالنت (نسخة البيتش)"]};
  var WSEC_B={on:{},ph:["T-2 preview","Stations","Brief to workflow"]};
  function wsecEsc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function wsecEnv(id){return (window.__envList||[]).filter(function(e){return e.id===id;})[0]||null;}
  function wsecData(id){var en=wsecEnv(id),cp=null;try{cp=window.__hamza&&__hamza.envCheckpoint?__hamza.envCheckpoint(id):null;}catch(_){}
    var wf=en?en.workflow||[]:[],states=[];try{states=(window.__hamza&&__hamza.envSteps?__hamza.envSteps(id):[])||[];}catch(_){}
    var done=0,ask=0,work=0;wf.forEach(function(w,i){var s=states[i]||"next";if(s==="done")done++;else if(s==="asking")ask++;else if(s==="working")work++;});
    var off=0;try{var o=window.Elastic&&Elastic.offset?Elastic.offset("env:"+id):null;if(o)off=Math.sqrt(o.x*o.x+o.y*o.y+o.z*o.z);}catch(_){}
    return {en:en,wf:wf,states:states,done:done,ask:ask,work:work,total:wf.length,off:off,cp:cp,live:!!(cp&&cp.steps)};}
  function wsecState(d){if(!d.total)return ["queued",L("Queued","في الطابور")];if(d.ask)return ["hold",L("Needs you","محتاجك")];if(d.work)return ["running",L("Running","شغال")];if(d.done===d.total)return ["audit",L("Ready for audit","جاهز للمراجعة")];return d.live?["queued",L("Queued","في الطابور")]:["idle",L("No brief running","مفيش شغل شغال")];}
  function wsecMount(){if(WSEC.layer||!document.body)return;var l=document.createElement("div");l.id="wsec";l.setAttribute("aria-live","polite");
    l.innerHTML='<svg id="wsecT" aria-hidden="true"></svg><div id="wsecR" aria-hidden="true"><i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i><span></span></div>';
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){l.addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});
    var chip=document.createElement("button");chip.type="button";chip.id="wsecChip";chip.setAttribute("data-op","select");l.append(chip);chip.onclick=function(ev){ev.stopPropagation();try{userInput();}catch(_){}wsecOp("showcase-arc","select");};
    document.body.append(l);WSEC.layer=l;WSEC.svg=l.querySelector("#wsecT");}
  function wsecCard(id){var c=WSEC.cards[id];if(c)return c;c=document.createElement("section");c.className="wsec-card";c.setAttribute("data-env",id);c.setAttribute("role","group");
    c.innerHTML='<header><b></b><em class="stp"></em></header><div class="mx"></div><div class="ph"></div><ol class="wf"></ol><div class="ct"></div>';
    WSEC.layer.append(c);var p=document.createElementNS("http://www.w3.org/2000/svg","path");p.setAttribute("class","tt");var dt=document.createElementNS("http://www.w3.org/2000/svg","circle");dt.setAttribute("r","3");dt.setAttribute("class","td");WSEC.svg.append(p,dt);
    WSEC.cards[id]={el:c,p:p,dt:dt,x:0,y:0,sig:""};return WSEC.cards[id];}
  function wsecName(id){var n=WSEC_N[id]||[id,id];return L(n[0],n[1]);}
  function wsecRender(id,full){var c=wsecCard(id),d=wsecData(id),st=wsecState(d),el=c.el;
    var sig=[full,Object.keys(WSEC_B.on).join(""),d.states.join(","),d.done,d.total,st[0],LANG,WSEC.step,Math.round(d.off*20)].join("|");if(c.sig===sig)return d;c.sig=sig;
    el.className="wsec-card k-"+st[0]+(full?" full":" tag")+(WSEC.sel===id?" sel":"");
    el.querySelector("b").textContent=wsecName(id);var s=el.querySelector(".stp");s.textContent=st[1];s.className="stp s-"+st[0];
    el.querySelector(".mx").innerHTML='<div><small>'+L("Steps","الخطوات")+'</small><b>'+d.done+' / '+d.total+'</b></div><div><small>'+L("Working","شغال")+'</small><b>'+d.work+'</b></div><div><small>'+L("Needs you","محتاجك")+'</small><b>'+d.ask+'</b></div>';
    var ph=el.querySelector(".ph");ph.textContent=L("Tether to Core: stretch ","الربط بالنواة: مط ")+d.off.toFixed(2)+L(" u, spring settles in about a second"," وحدة، بيرجع في حوالي ثانية");ph.style.display=full?"":"none";
    var ol=el.querySelector(".wf");ol.style.display=full?"":"none";
    if(full)ol.innerHTML=d.wf.map(function(w,i){var s2=d.states[i]||"next";return '<li class="w-'+s2+(i===WSEC.step?" cur":"")+'"><i>'+(i+1)+'</i><span><b>'+wsecEsc(w.title)+'</b><small>'+wsecEsc((w.agent?w.agent+" · ":"")+(w.detail||""))+'</small></span></li>';}).join("");
    var ex=el.querySelector(".ex");if(!ex){ex=document.createElement("div");ex.className="ex";el.insertBefore(ex,el.querySelector(".ct"));}
    if(id==="eea-awards-sphere"&&full)wsecEea(ex,d);else if(id==="cistern-hall"&&full)wsecCistern(ex,d);else{ex.innerHTML="";ex.style.display="none";}
    var ct=el.querySelector(".ct");
    ct.innerHTML=full?'<button type="button" data-op="prev" aria-label="'+L("Previous step","الخطوة اللي فاتت")+'">&lsaquo;</button><button type="button" data-op="next" aria-label="'+L("Next step","الخطوة الجاية")+'">&rsaquo;</button><button type="button" data-op="leave" class="pr">'+L("Back to stage","ارجع للمسرح")+'</button>':'<button type="button" data-op="enter" class="pr">'+L("Enter","ادخل")+'</button><button type="button" data-op="select">'+L("Select","اختار")+'</button>';
    ct.querySelectorAll("button").forEach(function(b){b.onclick=function(ev){ev.stopPropagation();try{userInput();}catch(_){}wsecOp(id,b.getAttribute("data-op"));};});
    var prev=WSEC.last[id];if(prev&&full&&d.ask>prev.ask){try{toast(wsecName(id)+L(" needs you"," محتاجك"));}catch(_){}}WSEC.last[id]={ask:d.ask};
    return d;}
  /* EEA Awards extras: simulated badge, T-2 phase rail (from the workflow's own phases), and a tap-to-build sample brief with a visible reward.
     Fictional brief, nothing is sent; the reward only says "ready for Tarek", never approved. Sound and haptic follow the stage's sound switch. */
  function wsecBeep(){try{if(soundOn&&typeof tick==="function")tick("KR");}catch(_){}try{if(soundOn&&navigator.vibrate)navigator.vibrate(12);}catch(_){}}
  function wsecEea(ex,d){var B=WSEC_B.on,n=Object.keys(B).length,labels=[L("Owner","المسؤول"),L("Draft","المسودة"),L("Human approver","المعتمد البشري")];
    var cur=d.wf[WSEC.step]||{},pi=WSEC_B.ph.indexOf(cur.phase||"");if(pi<0)pi=0;
    var sig=[n,Object.keys(B).join(),pi,LANG].join("|");if(ex.getAttribute("data-sig")===sig)return;ex.setAttribute("data-sig",sig);ex.style.display="";
    ex.innerHTML='<div class="sim">'+L("SIMULATED T-2 PREVIEW: 48 Hours to Doors","معاينة محاكاة T-2: 48 ساعة قبل الأبواب")+'</div>'+
      '<div class="rail" role="list">'+WSEC_B.ph.map(function(p,i){return '<span role="listitem" class="'+(i===pi?"on":i<pi?"dn":"")+'">'+wsecEsc(p)+'</span>';}).join("")+'</div>'+
      '<div class="bld"><small>'+L("Build a sample brief: tap each","ابني بريف تجريبي: اضغط كل واحدة")+'</small><div>'+labels.map(function(t,i){return '<button type="button" data-b="'+i+'" class="'+(B[i]?"got":"")+'" aria-pressed="'+(B[i]?"true":"false")+'">'+(B[i]?"&#10003; ":"")+t+'</button>';}).join("")+'</div>'+
      (n===3?'<p class="rw">'+L("Sample brief ready for Tarek's review. Simulated, nothing sent.","البريف التجريبي جاهز لمراجعة طارق. محاكاة، ولا حاجة اتبعتت.")+'</p>':'')+'</div>';
    ex.querySelectorAll("[data-b]").forEach(function(b){b.onclick=function(ev){ev.stopPropagation();try{userInput();}catch(_){}var k=b.getAttribute("data-b");if(WSEC_B.on[k])delete WSEC_B.on[k];else WSEC_B.on[k]=1;wsecBeep();ex.removeAttribute("data-sig");var c=WSEC.cards["eea-awards-sphere"];if(c)c.sig="";};});}
  /* The Cistern (2 Dec 2026): physics + settings telemetry read from the live settings the tweaks panel edits; draft/locked state; a hint to double-click. Read-only. */
  function wsecCistern(ex,d){var m=(window.WSTW_PUB&&WSTW_PUB.cur("cistern-hall"))||{},dr=(window.WSTW_PUB&&WSTW_PUB.drafts("cistern-hall"))||0,lk=window.WSTW_PUB&&WSTW_PUB.locked("cistern-hall");
    var f=function(k,n){var v=parseFloat(m[k]);return isFinite(v)?v.toFixed(n):"-";};
    var sig=[f("number.shaftIntensity",2),f("number.dust",2),f("number.grain",3),f("number.rigSpeed",2),dr,lk,LANG].join("|");if(ex.getAttribute("data-sig")===sig)return;ex.setAttribute("data-sig",sig);ex.style.display="";
    ex.innerHTML='<div class="sim">'+L("GENERATED SCENE: reference-inspired, not real client work","مشهد مولّد: مستوحى من صورة مرجعية، مش شغل عميل حقيقي")+'</div><div class="mx"><div><small>'+L("Shafts","الأشعة")+'</small><b>'+f("number.shaftIntensity",2)+'</b></div><div><small>'+L("Dust","الغبار")+'</small><b>'+f("number.dust",2)+'</b></div><div><small>'+L("Grain","الحبيبات")+'</small><b>'+f("number.grain",3)+'</b></div><div><small>'+L("Rig","الكاميرا")+'</small><b>'+f("number.rigSpeed",2)+'x</b></div></div>'+
      '<small class="hint">'+(lk?L("Locked by Tarek.","مقفول من طارق."):dr?L("Draft: "+dr+" change(s) waiting for Lock.","مسودة: "+dr+" تعديل مستني القفل."):L("Double-click any object to edit it.","دوس مرتين على أي عنصر لتعديله."))+'</small>';}
  function wsecOp(id,op){id=id||WSEC.sel||(HZORB&&HZORB.id);/* v2.0 HZORB lives in this bundle, not on window */if(WSEC.ids.indexOf(id)<0)return "No such world.";var en=wsecEnv(id);if(!en)return wsecName(id)+" is not on the stage yet.";
    if(op==="select"){WSEC.sel=id;WSEC.step=0;return wsecName(id)+" selected.";}
    if(op==="enter"){WSEC.step=0;try{hzOrbEnter(en);WSEC.sel=id;}catch(_){return "Could not fly in.";}return "Entering "+wsecName(id)+".";}
    if(op==="leave"||op==="close"){try{hzOrbLeave();}catch(_){}WSEC.sel=null;return "Back on the stage.";}
    var n=(wsecEnv(id).workflow||[]).length;if(!n)return "No steps.";
    if(op==="next")WSEC.step=(WSEC.step+1)%n;else if(op==="prev")WSEC.step=(WSEC.step-1+n)%n;else return "Unknown op "+op;
    try{window.__hamza.envPhaseOpen(id,WSEC.step+1);}catch(_){}return "Step "+(WSEC.step+1)+": "+(en.workflow[WSEC.step].title||"")+".";}
  function wsecTick(){requestAnimationFrame(wsecTick);if(document.hidden)return;WSEC.t++;if(WSEC.t%2)return;wsecMount();if(!WSEC.layer)return;
    var W=innerWidth,H=innerHeight,phone=W<640,inId=HZORB&&WSEC.ids.indexOf(HZORB.id)>=0?HZORB.id:null;if(inId&&WSEC.sel!==inId)WSEC.sel=inId;
    var shown=0,rt=WSEC.layer.querySelector("#wsecR"),selPt=null;
    WSEC.ids.forEach(function(id){var en=wsecEnv(id),c=WSEC.cards[id];
      if(!en){if(c)c.el.style.display="none";return;}
      var full=inId===id,showTag=!inId;if(HZ.state!=="off"||WSEC.sel!==id||(!full&&!showTag)){if(c){c.el.style.display="none";c.p.style.display="none";c.dt.style.display="none";}return;}
      c=wsecCard(id);wsecRender(id,full);c.el.style.display="";
      var ax=W*.5,ay=H*.5,front=true;
      if(GL_OK&&en.g){en.g.getWorldPosition(WSEC.v);WSEC.v.project(camera);front=WSEC.v.z<1;ax=(WSEC.v.x*.5+.5)*W;ay=(-WSEC.v.y*.5+.5)*H;}
      var cw=c.el.offsetWidth||220,ch=c.el.offsetHeight||110,tx,ty;
      if(!GL_OK||phone&&!full){tx=12;ty=84+shown*(ch+10);}
      else if(full){tx=phone?(W-cw)/2:W-cw-18;ty=phone?H-ch-96:86;}
      else{tx=ax+28;ty=ay-ch-18;}
      tx=Math.max(8,Math.min(W-cw-8,tx));ty=Math.max(70,Math.min(H-ch-80,ty));
      if(!front&&!full){c.el.style.opacity="0";c.el.style.pointerEvents="none";}else{c.el.style.opacity="";c.el.style.pointerEvents="";}
      c.x+=(tx-c.x)*(REDUCED?1:.22);c.y+=(ty-c.y)*(REDUCED?1:.22);
      c.el.style.transform="translate3d("+c.x.toFixed(1)+"px,"+c.y.toFixed(1)+"px,0)";
      var show=GL_OK&&(front||full)&&!(phone&&!full);c.p.style.display=c.dt.style.display=show?"":"none";
      if(show){var sx=Math.max(c.x,Math.min(c.x+cw,ax)),sy=ay<c.y?c.y:(ay>c.y+ch?c.y+ch:c.y+ch/2);
        if(ax>c.x&&ax<c.x+cw&&ay>c.y&&ay<c.y+ch){c.p.style.display=c.dt.style.display="none";}
        else{var mx=(sx+ax)/2,my=(sy+ay)/2-14;c.p.setAttribute("d","M"+sx.toFixed(1)+" "+sy.toFixed(1)+" Q"+mx.toFixed(1)+" "+my.toFixed(1)+" "+ax.toFixed(1)+" "+ay.toFixed(1));c.dt.setAttribute("cx",ax.toFixed(1));c.dt.setAttribute("cy",ay.toFixed(1));}}
      if(WSEC.sel===id&&GL_OK&&(front||full))selPt=[ax,ay,full];shown++;});
    if(selPt){var sz=selPt[2]?150:84;rt.style.cssText="display:block;width:"+sz+"px;height:"+sz+"px;transform:translate3d("+(selPt[0]-sz/2).toFixed(1)+"px,"+(selPt[1]-sz/2).toFixed(1)+"px,0)";rt.querySelector("span").textContent=wsecName(WSEC.sel);}
    else rt.style.display="none";
    var ch=WSEC.layer.querySelector("#wsecChip"),has=!!wsecEnv("showcase-arc");ch.style.display=has&&!inId&&!WSEC.sel&&HZ.state==="off"?"":"none";if(has)ch.textContent=L("Select ","اختار ")+wsecName("showcase-arc");
    document.body.classList.toggle("wsec-in",!!inId);}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){requestAnimationFrame(wsecTick);});else requestAnimationFrame(wsecTick);
  /* voice and tools: the ElevenLabs layer reaches this through stageShow({action:"env_ui", op, env}) */
  function wsecVoice(p){p=p||{};var q=String(p.env||p.world||p.name||p.target||"").toLowerCase(),id=null;
    WSEC.ids.forEach(function(k){var n=WSEC_N[k];if(q&&(k===q||q.replace(/[\s_]+/g,"-")===k||n[0].toLowerCase().indexOf(q)>=0||q.indexOf(n[0].toLowerCase())>=0||n[1]===q))id=k;});
    return wsecOp(id,String(p.op||"select").toLowerCase());}
  try{window.__hamza=window.__hamza||{};window.__hamza.envUi=wsecVoice;}catch(_){}
