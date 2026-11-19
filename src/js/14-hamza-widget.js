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
  function hzAddLine(who,text,final){var t=$("hztx");
    if(who==="hamza"&&!final){if(!hzTent){hzTent=document.createElement("div");hzTent.className="ln hamza tent";hzTent.innerHTML="<b>"+L("HAMZA","همزة")+"</b><span></span>";t.append(hzTent);}hzTent.querySelector("span").textContent=text;hzScroll();return;}
    if(who==="hamza"&&hzTent){hzTent.remove();hzTent=null;}
    var d=document.createElement("div");
    if(who==="call"){d.className="callmark";d.textContent=text;}
    else{d.className="ln "+(who==="you"?"you":"hamza");d.innerHTML="<b>"+(who==="you"?L("YOU","إنت"):L("HAMZA","همزة"))+"</b><time>"+wsClock()+"</time><span></span>";d.querySelector("span").textContent=text;}
    t.append(d);while(t.children.length>160)t.firstChild.remove();t.scrollTop=t.scrollHeight;}
  function hzAct(text){var d=document.createElement("div");d.className="act";d.textContent=text;$("hztx").append(d);hzScroll();}
  function hzRelay(who,text,final){if(ws&&ws.readyState===1)try{ws.send(JSON.stringify({type:"hamza_line",who:who,text:text,final:final!==false}));}catch(e){}}
  // v1.25 Hamza's widget: opened from the Hamza button in the dock. On a phone or iPad portrait it is a sheet, one sheet at a time.
  function hzIsSheet(){return innerWidth<=640||(innerWidth<=1100&&innerHeight>innerWidth);}
  function hzShow(on){var w=$("hzw");w.classList.toggle("show",!!on);document.body.classList.toggle("hzopen",!!on);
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
  $("hzx").onclick=function(){hzShow(false);};

  // --- mute ---
  var hzMuted=false;
  function hzMute(v){hzMuted=v===undefined?!hzMuted:v;try{hzOrb();}catch(e){}if(HZ.conv)try{HZ.conv.setMicMuted(hzMuted);}catch(e){}
    $("hzmute").classList.toggle("on",hzMuted);$("hzmute").textContent=hzMuted?L("Muted","مكتوم"):L("Mute","كتم");hzLabel();}
  $("hzmute").onclick=function(e){e.stopPropagation();hzMute();};
  function hzLabel(){$("hzst").textContent=HZ.state==="off"?(hzMirror?L("call on another screen","المكالمة على شاشة تانية"):(typeof HZT!=="undefined"&&HZT.state==="on")?L("chat","شات"):(typeof HZT!=="undefined"&&HZT.state==="connecting")?L("connecting","بيتصل"):L("type or call","اكتب أو كلّم")):HZ.state==="connecting"?L("connecting","بيتصل"):(HZ.state==="speaking"?L("speaking","بيتكلم"):L("listening","بيسمع"))+(hzMuted?L(" · your mic is muted"," · المايك مقفول"):"");}

  // --- Hamza's hand: flies to what he is working on ---
  var hzHandT=0;
  function screenOf(code){if(!GL_OK||!camera)return null;var v=new THREE.Vector3();
    if(code&&nodes[code]&&nodes[code].group)nodes[code].group.getWorldPosition(v);else if(coreGroup)coreGroup.getWorldPosition(v);else return null;
    v.project(camera);if(v.z>1)return null;return {x:(v.x+1)/2*innerWidth,y:(1-v.y)/2*innerHeight};}
  function hzHand(code,label){if(true){var p0=screenOf(code)||{x:innerWidth/2,y:innerHeight/2};hzHandAt(p0.x,p0.y,label,"point");if(code&&nodes[code]){ripple(code);packet(code,false);}return;}   // v1.26 Tarek's glove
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
    hzAct(L("Hamza: ","همزة: ")+lab+(e.text?" — "+e.text:""));hzHand(e.code,lab);try{orbBump(ORB_READ[e.tool]?"read":"do",3200,lab);}catch(_){}if(e.code&&(e.tool==="give_task"||e.tool==="ask_agent")&&mode!=="tour"&&innerWidth>640)openCard(e.code,"focus");}

  // --- Hamza can drive the stage (ElevenLabs client tool "stage_show") ---
  function findCode(q){q=String(q||"").trim().toLowerCase();if(!q)return null;var a=agents.find(function(x){return x.code.toLowerCase()===q||x.name.toLowerCase()===q||x.name.toLowerCase().indexOf(q)===0;});return a?a.code:null;}
  function stageShow(p){p=p||{};var act=String(p.action||""),code=findCode(p.agent);try{orbBump("move",2800,act.replace(/_/g," "));}catch(_){}
    if(act==="set_scene"||act==="scene"||act==="switch_scene"||p.scene)return (window.HamzaScene&&HamzaScene.say)?HamzaScene.say(p.scene||p.id||p.name||p.target||p.item):"The scene switcher is not loaded.";   // v1.47
    if(act==="focus_agent"){if(!code)return "No agent called "+p.agent;focus(code);hzHand(code,"showing "+nodes[code].agent.name);return "Showing "+nodes[code].agent.name+" on the stage.";}
    if(act==="close"){closeCard();goFree();$("dock").classList.add("off");try{mwFsClose();}catch(_){}try{Object.keys(HQ.st).forEach(function(k){hqClose(k);});}catch(_){}hzHand(null,"");return "Closed. The stage is clear.";}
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
