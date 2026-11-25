  /* ================= REBUILD DIRECTIVE FIXES, PART 1 (25 Nov 2026, 39: "stop patching 2D overlays") =================
     1. REFINED SOUND. The oud / ney / tek sample pack and the bright synth chimes are silenced. Every interface sound now
        comes from one small set made here with Web Audio: a low glass click, a soft air whoosh, a quiet pinch tick and a low
        two-note error. No loops, no beds. It follows the stage's own sound switch (the mute toggle in More).
     2. EVERYTHING MOVES. Any panel, card or sheet can be dragged by its header with the pointer, and pinch-dragged by hand
        (17-hands.js calls rfMove). Station cards, the Hamza chat, the world card, the agent card and the tour card included.
     Nothing here touches the camera, approvals or any world. */
  // ---------- 1. sound ----------
  var RFX={last:{}};
  function rfOn(){try{if(!soundOn)return null;audioInit();if(!AC)return null;if(AC.state!=="running")AC.resume().catch(function(){});return AC;}catch(_){return null;}}
  function rfGate(id,ms){var n=performance.now();if(RFX.last[id]&&n-RFX.last[id]<(ms||90))return false;RFX.last[id]=n;return true;}
  function rfNoise(A,dur){var n=Math.max(1,Math.floor(A.sampleRate*dur)),b=A.createBuffer(1,n,A.sampleRate),d=b.getChannelData(0);for(var i=0;i<n;i++)d[i]=Math.random()*2-1;var s=A.createBufferSource();s.buffer=b;return s;}
  function rfOut(A){return (typeof master!=="undefined"&&master)?master:A.destination;}
  // low glass click: a soft 170 Hz body with a very short filtered tick on top
  function rfClick(v){var A=rfOn();if(!A||!rfGate("click",70))return;var t=A.currentTime,g=A.createGain(),o=A.createOscillator();v=v==null?1:v;
    o.type="sine";o.frequency.setValueAtTime(190,t);o.frequency.exponentialRampToValueAtTime(110,t+.07);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.07*v,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+.11);o.connect(g).connect(rfOut(A));o.start(t);o.stop(t+.13);
    var n=rfNoise(A,.02),f=A.createBiquadFilter(),g2=A.createGain();f.type="bandpass";f.frequency.value=1500;f.Q.value=1.2;g2.gain.setValueAtTime(.018*v,t);g2.gain.exponentialRampToValueAtTime(.0001,t+.02);n.connect(f).connect(g2).connect(rfOut(A));n.start(t);}
  // quiet pinch tick
  function rfTick(){var A=rfOn();if(!A||!rfGate("tick",110))return;var t=A.currentTime,o=A.createOscillator(),g=A.createGain();o.type="sine";o.frequency.setValueAtTime(340,t);o.frequency.exponentialRampToValueAtTime(220,t+.04);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.045,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+.06);o.connect(g).connect(rfOut(A));o.start(t);o.stop(t+.08);}
  // soft air whoosh for camera moves and panels
  function rfWhoosh(len){var A=rfOn();if(!A||!rfGate("whoosh",350))return;len=len||.5;var t=A.currentTime,n=rfNoise(A,len+.05),f=A.createBiquadFilter(),g=A.createGain();f.type="lowpass";f.Q.value=.6;
    f.frequency.setValueAtTime(220,t);f.frequency.exponentialRampToValueAtTime(900,t+len*.45);f.frequency.exponentialRampToValueAtTime(240,t+len);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.03,t+len*.4);g.gain.exponentialRampToValueAtTime(.0001,t+len);
    n.connect(f).connect(g).connect(rfOut(A));n.start(t);}
  // v2: one soft low thud (no pitched two-note beep): a 95 Hz body that falls to 60 Hz, low-passed so it never bites
  function rfError(){var A=rfOn();if(!A||!rfGate("err",400))return;var t=A.currentTime,o=A.createOscillator(),g=A.createGain(),f=A.createBiquadFilter();f.type="lowpass";f.frequency.value=320;o.type="sine";o.frequency.setValueAtTime(95,t);o.frequency.exponentialRampToValueAtTime(60,t+.16);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.06,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+.2);o.connect(f).connect(g).connect(rfOut(A));o.start(t);o.stop(t+.24);}
  function rfCue(id){id=String(id||"");if(/hover|proxim|approach|orbit/.test(id))return;if(/error|blocked/.test(id))return rfError();if(/pinch/.test(id))return rfTick();if(/scene|switch|world|whoosh|drawer/.test(id))return rfWhoosh(.5);
    if(/card|open|close|focus/.test(id)){rfClick(.8);return;}rfClick(1);}
  // the stage's own synth voices, replaced
  try{chime=function(){rfClick(.8);};tick=function(){rfTick();};sweep=function(){rfWhoosh(.55);};lowTone=function(){rfError();};humStart=function(){};}catch(_){}
  try{sauClick=function(){rfClick(1);};}catch(_){}
  // the tactile helper and the sample pack, both routed here (checked for a few seconds: they load after this file)
  (function(){var n=0,iv=setInterval(function(){try{var C=window.CerebroSpaceAudio;if(C&&!C.__rf){C.__rf=true;C.playTap=function(){rfClick(1);};C.playNodeSnap=function(){rfClick(.8);};C.playPinch=function(){rfTick();};C.playDrawer=function(){rfWhoosh(.4);};}
      var S=window.SM;if(S&&!S.__rf){S.__rf=true;try{S.bed(null);}catch(_){}S.trigger=function(id){rfCue(id);};S.bed=function(){};}}catch(_){}
    if(++n>60)clearInterval(iv);},250);})();
  window.addEventListener("sm:bed",function(e){e.stopImmediatePropagation();},true);
  // ---------- 2. drag anything by its header ----------
  var RF_DRAG="#envph,#hzw,#envhud,#acard,#hztc,#wsChat",RF_HANDLE=".mwh,#hzwh,.eh,.hd,.hztc-in,header";
  function rfMove(el,x,y){if(!el)return;try{if(el.classList.contains("hq")&&el.id.indexOf("hq-")===0){var id=el.id.slice(3);if(HQ.st[id]){HQ.st[id].moved=true;hqPut(id,x,y);return;}}}catch(_){}
    var r=el.getBoundingClientRect();x=Math.max(4,Math.min(innerWidth-Math.min(r.width,160),x));y=Math.max(4,Math.min(innerHeight-52,y));el.classList.remove("uibeside");el.classList.add("rfmoved");
    el.style.setProperty("left",Math.round(x)+"px","important");el.style.setProperty("top",Math.round(y)+"px","important");}
  (function(){var d=null;
    document.addEventListener("pointerdown",function(e){if(e.button||innerWidth<700)return;var t=e.target;if(!t||!t.closest||t.closest("button,a,input,select,textarea,[role=tab],[contenteditable]"))return;
      var el=t.closest(RF_DRAG);if(!el||!(t.closest(RF_HANDLE)||g2InHead(el,e.clientY)))return;var r=el.getBoundingClientRect();d={el:el,dx:e.clientX-r.left,dy:e.clientY-r.top,x0:e.clientX,y0:e.clientY,on:false,id:e.pointerId};},true);
    document.addEventListener("pointermove",function(e){if(!d||e.pointerId!==d.id)return;if(!d.on){if(Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<6)return;d.on=true;d.el.classList.add("grabbed");}
      rfMove(d.el,e.clientX-d.dx,e.clientY-d.dy);e.preventDefault();},true);
    var end=function(e){if(d&&(!e||e.pointerId===d.id)){d.el.classList.remove("grabbed");d=null;}};document.addEventListener("pointerup",end,true);document.addEventListener("pointercancel",end,true);})();
  window.__hamza=window.__hamza||{};window.__hamza.rebuild1={sound:function(k){({click:rfClick,tick:rfTick,whoosh:rfWhoosh,error:rfError})[k||"click"]();}};
