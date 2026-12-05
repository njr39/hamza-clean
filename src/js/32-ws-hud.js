  /* ================= v1.33 WS HUD: four zones, one command bar (Wasla, 18 Nov 2026) =================
     Tarek's direction, 18 Nov 2026: the six-pill footer and the PANELS / WIDGETS / ENVIRONMENTS popup are retired.
     Zone A (top left)      language badge, one-click environment pills, camera toggle, connection dot.
     Zone B (top right)     the decision card: opens by itself whenever work is stopped for Tarek.
     Zone C (right edge)    the active crew dock: one avatar per working, queued, asking or blocked agent, with a micro-chat.
     Zone D (bottom centre) one command bar: attach, command Hamza or @mention an agent, Workspace (Cmd K).
     Nothing existing is deleted: the old buttons are moved into the zones with their own handlers, the rest is hidden by
     body.wshud in zz-zz-system.css. If this file does not load, body.wshud is never set and the old stage stays as it was.
     Approval rule: Approve, Send back and Send answer run only on Tarek's own trusted click. No gesture, swipe or Hamza press.
     v1.34 (Tarek, 18 Nov 2026): the HUD is the default (stage.html carries body.wshud; boot.js gives the old controls back if this
     file never builds the zones). The two media widgets and References no longer float: each is a Workspace tab and is framed
     under the tab strip. Opened from anywhere else (Hamza, the F key), they are adopted into the Workspace within a quarter second. */
  var WSH={on:false,ag:{},chains:{},open:null,chatFor:null,chatSig:"",local:[],bi:0,bmin:true,bsig:"",bkeys:[],bt:0,csig:"",lang:"",route:{},busy:{},kopen:false,kat:0,kw:"",msel:0,mlist:[],upOpen:{},histAll:{},envOpen:false};
  var WSIC={plus:'<path d="M12 5v14M5 12h14"/>',x:'<path d="M6 6l12 12M18 6 6 18"/>',min:'<path d="M6 12h12"/>',down:'<path d="M6 9l6 6 6-6"/>',
    grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
    card:'<rect x="4" y="5" width="16" height="14" rx="2.5"/><path d="M8 10h8M8 14h5"/>',send:'<path d="M3.5 11.6 20 4l-6.6 16.5-2.4-6.6z"/>'};
  var WSRING='<svg class="rg" viewBox="0 0 48 48" aria-hidden="true"><circle class="tr" cx="24" cy="24" r="21"/><circle class="ar" cx="24" cy="24" r="21"/></svg>';
  var WSKT=[["projects","Projects","المشاريع"],["board","Task Board","المهام"],["crew","Crew","الفريق"],["media","Media","الميديا"],["viewer","File Viewer","الملفات"],
    ["pfw","الإذاعة والتلفزيون","الإذاعة والتلفزيون"],["mdw","المحتوي الشيك","المحتوي الشيك"],["refs","References","المراجع"]];
  var WSWK=["pfw","mdw","refs"];   // the docked widgets: two media widgets (22-media-widgets.js) and the reference scout (21-refs.js)
  function wsTabIc(k){try{if(k==="pfw")return IC.film;if(k==="mdw")return IC.me;}catch(e){}
    if(k==="refs")return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3.5" y="6.5" width="12" height="13" rx="2"/><path d="M8 6.5V5a1.5 1.5 0 0 1 1.5-1.5H19A1.5 1.5 0 0 1 20.5 5v10a1.5 1.5 0 0 1-1.5 1.5h-3.5"/></svg>';
    return HQIC[k]||"";}
  var WSST={working:["Working","شغال"],queued:["Queued","في الدور"],asking:["Asking you","بيسألك"],hold:["Waiting on 39","مستني 39"],blocked:["Blocked","واقف"],done:["Done","خلص"],answered:["Answer sent","الإجابة اتبعتت"],idle:["Idle","هادي"]};
  function wsSvg(p,fill){return '<svg viewBox="0 0 24 24" width="18" height="18" fill="'+(fill?"currentColor":"none")+'" stroke="'+(fill?"none":"currentColor")+'" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';}
  function wsEl(tag,cls,txt){var d=document.createElement(tag);if(cls)d.className=cls;if(txt!=null)d.textContent=txt;return d;}
  function wsName(code){var n=nodes[code];return n&&n.agent?n.agent.name:(code||"");}
  function wsRole(code){var n=nodes[code];return n&&n.agent&&n.agent.role?n.agent.role:"";}
  function wsOnline(){return !!(ws&&ws.readyState===1);}
  function wsOff(){toast(L("Not connected to the Mac. Nothing was sent.","مش متوصل بالماك. مفيش حاجة اتبعتت."));}
  // the agent's own latest words only: the upstream block the brain adds for context is never printed
  function wsTrim(s){s=String(s||"");var k=s.search(/\n?[ \t>*#_-]*Earlier steps \(for context\)/i);if(k>=0)s=s.slice(0,k);return s.trim();}
  function wsHead(s,n){n=n||140;var h=wsTrim(s).split("\n").map(function(l){return l.replace(/^[\s>#*_-]+/,"").replace(/^Task:\s*/i,"").replace(/^Client brief \(via Unmade intake\):\s*/i,"").replace(/\*\*|__|`/g,"").replace(/\s+/g," ").trim();}).filter(Boolean)[0]||"";   // v1.51: raw Markdown stripped
    if(h.length<=n)return h;var cut=h.slice(0,n),sp=cut.lastIndexOf(" ");return (sp>n*.6?cut.slice(0,sp):cut).replace(/[\s,.;:-]+$/,"")+"…";}   // cut on a word, never mid-word
  function wsLines(s,n){return wsTrim(s).split("\n").map(function(l){return l.replace(/[*#>`]/g,"").trim();}).filter(Boolean).slice(0,n||3).join(" ").slice(0,320);}
  function wsAg(code){return WSH.ag[code]||(WSH.ag[code]={code:code,state:"idle",since:Date.now(),end:0,task:"",out:"",peek:"",q:"",files:[],receipt:"",chain:"",thread:[],badge:false,roll:false});}
  /* 21 Nov 2026 WS: persistent chat history per agent. Both sides (Tarek and the agent) are kept in this browser's localStorage,
     survive reload and closing the chat, and are never cleared by a new task. Last 300 lines per agent. */
  var WSHK="cerebro.wsh.hist.v1";
  // v1.5 Tarek, 21 Nov 2026: chats clear after 24 hours. Every agent's full permanent record stays on the Mac (Crew card, "since day one").
  function wsHAll(){try{var all=JSON.parse(localStorage.getItem(WSHK)||"{}")||{},cut=Date.now()-864e5;for(var k in all){if(Array.isArray(all[k]))all[k]=all[k].filter(function(m){return m&&(m.ts||0)>cut;});}return all;}catch(e){return {};}}
  function wsHGet(code){return wsHAll()[code]||[];}
  function wsHAdd(code,r,t,how,extra){if(!code||!t)return;var all=wsHAll(),l=all[code]||(all[code]=[]),last=l[l.length-1];
    if(last&&last.r===r&&last.t===t&&Date.now()-(last.ts||0)<4000)return;
    var m={r:r,t:String(t).slice(0,r==="ag"?6000:20000),how:how||"",ts:Date.now()};if(extra){for(var k in extra)m[k]=extra[k];}
    l.push(m);if(l.length>300)l.splice(0,l.length-300);try{localStorage.setItem(WSHK,JSON.stringify(all));}catch(e){}}
  function wsTPush(a,m){a.thread.push(m);wsHAdd(a.code,"me",m.t,m.how);}
  function wsTime(x){var now=Date.now();return fmtT((x.end||now)-x.since);}
  function wsFile(code,token){token=String(token||"").replace(/[`"'()]/g,"").trim().replace(/[.,;:]+$/,"");if(!token||/^\/\//.test(token)||!/\.[a-z0-9]{2,5}$/i.test(token))return null;
    if(/(^|\/)stage\.html$/i.test(token))return null;   // the stage itself is what Tarek is already looking at: no preview inside a preview
    var a=WSH.ag[code],hit=null;if(a)a.files.forEach(function(p){p=String(p);if(p===token||p.slice(-token.length)===token)hit=p;});
    var p=hit||token;return {name:p.split("/").pop(),path:p};}
  function wsHtmlIn(code,text){var m=String(text||"").match(/(?:^|[\s`"'(])([A-Za-z0-9_\-.\/]+\.html?)(?![A-Za-z0-9])/);return m?wsFile(code,m[1]):null;}
  // v2.1 (WS, 30 Nov 2026): a raw local path never reaches Tarek. Any /Users/... or workspace path in agent text shows as the plain file name.
  function wsClean(t){return String(t||"").replace(/(?:file:\/\/)?\/(?:Users|Volumes|private|var|tmp|home)\/[^\s`"'<>)\]]+/g,function(m){var n=m.replace(/[.,;:]+$/,"").split("/").pop();try{n=decodeURIComponent(n);}catch(e){}return n||"file";});}
  function wsPvKind(f){var n=String((f&&(f.name||f.path||f.url))||"").toLowerCase().split("?")[0];return /\.pdf$/.test(n)?"pdf":/\.html?$/.test(n)?"html":/\.(png|jpe?g|webp|gif|svg)$/.test(n)?"image":/\.(mp4|mov|webm|m4v)$/.test(n)?"video":"";}
  // one picture of the deliverable: the first thing in the agent's files that can be drawn
  function wsPvPick(a,hf,lp,it){var c=[];if(hf)c.push(hf);if(lp)c.push({name:String(lp.n).padStart(2,"0")+"-"+lp.name+".pdf",url:lp.pdf});if(it&&it.deck&&it.deck.pdf)c.push({name:"deck.pdf",url:it.deck.pdf});
    if(a&&a.files)a.files.forEach(function(p){p=String(p);c.push({name:p.split("/").pop(),path:p});});
    for(var i=0;i<c.length;i++)if(wsPvKind(c[i]))return c[i];return null;}
  function wsPvFrame(f,openFn,title){var k=wsPvKind(f),u="";try{u=hqFileUrl(f);}catch(e){}if(!k||!u)return null;
    var box=wsEl("button","wspvf k-"+k);box.type="button";box.setAttribute("aria-label",L("Open ","افتح ")+title);
    var inner;
    if(k==="image"){inner=document.createElement("img");inner.src=u;inner.alt=title;inner.loading="lazy";}
    else if(k==="video"){inner=document.createElement("video");inner.src=u+"#t=0.5";inner.muted=true;inner.preload="metadata";inner.playsInline=true;}
    else{inner=document.createElement("iframe");inner.setAttribute("sandbox","allow-same-origin");inner.setAttribute("tabindex","-1");inner.title=title;inner.loading="lazy";inner.src=k==="pdf"?u+(u.indexOf("#")<0?"#page=1&toolbar=0&navpanes=0&view=Fit":""):u;}
    inner.className="wspvi";inner.setAttribute("draggable","false");
    box.append(inner);var tag=wsEl("span","wspvt",L("Tap to open","دوس للفتح"));box.append(tag);
    box.onclick=function(ev){ev.stopPropagation();openFn();};
    inner.onerror=function(){box.classList.add("bad");};
    if(k==="html"){var fit=function(){var w=box.clientWidth;if(w)inner.style.transform="scale("+(w/1440)+")";};fit();try{new ResizeObserver(fit).observe(box);}catch(e){requestAnimationFrame(fit);}}
    return box;}
  function wsOpenFile(f){if(!f)return;try{hqOpen("viewer",{file:f,project:""},"tarek");}catch(e){}}

  /* ---------- build: move the living controls into the zones ---------- */
  function wsBuild(){
    if(WSH.on)return;var b=document.body,miss=["top","langb","handsb","hzopen"].filter(function(i){return !$(i);});
    if(miss.length){WSH.why="missing #"+miss.join(", #");return;}   // v1.35 the reason is kept, so a fallback can say why
    wsUnbuild();   // v1.35 a retry starts clean: no half-built zones, no duplicate ids
    // The top navigation keeps language, brand and system controls in fixed grid slots.
    var nav=wsEl("header","hz-top-bar");nav.id="hzTopBar";
    var navLeft=wsEl("div","hz-top-left"),navCenter=wsEl("div","hz-top-center-logos"),navRight=wsEl("div","hz-top-right");
    navLeft.append($("langb"));navCenter.append($("brand"));
    var navMenu=wsEl("button");navMenu.id="wsmMenu";navMenu.type="button";navMenu.setAttribute("aria-label",L("Menu","القائمة"));navMenu.setAttribute("aria-haspopup","dialog");navMenu.setAttribute("aria-controls","wsKt");navMenu.setAttribute("aria-expanded","false");
    navMenu.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14"/></svg>';
    navMenu.onclick=function(ev){ev.stopPropagation();userInput();if(innerWidth<=768&&window.WsMobile){if(window.WsMobile.isOpen())window.WsMobile.close();else window.WsMobile.open("scenes");}
      else{wsK();this.setAttribute("aria-expanded",WSH.kopen?"true":"false");}};
    navRight.append(navMenu);nav.append(navLeft,navCenter,navRight);b.append(nav);
    // Zone A
    var A=wsEl("div","wsz");A.id="wsA";A.setAttribute("role","toolbar");
    var env=wsEl("div");env.id="wsenv";env.setAttribute("role","group");
    var dot=wsEl("i");dot.id="wsdot";dot.setAttribute("role","status");
    // Keep environment selection in a popover while the camera, orbit and sound controls stay compact.
    var envToggle=wsEl("button");envToggle.id="wsenvtoggle";envToggle.type="button";envToggle.setAttribute("aria-haspopup","true");envToggle.setAttribute("aria-controls","wsenvmenu");envToggle.setAttribute("aria-expanded","false");
    envToggle.innerHTML=wsSvg('<circle cx="12" cy="12" r="8"/><ellipse cx="12" cy="12" rx="8" ry="3.2"/><path d="M12 4v16"/>');
    envToggle.onclick=function(ev){ev.stopPropagation();userInput();wsEnvMenuSet(!WSH.envOpen);};
    var orb=wsEl("button");orb.id="wsorbit";orb.type="button";orb.setAttribute("aria-pressed","true");
    orb.innerHTML=wsSvg('<path d="M20 7.5A8.5 8.5 0 0 0 5.3 5.7L3 8"/><path d="M3 4v4h4"/><path d="M4 16.5a8.5 8.5 0 0 0 14.7 1.8L21 16"/><path d="M21 20v-4h-4"/>');
    orb.onclick=function(ev){ev.stopPropagation();userInput();autoOrbit=!autoOrbit;wsOrbitSync();};
    var mu=wsEl("button");mu.id="wsxmute";mu.type="button";
    mu.innerHTML=wsSvg('<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/><path class="wv" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/><path class="sl" d="M15 9.5l5 5M20 9.5l-5 5"/>');
    mu.onclick=function(ev){ev.stopPropagation();userInput();wsxMute();};
    // v1.47 (Wasla, 19 Nov 2026): the full screen toggle sits in Zone A straight after the camera and sound switches (#wsxfull).
    var fu=wsEl("button");fu.id="wsxfull";fu.type="button";
    fu.innerHTML=wsSvg('<path class="fi" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><path class="fo" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>');
    fu.onclick=function(ev){ev.stopPropagation();userInput();wsxFull();};
    var hardware=wsEl("div","wshardware");hardware.setAttribute("aria-label","Environment, audio and camera controls");
    hardware.append(envToggle,mu,orb,$("handsb"),fu);A.append(hardware,dot,env);
    var envMenu=wsEl("div");envMenu.id="wsenvmenu";envMenu.setAttribute("role","group");envMenu.setAttribute("aria-label",L("Choose environment","اختر البيئة"));
    b.append(A,envMenu);
    if($("hstat"))b.append($("hstat"));
    // Zone B, Zone C and the micro-chat
    var B=wsEl("section","wsz");B.id="wsB";B.setAttribute("aria-live","polite");navRight.insertBefore(B,navMenu);
    var C=wsEl("div","wsz");C.id="wsC";C.setAttribute("role","list");b.append(C);
    var CH=wsEl("section","wsz");CH.id="wsChat";CH.setAttribute("role","dialog");b.append(CH);
    // Zone D
    var D=wsEl("form","wsz");D.id="wsD";D.setAttribute("autocomplete","off");
    D.innerHTML='<div id="wsatt" role="menu"><button type="button" role="menuitem" data-a="file"><b></b><small></small></button><button type="button" role="menuitem" data-a="refs"><b></b><small></small></button></div><div id="wsmen" role="listbox"></div>'+
      '<button type="button" id="wsplus" aria-haspopup="menu" aria-expanded="false">'+wsSvg(WSIC.plus)+'</button><span id="wsslot"></span>'+
      '<button type="button" id="wsmic" class="wsmic"></button><div id="wsvlive" role="status" aria-live="polite"></div>'+
      '<textarea id="wscmd" rows="1" enterkeyhint="send" autocapitalize="off" spellcheck="false"></textarea>'+
      '<button type="button" id="wskb" aria-haspopup="dialog" aria-expanded="false">'+wsSvg(WSIC.grid)+'<span></span><kbd></kbd></button>';
    b.append(D);$("wsslot").remove();var wsho=$("hzopen");if(wsho){wsho.classList.add("wsorb");b.append(wsho);}   /* 21 Nov 2026 WS: Hamza's orb is its own button beside the command bar, not a part of it */
    // Workspace: a scrim, a tab strip, and the one open HQ panel framed under it
    var S=wsEl("div");S.id="wsKs";b.append(S);
    var T=wsEl("div","wsz");T.id="wsKt";T.setAttribute("role","group");
    T.innerHTML='<div id="wsKtabs" role="tablist">'+WSKT.map(function(x){return '<button type="button" role="tab" data-k="'+x[0]+'"><span class="ic">'+wsTabIc(x[0])+'</span><span class="lb"></span></button>';}).join("")+'</div>'+
      '<button type="button" id="wskmore" aria-haspopup="menu" aria-expanded="false"><span class="lb"></span>'+wsSvg(WSIC.down)+'</button><button type="button" id="wskx">'+wsSvg(WSIC.x)+'</button><div id="wsKm" role="menu"></div>';
    b.append(T);
    var M=$("wsKm");
    ["insights","brief","calendar","activity"].forEach(function(k){var x=wsEl("button");x.type="button";x.setAttribute("data-k",k);M.append(x);});
    [["a","review"]].forEach(function(p){var x=wsEl("button");x.type="button";x.setAttribute("data-"+p[0],p[1]);M.append(x);});
    ["snd","full","roll"].forEach(function(id){var x=$(id);if(x)M.append(x);});   // sound, full screen and roll call keep their own handlers
    var td=wsEl("button");td.type="button";td.setAttribute("data-a","tidy");M.append(td);

    // wiring
    $("wsplus").onclick=function(ev){ev.stopPropagation();userInput();var a=$("wsatt"),on=!a.classList.contains("show");wsMentionHide();a.classList.toggle("show",on);this.setAttribute("aria-expanded",on?"true":"false");};
    $("wsatt").querySelector('[data-a="file"]').onclick=function(ev){ev.stopPropagation();wsAttHide();userInput();wsFilePick();};
    $("wsatt").querySelector('[data-a="refs"]').onclick=function(ev){ev.stopPropagation();wsAttHide();wsKGo("refs");};
    var inp=$("wscmd");
    setTimeout(function(){try{wsvMic($("wsmic"),inp);}catch(e){}},0);   // 23 Nov 2026 WS: dictation with a live level ring and transcript in the workspace command bar
    inp.addEventListener("keydown",function(e){e.stopPropagation();
      if($("wsmen").classList.contains("show")&&WSH.mlist.length){var n=WSH.mlist.length;
        if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();WSH.msel=(WSH.msel+(e.key==="ArrowDown"?1:n-1))%n;wsMention();return;}
        if(e.key==="Enter"||e.key==="Tab"){e.preventDefault();wsMentionPick(WSH.mlist[WSH.msel]);return;}
        if(e.key==="Escape"){e.preventDefault();wsMentionHide();return;}}
      if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();wsCmdSubmit();}
      else if(e.key==="Escape"){inp.blur();}});
    inp.addEventListener("input",function(e){if(e&&e.isTrusted===false){try{wsMenSpoken(inp);}catch(_){}}WSH.msel=0;wsMention();wsMenChips();wsBarGrow();});
    // 21 Nov 2026 BN: the bar grows with its text, then scrolls. A pasted image or file goes to the direct chat (the @-named agent, the open chat, else Karsa); pasted text and links go in whole, never cut.
    inp.addEventListener("paste",function(e){var cd=e.clipboardData,fs=null,i;if(cd){fs=cd.files&&cd.files.length?cd.files:null;
        if(!fs){var it=cd.items||[];for(i=0;i<it.length;i++)if(it[i].kind==="file"){var f0=it[i].getAsFile();if(f0){fs=[f0];break;}}}}
      if(fs&&fs[0]){e.preventDefault();var f=fs[0];try{if(/^image\//.test(f.type)&&(!f.name||/^image\.[a-z]+$/i.test(f.name)))f=new File([f],"pasted-"+Date.now().toString(36)+"."+(f.type.split("/")[1]||"png").replace("jpeg","jpg"),{type:f.type});}catch(_){}
        try{wsFileTo(f);}catch(_){}}
      setTimeout(wsBarGrow,0);});
    inp.addEventListener("blur",function(){setTimeout(wsMentionHide,140);});
    inp.addEventListener("focus",function(){userInput();wsAttHide();});
    D.addEventListener("submit",function(e){e.preventDefault();});
    // v1.46 Workspace glitch fix: bound once (dataset.wsBound), the press never bubbles to document/window/canvas, and the scrim
    // ignores any click within 250ms of opening so the opening click can never close it.
    var kb=$("wskb");
    if(kb.dataset.wsBound!=="1"){kb.dataset.wsBound="1";
      ["pointerdown","mousedown","touchstart","pointerup","mouseup","touchend"].forEach(function(n){kb.addEventListener(n,function(ev){ev.stopPropagation();},{passive:true});});
      kb.onclick=function(ev){ev.stopPropagation();userInput();wsK();};}
    S.onclick=function(ev){if(ev)ev.stopPropagation();if(Date.now()-(WSH.kat||0)<250)return;wsK(false);};
    ["pointerdown","mousedown","touchstart"].forEach(function(n){T.addEventListener(n,function(ev){ev.stopPropagation();},{passive:true});});
    $("wskx").onclick=function(ev){ev.stopPropagation();wsK(false);};
    $("wskmore").onclick=function(ev){ev.stopPropagation();var m=$("wsKm"),on=!m.classList.contains("show");m.classList.toggle("show",on);this.setAttribute("aria-expanded",on?"true":"false");};
    T.querySelectorAll('[role="tab"]').forEach(function(x){x.onclick=function(ev){ev.stopPropagation();userInput();wsKTab(x.getAttribute("data-k"));};});
    M.addEventListener("click",function(ev){var x=ev.target.closest?ev.target.closest("button"):null;if(!x)return;var k=x.getAttribute("data-k"),w=x.getAttribute("data-w"),a=x.getAttribute("data-a");
      M.classList.remove("show");$("wskmore").setAttribute("aria-expanded","false");
      if(k)wsKTab(k);else if(w){wsK(false);try{hamzaWidget(w,"toggle","",true);}catch(e){}}else if(a==="review"){wsK(false);try{rvOpen();}catch(e){}}else if(a==="tidy")wsK(false);});
    if(!WSH.wired){WSH.wired=true;   // v1.35 the page-level listeners are added once, however many times the zones are built
    document.addEventListener("pointerdown",function(e){if(WSH.envOpen&&e.target&&e.target.closest&&!e.target.closest("#wsenvmenu,#wsenvtoggle"))wsEnvMenuSet(false);},true);
    document.addEventListener("keydown",function(e){if(e.key==="Escape"&&WSH.envOpen){wsEnvMenuSet(false);$("wsenvtoggle").focus();}},true);
    addEventListener("resize",function(){if(WSH.envOpen)wsEnvMenuPlace();});
    document.addEventListener("pointerdown",function(e){var t=e.target;if(!WSH.on||!t||!t.closest)return;if(!t.closest("#wsatt,#wsplus"))wsAttHide();
      if(!t.closest("#wsKm,#wskmore")){$("wsKm").classList.remove("show");$("wskmore").setAttribute("aria-expanded","false");}});
    // keys: Cmd/Ctrl K and P open the Workspace, / jumps to the command bar, Esc closes the micro-chat
    addEventListener("keydown",function(e){if(!WSH.on||document.body.classList.contains("partner"))return;var typing=e.target&&e.target.closest&&e.target.closest("input,textarea,select");
      if((e.metaKey||e.ctrlKey)&&(e.key==="k"||e.key==="K")){e.preventDefault();e.stopImmediatePropagation();wsK();return;}
      if(typing||e.metaKey||e.ctrlKey||e.altKey)return;
      if(e.key==="p"||e.key==="P"){e.preventDefault();e.stopImmediatePropagation();userInput();wsK();return;}
      if(e.key==="/"){e.preventDefault();e.stopImmediatePropagation();$("wscmd").focus();return;}
      if(e.key==="Escape"){wsAttHide();if(WSH.kopen){e.stopImmediatePropagation();wsK(false);return;}if(WSH.open)wsChatClose();}},true);
    // a widget or panel closed with its own X: the strip follows at once instead of on the next tick
    document.addEventListener("click",function(e){var t=e.target;if(!WSH.kopen||!t||!t.closest||!t.closest(".mw .mwb.x,#refsx"))return;setTimeout(function(){if(WSH.kopen&&!wsKSync())wsK(false);},0);});
    }

    b.classList.add("wshud");b.classList.add("wdk-on");WSH.on=true;WSH.why="";WSH.lang=LANG;
    // v2.1: both docked media widgets start closed; the three corner media panels (33-media-panels.js) are the landing media.
    try{["pfw","mdw"].forEach(function(k){var w=MW[k];if(w){if(w.big)mwBig(k,false);w.hidden=true;w.min=false;w.sheetOpen=false;}});mwLayout();}catch(e){}   // v2.1 (23 Nov 2026): the Tarek media panel in its corner replaces the docked Tarek widget at landing; the widget still opens from Panels
    // v1.35 a first paint that throws no longer costs the HUD its two timers: the next tick paints again
    try{wsText();wsRenderAll();}catch(e){try{console.warn("WS HUD first paint failed; the next tick repaints.",e);}catch(_){}}
    if(!WSH.timers){WSH.timers=true;setInterval(function(){try{wsTick();}catch(e){}},1000);setInterval(function(){try{wsAdopt();}catch(e){}},250);}
  }
  /* v1.35 undo a build: every living control goes back where the old stage keeps it and the zones are removed.
     Runs before each build (so a retry is clean) and after a failed one (so the old stage is whole, never half moved). */
  function wsUnbuild(){var top=$("top"),tog=$("tog");if(!top)return;
    function back(id,fn){var x=$(id);if(x&&x.closest&&x.closest(".wsz"))try{fn(x);}catch(e){}}
    back("langb",function(x){document.body.insertBefore(x,$("brand")||top);});
    back("hzopen",function(x){top.insertBefore(x,top.children[1]||null);});
    back("handsb",function(x){top.insertBefore(x,tog);});
    var mr=document.querySelector("#more .mrow");
    ["snd","full","roll"].forEach(function(id){back(id,function(x){if(mr)mr.append(x);else top.insertBefore(x,tog);});});
    var hs=$("hstat");if(hs&&hs.parentNode===document.body)top.insertBefore(hs,tog);
    ["wsA","wsB","wsC","wsChat","wsD","wsKs","wsKt"].forEach(function(id){var x=$(id);if(x)x.remove();});}
  // v1.47 full screen toggle for Zone A: same behaviour as #full (09-sound.js), with the webkit prefix as a fallback; icon follows the real state
  function wsxFullOn(){return !!(document.fullscreenElement||document.webkitFullscreenElement);}
  // 26 Nov 2026: where element full screen does not exist (iPhone allows it for video only) or the page is embedded without allow="fullscreen", the button is dimmed and says so instead of doing nothing
  function wsxFullOk(){var d=document,e=d.documentElement;return !!((d.fullscreenEnabled||d.webkitFullscreenEnabled)&&(e.requestFullscreen||e.webkitRequestFullscreen));}
  function wsxFullNote(){toast(L("Full screen is not available here. iPhone only allows it for video, and embedded pages can block it. Open the stage in its own tab on an iPad or a computer.","ملء الشاشة مش متاح هنا. الأيفون بيسمح بيه للفيديو بس، والصفحات المدمجة ممكن تمنعه. افتح المنصة في تاب لوحدها من iPad أو كمبيوتر."));}
  function wsxFull(){var d=document,e=d.documentElement;try{
    if(!wsxFullOk()){wsxFullNote();return;}
    if(wsxFullOn()){(d.exitFullscreen||d.webkitExitFullscreen||function(){}).call(d);}
    else{var r=(e.requestFullscreen||e.webkitRequestFullscreen||function(){}).call(e);if(r&&r.catch)r.catch(function(){wsxFullNote();});}}catch(x){wsxFullNote();}
    [120,450,1000].forEach(function(ms){setTimeout(wsxFullSync,ms);});}   // the browser enters or leaves full screen a moment later; the fullscreenchange event also syncs it
  function wsxFullSync(){var f=$("wsxfull");if(!f)return;var on=wsxFullOn(),ok=wsxFullOk(),t=!ok?L("Full screen is not available here","ملء الشاشة مش متاح هنا"):on?L("Exit full screen","اخرج من ملء الشاشة"):L("Full screen","ملء الشاشة");
    f.classList.toggle("on",on);f.classList.toggle("off",!ok);if(!ok)f.setAttribute("aria-disabled","true");else f.removeAttribute("aria-disabled");f.setAttribute("aria-pressed",on?"true":"false");if(f.title!==t){f.title=t;f.setAttribute("aria-label",t);}}
  function wsOrbitSync(){var b=$("wsorbit");if(!b)return;var on=!!autoOrbit,t=on?L("Auto-orbit on","الدوران التلقائي شغال"):L("Auto-orbit off","الدوران التلقائي مقفول");
    b.classList.toggle("on",on);b.setAttribute("aria-pressed",on?"true":"false");b.setAttribute("aria-label",t);b.title=t;}
  function wsEnvMenuPlace(){var menu=$("wsenvmenu"),trigger=$("wsenvtoggle");if(!menu||!trigger||!WSH.envOpen)return;
    var r=trigger.getBoundingClientRect(),w=menu.getBoundingClientRect().width,h=menu.getBoundingClientRect().height;
    menu.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+"px";
    menu.style.top=Math.max(8,Math.min(r.bottom+8,innerHeight-h-8))+"px";}
  function wsEnvMenuSet(open){var menu=$("wsenvmenu"),trigger=$("wsenvtoggle");if(!menu||!trigger)return;
    WSH.envOpen=!!open;menu.classList.toggle("open",WSH.envOpen);trigger.setAttribute("aria-expanded",WSH.envOpen?"true":"false");
    if(WSH.envOpen){wsEnvMenuRender();requestAnimationFrame(wsEnvMenuPlace);}}
  ["fullscreenchange","webkitfullscreenchange"].forEach(function(ev){document.addEventListener(ev,function(){try{wsxFullSync();}catch(e){}});});
  function wsText(){
    $("wsA").setAttribute("aria-label",L("Language, environments and camera","اللغة والبيئات والكاميرا"));
    $("wsC").setAttribute("aria-label",L("Active crew","الفريق الشغال"));$("wsB").setAttribute("aria-label",L("Needs Tarek","محتاج طارق"));
    wsxPh();$("wscmd").setAttribute("aria-label",L("Command Hamza or mention an agent","كلّم همزة أو اذكر agent"));
    $("wsplus").title=L("Attach any file or scout references","ارفع أي ملف أو دوّر على مراجع");$("wsplus").setAttribute("aria-label",$("wsplus").title);
    var at=$("wsatt");at.querySelector('[data-a="file"] b').textContent=L("Attach a file","ارفع ملف");at.querySelector('[data-a="file"] small').textContent=L("Any file or photo. Opens a direct chat with the agent you @name, or Karsa.","أي ملف أو صورة. بيفتح شات مباشر مع الـ agent اللي بتعمله @، أو كارسا.");
    at.querySelector('[data-a="refs"] b').textContent=L("Reference Scout","كشّاف المراجع");at.querySelector('[data-a="refs"] small').textContent=L("Bolbol scouts, you choose.","بلال بيدوّر وإنت بتختار.");
    $("wskb").querySelector("span").textContent=L("Workspace","مساحة الشغل");$("wskb").querySelector("kbd").textContent=/Mac|iPhone|iPad/.test(navigator.platform||"")?"⌘K":"Ctrl K";
    $("wskb").title=L("Projects, Task Board, Crew, Media, File Viewer","المشاريع، المهام، الفريق، الميديا، الملفات");
    document.querySelectorAll('#wsKt [role="tab"]').forEach(function(x){var k=x.getAttribute("data-k"),r=WSKT.filter(function(y){return y[0]===k;})[0],lb=x.querySelector(".lb"),t=L(r[1],r[2]);
      lb.textContent=t;x.title=t;x.setAttribute("aria-label",t);if(k==="pfw"||k==="mdw"){lb.setAttribute("dir","rtl");lb.classList.add("ar");}});
    $("wskmore").querySelector(".lb").textContent=L("More","المزيد");$("wskx").setAttribute("aria-label",L("Close the workspace","اقفل مساحة الشغل"));$("wskx").title=L("Close (Esc)","اقفل (Esc)");
    $("wsKm").querySelectorAll("button").forEach(function(x){var k=x.getAttribute("data-k"),w=x.getAttribute("data-w"),a=x.getAttribute("data-a");
      if(k&&HQLAB[k])x.textContent=L(HQLAB[k][0],HQLAB[k][1]);else if(w==="showreel")x.textContent="الإذاعة والتلفزيون";else if(w==="tarek")x.textContent="المحتوي الشيك";
      else if(a==="review")x.textContent=L("Review","المراجعة");else if(a==="tidy")x.textContent=L("Close the workspace","اقفل مساحة الشغل");});
    $("handsb").title=L("Camera mode (H)","وضع الكاميرا (H)");
    var envToggle=$("wsenvtoggle");if(envToggle){envToggle.title=L("Choose environment","اختر البيئة");envToggle.setAttribute("aria-label",envToggle.title);}
    try{wsOrbitSync();wsxMuteSync();wsxFullSync();wsxLegend();}catch(e){}   // v1.42, v1.47
    $("hzopen").title=L("Hamza: transcript and call (V to call)","همزة: المحادثة والمكالمة (V)");
  }
  function wsCopyFb(t){try{var x=document.createElement("textarea");x.value=t;x.style.cssText="position:fixed;opacity:0;top:0;left:0";document.body.appendChild(x);x.select();document.execCommand("copy");x.remove();}catch(_){}}
  function wsRenderAll(){wsEnvRender();wsDockRender();wsBRender(true);if(WSH.open)wsChatRender(true);}
  function wsTick(){if(!WSH.on)return;
    if(WSH.lang!==LANG){WSH.lang=LANG;wsText();WSH.csig="";WSH.bsig="";WSH.chatSig="";}
    wsEnvRender();wsDockRender();wsBRender();if(WSH.open)wsChatRender();
    var d=$("wsdot");if(d){d.className=statusEl.className||"";d.title=statusEl.textContent||"";d.setAttribute("aria-label",statusEl.textContent||"");}
    // v1.46 (Wasla, 19 Nov 2026): the Workspace never closes itself. It used to close here when no tab content was found 700ms after opening
    // (the "opens then disappears" glitch). Now an empty frame is re-filled with the last tab; only the X, Escape or the scrim click close it.
    if(WSH.kopen&&Date.now()-WSH.kat>700&&!wsKSync()&&Date.now()-(WSH.kfill||0)>2000){WSH.kfill=Date.now();try{wsKTab(lsGet("hamza.wsk")||"projects");}catch(e){}}}

  /* ---------- Zone A: environment pills ---------- */
  /* v1.36 SR-04b (Wasla, 18 Nov 2026): "SPHERE Core" is a separate, non-shrinking Zone A pill. Only the other environments scroll. */
  function wsEnvPills(){var box=$("wsenv"),c=$("wscore"),out=c?[c]:[];if(box)Array.prototype.forEach.call(box.querySelectorAll("button"),function(p){out.push(p);});return out;}
  function wsEnvMenuRender(){var menu=$("wsenvmenu");if(!menu)return;var src=wsEnvPills(),sig=LANG+"|"+src.map(function(p){return (p.getAttribute("data-id")||"")+":"+p.textContent.trim();}).join("|");
    if(menu.getAttribute("data-sig")!==sig){menu.setAttribute("data-sig",sig);menu.innerHTML="";
      src.forEach(function(p){var b=wsEl("button","wsenvoption");b.type="button";b.setAttribute("dir","auto");b.setAttribute("aria-pressed","false");
        b.textContent=p.id==="wscore"?L("Sphere Core","الكورة - المركز"):(p.textContent||"").replace(/\s+/g," ").trim();
        b.onclick=function(ev){ev.stopPropagation();wsEnvMenuSet(false);p.click();};menu.append(b);});}
    src.forEach(function(p,i){var b=menu.children[i];if(!b)return;var on=p.classList.contains("on");b.classList.toggle("on",on);b.setAttribute("aria-pressed",on?"true":"false");});
    if(WSH.envOpen)wsEnvMenuPlace();}
  function wsEnvRender(){var box=$("wsenv");if(!box)return;var list=window.__envList||[],cur="";try{cur=HZORB?String(HZORB.id||HZORB.name):"";}catch(e){}
    var sig=LANG+"|"+list.map(function(e){return e.name;}).join("|");
    if(box.getAttribute("data-sig")!==sig||!$("wscore")){box.setAttribute("data-sig",sig);box.innerHTML="";var old=$("wscore");if(old)old.remove();
      var c=wsEl("button","wsp");c.id="wscore";c.type="button";c.setAttribute("dir","auto");c.setAttribute("data-env","");c.setAttribute("data-id","");c.innerHTML="<em></em><span></span>";c.querySelector("em").textContent=L("Sphere","الكورة");c.querySelector("span").textContent=L("Core","المركز");
      if(box.parentNode)box.parentNode.insertBefore(c,box);else box.append(c);
      list.forEach(function(e){var p=wsEl("button","wsp");p.type="button";p.setAttribute("dir","auto");p.setAttribute("data-env",e.name);p.setAttribute("data-id",String(e.id||e.name));p.title=e.purpose||e.name;p.append(wsEl("span",null,e.name));box.append(p);});
      wsEnvPills().forEach(function(p){p.onclick=function(ev){ev.stopPropagation();wsFly(p.getAttribute("data-env"));};});}
    document.body.classList.toggle("wsxenv",list.length>0);   // v1.42: up to 900px the worlds hang on a second row; the CSS makes room only when there are any
    wsSigHud(cur);wsEnvPills().forEach(function(p){var id=p.getAttribute("data-id")||"",on=id?id===cur:!cur;p.classList.toggle("on",on);p.setAttribute("aria-pressed",on?"true":"false");});wsEnvMenuRender();}
  function wsFly(name){userInput();stageDismissSurfaces();var r="";
    try{if(!name){hzOrbLeave();closeCard();r=hzCamera("reset");}else r=hzFly(name);}catch(e){toast(L("Could not switch worlds: ","مقدرتش أغيّر العالم: ")+(e.message||e));}
    if(r&&/not running/i.test(r))toast(L("The 3D stage is not running on this screen, so there is nowhere to fly.","الـ 3D مش شغال على الشاشة دي."));
    setTimeout(wsEnvRender,80);}

  /* ---------- the brain's events ---------- */
  function wsLocal(item){WSH.local=WSH.local.filter(function(x){return !(x.kind===item.kind&&x.code===item.code);});WSH.local.push(item);if(WSH.local.length>6)WSH.local.shift();}
  function wsEyes(code,a){var m=String(a.out).match(/Needs Tarek[’']s eyes:\s*([^\n,]+)/i);if(!m)return;
    wsLocal({kind:"eyes",code:code,text:wsLines(a.out,2),file:wsFile(code,m[1])||wsHtmlIn(code,a.out),at:Date.now()});}
  function wsOnEvent(e){if(!WSH.on||!e||!e.type)return;var t=e.type,a,ch,roll=!!(e.chainId&&String(e.chainId).indexOf("ROLL-")===0);
    if(t==="hello"){WSH.cid=String(e.clientId||"");wsRenderAll();return;}
    if(t==="chat_mirror"){
      if(e.fromClientId&&WSH.cid&&e.fromClientId===WSH.cid)return;
      a=wsAg(String(e.targetCode||"KR").toUpperCase());
      if(e.text){wsHAdd(a.code,"me",String(e.text).slice(0,4000),"mirror",{ui:String(e.ui||""),sender:String(e.sender||"39"),target:a.code,mode:String(e.mode||"agent")});wsPop(a.code);}
    }
    if(t==="brief_received"){
      var bt=String(e.task||"").trim();
      if(bt){
        a=wsAg("KR");
        if(a.state==="idle"||a.state==="done"||a.state==="blocked"){a.state="working";a.since=Date.now();a.end=0;}
        a.task=bt;
        a.peek=L("Brief received from backstage","وصل brief من الـ backstage");
        wsHAdd("KR","me",bt.length>4000?bt.slice(0,4000)+"…":bt,"karsa");
      }
    }
    if(t==="chain_start"&&e.chainId&&!roll){var codes=(e.names||[]).map(function(n){return findCode(n);}).filter(Boolean);WSH.chains[e.chainId]={codes:codes,task:e.task||"",hold:false};
      codes.forEach(function(c){var x=wsAg(c);if(x.state!=="working"){x.state="queued";x.since=Date.now();x.end=0;x.chain=e.chainId;x.task=e.task||x.task;x.out="";x.peek="";x.files=[];x.receipt="";x.roll=false;}});}
    if(t==="start"&&e.code){a=wsAg(e.code);a.state="working";a.since=e.since||Date.now();a.end=0;a.task=e.task||"";a.peek="";a.out="";a.q="";a.files=[];a.receipt="";a.chain=e.chainId||"";a.roll=roll;}
    if(t==="working"&&e.code){a=wsAg(e.code);if(a.state!=="working"&&a.state!=="asking"){a.state="working";a.since=Date.now();a.end=0;}if(e.peek)a.peek=String(e.peek);}
    if(t==="file"&&e.code&&e.path){a=wsAg(e.code);if(a.files.indexOf(e.path)<0)a.files.push(e.path);}
    if(t==="done"&&e.code){a=wsAg(e.code);a.state="done";a.end=Date.now();a.out=String(e.output||"");a.receipt=e.receipt||"";a.q="";wsHAdd(e.code,"ag",a.out,"done",{rc:a.receipt});try{avOnReply(e.code,a.out,"done");}catch(_){}wsEyes(e.code,a);if(!a.roll)wsPop(e.code);}
    if(t==="blocked"&&e.code){a=wsAg(e.code);a.state="blocked";a.end=Date.now();a.out=String(e.message||"");wsHAdd(e.code,"ag",a.out,"blocked");try{avOnReply(e.code,a.out,"blocked");}catch(_){}wsLocal({kind:"blocked",code:e.code,text:a.out,at:Date.now()});if(!a.roll)wsPop(e.code);}
    if(t==="question"&&e.code){a=wsAg(e.code);a.state="asking";a.end=0;a.q=String(e.question||"");wsHAdd(e.code,"ag",a.q,"ask");try{avOnReply(e.code,a.q,"ask");}catch(_){}wsPop(e.code);}
    if(t==="answered"&&e.code){a=wsAg(e.code);if(a.state==="asking"){a.state="answered";a.end=Date.now();}a.q="";}
    if(t==="hold"&&e.chainId){ch=WSH.chains[e.chainId];if(ch){ch.hold=true;var last=null;ch.codes.forEach(function(c){if(WSH.ag[c]&&WSH.ag[c].state==="done")last=c;});if(last){WSH.ag[last].state="hold";WSH.ag[last].end=0;wsPop(last);}}}
    if((t==="approved"||t==="sent_back"||t==="chain_stopped")&&e.chainId){delete WSH.busy[e.chainId];ch=WSH.chains[e.chainId];
      if(ch){ch.hold=false;ch.codes.forEach(function(c){var x=WSH.ag[c];if(!x||x.chain!==e.chainId)return;if(x.state==="hold"){x.state="done";x.end=Date.now();}else if(x.state==="queued"&&t==="chain_stopped")x.state="idle";});}}
    try{wsxState(t,e);}catch(_){}   // v1.42: a short tone and a vibration on a real state change from the brain. Feedback only.
    wsDockRender();if(WSH.open)wsChatRender();clearTimeout(WSH.bt);WSH.bt=setTimeout(function(){wsBRender();},1100);}

  /* ---------- Zone C: the active crew dock ---------- */
  function wsActive(){var now=Date.now(),ord={hold:0,asking:0,blocked:1,working:2,queued:3,done:4,answered:4,idle:5};
    return Object.keys(WSH.ag).map(function(k){return WSH.ag[k];}).filter(function(x){return WSH.open===x.code||(x.state!=="idle"&&(!x.end||now-x.end<10*60e3));})
      .sort(function(p,q){return (ord[p.state]-ord[q.state])||(q.since-p.since);});}
  function wsDockRender(){var box=$("wsC");if(!box)return;var list=wsActive(),show=list;   // v1.42: no cap at all (was 8, then 40). One avatar per tasked agent; the rail scrolls
    var sig=show.map(function(x){return x.code+":"+x.state+(x.badge?"!":"")+(WSH.open===x.code?"*":"");}).join(",")+"|"+list.length+"|"+LANG;
    if(sig!==WSH.csig){WSH.csig=sig;box.innerHTML="";
      show.forEach(function(x){var b=wsEl("button","wsav s-"+x.state+(WSH.open===x.code?" on":"")+(x.badge?" bdg":""));b.type="button";b.setAttribute("role","listitem");b.setAttribute("data-c",x.code);
        b.innerHTML=WSRING+"<b></b><small></small>";b.querySelector("b").textContent=x.code;
        b.onclick=function(ev){ev.stopPropagation();userInput();if(WSH.open===x.code)wsChatClose();else wsChatOpen(x.code);};box.append(b);});
      if(list.length>show.length)box.append(wsEl("span","wsmore","+"+(list.length-show.length)));
      box.classList.toggle("has",show.length>0);document.body.classList.toggle("wscrew",show.length>0);}
    show.forEach(function(x){var b=box.querySelector('[data-c="'+x.code+'"]');if(!b)return;var st=(x.state==="queued"&&x.sentAt&&x.sentAt===x.since)?L("Sent from this screen, no start from the brain yet","اتبعتت من الشاشة دي، الـ brain لسه ما بدأش"):L(WSST[x.state][0],WSST[x.state][1]),tm=x.state==="idle"?"":wsTime(x);
      b.querySelector("small").textContent=tm;b.title=wsName(x.code)+" · "+st;b.setAttribute("aria-label",wsName(x.code)+", "+st+(tm?", "+tm:""));});}

  /* ---------- the micro-chat (320px): the agent's latest words, upstream as chips, a direct line ---------- */
  function wsOwner(it){var g=it.gate||{};if(g.kind==="question")return findCode((it.q&&it.q.name)||g.agent||"")||"";
    var st=it.steps||[],dn=st.filter(function(s){return s.state==="done";}),last=dn[dn.length-1]||st[st.length-1];return last?(findCode(last.name)||""):"";}
  function wsItemFor(code){var hit=null;(RW.items||[]).forEach(function(it){if(!hit&&wsOwner(it)===code)hit=it;});return hit;}
  function wsChatOpen(code){if(!code||!$("wsChat"))return;wsAg(code).badge=false;WSH.open=code;WSH.chatSig="";wsChatRender(true);$("wsChat").classList.add("show");document.body.classList.add("wschat");wsDockRender();}
  function wsChatClose(){try{avStop();}catch(_){}WSH.open=null;var c=$("wsChat");if(c)c.classList.remove("show");document.body.classList.remove("wschat");wsDockRender();}
  // auto-pop: a finished step, a blocker, a question or a hold opens that agent's chat; it never interrupts Tarek while he types
  function wsPop(code){wsAg(code).badge=true;wsDockRender();}
  function wsChatRender(force){var box=$("wsChat"),code=WSH.open;if(!box||!code)return;var a=wsAg(code),it=wsItemFor(code),st=a.state,g=it?(it.gate||{}):{},q=g.kind==="question";
    if(WSH.chatFor!==code||!box.firstChild){WSH.chatFor=code;WSH.chatSig="";
      box.innerHTML='<header class="wsch"><span class="wsav sm">'+WSRING+'<b></b></span><div class="tt"><b></b><small></small></div><button type="button" class="wsi cd">'+wsSvg(WSIC.card)+'</button><button type="button" class="wsi x">'+wsSvg(WSIC.x)+'</button></header>'+
        '<div class="wscb" role="log"></div><form class="wscf" autocomplete="off"><div class="wsct"><button type="button" class="rt" aria-pressed="false"></button><button type="button" class="wsatb"></button><button type="button" class="wsmic"></button><div class="wsachip" hidden><span></span><button type="button" aria-label="Remove">&times;</button></div></div><textarea rows="1" enterkeyhint="send"></textarea><button type="submit" class="go">'+wsSvg(WSIC.send,true)+'</button></form>';
      box.querySelector(".x").onclick=function(){wsChatClose();};
      box.querySelector(".cd").onclick=function(){try{focus(code);}catch(e){}};
      box.querySelector(".rt").onclick=function(){WSH.route[code]=WSH.route[code]==="karsa"?"direct":"karsa";wsChatRender(true);};
      box.querySelector(".wscf").addEventListener("submit",wsChatSend);
      try{var wsf=box.querySelector(".wscf");wsvMic(wsf.querySelector(".wsmic"),wsf.querySelector("textarea"));var wsat=wsvAttach(wsf.querySelector(".wsatb"),"agent:"+code,wsf.querySelector(".wsachip"));wsvTextarea(wsf.querySelector("textarea"),wsf,function(file){wsat.add(file);});wsf.querySelector(".wsachip button").setAttribute("aria-label",L("Remove the file","شيل الملف"));}catch(e){}
      box.querySelector(".wscf textarea").addEventListener("keydown",function(e){e.stopPropagation();if(e.key==="Escape")this.blur();});}
    var av=box.querySelector(".wsch .wsav");av.className="wsav sm s-"+st;av.querySelector("b").textContent=code;av.setAttribute("data-c",code);
    try{avChatRendered(box,code);}catch(_){}   // 24 Nov talking avatar (53-agent-avatar.js)
    box.querySelector(".tt b").textContent=wsName(code);
    box.querySelector(".tt small").textContent=[wsRole(code),L(WSST[st][0],WSST[st][1]),st==="idle"?"":wsTime(a)].filter(Boolean).join("  ·  ");
    box.setAttribute("aria-label",L("Chat with ","شات مع ")+wsName(code));
    box.querySelector(".x").setAttribute("aria-label",L("Close","اقفل"));box.querySelector(".cd").setAttribute("aria-label",L("Open the agent card","افتح كارت الـ agent"));box.querySelector(".cd").title=L("Agent card","كارت الـ agent");
    box.querySelector(".go").setAttribute("aria-label",L("Send","ابعت"));
    var karsa=!q&&(code==="KR"||WSH.route[code]==="karsa"),rt=box.querySelector(".rt");
    rt.textContent=q?L("Answer","إجابة"):karsa?L("Via Karsa","عن طريق كارسا"):L("Direct","مباشر");rt.setAttribute("aria-pressed",karsa?"true":"false");rt.disabled=q||code==="KR";
    rt.title=L("Switch between a direct task and a brief through Karsa","بدّل بين مهمة مباشرة و brief عن طريق كارسا");
    // short on purpose: the field is about 150px wide inside the 320px chat, and the route button beside it already says Direct or Via Karsa
    var ci=box.querySelector(".wscf textarea"),ph=q?L("Your answer","إجابتك"):L("Message ","رسالة لـ ")+wsName(code);
    if(document.activeElement!==ci||!ci.placeholder)ci.placeholder=ph;ci.setAttribute("aria-label",ph);
    var busy=it?(WSH.busy[it.chainId]||""):"";
    var sig=[code,st,a.out.length,a.peek,a.q.length,a.files.length,a.thread.length,wsHGet(code).length,WSH.histAll[code]?1:0,a.receipt,it?it.chainId+":"+g.kind+":"+busy:"",LANG,JSON.stringify(WSH.upOpen[code]||{})].join("|");
    if(sig===WSH.chatSig&&!force)return;WSH.chatSig=sig;
    var cb=box.querySelector(".wscb");cb.innerHTML="";
    var task=wsHead(a.task,180);if(task){var tk=wsEl("div","wsk");tk.append(wsEl("em",null,L("TASK","المهمة")),wsEl("span",null,task));cb.append(tk);}
    // upstream: chips only, each opens on tap
    var ch=WSH.chains[a.chain],ups=ch?ch.codes.slice(0,Math.max(0,ch.codes.indexOf(code))):[],uo=WSH.upOpen[code]||{};
    if(ups.length){var cr=wsEl("div","wschips");cr.append(wsEl("em",null,L("UPSTREAM","اللي قبله")));
      ups.forEach(function(u){var c=wsEl("button","wschip"+(uo[u]?" on":""),u);c.type="button";c.title=wsName(u);c.setAttribute("aria-expanded",uo[u]?"true":"false");
        c.onclick=function(){var o=WSH.upOpen[code]||(WSH.upOpen[code]={});o[u]=!o[u];wsChatRender(true);};cr.append(c);});cb.append(cr);
      ups.forEach(function(u){if(!uo[u])return;var ua=WSH.ag[u],bx=wsEl("div","wsup");bx.append(wsEl("b",null,wsName(u)+(ua&&ua.receipt?"  ·  "+ua.receipt:"")),wsEl("p",null,ua&&ua.out?wsLines(ua.out,3):L("No output recorded on this screen yet.","مفيش ناتج متسجل على الشاشة دي لسه.")));cb.append(bx);});}
    // full history, both sides, kept across reloads (localStorage). The newest line is at the bottom.
    if(a.out&&!wsHGet(code).length)wsHAdd(code,"ag",a.out,st==="blocked"?"blocked":"done",{rc:a.receipt});
    var hl=wsHGet(code),HN=40,showAll=!!WSH.histAll[code];
    if(q&&hl.length&&hl[hl.length-1].how==="ask")hl=hl.slice(0,-1);   // the live question block above already shows it
    if(hl.length>HN&&!showAll){var mo=wsEl("button","wslk",L("Show "+(hl.length-HN)+" earlier messages","اعرض "+(hl.length-HN)+" رسالة أقدم"));mo.type="button";mo.onclick=function(){WSH.histAll[code]=true;wsChatRender(true);};cb.append(mo);}
    var hvis=showAll?hl:hl.slice(-HN);
    hvis.forEach(function(m,ix){var when=m.ts?new Date(m.ts).toLocaleString(LANG==="ar"?"ar-EG":"en-GB",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):"";
      if(m.r==="me"){var ln=wsEl("div","wsme");ln.append(wsEl("em",null,L("YOU","إنت")),wsEl("span",null,m.t),
        wsEl("small",null,(when?when+"  ·  ":"")+(m.how==="answer"?L("Sent to the brain as your answer","اتبعتت للـ brain كإجابة"):m.how==="karsa"?L("Sent to Karsa as a brief","اتبعتت لكارسا كـ brief"):m.how==="chain"?L("Sent to the brain as a chain","اتبعتت للـ brain كسلسلة"):m.how==="mirror"?(L("Mirrored from ","متزامنة من ")+(m.ui==="room2d"?"2D room":m.ui==="stage2d"?"2D stage":"another stage")+" → @"+(m.target||code)):L("Sent to the brain as a new task","اتبعتت للـ brain كمهمة جديدة"))));cb.append(ln);}
      else{var bad=m.how==="blocked",ob=wsEl("div","wsd"+(bad?" bad":""));
        ob.append(wsEl("em",null,(bad?L("BLOCKED","واقف"):m.how==="ask"?L("ASKED YOU","سألك"):wsName(code).toUpperCase())+(when?"  ·  "+when:"")));
        var full=wsTrim(m.t),od=wsEl("div","md");   // 28 Nov 2026 (BN): the same reply line + designed card the backstage room shows, from the one shared renderer (vendor/viz/viz.js)
        if(window.HAMZA_VIZ){od.innerHTML=HAMZA_VIZ.replyHTML(full,code,{at:m.ts,meta:{name:wsName(code),role:wsRole(code)}});}else od.innerHTML=hqMd(full.slice(0,1400));ob.append(od);
        (function(txt){var cp=wsEl("button","wscopy",L("Copy","نسخ"));cp.type="button";cp.title=L("Copy this reply","انسخ الرد");cp.onclick=function(ev){ev.stopPropagation();var done=function(){cp.textContent=L("Copied","اتنسخ");setTimeout(function(){cp.textContent=L("Copy","نسخ");},1400);};
          try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(done,function(){wsCopyFb(txt);done();});return;}}catch(_){}wsCopyFb(txt);done();};ob.append(cp);})(full);
        if(full.length>1400&&ix===hvis.length-1){var fb2=wsEl("button","wslk",L("Open the full output","افتح الناتج كله"));fb2.type="button";fb2.onclick=function(){var fl=(WSH.ag[code]&&WSH.ag[code].files)||[],pick=null,i;
          for(i=fl.length-1;i>=0;i--){if(/\.(md|html|txt|json)$/i.test(String(fl[i]))){pick=fl[i];break;}}
          if(!pick&&fl.length)pick=fl[fl.length-1];
          if(pick){wsOpenFile({name:String(pick).split("/").pop(),path:pick});return;}
          try{focus(code);}catch(e){}};ob.append(fb2);}
        cb.append(ob);}});
    // the latest delta only
    var qtxt=q?String((it.q&&(it.q.full||it.q.question))||g.question||a.q||""):(st==="asking"?a.q:"");
    if(qtxt){var qb=wsEl("div","wsd ask");qb.append(wsEl("em",null,L("ASKS YOU","بيسألك")));var qd=wsEl("div","md");qd.innerHTML=hqMd(wsTrim(qtxt).slice(0,1800));qb.append(qd);cb.append(qb);}
    else if(st==="working"&&a.peek){var pb=wsEl("div","wsd peek");pb.append(wsEl("em",null,L("NOW","دلوقتي")),wsEl("p",null,String(a.peek).slice(0,400)));cb.append(pb);}
    if(a.receipt||a.files.length){var fr=wsEl("div","wsfiles");if(a.receipt)fr.append(wsEl("span","wsrc",L("Receipt ","إيصال ")+a.receipt));
      a.files.slice(-4).forEach(function(p){var nm=String(p).split("/").pop(),fb=wsEl("button","wschip",nm);fb.type="button";fb.title=p;fb.onclick=function(){wsOpenFile({name:nm,path:p});};fr.append(fb);});cb.append(fr);}
    // an approval that waits on this agent's work: decided here, by Tarek's own click only
    if(it&&!q){var dr=wsEl("div","wsdec");dr.append(wsEl("em",null,busy?(busy==="approve"?L("APPROVE SENT. WAITING FOR THE BRAIN.","الموافقة اتبعتت. مستني الـ brain."):L("SEND BACK SENT. WAITING FOR THE BRAIN.","الترجيع اتبعت. مستني الـ brain.")):L("WAITING FOR YOUR APPROVAL","مستني موافقتك")));
      // v1.51 single approval pipeline (Banna): this drawer no longer carries Approve / Send back. It points to the one unified review card, where Tarek's own click decides.
      if(!busy){var r1=wsEl("button","wsbtn",L("Open the review card","افتح كارت المراجعة")),rw=wsEl("div","row");r1.type="button";
        r1.onclick=function(){try{rvOpen(it.chainId);}catch(e){}};
        rw.append(r1);dr.append(rw);}cb.append(dr);}
    if(!cb.firstChild)cb.append(wsEl("p","wsempty",L("Nothing from ","مفيش حاجة من ")+wsName(code)+L(" on this screen yet. Write below to start."," على الشاشة دي لسه. اكتب تحت عشان تبدأ.")));
    cb.scrollTop=cb.scrollHeight;}
  try{if(window.HAMZA_VIZ&&HAMZA_VIZ.ready)HAMZA_VIZ.ready.then(function(){WSH.chatSig="";if(WSH.open)wsChatRender(true);});}catch(_){}
  function wsChatSend(ev){ev.preventDefault();var code=WSH.open,box=$("wsChat");if(!code||!box)return;var inp=box.querySelector(".wscf textarea"),t=inp.value.trim();if(!t&&!WSV.pend["agent:"+code])return;
    if(!wsOnline()){wsOff();return;}
    var att=wsvTake("agent:"+code);if(att===false)return;wsvMicStop();   // a file still being read waits; the mic stops on send
    if(att){send({type:"hamza_text",text:t?"For "+wsName(code)+": "+t:"For "+wsName(code)+": file attached",attachment:{name:att.name,type:att.type,data:att.data,text:att.text}});t=wsvTaskText(t,att);}   // the file is saved on the Mac, and its words go to the agent
    var a=wsAg(code),it=wsItemFor(code),q=it&&(it.gate||{}).kind==="question";
    if(q&&it.q&&it.q.id!=null){if(ev.isTrusted===false)return;send({type:"answer",id:it.q.id,text:t}); wsTPush(a,{t:t.length>4000?t.slice(0,4000)+"…":t,how:"answer"});}
    else if(code==="KR"){send({type:"brief",task:t,_chat:{mode:"agent",targetCode:"KR",sender:"39"}}); wsTPush(a,{t:t.length>4000?t.slice(0,4000)+"…":t,how:"karsa"});}
    else if(WSH.route[code]==="karsa"){send({type:"brief",task:"For "+wsName(code)+": "+t,_chat:{mode:"agent",targetCode:code,sender:"39"}}); wsTPush(a,{t:t.length>4000?t.slice(0,4000)+"…":t,how:"karsa"});}
    else{send({agentCode:code,task:t,_chat:{mode:"agent",targetCode:code,sender:"39"}}); wsTPush(a,{t:t.length>4000?t.slice(0,4000)+"…":t,how:"direct"});}
    inp.value="";try{wsvGrow(inp);}catch(_){}userInput();wsChatRender(true);}
  // the one door for a decision from the HUD. A synthetic click (Hamza's press, a camera pinch) is refused.
  function wsDecide(it,what,note,ev){if(!ev||ev.isTrusted===false)return false;if(!it||!it.chainId||WSH.busy[it.chainId])return false;if(!wsOnline()){wsOff();return false;}
    if(what==="approve")send({type:"decision",chainId:it.chainId,decision:"approve",mailTo:""});
    else{note=String(note||"").trim();if(!note)return false;send({type:"decision",chainId:it.chainId,decision:"send_back",note:note});}
    var id=it.chainId;WSH.busy[id]=what;setTimeout(function(){if(WSH.busy[id]){delete WSH.busy[id];wsBRender(true);if(WSH.open)wsChatRender(true);}},15000);return true;}

  /* ---------- Zone B: the decision card ---------- */
  function wsBItems(){var out=[];(RW.items||[]).forEach(function(it){out.push({kind:(it.gate||{}).kind==="question"?"question":"approval",it:it,key:"r:"+it.chainId+":"+((it.q&&it.q.id)||"")});});
    WSH.local.forEach(function(x){out.push({kind:x.kind,loc:x,key:"l:"+x.kind+":"+x.code+":"+x.at});});return out;}
  function wsBAge(B,items){var em=B.querySelector(".wsbp em");if(!em)return;var t=0;items.forEach(function(x){var w=x.it&&x.it.waiting_since?new Date(x.it.waiting_since).getTime():(x.loc?x.loc.at:0);if(w&&(!t||w<t))t=w;});
    // v1.5 Tarek, 21 Nov 2026: "10 3075m" was unreadable. The number is how many jobs need a decision; the time is how long the oldest
    // has waited, now as 2d 3h instead of raw minutes, with an icon for each and a plain tooltip.
    var mins=t?Math.max(0,Math.round((Date.now()-t)/60000)):0,short=!t?"":mins<60?mins+"m":mins<1440?Math.floor(mins/60)+"h "+(mins%60)+"m":Math.floor(mins/1440)+"d "+Math.floor((mins%1440)/60)+"h";
    var u=function(n,one,many,ar){return n+" "+L(n===1?one:many,ar);},hh=Math.floor(mins/60),mm=mins%60,dd=Math.floor(mins/1440),dh=Math.floor((mins%1440)/60);
    var long=!t?"":mins<60?u(mins,"minute","minutes","دقيقة"):mins<1440?u(hh,"hour","hours","ساعة")+(mm?" "+u(mm,"minute","minutes","دقيقة"):""):u(dd,"day","days","يوم")+(dh?" "+u(dh,"hour","hours","ساعة"):"");
    em.textContent=short;var n=items.length,p=B.querySelector(".wsbp");
    if(p){var tip=n+(n===1?L(" job needs your decision"," شغلانة محتاجة قرارك"):L(" jobs need your decision"," شغلانات محتاجة قرارك"))+(long?L(" · the oldest has waited "," · أقدمهم مستني بقاله ")+long:"");p.title=tip;p.setAttribute("aria-label",tip);}}
  // v1.51 (Banna): the one door to the unified review card. Every "Review" in the stage (28-review.js rvOpen) lands here. It opens the card on the asked chain; it never decides anything.
  window.WsReview={focus:function(chain){WSH.bfocus=String(chain||"");WSH.bmin=false;try{rwRefresh();}catch(e){}try{wsBRender(true);}catch(e){}return true;},count:function(){return wsBItems().length;},current:function(){var c=wsBItems()[WSH.bi];return c&&c.it?c.it.chainId:null;}};
  function wsBOpen(chain){var B=$("wsB");if(!B)return false;try{rwRefresh();}catch(e){}
    if(innerWidth<=768){
      try{if(typeof wsmClearSurface==="undefined"&&window.WsMobile){} }catch(e){}
      try{var eh=$("envph");if(eh)eh.classList.remove("show");}catch(e){}
      try{var ehud=$("envhud");if(ehud)ehud.classList.remove("show");}catch(e){}
      try{Object.keys(MW).forEach(function(k){MW[k].sheetOpen=false;});mwLayout();}catch(e){}
      try{MPDEF.forEach(function(d){if(MP[d.id]&&MP[d.id].open)mpOpen(d.id,false);});}catch(e){}
      try{wsK(false);}catch(e){}
      try{if(typeof WsmToast==="function")WsmToast(L("Handoff opened","تم فتح التسليم"));}catch(e){}
    }
    var items=wsBItems(),k=chain?items.findIndex(function(x){return x.it&&x.it.chainId===chain;}):-1;if(k>=0)WSH.bi=k;
    if(document.body.classList.contains("hqsheet"))try{Object.keys(HQ.st).forEach(function(q){hqClose(q);});}catch(e){}
    WSH.bmin=false;wsBRender(true);return true;}
  function wsBRender(force){var B=$("wsB");if(!B)return;var items=wsBItems(),n=items.length,keys=items.map(function(x){return x.key;});
    if(!WSH.bq){WSH.bq=1;try{var rq=new URLSearchParams(location.search).get("review");if(rq)WSH.bfocus=rq;}catch(e){}}   // v1.61 ?review=<chainId> opens that card
    var oi=B.querySelector(".rp input"),typing=!!(oi&&document.activeElement===oi&&oi.value),fresh=-1;
    keys.forEach(function(k,i){if(WSH.bkeys.indexOf(k)<0)fresh=i;});   // v1.61 the newest of a batch of new items comes forward (was the oldest)
    if(WSH.bfocus){var fk=keys.findIndex(function(k){return k.indexOf("r:"+WSH.bfocus+":")===0;});if(fk>=0){fresh=fk;WSH.bfocus="";}}
    if(fresh>=0){if(!typing)WSH.bi=fresh;if(WSH.bmin)B.classList.add("new");}   // v1.51: new work only lights the top-right "need you" pill. The review card opens when Tarek taps that pill (or Review), never by itself.
    WSH.bkeys=keys;if(WSH.bi>=n)WSH.bi=Math.max(0,n-1);
    B.classList.toggle("has",n>0);
    if(!n){if(B.firstChild){B.innerHTML="";WSH.bsig="";}return;}
    var cur=items[WSH.bi],it=cur.it,loc=cur.loc,busy=it?(WSH.busy[it.chainId]||""):"";
    var sig=[keys.join(","),WSH.bi,WSH.bmin?1:0,LANG,busy].join("|");
    if(sig===WSH.bsig&&!force){wsBAge(B,items);return;}WSH.bsig=sig;
    var keep=oi&&B.getAttribute("data-key")===cur.key?oi.value:"",hadFocus=!!(oi&&document.activeElement===oi);
    B.classList.toggle("min",WSH.bmin);B.setAttribute("data-key",cur.key);B.innerHTML="";
    var pill=wsEl("button","wsbp");pill.type="button";pill.innerHTML='<i></i><svg class="wsbic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><b></b><svg class="wsbic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 8v4.5l3 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><em></em>';    pill.querySelector("b").textContent=String(n);pill.setAttribute("aria-label",n+" "+(n===1?L("need you","محتاجك"):L("need you","محتاجينك")));
    pill.onclick=function(){if(document.body.classList.contains("hqsheet"))try{Object.keys(HQ.st).forEach(function(k){hqClose(k);});}catch(e){}WSH.bmin=!WSH.bmin;B.classList.remove("new");if(!WSH.bmin&&WSH.open)wsChatClose();wsBRender(true);};B.append(pill);   // the pill is the one switch for the one review card
    wsBAge(B,items);
    var code=it?wsOwner(it):loc.code,g=it?(it.gate||{}):{},a=code?WSH.ag[code]:null;
    var who=cur.kind==="question"?((it.q&&it.q.name)||g.agent||wsName(code)):(wsName(code)||L("The team","الفريق"));
    var card=wsEl("div","wsbc k-"+cur.kind);
    // v1.51 fixed-proportion column: pinned header + one-line title, scrollable body (.sc), pinned reply bar, pinned footer (pagination left, actions right). Nothing is ever clipped.
    card.innerHTML='<header><span class="wsav sm s-'+(cur.kind==="blocked"?"blocked":cur.kind==="eyes"?"done":"hold")+'">'+WSRING+'<b></b></span><div class="tt"><b></b><small></small></div><button type="button" class="wsi mn">'+wsSvg(WSIC.min)+'</button></header>'+
      '<h4></h4><div class="sc"><span class="kk"></span><div class="bd md"></div><div class="pv"></div></div><div class="rp"><input type="text"><button type="button" class="rs"></button></div><footer><div class="pg"><button type="button" class="pr">‹</button><span></span><button type="button" class="nx">›</button></div><div class="ac"></div></footer>';
    card.querySelector(".wsav b").textContent=code||cpInit(who);card.querySelector(".tt b").textContent=who;
    var idl=(it&&it.project)||"";if(!idl&&a&&a.project)idl=a.project;card.querySelector(".tt small").textContent=idl?L("Client: ","العميل: ")+idl:L("Internal","داخلي");if(it)card.querySelector(".tt").title=String(it.chainId||"");
    card.querySelector(".kk").textContent=({approval:L("FOR YOUR APPROVAL","للموافقة"),question:L("NEEDS YOUR ANSWER","محتاج إجابتك"),blocked:L("BLOCKED","واقف"),eyes:L("NEEDS TAREK'S EYES","محتاج عين طارق")})[cur.kind]+
      (it&&it.revision?"  ·  "+L("revision ","تعديل ")+it.revision:"")+(it&&it.project?"  ·  "+it.project:"");
    card.querySelector("h4").textContent=wsClean(it?wsHead(cur.kind==="question"&&it.q&&it.q.task?it.q.task:it.task,150):wsHead(a?a.task:"",150));
    if(!card.querySelector("h4").textContent)card.querySelector("h4").style.display="none";
    var txt="";if(cur.kind==="question")txt=String((it.q&&(it.q.full||it.q.question))||g.question||"");
    else if(cur.kind==="approval"){var dn=(it.steps||[]).filter(function(s){return s.state==="done";}),ls=dn[dn.length-1];txt=ls&&ls.headline?ls.name+": "+ls.headline:"";
      if(a&&a.out&&wsTrim(a.out)&&txt.indexOf(wsTrim(a.out).slice(0,60))<0)txt=(txt?txt+"\n\n":"")+wsTrim(a.out);}   // v1.51: the agent's full message, not a one-line stub
    else txt=loc.text||"";
    var bd=card.querySelector(".bd");if(txt)bd.innerHTML=hqMd(wsClean(wsTrim(txt)).slice(0,12000));else bd.style.display="none";   // the body scrolls; nothing is cut at 700 characters any more
    // what to look at: the real page, the real file, inside the stage's own viewer frame
    var pv=card.querySelector(".pv");function addPv(label,fn){var x=wsEl("button","wsbtn sm",label);x.type="button";x.onclick=function(ev){ev.stopPropagation();fn();};pv.append(x);}
    if(it){var sp=(it.steps||[]).filter(function(s){return s.pdf;}),lp=sp[sp.length-1];
      if(lp)addPv(L("Open preview","افتح المعاينة"),function(){wsOpenFile({name:String(lp.n).padStart(2,"0")+"-"+lp.name+".pdf",url:lp.pdf});});
      if(it.deck&&it.deck.pdf)addPv(L("Open deck","افتح الديك"),function(){wsOpenFile({name:"deck.pdf",url:it.deck.pdf});});}
    var hf=loc&&loc.file?loc.file:wsHtmlIn(code,txt+"\n"+(a?a.out:"")),openFn=null;
    if(hf)openFn=function(){wsOpenFile(hf);};
    else if(lp)openFn=function(){wsOpenFile({name:String(lp.n).padStart(2,"0")+"-"+lp.name+".pdf",url:lp.pdf});};
    else if(it&&it.deck&&it.deck.pdf)openFn=function(){wsOpenFile({name:"deck.pdf",url:it.deck.pdf});};
    // v2.1 the visual comes first: a 16:9 frame of the real deliverable, tap opens it in the viewer. No frame, no decision buttons.
    var pvf=null,pvPick=wsPvPick(a,hf,typeof lp!=="undefined"?lp:null,it);
    if(pvPick){if(!openFn)openFn=function(){wsOpenFile(pvPick);};pvf=wsPvFrame(pvPick,openFn,wsClean(card.querySelector("h4").textContent)||pvPick.name);}
    if(!pvf){var ph=wsEl("div","wspvf none");ph.innerHTML="<span></span>";ph.firstChild.textContent=L("No visual attached yet. Approve and Send back wait for a picture.","مفيش صورة للمراجعة لسه. الموافقة والترجيع مستنيين الصورة.");pvf=ph;}
    card.querySelector(".sc").insertBefore(pvf,card.querySelector(".sc .kk").nextSibling);
    var hasPv=!pvf.classList.contains("none");
    var inp=card.querySelector(".rp input"),rs=card.querySelector(".rp .rs"),ac=card.querySelector(".ac");inp.addEventListener("keydown",function(e){e.stopPropagation();if(e.key==="Escape")inp.blur();if(e.key==="Enter"&&e.isTrusted!==false){e.preventDefault();rs.click();}});
    rs.textContent=L("Send","ابعت");
    function addAc(label,cls,fn){var x=wsEl("button","wsbtn"+(cls?" "+cls:""),label);x.type="button";x.onclick=fn;ac.append(x);}
    function dropLocal(){WSH.local=WSH.local.filter(function(x){return x!==loc;});wsBRender(true);}
    function nextOrMin(){if(WSH.bi<n-1)WSH.bi++;else WSH.bmin=true;wsBRender(true);}
    // v1.51 direct reply: a plain message to the agent (or the answer, when the agent asked a question). It never approves anything.
    rs.onclick=function(ev){if(ev&&ev.isTrusted===false)return;var v=inp.value.trim();if(!v){inp.focus();return;}if(!wsOnline()){wsOff();return;}
      if(cur.kind==="question"&&it&&it.q&&it.q.id!=null){send({type:"answer",id:it.q.id,text:v});var qid=it.chainId;WSH.busy[qid]="answer";setTimeout(function(){if(WSH.busy[qid]==="answer"){delete WSH.busy[qid];wsBRender(true);}},15000);if(code)wsTPush(wsAg(code),{t:v,how:"answer"});}
      else if(code){send({agentCode:code,task:v,_chat:{mode:"agent",targetCode:code,sender:"39"}});wsTPush(wsAg(code),{t:v,how:"direct"});toast(L("Sent to ","اتبعتت لـ ")+who);}
      else{toast(L("No agent to reply to on this card.","مفيش agent يتردّ عليه في الكارت ده."));return;}
      inp.value="";inp.placeholder=L("Sent. Reply again or decide below.","اتبعتت. رد تاني أو قرّر تحت.");wsBRender(true);};
    inp.placeholder=cur.kind==="question"?L("Type your answer to ","اكتب إجابتك لـ ")+who:L("Reply to ","رد على ")+who+(cur.kind==="approval"?L(" (or write the note for Send back)"," (أو اكتب ملاحظة الترجيع)"):"");
    if(openFn)addAc(L("Open file","افتح الملف"),"",openFn);
    if(busy){card.querySelector(".rp").style.display="none";ac.append(wsEl("span","wswait",busy==="approve"?L("Approve sent. Waiting for the brain to confirm.","الموافقة اتبعتت. مستني تأكيد الـ brain."):busy==="answer"?L("Answer sent. Waiting for the brain to confirm.","الإجابة اتبعتت. مستني تأكيد الـ brain."):L("Send back sent. Waiting for the brain to confirm.","الترجيع اتبعت. مستني تأكيد الـ brain.")));}
    else{addAc(L("Mark as seen","شفته"),"",function(){if(loc)dropLocal();else nextOrMin();});   // a server item is only set aside here; it stays waiting until decided
      if(cur.kind==="approval"&&hasPv){
        addAc(L("Send back","رجّعه"),"",function(ev){var v=inp.value.trim();if(!v){inp.focus();inp.placeholder=L("Write the note first, then press Send back","اكتب الملاحظة الأول وبعدين دوس رجّعه");return;}if(wsDecide(it,"send_back",v,ev)){wsBRender(true);if(WSH.open)wsChatRender(true);}});
        addAc(L("Approve","وافق"),"ok",function(ev){if(wsDecide(it,"approve","",ev)){wsBRender(true);if(WSH.open)wsChatRender(true);}});}}
    var ft=card.querySelector("footer");ft.querySelector(".pg span").textContent=(WSH.bi+1)+" / "+n;ft.querySelector(".pr").disabled=WSH.bi<=0;ft.querySelector(".nx").disabled=WSH.bi>=n-1;   // always shown, "1 / 1" included
      ft.querySelector(".pr").setAttribute("aria-label",L("Previous","اللي قبله"));ft.querySelector(".nx").setAttribute("aria-label",L("Next","اللي بعده"));
      ft.querySelector(".pr").onclick=function(){WSH.bi=Math.max(0,WSH.bi-1);wsBRender(true);};ft.querySelector(".nx").onclick=function(){WSH.bi=Math.min(n-1,WSH.bi+1);wsBRender(true);};
    card.querySelector(".mn").setAttribute("aria-label",L("Minimise","صغّر"));card.querySelector(".mn").onclick=function(){WSH.bmin=true;wsBRender(true);};
    if(!WSH.bmin)B.append(card);
    if(keep)inp.value=keep;if(hadFocus&&!WSH.bmin)try{inp.focus({preventScroll:true});}catch(e){}}

  /* ---------- Zone D: the command bar ---------- */
  function wsAttHide(){var a=$("wsatt");if(a&&a.classList.contains("show")){a.classList.remove("show");$("wsplus").setAttribute("aria-expanded","false");}}
  function wsMentionHide(){var m=$("wsmen");if(m)m.classList.remove("show");WSH.mlist=[];}
  function wsMention(){var inp=$("wscmd"),box=$("wsmen"),pos=inp.selectionStart==null?inp.value.length:inp.selectionStart,m=inp.value.slice(0,pos).match(/(^|\s)@([^\s@]*)$/);
    if(!m){wsMentionHide();return;}var q=m[2].toLowerCase(),list=wsMenPool().filter(function(a){return wsMenMatch(a,q);});   // v1.39: the whole roster, no cap of six; the list scrolls
    if(!list.length){wsMentionHide();return;}WSH.msel=Math.min(WSH.msel,list.length-1);WSH.mlist=list;box.innerHTML="";
    list.forEach(function(a,i){var b=wsEl("button",i===WSH.msel?"on":"");b.type="button";b.setAttribute("role","option");b.setAttribute("aria-selected",i===WSH.msel?"true":"false");
      b.append(wsEl("b",null,a.code),wsEl("span",null,a.name),wsEl("small",null,a.role||""));b.onmousedown=function(ev){ev.preventDefault();wsMentionPick(a);};b.onclick=function(ev){ev.preventDefault();if(box.classList.contains("show"))wsMentionPick(a);};box.append(b);});   /* 27 Nov 2026 WS: onclick too, so the hand-gesture pinch (a real click) and a screen-reader activation pick the same row */
    box.classList.add("show");var sel=box.querySelector(".on");if(sel)try{box.scrollTop=Math.max(0,sel.offsetTop-box.clientHeight/2+sel.offsetHeight/2);}catch(e){}}
  /* 27 Nov 2026 WS: @mention front end. The list is the whole roster plus Hamza, filtered by code, name, alternate name or Arabic spelling (same folding as bnMentionKey).
     A chosen row inserts the name (spaces removed, so "@ElGenerator" reads as one mention); recognised mentions show as cobalt chips above the bar and unknown ones show dim, live as you type.
     Spoken "at Bilal" / "منشن بلبل" (dictation fires untrusted input events) is turned into "@Bilal". Nothing here sends or approves. */
  var WS_HZ={code:"HZ",name:"Hamza",role:"Master agent. Opens Hamza's own chat",aka:[]};
  function wsMenPool(){return [WS_HZ].concat(agents);}
  function wsMenMatch(a,q){if(!q)return true;var n=bnNorm(q),ar=(typeof BN_AR!=="undefined"&&BN_AR[a.code]||"").split(",");
    return [a.code,a.name].concat(a.aka||[],ar).some(function(w){return w&&bnNorm(w).indexOf(n)===0;});}
  function wsMenName(a){return a.code==="HZ"?"Hamza":String(a.name||a.code).replace(/\s+/g,"");}
  function wsMentionPick(a){if(!a)return;var inp=$("wscmd"),pos=inp.selectionStart==null?inp.value.length:inp.selectionStart,before=inp.value.slice(0,pos).replace(/@([^\s@]*)$/,"@"+wsMenName(a)+" "),after=inp.value.slice(pos);
    inp.value=before+after;inp.focus();try{inp.setSelectionRange(before.length,before.length);}catch(e){}wsMentionHide();wsMenChips();try{wsxSnd("tap");wsxHap(8);}catch(e){}}
  function wsMenChips(){var inp=$("wscmd"),D=$("wsD");if(!inp||!D)return;var r=$("wsmchips");if(!r){r=document.createElement("div");r.id="wsmchips";r.setAttribute("aria-label","Mentioned agents");D.insertBefore(r,D.firstChild);}
    var seen={},out=[];String(inp.value||"").replace(/(^|[\s,،;(])@([^\s@,،;:]+)/g,function(_,p,nm){nm=nm.replace(/[.!?؟]+$/,"");if(!nm)return "";var k=bnMentionKey(nm)||findCode(nm);var id=k||("?"+nm.toLowerCase());if(seen[id])return "";seen[id]=1;out.push({k:k,nm:nm});return "";});
    r.innerHTML="";out.forEach(function(o){var a=o.k==="HZ"?WS_HZ:agents.filter(function(x){return x.code===o.k;})[0],c=wsEl("span",o.k?"ok":"no");c.setAttribute("title",o.k?(a?a.name:o.k):L("No agent called ","مفيش agent اسمه ")+o.nm);
      if(o.k){c.append(wsEl("b",null,o.k),wsEl("i",null,a?a.name:o.nm));}else c.append(wsEl("b",null,"@"),wsEl("i",null,o.nm));r.append(c);});
    r.classList.toggle("has",out.length>0);}
  function wsMenSpoken(inp){var v=inp.value,w=v.replace(/(^|\s)(?:at|mention|منشن|اتش)\s+([^\s@]+)/gi,function(m,p,nm){var k=bnMentionKey(nm);if(!k)return m;var a=k==="HZ"?WS_HZ:agents.filter(function(x){return x.code===k;})[0];return a?p+"@"+wsMenName(a):m;});if(w!==v)inp.value=w;}
  /* v1.36 SR-04a (Tarek's live prompt, 18 Nov 2026): any number of @mentions in one prompt. Every named agent gets the task directly
     and at the same time, as its own task; its receipt is the one the brain returns for that task, never one made up here.
     A name typed twice counts once. An unknown handle is never dropped: it is named as not sent and stays in the bar to be corrected.
     "@karsa ..." is still a brief. Text with no leading @ still goes to Hamza. An ordered chain is still there: brief Karsa.
     Nothing in here approves, sends out or publishes: it only starts tasks. Approve, Send back and Send answer keep their own doors. */
  /* v1.36.1 (Wasla, 18 Nov 2026): the Arabic "and" is written joined to the next word ("@BL و@FK"), so the space after it is optional.
     Before this, the second name was read as task text and only the first agent was tasked, with no notice. */
  function wsCmdParse(t){var m=String(t||"").match(/^((?:(?:and\s+|&\s*|و\s*)?@[^\s@,،;:]+[\s,،;]*)+)([\s\S]*)$/i);if(!m)return wsxParseAny(t);
    var codes=[],bad=[];m[1].replace(/@([^\s@,،;:]+)/g,function(_,nm){nm=nm.replace(/[.!?؟]+$/,"");if(!nm)return "";
      var k=/^(karsa|kr|كارسا)$/i.test(nm)?"KR":(bnMentionKey(nm)||findCode(nm));
      if(k){if(codes.indexOf(k)<0)codes.push(k);}else if(bad.indexOf(nm)<0)bad.push(nm);return "";});
    var r2=m[2].replace(/^[:\-\s]+/,"").trim(),x2=wsxParseAny(r2);   // v1.39: names later in the same prompt count too
    if(x2){x2.codes.forEach(function(k){if(codes.indexOf(k)<0)codes.push(k);});r2=x2.rest;}
    return {codes:codes,bad:bad,rest:r2};}
  /* any file from the "+" menu opens a direct chat, never Hamza's widget. Target: the one agent @-named in the bar, else the chat already open, else Karsa. */
  function wsFilePick(){var fi=$("wsfile");if(!fi){fi=document.createElement("input");fi.type="file";fi.id="wsfile";fi.hidden=true;fi.setAttribute("aria-hidden","true");document.body.append(fi);
      fi.onchange=function(){var f=fi.files&&fi.files[0];fi.value="";if(f)wsFileTo(f);};}
    fi.click();}
  function wsFileTo(f){var inp=$("wscmd"),p=null,code;try{p=wsCmdParse(inp.value.trim());}catch(e){}
    code=(p&&p.codes&&p.codes.length===1&&p.codes[0])||WSH.open||"KR";
    if(WSH.open!==code||!$("wsChat").classList.contains("show"))wsChatOpen(code);
    var add=WSV.add["agent:"+code];if(add)add(f);else toast(L("The chat is not ready. Try again.","الشات مش جاهز. جرّب تاني."));
    var ci=$("wsChat").querySelector(".wscf textarea");if(ci)setTimeout(function(){try{ci.focus();}catch(e){}},60);}
  function wsBarGrow(){var t=$("wscmd"),d=$("wsD");if(!t||!d)return;t.style.setProperty("height","auto","important");var mx=Math.max(96,Math.round(innerHeight*.3)),h=Math.min(t.scrollHeight,mx),multi=h>t.clientHeight+2||t.value.indexOf("\n")>=0||h>44;
    t.style.setProperty("height",h+"px","important");t.style.overflowY=t.scrollHeight>mx?"auto":"hidden";d.classList.toggle("wsgrow",multi&&h>44);if(!t.value){t.style.removeProperty("height");d.classList.remove("wsgrow");}}
  function wsCmdSubmit(){var inp=$("wscmd"),t=inp.value.trim();setTimeout(wsBarGrow,0);if(!t)return;wsMentionHide();userInput();
    try{var wsc=window.HamzaScene&&HamzaScene.parse(t);if(wsc){inp.value="";HamzaScene.set(wsc);return;}}catch(_){}   // v1.47: typed scene commands
    var p=wsCmdParse(t);
    if(!p){inp.value="";try{hzSubmit(t);}catch(e){toast(L("Hamza did not take that: ","همزة ما استلمش: ")+(e&&e.message||e));}return;}
    var codes=p.codes,bad=p.bad,rest=p.rest,badTxt=bad.map(function(b){return "@"+b;}).join(", ");
    if(codes.indexOf("HZ")>=0){codes=codes.filter(function(c){return c!=="HZ";});   // 27 Nov 2026 BN: @Hamza goes to Hamza's own chat, not the agent roster
      if(!codes.length&&!bad.length){inp.value="";try{hzSubmit(rest||"hi");}catch(e){toast(L("Hamza did not take that: ","همزة ما استلمش: ")+(e&&e.message||e));}return;}
      try{hzSubmit(rest||"hi");}catch(e){}}
    if(!codes.length){toast(L("Not sent. No agent called ","ما اتبعتش. مفيش agent اسمه ")+badTxt+L(". Type @ to see the crew.",". اكتب @ عشان تشوف الفريق."));return;}
    if(!rest){if(codes.length===1&&!bad.length){inp.value="";wsChatOpen(codes[0]);var ci=$("wsChat").querySelector(".wscf textarea");if(ci)try{ci.focus();}catch(e){}}else toast(L("Nothing sent yet. Add the task after the names.","لسه ما اتبعتش حاجة. اكتب المهمة بعد الأسماء."));return;}
    if(!wsOnline()){wsOff();return;}
    var now=Date.now();
    codes.forEach(function(c){var a=wsAg(c);
      if(c==="KR"){send({type:"brief",task:rest,_chat:{mode:"agent",targetCode:"KR",sender:"39"}}); wsTPush(a,{t:rest,how:"karsa"});}
      else{send({agentCode:c,task:rest,_chat:{mode:"agent",targetCode:c,sender:"39"}}); wsTPush(a,{t:rest,how:"direct"});}
      // Zone C: the avatar shows at once. An agent already working, asking or waiting on Tarek keeps its true state.
      if(a.state!=="working"&&a.state!=="asking"&&a.state!=="hold"){a.state="queued";a.since=now;a.sentAt=now;a.end=0;a.task=rest;a.out="";a.peek="";a.q="";a.files=[];a.receipt="";a.chain="";a.roll=false;}});
    WSH.csig="";wsDockRender();
    try{wsxSnd("send");wsxHap(12);WSX.sent=wsxSentN();}catch(_){}   // v1.42: the send tick, once, whatever the number of agents
    if(codes.length===1)wsChatOpen(codes[0]);
    if(codes.length>1||bad.length)toast(L("Sent to the brain for ","اتبعتت للـ brain لـ ")+codes.length+": "+codes.map(function(c){return wsName(c);}).join(", ")+
      (bad.length?L(". NOT SENT: ",". ما اتبعتش: ")+badTxt+L(" (no agent by that name). It is still in the bar: correct it and send again."," (مفيش agent بالاسم ده). لسه في الخانة: صلّحه وابعت تاني."):L(". Each one works on its own and returns its own receipt.",". كل واحد بيشتغل لوحده وبيرجّع إيصاله.")));
    inp.value=bad.length?bad.map(function(b){return "@"+b;}).join(" ")+" "+rest:"";}

  /* ---------- Workspace (Cmd K): Projects, Task Board, Crew, Media, File Viewer in one tabbed frame ---------- */
  /* the docked widgets: shown only inside the Workspace frame, one at a time, never beside an HQ panel */
  function wsWIs(k){return WSWK.indexOf(k)>=0;}
  function wsWMed(k){return k==="pfw"||k==="mdw";}   // WS Phase 0: the two media panels live on the viewport rail, not in the Workspace frame
  function wsWLive(k){try{if(k==="refs")return document.body.classList.contains("refson");var w=MW[k];if(w&&wsWMed(k)&&document.body.classList.contains("wdk-on"))return !w.hidden;return !!(w&&!w.hidden&&(!mwIsSheet()||w.sheetOpen));}catch(e){return false;}}
  function wsWOff(k){if(wsWMed(k)&&document.body.classList.contains("wdk-on"))return;try{if(k==="refs"){if(document.body.classList.contains("refson"))refsOpen(false);return;}
      var w=MW[k];if(!w)return;var was=wsWLive(k);if(w.big)mwBig(k,false);if(was)mwShow(k,false);if(was||!w.hidden||w.sheetOpen){w.hidden=true;w.sheetOpen=false;mwSave();mwLayout();}
      Array.prototype.forEach.call(w.el.querySelectorAll("video"),function(v){try{v.pause();}catch(e){}v.remove();});}catch(e){}}
  function wsWOn(k){try{Object.keys(HQ.st).forEach(function(x){if(HQ.st[x].open)hqClose(x);});}catch(e){}
    WSWK.forEach(function(x){if(x!==k)wsWOff(x);});WSH.kw=wsWMed(k)&&document.body.classList.contains("wdk-on")?"":k;
    try{if(k==="refs"){if(!document.body.classList.contains("refson"))refsOpen(true);}
      else{var w=MW[k];if(w){if(w.big)mwBig(k,false);w.moved=false;w.x=w.y=null;w.min=false;if(wsWLive(k))mwLayout();else{w.hidden=false;mwShow(k,true);}}}}catch(e){}}
  function wsWDrop(){if(!WSH.kw)return;var o=WSH.kw;WSH.kw="";wsWOff(o);}
  // opened from outside the Workspace (Hamza's voice, the F key, "put everything back"): take it into the frame
  function wsAdopt(){if(!WSH.on)return;var b=document.body;if(b.classList.contains("partner")||b.classList.contains("jyon")||b.classList.contains("refsfull"))return;
    var k="";WSWK.forEach(function(x){if(!k&&x!==WSH.kw&&!(wsWMed(x)&&b.classList.contains("wdk-on"))&&wsWLive(x))k=x;});if(!k)return;
    wsWOn(k);WSH.kat=Date.now();if(!WSH.kopen){WSH.kopen=true;WSH.kopenAt=Date.now();b.classList.add("wsk");$("wskb").setAttribute("aria-expanded","true");wsAttHide();}wsKSync();}
  function wsKSync(){var cur="",bd=document.body;try{HQORDER.forEach(function(k){if(HQ.st[k]&&HQ.st[k].open)cur=k;});}catch(e){}
    if(cur&&WSH.kw)wsWDrop();   // an HQ panel opened over a docked widget: the panel wins, the widget closes
    if(!cur&&!WSH.kw){var wsSk=lsGet("hamza.wsk");if(wsWMed(wsSk))cur=wsSk;}   // v1.46 a Media tab lives on the rail, so it counts as open
    if(!cur&&WSH.kw){if(wsWLive(WSH.kw))cur=WSH.kw;else WSH.kw="";}
    WSWK.forEach(function(k){bd.classList.toggle("wsk-"+k,WSH.kw===k);});
    var tab=cur==="project"?"projects":cur;
    document.querySelectorAll('#wsKt [role="tab"]').forEach(function(b){var on=b.getAttribute("data-k")===tab;b.classList.toggle("on",on);b.setAttribute("aria-selected",on?"true":"false");
      if(on&&b.scrollIntoView)try{b.scrollIntoView({block:"nearest",inline:"nearest"});}catch(e){}});return cur;}
  function wsKTab(k){if(!wsWIs(k)&&!HQDEF[k])k="projects";if(WSKT.some(function(x){return x[0]===k;}))lsSet("hamza.wsk",k);WSH.kat=Date.now();
    if(wsWIs(k))wsWOn(k);
    else{wsWDrop();try{if(k==="viewer")hqOpen(k,HQ.st.viewer?HQ.st.viewer.opts:{},"tarek");else hqOpen(k,null,"tarek");}catch(e){}}
    wsKSync();}
  // open the Workspace straight on one tab
  function wsKGo(k){if(!WSH.kopen){WSH.kopen=true;WSH.kopenAt=Date.now();document.body.classList.add("wsk");$("wskb").setAttribute("aria-expanded","true");wsAttHide();}wsKTab(k);}
  function wsK(on){if(on===undefined)on=!WSH.kopen;on=!!on;if(on===WSH.kopen)return;WSH.kopen=on;if(on)WSH.kopenAt=Date.now();document.body.classList.toggle("wsk",on);$("wskb").setAttribute("aria-expanded",on?"true":"false");
    var topMenu=$("wsmMenu");if(topMenu&&innerWidth>768)topMenu.setAttribute("aria-expanded",on?"true":"false");
    if(on){wsAttHide();WSH.kat=Date.now();var open="";try{HQORDER.forEach(function(k){if(HQ.st[k]&&HQ.st[k].open)open=k;});}catch(e){}
      if(open){try{hqPlace(open);}catch(e){}wsKSync();}else if(WSH.kw&&wsWLive(WSH.kw))wsKSync();else wsKTab(lsGet("hamza.wsk")||"projects");}
    else{$("wsKm").classList.remove("show");try{Object.keys(HQ.st).forEach(function(k){hqClose(k);});}catch(e){}wsWDrop();wsKSync();}}

  /* v1.35 boot (Wasla, 18 Nov 2026): the HUD used to get one try. If that try failed, body.wshud came off and the old footer,
     the LIVE box and the loose media widgets were back for the whole session, with no reason shown. Now a failed build is undone
     cleanly, tried again three times, and only then does the old stage return; boot.js shows the reason (WSH.why) on screen. */
  function wsBoot(){if(WSH.on)return true;WSH.tries=(WSH.tries||0)+1;
    try{wsBuild();}catch(e){WSH.why=String((e&&e.message)||e);try{console.warn("WS HUD build failed (try "+WSH.tries+").",e);}catch(_){}}
    if(WSH.on){try{document.body.classList.add("wshud");}catch(_){}}
    else{try{wsUnbuild();}catch(_){}}
    return WSH.on;}
  WSH.retry=wsBoot;
  try{window.__hamza=window.__hamza||{};window.__hamza.hud=WSH;}catch(e){}
  wsBoot();
  if(!WSH.on)[250,1000,2500].forEach(function(ms,i){setTimeout(function(){if(wsBoot()||i<2)return;
    try{document.body.classList.remove("wshud");document.body.classList.remove("wdk-on");}catch(e){}},ms);});   // stage.html sets the class up front; without the zones the old controls must come back

  /* ================= v1.39 WS TOUCH: hand trails, ripples, sound and haptics, mention unlock (Wasla, 18 Nov 2026) =================
     Tarek's standing order, 18 Nov 2026. Everything here is named wsx*. It adds feedback only: nothing approves, sends or publishes.
     1. Camera mode (Zone A, top left, key H): the hand cursor now sits above the HUD and leaves a short light trail; a pinch, a tap,
        a drag and a swipe each draw a ripple on one full-screen canvas (#wsxfx, pointer-events none). Reduced motion: no trail,
        one still ring that only fades.
     2. Web Audio: short tones for tap, pinch, release, drag, swipe, camera on and off, and a refused decision. They use the stage's
        own sound engine (09-sound.js) and its switch (Sound, in Workspace > More): sound off means silent and no vibration.
        navigator.vibrate is called where the browser has it (Android Chrome). iPhone, iPad and desktop Safari have no vibration
        API, so there the tone is the only feedback.
     3. Mentions: an @name anywhere in the prompt tasks that agent, not only at the start. Inside the text only an exact code or an
        exact name counts, so an Instagram handle or an e-mail address in a brief is left alone and stays in the task text. */
  var WSX={cv:null,g:null,w:0,h:0,pts:[],rip:[],raf:0,p:false,cool:0,dx:0,dy:0,dragAt:0,cam:null};
  var WSX_DECIDE="#wsB .ac button,#wsChat .wsdec .wsbtn:not(:first-child),#wsChat .wscf .go,#approve,#sendback";
  function wsxDecideEl(el){try{return !!(el&&el.closest&&el.closest(WSX_DECIDE));}catch(e){return false;}}
  function wsxScroller(el){var root=el&&el.closest?el.closest(".wsz,.mw,#refs,#acard,#wsKm"):null,n=0;if(!root)return null;
    while(el&&el!==document.body&&n++<10){if(el.scrollHeight>el.clientHeight+8){var o=getComputedStyle(el).overflowY;if(o==="auto"||o==="scroll")return el;}if(el===root)break;el=el.parentNode;}
    return null;}
  function wsxSwipe(dir){if(!WSH.on||!WSH.kopen)return false;var ks=WSKT.map(function(x){return x[0];}),on=document.querySelector('#wsKt [role="tab"].on'),i=on?ks.indexOf(on.getAttribute("data-k")):-1;
    i=i<0?0:(i+dir+ks.length)%ks.length;try{wsKTab(ks[i]);}catch(e){return false;}return true;}
  function wsxParseAny(t){var codes=[];
    var rest=String(t||"").replace(/(^|[\s(،,])@([^\s@,،;:)]+)/g,function(all,pre,nm){nm=nm.replace(/[.!?؟]+$/,"");var q=nm.toLowerCase(),k=null;if(!q)return all;
      if(/^(karsa|kr|كارسا)$/i.test(nm))k="KR";else if(/^(solver|ميزان)$/i.test(nm)&&agents.some(function(x){return x.code==="MZ";}))k="MZ";else{k=bnMentionKey(nm);}
      if(!k)return all;if(codes.indexOf(k)<0)codes.push(k);return all;});   // the name stays in the sentence, so the task still reads as it was written
    if(!codes.length)return null;
    return {codes:codes,bad:[],rest:rest.trim()};}
  /* ---- sound and haptics ---- */
  function wsxSnd(kind,dir,again){try{if(!soundOn)return;audioInit();if(!AC)return;
      // v1.41: the very first press used to be silent (the context was still asleep). It now plays once the context has woken; one retry only.
      if(AC.state!=="running"){if(!again)AC.resume().then(function(){wsxSnd(kind,dir,true);}).catch(function(){});return;}
      var t=AC.currentTime;
      if(kind==="palm"){tone(392,t,.14,"sine",.022);tone(588,t+.05,.16,"sine",.018);}else
      if(kind==="tap"){tone(1320,t,.06,"triangle",.045);tone(660,t,.08,"sine",.03);}
      else if(kind==="pinch"){tone(520,t,.07,"sine",.04);tone(780,t+.04,.08,"sine",.035);}
      else if(kind==="release"){tone(780,t,.06,"sine",.03);tone(520,t+.04,.09,"sine",.03);}
      else if(kind==="drag"){tone(300,t,.05,"sine",.014);}
      else if(kind==="on"){tone(440,t,.12,"sine",.05);tone(660,t+.08,.12,"sine",.05);tone(880,t+.16,.22,"sine",.045);}
      else if(kind==="off"){tone(880,t,.1,"sine",.045);tone(440,t+.08,.22,"sine",.045);}
      else if(kind==="deny"){tone(196,t,.16,"triangle",.05);tone(147,t+.09,.2,"triangle",.05);}
      // v1.42: send, and the state changes the stage had no sound for (a question, an answer taken, approved, sent back)
      else if(kind==="send"){tone(660,t,.05,"triangle",.04);tone(990,t+.045,.09,"sine",.04);}
      else if(kind==="ask"){tone(587,t,.1,"sine",.05);tone(784,t+.12,.16,"sine",.05);}
      else if(kind==="ok"){tone(523,t,.09,"sine",.045);tone(784,t+.07,.16,"sine",.045);}
      else if(kind==="back"){tone(440,t,.09,"sine",.045);tone(330,t+.08,.16,"sine",.045);}
      else if(kind==="swipe"){var o=AC.createOscillator(),g=AC.createGain(),f0=dir<0?1300:480,f1=dir<0?480:1300;o.type="sine";o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+.18);
        g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.045,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+.22);o.connect(g);g.connect(master);o.start(t);o.stop(t+.26);}
    }catch(e){}}
  function wsxHap(ms){try{if(!soundOn)return;   // v1.50: one haptics utility (bnHap, 37-bn-haptics.js): vibration where it exists, tactile audio where it does not
      if(typeof bnHap!=="undefined"&&bnHap){var m=Array.isArray(ms)?ms[0]:ms;bnHap[m<=8?"tap":m<=14?"pinch":m>=30?"error":"scene"]();return;}
      if(window.CerebroHaptic)window.CerebroHaptic.buzz(ms);else if(navigator.vibrate)navigator.vibrate(ms);}catch(e){}}
  /* ---- the effects canvas ---- */
  function wsxCanvas(){if(WSX.cv)return WSX.cv;var c=document.createElement("canvas");c.id="wsxfx";c.setAttribute("aria-hidden","true");document.body.append(c);WSX.cv=c;WSX.g=c.getContext("2d");wsxSize();addEventListener("resize",wsxSize);return c;}
  function wsxSize(){var c=WSX.cv;if(!c)return;var d=Math.min(2,window.devicePixelRatio||1);WSX.w=innerWidth;WSX.h=innerHeight;c.width=Math.round(WSX.w*d);c.height=Math.round(WSX.h*d);if(WSX.g)WSX.g.setTransform(d,0,0,d,0,0);}
  function wsxRipple(x,y,kind,dir){if(REDUCED)return;   // v1.42: reduced motion stops every ripple as well as the trail; the cursor's own pinch state and the tone still confirm
    wsxCanvas();if(WSX.rip.length>10)WSX.rip.shift();WSX.rip.push({x:x,y:y,k:kind,d:dir||0,t:performance.now()});wsxKick();}
  function wsxKick(){if(!WSX.raf)WSX.raf=requestAnimationFrame(wsxFrame);}
  function wsxFrame(now){WSX.raf=0;var on=false,has=false;try{on=!!HANDS;has=on&&hst.cx!=null;}catch(e){}
    if(has){var x=hst.cx,y=hst.cy;
      if(!REDUCED)WSX.pts.push({x:x,y:y,t:now,p:!!hst.p});
      var fresh=(hst.cool||0)>WSX.cool,msg=fresh?String(hst.coolMsg||""):"";if(fresh)WSX.cool=hst.cool;
      if(hst.p&&!WSX.p){wsxRipple(x,y,"pinch");wsxSnd("pinch");wsxHap(10);WSX.dx=x;WSX.dy=y;}
      else if(!hst.p&&WSX.p&&msg!=="tap")wsxSnd("release");
      if(msg==="tap"){wsxRipple(hst.x0,hst.y0,"tap");wsxSnd("tap");wsxHap(14);}
      else if(/^(next|previous)/.test(msg)){var dr=/^next/.test(msg)?1:-1;wsxRipple(x,y,"swipe",-dr);wsxSnd("swipe",dr);wsxHap(18);}
      else if(msg==="closed"||msg==="review open"||msg==="write your note"){wsxRipple(x,y,"tap");wsxSnd(msg==="closed"?"off":"tap");wsxHap(18);}
      else if(msg==="scroll"||msg==="tilt"){wsxRipple(x,y,"pinch");wsxSnd("swipe",1);wsxHap(14);}   // v1.42: the open-hand swipe up or down (17-hands.js)
      if(hst.p&&hst.moved&&now-WSX.dragAt>130&&Math.hypot(x-WSX.dx,y-WSX.dy)>36){WSX.dragAt=now;WSX.dx=x;WSX.dy=y;wsxSnd("drag");}
      // v1.41 open palm: one wide, slow ice ring when an open hand is first read (at most once every 1.5 s)
      var op=!hst.p&&!!(hst.palm&&hst.palm.length);if(op&&!WSX.op&&now-(WSX.opAt||0)>1500){WSX.opAt=now;wsxRipple(x,y,"palm");wsxSnd("palm");wsxHap(6);}WSX.op=op;
      WSX.p=!!hst.p;}
    else{WSX.p=false;WSX.op=false;}
    while(WSX.pts.length&&now-WSX.pts[0].t>420)WSX.pts.shift();
    while(WSX.rip.length&&now-WSX.rip[0].t>640)WSX.rip.shift();
    wsxDraw(now);
    if(on||WSX.rip.length||WSX.pts.length)wsxKick();else if(WSX.g)WSX.g.clearRect(0,0,WSX.w,WSX.h);}
  function wsxDraw(now){var g=WSX.g;if(!g){if(!WSX.pts.length&&!WSX.rip.length)return;wsxCanvas();g=WSX.g;if(!g)return;}
    g.clearRect(0,0,WSX.w,WSX.h);g.lineCap="round";g.lineJoin="round";
    var P=WSX.pts,i,a,b,k;
    for(i=1;i<P.length;i++){a=P[i-1];b=P[i];if(Math.hypot(b.x-a.x,b.y-a.y)>220)continue;   // a jump between hands is not a stroke
      k=Math.max(0,1-(now-b.t)/420);g.strokeStyle=b.p?"rgba(94,225,255,"+(.75*k).toFixed(3)+")":"rgba(180,221,255,"+(.42*k).toFixed(3)+")";g.lineWidth=(b.p?5:3)*k+.6;
      g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();}
    WSX.rip.forEach(function(r){var u=Math.min(1,Math.max(0,(now-r.t)/(r.k==="pinch"||r.k==="tap"?280:600))),e=1-Math.pow(1-u,3),al=1-u;if(al<=0)return;
      var r0=r.k==="pinch"?10:r.k==="palm"?26:14,r1=r.k==="pinch"?34:r.k==="swipe"?46:r.k==="palm"?78:58,rad=REDUCED?(r.k==="palm"?40:24):r0+(r1-r0)*e;
      g.lineWidth=r.k==="tap"?2:1.5;g.strokeStyle=(r.k==="palm"?"rgba(180,221,255,":"rgba(94,225,255,")+((r.k==="palm"?.6:.85)*al).toFixed(3)+")";g.beginPath();g.arc(r.x,r.y,rad,0,Math.PI*2);g.stroke();
      if(r.k==="tap"&&!REDUCED){g.strokeStyle="rgba(180,221,255,"+(.5*al).toFixed(3)+")";g.lineWidth=1;g.beginPath();g.arc(r.x,r.y,rad*.6,0,Math.PI*2);g.stroke();}
      if(r.k==="swipe"){var len=REDUCED?120:160*e,j;for(j=-1;j<=1;j++){g.strokeStyle="rgba(180,221,255,"+((j?.35:.7)*al).toFixed(3)+")";g.lineWidth=j?1:2;g.beginPath();g.moveTo(r.x,r.y+j*12);g.lineTo(r.x+r.d*len,r.y+j*12);g.stroke();}}});}
  /* ---- wiring: real presses on the HUD, and the camera state ---- */
  document.addEventListener("pointerdown",function(e){try{if(!WSH.on||e.isTrusted===false)return;var t=e.target,b=t&&t.closest?t.closest("button,[role=tab]"):null;
    if(!b||b.disabled||!b.closest(".wsz,#wsKm,#wsatt,#wsmen"))return;wsxSnd("tap");wsxHap(8);
    if(e.pointerType&&e.pointerType!=="mouse")wsxRipple(e.clientX,e.clientY,"tap");}catch(_){}},true);
  /* v1.41 (Wasla, 18 Nov 2026): the Zone A toggle names its three states (off / on, show a hand / on, hand tracked) in its tooltip and
     its label, and a refused start (no WebGL, a file:// page, no secure address) plays the "deny" tone instead of passing as a plain tap. */
  setInterval(function(){try{var on=!!HANDS,hb=$("handsb");if(hb){var s=on?(hb.classList.contains("track")?L("on, hand tracked","شغال، الإيد متتبعة"):L("on, show a hand","شغال، ورّي إيدك")):L("off","مقفول");
      hb.setAttribute("aria-pressed",on?"true":"false");hb.setAttribute("aria-label",L("Camera mode and hand tracking: ","وضع الكاميرا وتتبع الإيد: ")+s);hb.title=L("Camera and hand tracking (H): ","الكاميرا وتتبع الإيد (H): ")+s;}
    if(WSX.cam!==null&&WSX.cam!==on)wsxSnd(on?"on":"off");WSX.cam=on;if(on)wsxKick();wsxMuteSync();}catch(e){}},400);
  try{var wsxHb=$("handsb");if(wsxHb)wsxHb.addEventListener("click",function(){setTimeout(function(){try{var st=$("hstat");if(!HANDS&&st&&st.style.display==="block"&&st.textContent){wsxSnd("deny");wsxHap(30);}}catch(e){}},0);});}catch(e){}

  /* ================= v1.41 WS TOUCH 2: pointer and touch fallback, open palm, first-press sound (Wasla, 18 Nov 2026) =================
     Tarek's live prompt, 18 Nov 2026. Everything new here is named wsxp*. Feedback only: nothing approves, sends or publishes.
     While the camera is off (the default), the same effects canvas answers the finger, the pen and the mouse instead of the hand:
       touch or pen down on the stage    a small ring where it lands (HUD buttons keep their own tap ring and tone from v1.39)
       touch or pen drag (28px or more)  a short light trail, and a small ring where it lifts. Reduced motion: no trail.
       mouse press on a HUD control      a small ring under the pointer, with the v1.39 tap tone
     The canvas is 2D, so none of this needs WebGL. With the camera on, the hand effects from v1.39 run and this block stands down. */
  var WSXP={down:false,id:null,x:0,y:0,moved:false};
  function wsxpCamOff(){var on=false;try{on=!!HANDS;}catch(e){}return !on;}
  function wsxpQuiet(){var c=document.body.classList;return !WSH.on||c.contains("partner")||c.contains("jyon");}
  function wsxpDown(e){try{if(e.isTrusted===false||wsxpQuiet()||!wsxpCamOff())return;
    var t=e.target,b=t&&t.closest?t.closest("button,[role=tab]"):null,hud=!!(b&&!b.disabled&&b.closest(".wsz,#wsKm,#wsatt,#wsmen"));
    if(e.pointerType==="mouse"){if(hud)wsxRipple(e.clientX,e.clientY,"pinch");return;}
    WSX.pts.length=0;WSXP.down=true;WSXP.id=e.pointerId;WSXP.x=e.clientX;WSXP.y=e.clientY;WSXP.moved=false;
    if(!hud)wsxRipple(e.clientX,e.clientY,"pinch");}catch(_){}}
  function wsxpMove(e){try{if(!WSXP.down||e.pointerId!==WSXP.id)return;
    if(!WSXP.moved){if(Math.hypot(e.clientX-WSXP.x,e.clientY-WSXP.y)<28)return;WSXP.moved=true;}
    if(REDUCED)return;wsxCanvas();WSX.pts.push({x:e.clientX,y:e.clientY,t:performance.now(),p:true});if(WSX.pts.length>90)WSX.pts.shift();wsxKick();}catch(_){}}
  function wsxpEnd(e){try{if(!WSXP.down||!e||e.pointerId!==WSXP.id)return;WSXP.down=false;
    if(WSXP.moved&&e.type==="pointerup")wsxRipple(e.clientX,e.clientY,"pinch");}catch(_){}}
  document.addEventListener("pointerdown",wsxpDown,true);
  document.addEventListener("pointermove",wsxpMove,true);
  document.addEventListener("pointerup",wsxpEnd,true);
  document.addEventListener("pointercancel",wsxpEnd,true);

  /* ================= v1.42 WS STANDING ORDER (Wasla, 18 Nov 2026): sound switch in Zone A, send and state tones, truthful legend =================
     Tarek's live prompt, 18 Nov 2026. BUILT, NOT TESTED. Everything is named wsx*. Feedback only: nothing here approves, sends or publishes,
     and wsDecide, the Send answer handler and wsChatSend are not edited.
     1. #wsxmute (Zone A) is the stage's own sound switch (#snd, 09-sound.js) brought into view: one switch, two places. Sound is on by
        default (00-core.js, unless Tarek turned it off before). Off means no tone and no vibration.
     2. Send: one tick when the command bar sends, and one when any HUD field adds a line to an agent's thread (seen by a counter,
        so the approval and answer handlers stay untouched).
     3. State: a tone for a question, an answer taken, approved and sent back. Start, done, blocked and hold already have their sound
        in 19-brain.js, so here they only vibrate, never a second tone.
     4. The gesture legend said a thumbs up approves. It has not since v2.0 of the hands: it opens the review. The legend now says what happens. */
  function wsxMuteSync(){var m=$("wsxmute"),off=!soundOn,t=off?L("Sound and vibration are off. Press to turn them on.","الصوت والاهتزاز مقفولين. دوس عشان تشغّلهم."):L("Sound and vibration are on. Press to mute.","الصوت والاهتزاز شغالين. دوس عشان تكتمهم.");
    try{if(window.CerebroSpaceAudio)window.CerebroSpaceAudio.setMuted(off);if(window.CerebroTarekMediaSetMuted)window.CerebroTarekMediaSetMuted(off);}catch(e){}
    if(!m)return;
    m.classList.toggle("off",off);m.setAttribute("aria-pressed",off?"true":"false");if(m.title!==t){m.title=t;m.setAttribute("aria-label",t);}}
  function wsxMute(){var s=$("snd");try{if(s)s.click();else{soundOn=!soundOn;try{localStorage.setItem("cerebro.sound",soundOn?"on":"off");}catch(e){}}}catch(e){}
    wsxMuteSync();if(soundOn){wsxSnd("tap");wsxHap(10);}}
  function wsxSentN(){var n=0;try{Object.keys(WSH.ag).forEach(function(k){n+=(WSH.ag[k].thread||[]).length;});}catch(e){}return n;}
  function wsxState(t,e){if(!t||!e)return;if(e.chainId&&String(e.chainId).indexOf("ROLL-")===0)return;   // a roll call is nineteen events at once: silent here
    if(t==="question"){wsxSnd("ask");wsxHap([14,60,14]);}
    else if(t==="answered")wsxSnd("ok");
    else if(t==="approved"){wsxSnd("ok");wsxHap(20);}
    else if(t==="sent_back"){wsxSnd("back");wsxHap(20);}
    else if(t==="done"||t==="hold")wsxHap(16);
    else if(t==="blocked")wsxHap([30,50,30]);}
  // the command bar hint: the long one needs about 260px; under 440px wide the field has less, so a short one is used instead of a cut one
  function wsxPh(){var i=$("wscmd");if(!i)return;i.placeholder=innerWidth<440?L("Command or @agent","كلّم همزة أو @agent"):L("Command Hamza or @mention any agent...","كلّم همزة أو اكتب @ لأي agent...");}
  function wsxLegend(){var gl=$("glegend");if(!gl)return;var rows=gl.querySelectorAll("div"),ar=LANG==="ar";
    function set(i,a,b){var r=rows[i],s=r&&r.querySelector("span");if(s)s.textContent=ar?b:a;}
    set(2,"orbit, scroll the list under your hand, or drag a panel","لِف الكورة، حرّك القايمة اللي تحت إيدك، أو اسحب لوحة");
    set(4,"sideways: next or previous agent, tab or station. Up or down: scroll, or tilt the view","يمين وشمال: اللي بعده أو اللي قبله. فوق وتحت: حرّك القايمة أو ميّل المنظر");
    set(6,"opens the review. You press Approve yourself","بيفتح المراجعة. إنت اللي بتدوس وافق");
    set(7,"opens the send-back note. You press Send back yourself","بيفتح ملاحظة الترجيع. إنت اللي بتدوس رجّعه");}
  setInterval(function(){try{var n=wsxSentN();if(WSX.sent!=null&&n>WSX.sent){wsxSnd("send");wsxHap(12);}WSX.sent=n;}catch(e){}},150);
  addEventListener("resize",function(){clearTimeout(WSX.pht);WSX.pht=setTimeout(function(){try{if(WSH.on)wsxPh();}catch(e){}},160);});
  try{wsxMuteSync();wsxLegend();}catch(e){}
