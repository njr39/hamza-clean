  /* ================= v1.26 REVIEW: one floating card at a time ================= */
  // Everything waiting for Tarek (approvals, then questions) as separate translucent cards over the stage. One card in front,
  // the next ones peeking behind. Swipe (or the arrows, or the keyboard) moves between cards; nothing is ever approved by a
  // swipe. Each card is the checkpoint: the agents in order with their real first pages (tap to open the PDF), where the work
  // stands, and what Approve and Send back will do. Approve, and the next card comes forward.
  var RV={items:[],i:0,el:null,busy:false,drag:null};
  function rvEl(){if(RV.el)return RV.el;var d=document.createElement("div");d.id="rvq";d.setAttribute("role","dialog");d.setAttribute("aria-label",L("Review","المراجعة"));
    d.innerHTML='<div class="rvbar"><b>'+L("REVIEW","المراجعة")+'</b><span class="rvn"></span><button type="button" class="rvx" aria-label="'+L("Close","اقفل")+'">×</button></div>'+
      '<div class="rvstack"></div><div class="rvnav"><button type="button" class="rvp" aria-label="'+L("Previous","اللي قبله")+'">‹</button><span class="rvdots"></span><button type="button" class="rvnx" aria-label="'+L("Next","اللي بعده")+'">›</button></div>';
    document.body.append(d);RV.el=d;
    d.querySelector(".rvx").onclick=rvClose;d.querySelector(".rvp").onclick=function(){rvGo(-1);};d.querySelector(".rvnx").onclick=function(){rvGo(1);};
    addEventListener("keydown",function(e){if(!d.classList.contains("show")||/INPUT|TEXTAREA/.test((document.activeElement||{}).tagName||""))return;
      if(e.key==="ArrowRight")rvGo(LANG==="ar"?-1:1);else if(e.key==="ArrowLeft")rvGo(LANG==="ar"?1:-1);else if(e.key==="Escape")rvClose();});
    return d;}
  function rvLoad(){return hqApi("review").then(function(r){RV.items=(r&&r.items)||[];if(RV.i>=RV.items.length)RV.i=Math.max(0,RV.items.length-1);return RV.items;});}
  function rvOpen(focusChain){
    // v1.51 SINGLE APPROVAL PIPELINE (Banna, 19 Nov 2026): every Review lands in the one unified card (wsB, 32-ws-hud.js). The old full-screen stack below is only the fallback when that card is not mounted (no-WebGL or partner view).
    try{if(typeof wsBOpen==="function"&&wsBOpen(focusChain||null))return Promise.resolve(RW.items.length);}catch(_){}
    var d=rvEl();d.classList.add("show");document.body.classList.add("rvon");try{hzRelease();}catch(_){}
    try{if(mwIsSheet()){hzShow(false);Object.keys(HQ.st).forEach(function(k){if(HQ.st[k].open)hqClose(k);});}}catch(_){}   // one thing at a time on phone and iPad portrait
    return rvLoad().then(function(){if(focusChain){var k=RV.items.findIndex(function(x){return x.chainId===focusChain;});if(k>=0)RV.i=k;}rvRender();return RV.items.length;},function(){rvRender();return 0;});}
  function rvClose(){if(RV.el)RV.el.classList.remove("show");document.body.classList.remove("rvon");}
  function rvCard(cp,depth){var g=cp.gate||{},kind=g.kind||"approval",c=document.createElement("div");c.className="rvc d"+depth+" k-"+kind;c.setAttribute("data-chain",cp.chainId);
    var head=String(cp.task||"").split("\n")[0].replace(/^Client brief \(via Unmade intake\):\s*/i,"").slice(0,180);
    c.innerHTML='<div class="rvh"><span class="rvk">'+hqE(kind==="question"?L("NEEDS YOUR ANSWER","محتاج إجابتك"):L("FOR YOUR APPROVAL","للموافقة"))+'</span><span class="rvpj">'+hqE(cp.project||"")+'</span>'+(cp.revision?'<span class="rvrev">'+L("revision ","تعديل ")+cp.revision+'</span>':'')+'</div>'+
      '<h3></h3><div class="rvcp hqcp"></div>'+
      '<div class="rvsb"><textarea rows="2" placeholder="'+L("What should change? The team redoes it with this note.","إيه اللي يتغير؟ الفريق هيعيده بالملاحظة دي.")+'"></textarea></div>'+
      '<div class="rva">'+(kind==="question"
        ?'<button type="button" class="rvpj2">'+L("Open project","افتح المشروع")+'</button><button type="button" class="rvan ok">'+L("Answer","جاوب")+'</button>'
        :'<button type="button" class="rvback">'+L("Send back","رجّعه")+'</button><button type="button" class="rvok ok">'+L("Approve","وافق")+'</button>')+'</div>';
    c.querySelector("h3").textContent=head;
    var cpe=c.querySelector(".rvcp");cpe.innerHTML=cpHtml(cp,false);cpWire(cpe,cp.project);
    if(depth)return c;
    if(kind==="question"&&cp.q){   // v1.32 an agent's question, answered right here: the answer goes back to the agent that asked
      var qb=document.createElement("div");qb.className="rvq";qb.innerHTML='<b></b><div class="rvqt"></div>';qb.querySelector("b").textContent=(cp.q.name||g.agent||"")+L(" asks you"," بيسألك");qb.querySelector(".rvqt").innerHTML=hqMd(cp.q.full||cp.q.question||"");
      c.querySelector(".rvcp").replaceWith(qb);c.querySelector("h3").textContent=String(cp.q.task||"").split("\n")[0].slice(0,180);
      var sbq=c.querySelector(".rvsb"),taq=sbq.querySelector("textarea");sbq.classList.add("open");taq.placeholder=L("Type your answer. ","اكتب إجابتك. ")+(cp.q.name||"")+L(" carries on with it."," هيكمل بيها.");taq.setAttribute("aria-label",L("Your answer","إجابتك"));
      var an=c.querySelector(".rvan");an.textContent=L("Send answer","ابعت الإجابة");
      an.onclick=function(){var v=taq.value.trim();if(!v){taq.focus();return;}if(RV.busy)return;RV.busy=true;send({type:"answer",id:cp.q.id,text:v});rvDone(c,"up",L("Answer sent to ","الإجابة اتبعتت لـ ")+(cp.q.name||""));};}
    else if(kind==="question"){c.querySelector(".rvan").onclick=function(){rvClose();var qc=findCode(g.agent||"");   // 21 Nov 2026 BN: an agent's question is answered in that agent's direct chat, not in Hamza's widget
        if(qc&&typeof wsChatOpen==="function"&&WSH.on){try{WSH.route[qc]="direct";wsChatOpen(qc);var qi=$("wsChat").querySelector(".wscf textarea");if(qi)setTimeout(function(){try{qi.focus();}catch(_){}},60);return;}catch(_){}}
        var n=$("hzin");hzShow(true);n.focus();n.value=L("Answer for ","إجابة لـ ")+((g.agent||"")+": ");};
      c.querySelector(".rvpj2").onclick=function(){var pid=cp.project&&hqFindProject(cp.project);rvClose();hqOpen(pid?"project":"projects",pid?{id:pid.id||pid,tab:"Overview"}:{filter:"Waiting on 39"},"tarek");};}
    else{var sb=c.querySelector(".rvsb"),ta=sb.querySelector("textarea");
      if(cp.qa&&cp.qa.length){   // v1.32, 18 Nov 2026: built-first QA flags -- informational, never blocks Approve
        var qf=document.createElement("div");qf.className="rvqa";
        qf.innerHTML='<b>'+L("QA flags (non-blocking)","ملاحظات الجودة (مش مانعة)")+'</b><ul>'+cp.qa.slice(0,8).map(function(x){return '<li>'+hqE(x)+'</li>';}).join("")+'</ul>';
        c.querySelector(".rvcp").insertAdjacentElement("afterend",qf);}
      c.querySelector(".rvok").onclick=function(){if(RV.busy)return;RV.busy=true;send({type:"decision",chainId:cp.chainId,decision:"approve",mailTo:""});rvDone(c,"up",L("Approved","اتوافق عليه"));};
      c.querySelector(".rvback").onclick=function(){if(!c.classList.contains("sbopen")){c.classList.add("sbopen");ta.focus();this.textContent=L("Send it back","ابعته يرجع");return;}
        if(!ta.value.trim()){ta.focus();ta.placeholder=L("Write the note first","اكتب الملاحظة الأول");return;}
        if(RV.busy)return;RV.busy=true;send({type:"decision",chainId:cp.chainId,decision:"send_back",note:ta.value.trim()});rvDone(c,"down",L("Sent back","اترجع"));};}
    rvSwipe(c);return c;}
  function rvRender(){var d=rvEl(),st=d.querySelector(".rvstack"),n=RV.items.length;st.innerHTML="";
    d.querySelector(".rvn").textContent=n?(RV.i+1)+" / "+n:"";
    d.querySelector(".rvdots").innerHTML=RV.items.map(function(x,k){return '<i class="'+(k===RV.i?"on ":"")+(x.gate&&x.gate.kind==="question"?"q":"")+'"></i>';}).join("");
    d.querySelector(".rvp").disabled=RV.i<=0;d.querySelector(".rvnx").disabled=RV.i>=n-1;
    if(!n){st.innerHTML='<div class="rvc d0 empty"><h3>'+L("Nothing is waiting for you.","مفيش حاجة مستنياك.")+'</h3><p>'+L("New work lands here as a card when the team needs your approval or an answer.","أي شغل محتاجك هيوصل هنا ككارت.")+'</p></div>';return;}
    for(var k=Math.min(n-1,RV.i+2);k>=RV.i;k--)st.append(rvCard(RV.items[k],k-RV.i));}
  function rvGo(dir,fly){var n=RV.items.length,j=RV.i+dir;if(j<0||j>=n){var c=RV.el.querySelector(".rvc.d0");if(c){c.classList.add("bump");setTimeout(function(){c.classList.remove("bump");},260);}return;}
    var cur=RV.el.querySelector(".rvc.d0");if(cur&&fly!==false){cur.classList.add(dir>0?"outl":"outr");setTimeout(function(){RV.i=j;rvRender();},220);}else{RV.i=j;rvRender();}}
  function rvDone(c,where,label){var tag=document.createElement("div");tag.className="rvstamp";tag.textContent=label;c.append(tag);
    setTimeout(function(){c.classList.add(where==="up"?"outu":"outd");},380);
    setTimeout(function(){RV.items.splice(RV.i,1);if(RV.i>=RV.items.length)RV.i=Math.max(0,RV.items.length-1);RV.busy=false;rvRender();try{hqRefresh();}catch(_){}
      if(!RV.items.length)setTimeout(function(){if(!RV.items.length)rvClose();},1600);},760);}
  // swipe only moves between cards; it never approves or sends back (HAMZA Spatial v2.0)
  function rvSwipe(c){var x0=0,y0=0,dx=0,on=false;
    c.addEventListener("pointerdown",function(e){if(e.target.closest("button,textarea,input,a,.cprail"))return;on=true;x0=e.clientX;y0=e.clientY;dx=0;c.setPointerCapture(e.pointerId);c.classList.add("drag");});
    c.addEventListener("pointermove",function(e){if(!on)return;dx=e.clientX-x0;var dy=e.clientY-y0;if(Math.abs(dy)>Math.abs(dx)*1.4&&Math.abs(dx)<20)return;c.style.transform="translateX("+dx+"px) rotate("+(dx/40)+"deg)";});
    function end(){if(!on)return;on=false;c.classList.remove("drag");c.style.transform="";if(Math.abs(dx)>90)rvGo(dx<0?(LANG==="ar"?-1:1):(LANG==="ar"?1:-1));}
    c.addEventListener("pointerup",end);c.addEventListener("pointercancel",end);}
  // keep the stack current while it is open
  /* v1.31 WAITING FOR YOU: one chip, always on the stage, whenever work is stopped for Tarek. It says how many, the oldest one and how long it has
     waited, and one tap opens that exact review card. It never approves anything. */
  var RW={el:null,items:[],t:0};
  function rwEl(){if(RW.el)return RW.el;var b=document.createElement("button");b.type="button";b.id="hzwait";b.innerHTML='<i></i><b></b><span></span><em></em>';
    b.onclick=function(){rvOpen(RW.items[0]&&RW.items[0].chainId);};document.body.append(b);RW.el=b;return b;}
  function rwPaint(){var b=rwEl(),n=RW.items.length;var wb=typeof wsBOpen==="function"&&$("wsB");b.classList.toggle("on",n>0&&!wb);document.body.classList.toggle("haswait",n>0&&!wb);if(!n||wb)return;   // v1.51: the top-right "need you" pill is the one waiting chip; this older chip only shows when that pill is absent
    var it=RW.items[0],q=(it.gate||{}).kind==="question",mins=it.waiting_since?Math.max(0,Math.round((Date.now()-new Date(it.waiting_since).getTime())/60000)):null;
    var age=mins===null?"":mins<60?mins+"m":mins<1440?Math.floor(mins/60)+"h "+(mins%60)+"m":Math.floor(mins/1440)+"d";
    b.querySelector("b").textContent=n+" "+(n===1?L(q?"needs your answer":"waiting for you",q?"محتاج إجابتك":"مستني قرارك"):L("waiting for you","مستنيين قرارك"));
    b.querySelector("span").textContent=it.project||"";b.querySelector("em").textContent=age;
    b.setAttribute("aria-label",n+L(" waiting for you. Oldest: "," مستنيين قرارك. الأقدم: ")+(it.project||"")+(age?", "+age:"")+L(". Opens the review.",". يفتح المراجعة."));}
  function rwRefresh(){if(document.body.classList.contains("partner"))return;hqApi("review").then(function(r){RW.items=(r&&r.items)||[];rwPaint();try{if(typeof wsBRender==="function"&&$("wsB"))wsBRender();}catch(_){}},function(){});}   // 29 Nov 2026 WS: the unified card (wsB) draws as soon as the review list lands, not only after a brain event; rwPaint skips when wsB exists, so the waiting card never rendered on load
  function rwOnEvent(e){if(e.type==="hello"||e.type==="hold"||e.type==="approved"||e.type==="sent_back"||e.type==="chain_stopped"||e.type==="checkpoint"||e.type==="answered"||e.type==="question"||e.type==="done"){clearTimeout(RW.t);RW.t=setTimeout(rwRefresh,700);}}
  setInterval(function(){if(RW.items.length)rwPaint();},30000);setInterval(rwRefresh,120000);
  function rvOnEvent(e){if(typeof wslbReview==="function")return;if(!RV.el||!RV.el.classList.contains("show")||RV.busy)return;if(e.type==="hold"||e.type==="checkpoint"&&(e.gate==="approval"||e.gate==="question")||e.type==="approved"||e.type==="sent_back"){var cur=RV.items[RV.i];rvLoad().then(function(){if(cur){var k=RV.items.findIndex(function(x){return x.chainId===cur.chainId;});if(k>=0)RV.i=k;}rvRender();});}}
