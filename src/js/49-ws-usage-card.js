  /* ================= v1.53 USAGE CARD (Wasla, 21 Nov 2026) =================
     Frosted-glass spatial card (status, metrics) tethered by a filament to the Core. Read-only: it never moves the camera, a model or an approval.
     Source of truth (BL note BL-1795252124579): usage = voice-call usage. The only recorded rule is the 4:00 call cap (Karsa enforces it; this card only shows it).
     No call history is recorded anywhere, so the card shows "No history recorded". Live figures are what this page observed since load (HZ.state), labelled "this page".
     Voice: stageShow action "usage_card" (ops show, hide, toggle, expand, collapse). Gesture: the toggle is a real button, so the hand pinch-click presses it.
     No WebGL: the card docks bottom-left and the tether is hidden. Reduced motion: no spring, no filament flow. */
  var WSUC={el:null,svg:null,p:null,dt:null,open:false,full:true,x:0,y:0,t:0,v:GL_OK?new THREE.Vector3():null,calls:0,total:0,since:0,prev:"off",sig:"",CAP:240};
  function wsucFmt(s){s=Math.max(0,Math.floor(s));return Math.floor(s/60)+":"+("0"+(s%60)).slice(-2);}
  function wsucMount(){if(WSUC.el||!document.body)return;var l=document.createElement("section");l.id="wsuc";l.setAttribute("role","group");l.setAttribute("aria-label","Usage");
    l.innerHTML='<svg id="wsucT" aria-hidden="true"><path class="tt"></path><circle class="td" r="3"></circle></svg><div class="cd"></div>';
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){l.querySelector(".cd").addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});
    document.body.append(l);WSUC.el=l;WSUC.svg=l.querySelector("#wsucT");WSUC.p=l.querySelector(".tt");WSUC.dt=l.querySelector(".td");WSUC.cd=l.querySelector(".cd");}
  function wsucRender(el_s,state){var st=HZ.state,cap=WSUC.CAP,k,lab;
    if(st==="off"){k=WSUC.total?"idle":"idle";lab=L("No call","مفيش مكالمة");}
    else if(st==="connecting"){k="wait";lab=L("Connecting","بيتصل");}
    else if(el_s>=cap){k="stop";lab=L("Cap reached","وصل الحد");}
    else if(el_s>=cap-30){k="wrap";lab=L("Wrap up","اقفل قريب");}
    else{k="run";lab=L("On a call","على مكالمة");}
    var pct=Math.min(100,el_s/cap*100),sig=[k,Math.floor(el_s),WSUC.calls,Math.floor(WSUC.total),WSUC.full,LANG].join("|");
    if(sig===WSUC.sig)return;WSUC.sig=sig;
    WSUC.cd.className="cd k-"+k+(WSUC.full?" full":" min");
    WSUC.cd.innerHTML='<header><b>'+L("Usage","الاستخدام")+'</b><em class="stp s-'+k+'">'+lab+'</em></header>'+
      '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="'+cap+'" aria-valuenow="'+Math.floor(el_s)+'"><i style="width:'+pct.toFixed(1)+'%"></i></div>'+
      (WSUC.full?'<div class="mx"><div><small>'+L("Call cap","حد المكالمة")+'</small><b>'+wsucFmt(cap)+'</b></div><div><small>'+L("This call","المكالمة دي")+'</small><b>'+wsucFmt(el_s)+'</b></div><div><small>'+L("Left","المتبقي")+'</small><b>'+(st==="off"?"--:--":wsucFmt(cap-el_s))+'</b></div></div>'+
      '<div class="mx two"><div><small>'+L("Calls, this page","مكالمات الصفحة")+'</small><b>'+WSUC.calls+'</b></div><div><small>'+L("Talk time, this page","وقت الكلام")+'</small><b>'+wsucFmt(WSUC.total+(st==="off"?0:el_s))+'</b></div></div>'+
      '<p class="nt">'+L("No call history is recorded. Counts start when this page loads. The cap is a rule: Karsa warns and closes the call.","مفيش سجل مكالمات. العدّ بيبدأ من تحميل الصفحة. الحد قاعدة: كارسا بينبه وبيقفل المكالمة.")+'</p>':'')+
      '<div class="ct"><button type="button" data-op="'+(WSUC.full?"collapse":"expand")+'" aria-label="'+(WSUC.full?L("Collapse usage","صغّر"):L("Expand usage","كبّر"))+'">'+(WSUC.full?L("Collapse","صغّر"):L("Expand","كبّر"))+'</button>'+
      '<button type="button" data-op="hide" aria-label="'+L("Hide usage","اخفي")+'">'+L("Hide","اخفي")+'</button></div>';
    WSUC.cd.querySelectorAll("button").forEach(function(b){b.onclick=function(ev){ev.stopPropagation();try{userInput();}catch(_){}wsucOp(b.getAttribute("data-op"));};});}
  function wsucOp(op){op=String(op||"toggle").toLowerCase();if(op!=="hide"&&op!=="close")return "Usage card is voice-agent only and stays hidden.";
    if(op==="show"||op==="open"){WSUC.open=true;}else if(op==="hide"||op==="close"){WSUC.open=false;}else if(op==="toggle")WSUC.open=!WSUC.open;
    else if(op==="expand")WSUC.full=true;else if(op==="collapse"||op==="min")WSUC.full=false;else return "Unknown op "+op;
    if(op==="show"||op==="open"||op==="toggle"&&WSUC.open)WSUC.full=true;WSUC.sig="";if(WSUC.el)WSUC.el.style.display=WSUC.open?"":"none";
    return WSUC.open?"Usage card shown.":"Usage card hidden.";}
  function wsucTick(){requestAnimationFrame(wsucTick);if(document.hidden)return;WSUC.t++;if(WSUC.t%2)return;wsucMount();if(!WSUC.el)return;
    var now=Date.now(),st=HZ.state;
    if(st!=="off"&&WSUC.prev==="off"){WSUC.since=now;WSUC.calls++;}
    if(st==="off"&&WSUC.prev!=="off"){WSUC.total+=Math.min(WSUC.CAP,(now-WSUC.since)/1000);}
    WSUC.prev=st;var el_s=st==="off"?0:(now-WSUC.since)/1000;
    wsucRender(el_s,st);
    if(!WSUC.open){WSUC.el.style.display="none";return;}WSUC.el.style.display="";
    var W=innerWidth,H=innerHeight,phone=W<640,cd=WSUC.cd,cw=cd.offsetWidth||236,ch=cd.offsetHeight||90,ax=W*.5,ay=H*.5,front=true;
    if(GL_OK&&coreGroup){coreGroup.getWorldPosition(WSUC.v);WSUC.v.project(camera);front=WSUC.v.z<1;ax=(WSUC.v.x*.5+.5)*W;ay=(-WSUC.v.y*.5+.5)*H;}
    var tx,ty;if(!GL_OK||phone){tx=12;ty=H-ch-96;}else{tx=ax-cw-96;ty=ay+70;}
    tx=Math.max(8,Math.min(W-cw-8,tx));ty=Math.max(70,Math.min(H-ch-80,ty));
    WSUC.x+=(tx-WSUC.x)*(REDUCED?1:.2);WSUC.y+=(ty-WSUC.y)*(REDUCED?1:.2);
    cd.style.transform="translate3d("+WSUC.x.toFixed(1)+"px,"+WSUC.y.toFixed(1)+"px,0)";
    var show=GL_OK&&front&&!phone;WSUC.p.style.display=WSUC.dt.style.display=show?"":"none";
    if(show){var sx=Math.max(WSUC.x,Math.min(WSUC.x+cw,ax)),sy=ay<WSUC.y?WSUC.y:(ay>WSUC.y+ch?WSUC.y+ch:WSUC.y+ch/2);
      if(ax>WSUC.x&&ax<WSUC.x+cw&&ay>WSUC.y&&ay<WSUC.y+ch){WSUC.p.style.display=WSUC.dt.style.display="none";}
      else{WSUC.p.setAttribute("d","M"+sx.toFixed(1)+" "+sy.toFixed(1)+" Q"+((sx+ax)/2).toFixed(1)+" "+((sy+ay)/2-14).toFixed(1)+" "+ax.toFixed(1)+" "+ay.toFixed(1));WSUC.dt.setAttribute("cx",ax.toFixed(1));WSUC.dt.setAttribute("cy",ay.toFixed(1));}}}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){requestAnimationFrame(wsucTick);});else requestAnimationFrame(wsucTick);
  try{window.__hamza=window.__hamza||{};window.__hamza.usageCard=function(p){p=p||{};return wsucOp(p.op||"toggle");};}catch(_){}
