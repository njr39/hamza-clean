  /* ================= v1.50 WS CAMERA START: iPhone Safari and Android Chrome (Wasla + Banna, 19 Nov 2026, Tarek's zero-stop prompt) =================
     handsToggle (17-hands.js) calls these four functions around CerebroHands.startTracker. The tracker file itself is outside this build's scope, so the fixes
     live around it and are honest about it:
       wsmCamPrep    runs inside the camera tap (the user gesture). For the duration of the start only, a video-only getUserMedia call gets the front camera,
                     640x480 ideal at 30 fps ideal, no audio; HTMLVideoElement.play() sets playsinline, webkit-playsinline, muted and autoplay first.
       wsmHandsMax   2 hands, or 1 on a low-memory or low-core phone.
       wsmCamFrame   counts frames; on a phone under 24 fps the stage keeps only the first hand (the glove and gesture work halve). It cannot cut model cost.
       wsmCamStatus  a refused permission, no camera or a busy camera ends in one clear line and the camera toggle goes back to off, so one tap retries.
     The loading line hides on the first frame (bnmHandReady, 37-bn-mobile.js) and turns into a retry line after 15 s (bnmHandWatch).
     NOT done here, because the tracker is a separate file: the GPU to CPU delegate fallback inside the Hand Landmarker, and the x-mirror of the landmarks
     (toScreen). Both are passed as options (delegate, fallbackDelegate) and left to the tracker; whether it honours them is NOT TESTED.
     Feedback only. Nothing here approves, sends or publishes. */
  var WSCAM={on:false,gum:false,play:false,f:0,t0:0,cap:false};
  function wsmCamLow(){var lo=false;try{lo=(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4)||(navigator.deviceMemory&&navigator.deviceMemory<=2);}catch(e){}
    var mob=false;try{mob=!!(window.matchMedia&&matchMedia("(pointer:coarse)").matches);}catch(e){}return !!(mob&&lo);}
  function wsmHandsMax(){return wsmCamLow()?1:2;}
  function wsmCamPrep(){
    WSCAM.on=true;WSCAM.f=0;WSCAM.t0=0;WSCAM.cap=false;
    try{if(!WSCAM.gum&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia){var md=navigator.mediaDevices,orig=md.getUserMedia.bind(md);WSCAM.gum=true;
        md.getUserMedia=function(c){try{if(WSCAM.on&&c&&c.video&&!c.audio)c={audio:false,video:{facingMode:"user",width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}}};}catch(e){}return orig(c);};}}catch(e){}
    try{if(!WSCAM.play&&window.HTMLVideoElement){var P=HTMLVideoElement.prototype,op=P.play;WSCAM.play=true;
        P.play=function(){try{if(this.srcObject){this.muted=true;this.defaultMuted=true;this.autoplay=true;this.playsInline=true;this.setAttribute("muted","");this.setAttribute("playsinline","");this.setAttribute("webkit-playsinline","");this.setAttribute("autoplay","");}}catch(e){}return op.apply(this,arguments);};}}catch(e){}}
  function wsmCamFrame(h){
    var n=performance.now();if(!WSCAM.t0)WSCAM.t0=n;WSCAM.f++;
    if(WSCAM.on){WSCAM.on=false;}   // the first processed frame ends the start window: the constraint override stops here
    if(n-WSCAM.t0>=2000){var fps=WSCAM.f*1000/(n-WSCAM.t0);WSCAM.f=0;WSCAM.t0=n;var mob=false;try{mob=innerWidth<=768;}catch(e){}if(mob&&fps<24&&!WSCAM.cap)WSCAM.cap=true;}
    return(WSCAM.cap&&h&&h.length>1)?h.slice(0,1):h;}
  function wsmCamFail(msg){
    WSCAM.on=false;
    try{if(HANDS){try{HANDS.stop();}catch(e){}HANDS=null;}try{camLite(false);}catch(e){}handList=[];document.body.classList.remove("camon");
      $("handsb").textContent=L("Camera mode: off","الكاميرا: مقفولة");$("glegend").classList.remove("show");$("hcursor").style.display="none";$("hcam").style.display="none";gest("");
      if(gloves)gloves.draw([],null,0);if(CRB){CRB.clear();CRB.draw(null,null,0);}}catch(e){}
    var st=$("hstat");if(st){st.style.display="block";st.textContent=msg;}try{bnmHap("error");}catch(e){}}
  function wsmCamStatus(t){t=String(t||"");
    if(/denied|not allowed|NotAllowed|permission/i.test(t)){setTimeout(function(){wsmCamFail(L("Camera blocked. Allow it in your browser settings, then tap Camera.","الكاميرا مقفولة. اسمح بيها من إعدادات المتصفح وبعدين دوس على الكاميرا."));},0);return;}
    if(/NotFound|no camera|not found|Overconstrained/i.test(t)){setTimeout(function(){wsmCamFail(L("No front camera found. Tap Camera to try again.","مفيش كاميرا أمامية. دوس على الكاميرا تاني."));},0);return;}
    if(/NotReadable|in use|could not start|TrackStart/i.test(t)){setTimeout(function(){wsmCamFail(L("The camera is busy in another app. Close it, then tap Camera.","الكاميرا مشغولة في تطبيق تاني. اقفله وبعدين دوس على الكاميرا."));},0);}}
