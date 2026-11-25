  /* ================= SPATIAL SPACE SOUND ================= */
  var AC=null,master=null,hums={};
  var SCALE=[0,2,3,7,9,12,14,15,19,21,24];
  function freqFor(code){var h=0;for(var i=0;i<code.length;i++)h=(h*31+code.charCodeAt(i))>>>0;return 110*Math.pow(2,SCALE[h%SCALE.length]/12);}
  function audioInit(){if(AC)return;var A=window.AudioContext||window.webkitAudioContext;if(!A)return;AC=new A();master=AC.createGain();master.gain.value=.55;
    var comp=AC.createDynamicsCompressor();master.connect(comp);comp.connect(AC.destination);}
  function pannerFor(code){
    var p=AC.createPanner();p.panningModel="HRTF";p.distanceModel="inverse";p.refDistance=6;p.rolloffFactor=1;
    var n=nodes[code],v=new THREE.Vector3();if(n&&n.group)n.group.getWorldPosition(v);setPos(p,v);p.connect(master);return p;
  }
  function setPos(p,v){if(p.positionX){p.positionX.value=v.x;p.positionY.value=v.y;p.positionZ.value=v.z;}else p.setPosition(v.x,v.y,v.z);}
  function updateListener(){
    if(!AC||!camera)return;var L=AC.listener,c=camera.position,f=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion),u=camera.up;
    if(L.positionX){L.positionX.value=c.x;L.positionY.value=c.y;L.positionZ.value=c.z;L.forwardX.value=f.x;L.forwardY.value=f.y;L.forwardZ.value=f.z;L.upX.value=u.x;L.upY.value=u.y;L.upZ.value=u.z;}
    else{L.setPosition(c.x,c.y,c.z);L.setOrientation(f.x,f.y,f.z,u.x,u.y,u.z);}
  }
  function tone(f,t0,dur,type,vol,dest){var o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t0);
    g.gain.setValueAtTime(.0001,t0);g.gain.exponentialRampToValueAtTime(vol,t0+.02);g.gain.exponentialRampToValueAtTime(.0001,t0+dur);
    o.connect(g);g.connect(dest||master);o.start(t0);o.stop(t0+dur+.05);}
  function humStart(code){
    if(!soundOn||!AC||hums[code]||!GL_OK)return;var f=freqFor(code),dest=pannerFor(code),o=AC.createOscillator(),o2=AC.createOscillator(),g=AC.createGain(),lfo=AC.createOscillator(),lg=AC.createGain();
    o.type="sine";o.frequency.value=f;o2.type="triangle";o2.frequency.value=f*1.006;lfo.frequency.value=.6+(f%7)/10;lg.gain.value=.015;
    lfo.connect(lg);lg.connect(g.gain);g.gain.value=.045;o.connect(g);o2.connect(g);g.connect(dest);o.start();o2.start();lfo.start();
    hums[code]={stop:function(){var n=AC.currentTime;g.gain.cancelScheduledValues(n);g.gain.setTargetAtTime(.0001,n,.08);[o,o2,lfo].forEach(function(x){x.stop(n+.4)});}};
  }
  function humStop(code){if(hums[code]){hums[code].stop();delete hums[code];}}
  /* v2 (Banna, 25 Nov 2026, Tarek: no childish sound effects): the bell chimes, triangle blips, sawtooth drone and rising sine sweep are gone. Every UI cue is now the refined set in
     65-rebuild-fixes.js (rfClick: low glass click, rfTick: quiet pinch tick, rfWhoosh: soft air whoosh, rfError: low soft thud). Same names, so every old caller keeps working. */
  function chime(code){if(!soundOn||!AC)return;rfClick(.8);}
  function tick(code){if(!soundOn||!AC)return;rfTick();}
  function lowTone(){if(!soundOn||!AC)return;rfError();}
  function sweep(){if(!soundOn||!AC)return;rfWhoosh(.5);}
  $("snd").onclick=function(){soundOn=!soundOn;try{localStorage.setItem("cerebro.sound",soundOn?"on":"off");}catch(e){}if(soundOn){audioInit();if(AC&&AC.state==="suspended")AC.resume();if(AC)rfClick(.8);}
    else Object.keys(hums).forEach(humStop);$("snd").textContent=L("Sound: ","الصوت: ")+(soundOn?L("on","شغال"):L("off","مقفول"));};
  // v1.48 (Wasla, 25 Nov 2026): one full screen toggle for #full and #wsxfull. Standard API, then webkit, then (inside an iframe) a new tab,
  // then an immersive view that hides the HUD. The user always gets a message when the browser refuses.
  function wsfsNative(){return !!(document.fullscreenElement||document.webkitFullscreenElement);}
  function wsfsOn(){return wsfsNative()||document.body.classList.contains("wsfs-imm");}
  function wsfsSync(){var on=wsfsOn(),t=on?L("Exit full screen","اخرج من ملء الشاشة"):L("Full screen","ملء الشاشة");
    ["wsxfull","full"].forEach(function(id){var f=$(id);if(!f)return;f.classList.toggle("on",on);f.setAttribute("aria-pressed",on?"true":"false");
      if(id==="wsxfull"&&f.title!==t){f.title=t;f.setAttribute("aria-label",t);}});}
  function wsfsFallback(){var framed=false;try{framed=window.top!==window.self;}catch(e){framed=true;}
    if(framed){var w=null;try{w=window.open(location.href,"_blank");}catch(e){}
      if(w){toast(L("Full screen is blocked inside this page, so the stage opened in its own tab.","ملء الشاشة ممنوع داخل الصفحة دي، فتحت المنصة في تبويب لوحدها."));return;}}
    document.body.classList.add("wsfs-imm");
    var xb=$("wsfsexit");if(!xb){xb=document.createElement("button");xb.id="wsfsexit";xb.type="button";document.body.append(xb);xb.onclick=function(){document.body.classList.remove("wsfs-imm");wsfsSync();};}
    xb.textContent=L("Exit full screen","اخرج من ملء الشاشة");wsfsSync();
    toast(L("This browser has no full screen for pages. Immersive view is on: the panels are hidden. Press Esc or the button to leave.","المتصفح ده مفيهوش ملء شاشة للصفحات. شغّلت العرض الكامل: اللوحات مخفية. اضغط Esc أو الزرار للخروج."));}
  function wsfsToggle(){var d=document,e=d.documentElement;
    try{
      if(d.body.classList.contains("wsfs-imm")){d.body.classList.remove("wsfs-imm");wsfsSync();return;}
      if(wsfsNative()){var x=d.exitFullscreen||d.webkitExitFullscreen;if(x){var rx=x.call(d);if(rx&&rx.catch)rx.catch(function(){});}return;}
      var req=e.requestFullscreen||e.webkitRequestFullscreen;
      if(!req){wsfsFallback();return;}
      var r=req.call(e);if(r&&r.then)r.then(function(){setTimeout(wsfsSync,60);},function(){wsfsFallback();});
    }catch(err){wsfsFallback();}
    setTimeout(wsfsSync,150);}
  ["fullscreenchange","webkitfullscreenchange"].forEach(function(ev){document.addEventListener(ev,function(){try{wsfsSync();}catch(e){}});});
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&document.body.classList.contains("wsfs-imm")){e.stopImmediatePropagation();document.body.classList.remove("wsfs-imm");wsfsSync();}},true);
  $("full").onclick=function(){wsfsToggle();};


  // v1.21 sound is on by default. Browsers only allow audio after one touch or key, so it wakes on the first one,
  // and resumes by itself when the tab comes back (that was the glitch: a suspended context after sleep).
  function soundWake(){if(!soundOn)return;audioInit();if(AC&&AC.state!=="running")AC.resume().catch(function(){});try{if(window.CerebroTarekMediaUnlock)window.CerebroTarekMediaUnlock();}catch(e){}}
  ["pointerdown","keydown","touchstart"].forEach(function(ev){addEventListener(ev,soundWake,{passive:true});});
  document.addEventListener("visibilitychange",function(){if(!document.hidden)soundWake();});
  $("snd").textContent=L("Sound: ","الصوت: ")+(soundOn?L("on","شغال"):L("off","مقفول"));
