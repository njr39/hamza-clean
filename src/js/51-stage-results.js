  /* ---------- v2.0 (spec HAMZA Technical Fixes v2.0, section 2): one stage command path with honest results ----------
     Hamza's stage_show tool used to answer the moment a command was issued ("Flying to UNMADE", "Showing Karsa"), before anything
     had happened on the screen, so he narrated arrivals and cards that never came (rehearsal failures R1, R3). Now every command
     carries an envelope { requestId, stageSessionId, tourRunId, beatId } and the tool answers with ONE final status that the
     renderer itself confirmed:
       arrived        the world is active and the camera has settled (within 0.5% of its distance for 10 frames in a row),
                      or the world's arrival film is playing
       focused        the agent's node is on screen inside the safe area, camera settled
       card_visible   the card or panel is mounted, inside the viewport, opacity >= 0.9 and on top (elementsFromPoint)
       moved          the rendered camera moved the way the command asked
       done           a command with nothing to see (close, spin speed, ...): Hamza may say it is done, nothing more
       limit_reached, interrupted, timed_out, unavailable, wrong_target, duplicate
     A late, superseded or duplicate command answers with a status that tells Hamza to say nothing about it. */
  var SR={session:"stage-"+Math.random().toString(36).slice(2,10),seq:0,seen:{},order:[],active:null,userAt:0,tourRun:0,
    f:{n:0,settled:0,err:0,R:1,warp:false,film:false,filmT:0,lastWant:null,pose:null,pivot:null}};
  var SR_FZ=1,SR_BUDGET_MS=12000,SR_CARD_MS=4000,SR_SETTLE_FRAMES=10;
  function srUser(){SR.userAt=performance.now();}   // Tarek took the camera: a press or wheel on the 3D canvas, or a hand gesture (17-hands.js)
  try{var srCv=$("gl");if(srCv){srCv.addEventListener("pointerdown",srUser,true);srCv.addEventListener("wheel",srUser,{capture:true,passive:true});}}catch(_){}

  // every rendered frame (18-render-loop.js): how far the camera still is from where it wants to be, and its pose around the pivot
  function srFrame(want,look,warp,film){if(!GL_OK)return;var f=SR.f;f.n++;f.warp=!!warp;f.film=!!film;f.filmT=film?f.filmT+1:0;
    var R=Math.max(1,want.distanceTo(look)),e=camPos.distanceTo(want);
    var moving=f.lastWant?want.distanceTo(f.lastWant)>R*.0012:false;if(!f.lastWant)f.lastWant=new THREE.Vector3();f.lastWant.copy(want);
    f.R=R;f.err=e;f.settled=(!warp&&!film&&(e<R*.005||(moving&&e<R*.03)))?f.settled+1:0;   // a slowly turning target (spin, auto-orbit) is tracked, never reached exactly
    var fcs=mode!=="free"&&focusCode?(srNodePos(focusCode)):null,piv=fcs||(HZORB?HZORB.P:new THREE.Vector3());   // the focused agent first: the render loop frames it even inside a world
    var d=camera.position.clone().sub(piv),r=d.length()||1;f.pose={r:r,th:Math.atan2(d.z,d.x),ph:Math.acos(Math.max(-1,Math.min(1,d.y/r)))};f.pivot=fcs?focusCode:(HZORB?HZORB.id:"stage");
    if(f.watch){var m=camera.position.distanceTo(f.watch.from);if(m>f.watch.max)f.watch.max=m;}
    if(SR.active)interactT=0;   // a move Hamza is still waiting on is activity: the 20-second idle rule must not close its card mid-flight
    srPoll();}

  // ---------- what the renderer can prove
  function srVisible(el){if(!el||!el.isConnected)return false;var r=el.getBoundingClientRect();if(r.width<4||r.height<4)return false;
    if(r.right<=0||r.bottom<=0||r.left>=innerWidth||r.top>=innerHeight)return false;
    var op=1;for(var a=el;a&&a.nodeType===1;a=a.parentElement){var cs=getComputedStyle(a);if(cs.display==="none"||cs.visibility==="hidden")return false;op*=parseFloat(cs.opacity||"1");}
    if(op<.9)return false;
    var x=Math.max(1,Math.min(innerWidth-2,(Math.max(r.left,0)+Math.min(r.right,innerWidth))/2)),y=Math.max(1,Math.min(innerHeight-2,(Math.max(r.top,0)+Math.min(r.bottom,innerHeight))/2));
    var top=document.elementsFromPoint(x,y)[0];return !!top&&(top===el||el.contains(top));}
  function srOnScreen(P,rad){if(!GL_OK||!P)return false;var v=P.clone().project(camera);if(v.z>1)return false;
    var x=(v.x*.5+.5)*innerWidth,y=(-v.y*.5+.5)*innerHeight,phone=innerWidth<640;   // safe area: under the top bar, above the command bar
    return x>innerWidth*.06&&x<innerWidth*.94&&y>(phone?120:110)&&y<innerHeight-(phone?150:110);}
  function srNodePos(code){if(code==="KR"&&typeof coreGroup!=="undefined"&&coreGroup)return coreGroup.getWorldPosition(new THREE.Vector3());var n=nodes[code];return n&&n.group?n.group.getWorldPosition(new THREE.Vector3()):null;}
  function srSettled(){return SR.f.settled>=SR_SETTLE_FRAMES;}
  function srFilmOn(id){return !!(HZORB&&HZORB.id===id&&SR.f.film&&SR.f.filmT>=20);}   // the world's own arrival film has been running a moment
  function srAgentCard(code){return cardCode===code&&acard.classList.contains("show")?acard:null;}
  function srPanelEl(id){try{if(id==="review")return RV.el&&RV.el.classList.contains("show")?RV.el:null;}catch(_){}
    try{var k=hqName(id)||id;if(HQ.el&&HQ.el[k]&&HQ.st[k]&&HQ.st[k].open)return HQ.el[k];}catch(_){}
    try{var el=hzPanelEl(id);if(el)return el;}catch(_){}return null;}
  function srWorldName(id){var e=hzEnvList().find(function(x){return (x.id||x.name)===id;});return e?e.name:id;}
  function srInventory(){var L=hzEnvList(),built=L.filter(function(e){return e.scene;}).map(function(e){return e.name;}),plain=L.filter(function(e){return !e.scene;}).map(function(e){return e.name;});
    return {worlds_built:built.length,worlds:built,spheres_without_a_world:plain,agents:Object.keys(nodes).length,inside:HZORB?HZORB.name:null,
      say:"There are "+built.length+" built worlds on the stage right now"+(built.length?": "+built.join(", "):"")+". Use these names and this number; never a number from memory."};}

  // ---------- the plan: what final status proves this command, read before the command runs
  function srPlan(p){var act=String(p.action||"").toLowerCase(),op=String(p.op||"").toLowerCase().replace(/[\s-]+/g,"_"),t=String(p.target||p.item||p.agent||"").trim();
    var needsGL=/^(fly_to|go_to|take_me|camera|focus_agent|open_phase|phase|leave_environment|play_film|replay_film|point)$/.test(act);
    if(needsGL&&!GL_OK)return {status:"unavailable",why:"The 3D stage is not running on this screen."};
    if(act==="inventory"||act==="stage_inventory")return {status:"inventory"};
    if(act==="fly_to"||act==="go_to"||act==="take_me"){
      if(!t||/^(overview|everything|all|the whole stage|الكل)$/i.test(t))return {expect:"arrived",world:null,label:"the whole stage"};
      if(/^(core|karsa|kr|hamza|center|centre|المركز)$/i.test(t))return {expect:"focused",code:"KR",label:"Karsa at the core"};
      var c=findCode(t);if(c&&nodes[c])return {expect:"focused",code:c,label:nodes[c].agent.name};
      var en=hzFindEnv(t);if(en)return en.scene?{expect:"arrived",world:en.id||en.name,label:en.name}:{expect:"framed",world:en.id||en.name,label:en.name,P:en.g.getWorldPosition(new THREE.Vector3())};
      if(hzTeam(t))return {expect:"settled",label:t};
      return {status:"wrong_target",why:"Nothing on the stage is called "+t+"."};}
    if(act==="focus_agent"){var c2=findCode(p.agent||t);if(!c2||!nodes[c2])return {status:"wrong_target",why:"No agent called "+(p.agent||t)+"."};return {expect:"focused",code:c2,card:true,label:nodes[c2].agent.name};}
    if((act==="widget"||act==="panel")&&/^(card|agent_card)$/.test(String(p.widget||p.panel||"").toLowerCase())){
      if(/hide|close/.test(op))return {expect:"done"};var c3=findCode(p.item||p.agent);if(!c3||!nodes[c3])return {status:"wrong_target",why:"Say which agent; no agent called "+(p.item||p.agent||"(none)")+"."};
      return {expect:"card_visible",card:function(){return srAgentCard(c3);},label:nodes[c3].agent.name+"'s card",code:c3};}
    if(act==="widget"||act==="panel"||/^open_(portfolio|work|projects|insights|showreel)$/.test(act)){
      if(/^(hide|close|minimi[sz]e|list)$/.test(op))return {expect:"done"};
      var w=String(p.widget||p.panel||(/portfolio|work|projects/.test(act)?"projects":act.replace("open_",""))).toLowerCase();
      return {expect:"card_visible",card:function(){return srPanelEl(w);},label:"the "+w+" panel",soft:true};}
    var MOVES=/^(orbit_|zoom_|dolly_|truck_|crane_|pedestal_|tilt_|pan_|spin_around$|spin$|bounce|drag$|happy_bounce$|take_all$|show_off$|show_ui$|overview$|reset$|wide|close_?up|medium|high_angle$|low_angle$|birds_eye$|worms_eye$|eye_level$)/;
    if(act==="camera"){var cop=String(p.op||p.item||"").toLowerCase().replace(/[\s-]+/g,"_");return MOVES.test(cop)?{expect:"moved",op:cop,label:"the camera"}:{expect:"done"};}
    if(MOVES.test(act))return {expect:"moved",op:act,label:"the camera"};
    if(act==="open_phase"||act==="phase")return {expect:"card_visible",card:function(){var el=$("envph");return el&&el.classList.contains("show")?el:null;},label:"the station"};
    if(act==="leave_environment")return HZORB?{expect:"arrived",world:null,label:"the stage"}:{status:"done",why:"Not inside a world."};
    if(act==="tour"||act==="tour_start"||act==="tour_stop")return {expect:"tour"};
    if(/^(close|reset_view|show_live|set_scene|scene|switch_scene|usage_card|usage|projects_board|projects|project_progress|tweaks|tweak|env_ui|world_card|press|click|tap|scroll|point|what_is_on_screen|play_film|replay_film|stop_film)$/.test(act)||p.scene)return {expect:"done"};
    return {expect:"done"};}
  // a tour step is checked by what that stop does
  function srPlanTourStop(){var s=HZTOUR.stops&&HZTOUR.stops[HZTOUR.i];if(!s)return {expect:"arrived",world:null,label:"the stage"};
    if(s.k==="fly"){var q={action:"fly_to",target:s.to},pl=srPlan(q);if(pl.status)return {expect:"done"};return pl;}
    if(s.k==="phase")return {expect:"card_visible",card:function(){var el=$("envph");return el&&el.classList.contains("show")?el:null;},label:s.t};
    if(s.k==="panel")return {expect:"card_visible",card:function(){return srPanelEl(s.w);},label:s.t,soft:true};
    if(s.k==="overview")return {expect:"arrived",world:null,label:"the whole stage"};
    if(s.k==="showoff"||s.k==="ui")return {expect:"moved",op:"show",label:s.t};
    return {expect:"done",label:s.t};}

  // ---------- the check for one plan, every frame until it holds, fails or runs out of time
  function srCheck(w){var pl=w.plan,f=SR.f,now=performance.now();
    if(SR.userAt>w.at&&pl.expect!=="done")return {status:"interrupted",why:"Tarek moved the camera himself."};
    var lb=window.__hzLab;if(lb&&pl.world&&lb.id===pl.world&&lb.at>=w.at-50)return {status:lb.state==="opened"?"opened_tab":"held_tab"};   // v1.61: this world opens its own page in a new tab
    if(pl.expect==="arrived"){if(pl.world){if(srFilmOn(pl.world))return {status:"arrived",film:"playing"};if(HZORB&&HZORB.id===pl.world&&srSettled())return {status:"arrived"};
        if(!HZORB&&now-w.at>2500)return {status:"interrupted",why:"The camera left before reaching "+pl.label+"."};}
      else if(!HZORB&&srSettled())return {status:"arrived"};return null;}
    if(pl.expect==="framed")return srSettled()&&srOnScreen(pl.P)?{status:"arrived"}:null;
    if(pl.expect==="settled")return srSettled()&&now-w.at>800?{status:"moved"}:null;
    if(pl.expect==="focused"){if(focusCode!==pl.code&&now-w.at>600)return {status:"interrupted",why:"The camera turned to something else."};
      if(srSettled()&&srOnScreen(srNodePos(pl.code))){var r={status:"focused"};if(pl.card)r.card=srVisible(srAgentCard(pl.code))?"visible":"not_visible";return r;}return null;}
    if(pl.expect==="card_visible"){var el=pl.card&&pl.card();if(el&&srVisible(el))return {status:"card_visible"};
      if(now-w.at>(pl.soft?SR_CARD_MS:SR_CARD_MS))return {status:"timed_out",why:"The "+(pl.label||"card")+" did not come up on the screen."};return null;}
    if(pl.expect==="moved"){if(now-w.at<400)return null;var b=w.before,a=f.pose;if(!a||!b)return srSettled()?{status:"moved"}:null;
      var op=pl.op||"",dr=(a.r-b.r)/Math.max(1,b.r),dth=Math.atan2(Math.sin(a.th-b.th),Math.cos(a.th-b.th)),dph=a.ph-b.ph,big=f.watch&&f.watch.max>Math.max(.05,b.r*.01);
      var dirOk=/zoom_in|dolly_in|closer|push_in/.test(op)?dr<-.02:/zoom_out|dolly_out|further|pull_out|wide/.test(op)?dr>.02:/orbit_left/.test(op)?dth<-.03:/orbit_right/.test(op)?dth>.03:/orbit_up|crane_up|high/.test(op)?dph<-.02:/orbit_down|crane_down|low/.test(op)?dph>.02:big;
      if(srSettled()||now-w.at>3500){if(dirOk)return {status:"moved"};
        if(/zoom|dolly|orbit_up|orbit_down/.test(op)&&w.limitHit)return {status:"limit_reached",why:"The camera is already as far as it goes that way."};
        if(srSettled()&&now-w.at>1500)return w.limitHit?{status:"limit_reached",why:"The camera is already as far as it goes that way."}:{status:"timed_out",why:"The camera did not move that way."};}
      return null;}
    return {status:"done"};}
  function srPoll(){if(!SR.active)return;var w=SR.active,res=null;try{res=srCheck(w);}catch(e){res={status:"unavailable",why:"The stage could not check that: "+e.message};}
    if(!res&&performance.now()-w.at>w.budget)res={status:"timed_out",why:SR.f.film?"The arrival film is still playing.":"The stage did not confirm it in time."};
    if(res)srFinish(w,res);}
  function srFinish(w,res){if(w.done)return;w.done=true;if(SR.active===w)SR.active=null;SR.f.watch=null;w.resolve(srAnswer(w,res));}

  // ---------- the answer Hamza gets: one status, the envelope, and exactly what he may say
  function srAnswer(w,res){var pl=w.plan||{},lab=pl.label||"",st=res.status,say;
    if(st==="arrived")say=pl.world?(res.film?"You may say we are in "+lab+". Its arrival film is playing: let it play, keep your line short.":"You may now say we are in "+lab+"."):"You may say we are back on the whole stage.";
    else if(st==="opened_tab")say="It opened in its own new tab. Say it opened in a new tab and the stage stays as it is. Do not say we are inside it on the stage.";
    else if(st==="held_tab")say="The browser needs one press. A button is on the screen for Tarek to press. Say that, and do not say it opened.";
    else if(st==="focused")say="You may now talk about "+lab+"; it is on screen."+(res.card==="visible"?" Its card is open.":res.card?" Its card did not come up: do not say here is the card; explain the role in one line.":"");
    else if(st==="card_visible")say="You may now say here is "+(lab||"the card")+".";
    else if(st==="moved")say="The camera moved. You may describe it in plain words.";
    else if(st==="done")say="Done. Say only what the result says; do not describe anything else on the screen.";
    else if(st==="limit_reached")say="Say it is as far as it goes. Do not say it moved.";
    else if(st==="interrupted")say="Say nothing about this one; follow the newest request.";
    else if(st==="duplicate")say="Already handled. Say nothing new about it.";
    else if(st==="wrong_target")say="Say you could not find that on the stage, in one line. Do not claim any movement.";
    else if(st==="unavailable")say="Say the stage is not open on this screen; offer a voice-only walkthrough. Claim no movement.";
    else say="It did not show in time. Do not say it arrived or is on screen. "+(pl.expect==="card_visible"?"Say: I'll explain this one while the card loads, then give the role and one output.":"Say you are taking them there, then continue.");
    var out={status:st,requestId:w.env.requestId,stageSessionId:SR.session,tourRunId:w.env.tourRunId,beatId:w.env.beatId,
      world:HZORB?HZORB.id:"stage",node:(mode!=="free"&&focusCode)||null,card:(acard.classList.contains("show")&&cardCode)||null,say:say};
    if(res.why)out.why=res.why;if(res.film)out.film=res.film;if(res.card)out.agent_card=res.card;if(w.text)out.detail=String(w.text).slice(0,300);if(res.inventory)out.inventory=res.inventory;
    return out;}

  // ---------- the one door: Hamza's stage_show (voice and text chat) comes through here
  function stageCommand(p){p=p||{};var env={requestId:String(p.requestId||p.request_id||("rq-"+Date.now().toString(36)+"-"+(++SR.seq))),tourRunId:p.tourRunId||p.tour_run_id||(HZTOUR.stops?"tour-"+SR.tourRun:null),beatId:p.beatId!=null?p.beatId:(p.beat_id!=null?p.beat_id:null)};
    var prev=SR.seen[env.requestId];if(prev)return prev.then(function(r){var d=Object.assign({},r);d.status="duplicate";d.first_status=r.status;d.say="Already handled. Say nothing new about it.";return d;});
    var act=String(p.action||"").toLowerCase();if(act==="tour_start"||(act==="tour"&&/^(start|eea)$/.test(String(p.op||""))))SR.tourRun++;
    var w={env:env,at:performance.now(),budget:SR_BUDGET_MS,plan:srPlan(p)},pr=new Promise(function(res){w.resolve=res;});
    SR.seen[env.requestId]=pr;SR.order.push(env.requestId);while(SR.order.length>200)delete SR.seen[SR.order.shift()];
    if(SR.active&&!SR.active.done)srFinish(SR.active,{status:"interrupted",why:"A newer command replaced it."});   // only the newest command may lead to narration
    if(w.plan.status==="inventory"){w.text="";srFinish(w,{status:"done",inventory:srInventory()});var r0=pr.then(function(o){o.say=o.inventory.say;return o;});SR.seen[env.requestId]=r0;return r0;}
    if(w.plan.status){w.text=w.plan.why||"";srFinish(w,{status:w.plan.status,why:w.plan.why});return pr;}
    w.before=SR.f.pose?Object.assign({},SR.f.pose):null;var R0=cam.tRadius,O0=HZORB?HZORB.r:null,Z0=SR_FZ,M0=mode;SR.f.watch={from:GL_OK?camera.position.clone():null,max:0};if(!GL_OK)SR.f.watch=null;
    try{hzNow();}catch(_){}   // Hamza's command is activity: after 20 idle seconds the stage used to close a just-opened agent card on the next frame (the likely R1 cause)
    try{w.text=stageShow(p);}catch(e){srFinish(w,{status:"unavailable",why:"Could not do that on the stage: "+e.message});return pr;}
    if(/^Unknown /.test(String(w.text||"")))w.plan={expect:"done"},srFinish(w,{status:"wrong_target",why:String(w.text)});
    if(w.done)return pr;
    if(w.plan.expect==="tour"){if(!HZTOUR.stops){srFinish(w,{status:"done"});return pr;}w.plan=srPlanTourStop();w.env.beatId=w.env.beatId!=null?w.env.beatId:HZTOUR.i;w.env.tourRunId=w.env.tourRunId||"tour-"+SR.tourRun;}
    if(w.plan.expect==="moved"&&/zoom|dolly/.test(w.plan.op||"")){var R1=cam.tRadius,O1=HZORB?HZORB.r:null;w.limitHit=M0==="focus"?SR_FZ===Z0:(O0!=null?O1===O0:R1===R0);}
    if(w.plan.expect==="done"){srFinish(w,{status:"done"});return pr;}
    SR.active=w;if(!GL_OK)srPoll();setTimeout(function(){if(!w.done)srPoll();if(!w.done)srFinish(w,{status:"timed_out",why:"The stage did not confirm it in time."});},w.budget+250);   // a hidden tab draws no frames: the timer still answers
    return pr;}
  try{window.__hamza=window.__hamza||{};Object.assign(window.__hamza,{stageCommand:stageCommand,stageInventory:srInventory,stageVisible:srVisible,stageBudget:function(ms){SR_BUDGET_MS=Math.max(12000,Number(ms)||12000);SR_CARD_MS=Math.max(4000,SR_BUDGET_MS/3);return SR_BUDGET_MS;},stageResults:function(){return {session:SR.session,tour:{i:HZTOUR.i,run:SR.tourRun,on:!!HZTOUR.stops},active:SR.active?SR.active.env:null,settled:SR.f.settled,err:SR.f.err,R:SR.f.R,pose:SR.f.pose,pivot:SR.f.pivot};}});}catch(_){}
