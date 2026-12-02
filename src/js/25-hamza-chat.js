  /* ================= v1.25 HAMZA'S OWN WIDGET: TYPE OR CALL, IN ONE PLACE =================
     The dock has one Hamza button. It opens his widget: a text chat and a call button, nothing at the bottom of the screen.
     1. A clear stage command ("open insights", "play the showreel", "close everything", "افتح المشاريع") runs at once,
        even with no connection, and Hamza is told what happened.
     2. In a call, typed text goes into the call as before.
     3. Otherwise typing starts a text-only session with Hamza HQ (no microphone). He answers in writing and runs the stage
        with the same tools as in a call: stage_show opens, closes and plays anything; give_task, project_update and the rest
        reach the Mac. The text session closes itself after a few quiet minutes; pressing Call ends it and the call takes over. */
  var HZT={conv:null,state:"off",ready:null,idle:null};
  function hzChatLabel(){try{hzLabel();}catch(e){}var w=$("hzw");if(w)w.classList.toggle("chat",HZT.state==="on");}
  function hzChatIdle(){clearTimeout(HZT.idle);HZT.idle=setTimeout(hzChatEnd,4*60e3);}
  function hzChatEnd(){clearTimeout(HZT.idle);var c=HZT.conv;HZT.conv=null;HZT.ready=null;HZT.state="off";if(c)try{c.endSession();}catch(e){}hzChatLabel();}
  function hzChatStart(){
    if(HZT.conv)return Promise.resolve(HZT.conv);if(HZT.ready)return HZT.ready;
    if(!window.ElevenLabsClient)return Promise.reject(new Error(L("Hamza's library did not load. Reload the page.","مكتبة همزة ما اتحملتش. اعمل reload.")));
    HZT.state="connecting";hzChatLabel();
    HZT.ready=fetch(withT("/api/voice"),{cache:"no-store",headers:TOKEN?{Authorization:"Bearer "+TOKEN}:{}})
      .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||("Hamza said "+r.status));return j;});})
      .then(function(j){return ElevenLabsClient.Conversation.startSession({signedUrl:j.signedUrl,connectionType:"websocket",textOnly:true,
        clientTools:{stage_show:function(p){try{var r=stageCommand(p);try{orbBump("move",2400,String(p&&p.action||"").replace(/_/g," "));}catch(_){}return r;}catch(e){return "Could not do that on the stage: "+e.message;}}},
        onConnect:function(p){try{if(p&&p.conversationId)send({type:"hamza_conv",id:p.conversationId});}catch(_){}HZT.state="on";hzChatLabel();},
        onDisconnect:function(){HZT.conv=null;HZT.ready=null;HZT.state="off";hzChatLabel();},
        onMessage:function(m){if((m.role||m.source)==="user")return;   // Tarek's own line is already in the widget
          hzAddLine("hamza",m.message,true);hzRelay("hamza",m.message,true);hzChatIdle();},
        onDebug:function(d){if(d&&d.type==="internal_tentative_agent_response"&&d.response)hzAddLine("hamza",d.response,false);},
        onError:function(m){toast("Hamza: "+(m&&m.message||m||L("connection problem","مشكلة في الاتصال")));}});})
      .then(function(c){HZT.conv=c;try{var cid=c.getId&&c.getId();if(cid)send({type:"hamza_conv",id:cid});}catch(_){}HZT.state="on";hzChatLabel();hzChatIdle();return c;})
      .catch(function(e){HZT.conv=null;HZT.ready=null;HZT.state="off";hzChatLabel();throw e;});
    /* 30 Nov BN: the text session may never hang. After 15 s it fails, the message is saved for Hamza and the chat is free to retry. */
    var hzRun=HZT.ready;HZT.ready=Promise.race([hzRun,new Promise(function(_,rej){setTimeout(function(){if(HZT.state==="connecting"){HZT.conv=null;HZT.ready=null;HZT.state="off";hzChatLabel();rej(new Error(L("no answer from Hamza in 15 s","همزة ما ردش في 15 ثانية")));}},15000);})]);
    HZT.ready.catch(function(){});
    return HZT.ready;}

  /* ---------- clear stage commands, English and Egyptian Arabic ---------- */
  var HZW={projects:"projects",project:"projects",work:"projects",portfolio:"projects","task board":"board",board:"board",tasks:"board",kanban:"board",crew:"crew",team:"crew",
    insights:"insights",stats:"insights",dashboard:"insights",brief:"brief","morning brief":"brief",briefing:"brief",calendar:"calendar",schedule:"calendar",dates:"calendar",
    media:"media",player:"media",files:"viewer",file:"viewer",viewer:"viewer","file viewer":"viewer",showreel:"showreel",reel:"showreel",films:"showreel",tarek:"tarek",live:"live",references:"references",refs:"references",
    "المشاريع":"projects","المشروع":"projects","الشغل":"projects","المهام":"board","التاسكات":"board","لوحة المهام":"board","الفريق":"crew","التيم":"crew","المؤشرات":"insights","الإحصائيات":"insights",
    "الموجز":"brief","موجز الصبح":"brief","التقويم":"calendar","الكالندر":"calendar","المواعيد":"calendar","الميديا":"media","الملفات":"viewer","الشوريل":"showreel","الريل":"showreel","طارق":"tarek","المراجع":"references","اللايف":"live"};
  function hzW(x){x=String(x||"").toLowerCase().replace(/[.!؟?]+$/,"").trim().replace(/^(the|my)\s+/,"").replace(/\s+(panel|widget|page)$/,"").trim();return HZW[x]||null;}
  function hzLocal(t){var s=String(t||"").trim(),m,n;if(!s||s.length>80)return null;
    if(/^(close|hide|clear)\s+(all|everything|the stage|it all)$|^(اقفل|قفّل|اقفلي)\s+(كله|كل حاجة|كل اللوحات|الكل)$/i.test(s))return stageShow({action:"close"});
    if(/^(next|التالي|اللي بعده)$/i.test(s)&&MWFS.id)return cerebroWidget(MWFS.id,"next");
    if((m=s.match(/^(play|شغّل|شغل)\s+(.+)$/i))){var rest=m[2].replace(/^the\s+/i,""),k=rest.split(/\s+/);for(var i=Math.min(3,k.length);i>0;i--){n=hzW(k.slice(0,i).join(" "));if(n==="showreel"||n==="tarek"||n==="media"){var item=k.slice(i).join(" ").trim();return hamzaWidget(n,"play",item||"");}}return null;}
    if((m=s.match(/^(open|show|bring up|افتح|افتحلي|وريني|اعرض)\s+(.+)$/i))){n=hzW(m[2]);if(n)return hamzaWidget(n,"show","",true);
      var c=findCode(m[2].replace(/^(agent|the agent)\s+/i,""));if(c)return stageShow({action:"focus_agent",agent:c});return null;}
    if((m=s.match(/^(close|hide|اقفل|قفّل|اخفي)\s+(.+)$/i))){n=hzW(m[2]);if(n)return hamzaWidget(n,"hide","",true);return null;}
    if((m=s.match(/^(brief\s+(for\s+)?karsa|karsa|بريف\s+لكارسا|كارسا)\s*[:،,-]\s*([\s\S]{6,})$/i))){if(!ws||ws.readyState!==1)return L("Not connected to the Mac, so Karsa did not get it.","مش متوصل بالماك، كارسا ما استلمش.");
      send({type:"brief",task:m[3].trim()});return L("Brief sent to Karsa.","الـ brief اتبعت لكارسا.");}
    return null;}

  /* ---------- one way in for everything typed in the widget ---------- */
  function hzSubmit(t,a){
    try{var wsc=!a&&window.HamzaScene&&HamzaScene.parse(t);if(wsc){hzShow(true);hzAddLine("you",t,true);hzAct(HamzaScene.say(wsc));return;}}catch(_){}   // v1.47: "grid scene", "constellation view" and so on switch the scene on the stage at once
    hzShow(true);var ytx=(t||"")+(a?(t?"  ":"")+"[file] "+a.name:"");hzAddLine("you",ytx,true);hzRelay("you",ytx,true);
    if(a){if(ws&&ws.readyState===1)send({type:"hamza_text",text:t,attachment:{name:a.name,type:a.type,data:a.data,text:a.text}});}   // the file is saved on the Mac for Hamza
    var fileCtx=a?"Tarek attached a file on the stage: \""+a.name+"\""+(a.text?". Its text starts:\n"+a.text.slice(0,3500)+(a.text.length>3500?"\n[more in the inbox tool]":""):" (no readable text: an image or design file). It is saved on the Mac in deliverables/_inbox.")+"\nUse it as the source for facts; do not invent beyond it.":"";
    // 1. a clear stage command runs now
    if(t&&!a){var done=null;try{done=hzLocal(t);}catch(e){done=null;}
      if(done&&!/^Unknown/.test(done)){hzAct(L("Stage: ","الشاشة: ")+done);var live=HZ.conv||HZT.conv;
        if(live)try{live.sendContextualUpdate("STAGE: Tarek typed \""+t+"\" and the stage already did it: "+done+" Do not repeat it; just carry on.");}catch(e){}
        return;}}
    // 2. in a call, the text joins the call
    if(HZ.conv){try{if(fileCtx)HZ.conv.sendContextualUpdate(fileCtx);}catch(x){}
      try{HZ.conv.sendUserMessage(t||("I attached "+a.name+". Have a look."));}catch(x){toast(L("Hamza did not take the text. Say it instead.","همزة ما استلمش النص. قوله بصوتك."));}return;}
    // 3. a text chat with Hamza: he answers here and runs the stage
    ORB.think=true;var wsLd=wsHzLoading(true);
    hzChatStart().then(function(c){wsHzLoading(false,wsLd);try{if(fileCtx)c.sendContextualUpdate(fileCtx);}catch(x){}
        c.sendUserMessage(t||("I attached "+a.name+". Have a look."));hzChatIdle();})
      .catch(function(e){wsHzLoading(false,wsLd);ORB.think=false;if(!a&&ws&&ws.readyState===1)send({type:"hamza_text",text:t,attachment:null});
        wsHzRetry(L("Hamza is not reachable right now (","همزة مش متاح دلوقتي (")+String(e&&e.message||e).slice(0,90)+L("). It is saved for him.","). اتحفظت له."),function(){hzSubmit(t,a);});});}
  /* 30 Nov WS: visible loading and retry state in the widget, so a slow or failed connection is never silent */
  function wsHzLoading(on,el){var tx=$("hztx");if(!tx)return null;
    if(!on){if(el&&el.parentNode)el.remove();return null;}
    var d=document.createElement("div");d.className="act wsld";d.setAttribute("role","status");d.setAttribute("aria-live","polite");
    var i=document.createElement("i");i.className="wsdots";i.setAttribute("aria-hidden","true");var sp=document.createElement("span");sp.textContent=L("Connecting to Hamza...","بيتصل بهمزة...");
    d.append(i,sp);tx.append(d);try{hzScroll();}catch(e){}return d;}
  function wsHzRetry(msg,fn){var tx=$("hztx");if(!tx)return;
    var d=document.createElement("div");d.className="act wsrt";d.setAttribute("role","alert");
    var s=document.createElement("span");s.textContent=msg+" ";var b=document.createElement("button");b.type="button";b.className="wsretry";b.textContent=L("Retry","جرّب تاني");
    b.onclick=function(){d.remove();try{fn();}catch(e){}};d.append(s,b);tx.append(d);try{hzScroll();}catch(e){}}

  /* ---------- the Hamza button in the dock ---------- */
  (function(){var b=$("hzopen");if(!b)return;
    b.onclick=function(e){e.stopPropagation();userInput();   /* 30 Nov WS: first tap opens the widget at once; the Call button inside it starts the call. A live call still ends from here. */
      if(HZ.conv||HZ.state==="connecting"){hzToggle();return;}
      var w=$("hzw");hzShow(!(w&&w.classList.contains("show")));
      if(w&&w.classList.contains("show"))try{var ti=$("hzin")||w.querySelector("textarea,input[type=text]");if(ti&&!hzIsSheet())ti.focus({preventScroll:true});}catch(_){}};
    $("hzx").onclick=function(){hzShow(false);};
    hzChatLabel();})();
  addEventListener("beforeunload",function(){try{hzChatEnd();}catch(e){}});
  try{window.__hamza=window.__cerebro=window.__hamza||window.__cerebro||{};window.__hamza.local=hzLocal;window.__hamza.say=hzSubmit;window.__hamza.chat=HZT;window.__hamza.pinchIsTap=pinchIsTap;window.__hamza.handSmooth=handSmooth;window.__hamza.camCollapse=camCollapse;}catch(e){}
