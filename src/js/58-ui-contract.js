  /* 58 UI contract v1 (25 Nov 2026, 39; GLOBAL_UI_AND_SCENE_CONTRACT S1 + S3). Additive only: it decorates the world bar that 29-env-scenes.js draws.
     S1: the world bar title becomes a breadcrumb, "Sphere Core > <world>", and Sphere Core takes you back in one tap (44px target).
     S3: "No brief running here yet" becomes a glass card with one sentence and "+ Start New Brief", which puts "@Karsa " in the command bar. */
  (function(){
    function uiCrumb(el){var b=el.querySelector(".eh b");if(!b||b.getAttribute("data-crumb"))return;var name=b.textContent;b.setAttribute("data-crumb","1");
      b.innerHTML='<button type="button" class="uicr-root">'+esc(L("Sphere Core","الكور"))+'</button><span class="uicr-sep" aria-hidden="true">›</span><span class="uicr-here">'+esc(name)+'</span>';
      b.querySelector(".uicr-root").onclick=function(){var bk=el.querySelector(".bk");if(bk)bk.click();};}
    function uiEmpty(el){var st=el.querySelector(".st");if(!st)return;var none=/No brief running here yet|مفيش brief شغال هنا لسه/.test(st.textContent),c=el.querySelector(".uiempty");
      if(none&&!c){c=document.createElement("div");c.className="uiempty";
        c.innerHTML='<p>'+esc(L("Nothing is running in this world yet. Give Karsa a brief and the team picks it up.","مفيش شغل في العالم ده لسه. ادّي كارسا brief والفريق يمسكه."))+'</p><button type="button" class="uiempty-go">'+esc(L("+ Start New Brief","+ ابدأ brief جديد"))+'</button>';
        el.insertBefore(c,el.querySelector(".hint")||null);
        c.querySelector("button").onclick=function(){var i=document.getElementById("wscmd");if(!i)return;i.value="@Karsa ";try{i.focus();i.setSelectionRange(i.value.length,i.value.length);i.dispatchEvent(new Event("input",{bubbles:true}));}catch(_){}};}
      if(c)c.hidden=!none;st.classList.toggle("uihide",none);}
    setInterval(function(){try{var el=document.getElementById("envhud");if(el&&el.classList.contains("show")){uiCrumb(el);uiEmpty(el);}}catch(_){}},600);
  })();

  /* S2 (25 Nov 2026, 39; contract S2 + ruling 1 + ruling 3): agent nodes.
     1. A status badge above the name for every state but idle: WORKING cyan, NEEDS YOU amber, BLOCKED/STOPPED red, DONE ice, QUEUED dim.
        Colour is never the only cue; the word is there. Drawn once per state change into a cached texture (no per-frame canvas work).
     2. Screen-space label collision: five times a second the visible names are projected to the screen and ranked
        (focused or hovered, then needs you / blocked / working, then nearer first); a name that would overlap a higher one fades to .12.
        Node IDs, tethers and camera targets are untouched. Hover scale is 1.06 (18-render-loop.js). */
  (function(){
    var BADGE={working:["WORKING","شغال","#5ee1ff"],running:["WORKING","شغال","#5ee1ff"],asking:["NEEDS YOU","محتاجك","#ffb454"],hold:["NEEDS YOU","محتاجك","#ffb454"],waiting:["NEEDS YOU","محتاجك","#ffb454"],
      blocked:["BLOCKED","واقف","#ff7d86"],stopped:["STOPPED","متوقف","#ff7d86"],done:["DONE","خلص","#b4ddff"],queued:["QUEUED","في الطابور","#9fb3c2"]};
    var CACHE={};
    function uiBadgeTex(key){var ar=(typeof LANG!=="undefined"&&LANG==="ar"),ck=key+(ar?":ar":"");if(CACHE[ck])return CACHE[ck];var b=BADGE[key],c=document.createElement("canvas");c.width=256;c.height=64;var g=c.getContext("2d");
      g.fillStyle="rgba(20,38,50,.88)";roundRect(g,4,8,248,48,24);g.fill();g.lineWidth=2;g.strokeStyle=b[2];roundRect(g,5,9,246,46,23);g.stroke();
      g.fillStyle=b[2];g.font=ar?"600 28px GE,sans-serif":"600 24px 'JetBrains Mono',ui-monospace,monospace";g.textAlign="center";g.textBaseline="middle";g.fillText(ar?b[1]:b[0],128,34);
      var t=new THREE.CanvasTexture(c);t.minFilter=THREE.LinearFilter;return CACHE[ck]=t;}
    function uiBadge(code,state){var n=nodes[code];if(!n||!n.label||typeof THREE==="undefined")return;
      if(!BADGE[state]){if(n.uiBadge)n.uiBadge.visible=false;return;}
      if(!n.uiBadge){var m=new THREE.SpriteMaterial({transparent:true,depthWrite:false,opacity:0}),sp=new THREE.Sprite(m);sp.scale.set(.36,.29,1);sp.position.set(0,.62,0);sp.renderOrder=(n.label.renderOrder||0)+1;
        sp.onBeforeRender=function(){m.opacity=n.label.material.opacity;};n.label.add(sp);n.uiBadge=sp;}
      n.uiBadge.material.map=uiBadgeTex(state);n.uiBadge.material.needsUpdate=true;n.uiBadge.visible=true;}
    try{var uiSetState0=setState;setState=function(code,state,text){uiSetState0(code,state,text);try{uiBadge(code,state);}catch(_){}};}catch(_){}
    var V=null,W=null;
    setInterval(function(){try{if(typeof camera==="undefined"||!camera||typeof nodes==="undefined"||typeof THREE==="undefined")return;V=V||new THREE.Vector3();W=W||new THREE.Vector3();
      var th=Math.tan(camera.fov*Math.PI/360),items=[];
      Object.keys(nodes).forEach(function(k){var n=nodes[k];if(!n||!n.label)return;n.label.getWorldPosition(V);var d=camera.position.distanceTo(V);W.copy(V).project(camera);
        if(W.z>1||n.label.material.opacity<.05&&!n.uiHide){n.uiHide=false;return;}
        var hpx=n.label.scale.y/(2*d*th)*innerHeight*.6,wpx=hpx*2.6,x=(W.x+1)/2*innerWidth,y=(1-W.y)/2*innerHeight,st=n.state||"idle";
        var pr=(k===(typeof focusCode!=="undefined"?focusCode:null)||k===(typeof hovered!=="undefined"?hovered:null))?3:(/asking|hold|waiting|blocked|stopped|working|running/.test(st)?2:1);
        items.push({n:n,pr:pr,d:d,l:x-wpx/2,r:x+wpx/2,t:y-hpx/2,b:y+hpx/2});});
      items.sort(function(a,b){return b.pr-a.pr||a.d-b.d;});var kept=[];
      items.forEach(function(it){var hit=kept.some(function(o){return it.l<o.r+4&&it.r>o.l-4&&it.t<o.b+2&&it.b>o.t-2;});it.n.uiHide=hit&&it.pr<3;if(!it.n.uiHide)kept.push(it);});
    }catch(_){}},200);
  })();

  /* S5 (25 Nov 2026, 39; contract S5): the review / handoff card.
     1. A handoff line under the header: sender avatar -> 39, with one plain sentence of what is asked.
     2. Chain ids and receipt numbers leave the header and fold into "View System Receipt" at the end of the body. */
  (function(){
    var ASK={approval:["Sent to you for approval.","مستني موافقتك."],question:["Asks you a question.","عنده سؤال ليك."],blocked:["Is blocked and needs you.","واقف ومحتاجك."],eyes:["Wants your eyes on it.","محتاج تبص عليه."]};
    function uiHandoff(card){if(!card||card.getAttribute("data-ui"))return;card.setAttribute("data-ui","1");
      var kind=(card.className.match(/k-([a-z]+)/)||[])[1]||"approval",code=(card.querySelector(".wsav b")||{}).textContent||"",who=(card.querySelector(".tt b")||{}).textContent||"";
      var hd=card.querySelector("header");if(hd&&code){var row=document.createElement("div");row.className="uiho";
        row.innerHTML='<span class="uiav">'+esc(code)+'</span><span class="uiar" aria-hidden="true">→</span><span class="uiav uime">39</span><span class="uihs"></span>';
        row.querySelector(".uihs").textContent=(who?who+" ":"")+L((ASK[kind]||ASK.approval)[0],(ASK[kind]||ASK.approval)[1]).replace(/^./,function(c){return who?c.toLowerCase():c;});
        row.setAttribute("aria-label",(who||code)+" to 39");hd.after(row);}
      var sm=card.querySelector(".tt small"),sc=card.querySelector(".sc");if(sm&&sc&&sm.textContent.trim()){var d=document.createElement("details");d.className="uirc";
        d.innerHTML='<summary>'+esc(L("View System Receipt","اعرض إيصال النظام"))+'</summary><code></code>';d.querySelector("code").textContent=sm.textContent.trim();sc.append(d);sm.style.setProperty("display","none","important");}}
    function uiScan(){var B=document.getElementById("wsB");if(B)B.querySelectorAll(".wsbc:not([data-ui])").forEach(uiHandoff);}
    try{new MutationObserver(function(){try{uiScan();}catch(_){}}).observe(document.body,{childList:true,subtree:true});}catch(_){setInterval(uiScan,800);}
  })();

  /* S6 (25 Nov 2026, 39; contract S6 + ruling 2): while a voice call is live, Call becomes a call pill above the call button:
     live dot, timer, voice bars, Mute and End. The microphone only ever starts from Call; this pill only shows and ends what is running. */
  (function(){
    var pill=null,t0=0,lastSt="off";
    function uiPill(){if(pill)return pill;pill=document.createElement("div");pill.id="uicall";pill.setAttribute("role","status");pill.setAttribute("aria-live","polite");
      pill.innerHTML='<i class="dot" aria-hidden="true"></i><span class="tm">00:00</span><span class="eq" aria-hidden="true"><b></b><b></b><b></b><b></b></span><span class="lb"></span>'+
        '<button type="button" class="mu"></button><button type="button" class="en"></button>';
      pill.querySelector(".mu").onclick=function(){try{hzMute();}catch(_){}uiPaint();};
      pill.querySelector(".en").onclick=function(){try{hzStop();}catch(_){}};
      document.body.append(pill);return pill;}
    function uiPaint(){if(!pill)return;var m=false;try{m=!!hzMuted;}catch(_){}var mu=pill.querySelector(".mu");mu.textContent=m?L("Unmute","افتح المايك"):L("Mute","اكتم");mu.setAttribute("aria-pressed",m?"true":"false");
      pill.querySelector(".en").textContent=L("End","اقفل");pill.classList.toggle("muted",m);}
    setInterval(function(){try{var st=(typeof HZ!=="undefined"&&HZ.state)||"off";
      if(st==="off"){if(pill)pill.classList.remove("on");lastSt=st;return;}
      var p=uiPill();if(lastSt==="off")t0=0;if(st!=="connecting"&&!t0)t0=Date.now();lastSt=st;
      var s=t0?Math.floor((Date.now()-t0)/1000):0;p.querySelector(".tm").textContent=st==="connecting"?L("Calling…","بيتصل…"):(("0"+Math.floor(s/60)).slice(-2)+":"+("0"+s%60).slice(-2));
      p.querySelector(".lb").textContent=st==="speaking"?L("Hamza speaking","همزة بيتكلم"):st==="connecting"?"":L("Listening","بيسمع");
      p.classList.toggle("talk",st==="speaking");p.classList.add("on");uiPaint();}catch(_){}},500);
  })();

  /* S1 view switch (25 Nov 2026, 39; contract S1): Spatial | Flat | Overview as one segmented control.
     Spatial and Flat drive the existing Spatial/Blueprint chip (#bn95View, kept hidden as the source of truth); Overview frames the whole stage. */
  (function(){
    function uiView(){var b=document.getElementById("bn95View");if(!b)return;var ex=document.getElementById("uiview");if(ex){if(ex.nextSibling!==b&&b.parentNode)b.parentNode.insertBefore(ex,b);return;}   /* 54-ws95-ui.js moves the chip into the toolbar after load: follow it */
      
      var g=document.createElement("div");g.id="uiview";g.setAttribute("role","group");g.setAttribute("aria-label",L("View","العرض"));
      [["spatial",L("Spatial","مجسّم")],["flat",L("Flat","مسطّح")],["overview",L("Overview","نظرة عامة")]].forEach(function(x){var t=document.createElement("button");t.type="button";t.setAttribute("data-v",x[0]);t.textContent=x[1];g.append(t);});
      b.parentNode.insertBefore(g,b);b.style.setProperty("display","none","important");
      g.addEventListener("click",function(e){var t=e.target.closest("button");if(!t)return;var v=t.getAttribute("data-v"),flat=b.getAttribute("aria-pressed")==="true";
        if(v==="spatial"&&flat)b.click();else if(v==="flat"&&!flat)b.click();else if(v==="overview"){try{window.__hamza.hzCamera("overview");}catch(_){}}uiViewSync();});}
    function uiViewSync(){var g=document.getElementById("uiview"),b=document.getElementById("bn95View");if(!g||!b)return;var flat=b.getAttribute("aria-pressed")==="true";
      g.querySelectorAll("button").forEach(function(t){var v=t.getAttribute("data-v"),on=(v==="flat"&&flat)||(v==="spatial"&&!flat);t.setAttribute("aria-pressed",on?"true":"false");});}
    setInterval(function(){try{uiView();uiViewSync();}catch(_){}},700);
  })();

  /* S2 touch affordance: on touch screens, idle agents breathe a small pulse in turn so tappable stations read without a cursor. */
  (function(){var coarse=false;try{coarse=matchMedia("(pointer:coarse)").matches;}catch(_){}if(!coarse)return;var k=0;
    setInterval(function(){try{if(typeof nodes==="undefined")return;var ks=Object.keys(nodes).filter(function(c){var n=nodes[c];return n&&n.body&&(n.state||"idle")==="idle";});if(!ks.length)return;
      var n=nodes[ks[k++%ks.length]];n.pulse=Math.max(n.pulse||0,.2);}catch(_){}},450);})();

  /* S5 agent card stats strip: real numbers from /api/reg/crew (tasks, done, blocked, working now), under the agent's bio. Nothing invented. */
  (function(){var CACHE={};
    function uiStats(){var box=document.getElementById("wsChat"),code=(typeof WSH!=="undefined"&&WSH.open)||null;if(!box||!code||!box.classList.contains("show"))return;
      var bio=box.querySelector(".wsbio");if(!bio)return;var s=box.querySelector(".uistats");if(s&&s.getAttribute("data-code")===code&&CACHE[code]&&Date.now()-CACHE[code].at<60000)return;
      if(!s){s=document.createElement("div");s.className="uistats";bio.after(s);}s.setAttribute("data-code",code);
      var fill=function(c){var n=c.numbers||{},bits=[];if(n.tasks!=null)bits.push(n.tasks+" "+L("tasks","مهمة"));if(n.done!=null)bits.push(n.done+" "+L("done","خلصت"));if(n.blocked)bits.push(n.blocked+" "+L("blocked","واقفة"));
        bits.push(c.now?L("Working now","شغال دلوقتي"):L("Idle","مش شغال"));s.textContent=bits.join("  ·  ");};
      if(CACHE[code]&&Date.now()-CACHE[code].at<60000){fill(CACHE[code].c);return;}
      CACHE[code]={at:Date.now(),c:{}};hqApi("crew","code="+encodeURIComponent(code)).then(function(c){CACHE[code]={at:Date.now(),c:c};if(s.getAttribute("data-code")===code)fill(c);},function(){s.textContent="";});}
    setInterval(function(){try{uiStats();}catch(_){}},800);})();

  /* S4 webcam view: while camera mode is on, a glass squircle shows the same camera stream the hand tracker already uses (no second camera request).
     The corner button folds it into a 40px status orb; tapping the orb opens it again. */
  (function(){var pip=null,min=false;
    function uiPip(){var src=document.getElementById("hamza-gesture-video"),hb=document.getElementById("handsb"),on=!!(src&&src.srcObject&&hb&&hb.getAttribute("aria-pressed")==="true");
      if(!on){if(pip)pip.classList.remove("on");return;}
      if(!pip){pip=document.createElement("div");pip.id="uipip";pip.innerHTML='<video muted playsinline autoplay></video><button type="button" class="mn"></button><i class="orb" aria-hidden="true"></i>';
        pip.querySelector(".mn").onclick=function(){min=!min;uiPaint();};pip.querySelector(".orb").onclick=function(){min=false;uiPaint();};document.body.append(pip);}
      var v=pip.querySelector("video");if(v.srcObject!==src.srcObject){v.srcObject=src.srcObject;try{v.play();}catch(_){}}pip.classList.add("on");uiPaint();}
    function uiPaint(){if(!pip)return;pip.classList.toggle("min",min);var b=pip.querySelector(".mn");b.textContent=min?"":"–";b.setAttribute("aria-label",min?L("Show camera","اظهر الكاميرا"):L("Fold camera","صغّر الكاميرا"));}
    setInterval(function(){try{uiPip();}catch(_){}},700);})();
