  /* ================= v1.9 HAMZA WIDGET, LIVE TASKS, HAMZA'S HAND ================= */
  function lsGet(k){try{return JSON.parse(localStorage.getItem(k)||"null");}catch(e){return null;}}
  function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
  function dragBy(handle,el,key){var p=lsGet(key),d=null;
    function put(x,y){x=Math.max(4,Math.min(innerWidth-120,x));y=Math.max(4,Math.min(innerHeight-44,y));el.style.left=x+"px";el.style.top=y+"px";el.classList.add("moved");}
    if(p&&innerWidth>640)put(p.x,p.y);
    handle.addEventListener("pointerdown",function(e){if(e.button!==0||e.target.tagName==="BUTTON"||innerWidth<=640)return;var r=el.getBoundingClientRect();d={dx:e.clientX-r.left,dy:e.clientY-r.top};handle.setPointerCapture(e.pointerId);});
    handle.addEventListener("pointermove",function(e){if(d)put(e.clientX-d.dx,e.clientY-d.dy);});
    handle.addEventListener("pointerup",function(){if(d&&el.classList.contains("moved"))lsSet(key,{x:parseFloat(el.style.left),y:parseFloat(el.style.top)});d=null;});
    handle.addEventListener("dblclick",function(){el.classList.remove("moved");el.style.left=el.style.top="";lsSet(key,null);});}
  dragBy($("hzwh"),$("hzw"),"cerebro.hzw");dragBy($("livewh"),$("live"),"cerebro.live");

  // --- transcript ---
  var hzTent=null,hzMirror=false;
  function hzScroll(){var t=$("hztx");if(t.scrollHeight-t.scrollTop-t.clientHeight<120)t.scrollTop=t.scrollHeight;}
  function wsClock(){var d=new Date();return ("0"+d.getHours()).slice(-2)+":"+("0"+d.getMinutes()).slice(-2);}   // 19 Nov 2026 WS: chat row timestamp
  // v1.5 Tarek, 21 Nov 2026: "I always refresh and come back where I stopped." Every finished line gets an id and a time, is kept in
  // this browser for 24 hours (and on the Mac, brain.mjs hamza-history.json), and is drawn again after a refresh. The id also ends
  // double lines for good: a line whose id is already on screen is never drawn twice, whichever way it comes back (our own echo from
  // the brain, the Mac's history, another screen). Lines older than 24 hours are cleared by themselves.
  var HZKEY="cerebro.hzhist.v1",HZDAY=864e5,HZSEEN={},HZRID={};
  function hzNewId(){return "L"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);}
  function hzStoreAll(){try{var l=JSON.parse(localStorage.getItem(HZKEY)||"[]");return Array.isArray(l)?l:[];}catch(e){return [];}}
  function hzStorePut(l){try{var cut=Date.now()-HZDAY;l=l.filter(function(x){return x&&x.id&&Date.parse(x.at)>cut;}).slice(-300);localStorage.setItem(HZKEY,JSON.stringify(l));}catch(e){}}
  function hzKeep(m){var l=hzStoreAll();if(l.some(function(x){return x.id===m.id;}))return;l.push(m);hzStorePut(l);}
  function hzClock(at){var d=at?new Date(at):new Date();if(isNaN(d.getTime()))d=new Date();return ("0"+d.getHours()).slice(-2)+":"+("0"+d.getMinutes()).slice(-2);}
  // v1.5 Tarek, 21 Nov 2026: the name is always written همزة. The other spelling (with the letter haa, U+062D) is written here only as
  // escape codes, so this file never contains it, and it is replaced in every line before the line is drawn or kept.
  function hzName(x){return String(x==null?"":x).replace(/\u062D\u0645\u0632\u0629/g,"همزة").replace(/\u062D\u0645\u0632\u0647/g,"همزه");}
  function hzAddLine(who,text,final,o){var t=$("hztx");o=o||{};text=hzName(text);
    if(HZ.state!=="off"&&!o.hist&&!o.restore){
      if(!final)return null;
      var callId=o.id||hzNewId(),callAt=o.at||new Date().toISOString();
      HZSEEN[callId]=1;HZRID[who+"|"+text]={id:callId,at:callAt,t:Date.now()};
      if(who==="call")HZRID.call=HZRID[who+"|"+text];
      return callId;
    }
    if(who==="hamza"&&!final){if(!hzTent){hzTent=document.createElement("div");hzTent.className="ln hamza tent";hzTent.innerHTML="<b>"+L("HAMZA","همزة")+"</b><span></span>";t.append(hzTent);}hzTent.querySelector("span").textContent=text;hzScroll();return null;}
    var id=o.id||hzNewId(),at=o.at||new Date().toISOString();
    if(HZSEEN[id])return id;HZSEEN[id]=1;
    if(who==="hamza"&&hzTent&&!o.hist){hzTent.remove();hzTent=null;}
    if(!o.restore)hzKeep({id:id,who:who,text:String(text),at:at});
    HZRID[who+"|"+text]={id:id,at:at,t:Date.now()};if(who==="call")HZRID.call={id:id,at:at,t:Date.now()};
    var d=document.createElement("div");d.setAttribute("data-id",id);d.setAttribute("data-at",at);
    if(who==="call"){d.className="callmark";d.textContent=text;}
    else{d.className="ln "+(who==="you"?"you":"hamza");d.innerHTML="<b>"+(who==="you"?L("YOU","إنت"):L("HAMZA","همزة"))+"</b><time>"+hzClock(at)+"</time><span></span>";d.querySelector("span").textContent=text;}
    if(o.hist){var ms=Date.parse(at),before=null;for(var i=0;i<t.children.length;i++){var c=t.children[i],ca=c.getAttribute("data-at");if(ca&&Date.parse(ca)>ms){before=c;break;}}
      if(!before&&hzTent&&hzTent.parentNode===t)before=hzTent;if(before)t.insertBefore(d,before);else t.append(d);}
    else t.append(d);
    while(t.children.length>300)t.firstChild.remove();if(!o.hist)t.scrollTop=t.scrollHeight;return id;}
  // lines from the Mac's 24-hour history (sent when this screen connects): only the ones not already on screen are added, in time order
  function hzHistoryMerge(lines){var cut=Date.now()-HZDAY,n=0;(lines||[]).slice().sort(function(a,b){return Date.parse(a.at)-Date.parse(b.at);}).forEach(function(l){
      if(!l||l.voice||!l.id||HZSEEN[l.id]||!(Date.parse(l.at)>cut))return;hzAddLine(l.who,l.who==="call"?String(l.text).toUpperCase():l.text,true,{id:l.id,at:l.at,hist:true});n++;});
    if(n){var t=$("hztx");t.scrollTop=t.scrollHeight;}return n;}
  function hzAct(text){var d=document.createElement("div");d.className="act";d.textContent=text;$("hztx").append(d);hzScroll();}
  // v1.4 kept as a fallback for an older brain that does not echo ids: our own echo is recognised by its text for a few seconds
  var HZECHO={},HZPENDING=[];
  function hzRelayFlush(){while(HZPENDING.length&&ws&&ws.readyState===1){try{ws.send(JSON.stringify(HZPENDING[0]));HZPENDING.shift();}catch(e){toast(L("Conversation history is waiting for the connection.","سجل المحادثة مستني الاتصال."));return;}}}
  function hzIsEcho(who,text){try{var k=who+"|"+text,t=HZECHO[k];if(t&&Date.now()-t<8000){delete HZECHO[k];return true;}}catch(e){}return false;}
  // the line we just drew keeps its id when it goes to the brain, so the echo (and the Mac's history) carry the same id
  function hzRelay(who,text,final){text=hzName(text);var r=HZRID[who+"|"+text]||(who==="call"?HZRID.call:null),id,at;
    if(r&&Date.now()-r.t<8000){id=r.id;at=r.at;}else{id=hzNewId();at=new Date().toISOString();}
    HZSEEN[id]=1;try{HZECHO[who+"|"+text]=Date.now();}catch(e){}
    HZPENDING.push({type:"hamza_line",who:who,text:text,final:final!==false,id:id,at:at,voice:HZ.state!=="off"});
    if((!ws||ws.readyState!==1)&&HZPENDING.length===1)toast(L("Conversation history will sync when the connection returns.","سجل المحادثة هيتزامن لما الاتصال يرجع."));
    hzRelayFlush();}
  // the last 24 hours, drawn at once from this browser before the brain even answers
  (function(){try{var cut=Date.now()-HZDAY,l=hzStoreAll().filter(function(x){return x&&x.id&&Date.parse(x.at)>cut;}).sort(function(a,b){return Date.parse(a.at)-Date.parse(b.at);});
    l.forEach(function(x){hzAddLine(x.who,x.text,true,{id:x.id,at:x.at,restore:true,hist:true});});hzStorePut(l);var t=$("hztx");t.scrollTop=t.scrollHeight;}catch(e){}})();
  // v1.25 Hamza's widget: opened from the Hamza button in the dock. On a phone or iPad portrait it is a sheet, one sheet at a time.
  function hzIsSheet(){return innerWidth<=640||(innerWidth<=1100&&innerHeight>innerWidth);}
  function hzShow(on){if(on&&HZ.conv)return;   /* 30 Nov BN: only a live call hides the widget; a stuck "connecting" no longer blocks it */
   var w=$("hzw");w.classList.toggle("show",!!on);document.body.classList.toggle("hzopen",!!on);
    if(on&&hzIsSheet()){try{closeCard();}catch(e){}}   /* 30 Nov WS: an open agent card used to hide the widget on a phone */
    if(on&&innerWidth<=768){
      try{var eh=$("envph");if(eh)eh.classList.remove("show");}catch(e){}
      try{var ehud=$("envhud");if(ehud)ehud.classList.remove("show");}catch(e){}
      try{MPDEF.forEach(function(d){if(MP[d.id]&&MP[d.id].open)mpOpen(d.id,false);});}catch(e){}
      try{Object.keys(HQ.st).forEach(function(k){if(k!=="projects"&&HQ.st[k].open)hqClose(k);});}catch(e){}
    }
    var b=$("hzopen");if(b){b.classList.toggle("on",!!on);b.setAttribute("aria-expanded",!!on);}
    if(on&&hzIsSheet()){try{Object.keys(HQ.st).forEach(function(k){if(HQ.st[k].open)hqClose(k);});}catch(e){}
      try{Object.keys(MW).forEach(function(k){MW[k].sheetOpen=false;});mwLayout();}catch(e){}
      try{var l=$("hqlaunch");if(l)l.classList.remove("open");}catch(e){}
      try{$("more").classList.remove("open");$("top").classList.remove("menu","expanded");document.body.classList.remove("showlog");}catch(e){}}}
  function stageDismissSurfaces(){
    closeCard();if(mode==="tour")stopTour();
    refsOpen(false);envPhaseClose();
    if(typeof HQ!=="undefined"&&HQ.st)Object.keys(HQ.st).forEach(function(k){if(HQ.st[k].open)hqClose(k);});
    if(typeof WSH!=="undefined"&&WSH.on){wsChatClose();wsK(false);WSH.bmin=true;wsBRender(true);}
    if(window.WsMobile&&window.WsMobile.isOpen())window.WsMobile.close();
    if(typeof WSEC!=="undefined"&&WSEC)WSEC.sel=null;
  }
  $("hzx").onclick=function(){hzShow(false);};

  // --- mute ---
  var hzMuted=false;
  function hzMuteApply(){   // v1.50 push the mute state to the live call; safe to call any time, repeatedly
    var c=HZ.conv;if(!c)return;
    try{c.setMicMuted(hzMuted);}catch(e){try{toast(L("Could not change the mic. Try again.","مقدرتش أغيّر المايك. جرّب تاني."));}catch(_){}}}
  function hzMute(v){var _o=hzMuted;hzMuted=v===undefined?!hzMuted:!!v;if(_o!==hzMuted)try{bnSmFire(hzMuted?"mute":"unmute");}catch(_){}try{hzOrb();}catch(e){}hzMuteApply();
    hzLabel();}
  // v1.5 Tarek, 21 Nov 2026: no Mute pill in the header any more. During a call the composer's mic (next to the paperclip) IS the
  // mute switch: a cyan ring while the mic is live, dimmed with a slash while muted. Outside a call it is dictation, as before.
  // The switch only mutes this browser's mic track (setMicMuted): the call itself keeps running.
  function hzMicSync(){var b=$("hzmic");if(!b)return;var inCall=!!(HZ&&HZ.state&&HZ.state!=="off");
    b.classList.toggle("calllive",inCall&&!hzMuted);b.classList.toggle("callmute",inCall&&hzMuted);
    if(inCall){b.setAttribute("aria-pressed",hzMuted?"true":"false");var tt=hzMuted?L("Unmute mic","شغّل المايك"):L("Mute mic","اكتم المايك");b.title=tt+" (M)";b.setAttribute("aria-label",tt);b.setAttribute("data-call","1");}
    else if(b.getAttribute("data-call")){b.removeAttribute("data-call");b.setAttribute("aria-pressed","false");b.setAttribute("aria-label",L("Dictate with the microphone","اتكلم بالميكروفون"));b.title=L("Tap, speak, tap again","دوس واتكلم ودوس تاني");}}
  function hzLabel(){try{hzMicSync();}catch(e){}$("hzst").textContent=HZ.state==="off"?(hzMirror?L("call on another screen","المكالمة على شاشة تانية"):(typeof HZT!=="undefined"&&HZT.state==="on")?L("chat","شات"):(typeof HZT!=="undefined"&&HZT.state==="connecting")?L("connecting","بيتصل"):L("type or call","اكتب أو كلّم")):HZ.state==="connecting"?L("connecting","بيتصل"):(HZ.state==="speaking"?L("speaking","بيتكلم"):L("listening","بيسمع"))+(hzMuted?L(" · your mic is muted"," · المايك مقفول"):"");}

  // --- Hamza's hand: flies to what he is working on ---
  var hzHandT=0;
  function screenOf(code){if(!GL_OK||!camera)return null;var v=new THREE.Vector3();
    if(code&&nodes[code]&&nodes[code].group)nodes[code].group.getWorldPosition(v);else if(coreGroup)coreGroup.getWorldPosition(v);else return null;
    v.project(camera);if(v.z>1)return null;var r=$("gl").getBoundingClientRect();return {x:r.left+(v.x+1)/2*r.width,y:r.top+(1-v.y)/2*r.height};}
  function hzHand(code,label){if(true){var p0=screenOf(code)||{x:innerWidth/2,y:innerHeight/2};hzHandAt(p0.x,p0.y,label,"point",function(){return screenOf(code);});if(code&&nodes[code]){ripple(code);packet(code,false);}return;}   // v1.26 Tarek's glove
    var h=$("hzhand"),p=screenOf(code)||{x:innerWidth/2,y:innerHeight/2};
    if(!h.classList.contains("show")){var b=($("hzw").classList.contains("show")?$("hz"):$("hzopen")).getBoundingClientRect();h.style.transition="none";h.style.transform="translate("+(b.left)+"px,"+(b.top-40)+"px) rotate(-8deg)";h.offsetWidth;h.style.transition="";}
    // fingertip of the pointing render sits about 40% across, 4% down
    var w=h.offsetWidth||96;h.style.transform="translate("+(p.x-w*.4)+"px,"+(p.y-w*.06)+"px) rotate(-8deg)";
    $("hzbub").textContent=label||"";$("hzbub").style.display=label?"block":"none";h.classList.add("show");
    if(code&&nodes[code]){ripple(code);packet(code,false);}
    clearTimeout(hzHandT);hzHandT=setTimeout(function(){h.classList.remove("show");},5200);}
  var ACT={status:"checking the status",list_waiting:"checking what waits for you",agents:"reading the team",give_task:"giving a task",ask_agent:"asking",roll_call:"calling the roll",
    prepare_approval:"preparing your approval",confirm_approval:"approving",send_back:"sending it back",propose_change:"proposing a change",prepare_change:"preparing the change",confirm_change:"making it live",round_up:"rounding up"};
  function onHamzaAct(e){var who=e.code&&nodes[e.code]?nodes[e.code].agent.name:"";var lab=(LANG==="ar"?(ACT_AR[e.tool]||e.tool):(ACT[e.tool]||e.tool))+(who?" · "+who:"");
    if(HZ.state==="off")hzAct(L("Hamza: ","همزة: ")+lab+(e.text?" — "+e.text:""));hzHand(e.code,lab);try{orbBump(ORB_READ[e.tool]?"read":"do",3200,lab);}catch(_){} }

  // --- Hamza can drive the stage (ElevenLabs client tool "stage_show") ---
  /* 27 Nov 2026 BN: @mention fix. The old matcher knew only code and roster name, so @Bilal @Fakir @Katib (aka names), Arabic spellings, case/diacritics, trailing punctuation or possessives and "@Hamza" all failed. bnMentionKey folds them all to one code; "HZ" means Hamza himself. */
  var BN_AR={GD:"جراندي,جرانديه,جراندى",BL:"بلبل,بلال",EG:"جنراتور,جنيريتور,الجنراتور",MN:"منسي,منسى",DR:"درايفر,سواق",FK:"فكره,فكرة,فكير",KT:"مكتوب,كاتب",BN:"بنا,بانا,بنيا,بنّا",ZB:"زبده,زبدة",KR:"كارسا",MU:"موسى,موسي",RS:"رسمه,رسما,رسمة",SM:"سمنه,سمنا,سمنة",DW:"دوار,داوار",HR:"حركه,حركة",WS:"وصله,وصلة,وصلا",AM:"سردي,ساردي",HS:"حساب",BI:"بيليون,بيلين",MZ:"ميزان,سولفر",HZ:"همزه,همزة,همزا"};
  function bnNorm(q){return String(q==null?"":q).toLowerCase().replace(/[\u064B-\u0652\u0640]/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/['’]s$/,"").replace(/[^a-z0-9\u0600-\u06FF]+/g,"");}
  function bnMentionKey(q){var n=bnNorm(q);if(!n)return null;if(n==="hamza"||n==="hz")return "HZ";
    var a=agents.filter(function(x){return bnNorm(x.code)===n||bnNorm(x.name)===n||(x.aka||[]).some(function(k){return bnNorm(k)===n;});})[0];
    if(a)return a.code;
    for(var c in BN_AR){if(BN_AR[c].split(",").some(function(w){return bnNorm(w)===n;})){if(c==="HZ")return "HZ";if(agents.some(function(x){return x.code===c;}))return c;}}
    return null;}
  function findCode(q){q=String(q||"").trim().toLowerCase();if(!q)return null;var a=agents.find(function(x){return x.code.toLowerCase()===q||x.name.toLowerCase()===q||x.name.toLowerCase().indexOf(q)===0;});if(a)return a.code;var k=bnMentionKey(q);return k&&k!=="HZ"?k:null;}
  /* 28 Nov 2026 BN: "close" now unmounts every overlay, not only the agent card, dock and HQ panels. Each step is isolated so one failure cannot leave the rest on screen.
     Camera, palette, 3D canvas and the Hamza voice/chat connection are untouched. Returns the count of surfaces still visible (should be 0). */
  function bnCloseAll(){
    function T(f){try{f();}catch(_){}}
    T(function(){closeCard();});T(function(){if(mode==="tour")stopTour();});T(function(){goFree();});
    T(function(){var d=$("dock");if(d)d.classList.add("off");});
    T(mwFsClose);
    T(function(){var lb=$("lightbox");if(lb)lb.classList.remove("show");var m=$("lbmedia");if(m)m.innerHTML="";});
    T(function(){refsOpen(false);});T(function(){rvClose();});
    T(function(){Object.keys(HQ.st).forEach(function(k){if(HQ.st[k].open)hqClose(k);});});
    T(function(){Object.keys(MW).forEach(function(k){if(MWFS.id===k)mwFsClose();mwShow(k,false);MW[k].sheetOpen=false;});mwLayout();});
    T(function(){hzShow(false);});
    T(function(){envPhaseClose();});T(function(){envHudShow(null);});T(function(){WSEC.sel=null;});
    T(function(){wsTwClose();});T(function(){wobClose();});T(function(){wsucOp("close");});
    T(function(){if(WSH.on){wsChatClose();wsK(false);WSH.bmin=true;wsBRender(true);}});
    T(function(){if(window.WsMobile&&window.WsMobile.isOpen())window.WsMobile.close();});
    T(function(){bnmClose();});
    T(function(){var m=$("more");if(m)m.classList.remove("open");var q=$("hqlaunch");if(q)q.classList.remove("open");var t=$("top");if(t)t.classList.remove("menu","expanded");document.body.classList.remove("showlog","carding","hqsheet","rvon","refson");});
    T(function(){hzHand(null,"");});
    return "Closed. The stage is clear.";}
  function stageShow(p){p=p||{};var act=String(p.action||""),code=findCode(p.agent);try{orbBump("move",2800,act.replace(/_/g," "));}catch(_){}
    if(act==="set_scene"||act==="scene"||act==="switch_scene"||p.scene)return (window.HamzaScene&&HamzaScene.say)?HamzaScene.say(p.scene||p.id||p.name||p.target||p.item):"The scene switcher is not loaded.";   // v1.47
    if(act==="usage_card"||act==="usage")return window.__hamza.usageCard(p);
    if(act==="tweaks"||act==="tweak")return window.__hamza.tweaks(p);
    if(act==="onboarding"||act==="story")return window.__hamza.onboarding(p);   // v1.63 (Wasla): voice reach for the onboarding story (next, back, pause, skip, edit, set a draft; never Lock)
    if(act==="batron_game"||act==="talent_game")return window.__hamza.batronGame(p);   // 29 Nov 2026 (Wasla): voice reach for the El Batron assessment game
    if(act==="hex_avatar"||act==="avatar_tweak")return window.__hamza.hexAvatar(p);   // 29 Nov 2026 (Wasla): voice reach for the hexagon avatar tweaks (draft only, never Lock)
    if(act==="pins"||act==="annotation"){try{return window.__hamza.pins();}catch(_){return "no pins";}}   // 29 Nov 2026 (Wasla): voice reach for the annotation pins (read only; a double-pinch drops one)
    if(act==="pp_card"||act==="pp_status")return window.__hamza.ppCard(p);   // 29 Nov 2026 (Wasla): voice reach for the PP status card
    if(act==="env_ui"||act==="world_card")return wsecVoice(p);   // v1.51 (Wasla): voice reach for the world cards
    if(act==="focus_agent"){if(!code)return "No agent called "+p.agent;focus(code);hzHand(code,"showing "+nodes[code].agent.name);return "Showing "+nodes[code].agent.name+" on the stage.";}
    if(act==="close"){return bnCloseAll();}
    if(act==="widget"||act==="panel")return hamzaWidget(p.widget||p.panel,p.op,p.item);
    if(act==="open_portfolio"||act==="open_work"||act==="open_projects")return hamzaWidget("projects","show",p.item);
    if(act==="open_insights")return hamzaWidget("insights","show");
    if(act==="open_showreel")return hamzaWidget("showreel","show");
    if(act==="tour_start")return hzTour("start");
    if(act==="tour_stop")return hzTour("stop");
    if(act==="show_live"){$("live").classList.remove("min");$("livemin").textContent="Hide";return "The live tasks panel is open.";}
    if(act==="reset_view"){hzRelease();closeCard();goFree();cam.tRadius=baseRadius();cam.tPhi=1.15;HZSPIN=1;return "View reset.";}
    return hzControl(p);}

  // --- live tasks ---
  var LIVE={},liveTick=0;
  function fmtT(ms){var s=Math.max(0,Math.round(ms/1000));return s<60?s+"s":Math.floor(s/60)+"m "+("0"+s%60).slice(-2)+"s";}
  function liveUpd(code,patch){if(!code)return;var x=LIVE[code]||(LIVE[code]={code:code,since:Date.now(),state:"working",task:"",peek:""});for(var k in patch)x[k]=patch[k];renderLive();}
  function renderLive(){var rows=$("liverows"),list=Object.keys(LIVE).map(function(k){return LIVE[k];});
    list.sort(function(a,b){return (a.state==="working"?0:1)-(b.state==="working"?0:1)||b.since-a.since;});
    var now=Date.now();list=list.filter(function(x){return x.state==="working"||now-(x.end||now)<10*60e3;}).slice(0,12);
    var nw=list.filter(function(x){return x.state==="working";}).length;
    $("livest").textContent=nw?L(nw+" working now",nw+" شغالين دلوقتي"):(list.length?L("all quiet · recent below","هادي · آخر حاجات تحت"):L("nothing running","مفيش حاجة شغالة"));
    if(!list.length){rows.innerHTML='<div class="empty"></div>';rows.firstChild.textContent=L("When an agent starts a task, it shows here with what it is doing.","أول ما agent يبدأ مهمة، هتظهر هنا وهو شغال عليها.");return;}
    rows.innerHTML="";list.forEach(function(x){var n=nodes[x.code],r=document.createElement("div");r.className="row "+x.state;
      r.innerHTML='<i></i><span class="nm"></span><span class="tm"></span><span class="tk"></span><span class="pk"></span>';
      r.querySelector(".nm").textContent=n?n.agent.name:x.code;
      r.querySelector(".tm").textContent=x.state==="working"?fmtT(now-x.since):(x.state==="done"?L("done ","خلص "):L("blocked ","واقف "))+fmtT((x.end||now)-x.since);
      r.querySelector(".tk").textContent=x.task||"";r.querySelector(".pk").textContent=x.peek||"";
      r.onclick=function(){focus(x.code);};rows.append(r);});}
  setInterval(function(){if(Object.keys(LIVE).some(function(k){return LIVE[k].state==="working";}))renderLive();},1000);
  $("livemin").onclick=function(){var m=$("live").classList.toggle("min");this.textContent=m?L("Show","اظهر"):L("Hide","اخفي");lsSet("cerebro.livemin",m);};
  if(lsGet("cerebro.livemin")||innerWidth<=640){$("live").classList.add("min");$("livemin").textContent=L("Show","اظهر");}
  renderLive();
