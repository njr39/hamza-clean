  /* ================= STAGE AWARENESS + SYNCED BILINGUAL TOUR (contract v2, Phase 1; approved by 39, 25 Nov 2026, private preview) =================
     1.1 Hamza never narrates blind.
       - Every stage_show result now carries "now_on_screen": the world in view, its stations (number, title, owner, gate) and
         the agents at work, read live from the stage at the moment the move lands.
       - When a call or chat with Hamza starts, he receives the full catalogue of worlds and stations plus the standing rule:
         check the stage before any explanation or tour, never describe a station that is not loaded.
       - When a world is entered, or a new world appears in __envList, its metadata is pushed to him at once (dynamic ingestion).
       No change to the Hamza agent's prompt: all of this travels as contextual updates and tool results.
     1.2 Show-and-tell tour. Typing "tour" plays it. Each stop is bound to a node (the core, a world, or an UNMADE station by
       step number). The order per stop is fixed: the camera flies, waits until it has actually landed, the callout appears,
       Hamza speaks the line (his own voice through /api/tts code HZ, cached, so a line costs credit once), and only when the
       line has finished does it hold 0.9 s and move on. During a live call Hamza is told the line and the hold is timed instead.
       English lines in Vonca, Arabic in GE (Masri), chosen by the stage language. */
  function saL(en,ar){return typeof L==="function"?L(en,ar):en;}
  function saEnvMeta(e){if(!e)return "";var wf=e.workflow||[],own=e.orchestrator||e.owner||"";
    return (e.name||e.id)+" (id "+(e.id||e.name)+(own?", run by "+own:"")+(e.status?", status "+e.status:"")+"): "+(wf.length?wf.length+" stations: "+wf.map(function(s,i){return (i+1)+" "+s.title+(s.agent?" ["+s.agent+(s.code?" "+s.code:"")+"]":"")+(s.gate?" (gate: "+s.gate+")":"");}).join("; "):"no stations listed")+".";}
  function saNow(){var p=[];try{
      if(typeof HZORB!=="undefined"&&HZORB){var e=hzEnvList().find(function(x){return (x.id||x.name)===HZORB.id;});p.push("In view: inside "+(e?saEnvMeta(e):HZORB.name+"."));var ph=document.getElementById("envph");if(ph&&ph.classList.contains("show")){var tt=ph.querySelector("h2,h3,.t,.title");p.push("Station card open: "+String(tt?tt.textContent:"").trim()+".");}}
      else p.push("In view: the whole Hamza stage (the core and the team"+(hzEnvList().length?", worlds "+hzEnvList().map(function(e){return e.name;}).join(", "):"")+").");
      if(typeof cardCode!=="undefined"&&cardCode&&nodes[cardCode])p.push("Agent card open: "+nodes[cardCode].agent.name+" ("+nodes[cardCode].agent.role+").");
      var busy=Object.keys(nodes).filter(function(k){return nodes[k].state&&nodes[k].state!=="idle";});if(busy.length)p.push("Agents working: "+busy.map(function(k){return nodes[k].agent.name+" "+nodes[k].state;}).join(", ")+".");
      if(typeof HQ!=="undefined"&&HQ.st){var op=Object.keys(HQ.st).filter(function(k){return HQ.st[k]&&HQ.st[k]!=="hidden";});if(op.length)p.push("Panels open: "+op.join(", ")+".");}
    }catch(_){}return p.join(" ");}
  var SA_RULE="STANDING RULE FOR THIS SESSION (39, contract v2): before you explain, introduce or tour anything, check what is on the stage (the now_on_screen field in every stage_show result, or call stage_state). Talk only about what is loaded and in view; never describe a world or station that is not on the stage. Show, then tell: move the stage to the thing first, then say one or two lines about it.";
  function saCatalog(){var l=hzEnvList();return "STAGE CATALOGUE (live, from the stage): "+(l.length?l.map(saEnvMeta).join(" | "):"no worlds loaded.")+" Core: Karsa routes every brief; "+Object.keys(nodes).filter(function(k){return k!=="KR";}).length+" agents on the ring.";}
  function saPush(t){try{if(typeof HZ!=="undefined"&&HZ.conv)HZ.conv.sendContextualUpdate(t);}catch(_){}}
  // stage_show results carry the live state (both the voice call and the text chat call stageCommand by name)
  if(typeof stageCommand==="function"){var saStage0=stageCommand;stageCommand=function(p){var r=saStage0(p),add=function(x){if(x&&typeof x==="object"){var o=Object.assign({},x);o.now_on_screen=saNow();return o;}return String(x==null?"":x)+"\nNOW ON SCREEN: "+saNow();};   // the stage answers with a result object (51-stage-results.js): the live state rides on it as now_on_screen
    if(r&&typeof r.then==="function")return r.then(function(x){return new Promise(function(ok){setTimeout(function(){ok(add(x));},350);});});return add(r);};}
  // a world entered: push its metadata
  if(typeof hzOrbEnter==="function"){var saEnter0=hzOrbEnter;hzOrbEnter=function(env,fromP){saWorldLoader(env);var r=saEnter0(env,fromP);saPush("STAGE: now inside "+saEnvMeta(env)+" Talk only about these stations.");return r;};}
  // S0 for world transitions: one loader for every world ("Initializing <world>..."), out over 0.45 s once the camera has landed
  function saWorldLoader(env){try{var el=document.getElementById("hzworld");if(!el){el=document.createElement("div");el.id="hzworld";el.setAttribute("role","status");el.innerHTML='<b></b><span></span><i><u></u></i>';document.body.appendChild(el);}
    el.querySelector("b").textContent=env.name||"";el.querySelector("span").textContent=saL("Initializing ","بنجهّز ")+(env.name||"")+"…";var u=el.querySelector("u");u.style.transition="none";u.style.width="10%";el.classList.add("show");document.body.classList.add("saload");try{hzHandHide();}catch(_){}
    requestAnimationFrame(function(){u.style.transition="width 1.4s cubic-bezier(.22,1,.36,1)";u.style.width="86%";});
    setTimeout(function(){saLanded().then(function(){u.style.transition="width .25s ease";u.style.width="100%";setTimeout(function(){el.classList.remove("show");document.body.classList.remove("saload");},260);});},350);}catch(_){}}
  // new conversation, or a new world added: catalogue + rule
  var SA={conv:null,envKey:""};
  setInterval(function(){try{var c=typeof HZ!=="undefined"?HZ.conv:null,k=hzEnvList().map(function(e){return (e.id||e.name)+":"+((e.workflow||[]).length);}).join(",");
      if(c&&c!==SA.conv){SA.conv=c;SA.envKey=k;saPush(SA_RULE+"\n"+saCatalog());}
      else if(c&&k!==SA.envKey){SA.envKey=k;saPush("STAGE UPDATE: the worlds changed. "+saCatalog());}
      if(!c)SA.conv=null;}catch(_){}},1500);
  window.__hamza=window.__hamza||{};window.__hamza.stageNow=saNow;window.__hamza.stageCommand=function(p){return stageCommand(p);};window.__hamza.stageCatalog=saCatalog;

  /* ---------- the narrated tour ---------- */
  // UNMADE: seven stations (unmade.js zones) over its ten workflow steps. Lines use only facts from unmade.workflow.json.
  var SA_UNMADE=[
    {nums:[1],t:["Arrival","الوصول"],say:["Station one, Arrival. The client opens UNMADE and fills a short profile. It is saved as a draft.","المحطة الأولى، الوصول. العميل بيفتح UNMADE ويملا بروفايل قصير، وبيتحفظ كمسودة."]},
    {nums:[2,3],t:["Foundation","الأساس"],say:["Station two, Foundation. Seventeen inputs, one question at a time. Then every statement is sorted into fact, hypothesis or missing research, and that exact version needs approval.","المحطة التانية، الأساس. ١٧ مدخل، سؤال سؤال. وبعدين كل جملة بتتفرز: حقيقة، فرضية، أو بحث ناقص، والنسخة دي بالظبط لازم تتعتمد."]},
    {nums:[4],t:["Concept","الكونسبت"],say:["Station three, Concept. It is built only on the approved foundation, and its approval unlocks the storyboard, the cast and the edit plan.","المحطة التالتة، الكونسبت. مبني بس على الأساس المعتمد، وموافقته بتفتح الستوري بورد والكاست وخطة المونتاج."]},
    {nums:[5,6,7],t:["Production","الإنتاج"],say:["Station four, Production. The storyboard, the cast list and the shot and edit plan, each tied to the approved concept.","المحطة الرابعة، الإنتاج. الستوري بورد، قايمة الكاست، وخطة التصوير والمونتاج، كلها مربوطة بالكونسبت المعتمد."]},
    {nums:[8],t:["Client PPM","PPM العميل"],say:["Station five, the client PPM. Ten sections for the pre-production meeting, and anything missing is marked pending.","المحطة الخامسة، PPM العميل. عشر أقسام لاجتماع ما قبل التصوير، وأي حاجة ناقصة مكتوب عليها pending."]},
    {nums:[9],t:["Media review","مراجعة الميديا"],say:["Station six, Media review. Grandy inspects the real media and marks every item pass, fail, blocked or not tested.","المحطة السادسة، مراجعة الميديا. جراندي بيفحص الميديا الحقيقية ويحكم على كل عنصر: pass أو fail أو blocked أو not tested."]},
    {nums:[10],t:["Handoff","التسليم"],say:["Station seven, Handoff. After the final check the package is recorded as prepared, and it is never sent out on its own.","المحطة السابعة، التسليم. بعد المراجعة النهائية الباكدج بيتسجل جاهز، ومبيتبعتش لوحده أبداً."]}];
  function saStops(){var s=[],envs=hzEnvList(),un=envs.find(function(e){return (e.id||"").toLowerCase()==="unmade";});
    s.push({k:"overview",node:"stage",t:["The Hamza stage","ستيدج حمزة"],say:["This is the Hamza stage. Karsa sits in the core, the team is on the ring, and every world hangs on its own wire.","ده ستيدج حمزة. كرسة في النص، الفريق حواليه، وكل عالم متعلّق على السلك بتاعه."]});
    s.push({k:"fly",to:"core",node:"KR",t:["Karsa, the core","كرسة، الكور"],say:["Karsa takes every brief, picks the team, and nothing leaves without a human approval.","كرسة بياخد كل brief، بيختار الفريق، ومفيش حاجة بتخرج من غير موافقة بشرية."]});
    envs.forEach(function(e){if(e===un)return;var x=HZ_TOUR_LINES[(e.id||"").toLowerCase()];s.push({k:"fly",to:e.name,node:e.id||e.name,t:[e.name,e.name],say:x?[x[0],x[1]]:[e.name+": a world on the stage with "+((e.workflow||[]).length)+" stations, wired to the core.",e.name+": عالم على الستيدج فيه "+((e.workflow||[]).length)+" محطات، متوصل بالكور."]});});
    if(un){s.push({k:"enter",env:un,node:un.id,t:["UNMADE","UNMADE"],say:["This is UNMADE, our studio. One ad brief goes in, and seven stations turn it into a concept, a storyboard, a client PPM and a prepared handoff. El Generator runs it, and nothing that spends money moves before a human approves.","ده UNMADE، الاستوديو بتاعنا. brief إعلان واحد بيدخل، وسبع محطات بيحولوه لكونسبت، ستوري بورد، PPM للعميل، وتسليم جاهز. الجينيريتور هو اللي بيديره، ومفيش حاجة بتصرف فلوس قبل موافقة بشرية."]});
      SA_UNMADE.forEach(function(st,i){s.push({k:"station",env:un,nums:st.nums,node:un.id+"#"+st.nums.join("+"),n:i+1,of:SA_UNMADE.length,t:st.t,say:st.say});});}
    s.push({k:"overview",node:"stage",t:["Back to the stage","رجوع للستيدج"],say:["That is the stage. Ask me to open any world, any station or any agent.","ده الستيدج. اطلب مني أفتح أي عالم أو محطة أو أي حد في الفريق."]});return s;}
  var SAT={on:false,i:-1,stops:null,audio:null,timer:null,raf:0,run:0};
  function saCallout(st){var el=document.getElementById("hztc");if(!el){el=document.createElement("div");el.id="hztc";el.setAttribute("aria-live","polite");el.innerHTML='<div class="hztc-in"><span class="hztc-pill"></span><b class="hztc-t"></b><p class="hztc-s"></p><div class="hztc-ctl"><button type="button" class="bk"></button><button type="button" class="nx"></button><span class="sp"></span><button type="button" class="st"></button></div></div>';document.body.appendChild(el);
      el.querySelector(".bk").onclick=function(){saSkip(-1);};el.querySelector(".nx").onclick=function(){saSkip(1);};el.querySelector(".st").onclick=function(){hzAutoStop(saL("Tour stopped.","الجولة وقفت."));};}
    el.querySelector(".bk").textContent=saL("Back","ارجع");el.querySelector(".nx").textContent=saL("Next","التالي");el.querySelector(".st").textContent=saL("Stop","وقف");
    var ar=saL(0,1)===1;el.classList.toggle("ar",ar);el.dir=ar?"rtl":"ltr";
    el.querySelector(".hztc-pill").textContent=(st.n?saL("Station ","محطة ")+st.n+" / "+st.of+"  ·  ":"")+saL("Stop ","وقفة ")+(SAT.i+1)+" / "+(SAT.stops?SAT.stops.length:1);
    el.querySelector(".hztc-t").textContent=saL(st.t[0],st.t[1]);el.querySelector(".hztc-s").textContent=saL(st.say[0],st.say[1]);
    el.classList.remove("show");void el.offsetWidth;el.classList.add("show");}
  function saCalloutHide(){var el=document.getElementById("hztc");if(el)el.classList.remove("show");}
  // resolves once the camera has stopped moving for 300 ms (min 0.9 s, max 4 s)
  function saLanded(){return new Promise(function(ok){var t0=performance.now(),still=0,last=camera.position.clone(),prev=t0;
    (function tick(){var now=performance.now(),d=camera.position.distanceTo(last);last.copy(camera.position);still=d<.004?still+(now-prev):0;prev=now;
      if((now-t0>900&&still>300)||now-t0>4000){SAT.raf=0;ok();return;}SAT.raf=requestAnimationFrame(tick);})();});}
  function saOnCall(){return typeof HZ!=="undefined"&&HZ.state&&HZ.state!=="off";}
  function saSpeak(text){return new Promise(function(ok){var words=String(text).split(/\s+/).length,read=Math.max(2600,words*380);
    if(saOnCall()){saPush("TOUR LINE (on screen now, the camera is already there): \""+text+"\" Say it now in one breath, in the guest's language, then stop talking.");SAT.timer=setTimeout(ok,read+800);return;}
    fetch("/api/tts",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:"HZ",text:text})})
      .then(function(r){if(!r.ok)throw new Error("tts "+r.status);return r.blob();})
      .then(function(b){if(!SAT.on)return ok();var a=new Audio(URL.createObjectURL(b));SAT.audio=a;var done=function(){if(SAT.audio===a)SAT.audio=null;try{URL.revokeObjectURL(a.src);}catch(_){}ok();};
        a.onended=done;a.onerror=done;var p=a.play();if(p&&p.catch)p.catch(function(){SAT.timer=setTimeout(done,read);});})
      .catch(function(){SAT.timer=setTimeout(ok,read);});});}   // no voice (key, budget or autoplay): the caption stays up for reading time
  function saAct(s){try{Object.keys(HQ.st).forEach(function(k){hqClose(k);});}catch(_){}try{hzHandHide();}catch(_){}   // audit B12: no hands while the camera moves
    if(s.k==="overview"){if(typeof HZORB!=="undefined"&&HZORB){try{hzOrbLeave();}catch(_){}}hzRelease();closeCard();goFree();hzCamera("overview");hzHandHide();}
    else if(s.k==="fly"){if(typeof HZORB!=="undefined"&&HZORB){try{hzOrbLeave();}catch(_){}}hzFly(s.to);}
    else if(s.k==="enter"){if(!(typeof HZORB!=="undefined"&&HZORB&&HZORB.id===(s.env.id||s.env.name)))hzOrbEnter(s.env);}
    else if(s.k==="station"){if(!(typeof HZORB!=="undefined"&&HZORB&&HZORB.id===(s.env.id||s.env.name)))hzOrbEnter(s.env);setTimeout(function(){try{envPhaseOpen(s.env,{nums:s.nums,meta:{title:saL(s.t[0],s.t[1])}});}catch(_){}},HZORB&&HZORB.id===(s.env.id||s.env.name)?0:1600);}}
  function saStep(run){if(!SAT.on||run!==SAT.run)return;SAT.i++;var s=SAT.stops[SAT.i];
    if(!s){saTourEnd(saL("That was the whole stage.","ده كان الستيدج كله."));return;}
    saCalloutHide();try{saAct(s);}catch(e){saTourEnd(saL("The tour stopped: ","الجولة وقفت: ")+(e&&e.message||e));return;}
    var wait=s.k==="station"&&!(HZORB&&HZORB.id===(s.env.id||s.env.name))?1700:0;
    SAT.timer=setTimeout(function(){saLanded().then(function(){if(!SAT.on||run!==SAT.run)return;var line=saL(s.say[0],s.say[1]);saCallout(s);
      try{hzAddLine("hamza",saL(s.t[0],s.t[1])+" — "+line);}catch(_){}   // audit A7: the chat stays closed during the tour; the title card is the only text on screen
      return saSpeak(line);}).then(function(){if(!SAT.on||run!==SAT.run)return;SAT.timer=setTimeout(function(){saStep(run);},900);});},wait);}
  // Next / Back on the card: drop the current line and go to the neighbouring stop
  function saSkip(d){if(!SAT.on)return;clearTimeout(SAT.timer);if(SAT.raf)cancelAnimationFrame(SAT.raf);if(SAT.audio){try{SAT.audio.pause();}catch(_){}SAT.audio=null;}SAT.i=Math.max(-1,SAT.i+(d<0?-2:0));SAT.run++;saStep(SAT.run);}
  function saTourEnd(msg){var was=SAT.on;SAT.on=false;SAT.run++;clearTimeout(SAT.timer);if(SAT.raf)cancelAnimationFrame(SAT.raf);if(SAT.audio){try{SAT.audio.pause();}catch(_){}SAT.audio=null;}saCalloutHide();
    if(typeof HZAUTO!=="undefined")HZAUTO.on=false;try{hzTour("stop");}catch(_){}if(was&&msg)try{hzAddLine("hamza",msg);}catch(_){}}
  // replace the old timer-driven auto tour (7 s per stop whatever was said) with the landed -> speak -> hold sequence
  hzAutoTour=function(){saTourEnd();try{hzShow(false);}catch(_){}SAT.on=true;SAT.stops=saStops();SAT.i=-1;SAT.run++;if(typeof HZAUTO!=="undefined")HZAUTO.on=true;saStep(SAT.run);};
  hzAutoStop=function(why){if(!SAT.on&&!(typeof HZAUTO!=="undefined"&&HZAUTO.on))return;saTourEnd(why);};
  window.__hamza.tour={start:function(){hzAutoTour();},stop:function(){hzAutoStop();},state:function(){return {on:SAT.on,i:SAT.i,stop:SAT.stops&&SAT.stops[SAT.i]?SAT.stops[SAT.i].node:null,speaking:!!SAT.audio};}};
