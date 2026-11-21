  /* ================= 21 Nov 2026 WS: MIC DICTATION + ATTACH IN EVERY CHAT =================
     One shared pair of controls for the Hamza widget (#hzf) and each agent's micro-chat (#wsChat).
     Mic: the browser's own speech recognition turns speech into text in the message field. Nothing is recorded or uploaded by us; the
          browser's recogniser (Chrome, Edge, Safari) may send audio to its vendor. Tap to start, tap again to stop. English or Egyptian
          Arabic follows the stage language. Browsers without it (Firefox) get a disabled mic and a plain line saying so.
     Attach: any file from any device. No "accept" filter and no capture flag, so a phone offers camera, photos and files; a tablet or
          laptop offers its file picker. Text is read from PDF, Word, text and similar; the original bytes are saved on the Mac in the inbox. */
  var WSV={rec:null,btn:null,timer:0,pend:{},add:{},show:{}};
  function wsvMicSvg(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>';}
  function wsvClipSvg(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20 11.5 12.2 19.3a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/></svg>';}
  function wsvSR(){return window.SpeechRecognition||window.webkitSpeechRecognition||null;}
  function wsvBuzz(ms){try{if(navigator.vibrate&&!REDUCED)navigator.vibrate(ms);}catch(e){}}   // haptic on by default; the sound/guardian switch is the stage's own
  function wsvMicStop(){var r=WSV.rec,b=WSV.btn;WSV.rec=null;WSV.btn=null;clearTimeout(WSV.timer);if(r)try{r.stop();}catch(e){}
    if(b){b.classList.remove("rec");b.setAttribute("aria-pressed","false");}}
  /* wsvMic: turn button b into a dictation toggle that fills input inp */
  function wsvMic(b,inp){
    var SR=wsvSR();b.type="button";b.innerHTML=wsvMicSvg();b.setAttribute("aria-pressed","false");
    b.setAttribute("aria-label",L("Dictate with the microphone","اتكلم بالميكروفون"));
    b.title=SR?L("Tap, speak, tap again","دوس واتكلم ودوس تاني"):L("This browser has no speech recognition. Use the keyboard's dictation key.","المتصفح ده مفيهوش تحويل صوت لنص. استخدم زر الإملاء في الكيبورد.");
    if(!SR)b.classList.add("na");
    b.onclick=function(e){e.preventDefault();e.stopPropagation();try{userInput();}catch(_){}
      if(b.id==="hzmic"&&HZ&&HZ.state&&HZ.state!=="off"){try{hzMute();}catch(_){}return;}   // v1.5 in a call with Hamza this is the mute switch
      if(WSV.btn===b){wsvMicStop();return;}
      wsvMicStop();
      if(!SR){toast(b.title);return;}
      if(HZ&&HZ.conv){toast(L("You are in a call with Hamza. Just speak.","إنت في مكالمة مع همزة. اتكلم عادي."));return;}
      var r=new SR(),base=inp.value?inp.value.replace(/\s+$/,"")+" ":"";
      r.lang=LANG==="ar"?"ar-EG":"en-US";r.interimResults=true;r.continuous=true;r.maxAlternatives=1;
      r.onresult=function(ev){var t="",i;for(i=0;i<ev.results.length;i++)t+=ev.results[i][0].transcript;inp.value=base+t.trim();inp.dispatchEvent(new Event("input",{bubbles:true}));wsvGrow(inp);};
      r.onerror=function(ev){var c=ev&&ev.error;if(c==="not-allowed"||c==="service-not-allowed")toast(L("The microphone is blocked for this page. Allow it in the browser's site settings.","الميكروفون مقفول للصفحة دي. افتحه من إعدادات الموقع في المتصفح."));
        else if(c==="no-speech")toast(L("Heard nothing. Tap the mic and try again.","ما سمعتش حاجة. دوس الميكروفون وجرّب تاني."));
        else if(c&&c!=="aborted")toast(L("Dictation stopped: ","الإملاء وقف: ")+c);};
      r.onend=function(){if(WSV.rec===r)wsvMicStop();};
      try{r.start();}catch(x){toast(L("Could not start the microphone.","مقدرتش أشغّل الميكروفون."));return;}
      WSV.rec=r;WSV.btn=b;b.classList.add("rec");b.setAttribute("aria-pressed","true");wsvBuzz(12);
      WSV.timer=setTimeout(wsvMicStop,90e3);};   // never left listening: it stops itself after 90 seconds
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
