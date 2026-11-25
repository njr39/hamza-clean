  /* ================= 21 Nov 2026 WS: MIC DICTATION + ATTACH IN EVERY CHAT =================
     One shared pair of controls for the Hamza widget (#hzf) and each agent's micro-chat (#wsChat).
     Mic: the browser's own speech recognition turns speech into text in the message field. Nothing is recorded or uploaded by us; the
          browser's recogniser (Chrome, Edge, Safari) may send audio to its vendor. Tap to start, tap again to stop. English or Egyptian
          Arabic follows the stage language. Browsers without it (Firefox) get a disabled mic and a plain line saying so.
     Attach: any file from any device. No "accept" filter and no capture flag, so a phone offers camera, photos and files; a tablet or
          laptop offers its file picker. Text is read from PDF, Word, text and similar; the original bytes are saved on the Mac in the inbox. */
  var WSV={rec:null,btn:null,inp:null,timer:0,idle:0,pend:{},add:{},show:{},stream:null,ac:null,an:null,raf:0,fin:"",heard:0,tries:0,mr:null,chunks:[],gotText:false,srDead:false,busy:{}};
  function wsvMicSvg(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>';}
  function wsvClipSvg(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20 11.5 12.2 19.3a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/></svg>';}
  /* 23 Nov 2026 WS: mic UI states on the button: data-mic = idle | rec | busy | done | err. CSS draws each one (cobalt/ice-cyan, spinner, tick, readable error). */
  function wsvState(b,st,ms){if(!b)return;clearTimeout(b._wsvT);b.setAttribute("data-mic",st);if(ms)b._wsvT=setTimeout(function(){if(b.getAttribute("data-mic")===st)b.setAttribute("data-mic","idle");},ms);}
  function wsvTick(b){clearInterval(WSV.tk);var t0=Date.now();function f(){var s=Math.floor((Date.now()-t0)/1e3);b.setAttribute("data-t",Math.floor(s/60)+":"+("0"+s%60).slice(-2));}f();WSV.tk=setInterval(f,500);}
  function wsvErr(b,en,ar){var m=L(en,ar);toast(m);if(b){wsvState(b,"err",8e3);b.title=m+" "+L("Tap the mic to retry.","دوس الميكروفون تاني.");wsvLive(m+" "+L("Tap the mic to retry.","دوس الميكروفون تاني."),true);var lv=document.getElementById("wsvlive");if(lv){lv.classList.add("err");setTimeout(function(){lv.classList.remove("err");if(!WSV.btn)wsvLive("",false);},6e3);}}}
  function wsvErrM(b,m){wsvErr(b,m,m);}
  function wsvToNewest(inp){try{var h=inp.closest("#hzf,.wsz");if(!h)return;var l=h.querySelector("#hztx,.wscb");if(l)l.scrollTop=l.scrollHeight;}catch(e){}}
  function wsvSR(){return window.SpeechRecognition||window.webkitSpeechRecognition||null;}
  function wsvBuzz(ms){try{if(!REDUCED){if(window.CerebroHaptic)window.CerebroHaptic.buzz(ms);else if(navigator.vibrate)navigator.vibrate(ms);}}catch(e){}}   // haptic on by default; the sound/guardian switch is the stage's own
  /* 23 Nov 2026 WS: mic fix. Level meter: while dictating, the page's own microphone stream feeds an analyser; the button gets --lv (0..1) and
     class "hear" while sound is detected, so you can SEE the mic is picking you up. Nothing is recorded or stored; the stream is stopped with the dictation. */
  function wsvMeterStop(){cancelAnimationFrame(WSV.raf);WSV.raf=0;try{if(WSV.stream)WSV.stream.getTracks().forEach(function(t){t.stop();});}catch(e){}WSV.stream=null;
    try{if(WSV.ac&&WSV.ac.close)WSV.ac.close();}catch(e){}WSV.ac=null;WSV.an=null;
    var b=WSV.btn;if(b){b.style.removeProperty("--lv");b.classList.remove("hear");}
    var lv=document.getElementById("wsvlive");if(lv)lv.classList.remove("on");}
  /* 23 Nov 2026 BN: recorded fallback. While dictating, the mic stream is also recorded. If the browser's recogniser hears nothing, is missing
     (Firefox, some in-app browsers) or fails, the recording goes to the brain (/api/stt, ElevenLabs Scribe, key stays on the Mac) and the text is written into the box. */
  function wsvRecStart(st){WSV.chunks=[];WSV.mr=null;
    if(!window.MediaRecorder)return;
    var types=["audio/webm;codecs=opus","audio/webm","audio/mp4","audio/ogg;codecs=opus"],mt="",i;
    for(i=0;i<types.length;i++){try{if(MediaRecorder.isTypeSupported(types[i])){mt=types[i];break;}}catch(e){}}
    try{var m=mt?new MediaRecorder(st,{mimeType:mt}):new MediaRecorder(st);
      m.ondataavailable=function(ev){if(ev.data&&ev.data.size)WSV.chunks.push(ev.data);};
      m.start(1000);WSV.mr=m;}catch(e){WSV.mr=null;}}
  function wsvTranscribe(blob,inp,b){
    var id=Math.random();WSV.busy[id]=1;if(b){b.classList.add("busy");wsvState(b,"busy");}wsvLive(L("Transcribing…","بحوّل الصوت لنص…"),true);
    function done(){delete WSV.busy[id];if(!Object.keys(WSV.busy).length){if(b)b.classList.remove("busy");if(!WSV.btn)wsvLive("",false);}}
    fetch("/api/stt",{method:"POST",headers:{"Content-Type":blob.type||"audio/webm","X-STT-Lang":LANG==="ar"?"ar":"en"},body:blob,credentials:"same-origin"})
      .then(function(r){return r.json().catch(function(){return {};}).then(function(j){if(!r.ok)throw new Error(j.error||(r.status===401?"Access code needed":"Server answered "+r.status));return j;});})
      .then(function(j){done();var t=String(j.text||"").trim();
        if(!t){wsvErr(b,"The recording was transcribed but no words were found. Speak closer to the mic and try again.","التسجيل اتحوّل بس مفيش كلام ظاهر. قرّب من الميكروفون وجرّب تاني.");return;}
        inp.value=(inp.value?inp.value.replace(/\s+$/,"")+" ":"")+t;inp.dispatchEvent(new Event("input",{bubbles:true}));try{wsvGrow(inp);inp.focus();}catch(_){}wsvToNewest(inp);wsvState(b,"done",2200);wsvBuzz(10);})
      .catch(function(e){done();wsvErr(b,"Could not transcribe the recording: "+(e&&e.message||e),"مقدرتش أحوّل التسجيل: "+(e&&e.message||e));});}
  function wsvMeterStart(b,onFail){
    var md=navigator.mediaDevices;if(!md||!md.getUserMedia){onFail&&onFail({name:"NoMediaDevices"});return;}
    md.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}}).then(function(st){
      if(WSV.btn!==b){st.getTracks().forEach(function(t){t.stop();});return;}   // stopped while the permission prompt was open
      WSV.stream=st;
      wsvRecStart(st);
      var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      try{var ac=new AC();WSV.ac=ac;if(ac.state==="suspended")ac.resume();var an=ac.createAnalyser();an.fftSize=512;an.smoothingTimeConstant=.6;ac.createMediaStreamSource(st).connect(an);WSV.an=an;
        var buf=new Uint8Array(an.fftSize),sm=0;
        (function tick(){if(WSV.btn!==b||!WSV.an)return;an.getByteTimeDomainData(buf);var s=0,i,v;for(i=0;i<buf.length;i++){v=(buf[i]-128)/128;s+=v*v;}
          var rms=Math.sqrt(s/buf.length),lv=Math.min(1,rms*5);sm+=(lv-sm)*.4;b.style.setProperty("--lv",sm.toFixed(3));
          var on=sm>.08;b.classList.toggle("hear",on);if(on)WSV.heard=Date.now();
          WSV.raf=requestAnimationFrame(tick);})();}catch(e){}
    },function(e){onFail&&onFail(e);});}
  function wsvLive(txt,on){var el=document.getElementById("wsvlive");if(!el)return;el.textContent=txt||"";el.classList.toggle("on",!!on);}
  function wsvMicStop(){var r=WSV.rec,b=WSV.btn,mr=WSV.mr,minp=WSV.inp,got=WSV.gotText,chunks=WSV.chunks;WSV.mr=null;WSV.chunks=[];WSV.gotText=false;WSV.srDead=false;WSV.fb=0;
    if(mr&&mr.state!=="inactive"){mr.onstop=function(){if(got||!chunks.length||!minp)return;var bl=new Blob(chunks,{type:mr.mimeType||"audio/webm"});
      if(bl.size<800){wsvErr(b,"Nothing was recorded. Check the microphone and try again.","مفيش تسجيل. اتأكد من الميكروفون وجرّب تاني.");return;}wsvTranscribe(bl,minp,b);};try{mr.stop();}catch(e){}}
    var r_=r;WSV.rec=null;clearTimeout(WSV.timer);clearTimeout(WSV.idle);clearTimeout(WSV.nt);if(r){try{r.onend=null;r.onerror=null;r.onresult=null;}catch(e){}try{r.stop();}catch(e){}}
    wsvMeterStop();WSV.btn=null;WSV.inp=null;clearInterval(WSV.tk);
    if(b){b.classList.remove("rec","hear");b.setAttribute("aria-pressed","false");if(b.getAttribute("data-mic")==="rec")wsvState(b,"idle");}
    wsvLive("",false);}
  /* wsvMic: turn button b into a dictation toggle that fills input inp. Tap to start, tap to stop; it keeps listening through pauses
     (the browser ends a session after a few seconds of silence, so it restarts itself) and stops after 25 s of silence or 90 s in all. */
  function wsvMic(b,inp){
    var SR=wsvSR();b.type="button";b.innerHTML=wsvMicSvg();b.setAttribute("aria-pressed","false");
    b.setAttribute("aria-label",L("Dictate with the microphone","اتكلم بالميكروفون"));
    b.title=(SR||window.MediaRecorder)?L("Tap, speak, tap again","دوس واتكلم ودوس تاني"):L("This browser has no speech recognition. Use the keyboard's dictation key.","المتصفح ده مفيهوش تحويل صوت لنص. استخدم زر الإملاء في الكيبورد.");
    if(!SR&&!window.MediaRecorder)b.classList.add("na");
    function fail(c){
      var srOnly=c==="network"||c==="service-not-allowed"||c==="language-not-supported"||c==="start"||c==="";
      if(srOnly&&WSV.btn===b&&!WSV.mr&&window.MediaRecorder&&!WSV.fb){   // Safari has no meter stream: the recogniser is dead now, so record instead
        WSV.fb=1;try{var r1=WSV.rec;WSV.rec=null;if(r1){r1.onend=null;r1.onerror=null;r1.onresult=null;r1.stop();}}catch(e){}clearTimeout(WSV.idle);
        wsvLive(L("Recording… tap the mic again to transcribe","بسجّل… دوس الميكروفون تاني للتحويل"),true);wsvMeterStart(b,function(er){fail(er&&er.name||"NotAllowedError");});return;}
      if(srOnly&&WSV.btn===b&&WSV.mr&&WSV.mr.state==="recording"){   // recogniser failed but the recording is running: keep it and transcribe on stop
        WSV.srDead=true;try{var r0=WSV.rec;WSV.rec=null;if(r0){r0.onend=null;r0.onerror=null;r0.onresult=null;r0.stop();}}catch(e){}clearTimeout(WSV.idle);
        wsvLive(L("Recording… tap the mic again to transcribe","بسجّل… دوس الميكروفون تاني للتحويل"),true);return;}
      wsvMicStop();
      if(c==="not-allowed"||c==="service-not-allowed"||c==="NotAllowedError"||c==="SecurityError")wsvErrM(b,L("The microphone is blocked for this page. Allow it in the browser's site settings, then tap the mic again.","الميكروفون مقفول للصفحة دي. افتحه من إعدادات الموقع في المتصفح وبعدين دوس الميكروفون تاني."));
      else if(c==="audio-capture"||c==="NotFoundError"||c==="NotReadableError"||c==="NoMediaDevices")wsvErrM(b,location.protocol==="http:"&&!/^(localhost|127\.|\[::1\])/.test(location.hostname)?L("The browser blocks the microphone on a plain http address. Open the stage from localhost or https.","المتصفح بيقفل الميكروفون على عنوان http عادي. افتح الشاشة من localhost أو https."):L("No microphone was found, or another app is using it.","مفيش ميكروفون، أو برنامج تاني بيستخدمه."));
      else if(c==="network")wsvErrM(b,L("Speech recognition needs the internet and could not reach its service.","تحويل الصوت لنص محتاج إنترنت ومقدرش يوصل للخدمة."));
      else if(c&&c!=="aborted")wsvErrM(b,L("Dictation stopped: ","الإملاء وقف: ")+c);}
    b.onclick=function(e){e.preventDefault();e.stopPropagation();try{userInput();}catch(_){}
      if(b.id==="hzmic"&&HZ&&HZ.state&&HZ.state!=="off"){try{hzMute();}catch(_){}return;}   // v1.5 in a call with Hamza this is the mute switch
      if(WSV.btn===b){wsvMicStop();return;}
      wsvMicStop();
      if(!SR&&!window.MediaRecorder){toast(b.title);return;}
      if(HZ&&HZ.conv){toast(L("You are in a call with Hamza. Just speak.","إنت في مكالمة مع همزة. اتكلم عادي."));return;}
      WSV.btn=b;WSV.inp=inp;WSV.fin="";WSV.heard=0;WSV.tries=0;WSV.gotText=false;WSV.srDead=false;
      b.classList.add("rec");b.setAttribute("aria-pressed","true");wsvState(b,"rec");wsvTick(b);wsvBuzz(12);
      var base=inp.value?inp.value.replace(/\s+$/,"")+" ":"";
      function put(interim){var t=(WSV.fin+(interim?(WSV.fin?" ":"")+interim:"")).trim();if(t)WSV.gotText=true;inp.value=base+t;inp.dispatchEvent(new Event("input",{bubbles:true}));try{wsvGrow(inp);}catch(_){}
        wsvLive(t,true);clearTimeout(WSV.idle);WSV.idle=setTimeout(function(){if(WSV.btn===b){toast(L("Mic stopped: nothing heard for a while.","الميكروفون وقف: مفيش صوت من شوية."));wsvMicStop();}},25e3);}
      function listen(){
        if(WSV.btn!==b)return;
        var r=new SR();r.lang=LANG==="ar"?(WSV.arFb?"ar":"ar-EG"):"en-US";r.interimResults=true;r.continuous=true;r.maxAlternatives=1;
        r.onstart=function(){WSV.tries=0;};
        r.onresult=function(ev){var i,interim="",fin="";for(i=ev.resultIndex;i<ev.results.length;i++){var res=ev.results[i],tx=res[0].transcript;if(res.isFinal)fin+=tx;else interim+=tx;}
          if(fin)WSV.fin=(WSV.fin?WSV.fin+" ":"")+fin.trim();put(interim.trim());};
        r.onerror=function(ev){var c=ev&&ev.error;
          if(c==="language-not-supported"&&LANG==="ar"&&!WSV.arFb){WSV.arFb=1;return;}   // onend restarts with the plain "ar" code
          if(c==="no-speech"||c==="aborted")return;   // onend restarts it
          if(c==="network"&&WSV.tries<2)return;fail(c);};
        r.onend=function(){if(WSV.rec!==r)return;WSV.rec=null;if(WSV.btn!==b)return;
          if(++WSV.tries>8){fail("");return;}
          base=inp.value?inp.value.replace(/\s+$/,"")+" ":"";WSV.fin="";setTimeout(listen,180);};   // keep going through the pause; text so far stays in the box
        try{r.start();WSV.rec=r;}catch(x){if(WSV.tries++<3)setTimeout(listen,250);else fail("start");}}
      if(SR)listen();else wsvLive(L("Recording… tap the mic again to transcribe","بسجّل… دوس الميكروفون تاني للتحويل"),true);   // 23 Nov 2026 WS: recognition starts FIRST; the level meter is cosmetic and must never block or kill the transcript
      var safari=/^((?!chrome|android|crios|edg).)*safari/i.test(navigator.userAgent);   // Safari: a second mic stream starves its recogniser, so no meter there
      if(!safari||!SR)setTimeout(function(){if(WSV.btn!==b)return;wsvMeterStart(b,function(er){if(er&&(er.name==="NotAllowedError"||er.name==="SecurityError"))fail(er.name);});},500);
      WSV.nt=setTimeout(function(){if(WSV.btn===b&&!WSV.fin&&WSV.heard)toast(L("The mic hears you but the browser returned no text. Use Chrome or Edge, check you are online, or use the keyboard dictation key.","الميكروفون سامعك بس المتصفح مرجعش نص. استخدم Chrome أو Edge وتأكد إنك أونلاين، أو زر الإملاء في الكيبورد."));},9e3);
      WSV.timer=setTimeout(wsvMicStop,90e3);};
  }
  /* wsvRead: read a File into {name,type,text,data,ready}. Same limits as the Hamza widget: 15 MB. */
  function wsvRead(file){
    var o={name:file.name,type:file.type||"",text:null,data:null,ready:false,err:null};
    var textual=/\.(pdf|docx|md|markdown|txt|csv|json|html|svg)$/i.test(file.name)||/^text\//.test(file.type);
    var pT=textual?prdText(file).then(function(r){o.text=String(r.text||"").slice(0,200000);},function(){}):Promise.resolve();
    var pB=readAs(file,"readAsArrayBuffer").then(function(buf){o.data=b64(buf);});
    o.done=Promise.all([pT,pB]).then(function(){o.ready=true;return o;},function(e){o.err=e;throw e;});
    return o;}
  /* wsvAttach: wire attach button b with chip c (element holding a span and a remove button) for a keyed slot; onChange refreshes the host */
  function wsvAttach(b,key,chip,onChange){
    b.type="button";b.innerHTML=wsvClipSvg();b.setAttribute("aria-label",L("Attach a file, photo or document","ارفع ملف أو صورة أو مستند"));b.title=L("Attach from this device","ارفع من الجهاز ده");
    var fi=document.createElement("input");fi.type="file";fi.hidden=true;fi.setAttribute("aria-hidden","true");b.after(fi);
    function show(){var p=WSV.pend[key];chip.hidden=!p;if(p){chip.querySelector("span").textContent=p.name+(p.err?L(" · could not read"," · مقدرتش أقرا"):p.ready?(p.text?L(" · text read"," · النص اتقرا"):""):L(" · reading…"," · بيقرا…"));}if(onChange)onChange();}
    b.onclick=function(e){e.preventDefault();e.stopPropagation();try{userInput();}catch(_){}fi.click();};
    function add(f){if(!f)return;
      if(f.size>15*1024*1024){toast(L("That file is over 15 MB.","الملف أكبر من ١٥ ميجا."));return;}
      var o=wsvRead(f);WSV.pend[key]=o;wsvBuzz(10);show();
      o.done.then(function(){if(WSV.pend[key]===o)show();},function(e){if(WSV.pend[key]===o){delete WSV.pend[key];}toast(L("Could not read that file: ","مش قادر أقرا الملف: ")+(e&&e.message||e));show();});}
    fi.onchange=function(){var f=fi.files&&fi.files[0];fi.value="";add(f);};
    chip.querySelector("button").onclick=function(e){e.preventDefault();e.stopPropagation();delete WSV.pend[key];show();};
    WSV.add[key]=add;WSV.show[key]=show;
    show();return {refresh:show,add:add};}
  /* wsvTake: the ready attachment for key, removed from the slot, or null; false when one is still being read */
  function wsvTake(key){var p=WSV.pend[key];if(!p)return null;if(!p.ready){toast(L("Still reading the file…","لسه بيقرا الملف…"));return false;}delete WSV.pend[key];return p;}
  /* wsvTaskText: the text an agent receives when Tarek attaches a file. The file's own words are quoted, never summarised or invented. */
  function wsvTaskText(t,a,name){
    var head=t||(L("Tarek attached a file for you: ","طارق رفع لك ملف: ")+a.name);
    var body=a.text?"\n\n[File attached by Tarek: "+a.name+"]\n"+a.text.slice(0,6000)+(a.text.length>6000?"\n[the rest is saved on the Mac in deliverables/_inbox]":""):
      "\n\n[File attached by Tarek: "+a.name+(a.type?" ("+a.type+")":"")+". No readable text came out of it (an image, design or other file). It is saved on the Mac in deliverables/_inbox. Do not describe its contents; say you cannot see it if you cannot open it.]";
    return head+body;}
  /* wsvGrow: the box grows with its text (up to 40% of the window) and then scrolls, so a long message is always readable */
  function wsvGrow(t){if(!t)return;t.style.setProperty("height","auto","important");var mx=Math.max(96,Math.round(innerHeight*.4)),h=Math.min(t.scrollHeight+2,mx);t.style.setProperty("height",h+"px","important");t.style.overflowY=t.scrollHeight+2>mx?"auto":"hidden";}
  /* wsvTextarea: auto-grow, Enter sends (Shift+Enter is a new line; not while an IME is composing), and paste of an image or file attaches it.
     Pasted text is never cut: long text and links go in whole. onFile(file) receives a pasted or dropped file. */
  function wsvTextarea(t,form,onFile){
    t.style.overflowY="hidden";
    t.addEventListener("input",function(){wsvGrow(t);});
    t.addEventListener("keydown",function(e){e.stopPropagation();
      if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();if(form.requestSubmit)form.requestSubmit();else form.dispatchEvent(new Event("submit",{cancelable:true,bubbles:true}));}
      else if(e.key==="Escape")t.blur();});
    t.addEventListener("paste",function(e){var cd=e.clipboardData;if(!cd)return;var fs=cd.files&&cd.files.length?cd.files:null;
      if(!fs){var it=cd.items||[],i;for(i=0;i<it.length;i++)if(it[i].kind==="file"){var f0=it[i].getAsFile();if(f0){fs=[f0];break;}}}
      if(fs&&fs[0]&&onFile){e.preventDefault();var f=fs[0];        try{if(/^image\//.test(f.type)&&(!f.name||/^image\.[a-z]+$/i.test(f.name)))f=new File([f],"pasted-"+Date.now().toString(36)+"."+(f.type.split("/")[1]||"png").replace("jpeg","jpg"),{type:f.type});}catch(_){}
        onFile(f);}
      setTimeout(function(){wsvGrow(t);},0);});
    form.addEventListener("dragover",function(e){if(e.dataTransfer&&Array.prototype.indexOf.call(e.dataTransfer.types||[],"Files")>=0)e.preventDefault();});
    form.addEventListener("drop",function(e){var f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];if(f&&onFile){e.preventDefault();e.stopPropagation();onFile(f);}});
    wsvGrow(t);}
  addEventListener("pagehide",function(){wsvMicStop();});
  try{window.__hamza=window.__hamza||{};window.__hamza.wsv=WSV;}catch(e){}
  window.wsvAttachHandles=window.wsvAttachHandles||{};
