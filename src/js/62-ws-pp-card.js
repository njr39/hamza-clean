  /* ================= 29 Nov 2026 WS: PP STATUS CARD (spatial, read-only) =================
     Frosted-glass card tethered to the Pitch Studio world (PP's own environment). Shows PP's current lane (updating, enhancing, fixing, upgrading),
     the last change and the next change. Source: runs/PP-backlog.json through GET /api/pp/status, polled every 5 s (live sync, no reload).
     Lane rule: backlog.current_lane if PP wrote one; else the lane of the first in_progress item; else "updating" when nothing is in progress.
     Last change: backlog.last_change, else the backlog's updated date. Next change: backlog.next_change, else the first open item (fix, enhance, upgrade).
     Nothing here edits the backlog, a model, the camera or an approval. Voice: stageShow action "pp_card" (ops show, hide, toggle, say).
     Gesture: every control is a real button inside #wspp, which 17-hands.js pinch-clicks. No WebGL: the card docks and the tether hides. */
  var WSPP={el:null,svg:null,p:null,dt:null,on:false,data:null,mt:0,x:0,y:0,t:0,poll:0,err:"",v:GL_OK?new THREE.Vector3():null,sig:""};
  var WSPP_L=[["updating","Updating","بيحدّث"],["enhancing","Enhancing","بيحسّن"],["fixing","Fixing","بيصلّح"],["upgrading","Upgrading","بيطوّر"]];
  var WSPP_MAP={fix:"fixing",enhance:"enhancing",upgrade:"upgrading"};
  function wsppEsc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function wsppAnchor(){var n=window.nodes&&nodes.PP;if(GL_OK&&n&&n.group)return {g:n.group};return wsppEnv();}   // 29 Nov: the card and reticle tether to PP's own node; the Pitch Studio world is only the fallback
  function wsppEnv(){return (window.__envList||[]).filter(function(e){return e.id==="pitch-studio";})[0]||null;}
  function wsppItems(b){var o=[];["fix","enhance","upgrade"].forEach(function(k){((b.lanes||{})[k]||[]).forEach(function(i){o.push({lane:k,i:i});});});return o;}
  function wsppView(b){var all=wsppItems(b),prog=all.filter(function(x){return x.i.status==="in_progress";})[0],open=all.filter(function(x){return x.i.status==="open"||x.i.status==="preview";})[0];
    var cur=b.current_lane&&WSPP_L.some(function(l){return l[0]===b.current_lane;})?b.current_lane:prog?WSPP_MAP[prog.lane]:"updating";
    var counts={};["fix","enhance","upgrade"].forEach(function(k){var a=((b.lanes||{})[k]||[]);counts[k]=[a.filter(function(i){return i.status==="open"||i.status==="in_progress"||i.status==="preview";}).length,a.length];});
    var last=b.last_change||(b.updated?(L("Backlog updated ","الباكلوج اتحدّث ")+b.updated):L("No change logged yet","لسه مفيش تغيير متسجّل"));
    var nx=b.next_change||(open?(open.i.id+" · "+open.i.item):L("Nothing queued","مفيش حاجة في الدور"));
    var tested=all.filter(function(x){return x.i.tested;}).length;
    return {cur:cur,counts:counts,last:last,next:nx,total:all.length,tested:tested,blocked:all.filter(function(x){return x.i.status==="blocked"||x.i.blocked_by;}).length};}
  function wsppMount(){if(WSPP.el||!document.body)return;var l=document.createElement("section");l.id="wspp";l.className="off";l.setAttribute("role","group");l.setAttribute("aria-live","polite");l.setAttribute("aria-label","PP status");
    l.innerHTML='<header><b>PP</b><em>'+L("Pitch Studio","استوديو البيتش")+'</em><button type="button" data-op="hide" aria-label="'+L("Close PP card","اقفل كارت PP")+'">&times;</button></header><div class="lanes" role="list"></div><dl></dl><div class="mx"></div><div class="ct"><button type="button" data-op="say">'+L("Read it aloud","اقراها بصوت")+'</button><button type="button" data-op="refresh">'+L("Refresh","حدّث")+'</button></div><p class="nt"></p>';
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){l.addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});
    l.querySelectorAll("button").forEach(function(b){b.onclick=function(ev){ev.stopPropagation();try{userInput();}catch(_){}wsppOp(b.getAttribute("data-op"));};});
    document.body.append(l);WSPP.el=l;
    var s=document.createElementNS("http://www.w3.org/2000/svg","svg");s.id="wsppT";s.setAttribute("aria-hidden","true");var p=document.createElementNS("http://www.w3.org/2000/svg","path");p.setAttribute("class","tt");var d=document.createElementNS("http://www.w3.org/2000/svg","circle");d.setAttribute("r","3");d.setAttribute("class","td");s.append(p,d);document.body.append(s);WSPP.svg=s;WSPP.p=p;WSPP.dt=d;
    var rt=document.createElement("div");rt.id="wsppR";rt.setAttribute("aria-hidden","true");rt.innerHTML='<i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i>';document.body.append(rt);WSPP.rt=rt;}
  function wsppFetch(){fetch(withT(BASE+"/api/pp/status"),{cache:"no-store",headers:TOKEN?{Authorization:"Bearer "+TOKEN}:{}}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();}).then(function(j){WSPP.err="";if(j.mtime!==WSPP.mt){WSPP.mt=j.mtime;WSPP.data=j.backlog;WSPP.ib=j.idea_bank;WSPP.ld=j.last_drop;WSPP.sig="";}}).catch(function(){WSPP.err=L("Backlog not reachable. Showing the last known state.","الباكلوج مش متاح. بعرض آخر حالة.");WSPP.sig="";});}
  function wsppPaint(){if(!WSPP.el)return;var el=WSPP.el,b=WSPP.data,sig=[WSPP.mt,WSPP.err,LANG,JSON.stringify(WSPP.ib||0),JSON.stringify(WSPP.ld||0)].join("|");if(sig===WSPP.sig)return;WSPP.sig=sig;
    if(!b){el.querySelector(".lanes").innerHTML="";el.querySelector("dl").innerHTML="";el.querySelector(".mx").innerHTML="";el.querySelector(".nt").textContent=WSPP.err||L("Waiting for the backlog.","مستني الباكلوج.");return;}
    var v=wsppView(b);
    el.querySelector(".lanes").innerHTML=WSPP_L.map(function(l){return '<span role="listitem" class="'+(l[0]===v.cur?"on":"")+'">'+L(l[1],l[2])+'</span>';}).join("");
    var ibN=WSPP.ib&&typeof WSPP.ib.count==="number"?String(WSPP.ib.count):null,ld=WSPP.ld&&(WSPP.ld.title||WSPP.ld.id)?(WSPP.ld.title||WSPP.ld.id)+(WSPP.ld.date?" · "+WSPP.ld.date:"")+(WSPP.ld.audit?" · "+WSPP.ld.audit:""):null;
    el.querySelector("dl").innerHTML='<dt>'+L("Status","الحالة")+'</dt><dd>'+L("Pitch Studio lab only. Never touches production.","معمل بيتش ستوديو بس. مبيلمسش الإنتاج.")+'</dd><dt>'+L("Last drop","آخر دروب")+'</dt><dd>'+(ld?wsppEsc(ld):L("No drop yet. PP runs on demand.","لسه مفيش دروب. PP بيشتغل عند الطلب."))+'</dd><dt>'+L("Idea Bank","بنك الأفكار")+'</dt><dd>'+(ibN!=null?ibN+L(" ideas"," فكرة"):L("Count not reported yet","العدد لسه مش متسجّل"))+'</dd><dt>'+L("Last change","آخر تغيير")+'</dt><dd>'+wsppEsc(v.last)+'</dd><dt>'+L("Next change","التغيير الجاي")+'</dt><dd>'+wsppEsc(v.next)+'</dd>';
    el.querySelector(".mx").innerHTML=[["fix",L("Fix","إصلاح")],["enhance",L("Enhance","تحسين")],["upgrade",L("Upgrade","تطوير")]].map(function(k){var c=v.counts[k[0]];return '<div><small>'+k[1]+'</small><b>'+c[0]+' / '+c[1]+'</b></div>';}).join("");
    el.querySelector(".nt").textContent=(WSPP.err?WSPP.err+" ":"")+L("Tested "+v.tested+" of "+v.total+". Blocked "+v.blocked+". Drafts wait for Tarek.","اتجرّب "+v.tested+" من "+v.total+". متعطّل "+v.blocked+". المسودات مستنية طارق.");}
  function wsppSay(){var b=WSPP.data;if(!b)return "PP backlog is not loaded yet.";var v=wsppView(b);var m="PP is "+v.cur+". Last change: "+v.last+". Next change: "+v.next+".";try{if(window.__hamza&&__hamza.speak)__hamza.speak(m);}catch(_){}try{toast(m);}catch(_){}return m;}
  function wsppOp(op){op=String(op||"toggle").toLowerCase();wsppMount();
    if(op==="show"||op==="select"||(op==="toggle"&&!WSPP.on)){WSPP.on=true;WSPP.el.classList.remove("off");wsppFetch();clearInterval(WSPP.poll);WSPP.poll=setInterval(wsppFetch,5000);return "PP status card open.";}
    if(op==="hide"||op==="close"||op==="toggle"){WSPP.on=false;WSPP.el.classList.add("off");clearInterval(WSPP.poll);WSPP.poll=0;WSPP.svg.style.display="none";WSPP.rt.style.display="none";return "PP status card closed.";}
    if(op==="refresh"){wsppFetch();return "Refreshing PP.";}
    if(op==="say"||op==="read"){return wsppSay();}
    return "Unknown op "+op;}
  function wsppVoice(p){p=p||{};return wsppOp(p.op||"show");}
  try{window.__hamza=window.__hamza||{};window.__hamza.ppCard=wsppVoice;}catch(_){}
  function wsppTick(){requestAnimationFrame(wsppTick);if(document.hidden||!WSPP.on||!WSPP.el)return;WSPP.t++;if(WSPP.t%2)return;wsppPaint();
    var W=innerWidth,H=innerHeight,phone=W<640,en=wsppAnchor(),el=WSPP.el,cw=el.offsetWidth||280,ch=el.offsetHeight||200,ax=W*.5,ay=H*.5,front=true;
    if(GL_OK&&en&&en.g){en.g.getWorldPosition(WSPP.v);WSPP.v.project(camera);front=WSPP.v.z<1;ax=(WSPP.v.x*.5+.5)*W;ay=(-WSPP.v.y*.5+.5)*H;}
    var tx,ty;if(!GL_OK||!en||phone){tx=phone?(W-cw)/2:W-cw-18;ty=phone?H-ch-96:86;}else{tx=ax+28;ty=ay-ch-18;}
    tx=Math.max(8,Math.min(W-cw-8,tx));ty=Math.max(70,Math.min(H-ch-80,ty));
    WSPP.x+=(tx-WSPP.x)*(REDUCED?1:.22);WSPP.y+=(ty-WSPP.y)*(REDUCED?1:.22);
    el.style.transform="translate3d("+WSPP.x.toFixed(1)+"px,"+WSPP.y.toFixed(1)+"px,0)";
    var show=GL_OK&&en&&front&&!phone;WSPP.svg.style.display=show?"":"none";WSPP.rt.style.display=show?"":"none";
    if(show){var sx=Math.max(WSPP.x,Math.min(WSPP.x+cw,ax)),sy=ay<WSPP.y?WSPP.y:(ay>WSPP.y+ch?WSPP.y+ch:WSPP.y+ch/2);
      WSPP.p.setAttribute("d","M"+sx.toFixed(1)+","+sy.toFixed(1)+" Q"+((sx+ax)/2).toFixed(1)+","+(Math.min(sy,ay)-24).toFixed(1)+" "+ax.toFixed(1)+","+ay.toFixed(1));
      WSPP.dt.setAttribute("cx",ax.toFixed(1));WSPP.dt.setAttribute("cy",ay.toFixed(1));
      WSPP.rt.style.transform="translate3d("+(ax-32).toFixed(1)+"px,"+(ay-32).toFixed(1)+"px,0)";}}
  requestAnimationFrame(wsppTick);

  /* 29 Nov: selecting PP's sphere (click, voice focus_agent or pinch) opens the card; the corner-bracket reticle follows it. Nothing else is touched. */
  setInterval(function(){try{if(cardCode==="PP"&&acard&&acard.classList.contains("show")&&!WSPP.on&&!WSPP.dis){WSPP.dis=1;wsppOp("show");}else if(cardCode!=="PP"){WSPP.dis=0;}}catch(_){}},600);
