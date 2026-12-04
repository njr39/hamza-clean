  /* ================= BRAIN ================= */
  var wsBO=1000;
  function connect(){
    ws=new WebSocket(withT(URL));
    ws.onopen=function(){wsBO=1000;statusEl.textContent=L("Connected","متوصل");statusEl.className="ok";statusEl.title="";hzRelayFlush();};
    ws.onclose=function(){statusEl.textContent=L("Offline · retrying","مش متوصل · بيحاول تاني");statusEl.className="off";setTimeout(connect,Math.round(Math.min(30000,wsBO)*(0.75+Math.random()*0.5)));wsBO=Math.min(30000,wsBO*2);};   /* 2 Dec 2026: back-off 1 s to 30 s with jitter, was a fixed 3 s */
    ws.onerror=function(){say("connection error");};
    ws.onmessage=function(m){var e;try{e=JSON.parse(m.data);}catch(x){return;}handle(e);};
  }
  function handle(e){var wsOn=false;try{wrfOnEvent(e);}catch(_){}try{wsOn=!!(WSH&&WSH.on);}catch(_){}   // v1.33 the four-zone HUD (32-ws-hud.js): its decision card opens instead of the full review stack
    try{if(e.type==="checkpoint")envOnCheckpoint(e);}catch(_){}try{hgOnEvent(e);}catch(_){}try{gdOnEvent(e);}catch(_){}try{rwOnEvent(e);if(e.type==="question"){setState(e.code,"asking",L("Asked you: ","بيسألك: ")+String(e.question||"").split("\n")[0]);toast((e.agent||e.code)+(wsOn?L(" has a question for you. Answer in the card at the top right."," عنده سؤال ليك. جاوب في الكارت اللي فوق على اليمين."):L(" has a question for you. Tap the amber chip to answer."," عنده سؤال ليك. دوس على الـ chip عشان تجاوب.")));}if(e.type==="answered")setState(e.code,"idle","");}catch(_){}try{rvOnEvent(e);if(!wsOn){if(e.type==="hold")setTimeout(function(){rvOpen(e.chainId);},900);if(e.type==="chain_stopped"&&e.reason==="hold")setTimeout(function(){rvOpen(e.chainId);},900);}}catch(_){}   // v1.26 the review stack comes forward
    if(wsOn)try{wsOnEvent(e);}catch(_){}
    
    say((e.at?e.at.slice(11,19):"")+"  "+e.type+(e.agent?"  "+e.agent:"")+(e.message?"  "+e.message:""));
    if(e.type==="hello"){var ag=e.agents;
      // draw the 3D name labels in the repo font once it has loaded (never wait more than 1.2 s)
      if(document.fonts&&document.fonts.load&&!window.__fontsOk){Promise.race([Promise.all([document.fonts.load('500 48px Vonca'),document.fonts.load('500 48px GE'),document.fonts.load("30px 'JetBrains Mono'")]),new Promise(function(r){setTimeout(r,1200);})]).then(function(){window.__fontsOk=1;build(ag);});}
      else build(ag);if(e.stub)statusEl.textContent=L("Connected · test mode","متوصل · وضع تجربة");setTimeout(function(){try{wsmemRestore();}catch(_){}},1500);}   // v1.5 back where Tarek stopped (42-workspace-memory.js)
    // v1.40, 18 Nov 2026, Banna (Wasla's flag Q3): the camera flies to a starting agent only when nobody else is already working and it has
    // not flown for another start in the last 4 seconds. Otherwise the start is a ripple on the node, as on a phone, so several starts at
    // once no longer throw the camera from agent to agent.
    if(e.type==="start"&&e.replay)setState(e.code,"working","Task: "+e.task);   // v1.5 a refresh catches up quietly: no camera flight, no sound
    if(e.type==="start"&&!e.replay){setState(e.code,"working","Task: "+e.task);humStart(e.code);try{bnSmFire("agent_dispatch");}catch(_){}packet(e.code,false);ripple(e.code);interactT=0;}
    if(e.type==="overview"){var hadMedia=JSON.stringify(overview.media.map(function(m){return m.url+m.modified}));overview=e;renderDock();
      if(hadMedia!==JSON.stringify(e.media.map(function(m){return m.url+m.modified}))||!galleryItems.length)buildGallery();try{mwOverview(e.channels);}catch(_){}try{mpOverview(e.channels);}catch(_){}}
    if(e.type==="world")applyWorld(e.world);if(e.type==="world")try{window.dispatchEvent(new CustomEvent("hz-world",{detail:e.world}));}catch(_){}try{if(!window.__hzRtLoaded){window.__hzRtLoaded=1;bnHotOnEvent({type:"hot_patch",files:["vendor/env/hot/hz-room-tabs.js"]});}}catch(_){}   // 2 Dec 2026 BN Batch L: the room-tab registry (vendor/env/hot/hz-room-tabs.js) reads world.json tabs from this same push, no reload
    if(e.type==="stage_widget")try{hamzaWidget(e.widget,e.op,e.item);}catch(_){}
    if(e.type==="karsa_stage_show")try{window.__hamza.stageShow(e.p||{});}catch(_){}   // Karsa drives the stage with the very same function Hamza's stage_show tool runs
    try{hqEvent(e);}catch(_){}try{hzPreview(e);}catch(_){}try{wslbOnEvent(e);}catch(_){}try{wsapOnEvent(e);}catch(_){}try{walOnEvent(e);}catch(_){}
    if(e.type==="hamza_inbox")try{hzInboxLine(e.item);}catch(_){}
    if(/^whatsapp_/.test(e.type))try{hzWhatsapp(e);}catch(_){}
    if(e.type&&e.type.indexOf("refs_")===0)onRefs(e);
    hzFeed(e);
    if(e.type==="intake")onIntake(e.intake);
    if(e.type==="intake_failed"){$("prdchip").classList.remove("reading");if(!PRD)$("prdchip").classList.remove("show");toast(L("PRD: ","الـ PRD: ")+e.message);}
    if(e.type==="hamza_act")onHamzaAct(e);
    if(e.type==="hamza_history")try{hzHistoryMerge(e.lines);}catch(_){}
    if(e.type==="build_landed")try{lbOnEvent(e);}catch(_){}
    if(e.type==="hot_patch")try{bnHotOnEvent(e);}catch(_){}
    if(e.type==="stage_state_request")try{stOnEvent(e);}catch(_){}   // v1.5 Hamza asked: report now (44-stage-telemetry.js)   // v1.5 live builds (43-live-build.js)   // v1.5 the Mac's last 24 hours, after a refresh
    if(e.type==="hamza_line"&&!e.voice&&!(e.id&&HZSEEN[e.id])&&!(!e.id&&typeof hzIsEcho==="function"&&hzIsEcho(e.who,e.text))){if(e.final!==false||e.who==="hamza"){hzMirror=!(e.who==="call"&&/ended/i.test(e.text));hzShow(true);hzAddLine(e.who,e.who==="call"?String(e.text).toUpperCase():e.text,e.final!==false,e.final!==false?{id:e.id||null,at:e.at||null}:null);hzLabel();}}   // v1.5 a line already on screen (same id) is never drawn twice
    if(e.type==="start")liveUpd(e.code,{since:e.since||Date.now(),state:"working",task:e.task,peek:"",end:0});
    if(e.type==="working"&&e.peek)liveUpd(e.code,{peek:e.peek});
    if(e.type==="file")liveUpd(e.code,{peek:"Wrote "+e.path});
    if(e.type==="done")liveUpd(e.code,{state:"done",end:Date.now()});
    if(e.type==="blocked")liveUpd(e.code,{state:"blocked",end:Date.now(),peek:e.message||""});
    if(e.type==="audit"){toast("Hamza audit: "+e.say);try{if(HZ.conv)HZ.conv.sendContextualUpdate("Team audit flag: "+e.say+" Mention it to Tarek at the next natural pause, briefly.");}catch(_){}}
    if(e.type==="proposal")toast((e.status==="live"?"Live: ":"Waiting for your approve: ")+e.title);
    if(e.type==="roundup")toast("Round-up saved"+(e.started&&e.started.length?". Started: "+e.started.join(", "):""));
    if(e.type==="stats"){stats=e.agents||{};statsStub=!!e.stub;if(cardCode&&acard.classList.contains("show"))renderCard(cardCode);}
    if(e.type==="working")setState(e.code,"working");
    if(e.type==="done"){setState(e.code,"done",e.output+"\n\nReceipt: "+e.receipt+"\nAwaiting Tarek approval");humStop(e.code);chime(e.code);packet(e.code,true);}
    if(e.type==="blocked"){setState(e.code,"blocked","Blocked: "+e.message);humStop(e.code);lowTone();}
    if(e.type==="file"&&nodes[e.code])nodes[e.code].out=(nodes[e.code].out+"\nWrote: "+e.path).trim();
    if(e.type==="file_denied"&&nodes[e.code])nodes[e.code].out=(nodes[e.code].out+"\nDenied: "+e.message).trim();
    if(e.type==="deliverable"){var f=$("folder");f.style.display="block";f.textContent="Saved to: "+e.folder;}
    if(e.type==="brief_received"){
      // 4 Dec 2026: consume backstage/2D Brief-box messages on the shared socket before planning starts.
      var briefTask=String(e.task||"").trim();
      if(briefTask){
        try{var kr=nodes.KR;if(kr)kr.task=briefTask;}catch(_){}
        holdBox.style.display="block";
        holdTxt.textContent="Brief received by Karsa: "+briefTask.slice(0,160)+(briefTask.length>160?"…":"");
      }
    }
    if(e.type==="brief_start"){heldChain=null;actions.style.display="none";holdBox.style.display="block";holdTxt.textContent="Karsa is planning the work for your brief...";bnResetSettled();}   // v1.40 (Q2): a new brief clears finished and blocked agents only; an agent on a direct task keeps working on the stage
    if(e.type==="brief_plan")holdTxt.textContent="Karsa's plan: "+e.agents.join(" then ");
    if(e.type==="brief_stopped"){holdBox.style.display="block";holdTxt.textContent="Brief stopped: "+e.reason;}
    if(e.type==="rollcall_start"){holdBox.style.display="block";actions.style.display="none";holdTxt.textContent="Roll call: asking all "+e.count+" agents, six at a time.";bnResetSettled();}   // v1.40 (Q2): same rule for a roll call
    if(e.type==="rollcall_done")holdTxt.textContent="Roll call finished. Click any agent to read what it needs from you.";
    if(e.type==="chain_start"){$("deckrow").style.display="none";$("mailrow").style.display="none";$("mailmsg").textContent="";holdWaiting=false;holdBox.classList.remove("waiting");heldChain=null;actions.style.display="none";holdBox.style.display="block";holdTxt.textContent="Chain running: "+e.names.join(" then ")+(e.revision?" (revision "+e.revision+")":"");}
    if(e.type==="hold"){var dr=$("deckrow"),mr=$("mailrow");dr.innerHTML="";$("mailmsg").textContent="";
      if(e.deckPending){dr.style.display="flex";dr.innerHTML='<span class="dn">DESIGNING THE CLIENT DECK...</span>';}else dr.style.display="none";
      mr.style.display="flex";$("mailto").value=(e.mailTo||[]).join(", ");
      if(innerWidth<640){closeCard();goFree();cam.tRadius=baseRadius();}holdWaiting=true;holdBox.classList.add("waiting");heldChain=e.chainId;holdBox.style.display="block";actions.style.display="flex";sweep();
      holdTxt.textContent=L("Waiting for your approval","مستني موافقتك")+(e.revision?" · "+L("revision ","تعديل ")+e.revision:"");
      // v1.26 the checkpoint replaces the receipt number and the folder path: Tarek sees the work, not ids
      var cpb=$("holdcp");if(!cpb){cpb=document.createElement("div");cpb.id="holdcp";holdTxt.after(cpb);}$("folder").style.display="none";cpLoad(cpb,e.chainId,"",false);
      holdBox.style.display="none";actions.style.display="none";}   // v1.51 single approval pipeline: the bottom-centre hold modal never shows for an approval; holdWaiting / heldChain stay set so the brain's state is unchanged, and the decision lives in the unified review card
    if(e.type==="checkpoint"&&e.chainId===heldChain&&$("holdcp"))cpLoad($("holdcp"),e.chainId,"",false);
    if(e.type==="approved"){holdWaiting=false;holdBox.classList.remove("waiting");heldChain=null;actions.style.display="none";holdTxt.textContent="Approved by Tarek. Receipt "+e.receipt+" is cleared to go to the next stage.";$("mailrow").style.display="none";if(!(e.mailTo&&e.mailTo.length))$("mailmsg").textContent="";}
    if(e.type==="deck_ready"&&e.chainId===heldChain||e.type==="deck_ready"&&!heldChain){var dr2=$("deckrow");dr2.innerHTML="";dr2.style.display="flex";var d=e.deck,lab=document.createElement("span");lab.className="dn";lab.textContent="DECK "+d.pages+" PAGES"+(d.client?" · FOR "+d.client.name.toUpperCase():"");dr2.append(lab);
      [["pdf","Open PDF"],["html","Open web version"]].forEach(function(x){if(!d[x[0]])return;var a=document.createElement("a");a.href=withT(BASE+d[x[0]]);a.target="_blank";a.rel="noopener";a.textContent=x[1];dr2.append(a);});
      if(d.note){var n=document.createElement("span");n.className="dn";n.textContent=d.note;dr2.append(n);}}
    if(e.type==="deck_failed"){$("deckrow").innerHTML='<span class="dn"></span>';$("deckrow").firstChild.textContent=e.message;}
    if(e.type==="mail_sending")$("mailmsg").textContent="Emailing the deck to "+e.to.join(", ")+"...";
    if(e.type==="mail_sent")$("mailmsg").textContent="Emailed to "+e.to.join(", ")+". Subject: "+e.subject;
    if(e.type==="mail_failed")$("mailmsg").textContent="Not emailed. "+e.message;
    if(e.type==="sent_back"){holdWaiting=false;holdBox.classList.remove("waiting");heldChain=null;actions.style.display="none";holdTxt.textContent="Sent back with your note. Rerunning (revision "+e.revision+").";}
    if(e.type==="chain_stopped"){holdWaiting=false;holdBox.classList.remove("waiting");heldChain=null;actions.style.display="none";holdBox.style.display="block";holdTxt.textContent=e.message||("Chain stopped at step "+e.atStep+": "+e.reason);}
    try{bnChainEvent(e);}catch(_){}
    try{if(window.__hamza&&__hamza.batronEvent)__hamza.batronEvent(e);}catch(_){}
  }
  // v1.38, 18 Nov 2026, Banna: the 3D nodes now show queued and hold, which the v1.37 tether shader could draw but nothing ever set.
  // It follows the same reading of the brain's events as the HUD dock (wsOnEvent in 32-ws-hud.js): a chain's agents are queued until they
  // start; when the chain stops for Tarek, its last finished agent shows hold (amber bead on the fibre); his decision clears it.
  // Display only: nothing here sends, approves or answers anything.
  var bnChains={},bnLastFly=0;
  function bnOthersLive(code){return Object.keys(nodes).some(function(k){return k!==code&&nodes[k].state==="working";});}
  // v1.40: a direct task sent from this screen shows its agent as queued (dashed fibre) until the brain's start event arrives. Display only.
  function bnSentQueued(o){try{if(o&&o.agentCode&&o.task&&!o.type){var n=nodes[o.agentCode];if(n&&(n.state==="idle"||n.state==="done"))setState(o.agentCode,"queued");}}catch(_){}}
  function bnChainEvent(e){if(!e||!e.type||!e.chainId||String(e.chainId).indexOf("ROLL-")===0)return;var t=e.type,ch=bnChains[e.chainId];
    if(t==="chain_start"){ch=bnChains[e.chainId]=(e.names||[]).map(function(n){return findCode(n);}).filter(Boolean);
      ch.forEach(function(c){var n=nodes[c];if(n&&(n.state==="idle"||n.state==="done"))setState(c,"queued");});return;}
    if(!ch)return;if(t==="chain_stopped"&&e.reason==="hold")t="hold";   // a chain that stops for Tarek's decision is a hold, not an end
    if(t==="hold"){var last=null;ch.forEach(function(c){if(nodes[c]&&nodes[c].state==="done")last=c;});if(last)setState(last,"hold");}
    if(t==="approved"||t==="sent_back"||t==="chain_stopped"){ch.forEach(function(c){var n=nodes[c];if(!n)return;if(n.state==="hold")setState(c,"done");else if(n.state==="queued"&&t==="chain_stopped")setState(c,"idle");});
      if(t!=="sent_back")delete bnChains[e.chainId];}
  }
  window.__cerebro={crbTip:function(){return CRB?CRB.tip(0):null;},fakeHands2:function(list){if(!gloves&&GL_OK)gloves=CerebroHands.makeGloves($("hands"),THREE);if(!stab.length)stab=[new CerebroHands.Stabilizer(170),new CerebroHands.Stabilizer(170)];handList=(list||[]).map(function(h){return {landmarks:h.landmarks,world:h.world,handed:"Left",g:CerebroHands.classify(h.landmarks)};});handVideo={videoWidth:640,videoHeight:480};},gifs:function(){return galleryItems.filter(function(it){return it.gif;}).map(function(it){return it.gif.r?it.gif.i:-1;});},camR:function(){return cam.tRadius},stepHands:function(list,real,now){window.__cerebro.fakeHands(list);handsFrame(real,now);},hst:function(){return {hst:hst,stab:stab.map(function(x){return x.stable}),holdWaiting:holdWaiting,mode:mode}},camera:function(){return camera},fakeHands:function(list,vw,vh){if(!gloves&&GL_OK)gloves=CerebroHands.makeGloves($("hands"),THREE);if(!stab.length)stab=[new CerebroHands.Stabilizer(170),new CerebroHands.Stabilizer(170)];
    handList=(list||[]).map(function(L){return {landmarks:L,handed:"Right",g:CerebroHands.classify(L)};});handVideo={videoWidth:vw||640,videoHeight:vh||480};},handle:handle,nodes:function(){return nodes},gl:GL_OK,state:function(){return {mode:mode,interactT:interactT,quietT:quietT,holdWaiting:holdWaiting,focus:focusCode,active:document.activeElement&&document.activeElement.tagName}}};
  function send(o){if(ws&&ws.readyState===1){ws.send(JSON.stringify(o));bnSentQueued(o);}}   // v1.40: only a message that really left marks its agent queued
  $("f").addEventListener("submit",function(ev){ev.preventDefault();var t=$("task");if(!t.value.trim())return;send({agentCode:who.value,task:t.value});t.value="";});
  $("cf").addEventListener("submit",function(ev){ev.preventDefault();var t=$("ctask");if(!t.value.trim())return;send({type:"chain",agents:bnChainAgents([c1.value,c2.value],t.value),task:t.value});t.value="";});
  // v1.42, 18 Nov 2026, Banna (Tarek's live prompt): the chain form was the only place in this file fixed at two agents. Any roster agent
  // @mentioned in the chain task (exact code or exact name, read by wsxParseAny in 32-ws-hud.js) now joins the chain after the two chosen,
  // in the order written, each once. The ceiling is the roster size, not 2. With no @mention the message is exactly what it was before.
  // It only starts a chain: nothing here approves, sends out or publishes.
  function bnChainAgents(base,text){var out=base.slice();
    try{var p=typeof wsxParseAny==="function"?wsxParseAny(text):null;if(p)p.codes.forEach(function(c){if(nodes[c]&&out.indexOf(c)<0)out.push(c);});}catch(_){}
    return out.slice(0,Math.max(2,agents.length));}
  $("roll").onclick=function(){send({type:"rollcall"});};
  $("approve").onclick=function(){if(heldChain)send({type:"decision",chainId:heldChain,decision:"approve",mailTo:$("mailrow").style.display==="flex"?$("mailto").value:""});};
  $("sendback").onclick=function(){if(!heldChain)return;if(!noteEl.value.trim()){noteEl.focus();noteEl.placeholder="Write a note first, then press Send back";return;}
    send({type:"decision",chainId:heldChain,decision:"send_back",note:noteEl.value});noteEl.value="";};
  var MODE="local";
  function gate(){
    if(!HTTP)return connect();
    var keyInLink=(location.hash.match(/(?:^#|&)key=([A-Za-z0-9-]+)/)||[])[1];
    if(keyInLink){try{history.replaceState(null,"",location.pathname+location.search);}catch(e){}}
    fetch("/api/whoami",{cache:"no-store",headers:TOKEN?{Authorization:"Bearer "+TOKEN}:{}}).then(function(r){return r.json();}).then(function(w){
      MODE=w.online?"online":w.share?"share":"local";
      // v1.22 the page is served fresh from disk, the brain only changes on restart: say so when they differ
      window.__brainVersion=w.version||"old";if(w.scope!=="partner"&&w.version!=="1.25")setTimeout(function(){toast(L("The brain on the Mac is running old code, so agents have no web access. Restart it: stop it, then npm run online.","الـ brain على الماك شغال بكود قديم، فالـ agents مش واصلين للنت. اعمل له restart: وقّفه وبعدين npm run online."));
        statusEl.textContent=L("Brain needs a restart on the Mac (old version running).","الـ brain محتاج restart على الماك.");},1500);
      // the online door: loader, then the owner stage or the partner journey, with no code screen (31-journey.js)
      if(w.online&&w.journey){if(!w.authed&&TOKEN){TOKEN=null;try{sessionStorage.removeItem("cerebro.t");try{localStorage.removeItem("cerebro.t");}catch(_){}}catch(e){}}return journey(w,keyInLink);}
      if(w.authed)return connect();
      if(TOKEN){TOKEN=null;try{sessionStorage.removeItem("cerebro.t");try{localStorage.removeItem("cerebro.t");}catch(_){}}catch(e){}}
      if(w.online){$("gtxt").textContent=L("Enter your Hamza key. It is shown in the Terminal window on the Mac when the brain starts online.","اكتب مفتاح همزة. هتلاقيه في شباك الـ Terminal على الماك لما الـ brain يشتغل online.");
        $("gcode").setAttribute("inputmode","text");$("gcode").setAttribute("maxlength","40");$("gcode").placeholder="XXXXX-XXXXX-XXXXX-XXXXX";$("gcode").classList.add("key");}
      $("gate").classList.add("show");
      if(keyInLink){$("gcode").value=keyInLink;sendCode();}else $("gcode").focus();
    }).catch(function(){connect();});
  }
  function sendCode(){var c=$("gcode").value.trim();if(!c)return;$("gerr").textContent="";var word=MODE==="online"?"key":"code";
    fetch("/auth?code="+encodeURIComponent(c),{cache:"no-store",credentials:"include"}).then(function(r){
      if(r.status===200||r.status===204){return (r.status===200?r.json():Promise.resolve({})).then(function(j){
        if(j&&j.token){TOKEN=j.token;try{sessionStorage.setItem("cerebro.t",TOKEN);try{localStorage.setItem("cerebro.t",TOKEN);}catch(_){}}catch(e){}}
        $("gcode").value="";$("gate").classList.remove("show");connect();});}
      if(r.status===429)return r.text().then(function(t){$("gerr").textContent=t||"Too many tries. Wait a minute and try again.";});
      if(r.status===404){$("gerr").textContent="Sharing is off on the Mac. Run: npm run share";return;}
      $("gerr").textContent="That "+word+" is not right.";
    }).catch(function(){$("gerr").textContent="Cannot reach the Mac. Is it awake, with the brain running?";});}
  

