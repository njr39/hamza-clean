  /* ================= JOURNEY (online door) =================
     Loader (The Pause, 59-bn-onboarding.js) -> by scope. There is no code screen (removed 27 Nov 2026):
       owner    straight to the stage, with the morning brief (a signed link with the key in it opens it, see jyKeyLink)
       partner  intro tour (10 s, every visit, Skip always there) -> What do you want to build? -> draft plan -> Try it with UNMADE Examples -> next step
     A partner session never opens the WebSocket and only ever calls /api/public/*. Everything it shows is labelled as example work. */
  var JY={on:false,scope:null,route:null,info:null,roster:[],want:"",plan:null,ex:null,step:null,tab:1,idx:0,timers:[],busy:false,conv:null,vstate:"off"};
  var JY_LABEL="Example work. Not a real client.";
  function jyEl(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
  function jyBtn(text,cls,fn){var b=jyEl("button",cls,text);b.type="button";b.onclick=fn;return b;}
  function jyClear(){JY.timers.forEach(function(t){clearTimeout(t);clearInterval(t);});JY.timers=[];}
  function jyLater(fn,ms){var t=setTimeout(fn,ms);JY.timers.push(t);return t;}
  function jyShow(id){["jyload","jypartner"].forEach(function(k){$(k).classList.toggle("on",k===id);});}
  function jyApi(path,body){return fetch(path,{method:body?"POST":"GET",cache:"no-store",credentials:"include",headers:body?{"Content-Type":"application/json"}:{},body:body?JSON.stringify(body):undefined});}

  function journey(w,keyInLink){
    JY.on=true;document.body.classList.add("jyon");$("jy").classList.add("show");
    // the stage's own shortcuts (V, W, F, H ...) must not fire behind the journey
    if(!JY.keys){JY.keys=true;window.addEventListener("keydown",function(e){if(!JY.on)return;
      if(JYF.on&&document.body.classList.contains("jyfilm")&&!(document.getElementById("wobp")&&document.getElementById("wobp").classList.contains("show"))){   /* Esc closes the tweaks panel first (Wasla) */   // the film has no buttons on screen: Esc skips, Space or P pauses
        if(e.key==="Escape"){e.preventDefault();jySkipFilm();}else if(e.key===" "||e.key==="Spacebar"||e.key==="p"||e.key==="P"){e.preventDefault();if(JYF.pp)JYF.pp.click();}}
      if(!(e.target&&e.target.closest&&e.target.closest("#wobp")))e.stopPropagation();},true);}   // typing in the tweaks panel (Wasla)
    jyShow("jyload");
    jyLoader(function(){
      if(w.scope==="partner"){JY.route=w.route;return jyPartner();}
      if(w.authed)return jyOwner();
      if(keyInLink)return jyKeyLink(keyInLink);
      jyClosed();
    });
  }

  /* ---------- 1. loader: "The Pause" (59-bn-onboarding.js draws it). Its length is real: settings, fonts and the animation library must be ready, and never under the shortest time ---------- */
  function jyLoader(done){
    // 28 Nov 2026 (39): no loader. The stage opens at once; the settings still load in the background.
    try{var pr=bnoPrepare(function(){});if(pr&&pr.then)pr.then(function(){try{bnoApplyFilm();}catch(e){}});}catch(e){}
    document.body.classList.remove("jyloading");done();return;
    var t0=performance.now(),MIN=4000,MAX=12000,frac=0,ready=false,fin=false,gl=null,pc=$("jypc"),bar=$("jybar"),played=false,iv=0,lp=$("jylp"),sk=$("jyskipl"),snd=$("jysnd");
    document.body.classList.add("jyloading");$("jyload").classList.remove("jyfade");
    function sound(){
      if(played||!soundOn||fin)return;try{audioInit();}catch(e){}if(!AC)return;
      if(AC.state==="suspended"){try{AC.resume();}catch(e){}}
      if(AC.state!=="running")return;                     // browsers keep sound off until the first tap or key
      played=true;snd.classList.remove("on");
      var left=Math.max(.6,(MIN-(performance.now()-t0))/1000),t=AC.currentTime,o=AC.createOscillator(),o2=AC.createOscillator(),g=AC.createGain();
      o.type="sine";o2.type="triangle";o.frequency.setValueAtTime(110,t);o.frequency.exponentialRampToValueAtTime(220,t+left);o2.frequency.setValueAtTime(165,t);o2.frequency.exponentialRampToValueAtTime(330,t+left);
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.07,t+Math.min(1.2,left*.4));g.gain.exponentialRampToValueAtTime(.0001,t+left+.5);
      o.connect(g);o2.connect(g);g.connect(master);o.start(t);o2.start(t);o.stop(t+left+.6);o2.stop(t+left+.6);
      for(var i=1;i<left;i++)tone(440*Math.pow(2,[0,3,7,10,12][i%5]/12),t+i-.5,.5,"sine",.045);
      tone(880,t+left-.15,.9,"sine",.09);tone(1320,t+left-.05,1.1,"sine",.06);
    }
    function wake(){sound();}
    var evs=["pointerdown","keydown","touchstart"];evs.forEach(function(ev){window.addEventListener(ev,wake,true);});
    function finish(){
      if(fin)return;fin=true;clearInterval(iv);evs.forEach(function(ev){window.removeEventListener(ev,wake,true);});snd.classList.remove("on");
      pc.textContent="100";bar.style.transform="scaleX(1)";if(gl)gl.setP(1);
      $("jyload").classList.add("jyfade");   // the haze lifts over the stage instead of cutting
      setTimeout(function(){if(gl)gl.stop();gl=null;document.body.classList.remove("jyloading");$("jyload").classList.remove("jyfade");done();},JY_RM?0:520);
    }
    sk.onclick=finish;
    sound();if(!played&&soundOn)snd.classList.add("on");
    bar.style.transition="none";bar.style.transform="scaleX(0)";
    bnoPrepare(function(f){frac=f;}).then(function(){
      ready=true;bnoApplyFilm();
      lp.textContent=String(bnoS("loader.label","Preparing the stage"));snd.textContent=String(bnoS("loader.sound","Tap anywhere for sound"));sk.textContent=String(bnoS("loader.skip","Skip"));
      MIN=Math.max(0,+bnoS("loader.seconds",4))*1000;MAX=Math.max(MIN,+bnoS("loader.maxSeconds",12))*1000;
      if(!fin){gl=bnoLoaderStart($("jygl"));if(gl)$("jyload").classList.add("glon");}
    });
    iv=setInterval(function(){
      var el=performance.now()-t0,p=Math.min(el/MIN,.1+.9*frac,1);if(frac>=1&&ready)p=Math.min(1,el/MIN);
      pc.textContent=String(Math.round(p*100)).padStart(3,"0");bar.style.transform="scaleX("+p+")";if(gl)gl.setP(p);
      if((ready&&p>=1)||el>=MAX)finish();},50);
  }

  /* ---------- 2. no code screen ----------
     27 Nov 2026 (Tarek): the owner-code screen is gone. There is no field, no prompt and no button that asks for a code.
     An owner link that carries the key (#key=...) is exchanged silently, and if the brain refuses it the visitor lands on the closed-door page. */
  function jyKeyLink(k){
    jyApi("/auth?code="+encodeURIComponent(k)).then(function(r){
      if(r.status!==200)return jyClosed();
      return r.json().then(function(j){if(j&&j.token){TOKEN=j.token;try{sessionStorage.setItem("cerebro.t",TOKEN);try{localStorage.setItem("cerebro.t",TOKEN);}catch(_){}}catch(e){}}jyOwner();});
    }).catch(function(){jyClosed();});
  }
  function jyClosed(){
    jyClear();jyFilmStop();document.body.classList.remove("partner");JY.scope=null;jyShow("jypartner");$("jylabel").textContent="";$("jyskip").hidden=true;$("jyvoice").hidden=true;
    [].forEach.call($("jysteps").children,function(li){li.classList.remove("on");});
    var b=$("jybody");b.textContent="";b.classList.remove("film");b.append(jyEl("h2","jyt",String(bnoS("closed.title","This door is closed"))),jyEl("p","jysub",String(bnoS("closed.body","Ask Tarek for a new link to HAMZA."))),
      jyBtn(String(bnoS("closed.button","Try again")),"jyprimary",function(){location.reload();}));
  }

  /* ---------- 3a. owner: straight to the stage, with the briefing ---------- */
  function jyOwner(){
    JY.on=false;JY.scope="owner";jyClear();document.body.classList.remove("jyon","partner");$("jy").classList.remove("show");
    connect();setTimeout(function(){try{hqOpen("brief");}catch(e){}},1400);
  }

  /* ---------- 3b. partner ---------- */
  function jyPartnerDirect(){
    // bypass onboarding: load stage directly for partner users
    JY.on=false;jyClear();jyFilmStop();document.body.classList.remove("jyon","partner");$("jy").classList.remove("show");
    Object.keys(nodes).forEach(function(k){var n=nodes[k];if(!n.group)return;if(!n.jyHome)n.jyHome=n.group.position.clone();n.jyGoal=n.jyHome.clone();if(n.wire)n.wire.visible=true;});
  }

  /* 28 Nov 2026 (39): cerebro-26 is his owner stage (a visitor version comes later). Inside the Wix frame his signed link cannot reach the page,
     so the open door carries a small "Owner sign in": the Hamza key once per device, then the full live stage. */
  function jyOwnerSignIn(){if(document.getElementById("ownsi"))return;
    var b=document.createElement("button");b.id="ownsi";b.type="button";b.textContent=L("Owner sign in","دخول المالك");
    b.style.cssText="position:fixed;z-index:9999;right:max(14px,env(safe-area-inset-right,0px));bottom:max(14px,env(safe-area-inset-bottom,0px));min-height:40px;padding:8px 14px;border-radius:999px;border:1px solid rgba(180,221,255,.22);background:rgba(20,38,50,.88);color:#eef4f7;font:500 13px Inter,Cairo,system-ui,sans-serif;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);cursor:pointer";
    var f=document.createElement("form");f.id="ownsif";f.setAttribute("aria-label","Owner sign in");
    f.style.cssText="position:fixed;z-index:10000;left:50%;top:50%;transform:translate(-50%,-50%);width:min(360px,calc(100vw - 32px));padding:18px;border-radius:18px;border:1px solid rgba(180,221,255,.22);background:rgba(20,38,50,.94);color:#eef4f7;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);display:none;gap:10px;font:14px Inter,Cairo,system-ui,sans-serif";
    f.innerHTML='<b style="font-size:16px">'+L("Owner sign in","دخول المالك")+'</b><span style="color:#9fb3c2;font-size:13px">'+L("Your Hamza key. Asked once on this device.","مفتاح همزة. مرة واحدة على الجهاز ده.")+'</span>'+
      '<input id="ownsik" type="password" autocomplete="current-password" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" style="min-height:44px;padding:8px 12px;border-radius:12px;border:1px solid rgba(180,221,255,.22);background:rgba(255,255,255,.05);color:#eef4f7;font:14px JBM,ui-monospace,monospace">'+
      '<span id="ownsie" style="color:#ff7d86;font-size:13px;min-height:1em"></span><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" id="ownsic" style="min-height:40px;padding:8px 14px;border-radius:999px;border:1px solid rgba(180,221,255,.22);background:transparent;color:#eef4f7;cursor:pointer">'+L("Cancel","إلغاء")+'</button><button type="submit" style="min-height:40px;padding:8px 14px;border-radius:999px;border:0;background:#3a6fb0;color:#fff;cursor:pointer">'+L("Sign in","دخول")+'</button></div>';
    document.body.append(b,f);
    b.onclick=function(){f.style.display="grid";setTimeout(function(){document.getElementById("ownsik").focus();},30);};
    document.getElementById("ownsic").onclick=function(){f.style.display="none";};
    f.addEventListener("keydown",function(e){e.stopPropagation();},true);
    f.onsubmit=function(e){e.preventDefault();var k=document.getElementById("ownsik").value.trim(),er=document.getElementById("ownsie");if(!k)return;er.textContent="";
      fetch("/auth?code="+encodeURIComponent(k),{cache:"no-store",credentials:"include"}).then(function(r){
        if(r.status===200)return r.json().then(function(j){if(j&&j.token){TOKEN=j.token;try{sessionStorage.setItem("cerebro.t",TOKEN);}catch(_){}try{localStorage.setItem("cerebro.t",TOKEN);}catch(_){}}location.reload();});
        return r.text().then(function(t){er.textContent=r.status===429?(t||L("Too many tries. Wait a minute.","محاولات كتير. استنى دقيقة.")):L("That key did not work.","المفتاح ده ما اشتغلش.");});
      }).catch(function(){er.textContent=L("The Mac did not answer.","الماك ما ردّش.");});};
  }
  function jyPartner(){
    try{jyOwnerSignIn();}catch(_){}
    try{if(!(window.__envList&&window.__envList.length))jyApi("/api/public/world").then(function(r){return r.ok?r.json():null;}).then(function(j){if(j&&j.world&&!(window.__envList&&window.__envList.length))try{applyWorld(j.world);}catch(e){console.warn("world",e);}}).catch(function(){});}catch(_){}   // 28 Nov 2026 (39): visitors see every environment
    JY.scope="partner";document.body.classList.add("partner");jyShow("jypartner");$("jylabel").textContent=JY_LABEL;
    $("jyskip").onclick=jySkipFilm;$("jyvoice").onclick=jyVoiceToggle;
    Promise.all([jyApi("/api/public/route").then(function(r){if(!r.ok)throw new Error("closed");return r.json();}),
                 jyApi("/api/public/roster").then(function(r){return r.ok?r.json():{agents:[]};}).catch(function(){return {agents:[]};})])
    .then(function(a){JY.info=a[0];JY.roster=a[1].agents||[];$("jyroute").textContent=JY.info.open?"HAMZA":String(JY.info.name||JY.route||"").toUpperCase();
      // the open door: no code for visitors, and no owner button. The owner comes in through the signed link.
      // voice only when a separate guide agent is set on the Mac. Never the owner's agent: without a guide, text only and no button.
      $("jyvoice").hidden=!(JY.info.voice&&window.ElevenLabsClient);
      // the team on the stage behind the story: names and roles only, drawn from the public roster (a partner never opens the owner's connection)
      try{var team=JY.roster.filter(function(a){return /^[A-Z]{2}$/.test(a.code||"");});if(GL_OK&&team.length&&!Object.keys(nodes).length)build(team.map(function(a){return {code:a.code,name:a.name,role:a.role};}));}catch(e){}
      // 28 Nov 2026 (39): visitors see every media panel, filled from the public portfolio list
      jyApi("/api/public/channels").then(function(r){return r.ok?r.json():null;}).then(function(j){if(j&&j.channels)try{mpOverview(j.channels);}catch(e){}}).catch(function(){});
      jyTour(0);})   // 28 Nov 2026 (39): the story of Hamza plays on the spheres with the auto tour, then lands on the stage
    .catch(function(){jyClosed();});
  }
  function jyExpired(){jyClosed();}
  function jyStage(step,title){JY.step=step;jyClear();if(step!=="tour")jyFilmStop();var b=$("jybody");b.textContent="";b.scrollTop=0;b.classList.remove("film");$("jypartner").setAttribute("data-step",step);$("jyskip").hidden=step!=="tour";
    [].forEach.call($("jysteps").children,function(li){li.classList.toggle("on",li.getAttribute("data-s")===step);});
    if(title){var h=jyEl("h2","jyt",title);b.append(h);}return b;}

  /* ---------- the guided intro (v1.28): HAMZA explains itself in seven chapters over the real stage ----------
     Timings are written for the narrated cut (120 s). Until the narration is recorded it runs captions-only at JY_PACE of that.
     Skippable, pausable, replayable; every chapter can be entered directly, so leaving and coming back resumes at the right place. */
  var JY_PACE=.6;
  var JY_FILM=[
    {id:"origin",name:"The origin",d:12,lines:[[0,"I was born from production."],[3.2,"Where an idea is only the beginning."],[6.4,"Turning it into something real takes people, information, decisions, and a great deal of coordination."]]},
    {id:"problem",name:"The problem",d:16,lines:[[0,"The difficult part isn't always creating something."],[3.5,"It's keeping everything connected."],[6.5,"The brief. The people. The files. The responsibilities."],[11,"And knowing what should happen next."]]},
    {id:"pause",name:"The pause",d:14,lines:[[0,"That's why I begin with a pause."],[3.5,"Before I act, I need to understand."],[7,"What are we building? Why? What do we already know? And who needs to decide?"]]},
    {id:"intent",name:"The intent",d:18,lines:[[0,"It starts with one sentence."],[9,"I read the outcome, and ask only what I still need to know."]]},
    {id:"plan",name:"The plan",d:20,lines:[[0,"Once I understand the goal, I can help shape the work around it."],[4,"What needs researching."],[7,"Who needs to be involved."],[10,"What we can produce."],[13,"What needs approval."],[16,"And how everything connects."]]},
    {id:"outputs",name:"The outputs",d:23,lines:[[0,"For a film, that journey could lead from concepts to a production plan, then approved shots, and finally the edit."],[13,"But different kinds of work need different kinds of systems."]]},
    {id:"invite",name:"The invitation",d:17,lines:[[0,"The important part is that you remain in control."],[4,"You can question the plan, change the direction, review the evidence, and decide what moves forward."],[11,"Now, tell me."],[13.5,"What do you want to build?"]]}];
  // who contributes what, shown when the story reaches their work (names come from the roster; these lines only say what each one adds)
  var JY_WHO={BL:[4,"Research and strategy","Finds the evidence, with sources, before any idea."],KR:[7,"Orchestrator","Reads the brief and brings in only the people it needs."],FK:[10,"Creative direction","Shapes the concepts worth choosing between."],EG:[11.5,"Production","Runs the work from first frame to final cut."],GD:[13,"Quality check","Checks every delivery before it reaches you."]};
  var JYF={on:false,ch:0,t:0,paused:false,raf:0,last:0,line:-1,fired:{},resume:0,pad:null,el:{}};
  var JY_RM=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  function jySnd(){return soundOn&&AC&&AC.state==="running";}
  function jyPad(freqs,vol){   // one slow three-voice pad for the whole film; chapters retune it, the pause silences it
    JYF.padWant=[freqs,vol];if(!jySnd()){return;}var t=AC.currentTime;
    if(!JYF.pad){var g=AC.createGain();g.gain.value=.0001;g.connect(master);JYF.pad={g:g,o:[0,1,2].map(function(i){var o=AC.createOscillator();o.type=i?"sine":"triangle";o.frequency.value=freqs[i]||110;o.connect(g);o.start();return o;})};}
    JYF.pad.o.forEach(function(o,i){if(freqs[i])o.frequency.setTargetAtTime(freqs[i],t,.9);});JYF.pad.g.gain.setTargetAtTime(Math.max(.0001,vol),t,vol>.001?1.1:.35);}
  function jyPadStop(){if(!JYF.pad)return;var p=JYF.pad;JYF.pad=null;try{p.g.gain.setTargetAtTime(.0001,AC.currentTime,.25);setTimeout(function(){p.o.forEach(function(o){try{o.stop();}catch(e){}});try{p.g.disconnect();}catch(e){}},1200);}catch(e){}}
  function jyTick(f,v){if(jySnd())try{tone(f,AC.currentTime,.32,"sine",v||.04);}catch(e){}}
  function jySign(){if(!jySnd())return;var t=AC.currentTime;try{tone(196,t,1.1,"triangle",.05);tone(293.7,t+.28,1.1,"sine",.045);tone(392,t+.6,1.6,"sine",.05);}catch(e){}}
  // the stage behind the story
  function jyHome(){if(!GL_OK)return;Object.keys(nodes).forEach(function(k){var n=nodes[k];if(!n.group)return;if(!n.jyHome)n.jyHome=n.group.position.clone();n.jyGoal=n.jyHome.clone();if(n.wire)n.wire.visible=true;});
    try{Object.keys(nodes).forEach(function(k){setState(k,"idle");});}catch(e){}}
  function jyScatter(){if(!GL_OK||JY_RM)return;Object.keys(nodes).forEach(function(k,i){var n=nodes[k];if(!n.group)return;if(!n.jyHome)n.jyHome=n.group.position.clone();
      var r=function(s){return (Math.sin(i*12.9898+s*78.233)*43758.5453%1+1)%1;};
      n.jyGoal=n.jyHome.clone().multiplyScalar(1.25+r(1)*.75).add(new THREE.Vector3((r(2)-.5)*3.2,(r(3)-.5)*3.2,(r(4)-.5)*3.2));if(n.wire)n.wire.visible=false;});}
  var JYCAMOK=false;   // true while a chapter starts and the GSAP rig (59-bn-onboarding.js) already owns its camera move
  function jyCam(code,dist,lift){if(!GL_OK||JY_RM||(JYCAMOK&&!code))return;bnoRigStop();try{hzCamFrame(code?worldOf(code):new THREE.Vector3(0,0,0),dist,lift);}catch(e){}}
  function jyAux(node){var a=JYF.el.aux;if(!a)return;a.textContent="";if(node)a.append(node);}
  function jyChapter(i){   // every chapter starts from a known stage, so it can be entered from anywhere
    var c=JY_FILM[i];JYF.ch=i;JYF.t=0;JYF.line=-1;JYF.fired={};JYF.resume=i;jyHome();jyAux(null);document.body.classList.toggle("jystill",c.id==="pause");JYCAMOK=bnoRig(c);
    JYF.el.name.textContent=c.name;JYF.el.num.textContent=String(i+1).padStart(2,"0")+" / "+String(JY_FILM.length).padStart(2,"0");
    [].forEach.call(JYF.el.dots.children,function(b,k){b.classList.toggle("on",k===i);b.classList.toggle("was",k<i);b.setAttribute("aria-current",k===i?"step":"false");});
    if(c.id==="origin"){jyCam(null,34,7);jyPad([110,164.8,220],.03);jySign();}
    if(c.id==="problem"){jyCam(null,26,3);jyScatter();jyPad([110,116.5,174.6],.035);}
    if(c.id==="pause"){jyCam(null,21,2);jyPad([110,164.8,220],0);var g=jyEl("div","jyglyph","ء");g.setAttribute("aria-hidden","true");jyAux(g);}
    if(c.id==="intent"){jyCam(null,19,3);jyPad([130.8,196,261.6],.028);
      var w=jyEl("div","jydemo"),s=jyEl("p","jysay"),q=jyEl("div","jyread");w.append(jyEl("small",null,"An example brief"),s,q);jyAux(w);JYF.el.say=s;JYF.el.read=q;}
    if(c.id==="plan"){jyCam(null,18,3);jyPad([130.8,196,246.9],.03);var who=jyEl("div","jywho");jyAux(who);JYF.el.who=who;}
    if(c.id==="outputs"){jyCam(null,22,4);jyPad([146.8,220,293.7],.03);var o=jyEl("div","jyouts");jyAux(o);JYF.el.outs=o;}
    if(c.id==="invite"){jyCam(null,24,5);jyPad([130.8,164.8,196],.035);}
    if(c.id==="hierarchy"){jyCam(null,25,16);jyPad([110,146.8,220],.03);bnoChapterAux(c);}
    if(c.id==="workflow"){jyCam(null,20,4);jyPad([130.8,196,261.6],.03);bnoChapterAux(c);}
    JYCAMOK=false;
  }
  function jyOnce(key,at,fn){if(JYF.t>=at&&!JYF.fired[key]){JYF.fired[key]=1;fn();}}
  function jyBeat(c){   // what happens inside a chapter as its time passes
    bnoBeatCards(c);
    if(c.id==="pause")jyOnce("g",1.2,function(){var g=JYF.el.aux.firstChild;if(g)g.classList.add("in");jyTick(784,.035);});
    if(c.id==="intent"){var txt="I want to produce a launch film.",n=Math.max(0,Math.min(txt.length,Math.floor((JYF.t-1.5)/3.5*txt.length)));if(JYF.el.say&&JYF.el.say.textContent.length!==n)JYF.el.say.textContent=txt.slice(0,n);
      [["o",6,"Outcome","A launch film people remember."],["m",8,"Still missing","The length, and where it will run."],["q",10.5,"HAMZA asks","Where will people see it first?"]].forEach(function(r){jyOnce(r[0],r[1],function(){var d=jyEl("div","jyrd");d.append(jyEl("b",null,r[2]),jyEl("span",null,r[3]));JYF.el.read.append(d);jyTick(r[0]==="q"?660:520);});});}
    if(c.id==="plan"){Object.keys(JY_WHO).forEach(function(code){var w=JY_WHO[code];jyOnce(code,w[0],function(){var n=nodes[code];if(!n)return;try{setState(code,"working");}catch(e){}
        if(n.group)jyCam(code,9,1.4);var d=jyEl("div","jywc");d.append(jyEl("b",null,n.agent.name),jyEl("small",null,w[1]),jyEl("span",null,w[2]));JYF.el.who.append(d);while(JYF.el.who.children.length>(innerWidth<=640?1:3))JYF.el.who.firstChild.remove();jyTick(440+Object.keys(JYF.fired).length*55);});});
      jyOnce("you",14.6,function(){var d=jyEl("div","jywc you");d.append(jyEl("b",null,"You"),jyEl("small",null,"Approval"),jyEl("span",null,"Nothing moves forward until you say yes."));JYF.el.who.append(d);while(JYF.el.who.children.length>(innerWidth<=640?1:3))JYF.el.who.firstChild.remove();jyTick(880,.05);});
      jyOnce("all",16,function(){jyCam(null,18,3);Object.keys(JY_WHO).forEach(function(k){try{setState(k,"done");}catch(e){}});});}
    if(c.id==="outputs"){[["c",1,"Concepts","Three ideas to choose from","frames"],["p",4,"PPM","The pre-production book","doc"],["s",7,"Shots","Every shot, on its own","strip"],["f",10,"Film","The final edit","play"]].forEach(function(r){jyOnce(r[0],r[1],function(){
        var d=jyEl("div","jyout "+r[4]);d.append(jyEl("i"),jyEl("b",null,r[2]),jyEl("span",null,r[3]),jyEl("em",null,"Example"));JYF.el.outs.append(d);jyTick(520+JYF.el.outs.children.length*60);});});
      jyOnce("more",14,function(){var m=jyEl("div","jymore");["An event","A newsroom","A music release"].forEach(function(x){var s=jyEl("span",null,x);s.append(jyEl("em",null,"Proposed"));m.append(s);});JYF.el.outs.after(m);});}
    if(c.id==="invite")jyOnce("s",11,function(){jySign();});
  }
  /* 26 Nov 2026 reading time: the film is written in narrated seconds and runs at JY_PACE of that. With no narration the captions are all there is, so every verse
     must stay up for its reading time (hzReadSecs, 00-core.js) plus 0.6 s for its fade-in before the next verse (or the next chapter's camera move) starts.
     Each verse's own stretch of the film is slowed by just what it needs (1 = no change); the visuals are timed in the same film seconds, so they stay in step with the words. */
  function jyStretch(c){if(c.ks)return c.ks;return c.ks=c.lines.map(function(l,i){var end=i+1<c.lines.length?c.lines[i+1][0]:c.d,real=(end-l[0])*JY_PACE,need=hzReadSecs(l[1])+.6;return need>real?need/real:1;});}
  function jySegK(c,t){var ks=jyStretch(c),i=0;c.lines.forEach(function(l,k){if(t>=l[0])i=k;});return ks[i];}
  function jyRealLength(){var t=0;JY_FILM.forEach(function(c){var ks=jyStretch(c);c.lines.forEach(function(l,i){var end=i+1<c.lines.length?c.lines[i+1][0]:c.d;t+=(end-l[0])*JY_PACE*ks[i];});});return t;}
  function jyFrame(now){
    if(!JYF.on)return;JYF.raf=requestAnimationFrame(jyFrame);var dt=Math.min(.5,(now-JYF.last)/1000);JYF.last=now;
    if(GL_OK&&!JY_RM)Object.keys(nodes).forEach(function(k){var n=nodes[k];if(n.group&&n.jyGoal)n.group.position.lerp(n.jyGoal,Math.min(1,dt*1.6));});
    if(JYF.paused)return;var c=JY_FILM[JYF.ch];JYF.t+=dt/(JY_PACE*jySegK(c,JYF.t));
    var li=-1;c.lines.forEach(function(l,k){if(JYF.t>=l[0])li=k;});
    if(li!==JYF.line){JYF.line=li;var cap=JYF.el.cap;cap.classList.remove("in");void cap.offsetWidth;cap.textContent=li<0?"":c.lines[li][1];cap.classList.add("in");}
    jyBeat(c);JYF.el.fill.style.transform="scaleX("+Math.min(1,JYF.t/c.d)+")";
    if(JYF.t>=c.d){if(JYF.ch<JY_FILM.length-1)jyChapter(JYF.ch+1);else{JYF.resume=0;jyPartnerDirect();}}   // 28 Nov 2026 (39): the story ends on the stage, no "What do you want to build?"
  }
  /* ---------- 26 Nov 2026: the film's own controls (its buttons are hidden, see zz-journey.css) ----------
     Esc = skip, Space or P = pause or play. On a touch screen: a single tap only wakes the sound (as before), hold a finger on the stage to pause
     (let go to play), double-tap to skip. A mouse works the same way. The first tap, press or key also unlocks the sound and starts the music. */
  function jySkipFilm(){jyPartnerDirect();}   // 28 Nov 2026 (39): skip lands on the stage itself, no plan, no draft, no owner button
  function jyPadAgain(){if(JYF.on&&jySnd()&&!JYF.pad&&JYF.padWant&&!JYF.paused)jyPad(JYF.padWant[0],JYF.padWant[1]);}
  function jyWake(){if(!JYF.on)return;try{audioInit();}catch(e){}
    try{if(AC&&AC.state!=="running"){var r=AC.resume();if(r&&r.then)r.then(jyPadAgain,function(){});setTimeout(jyPadAgain,200);}else jyPadAgain();}catch(e){}
    try{if(window.CerebroSpaceAudio)window.CerebroSpaceAudio.unlock();}catch(e){}}
  function jyInputOnce(){if(JY.inp)return;JY.inp=true;
    ["pointerdown","pointerup","touchend","click","keydown"].forEach(function(ev){window.addEventListener(ev,jyWake,true);});   // iOS unlocks audio on touchend, pointerup or click
    var ov=$("jy"),hold=0,held=false,paused=false,sx=0,sy=0,lastT=0,lx=0,ly=0,live=function(){return JYF.on&&document.body.classList.contains("jyfilm");};
    ov.addEventListener("pointerdown",function(e){if(!live())return;held=false;sx=e.clientX;sy=e.clientY;clearTimeout(hold);
      hold=setTimeout(function(){hold=0;if(!live()||JYF.paused)return;held=true;paused=true;if(JYF.pp)JYF.pp.click();},550);});
    ov.addEventListener("pointermove",function(e){if(hold&&Math.hypot(e.clientX-sx,e.clientY-sy)>24){clearTimeout(hold);hold=0;}});
    ov.addEventListener("pointerup",function(e){clearTimeout(hold);hold=0;if(!live())return;
      if(held){held=false;if(paused&&JYF.paused&&JYF.pp)JYF.pp.click();paused=false;return;}
      var now=performance.now();if(now-lastT<380&&Math.hypot(e.clientX-lx,e.clientY-ly)<40){lastT=0;jySkipFilm();}else{lastT=now;lx=e.clientX;ly=e.clientY;}});
    ov.addEventListener("pointercancel",function(){clearTimeout(hold);hold=0;if(held&&paused&&JYF.paused&&JYF.pp)JYF.pp.click();held=false;paused=false;});
    ov.addEventListener("contextmenu",function(e){if(live())e.preventDefault();});}
  function jyFilmStop(){bnoRigStop();if(!JYF.on)return;JYF.on=false;cancelAnimationFrame(JYF.raf);jyPadStop();document.body.classList.remove("jyfilm","jystill");jyHome();
    if(GL_OK){Object.keys(nodes).forEach(function(k){var n=nodes[k];if(n.group&&n.jyHome)n.group.position.copy(n.jyHome);});try{hzRelease();hzCamera("overview");}catch(e){}}}
  function jyTour(from){
    var b=jyStage("tour");document.body.classList.add("jyfilm");b.classList.add("film");
    var aux=jyEl("div","jyaux"),cap=jyEl("p","jycapline"),hud=jyEl("div","jyhud"),name=jyEl("b"),num=jyEl("span"),dots=jyEl("div","jydots"),bar=jyEl("div","jytbar"),fill=jyEl("i"),pp=jyBtn("Pause","jyghost sm",function(){
      JYF.paused=!JYF.paused;pp.textContent=JYF.paused?"Play":"Pause";pp.setAttribute("aria-pressed",JYF.paused?"true":"false");if(JYF.pad)try{JYF.pad.g.gain.setTargetAtTime(JYF.paused?.0001:.03,AC.currentTime,.3);}catch(e){}});
    cap.setAttribute("aria-live","polite");dots.setAttribute("role","group");dots.setAttribute("aria-label","Chapters");
    JY_FILM.forEach(function(c,i){var d=jyBtn("","",function(){jyChapter(i);});d.setAttribute("aria-label",(i+1)+". "+c.name);d.title=c.name;dots.append(d);});
    bar.append(fill);var meta=jyEl("div","jymeta");meta.append(name,num);hud.append(meta,dots,pp,bar);b.append(aux,cap,hud);
    if(!jySnd()&&soundOn)b.append(jyEl("small","jysndnote","Tap anywhere for sound. The narration is not recorded yet, so the story runs as captions."));
    JYF.pp=pp;jyInputOnce();JYF.el={aux:aux,cap:cap,name:name,num:num,dots:dots,fill:fill};JYF.on=true;JYF.paused=false;JYF.last=performance.now();
    jyChapter(Math.max(0,Math.min(JY_FILM.length-1,from||0)));JYF.raf=requestAnimationFrame(jyFrame);
  }

  // "What do you want to build?"
  function jyAsk(){
    var b=jyStage("ask","What do you want to build?");
    b.append(jyEl("p","jysub","Say it in a sentence. HAMZA answers with a draft plan from its project models. Nothing runs and nothing is saved."));
    var f=jyEl("form","jyask"),ta=jyEl("textarea");ta.id="jywant";ta.rows=3;ta.maxLength=600;ta.placeholder="For example: a launch campaign for a new product";ta.value=JY.want||"";ta.setAttribute("aria-label","What do you want to build?");
    var go=jyEl("button","jyprimary","Draft a plan");go.type="submit";var err=jyEl("div","jyerr2");err.setAttribute("role","alert");
    f.append(ta,go,err);b.append(f);var again=jyEl("div","jyacts");again.id="jyagain";b.append(again);jyAskIntro();
    ta.addEventListener("keydown",function(e){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();f.requestSubmit?f.requestSubmit():go.click();}});
    f.onsubmit=function(e){e.preventDefault();var v=ta.value.trim();if(!v){err.textContent="Write a sentence first.";return;}JY.want=v;go.disabled=true;jyPlanFetch({want:v},function(m){go.disabled=false;err.textContent=m;});};
    setTimeout(function(){try{if(innerWidth>640)ta.focus();}catch(e){}},80);
  }
  function jyAskIntro(){var a=$("jyagain");if(!a)return;a.textContent="";var r=JYF.resume||0;
    if(r>0&&r<JY_FILM.length)a.append(jyBtn("Continue the intro: "+JY_FILM[r].name,"jyghost sm",function(){jyTour(r);}));
    a.append(jyBtn(r>0?"Watch it from the start":"Watch the intro again","jyghost sm",function(){jyTour(0);}));}
  function jyPlanFetch(body,onErr){
    jyApi("/api/public/plan",body).then(function(r){if(r.status===401||r.status===403){jyExpired();return null;}return r.json();}).then(function(j){if(!j)return;
      if(j.error){if(onErr)onErr(j.error);return;}JY.plan=j;jyPlan();}).catch(function(){if(onErr)onErr("Cannot reach HAMZA right now. Try again in a moment.");});
  }
  function jyModels(b,list,cur){var d=jyEl("details","jymodels"),s=jyEl("summary",null,"See the other project models");d.append(s);var w=jyEl("div","jychips");
    (list||[]).forEach(function(m){var c=jyBtn(m.name,"jychip"+(cur===m.id?" on":""),function(){jyPlanFetch({model:m.id,want:JY.want});});var n=jyEl("em",null,m.id);c.prepend(n);w.append(c);});d.append(w);b.append(d);return d;}
  function jyRow(b,label,text){if(!text)return;var r=jyEl("div","jyrow");r.append(jyEl("b",null,label),jyEl("p",null,text));b.append(r);}
  function jyPlan(){
    var p=JY.plan,b;
    if(p.status!=="draft"){b=jyStage("plan","No close match yet");b.append(jyEl("p","jysub",p.note||"Pick the nearest model to see how a draft looks."));jyModels(b,p.models).open=true;
      var back0=jyEl("div","jyacts");back0.append(jyBtn("Ask again","jyghost",jyAsk));b.append(back0);return;}
    b=jyStage("plan",p.model.title||p.model.name);
    var tag=jyEl("div","jytags");tag.append(jyEl("span","jydraft",p.label||"Draft plan. Proposed, not built, not tested."));b.append(tag);
    if(JY.want)jyRow(b,"You asked for",JY.want);
    jyRow(b,p.matched?"Closest project model":"Project model",p.model.id+"  "+p.model.name);
    jyRow(b,"How it was matched",p.matched?"By the words in your sentence, against HAMZA's 20 proposed project models. This preview does not use live AI reasoning.":"You picked this model yourself.");
    jyRow(b,"The outcome",p.asks);jyRow(b,"It starts with",p.starts_with);
    var st=jyEl("ol","jystages");(p.stages||[]).forEach(function(s){var li=jyEl("li");li.append(jyEl("em",null,String(s.n).padStart(2,"0")),jyEl("b",null,s.title));if(s.gate)li.append(jyEl("span",null,"Approval: "+s.gate));
      var rm=jyBtn("Remove","jyghost sm jyrm",function(){var off=li.classList.toggle("off");rm.textContent=off?"Put back":"Remove";rm.setAttribute("aria-pressed",off?"true":"false");tag.firstChild.textContent=p.label||"Draft plan. Proposed, not built, not tested.";tag.firstChild.classList.remove("ok");});li.append(rm);st.append(li);});b.append(st);
    b.append(jyEl("p","jynote","Remove a stage to see the plan without it. Your edits stay on this screen."));
    jyRow(b,"Who is responsible",p.people);jyRow(b,"Specialists HAMZA would propose",p.specialists);
    jyRow(b,"What it would produce",p.outputs);jyRow(b,"What stays with people",p.controls);jyRow(b,"A first test",p.first_proof);
    b.append(jyEl("p","jynote",p.note||""));
    jyModels(b,p.models,p.model.id);
    var acts=jyEl("div","jyacts");acts.append(jyBtn("See what you would receive","jyprimary",jyTry),jyBtn("Approve this draft","jyghost",function(){tag.firstChild.textContent="Approved by you, on this screen only. Nothing was saved or sent.";tag.firstChild.classList.add("ok");}),jyBtn("Ask again","jyghost",jyAsk));b.append(acts);
  }

  // Try it: the four UNMADE example deliveries
  function jyTry(){
    var pl=JY.plan&&JY.plan.status==="draft"?JY.plan:null,film=!pl||pl.model.id==="01";
    var b=jyStage("try",film?"Try it with UNMADE Examples":"What you would receive");
    if(!film){b.append(jyEl("p","jysub","For this kind of work ("+pl.model.name+"), HAMZA would propose these outputs. They are proposed, not built."));
      var grid=jyEl("div","jyogrid");String(pl.outputs||"").split(/;\s*/).map(function(x){return x.split(/\.\s/)[0].replace(/\.$/,"").trim();}).filter(Boolean).forEach(function(o){
        var k=/board|map|blueprint|graph|matrix/i.test(o)?"board":/schedule|calendar|run of show|roadmap|plan\b/i.test(o)?"sched":/checklist|register|queue|roster/i.test(o)?"list":/log|ledger|record|receipt|report|index|evidence/i.test(o)?"log":"doc";
        var c=jyEl("div","jyocard "+k);c.append(jyEl("i"),jyEl("b",null,o.charAt(0).toUpperCase()+o.slice(1)),jyEl("em",null,"Proposed"));grid.append(c);});b.append(grid);
      b.append(jyEl("h3","jyh3","A finished example: film production with UNMADE"));}
    b.append(jyEl("p","jysub","How one campaign moves through four deliveries. "+JY_LABEL));
    var tabs=jyEl("div","jytabs");tabs.setAttribute("role","tablist");var view=jyEl("div","jyview");b.append(tabs,view);
    var acts=jyEl("div","jyacts");acts.append(jyBtn("The next step","jyprimary",jyNext),jyBtn("Back to the plan","jyghost",function(){JY.plan?jyPlan():jyAsk();}));b.append(acts);
    var draw=function(){tabs.textContent="";(JY.ex.steps||[]).forEach(function(s){var t=jyBtn("",(JY.tab===s.n?"on":""),function(){JY.tab=s.n;JY.idx=0;draw();});t.setAttribute("role","tab");t.setAttribute("aria-selected",JY.tab===s.n?"true":"false");
        t.append(jyEl("em",null,String(s.n)),jyEl("span",null,s.name));tabs.append(t);});
      var s=(JY.ex.steps||[]).filter(function(x){return x.n===JY.tab;})[0]||{files:[]},files=s.files||[];view.textContent="";
      if(!files.length){var e=jyEl("div","jyempty");e.append(jyEl("b",null,"No example here yet"),jyEl("span",null,"This delivery has no example file to show right now."));view.append(e);return;}
      JY.idx=Math.max(0,Math.min(files.length-1,JY.idx));var f=files[JY.idx],fr=jyEl("div","jyframe"),m;
      if(f.kind==="video"){m=jyEl("video");m.src=f.url;m.muted=true;m.autoplay=true;m.playsInline=true;m.setAttribute("playsinline","");m.setAttribute("muted","");m.controls=true;m.onended=function(){if(JY.idx<files.length-1){JY.idx++;draw();}};}
      else if(f.kind==="image"){m=jyEl("img");m.src=f.url;m.alt=f.name;}
      else{m=jyEl("a","jypdf");m.href=f.url;m.target="_blank";m.rel="noopener";m.append(jyEl("b",null,"PDF"),jyEl("span",null,"Open "+f.name));}
      fr.append(m,jyEl("span","jystamp",JY_LABEL));view.append(fr);
      var cap=jyEl("div","jycap");cap.append(jyEl("b",null,f.name),jyEl("em",null,String(JY.idx+1).padStart(2,"0")+" / "+String(files.length).padStart(2,"0")));
      if(files.length>1){cap.append(jyBtn("Previous","jyghost sm",function(){JY.idx=(JY.idx+files.length-1)%files.length;draw();}),jyBtn("Next","jyghost sm",function(){JY.idx=(JY.idx+1)%files.length;draw();}));}
      view.append(cap);};
    view.append(jyEl("div","jyempty","Loading the examples"));
    jyApi("/api/public/examples").then(function(r){if(r.status===401||r.status===403){jyExpired();return null;}return r.json();}).then(function(j){if(!j||JY.step!=="try")return;JY.ex=j;
      if(!(j.steps||[]).some(function(s){return s.n===JY.tab;}))JY.tab=1;draw();}).catch(function(){view.textContent="";view.append(jyEl("div","jyempty","Cannot reach HAMZA right now. Try again in a moment."));});
  }

  // the next step
  function jyNext(){
    var b=jyStage("next","The next step");
    b.append(jyEl("p","jysub","What you saw was a draft and example work. The next step is a conversation with Tarek about your own project: what you want to build, who approves it, and what the first test would be."));
    jyRow(b,"What was kept","Nothing. Your sentence and the draft plan were not saved or sent to anyone.");
    if(!$("jyvoice").hidden)jyRow(b,"Talk it through","Use Talk to the guide at the top to ask questions by voice.");
    var acts=jyEl("div","jyacts");acts.append(jyBtn("Start again","jyprimary",function(){JY.want="";JY.plan=null;jyAsk();}),jyBtn("See the examples again","jyghost",jyTry),
      jyBtn(String(bnoS("leave.button","Close this session")),"jyghost",function(){jyVoiceStop();jyApi("/api/access/leave",{}).catch(function(){}).then(function(){location.reload();});}));b.append(acts);
  }

  /* ---------- partner voice: the guide agent only ---------- */
  function jyVoiceSet(st){JY.vstate=st;var v=$("jyvoice");v.textContent=st==="off"?"Talk to the guide":st==="connecting"?"Connecting":"End the call";v.classList.toggle("live",st!=="off");v.setAttribute("aria-pressed",st==="off"?"false":"true");}
  function jyVoiceStop(){var c=JY.conv;JY.conv=null;jyVoiceSet("off");if(c)try{c.endSession();}catch(e){}}
  function jyVoiceToggle(){
    if(JY.conv||JY.vstate==="connecting")return jyVoiceStop();
    var id=JY.info&&JY.info.voice;if(!id||!window.ElevenLabsClient)return;    // no guide agent: there is nothing to call. The owner's agent is never used here.
    jyVoiceSet("connecting");
    var mic=navigator.mediaDevices&&navigator.mediaDevices.getUserMedia?navigator.mediaDevices.getUserMedia({audio:true}):Promise.reject(new Error("no microphone"));
    mic.then(function(s){s.getTracks().forEach(function(t){t.stop();});
      return ElevenLabsClient.Conversation.startSession({agentId:id,connectionType:"websocket",onDisconnect:function(){JY.conv=null;jyVoiceSet("off");},onError:function(){jyVoiceStop();}});})
    .then(function(c){JY.conv=c;if(JY.vstate==="connecting")jyVoiceSet("on");}).catch(function(){JY.conv=null;jyVoiceSet("off");$("jyvoice").textContent="Voice is not available";jyLater(function(){jyVoiceSet(JY.vstate);},2500);});
  }
  try{window.__hamza=window.__hamza||window.__cerebro||{};window.__hamza.journey=JY;}catch(e){}
