  /* ================= HAMZA: voice call with Hamza HQ from the stage ================= */
  var HZ={conv:null,state:"off",lvl:0};
  var ORB={a:null,b:null,ov:null,ovT:0,think:false,col:"",sub:""};
  var ORB_READ={status:1,list_waiting:1,agents:1,roll_call:1,round_up:1};
  function orbInit(){if(ORB.b||!window.CerebroOrb)return;try{ORB.a=CerebroOrb.mount($("hzo"),{size:20,state:"working"});ORB.b=CerebroOrb.mount($("hzob"),{size:64,state:"working"});document.body.classList.add("orbok");}catch(e){ORB.a=ORB.b=null;}}
  function orbBump(kind,ms,sub){ORB.ov=kind;ORB.sub=sub||"";clearTimeout(ORB.ovT);ORB.ovT=setTimeout(function(){ORB.ov=null;ORB.sub="";hzOrb();},ms||3000);hzOrb();}
  function hzOrb(){if(!ORB.b)orbInit();if(!ORB.b)return;var st=HZ.state,s="working",lab="",sub="";
    if(st==="off"){ORB.a.pause(true);ORB.b.pause(true);$("hzol").textContent="";$("hzos").textContent="";return;}
    if(st==="connecting"){s="working";lab=L("Connecting","بيتصل");}
    else if(st==="speaking"){s="composing";lab=L("Speaking","بيتكلم");}
    else if(ORB.ov==="read"){s="searching";lab=L("Reading","بيقرا");sub=ORB.sub;}
    else if(ORB.ov==="do"){s="working";lab=L("Working on it","بيشتغل على الطلب");sub=ORB.sub;}
    else if(ORB.ov==="move"){s="shaping";lab=L("Moving the stage","بيحرّك الشاشة");sub=ORB.sub;}
    else if(ORB.think){s="solving";lab=L("Thinking","بيفكر");}
    else{s="listening";lab=L("Listening","بيسمع");if(hzMuted)sub=L("Your mic is muted","المايك مقفول");}
    var c=st==="speaking"?"#ffb454":"#b4ddff";if(c!==ORB.col){ORB.col=c;ORB.a.color(c);ORB.b.color(c);}
    ORB.a.pause(false);ORB.b.pause(false);ORB.a.set(s);ORB.b.set(s);$("hzol").textContent=lab;$("hzos").textContent=sub;}
  function hzLab(st){return st==="connecting"?L("Hamza · connecting","همزة · بيتصل"):st==="speaking"?L("Hamza · speaking","همزة · بيتكلم"):st==="listening"?L("Hamza · listening","همزة · بيسمع"):L("Call Hamza","كلّم همزة");}
  function hzSet(st,label){if(label!==undefined)label=hzLab(st);HZ.state=st;if(st==="off")ORB.think=false;document.body.classList.toggle("hzon",st!=="off");try{hzOrb();}catch(e){}if(st==="off"&&hzMuted)hzMute(false);setTimeout(function(){try{hzLabel();}catch(e){}},0);var b=$("hz");b.className=st==="off"?"":(st==="connecting"?"on wait":(st==="speaking"?"on speaking":"on"));
    b.setAttribute("aria-pressed",st==="off"?"false":"true");b.querySelector("span").textContent=st==="off"?L("Call","كلّم"):st==="connecting"?L("Calling","بيتصل"):L("End","اقفل");
    var ob=$("hzopen");if(ob){ob.classList.toggle("call",st!=="off");ob.classList.toggle("talk",st==="speaking");}
    var sh=b.querySelector(".sh");if(sh)sh.textContent=st==="off"?L("Call","كلّم"):st==="connecting"?L("Calling","بيتصل"):L("End","اقفل");b.setAttribute("aria-label",st==="off"?L("Call Hamza","كلّم همزة"):L("End the call with Hamza","اقفل المكالمة مع همزة"));}
  function hzStart(){
    if(HZ.conv||HZ.state==="connecting")return;
    try{hzChatEnd();}catch(e){}   // v1.25 a call takes over from a text chat
    if(!window.ElevenLabsClient){toast("Hamza's voice library did not load. Reload the page.");return;}
    hzSet("connecting","Hamza · connecting");
    var mic=navigator.mediaDevices&&navigator.mediaDevices.getUserMedia?navigator.mediaDevices.getUserMedia({audio:true}):Promise.reject(new Error("This browser has no microphone access here."));
    mic.then(function(st){st.getTracks().forEach(function(t){t.stop();});
      return fetch(withT("/api/voice"),{cache:"no-store",headers:TOKEN?{Authorization:"Bearer "+TOKEN}:{}});})
    .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||("Hamza said "+r.status));return j;});})
    .then(function(j){return ElevenLabsClient.Conversation.startSession({signedUrl:j.signedUrl,connectionType:"websocket",
        clientTools:{stage_show:function(p){try{return stageShow(p);}catch(e){return "Could not do that on the stage: "+e.message;}}},
        onConnect:function(p){try{if(p&&p.conversationId)send({type:"hamza_conv",id:p.conversationId});}catch(_){}setTimeout(prdTellHamza,700);hzSet("listening","Hamza · listening");hzShow(true);hzAddLine("call",L("CALL STARTED ","بدأت المكالمة ")+new Date().toTimeString().slice(0,5),true);hzRelay("call","Call started");if(hzMuted)try{HZ.conv&&HZ.conv.setMicMuted(true);}catch(e){}},
        onDisconnect:function(){HZ.conv=null;hzSet("off");hzAddLine("call",L("CALL ENDED ","خلصت المكالمة ")+new Date().toTimeString().slice(0,5),true);hzRelay("call","Call ended");},
        onMessage:function(m){var who=(m.role||m.source)==="user"?"you":"hamza";ORB.think=(who==="you");try{hzOrb();}catch(e){}if(who==="you")try{var wsc=window.HamzaScene&&HamzaScene.parse(m.message);if(wsc)HamzaScene.set(wsc);}catch(_){}hzAddLine(who,m.message,true);hzRelay(who,m.message,true);},
        onDebug:function(d){if(d&&d.type==="internal_tentative_agent_response"&&d.response){hzAddLine("hamza",d.response,false);}},
        onError:function(m){toast("Hamza: "+(m&&m.message||m||"connection problem"));},
        onModeChange:function(m){if(!HZ.conv&&HZ.state==="off")return;if(m.mode==="speaking")ORB.think=false;hzSet(m.mode==="speaking"?"speaking":"listening",m.mode==="speaking"?"Hamza · speaking":"Hamza · listening");}});})
    .then(function(c){HZ.conv=c;try{var cid=c.getId&&c.getId();if(cid)send({type:"hamza_conv",id:cid});}catch(_){}if(HZ.state==="connecting")hzSet("listening","Hamza · listening");})
    .catch(function(e){HZ.conv=null;hzSet("off");var m=String(e&&e.message||e);
      if(/Permission|NotAllowed|denied/i.test(m))m="Allow the microphone for this page, then press Hamza again.";toast("Hamza: "+m);});
  }
  function hzStop(){var c=HZ.conv;HZ.conv=null;hzSet("off");if(c)try{c.endSession();}catch(e){}}
  function hzToggle(){if(HZ.conv||HZ.state==="connecting")hzStop();else hzStart();}
  function hzFrame(dt){if(!HZ.conv)return HZ.lvl=Math.max(0,HZ.lvl-dt*2);var v=0;
    try{v=HZ.state==="speaking"?HZ.conv.getOutputVolume():HZ.conv.getInputVolume()*.6;}catch(e){}
    HZ.lvl+=(Math.min(1,v*2.2)-HZ.lvl)*Math.min(1,dt*10);return HZ.lvl;}
  addEventListener("beforeunload",function(){if(HZ.conv)try{HZ.conv.endSession();}catch(e){}});
