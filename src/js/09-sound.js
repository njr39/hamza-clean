  /* ================= SPATIAL SPACE SOUND ================= */
  var AC=null,master=null,hums={};
  var SCALE=[0,2,3,7,9,12,14,15,19,21,24];
  function freqFor(code){var h=0;for(var i=0;i<code.length;i++)h=(h*31+code.charCodeAt(i))>>>0;return 110*Math.pow(2,SCALE[h%SCALE.length]/12);}
  function audioInit(){if(AC)return;var A=window.AudioContext||window.webkitAudioContext;if(!A)return;AC=new A();master=AC.createGain();master.gain.value=(function(){var v=.4;try{var x=parseFloat(localStorage.getItem('hz.audio.level'));if(x>=0&&x<=1)v=x;}catch(e){}return v;})();window.addEventListener('hz:audio-level',function(e){var v=e&&e.detail&&e.detail.level;if(master&&v>=0&&v<=1)master.gain.setTargetAtTime(v,AC.currentTime,.05);});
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
    if(bnSmLive())return;   // 29 Nov: Toolings bed replaces the per-agent sine hum
    if(!soundOn||!AC||hums[code]||!GL_OK)return;var f=freqFor(code),dest=pannerFor(code),o=AC.createOscillator(),o2=AC.createOscillator(),g=AC.createGain(),lfo=AC.createOscillator(),lg=AC.createGain();
    o.type="sine";o.frequency.value=f;o2.type="triangle";o2.frequency.value=f*1.006;lfo.frequency.value=.6+(f%7)/10;lg.gain.value=.015;
    lfo.connect(lg);lg.connect(g.gain);g.gain.value=.045;o.connect(g);o2.connect(g);g.connect(dest);o.start();o2.start();lfo.start();
    tone(f*2,AC.currentTime,.25,"sine",.06,dest);
    hums[code]={stop:function(){var n=AC.currentTime;g.gain.cancelScheduledValues(n);g.gain.setTargetAtTime(.0001,n,.08);[o,o2,lfo].forEach(function(x){x.stop(n+.4)});}};
  }
  function humStop(code){if(hums[code]){hums[code].stop();delete hums[code];}}
  function chime(code){if(bnSmLive()){bnSmFire("node_focus",code);return;}if(!soundOn||!AC)return;var f=freqFor(code),t=AC.currentTime,d=GL_OK?pannerFor(code):master;
    tone(f*2,t,.5,"sine",.14,d);tone(f*3,t+.09,.5,"sine",.11,d);tone(f*4,t+.18,.9,"sine",.09,d);}
  function tick(code){if(bnSmLive()){bnSmFire("proximity_tick",code);return;}if(!soundOn||!AC)return;var t=AC.currentTime,d=GL_OK?pannerFor(code):master;tone(freqFor(code)*4,t,.12,"triangle",.08,d);}
  function lowTone(){if(bnSmLive()){bnSmFire("error");return;}if(!soundOn||!AC)return;var t=AC.currentTime;tone(150,t,.5,"sawtooth",.07);tone(110,t+.18,.7,"sawtooth",.07);}
  function sweep(){if(bnSmLive()){bnSmFire("node_approach");return;}if(!soundOn||!AC)return;var t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type="sine";o.frequency.setValueAtTime(300,t);
    o.frequency.exponentialRampToValueAtTime(900,t+.7);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.1,t+.1);g.gain.exponentialRampToValueAtTime(.0001,t+.9);
    o.connect(g);g.connect(master);o.start(t);o.stop(t+1);}
  $("snd").onclick=function(){soundOn=!soundOn;try{localStorage.setItem("cerebro.sound",soundOn?"on":"off");}catch(e){}if(soundOn){audioInit();if(AC&&AC.state==="suspended")AC.resume();if(bnSmLive())bnSmFire("unmute");else if(AC)tone(440,AC.currentTime,.3,"sine",.1);}
    else{Object.keys(hums).forEach(humStop);try{bnSmMuteSync();}catch(e){}}$("snd").textContent=L("Sound: ","الصوت: ")+(soundOn?L("on","شغال"):L("off","مقفول"));};
  $("full").onclick=function(){var d=document,e=d.documentElement;try{if(d.fullscreenElement||d.webkitFullscreenElement)(d.exitFullscreen||d.webkitExitFullscreen||function(){}).call(d);else{var r=(e.requestFullscreen||e.webkitRequestFullscreen||function(){}).call(e);if(r&&r.catch)r.catch(function(){});}}catch(x){}};   // 26 Nov: webkit fallback for iPad


  // v1.21 sound is on by default. Browsers only allow audio after one touch or key, so it wakes on the first one,
  // and resumes by itself when the tab comes back (that was the glitch: a suspended context after sleep).
  function soundWake(){if(!soundOn)return;audioInit();if(AC&&AC.state!=="running")AC.resume().catch(function(){});try{if(window.CerebroTarekMediaUnlock)window.CerebroTarekMediaUnlock();}catch(e){}}
  ["pointerdown","pointerup","keydown","touchstart","touchend","click"].forEach(function(ev){addEventListener(ev,soundWake,{passive:true});});   // iOS unlocks audio on touchend / pointerup / click, not on touchstart / pointerdown
  document.addEventListener("visibilitychange",function(){if(!document.hidden)soundWake();});
  $("snd").textContent=L("Sound: ","الصوت: ")+(soundOn?L("on","شغال"):L("off","مقفول"));
