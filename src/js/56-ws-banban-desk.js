  /* ================= v2.1 BANBAN BUDGET DESK SPATIAL PANELS (Wasla, 25 Nov 2026) =================
     World id banban-budget-desk (Banna's scene). Five frosted-glass panels, each tethered by an SVG filament to its 3D object and read-only over the stage:
     budget status, cost lines, cash and invoicing, workflow steps, founder card. Anchors are found through the scene's own userData.hzEdit tags; no 3D model is touched.
     Select: single click on an object, or a chip. Edit: each panel's Edit button opens the double-click tweaks panel for that object (draft, undo, Lock needs 39).
     Voice: stageShow({action:"env_ui", env:"banban", op:"open|close|next|prev|edit", panel:"budget|cost|cash|flow|founder"}). Gesture: all controls are real buttons (pinch tap clicks them).
     Every figure is simulated (EGP is a placeholder, shares are illustrative). Nothing here approves anything: line-item approval stays 39's own click elsewhere. */
  var WSBD={id:"banban-budget-desk",layer:null,svg:null,ret:null,chips:null,cards:{},open:[],sel:null,col:1,cfg:{totalBudget:1000,currency:"EGP",columnScale:1},anc:{},t:0,ta:0,v:GL_OK?new THREE.Vector3():null};
  var WSBD_K=[["budget","Budget status","حالة الميزانية"],["cost","Cost lines","بنود التكلفة"],["cash","Cash and invoicing","النقد والفواتير"],["flow","Workflow steps","خطوات العمل"],["founder","Founder card","كارت المؤسس"]];
  var WSBD_BH=[.8,1.5,1.2,1.9,1.1],WSBD_LN=[3,6,5,7,4];
  var WSBD_IDS={budget:["brandName","tagline","totalBudget","currency"],cost:["columnScale","accentColour","currency"],cash:["currency","ribbonFlow","totalBudget"],flow:["accentColour","columnScale"],founder:["founderName","founderTitle","founderMedia"]};
  function wsbdEsc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function wsbdName(k){var r=WSBD_K.filter(function(x){return x[0]===k;})[0];return r?L(r[1],r[2]):k;}
  function wsbdEnv(){return (window.__envList||[]).filter(function(e){return e.id===WSBD.id;})[0]||null;}
  function wsbdIn(){return !!(HZORB&&HZORB.id===WSBD.id);}
  function wsbdFind(){var out={bodies:[]};try{if(!envGroup)return out;var g=null;envGroup.children.forEach(function(c){if(c.userData&&c.userData.envId===WSBD.id)g=c;});if(!g)return out;
    g.traverse(function(o){var h=o.userData&&o.userData.hzEdit;if(!h||h.env!==WSBD.id)return;var i=h.ids||[];
      if(i.indexOf("columnScale")>=0&&i.indexOf("currency")<0)out.bodies.push(o);else if(i.indexOf("brandName")>=0)out.brand=o;else if(i.indexOf("founderName")>=0)out.fcard=o;else if(i.indexOf("founderMedia")>=0)out.portrait=o;});
    var v=new THREE.Vector3();out.bodies.sort(function(a,b){a.getWorldPosition(v);var x=v.x;b.getWorldPosition(v);return x-v.x;});}catch(_){}return out;}
  function wsbdAnchor(k){var A=WSBD.anc,o=null;
    if(k==="budget")o=A.brand;else if(k==="founder")o=A.fcard||A.portrait;else if(k==="cost")o=(A.bodies||[])[WSBD.col]||(A.bodies||[])[0];else if(k==="cash")o=(A.bodies||[])[3]||(A.bodies||[])[0];else if(k==="flow")o=(A.bodies||[])[0];
    return o||null;}
  function wsbdData(){var en=wsbdEnv(),wf=en?en.workflow||[]:[],st=[];try{st=(window.__hamza.envSteps(WSBD.id)||[]);}catch(_){}var done=0,ask=0,work=0;
    wf.forEach(function(w,i){var s=st[i]||"next";if(s==="done")done++;else if(s==="asking")ask++;else if(s==="working")work++;});return {wf:wf,st:st,done:done,ask:ask,work:work,n:wf.length};}
  function wsbdMoney(x){return Math.round(x).toLocaleString("en-US")+" "+wsbdEsc(WSBD.cfg.currency)+"*";}
  function wsbdShare(i){var s=0;WSBD_BH.forEach(function(h){s+=h;});return (+WSBD.cfg.totalBudget||0)*WSBD_BH[i]/s;}
  var WSBD_W={done:["Done","تم"],working:["Working","شغال"],asking:["Needs 39","محتاج ٣٩"],stopped:["Stopped","واقف"],next:["Next","الجاي"]};
  function wsbdBody(k){var d=wsbdData(),sim='<p class="sim">'+L("* Simulated. Currency is a placeholder until Banban confirms it.","* محاكاة. العملة مؤقتة لحد ما بانبان تأكدها.")+'</p>',h="";
    if(k==="budget"){var s=d.ask?["hold",L("Needs 39","محتاج ٣٩")]:d.work?["running",L("Running","شغال")]:d.n&&d.done===d.n?["audit",L("Ready for audit","جاهز للمراجعة")]:["idle",L("No brief running","مفيش شغل شغال")];
      h='<div class="mx"><div><small>'+L("Budget","الميزانية")+'</small><b>'+wsbdMoney(WSBD.cfg.totalBudget)+'</b></div><div><small>'+L("Stages","المراحل")+'</small><b>'+d.done+' / '+d.n+'</b></div><div><small>'+L("Needs 39","محتاج ٣٩")+'</small><b>'+d.ask+'</b></div></div><p class="st s-'+s[0]+'">'+s[1]+'</p>'+sim;}
    else if(k==="cost"){var i=WSBD.col,w=d.wf[i]||{},s2=d.st[i]||"next";h='<div class="pick">'+WSBD_BH.map(function(_,j){return '<button type="button" data-col="'+j+'" aria-pressed="'+(j===WSBD.col)+'">'+(j+1)+'</button>';}).join("")+'</div><p class="ti">'+wsbdEsc(w.title||"")+'</p><div class="mx"><div><small>'+L("Lines","البنود")+'</small><b>'+WSBD_LN[i]+'</b></div><div><small>'+L("Share","الحصة")+'</small><b>'+wsbdMoney(wsbdShare(i))+'</b></div><div><small>'+L("State","الحالة")+'</small><b>'+L(WSBD_W[s2][0],WSBD_W[s2][1])+'</b></div></div>'+(i===2?'<p class="own">'+L("Line-item approval is Tarek only. No button here approves.","اعتماد البنود لطارق فقط. مفيش زرار هنا يعتمد.")+'</p>':'')+sim;}
    else if(k==="cash"){h='<div class="mx"><div><small>'+L("Cash and costs","النقد والتكاليف")+'</small><b>'+wsbdMoney(wsbdShare(3))+'</b></div><div><small>'+L("Invoicing","الفواتير")+'</small><b>'+wsbdMoney(wsbdShare(4))+'</b></div><div><small>'+L("Flow","الحركة")+'</small><b>'+(+WSBD.cfg.ribbonFlow||0).toFixed(1)+'x</b></div></div><p class="ti">'+L("The ribbon carries each stage into the next, intake to invoice.","الشريط بيوصل كل مرحلة بالتانية، من الاستلام للفاتورة.")+'</p>'+sim;}
    else if(k==="flow"){h='<ol class="wf">'+d.wf.map(function(w,i){var s3=d.st[i]||"next";return '<li class="w-'+s3+'"><i>'+(i+1)+'</i><span><b>'+wsbdEsc(w.title)+'</b><small>'+wsbdEsc((w.agent?w.agent+" · ":"")+L(WSBD_W[s3][0],WSBD_W[s3][1]))+'</small></span></li>';}).join("")+'</ol>';}
    else if(k==="founder"){var nm=wsbdEsc((WSBD.cfg.founderName||"Saleh Nojara")),tt=wsbdEsc(WSBD.cfg.founderTitle||"Executive Producer & Founder");
      h='<p class="ti">'+nm+'</p><p>'+tt+'</p><p class="own">'+L("Name and title as printed on the site About page. The portrait identity is not verified.","الاسم والمسمى زي المكتوب في صفحة About. هوية الصورة لسه مش متأكدة.")+'</p><p class="mono">hi@banbanfilms.com · Cairo, Riyadh, Dubai</p>';}
    return h;}
  function wsbdMount(){if(WSBD.layer||!document.body)return;var l=document.createElement("div");l.id="wsbd";l.setAttribute("aria-live","polite");
    l.innerHTML='<svg id="wsbdT" aria-hidden="true"></svg><div id="wsbdR" aria-hidden="true"><i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i><span></span></div><div id="wsbdC" role="toolbar"></div>';
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){l.addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});
    document.body.append(l);WSBD.layer=l;WSBD.svg=l.querySelector("#wsbdT");WSBD.ret=l.querySelector("#wsbdR");WSBD.chips=l.querySelector("#wsbdC");
    WSBD.chips.innerHTML=WSBD_K.map(function(r){return '<button type="button" data-p="'+r[0]+'"></button>';}).join("");
    WSBD.chips.onclick=function(ev){var b=ev.target.closest&&ev.target.closest("button[data-p]");if(!b)return;ev.stopPropagation();try{userInput();}catch(_){}wsbdOp(b.getAttribute("data-p"),WSBD.open.indexOf(b.getAttribute("data-p"))>=0&&WSBD.sel===b.getAttribute("data-p")?"close":"open");};}
  function wsbdCard(k){var c=WSBD.cards[k];if(c)return c;var el=document.createElement("section");el.className="wsbd-card";el.setAttribute("role","group");el.setAttribute("data-p",k);
    el.innerHTML='<header><b></b><em>'+L("Simulated","محاكاة")+'</em></header><div class="bd"></div><div class="ct"><button type="button" data-op="edit" class="pr"></button><button type="button" data-op="close"></button></div>';
    WSBD.layer.append(el);var p=document.createElementNS("http://www.w3.org/2000/svg","path");p.setAttribute("class","tt");var dt=document.createElementNS("http://www.w3.org/2000/svg","circle");dt.setAttribute("r","3");dt.setAttribute("class","td");WSBD.svg.append(p,dt);
    el.querySelector("[data-op=edit]").textContent=L("Edit","تعديل");el.querySelector("[data-op=close]").textContent=L("Close","اقفل");
    el.onclick=function(ev){var b=ev.target.closest&&ev.target.closest("button");if(!b)return;ev.stopPropagation();try{userInput();}catch(_){}
      if(b.hasAttribute("data-col")){WSBD.col=+b.getAttribute("data-col");wsbdDirty();return;}var op=b.getAttribute("data-op");if(op)wsbdOp(k,op);};
    el.addEventListener("pointerdown",function(){WSBD.sel=k;},true);
    return (WSBD.cards[k]={el:el,p:p,dt:dt,x:0,y:0,sig:""});}
  function wsbdDirty(){Object.keys(WSBD.cards).forEach(function(k){WSBD.cards[k].sig="";});}
  function wsbdOp(k,op){k=k||WSBD.sel||"budget";op=String(op||"open").toLowerCase();var ks=WSBD_K.map(function(r){return r[0];});
    if(op==="next"||op==="prev"){var i=ks.indexOf(WSBD.sel||"budget");k=ks[(i+(op==="next"?1:ks.length-1))%ks.length];op="open";}
    if(ks.indexOf(k)<0)return "No such panel.";
    if(op==="open"||op==="select"){var j=WSBD.open.indexOf(k);if(j>=0)WSBD.open.splice(j,1);WSBD.open.push(k);while(WSBD.open.length>2)WSBD.open.shift();WSBD.sel=k;wsbdDirty();return wsbdName(k)+" open.";}
    if(op==="close"){var q=WSBD.open.indexOf(k);if(q>=0)WSBD.open.splice(q,1);if(WSBD.sel===k)WSBD.sel=WSBD.open[WSBD.open.length-1]||null;var c=WSBD.cards[k];if(c){c.el.style.display="none";c.p.style.display=c.dt.style.display="none";}return wsbdName(k)+" closed.";}
    if(op==="edit"){var o=wsbdAnchor(k);if(!o)return "Nothing to edit yet.";try{window.__hamza.envHitObj=o;wseOpen({env:WSBD.id,ids:WSBD_IDS[k]});}catch(_){return "Tweaks panel not ready.";}return "Tweaks open for "+wsbdName(k)+".";}
    return "Unknown op "+op;}
  function wsbdVoice(p){p=p||{};var q=String(p.env||p.world||p.name||p.target||"").toLowerCase();
    if(!/banban|budget|بانبان/.test(q)&&!(WSBD.layer&&wsbdIn()&&(p.panel||/^(open|close|next|prev|edit)$/.test(String(p.op||"")))&&!q))return null;
    var pn=String(p.panel||p.card||"").toLowerCase(),k=null;WSBD_K.forEach(function(r){if(pn&&(pn===r[0]||r[1].toLowerCase().indexOf(pn)>=0||r[2]===pn))k=r[0];});
    var op=String(p.op||"open").toLowerCase();if(op==="enter"){try{var en=wsbdEnv();if(en){hzOrbEnter(en);return "Entering "+en.name+".";}}catch(_){}return "Could not fly in.";}
    if(op==="leave"){try{hzOrbLeave();}catch(_){}return "Back on the stage.";}
    return wsbdOp(k,op);}
  /* 25 Nov 2026 (iPad: toolbar taps eaten): a card never sits over the top toolbar. The clear line is the lowest edge of the toolbar buttons, whatever row they wrap to. */
  function wsbdTopClear(){var y=70;try{var tb=document.getElementById("wsA"),tp=document.getElementById("hzTopBar");if(tp)y=Math.max(y,Math.ceil(tp.getBoundingClientRect().bottom)+8);if(tb){tb.querySelectorAll("button").forEach(function(b){var r=b.getBoundingClientRect();if(r.width>0&&r.height>0&&getComputedStyle(b).visibility!=="hidden")y=Math.max(y,Math.ceil(r.bottom)+10);});}}catch(e){}return Math.min(y,Math.round(innerHeight*.3));}
  function wsbdTick(){requestAnimationFrame(wsbdTick);if(document.hidden)return;WSBD.t++;if(WSBD.t%2)return;wsbdMount();if(!WSBD.layer)return;
    var inw=wsbdIn(),W=innerWidth,H=innerHeight,phone=W<640;WSBD.layer.style.display=inw?"":"none";if(!inw){document.body.classList.remove("wsbd-in");return;}document.body.classList.add("wsbd-in");
    if(++WSBD.ta%30===1||!WSBD.anc.bodies||!WSBD.anc.bodies.length)WSBD.anc=wsbdFind();
    if(!WSBD.open.length&&!WSBD.auto){WSBD.auto=1;wsbdOp("budget","open");}
    WSBD.chips.querySelectorAll("button").forEach(function(b){var k=b.getAttribute("data-p");b.textContent=wsbdName(k);b.setAttribute("aria-pressed",String(WSBD.open.indexOf(k)>=0));});
    var minY=wsbdTopClear(),shown=0,selPt=null;WSBD_K.forEach(function(r){var k=r[0],c=WSBD.cards[k];if(WSBD.open.indexOf(k)<0){if(c){c.el.style.display="none";c.p.style.display=c.dt.style.display="none";}return;}
      c=wsbdCard(k);var d=wsbdData(),sig=[k,d.st.join(","),d.done,LANG,WSBD.col,WSBD.cfg.totalBudget,WSBD.cfg.currency,WSBD.cfg.ribbonFlow,WSBD.cfg.founderName,WSBD.cfg.founderTitle,WSBD.sel===k].join("|");
      c.el.style.display="";if(c.sig!==sig){c.sig=sig;c.el.querySelector("header b").textContent=wsbdName(k);c.el.querySelector(".bd").innerHTML=wsbdBody(k);c.el.classList.toggle("sel",WSBD.sel===k);}
      var ax=W*.5,ay=H*.5,front=true,o=wsbdAnchor(k);
      if(GL_OK&&o){o.getWorldPosition(WSBD.v);WSBD.v.project(camera);front=WSBD.v.z<1;ax=(WSBD.v.x*.5+.5)*W;ay=(-WSBD.v.y*.5+.5)*H;}
      var cw=c.el.offsetWidth||250,ch=c.el.offsetHeight||140,tx,ty;
      if(!GL_OK||phone){tx=(W-cw)/2;ty=H-ch-120-shown*(ch+8);}else{var right=ax<W*.55;tx=right?ax+36:ax-cw-36;ty=ay-ch/2;}
      tx=Math.max(8,Math.min(W-cw-8,tx));ty=Math.max(minY,Math.min(H-ch-96,ty));
      c.x+=(tx-c.x)*(REDUCED?1:.22);c.y+=(ty-c.y)*(REDUCED?1:.22);c.el.style.transform="translate3d("+c.x.toFixed(1)+"px,"+c.y.toFixed(1)+"px,0)";
      var show=GL_OK&&front&&!phone&&o;c.p.style.display=c.dt.style.display=show?"":"none";
      if(show){var sx=Math.max(c.x,Math.min(c.x+cw,ax)),sy=ay<c.y?c.y:(ay>c.y+ch?c.y+ch:c.y+ch/2);
        if(ax>c.x&&ax<c.x+cw&&ay>c.y&&ay<c.y+ch)c.p.style.display=c.dt.style.display="none";
        else{c.p.setAttribute("d","M"+sx.toFixed(1)+" "+sy.toFixed(1)+" Q"+((sx+ax)/2).toFixed(1)+" "+(((sy+ay)/2)-14).toFixed(1)+" "+ax.toFixed(1)+" "+ay.toFixed(1));c.dt.setAttribute("cx",ax.toFixed(1));c.dt.setAttribute("cy",ay.toFixed(1));}}
      if(WSBD.sel===k&&GL_OK&&front&&o)selPt=[ax,ay,wsbdName(k)];shown++;});
    var rt=WSBD.ret;if(selPt){rt.style.cssText="display:block;width:96px;height:96px;transform:translate3d("+(selPt[0]-48).toFixed(1)+"px,"+(selPt[1]-48).toFixed(1)+"px,0)";rt.querySelector("span").textContent=selPt[2];}else rt.style.display="none";}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){requestAnimationFrame(wsbdTick);});else requestAnimationFrame(wsbdTick);
  /* live values: the tweaks panel calls __hamza.envApply(env,key,value); mirror it, and read the saved settings file once */
  try{window.__hamza=window.__hamza||{};var wsbdPrev=window.__hamza.envApply;window.__hamza.envApply=function(id,k,v){if(id===WSBD.id){WSBD.cfg[k]=v;wsbdDirty();}return wsbdPrev?wsbdPrev.apply(this,arguments):undefined;};
    window.__hamza.wsbdOp=function(p){return wsbdVoice(Object.assign({env:"banban"},p||{}));};window.__hamza.wsbdVoice=wsbdVoice;}catch(_){}
  try{envSettingsLoad(WSBD.id).then(function(c){if(c)for(var q in c)WSBD.cfg[q]=c[q];wsbdDirty();});}catch(_){}
  /* select by click: a single click on a tagged object opens its panel (double-click still opens the tweaks panel) */
  (function(){var cv=document.getElementById("gl");if(!cv)return;var dn=null;cv.addEventListener("pointerdown",function(e){dn=[e.clientX,e.clientY,Date.now()];},true);
    cv.addEventListener("pointerup",function(e){if(!dn||!wsbdIn())return;var m=Math.abs(e.clientX-dn[0])+Math.abs(e.clientY-dn[1]),dt=Date.now()-dn[2];dn=null;if(m>8||dt>400)return;
      try{canvasPointer(e.clientX,e.clientY);raycaster.setFromCamera(mouse,camera);var h=window.__hamza.envEditHit(raycaster),o=window.__hamza.envHitObj;if(!h||h.env!==WSBD.id)return;var A=WSBD.anc,k=null,i=h.ids||[];
        if(i.indexOf("brandName")>=0)k="budget";else if(i.indexOf("founderName")>=0||i.indexOf("founderMedia")>=0)k="founder";
        else if(A.bodies&&A.bodies.indexOf(o)>=0){WSBD.col=A.bodies.indexOf(o);k=WSBD.col>=3?"cash":"cost";if(k==="cash")WSBD.col=Math.min(WSBD.col,4);}
        else if(o&&o.parent&&A.bodies){var ix=-1;A.bodies.forEach(function(b,n){if(b.parent===o.parent)ix=n;});if(ix>=0){WSBD.col=ix;k=ix>=3?"cash":"cost";}}
        if(k){wsbdOp(k,"open");wsbdDirty();}}catch(_){}},true);})();
