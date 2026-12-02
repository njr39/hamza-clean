  /* ================= 68 · BN · SM TOOLINGS SOUND LIBRARY, bound to the stage audio layer (29 Nov 2026) =================
     Samna's engine (vendor/sm/sm-audio.js) and synth (vendor/sm/sm-synth-music.js) load lazily after the first sound wake,
     share the stage AudioContext, and take over the old sine chimes (09-sound.js bnSmLive/bnSmFire). No page reload, no renderer rebuild.
     Rollback: ?sm=off in the URL, or delete this file. Haptics stay with bnHap (37-bn-haptics.js); the SM copy has them off.
     Files: vendor/sm/sm-synth-music.js (swap this one file for the v0.4 builds when Samna writes them). */
  var BNSM={st:"idle",loading:null,env:null,duck:false};
  function bnSmOff(){try{return /[?&]sm=off\b/.test(location.search);}catch(e){return false;}}
  function bnSmLive(){return BNSM.st==="ready"&&!!window.SM&&soundOn;}
  function bnSmFire(id,code){
    if(!bnSmLive())return;
    var o={};try{if(code&&nodes[code]&&nodes[code].group){var v=new THREE.Vector3();nodes[code].group.getWorldPosition(v);o.pos=[v.x,v.y,v.z];}}catch(e){}
    try{SM.trigger(id,o);}catch(e){}
  }
  function bnSmMuteSync(){try{window.dispatchEvent(new Event("sm:mute"));}catch(e){}}
  function bnSmScript(src){return new Promise(function(ok,no){var s=document.createElement("script");s.src=src;s.async=false;s.onload=ok;s.onerror=function(){no(new Error("load "+src));};document.head.appendChild(s);});}
  function bnSmEnv(){try{return bnScEnv();}catch(e){return "sphere";}}
  function bnSmLoad(){
    if(BNSM.loading||bnSmOff()||!AC)return BNSM.loading;
    try{Object.defineProperty(window,"soundOn",{configurable:true,get:function(){return soundOn;}});}catch(e){}
    window.SM_CONFIG={base:"assets/audio/sm/",files:false,haptics:false};
    BNSM.st="loading";
    BNSM.loading=bnSmScript("vendor/sm/sm-synth-music.js").then(function(){return bnSmScript("vendor/sm/sm-audio.js");}).then(function(){
      SM.init(AC);SM.arm();BNSM.st="ready";BNSM.env=bnSmEnv();SM.bed(BNSM.env);
      window.addEventListener("hamza-scene-env",function(ev){var e=ev&&ev.detail&&ev.detail.env;if(!e||e===BNSM.env)return;BNSM.env=e;bnSmFire("scene_switch");SM.bed(e);});
      try{var ac=document.getElementById("acard");if(ac)new MutationObserver(function(){var on=ac.classList.contains("show");if(on===BNSM.cardOn)return;BNSM.cardOn=on;if(BNSM.ready2)bnSmFire(on?"card_open":"card_close");}).observe(ac,{attributes:true,attributeFilter:["class"]});}catch(e){}
      setTimeout(function(){BNSM.ready2=true;},800);
      setInterval(function(){try{var sp=typeof HZ!=="undefined"&&HZ&&HZ.state==="speaking";if(sp!==BNSM.duck){BNSM.duck=sp;SM.duck(sp);}}catch(e){}},300);
    }).catch(function(e){BNSM.st="failed";BNSM.err=String(e&&e.message||e);try{console.warn("[sm] not bound:",BNSM.err);}catch(_){}});
    return BNSM.loading;
  }
  window.bnSmStatus=function(){return {st:BNSM.st,err:BNSM.err||null,env:BNSM.env,sm:window.SM?SM.status():null};};
  ["pointerdown","pointerup","keydown","touchend","click"].forEach(function(ev){addEventListener(ev,function(){if(soundOn&&AC&&!BNSM.loading)bnSmLoad();},{passive:true});});
