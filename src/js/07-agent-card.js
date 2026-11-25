  /* ================= AGENT CARD: role, delivers, live charts ================= */
  var stats={}, statsStub=false, cardCode=null, mode="free", focusCode=null, tourOrder=[], tourIdx=0, tourT=0, tourPhase="", tourStarted=false, quietT=0, interactT=0, holdWaiting=false, cameraTouched=false;
  function esc(t){return String(t==null?"":t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function fmtMs(ms){if(ms==null)return "none";if(ms<1000)return ms+"ms";var s=ms/1000;return s<60?s.toFixed(1)+"s":Math.round(s/60)+"m";}
  function ago(iso){if(!iso)return "never";var d=(Date.now()-Date.parse(iso))/1000;if(d<60)return "just now";if(d<3600)return Math.round(d/60)+" min ago";if(d<86400)return Math.round(d/3600)+" h ago";return Math.round(d/86400)+" days ago";}
  /* 19 Nov 2026 WS: compact 3-element card. The previous full card (charts, KPIs) is kept below as wsRenderCardFull, unused, for one-edit rollback. */
  function renderCard(code){
    var n=nodes[code];if(!n)return;try{acard.style.setProperty("--ac",acss(code));}catch(e){}
    var a=n.agent,live=(n.state==="working"||n.state==="running"||n.state==="audit"||n.state==="hold");
    var body=(n.out&&String(n.out).trim())||a.summary||a.role||"";
    var bio=String(a.summary||a.role||"").split(/(?<=[.!?])\s/)[0].slice(0,110),tk=(stats[code]&&stats[code].tasks)||0;   // 25 Nov 2026 BN: social-profile header, avatar + name + role pill + one-line bio + task counter
    acard.innerHTML='<div class="wc-top"><span class="wc-av'+(live?' on':'')+'" aria-hidden="true">'+esc(String(a.name||code).charAt(0))+'</span><span class="wc-id"><span class="nm">'+esc(a.name)+'</span><span class="wc-pill">'+esc(a.role||code)+'</span></span><span class="wc-cnt" title="Active tasks"><b>'+(live?1:0)+'</b><i>active</i></span><span class="x" role="button" tabindex="0" aria-label="Close">&times;</span></div>'+
      (bio?'<div class="wc-bio">'+esc(bio)+'</div>':'')+
      '<div class="wc-tabs" role="tablist"><button type="button" role="tab" aria-selected="true" class="wc-tab on" data-wc="tab-out">Outputs</button><button type="button" role="tab" aria-selected="false" class="wc-tab" data-wc="chat">Chat</button><button type="button" role="tab" aria-selected="false" class="wc-tab" data-wc="focus">Focus</button></div>'+
      '<div class="wc-body">'+esc(body)+'</div>';
    acard.querySelector(".x").onclick=function(){closeCard();goFree();};
    acard.querySelector('[data-wc="chat"]').onclick=function(){try{userInput();WSH.route[code]="direct";wsChatOpen(code);var ci=$("wsChat").querySelector(".wscf textarea");if(ci)setTimeout(function(){try{ci.focus();}catch(_){}},60);}catch(e){}};
    var wcOut=acard.querySelector('[data-wc="tab-out"]');if(wcOut)wcOut.onclick=function(){var c=acard.querySelector('[data-wc="chat"]');if(c)c.onclick();};   // outputs and files live in the agent's chat
    acard.querySelector('[data-wc="focus"]').onclick=function(){try{focus(code);}catch(e){}};
  }
  function wsRenderCardFull(code){
    var n=nodes[code];if(!n)return;try{acard.style.setProperty("--ac",acss(code));acard.style.setProperty("--acg",acss(code)+"55");}catch(e){}var a=n.agent,st=stats[code]||{tasks:0,done:0,blocked:0,approved:0,sentBack:0,avgMs:null,lastAt:null,days:new Array(14).fill(0),approvalRate:null};
    var days=st.days||[],N=days.length||14,max=Math.max(1,Math.max.apply(null,days.concat([0]))),W=500,H=170,PL=26,PB=22,PT=10,cw=(W-PL)/N,ch=H-PB-PT;
    var X=function(i){return PL+cw*(i+.5);},Y=function(v){return PT+ch-(v/max)*ch;};
    // grid, day columns, line and area
    var grid="";for(var g=0;g<=2;g++){var gy=PT+ch*g/2;grid+='<line x1="'+PL+'" y1="'+gy+'" x2="'+W+'" y2="'+gy+'" stroke="rgba(255,255,255,.07)"/><text x="'+(PL-6)+'" y="'+(gy+3)+'" text-anchor="end" fill="#8d9ab5" font-size="10">'+Math.round(max*(1-g/2))+'</text>';}
    var cols=days.map(function(v,i){var h=Math.max(2,(v/max)*ch);return '<rect class="bar" x="'+(PL+cw*i+3).toFixed(1)+'" y="'+(PT+ch-h).toFixed(1)+'" width="'+(cw-6).toFixed(1)+'" height="'+h.toFixed(1)+'" rx="3" fill="url(#gcol)" opacity="'+(v?.55:.18)+'" style="animation-delay:'+(i*.05).toFixed(2)+'s"><title>'+v+' tasks</title></rect>';}).join("");
    var pts=days.map(function(v,i){return [X(i),Y(v)];}),len=0;for(var k=1;k<pts.length;k++)len+=Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]);
    var line=pts.map(function(p,i){return (i?"L":"M")+p[0].toFixed(1)+" "+p[1].toFixed(1);}).join(" ");
    var area=line+" L"+X(N-1).toFixed(1)+" "+(PT+ch)+" L"+X(0).toFixed(1)+" "+(PT+ch)+" Z";
    var dots=pts.map(function(p,i){return days[i]?'<circle class="dot" cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="3.2" fill="#eaf7ff" style="animation-delay:'+(i*.12).toFixed(2)+'s"/>':"";}).join("");
    var chart='<svg class="big" viewBox="0 0 '+W+' '+H+'" width="100%" style="--len:'+len.toFixed(0)+';--w:'+(W-PL)+'px"><defs>'+
      '<linearGradient id="gcol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ee1ff"/><stop offset="1" stop-color="#3a6fb0" stop-opacity=".25"/></linearGradient>'+
      '<linearGradient id="garea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ee1ff" stop-opacity=".38"/><stop offset="1" stop-color="#5ee1ff" stop-opacity="0"/></linearGradient>'+
      '<linearGradient id="gline" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a6fb0"/><stop offset=".6" stop-color="#5ee1ff"/><stop offset="1" stop-color="#ffb454"/></linearGradient></defs>'+
      grid+cols+'<path class="area" d="'+area+'" fill="url(#garea)"/><path class="line" d="'+line+'" fill="none" stroke="url(#gline)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="'+len.toFixed(0)+'"/>'+dots+
      '<rect class="scan" x="'+PL+'" y="'+PT+'" width="2" height="'+ch+'" fill="#ffc27a" opacity=".7"/>'+
      '<text x="'+PL+'" y="'+(H-6)+'" fill="#8d9ab5" font-size="10">14 DAYS AGO</text><text x="'+(PL+(W-PL)/2)+'" y="'+(H-6)+'" text-anchor="middle" fill="#8d9ab5" font-size="10">7 DAYS AGO</text><text x="'+W+'" y="'+(H-6)+'" text-anchor="end" fill="#5ee1ff" font-size="10">TODAY</text></svg>';
    // approval gauge
    var C=2*Math.PI*52,rate=st.approvalRate,dec=st.approved+st.sentBack,off=C*(1-(rate||0));
    var gauge='<svg viewBox="0 0 150 150" width="150" height="150" style="--c:'+C.toFixed(1)+';--o:'+off.toFixed(1)+'"><defs><linearGradient id="gring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5ee1ff"/><stop offset="1" stop-color="#ffb454"/></linearGradient></defs>'+
      '<g class="ticks">'+Array.apply(null,Array(36)).map(function(_,t){return '<line x1="75" y1="5" x2="75" y2="'+(t%3?9:13)+'" stroke="rgba(255,255,255,.28)" transform="rotate('+(t*10)+' 75 75)"/>';}).join("")+'</g>'+
      '<circle cx="75" cy="75" r="52" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="12"/>'+
      '<circle class="ring" cx="75" cy="75" r="52" fill="none" stroke="url(#gring)" stroke-width="12" stroke-linecap="round" stroke-dasharray="'+C.toFixed(1)+'" stroke-dashoffset="'+C.toFixed(1)+'" transform="rotate(-90 75 75)"/>'+
      '<text x="75" y="76" text-anchor="middle" fill="#eaf0ff" font-size="30" font-weight="650">'+(rate==null?"none":Math.round(rate*100)+"%")+'</text>'+
      '<text x="75" y="96" text-anchor="middle" fill="#8d9ab5" font-size="10">'+(dec?st.approved+" OF "+dec+" APPROVED":"NO DECISIONS YET")+'</text></svg>';
    // outcome bars
    var top=Math.max(1,st.done,st.approved,st.sentBack,st.blocked);
    var ob=function(label,v,col,d){return '<div class="ob"><span>'+label+'</span><div class="tr"><i style="width:'+(v/top*100).toFixed(1)+'%;background:'+col+';animation-delay:'+d+'s"></i></div><b>'+v+'</b></div>';};
    acard.innerHTML='<span class="x">close</span>'+
      '<div class="hd"><span class="nm">'+esc(a.name)+'</span><span class="cd">'+esc(code)+'</span><span class="st '+esc(n.state)+'">'+esc(n.state)+'</span></div>'+
      '<div class="rl">'+esc(a.role)+(a.tools?"  /  writes files":"")+'</div>'+
      (a.summary?'<div class="sum">'+esc(a.summary)+'</div>':'')+
      '<div class="kpis">'+
        '<div class="kpi"><b>'+st.tasks+'</b><span>TASKS</span></div><div class="kpi"><b>'+st.done+'</b><span>DONE</span></div>'+
        '<div class="kpi"><b>'+fmtMs(st.avgMs)+'</b><span>AVG TIME</span></div><div class="kpi"><b>'+st.blocked+'</b><span>BLOCKED</span></div></div>'+
      '<div class="lbl">Activity, last 14 days'+(st.tasks?'':'  /  no runs yet')+'</div>'+chart+
      '<div class="row2"><div>'+gauge+'</div><div class="obs"><div class="lbl" style="margin-top:0">Outcomes</div>'+
        ob("Done",st.done,"linear-gradient(90deg,#3a6fb0,#5ee1ff)",0)+ob("Approved",st.approved,"linear-gradient(90deg,#5ee1ff,#5ee1ff)",.15)+
        ob("Sent back",st.sentBack,"linear-gradient(90deg,#ffb454,#ffd29a)",.3)+ob("Blocked",st.blocked,"linear-gradient(90deg,#ff5a64,#ff9aa0)",.45)+
        '<div class="lbl">Last active: '+esc(ago(st.lastAt))+'</div></div></div>'+
      (a.delivers&&a.delivers.length?'<div class="lbl tourhide">From the contract</div><div class="chips">'+a.delivers.map(function(d){return '<span class="chip">'+esc(d)+'</span>';}).join("")+'</div>':'')+
      '<div class="lbl tourhide">Latest output</div><div class="out">'+esc(n.out||"No output yet.")+'</div>'+
      '<div class="src">'+(statsStub?"STUB TEST DATA: not real work.":"Counted from the receipts on this Mac. Nothing here is estimated.")+'</div>';
    acard.querySelector(".x").onclick=function(){closeCard();goFree();};
  }
  function openCard(code,m){ if(!nodes[code])return; if(document.body.classList.contains("refson")&&!document.body.classList.contains("refsfull")){document.body.classList.remove("refson");$("refs").setAttribute("aria-hidden","true");} var changed=cardCode!==code; cardCode=code; focusCode=code; mode=m||"focus"; renderCard(code); var firstOpen=!acard.classList.contains("show"); if(firstOpen)window.__cardOpener=document.activeElement; acard.classList.add("show"); document.body.classList.add("carding"); if((changed||firstOpen)&&window.CerebroSpaceAudio)window.CerebroSpaceAudio.playNodeSnap(); if(firstOpen&&!matchMedia("(pointer:coarse)").matches){try{acard.focus({preventScroll:true});}catch(e){}} if(innerWidth<1500)$("dock").classList.add("off"); }
  function closeCard(){ var wasOpen=acard.classList.contains("show"); acard.classList.remove("show"); if(wasOpen&&window.__cardOpener&&window.__cardOpener.focus&&document.contains(window.__cardOpener)){try{window.__cardOpener.focus({preventScroll:true});}catch(e){}} window.__cardOpener=null; cardCode=null; document.body.classList.remove("carding"); hideOutputHolo(); }
  function warpToAgent(code,tour){
    var n=nodes[code],target=n&&n.group?n.group:(code==="KR"?coreGroup:null);if(!target)return false;
    var standoff=code==="KR"?Math.max(8,baseRadius()*.62):tour?(innerWidth<=768?17:20):(innerWidth<=768?16:13);
    return warpCameraToObject(target,{standoff:standoff,label:n.agent&&n.agent.name||"Sphere Core"});
  }
  function showDetail(code){ openCard(code,"focus"); warpToAgent(code,false); }
  function packet(code,inward){
    if(!GL_OK||REDUCED)return;var n=nodes[code];if(!n||!n.curve)return;
    var color=n.col||(inward?0xb4ddff:0x5ee1ff),s=glowSprite(color,1.1,1);   // v1.38 Banna: the packet rides the fibre in the agent's own hue (the outbound one was amber, which means waiting on 39)
    var dot=new THREE.Mesh(new THREE.SphereGeometry(.14,12,12),new THREE.MeshBasicMaterial({color:0xffffff}));
    var g=new THREE.Group();g.add(dot);g.add(s);orbit.add(g);packets.push({g:g,curve:n.curve,t:0,inward:inward,dur:1.1});
  }
  function ripple(code){
    if(!GL_OK)return;var n=nodes[code];if(!n||!n.group)return;
    var m=new THREE.Mesh(new THREE.RingGeometry(.6,.68,48),new THREE.MeshBasicMaterial({color:COL.core,transparent:true,opacity:.9,side:THREE.DoubleSide}));
    n.group.getWorldPosition(m.position);m.lookAt(camera.position);scene.add(m);ripples.push({m:m,t:0});
  }
  function focus(code){ if(mode==="tour")stopTour(); if(focusCode!==code)SR_FZ=1; openCard(code,"focus"); warpToAgent(code,false); }
  function startTour(){
    if(REDUCED||tourStarted)return;
    tourOrder=Object.keys(nodes).filter(function(k){return k!=="KR"&&nodes[k]&&nodes[k].group;});
    if(!tourOrder.length)return;
    cancelCameraWarp("tour-start");tourStarted=true;tourIdx=0;tourT=0;tourPhase="overview";closeCard();goFree();
    mode="tour";focusCode=null;document.body.classList.add("touring");
  }
  function stopTour(){ if(mode!=="tour")return; cancelCameraWarp("tour-stop");document.body.classList.remove("touring"); closeCard(); goFree(); }
  function goFree(){
    cancelCameraWarp("free-camera");
    if(GL_OK&&camera){ var p=camera.position,r=p.length(); if(r>.01){cam.tTheta=Math.atan2(p.z,p.x);cam.tPhi=Math.min(2.7,Math.max(.35,Math.acos(p.y/r)));cam.tRadius=Math.min(MAXR,Math.max(11,r));} }
    mode="free"; focusCode=null; document.body.classList.remove("touring");
  }
  function userInput(){ cancelCameraWarp("user-input");cameraTouched=true; hzRelease(); interactT=0; quietT=0; document.body.classList.remove("quiet"); if(mode==="tour")stopTour(); }
  addEventListener("mousemove",function(){ quietT=0; document.body.classList.remove("quiet"); });
  addEventListener("keydown",function(e){
    var typing=/INPUT|SELECT|TEXTAREA/.test(document.activeElement&&document.activeElement.tagName);
    if(e.key==="Escape"){ $("lightbox").classList.remove("show"); $("lbmedia").innerHTML=""; closeCard(); goFree(); if(typing)document.activeElement.blur(); userInput(); return; }
    if(typing) { userInput(); return; }
    if(e.key==="h"||e.key==="H"){ userInput(); handsToggle(); return; }
    if(e.key==="v"||e.key==="V"){ userInput(); hzToggle(); return; }
    if((e.key==="m"||e.key==="M")&&HZ.conv){ hzMute(); return; }
    if(e.key==="r"||e.key==="R"){ userInput(); resetPanels(); return; }
    if(e.key==="p"||e.key==="P"||e.key==="w"||e.key==="W"){ userInput(); $("dock").classList.toggle("off"); return; }
    if(e.key==="b"||e.key==="B"){ userInput(); e.preventDefault(); try{hzShow(true);$("hzin").focus();}catch(_){} return; }
    userInput();
  });

