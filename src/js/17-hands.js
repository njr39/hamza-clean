  /* ================= HANDS: camera gestures and shader gloves ================= */
  var HANDS=null,gloves=null,handList=[],handVideo=null,stab=[],hst={p:false,t0:0,x0:0,y0:0,lx:0,ly:0,drag:null,moved:false,hold:null,holdT:0,two:null,palm:[],cx:null,cy:null};
  function gest(t){var g=$("gest");if(g.textContent!==t)g.textContent=t;g.style.opacity=t?1:0;if(hst.cx!=null){g.style.left=hst.cx+"px";g.style.top=(hst.cy+30)+"px";g.style.bottom="auto";}}
  // camera mode on: the launcher and the menu fold away, and on phone / iPad portrait the sheets close too, so the sphere is free for the hands
  function camCollapse(){try{var hl=$("hqlaunch");if(hl)hl.classList.remove("open");$("more").classList.remove("open");$("top").classList.remove("menu","expanded");document.body.classList.remove("showlog");$("tog").textContent=L("Menu","القايمة");
      if(mwIsSheet()){Object.keys(HQ.st).forEach(function(k){if(HQ.st[k].open)hqClose(k);});Object.keys(MW).forEach(function(k){MW[k].sheetOpen=false;});mwLayout();hzShow(false);}}catch(e){}
    document.body.classList.add("camon");}
  /* 29 Nov 2026, iPad camera fix (39: "Fix the camera on ipad", main stage camera mode, black or nothing). On iPhone and iPad, while the camera is on,
     the main 3D view draws at pixel ratio 1 (its effects included) so the hand model and the glove view fit in memory; it goes back when the camera goes off.
     NOT TESTED on a real iPad. */
  var CAM_IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&(navigator.maxTouchPoints||0)>1);
  function camLite(on){if(!CAM_IOS||!renderer)return;try{var pr=on?1:(typeof bnfRatio==="function"?bnfRatio():Math.min(devicePixelRatio,1.75));renderer.setPixelRatio(pr);renderer.setSize(innerWidth,innerHeight);if(composer){if(composer.setPixelRatio)composer.setPixelRatio(pr);composer.setSize(innerWidth,innerHeight);}}catch(e){}}
  /* 29 Nov 2026 (39: "the camera on the iPad still is not working"). CAMERA REPORT: every camera start on any device sends what happened to the
     brain (runs/camlog.txt on the Mac): the device, each tracker step, the first frame, a 4 s heartbeat (frames, hands, the 3D view, memory),
     errors and the stop. Lines wait in a queue until the brain connection is open. It reports only; it changes nothing on the stage. */
  var CAMQ=[],CAMN=0,CAMF=0,CAMT=null,CAM1=false;
  function camLog(ev,x){try{var o={type:"cam_log",ev:ev,at:Date.now(),n:++CAMN};if(x)for(var k in x)o[k]=x[k];CAMQ.push(o);if(CAMQ.length>200)CAMQ.shift();
    if(ws&&ws.readyState===1){while(CAMQ.length)ws.send(JSON.stringify(CAMQ.shift()));}}catch(_){}}
  function camDev(){var d={ua:navigator.userAgent,ios:CAM_IOS,dpr:devicePixelRatio,w:innerWidth,h:innerHeight,secure:!!window.isSecureContext,proto:location.protocol,host:location.host,embedded:!!EMBEDDED,gl:!!GL_OK,tracker:!!window.CerebroHands,md:!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)};
    try{d.pr=renderer?renderer.getPixelRatio():null;d.glLost=renderer?renderer.getContext().isContextLost():null;}catch(_){}try{if(performance.memory)d.heapMB=Math.round(performance.memory.usedJSHeapSize/1048576);}catch(_){}return d;}
  function camBeat(){clearInterval(CAMT);CAMF=0;CAMT=setInterval(function(){if(!HANDS){clearInterval(CAMT);CAMT=null;return;}var v=HANDS.video||{};var hs=$("hstat");
    camLog("beat",{running:!!HANDS.running,step:HANDS.step,status:HANDS.status,error:HANDS.error,delegate:HANDS.delegate||null,vw:v.videoWidth||0,vh:v.videoHeight||0,ready:v.readyState,paused:!!v.paused,inDom:!!(v.isConnected),frames:CAMF,hands:handList.length,
      hstat:hs?String(hs.textContent||"").slice(0,160):"",hstatShown:hs?getComputedStyle(hs).display+"/"+getComputedStyle(hs).visibility+"/"+getComputedStyle(hs).opacity:"",dev:camDev()});CAMF=0;},4000);}
  addEventListener("error",function(e){if(HANDS||CAMT)camLog("error",{msg:String(e&&e.message||e).slice(0,300),file:String(e&&e.filename||"").split("/").pop(),line:e&&e.lineno,col:e&&e.colno,stack:String(e&&e.error&&e.error.stack||"").slice(0,900)});});
  addEventListener("unhandledrejection",function(e){if(HANDS||CAMT)camLog("rejection",{msg:String(e&&e.reason&&(e.reason.message||e.reason)||"").slice(0,300)});});
  function handsToggle(){
    var st=$("hstat");st.style.display="block";
    camLog(HANDS?"tap_off":"tap_on",{dev:camDev()});
    if(HANDS){camLog("stop",{step:HANDS.step,status:HANDS.status,error:HANDS.error});HANDS.stop();HANDS=null;camLite(false);handList=[];document.body.classList.remove("camon");$("handsb").textContent=L("Camera mode: off","الكاميرا: مقفولة");$("glegend").classList.remove("show");$("hcursor").style.display="none";$("hcam").style.display="none";st.style.display="none";gest("");if(gloves)gloves.draw([],null,0);if(CRB){CRB.clear();CRB.draw(null,null,0);}return;}
    if(!GL_OK||!window.CerebroHands){st.textContent="Camera mode needs WebGL in this browser.";camLog("refused",{why:"no WebGL or no tracker"});return;}
    if(location.protocol==="file:"){st.textContent="Open the stage at http://localhost:8787 to use the camera.";return;}
    if(!window.isSecureContext||!navigator.mediaDevices){st.textContent="Camera mode needs a secure address: use http://localhost:8787 on the Mac, or the https online address.";return;}
    if(!gloves)gloves=CerebroHands.makeGloves($("hands"),THREE);
    camCollapse();camLite(true);
    stab=[new CerebroHands.Stabilizer(170),new CerebroHands.Stabilizer(170)];$("handsb").textContent=L("Camera mode: on","الكاميرا: شغالة");$("glegend").classList.add("show");
    bnmFirst=false;try{bnmHandWatch();var hv=$("hcam");hv.muted=true;hv.setAttribute("muted","");hv.setAttribute("playsinline","");hv.setAttribute("webkit-playsinline","");hv.setAttribute("autoplay","");}catch(e){}   // v1.49: video attributes set inside the tap, before any play()
    try{wsmCamPrep();}catch(e){}   // v1.50: front camera 640x480 at 30 fps and the video attributes, inside this tap
    try{HANDS=CerebroHands.startTracker({numHands:wsmHandsMax(),delegate:"GPU",fallbackDelegate:"CPU",onStatus:function(t){camLog("status",{t:String(t).slice(0,300)});st.textContent=t;if(EMBEDDED&&/denied|not allowed|NotAllowed|permission/i.test(t))st.textContent="The camera was blocked in this frame. Allow the camera when your browser asks.";try{wsmCamStatus(t);}catch(e){}},onHands:function(h,v){CAMF++;if(!CAM1){CAM1=true;camLog("first_frame",{vw:v&&v.videoWidth,vh:v&&v.videoHeight,delegate:HANDS&&HANDS.delegate});}try{h=wsmCamFrame(h);}catch(e){}handList=h;handVideo=v;if(!bnmFirst){bnmFirst=true;try{bnmHandReady();}catch(e){}}}});}catch(e){HANDS=null;try{wsmCamFail(L("The hand tracker could not start. Tap Camera to try again.","متتبع الإيد مابدأش. دوس على الكاميرا تاني."));}catch(_){}}
    CAM1=false;camBeat();
    var camEl=$("hcam"),iv=setInterval(function(){if(!HANDS){clearInterval(iv);return;}if(HANDS.stream){camEl.srcObject=HANDS.stream;camEl.style.display="block";camEl.play().catch(function(){});clearInterval(iv);}},300);
  }
  /* 25 Nov 2026: on an iPad the stage once showed only the starfield after the camera was started. If the device drops the 3D view (memory), say so on the status line instead of leaving an unexplained empty stage.
     three.js restores the view by itself after preventDefault; this only reports it. */
  (function glLostNote(){var c=$("gl");if(!c)return;
    c.addEventListener("webglcontextlost",function(e){try{e.preventDefault();}catch(_){}camLog("gl_lost",{camera:!!HANDS,dev:camDev()});
      // 29 Nov 2026: on iPhone and iPad the camera is turned off when the device drops the 3D view, so the memory comes back and the view can return
      var camOff=false;if(CAM_IOS&&HANDS){try{handsToggle();camOff=true;}catch(_){}}
      var st=$("hstat");if(st){st.style.display="block";st.textContent=camOff?L("The iPad ran short of memory, so the camera was turned off to bring the 3D view back. Tap Camera to try again.","الآيباد الذاكرة خلصت منه، فالكاميرا اتقفلت عشان العرض ثلاثي الأبعاد يرجع. دوس على الكاميرا تاني."):L("The 3D view was paused by the device (memory). It comes back by itself; if it stays empty, reload the page.","العرض ثلاثي الأبعاد وقف مؤقتا بسبب الذاكرة. هيرجع لوحده، ولو فضل فاضي أعد تحميل الصفحة.");}},false);
    c.addEventListener("webglcontextrestored",function(){camLog("gl_restored",{});var st=$("hstat");if(st&&/3D view|ثلاثي/.test(st.textContent)&&!/Tap Camera|دوس/.test(st.textContent)){st.textContent="";st.style.display="none";}},false);})();
  $("handsb").onclick=handsToggle;
  document.addEventListener("pointerdown",function(e){var m=$("more");if(m.classList.contains("open")&&!$("top").contains(e.target)){m.classList.remove("open");document.body.classList.remove("showlog");$("top").classList.remove("menu");$("top").classList.remove("expanded");$("tog").textContent=L("Menu","القايمة");}},true);
  (function calmLayout(){var mr=document.createElement("div");mr.className="mrow";["snd","full","roll"].forEach(function(id){var b=$(id);if(b)mr.append(b);});
    var more=$("more");more.insertBefore(mr,more.firstChild);more.insertBefore($("status"),mr);$("dock").classList.add("off");
    // one side panel at a time on laptop screens; body.workon tells the approval panel where the drawer is
    var dk=$("dock");new MutationObserver(function(){document.body.classList.toggle("workon",!dk.classList.contains("off"));}).observe(dk,{attributes:true,attributeFilter:["class"]});
    $("work").addEventListener("click",function(){document.body.classList.remove("refson","refsfull");if(!dk.classList.contains("off")&&innerWidth<1500&&cardCode)closeCard();});
    try{localStorage.removeItem("cerebro.panels");}catch(e){}["top","dock","acard","hold","logwrap"].forEach(function(id){var el=$(id);el.classList.remove("moved");el.style.left="";el.style.top="";});})();setTimeout(function(){$("hint").classList.add("gone");},12000);
  if(window.MutationObserver)new MutationObserver(function(){document.body.classList.toggle("holdshow",holdBox.style.display==="block");}).observe(holdBox,{attributes:true,attributeFilter:["style"]});
$("glx").onclick=function(){$("glegend").classList.remove("show");};
  function agentOrder(){return ["KR"].concat(agents.filter(function(a){return a.code!=="KR"}).map(function(a){return a.code}));}
  var NOW=0;
  /* v1.25 gesture gate 7:
     a pinch only counts as a tap (select an agent, press a button) when it was short AND the hand stayed put.
     The whole path travelled is measured, not only the distance from the start, so orbiting the sphere and
     coming back to where you began never opens an agent card. */
  var TAP_MS=350,TAP_PX=28;
  function pinchIsTap(held,path,dist){return held<=TAP_MS&&path<TAP_PX&&dist<TAP_PX;}
  // the cursor follows the hand every frame (pinching or not): slow hand = steady, fast hand = no lag
  function handSmooth(prev,raw,last){if(!prev)return {x:raw.x,y:raw.y};var v=last?Math.hypot(raw.x-last.x,raw.y-last.y)/Math.max(320,Math.min(innerWidth,innerHeight)):0,a=Math.min(.85,Math.max(.18,v*14));
    return {x:prev.x+(raw.x-prev.x)*a,y:prev.y+(raw.y-prev.y)*a};}
  function endPinch(fire){
    if(!hst.p)return;var held=NOW-hst.t0;hst.p=false;
    if(hst.drag){hst.drag.el.classList.remove("grabbed");if(hst.drag.mp){try{mpSave();}catch(_){}}else if(hst.moved||held>350)savePanels();}
    if(fire&&pinchIsTap(held,hst.path||0,Math.hypot((hst.lx||hst.x0)-hst.x0,(hst.ly||hst.y0)-hst.y0))&&!hst.moved&&NOW>=(hst.cool||0)){var x=hst.x0,y=hst.y0,el=document.elementFromPoint(x,y);
      // v1.39 (Wasla): a pinch reaches every HUD zone, but never a decision control. Approve, Send back, Send answer and Dismiss stay on Tarek's own click.
      if(el&&el.closest&&typeof wsxDecideEl==="function"&&wsxDecideEl(el)){gest("decide with your own click");try{wsxSnd("deny");}catch(_){}}
      else if(el&&el.closest&&el.closest(".panel,#lightbox,.mw,.mp,#mpl,#hqlaunch,#wspp,#envhud,#envph,#dock,.sheet,#wsA,#wsB,#wsC,#wsD,#wsChat,#wsKt,#wsKm,#wsatt,#wsmen")){try{wshShimmer(el);}catch(_){}if(/INPUT|TEXTAREA/.test(el.tagName))el.focus();else el.click();gest("tap");}
      else{pick({clientX:x,clientY:y});gest("select");}cool("tap");}
    hst.drag=null;hst.scr=null;
  }
  function handsFrame(real,now){
    NOW=now==null?performance.now():now;
    if(!gloves)return; if(!HANDS&&!handList.length&&hst.cx==null&&!hst.hold&&!hst.p)return;
    var hs=handList||[];gloves.draw([],handVideo,T);$("handsb").classList.toggle("track",hs.length>0);var cur=$("hcursor");
    if(!hs.length){cur.style.display="none";endPinch(false);hst.hold=null;hst.cx=null;hst.raw=null;hst.palm=[];gest("");return;}
    cancelCameraWarp("hand-gesture");try{srUser();}catch(_){}quietT=0;interactT=0;document.body.classList.remove("quiet");if(mode==="tour")stopTour();
    var A=hs[0],raw=A.g.name;if(hst.p&&A.g.pinch<.48&&raw!=="open")raw="pinch";var name=stab[0].push(raw,NOW),c=gloves.toScreen(A.g.cursor),rigTip=typeof bnGloveTip==="function"&&bnGloveTip(0);if(rigTip)c=rigTip;else if(CRB){var tp0=CRB.tip(0);if(tp0)c=tp0;}if(name!==hst.last){hst.last=name;hst.since=NOW;}
    var sm=rigTip?c:handSmooth(hst.cx==null?null:{x:hst.cx,y:hst.cy},c,hst.raw);hst.raw={x:c.x,y:c.y};hst.cx=sm.x;hst.cy=sm.y;var x=hst.cx,y=hst.cy;
    cur.style.display="block";cur.style.left=x+"px";cur.style.top=y+"px";cur.classList.toggle("pinch",name==="pinch");
    canvasPointer(x,y);pxN=mouse.x;pyN=-mouse.y;
    if(hs[1]){var n2=stab[1].push(hs[1].g.name,NOW);if(name==="pinch"&&n2==="pinch"){var c2=(CRB&&CRB.tip(1))||gloves.toScreen(hs[1].g.cursor),dd=Math.max(20,Math.hypot(c.x-c2.x,c.y-c2.y));
      if(hst.two){if(mode!=="free"){closeCard();goFree();}if(HZORB){try{envFilmStop();}catch(_){}HZORB.r=Math.min(40,Math.max(3,HZORB.r*hst.two/dd));}else cam.tRadius=Math.min(MAXR,Math.max(11,cam.tRadius*hst.two/dd));}hst.two=dd;gest("zoom");endPinch(false);return;}}
    hst.two=null;
    if(name==="pinch"){
      if(!hst.p){hst.p=true;hst.t0=NOW;hst.x0=x;hst.y0=y;hst.lx=x;hst.ly=y;hst.moved=false;hst.path=0;
        var el=document.elementFromPoint(x,y),pan=el&&el.closest&&el.closest(".panel");
        hst.drag=pan&&PANELS.indexOf(pan.id)>=0?{el:pan,dx:x-pan.getBoundingClientRect().left,dy:y-pan.getBoundingClientRect().top}:null;
        var mpf=el&&el.closest&&!el.closest("button")?el.closest(".mp"):null;   // v1.47 (Wasla): a pinch-drag moves a frameless media panel from anywhere on the frame
        if(mpf&&window.__cerebro&&window.__cerebro.mp){var mpp=window.__cerebro.mp[String(mpf.id).slice(3)];if(mpp)hst.drag={el:mpf,mp:mpp,dx:x-mpf.getBoundingClientRect().left,dy:y-mpf.getBoundingClientRect().top};}
        hst.scr=null;if(!hst.drag)try{hst.scr=typeof wsxScroller==="function"?wsxScroller(el):null;}catch(_){hst.scr=null;}}   // v1.39 (Wasla): a pinch that starts on a scrolling list drags that list
      hst.path=(hst.path||0)+Math.hypot(x-hst.lx,y-hst.ly);if(Math.hypot(x-hst.x0,y-hst.y0)>TAP_PX||hst.path>TAP_PX)hst.moved=true;
      if(NOW-hst.t0>350||hst.moved){
        if(hst.drag){hst.drag.el.classList.add("grabbed");if(hst.drag.mp){hst.drag.mp.corner=null;hst.drag.mp.el.classList.remove("fly");mpPlace(hst.drag.mp,x-hst.drag.dx,y-hst.drag.dy);}else{hst.drag.el.style.translate="0px 0px";placePanel(hst.drag.el,x-hst.drag.dx,y-hst.drag.dy);}gest("move panel");}
        else if(hst.scr){hst.scr.scrollTop-=(y-hst.ly);gest("scroll");}   // v1.39 (Wasla): pinch and drag scrolls the list under the hand, the sphere stays still
        else if(HZORB){try{envFilmStop();}catch(_){}HZORB.th+=bnDragD(x-hst.lx,.008);HZORB.ph=Math.min(1.5,Math.max(.12,HZORB.ph-bnDragD(y-hst.ly,.008)));gest("orbit "+HZORB.name);}   // v1.27 the hands orbit inside a world
        else{if(mode!=="free"){closeCard();goFree();}cam.tTheta+=bnDragD(x-hst.lx,.008);cam.tPhi=Math.min(2.7,Math.max(.35,cam.tPhi-bnDragD(y-hst.ly,.008)));gest("rotate");}}
      hst.lx=x;hst.ly=y;return;
    }
    endPinch(true);
    if(NOW<(hst.cool||0)){cur.style.setProperty("--p","0%");gest(hst.coolMsg||"");return;}
    var hold=(name==="thumbs_up"||name==="thumbs_down"||name==="fist")?name:null;
    if(hold!==hst.hold){hst.hold=hold;hst.holdT=0;}else if(hold)hst.holdT+=real;
    if((hold==='thumbs_up'||hold==='thumbs_down')&&!holdWaiting&&hst.holdT>0)hst.holdT=0;   // approval only counts once something is waiting
    var need=hold==="thumbs_up"?1.6:hold==="thumbs_down"?1.2:.9,p=hold?Math.max(0,Math.min(1,hst.holdT/need)):0;
    cur.style.setProperty("--p",(p*100).toFixed(0)+"%");
    if(hold==="thumbs_up"){gest(holdWaiting?"hold to open the review":"nothing waiting to approve");if(p>=1&&holdWaiting){var ap=$("approve");try{ap.scrollIntoView({block:"nearest"});ap.focus();ap.classList.add("review");}catch(_){}hst.holdT=-99;gest("review open: press Approve or say approve");cool("review open");}}   // v2.0: a gesture never approves
    else if(hold==="thumbs_down"){gest(holdWaiting?"hold to send back":"nothing waiting");if(p>=1&&holdWaiting){noteEl.focus();noteEl.placeholder="Type the send-back note, then press Send back";hst.holdT=-99;cool("write your note");}}
    else if(hold==="fist"){gest(HZORB?"hold to leave "+HZORB.name:"hold to close");if(p>=1){try{if(window.WSUX&&WSUX.isOpen){WSUX.close();hst.holdT=-99;gest("UX Validation closed");cool("closed");return;}}catch(_){}try{if(WSAP&&WSAP.open){wsapClose();hst.holdT=-99;gest("approvals closed");cool("closed");return;}}catch(_){}$("lightbox").classList.remove("show");$("lbmedia").innerHTML="";if(HZORB){var ph=$("envph");if(ph&&ph.classList.contains("show")){try{envPhaseClose();}catch(_){}}else{try{hzOrbLeave();}catch(_){}}}else{closeCard();goFree();}hst.holdT=-99;gest("closed");cool("closed");}}
    else if(name==="open"){var now=NOW;if(now-hst.since<250){hst.palm=[];gest("open hand");return;}hst.palm.push([now,x,y]);while(hst.palm.length&&now-hst.palm[0][0]>380)hst.palm.shift();
      var dx=hst.palm.length>1?x-hst.palm[0][1]:0,dy=hst.palm.length>1?y-hst.palm[0][2]:0;
      /* v1.42 (Wasla, standing order 18 Nov 2026): an open-hand swipe up or down scrolls the list under the hand, and on the empty stage it
         tilts the view one step. It must be clearly vertical (1.4 times more up-down than sideways), so the sideways swipes below keep working.
         It never presses anything: no click is fired from a swipe. */
      if(Math.abs(dy)>innerHeight*.24&&Math.abs(dy)>Math.abs(dx)*1.4){hst.palm=[];var wsUp=dy<0,wsSc=null;try{wsSc=typeof wsxScroller==="function"?wsxScroller(document.elementFromPoint(x,y)):null;}catch(_){wsSc=null;}
        if(wsSc){wsSc.scrollTop+=(wsUp?1:-1)*Math.max(80,wsSc.clientHeight*.6);gest("scroll");cool("scroll");}
        else if(HZORB){try{envFilmStop();}catch(_){}HZORB.ph=Math.min(1.5,Math.max(.12,HZORB.ph+(wsUp?.3:-.3)*bnSpdF()));gest("tilt");cool("tilt");}
        else{if(mode!=="free"){closeCard();goFree();}cam.tPhi=Math.min(2.7,Math.max(.35,cam.tPhi+(wsUp?.35:-.35)*bnSpdF()));gest("tilt");cool("tilt");}}
      else if(Math.abs(dx)>innerWidth*.2&&window.WSUX&&WSUX.isOpen&&WSUX.swipe(dx<0?1:-1)){hst.palm=[];gest(dx<0?"next screen":"previous screen");cool(dx<0?"next screen":"previous screen");}   // 1 Dec 2026 WS: UX Validation strip
      else if(Math.abs(dx)>innerWidth*.2&&window.WSAL&&WSAL.state&&WSAL.state.open&&(function(){var e=document.elementFromPoint(x,y);return e&&e.closest&&e.closest(".hzg .hzg-apr");})()&&WSAL.step(dx<0?1:-1)){hst.palm=[];gest(dx<0?"next approvals filter":"previous approvals filter");cool(dx<0?"next approvals filter":"previous approvals filter");}   // 2 Dec 2026 WS: a swipe over the approvals ledger steps its filter; it never approves
      else if(Math.abs(dx)>innerWidth*.2&&window.WSRT&&(function(){var e=document.elementFromPoint(x,y);return e&&e.closest&&e.closest(".hzg .hzg-tabs, .hzg .hzr-pane");})()&&WSRT.step(dx<0?1:-1)){hst.palm=[];gest(dx<0?"next room tab":"previous room tab");cool(dx<0?"next room tab":"previous room tab");}   // 2 Dec 2026 WS Batch L: a swipe over the widget walks its tabs
      else if(Math.abs(dx)>innerWidth*.2&&typeof wsxSwipe==="function"&&wsxSwipe(dx<0?1:-1)){hst.palm=[];gest(dx<0?"next tab":"previous tab");cool(dx<0?"next tab":"previous tab");}   // v1.39 (Wasla): with the Workspace open, a swipe walks its tabs
      else if(Math.abs(dx)>innerWidth*.2&&HZORB){hst.palm=[];try{envFilmStop();var en=hzEnvList().find(function(e){return (e.id||e.name)===HZORB.id;}),n=(en&&en.workflow||[]).length||1,cur=(hst.envStep||0),nx=(cur+(dx<0?1:-1)+n)%n;hst.envStep=nx;envPhaseOpen(en,{nums:[nx+1],meta:{}});gest(dx<0?"next station":"previous station");cool(dx<0?"next station":"previous station");}catch(_){}}   // v1.27 inside a world a swipe walks the stations
      else if(Math.abs(dx)>innerWidth*.2){hst.palm=[];var o=agentOrder(),i=Math.max(0,o.indexOf(cardCode||"KR"));i=(i+(dx<0?1:-1)+o.length)%o.length;openCard(o[i],"focus");gest(dx<0?"next agent":"previous agent");cool(dx<0?"next agent":"previous agent");}
      else gest("swipe left or right");}
    else gest(name==="point"?"point":"");
  }
  function cool(msg){hst.cool=NOW+900;hst.coolMsg=msg;hst.palm=[];hst.holdT=0;}
