(function(){
(function (root) {
  class TactileSpaceAudio {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.muted = false;
      this.dragGain = null;
      this.dragFilter = null;
      this.isUnlocked = false;
      this.px = 0.5; this.py = 0.6;   // last touch / pointer / hand-cursor point, 0..1 of the screen: where a sound with no point of its own comes from
      this.dragPan = null;
    }

    // 25 Nov 2026 SPATIAL: every sound is placed with an HRTF PannerNode where it happened. The listener sits at the origin looking down -z (the
    // Web Audio default), the screen is a window 1.2 in front of it: left edge x -1.8, right edge x +1.8, top y +1, bottom y -1. A tap on the left
    // panel is heard on the left, a hand cursor on the right is heard on the right. Distance does not change the volume (rolloff is gentle), only the direction.
    // pos is {x, y} in screen pixels; with no pos the last touch point is used.
    note(x, y) {
      if (typeof x !== "number" || typeof y !== "number" || !(root.innerWidth > 0)) return;
      this.px = Math.min(1, Math.max(0, x / root.innerWidth)); this.py = Math.min(1, Math.max(0, y / root.innerHeight));
    }

    _place(pan, pos) {
      var nx = this.px, ny = this.py;
      if (pos && typeof pos.x === "number" && typeof pos.y === "number" && root.innerWidth > 0) {
        nx = Math.min(1, Math.max(0, pos.x / root.innerWidth)); ny = Math.min(1, Math.max(0, pos.y / root.innerHeight));
      }
      var x = (nx * 2 - 1) * 1.8, y = (1 - ny * 2), z = -1.2;
      try {
        if (pan.positionX) { pan.positionX.value = x; pan.positionY.value = y; pan.positionZ.value = z; } else pan.setPosition(x, y, z);
      } catch (e) {}
    }

    // the node a sound should connect to: its own panner (placed at pos), then the master gain
    _dest(pos) {
      if (!this.ctx || !this.masterGain) return null;
      if (!this.ctx.createPanner) return this.masterGain;
      try {
        var pan = this.ctx.createPanner();
        pan.panningModel = "HRTF"; pan.distanceModel = "inverse"; pan.refDistance = 1; pan.maxDistance = 10; pan.rolloffFactor = 0.3;
        this._place(pan, pos);
        pan.connect(this.masterGain);
        return pan;
      } catch (e) { return this.masterGain; }
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state !== "running") this.ctx.resume().catch(function () {});   // "suspended" at start, "interrupted" after a call or sleep on iOS
        return;
      }
      var AudioCtx = root.AudioContext || root.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.35;
        this.masterGain.connect(this.ctx.destination);
        this._initDragShimmer();
        // iOS only counts a context as unlocked once something has been started inside the gesture: one silent sample does it
        try { var b = this.ctx.createBuffer(1, 1, 22050), src = this.ctx.createBufferSource(); src.buffer = b; src.connect(this.ctx.destination); src.start(0); } catch (e) {}
        if (this.ctx.state !== "running") this.ctx.resume().catch(function () {});
        this.isUnlocked = true;
      } catch (e) {
        this.ctx = null;
        this.masterGain = null;
      }
    }

    setMuted(muted) {
      muted = !!muted;
      if (muted === this.muted) return;
      this.muted = muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.35, this.ctx.currentTime, 0.05);
      }
    }

    haptic(pattern) {
      if (this.muted) return;
      if (root.CerebroHaptic) root.CerebroHaptic.buzz(pattern == null ? 10 : pattern);
    }

    _tone(frequency, endFrequency, duration, volume, type, pos) {
      if (!this.ctx || !this.masterGain || this.muted) return;
      var now = this.ctx.currentTime, osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(frequency, now);
      if (endFrequency > 0) osc.frequency.exponentialRampToValueAtTime(endFrequency, now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain).connect(this._dest(pos) || this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.005);
    }

    playTap(pitch, pattern, pos) {
      this.haptic(pattern == null ? 10 : pattern);
      if (!this.ctx || this.muted) return;
      if (this.ctx.state === "suspended") this.ctx.resume().catch(function () {});
      var now = this.ctx.currentTime, out = this._dest(pos) || this.masterGain;
      var osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(pitch || 920, now);
      osc.frequency.exponentialRampToValueAtTime((pitch || 920) * 0.65, now + 0.055);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.065);

      var sub = this.ctx.createOscillator(), subGain = this.ctx.createGain();
      sub.type = "sine";
      sub.frequency.setValueAtTime(68, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 0.04);
      subGain.gain.setValueAtTime(0.28, now);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      sub.connect(subGain).connect(out);
      sub.start(now);
      sub.stop(now + 0.05);
    }

    playNodeSnap(pos) {
      this.playTap(1280, 6, pos);
    }

    playPinch(pattern, pos) {
      this.haptic(pattern == null ? 14 : pattern);
      this._tone(520, 390, 0.07, 0.08, "sine", pos);
      this._tone(780, 560, 0.09, 0.06, "sine", pos);
    }

    playDrawer(pos) {
      this.haptic(14);
      this._tone(140, 320, 0.18, 0.08, "sine", pos || { x: root.innerWidth * 0.5, y: root.innerHeight });   // the drawer rises from the bottom edge
    }

    _initDragShimmer() {
      var bufferSize = this.ctx.sampleRate * 2;
      var buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      var noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      this.dragFilter = this.ctx.createBiquadFilter();
      this.dragFilter.type = "bandpass";
      this.dragFilter.frequency.value = 240;
      this.dragFilter.Q.value = 3.2;
      this.dragGain = this.ctx.createGain();
      this.dragGain.gain.value = 0;
      this.dragPan = this._dest(null);
      noise.connect(this.dragFilter).connect(this.dragGain).connect(this.dragPan || this.masterGain);
      noise.start();
    }

    updateTouchDrag(velocity) {
      if (!this.ctx || !this.dragGain || this.muted) return;
      var now = this.ctx.currentTime, speed = Math.min(1, Math.max(0, velocity || 0));
      if (this.dragPan && this.dragPan !== this.masterGain) this._place(this.dragPan, null);
      this.dragFilter.frequency.setTargetAtTime(180 + speed * 680, now, 0.06);
      this.dragGain.gain.setTargetAtTime(speed * 0.14, now, 0.05);
    }

    endTouchDrag() {
      if (this.ctx && this.dragGain) this.dragGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  /* ---------- haptics: one helper for the whole stage ----------
     Android (Chrome, Firefox) has navigator.vibrate. iPhone and iPad do not (Safari and Chrome on iOS both run on WebKit, which has no vibrate).
     iOS 18 and later give an iPhone a light tick when a <input type="checkbox" switch> is toggled by a real touch, so that is used there.
     iPads have no haptic motor at all: the switch trick does nothing on an iPad, and nothing in a web page can change that. The soft sub-bass thump
     in playTap() is the only touch feedback an iPad can give. The switch tick only works inside a real touch, never from a camera hand gesture. */
  var hapSw = null;
  function hapSwitch() {
    if (hapSw) return hapSw;
    try {
      var lab = document.createElement("label");
      lab.setAttribute("aria-hidden", "true");
      lab.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden";
      var inp = document.createElement("input"); inp.type = "checkbox"; inp.setAttribute("switch", ""); inp.tabIndex = -1;
      lab.appendChild(inp); (document.body || document.documentElement).appendChild(lab); hapSw = lab;
    } catch (e) { hapSw = null; }
    return hapSw;
  }
  var IOS = /iPad|iPhone|iPod/.test(root.navigator.userAgent) || (root.navigator.platform === "MacIntel" && root.navigator.maxTouchPoints > 1);
  function iosTick() { try { var l = hapSwitch(); if (l) l.click(); } catch (e) {} }   // outside a real touch the browser ignores it: harmless
  root.CerebroHaptic = root.CerebroHaptic || {
    // what this device can do, in words (also used for tests): "vibrate" (Android), "switch" (iPhone iOS 18+, may tick), "none" (iPad, desktop)
    kind: typeof root.navigator.vibrate === "function" ? "vibrate" : (IOS ? "switch" : "none"),
    buzz: function (pattern) {
      try {
        if (typeof root.navigator.vibrate === "function") { root.navigator.vibrate(pattern); return true; }
        if (!IOS) return false;
        var p = Array.isArray(pattern) ? pattern : [pattern], t = 0;   // a pattern is a list of buzz, gap, buzz...: one tick at the start of each buzz
        for (var i = 0; i < p.length; i += 2) { if (t === 0) iosTick(); else (function () { setTimeout(iosTick, t); })(); t += (p[i] || 0) + (p[i + 1] || 0); }
        return true;
      } catch (e) { return false; }
    }
  };

  root.CerebroSpaceAudio = root.CerebroSpaceAudio || new TactileSpaceAudio();
  function unlockAudio() {
    root.CerebroSpaceAudio.unlock();
    if (typeof root.CerebroTarekMediaUnlock === "function") root.CerebroTarekMediaUnlock();
  }
  // iOS unlocks audio on touchend / pointerup / click, not on touchstart / pointerdown: listen for all of them, and wake up again when the tab comes back
  ["pointerdown", "pointerup", "touchstart", "touchend", "click", "keydown"].forEach(function (eventName) {
    root.addEventListener(eventName, unlockAudio, { capture: true, passive: true });
  });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { var a = root.CerebroSpaceAudio; if (a.ctx && a.ctx.state !== "running") a.ctx.resume().catch(function () {}); } });
  // keep track of where the finger or mouse is, so a sound with no point of its own still comes from there
  ["pointerdown", "pointermove"].forEach(function (eventName) {
    root.addEventListener(eventName, function (e) { root.CerebroSpaceAudio.note(e.clientX, e.clientY); }, { capture: true, passive: true });
  });
})(window);

/* 00-core.js */
  var $=function(i){return document.getElementById(i)};
  var HTTP=/^https?:$/.test(location.protocol);
  // Login token for the online door. Kept in this tab (sessionStorage) because embedded pages often cannot keep cookies.
  var TOKEN=null; try{TOKEN=sessionStorage.getItem("cerebro.t");}catch(e){} try{if(!TOKEN)TOKEN=localStorage.getItem("cerebro.t");}catch(e){}   // 28 Nov 2026 (39): cerebro-26 is the owner stage; the sign-in made inside the Wix frame is remembered on that device
  var EMBEDDED=(function(){try{return window.self!==window.top;}catch(e){return true;}})();
  function withT(u){return TOKEN?u+(u.indexOf("?")>=0?"&":"?")+"t="+TOKEN:u;}
  var URL=(new URLSearchParams(location.search)).get("brain")||(HTTP?(location.protocol==="https:"?"wss://":"ws://")+location.host:"ws://localhost:8787");
  var REDUCED=matchMedia("(prefers-reduced-motion: reduce)").matches;
  /* ================= READING TIME (26 Nov 2026, Tarek's order) =================
     Text that changes by itself (the introduction verses, the stage captions) stays on screen long enough to be read before the next one replaces it.
     hold = max(min, base + perWord * words), in seconds. Tune the four numbers here and nowhere else.
       min        shortest time any text stays up
       base       a fixed part, for finding the text
       perWordEn  per English word
       perWordAr  per Arabic word (a little longer) */
  var HZ_READING={min:2.0,base:1.0,perWordEn:.30,perWordAr:.35};
  function hzReadSecs(text){var t=String(text||"").trim();if(!t)return 0;var n=t.split(/\s+/).filter(Boolean).length,
      ar=(t.match(/[\u0600-\u06ff]/g)||[]).length>(t.match(/[A-Za-z]/g)||[]).length;
    return Math.max(HZ_READING.min,HZ_READING.base+n*(ar?HZ_READING.perWordAr:HZ_READING.perWordEn));}
  // v1.10 LOOK: "glass" is the cinematic liquid-glass look from CRB_NJR_26 (spheres, nodes, connectors, UI). Preview until Tarek approves.
  var LOOK="glass"; // v1.18: glass is the only look
  var GLASS=LOOK==="glass",glassMats=[],cardiacMats=[],beads=[];
  // v1.10 language: English or Egyptian Arabic (Arabic UI wording is a draft for Tarek's approval). Agent names stay in Latin letters.
  var LANG=(function(){try{return localStorage.getItem("cerebro.lang")==="ar"?"ar":"en";}catch(e){return "en";}})();
  function L(en,ar){return LANG==="ar"?ar:en;}if(GLASS)document.documentElement.classList.add("look-glass");
  var ACOL={KR:0xd4af37,GD:0xe9eef5,BL:0x4c8dff,EG:0xff7a3d,MN:0x2ec4b6,DR:0x7bd88f,FK:0xffd23f,KT:0xf4a261,BN:0x8ecae6,ZB:0xc7f464,MU:0x00b4d8,RS:0xff9ecd,SM:0xffb703,DW:0x90be6d,HR:0xff6b6b,WS:0x06d6a0,AM:0xe76f51,HS:0xa7c957,BI:0xb08d57,MZ:0x6ec9ff,PP:0xa3fffc};
  var COL={idle:0x3c4a66,working:0xffb454,done:0x4f9dff,blocked:0xff5a64,core:0x5ee1ff,wire:0x5a7fc0};
  var statusEl=$("status"), holdBox=$("hold"), holdTxt=$("holdtxt"), actions=$("actions"), noteEl=$("note"),
      acard=$("acard"), log=$("log"), who=$("who"), c1=$("c1"), c2=$("c2"), ws, heldChain=null, soundOn=(function(){try{return localStorage.getItem("cerebro.sound")!=="off";}catch(e){return true;}})();
  var agents=[], nodes={};
  function say(t){var d=document.createElement("div");d.textContent=t;log.prepend(d);while(log.children.length>60)log.lastChild.remove();try{hqActivityTick();}catch(e){}}
  var PHONE=window.matchMedia("(max-width:640px)").matches;if(PHONE){$("tog").textContent="Menu";}
  $("tog").onclick=function(){if(!$("more").classList.contains("open")){try{Object.keys(HQ.st).forEach(function(k){if(HQ.st[k].open)hqClose(k);});var lq=$("hqlaunch");if(lq)lq.classList.remove("open");}catch(e){}}$("more").classList.toggle("open");document.body.classList.toggle("showlog",$("more").classList.contains("open"));$("top").classList.toggle("menu",$("more").classList.contains("open"));if(PHONE){var o=$("top").classList.toggle("expanded");$("tog").textContent=o?L("Close","اقفل"):L("Menu","القايمة");}};


/* 01-webgl.js */
  /* ================= WEBGL CHECK ================= */
  var GL_OK=(function(){try{var c=document.createElement("canvas");return !!(window.THREE&&(c.getContext("webgl")||c.getContext("experimental-webgl")));}catch(e){return false;}})();


/* 02-scene.js */
  /* ================= SCENE ================= */
  var renderer,scene,camera,coreGroup,shell,orbit,gallery,raycaster,mouse,composer=null,bloom=null,bokeh=null,lens=null,flare=null,sky=null,pickables=[],packets=[],ripples=[],holoMats=[],flowMats=[];
  var REDUCED_FX=/[?&]lite=1/.test(location.search);
  var BN_VOID=0x07111f;   // v1.37 SR-03: THE void colour, one value in one place (locked stage token --hz-stage, flag F3). The clear colour, the fog, the reel tint and the sky dome all read it.
  // v1.40, 18 Nov 2026, Banna (Tarek's live prompt): the media-kit reel behind the sphere is OFF by default. It was the one thing that made the
  // background differ by view: the reel at .58 on the core view, and inside a world the same plane dimmed to 0, which painted the centre of
  // the frame pure black over the sky dome. With it off, every view shows the one sky dome built from BN_VOID. stage.html?reel=1 brings it back.
  var BN_REEL=/[?&]reel=1/.test(location.search);
  // v1.41, 19 Nov 2026, Banna (Tarek's live prompt): the main background is a sunset sky and cloud dome, painted in the calm, soft-streaked, photographic
  // style of Tarek's reference (clean gradient, long thin stratus, hazy horizon, one low sun). stage.html?sky=void brings the old dark void dome back.
  var BN_SKY_VOID=!/[?&]sky=sunset/.test(location.search);   // v1.47 (19 Nov 2026, Tarek's live prompt): the default is the deep obsidian void again; ?sky=sunset brings the v1.41 dome back
  var SPHERE_PRESETS={
    hamzaSphereCore:{id:"hamza-sphere-core",atmosphereStrength:.72,surfaceDriftSpeed:.22,ringOpacity:.42,haloScale:1.32},
    futureEnvironmentSphere:{id:"future-environment-sphere",atmosphereStrength:.55,surfaceDriftSpeed:.14,ringOpacity:.28,haloScale:1.24}
  };
  var ACTIVE_SPHERE_PRESET=SPHERE_PRESETS.hamzaSphereCore;
  var R=9; function baseRadius(){var a=innerWidth/innerHeight,tv=Math.tan(23*Math.PI/180);return Math.max((typeof WORLD_EXT==="number"?WORLD_EXT:12.2)/(tv*a),11.6/tv)*1.04;}   // fit the whole sphere, any screen shape
  function initialRadius(){return innerWidth<=768?Math.max(20,R*2.85):baseRadius();}
  var LV=GL_OK?new THREE.Vector3():null,PHONE_W=innerWidth<640, MAXR=Math.max(70,baseRadius()*1.7), cam={theta:0.6,phi:1.15,radius:initialRadius(),tTheta:0.6,tPhi:1.15,tRadius:initialRadius(),vT:0,vP:0,vR:0};
  if(GL_OK){
    renderer=new THREE.WebGLRenderer({canvas:$("gl"),antialias:true,powerPreference:"high-performance"});
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.75)); renderer.setSize(innerWidth,innerHeight);
    renderer.setClearColor(BN_VOID,1);
    // v1.37 SR-03, 18 Nov 2026, Banna: the ACES tone map added earlier today (toneMapping=ACESFilmicToneMapping, exposure 1.05) is taken out again.
    // In r128 it runs inside every built-in material (node bodies, glow sprites, labels, world models) but not inside the custom shaders
    // (core, shells, sky, tethers), so half the scene was graded and half was not: dim emissive hues were crushed and desaturated, and
    // bright parts were pressed under the bloom threshold. The yellow flip it was added for is held by the grade cap in 18-render-loop.js and the ice rim below.
    renderer.toneMapping=THREE.AgXToneMapping||THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.05;
    scene=new THREE.Scene(); scene.fog=new THREE.FogExp2(BN_SKY_VOID?BN_VOID:0x6f7f9a,GLASS?0.012:0.016);   // v1.41: far parts fade into the dusk haze, not into black, under the sunset dome
    camera=new THREE.PerspectiveCamera(50,innerWidth/innerHeight,0.1,400);
    raycaster=new THREE.Raycaster(); mouse=new THREE.Vector2();
    // image-based lighting: a studio environment so metal and glass reflect like real materials
    if(THREE.RoomEnvironment){var pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(new THREE.RoomEnvironment(),0.04).texture;}
    var bnAmbient=new THREE.AmbientLight(BN_SKY_VOID?0x1c2a40:0x6080b0,BN_SKY_VOID?0.12:0.25);scene.add(bnAmbient);var faceLight=new THREE.PointLight(0xeef4f7,.22,0);camera.add(faceLight);scene.add(camera);   // bnAmbient is named so wsVoidLock (35-scene-controller.js) can hold it
    // v1.19 NOJJ media-kit reel as the cinematic backdrop: muted loop, graded + dimmed so the stage keeps contrast
    try{
      var bgv=document.createElement("video");bgv.muted=true;bgv.loop=true;bgv.autoplay=true;bgv.playsInline=true;bgv.setAttribute("playsinline","");bgv.setAttribute("webkit-playsinline","");bgv.preload=BN_REEL?"auto":"none";if(BN_REEL)bgv.src="assets/bg-reel.mp4";   // v1.40: no source unless ?reel=1, so the plane below never becomes visible and the video is never downloaded
      var bgPlay=function(){var pr=bgv.play();if(pr&&pr.catch)pr.catch(function(){});};bgPlay();
      addEventListener("pointerdown",bgPlay,{once:true});document.addEventListener("visibilitychange",function(){if(!document.hidden)bgPlay();});
      var vtex=new THREE.VideoTexture(bgv);vtex.minFilter=THREE.LinearFilter;vtex.magFilter=THREE.LinearFilter;
      var bgMat=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,
        uniforms:{tV:{value:vtex},uAsp:{value:innerWidth/innerHeight},uDim:{value:.58},uTint:{value:new THREE.Color(BN_VOID)}},
        vertexShader:"varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:"uniform sampler2D tV;uniform float uAsp,uDim;uniform vec3 uTint;varying vec2 vUv;void main(){"+
          "vec2 c=vUv-.5;vec2 uv=.5+c*vec2(min(1.,uAsp),min(1.,1./uAsp));"+
          "vec3 col=texture2D(tV,uv).rgb;col=pow(col,vec3(1.18));"+
          "float vg=smoothstep(.95,.3,length(c)*1.55);"+
          "col=mix(uTint,col*uDim,vg);gl_FragColor=vec4(col,1.);}"});
      var bgPlane=new THREE.Mesh(new THREE.PlaneGeometry(1,1),bgMat);bgPlane.renderOrder=-999;bgPlane.frustumCulled=false;bgPlane.visible=false;
      var BGD=170;bgPlane.position.set(0,0,-BGD);camera.add(bgPlane);
      bgv.addEventListener("loadeddata",function(){bgPlane.visible=BN_REEL;});bgv.addEventListener("error",function(){bgPlane.visible=false;});
      var bgFit=function(){var h=2*BGD*Math.tan(camera.fov*Math.PI/360),w=h*camera.aspect;bgPlane.scale.set(w,h,1);bgMat.uniforms.uAsp.value=camera.aspect;};
      bgFit();window.__bgFit=bgFit;window.__bgMat=bgMat;
    }catch(e){}
    var key=new THREE.PointLight(0x4cc9f0,2.2,60); scene.add(key);
    var rim=new THREE.DirectionalLight(0x4cc9f0,1.8); rim.position.set(-10,8,-6); scene.add(rim);
    var hemi=new THREE.HemisphereLight(0x142632,0x050505,.45); scene.add(hemi);
    // bloom: glowing parts bleed light like a real lens
    if(THREE.EffectComposer&&THREE.UnrealBloomPass&&!REDUCED_FX){
      composer=new THREE.EffectComposer(renderer); composer.addPass(new THREE.RenderPass(scene,camera));
      if(THREE.BokehPass){bokeh=new THREE.BokehPass(scene,camera,{focus:20,aperture:.0012,maxblur:.009,width:innerWidth,height:innerHeight});composer.addPass(bokeh);}
      bloom=new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),GLASS?.42:0.75,GLASS?.55:0.5,.85); composer.addPass(bloom);
      lens=new THREE.ShaderPass({uniforms:{tDiffuse:{value:null},uTime:{value:0},uCA:{value:GLASS?0:.0013},uGrain:{value:GLASS?.025:.045},uVig:{value:1.0},uWarm:{value:0},uCon:{value:1},uSat:{value:1},uLift:{value:0}},
        vertexShader:"varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:"uniform sampler2D tDiffuse;uniform float uTime,uCA,uGrain,uVig,uWarm,uCon,uSat,uLift;varying vec2 vUv;"+
          "float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}"+
          "void main(){vec2 c=vUv-.5;float r2=dot(c,c);vec2 o=c*uCA*(1.+r2*3.);"+
          "vec3 col=vec3(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b);"+
          "float lum=dot(col,vec3(.299,.587,.114));"+
          "col+=vec3(-.012,.012,.03)*(1.-lum)+vec3(.012,.014,.018)*lum;"+   // teal shadows, neutral-cool highlights (v1.33: the warm highlight push is gone)
          "col=(col-.5)*uCon+.5+uLift;float l2=dot(col,vec3(.299,.587,.114));col=mix(vec3(l2),col,uSat);col*=vec3(1.+uWarm*.1,1.+uWarm*.02,1.-uWarm*.12);"+"col*=mix(1.,smoothstep(.98,.22,length(c)*1.25),min(1.,uVig*.85));"+
          "col+=(h(vUv*vec2(1733.,977.)+uTime)-.5)*uGrain;gl_FragColor=vec4(col,1.);}"});
      composer.addPass(lens);
    }

    // v1.33, 18 Nov 2026, Banna: obsidian void. The warm amber haze that filled the lower hemisphere is removed, the
    // nebula is darker, the low sky falls off to black, and the result is capped so no view angle can leave the cool dark range.
    sky=new THREE.Mesh(new THREE.SphereGeometry(190,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{uTime:{value:0},uSun:{value:BN_SKY_VOID?0:1},uVoid:{value:new THREE.Color(BN_VOID)}},
      vertexShader:"varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:"uniform float uTime,uSun;uniform vec3 uVoid;varying vec3 vD;float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}"+
        "float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}"+
        "float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}"+
        // v1.41 sunset dome: soft gradient (deep dusk blue at the zenith, hazy peach-coral at the horizon, one low sun), two layers of long thin stratus
        // streaks (a thicker one and a high cirrus one) lit orange on the sun side and blue-grey away from it. The camera sits above the horizon looking
        // down, so most of the frame is the lower hemisphere: it is painted as the same sky seen from above (a calm sunlit cloud sea), mirrored with its own seed.
        "float bnf(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p*=2.02;a*=.5;}return s;}"+
        "vec3 bnSky(vec3 d){float y=d.y,ay=abs(y),dn=step(y,0.);vec3 sd=normalize(vec3(-.42,.03,-.9));float sd0=dot(d,sd),sf=sd0*.5+.5,warm=pow(sf,2.4);"+
          "vec3 hor=mix(vec3(.74,.60,.55),vec3(1.,.70,.42),warm);vec3 low=mix(vec3(.55,.62,.74),vec3(.95,.55,.36),warm);"+
          "vec3 mid=mix(vec3(.30,.46,.67),vec3(.52,.56,.66),warm*.6);vec3 zen=mix(vec3(.10,.22,.42),vec3(.15,.23,.38),dn);"+
          "vec3 c=mix(hor,low,smoothstep(0.,.09,ay));c=mix(c,mid,smoothstep(.05,.36,ay));c=mix(c,zen,smoothstep(.28,.95,ay));"+
          "float sp=max(sd0,0.);c+=vec3(.50,.22,.05)*pow(sp,4.)*(1.-smoothstep(0.,.5,ay));c+=vec3(1.,.78,.5)*(pow(sp,90.)*.9+pow(sp,900.)*3.);"+
          "vec2 uv=d.xz/(ay+.16);uv.y+=dn*11.;float t=uTime;"+
          "float f1=bnf(vec3(uv.x*.34+t*.004,uv.y*1.4,3.1+dn*2.));float f2=bnf(vec3(uv.x*.16-t*.003,uv.y*3.1+7.,1.7));"+
          "float haze=smoothstep(0.,.11,ay);float cov1=smoothstep(.44,.72,f1)*haze;float cov2=smoothstep(.5,.78,f2)*.5*haze;"+
          "vec3 lit=mix(vec3(.60,.64,.78),vec3(1.,.66,.42),clamp(warm*1.5,0.,1.));vec3 cc=mix(lit*1.06,lit*vec3(.58,.62,.78),smoothstep(.56,.9,f1));"+
          "c=mix(c,cc,cov1*.92);c=mix(c,lit*1.12,cov2);c+=(h(d*913.)-.5)/255.;return min(c,vec3(1.4));}"+
        "void main(){if(uSun>.5){gl_FragColor=vec4(bnSky(normalize(vD)),1.);return;}vec3 d=normalize(vD);float m=fbm(d*2.4+vec3(uTime*.006,0.,0.));float k=fbm(d*5.1-vec3(0.,uTime*.004,0.));"+
        // v1.37 SR-03: every dome colour is derived from uVoid (BN_VOID). The cloud only moves between .45 and 1.5 times the void, so the
        // dome is one dark void from every angle: Core, UNMADE and El Batron Talent share this one dome, there is no per-view sky.
        "vec3 navy=uVoid*.45,blue=uVoid*vec3(.9,1.1,1.5),teal=uVoid*vec3(.6,.9,.9);"+
        "vec3 c=navy;c=mix(c,blue,smoothstep(.35,.8,m)*.9);c=mix(c,teal,smoothstep(.5,.85,k)*.8);c*=mix(1.,.55,smoothstep(.15,-.45,d.y));"+
        "c=min(c,uVoid*1.5);c.r=min(c.r,c.b*.6);"+   // hard clamp: never brighter than 1.5 times the void, and red can never lead blue, so the dome cannot read warm
        "gl_FragColor=vec4(c,1.);}"}));
    scene.add(sky);
    // starfield
    var sg=new THREE.BufferGeometry(), sp=new Float32Array(2400*3);
    for(var i=0;i<2400;i++){var r=60+Math.random()*120,t=Math.random()*Math.PI*2,p=Math.acos(2*Math.random()-1);
      sp[i*3]=r*Math.sin(p)*Math.cos(t);sp[i*3+1]=r*Math.cos(p);sp[i*3+2]=r*Math.sin(p)*Math.sin(t);}
    sg.setAttribute("position",new THREE.BufferAttribute(sp,3));
    var bnStars=new THREE.Points(sg,new THREE.PointsMaterial({color:0x9fb6e0,size:0.22,transparent:true,opacity:.38,fog:false}));bnStars.visible=BN_SKY_VOID;window.wsCinStars=bnStars;   // v1.41: no stars in a sunset sky
    scene.add(bnStars);

    // the sphere: lat-long shell
    shell=new THREE.Group();
    var sm=new THREE.LineBasicMaterial({color:0x2c4a80,transparent:true,opacity:GLASS?0:.22,visible:!GLASS});
    if(GLASS){shell.add(new THREE.Mesh(new THREE.SphereGeometry(R*1.08,96,64),glassShellMaterial(true)));shell.add(new THREE.Mesh(new THREE.SphereGeometry(R*1.08,96,64),glassShellMaterial(false)));
      }
    if(!GLASS)for(var la=-60;la<=60;la+=30){var pts=[],rr=R*Math.cos(la*Math.PI/180),y=R*Math.sin(la*Math.PI/180);
      for(var a=0;a<=64;a++){var an=a/64*Math.PI*2;pts.push(new THREE.Vector3(rr*Math.cos(an),y,rr*Math.sin(an)));}
      shell.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),sm));}
    if(!GLASS)for(var lo=0;lo<180;lo+=30){var pts2=[];for(var b=0;b<=64;b++){var an2=b/64*Math.PI*2;
      pts2.push(new THREE.Vector3(R*Math.sin(an2)*Math.cos(lo*Math.PI/180),R*Math.cos(an2),R*Math.sin(an2)*Math.sin(lo*Math.PI/180)));}
      shell.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts2),sm));}
    scene.add(shell);

    orbit=new THREE.Group(); scene.add(orbit);
    // Karsa core
    coreGroup=new THREE.Group(); scene.add(coreGroup); coreGroup.userData={};
    gallery=new THREE.Group(); scene.add(gallery);
    // v1.21 core: one liquid-light orb inside one glass lens. The cage, the two rings and the second streak are gone.
    var coreMat=new THREE.ShaderMaterial({uniforms:{uTime:{value:0},uColor:{value:new THREE.Color(COL.core)},uHot:{value:0},
        uAtmosphereStrength:{value:ACTIVE_SPHERE_PRESET.atmosphereStrength},uSurfaceDriftSpeed:{value:ACTIVE_SPHERE_PRESET.surfaceDriftSpeed},
        uRingOpacity:{value:ACTIVE_SPHERE_PRESET.ringOpacity},uHaloScale:{value:ACTIVE_SPHERE_PRESET.haloScale}},
      vertexShader:"varying vec3 vN;varying vec3 vV;varying vec3 vP;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);vP=position;gl_Position=projectionMatrix*mv;}",
      fragmentShader:"uniform float uTime,uHot,uAtmosphereStrength,uSurfaceDriftSpeed,uRingOpacity,uHaloScale;uniform vec3 uColor;varying vec3 vN;varying vec3 vV;varying vec3 vP;"+
        "float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}"+
        "float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}"+
        "void main(){float nv=clamp(dot(vN,vV),0.,1.);float fr=pow(1.-nv,2.6/max(.1,uHaloScale));vec3 q=vP*1.7;"+
        "float w=n(q+vec3(0.,uTime*uSurfaceDriftSpeed,0.)+n(q*1.9-uTime*uSurfaceDriftSpeed*.67)*1.6);float caust=pow(smoothstep(.45,.95,w),2.);"+
        "vec3 deep=uColor*.18;vec3 lit=mix(uColor,vec3(1.,.82,.55),uHot);"+
        "vec3 c=deep+lit*(.25+caust*1.1)*(.55+nv*.6)+vec3(.85,.95,1.)*fr*uAtmosphereStrength*1.6+uColor*fr*uRingOpacity*.22;gl_FragColor=vec4(c,1.);}"});   /* 21 Nov 2026 BN: solid sphere shading restored */
    var core=new THREE.Mesh(new THREE.SphereGeometry(1.0,96,96),coreMat); coreGroup.add(core);
    var glass=new THREE.Mesh(new THREE.SphereGeometry(1.42,96,96),new THREE.MeshPhysicalMaterial({color:0xeaf4ff,metalness:0,roughness:.04,transmission:.96,thickness:.6,ior:1.35,transparent:true,opacity:.34,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:1.8,specularIntensity:1}));
    coreGroup.add(glass);
    if(GLASS)coreMat.uniforms.uColor.value.set(0x4c8dff);
    var cage=new THREE.Object3D();coreGroup.add(cage);   // kept as an empty handle: other sections scale it with Hamza's voice
    coreGroup.userData.core=core;coreGroup.userData.cage=cage;coreGroup.userData.mat=coreMat;coreGroup.userData.rings=[];coreGroup.userData.spherePreset=ACTIVE_SPHERE_PRESET.id;
    coreGroup.add(glowSprite(acol("KR"),5.2,.26));
    flare=glowSprite(0x6ca8ff,1,.001);flare.visible=false;   // streak removed: the core is the sphere only
  }

/* 03-shaders.js */
  /* ================= SHADERS ================= */
  // --- CRB_NJR_26 look: MAT_LIQUID_GLASS_SHELL (fresnel rim #7FE9FF / body #2F7BFF, soft wave) and MAT_CARDIAC_CONNECTOR ---
  function glassShellMaterial(front){
    var m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:front?THREE.FrontSide:THREE.BackSide,
      uniforms:{uTime:{value:0},uRim:{value:new THREE.Color(0x7fe9ff)},uBody:{value:new THREE.Color(0x2f7bff)},uTint:{value:new THREE.Color(0xe8f2ff)},uA:{value:front?1:.45}},
      vertexShader:"uniform float uTime;varying vec3 vN;varying vec3 vV;varying vec3 vW;void main(){vec3 p=position;float w=sin(p.x*.65+uTime*1.15)*cos(p.y*.65+uTime*.9)*sin(p.z*.65+uTime*1.05);p+=normal*w*.06;"+
        "vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);vW=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*mv;}",
      fragmentShader:"uniform float uTime,uA;uniform vec3 uRim,uBody,uTint;varying vec3 vN;varying vec3 vV;varying vec3 vW;void main(){"+
        "float fr=pow(1.-clamp(abs(dot(vN,vV)),0.,1.),3.);float wv=.5+.5*sin(uTime*.55);vec3 rim=mix(uBody,uRim,wv);"+
        "vec3 rv=reflect(-vV,vN);float spec=pow(max(dot(rv,normalize(vec3(-.4,.8,.45))),0.),40.);"+
        "float g1=smoothstep(.9965,.9990,dot(rv,normalize(vec3(.12,.93,.35))));float g2=smoothstep(.9955,.9985,dot(rv,normalize(vec3(-.62,-.55,.56))));float gl=(g1+g2*.8)*uA;"+   /* WS 21 Nov 2026, IMG_3616: two hard specular glints per shell */
        "float edge=pow(1.-clamp(abs(dot(vN,vV)),0.,1.),2.2);"+
        "vec3 c=uTint*.03+rim*(fr*.8+edge*.35)+vec3(.85,.93,1.)*spec*.2+vec3(.95,.98,1.)*gl*1.6;float a=(.03+fr*.5+edge*.12+spec*.12)*uA+gl*.9;gl_FragColor=vec4(c,clamp(a,0.,1.));}"});
    glassMats.push(m);return m;
  }
  function goldRim(r,rot){var pts=[];for(var i=0;i<=96;i++){var a=i/96*Math.PI*2;pts.push(new THREE.Vector3(Math.cos(a)*r,Math.sin(a)*r,0));}
    var l=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0xd4af37,transparent:true,opacity:.5}));l.rotation.set(rot[0],rot[1],rot[2]);return l;}
  /* v1.18 every agent has a colour (hat, ring, connector, label) and a coded 3D head as its node */
  function acol(code){return ACOL[code]||0x65acff;}
  function acss(code){return "#"+("000000"+acol(code).toString(16)).slice(-6);}
  function cardiacMaterial(color,speed){
    // v1.21 cinematic connector: soft bed of light, one comet of light travelling out to the agent,
    // and uSway bends the middle of the tube so wires trail the camera like strands in water.
    var m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
      uniforms:{uTime:{value:0},uDimFactor:{value:.45},uSpeed:{value:speed||.4},uColor:{value:new THREE.Color(color||0x65acff)},uPulseColor:{value:new THREE.Color(0xfff1d4)},uSway:{value:new THREE.Vector3()},uPhase:{value:Math.random()*6.28},uAmp:{value:1}},
      vertexShader:"uniform vec3 uSway;uniform float uTime,uPhase,uAmp;varying vec2 vUv;varying vec3 vW;varying vec3 vN;void main(){vUv=uv;float b=sin(uv.x*3.14159);float b2=sin(uv.x*6.2831+uTime*.4+uPhase);float b3=sin(uv.x*12.566-uTime*.9+uPhase*2.);"+
        "vec3 p=position+uSway*b+(vec3(sin(uTime*.7+uPhase),cos(uTime*.53+uPhase*1.3),sin(uTime*.61+uPhase*.7))*.07*b+vec3(cos(uTime*.31+uPhase),sin(uTime*.27+uPhase*.6),cos(uTime*.23+uPhase*1.7))*.05*b2+vec3(sin(uTime*1.1+uPhase*.4),0.,cos(uTime*1.3+uPhase))*.02*b3)*uAmp;"+   /* v1.27 three strands of drift so a long route moves like a ribbon in water */
        "vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader:"uniform float uTime,uDimFactor,uSpeed,uPhase;uniform vec3 uColor,uPulseColor;varying vec2 vUv;varying vec3 vW;varying vec3 vN;void main(){"+
        "float ph=fract(vUv.x-uTime*uSpeed*.55-uPhase*.1);float comet=exp(-pow((ph-.5)*9.,2.))*smoothstep(.02,.5,ph);"+
        "float bed=.32+.18*sin(vUv.x*6.2831-uTime*.8+uPhase);float ends=smoothstep(0.,.08,vUv.x)*(1.-.45*smoothstep(.85,1.,vUv.x));"+
        "float rim=pow(1.-clamp(abs(dot(normalize(vN),normalize(cameraPosition-vW))),0.,1.),1.6);"+
        "vec3 b=mix(uColor*.75,uPulseColor,comet*.85)+uPulseColor*rim*.25;"+
        "float a=clamp((bed*.35+comet*.9+rim*.2)*ends*uDimFactor*1.4,0.,.9);gl_FragColor=vec4(b*(.8+comet*.9),a);}"});
    cardiacMats.push(m);return m;
  }
  function addBead(curve,parent,speed,offset){var m=new THREE.Mesh(new THREE.SphereGeometry(.07,10,10),new THREE.MeshBasicMaterial({color:0xb4ddff,transparent:true,opacity:.95}));   // v1.33 ice, not warm cream
    parent.add(m);var b={m:m,curve:curve,speed:speed||.18,off:offset||Math.random(),on:1};beads.push(b);return b;}
  function hu0(n){return n.holo.mat.uniforms.uOpacity.value;}
  function flowMaterial(){
    var m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      uniforms:{uTime:{value:0},uColor:{value:new THREE.Color(COL.wire)},uSpeed:{value:.15},uInt:{value:.45},uBlink:{value:0},uPulse:{value:0},uPhase:{value:Math.random()*10}},
      vertexShader:"varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:"uniform float uTime,uSpeed,uInt,uBlink,uPhase,uPulse;uniform vec3 uColor;varying vec2 vUv;void main(){"+
        "float b=fract(vUv.x*3.-uTime*uSpeed+uPhase);float pulse=smoothstep(0.,.06,b)*smoothstep(.32,.06,b);"+
        "float breathe=.75+.25*sin(uTime*1.6+uPhase);float blink=mix(1.,.15+.85*step(0.,sin(uTime*9.)),uBlink);"+
        "float k=(.28*breathe+pulse*1.9*uPulse)*uInt*blink;vec3 g=mix(vec3(.37,.88,1.),uColor,smoothstep(.1,.95,vUv.x));gl_FragColor=vec4(g*k*1.6,clamp(k,0.,1.));}"});
    flowMats.push(m);return m;
  }
  // (history) 18 Nov 2026: two rope builds replaced the glowing wire with a thick dark hanging rope (v1.33: three twisted strands). Both are superseded by v1.37 below.
  // v1.37 SR-01, 18 Nov 2026, Banna: LUMINOUS FIBRE TETHERS. The v1.33 obsidian rope is removed from every tether, outer and inner
  // (tube radius .17 and .085, 13-20% sag, twist bump, near-black physical material: obsidianRopeMaterial, bnRopeTex, bnRopeCurve are deleted).
  // Every tether is now a thin cubic Bezier spline drawn by one GLSL material with a uniforms block. The pulses are computed in the
  // fragment shader from uTime; no geometry is rebuilt per frame. uState: 0 idle, 1 queued, 2 running, 3 hold, 4 blocked, 5 done.
  // Each state has its own pattern, so it never reads by colour alone:
  //   idle    faint fibre, one slow pulse from the core out to the node
  //   queued  dashed fibre, no pulse
  //   running bright fibre, three fast pulses from the core out to the node
  //   hold    breathing fibre with one still bead at the midpoint (amber: waiting on 39)
  //   blocked fibre broken at the midpoint, slow blink (red)
  //   done    solid fibre, one pulse travelling back from the node to the core
  // Reduced motion (uMotion 0): pulses, blink, breath and drift stop; the fibre, the dashes, the gap and the bead stay visible.
  // Row: [uState, uDim, uSpeed, uCount, uPulse, uDir]
  var BN_TETHER={idle:[0,.55,.16,1,.45,1],queued:[1,.75,0,1,0,1],working:[2,1.15,1.2,3,1,1],running:[2,1.15,1.2,3,1,1],
    hold:[3,.95,0,1,0,1],asking:[3,.95,0,1,0,1],waiting:[3,.95,0,1,0,1],blocked:[4,1.05,0,1,0,1],stopped:[4,1.05,0,1,0,1],done:[5,.9,.3,1,.7,-1]};
  var bnLiveMats=[];   // every SR-01 / SR-02 shader that needs uTime (and uMotion, when it has one); ticked once in the render loop
  function bnFibreMaterial(hue){
    var m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
      uniforms:{uTime:{value:0},uMotion:{value:REDUCED?0:1},uState:{value:0},uDim:{value:.55},uSpeed:{value:.16},uCount:{value:1},uPulse:{value:.45},uDir:{value:1},
        uColor:{value:new THREE.Color(hue||0x5ee1ff)},uColor2:{value:new THREE.Color(hue||0x5ee1ff)},uAlt:{value:new THREE.Color(hue||0x5ee1ff)},uStyle:{value:0},uPulseColor:{value:new THREE.Color(0x8ce6ff)},uAlert:{value:new THREE.Color(0xffb454)},uSway:{value:new THREE.Vector3()},uEndOffset:{value:new THREE.Vector3()},uGain:{value:1.6},uCap:{value:.9},uPhase:{value:Math.random()*6.28}},
      // v1.47 (Banna, 19 Nov 2026, Tarek's live prompt): TIP LOCK. uEndOffset is the live gap between the node's resting spot and where it is now; it is
      // weighted by pow(uv.x,1.35), so the core end never moves and the node end follows the node exactly, with the middle flexing elastically. uSway keeps only the camera trail.
      vertexShader:"uniform vec3 uSway,uEndOffset;uniform float uTime,uPhase,uMotion;varying vec2 vUv;varying vec3 vW;varying vec3 vN;void main(){vUv=uv;float b=sin(uv.x*3.14159);float t=uTime*uMotion;"+
        "vec3 p=position+uSway*b+uEndOffset*pow(uv.x,1.35)+vec3(sin(t*.7+uPhase),cos(t*.53+uPhase*1.3),sin(t*.61+uPhase*.7))*.045*b;"+
        "vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader:"uniform float uTime,uMotion,uState,uDim,uSpeed,uCount,uPulse,uDir,uPhase,uGain,uCap;uniform vec3 uColor,uColor2,uAlt,uPulseColor,uAlert;uniform float uStyle;varying vec2 vUv;varying vec3 vW;varying vec3 vN;"+
        "float bnSt(float s){return step(s-.5,uState)*step(uState,s+.5);}"+
        "void main(){float x=vUv.x;float t=uTime*uMotion;float ends=smoothstep(0.,.03,x)*(1.-smoothstep(.97,1.,x));"+
        "float q=bnSt(1.);float hold=bnSt(3.);float blk=bnSt(4.);float bed=1.;"+
        "bed*=mix(1.,step(.45,fract(x*26.-t*.2)),q);"+                         // queued: dashes
        "bed*=mix(1.,smoothstep(.035,.06,abs(x-.5)),blk);"+                    // blocked: a gap at the midpoint
        "bed*=mix(1.,.62+.38*sin(t*1.7+uPhase),hold*uMotion);"+                // hold: slow breath
        "bed*=mix(1.,.3+.7*step(0.,sin(t*7.)),blk*uMotion);"+                  // blocked: slow blink, about 1.1 per second
        "float d=(fract(x*uDir*uCount-t*uSpeed+uPhase)-.5)/uCount;"+           // distance to the nearest pulse head, in units of the tether length
        "float comet=d<0.?exp(-d*d/.0045):exp(-d*d/.00018);float pulse=comet*uPulse*uMotion;"+   // soft tail behind, sharp head in front
        "float dx=x-.5;float bead=hold*exp(-dx*dx/.0006)*(.75+.25*sin(t*3.));"+   // hold: one still bead at the midpoint
        "float nv=clamp(abs(dot(normalize(vN),normalize(cameraPosition-vW))),0.,1.);"+
        "float ge=abs(dx)-.06;float edge=blk*exp(-ge*ge/.0005);"+               // v1.40 blocked: the two broken ends at the gap glow in the alert colour
        "vec3 uc=mix(uColor,uColor2,smoothstep(0.,1.,x));float fx=0.;float vy=vUv.y;"+
        "if(uStyle>.5){if(uStyle<1.5){pulse*=1.+.7*sin(t*3.);fx=pow(nv,4.)*.8;}"+
        "else if(uStyle<2.5){bed*=step(.3,fract(x*20.-t*.5));float mk=abs(fract(x*5.+.5)-.5)/5.;fx=exp(-mk*mk/.00008)*1.2;}"+
        "else if(uStyle<3.5){float pa=step(.86,fract(x*48.-t*2.4+floor(vy*6.)*.37));bed*=.18;fx=pa*1.1;pulse*=1.4;}"+
        "else if(uStyle<4.5){bed*=.85;float fr=pow(1.-nv,2.);uc=vec3(uc.r*(1.+fr*.5),uc.g*(1.-fr*.35),uc.b*(1.+fr*.2));}"+
        "else if(uStyle<5.5){float ph=vy*6.2832+x*38.-t*1.4;float hx=max(smoothstep(.6,1.,sin(ph)),smoothstep(.6,1.,sin(ph+3.1416)));bed*=.25+.9*hx;uc=mix(uc,uAlt,.5+.5*sin(x*9.+t*.8));}"+
        "else if(uStyle<6.5){bed*=.65+.35*sin(x*34.-t*3.);float hh=x-.5;fx=.8*exp(-hh*hh/.004)*(.6+.4*sin(t*4.));}"+
        "else{bed*=1.1;fx=pow(max(0.,sin(x*120.+t*2.5+vy*18.)),14.)*1.4+pow(nv,6.)*.5;uc=mix(uc,vec3(.97,.98,1.),.25);}}"+
        "vec3 c=uc*bed*(.35+.75*nv)+mix(uc,uPulseColor,.65)*pulse*2.4+uPulseColor*fx+uAlert*(bead*1.8+edge*1.6);"+   // v1.40: the fibre is always the agent's hue; only the bead and the broken ends carry amber or red
        "c*=uGain;float mx=max(max(c.r,c.g),c.b);c*=min(1.,uCap/max(mx,.0001));"+   // v1.5 Tarek, 21 Nov 2026: hue-keeping cap. The brightest channel stops at uCap, so a cyan fibre stays cyan instead of clipping to white
        "float a=clamp((bed*.5+pulse+bead+edge+fx*.6)*ends*uDim*(.7+.3*uGain),0.,1.);gl_FragColor=vec4(c,a);}"});   // v1.47: emissive gain 1.6 and a higher alpha floor, so the fibre reads sharp against the obsidian void
    m.userData.bnHue=hue||0x5ee1ff;bnLiveMats.push(m);return m;
  }
  // setState calls this. hue is the agent's own colour.
  // v1.40, 18 Nov 2026, Banna (Tarek's live prompt): the fibre keeps the agent's own hue in EVERY state. Before this, hold turned the whole
  // fibre amber and blocked turned it red, so the hue was lost exactly when Tarek had to find the agent. Now only the hold bead (amber,
  // waiting on 39) and the two broken ends of a blocked fibre (red) take the alert colour, through uAlert.
  function bnTetherState(m,state,hue){
    if(!m||!m.uniforms||!m.uniforms.uState)return;var u=m.uniforms,k=BN_TETHER[state]||BN_TETHER.idle;if(hue)m.userData.bnHue=hue;
    u.uState.value=k[0];u.uDim.value=k[1];u.uSpeed.value=k[2];u.uCount.value=k[3];u.uPulse.value=k[4];u.uDir.value=k[5];
    u.uColor.value.setHex(m.userData.bnHue);if(u.uAlert)u.uAlert.value.setHex(k[0]===4?0xff7d86:0xffb454);
    m.userData.bnBaseDim=k[1];   // v1.41, 19 Nov 2026, Banna (Tarek's live prompt, Obsidian.md graph reference): the state machine's own
    // uDim stays the source of truth; the render loop multiplies a separate focus/cluster factor on top each frame (see 18-render-loop.js),
    // so hovering or focusing a node can dim everyone else's fibre without fighting the idle/queued/running/hold/blocked/done pattern above.
  }
  // v1.39, 18 Nov 2026, Banna (Tarek's live prompt): LOOSE CATENARY. The fibre stays thin and luminous, but it now hangs like a slack line:
  // a cubic Bezier whose two control points drop under gravity (world down, less the part along the chord, so a vertical tether hangs straight),
  // plus the shallow S so 19 fibres never lie on one spoke. sag is the midpoint drop as a fraction of the length (default about .10, varied per seed).
  // The lift argument is kept for the callers and no longer raises the line.
  function bnFibreCurve(a,b,lift,seed,sag){
    var ch=new THREE.Vector3().subVectors(b,a),L0=ch.length()||1,dn=ch.clone().multiplyScalar(1/L0),sd=new THREE.Vector3().crossVectors(dn,new THREE.Vector3(0,1,0));
    if(sd.lengthSq()<.01)sd.set(1,0,0);sd.normalize();seed=seed||0;
    var g=new THREE.Vector3(0,-1,0);g.addScaledVector(dn,-g.dot(dn));   // gravity across the chord; its length is how level the tether runs
    var drop=((typeof sag==="number"?sag:.10)+.025*Math.sin(seed*2.3))*L0/.75;   // both control points offset by d moves the midpoint by .75 d
    var s1=Math.sin(seed)*.06*L0,s2=Math.cos(seed*1.7)*.06*L0;
    var c1=a.clone().addScaledVector(ch,.3).addScaledVector(sd,s1).addScaledVector(g,drop),c2=a.clone().addScaledVector(ch,.7).addScaledVector(sd,-s2).addScaledVector(g,drop);
    return new THREE.CubicBezierCurve3(a.clone(),c1,c2,b.clone());
  }
  function bnFibreMesh(curve,radius,hue){
    var m=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(64,Math.round(curve.getLength()*4)),radius,6,false),bnFibreMaterial(hue));m.userData.bnFibre=true;return m;
  }
  function bnLiveDrop(m){var i=bnLiveMats.indexOf(m);if(i>=0)bnLiveMats.splice(i,1);try{m.dispose();}catch(e){}}
  function bnFibreDrop(mesh){if(!mesh)return;try{mesh.geometry.dispose();}catch(e){}bnLiveDrop(mesh.material);}
  // v1.37 SR-02: the emissive heart of an agent node. Its own hue, hottest where it faces the camera, so the bloom pass has something to lift.
  function bnNodeCoreMaterial(hue){
    var m=new THREE.ShaderMaterial({uniforms:{uTime:{value:0},uColor:{value:new THREE.Color(hue)},uGain:{value:.72},uPhase:{value:Math.random()*6.28}},
      vertexShader:"varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}",
      fragmentShader:"uniform vec3 uColor;uniform float uGain,uTime,uPhase;varying vec3 vN;varying vec3 vV;void main(){float nv=clamp(dot(normalize(vN),normalize(vV)),0.,1.);float hot=nv*nv*nv;"+
        "vec3 c=uColor*(.5+1.1*nv)+mix(uColor,vec3(1.),.6)*hot*.7;c*=uGain*(.94+.06*sin(uTime*2.+uPhase));gl_FragColor=vec4(c,1.);}"});
    bnLiveMats.push(m);return m;
  }
  function holoMaterial(color){
    var m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      uniforms:{uTime:{value:0},uColor:{value:new THREE.Color(color||0x5ee1ff)},uOpacity:{value:.4}},
      vertexShader:"varying vec3 vN;varying vec3 vV;varying float vY;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);vY=(modelMatrix*vec4(position,1.)).y;gl_Position=projectionMatrix*mv;}",
      fragmentShader:"uniform vec3 uColor;uniform float uTime,uOpacity;varying vec3 vN;varying vec3 vV;varying float vY;void main(){"+
        "float fr=pow(1.-abs(dot(vN,vV)),2.);float scan=.62+.38*sin(vY*46.-uTime*7.);float flick=.93+.07*sin(uTime*41.);"+
        "float a=(.3+fr*.9)*scan*flick*uOpacity;gl_FragColor=vec4(uColor*(.7+fr*1.8),a);}"});
    holoMats.push(m);return m;
  }
  function holoTextMaterial(tex){
    var m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      uniforms:{uTime:{value:0},uMap:{value:tex},uOpacity:{value:0}},
      vertexShader:"varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:"uniform sampler2D uMap;uniform float uTime,uOpacity;varying vec2 vUv;void main(){vec4 t=texture2D(uMap,vUv);"+
        "float scan=.7+.3*sin(vUv.y*220.-uTime*6.);float flick=.94+.06*sin(uTime*33.);float edge=smoothstep(0.,.04,vUv.x)*smoothstep(1.,.96,vUv.x)*smoothstep(0.,.05,vUv.y)*smoothstep(1.,.95,vUv.y);"+
        "vec3 c=vec3(.37,.88,1.)*(t.r*1.6+.06);gl_FragColor=vec4(c*scan*flick,(t.r*.95+.08)*edge*uOpacity);}"});
    holoMats.push(m);return m;
  }


/* 04-holograms.js */
  /* ================= HOLOGRAMS: each agent projects the kind of work it makes ================= */
  var KIND={BL:"bars",DW:"bars",HS:"line",BI:"line",BN:"code",WS:"code",KT:"text",ZB:"text",AM:"text",EG:"frames",MU:"frames",
            RS:"grid",HR:"wave",SM:"wave",GD:"check",DR:"tiles",MN:"tiles",FK:"idea",MZ:"grid",PP:"idea"};
  function box(w,h,d,m){return new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);}
  function plane(w,h,m){return new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);}
  function frameLines(w,h,m){var g=new THREE.EdgesGeometry(new THREE.PlaneGeometry(w,h));return new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0x5ee1ff,transparent:true,opacity:.8,blending:THREE.AdditiveBlending}));}
  function makeHolo(code){
    var kind=KIND[code]||"bars",g=new THREE.Group(),m=holoMaterial(0x5ee1ff),parts=[],upd;
    var base=new THREE.Mesh(new THREE.RingGeometry(.5,.56,40),m);base.rotation.x=-Math.PI/2;base.position.y=-.62;g.add(base);
    if(kind==="bars"){for(var i=0;i<5;i++){var b=box(.16,1,.16,m);b.position.x=(i-2)*.24;g.add(b);parts.push(b);}
      upd=function(t,sp){parts.forEach(function(b,i){var h=.25+.75*(.5+.5*Math.sin(t*sp*1.4+i*1.3));b.scale.y=h;b.position.y=-.55+h/2;});};}
    else if(kind==="line"){var pts=[];for(var j=0;j<9;j++)pts.push(new THREE.Vector3(-.6+j*.15,0,0));var lg=new THREE.BufferGeometry().setFromPoints(pts);
      var ln=new THREE.Line(lg,new THREE.LineBasicMaterial({color:0x8af0ff,transparent:true,opacity:.95,blending:THREE.AdditiveBlending}));g.add(ln);
      var dot=box(.08,.08,.08,m);g.add(dot);var ax=frameLines(1.3,1.0);ax.position.y=-.05;g.add(ax);
      upd=function(t,sp){var p=lg.attributes.position;for(var k=0;k<9;k++){var y=-.45+k*.09+.12*Math.sin(t*sp+k*.9);p.setY(k,y);}p.needsUpdate=true;
        var u=(t*sp*.25)%1,idx=Math.floor(u*8);dot.position.set(p.getX(idx),p.getY(idx),0);};}
    else if(kind==="code"){var scr=frameLines(1.3,1.0);g.add(scr);for(var c=0;c<6;c++){var l=box(.3+((c*37)%5)*.15,.05,.02,m);g.add(l);parts.push(l);}
      upd=function(t,sp){parts.forEach(function(l,i){var y=.4-((i*.16+t*sp*.12)%.96);l.position.set(-.55+l.geometry.parameters.width/2+(i%3)*.08,y,0);});};}
    else if(kind==="text"){var pg=frameLines(1.0,1.25);g.add(pg);for(var tl=0;tl<7;tl++){var w=tl===0?.5:.55+((tl*29)%4)*.07;var ll=box(w,.045,.01,m);ll.position.set(-.38+w/2,.45-tl*.14,0);g.add(ll);parts.push(ll);}
      upd=function(t,sp){parts.forEach(function(l,i){l.scale.x=.6+.4*(.5+.5*Math.sin(t*sp*.8+i));});};}
    else if(kind==="frames"){for(var f=0;f<3;f++){var fr=new THREE.Group();fr.add(frameLines(.62,.4));var inner=plane(.56,.34,m);fr.add(inner);g.add(fr);parts.push(fr);}
      upd=function(t,sp){parts.forEach(function(fr,i){var x=((i*.7+t*sp*.25)%2.1)-1.05;fr.position.set(x,0,-Math.abs(x)*.4);fr.scale.setScalar(1-Math.abs(x)*.25);});};}
    else if(kind==="grid"){for(var gi=0;gi<6;gi++){var cell=frameLines(.36,.28);cell.position.set(((gi%3)-1)*.42,(gi<3?.18:-.18),0);g.add(cell);var fill=plane(.33,.25,m);fill.position.copy(cell.position);g.add(fill);parts.push(fill);}
      upd=function(t,sp){var on=Math.floor(t*sp*.8)%6;parts.forEach(function(p,i){p.visible=(i===on)||(i===(on+3)%6);});};}
    else if(kind==="wave"){for(var wi=0;wi<13;wi++){var wb=box(.05,1,.05,m);wb.position.x=(wi-6)*.095;g.add(wb);parts.push(wb);}
      upd=function(t,sp){parts.forEach(function(b,i){var h=.08+.62*Math.abs(Math.sin(t*sp*2.2+i*.55)*Math.cos(t*sp*.7+i*.2));b.scale.y=h;});};}
    else if(kind==="check"){for(var ci=0;ci<3;ci++){var row=new THREE.Group();var cb=frameLines(.16,.16);cb.position.x=-.45;row.add(cb);var tick=plane(.1,.1,m);tick.position.x=-.45;row.add(tick);
        var bar=box(.6,.045,.01,m);bar.position.x=.05;row.add(bar);row.position.y=.3-ci*.3;g.add(row);parts.push(tick);}
      upd=function(t,sp){var n=Math.floor(t*sp*.6)%4;parts.forEach(function(p,i){p.visible=i<n;});};}
    else if(kind==="tiles"){for(var ti=0;ti<4;ti++){var tile=new THREE.Group();tile.add(frameLines(.55,.4));tile.add(plane(.5,.35,m));g.add(tile);parts.push(tile);}
      upd=function(t,sp){parts.forEach(function(p,i){var a=Math.sin(t*sp*.6)*.5+.5;p.position.set((i-1.5)*.12*a,(i-1.5)*.08,-(i*.05));p.rotation.z=(i-1.5)*.12*a;});};}
    else if(kind==="idea"){var ico=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(.42,0)),new THREE.LineBasicMaterial({color:0x8af0ff,transparent:true,opacity:.9,blending:THREE.AdditiveBlending}));g.add(ico);
      for(var pi=0;pi<8;pi++){var sp2=box(.05,.05,.05,m);g.add(sp2);parts.push(sp2);}
      upd=function(t,sp){ico.rotation.y=t*sp*.5;ico.rotation.x=t*sp*.3;parts.forEach(function(p,i){var a=t*sp*.7+i*.785;p.position.set(Math.cos(a)*.62,Math.sin(a*1.3)*.25,Math.sin(a)*.62);});};}
    g.scale.setScalar(.85);
    return {group:g,mat:m,update:upd||function(){}};
  }
  var outHolo=null;
  function showOutputHolo(code){
    if(!GL_OK)return;hideOutputHolo();var n=nodes[code];if(!n||!n.out)return;
    var c=document.createElement("canvas");c.width=1024;c.height=560;var x=c.getContext("2d");x.fillStyle="#000";x.fillRect(0,0,1024,560);
    x.fillStyle="#fff";x.font="600 30px Menlo,ui-monospace,monospace";x.fillText((n.agent.name+"  /  latest output").toUpperCase(),44,60);
    x.fillRect(44,78,936,2);x.font="26px Menlo,ui-monospace,monospace";
    var lines=[];String(n.out).split("\n").forEach(function(par){var w=par;while(w.length>58){lines.push(w.slice(0,58));w=w.slice(58);}lines.push(w);});
    lines.slice(0,13).forEach(function(l,i){x.fillText(l,44,126+i*32);});
    var tex=new THREE.CanvasTexture(c);var mesh=plane(4.3,2.36,holoTextMaterial(tex));
    var host=n.group||coreGroup;mesh.position.set(0,n.group?3.4:4.6,0);host.add(mesh);outHolo={mesh:mesh,host:host,born:0};
  }
  function hideOutputHolo(){if(outHolo){outHolo.host.remove(outHolo.mesh);var i=holoMats.indexOf(outHolo.mesh.material);if(i>=0)holoMats.splice(i,1);outHolo.mesh.material.uniforms.uMap.value.dispose();outHolo=null;}}

  function glowSprite(color,size,op){
    var c=document.createElement("canvas");c.width=c.height=128;var g=c.getContext("2d"),gr=g.createRadialGradient(64,64,0,64,64,64);
    gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(.25,"rgba(255,255,255,.45)");gr.addColorStop(1,"rgba(255,255,255,0)");
    g.fillStyle=gr;g.fillRect(0,0,128,128);
    var s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),color:color,transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false}));
    s.scale.set(size,size,1);return s;
  }
  function labelSprite(name,code){
    // v1.50 (21 Nov 2026, Banna, Tarek's live prompt): every name sits on a frosted obsidian pill (rgba(8,12,22,.58), 1px top specular edge) so it stays crisp over any geometry or grid line; a second child sprite carries the agent-coloured accent ring, shown only when the agent is active or hovered (18-render-loop.js)
    var c=document.createElement("canvas");c.width=512;c.height=160;var g=c.getContext("2d");
    g.font="500 56px Vonca,GE,sans-serif";var nw=g.measureText(name).width;g.font="28px 'JetBrains Mono',ui-monospace,monospace";var cw=g.measureText(code).width;
    var px=6,py=34,ph=92,pw=Math.min(500,52+nw+18+cw+22-px);
    g.fillStyle="rgba(8,12,22,.58)";roundRect(g,px,py,pw,ph,ph/2);g.fill();
    var sg=g.createLinearGradient(0,py,0,py+ph);sg.addColorStop(0,"rgba(255,255,255,.34)");sg.addColorStop(.12,"rgba(255,255,255,.06)");sg.addColorStop(1,"rgba(255,255,255,0)");
    g.save();roundRect(g,px+.5,py+.5,pw-1,ph-1,(ph-1)/2);g.lineWidth=1;g.strokeStyle=sg;g.stroke();g.restore();
    g.shadowColor="rgba(5,9,14,.95)";g.shadowBlur=10;g.shadowOffsetY=2;
    g.fillStyle=acss(code);g.beginPath();g.arc(30,80,9,0,7);g.fill();
    g.fillStyle="#e2f1ff";g.font="500 56px Vonca,GE,sans-serif";g.textBaseline="middle";g.fillText(name,52,80);
    g.fillStyle=acss(code);g.font="28px 'JetBrains Mono',ui-monospace,monospace";g.fillText(code,Math.min(440,52+nw+18),84);
    var t=new THREE.CanvasTexture(c);t.minFilter=THREE.LinearFilter;
    var s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false}));s.scale.set(3.2,1,1);
    var c2=document.createElement("canvas");c2.width=512;c2.height=160;var g2=c2.getContext("2d");
    g2.strokeStyle=acss(code);g2.lineWidth=3;roundRect(g2,px+1.5,py+1.5,pw-3,ph-3,(ph-3)/2);g2.stroke();
    var t2=new THREE.CanvasTexture(c2);t2.minFilter=THREE.LinearFilter;
    var rs=new THREE.Sprite(new THREE.SpriteMaterial({map:t2,transparent:true,opacity:0,depthWrite:false}));rs.position.z=.001;s.add(rs);s.userData.ring=rs;return s;
  }
  function roundRect(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}


/* 05-agents.js */
  /* ================= BUILD AGENTS ON THE SPHERE ================= */
  var bnNoHue=[];   // v1.37 SR-02: agent codes in the live roster that have no entry in ACOL (00-core.js)
  var WS_TK=.84;   // WS 21 Nov: tether length factor, agents sit at R*WS_TK (a little shorter than before)
  function fib(i,n){var y=1-(i+.5)/n*2,r=Math.sqrt(1-y*y),t=i*Math.PI*(3-Math.sqrt(5));return new THREE.Vector3(Math.cos(t)*r,y,Math.sin(t)*r).normalize();}   // WS: true even Fibonacci spacing (the .82 pole squash made the gaps uneven)
  function build(list){
    agents=list; who.innerHTML="";c1.innerHTML="";c2.innerHTML="";
    list.forEach(function(a){var o=document.createElement("option");o.value=a.code;o.textContent=a.name+" ("+a.code+")";who.append(o);c1.append(o.cloneNode(true));c2.append(o.cloneNode(true));});
    if(!GL_OK) return buildFallback(list);
    Object.keys(nodes).forEach(function(k){var n=nodes[k];if(n.group&&n.group.parent)n.group.parent.remove(n.group);if(n.wire&&n.wire.parent)n.wire.parent.remove(n.wire);
      if(n.wire&&n.wire.userData.bnFibre)bnFibreDrop(n.wire);if(n.coreMat)bnLiveDrop(n.coreMat);(n.shellMats||[]).forEach(function(m){var gi=glassMats.indexOf(m);if(gi>=0)glassMats.splice(gi,1);try{m.dispose();}catch(e){}});});   // v1.37: a rebuilt roster leaves no old tether or node shader ticking
    bnNoHue=[];nodes={};setTimeout(function(){srMirror();},0);pickables=(galleryItems||[]).filter(function(it){return it.panel.userData.media>=0;}).map(function(it){return it.panel;});
    if(window.Elastic)Elastic.reset();   // v1.0 elastic: a rebuilt roster starts the spring network clean
    if(window.Elastic)Elastic.addNode("KR",{home:new THREE.Vector3(0,0,0),mass:2.5,frame:true,maxDrag:R*1.1});   // Core is registered BEFORE the agents: their tethers attach to it (registered after, every link was skipped). It is a draggable frame: only its outer position moves
    var others=list.filter(function(a){return a.code!=="KR"});
    others.forEach(function(a,i){
      var dir=fib(i,others.length), pos=dir.clone().multiplyScalar(R*WS_TK);
      var group=new THREE.Group();group.position.copy(pos);orbit.add(group);
      var mat=GLASS?new THREE.MeshPhysicalMaterial({color:0x9fc4ff,metalness:.1,roughness:.1,clearcoat:1,clearcoatRoughness:.1,transmission:.6,transparent:true,opacity:.92,emissive:COL.idle,emissiveIntensity:.35,envMapIntensity:.9})
        :new THREE.MeshPhysicalMaterial({color:0x2b3a5c,metalness:.9,roughness:.2,clearcoat:1,clearcoatRoughness:.12,emissive:COL.idle,emissiveIntensity:.35,envMapIntensity:.9});
      var AC=acol(a.code);if(!ACOL[a.code])bnNoHue.push(a.code);   // v1.37 SR-02: an agent with no hue on file is listed, never coloured silently
      // v1.37 SR-02, 18 Nov 2026, Banna: every node carries its own hue in three layers. 1 an emissive heart (shader, its hue, hot centre);
      // 2 a tinted glass body around it (the pick target, as before); 3 a fresnel shell, front and back, rimmed in the same hue, for depth.
      var coreMat=null,shellMats=[];
      if(GLASS){mat.emissive.setHex(AC);mat.color.setHex(AC).lerp(new THREE.Color(0xffffff),.3);mat.transmission=.7;mat.roughness=.08;mat.emissiveIntensity=.5;mat.envMapIntensity=.7;}
      var body=new THREE.Mesh(GLASS?new THREE.SphereGeometry(.36,32,24):new THREE.OctahedronGeometry(.48,0),mat);body.userData.code=a.code;group.add(body);
      var hitTarget=new THREE.Mesh(new THREE.SphereGeometry(1.05,16,12),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false}));
      hitTarget.userData.code=a.code;group.add(hitTarget);
      if(GLASS){coreMat=bnNodeCoreMaterial(AC);body.add(new THREE.Mesh(new THREE.SphereGeometry(.19,24,16),coreMat));
        [true,false].forEach(function(front){var sm2=glassShellMaterial(front);sm2.uniforms.uRim.value.setHex(AC);sm2.uniforms.uBody.value.setHex(AC).multiplyScalar(.55);shellMats.push(sm2);group.add(new THREE.Mesh(new THREE.SphereGeometry(.62,32,24),sm2));});}
      if(GLASS){var cr=new THREE.Mesh(new THREE.RingGeometry(.84,.852,72),new THREE.MeshBasicMaterial({color:0xb4ddff,transparent:true,opacity:.38,side:THREE.DoubleSide,depthWrite:false}));cr.rotation.set(1.2+i*.11,.25,.3);cr.userData.cin=1;group.add(cr);
        var mn=new THREE.Mesh(new THREE.SphereGeometry(.055,12,10),new THREE.MeshBasicMaterial({color:0xe6f6ff}));mn.userData.cinMoon=1;cr.add(mn);mn.position.set(.84,0,0);}   // WS cinematic: thin ring + one moon per node, same light as the shell
      var ring=new THREE.Mesh(new THREE.RingGeometry(.78,.795,64),new THREE.MeshBasicMaterial({color:AC,transparent:true,opacity:0,side:THREE.DoubleSide}));ring.visible=false;group.add(ring);   // v1.21 hidden: one glass bead per agent
      var glow=glowSprite(AC,1.5,.22);group.add(glow);
      var label=labelSprite(a.name,a.code);label.position.set(0,1.1,0);group.add(label);
      
      // v1.37 SR-01, 18 Nov 2026, Banna: the interior tether is a thin luminous Bezier fibre in the agent's hue (was the v1.33 hanging rope, radius .085).
      // The pulses live in the shader (bnFibreMaterial in 03-shaders.js), so the travelling bead meshes are no longer added here.
      var curve=bnFibreCurve(new THREE.Vector3(0,0,0),pos.clone(),.03,i*2.399+.5,.22);   // v1.47: sag .22 (was the .10 default), a visibly slack elastic tether
      var wire=bnFibreMesh(curve,.028,AC),wireMat=wire.material;bnTetherState(wireMat,"idle",AC);wire.userData.mid=curve.getPoint(.5);orbit.add(wire);
      var holo=makeHolo(a.code);holo.group.position.set(0,-1.75,0);group.add(holo.group);
      nodes[a.code]={agent:a,col:AC,group:group,body:body,mat:mat,coreMat:coreMat,shellMats:shellMats,ring:ring,glow:glow,label:label,wire:wire,wireMat:wireMat,curve:curve,holo:holo,
                     dir:dir,state:"idle",out:"",hover:0,pulse:0,phase:Math.random()*6};
      pickables.push(hitTarget);
      if(window.Elastic)Elastic.addNode(a.code,{home:pos,mass:1,tetherTo:[{id:"KR",k:60}]});   // v1.0 elastic: hub-and-spoke tether, matches the existing visual wire to Karsa
    });
    if(bnNoHue.length)try{console.warn("SR-02: no hue on file for "+bnNoHue.join(", ")+". Shown in the default 0x65acff until a hue is approved.");}catch(e){}
    try{window.__hamza=window.__hamza||{};window.__hamza.noHue=function(){return bnNoHue.slice();};}catch(e){}
    nodes.KR={agent:list.find(function(a){return a.code==="KR"})||{name:"Karsa",code:"KR",role:"Orchestration"},state:"idle",out:"",core:true};
    var kl=labelSprite("Karsa","KR");kl.position.set(0,2.6,0);coreGroup.add(kl);
    pickables.push(coreGroup.userData.core);coreGroup.userData.core.userData.code="KR";
  }
  function buildFallback(list){
    var fb=$("fallback");fb.style.display="grid";fb.innerHTML="";$("hint").textContent="3D is not available in this browser: showing the simple view";
    list.forEach(function(a){var d=document.createElement("div");d.className="card";d.innerHTML="<b></b><div style='color:#8d9ab5;font-size:12px'></div>";
      d.querySelector("b").textContent=a.name+"  "+a.code;d.querySelector("div").textContent=a.role;d.onclick=function(){showDetail(a.code)};fb.append(d);
      nodes[a.code]={agent:a,card:d,state:"idle",out:""};});
  }


/* 06-state.js */
  /* ================= STATE ================= */
  function srMirror(){var ul=document.getElementById("srmirror");if(!ul||!agents)return;ul.innerHTML=agents.map(function(a){var n=nodes[a.code]||{};return "<li>"+a.name+" ("+a.code+"): "+(n.state||"idle")+(n.out?". Last output: "+String(n.out).replace(/[<>&]/g," ").slice(0,140):"")+"</li>";}).join("");}
  function setState(code,state,text){
    var n=nodes[code];if(!n)return;n.state=state;if(text!==undefined)n.out=text;srMirror();
    if(n.card){n.card.className="card "+state;n.card.style.borderColor=(state==="hold"||state==="asking"||state==="waiting")?"#ffb454":"";n.card.setAttribute("data-state",state);}   // v1.38: the no-WebGL cards show waiting on Tarek in amber too
    if(n.core&&coreGroup){coreGroup.userData.mat.uniforms.uHot.value=state==="working"?1:0;coreGroup.userData.mat.uniforms.uColor.value.setHex(state==="blocked"?0xff7d86:wsSigHex(wsSigOf("sphere").core));}   // v1.39: COL.bad never existed, so a blocked Karsa core went black; it is the stage red
    // v1.37 SR-02, 18 Nov 2026, Banna: the node keeps its own hue in every state. The heart, the glass body and the shell rim stay in the
    // agent's hue; the halo and the ring carry the state (working cyan, done ice, hold amber, blocked red, idle and queued the hue itself, dimmer).
    // Before this, any state but idle replaced the hue with a state colour, and an agent with no hue fell to 0x24406e, a grey navy.
    if(n.mat){var hue=n.col||0x65acff,sc=GLASS?({working:0x5ee1ff,running:0x5ee1ff,done:0xb4ddff,hold:0xffb454,asking:0xffb454,waiting:0xffb454,blocked:0xff7d86,stopped:0xff7d86}[state]||hue):(COL[state]||COL.idle);
      var stop=state==="blocked"||state==="stopped",wait=state==="hold"||state==="asking"||state==="waiting";
      n.mat.emissive.setHex(GLASS?hue:sc);n.ring.material.color.setHex(sc);n.glow.material.color.setHex(sc);
      if(n.coreMat)n.coreMat.uniforms.uColor.value.setHex(hue);
      (n.shellMats||[]).forEach(function(m,si){m.uniforms.uRim.value.setHex(si===0?hue:(stop?0xff7d86:wait?0xffb454:hue));});   // v1.40: the front shell rim keeps the agent's hue in every state; only the back shell (behind the heart) takes amber or red
      n.glow.material.opacity=state==="idle"?.3:state==="queued"?.42:.7;n.pulse=1;}
    // v1.37 SR-01: the tether has a uniforms block again, so its state is set here directly (the v1.33 no-uniforms guard is gone).
    if(n.wireMat&&n.wireMat.uniforms&&n.wireMat.uniforms.uState)bnTetherState(n.wireMat,state,n.col);
    else if(n.wireMat&&n.wireMat.uniforms&&n.wireMat.uniforms.uDimFactor){var cu=n.wireMat.uniforms;cu.uColor.value.setHex(state==="blocked"?0xff5666:(n.col||0x65acff));
      cu.uDimFactor.value=state==="working"?1.15:state==="idle"?.6:.85;cu.uSpeed.value=state==="working"?.7:.42;}
    else if(n.wireMat&&n.wireMat.uniforms){var u=n.wireMat.uniforms;u.uColor.value.setHex(state==="working"?COL.working:state==="done"?COL.done:state==="blocked"?COL.blocked:COL.wire);
      u.uSpeed.value=state==="working"?1.3:0;u.uPulse.value=state==="working"?1:0;u.uInt.value=state==="working"?1.5:state==="done"?.5:state==="blocked"?1.1:.3;u.uBlink.value=state==="blocked"?1:0;}
    if(n.av)try{n.av.setMood(state);}catch(e){}
    if(n.core&&coreGroup.userData.av)try{coreGroup.userData.av.setMood(state);}catch(e){}
    // v1.38, 18 Nov 2026, Banna: the work hologram follows the same state colours as the halo. Working was a warm 0xffc27a left from the rope era,
    // which now read as "waiting on 39"; it is ice. Amber is only hold or a question; red is only blocked.
    if(n.holo){n.holo.mat.uniforms.uColor.value.setHex(state==="working"?0xb4ddff:(state==="blocked"||state==="stopped")?0xff7d86:(state==="hold"||state==="asking"||state==="waiting")?0xffb454:0x5ee1ff);}
    if(cardCode===code&&acard.classList.contains("show"))renderCard(code);
  }
  function resetAll(){Object.keys(nodes).forEach(function(k){if(nodes[k].state!=="idle")setState(k,"idle");});}
  // v1.40, 18 Nov 2026, Banna (Wasla's flag Q2): a new brief or roll call clears only the agents that have finished (done) or stopped (blocked).
  // An agent that is working, queued, asking Tarek or held for his decision keeps its state, so a direct task is no longer wiped off the
  // stage when Karsa starts planning something else. resetAll stays for callers that really mean everything.
  function bnResetSettled(){Object.keys(nodes).forEach(function(k){var s=nodes[k].state;if(s==="done"||s==="blocked"||s==="stopped")setState(k,"idle");});}

/* 07-agent-card.js */
  /* ================= AGENT CARD: role, delivers, live charts ================= */
  var stats={}, statsStub=false, cardCode=null, mode="free", focusCode=null, tourOrder=[], tourIdx=0, tourT=0, tourPhase="", tourStarted=false, quietT=0, interactT=0, holdWaiting=false, cameraTouched=false;
  function esc(t){return String(t==null?"":t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function fmtMs(ms){if(ms==null)return "none";if(ms<1000)return ms+"ms";var s=ms/1000;return s<60?s.toFixed(1)+"s":Math.round(s/60)+"m";}
  function ago(iso){if(!iso)return "never";var d=(Date.now()-Date.parse(iso))/1000;if(d<60)return "just now";if(d<3600)return Math.round(d/60)+" min ago";if(d<86400)return Math.round(d/3600)+" h ago";return Math.round(d/86400)+" days ago";}
  /* 19 Nov 2026 WS: compact 3-element card. The previous full card (charts, KPIs) is kept below as wsRenderCardFull, unused, for one-edit rollback. */
  function renderCard(code){
    var n=nodes[code];if(!n)return;try{acard.style.setProperty("--ac",acss(code));}catch(e){}
    var a=n.agent,live=(n.state==="working"||n.state==="running"||n.state==="audit"||n.state==="hold");
    var body=(n.out&&String(n.out).trim())||a.summary||a.role||"";
    acard.innerHTML='<div class="wc-top"><i class="wc-dot'+(live?' on':'')+'"></i><span class="nm">'+esc(a.name)+'</span><span class="wc-role">'+esc(a.role||code)+'</span><span class="x" role="button" tabindex="0" aria-label="Close">&times;</span></div>'+
      '<div class="wc-body">'+esc(body)+'</div>'+
      '<div class="wc-foot"><button type="button" class="wc-ghost" data-wc="chat">Chat</button><button type="button" class="wc-ghost" data-wc="focus">Focus</button></div>';
    acard.querySelector(".x").onclick=function(){closeCard();goFree();};
    acard.querySelector('[data-wc="chat"]').onclick=function(){try{userInput();WSH.route[code]="direct";wsChatOpen(code);var ci=$("wsChat").querySelector(".wscf textarea");if(ci)setTimeout(function(){try{ci.focus();}catch(_){}},60);}catch(e){}};
    acard.querySelector('[data-wc="focus"]').onclick=function(){try{focus(code);}catch(e){}};
  }
  function wsRenderCardFull(code){
    var n=nodes[code];if(!n)return;try{acard.style.setProperty("--ac",acss(code));acard.style.setProperty("--acg",acss(code)+"55");}catch(e){}var a=n.agent,st=stats[code]||{tasks:0,done:0,blocked:0,approved:0,sentBack:0,avgMs:null,lastAt:null,days:new Array(14).fill(0),approvalRate:null};
    var days=st.days||[],N=days.length||14,max=Math.max(1,Math.max.apply(null,days.concat([0]))),W=500,H=170,PL=26,PB=22,PT=10,cw=(W-PL)/N,ch=H-PB-PT;
    var X=function(i){return PL+cw*(i+.5);},Y=function(v){return PT+ch-(v/max)*ch;};
    // grid, day columns, line and area
    var grid="";for(var g=0;g<=2;g++){var gy=PT+ch*g/2;grid+='<line x1="'+PL+'" y1="'+gy+'" x2="'+W+'" y2="'+gy+'" stroke="rgba(255,255,255,.07)"/><text x="'+(PL-6)+'" y="'+(gy+3)+'" text-anchor="end" fill="#8d9ab5" font-size="10">'+Math.round(max*(1-g/2))+'</text>';}
    var cols=days.map(function(v,i){var h=Math.max(2,(v/max)*ch);return '<rect class="bar" x="'+(PL+cw*i+3).toFixed(1)+'" y="'+(PT+ch-h).toFixed(1)+'" width="'+(cw-6).toFixed(1)+'" height="'+h.toFixed(1)+'" rx="3" fill="url(#gcol)" opacity="'+(v?.55:.18)+'" style="animation-delay:'+(i*.05).toFixed(2)+'s"><title>'+v+' tasks</title></rect>';}).join("");
    var pts=days.map(function(v,i){return [X(i),Y(v)];}),len=0;for(var k=1;k<pts.length;k++)len+=Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]);
    var line=pts.map(function(p,i){return (i?"L":"M")+p[0].toFixed(1)+" "+p[1].toFixed(1);}).join(" ");
    var area=line+" L"+X(N-1).toFixed(1)+" "+(PT+ch)+" L"+X(0).toFixed(1)+" "+(PT+ch)+" Z";
    var dots=pts.map(function(p,i){return days[i]?'<circle class="dot" cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="3.2" fill="#eaf7ff" style="animation-delay:'+(i*.12).toFixed(2)+'s"/>':"";}).join("");
    var chart='<svg class="big" viewBox="0 0 '+W+' '+H+'" width="100%" style="--len:'+len.toFixed(0)+';--w:'+(W-PL)+'px"><defs>'+
      '<linearGradient id="gcol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ee1ff"/><stop offset="1" stop-color="#3a6fb0" stop-opacity=".25"/></linearGradient>'+
      '<linearGradient id="garea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ee1ff" stop-opacity=".38"/><stop offset="1" stop-color="#5ee1ff" stop-opacity="0"/></linearGradient>'+
      '<linearGradient id="gline" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a6fb0"/><stop offset=".6" stop-color="#5ee1ff"/><stop offset="1" stop-color="#ffb454"/></linearGradient></defs>'+
      grid+cols+'<path class="area" d="'+area+'" fill="url(#garea)"/><path class="line" d="'+line+'" fill="none" stroke="url(#gline)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="'+len.toFixed(0)+'"/>'+dots+
      '<rect class="scan" x="'+PL+'" y="'+PT+'" width="2" height="'+ch+'" fill="#ffc27a" opacity=".7"/>'+
      '<text x="'+PL+'" y="'+(H-6)+'" fill="#8d9ab5" font-size="10">14 DAYS AGO</text><text x="'+(PL+(W-PL)/2)+'" y="'+(H-6)+'" text-anchor="middle" fill="#8d9ab5" font-size="10">7 DAYS AGO</text><text x="'+W+'" y="'+(H-6)+'" text-anchor="end" fill="#5ee1ff" font-size="10">TODAY</text></svg>';
    // approval gauge
    var C=2*Math.PI*52,rate=st.approvalRate,dec=st.approved+st.sentBack,off=C*(1-(rate||0));
    var gauge='<svg viewBox="0 0 150 150" width="150" height="150" style="--c:'+C.toFixed(1)+';--o:'+off.toFixed(1)+'"><defs><linearGradient id="gring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5ee1ff"/><stop offset="1" stop-color="#ffb454"/></linearGradient></defs>'+
      '<g class="ticks">'+Array.apply(null,Array(36)).map(function(_,t){return '<line x1="75" y1="5" x2="75" y2="'+(t%3?9:13)+'" stroke="rgba(255,255,255,.28)" transform="rotate('+(t*10)+' 75 75)"/>';}).join("")+'</g>'+
      '<circle cx="75" cy="75" r="52" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="12"/>'+
      '<circle class="ring" cx="75" cy="75" r="52" fill="none" stroke="url(#gring)" stroke-width="12" stroke-linecap="round" stroke-dasharray="'+C.toFixed(1)+'" stroke-dashoffset="'+C.toFixed(1)+'" transform="rotate(-90 75 75)"/>'+
      '<text x="75" y="76" text-anchor="middle" fill="#eaf0ff" font-size="30" font-weight="650">'+(rate==null?"none":Math.round(rate*100)+"%")+'</text>'+
      '<text x="75" y="96" text-anchor="middle" fill="#8d9ab5" font-size="10">'+(dec?st.approved+" OF "+dec+" APPROVED":"NO DECISIONS YET")+'</text></svg>';
    // outcome bars
    var top=Math.max(1,st.done,st.approved,st.sentBack,st.blocked);
    var ob=function(label,v,col,d){return '<div class="ob"><span>'+label+'</span><div class="tr"><i style="width:'+(v/top*100).toFixed(1)+'%;background:'+col+';animation-delay:'+d+'s"></i></div><b>'+v+'</b></div>';};
    acard.innerHTML='<span class="x">close</span>'+
      '<div class="hd"><span class="nm">'+esc(a.name)+'</span><span class="cd">'+esc(code)+'</span><span class="st '+esc(n.state)+'">'+esc(n.state)+'</span></div>'+
      '<div class="rl">'+esc(a.role)+(a.tools?"  /  writes files":"")+'</div>'+
      (a.summary?'<div class="sum">'+esc(a.summary)+'</div>':'')+
      '<div class="kpis">'+
        '<div class="kpi"><b>'+st.tasks+'</b><span>TASKS</span></div><div class="kpi"><b>'+st.done+'</b><span>DONE</span></div>'+
        '<div class="kpi"><b>'+fmtMs(st.avgMs)+'</b><span>AVG TIME</span></div><div class="kpi"><b>'+st.blocked+'</b><span>BLOCKED</span></div></div>'+
      '<div class="lbl">Activity, last 14 days'+(st.tasks?'':'  /  no runs yet')+'</div>'+chart+
      '<div class="row2"><div>'+gauge+'</div><div class="obs"><div class="lbl" style="margin-top:0">Outcomes</div>'+
        ob("Done",st.done,"linear-gradient(90deg,#3a6fb0,#5ee1ff)",0)+ob("Approved",st.approved,"linear-gradient(90deg,#5ee1ff,#5ee1ff)",.15)+
        ob("Sent back",st.sentBack,"linear-gradient(90deg,#ffb454,#ffd29a)",.3)+ob("Blocked",st.blocked,"linear-gradient(90deg,#ff5a64,#ff9aa0)",.45)+
        '<div class="lbl">Last active: '+esc(ago(st.lastAt))+'</div></div></div>'+
      (a.delivers&&a.delivers.length?'<div class="lbl tourhide">From the contract</div><div class="chips">'+a.delivers.map(function(d){return '<span class="chip">'+esc(d)+'</span>';}).join("")+'</div>':'')+
      '<div class="lbl tourhide">Latest output</div><div class="out">'+esc(n.out||"No output yet.")+'</div>'+
      '<div class="src">'+(statsStub?"STUB TEST DATA: not real work.":"Counted from the receipts on this Mac. Nothing here is estimated.")+'</div>';
    acard.querySelector(".x").onclick=function(){closeCard();goFree();};
  }
  function openCard(code,m){ if(!nodes[code])return; if(document.body.classList.contains("refson")&&!document.body.classList.contains("refsfull")){document.body.classList.remove("refson");$("refs").setAttribute("aria-hidden","true");} var changed=cardCode!==code; cardCode=code; focusCode=code; mode=m||"focus"; renderCard(code); var firstOpen=!acard.classList.contains("show"); if(firstOpen)window.__cardOpener=document.activeElement; acard.classList.add("show"); document.body.classList.add("carding"); if((changed||firstOpen)&&window.CerebroSpaceAudio)window.CerebroSpaceAudio.playNodeSnap(); if(firstOpen&&!matchMedia("(pointer:coarse)").matches){try{acard.focus({preventScroll:true});}catch(e){}} if(innerWidth<1500)$("dock").classList.add("off"); }
  function closeCard(){ var wasOpen=acard.classList.contains("show"); acard.classList.remove("show"); if(wasOpen&&window.__cardOpener&&window.__cardOpener.focus&&document.contains(window.__cardOpener)){try{window.__cardOpener.focus({preventScroll:true});}catch(e){}} window.__cardOpener=null; cardCode=null; document.body.classList.remove("carding"); hideOutputHolo(); }
  function warpToAgent(code,tour){
    var n=nodes[code],target=n&&n.group?n.group:(code==="KR"?coreGroup:null);if(!target)return false;
    var standoff=code==="KR"?Math.max(8,baseRadius()*.62):tour?(innerWidth<=768?17:20):(innerWidth<=768?16:13);
    return warpCameraToObject(target,{standoff:standoff,label:n.agent&&n.agent.name||"Sphere Core"});
  }
  function showDetail(code){ openCard(code,"focus"); warpToAgent(code,false); }
  function packet(code,inward){
    if(!GL_OK||REDUCED)return;var n=nodes[code];if(!n||!n.curve)return;
    var color=n.col||(inward?0xb4ddff:0x5ee1ff),s=glowSprite(color,1.1,1);   // v1.38 Banna: the packet rides the fibre in the agent's own hue (the outbound one was amber, which means waiting on 39)
    var dot=new THREE.Mesh(new THREE.SphereGeometry(.14,12,12),new THREE.MeshBasicMaterial({color:0xffffff}));
    var g=new THREE.Group();g.add(dot);g.add(s);orbit.add(g);packets.push({g:g,curve:n.curve,t:0,inward:inward,dur:1.1});
  }
  function ripple(code){
    if(!GL_OK)return;var n=nodes[code];if(!n||!n.group)return;
    var m=new THREE.Mesh(new THREE.RingGeometry(.6,.68,48),new THREE.MeshBasicMaterial({color:COL.core,transparent:true,opacity:.9,side:THREE.DoubleSide}));
    n.group.getWorldPosition(m.position);m.lookAt(camera.position);scene.add(m);ripples.push({m:m,t:0});
  }
  function focus(code){ if(mode==="tour")stopTour(); if(focusCode!==code)SR_FZ=1; openCard(code,"focus"); warpToAgent(code,false); }
  function startTour(){
    if(REDUCED||tourStarted)return;
    tourOrder=Object.keys(nodes).filter(function(k){return k!=="KR"&&nodes[k]&&nodes[k].group;});
    if(!tourOrder.length)return;
    cancelCameraWarp("tour-start");tourStarted=true;tourIdx=0;tourT=0;tourPhase="overview";closeCard();goFree();
    mode="tour";focusCode=null;document.body.classList.add("touring");
  }
  function stopTour(){ if(mode!=="tour")return; cancelCameraWarp("tour-stop");document.body.classList.remove("touring"); closeCard(); goFree(); }
  function goFree(){
    cancelCameraWarp("free-camera");
    if(GL_OK&&camera){ var p=camera.position,r=p.length(); if(r>.01){cam.tTheta=Math.atan2(p.z,p.x);cam.tPhi=Math.min(2.7,Math.max(.35,Math.acos(p.y/r)));cam.tRadius=Math.min(MAXR,Math.max(11,r));} }
    mode="free"; focusCode=null; document.body.classList.remove("touring");
  }
  function userInput(){ cancelCameraWarp("user-input");cameraTouched=true; hzRelease(); interactT=0; quietT=0; document.body.classList.remove("quiet"); if(mode==="tour")stopTour(); }
  addEventListener("mousemove",function(){ quietT=0; document.body.classList.remove("quiet"); });
  addEventListener("keydown",function(e){
    var typing=/INPUT|SELECT|TEXTAREA/.test(document.activeElement&&document.activeElement.tagName);
    if(e.key==="Escape"){ $("lightbox").classList.remove("show"); $("lbmedia").innerHTML=""; closeCard(); goFree(); if(typing)document.activeElement.blur(); userInput(); return; }
    if(typing) { userInput(); return; }
    if(e.key==="h"||e.key==="H"){ userInput(); handsToggle(); return; }
    if(e.key==="v"||e.key==="V"){ userInput(); hzToggle(); return; }
    if((e.key==="m"||e.key==="M")&&HZ.conv){ hzMute(); return; }
    if(e.key==="r"||e.key==="R"){ userInput(); resetPanels(); return; }
    if(e.key==="p"||e.key==="P"||e.key==="w"||e.key==="W"){ userInput(); $("dock").classList.toggle("off"); return; }
    if(e.key==="b"||e.key==="B"){ userInput(); e.preventDefault(); try{hzShow(true);$("hzin").focus();}catch(_){} return; }
    userInput();
  });


/* 08-camera.js */
  /* ================= CAMERA: drag orbit, zoom, spring ================= */
  var dragging=false,lx=0,ly=0,idleT=0,pinch=0,downX=0,downY=0,camMom={t:0,p:0},lastMoveT=0,lastAudioMoveT=0,touchPoints={},touchPinched=false;

  /* v1.8 (Banna, 21 Nov 2026): ten global camera speed levels. One level (1..10, default 5) scales every camera movement: drag gain, drag resistance (heavier at low levels), momentum, wheel, pinch, spin, stepped moves, hand drags. Same code path in the main stage and inside every sub-environment (HZORB). The number is never spoken or printed unless 39 asks. */
  var BNSPD={L:5,MIN:1,MAX:10};
  function bnSpdF(){return Math.pow(1.3,BNSPD.L-5);}   // level 1 = .35x, 5 = 1x, 10 = 3.7x
  function bnSpdSet(l){BNSPD.L=Math.max(BNSPD.MIN,Math.min(BNSPD.MAX,Math.round(l)));return BNSPD.L;}
  function bnDragD(px,base){var f=bnSpdF(),v=px*base*f,m=.05+.07*f;return Math.max(-m,Math.min(m,v));}   // radians per pointer event; the cap is the drag resistance: a fast flick cannot snap the camera
  function bnDragDamp(){return .9+(BNSPD.MAX-BNSPD.L)*.26;}   // momentum decay per second: low level stops quickly (heavy), high level glides
  function canvasPointer(x,y){var r=$("gl").getBoundingClientRect();mouse.x=(x-r.left)/r.width*2-1;mouse.y=1-(y-r.top)/r.height*2;}
  var nodeDragCode=null,nodeDragPointer=null,downT=0,bnDragPlane=GL_OK?new THREE.Plane():null,bnDragPt=GL_OK?new THREE.Vector3():null,bnDragN=GL_OK?new THREE.Vector3():null;   // v1.0 elastic: node grab-and-drag, layered on top of the existing camera-orbit drag below
  function bnPickNode(e){   // same precedence as pick() below: an environment hit always wins over a node
    canvasPointer(e.clientX,e.clientY);raycaster.setFromCamera(mouse,camera);
    try{if(envPickAt(raycaster))return null;}catch(_){}
    var hit=raycaster.intersectObjects(pickables,false)[0];
    if(!hit||hit.object.userData.media!=null||!hit.object.userData.code)return null;
    return hit.object.userData.code;
  }
  if(GL_OK){
    var cv=$("gl");
    cv.addEventListener("pointerdown",function(e){
      cancelCameraWarp("pointer-down");try{envFilmStop();}catch(_){}
      lastAudioMoveT=performance.now();
      if(e.pointerType==="touch"){
        if(!Object.keys(touchPoints).length)touchPinched=false;
        touchPoints[e.pointerId]={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY};
        if(Object.keys(touchPoints).length>1){
          if(nodeDragCode){Elastic.release(nodeDragCode);nodeDragCode=null;nodeDragPointer=null;}
          touchPinched=true;dragging=false;var pts=Object.values(touchPoints);pinch=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);cv.classList.remove("drag");
          try{cv.setPointerCapture(e.pointerId);}catch(_){}userInput();return;
        }
      }
      if(window.Elastic&&Elastic.enabled&&!e.ctrlKey&&!e.metaKey){
        var bnCode=bnPickNode(e);
        if(bnCode&&nodes[bnCode]&&(nodes[bnCode].group||bnCode==="KR")){
          nodeDragCode=bnCode;nodeDragPointer=e.pointerId;downX=e.clientX;downY=e.clientY;downT=performance.now();
          if(bnCode==="KR")bnDragPt.copy(coreGroup.position);else nodes[bnCode].group.getWorldPosition(bnDragPt);
          camera.getWorldDirection(bnDragN);bnDragPlane.setFromNormalAndCoplanarPoint(bnDragN,bnDragPt);
          try{cv.setPointerCapture(e.pointerId);}catch(_){}cv.classList.add("drag");userInput();return;
        }
      }
      if(e.pointerType==="touch"){
        dragging=true;camMom.t=0;camMom.p=0;lx=downX=e.clientX;ly=downY=e.clientY;cv.classList.add("drag");
        try{cv.setPointerCapture(e.pointerId);}catch(_){}
        userInput();return;
      }
      dragging=true;camMom.t=0;camMom.p=0;lx=downX=e.clientX;ly=downY=e.clientY;cv.classList.add("drag");cv.setPointerCapture(e.pointerId);userInput();
    });
    cv.addEventListener("pointermove",function(e){
      canvasPointer(e.clientX,e.clientY);
      if(nodeDragCode&&e.pointerId===nodeDragPointer){
        if(touchPoints[e.pointerId]){touchPoints[e.pointerId].x=e.clientX;touchPoints[e.pointerId].y=e.clientY;}
        raycaster.setFromCamera(mouse,camera);
        if(raycaster.ray.intersectPlane(bnDragPlane,bnDragPt)){if(nodeDragCode==="KR")Elastic.grab("KR",bnDragPt);else{orbit.updateMatrixWorld();Elastic.grab(nodeDragCode,orbit.worldToLocal(bnDragPt.clone()));}}
        return;
      }
      if(e.pointerType==="touch"&&touchPoints[e.pointerId]){
        touchPoints[e.pointerId].x=e.clientX;touchPoints[e.pointerId].y=e.clientY;
        var ids=Object.keys(touchPoints);
        if(ids.length>1){
          var p1=touchPoints[ids[0]],p2=touchPoints[ids[1]],d=Math.hypot(p1.x-p2.x,p1.y-p2.y);
          if(pinch){if(HZORB)HZORB.r=Math.min(40,Math.max(3,HZORB.r-(d-pinch)*.03*bnSpdF()));else cam.tRadius=Math.min(MAXR,Math.max(11,cam.tRadius-(d-pinch)*.05*bnSpdF()));
            try{var audio=window.CerebroSpaceAudio,at=performance.now();if(audio)audio.updateTouchDrag(Math.abs(d-pinch)/Math.max(8,at-lastAudioMoveT)/1.2);lastAudioMoveT=at;}catch(_){}}
          pinch=d;return;
        }
        if(!dragging)return;
        var tdx=e.clientX-lx,tdy=e.clientY-ly,at=performance.now();lx=e.clientX;ly=e.clientY;
        try{var audio=window.CerebroSpaceAudio;if(audio)audio.updateTouchDrag(Math.hypot(tdx,tdy)/Math.max(8,at-lastAudioMoveT)/1.2);lastAudioMoveT=at;}catch(_){}
        if(mode!=="free"&&Math.hypot(e.clientX-downX,e.clientY-downY)>5){closeCard();goFree();}
        if(HZORB){HZORB.th+=bnDragD(tdx,.006);HZORB.ph=Math.min(1.5,Math.max(.12,HZORB.ph-bnDragD(tdy,.006)));userInput();return;}
        if(mode==="free"){cam.tTheta+=bnDragD(tdx,.006);cam.tPhi=Math.min(2.7,Math.max(.35,cam.tPhi-bnDragD(tdy,.006)));}
        userInput();return;
      }
      if(!dragging)return;var dx=e.clientX-lx,dy=e.clientY-ly,at=performance.now();lx=e.clientX;ly=e.clientY;
      try{var audio=window.CerebroSpaceAudio;if(audio)audio.updateTouchDrag(Math.hypot(dx,dy)/Math.max(8,at-lastAudioMoveT)/1.2);lastAudioMoveT=at;}catch(_){}
      if(mode!=="free"&&Math.hypot(e.clientX-downX,e.clientY-downY)>5){closeCard();goFree();}
      if(HZORB){HZORB.th+=bnDragD(dx,.006);HZORB.ph=Math.min(1.5,Math.max(.12,HZORB.ph-bnDragD(dy,.006)));userInput();return;}
      if(mode==="free"){cam.tTheta+=bnDragD(dx,.006);cam.tPhi=Math.min(2.7,Math.max(.35,cam.tPhi-bnDragD(dy,.006)));var nt=performance.now(),dtm=Math.max(8,nt-lastMoveT)/1000;lastMoveT=nt;camMom.t=camMom.t*.6+(bnDragD(dx,.006)/dtm)*.4;camMom.p=camMom.p*.6+(-bnDragD(dy,.006)/dtm)*.4;}userInput();});
    function endTouchPointer(e,allowPick){
      var p=touchPoints[e.pointerId];if(!p)return false;
      var wasOnly=Object.keys(touchPoints).length===1;delete touchPoints[e.pointerId];pinch=0;
      var ids=Object.keys(touchPoints);
      if(ids.length){var remain=touchPoints[ids[0]];lx=downX=remain.x;ly=downY=remain.y;dragging=ids.length===1;cv.classList.toggle("drag",dragging);return true;}
      dragging=false;cv.classList.remove("drag");
      try{if(window.CerebroSpaceAudio)window.CerebroSpaceAudio.endTouchDrag();}catch(_){}
      if(allowPick&&wasOnly&&!touchPinched&&Math.hypot(e.clientX-p.startX,e.clientY-p.startY)<5)pick(e);
      touchPinched=false;return true;
    }
    cv.addEventListener("pointerup",function(e){
      if(nodeDragCode&&e.pointerId===nodeDragPointer){
        var bnCode=nodeDragCode;nodeDragCode=null;nodeDragPointer=null;cv.classList.remove("drag");try{cv.releasePointerCapture(e.pointerId);}catch(_){}
        Elastic.release(bnCode);
        endTouchPointer(e,false);
        if(Math.hypot(e.clientX-downX,e.clientY-downY)<5&&performance.now()-downT<150){showDetail(bnCode);ripple(bnCode);if(nodes[bnCode])nodes[bnCode].pulse=1;tick(bnCode);}
        return;
      }
      if(endTouchPointer(e,true))return;dragging=false;cv.classList.remove("drag");try{if(window.CerebroSpaceAudio)window.CerebroSpaceAudio.endTouchDrag();}catch(_){}if(performance.now()-lastMoveT>90){camMom.t=0;camMom.p=0;}camMom.t=Math.max(-2.4,Math.min(2.4,camMom.t));camMom.p=Math.max(-1.6,Math.min(1.6,camMom.p));
      if(Math.hypot(e.clientX-downX,e.clientY-downY)<5)pick(e);});
    cv.addEventListener("pointercancel",function(e){
      if(nodeDragCode&&e.pointerId===nodeDragPointer){var bnCode=nodeDragCode;nodeDragCode=null;nodeDragPointer=null;cv.classList.remove("drag");Elastic.release(bnCode);endTouchPointer(e,false);return;}
      if(endTouchPointer(e,false)){camMom.t=0;camMom.p=0;return;}dragging=false;cv.classList.remove("drag");try{if(window.CerebroSpaceAudio)window.CerebroSpaceAudio.endTouchDrag();}catch(_){}});
    ["touchmove","gesturechange"].forEach(function(type){cv.addEventListener(type,function(e){if(e.cancelable)e.preventDefault();},{passive:false});});
    cv.addEventListener("wheel",function(e){e.preventDefault();try{envFilmStop();}catch(_){}if(mode==="focus"){SR_FZ=Math.min(2.4,Math.max(.45,SR_FZ*(1+e.deltaY*.0012*bnSpdF())));interactT=0;quietT=0;cancelCameraWarp("user-input");return;}if(mode!=="free"){closeCard();goFree();}userInput();if(HZORB){HZORB.r=Math.min(40,Math.max(3,HZORB.r+e.deltaY*.01*bnSpdF()));return;}cam.tRadius=Math.min(MAXR,Math.max(11,cam.tRadius+e.deltaY*.02*bnSpdF()));},{passive:false});
    addEventListener("resize",function(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();if(window.__bgFit)try{__bgFit();}catch(e){}PHONE_W=innerWidth<640;MAXR=Math.max(70,baseRadius()*1.7);cam.tRadius=initialRadius();if(composer)composer.setSize(innerWidth,innerHeight);if(bokeh)bokeh.uniforms.aspect.value=camera.aspect;if(gloves)gloves.resize();});
  }
  function pick(e){
    canvasPointer(e.clientX,e.clientY);raycaster.setFromCamera(mouse,camera);
    var hit=raycaster.intersectObjects(pickables,false)[0];
    try{var eh=envPickAt(raycaster);if(eh&&(!hit||eh.distance<hit.distance)){envPicked(eh);return;}}catch(_){}   // v1.26 a phase, the hologram, or a whole environment
    if(!hit)return;
    if(hit.object.userData.media!=null){openMedia(hit.object.userData.media);return;}
    var code=hit.object.userData.code;
    showDetail(code);ripple(code);if(nodes[code])nodes[code].pulse=1;tick(code);
  }
  var hovered=null;
  function spring(cur,vel,target,dt){var k=3.8*6,d=.88;var a=(target-cur)*k;vel=(vel+a*dt)*Math.pow(d,dt*60);return[cur+vel*dt,vel];}
  var cameraWarp=null,cameraWarpLastPosition=GL_OK?camera.position.clone():null,cameraWarpFovEnvelope=0,cameraWarpTelemetry={scopeId:"hamza-sphere-core",mode:"ORBIT",destination:"Sphere Core",speedKmS:0,speedAuS:0,headingDeg:0,progress:0,driftEnabled:false},cameraWarpEventAt=0;
  var CAMERA_WARP_DURATION=1.35,CAMERA_WARP_FOV_BOOST=7,CAMERA_WARP_UNITS_TO_KM=15000000;
  function cameraWarpCenter(target,out){if(target&&target.getWorldPosition)return target.getWorldPosition(out);return out.copy(target);}
  function cameraWarpRadius(target){
    if(target&&target.userData&&Number.isFinite(target.userData.boundingRadius)&&target.userData.boundingRadius>0)return target.userData.boundingRadius;
    var box=new THREE.Box3().setFromObject(target);if(!box.isEmpty()){var sphere=box.getBoundingSphere(new THREE.Sphere());return Math.max(.25,sphere.radius);}
    return .6;
  }
  function beginCameraWarp({target=null,position=null,lookAt=null,options={}}){
    if(!GL_OK||!camera)return false;
    var center=new THREE.Vector3();
    if(target)cameraWarpCenter(target,center);else if(lookAt)center.copy(lookAt);else return false;
    var radius=target?cameraWarpRadius(target):.6;
    var minimum=Number.isFinite(options.minStandoff)&&options.minStandoff>0?options.minStandoff:1.6;
    var multiplier=Number.isFinite(options.standoffMultiplier)&&options.standoffMultiplier>0?options.standoffMultiplier:3.2;
    var standoff=Number.isFinite(options.standoff)&&options.standoff>0?options.standoff:Math.max(minimum,radius*multiplier);
    var from=camPos?camPos.clone():camera.position.clone(),direction=new THREE.Vector3(),endPosition=new THREE.Vector3(),endLook=new THREE.Vector3();
    if(position){
      endPosition.copy(position);
      direction.subVectors(endPosition,center);
      standoff=direction.length();
      if(standoff<1e-4){direction.set(0,.25,1);standoff=minimum;}else direction.normalize();
      if(Number.isFinite(options.standoff)&&options.standoff>0)standoff=options.standoff;
    }else{
      direction.subVectors(from,center);
      if(direction.lengthSq()<1e-6)direction.set(0,.25,1);
      direction.normalize();
      endPosition.copy(center).addScaledVector(direction,standoff);
    }
    if(target&&target.userData)target.userData.warpScopeId="hamza-sphere-core";
    endLook.copy(lookAt||center);
    var duration=Number.isFinite(options.duration)&&options.duration>0?options.duration:CAMERA_WARP_DURATION;
    cameraWarp={
      target:target,
      position:position?position.clone():null,
      lookOffset:lookAt?lookAt.clone().sub(center):new THREE.Vector3(),
      startPosition:from,
      startLook:camLook?camLook.clone():camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(5)),
      endPosition:endPosition,
      endLook:endLook,
      direction:direction,
      center:center,
      standoff:standoff,
      duration:duration,
      elapsed:0,
      progress:0
    };
    cameraWarpTelemetry.mode="WARP_TRANSIT";
    cameraWarpTelemetry.destination=options.label||(target&&(target.userData&&target.userData.label||target.name))||"Core Node";
    cameraWarpTelemetry.progress=0;
    delete cameraWarpTelemetry.cancelReason;
    return true;
  }
  function warpCameraToObject(target,options){if(!target||!target.getWorldPosition)return false;return beginCameraWarp({target:target,options:options||{}});}
  function warpCameraToPose(position,lookAt,options){if(!position||!lookAt)return false;return beginCameraWarp({position:position,lookAt:lookAt,options:options||{}});}
  function cancelCameraWarp(reason){
    if(!cameraWarp)return false;
    cameraWarp=null;cameraWarpFovEnvelope=0;cameraWarpTelemetry.mode=mode==="tour"?"TOUR":"ORBIT";cameraWarpTelemetry.progress=0;
    cameraWarpTelemetry.cancelReason=reason||"user-input";return true;
  }
  function updateCameraWarp(dt){
    var w=cameraWarp;if(!w){cameraWarpFovEnvelope=0;return false;}
    w.elapsed+=Math.max(0,Math.min(dt,.1));
    var raw=Math.min(1,w.elapsed/w.duration),t=raw*raw*raw*(raw*(raw*6-15)+10);
    cameraWarpFovEnvelope=Math.sin(Math.PI*raw);
    if(w.target){
      cameraWarpCenter(w.target,w.center);
      w.endPosition.copy(w.center).addScaledVector(w.direction,w.standoff);
      w.endLook.copy(w.center).add(w.lookOffset);
    }
    camPos.lerpVectors(w.startPosition,w.endPosition,t);
    camLook.lerpVectors(w.startLook,w.endLook,t);
    w.progress=raw;cameraWarpTelemetry.progress=raw;cameraWarpTelemetry.mode="WARP_TRANSIT";
    if(raw>=1){
      camPos.copy(w.endPosition);camLook.copy(w.endLook);
      cameraWarp=null;cameraWarpFovEnvelope=0;cameraWarpTelemetry.mode=mode==="tour"?"TOUR":"ORBIT";cameraWarpTelemetry.progress=0;
    }
    return true;
  }
  function updateCameraWarpTelemetry(dt){
    if(!GL_OK||!camera)return;
    var step=Math.max(.001,dt),pos=camera.position;
    if(cameraWarpLastPosition){var kmS=pos.distanceTo(cameraWarpLastPosition)/step*CAMERA_WARP_UNITS_TO_KM;cameraWarpTelemetry.speedKmS=Number(kmS.toFixed(1));cameraWarpTelemetry.speedAuS=Number((kmS/149597870.7).toFixed(4));}
    camera.getWorldDirection(LV);
    cameraWarpTelemetry.headingDeg=Math.round((THREE.MathUtils.radToDeg(Math.atan2(LV.x,LV.z))+360)%360);
    cameraWarpTelemetry.mode=cameraWarp?"WARP_TRANSIT":mode==="tour"?"TOUR":"ORBIT";
    cameraWarpTelemetry.driftEnabled=mode==="tour";
    if(cameraWarpLastPosition)cameraWarpLastPosition.copy(pos);
    var now=performance.now();
    if(now-cameraWarpEventAt>=100){
      cameraWarpEventAt=now;
      try{window.dispatchEvent(new CustomEvent("cerebro:camera-telemetry",{detail:Object.assign({},cameraWarpTelemetry)}));}catch(_){}
    }
  }
  function setCameraDriftEnabled(enabled){
    if(!enabled){cameraWarpTelemetry.driftEnabled=false;if(mode==="tour")stopTour();else cancelCameraWarp("drift-disabled");return false;}
    if(mode!=="tour"){tourStarted=false;startTour();}
    cameraWarpTelemetry.driftEnabled=mode==="tour";return cameraWarpTelemetry.driftEnabled;
  }


/* 09-sound.js */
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

/* 10-work-drawer.js */
  /* ================= WORK: projects, portfolio, insights ================= */
  var BASE=URL.replace(/^ws/,"http"), overview={media:[],projects:[],insights:null,portfolio:null}, dockTab="projects", galleryItems=[];
  if(innerWidth<640)$("dock").classList.add("off");
  $("work").onclick=function(){$("dock").classList.toggle("off");};
  Array.prototype.forEach.call(document.querySelectorAll("#dock .tabs button"),function(b){b.onclick=function(){dockTab=b.getAttribute("data-t");
    Array.prototype.forEach.call(document.querySelectorAll("#dock .tabs button"),function(x){x.classList.toggle("on",x===b);});renderDock();};});
  function statusClass(st){st=String(st||"").toLowerCase();return /approved|done|live|shipped|signed|delivered/.test(st)?"ok":/sent back|blocked|stopped|lost/.test(st)?"bad":"wait";}
  function renderDock(){
    var el=$("dockbody"),o=overview,h="";
    if(dockTab==="projects"){
      if(!o.projects.length)h='<div class="empty">No projects yet. Briefs you run appear here with their status. You can also list your own in projects.txt in the Hamza folder, one per line: Name | Status | Note.</div>';
      o.projects.forEach(function(p){var stepsW=p.steps?Math.min(100,p.steps/6*100):0;
        h+='<div class="pj"><b>'+esc(p.name)+'</b><div class="meta"><span class="chipS '+statusClass(p.status)+'">'+esc(String(p.status).slice(0,26))+'</span>'+
          (p.steps!=null?'<div class="steps" title="'+p.steps+' steps"><i style="width:'+stepsW+'%"></i></div><span>'+p.steps+' steps</span>':'<span>'+esc(p.note||"")+'</span>')+
          '</div><div class="meta"><span>'+esc(p.source==="cerebro"?"Hamza  /  "+(p.date||""):"projects.txt")+'</span></div></div>';});
    }else if(dockTab==="portfolio"){
      h='<div class="lb">'+esc(o.portfolio?"Folder: "+o.portfolio:"Portfolio folder not found")+'</div>';
      if(!o.media.length)h+='<div class="empty">No media yet. Put images or videos of your work in the portfolio folder inside the Hamza folder, or write the path of a Google Drive folder in portfolio.txt, then restart the brain.</div>';
      else{h+='<div class="grid">';o.media.slice(0,24).forEach(function(m,i){h+='<div class="th" data-i="'+i+'">'+(m.kind==="video"?'<video src="'+esc(withT(BASE+m.url))+'#t=0.5" muted preload="metadata"></video>':'<img loading="lazy" src="'+esc(withT(BASE+m.url))+'" alt="">')+'<span>'+esc(m.name)+'</span></div>';});h+='</div>';}
    }else{
      var I=o.insights;if(!I){el.innerHTML='<div class="empty">Waiting for the brain.</div>';return;}
      var max=Math.max(1,Math.max.apply(null,I.daily)),bars="",bw=290/14;
      I.daily.forEach(function(v,i){var hh=Math.max(2,v/max*54);bars+='<rect x="'+(i*bw+2).toFixed(1)+'" y="'+(58-hh).toFixed(1)+'" width="'+(bw-4).toFixed(1)+'" height="'+hh.toFixed(1)+'" rx="2" fill="'+(i===13?"#5ee1ff":"#3a6fb0")+'" opacity="'+(v?.95:.3)+'"/>';});
      h='<div class="kp"><div><b>'+I.tasksThisWeek+'</b><span>TASKS 7D</span></div><div><b>'+(I.approvalRate==null?"none":Math.round(I.approvalRate*100)+"%")+'</b><span>APPROVED</span></div><div><b>'+I.waiting+'</b><span>WAITING</span></div>'+
        '<div><b>'+I.projects+'</b><span>PROJECTS</span></div><div><b>'+I.media+'</b><span>MEDIA</span></div><div><b>'+I.blocked+'</b><span>BLOCKED</span></div></div>'+
        '<div class="lb">Team tasks, last 14 days</div><svg viewBox="0 0 290 60" width="100%" height="60">'+bars+'</svg>'+
        '<div class="lb">Busiest agents</div>';
      var top=I.busiest&&I.busiest[0]?I.busiest[0].tasks:1;
      if(!I.busiest||!I.busiest.length)h+='<div class="empty">No work counted yet.</div>';
      else I.busiest.forEach(function(b){var nm=nodes[b.code]?nodes[b.code].agent.name:b.code;h+='<div class="hb"><span style="width:96px">'+esc(nm)+'</span><i style="width:'+(b.tasks/top*150)+'px"></i><span>'+b.tasks+'</span></div>';});
      h+='<div class="lb">'+(o.stub?"Stub test data: not real work.":"Counted from the receipts on this Mac.")+'</div>';
    }
    el.innerHTML=h;
    Array.prototype.forEach.call(el.querySelectorAll(".th"),function(t){t.onclick=function(){openMedia(+t.getAttribute("data-i"));};});
  }
  function openMedia(i){var m=overview.media[i];if(!m)return;var box=$("lbmedia");
    box.innerHTML=m.kind==="video"?'<video src="'+esc(withT(BASE+m.url))+'" controls autoplay playsinline></video>':'<img src="'+esc(withT(BASE+m.url))+'" alt="">';
    $("lbcap").textContent=m.name+(m.folder?"  /  "+m.folder:"");$("lightbox").classList.add("show");userInput();}
  $("lightbox").onclick=function(e){if(e.target.tagName!=="VIDEO"){$("lightbox").classList.remove("show");$("lbmedia").innerHTML="";}};
  function gifHost(){var h=$("gifhost");if(!h){h=document.createElement("div");h.id="gifhost";h.setAttribute("aria-hidden","true");
    h.style.cssText="position:fixed;left:0;top:0;width:2px;height:2px;overflow:hidden;opacity:.01;pointer-events:none;z-index:-1";document.body.append(h);}return h;}
  // GIFs: decoded here frame by frame (omggif), so they loop on the 3D screens in every browser, Safari included.
  function loadGif(url,g,tex){
    fetch(url).then(function(r){if(!r.ok)throw new Error(r.status);return r.arrayBuffer();}).then(function(buf){
      if(!window.GifReader)throw new Error("no decoder");var rd=new GifReader(new Uint8Array(buf));
      g.r=rd;g.w=rd.width;g.h=rd.height;g.n=rd.numFrames();g.px=new Uint8ClampedArray(g.w*g.h*4);
      g.fc=document.createElement("canvas");g.fc.width=g.w;g.fc.height=g.h;g.fx=g.fc.getContext("2d");g.img=g.fx.createImageData(g.w,g.h);g.tex=tex;gifStep(g);
    }).catch(function(){var gi=document.createElement("img");gi.crossOrigin="anonymous";gi.src=url;gifHost().append(gi);g.el=gi;});}
  function gifStep(g){
    var info=g.r.frameInfo(g.i);
    if(g.i===0)g.px.fill(0);
    try{g.r.decodeAndBlitFrameRGBA(g.i,g.px);}catch(e){}
    g.img.data.set(g.px);g.fx.putImageData(g.img,0,0);
    if(info.disposal===2){for(var y=info.y;y<info.y+info.height;y++){var o=(y*g.w+info.x)*4;g.px.fill(0,o,o+info.width*4);}}
    var sc=Math.max(g.c.width/g.w,g.c.height/g.h),w=g.w*sc,h=g.h*sc;g.x.fillStyle="#08101f";g.x.fillRect(0,0,g.c.width,g.c.height);
    g.x.drawImage(g.fc,(g.c.width-w)/2,(g.c.height-h)/2,w,h);g.tex.needsUpdate=true;
    g.wait=Math.max(.06,(info.delay||8)/100);g.i=(g.i+1)%g.n;}
  function tickGifs(dt){galleryItems.forEach(function(it){var g=it.gif;if(!g)return;
    if(g.r){g.t+=dt;if(g.t>=g.wait){g.t=0;gifStep(g);}return;}
    if(g.el&&g.el.complete&&g.el.naturalWidth){g.t+=dt;if(g.t<.07)return;g.t=0;var iw=g.el.naturalWidth,ih=g.el.naturalHeight,sc=Math.max(g.c.width/iw,g.c.height/ih),w=iw*sc,h=ih*sc;
      try{g.x.drawImage(g.el,(g.c.width-w)/2,(g.c.height-h)/2,w,h);it.tex.needsUpdate=true;}catch(e){}}});}
  function buildGallery(){
    if(!GL_OK)return;
    galleryItems.forEach(function(it){gallery.remove(it.g);if(it.gif){it.gif.r=null;if(it.gif.el&&it.gif.el.parentNode)it.gif.el.remove();}if(it.video){it.video.pause();it.video.removeAttribute("src");}if(it.tex)it.tex.dispose();});
    galleryItems=[];pickables=pickables.filter(function(p){return p.userData.media==null;});
    if(!/[?&]ring=1/.test(location.search))return;   // v1.21 the floating media ring is off: the work lives in the Work drawer (add ?ring=1 to bring it back)
    var isMov=function(m){return m.kind==="video"||/\.gif$/i.test(m.url||"");},all=overview.media||[],list=all.filter(isMov).slice(0,10).concat(all.filter(function(m){return !isMov(m);})).slice(0,8),N=Math.max(list.length,1),RG=15.5,loader=new THREE.TextureLoader();loader.setCrossOrigin("anonymous");
    var items=list.length?list:[{empty:true,name:"Your work goes here"}];
    items.forEach(function(m,i){
      var a=i/N*Math.PI*2,g=new THREE.Group(),mat=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false,side:THREE.DoubleSide,transparent:true,opacity:.92});
      var tex=null,video=null,gif=null;
      if(m.empty){var c=document.createElement("canvas");c.width=1024;c.height=640;var x=c.getContext("2d");x.fillStyle="#08101f";x.fillRect(0,0,1024,640);x.fillStyle="#5ee1ff";
        x.font="600 44px Vonca,GE,sans-serif";x.fillText("YOUR WORK GOES HERE",60,280);x.fillStyle="#8d9ab5";x.font="30px Vonca,GE,sans-serif";
        x.fillText("Add images or videos to the portfolio folder,",60,350);x.fillText("or put a Drive folder path in portfolio.txt.",60,395);tex=new THREE.CanvasTexture(c);}
      else if(m.kind==="video"){video=document.createElement("video");video.crossOrigin="anonymous";video.muted=true;video.loop=true;video.playsInline=true;video.src=withT(BASE+m.url);
        video.play().catch(function(){});tex=new THREE.VideoTexture(video);}
      else if(/\.gif$/i.test(m.url||m.name||"")){var gc=document.createElement("canvas");gc.width=512;gc.height=320;tex=new THREE.CanvasTexture(gc);
        gif={c:gc,x:gc.getContext("2d"),t:0,wait:0,i:0,r:null};loadGif(withT(BASE+m.url),gif,tex);}
      else tex=loader.load(withT(BASE+m.url));
      if(tex){mat.map=tex;}
      var panel=new THREE.Mesh(new THREE.PlaneGeometry(4.8,3),mat);panel.userData.media=m.empty?-1:all.indexOf(m);g.add(panel);
      var edge=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(4.95,3.15)),new THREE.LineBasicMaterial({color:0x5ee1ff,transparent:true,opacity:.7}));g.add(edge);
      var cap=labelSprite((m.name||"").slice(0,22),m.kind==="video"?"VIDEO":"");cap.position.set(0,-2.05,0);cap.scale.set(2.6,.8,1);g.add(cap);
      g.position.set(Math.cos(a)*RG,-12+Math.sin(i*1.7)*.8,Math.sin(a)*RG);
      gallery.add(g);galleryItems.push({g:g,tex:tex,video:video,gif:gif,panel:panel,edge:edge});if(!m.empty)pickables.push(panel);
    });
  }


/* 11-movable-panels.js */
  /* ================= MOVABLE PANELS (mouse or a pinch) ================= */
  var PANELS=[],pxN=0,pyN=0,saved={};
  try{saved=JSON.parse(localStorage.getItem("cerebro.panels")||"{}");}catch(e){}
  function placePanel(el,x,y){x=Math.max(4,Math.min(innerWidth-80,x));y=Math.max(4,Math.min(innerHeight-40,y));el.style.left=x+"px";el.style.top=y+"px";el.classList.add("moved");}
  function savePanels(){var o={};PANELS.forEach(function(id){var el=$(id);if(el.classList.contains("moved"))o[id]={x:parseFloat(el.style.left),y:parseFloat(el.style.top)};});try{localStorage.setItem("cerebro.panels",JSON.stringify(o));}catch(e){}}
  function resetPanels(){PANELS.forEach(function(id){var el=$(id);el.classList.remove("moved");el.style.left="";el.style.top="";});try{localStorage.removeItem("cerebro.panels");}catch(e){}}
  PANELS.forEach(function(id){var el=$(id);if(saved[id])placePanel(el,saved[id].x,saved[id].y);var drag=null;
    el.addEventListener("pointerdown",function(e){if(e.button!==0||/INPUT|BUTTON|SELECT|TEXTAREA|VIDEO|IMG|A/.test(e.target.tagName)||(e.target.closest&&e.target.closest(".th,.x,.out,#log")))return;
      var r=el.getBoundingClientRect();drag={dx:e.clientX-r.left,dy:e.clientY-r.top,x0:e.clientX,y0:e.clientY,on:false};});
    addEventListener("pointermove",function(e){if(!drag)return;if(!drag.on&&Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)<6)return;
      if(!drag.on){drag.on=true;el.classList.add("grabbed");el.style.translate="0px 0px";}placePanel(el,e.clientX-drag.dx,e.clientY-drag.dy);userInput();});
    addEventListener("pointerup",function(){if(drag&&drag.on){el.classList.remove("grabbed");savePanels();}drag=null;});});
  addEventListener("mousemove",function(e){pxN=e.clientX/innerWidth*2-1;pyN=e.clientY/innerHeight*2-1;});
  function parallax(){if(REDUCED)return;PANELS.forEach(function(id,i){var el=$(id);if(el.classList.contains("grabbed"))return;var k=[5,8,6,4,3][i];
    el.style.translate=(-pxN*k).toFixed(1)+"px "+(-pyN*k).toFixed(1)+"px";});}


/* 12-gloves.js */
  /* ================= CERRBRO GLOVES: Tarek's glove renders (v1.49 ember particle-dust skin, ref pasted-mwq1e4eg; originals in workspace/WS_gloves/backup-chrome), one fixed size, fingertip-led ================= */
  // Each pose is one of the approved renders. The glove keeps one size, tilts with the wrist, mirrors for the other hand,
  // and is placed so its index fingertip (or pinch point) sits exactly on the point you aim at, with the glove below it.
  var GPOSE={open:{f:"right-open",ax:322,ay:130},point:{f:"right-point",ax:413,ay:55},pinch:{f:"right-pinch",ax:265,ay:250},
    pinchL:{f:"left-pinch",ax:785,ay:270},release:{f:"right-release",ax:392,ay:80}};
  var GW=1024,GH=1535,GEL=null;
  function gloveEls(){if(GEL)return GEL;GEL=[0,1].map(function(){var d=document.createElement("div");d.className="cglove";var im=document.createElement("img");im.alt="";im.draggable=false;d.append(im);document.body.append(d);return {d:d,im:im,x:0,y:0,a:0,pose:"",on:0};});
    Object.keys(GPOSE).forEach(function(k){var i=new Image();i.src="assets/gloves/"+GPOSE[k].f+".webp";});return GEL;}
  function poseOf(name){return name==="pinch"?"pinch":name==="point"?"point":name==="open"?"open":"release";}
  /* v1.10 gloves: the CRB_NJR_26 hand (liquid glass, cobalt/amber rim, craft miniatures, fingertip reticle, activation pulse).
     The approved chrome renders stay as the fallback if this cannot start. */
  var CRB=null,crbTouch=[{c:null,t:0},{c:null,t:0}],crbLast=null;
  function crbGloves(){if(CRB!==null)return CRB;CRB=false;try{var GMK=(typeof wsgGloveMake==="function"?{make:wsgGloveMake}:null)||window.BNGloves||(window.CRBGloves&&GL_OK?window.CRBGloves:null);if(GMK){var cv=document.createElement("canvas");cv.id="crbgl";document.body.append(cv);CRB=GMK.make(cv);
      if(typeof CRB.clear!=="function")CRB.clear=function(){try{var c2=cv.getContext("2d");c2.setTransform(1,0,0,1,0,0);c2.clearRect(0,0,cv.width,cv.height);}catch(e){}};   // v1.47 (Banna): the spatial rig (34-spatial-glove.js) has no clear(); 17-hands.js calls it when the camera goes off
      if(CRB.pinching&&!CRB.tip)CRB.tip=function(){return null;};addEventListener("resize",function(){CRB&&CRB.resize();});}}catch(e){CRB=false;}return CRB;}
  function updateGlovesCRB(hs,dt){
    var G2=crbGloves(),touch=null,push=[],fb=[];if(!G2)return null;
    if(typeof gloves!=="undefined"&&gloves&&gloves.toScreen)G2.map=function(p){return gloves.toScreen(p);};   // v1.43: BN glove maps landmarks with the same camera-to-screen function the old glove used
    (hs||[]).slice(0,2).forEach(function(h,i){var tp=G2.tip(i);if(!tp){fb.push(null);return;}var best=56,hit=null,pc=null;
      Object.keys(nodes).forEach(function(c){var n=nodes[c],obj=n.group||(n.core&&coreGroup);if(!obj)return;obj.getWorldPosition(LV);LV.project(camera);
        var x=(LV.x+1)/2*innerWidth,y=(1-LV.y)/2*innerHeight,d=Math.hypot(x-tp.x,y-tp.y);if(d<best){best=d;hit=c;}
        if(h.g&&h.g.name==="open"&&Math.hypot(x-tp.x,y-(tp.y+90))<120)push.push(c);});
      var T2=crbTouch[i],pin=G2.pinching(i);if(hit!==T2.c){T2.c=hit;T2.t=0;T2.done=false;}else T2.t+=dt;if(hit&&!touch)touch=hit;
      // hold the fingertip on an agent until the gold arc fills (0.8 s): its card opens. Pinch stays for rotate and move.
      if(hit&&!T2.done&&T2.t>=.8&&!pin){T2.done=true;if(mode==="tour")stopTour();openCard(hit,"focus");gest(L("opened ","فتحت ")+nodes[hit].agent.name);}
      T2.pin=pin;
      fb.push(hit?{phase:pin?"activate":(T2.done?"ready":(T2.t>.2?"ready":"aim")),progress:T2.done?1:Math.min(1,T2.t/.8)}:null);});
    var fresh=hs!==crbLast;crbLast=hs;G2.draw(fresh?(hs||[]):null,handVideo,dt,fb);
    return {touch:touch,push:push};
  }
  function updateGloves(hs,dt){
    if(!/[?&]gloves=(canvas|crb|chrome)/.test(location.search)){var bnGR=null;try{bnGR=bnGloveUpdate(hs,dt);}catch(_){bnGR=null;}if(bnGR)return bnGR;}   // v1.48: the 3D obsidian-glass Fresnel rig (36-bn-gloves.js) is first; ?gloves=canvas keeps the v1.43 canvas rig (12b-bn-glove.js), which is also the fallback if the 3D rig cannot start
    if((typeof wsgGloveMake==="function"||window.BNGloves||window.CRBGloves)&&crbGloves()){if(GEL)GEL.forEach(function(E){E.d.style.display="none";});return updateGlovesCRB(hs,dt);}
    var els=gloveEls(),Hfull=Math.round(Math.max(150,Math.min(300,innerHeight*(innerWidth<640?.22:.27)))),H=Math.round(Hfull*.35),k=H/GH,touch=null,push=[];
    els.forEach(function(E,i){var h=hs&&hs[i];
      if(!h||!gloves||!gloves.toScreen){E.on=Math.max(0,E.on-dt*5);E.d.style.opacity=E.on.toFixed(2);if(E.on<=0)E.d.style.display="none";return;}
      var S=function(j){return gloves.toScreen(h.landmarks[j]);},w=S(0),m=S(9),t=S(4),ix=S(8),pk=S(17);
      // which side the thumb is on decides the mirror: thumb left of the wrist-to-knuckle line = the renders as drawn
      var axx=m.x-w.x,axy=m.y-w.y,thumbLeft=(axx*(t.y-w.y)-axy*(t.x-w.x))<0;
      var pose=poseOf(h.g.name),P=GPOSE[pose],mir=!thumbLeft;if(pose==="pinch"&&mir){P=GPOSE.pinchL;mir=false;}
      var tx=pose==="pinch"?(t.x+ix.x)/2:ix.x,ty=pose==="pinch"?(t.y+ix.y)/2:ix.y;
      var ang=Math.atan2(axx,-axy);ang=Math.max(-1.1,Math.min(1.1,ang));
      var s=E.on>0?Math.min(1,dt*14):1;E.x+=(tx-E.x)*s;E.y+=(ty-E.y)*s;E.a+=(ang-E.a)*Math.min(1,dt*10);
      if(E.pose!==P.f){E.pose=P.f;E.im.src="assets/gloves/"+P.f+".webp";}
      var ax=(mir?GW-P.ax:P.ax)*k,ay=P.ay*k;
      E.d.style.display="block";E.on=Math.min(1,E.on+dt*6);E.d.style.opacity=E.on.toFixed(2);
      E.d.style.width=Math.round(GW*k)+"px";E.d.style.height=H+"px";E.d.style.transformOrigin=ax+"px "+ay+"px";
      E.d.style.transform="translate("+(E.x-ax).toFixed(1)+"px,"+(E.y-ay).toFixed(1)+"px) rotate("+E.a.toFixed(3)+"rad)"+(mir?" scaleX(-1)":"");
      E.d.classList.toggle("pinching",pose==="pinch");
      // touch: the glove's fingertip on an agent lights it; an open glove pushes nearby agents back
      var best=56,pc={x:E.x,y:E.y+Hfull*.45};
      Object.keys(nodes).forEach(function(c){var n=nodes[c];if(!n.group)return;n.group.getWorldPosition(LV);LV.project(camera);
        var x=(LV.x+1)/2*innerWidth,y=(1-LV.y)/2*innerHeight,d=Math.hypot(x-E.x,y-E.y);if(d<best){best=d;touch=c;}
        if(pose==="open"&&Math.hypot(x-pc.x,y-pc.y)<H*.45)push.push(c);});
    });
    return {touch:touch,push:push};
  }

/* 13-hamza-voice.js */
  /* ================= HAMZA: voice call with Hamza HQ from the stage ================= */
  var HZ={conv:null,state:"off",lvl:0,run:0};
  var ORB={a:null,b:null,ov:null,ovT:0,think:false,col:"",sub:""};
  var ORB_READ={status:1,list_waiting:1,agents:1,roll_call:1,round_up:1};
  function orbInit(){if(ORB.b||!window.CerebroOrb)return;try{ORB.a=CerebroOrb.mount($("hzo"),{size:20,state:"working"});ORB.b=CerebroOrb.mount($("hzob"),{size:64,state:"working"});document.body.classList.add("orbok");}catch(e){ORB.a=ORB.b=null;}}
  function orbBump(kind,ms,sub){ORB.ov=kind;ORB.sub=sub||"";clearTimeout(ORB.ovT);ORB.ovT=setTimeout(function(){ORB.ov=null;ORB.sub="";hzOrb();},ms||3000);hzOrb();}
  function hzOrb(){if(!ORB.b)orbInit();if(!ORB.b)return;var st=HZ.state,s="working",lab="",sub="";
    if(st==="off"){ORB.a.pause(true);ORB.b.pause(true);$("hzol").textContent="";$("hzos").textContent="";return;}
    if(st==="connecting"){s="working";lab=L("Connecting","بيتصل");}
    else if(st==="speaking"){s="composing";lab=L("Speaking","بيتكلم");}
    else if(ORB.ov==="read"){s="searching";lab=L("Reading","بيقرا");sub=ORB.sub;}
    else if(ORB.ov==="do"){s="working";lab=L("Working on it","بيشتغل على الطلب");sub=ORB.sub;}
    else if(ORB.ov==="move"){s="shaping";lab=L("Moving the stage","بيحرّك الشاشة");sub=ORB.sub;}
    else if(ORB.think){s="solving";lab=L("Thinking","بيفكر");}
    else{s="listening";lab=L("Listening","بيسمع");if(hzMuted)sub=L("Your mic is muted","المايك مقفول");}
    var c=st==="speaking"?"#ffb454":"#b4ddff";if(c!==ORB.col){ORB.col=c;ORB.a.color(c);ORB.b.color(c);}
    ORB.a.pause(false);ORB.b.pause(false);ORB.a.set(s);ORB.b.set(s);$("hzol").textContent=lab;$("hzos").textContent=sub;}
  function hzLab(st){return st==="connecting"?L("Hamza · connecting","همزة · بيتصل"):st==="speaking"?L("Hamza · speaking","همزة · بيتكلم"):st==="listening"?L("Hamza · listening","همزة · بيسمع"):L("Call Hamza","كلّم همزة");}
  function hzSet(st,label){if(label!==undefined)label=hzLab(st);HZ.state=st;if(st==="off")ORB.think=false;document.body.classList.toggle("hzon",st!=="off");try{hzOrb();}catch(e){}if(st==="off"&&hzMuted)hzMute(false);setTimeout(function(){try{hzLabel();}catch(e){}},0);var b=$("hz");b.className=st==="off"?"":(st==="connecting"?"on wait":(st==="speaking"?"on speaking":"on"));
    b.setAttribute("aria-pressed",st==="off"?"false":"true");b.querySelector("span").textContent=st==="off"?L("Call","كلّم"):st==="connecting"?L("Calling","بيتصل"):L("End","اقفل");
    var ob=$("hzopen");if(ob){ob.classList.toggle("call",st!=="off");ob.classList.toggle("talk",st==="speaking");ob.setAttribute("aria-label",st==="off"?L("Call Hamza","كلّم همزة"):L("End the call with Hamza","اقفل المكالمة مع همزة"));ob.setAttribute("aria-pressed",st==="off"?"false":"true");ob.title=hzLab(st);}
    var sh=b.querySelector(".sh");if(sh)sh.textContent=st==="off"?L("Call","كلّم"):st==="connecting"?L("Calling","بيتصل"):L("End","اقفل");b.setAttribute("aria-label",st==="off"?L("Call Hamza","كلّم همزة"):L("End the call with Hamza","اقفل المكالمة مع همزة"));}
  function hzStart(){
    if(HZ.conv||HZ.state==="connecting")return;
    try{hzChatEnd();}catch(e){}   // v1.25 a call takes over from a text chat
    if(!window.ElevenLabsClient){toast("Hamza's voice library did not load. Reload the page.");return;}
    var run=++HZ.run;
    var mic=navigator.mediaDevices&&navigator.mediaDevices.getUserMedia?navigator.mediaDevices.getUserMedia({audio:true}):Promise.reject(new Error("This browser has no microphone access here."));
    hzSet("connecting","Hamza · connecting");stageDismissSurfaces();hzShow(false);
    mic.then(function(st){st.getTracks().forEach(function(t){t.stop();});
      if(run!==HZ.run)return null;
      return fetch(withT("/api/voice"),{cache:"no-store",headers:TOKEN?{Authorization:"Bearer "+TOKEN}:{}});})
    .then(function(r){if(!r||run!==HZ.run)return null;return r.json().then(function(j){if(!r.ok)throw new Error(j.error||("Hamza said "+r.status));return j;});})
    .then(function(j){if(!j||run!==HZ.run)return null;return ElevenLabsClient.Conversation.startSession({signedUrl:j.signedUrl,connectionType:"websocket",
        clientTools:{stage_show:function(p){try{return stageCommand(p);}catch(e){return "Could not do that on the stage: "+e.message;}}},   // v2.0 one final, renderer-confirmed status (51-stage-results.js)
        onConnect:function(p){if(run!==HZ.run)return;try{if(p&&p.conversationId)send({type:"hamza_conv",id:p.conversationId});}catch(_){}setTimeout(prdTellHamza,700);hzSet("listening","Hamza · listening");hzAddLine("call",L("CALL STARTED ","بدأت المكالمة ")+new Date().toTimeString().slice(0,5),true);hzRelay("call","Call started");try{hzMuteApply();}catch(e){}},
        onDisconnect:function(){if(run!==HZ.run)return;HZ.run++;HZ.conv=null;hzAddLine("call",L("CALL ENDED ","خلصت المكالمة ")+new Date().toTimeString().slice(0,5),true);hzRelay("call","Call ended");hzSet("off");},
        onMessage:function(m){if(run!==HZ.run)return;var who=(m.role||m.source)==="user"?"you":"hamza";ORB.think=(who==="you");try{hzOrb();}catch(e){}if(who==="you")try{var wsc=window.HamzaScene&&HamzaScene.parse(m.message);if(wsc)HamzaScene.set(wsc);}catch(_){}hzAddLine(who,m.message,true);hzRelay(who,m.message,true);},
        onError:function(m){if(run===HZ.run)toast("Hamza: "+(m&&m.message||m||"connection problem"));},
        onAudioAlignmentPlayback:function(ev){if(run!==HZ.run)return;try{wscapAlign(ev);}catch(_){}},   // 26 Nov: the exact time each word of Hamza's voice plays, for the captions (58-ws-captions.js)
        onModeChange:function(m){if(run!==HZ.run||HZ.state==="off")return;if(m.mode==="speaking")ORB.think=false;hzSet(m.mode==="speaking"?"speaking":"listening",m.mode==="speaking"?"Hamza · speaking":"Hamza · listening");}});})
    .then(function(c){if(!c)return;if(run!==HZ.run){c.endSession();return;}HZ.conv=c;try{hzMuteApply();}catch(e){}try{var cid=c.getId&&c.getId();if(cid)send({type:"hamza_conv",id:cid});}catch(_){}if(HZ.state==="connecting")hzSet("listening","Hamza · listening");})
    .catch(function(e){if(run!==HZ.run)return;HZ.conv=null;hzSet("off");var m=String(e&&e.message||e);
      if(/Permission|NotAllowed|denied/i.test(m))m="Allow the microphone for this page, then press Hamza again.";toast("Hamza: "+m);});
  }
  function hzStop(){var c=HZ.conv;HZ.run++;HZ.conv=null;if(HZ.state!=="off"){hzAddLine("call",L("CALL ENDED ","خلصت المكالمة ")+new Date().toTimeString().slice(0,5),true);hzRelay("call","Call ended");}hzSet("off");if(c)try{c.endSession();}catch(e){toast("Hamza: "+(e.message||e));}}
  function hzToggle(){if(HZ.conv||HZ.state==="connecting")hzStop();else hzStart();}
  function hzFrame(dt){if(!HZ.conv)return HZ.lvl=Math.max(0,HZ.lvl-dt*2);var v=0;
    try{v=HZ.state==="speaking"?HZ.conv.getOutputVolume():HZ.conv.getInputVolume()*.6;}catch(e){}
    HZ.lvl+=(Math.min(1,v*2.2)-HZ.lvl)*Math.min(1,dt*10);return HZ.lvl;}
  addEventListener("beforeunload",function(){if(HZ.conv)try{HZ.conv.endSession();}catch(e){}});

/* 14-hamza-widget.js */
  /* ================= v1.9 HAMZA WIDGET, LIVE TASKS, HAMZA'S HAND ================= */
  function lsGet(k){try{return JSON.parse(localStorage.getItem(k)||"null");}catch(e){return null;}}
  function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
  function dragBy(handle,el,key){var p=lsGet(key),d=null;
    function put(x,y){x=Math.max(4,Math.min(innerWidth-120,x));y=Math.max(4,Math.min(innerHeight-44,y));el.style.left=x+"px";el.style.top=y+"px";el.classList.add("moved");}
    if(p&&innerWidth>640)put(p.x,p.y);
    handle.addEventListener("pointerdown",function(e){if(e.button!==0||e.target.tagName==="BUTTON"||innerWidth<=640)return;var r=el.getBoundingClientRect();d={dx:e.clientX-r.left,dy:e.clientY-r.top};handle.setPointerCapture(e.pointerId);});
    handle.addEventListener("pointermove",function(e){if(d)put(e.clientX-d.dx,e.clientY-d.dy);});
    handle.addEventListener("pointerup",function(){if(d&&el.classList.contains("moved"))lsSet(key,{x:parseFloat(el.style.left),y:parseFloat(el.style.top)});d=null;});
    handle.addEventListener("dblclick",function(){el.classList.remove("moved");el.style.left=el.style.top="";lsSet(key,null);});}
  dragBy($("hzwh"),$("hzw"),"cerebro.hzw");dragBy($("livewh"),$("live"),"cerebro.live");

  // --- transcript ---
  var hzTent=null,hzMirror=false;
  function hzScroll(){var t=$("hztx");if(t.scrollHeight-t.scrollTop-t.clientHeight<120)t.scrollTop=t.scrollHeight;}
  function wsClock(){var d=new Date();return ("0"+d.getHours()).slice(-2)+":"+("0"+d.getMinutes()).slice(-2);}   // 19 Nov 2026 WS: chat row timestamp
  // v1.5 Tarek, 21 Nov 2026: "I always refresh and come back where I stopped." Every finished line gets an id and a time, is kept in
  // this browser for 24 hours (and on the Mac, brain.mjs hamza-history.json), and is drawn again after a refresh. The id also ends
  // double lines for good: a line whose id is already on screen is never drawn twice, whichever way it comes back (our own echo from
  // the brain, the Mac's history, another screen). Lines older than 24 hours are cleared by themselves.
  var HZKEY="cerebro.hzhist.v1",HZDAY=864e5,HZSEEN={},HZRID={};
  function hzNewId(){return "L"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);}
  function hzStoreAll(){try{var l=JSON.parse(localStorage.getItem(HZKEY)||"[]");return Array.isArray(l)?l:[];}catch(e){return [];}}
  function hzStorePut(l){try{var cut=Date.now()-HZDAY;l=l.filter(function(x){return x&&x.id&&Date.parse(x.at)>cut;}).slice(-300);localStorage.setItem(HZKEY,JSON.stringify(l));}catch(e){}}
  function hzKeep(m){var l=hzStoreAll();if(l.some(function(x){return x.id===m.id;}))return;l.push(m);hzStorePut(l);}
  function hzClock(at){var d=at?new Date(at):new Date();if(isNaN(d.getTime()))d=new Date();return ("0"+d.getHours()).slice(-2)+":"+("0"+d.getMinutes()).slice(-2);}
  // v1.5 Tarek, 21 Nov 2026: the name is always written همزة. The other spelling (with the letter haa, U+062D) is written here only as
  // escape codes, so this file never contains it, and it is replaced in every line before the line is drawn or kept.
  function hzName(x){return String(x==null?"":x).replace(/\u062D\u0645\u0632\u0629/g,"همزة").replace(/\u062D\u0645\u0632\u0647/g,"همزه");}
  function hzAddLine(who,text,final,o){var t=$("hztx");o=o||{};text=hzName(text);
    if(HZ.state!=="off"&&!o.hist&&!o.restore){
      if(!final)return null;
      var callId=o.id||hzNewId(),callAt=o.at||new Date().toISOString();
      HZSEEN[callId]=1;HZRID[who+"|"+text]={id:callId,at:callAt,t:Date.now()};
      if(who==="call")HZRID.call=HZRID[who+"|"+text];
      return callId;
    }
    if(who==="hamza"&&!final){if(!hzTent){hzTent=document.createElement("div");hzTent.className="ln hamza tent";hzTent.innerHTML="<b>"+L("HAMZA","همزة")+"</b><span></span>";t.append(hzTent);}hzTent.querySelector("span").textContent=text;hzScroll();return null;}
    var id=o.id||hzNewId(),at=o.at||new Date().toISOString();
    if(HZSEEN[id])return id;HZSEEN[id]=1;
    if(who==="hamza"&&hzTent&&!o.hist){hzTent.remove();hzTent=null;}
    if(!o.restore)hzKeep({id:id,who:who,text:String(text),at:at});
    HZRID[who+"|"+text]={id:id,at:at,t:Date.now()};if(who==="call")HZRID.call={id:id,at:at,t:Date.now()};
    var d=document.createElement("div");d.setAttribute("data-id",id);d.setAttribute("data-at",at);
    if(who==="call"){d.className="callmark";d.textContent=text;}
    else{d.className="ln "+(who==="you"?"you":"hamza");d.innerHTML="<b>"+(who==="you"?L("YOU","إنت"):L("HAMZA","همزة"))+"</b><time>"+hzClock(at)+"</time><span></span>";d.querySelector("span").textContent=text;}
    if(o.hist){var ms=Date.parse(at),before=null;for(var i=0;i<t.children.length;i++){var c=t.children[i],ca=c.getAttribute("data-at");if(ca&&Date.parse(ca)>ms){before=c;break;}}
      if(!before&&hzTent&&hzTent.parentNode===t)before=hzTent;if(before)t.insertBefore(d,before);else t.append(d);}
    else t.append(d);
    while(t.children.length>300)t.firstChild.remove();if(!o.hist)t.scrollTop=t.scrollHeight;return id;}
  // lines from the Mac's 24-hour history (sent when this screen connects): only the ones not already on screen are added, in time order
  function hzHistoryMerge(lines){var cut=Date.now()-HZDAY,n=0;(lines||[]).slice().sort(function(a,b){return Date.parse(a.at)-Date.parse(b.at);}).forEach(function(l){
      if(!l||l.voice||!l.id||HZSEEN[l.id]||!(Date.parse(l.at)>cut))return;hzAddLine(l.who,l.who==="call"?String(l.text).toUpperCase():l.text,true,{id:l.id,at:l.at,hist:true});n++;});
    if(n){var t=$("hztx");t.scrollTop=t.scrollHeight;}return n;}
  function hzAct(text){var d=document.createElement("div");d.className="act";d.textContent=text;$("hztx").append(d);hzScroll();}
  // v1.4 kept as a fallback for an older brain that does not echo ids: our own echo is recognised by its text for a few seconds
  var HZECHO={},HZPENDING=[];
  function hzRelayFlush(){while(HZPENDING.length&&ws&&ws.readyState===1){try{ws.send(JSON.stringify(HZPENDING[0]));HZPENDING.shift();}catch(e){toast(L("Conversation history is waiting for the connection.","سجل المحادثة مستني الاتصال."));return;}}}
  function hzIsEcho(who,text){try{var k=who+"|"+text,t=HZECHO[k];if(t&&Date.now()-t<8000){delete HZECHO[k];return true;}}catch(e){}return false;}
  // the line we just drew keeps its id when it goes to the brain, so the echo (and the Mac's history) carry the same id
  function hzRelay(who,text,final){text=hzName(text);var r=HZRID[who+"|"+text]||(who==="call"?HZRID.call:null),id,at;
    if(r&&Date.now()-r.t<8000){id=r.id;at=r.at;}else{id=hzNewId();at=new Date().toISOString();}
    HZSEEN[id]=1;try{HZECHO[who+"|"+text]=Date.now();}catch(e){}
    HZPENDING.push({type:"hamza_line",who:who,text:text,final:final!==false,id:id,at:at,voice:HZ.state!=="off"});
    if((!ws||ws.readyState!==1)&&HZPENDING.length===1)toast(L("Conversation history will sync when the connection returns.","سجل المحادثة هيتزامن لما الاتصال يرجع."));
    hzRelayFlush();}
  // the last 24 hours, drawn at once from this browser before the brain even answers
  (function(){try{var cut=Date.now()-HZDAY,l=hzStoreAll().filter(function(x){return x&&x.id&&Date.parse(x.at)>cut;}).sort(function(a,b){return Date.parse(a.at)-Date.parse(b.at);});
    l.forEach(function(x){hzAddLine(x.who,x.text,true,{id:x.id,at:x.at,restore:true,hist:true});});hzStorePut(l);var t=$("hztx");t.scrollTop=t.scrollHeight;}catch(e){}})();
  // v1.25 Hamza's widget: opened from the Hamza button in the dock. On a phone or iPad portrait it is a sheet, one sheet at a time.
  function hzIsSheet(){return innerWidth<=640||(innerWidth<=1100&&innerHeight>innerWidth);}
  function hzShow(on){if(on&&HZ.state!=="off")return;var w=$("hzw");w.classList.toggle("show",!!on);document.body.classList.toggle("hzopen",!!on);
    if(on&&innerWidth<=768){
      try{var eh=$("envph");if(eh)eh.classList.remove("show");}catch(e){}
      try{var ehud=$("envhud");if(ehud)ehud.classList.remove("show");}catch(e){}
      try{MPDEF.forEach(function(d){if(MP[d.id]&&MP[d.id].open)mpOpen(d.id,false);});}catch(e){}
      try{Object.keys(HQ.st).forEach(function(k){if(k!=="projects"&&HQ.st[k].open)hqClose(k);});}catch(e){}
    }
    var b=$("hzopen");if(b){b.classList.toggle("on",!!on);b.setAttribute("aria-expanded",!!on);}
    if(on&&hzIsSheet()){try{Object.keys(HQ.st).forEach(function(k){if(HQ.st[k].open)hqClose(k);});}catch(e){}
      try{Object.keys(MW).forEach(function(k){MW[k].sheetOpen=false;});mwLayout();}catch(e){}
      try{var l=$("hqlaunch");if(l)l.classList.remove("open");}catch(e){}
      try{$("more").classList.remove("open");$("top").classList.remove("menu","expanded");document.body.classList.remove("showlog");}catch(e){}}}
  function stageDismissSurfaces(){
    closeCard();if(mode==="tour")stopTour();
    refsOpen(false);envPhaseClose();
    if(typeof HQ!=="undefined"&&HQ.st)Object.keys(HQ.st).forEach(function(k){if(HQ.st[k].open)hqClose(k);});
    if(typeof WSH!=="undefined"&&WSH.on){wsChatClose();wsK(false);WSH.bmin=true;wsBRender(true);}
    if(window.WsMobile&&window.WsMobile.isOpen())window.WsMobile.close();
    if(typeof WSEC!=="undefined"&&WSEC)WSEC.sel=null;
  }
  $("hzx").onclick=function(){hzShow(false);};

  // --- mute ---
  var hzMuted=false;
  function hzMuteApply(){   // v1.50 push the mute state to the live call; safe to call any time, repeatedly
    var c=HZ.conv;if(!c)return;
    try{c.setMicMuted(hzMuted);}catch(e){try{toast(L("Could not change the mic. Try again.","مقدرتش أغيّر المايك. جرّب تاني."));}catch(_){}}}
  function hzMute(v){var _o=hzMuted;hzMuted=v===undefined?!hzMuted:!!v;if(_o!==hzMuted)try{bnSmFire(hzMuted?"mute":"unmute");}catch(_){}try{hzOrb();}catch(e){}hzMuteApply();
    hzLabel();}
  // v1.5 Tarek, 21 Nov 2026: no Mute pill in the header any more. During a call the composer's mic (next to the paperclip) IS the
  // mute switch: a cyan ring while the mic is live, dimmed with a slash while muted. Outside a call it is dictation, as before.
  // The switch only mutes this browser's mic track (setMicMuted): the call itself keeps running.
  function hzMicSync(){var b=$("hzmic");if(!b)return;var inCall=!!(HZ&&HZ.state&&HZ.state!=="off");
    b.classList.toggle("calllive",inCall&&!hzMuted);b.classList.toggle("callmute",inCall&&hzMuted);
    if(inCall){b.setAttribute("aria-pressed",hzMuted?"true":"false");var tt=hzMuted?L("Unmute mic","شغّل المايك"):L("Mute mic","اكتم المايك");b.title=tt+" (M)";b.setAttribute("aria-label",tt);b.setAttribute("data-call","1");}
    else if(b.getAttribute("data-call")){b.removeAttribute("data-call");b.setAttribute("aria-pressed","false");b.setAttribute("aria-label",L("Dictate with the microphone","اتكلم بالميكروفون"));b.title=L("Tap, speak, tap again","دوس واتكلم ودوس تاني");}}
  function hzLabel(){try{hzMicSync();}catch(e){}$("hzst").textContent=HZ.state==="off"?(hzMirror?L("call on another screen","المكالمة على شاشة تانية"):(typeof HZT!=="undefined"&&HZT.state==="on")?L("chat","شات"):(typeof HZT!=="undefined"&&HZT.state==="connecting")?L("connecting","بيتصل"):L("type or call","اكتب أو كلّم")):HZ.state==="connecting"?L("connecting","بيتصل"):(HZ.state==="speaking"?L("speaking","بيتكلم"):L("listening","بيسمع"))+(hzMuted?L(" · your mic is muted"," · المايك مقفول"):"");}

  // --- Hamza's hand: flies to what he is working on ---
  var hzHandT=0;
  function screenOf(code){if(!GL_OK||!camera)return null;var v=new THREE.Vector3();
    if(code&&nodes[code]&&nodes[code].group)nodes[code].group.getWorldPosition(v);else if(coreGroup)coreGroup.getWorldPosition(v);else return null;
    v.project(camera);if(v.z>1)return null;var r=$("gl").getBoundingClientRect();return {x:r.left+(v.x+1)/2*r.width,y:r.top+(1-v.y)/2*r.height};}
  function hzHand(code,label){if(true){var p0=screenOf(code)||{x:innerWidth/2,y:innerHeight/2};hzHandAt(p0.x,p0.y,label,"point",function(){return screenOf(code);});if(code&&nodes[code]){ripple(code);packet(code,false);}return;}   // v1.26 Tarek's glove
    var h=$("hzhand"),p=screenOf(code)||{x:innerWidth/2,y:innerHeight/2};
    if(!h.classList.contains("show")){var b=($("hzw").classList.contains("show")?$("hz"):$("hzopen")).getBoundingClientRect();h.style.transition="none";h.style.transform="translate("+(b.left)+"px,"+(b.top-40)+"px) rotate(-8deg)";h.offsetWidth;h.style.transition="";}
    // fingertip of the pointing render sits about 40% across, 4% down
    var w=h.offsetWidth||96;h.style.transform="translate("+(p.x-w*.4)+"px,"+(p.y-w*.06)+"px) rotate(-8deg)";
    $("hzbub").textContent=label||"";$("hzbub").style.display=label?"block":"none";h.classList.add("show");
    if(code&&nodes[code]){ripple(code);packet(code,false);}
    clearTimeout(hzHandT);hzHandT=setTimeout(function(){h.classList.remove("show");},5200);}
  var ACT={status:"checking the status",list_waiting:"checking what waits for you",agents:"reading the team",give_task:"giving a task",ask_agent:"asking",roll_call:"calling the roll",
    prepare_approval:"preparing your approval",confirm_approval:"approving",send_back:"sending it back",propose_change:"proposing a change",prepare_change:"preparing the change",confirm_change:"making it live",round_up:"rounding up"};
  function onHamzaAct(e){var who=e.code&&nodes[e.code]?nodes[e.code].agent.name:"";var lab=(LANG==="ar"?(ACT_AR[e.tool]||e.tool):(ACT[e.tool]||e.tool))+(who?" · "+who:"");
    if(HZ.state==="off")hzAct(L("Hamza: ","همزة: ")+lab+(e.text?" — "+e.text:""));hzHand(e.code,lab);try{orbBump(ORB_READ[e.tool]?"read":"do",3200,lab);}catch(_){} }

  // --- Hamza can drive the stage (ElevenLabs client tool "stage_show") ---
  /* 27 Nov 2026 BN: @mention fix. The old matcher knew only code and roster name, so @Bilal @Fakir @Katib (aka names), Arabic spellings, case/diacritics, trailing punctuation or possessives and "@Hamza" all failed. bnMentionKey folds them all to one code; "HZ" means Hamza himself. */
  var BN_AR={GD:"جراندي,جرانديه,جراندى",BL:"بلبل,بلال",EG:"جنراتور,جنيريتور,الجنراتور",MN:"منسي,منسى",DR:"درايفر,سواق",FK:"فكره,فكرة,فكير",KT:"مكتوب,كاتب",BN:"بنا,بانا,بنيا,بنّا",ZB:"زبده,زبدة",KR:"كارسا",MU:"موسى,موسي",RS:"رسمه,رسما,رسمة",SM:"سمنه,سمنا,سمنة",DW:"دوار,داوار",HR:"حركه,حركة",WS:"وصله,وصلة,وصلا",AM:"سردي,ساردي",HS:"حساب",BI:"بيليون,بيلين",MZ:"ميزان,سولفر",HZ:"همزه,همزة,همزا"};
  function bnNorm(q){return String(q==null?"":q).toLowerCase().replace(/[\u064B-\u0652\u0640]/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/['’]s$/,"").replace(/[^a-z0-9\u0600-\u06FF]+/g,"");}
  function bnMentionKey(q){var n=bnNorm(q);if(!n)return null;if(n==="hamza"||n==="hz")return "HZ";
    var a=agents.filter(function(x){return bnNorm(x.code)===n||bnNorm(x.name)===n||(x.aka||[]).some(function(k){return bnNorm(k)===n;});})[0];
    if(a)return a.code;
    for(var c in BN_AR){if(BN_AR[c].split(",").some(function(w){return bnNorm(w)===n;})){if(c==="HZ")return "HZ";if(agents.some(function(x){return x.code===c;}))return c;}}
    return null;}
  function findCode(q){q=String(q||"").trim().toLowerCase();if(!q)return null;var a=agents.find(function(x){return x.code.toLowerCase()===q||x.name.toLowerCase()===q||x.name.toLowerCase().indexOf(q)===0;});if(a)return a.code;var k=bnMentionKey(q);return k&&k!=="HZ"?k:null;}
  /* 28 Nov 2026 BN: "close" now unmounts every overlay, not only the agent card, dock and HQ panels. Each step is isolated so one failure cannot leave the rest on screen.
     Camera, palette, 3D canvas and the Hamza voice/chat connection are untouched. Returns the count of surfaces still visible (should be 0). */
  function bnCloseAll(){
    function T(f){try{f();}catch(_){}}
    T(function(){closeCard();});T(function(){if(mode==="tour")stopTour();});T(function(){goFree();});
    T(function(){var d=$("dock");if(d)d.classList.add("off");});
    T(mwFsClose);
    T(function(){var lb=$("lightbox");if(lb)lb.classList.remove("show");var m=$("lbmedia");if(m)m.innerHTML="";});
    T(function(){refsOpen(false);});T(function(){rvClose();});
    T(function(){Object.keys(HQ.st).forEach(function(k){if(HQ.st[k].open)hqClose(k);});});
    T(function(){Object.keys(MW).forEach(function(k){if(MWFS.id===k)mwFsClose();mwShow(k,false);MW[k].sheetOpen=false;});mwLayout();});
    T(function(){hzShow(false);});
    T(function(){envPhaseClose();});T(function(){envHudShow(null);});T(function(){WSEC.sel=null;});
    T(function(){wsTwClose();});T(function(){wobClose();});T(function(){wsucOp("close");});
    T(function(){if(WSH.on){wsChatClose();wsK(false);WSH.bmin=true;wsBRender(true);}});
    T(function(){if(window.WsMobile&&window.WsMobile.isOpen())window.WsMobile.close();});
    T(function(){bnmClose();});
    T(function(){var m=$("more");if(m)m.classList.remove("open");var q=$("hqlaunch");if(q)q.classList.remove("open");var t=$("top");if(t)t.classList.remove("menu","expanded");document.body.classList.remove("showlog","carding","hqsheet","rvon","refson");});
    T(function(){hzHand(null,"");});
    return "Closed. The stage is clear.";}
  function stageShow(p){p=p||{};var act=String(p.action||""),code=findCode(p.agent);try{orbBump("move",2800,act.replace(/_/g," "));}catch(_){}
    if(act==="set_scene"||act==="scene"||act==="switch_scene"||p.scene)return (window.HamzaScene&&HamzaScene.say)?HamzaScene.say(p.scene||p.id||p.name||p.target||p.item):"The scene switcher is not loaded.";   // v1.47
    if(act==="usage_card"||act==="usage")return window.__hamza.usageCard(p);
    if(act==="tweaks"||act==="tweak")return window.__hamza.tweaks(p);
    if(act==="onboarding"||act==="story")return window.__hamza.onboarding(p);   // v1.63 (Wasla): voice reach for the onboarding story (next, back, pause, skip, edit, set a draft; never Lock)
    if(act==="batron_game"||act==="talent_game")return window.__hamza.batronGame(p);   // 29 Nov 2026 (Wasla): voice reach for the El Batron assessment game
    if(act==="hex_avatar"||act==="avatar_tweak")return window.__hamza.hexAvatar(p);   // 29 Nov 2026 (Wasla): voice reach for the hexagon avatar tweaks (draft only, never Lock)
    if(act==="pp_card"||act==="pp_status")return window.__hamza.ppCard(p);   // 29 Nov 2026 (Wasla): voice reach for the PP status card
    if(act==="env_ui"||act==="world_card")return wsecVoice(p);   // v1.51 (Wasla): voice reach for the world cards
    if(act==="focus_agent"){if(!code)return "No agent called "+p.agent;focus(code);hzHand(code,"showing "+nodes[code].agent.name);return "Showing "+nodes[code].agent.name+" on the stage.";}
    if(act==="close"){return bnCloseAll();}
    if(act==="widget"||act==="panel")return hamzaWidget(p.widget||p.panel,p.op,p.item);
    if(act==="open_portfolio"||act==="open_work"||act==="open_projects")return hamzaWidget("projects","show",p.item);
    if(act==="open_insights")return hamzaWidget("insights","show");
    if(act==="open_showreel")return hamzaWidget("showreel","show");
    if(act==="tour_start")return hzTour("start");
    if(act==="tour_stop")return hzTour("stop");
    if(act==="show_live"){$("live").classList.remove("min");$("livemin").textContent="Hide";return "The live tasks panel is open.";}
    if(act==="reset_view"){hzRelease();closeCard();goFree();cam.tRadius=baseRadius();cam.tPhi=1.15;HZSPIN=1;return "View reset.";}
    return hzControl(p);}

  // --- live tasks ---
  var LIVE={},liveTick=0;
  function fmtT(ms){var s=Math.max(0,Math.round(ms/1000));return s<60?s+"s":Math.floor(s/60)+"m "+("0"+s%60).slice(-2)+"s";}
  function liveUpd(code,patch){if(!code)return;var x=LIVE[code]||(LIVE[code]={code:code,since:Date.now(),state:"working",task:"",peek:""});for(var k in patch)x[k]=patch[k];renderLive();}
  function renderLive(){var rows=$("liverows"),list=Object.keys(LIVE).map(function(k){return LIVE[k];});
    list.sort(function(a,b){return (a.state==="working"?0:1)-(b.state==="working"?0:1)||b.since-a.since;});
    var now=Date.now();list=list.filter(function(x){return x.state==="working"||now-(x.end||now)<10*60e3;}).slice(0,12);
    var nw=list.filter(function(x){return x.state==="working";}).length;
    $("livest").textContent=nw?L(nw+" working now",nw+" شغالين دلوقتي"):(list.length?L("all quiet · recent below","هادي · آخر حاجات تحت"):L("nothing running","مفيش حاجة شغالة"));
    if(!list.length){rows.innerHTML='<div class="empty"></div>';rows.firstChild.textContent=L("When an agent starts a task, it shows here with what it is doing.","أول ما agent يبدأ مهمة، هتظهر هنا وهو شغال عليها.");return;}
    rows.innerHTML="";list.forEach(function(x){var n=nodes[x.code],r=document.createElement("div");r.className="row "+x.state;
      r.innerHTML='<i></i><span class="nm"></span><span class="tm"></span><span class="tk"></span><span class="pk"></span>';
      r.querySelector(".nm").textContent=n?n.agent.name:x.code;
      r.querySelector(".tm").textContent=x.state==="working"?fmtT(now-x.since):(x.state==="done"?L("done ","خلص "):L("blocked ","واقف "))+fmtT((x.end||now)-x.since);
      r.querySelector(".tk").textContent=x.task||"";r.querySelector(".pk").textContent=x.peek||"";
      r.onclick=function(){focus(x.code);};rows.append(r);});}
  setInterval(function(){if(Object.keys(LIVE).some(function(k){return LIVE[k].state==="working";}))renderLive();},1000);
  $("livemin").onclick=function(){var m=$("live").classList.toggle("min");this.textContent=m?L("Show","اظهر"):L("Hide","اخفي");lsSet("cerebro.livemin",m);};
  if(lsGet("cerebro.livemin")||innerWidth<=640){$("live").classList.add("min");$("livemin").textContent=L("Show","اظهر");}
  renderLive();

/* 15-language.js */
  /* ================= v1.10 LANGUAGE: English / Egyptian Arabic ================= */
  var I18N=[
    ["work",null,"Panels","اللوحات"],["roll",null,"Roll call","نداء الفريق"],
    ["full",null,"Full screen","ملء الشاشة"],
    ["task","placeholder","Task for one agent","مهمة لـ agent واحد"],
    ["ctask","placeholder","Chain of two","سلسلة من اتنين"],["note","placeholder","Note (required to send back)","ملاحظة (لازم عشان ترجّعها)"],
    ["approve",null,"Approve","وافق"],["sendback",null,"Send back","رجّعها"],["mailto","placeholder","Leave empty to not email","سيبه فاضي لو مش عايز تبعت إيميل"],
    ["prdb",null,"Attach PRD","ارفع PRD"],["prdx",null,"Remove","شيله"],["prdtalk",null,"Talk to Hamza","كلّم همزة"],["hzx",null,"Hide","اخفي"],["glx",null,"Hide","اخفي"],["gbtn",null,"Connect","ادخل"]
  ];
  var ACT_AR={status:"بيشوف الحالة",list_waiting:"بيشوف اللي مستنيك",agents:"بيقرا الفريق",give_task:"بيدّي مهمة",ask_agent:"بيسأل",roll_call:"بينادي الفريق",
    prepare_approval:"بيجهّز موافقتك",confirm_approval:"بيوافق",send_back:"بيرجّعها",propose_change:"بيقترح تغيير",prepare_change:"بيجهّز التغيير",confirm_change:"بيخلّيه live",round_up:"بيقفل المكالمة"};
  function applyLang(){
    var ar=LANG==="ar";document.documentElement.lang=ar?"ar":"en";document.documentElement.dir=ar?"rtl":"ltr";
    document.querySelectorAll("#langb button").forEach(function(b){b.classList.toggle("on",b.dataset.l===LANG);});
    I18N.forEach(function(r){var el=$(r[0]);if(!el)return;var v=ar?r[3]:r[2];if(r[1])el.setAttribute(r[1],v);else el.textContent=v;});
    var hzo=$("hzopen");if(hzo)hzo.querySelector("span").textContent=L("Hamza","همزة");
    if($("tog"))$("tog").textContent=PHONE?($("top").classList.contains("expanded")?L("Close","اقفل"):L("Menu","القايمة")):L("Menu","القايمة");
    $("snd").textContent=L("Sound: ","الصوت: ")+(soundOn?L("on","شغال"):L("off","مقفول"));
    $("handsb").textContent=L("Camera mode: ","الكاميرا: ")+(HANDS?L("on","شغالة"):L("off","مقفولة"));
    var tabs={projects:["Projects","المشاريع"],portfolio:["Portfolio","البورتفوليو"],insights:["Insights","المؤشرات"]};
    document.querySelectorAll("#dock .tabs button").forEach(function(b){var t=tabs[b.dataset.t];if(t)b.textContent=ar?t[1]:t[0];});
    var mr=document.querySelector("#mailrow label");if(mr)mr.textContent=L("EMAIL TO","إيميل لـ");
    $("hzwh").firstChild.nodeValue=L("HAMZA ","همزة ");$("livewh").firstChild.nodeValue=L("LIVE ","مباشر ");
    $("livemin").textContent=$("live").classList.contains("min")?L("Show","اظهر"):L("Hide","اخفي");
    var gl=$("glegend");if(gl){var rows=gl.querySelectorAll("div"),G2=[["Point","move the cursor","شاوِر","حرّك المؤشر"],["Quick pinch","tap / select","قرصة سريعة","دوس / اختار"],["Pinch and move","rotate the sphere, or drag a panel","اقرص وحرّك","لِف الكورة أو اسحب لوحة"],["Two-hand pinch","zoom in and out","قرصة بالإيدين","قرّب وبعّد"],
      ["Open hand, swipe","next or previous agent","إيد مفتوحة واسحب","الـ agent اللي بعده أو قبله"],["Hold a fist","close the card","اقفل إيدك","اقفل الكارت"],["Hold thumbs up","approve","صباع لفوق","موافقة"],["Hold thumbs down","send back","صباع لتحت","رجّعها"]];   // v1.25 all eight rows, in the order of the legend
      gl.querySelector("b").textContent=L("CAMERA MODE · GESTURES","الكاميرا · الحركات");rows.forEach(function(r,i){if(!G2[i])return;r.querySelector("i").textContent=ar?G2[i][2]:G2[i][0];r.querySelector("span").textContent=ar?G2[i][3]:G2[i][1];});}
    try{hzSet(HZ.state,HZ.state==="off"?"":null);hzMute(hzMuted);}catch(e){}
    try{renderLive();}catch(e){}
  }
  document.querySelectorAll("#langb button").forEach(function(b){b.onclick=function(e){e.stopPropagation();LANG=b.dataset.l;try{localStorage.setItem("cerebro.lang",LANG);}catch(x){}applyLang();};});

/* 16-world.js */
  /* ================= WORLD: environments, sub-agents and skin made through Hamza ================= */
  var PAL={atrium:["#5ee1ff","#ffb454"],ember:["#ff8a3d","#ff5a64"],ice:["#dff6ff","#5ee1ff"],gold:["#ffd27a","#b8862e"],mono:["#eaf0ff","#8d9ab5"],jade:["#59f0a0","#2fa37a"],ocean:["#4f9dff","#223C73"],eea:["#b79aff","#ffc4ab"]};
  var WORLD_EXT=12.2,envGroup=null,envSpin=[],bnRoutes=[];
  // Even radial slots (21 Nov 2026): n worlds sit on ONE ring around the Core, 360/n degrees apart, first slot behind the Core (never between the camera and it).
  // Before this the slots were two stacked columns, so a third world landed on the same side and line as the first.
  function envPos(i,n,rad){n=Math.max(1,n||1);var a=-Math.PI/2+i/n*Math.PI*2;return new THREE.Vector3(Math.cos(a)*rad,0,Math.sin(a)*rad);}
  function applyWorld(w){
    if(!w)return;var pal=PAL[w.skin]||PAL.atrium;
    document.documentElement.style.setProperty("--cyan",pal[0]);
    if(GL_OK&&coreGroup&&coreGroup.userData.mat)coreGroup.userData.mat.uniforms.uColor.value.set(wsSigOf("sphere").core);   // v1.52 WS: the Core takes the SPHERE amber
    if(!GL_OK)return;
    (bnRoutes.wsFlows||[]).forEach(function(m){bnFibreDrop(m);});bnRoutes.forEach(function(r){if(r.userData.bnGlow){bnFibreDrop(r.userData.bnGlow);r.userData.bnGlow=null;}bnFibreDrop(r);});bnRoutes=[];   // v1.49 (Wasla): the glow halo layer is dropped with its route   // v1.37: the old routes' shaders stop ticking when the world is rebuilt
    if(envGroup){scene.remove(envGroup);var og=envGroup;beads=beads.filter(function(b){var p=b.m.parent;while(p&&p!==og)p=p.parent;return !p;});}envGroup=new THREE.Group();scene.add(envGroup);envSpin=[];
    var envList=[];window.__envList=envList;
    try{envLiveIds().forEach(function(k){if(!(w.environments||[]).some(function(e){return (e.id||e.name)===k&&e.scene;}))envDrop(k);});}catch(_){}
    var envN=(w.environments||[]).length,envRad=(w.environments||[]).some(function(e){return e.scene;})?44:27;
    var subs=w.subagents||[];WORLD_EXT=12.2;var prevIds=window.__envIds||null,nowIds=new Set();
    (w.environments||[]).forEach(function(e,i){
      var c=wsSigPal(e)||PAL[e.palette]||PAL.jade,col=new THREE.Color(c[0]),pos=envPos(i,envN,envRad);var g=new THREE.Group();g.position.copy(pos);g.userData.envId=e.id||e.name;g.userData.envName=e.name||e.id;envGroup.add(g);nowIds.add(e.id||e.name);var isNew=prevIds&&!prevIds.has(e.id||e.name),bStart=beads.length,routeMesh=null;
      WORLD_EXT=Math.max(WORLD_EXT,envRad+(GLASS?9:7));
      var hasScene=!!e.scene;
      if(!hasScene)g.add(new THREE.Mesh(new THREE.SphereGeometry(1.3,32,32),new THREE.MeshBasicMaterial({color:col})));
      if(GLASS&&!hasScene){var sh1=new THREE.Mesh(new THREE.SphereGeometry(4.4,64,40),glassShellMaterial(true)),sh2=new THREE.Mesh(new THREE.SphereGeometry(4.4,64,40),glassShellMaterial(false));
        sh1.material.uniforms.uRim.value.set(c[0]);g.add(sh1);g.add(sh2);}
      if(!(hasScene&&e.noGlow)){var bnGs=glowSprite(col.getHex(),hasScene?3:5.5,hasScene?.25:.5);try{bnGs.userData.envGlow=bnGs.material.opacity;}catch(_){}g.add(bnGs);}
      var sh;
      if(hasScene){sh=new THREE.Group();try{envScene(e,sh,c);}catch(err){console.warn(err);}}
      else if(e.shape==="rings"){sh=new THREE.Group();[2.6,3.4].forEach(function(r,j){var t=new THREE.Mesh(new THREE.TorusGeometry(r,.03,8,96),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.6}));t.rotation.x=Math.PI/2+(j?.5:-.3);sh.add(t);});}
      else if(e.shape==="crystal"){sh=new THREE.Mesh(new THREE.OctahedronGeometry(3.2,0),new THREE.MeshBasicMaterial({color:col,wireframe:true,transparent:true,opacity:.45}));}
      else if(e.shape==="particles"){var pg=new THREE.BufferGeometry(),pa=new Float32Array(500*3);for(var q=0;q<500;q++){var r=2.4+Math.random()*1.4,t=Math.random()*6.283,ph=Math.acos(2*Math.random()-1);pa[q*3]=r*Math.sin(ph)*Math.cos(t);pa[q*3+1]=r*Math.cos(ph);pa[q*3+2]=r*Math.sin(ph)*Math.sin(t);}
        pg.setAttribute("position",new THREE.BufferAttribute(pa,3));sh=new THREE.Points(pg,new THREE.PointsMaterial({color:col,size:.09,transparent:true,opacity:.8}));}
      else{sh=new THREE.Mesh(new THREE.IcosahedronGeometry(3.2,1),new THREE.MeshBasicMaterial({color:col,wireframe:true,transparent:true,opacity:.35}));}
      g.add(sh);if(!hasScene)envSpin.push(sh);
      envList.push({id:e.id||e.name,name:e.name,purpose:e.purpose||"",g:g,scene:hasScene,workflow:e.workflow||[],linked:e.linked||[],home:pos.clone()});
      if(window.Elastic)Elastic.addEnvironment("env:"+(e.id||e.name),{home:pos,tetherTo:[{id:"KR",k:40}]});   // Elastic Tether Field: every world is a registered body tethered to the Core
      var lab=labelSprite(e.name,"ENV");lab.position.set(0,hasScene?(e.labelY||4.4):4.6,0);lab.scale.multiplyScalar(1.15);lab.userData.envLabel=lab.scale.clone();g.add(lab);
      // the wire back to the main sphere, alive
      // v1.37 SR-01, 18 Nov 2026, Banna: the route to a world is a thin luminous Bezier fibre (was the v1.33 hanging rope, radius .17, 13% sag).
      // Two pulses travel out from the core in the shader; the bead meshes are gone. It is an indexed tube, so the draw-in below still runs on it.
      var curve=bnFibreCurve(new THREE.Vector3(0,0,0),pos.clone(),.04,i*1.7+.6,.07);   // v1.39: a long route hangs a little less than an agent tether
      // v1.40, 18 Nov 2026, Banna (Tarek's live prompt): the route takes the hue of the world's own agent from the ACOL table (bnRouteHue below), not one cyan for every world.
      var bnRH=bnRouteHue(e,subs);
      // v1.5 Tarek, 21 Nov 2026: outer routes are atmospheric depth in frosted cobalt (#7DB4FF) / ice-cyan (#8CE6FF), never stark white. The EA Awards route was
      // violet (0xb79aff), which the locked palette bans: it keeps its own colour, now ice-cyan, so it still reads apart from the cobalt routes.
      if(e.id==="eea-awards"||e.id==="eea-awards-sphere")bnRH={hue:0x8ce6ff,code:bnRH.code};
      else bnRH={hue:0x7db4ff,code:bnRH.code};var wsSg=wsSigOf(e.id||e.name);if(wsSg)bnRH={hue:wsSigHex(wsSg.core),code:bnRH.code};   // #6CA8FF is "royal blue" to the palette gate (scripts/ui-guard.mjs); #7DB4FF is the same hue, just lighter   // v1.49 (Banna, 19 Nov 2026, Tarek's live prompt): routes share the Hamza filament except worlds with a declared palette
      routeMesh=bnFibreMesh(curve,.06,bnRH.hue);bnTetherState(routeMesh.material,"idle",bnRH.hue);routeMesh.material.uniforms.uCount.value=2;routeMesh.material.uniforms.uDim.value=.7;
      routeMesh.material.uniforms.uPulseColor.value.setHex(wsSg?wsSigHex(wsSg.rim):0x8ce6ff);if(wsSg)wsSigTether(routeMesh,wsSg);routeMesh.material.uniforms.uGain.value=1.15;routeMesh.material.uniforms.uCap.value=.78;routeMesh.userData.bnSp={p:new THREE.Vector3(),v:new THREE.Vector3(),e:new THREE.Vector3(),ev:new THREE.Vector3()};
      // v1.49 (Wasla, 19 Nov 2026, Tarek's zero-stop order): a wide, faint #B4DDFF additive halo rides on the same curve and the same uniforms as the core filament (synced in bnRouteElastic), so the bloom pass has a soft glow to lift.
      var bnGl=bnFibreMesh(curve,.2,wsSg?wsSigHex(wsSg.core):0x7db4ff);bnGl.material.uniforms.uGain.value=.6;bnGl.material.uniforms.uCap.value=.5;bnGl.userData.noPick=true;bnGl.frustumCulled=false;routeMesh.userData.bnGlow=bnGl;routeMesh.userData.bnSh=sh;envGroup.add(bnGl);
      routeMesh.userData.bnEnv=e.id||e.name;routeMesh.userData.bnG=g;routeMesh.userData.bnEnd=pos.clone();routeMesh.userData.bnHue=bnRH.hue;routeMesh.userData.bnAgent=bnRH.code;routeMesh.userData.bnState="idle";bnRoutes.push(routeMesh);envGroup.add(routeMesh);
      // sub-agents living in this environment
      var mine=subs.filter(function(x){return x.env===e.id;});
      mine.forEach(function(sa,j){var a=j/Math.max(1,mine.length)*6.283,n=new THREE.Group();n.position.set(Math.cos(a)*4.2,Math.sin(a*2)*.8,Math.sin(a)*4.2);
        n.add(new THREE.Mesh(new THREE.OctahedronGeometry(.42,0),new THREE.MeshBasicMaterial({color:col})));var l=labelSprite(sa.name,sa.parent);l.position.set(0,1,0);l.scale.multiplyScalar(.75);n.add(l);g.add(n);n.userData.sub=true;});
      if(isNew)envBuildStart({name:e.name,g:g,route:routeMesh,label:lab,subs:g.children.filter(function(x){return x.userData&&x.userData.sub;}),beads:beads.slice(bStart)});
    });
    wsSigBuildFlows(envList,envGroup,bnRoutes.wsFlows=(bnRoutes.wsFlows||[]));try{wsSigHud(HZORB?String(HZORB.id||HZORB.name):"");}catch(_){}
    if(innerWidth<=768&&!cameraTouched)cam.tRadius=initialRadius();else if(innerWidth>768)cam.tRadius=Math.max(cam.tRadius,baseRadius());window.__envIds=nowIds;
  }
  // v1.40, 18 Nov 2026, Banna: which agent a world's route belongs to. Candidates in order: the world's own agent, owner or lead field, the
  // agents of its workflow steps, the parents of its sub-agents. The first one that is in the ACOL table and is not Karsa wins (every route
  // starts at Karsa's core, so his hue would not tell two worlds apart); Karsa is used only if he is the one agent named. A world that names
  // no agent with a hue on file keeps the stage cyan. No hue is invented here.
  function bnRouteHue(e,subs){var c=[e.agent,e.owner,e.lead],kr=false;(e.workflow||[]).forEach(function(s){if(s&&s.agent)c.push(s.agent);});
    (subs||[]).forEach(function(s){if(s&&s.env===e.id&&s.parent)c.push(s.parent);});
    for(var i=0;i<c.length;i++){if(!c[i])continue;var k=String(c[i]).trim(),code=ACOL[k.toUpperCase()]?k.toUpperCase():null;
      if(!code)try{code=findCode(k);}catch(_){code=null;}
      if(code&&ACOL[code]){if(code==="KR"){kr=true;continue;}return {hue:ACOL[code],code:code};}}
    return kr?{hue:ACOL.KR,code:"KR"}:{hue:0x5ee1ff,code:""};}
  // The route follows the live work of its world: three fast pulses while a workflow step is working, the amber bead while a step is asking
  // Tarek, the slow idle pulse otherwise. Read from the checkpoints the stage already holds (ENVSTEPS in 29-env-scenes.js). Display only.
  // v1.49 ELASTIC ROUTE (Banna, 19 Nov 2026, Tarek's live prompt): the core-to-world filament is a damped spring, not a rigid beam. Its mid-point (uSway, sin profile in the
  // fibre shader, tips locked) is pulled against the camera's world velocity (window.__sw.v, 18-render-loop.js), so orbiting or zooming makes it lag and bow; the spring is
  // under-damped, so it overshoots and recoils. A scene change (hamza-scene) kicks it with an impulse. Reduced motion: no sway. Display only.
  var BNEL={t:0,tg:new THREE.Vector3(),z:new THREE.Vector3()};
  try{window.addEventListener("hamza-scene",function(){bnRoutes.forEach(function(r){var s=r.userData.bnSp;if(s)s.v.add(new THREE.Vector3(1.4,-8,2.6));});});}catch(_){}
  // v1.53 (Wasla, 24 Nov 2026, Tarek): THE TETHER NEVER LAGS THE WORLD. The far tip is hard-locked every frame to where the world's group really is
  // (its home plus its elastic offset plus the cluster's own drift), so at any speed the tether stays joined and moves in sync. Only the mid-section keeps its spring bow.
  var BNLK=new THREE.Vector3();
  function bnRouteLock(r){var u=r.material.uniforms,g=r.userData.bnG,en=r.userData.bnEnd;if(!u||!u.uEndOffset||!g||!en)return;
    BNLK.copy(g.position).sub(en);var sh=r.userData.bnSh,ho=sh&&sh.userData&&sh.userData.hzHubOff;if(ho)BNLK.add(ho);
    u.uEndOffset.value.copy(BNLK);var s=r.userData.bnSp;if(s&&s.e)s.e.copy(BNLK);
    var bg=r.userData.bnGlow;if(bg&&bg.material.uniforms.uEndOffset)bg.material.uniforms.uEndOffset.value.copy(BNLK);}
  function bnRouteLockAll(){for(var i=0;i<bnRoutes.length;i++)bnRouteLock(bnRoutes[i]);}
  function bnRouteElastic(){var now=performance.now(),dt=Math.min(.05,Math.max(.001,(now-(BNEL.t||now))/1000));BNEL.t=now;var SW=window.__sw;
    BNEL.tg.set(0,0,0);if(SW&&SW.v)BNEL.tg.copy(SW.v).multiplyScalar(-.06).clampLength(0,2.4);
    for(var i=0;i<bnRoutes.length;i++){var r=bnRoutes[i],s=r.userData.bnSp,u=r.material.uniforms;if(!s||!u||!u.uSway)continue;
      var bnHo=r.userData.bnSh&&r.userData.bnSh.userData&&r.userData.bnSh.userData.hzHubOff;   // v1.49 (Wasla): how far the UNMADE cluster's centre has moved from its studio spot (unmade.js)
      if(REDUCED){u.uSway.value.set(0,0,0);bnRouteLock(r);}
      else{
        s.v.addScaledVector(BNEL.tg.clone().sub(s.p),dt*58);s.v.multiplyScalar(Math.exp(-dt*3.6));s.v.clampLength(0,22);s.p.addScaledVector(s.v,dt);s.p.clampLength(0,3.4);   // stiffness 58, damping 3.6: under-damped, so it recoils
        u.uSway.value.copy(s.p);
        // the far end is its own damped spring chasing the cluster: when the layout morphs the tip lags, overshoots and recoils (stretch), the middle follows through pow(uv.x,1.35) in the shader
        bnRouteLock(r);}
      var bnG=r.userData.bnGlow;if(bnG){var gu=bnG.material.uniforms;gu.uSway.value.copy(u.uSway.value);gu.uEndOffset.value.copy(u.uEndOffset.value);gu.uState.value=u.uState.value;gu.uSpeed.value=u.uSpeed.value;gu.uCount.value=u.uCount.value;gu.uPulse.value=u.uPulse.value;gu.uDir.value=u.uDir.value;gu.uPhase.value=u.uPhase.value;gu.uDim.value=u.uDim.value*.28;bnG.geometry.setDrawRange(r.geometry.drawRange.start,r.geometry.drawRange.count);}}}
  function bnRouteTick(){try{bnRouteElastic();}catch(_){}for(var i=0;i<bnRoutes.length;i++){var r=bnRoutes[i],s=ENVSTEPS[r.userData.bnEnv]||[],st=s.indexOf("asking")>=0?"hold":s.indexOf("working")>=0?"working":"idle";
      if(st===r.userData.bnState)continue;r.userData.bnState=st;bnTetherState(r.material,st,r.userData.bnHue);
      if(st==="idle"){r.material.uniforms.uCount.value=2;r.material.uniforms.uDim.value=.7;}}}
  try{window.__hamza=window.__hamza||{};window.__hamza.routes=function(){return bnRoutes.map(function(r){return {env:r.userData.bnEnv,agent:r.userData.bnAgent,hue:"#"+("000000"+r.userData.bnHue.toString(16)).slice(-6),state:r.userData.bnState};});};}catch(_){}
  /* v1.21 a new environment builds itself in front of Tarek: route, sphere, name, agents, each step captioned */
  var ENVB=[];
  function envBuildStart(b){b.t=0;b.stage=-1;b.g.scale.setScalar(.001);b.label.material.opacity=0;b.subs.forEach(function(s){s.scale.setScalar(.001);});b.beads.forEach(function(x){x.on=0;});
    if(b.route&&b.route.geometry.index){b.count=b.route.geometry.index.count;b.route.geometry.setDrawRange(0,0);}
    closeCard();goFree();MAXR=Math.max(70,baseRadius()*1.7);cam.tRadius=Math.min(MAXR,Math.max(cam.tRadius,baseRadius()*1.15));interactT=0;ENVB.push(b);}
  function envBuildTick(dt){for(var i=ENVB.length-1;i>=0;i--){var b=ENVB[i];b.t+=REDUCED?dt*4:dt;var t=b.t,stg=t<.6?0:t<2.8?1:t<4.6?2:t<5.6?3:t<7.4?4:5;
    if(stg!==b.stage){b.stage=stg;var cap=["","Building "+b.name+": laying the route from the core","Building "+b.name+": raising the world","Building "+b.name+": naming it","Building "+b.name+": the agents arrive",b.name+" is live, wired to Hamza"][stg];if(cap)toast(cap);if(stg===1)try{sweep();}catch(e){}if(stg===5)try{chime("KR");}catch(e){}}
    var e=function(x){x=Math.max(0,Math.min(1,x));return 1-Math.pow(1-x,3);},back=function(x){x=Math.max(0,Math.min(1,x));var c=1.4;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2);};
    if(b.route&&b.count){var p=e((t-.6)/2.2);b.route.geometry.setDrawRange(0,Math.floor(b.count*p/3)*3);}
    if(t>2.8)b.g.scale.setScalar(Math.max(.001,back((t-2.8)/1.6)));
    if(t>4.6)b.label.material.opacity=e((t-4.6)/.8);
    b.subs.forEach(function(s,k){var st=5.6+k*.35;if(t>st)s.scale.setScalar(Math.max(.001,back((t-st)/.6)));});
    if(t>2.8)b.beads.forEach(function(x){x.on=1;});
    if(t>8){b.g.scale.setScalar(1);if(b.route)b.route.geometry.setDrawRange(0,Infinity);ENVB.splice(i,1);}}}
  function toast(t){var el=$("toast");if(!el){el=document.createElement("div");el.id="toast";document.body.append(el);}el.textContent=t;el.classList.add("show");clearTimeout(el._t);el._t=setTimeout(function(){el.classList.remove("show");},7000);}

/* 17-hands.js */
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
  function camLite(on){if(!CAM_IOS||!renderer)return;try{var pr=on?1:Math.min(devicePixelRatio,1.75);renderer.setPixelRatio(pr);renderer.setSize(innerWidth,innerHeight);if(composer){if(composer.setPixelRatio)composer.setPixelRatio(pr);composer.setSize(innerWidth,innerHeight);}}catch(e){}}
  function handsToggle(){
    var st=$("hstat");st.style.display="block";
    if(HANDS){HANDS.stop();HANDS=null;camLite(false);handList=[];document.body.classList.remove("camon");$("handsb").textContent=L("Camera mode: off","الكاميرا: مقفولة");$("glegend").classList.remove("show");$("hcursor").style.display="none";$("hcam").style.display="none";st.style.display="none";gest("");if(gloves)gloves.draw([],null,0);if(CRB){CRB.clear();CRB.draw(null,null,0);}return;}
    if(!GL_OK||!window.CerebroHands){st.textContent="Camera mode needs WebGL in this browser.";return;}
    if(location.protocol==="file:"){st.textContent="Open the stage at http://localhost:8787 to use the camera.";return;}
    if(!window.isSecureContext||!navigator.mediaDevices){st.textContent="Camera mode needs a secure address: use http://localhost:8787 on the Mac, or the https online address.";return;}
    if(!gloves)gloves=CerebroHands.makeGloves($("hands"),THREE);
    camCollapse();camLite(true);
    stab=[new CerebroHands.Stabilizer(170),new CerebroHands.Stabilizer(170)];$("handsb").textContent=L("Camera mode: on","الكاميرا: شغالة");$("glegend").classList.add("show");
    bnmFirst=false;try{bnmHandWatch();var hv=$("hcam");hv.muted=true;hv.setAttribute("muted","");hv.setAttribute("playsinline","");hv.setAttribute("webkit-playsinline","");hv.setAttribute("autoplay","");}catch(e){}   // v1.49: video attributes set inside the tap, before any play()
    try{wsmCamPrep();}catch(e){}   // v1.50: front camera 640x480 at 30 fps and the video attributes, inside this tap
    try{HANDS=CerebroHands.startTracker({numHands:wsmHandsMax(),delegate:"GPU",fallbackDelegate:"CPU",onStatus:function(t){st.textContent=t;if(EMBEDDED&&/denied|not allowed|NotAllowed|permission/i.test(t))st.textContent="The camera was blocked in this frame. Allow the camera when your browser asks.";try{wsmCamStatus(t);}catch(e){}},onHands:function(h,v){try{h=wsmCamFrame(h);}catch(e){}handList=h;handVideo=v;if(!bnmFirst){bnmFirst=true;try{bnmHandReady();}catch(e){}}}});}catch(e){HANDS=null;try{wsmCamFail(L("The hand tracker could not start. Tap Camera to try again.","متتبع الإيد مابدأش. دوس على الكاميرا تاني."));}catch(_){}}
    var camEl=$("hcam"),iv=setInterval(function(){if(!HANDS){clearInterval(iv);return;}if(HANDS.stream){camEl.srcObject=HANDS.stream;camEl.style.display="block";camEl.play().catch(function(){});clearInterval(iv);}},300);
  }
  /* 25 Nov 2026: on an iPad the stage once showed only the starfield after the camera was started. If the device drops the 3D view (memory), say so on the status line instead of leaving an unexplained empty stage.
     three.js restores the view by itself after preventDefault; this only reports it. */
  (function glLostNote(){var c=$("gl");if(!c)return;
    c.addEventListener("webglcontextlost",function(e){try{e.preventDefault();}catch(_){}
      // 29 Nov 2026: on iPhone and iPad the camera is turned off when the device drops the 3D view, so the memory comes back and the view can return
      var camOff=false;if(CAM_IOS&&HANDS){try{handsToggle();camOff=true;}catch(_){}}
      var st=$("hstat");if(st){st.style.display="block";st.textContent=camOff?L("The iPad ran short of memory, so the camera was turned off to bring the 3D view back. Tap Camera to try again.","الآيباد الذاكرة خلصت منه، فالكاميرا اتقفلت عشان العرض ثلاثي الأبعاد يرجع. دوس على الكاميرا تاني."):L("The 3D view was paused by the device (memory). It comes back by itself; if it stays empty, reload the page.","العرض ثلاثي الأبعاد وقف مؤقتا بسبب الذاكرة. هيرجع لوحده، ولو فضل فاضي أعد تحميل الصفحة.");}},false);
    c.addEventListener("webglcontextrestored",function(){var st=$("hstat");if(st&&/3D view|ثلاثي/.test(st.textContent)&&!/Tap Camera|دوس/.test(st.textContent)){st.textContent="";st.style.display="none";}},false);})();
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
    else if(hold==="fist"){gest(HZORB?"hold to leave "+HZORB.name:"hold to close");if(p>=1){$("lightbox").classList.remove("show");$("lbmedia").innerHTML="";if(HZORB){var ph=$("envph");if(ph&&ph.classList.contains("show")){try{envPhaseClose();}catch(_){}}else{try{hzOrbLeave();}catch(_){}}}else{closeCard();goFree();}hst.holdT=-99;gest("closed");cool("closed");}}
    else if(name==="open"){var now=NOW;if(now-hst.since<250){hst.palm=[];gest("open hand");return;}hst.palm.push([now,x,y]);while(hst.palm.length&&now-hst.palm[0][0]>380)hst.palm.shift();
      var dx=hst.palm.length>1?x-hst.palm[0][1]:0,dy=hst.palm.length>1?y-hst.palm[0][2]:0;
      /* v1.42 (Wasla, standing order 18 Nov 2026): an open-hand swipe up or down scrolls the list under the hand, and on the empty stage it
         tilts the view one step. It must be clearly vertical (1.4 times more up-down than sideways), so the sideways swipes below keep working.
         It never presses anything: no click is fired from a swipe. */
      if(Math.abs(dy)>innerHeight*.24&&Math.abs(dy)>Math.abs(dx)*1.4){hst.palm=[];var wsUp=dy<0,wsSc=null;try{wsSc=typeof wsxScroller==="function"?wsxScroller(document.elementFromPoint(x,y)):null;}catch(_){wsSc=null;}
        if(wsSc){wsSc.scrollTop+=(wsUp?1:-1)*Math.max(80,wsSc.clientHeight*.6);gest("scroll");cool("scroll");}
        else if(HZORB){try{envFilmStop();}catch(_){}HZORB.ph=Math.min(1.5,Math.max(.12,HZORB.ph+(wsUp?.3:-.3)*bnSpdF()));gest("tilt");cool("tilt");}
        else{if(mode!=="free"){closeCard();goFree();}cam.tPhi=Math.min(2.7,Math.max(.35,cam.tPhi+(wsUp?.35:-.35)*bnSpdF()));gest("tilt");cool("tilt");}}
      else if(Math.abs(dx)>innerWidth*.2&&typeof wsxSwipe==="function"&&wsxSwipe(dx<0?1:-1)){hst.palm=[];gest(dx<0?"next tab":"previous tab");cool(dx<0?"next tab":"previous tab");}   // v1.39 (Wasla): with the Workspace open, a swipe walks its tabs
      else if(Math.abs(dx)>innerWidth*.2&&HZORB){hst.palm=[];try{envFilmStop();var en=hzEnvList().find(function(e){return (e.id||e.name)===HZORB.id;}),n=(en&&en.workflow||[]).length||1,cur=(hst.envStep||0),nx=(cur+(dx<0?1:-1)+n)%n;hst.envStep=nx;envPhaseOpen(en,{nums:[nx+1],meta:{}});gest(dx<0?"next station":"previous station");cool(dx<0?"next station":"previous station");}catch(_){}}   // v1.27 inside a world a swipe walks the stations
      else if(Math.abs(dx)>innerWidth*.2){hst.palm=[];var o=agentOrder(),i=Math.max(0,o.indexOf(cardCode||"KR"));i=(i+(dx<0?1:-1)+o.length)%o.length;openCard(o[i],"focus");gest(dx<0?"next agent":"previous agent");cool(dx<0?"next agent":"previous agent");}
      else gest("swipe left or right");}
    else gest(name==="point"?"point":"");
  }
  function cool(msg){hst.cool=NOW+900;hst.coolMsg=msg;hst.palm=[];hst.holdT=0;}

/* 18-render-loop.js */
  /* ================= RENDER LOOP ================= */
  var last=performance.now(),T=0,autoOrbit=true;
  var camPos=GL_OK?(function(){var r=initialRadius();return new THREE.Vector3(r*Math.sin(1.05)*Math.cos(.6),r*Math.cos(1.05),r*Math.sin(1.05)*Math.sin(.6));})():null,camVel={x:0,y:0,z:0},camLook=GL_OK?new THREE.Vector3():null,lookVel={x:0,y:0,z:0};
  function frame(now){
    requestAnimationFrame(frame);var real=Math.min(1,Math.max(0,(now-last)/1000)),dt=Math.min(.05,real);last=now;T+=dt;interactT+=real;quietT+=real;
    if(GL_OK&&!window.__handsManual)handsFrame(real);parallax();
    var typing=/INPUT|SELECT|TEXTAREA/.test(document.activeElement&&document.activeElement.tagName);
    document.body.classList.toggle("quiet",quietT>5&&!typing&&!document.body.classList.contains("wsk"));   // v1.46: an open Workspace is never quieted
    var working=Object.keys(nodes).some(function(k){return nodes[k].state==="working"});
    if(mode==="focus"&&!working&&interactT>20){closeCard();goFree();}
    if(mode==="tour"){
      tourT+=real;
      if(tourPhase==="overview"&&tourT>=1.5){focusCode=tourOrder[tourIdx];tourPhase="focus";tourT=0;warpToAgent(focusCode,true);}
      else if(tourPhase==="focus"&&tourT>=1.25){openCard(tourOrder[tourIdx],"tour");tourPhase="showcase";tourT=0;}
      else if(tourPhase==="showcase"&&tourT>=2.8){closeCard();tourPhase="between";tourT=0;}
      else if(tourPhase==="between"&&tourT>=.65){tourIdx=(tourIdx+1)%tourOrder.length;focusCode=tourOrder[tourIdx];tourPhase="focus";tourT=0;warpToAgent(focusCode,true);}
    }
    if(!GL_OK)return;
    if(!REDUCED){
      if(BNRATE>0&&!dragging){if(HZORB)HZORB.th+=dt*BNRATE;else if(mode==="free")cam.tTheta+=dt*BNRATE;}   // v1.7 (Banna): controllable continuous spin
      if(autoOrbit)orbit.rotation.y+=dt*(mode==="tour"?.08:mode==="free"?.02:.008);
      if(!dragging&&mode==="free"){cam.tTheta+=camMom.t*dt;cam.tPhi=Math.min(2.7,Math.max(.35,cam.tPhi+camMom.p*dt));var dmp=Math.exp(-dt*bnDragDamp());camMom.t*=dmp;camMom.p*=dmp;
        var ao=autoOrbit?Math.min(1,Math.max(0,(interactT-2.5)/4)):0;cam.tTheta+=dt*.045*ao*HZSPIN;cam.tPhi+=(1.12+Math.sin(T*.07)*.07-cam.tPhi)*dt*.15*ao;}
    }
    // where the camera wants to be
    var want=new THREE.Vector3(),look=new THREE.Vector3(),narrow=innerWidth<=768;
    var fc=mode==="free"?null:focusCode, fn=fc&&nodes[fc];
    if(fn&&fn.group){
      var P=new THREE.Vector3();fn.group.getWorldPosition(P);var d=P.clone().normalize(),up=new THREE.Vector3(0,1,0),
          rt=new THREE.Vector3().crossVectors(d,up);if(rt.lengthSq()<.01)rt.set(1,0,0);rt.normalize();
      var dist=(mode==="tour"?(narrow?17:20):(narrow?16:13))*(mode==="focus"?SR_FZ:1);want.copy(P).addScaledVector(d,dist).addScaledVector(up,mode==="tour"?3.2:(narrow?4:2.2));
      look.copy(P);if(narrow)look.addScaledVector(up,-5.2);else look.addScaledVector(rt,mode==="tour"?-3.1:-4.6);
    }else if(fc==="KR"){
      var r0=baseRadius()*.62*(mode==="focus"?SR_FZ:1);want.set(r0*Math.sin(1.15)*Math.cos(cam.tTheta),r0*Math.cos(1.15),r0*Math.sin(1.15)*Math.sin(cam.tTheta));
      if(narrow)look.set(0,-2.4,0);else{var rt2=new THREE.Vector3().crossVectors(want.clone().normalize(),new THREE.Vector3(0,1,0)).normalize();look.copy(rt2).multiplyScalar(-3.2);}
    }else{
      want.set(cam.tRadius*Math.sin(cam.tPhi)*Math.cos(cam.tTheta),cam.tRadius*Math.cos(cam.tPhi),cam.tRadius*Math.sin(cam.tPhi)*Math.sin(cam.tTheta));
      if(narrow&&mode==="free"){look.x+=.35;look.y-=.3;}
      if(narrow&&document.body.classList.contains("carding"))look.y-=7.5;   // lift the sphere above the card sheet
      if(ENVB.length&&!(mode==="tour"&&tourPhase==="overview")){var em=ENVB[0].g.getWorldPosition(new THREE.Vector3()).multiplyScalar(.5);look.copy(em);want.add(em);}
      else if(HZORB){hzOrbWant(want,look);}   // v1.26 orbiting inside an environment
      else if(HZCAM){want.copy(HZCAM.want);look.copy(HZCAM.look);}   // v1.26 Hamza flew the camera somewhere (an environment, a team)   // frame the core and the new world together while it builds
    }
    var warpActive=updateCameraWarp(dt);
    if(warpActive){["x","y","z"].forEach(function(k){camVel[k]=0;lookVel[k]=0;});}
    else{var sx,steps=Math.min(16,Math.max(1,Math.round(real/.016))),sdt=Math.min(real,.25)/steps;   // substeps keep the camera on time on slower machines
      for(var st=0;st<steps;st++)["x","y","z"].forEach(function(k){sx=spring(camPos[k],camVel[k],want[k],sdt);camPos[k]=sx[0];camVel[k]=sx[1];
        sx=spring(camLook[k],lookVel[k],look[k],sdt);camLook[k]=sx[0];lookVel[k]=sx[1];});}
    if(mode!=="free"&&!REDUCED){camLook.x+=Math.sin(T*.61)*.012;camLook.y+=Math.sin(T*.83+1.3)*.01;}   // handheld drift
    var FM=null;try{FM=envFilmApply(Math.min(real,.1));}catch(_){FM=null;}
    if(FM){camPos.copy(FM.pos);camLook.copy(FM.look);["x","y","z"].forEach(function(k){camVel[k]=0;lookVel[k]=0;});}   // v1.27 an environment's camera film
    if(HZORB){try{envCollide(camPos);}catch(_){}}
    camera.position.copy(camPos);camera.lookAt(camLook);try{srFrame(want,look,warpActive,FM);}catch(_){}if(HZROLL)camera.rotateZ(HZROLL);if(FM&&FM.roll)camera.rotateZ(FM.roll);camera.updateMatrixWorld();   // v1.26 Hamza's dutch angle
    // lens: wide when free, normal on focus, long lens on the tour
    var tf=(FM&&FM.fov)||HZLENS||(mode==="tour"&&tourPhase!=="overview"?19:mode==="focus"?30:46);/* v1.26 a lens Hamza chose holds */tf+=cameraWarpFovEnvelope*CAMERA_WARP_FOV_BOOST;if(Math.abs(camera.fov-tf)>.01){camera.fov+=(tf-camera.fov)*Math.min(1,real*1.6);camera.updateProjectionMatrix();}
    updateCameraWarpTelemetry(real);
    var fpt=fn&&fn.group?fn.group.getWorldPosition(new THREE.Vector3()):camLook,fdist=camera.position.distanceTo(fpt);
    if(bokeh){bokeh.uniforms.focus.value=fdist;var ap=mode==="tour"?.0034:mode==="focus"?.0024:.0007;bokeh.uniforms.aperture.value+=(ap-bokeh.uniforms.aperture.value)*Math.min(1,dt*2);bokeh.uniforms.maxblur.value=.012;}
    if(window.__bgMat){var bu=window.__bgMat.uniforms.uDim;bu.value+=(((HZORB||!BN_REEL)?0:(PHONE_W?.3:.58))-bu.value)*Math.min(1,dt*1.5);}   // v1.27 the reel stays behind the sphere: quieter on phones, gone inside a world. v1.40: off by default so the void is the same in every view; ?reel=1 brings it back (02-scene.js)
    if(lens){lens.uniforms.uTime.value=T%100;var EG=null;try{EG=envGrade();}catch(_){}EG=EG||{};var gk=Math.min(1,dt*1.5),U=lens.uniforms;   // v1.27 a world's grade eases in and out
      if(!lens._g0)lens._g0={grain:U.uGrain.value,bloom:bloom?bloom.strength:0};var g0=lens._g0;
      /* v1.40, 18 Nov 2026, Banna (Tarek's live prompt): ONE VOID. The grade is capped twice, in envGrade (29-env-scenes.js) and again here: warm -.1 to .1, contrast 1 to 1.06, saturation .94 to 1.06, no lift from a world, vignette fixed at 1, grain at most .01 over the stage's own. */
      U.uWarm.value+=(Math.max(-.1,Math.min(.1,EG.warm||0))-U.uWarm.value)*gk;U.uCon.value+=(Math.max(1,Math.min(1.06,EG.contrast||1))-U.uCon.value)*gk;U.uSat.value+=(Math.max(.94,Math.min(1.06,EG.sat||1))-U.uSat.value)*gk;U.uLift.value+=((U.uCon.value-1)*.47-U.uLift.value)*gk;/* v1.38: a world's contrast is capped at 1.12 and pivots on the void (about .03), not on mid grey, so extra contrast no longer crushes the void to pure black in one view and not in another *//* v1.37 SR-03: a world may deepen the blacks but never lift them, so the void stays one dark value in every view */
      U.uGrain.value+=((EG.grain!=null?Math.min(EG.grain,g0.grain+.01):g0.grain)-U.uGrain.value)*gk;U.uVig.value+=(1-U.uVig.value)*gk;if(bloom)bloom.strength+=((EG.bloom!=null?Math.min(EG.bloom,g0.bloom+.12):g0.bloom)-bloom.strength)*gk;/* v1.37 SR-03: a world may add a little bloom, not swing the exposure of the whole frame */}if(sky)sky.material.uniforms.uTime.value=T;
    if(flare)flare.material.opacity=.11+.04*Math.sin(T*.6);
    if(coreGroup.userData.head){coreGroup.userData.head.lookAt(camera.position);if(!REDUCED){coreGroup.userData.head.rotateZ(Math.sin(T*.8)*.05);if(coreGroup.userData.av)coreGroup.userData.av.tick(T);}}
    if(!REDUCED){coreGroup.userData.cage.rotation.y+=dt*.25;coreGroup.userData.cage.rotation.x+=dt*.1;shell.rotation.y+=dt*.01;
      (coreGroup.userData.rings||[]).forEach(function(r){r.rotation.z+=dt*r.userData.spin;});gallery.rotation.y-=dt*.02;}
    // v1.38, 18 Nov 2026, Banna: the core's pulse follows the number of agents working (idea: HAMZA_CAN_BUILD section 03B). Three or more working is the full pulse. Still under reduced motion.
    var bnWc=0;Object.keys(nodes).forEach(function(k){if(nodes[k].state==="working")bnWc++;});window.__bnLoad=(window.__bnLoad||0)+(Math.min(1,bnWc/3)-(window.__bnLoad||0))*Math.min(1,dt*2);var bnLoad=REDUCED?0:window.__bnLoad;
    var hzl=hzFrame(dt);coreGroup.userData.core.scale.setScalar(1+Math.sin(T*.9)*.018+hzl*.22+bnLoad*.035*Math.sin(T*(2.2+bnLoad*2.4)));if(coreGroup.userData.cage)coreGroup.userData.cage.scale.setScalar(1+hzl*.08);coreGroup.userData.mat.uniforms.uTime.value=T;
    bnLiveMats.forEach(function(m){m.uniforms.uTime.value=T;if(m.uniforms.uMotion)m.uniforms.uMotion.value=REDUCED?0:1;});   // v1.37 SR-01 and SR-02: one time uniform drives every tether pulse and node heart; reduced motion stops the pulses, the fibres stay
    if(!REDUCED){if(window.wsCinStars)window.wsCinStars.rotation.y=T*.004;var cgr=coreGroup.userData.cinRings;if(cgr){cgr.rotation.y=T*.05;cgr.rotation.z=T*.02;}
      for(var wk in nodes){var nn2=nodes[wk];if(nn2&&nn2.group)nn2.group.children.forEach(function(c){if(c.userData&&c.userData.cin)c.rotation.z+=dt*.25;});}}   // WS cinematic: slow, subtle drift only; off under reduced motion
    flowMats.forEach(function(m){m.uniforms.uTime.value=T;});glassMats.forEach(function(m){m.uniforms.uTime.value=T;});cardiacMats.forEach(function(m){m.uniforms.uTime.value=T;});
    beads.forEach(function(b){var u=((T*b.speed+b.off)%1);b.m.position.copy(b.curve.getPointAt(u));b.m.visible=b.on>0;});holoMats.forEach(function(m){m.uniforms.uTime.value=T;});
    if(outHolo){outHolo.born=Math.min(1,outHolo.born+dt*1.5);outHolo.mesh.material.uniforms.uOpacity.value=outHolo.born;outHolo.mesh.lookAt(camera.position);}
    try{envTick(dt,T);}catch(_){}try{bnRouteTick();}catch(_){}   // v1.40: each world's route follows the live state of its workflow (16-world.js)
    if(envSpin.length&&!REDUCED)envSpin.forEach(function(m,i){m.rotation.y+=dt*(.12+i*.03);});tickGifs(dt);galleryItems.forEach(function(it,i){it.edge.material.opacity=.45+.35*Math.sin(T*1.2+i);it.g.lookAt(camera.position);});
    // hover
    var GT=(HANDS||handList.length||GEL)?updateGloves(handList,dt):null;
    raycaster.setFromCamera(mouse,camera);var h=raycaster.intersectObjects(pickables,false)[0],hc=h?(h.object.userData.code||null):null;$("gl").classList.toggle("hover",!!h);
    if(GT&&GT.touch){if(GT.touch!==hovered&&nodes[GT.touch])nodes[GT.touch].pulse=1;hc=GT.touch;}
    if(hc!==hovered){hovered=hc;$("gl").classList.toggle("hover",!!hc);if(hc)tick(hc);}
    // v1.21 fluid connectors: wires trail the camera's motion (soft lag), then settle
    if(!window.__sw){window.__sw={p:camera.position.clone(),v:new THREE.Vector3(),s:new THREE.Vector3(),inv:new THREE.Matrix4()};}
    var SW=window.__sw;SW.v.copy(camera.position).sub(SW.p).multiplyScalar(1/Math.max(dt,.008));SW.p.copy(camera.position);
    SW.v.clampLength(0,40);SW.inv.copy(orbit.matrixWorld).invert();var sv=SW.v.clone().transformDirection(SW.inv).multiplyScalar(Math.min(1.2,SW.v.length()*.035));
    SW.s.lerp(REDUCED?sv.set(0,0,0):sv,Math.min(1,dt*2.4));
    var occ=[];["acard","dock","live","hzw","hold","refs"].forEach(function(id){var el=$(id);if(el&&el.offsetParent!==null){var r=el.getBoundingClientRect();if(r.width>40&&r.height>40&&getComputedStyle(el).opacity>.2)occ.push(r);}});
    var LS=window.__lsv||(window.__lsv=new THREE.Vector3());
    // v1.41, 19 Nov 2026, Banna (Tarek's live prompt, Obsidian.md graph reference): FOCUS & CLUSTER ILLUMINATION.
    // Hovering or focusing one node is the only thing that should dim the rest -- the core hub is never dimmed, it reaches every node.
    try{wsScTick(dt);}catch(_){}try{wsVoidLock();}catch(_){}   // v1.47: the scene controller glides the nodes; the void lock keeps one backdrop in every view
    var bnFocusKey=hovered||focusCode||null,bnFocusActive=!!bnFocusKey;
    Object.keys(nodes).forEach(function(k){var n=nodes[k];if(!n.group)return;
      var bnIsFocused=bnFocusActive&&k===bnFocusKey;
      n.bnDim=(n.bnDim==null?1:n.bnDim)+((bnFocusActive?(bnIsFocused?1:.32):1)-(n.bnDim==null?1:n.bnDim))*Math.min(1,dt*8);
      var bob=REDUCED?0:Math.sin(T*1.2+n.phase)*.12;n.pushv=(n.pushv||0)+(((GT&&GT.push.indexOf(k)>=0)?1.1:0)-(n.pushv||0))*Math.min(1,dt*5);n.group.position.copy(n.dir).multiplyScalar((n.rad||R)+bob+n.hover*.4+n.pushv);   // v1.47: n.rad is set by the scene controller (35-scene-controller.js); R when none
      if(window.Elastic){Elastic.setHome(k,n.group.position);var bnEo=Elastic.offset(k);if(bnEo)n.group.position.add(bnEo);}   // v1.0 elastic: a draggable spring offset on top of the home this line just computed -- every line below keeps reading n.group.position as it always has
      // v1.41: ELASTIC TETHERS. The fibre curve is still the static Bezier built in 05-agents.js, but uSway (already trailing the camera,
      // v1.37) now also carries the live gap between the node's resting spot and where it actually is right now -- the bob, the hover
      // growth, a hand push -- so the tether visibly flexes toward a moving node instead of staying glued to its rest position.
      if(n.wireMat&&n.wireMat.uniforms&&n.wireMat.uniforms.uSway){var bnRest=n.sc?n.sc.rest:(n._bnRest||(n._bnRest=n.dir.clone().multiplyScalar(R))),bnOff=n.group.position.clone().sub(bnRest);
        n.wireMat.uniforms.uSway.value.copy(SW.s).multiplyScalar(-1);if(n.wireMat.uniforms.uEndOffset){n.wireMat.uniforms.uEndOffset.value.copy(bnOff);   // v1.47: the tip is locked to the node (pow(uv.x,1.35) in the shader)
          /* v1.48 elastic mid-section: a damped spring chases the node's offset; its lag and overshoot bow the middle of the fibre (uSway, sin profile) while the tip stays locked */
          var bnS=n.bnSp||(n.bnSp={p:new THREE.Vector3(),v:new THREE.Vector3()});
          if(REDUCED)bnS.p.copy(bnOff);else{bnS.v.addScaledVector(bnOff.clone().sub(bnS.p),dt*70).multiplyScalar(Math.exp(-dt*7.5));bnS.p.addScaledVector(bnS.v,dt);}
          n.wireMat.uniforms.uSway.value.addScaledVector(bnS.p.clone().sub(bnOff),.9);}
        if(n.wireMat.uniforms.uDim){var bnBase=n.wireMat.userData.bnBaseDim!=null?n.wireMat.userData.bnBaseDim:n.wireMat.uniforms.uDim.value;n.wireMat.uniforms.uDim.value=bnBase*n.bnDim;}}
      n.hover+=((k===hovered?1:0)-n.hover)*Math.min(1,dt*10);n.pulse=Math.max(0,n.pulse-dt*1.5);
      var sc=1+n.hover*.35+n.pulse*.3+(n.state==="working"&&!REDUCED?Math.sin(T*6)*.08:0);n.body.scale.setScalar(sc);
      if(n.head){n.head.scale.setScalar(.95*sc);n.head.lookAt(camera.position);if(n.av&&!REDUCED)n.av.tick(T);if(!REDUCED){n.head.rotateZ(Math.sin(T*(n.state==="working"?5:.9)+n.phase)*(n.state==="working"?.13:.05));n.head.rotateX(n.state==="working"?Math.sin(T*3.1+n.phase)*.1:0);}}
      if(n.label){n.group.getWorldPosition(LV);var ld=camera.position.distanceTo(LV),lo=(k===focusCode&&document.body.classList.contains("carding"))?0:Math.max(0,Math.min(1,(ld-6)/6));
        // v1.25 phone: names only on the near side, or for agents working, blocked or touched, so they never pile up
        var bnLive=!(n.state==="idle"||n.state==="done")||n.hover>.1||k===focusCode;   // v1.38: working, queued, waiting and blocked agents keep their name in front
        if(PHONE_W&&lo>0&&!bnLive&&ld>cam.radius-R*.35)lo=0;
        var kk=Math.max(.45,Math.min(1.6,ld*Math.tan(camera.fov*Math.PI/360)/(PHONE_W?7.5:9.5)))*1.16;
        // v1.38 label depth (idea: HAMZA_CAN_BUILD section 03B): names on the far side of the sphere drop to .18 opacity and .88 scale, so the front reads first
        var bnF=bnLive?1:Math.max(0,Math.min(1,(LV.dot(camera.position)/(Math.max(.001,LV.length())*Math.max(.001,camera.position.length()))+.3)/.6));lo*=.72+.28*bnF;kk*=.88+.12*bnF;   // v1.50: far-side names floor at .72 opacity, never fade into the grid
        var bnAct=(k===focusCode||n.hover>.1||n.state==="working")?1:0;
        n.label.scale.set(3.2*kk,kk,1);n.label.position.y=.55+.45*kk;
        if(occ.length&&lo>0){LS.copy(LV).project(camera);var sx2=(LS.x+1)/2*innerWidth,sy2=(1-LS.y)/2*innerHeight;for(var oi=0;oi<occ.length;oi++){var o=occ[oi];if(sx2>o.left-30&&sx2<o.right+30&&sy2>o.top-16&&sy2<o.bottom+16){lo=0;break;}}}
        n.label.material.opacity+=(lo-n.label.material.opacity)*Math.min(1,dt*10);
        if(n.label.userData&&n.label.userData.ring){var bnRm=n.label.userData.ring.material;bnRm.opacity+=(bnAct*n.label.material.opacity-bnRm.opacity)*Math.min(1,dt*10);}}
      n.ring.lookAt(camera.position);
      var bnWait=n.state==="hold"||n.state==="asking"||n.state==="waiting";   // v1.38: waiting on Tarek is its own look (slow amber breath), not the red blink of blocked
      var lit=n.state==="working"?1:(k===focusCode||k===hovered)?1:(n.state==="blocked"||bnWait)?.6:0;n.holo.group.visible=hu0(n)>.15||lit>0;
      var hu=n.holo.mat.uniforms;hu.uOpacity.value+=(lit-hu.uOpacity.value)*Math.min(1,dt*4);
      n.holo.update(REDUCED?0:T,n.state==="working"?2.2:1);n.holo.group.lookAt(camera.position);
      var rp=n.state==="working"?.6+.4*Math.sin(T*8):n.state==="blocked"?(Math.sin(T*9)>0?1:.15):n.state==="done"?.85:bnWait?(REDUCED?.8:.6+.3*Math.sin(T*1.7+n.phase)):n.state==="queued"?.5:.45+.2*Math.sin(T*1.4+n.phase);
      n.ring.material.opacity=rp*n.bnDim;n.mat.emissiveIntensity=(n.state==="idle"?.5:.9)*(.7+.3*rp)*(.4+.6*n.bnDim);   // v1.41: cluster illumination dims a non-focused node's ring and glass heart, never to black
      if(n.coreMat)n.coreMat.uniforms.uGain.value=(n.state==="idle"?.72:1.05)*(.85+.15*rp)*(.5+.5*n.bnDim);});   // v1.37 SR-02: an idle node is dimmed, never grey; its heart keeps its hue. v1.41: further dimmed when a sibling is focused
    if(window.Elastic){Elastic.step(dt);
      // The Core's sprung offset moves the whole network as one rigid body (Core, agents, their tethers, worlds, shell, gallery); nothing inside the Core changes.
      var kro=Elastic.offset("KR");if(kro){coreGroup.position.copy(kro);orbit.position.copy(kro);shell.position.copy(kro);gallery.position.copy(kro);if(envGroup)envGroup.position.copy(kro);}
      (window.__envList||[]).forEach(function(en){var id="env:"+en.id;if(!Elastic.has(id))Elastic.addEnvironment(id,{home:en.home,tetherTo:[{id:"KR",k:40}]});Elastic.setHome(id,en.home);var eo=Elastic.offset(id);if(eo)en.g.position.copy(en.home).add(eo);});try{bnRouteLockAll();}catch(_){}}   // v1.0 elastic: once per frame, after every node's home for THIS frame is set -- next frame reads the settled offsets
    for(var i=packets.length-1;i>=0;i--){var p=packets[i];p.t+=dt/p.dur;var u=p.inward?1-p.t:p.t;
      if(p.t>=1){orbit.remove(p.g);packets.splice(i,1);continue;}p.g.position.copy(p.curve.getPoint(Math.max(0,Math.min(1,u))));}
    for(var j=ripples.length-1;j>=0;j--){var r=ripples[j];r.t+=dt;r.m.scale.setScalar(1+r.t*3);r.m.material.opacity=Math.max(0,.9-r.t*1.4);
      if(r.t>.7){scene.remove(r.m);ripples.splice(j,1);}}
    if(ENVB.length)envBuildTick(Math.min(.25,real));
    updateListener();if(composer)composer.render();else renderer.render(scene,camera);try{wscapFrame(now);}catch(_e){}   // v1.62: captions place themselves after the picture is drawn
  }
  requestAnimationFrame(frame);


/* 19-brain.js */
  /* ================= BRAIN ================= */
  function connect(){
    ws=new WebSocket(withT(URL));
    ws.onopen=function(){statusEl.textContent=L("Connected","متوصل");statusEl.className="ok";statusEl.title="";hzRelayFlush();};
    ws.onclose=function(){statusEl.textContent=L("Offline · retrying","مش متوصل · بيحاول تاني");statusEl.className="off";setTimeout(connect,3000);};
    ws.onerror=function(){say("connection error");};
    ws.onmessage=function(m){var e;try{e=JSON.parse(m.data);}catch(x){return;}handle(e);};
  }
  function handle(e){var wsOn=false;try{wsOn=!!(WSH&&WSH.on);}catch(_){}   // v1.33 the four-zone HUD (32-ws-hud.js): its decision card opens instead of the full review stack
    try{if(e.type==="checkpoint")envOnCheckpoint(e);}catch(_){}try{hgOnEvent(e);}catch(_){}try{rwOnEvent(e);if(e.type==="question"){setState(e.code,"asking",L("Asked you: ","بيسألك: ")+String(e.question||"").split("\n")[0]);toast((e.agent||e.code)+(wsOn?L(" has a question for you. Answer in the card at the top right."," عنده سؤال ليك. جاوب في الكارت اللي فوق على اليمين."):L(" has a question for you. Tap the amber chip to answer."," عنده سؤال ليك. دوس على الـ chip عشان تجاوب.")));}if(e.type==="answered")setState(e.code,"idle","");}catch(_){}try{rvOnEvent(e);if(!wsOn){if(e.type==="hold")setTimeout(function(){rvOpen(e.chainId);},900);if(e.type==="chain_stopped"&&e.reason==="hold")setTimeout(function(){rvOpen(e.chainId);},900);}}catch(_){}   // v1.26 the review stack comes forward
    if(wsOn)try{wsOnEvent(e);}catch(_){}
    
    say((e.at?e.at.slice(11,19):"")+"  "+e.type+(e.agent?"  "+e.agent:"")+(e.message?"  "+e.message:""));
    if(e.type==="hello"){var ag=e.agents;
      // draw the 3D name labels in the repo font once it has loaded (never wait more than 1.2 s)
      if(document.fonts&&document.fonts.load&&!window.__fontsOk){Promise.race([Promise.all([document.fonts.load('500 48px Vonca'),document.fonts.load('500 48px GE'),document.fonts.load("30px 'JetBrains Mono'")]),new Promise(function(r){setTimeout(r,1200);})]).then(function(){window.__fontsOk=1;build(ag);});}
      else build(ag);if(e.stub)statusEl.textContent=L("Connected · test mode","متوصل · وضع تجربة");setTimeout(function(){try{wsmemRestore();}catch(_){}},1500);}   // v1.5 back where Tarek stopped (42-workspace-memory.js)
    // v1.40, 18 Nov 2026, Banna (Wasla's flag Q3): the camera flies to a starting agent only when nobody else is already working and it has
    // not flown for another start in the last 4 seconds. Otherwise the start is a ripple on the node, as on a phone, so several starts at
    // once no longer throw the camera from agent to agent.
    if(e.type==="start"&&e.replay)setState(e.code,"working","Task: "+e.task);   // v1.5 a refresh catches up quietly: no camera flight, no sound
    if(e.type==="start"&&!e.replay){setState(e.code,"working","Task: "+e.task);humStart(e.code);try{bnSmFire("agent_dispatch");}catch(_){}packet(e.code,false);ripple(e.code);interactT=0;}
    if(e.type==="overview"){var hadMedia=JSON.stringify(overview.media.map(function(m){return m.url+m.modified}));overview=e;renderDock();
      if(hadMedia!==JSON.stringify(e.media.map(function(m){return m.url+m.modified}))||!galleryItems.length)buildGallery();try{mwOverview(e.channels);}catch(_){}try{mpOverview(e.channels);}catch(_){}}
    if(e.type==="world")applyWorld(e.world);
    if(e.type==="stage_widget")try{hamzaWidget(e.widget,e.op,e.item);}catch(_){}
    if(e.type==="karsa_stage_show")try{window.__hamza.stageShow(e.p||{});}catch(_){}   // Karsa drives the stage with the very same function Hamza's stage_show tool runs
    try{hqEvent(e);}catch(_){}try{hzPreview(e);}catch(_){}try{wslbOnEvent(e);}catch(_){}
    if(e.type==="hamza_inbox")try{hzInboxLine(e.item);}catch(_){}
    if(/^whatsapp_/.test(e.type))try{hzWhatsapp(e);}catch(_){}
    if(e.type&&e.type.indexOf("refs_")===0)onRefs(e);
    hzFeed(e);
    if(e.type==="intake")onIntake(e.intake);
    if(e.type==="intake_failed"){$("prdchip").classList.remove("reading");if(!PRD)$("prdchip").classList.remove("show");toast(L("PRD: ","الـ PRD: ")+e.message);}
    if(e.type==="hamza_act")onHamzaAct(e);
    if(e.type==="hamza_history")try{hzHistoryMerge(e.lines);}catch(_){}
    if(e.type==="build_landed")try{lbOnEvent(e);}catch(_){}
    if(e.type==="stage_state_request")try{stOnEvent(e);}catch(_){}   // v1.5 Hamza asked: report now (44-stage-telemetry.js)   // v1.5 live builds (43-live-build.js)   // v1.5 the Mac's last 24 hours, after a refresh
    if(e.type==="hamza_line"&&!e.voice&&!(e.id&&HZSEEN[e.id])&&!(!e.id&&typeof hzIsEcho==="function"&&hzIsEcho(e.who,e.text))){if(e.final!==false||e.who==="hamza"){hzMirror=!(e.who==="call"&&/ended/i.test(e.text));hzShow(true);hzAddLine(e.who,e.who==="call"?String(e.text).toUpperCase():e.text,e.final!==false,e.final!==false?{id:e.id||null,at:e.at||null}:null);hzLabel();}}   // v1.5 a line already on screen (same id) is never drawn twice
    if(e.type==="start")liveUpd(e.code,{since:e.since||Date.now(),state:"working",task:e.task,peek:"",end:0});
    if(e.type==="working"&&e.peek)liveUpd(e.code,{peek:e.peek});
    if(e.type==="file")liveUpd(e.code,{peek:"Wrote "+e.path});
    if(e.type==="done")liveUpd(e.code,{state:"done",end:Date.now()});
    if(e.type==="blocked")liveUpd(e.code,{state:"blocked",end:Date.now(),peek:e.message||""});
    if(e.type==="audit"){toast("Hamza audit: "+e.say);try{if(HZ.conv)HZ.conv.sendContextualUpdate("Team audit flag: "+e.say+" Mention it to Tarek at the next natural pause, briefly.");}catch(_){}}
    if(e.type==="proposal")toast((e.status==="live"?"Live: ":"Waiting for your approve: ")+e.title);
    if(e.type==="roundup")toast("Round-up saved"+(e.started&&e.started.length?". Started: "+e.started.join(", "):""));
    if(e.type==="stats"){stats=e.agents||{};statsStub=!!e.stub;if(cardCode&&acard.classList.contains("show"))renderCard(cardCode);}
    if(e.type==="working")setState(e.code,"working");
    if(e.type==="done"){setState(e.code,"done",e.output+"\n\nReceipt: "+e.receipt+"\nAwaiting Tarek approval");humStop(e.code);chime(e.code);packet(e.code,true);}
    if(e.type==="blocked"){setState(e.code,"blocked","Blocked: "+e.message);humStop(e.code);lowTone();}
    if(e.type==="file"&&nodes[e.code])nodes[e.code].out=(nodes[e.code].out+"\nWrote: "+e.path).trim();
    if(e.type==="file_denied"&&nodes[e.code])nodes[e.code].out=(nodes[e.code].out+"\nDenied: "+e.message).trim();
    if(e.type==="deliverable"){var f=$("folder");f.style.display="block";f.textContent="Saved to: "+e.folder;}
    if(e.type==="brief_start"){heldChain=null;actions.style.display="none";holdBox.style.display="block";holdTxt.textContent="Karsa is planning the work for your brief...";bnResetSettled();}   // v1.40 (Q2): a new brief clears finished and blocked agents only; an agent on a direct task keeps working on the stage
    if(e.type==="brief_plan")holdTxt.textContent="Karsa's plan: "+e.agents.join(" then ");
    if(e.type==="brief_stopped"){holdBox.style.display="block";holdTxt.textContent="Brief stopped: "+e.reason;}
    if(e.type==="rollcall_start"){holdBox.style.display="block";actions.style.display="none";holdTxt.textContent="Roll call: asking all "+e.count+" agents, six at a time.";bnResetSettled();}   // v1.40 (Q2): same rule for a roll call
    if(e.type==="rollcall_done")holdTxt.textContent="Roll call finished. Click any agent to read what it needs from you.";
    if(e.type==="chain_start"){$("deckrow").style.display="none";$("mailrow").style.display="none";$("mailmsg").textContent="";holdWaiting=false;holdBox.classList.remove("waiting");heldChain=null;actions.style.display="none";holdBox.style.display="block";holdTxt.textContent="Chain running: "+e.names.join(" then ")+(e.revision?" (revision "+e.revision+")":"");}
    if(e.type==="hold"){var dr=$("deckrow"),mr=$("mailrow");dr.innerHTML="";$("mailmsg").textContent="";
      if(e.deckPending){dr.style.display="flex";dr.innerHTML='<span class="dn">DESIGNING THE CLIENT DECK...</span>';}else dr.style.display="none";
      mr.style.display="flex";$("mailto").value=(e.mailTo||[]).join(", ");
      if(innerWidth<640){closeCard();goFree();cam.tRadius=baseRadius();}holdWaiting=true;holdBox.classList.add("waiting");heldChain=e.chainId;holdBox.style.display="block";actions.style.display="flex";sweep();
      holdTxt.textContent=L("Waiting for your approval","مستني موافقتك")+(e.revision?" · "+L("revision ","تعديل ")+e.revision:"");
      // v1.26 the checkpoint replaces the receipt number and the folder path: Tarek sees the work, not ids
      var cpb=$("holdcp");if(!cpb){cpb=document.createElement("div");cpb.id="holdcp";holdTxt.after(cpb);}$("folder").style.display="none";cpLoad(cpb,e.chainId,"",false);
      holdBox.style.display="none";actions.style.display="none";}   // v1.51 single approval pipeline: the bottom-centre hold modal never shows for an approval; holdWaiting / heldChain stay set so the brain's state is unchanged, and the decision lives in the unified review card
    if(e.type==="checkpoint"&&e.chainId===heldChain&&$("holdcp"))cpLoad($("holdcp"),e.chainId,"",false);
    if(e.type==="approved"){holdWaiting=false;holdBox.classList.remove("waiting");heldChain=null;actions.style.display="none";holdTxt.textContent="Approved by Tarek. Receipt "+e.receipt+" is cleared to go to the next stage.";$("mailrow").style.display="none";if(!(e.mailTo&&e.mailTo.length))$("mailmsg").textContent="";}
    if(e.type==="deck_ready"&&e.chainId===heldChain||e.type==="deck_ready"&&!heldChain){var dr2=$("deckrow");dr2.innerHTML="";dr2.style.display="flex";var d=e.deck,lab=document.createElement("span");lab.className="dn";lab.textContent="DECK "+d.pages+" PAGES"+(d.client?" · FOR "+d.client.name.toUpperCase():"");dr2.append(lab);
      [["pdf","Open PDF"],["html","Open web version"]].forEach(function(x){if(!d[x[0]])return;var a=document.createElement("a");a.href=withT(BASE+d[x[0]]);a.target="_blank";a.rel="noopener";a.textContent=x[1];dr2.append(a);});
      if(d.note){var n=document.createElement("span");n.className="dn";n.textContent=d.note;dr2.append(n);}}
    if(e.type==="deck_failed"){$("deckrow").innerHTML='<span class="dn"></span>';$("deckrow").firstChild.textContent=e.message;}
    if(e.type==="mail_sending")$("mailmsg").textContent="Emailing the deck to "+e.to.join(", ")+"...";
    if(e.type==="mail_sent")$("mailmsg").textContent="Emailed to "+e.to.join(", ")+". Subject: "+e.subject;
    if(e.type==="mail_failed")$("mailmsg").textContent="Not emailed. "+e.message;
    if(e.type==="sent_back"){holdWaiting=false;holdBox.classList.remove("waiting");heldChain=null;actions.style.display="none";holdTxt.textContent="Sent back with your note. Rerunning (revision "+e.revision+").";}
    if(e.type==="chain_stopped"){holdWaiting=false;holdBox.classList.remove("waiting");heldChain=null;actions.style.display="none";holdBox.style.display="block";holdTxt.textContent=e.message||("Chain stopped at step "+e.atStep+": "+e.reason);}
    try{bnChainEvent(e);}catch(_){}
    try{if(window.__hamza&&__hamza.batronEvent)__hamza.batronEvent(e);}catch(_){}
  }
  // v1.38, 18 Nov 2026, Banna: the 3D nodes now show queued and hold, which the v1.37 tether shader could draw but nothing ever set.
  // It follows the same reading of the brain's events as the HUD dock (wsOnEvent in 32-ws-hud.js): a chain's agents are queued until they
  // start; when the chain stops for Tarek, its last finished agent shows hold (amber bead on the fibre); his decision clears it.
  // Display only: nothing here sends, approves or answers anything.
  var bnChains={},bnLastFly=0;
  function bnOthersLive(code){return Object.keys(nodes).some(function(k){return k!==code&&nodes[k].state==="working";});}
  // v1.40: a direct task sent from this screen shows its agent as queued (dashed fibre) until the brain's start event arrives. Display only.
  function bnSentQueued(o){try{if(o&&o.agentCode&&o.task&&!o.type){var n=nodes[o.agentCode];if(n&&(n.state==="idle"||n.state==="done"))setState(o.agentCode,"queued");}}catch(_){}}
  function bnChainEvent(e){if(!e||!e.type||!e.chainId||String(e.chainId).indexOf("ROLL-")===0)return;var t=e.type,ch=bnChains[e.chainId];
    if(t==="chain_start"){ch=bnChains[e.chainId]=(e.names||[]).map(function(n){return findCode(n);}).filter(Boolean);
      ch.forEach(function(c){var n=nodes[c];if(n&&(n.state==="idle"||n.state==="done"))setState(c,"queued");});return;}
    if(!ch)return;if(t==="chain_stopped"&&e.reason==="hold")t="hold";   // a chain that stops for Tarek's decision is a hold, not an end
    if(t==="hold"){var last=null;ch.forEach(function(c){if(nodes[c]&&nodes[c].state==="done")last=c;});if(last)setState(last,"hold");}
    if(t==="approved"||t==="sent_back"||t==="chain_stopped"){ch.forEach(function(c){var n=nodes[c];if(!n)return;if(n.state==="hold")setState(c,"done");else if(n.state==="queued"&&t==="chain_stopped")setState(c,"idle");});
      if(t!=="sent_back")delete bnChains[e.chainId];}
  }
  window.__cerebro={crbTip:function(){return CRB?CRB.tip(0):null;},fakeHands2:function(list){if(!gloves&&GL_OK)gloves=CerebroHands.makeGloves($("hands"),THREE);if(!stab.length)stab=[new CerebroHands.Stabilizer(170),new CerebroHands.Stabilizer(170)];handList=(list||[]).map(function(h){return {landmarks:h.landmarks,world:h.world,handed:"Left",g:CerebroHands.classify(h.landmarks)};});handVideo={videoWidth:640,videoHeight:480};},gifs:function(){return galleryItems.filter(function(it){return it.gif;}).map(function(it){return it.gif.r?it.gif.i:-1;});},camR:function(){return cam.tRadius},stepHands:function(list,real,now){window.__cerebro.fakeHands(list);handsFrame(real,now);},hst:function(){return {hst:hst,stab:stab.map(function(x){return x.stable}),holdWaiting:holdWaiting,mode:mode}},camera:function(){return camera},fakeHands:function(list,vw,vh){if(!gloves&&GL_OK)gloves=CerebroHands.makeGloves($("hands"),THREE);if(!stab.length)stab=[new CerebroHands.Stabilizer(170),new CerebroHands.Stabilizer(170)];
    handList=(list||[]).map(function(L){return {landmarks:L,handed:"Right",g:CerebroHands.classify(L)};});handVideo={videoWidth:vw||640,videoHeight:vh||480};},handle:handle,nodes:function(){return nodes},gl:GL_OK,state:function(){return {mode:mode,interactT:interactT,quietT:quietT,holdWaiting:holdWaiting,focus:focusCode,active:document.activeElement&&document.activeElement.tagName}}};
  function send(o){if(ws&&ws.readyState===1){ws.send(JSON.stringify(o));bnSentQueued(o);}}   // v1.40: only a message that really left marks its agent queued
  $("f").addEventListener("submit",function(ev){ev.preventDefault();var t=$("task");if(!t.value.trim())return;send({agentCode:who.value,task:t.value});t.value="";});
  $("cf").addEventListener("submit",function(ev){ev.preventDefault();var t=$("ctask");if(!t.value.trim())return;send({type:"chain",agents:bnChainAgents([c1.value,c2.value],t.value),task:t.value});t.value="";});
  // v1.42, 18 Nov 2026, Banna (Tarek's live prompt): the chain form was the only place in this file fixed at two agents. Any roster agent
  // @mentioned in the chain task (exact code or exact name, read by wsxParseAny in 32-ws-hud.js) now joins the chain after the two chosen,
  // in the order written, each once. The ceiling is the roster size, not 2. With no @mention the message is exactly what it was before.
  // It only starts a chain: nothing here approves, sends out or publishes.
  function bnChainAgents(base,text){var out=base.slice();
    try{var p=typeof wsxParseAny==="function"?wsxParseAny(text):null;if(p)p.codes.forEach(function(c){if(nodes[c]&&out.indexOf(c)<0)out.push(c);});}catch(_){}
    return out.slice(0,Math.max(2,agents.length));}
  $("roll").onclick=function(){send({type:"rollcall"});};
  $("approve").onclick=function(){if(heldChain)send({type:"decision",chainId:heldChain,decision:"approve",mailTo:$("mailrow").style.display==="flex"?$("mailto").value:""});};
  $("sendback").onclick=function(){if(!heldChain)return;if(!noteEl.value.trim()){noteEl.focus();noteEl.placeholder="Write a note first, then press Send back";return;}
    send({type:"decision",chainId:heldChain,decision:"send_back",note:noteEl.value});noteEl.value="";};
  var MODE="local";
  function gate(){
    if(!HTTP)return connect();
    var keyInLink=(location.hash.match(/(?:^#|&)key=([A-Za-z0-9-]+)/)||[])[1];
    if(keyInLink){try{history.replaceState(null,"",location.pathname+location.search);}catch(e){}}
    fetch("/api/whoami",{cache:"no-store",headers:TOKEN?{Authorization:"Bearer "+TOKEN}:{}}).then(function(r){return r.json();}).then(function(w){
      MODE=w.online?"online":w.share?"share":"local";
      // v1.22 the page is served fresh from disk, the brain only changes on restart: say so when they differ
      window.__brainVersion=w.version||"old";if(w.scope!=="partner"&&w.version!=="1.25")setTimeout(function(){toast(L("The brain on the Mac is running old code, so agents have no web access. Restart it: stop it, then npm run online.","الـ brain على الماك شغال بكود قديم، فالـ agents مش واصلين للنت. اعمل له restart: وقّفه وبعدين npm run online."));
        statusEl.textContent=L("Brain needs a restart on the Mac (old version running).","الـ brain محتاج restart على الماك.");},1500);
      // the online door: loader, then the owner stage or the partner journey, with no code screen (31-journey.js)
      if(w.online&&w.journey){if(!w.authed&&TOKEN){TOKEN=null;try{sessionStorage.removeItem("cerebro.t");try{localStorage.removeItem("cerebro.t");}catch(_){}}catch(e){}}return journey(w,keyInLink);}
      if(w.authed)return connect();
      if(TOKEN){TOKEN=null;try{sessionStorage.removeItem("cerebro.t");try{localStorage.removeItem("cerebro.t");}catch(_){}}catch(e){}}
      if(w.online){$("gtxt").textContent=L("Enter your Hamza key. It is shown in the Terminal window on the Mac when the brain starts online.","اكتب مفتاح همزة. هتلاقيه في شباك الـ Terminal على الماك لما الـ brain يشتغل online.");
        $("gcode").setAttribute("inputmode","text");$("gcode").setAttribute("maxlength","40");$("gcode").placeholder="XXXXX-XXXXX-XXXXX-XXXXX";$("gcode").classList.add("key");}
      $("gate").classList.add("show");
      if(keyInLink){$("gcode").value=keyInLink;sendCode();}else $("gcode").focus();
    }).catch(function(){connect();});
  }
  function sendCode(){var c=$("gcode").value.trim();if(!c)return;$("gerr").textContent="";var word=MODE==="online"?"key":"code";
    fetch("/auth?code="+encodeURIComponent(c),{cache:"no-store",credentials:"include"}).then(function(r){
      if(r.status===200||r.status===204){return (r.status===200?r.json():Promise.resolve({})).then(function(j){
        if(j&&j.token){TOKEN=j.token;try{sessionStorage.setItem("cerebro.t",TOKEN);try{localStorage.setItem("cerebro.t",TOKEN);}catch(_){}}catch(e){}}
        $("gcode").value="";$("gate").classList.remove("show");connect();});}
      if(r.status===429)return r.text().then(function(t){$("gerr").textContent=t||"Too many tries. Wait a minute and try again.";});
      if(r.status===404){$("gerr").textContent="Sharing is off on the Mac. Run: npm run share";return;}
      $("gerr").textContent="That "+word+" is not right.";
    }).catch(function(){$("gerr").textContent="Cannot reach the Mac. Is it awake, with the brain running?";});}
  


/* 20-prd-intake.js */
  /* ================= v1.16 PRD INTAKE ================= */
  // Tarek attaches a PRD here. The text is read in this browser, saved on the Mac, Hamza reads it and asks his questions,
  // then Hamza hands it with Tarek's answers to Karsa (give_task with no agent).
  var PRD=null,prdTold=null;
  function loadJs(src){return new Promise(function(res,rej){var s=document.createElement("script");s.src=src;s.onload=res;s.onerror=function(){rej(new Error("Could not load "+src));};document.head.append(s);});}
  function readAs(f,how){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(r.result);};r.onerror=function(){rej(new Error("Could not read the file"));};r[how](f);});}
  function b64(buf){var b=new Uint8Array(buf),s="",i;for(i=0;i<b.length;i+=32768)s+=String.fromCharCode.apply(null,b.subarray(i,i+32768));return btoa(s);}
  function prdText(f){var n=f.name.toLowerCase();
    if(/\.(md|markdown|txt)$/.test(n)||/^text\//.test(f.type))return readAs(f,"readAsText").then(function(t){return {text:t,pages:null,buf:null};});
    if(/\.docx$/.test(n))return readAs(f,"readAsArrayBuffer").then(function(buf){return (window.mammoth?Promise.resolve():loadJs("vendor/mammoth.browser.min.js")).then(function(){return mammoth.extractRawText({arrayBuffer:buf});}).then(function(r){return {text:r.value,pages:null,buf:buf};});});
    if(/\.pdf$/.test(n)||f.type==="application/pdf")return readAs(f,"readAsArrayBuffer").then(function(buf){return (window.pdfjsLib?Promise.resolve():loadJs("vendor/pdf.min.js")).then(function(){
        pdfjsLib.GlobalWorkerOptions.workerSrc=withT("vendor/pdf.worker.min.js");
        return pdfjsLib.getDocument({data:new Uint8Array(buf.slice(0))}).promise;}).then(function(doc){var out=[],p=Promise.resolve();
        for(var i=1;i<=doc.numPages;i++)(function(i){p=p.then(function(){$("prdst").textContent=L("reading page ","بيقرا صفحة ")+i+L(" of "," من ")+doc.numPages;return doc.getPage(i);}).then(function(pg){return pg.getTextContent();}).then(function(tc){
          var line="",last=null;tc.items.forEach(function(it){if(last!==null&&Math.abs(it.transform[5]-last)>2){out.push(line);line="";}line+=it.str+(it.hasEOL?"\n":"");last=it.transform[5];});out.push(line,"\n[page "+i+"]\n");});})(i);
        return p.then(function(){return {text:out.map(prdFixRtl).join("\n").replace(/\n{3,}/g,"\n\n"),pages:doc.numPages,buf:buf};});});});
    return Promise.reject(new Error(L("Attach a PDF, Word (.docx), Markdown or text file.","ارفع PDF أو Word (.docx) أو Markdown أو text.")));}
  // Arabic in many PDFs comes out in visual order with presentation forms: put it back in reading order.
  function prdFixRtl(line){if(!/[\uFB50-\uFDFF\uFE70-\uFEFF]/.test(line))return line;
    var r=Array.from(line).reverse().join("").normalize("NFKC");
    return r.replace(/[A-Za-z0-9][A-Za-z0-9 .,:%&'’\/+\-–]*[A-Za-z0-9%]|[A-Za-z0-9]/g,function(m){return Array.from(m).reverse().join("");}).replace(/[()\[\]]/g,function(c){return {"(":")",")":"(","[":"]","]":"["}[c];});}
  function prdAttach(f){if(!f)return;
    if(f.size>15*1024*1024){toast(L("That file is over 15 MB. Attach a lighter export.","الملف أكبر من 15 ميجا. ابعت نسخة أخف."));return;}
    if(!ws||ws.readyState!==1){toast(L("Not connected to the brain yet. Try again in a moment.","لسه مش متوصل بالـ brain. جرب كمان شوية."));return;}
    var c=$("prdchip");c.className="show reading";$("prdname").textContent=f.name;$("prdst").textContent=L("reading...","بيقرا...");
    prdText(f).then(function(r){var text=String(r.text||"").trim();
      if(text.replace(/\s/g,"").length<40)throw new Error(L("No readable text in that file. If it is a scanned PDF, export it with text or attach the Word file.","مفيش نص يتقري في الملف. لو PDF متصوّر، صدّره بنص أو ابعت ملف الـ Word."));
      var msg={type:"intake_prd",name:f.name,text:text,pages:r.pages};if(r.buf&&r.buf.byteLength<=15*1024*1024)msg.data=b64(r.buf);
      send(msg);$("prdst").textContent=L("saving on the Mac...","بيتحفظ على الماك...");})
    .catch(function(e){c.classList.remove("reading");if(PRD)onIntake(PRD);else c.className="";toast(L("PRD: ","الـ PRD: ")+(e&&e.message||e));});}
  function onIntake(i){var c=$("prdchip"),prev=PRD;PRD=i||null;var changed=!prev||!i||prev.id!==i.id||!!prev.handed!==!!i.handed;
    if(!i){c.className="";prdTold=null;return;}
    c.className="show"+(i.handed?" handed":"");$("prdname").textContent=i.name;
    $("prdst").textContent=i.handed?L("with Karsa","مع Karsa"):((i.pages?i.pages+L(" pages · "," صفحة · "):"")+Math.round(i.chars/1000)+L("k characters · Hamza asks first","k حرف · همزة يسأل الأول"));
    $("prdtalk").style.display=i.handed?"none":"";
    if(!changed||(!prev&&i.handed))return;
    if(!i.handed){if(HZ.conv)prdTellHamza();else if(prdTold!==i.id)toast(L("PRD saved. Press Talk to Hamza: he asks his questions, then hands it to Karsa.","الـ PRD اتحفظ. دوس كلّم همزة: هيسألك أسئلته وبعدين يسلّمه لـ Karsa."));}
    else toast(L("The PRD is with Karsa. Watch him pick the team.","الـ PRD مع Karsa دلوقتي. شوفه وهو بيختار الفريق."));}
  function prdTellHamza(){if(!PRD||PRD.handed||!HZ.conv||prdTold===PRD.id)return;prdTold=PRD.id;
    try{HZ.conv.sendContextualUpdate("Tarek just attached a PRD on the Hamza stage: \""+PRD.name+"\""+(PRD.pages?" ("+PRD.pages+" pages)":"")+". Call cerebro_read_prd to read it (part 0 first, then more parts if needed). "+
      "Then, before anything goes to Karsa: tell him in one Masri line what you understood, and ask only the questions whose answers change the work (objective, audience, what is locked, deadline, what done looks like), one at a time. "+
      "When he says go, call cerebro_give_task with no agent, and put his answers in the task text. The PRD itself is attached to Karsa automatically.");
      hzAct(L("Hamza is reading the PRD: ","همزة بيقرا الـ PRD: ")+PRD.name);}catch(e){prdTold=null;}}
  $("prdb").onclick=function(e){e.stopPropagation();userInput();$("prdfile").click();};
  $("prdfile").onchange=function(){var f=this.files&&this.files[0];this.value="";prdAttach(f);};
  $("prdx").onclick=function(){send({type:"intake_clear"});};
  $("prdtalk").onclick=function(e){e.stopPropagation();userInput();if(HZ.conv)prdTellHamza();else hzStart();};
  (function(){var depth=0,dz=$("prddrop");function has(e){return e.dataTransfer&&Array.prototype.indexOf.call(e.dataTransfer.types||[],"Files")>=0;}
    addEventListener("dragenter",function(e){if(!has(e))return;e.preventDefault();depth++;dz.classList.add("show");});
    addEventListener("dragover",function(e){if(has(e))e.preventDefault();});
    addEventListener("dragleave",function(e){if(!has(e))return;depth=Math.max(0,depth-1);if(!depth)dz.classList.remove("show");});
    addEventListener("drop",function(e){if(!has(e))return;e.preventDefault();depth=0;dz.classList.remove("show");prdAttach(e.dataTransfer.files[0]);});})();
  window.__cerebro=window.__cerebro||{};window.__cerebro.prdAttach=prdAttach;window.__cerebro.prd=function(){return PRD;};
  applyLang();
  $("hz").onclick=function(e){e.stopPropagation();userInput();hzToggle();};
  $("gbtn").onclick=sendCode;$("gcode").addEventListener("keydown",function(e){if(e.key==="Enter")sendCode();e.stopPropagation();});
  gate();

/* 21-refs.js */
  /* ================= v1.21 REFERENCES: Bolbol scouts live, Tarek swipes, the board locks into the PRD, Banna builds ================= */
  var REFS={q:"",deck:[],kept:[],board:null,busy:false};
  function refsOpen(on){var b=document.body;if(on===undefined)on=!b.classList.contains("refson");b.classList.toggle("refson",on);if(!on)b.classList.remove("refsfull");
    $("refs").setAttribute("aria-hidden",on?"false":"true");if(on){closeCard();$("dock").classList.add("off");setTimeout(function(){if(!REFS.deck.length)try{$("refin").focus({preventScroll:true});}catch(e){}},350);}}
  $("refsb").onclick=function(){userInput();refsOpen();};
  $("refsx").onclick=function(){refsOpen(false);};
  $("refsfull").onclick=function(){var f=document.body.classList.toggle("refsfull");$("refsfull").textContent=f?L("Side panel","جنب"):L("Expand","كبّر");};
  $("refq").onsubmit=function(ev){ev.preventDefault();var q=$("refin").value.trim();if(!q)return;refsScout(q);};
  function refsScout(q,src){REFS.q=q;REFS.deck=[];REFS.busy=true;refsDraw();refsOpen(true);$("refin").value=q;
    $("refst").textContent=L("Bolbol is scouting: ","بلال بيدوّر: ")+q;
    send({type:"refs_scout",query:q,sources:src||{open:$("refopen").checked,award:$("refaward").checked}});}
  function refImg(it){return it.img?(/^data:/.test(it.img)?it.img:withT(BASE+it.img)):"";}
  function refsDraw(){
    var st=$("refstack");st.innerHTML="";
    REFS.deck.slice(0,3).reverse().forEach(function(it,ri,arr){var depth=arr.length-1-ri,c=document.createElement("article");c.className="rc"+(depth===1?" back1":depth===2?" back2":"");
      c.innerHTML='<div class="im"></div><span class="stamp k">KEEP</span><span class="stamp d">DROP</span><span class="stamp o">OPEN</span><div class="meta"><span class="src"></span><span class="tt"></span><span class="why"></span><a class="ln" target="_blank" rel="noopener noreferrer"></a></div>';
      var im=refImg(it);if(im)c.querySelector(".im").style.backgroundImage='url("'+im.replace(/"/g,"%22")+'")';
      c.querySelector(".src").textContent=(it.source||"web")+(it.year?" · "+it.year:"");c.querySelector(".tt").textContent=it.title||"";c.querySelector(".why").textContent=it.why||"";
      var a=c.querySelector(".ln");a.href=it.url||"#";a.textContent=(it.url||"").replace(/^https?:\/\/(www\.)?/,"").slice(0,80);
      if(depth===0)swipeable(c,it);st.append(c);});
    var n=REFS.deck.length;$("refctl").style.visibility=n?"visible":"hidden";
    if(!n&&!REFS.busy&&REFS.q)$("refst").textContent=REFS.kept.length?L("Deck finished. Lock the board when you are happy.","خلصنا. اقفل البورد لما تكون مرتاح."):L("No more references. Try another description.","مفيش تاني. جرّب وصف تاني.");
    var ks=$("refstrip");ks.innerHTML="";REFS.kept.forEach(function(it,i){var k=document.createElement("div");k.className="k";k.title=it.title||"";var im=refImg(it);if(im)k.style.backgroundImage='url("'+im.replace(/"/g,"%22")+'")';
      var x=document.createElement("button");x.type="button";x.textContent="×";x.setAttribute("aria-label","Remove "+(it.title||"reference"));x.onclick=function(){REFS.kept.splice(i,1);REFS.board=null;refsDraw();};k.append(x);ks.append(k);});
    $("refcount").textContent=REFS.kept.length+L(" kept"," محفوظ");$("reflock").disabled=!REFS.kept.length;$("refbuild").disabled=!REFS.board;
    $("reflock").textContent=REFS.board?L("Board locked","البورد اتقفل"):L("Lock board for the PRD","اقفل البورد للـ PRD");
  }
  function refsDecide(dir){var it=REFS.deck[0];if(!it)return;var top=$("refstack").lastChild;
    if(dir==="up"){window.open(it.url,"_blank","noopener");if(top)top.style.transform="";return;}
    if(top){top.style.transition="transform .35s ease,opacity .3s ease";top.style.transform="translateX("+(dir==="right"?140:-140)+"%) rotate("+(dir==="right"?18:-18)+"deg)";top.style.opacity="0";}
    if(dir==="right"){REFS.kept.push(it);REFS.board=null;try{chime("BL");}catch(e){}}
    send({type:"refs_decision",id:it.id,keep:dir==="right"});
    setTimeout(function(){REFS.deck.shift();refsDraw();},220);}
  function swipeable(c,it){var x0=0,y0=0,dx=0,dy=0,on=false;
    c.addEventListener("pointerdown",function(e){if(e.target.tagName==="A")return;on=true;x0=e.clientX;y0=e.clientY;dx=dy=0;c.classList.add("drag");c.setPointerCapture(e.pointerId);});
    c.addEventListener("pointermove",function(e){if(!on)return;dx=e.clientX-x0;dy=e.clientY-y0;c.style.transform="translate("+dx+"px,"+dy+"px) rotate("+(dx*.05)+"deg)";
      c.querySelector(".stamp.k").style.opacity=Math.max(0,Math.min(1,dx/90));c.querySelector(".stamp.d").style.opacity=Math.max(0,Math.min(1,-dx/90));c.querySelector(".stamp.o").style.opacity=Math.max(0,Math.min(1,-dy/90-Math.abs(dx)/120));});
    function end(){if(!on)return;on=false;c.classList.remove("drag");var w=c.offsetWidth||300;
      if(dx>w*.28)refsDecide("right");else if(dx<-w*.28)refsDecide("left");else if(dy<-110&&Math.abs(dx)<w*.25){c.style.transform="";refsDecide("up");}
      else{c.style.transform="";c.querySelectorAll(".stamp").forEach(function(s){s.style.opacity=0;});}}
    c.addEventListener("pointerup",end);c.addEventListener("pointercancel",end);}
  $("refyes").onclick=function(){refsDecide("right");};$("refno").onclick=function(){refsDecide("left");};$("reflink").onclick=function(){refsDecide("up");};
  $("reflock").onclick=function(){if(!REFS.kept.length)return;send({type:"refs_lock",query:REFS.q,kept:REFS.kept});$("refst").textContent=L("Locking the board...","بقفل البورد...");};
  $("refbuild").onclick=function(){if(!REFS.board)return;send({type:"refs_build",board:REFS.board});$("refbuild").disabled=true;$("refst").textContent=L("Sent to Banna with the board and the PRD.","اتبعت لبنّا مع البورد والـ PRD.");};
  addEventListener("keydown",function(e){if(!document.body.classList.contains("refson"))return;var t=document.activeElement&&document.activeElement.tagName;if(/INPUT|TEXTAREA|SELECT/.test(t))return;
    if(e.key==="ArrowRight"){e.preventDefault();refsDecide("right");}else if(e.key==="ArrowLeft"){e.preventDefault();refsDecide("left");}else if(e.key==="ArrowUp"){e.preventDefault();refsDecide("up");}
    else if(e.key==="Escape"){refsOpen(false);}},true);
  addEventListener("keydown",function(e){var t=document.activeElement&&document.activeElement.tagName;if(/INPUT|TEXTAREA|SELECT/.test(t))return;if((e.key==="f"||e.key==="F")&&!e.metaKey&&!e.ctrlKey){refsOpen();}});
  function onRefs(e){
    if(e.type==="refs_start"){REFS.q=e.query;REFS.busy=true;$("refin").value=e.query;$("refst").textContent=L("Bolbol is scouting: ","بلال بيدوّر: ")+e.query;try{packet("BL",false);setState("BL","working","Scouting references: "+e.query);}catch(_){} }
    if(e.type==="refs_item"&&e.item){REFS.deck.push(e.item);if(REFS.deck.length<=3)refsDraw();else $("refctl").style.visibility="visible";
      $("refst").textContent=L("Bolbol found ","بلال لقى ")+(REFS.deck.length+REFS.kept.length)+L(" · swipe to choose"," · اسحب واختار");}
    if(e.type==="refs_done"){REFS.busy=false;try{setState("BL","done","Scouted "+e.count+" references for: "+REFS.q);packet("BL",true);}catch(_){}refsDraw();
      if(!e.count)$("refst").textContent=L("Bolbol found nothing he could stand behind. Try a sharper description.","بلال ملقاش حاجة مقنعة. جرّب وصف أوضح.");}
    if(e.type==="refs_failed"){REFS.busy=false;$("refst").textContent=L("Scout stopped: ","البحث وقف: ")+e.message;try{setState("BL","blocked","Scout stopped: "+e.message);}catch(_){}refsDraw();}
    if(e.type==="refs_locked"){REFS.board=e.board;$("refst").textContent=L("Board locked: ","البورد اتقفل: ")+e.count+L(" references saved for the PRD."," مرجع اتحفظ للـ PRD.");refsDraw();toast(L("Reference board locked","البورد اتقفل"));}
    if(e.type==="refs_build_started"){toast(L("Banna is building from the board and the PRD","بنّا بيبني من البورد والـ PRD"));}
  }
  window.__refs={scout:refsScout,open:refsOpen,state:function(){return REFS;}};

  /* ---------- v1.21 button placement per screen: phones and tablets move the extra buttons into More ---------- */
  (function placeButtons(){
    var more=$("more"),row=more.querySelector(".mrow"),top=$("top"),tog=$("tog");
    var extra=["refsb","prdb","handsb"],tablet=["prdb","handsb"];   // v1.25 Panels stays in the dock on every screen
    function apply(){var w=innerWidth;extra.forEach(function(id){var b=$(id);if(!b||!row)return;
      if(b.closest&&b.closest("#wsA,#wsD,#wsKm"))return;   // v1.35: a control the HUD has taken into its zones stays there; a resize used to pull the camera button back into the old footer
      var inMenu=w<=640||(w<=1100&&tablet.indexOf(id)>=0);
      if(inMenu&&b.parentNode!==row)row.insertBefore(b,row.firstChild);
      if(!inMenu&&b.parentNode!==top)top.insertBefore(b,tog);});}
    apply();addEventListener("resize",function(){clearTimeout(window.__pbT);window.__pbT=setTimeout(apply,120);});
  })();
  /* the status line above the buttons clears itself when nothing needs Tarek */
  (function holdAutoHide(){var t=null;new MutationObserver(function(){clearTimeout(t);if(holdWaiting)return;t=setTimeout(function(){if(!holdWaiting&&!holdBox.classList.contains("waiting"))holdBox.style.display="none";},10000);}).observe(holdTxt,{childList:true,characterData:true,subtree:true});})();
  try{window.__cerebro=window.__cerebro||{};window.__cerebro.open=function(c){openCard(c,"focus");};}catch(e){}
  /* ---------- v1.21 live feed into the Hamza call: starts, real steps (throttled), results, files ---------- */
  var HZF={last:{},q:[],t:null};
  function hzFeed(e){try{if(!HZ.conv||!e||!e.type)return;var name=e.agent||(nodes[e.code]&&nodes[e.code].agent.name)||e.code,line=null,now=Date.now();
    if(e.type==="start"&&e.chainId&&String(e.chainId).indexOf("ROLL-")===0)return;
    if(e.type==="start")line=name+" started: "+String(e.task||"").slice(0,160);
    else if(e.type==="working"&&e.step&&now-(HZF.last[e.code]||0)>20000){HZF.last[e.code]=now;line=name+" — "+String(e.peek||"").slice(0,140);}
    else if(e.type==="file")line=name+" wrote a file: "+e.path;
    else if(e.type==="done")line=name+" finished. First lines of the result: "+String(e.output||"").replace(/\s+/g," ").slice(0,300);
    else if(e.type==="blocked")line=name+" is blocked: "+String(e.message||"").slice(0,200);
    else if(e.type==="chain_stopped")line="The work stopped"+(e.message?": "+String(e.message).slice(0,240):" at step "+e.atStep+".");
    else if(e.type==="refs_done")line="Bolbol found "+e.count+" references; they are on the stage for Tarek to swipe.";
    else if(e.type==="refs_locked")line="Tarek locked a reference board with "+e.count+" references.";
    if(!line)return;HZF.q.push(line);clearTimeout(HZF.t);HZF.t=setTimeout(function(){var msg=HZF.q.splice(0).join("\n");if(!msg||!HZ.conv)return;
      HZ.conv.sendContextualUpdate("LIVE TEAM UPDATE (from the Hamza stage, real events):\n"+msg+"\nTell Tarek the important parts briefly at the next natural pause: who did what and what they found. Do not invent details beyond these lines; use task_result for the full answer.");},1500);}catch(_){}}
  try{window.__cerebro.world=function(w){applyWorld(w);};}catch(e){}

/* 22-media-widgets.js */
  /* ================= v1.22 MEDIA WIDGETS =================
     Two widgets on the left, each with its own layout:
       SHOWREEL (portfolio/NOJARA): cinema player + thumbnail strip, auto-advances film to film.
       TAREK     (portfolio/Tarek):  portrait frame + inspector + story bars, auto-swipes.
     Movable (drag the header, double-click it to put it back), minimise, hide (bring back from More),
     play opens the full-screen player. Hamza and the brain drive every widget through hamzaWidget() (23-hq-panels.js). */
  var MWDEF={pfw:{ch:"NOJARA",ms:9000,label:"الإذاعة والتلفزيون"},mdw:{ch:"Tarek",ms:6500,label:"المحتوي الشيك"}},MW={},MWFS={id:null,i:0};
  var IC={film:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4"/></svg>',
    me:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c1.3-3.6 4.2-5.4 7.5-5.4s6.2 1.8 7.5 5.4"/></svg>',
    play:'<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>',
    fs:'<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    min:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 12h12"/></svg>',
    max:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 15l6-6 6 6"/></svg>',
    x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg>'};
  function mwUrl(u){return u?withT(BASE+u):"";}
  function mwPoster(it){return it.poster?mwUrl(it.poster):(it.kind==="image"?mwUrl(it.url):"");}
  function mwTime(s){if(!s&&s!==0)return "";s=Math.round(s);return ("0"+Math.floor(s/60)).slice(-2)+":"+("0"+s%60).slice(-2);}
    function mwIsSheet(){return innerWidth<=640||(innerWidth<=1100&&innerHeight>innerWidth);}

  function mwRail(){var r=document.getElementById("mwrail");if(r)return r;r=document.createElement("div");r.id="mwrail";r.setAttribute("role","group");r.setAttribute("aria-label","Media");document.body.append(r);return r;}
  function mwBuild(id){
    var d=MWDEF[id],el=document.createElement("section"),reel=id==="pfw";
    el.id=id;el.className="mw "+(reel?"mw-reel":"mw-insp");el.setAttribute("aria-label",reel?"الإذاعة والتلفزيون":"المحتوي الشيك");
    // v1.25 one full-bleed frame: the media fills it, plays muted by itself and moves on; no names, types or durations
    el.innerHTML='<header class="mwh"><span class="ic">'+(reel?IC.film:IC.me)+'</span><div class="tt"><b dir="rtl">'+(reel?"الإذاعة والتلفزيون":"المحتوي الشيك")+'</b><span class="sub">'+(reel?"NOJARA":"Tarek")+'</span></div>'+
        '<button type="button" class="mwb ex" title="'+L("Expand","كبّر")+'" aria-pressed="false">'+IC.fs+'</button><button type="button" class="mwb mn" title="'+L("Minimise","صغّر")+'">'+IC.min+'</button><button type="button" class="mwb x" title="'+L("Hide (bring it back from Panels)","اخفي (رجّعها من اللوحات)")+'">'+IC.x+'</button></header>'+
      '<div class="mwbody"><div class="scr" role="button" tabindex="0" aria-label="'+L("Play full screen","شغّل على الشاشة كلها")+'"><div class="slides"></div><div class="seg" aria-hidden="true"></div></div></div>';
    mwRail().append(el);   // Phase 0: both panels live in one fixed viewport rail, never inside the Workspace
    ["wheel","touchstart","touchmove","pointerdown","pointermove","pointerup","mousedown"].forEach(function(ev){el.addEventListener(ev,function(e){e.stopPropagation();},{passive:true});});   // never reach the 3D canvas
    var st=(lsGet("cerebro.mw")||{})[id]||{};
    var w=MW[id]={id:id,el:el,items:[],i:0,sig:"",hidden:st.p21?!!st.hidden:true   /* v2.1: the Tarek media panel (33-media-panels.js) replaces the docked Tarek widget; it stays available from Panels */,min:id==="mdw"?false:(st.p0?!!st.min:false),moved:false,x:null,y:null,paused:false,hover:false,t:null,t0:0,ms:d.ms,sheet:false,autoMin:false,audioUnlocked:false};
    el.querySelector(".mn").onclick=function(){mwMin(id,!w.min);};
    el.querySelector(".ex").onclick=function(){mwBig(id,!w.big);};
    el.querySelector(".x").onclick=function(){mwShow(id,false);};
    el.querySelector(".scr").addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();mwFs(id,w.i,true);}});
    el.addEventListener("pointerenter",function(e){if(e.pointerType==="mouse"){w.hover=true;mwPause(id);}});
    el.addEventListener("pointerleave",function(e){if(e.pointerType==="mouse"){w.hover=false;mwSched(id);}});
    // swipe the media left / right
    var sw=el.querySelector(".scr"),sx=null;
    sw.addEventListener("pointerdown",function(e){if(e.target.closest("button"))return;sx={x:e.clientX,y:e.clientY};});
    sw.addEventListener("pointerup",function(e){if(!sx)return;var dx=e.clientX-sx.x,dy=e.clientY-sx.y;sx=null;
      if(Math.abs(dx)>36&&Math.abs(dx)>Math.abs(dy))mwGo(id,w.i+(dx<0?1:-1),true);else if(Math.abs(dx)<8&&Math.abs(dy)<8)mwFs(id,w.i,true);});
    mwDrag(w);
    return w;
  }

  function mwDrag(w){var h=w.el.querySelector(".mwh"),d=null;return;   // Phase 0: docked in the rail, not draggable
    h.addEventListener("pointerdown",function(e){if(e.button!==0||e.target.closest("button")||w.sheet)return;var r=w.el.getBoundingClientRect();
      d={dx:e.clientX-r.left,dy:e.clientY-r.top,x0:e.clientX,y0:e.clientY,on:false};h.setPointerCapture(e.pointerId);});
    h.addEventListener("pointermove",function(e){if(!d)return;if(!d.on&&Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<5)return;
      if(!d.on){d.on=true;w.el.classList.add("grab");}w.moved=true;mwPlace(w,e.clientX-d.dx,e.clientY-d.dy);userInput();});
    h.addEventListener("pointerup",function(){if(d&&d.on){w.el.classList.remove("grab");mwSave();mwLayout();}d=null;});
    h.addEventListener("dblclick",function(e){if(e.target.closest("button"))return;w.moved=false;w.x=w.y=null;mwSave();mwLayout();});}
  function mwPlace(w,x,y){var r=w.el.getBoundingClientRect();x=Math.max(4,Math.min(innerWidth-Math.min(r.width,140),x));y=Math.max(4,Math.min(innerHeight-48,y));
    w.x=x;w.y=y;w.el.style.left=x+"px";w.el.style.top=y+"px";}
  function mwSave(){var o={};Object.keys(MW).forEach(function(id){var w=MW[id];o[id]={p0:1,p21:1,hidden:w.hidden,min:w.min,x:null,y:null};});lsSet("cerebro.mw",o);}

  /* ---------- content ---------- */
  function mwOverview(ch){ch=ch||{};Object.keys(MWDEF).forEach(function(id){var w=MW[id]||mwBuild(id),c=ch[MWDEF[id].ch]||{items:[],missing:true};
    var items=(c.items||[]).slice(0,40),sig=JSON.stringify(items.map(function(x){return [x.url,x.poster,x.web,x.dur];}));
    if(sig===w.sig)return;var keep=w.items[w.i]&&w.items[w.i].url;w.sig=sig;w.items=items;
    w.i=Math.max(0,items.findIndex(function(x){return x.url===keep;}));mwRender(id);});
    mwMenu();mwLayout();}
  function mwSlide(it,on){var s=document.createElement("div");s.className="sl";var p=mwPoster(it);
    s.innerHTML=p?'<img alt="" decoding="async" loading="lazy">':'<div class="ph">'+(it.kind==="video"?"VIDEO":"IMAGE")+'</div>';
    if(p)s.querySelector("img").src=p;return s;}
  function mwRender(id){var w=MW[id],el=w.el,reel=id==="pfw",n=w.items.length;
    var body=el.querySelector(".mwbody"),sl=el.querySelector(".slides");
    body.classList.toggle("none",!n);var em=body.querySelector(".empty");
    if(!n){if(!em){em=document.createElement("div");em.className="empty";body.prepend(em);}
      em.textContent=reel?L("No films yet. Drop videos or images into portfolio/NOJARA in the Hamza folder on the Mac; they appear here by themselves.","لسه مفيش أفلام. حط فيديوهات أو صور في portfolio/NOJARA في فولدر همزة على الماك."):L("Nothing yet. Drop your videos or photos into portfolio/Tarek in the Hamza folder on the Mac.","لسه مفيش حاجة. حط الفيديوهات أو الصور في portfolio/Tarek على الماك.");
      Array.prototype.forEach.call(body.children,function(c){if(c!==em)c.style.display="none";});return;}
    if(em)em.remove();Array.prototype.forEach.call(body.children,function(c){c.style.display="";});
    sl.innerHTML="";w.items.forEach(function(it){sl.append(mwSlide(it));});
    var sg=el.querySelector(".seg");sg.innerHTML="";w.items.forEach(function(){var i=document.createElement("i");i.innerHTML="<u></u>";sg.append(i);});
    mwGo(id,w.i,false,true);}
  function mwGo(id,i,user,force){var w=MW[id],n=w.items.length;if(!n)return;i=((i%n)+n)%n;w.i=i;var el=w.el,it=w.items[i];
    var sls=el.querySelectorAll(".sl");    Array.prototype.forEach.call(sls,function(s,k){var was=s.classList.contains("on");s.classList.toggle("on",k===i);s.classList.toggle("out",was&&k!==i);
      var v=s.querySelector("video");if((k!==i||w.hidden||w.min)&&v){v.pause();v.remove();}});
    // Tarek's visible panel tries audible inline autoplay; browser policy failures retry on the next user gesture.
    var cur=sls[i];if(cur&&it.kind==="video"&&!w.hidden&&!w.min&&!cur.querySelector("video")){var v=document.createElement("video"),tarek=id==="mdw";v.muted=tarek?!soundOn:true;v.defaultMuted=v.muted;v.autoplay=true;v.playsInline=true;
      if(v.muted)v.setAttribute("muted","");v.setAttribute("autoplay","");v.setAttribute("playsinline","");v.setAttribute("webkit-playsinline","");v.loop=n<2;
      v.preload="auto";v.src=mwUrl(it.web||it.url);if(it.poster)v.poster=mwUrl(it.poster);
      v.onplay=function(){if(tarek)w.el.classList.remove("audio-blocked");};v.onerror=function(){if(tarek)w.el.classList.add("audio-blocked");};
      v.onended=function(){if(n>1&&!w.paused&&!w.hover&&MW[id].i===i)mwGo(id,i+1);};
      cur.append(v);var pp=v.play();if(pp&&pp.catch)pp.catch(function(){if(tarek)w.el.classList.add("audio-blocked");mwMutedPlay(v);});   // 26 Nov: a refused audible start plays muted at once; sound comes back on the next tap (mwAudioResume)
      mwWatch(v,id,i);}
    Array.prototype.forEach.call(el.querySelectorAll(".seg i"),function(s,k){s.classList.toggle("done",k<i);var u=s.querySelector("u");u.style.transition="none";u.style.width=k<i?"100%":"0";});
    if(user){w.paused=true;clearTimeout(w.rt);w.rt=setTimeout(function(){w.paused=false;mwSched(id);},12000);userInput();}
    mwSched(id);}
  /* 26 Nov 2026 fix: a panel never stays frozen. Refused sound: play muted. Still not playing after 3 s (slow link, a stalled load): reload once, muted. */
  function mwMutedPlay(v){try{v.muted=true;v.defaultMuted=true;v.setAttribute("muted","");var q=v.play();if(q&&q.catch)q.catch(function(){});}catch(_){}}
  function mwWatch(v,id,i){var tries=0;var chk=function(){var w=MW[id];if(!v.isConnected||!w||w.hidden||w.min||MW[id].i!==i||w.paused)return;
      if(!v.paused&&v.readyState>=2)return;if(tries++>=2){w.el.classList.add("audio-blocked");return;}
      try{if(v.readyState<2){var t=v.currentTime;v.load();if(t)v.currentTime=t;}}catch(_){}mwMutedPlay(v);setTimeout(chk,3000);};
    setTimeout(chk,3000);}
  function mwBarEl(w){return w.el.querySelectorAll(".seg i u")[w.i];}
  function mwPause(id){var w=MW[id];clearTimeout(w.t);var u=mwBarEl(w);if(u){var cw=getComputedStyle(u).width;u.style.transition="none";u.style.width=cw;}}
  function mwSched(id){var w=MW[id];clearTimeout(w.t);var u=mwBarEl(w);
    if(!w.items.length||w.hidden||w.min||w.paused||w.hover||MWFS.id||w.el.classList.contains("nofit")||document.hidden){return;}
    var it=w.items[w.i],ms=it.kind==="video"?(it.dur?Math.max(4000,Math.min(60000,it.dur*1000+400)):20000):w.ms;if(w.items.length<2)ms=0;
    if(u){u.style.transition="none";u.style.width="0";u.offsetWidth;if(ms){u.style.transition="width "+ms+"ms linear";u.style.width="100%";}}
    if(ms)w.t=setTimeout(function(){mwGo(id,w.i+1);},ms);}
  document.addEventListener("visibilitychange",function(){Object.keys(MW).forEach(function(id){document.hidden?mwPause(id):mwSched(id);});});

  /* ---------- show / hide / minimise ---------- */
  function mwShow(id,on){var w=MW[id];if(!w)return;
    w.hidden=!on;w.sheetOpen=on;   // Phase 0: same rule on every screen size, the rail docks both panels
    if(on&&w.min)w.min=false;mwSave();mwMenu();mwLayout();mwGo(id,w.i);}
  function mwAudioResume(){var w=MW.mdw;if(!w)return;w.audioUnlocked=true;
    var full=$("mwfs"),v=MWFS.id==="mdw"&&full?full.querySelector("video"):null;
    if(!v)v=w.el.querySelector("video");if(!v)return;
    v.muted=!soundOn;v.defaultMuted=v.muted;if(!v.muted)v.removeAttribute("muted");
    var p=v.play();if(p&&p.catch)p.catch(function(){w.el.classList.add("audio-blocked");});}
  function mwAudioSetMuted(muted){var w=MW.mdw,v=w&&w.el.querySelector("video"),full=$("mwfs"),fv=MWFS.id==="mdw"&&full?full.querySelector("video"):null;
    [v,fv].forEach(function(media){if(!media)return;var wasMuted=media.muted;media.muted=!!muted;media.defaultMuted=media.muted;
      if(!media.muted)media.removeAttribute("muted");else media.setAttribute("muted","");
      if(wasMuted&&!media.muted&&media.paused&&!(MWFS.id==="mdw"&&media===v)){var p=media.play();if(p&&p.catch)p.catch(function(){if(w)w.el.classList.add("audio-blocked");});}});}
  try{window.CerebroTarekMediaUnlock=mwAudioResume;window.CerebroTarekMediaSetMuted=mwAudioSetMuted;}catch(e){}
  function mwMin(id,on){var w=MW[id];w.min=on;w.autoMin=false;mwSave();mwLayout();if(!on)mwGo(id,w.i);else mwPause(id);}
  function mwMenu(){try{hqLauncherSync();}catch(e){}}   // v1.25 widgets are switched from the one Panels launcher, not the menu

  /* ---------- layout: a column under LIVE on wide screens, one sheet at a time on iPad portrait and phone ---------- */
  function mwVis(el){if(!el)return false;var cs=getComputedStyle(el);if(cs.display==="none"||cs.visibility==="hidden"||+cs.opacity<.05)return false;var r=el.getBoundingClientRect();return r.height>4&&r.width>4;}
  // v1.26 expand: the widget grows to a large floating frame in the middle of the screen, and back
  function mwBig(id,on){var w=MW[id];if(!w)return;w.big=!!on;if(on){w.min=false;w.el.classList.remove("min");}w.el.classList.toggle("big",w.big);
    var b=w.el.querySelector(".ex");if(b){b.setAttribute("aria-pressed",w.big?"true":"false");b.title=w.big?L("Back to size","رجّع الحجم"):L("Expand","كبّر");}
    if(w.big){Object.keys(MW).forEach(function(k){if(k!==id&&MW[k].big)mwBig(k,false);});w.el.style.zIndex=47;}else w.el.style.zIndex="";}
  function mwLayout(){var ids=Object.keys(MW);if(!ids.length)return;var sheet=mwIsSheet(),cs=getComputedStyle(document.documentElement);
    var E=parseFloat(cs.getPropertyValue("--e"))||16,band=parseFloat(cs.getPropertyValue("--band"))||70,barh=(parseFloat(cs.getPropertyValue("--pill"))||46)+E+14;
    var anySheet=false;
    ids.forEach(function(id){var w=MW[id],el=w.el;w.sheet=sheet;el.classList.toggle("sheet",sheet);el.classList.remove("nofit");
      el.classList.toggle("off",!!w.hidden);el.classList.toggle("min",!!w.min);el.style.left=el.style.top="";});   // Phase 0: the CSS rail places them; no inline coordinates
    document.body.classList.toggle("mwsheet",false);
    ids.forEach(function(id){if(MW[id].autoMin)MW[id].autoMin=false;mwSched(id);});return;
    var live=$("live"),hz=$("hzw"),top=band,left=E;
    if(mwVis(live)&&!live.classList.contains("moved")){var lr=live.getBoundingClientRect();top=lr.bottom+12;left=lr.left;}
    var limit=innerHeight-barh-10;if((hz.classList.contains("show")&&getComputedStyle(hz).display!=="none"||mwVis(hz))&&!hz.classList.contains("moved")){var hr=hz.getBoundingClientRect();if(hr.left<left+360)limit=Math.min(limit,hr.top-12);}
    ids.forEach(function(id){var w=MW[id],el=w.el;if(w.hidden||(w.moved&&w.x!=null))return;
      el.style.left=left+"px";el.style.top=top+"px";
      if(w.autoMin&&!w.min){w.autoMin=false;}
      el.classList.toggle("min",w.min);var h=el.offsetHeight;
      if(top+h>limit&&!w.min){el.classList.add("min");w.autoMin=true;h=el.offsetHeight;}
      if(top+h>limit){el.classList.add("nofit");mwPause(id);return;}
      top+=h+12;});
    ids.forEach(function(id){var w=MW[id];if(w.autoMin)mwPause(id);else mwSched(id);});}
  var mwLT=null,mwLT2=null;function mwRelayout(){clearTimeout(mwLT);clearTimeout(mwLT2);mwLT=setTimeout(mwLayout,80);mwLT2=setTimeout(mwLayout,480);}   // second pass: panels that fade in are measured once they are visible
  addEventListener("resize",mwRelayout);
  try{var mwRO=new ResizeObserver(mwRelayout);["live","hzw"].forEach(function(k){if($(k))mwRO.observe($(k));});}catch(e){}
  try{var mwMO=new MutationObserver(mwRelayout);["live","hzw"].forEach(function(k){if($(k))mwMO.observe($(k),{attributes:true,attributeFilter:["class","style"]});});}catch(e){}

  /* ---------- full-screen player ---------- */
  function mwFsEl(){var f=$("mwfs");if(f)return f;f=document.createElement("div");f.id="mwfs";f.setAttribute("role","dialog");f.setAttribute("aria-modal","true");f.setAttribute("aria-label","Player");
    f.innerHTML='<div class="fsb"><div><b class="t"></b><span class="s"></span></div><button type="button" class="snd">Tap for sound</button><button type="button" class="cl">Close</button></div>'+
      '<div class="fsm"></div><button type="button" class="nv pv" aria-label="Previous">&#8249;</button><button type="button" class="nv nx" aria-label="Next">&#8250;</button>';
    document.body.append(f);
    f.querySelector(".cl").onclick=function(){mwFsClose();};
    f.querySelector(".pv").onclick=function(){mwFs(MWFS.id,MWFS.i-1,true);};f.querySelector(".nx").onclick=function(){mwFs(MWFS.id,MWFS.i+1,true);};
    f.querySelector(".snd").onclick=function(){var v=f.querySelector("video");if(v){v.muted=false;v.play().catch(function(){});}f.classList.remove("muted");};
    var it=null;f.addEventListener("pointermove",function(){f.classList.remove("idle");clearTimeout(it);it=setTimeout(function(){f.classList.add("idle");},2600);});
    var sx=null;f.querySelector(".fsm").addEventListener("pointerdown",function(e){sx=e.clientX;});
    f.querySelector(".fsm").addEventListener("pointerup",function(e){if(sx==null)return;var dx=e.clientX-sx;sx=null;if(Math.abs(dx)>60)mwFs(MWFS.id,MWFS.i+(dx<0?1:-1),true);});
    return f;}
  function mwDuck(on){try{if(AC&&master)master.gain.setTargetAtTime(on?0:.55,AC.currentTime,.25);}catch(e){}}
  function mwFs(id,i,user){var w=MW[id];if(!w||!w.items.length)return false;var n=w.items.length;i=((i%n)+n)%n;var it=w.items[i],f=mwFsEl(),m=f.querySelector(".fsm");
    if(id==="mdw"){var dockVideo=w.el.querySelector("video");if(dockVideo)dockVideo.pause();}
    MWFS.id=id;MWFS.i=i;Object.keys(MW).forEach(mwPause);
    f.querySelector(".t").textContent=id==="pfw"?"الإذاعة والتلفزيون":"المحتوي الشيك";f.querySelector(".s").textContent=(i+1)+" / "+n;
    f.querySelectorAll(".nv").forEach(function(b){b.style.display=n>1?"":"none";});
    var old=m.querySelector("video");if(old){old.pause();old.removeAttribute("src");old.load();}m.innerHTML="";f.classList.remove("muted");
    if(it.kind==="video"){var v=document.createElement("video");v.controls=true;v.playsInline=true;v.setAttribute("playsinline","");v.autoplay=true;v.muted=id==="mdw"?!soundOn:false;if(v.muted)v.setAttribute("muted","");v.src=mwUrl(it.web||it.url);if(it.poster)v.poster=mwUrl(it.poster);
      v.onended=function(){if(n>1)mwFs(id,i+1,false);};m.append(v);
      v.play().catch(function(){f.classList.add("muted");v.muted=true;v.setAttribute("muted","");v.play().catch(function(){});});}   // 26 Nov: Tarek's full screen plays muted too when sound is refused; the sound button unmutes
    else{var im=document.createElement("img");im.alt=it.name;im.src=mwUrl(it.url);m.append(im);}
    if(!f.classList.contains("show")){f.classList.add("show");mwDuck(true);
      if(user&&f.requestFullscreen&&!document.fullscreenElement){try{f.requestFullscreen().catch(function(){});}catch(e){}}
      else if(user&&f.webkitRequestFullscreen&&!document.webkitFullscreenElement){try{f.webkitRequestFullscreen();}catch(e){}}}
    mwGo(id,i);if(user)userInput();try{f.querySelector(".cl").focus({preventScroll:true});}catch(e){}return true;}
  function mwFsClose(){var f=$("mwfs");if(!f||!f.classList.contains("show"))return false;var v=f.querySelector("video");if(v){v.pause();v.removeAttribute("src");v.load();}
    f.querySelector(".fsm").innerHTML="";f.classList.remove("show","muted");mwDuck(false);
    MWFS.native=false;try{if(document.fullscreenElement===f)document.exitFullscreen();else if(document.webkitFullscreenElement===f)document.webkitExitFullscreen();}catch(e){}
    var id=MWFS.id;MWFS.id=null;Object.keys(MW).forEach(function(k){mwGo(k,MW[k].i);});if(id==="mdw")mwAudioResume();return true;}
  // leaving the browser's own full screen (Esc, swipe) closes the player too
  ["fullscreenchange","webkitfullscreenchange"].forEach(function(ev){document.addEventListener(ev,function(){var f=$("mwfs"),fe=document.fullscreenElement||document.webkitFullscreenElement;
    if(fe===f)MWFS.native=true;else if(MWFS.native&&f&&f.classList.contains("show")){MWFS.native=false;mwFsClose();}});});
  addEventListener("keydown",function(e){if(!MWFS.id)return;if(e.key==="Escape"){e.stopImmediatePropagation();mwFsClose();}
    else if(e.key==="ArrowRight"){e.stopImmediatePropagation();mwFs(MWFS.id,MWFS.i+1,true);}else if(e.key==="ArrowLeft"){e.stopImmediatePropagation();mwFs(MWFS.id,MWFS.i-1,true);}},true);

  /* ---------- one control door for Hamza, the brain and tests ---------- */
  function mwId(n){n=String(n||"").toLowerCase();if(/^pfw$|showreel|reel|nojara|films?|portfolio|الإذاعة|الاذاعة|التلفزيون|التليفزيون|radio|tv/.test(n))return "pfw";if(/tarek|personal|^me$|mine|39|my media|^media$|المحتوي|المحتوى|الشيك|chic|sheek/.test(n))return "mdw";return null;}
  function mwPick(w,item){if(item==null||item==="")return w.i;var s=String(item).trim().toLowerCase(),k=parseInt(s,10);
    if(!isNaN(k)&&String(k)===s.replace(/^0+(?=\d)/,""))return Math.max(0,Math.min(w.items.length-1,k-1));
    var f=w.items.findIndex(function(x){return String(x.name).toLowerCase()===s;});if(f<0)f=w.items.findIndex(function(x){return String(x.name).toLowerCase().indexOf(s)>=0;});return f<0?w.i:f;}
  function cerebroWidget(name,op,item){name=String(name||"").toLowerCase().trim();op=String(op||"show").toLowerCase().trim().replace(/\s+/g,"_");
    var mpr="";try{mpr=mpVoice(name,op,item);}catch(_){}if(mpr)return mpr;   // 19 Nov 2026: the five separate Media Panels (33-media-panels.js)
    if(name==="all"){var r=[];["pfw","mdw"].forEach(function(id){r.push(cerebroWidget(id==="pfw"?"portfolio":"tarek",op,item));});
      if(op==="hide"){$("live").classList.add("min");$("dock").classList.add("off");try{closeCard();}catch(e){}try{refsOpen(false);}catch(e){}}
      if(op==="show")$("live").classList.remove("min");if(op==="reset")mwResetAll();mwLayout();return "All widgets: "+op+".";}
    var id=mwId(name)||(MW[name]?name:null);
    if(id){var w=MW[id];if(!w)return "That widget is not ready yet.";var lab=id==="pfw"?"الإذاعة والتلفزيون":"المحتوي الشيك";
      if(op==="list")return lab+": "+(w.items.length?w.items.map(function(x,k){return (k+1)+". "+x.name+(x.kind==="video"&&x.dur?" ("+mwTime(x.dur)+")":"");}).join(", "):"no media in the folder yet");
      if(op==="restore"||op==="maximize"||op==="maximise"||op==="unminimize"||op==="unminimise"){mwShow(id,true);mwMin(id,false);mwBig(id,false);return lab+" is restored to its dock.";}   // WS Phase 0: voice "restore the showreel"
      if(op==="show"||op==="open"){mwShow(id,true);return lab+" is open.";}
      if(op==="expand"||op==="enlarge"||op==="big"){mwShow(id,true);mwBig(id,true);return lab+" is expanded.";}
      if(op==="shrink"||op==="collapse"||op==="small"){mwBig(id,false);return lab+" is back to its size.";}
      if(op==="hide"||op==="close"){if(MWFS.id===id)mwFsClose();mwShow(id,false);return lab+" is hidden. Tarek can bring it back from Panels.";}
      if(op==="toggle"){var on=mwIsSheet()?!w.sheetOpen:w.hidden;mwShow(id,on);return lab+(on?" is open.":" is hidden.");}
      if(op==="minimize"||op==="minimise"){mwMin(id,true);return lab+" is minimised.";}
      if(op==="play"||op==="fullscreen"||op==="full_screen"){if(!w.items.length)return lab+" has no media yet.";var k=mwPick(w,item);mwFs(id,k,false);return "Playing "+w.items[k].name+" full screen.";}
      if(op==="next"||op==="prev"||op==="previous"){if(MWFS.id===id){mwFs(id,MWFS.i+(op==="next"?1:-1),false);return "Next one is playing.";}mwGo(id,w.i+(op==="next"?1:-1),true);return lab+": "+(w.items[w.i]||{}).name;}
      if(op==="close_fullscreen"||op==="exit_fullscreen"){mwFsClose();return "Back to the stage.";}
      if(op==="reset"){w.moved=false;w.x=w.y=null;w.hidden=false;w.min=false;mwSave();mwLayout();return lab+" is back in its place.";}
      return "Unknown op "+op+" for "+lab+".";}
    if(name==="live"){if(/hide|minim|close/.test(op))$("live").classList.add("min");else $("live").classList.remove("min");$("livemin").textContent=$("live").classList.contains("min")?L("Show","اظهر"):L("Hide","اخفي");mwLayout();return "LIVE panel: "+op+".";}
    if(name==="hamza"){hzShow(!/hide|minim|close/.test(op));mwLayout();return "Hamza panel: "+op+".";}
    if(name==="work"||name==="dock"){return hamzaWidget("projects",op,item);}
    if(name==="references"||name==="refs"){try{refsOpen(!/hide|close|minim/.test(op));}catch(e){}return "References: "+op+".";}
    if(name==="card"){if(/hide|close/.test(op)){closeCard();return "Agent card closed.";}var c=findCode(item);if(!c)return "Say which agent.";openCard(c,"focus");return "Showing "+nodes[c].agent.name+".";}
    if(op==="close_fullscreen"){mwFsClose();return "Back to the stage.";}
    return "Unknown widget "+name+". Use projects, project, board, crew, insights, brief, calendar, media, viewer, showreel, tarek, live, hamza, references, card or all.";}
  function mwResetAll(){Object.keys(MW).forEach(function(id){var w=MW[id];w.moved=false;w.x=w.y=null;w.hidden=false;w.min=false;});mwSave();mwLayout();}
  try{window.__cerebro=window.__cerebro||{};window.__cerebro.widget=cerebroWidget;window.__cerebro.mw=MW;window.__cerebro.layout=mwLayout;}catch(e){}

  // build both now so they show their empty state before the brain answers
  Object.keys(MWDEF).forEach(function(id){if(!MW[id])mwBuild(id);mwRender(id);});mwMenu();setTimeout(mwLayout,60);

/* 23-hq-panels.js */
  /* ================= v1.23 HAMZA HQ PANELS =================
     Projects, Project page, Task board, Crew, Insights, Morning brief, Calendar, Media player, File viewer.
     Same glass look and behaviour as the media widgets: drag the header (double-click puts it back), minimise, widen, close.
     On iPad portrait and phone each panel is a bottom sheet, one at a time. Swipe sideways to flip tabs, agents and months.
     Tarek and Hamza drive the same panels through hamzaWidget(); Hamza is told what Tarek opens. */
  var HQ={el:{},st:{},z:40,order:[],data:{},rev:-1,busy:{},snap:null,cal:{y:0,m:0,day:null},boardP:"",mediaCh:"all",reqN:0};
  var HQIC={
    projects:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M7.5 9h9M7.5 12.5h9M7.5 16h5"/></svg>',
    project:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 7.5 12 4l8 3.5v9L12 20l-8-3.5z"/><path d="M4 7.5 12 11l8-3.5M12 11v9"/></svg>',
    board:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="9.5" y="4" width="5" height="11" rx="1.5"/><rect x="16" y="4" width="5" height="7" rx="1.5"/></svg>',
    crew:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="9" cy="8.5" r="3"/><circle cx="16.5" cy="9.5" r="2.3"/><path d="M3.5 19c.9-3 3-4.6 5.5-4.6s4.6 1.6 5.5 4.6M14.5 14.9c2.4-.4 4.5.9 5.5 3.6"/></svg>',
    insights:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 19.5h16"/><rect x="5.5" y="11" width="3" height="6" rx="1"/><rect x="10.5" y="7" width="3" height="10" rx="1"/><rect x="15.5" y="4.5" width="3" height="12.5" rx="1"/></svg>',
    brief:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="13" r="4"/><path d="M12 4v2.5M4.5 13H3M21 13h-1.5M6.3 7.3l1.1 1.1M17.7 7.3l-1.1 1.1M5 19.5h14"/></svg>',
    calendar:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.4" fill="currentColor"/></svg>',
    media:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor"/></svg>',
    viewer:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 3.5h8l4 4V20.5H6z"/><path d="M14 3.5v4h4M9 12h6M9 15.5h6"/></svg>',
    activity:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 12h4l2.5-6 4 12 2.5-6h5"/></svg>'};
  var HQDEF={
    projects:{t:"PROJECTS",ta:"المشاريع",w:470},project:{t:"PROJECT",ta:"المشروع",w:640},board:{t:"TASK BOARD",ta:"لوحة المهام",w:460},crew:{t:"CREW",ta:"الفريق",w:560},
    insights:{t:"INSIGHTS",ta:"المؤشرات",w:430},brief:{t:"MORNING BRIEF",ta:"موجز الصبح",w:460},calendar:{t:"CALENDAR",ta:"التقويم",w:580},media:{t:"MEDIA",ta:"الميديا",w:660},viewer:{t:"FILE",ta:"ملف",w:700},activity:{t:"ACTIVITY",ta:"النشاط",w:460}};
  var HQORDER=["projects","project","board","crew","insights","brief","calendar","media","viewer","activity"];
  var PSTAT={"On track":{g:"●",c:"ok"},"Waiting on 39":{g:"◐",c:"wait"},"Blocked":{g:"■",c:"bad"},"Stale":{g:"○",c:"stale"},"Archived":{g:"–",c:"stale"}};
  var TSTATES=["Received","In progress","Review","Awaiting approval","Accepted","Blocked","Delivered"];
  var PTABS=["Overview","Tasks","Approvals","Files","Dates","Activity"];
  function hqE(t){return esc(t);}
  function hqAgent(code){var n=nodes[code];return n?n.agent.name:(code||"");}
  function hqAgo(iso){if(!iso)return "";var s=(Date.now()-Date.parse(iso))/1000;if(s<60)return L("just now","دلوقتي");if(s<3600)return Math.round(s/60)+L(" min ago"," دقيقة");if(s<86400)return Math.round(s/3600)+L(" h ago"," ساعة");return Math.round(s/86400)+L(" d ago"," يوم");}
  function hqDay(d){if(!d)return "";var x=new Date(d+"T12:00:00");return x.toLocaleDateString(LANG==="ar"?"ar-EG":"en-GB",{weekday:"short",day:"numeric",month:"short"});}
  function hqToday(){var d=new Date();return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2);}
  function hqPill(st){var p=PSTAT[st]||{g:"·",c:"stale"};return '<span class="hqpill '+p.c+'"><i>'+p.g+'</i>'+hqE(st)+'</span>';}
  function hqProg(v){return v==null?'<span class="hqnot">'+L("No tasks yet","لسه مفيش مهام")+'</span>':'<div class="hqbar" role="img" aria-label="'+v+'% done"><i style="width:'+v+'%"></i></div><span class="hqpc">'+v+'%</span>';}
  function hqApi(what,q){return fetch(withT(BASE+"/api/reg/"+what+(q?"?"+q:"")),{cache:"no-store",headers:TOKEN?{Authorization:"Bearer "+TOKEN}:{}}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||r.status);return j;});});}
  var HQREQ={};
  function hqSend(op,args){return new Promise(function(res){var id="R"+(++HQ.reqN);HQREQ[id]=res;send({type:"reg",id:id,op:op,args:args});setTimeout(function(){if(HQREQ[id]){delete HQREQ[id];res({error:L("No answer from the brain.","الـ brain ما ردّش.")});}},8000);});}
  function hqFileUrl(f){if(!f)return "";if(f.url)return withT(BASE+f.url);if(f.folder)return withT(BASE+"/dfile/"+encodeURIComponent(f.folder)+"/"+encodeURIComponent(f.name));
    if(f.path){var p=String(f.path),k=p.indexOf("/workspace/");p=k>=0?p.slice(k+11):p.replace(/^\/+/,"");return withT(BASE+"/wfile/"+p.split("/").map(encodeURIComponent).join("/"));}return "";}
  function hqKind(n){n=String(n||"").toLowerCase();return /\.pdf$/.test(n)?"pdf":/\.html?$/.test(n)?"html":/\.(png|jpe?g|webp|gif|svg)$/.test(n)?"image":/\.(mp4|mov|webm|m4v)$/.test(n)?"video":/\.(mp3|wav|m4a)$/.test(n)?"audio":"text";}

  /* ---------- the window frame ---------- */
  function hqBuild(id){var d=HQDEF[id],el=document.createElement("section");el.id="hq-"+id;el.className="mw hq hq-"+id+" off";el.setAttribute("role","dialog");el.setAttribute("aria-label",d.t);
    el.innerHTML='<header class="mwh"><button type="button" class="mwb bk" title="'+L("Back","رجوع")+'" hidden>&#8249;</button><span class="ic">'+HQIC[id]+'</span><div class="tt"><b>'+L(d.t,d.ta)+'</b><span class="sub"></span></div>'+
      '<button type="button" class="mwb wd" title="'+L("Wider","أعرض")+'">'+'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/></svg></button>'+
      '<button type="button" class="mwb mn" title="'+L("Minimise","صغّر")+'">'+IC.min+'</button><button type="button" class="mwb x" title="'+L("Close","اقفل")+'">'+IC.x+'</button></header><div class="mwbody hqb"></div>';
    document.body.append(el);var s=(lsGet("hamza.hq")||{})[id]||{};HQ.st[id]={id:id,open:false,min:false,wide:!!s.wide,moved:s.x!=null,x:s.x,y:s.y,opts:{},hist:[],user:false};HQ.el[id]=el;
    el.querySelector(".x").onclick=function(){hqClose(id,true);};el.querySelector(".mn").onclick=function(){hqMin(id,!HQ.st[id].min,true);};
    el.querySelector(".wd").onclick=function(){var w=HQ.st[id];w.wide=!w.wide;el.classList.toggle("wide",w.wide);hqSave();hqPlace(id);};
    el.querySelector(".bk").onclick=function(){var w=HQ.st[id];if(w.hist.length){var o=w.hist.pop();w.opts=o;hqRender(id);}};
    el.addEventListener("pointerdown",function(){hqFocus(id);},true);
    hqDrag(id);hqSwipe(id);return el;}
  function hqDrag(id){var el=HQ.el[id],h=el.querySelector(".mwh"),w=HQ.st[id],d=null;
    h.addEventListener("pointerdown",function(e){if(e.button!==0||e.target.closest("button")||el.classList.contains("sheet"))return;var r=el.getBoundingClientRect();d={dx:e.clientX-r.left,dy:e.clientY-r.top,x0:e.clientX,y0:e.clientY,on:false};h.setPointerCapture(e.pointerId);});
    h.addEventListener("pointermove",function(e){if(!d)return;if(!d.on&&Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<5)return;if(!d.on){d.on=true;el.classList.add("grab");}w.moved=true;hqPut(id,e.clientX-d.dx,e.clientY-d.dy);userInput();});
    h.addEventListener("pointerup",function(){if(d&&d.on){el.classList.remove("grab");hqSave();}d=null;});
    h.addEventListener("dblclick",function(e){if(e.target.closest("button"))return;w.moved=false;w.x=w.y=null;hqSave();hqPlace(id);});}
  function hqSwipe(id){var b=HQ.el[id].querySelector(".hqb"),s=null;
    b.addEventListener("pointerdown",function(e){if(e.pointerType==="mouse"||e.target.closest("input,select,textarea,.hqcols,.hqstrip,video,iframe"))return;s={x:e.clientX,y:e.clientY,t:Date.now()};});
    b.addEventListener("pointerup",function(e){if(!s)return;var dx=e.clientX-s.x,dy=e.clientY-s.y,dt=Date.now()-s.t;s=null;if(dt<700&&Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.6)hqFlip(id,dx<0?1:-1);});}
  function hqPut(id,x,y){var el=HQ.el[id],w=HQ.st[id],r=el.getBoundingClientRect();x=Math.max(4,Math.min(innerWidth-Math.min(r.width,160),x));y=Math.max(4,Math.min(innerHeight-52,y));w.x=x;w.y=y;el.style.left=x+"px";el.style.top=y+"px";}
  function hqSave(){var o={};Object.keys(HQ.st).forEach(function(k){var w=HQ.st[k];o[k]={wide:w.wide,x:w.moved?w.x:null,y:w.moved?w.y:null};});lsSet("hamza.hq",o);}
  function hqSheet(){return mwIsSheet();}
  function hqPlace(id){var el=HQ.el[id],w=HQ.st[id];if(!w.open)return;var sheet=hqSheet();el.classList.toggle("sheet",sheet);
    if(sheet){el.style.left=el.style.top=el.style.width="";return;}
    var cs=getComputedStyle(document.documentElement),E=parseFloat(cs.getPropertyValue("--e"))||16,band=parseFloat(cs.getPropertyValue("--band"))||70;
    var leftCol=E+Math.min(360,innerWidth*.28)+14,right=innerWidth-E-(document.body.classList.contains("carding")?Math.min(400,innerWidth*.3)+14:0);
    var want=Math.min((w.wide?1.55:1)*HQDEF[id].w,Math.max(340,right-leftCol));el.style.width=Math.round(want)+"px";
    if(w.moved&&w.x!=null)return hqPut(id,w.x,w.y);
    var k=HQ.order.filter(function(x){return HQ.st[x].open&&!HQ.st[x].moved;}).indexOf(id);if(k<0)k=0;
    var x=Math.max(leftCol,Math.min(right-want,(leftCol+right-want)/2))+k*26,y=band+k*26;el.style.left=Math.round(Math.min(x,innerWidth-want-E))+"px";el.style.top=Math.round(y)+"px";}
  function hqFocus(id){var el=HQ.el[id];if(!el)return;HQ.z++;el.style.zIndex=HQ.z>55?(HQ.z=41):HQ.z;HQ.order=HQ.order.filter(function(x){return x!==id;});HQ.order.push(id);
    Object.keys(HQ.el).forEach(function(k){HQ.el[k].classList.toggle("front",k===id);});hqReport();}
  function hqOpen(id,opts,who){if(!HQDEF[id])return false;if(hqSheet()&&$("hzw").classList.contains("show"))try{hzShow(false);}catch(e){}var el=HQ.el[id]||hqBuild(id),w=HQ.st[id];
    if(opts&&w.open&&JSON.stringify(opts)!==JSON.stringify(w.opts)&&(id==="project"||id==="crew"||id==="viewer"))w.hist.push(w.opts);if(w.hist.length>8)w.hist.shift();
    if(opts)w.opts=opts;w.user=who==="tarek";
    if(!hqSheet()&&!(opts&&opts.keep)){Object.keys(HQ.st).forEach(function(k){if(k!==id&&HQ.st[k].open)hqClose(k);});try{$("more").classList.remove("open");var lq=$("hqlaunch");if(lq)lq.classList.remove("open");}catch(e){}}   // v1.27 one panel at a time: moving to another panel closes the last one
    if(hqSheet()){Object.keys(HQ.st).forEach(function(k){if(k!==id&&HQ.st[k].open)hqClose(k);});try{Object.keys(MW).forEach(function(k){if(MW[k].sheetOpen){MW[k].sheetOpen=false;}});mwLayout();}catch(e){}$("more").classList.remove("open");}
    w.open=true;w.min=false;el.classList.remove("off","min");el.classList.toggle("wide",w.wide);if(HQ.order.indexOf(id)<0)HQ.order.push(id);
    hqPlace(id);hqFocus(id);hqRender(id);hqBodyClass();hqLauncherSync();if(who==="tarek")hqTell("opened",id);return true;}
  function hqClose(id,user){var w=HQ.st[id];if(!w||!w.open)return;w.open=false;HQ.el[id].classList.add("off");var v=HQ.el[id].querySelector("video");if(v)try{v.pause();}catch(e){}
    if(id==="viewer"||id==="media")setTimeout(function(){if(!w.open)HQ.el[id].querySelector(".hqb").innerHTML="";},400);
    HQ.order=HQ.order.filter(function(x){return x!==id;});hqBodyClass();hqLauncherSync();hqReport();if(user)hqTell("closed",id);}
  function hqMin(id,on,user){var w=HQ.st[id];if(!w||!w.open)return;w.min=on;HQ.el[id].classList.toggle("min",on);hqReport();if(user)hqTell(on?"minimised":"restored",id);}
  function hqBodyClass(){document.body.classList.toggle("hqsheet",hqSheet()&&Object.keys(HQ.st).some(function(k){return HQ.st[k].open;}));}
  function hqSub(id,t){var s=HQ.el[id]&&HQ.el[id].querySelector(".sub");if(s)s.textContent=t||"";}
  function hqRender(id){var w=HQ.st[id];if(!w||!w.open)return;var b=HQ.el[id].querySelector(".hqb");HQ.el[id].querySelector(".bk").hidden=!w.hist.length;
    try{({projects:rProjects,project:rProject,board:rBoard,crew:rCrew,insights:rInsights,brief:rBrief,calendar:rCalendar,media:rMedia,viewer:rViewer,activity:rActivity})[id](b,w.opts||{},w);}catch(e){b.innerHTML='<div class="empty">'+hqE(L("Could not draw this panel: ","مش قادر أعرض اللوحة: ")+e.message)+'</div>';}}
  function hqFlip(id,dir){var w=HQ.st[id],o=w.opts||{};
    if(id==="project"){var i=PTABS.indexOf(o.tab||"Overview");o.tab=PTABS[(i+dir+PTABS.length)%PTABS.length];hqRender(id);}
    else if(id==="crew"){var list=agents.map(function(a){return a.code;}),j=list.indexOf(o.code);o.code=list[(j+dir+list.length)%list.length];hqRender(id);}
    else if(id==="calendar"){HQ.cal.m+=dir;if(HQ.cal.m>11){HQ.cal.m=0;HQ.cal.y++;}if(HQ.cal.m<0){HQ.cal.m=11;HQ.cal.y--;}rCalendar(HQ.el.calendar.querySelector(".hqb"),o,w);}
    else if(id==="projects"){var F=["All","On track","Waiting on 39","Blocked","Stale"],k=F.indexOf(o.filter||"All");o.filter=F[(k+dir+F.length)%F.length];hqRender(id);}
    else if(id==="media"){hqMediaGo(dir);}
    userInput();hqReport();}
  addEventListener("resize",function(){clearTimeout(HQ.rt);HQ.rt=setTimeout(function(){Object.keys(HQ.st).forEach(hqPlace);hqBodyClass();},90);});
  addEventListener("keydown",function(e){if(e.key!=="Escape"||MWFS.id)return;var top=HQ.order.slice().reverse().find(function(k){return HQ.st[k].open&&!HQ.st[k].min;});
    if(top&&!e.target.closest("input,textarea,select")){e.stopImmediatePropagation();
      if(typeof WSH!=="undefined"&&WSH.kopen&&typeof wsK==="function"){wsK(false);return;}   // v1.46 Escape closes the whole Workspace, not just the panel under it
      hqClose(top,true);}},true);

  /* ---------- data ---------- */
  function hqLoad(what,q,key){key=key||what+(q||"");if(HQ.busy[key])return HQ.busy[key];
    var p=hqApi(what,q).then(function(j){HQ.data[key]=j;delete HQ.busy[key];return j;},function(e){delete HQ.busy[key];throw e;});HQ.busy[key]=p;return p;}
  function hqWait(b,txt){if(!b.firstChild)b.innerHTML='<div class="empty">'+hqE(txt||L("Loading…","بيحمّل…"))+'</div>';}
  function hqFail(b,e){b.innerHTML='<div class="empty">'+hqE(L("Could not load: ","مش قادر أحمّل: ")+(e&&e.message||e))+'</div>';}
  var hqRefT=null;function hqRefresh(){clearTimeout(hqRefT);hqRefT=setTimeout(function(){HQ.data={};Object.keys(HQ.st).forEach(function(k){if(HQ.st[k].open&&k!=="media"&&k!=="viewer")hqRender(k);});},350);}

  /* ---------- PROJECTS ---------- */
  function rProjects(b,o){var F=["All","On track","Waiting on 39","Blocked","Stale"],f=o.filter||"All";hqWait(b);
    hqLoad("snapshot").then(function(s){HQ.snap=s;var ps=s.projects.filter(function(p){return f==="All"||p.status===f;});
      hqSub("projects",s.projects.length+L(" projects"," مشروع")+(s.insights&&s.insights.overall!=null?"  ·  "+s.insights.overall+L("% overall","% إجمالي"):""));
      var h='<div class="hqchips" role="tablist">'+F.map(function(c){var n=c==="All"?s.projects.length:s.projects.filter(function(p){return p.status===c;}).length;return '<button type="button" class="'+(c===f?"on":"")+'" data-f="'+c+'">'+hqE(c)+' <em>'+n+'</em></button>';}).join("")+'</div>';
      h+='<div class="hqrows">'+(ps.length?ps.map(function(p){return '<button type="button" class="hqrow" data-p="'+hqE(p.id)+'"><div class="g"><b>'+hqE(p.name)+'</b><small>'+hqE([p.client&&p.client!==p.name?p.client:"",p.need?L("Needs you: ","محتاجك: ")+p.need:(p.next_date?hqDay(p.next_date.date)+" · "+p.next_date.title:hqAgo(p.last_activity))].filter(Boolean).join("  ·  "))+'</small>'+
        '<div class="pr">'+hqProg(p.progress)+'</div></div>'+hqPill(p.status)+'</button>';}).join(""):'<div class="empty">'+hqE(f==="All"?L("No projects yet. Brief Hamza or Karsa and the project appears here by itself.","لسه مفيش مشاريع. ابعت brief لهمزة أو Karsa والمشروع هيظهر هنا لوحده."):L("Nothing in this filter. Tap All to see every project.","مفيش حاجة هنا. دوس All تشوف كل المشاريع."))+'</div>')+'</div>';
      h+='<form class="hqadd"><input name="n" placeholder="'+L("New project name","اسم مشروع جديد")+'" autocomplete="off"><input name="c" placeholder="'+L("Client (optional)","العميل (اختياري)")+'" autocomplete="off"><button>'+L("Add","ضيف")+'</button></form>';
      h+='<div class="hqsrc">'+L("From the project register on the Mac","من سجل المشاريع على الماك")+(s.archived?"  ·  "+s.archived+L(" archived"," متأرشف"):"")+'</div>';b.innerHTML=h;
      b.querySelectorAll("[data-f]").forEach(function(x){x.onclick=function(){o.filter=x.getAttribute("data-f");rProjects(b,o);hqReport();};});
      b.querySelectorAll("[data-p]").forEach(function(x){x.onclick=function(){hqOpen("project",{id:x.getAttribute("data-p"),tab:"Overview"},"tarek");};});
      b.querySelector(".hqadd").onsubmit=function(e){e.preventDefault();var n=this.n.value.trim();if(!n)return;hqSend("update",{action:"create",name:n,client:this.c.value.trim()||null}).then(hqDone);};
    },function(e){hqFail(b,e);});}
  function hqDone(r){if(r&&r.error)toast(r.error);else if(r&&r.say)toast(r.say);hqRefresh();}

  /* ---------- PROJECT PAGE ---------- */
  function rProject(b,o,w){if(!o.id){b.innerHTML='<div class="empty">'+L("Pick a project from Projects.","اختار مشروع من المشاريع.")+'</div>';return;}hqWait(b);var tab=o.tab||"Overview";
    hqLoad("project","id="+encodeURIComponent(o.id)).then(function(p){HQ.el.project.querySelector(".tt b").textContent=p.name.toUpperCase();hqSub("project",[p.client,p.status,p.progress!=null?p.progress+"%":""].filter(Boolean).join("  ·  "));
      var h='<div class="hqhd">'+hqPill(p.status)+'<div class="pr">'+hqProg(p.progress)+'</div><span class="hqmeta">'+hqE([p.priority!=="normal"?p.priority:"",p.due?L("due ","التسليم ")+hqDay(p.due):""].filter(Boolean).join("  ·  "))+'</span></div>';
      if(p.need)h+='<div class="hqneed"><b>'+L("NEEDS YOU","محتاجك")+'</b><span>'+hqE(p.need)+'</span><button type="button" class="hqbtn" data-a="need">'+L("Answered","اتحلّت")+'</button></div>'+((p.chains||[]).length?'<div data-cp="'+hqE(p.chains[p.chains.length-1])+'"></div>':'');
      h+='<div class="hqtabs" role="tablist">'+PTABS.map(function(t){var n=t==="Tasks"?p.tasks.length:t==="Files"?p.files.length:t==="Approvals"?p.approvals.length:t==="Dates"?p.dates.length:null;return '<button type="button" role="tab" aria-selected="'+(t===tab)+'" class="'+(t===tab?"on":"")+'" data-t="'+t+'">'+hqE(t)+(n?" <em>"+n+"</em>":"")+'</button>';}).join("")+'</div><div class="hqpane">';
      if(tab==="Overview"){h+='<p class="hqsum">'+hqE(p.summary||L("No summary yet.","لسه مفيش ملخص."))+'</p><div class="hqkpis">'+
          [[p.tasks.length,L("tasks","مهام")],[p.counts.Accepted+p.counts.Delivered,L("done","خلص")],[p.waiting,L("waiting on you","مستنيك")],[p.files.length,L("files","ملفات")]].map(function(k){return '<div><b>'+k[0]+'</b><span>'+k[1]+'</span></div>';}).join("")+'</div>';
        if(p.crew.length)h+='<div class="hqlb">'+L("CREW","الفريق")+'</div><div class="hqcrew">'+p.crew.map(function(c){return '<button type="button" data-c="'+hqE(c)+'"><i style="background:#'+(ACOL[c]||0x8d9ab5).toString(16).padStart(6,"0")+'"></i>'+hqE(hqAgent(c))+'</button>';}).join("")+'</div>';
        if(p.next_date)h+='<div class="hqlb">'+L("NEXT","الجاي")+'</div><div class="hqline">'+hqE(hqDay(p.next_date.date)+"  ·  "+p.next_date.title)+'</div>';
        if(p.drive)h+='<div class="hqlb">DRIVE</div><a class="hqlink" href="'+hqE(p.drive)+'" target="_blank" rel="noopener">'+hqE(p.drive)+'</a>';
        h+='<div class="hqlb">'+L("LATEST","آخر حاجة")+'</div>'+p.activity.slice(0,4).map(function(a){return '<div class="hqline"><small>'+hqAgo(a.at)+'</small> '+hqE(a.text)+'</div>';}).join("");}
      else if(tab==="Tasks"){h+=hqTaskCols(p.tasks,true)+'<form class="hqadd"><input name="t" placeholder="'+L("New task","مهمة جديدة")+'" autocomplete="off"><select name="o"><option value="">'+L("Tarek","طارق")+'</option>'+agents.map(function(a){return '<option value="'+a.code+'">'+hqE(a.name)+'</option>';}).join("")+'</select><input name="d" type="date"><button>'+L("Add","ضيف")+'</button></form>';}
      else if(tab==="Approvals"){var nw=p.approvals.filter(function(a){return a.state==="waiting";}).length;if(nw)h+='<button type="button" class="hqbtn ok rvgo">'+L("Review "+nw+" one by one","راجع "+nw+" واحدة واحدة")+'</button>';h+=p.approvals.length?p.approvals.map(function(a){return '<div class="hqappr '+(a.state==="waiting"?"wait":"")+'"><div><b>'+hqE(a.state==="waiting"?L("Waiting for your approval","مستني موافقتك"):a.state)+'</b><small>'+hqE(hqAgo(a.decided||a.at)+(a.revision?"  ·  revision "+a.revision:"")+(a.note?"  ·  "+a.note:""))+'</small></div>'+(a.state==="waiting"?'<div data-cp="'+hqE(a.chain)+'"></div>':'')+
          (a.state==="waiting"?'<div class="hqbtns"><input placeholder="'+L("Note to send back","ملاحظة للرجوع")+'" data-n="'+hqE(a.chain)+'"><button type="button" class="hqbtn ok" data-ok="'+hqE(a.chain)+'">'+L("Approve","وافق")+'</button><button type="button" class="hqbtn" data-sb="'+hqE(a.chain)+'">'+L("Send back","رجّعه")+'</button></div>':'')+'</div>';}).join(""):'<div class="empty">'+L("Nothing has come to you for approval on this project yet.","لسه مفيش حاجة جاتلك للموافقة في المشروع ده.")+'</div>';}
      else if(tab==="Files"){h+=p.files.length?'<div class="hqfiles">'+p.files.map(function(f,i){var k=f.kind==="deck"?"DECK":hqKind(f.name).toUpperCase();return '<button type="button" class="hqfile" data-i="'+i+'"><span class="k">'+k+'</span><span class="n">'+hqE(f.name)+'</span><small>'+hqE((f.agent?hqAgent(f.agent)+"  ·  ":"")+hqAgo(f.at))+'</small></button>';}).join("")+'</div>':'<div class="empty">'+L("No files yet. The team's work lands here as it is written.","لسه مفيش ملفات. شغل الفريق بيظهر هنا أول ما يتكتب.")+'</div>';}
      else if(tab==="Dates"){h+=(p.dates.length?p.dates.map(function(d){return '<div class="hqdate '+(d.date<hqToday()?"past":"")+'"><b>'+hqE(hqDay(d.date))+(d.time?" "+d.time:"")+'</b><span>'+hqE(d.title)+'</span><em>'+hqE(d.kind)+'</em>'+(d.derived?"":'<button type="button" class="hqbtn" data-dd="'+hqE(d.id)+'">'+L("Done","تم")+'</button>')+'</div>';}).join(""):'<div class="empty">'+L("No dates on this project.","مفيش مواعيد على المشروع ده.")+'</div>')+hqDateForm(p.id);}
      else{h+=p.activity.map(function(a){return '<div class="hqline"><small>'+hqAgo(a.at)+'</small> '+hqE(a.text)+'</div>';}).join("")||'<div class="empty">—</div>';}
      h+='</div>';b.innerHTML=h;
      b.querySelectorAll("[data-t]").forEach(function(x){x.onclick=function(){o.tab=x.getAttribute("data-t");rProject(b,o,w);hqReport();};});
      b.querySelectorAll("[data-c]").forEach(function(x){x.onclick=function(){hqOpen("crew",{code:x.getAttribute("data-c")},"tarek");};});
      var nb=b.querySelector('[data-a="need"]');if(nb)nb.onclick=function(){hqSend("update",{action:"resolve_need",project:p.id}).then(hqDone);};
      b.querySelectorAll("[data-i]").forEach(function(x){x.onclick=function(){var f=p.files[+x.getAttribute("data-i")];hqOpen("viewer",{file:f,project:p.name},"tarek");};});
      b.querySelectorAll("[data-ok]").forEach(function(x){x.onclick=function(){send({type:"decision",chainId:x.getAttribute("data-ok"),decision:"approve",mailTo:""});toast(L("Approved.","اتوافق عليه."));setTimeout(hqRefresh,600);};});
      b.querySelectorAll("[data-sb]").forEach(function(x){x.onclick=function(){var c=x.getAttribute("data-sb"),n=b.querySelector('[data-n="'+c+'"]');if(!n.value.trim()){n.focus();n.placeholder=L("Write a note first","اكتب ملاحظة الأول");return;}send({type:"decision",chainId:c,decision:"send_back",note:n.value.trim()});toast(L("Sent back.","اترجع."));setTimeout(hqRefresh,600);};});
      b.querySelectorAll("[data-dd]").forEach(function(x){x.onclick=function(){hqSend("date",{action:"done",id:x.getAttribute("data-dd")}).then(hqDone);};});
      hqTaskWire(b,p.id);hqDateWire(b);hqCpFill(b,p.name);var rg=b.querySelector(".rvgo");if(rg)rg.onclick=function(){var f=p.approvals.filter(function(a){return a.state==="waiting";})[0];rvOpen(f&&f.chain);};
      var tf=b.querySelector(".hqpane>.hqadd");if(tf&&tab==="Tasks")tf.onsubmit=function(e){e.preventDefault();var t=this.t.value.trim();if(!t)return;hqSend("update",{action:"add_task",project:p.id,title:t,owner:this.o.value||null,due:this.d.value||null}).then(hqDone);};
    },function(e){hqFail(b,e);});}
  function hqDateForm(pid){return '<form class="hqadd hqdf" data-p="'+hqE(pid||"")+'"><input name="t" placeholder="'+L("What","إيه")+'" autocomplete="off"><input name="d" type="date" value="'+hqToday()+'"><input name="h" type="time"><select name="k">'+["deadline","shoot","approval","meeting","reminder"].map(function(k){return '<option>'+k+'</option>';}).join("")+'</select>'+
    '<select name="r" title="'+L("Remind me","فكّرني")+'"><option value="">'+L("No reminder","من غير تذكير")+'</option><option value="0">'+L("At the time","في الميعاد")+'</option><option value="60">'+L("1 hour before","قبلها بساعة")+'</option><option value="1440">'+L("1 day before","قبلها بيوم")+'</option></select><button>'+L("Add date","ضيف ميعاد")+'</button></form>';}
  function hqDateWire(b){b.querySelectorAll(".hqdf").forEach(function(f){f.onsubmit=function(e){e.preventDefault();var t=this.t.value.trim();if(!t||!this.d.value)return;
    hqSend("date",{action:"add",title:t,date:this.d.value,time:this.h.value||null,kind:this.k.value,project:f.getAttribute("data-p")||null,remind_before_minutes:this.r.value===""?null:+this.r.value}).then(hqDone);};});}

  /* ---------- tasks as columns (project tab and the board) ---------- */
  function hqTaskCols(tasks,compact){return '<div class="hqcols'+(compact?" compact":"")+'">'+TSTATES.map(function(s){var ts=tasks.filter(function(t){return t.status===s;});
      return '<div class="hqcol" data-s="'+s+'"><h5>'+hqE(s)+' <em>'+ts.length+'</em></h5>'+ts.map(function(t){var od=t.due&&t.due<hqToday()&&s!=="Accepted"&&s!=="Delivered";
        return '<div class="hqcard" draggable="true" data-task="'+hqE(t.id)+'" data-proj="'+hqE(t.project||"")+'" tabindex="0"><b>'+hqE(t.title)+'</b><small>'+hqE([t.project_name||"",hqAgent(t.owner)].filter(Boolean).join("  ·  "))+'</small>'+
          (t.due?'<span class="due'+(od?" od":"")+'">'+(od?L("overdue ","متأخر "):"")+hqE(hqDay(t.due))+'</span>':"")+(t.result?'<p>'+hqE(t.result)+'</p>':"")+'</div>';}).join("")+'</div>';}).join("")+'</div>';}
  function hqTaskWire(b,pid){var drag=null;
    b.querySelectorAll(".hqcard").forEach(function(c){c.addEventListener("dragstart",function(e){drag=c;c.classList.add("drag");try{e.dataTransfer.setData("text/plain",c.getAttribute("data-task"));}catch(x){}});
      c.addEventListener("dragend",function(){c.classList.remove("drag");drag=null;});
      c.onclick=function(){hqTaskMenu(c,pid||c.getAttribute("data-proj"));};c.onkeydown=function(e){if(e.key==="Enter")hqTaskMenu(c,pid||c.getAttribute("data-proj"));};});
    b.querySelectorAll(".hqcol").forEach(function(col){col.addEventListener("dragover",function(e){if(drag){e.preventDefault();col.classList.add("over");}});col.addEventListener("dragleave",function(){col.classList.remove("over");});
      col.addEventListener("drop",function(e){e.preventDefault();col.classList.remove("over");if(!drag)return;var tid=drag.getAttribute("data-task"),p=pid||drag.getAttribute("data-proj"),st=col.getAttribute("data-s");col.append(drag);
        hqSend("update",{action:"move_task",project:p,task_id:tid,status:st}).then(hqDone);hqTell("moved a task to "+st,"board");});});}
  function hqTaskMenu(card,pid){var old=document.querySelector(".hqmenu");if(old)old.remove();var m=document.createElement("div");m.className="hqmenu";
    m.innerHTML='<b>'+L("MOVE TO","انقل لـ")+'</b>'+TSTATES.map(function(s){return '<button type="button" data-s="'+s+'">'+hqE(s)+'</button>';}).join("")+'<label>'+L("Due","التسليم")+' <input type="date"></label><button type="button" class="o">'+L("Open project","افتح المشروع")+'</button><button type="button" class="x">'+L("Close","اقفل")+'</button>';
    card.after(m);var tid=card.getAttribute("data-task");
    m.querySelectorAll("[data-s]").forEach(function(x){x.onclick=function(){hqSend("update",{action:"move_task",project:pid,task_id:tid,whole_brief:card.getAttribute("data-brief")==="1",status:x.getAttribute("data-s")}).then(hqDone);m.remove();};});
    m.querySelector("input").onchange=function(){hqSend("update",{action:"set_task_due",project:pid,task_id:tid,due:this.value}).then(hqDone);m.remove();};
    m.querySelector(".o").onclick=function(){m.remove();hqOpen("project",{id:pid,tab:"Tasks"},"tarek");};m.querySelector(".x").onclick=function(){m.remove();};}

  /* ---------- TASK BOARD ---------- */
  /* v1.27 the task board is one card at a time: three piles (needs you, working, done), swipe or arrow through them, tap a card to move it */
  var TPILE={need:["Awaiting approval","Blocked"],work:["Received","In progress","Review"],done:["Accepted","Delivered"]};
  function rBoard(b,o){var pid=o.project||"";hqWait(b);Promise.all([hqLoad("board",pid?"project="+encodeURIComponent(pid):""),hqLoad("snapshot")]).then(function(r){var cols=r[0].columns,s=r[1],all=[];cols.forEach(function(c){all=all.concat(c.tasks);});
      var pile=function(k){return all.filter(function(t){return TPILE[k].indexOf(t.status)>=0;});},cnt={need:pile("need").length,work:pile("work").length,done:pile("done").length};
      if(!o.pile)o.pile=cnt.need?"need":cnt.work?"work":"done";var list=pile(o.pile);o.i=Math.max(0,Math.min(list.length-1,o.i||0));
      hqSub("board",all.length+L(" briefs and tasks"," brief ومهمة")+(pid?"  ·  "+((s.projects.find(function(p){return p.id===pid;})||{}).name||pid):""));
      var lab={need:L("Needs you","محتاجك"),work:L("Working","شغالين"),done:L("Done","خلص")};
      var h='<div class="tbtop"><div class="tbpiles" role="tablist">'+["need","work","done"].map(function(k){return '<button type="button" role="tab" data-p="'+k+'" class="'+(k===o.pile?"on":"")+'" aria-selected="'+(k===o.pile)+'">'+lab[k]+' <em>'+cnt[k]+'</em></button>';}).join("")+'</div>'+
        '<select class="pf" aria-label="'+L("Project","المشروع")+'"><option value="">'+L("All projects","كل المشاريع")+'</option>'+s.projects.map(function(p){return '<option value="'+hqE(p.id)+'"'+(p.id===pid?" selected":"")+'>'+hqE(p.name)+'</option>';}).join("")+'</select></div>';
      if(!list.length)h+='<div class="tbempty">'+(o.pile==="need"?L("Nothing is waiting on you.","مفيش حاجة مستنياك."):o.pile==="work"?L("Nobody is working on a task right now.","مفيش حد شغال على مهمة دلوقتي."):L("No finished tasks yet.","مفيش مهام خلصت لسه."))+'</div>';
      else{var t=list[o.i],od=t.due&&t.due<hqToday()&&o.pile!=="done";
        h+='<div class="tbdeck"><button type="button" class="tbnav" data-d="-1" aria-label="'+L("Previous task","المهمة اللي قبل")+'"'+(o.i?"":" disabled")+'>&#8249;</button>'+
          '<div class="tbcard hqcard s-'+o.pile+'" data-task="'+hqE(t.id)+'" data-proj="'+hqE(t.project||"")+'"'+(t.brief?' data-brief="1"':"")+' tabindex="0" role="button" aria-label="'+hqE(t.title)+'">'+
          '<span class="tbst">'+hqE(t.status)+'</span><b>'+hqE(t.title)+'</b><small>'+hqE([t.project_name||"",t.steps?t.steps.length+L(" steps"," خطوات"):hqAgent(t.owner)].filter(Boolean).join("  ·  "))+'</small>'+
          (t.steps?'<div class="tbsteps">'+t.steps.map(function(st){return '<span class="'+(/Accepted|Delivered|Review/.test(st.status)?"dn":/Blocked/.test(st.status)?"bl":/In progress/.test(st.status)?"wk":/Awaiting/.test(st.status)?"aw":"")+'">'+hqE(hqAgent(st.owner))+'</span>';}).join("")+'</div>':"")+
          (t.due?'<span class="due'+(od?" od":"")+'">'+(od?L("overdue ","متأخر "):"")+hqE(hqDay(t.due))+'</span>':"")+(t.result?'<p>'+hqE(t.result)+'</p>':"")+
          '<i class="tbhint">'+L("Tap to move it or set a date","دوس عشان تنقلها أو تحدد ميعاد")+'</i></div>'+
          '<button type="button" class="tbnav" data-d="1" aria-label="'+L("Next task","المهمة اللي بعد")+'"'+(o.i<list.length-1?"":" disabled")+'>&#8250;</button></div>'+
          '<div class="tbcount"><span class="mono">'+(o.i+1)+' / '+list.length+'</span><div class="tbdots">'+list.slice(0,12).map(function(_,k){return '<i class="'+(k===o.i?"on":"")+'"></i>';}).join("")+'</div></div>';}
      b.innerHTML=h;
      b.querySelector(".pf").onchange=function(){o.project=this.value;o.i=0;o.pile=null;rBoard(b,o);hqReport();};
      b.querySelectorAll("[data-p]").forEach(function(x){x.onclick=function(){o.pile=x.getAttribute("data-p");o.i=0;rBoard(b,o);};});
      var go=function(d){var n=o.i+d;if(n<0||n>=list.length)return;o.i=n;rBoard(b,o);};
      b.querySelectorAll(".tbnav").forEach(function(x){x.onclick=function(){go(+x.getAttribute("data-d"));};});
      var c=b.querySelector(".tbcard");if(c){var sx=null,dx=0,moved=false;
        c.addEventListener("pointerdown",function(e){sx=e.clientX;dx=0;moved=false;c.setPointerCapture(e.pointerId);});
        c.addEventListener("pointermove",function(e){if(sx==null)return;dx=e.clientX-sx;if(Math.abs(dx)>6)moved=true;c.style.transform="translateX("+dx+"px) rotate("+(dx*.02)+"deg)";});
        c.addEventListener("pointerup",function(){if(sx==null)return;sx=null;c.style.transform="";if(Math.abs(dx)>60)go(dx<0?1:-1);else if(!moved)hqTaskMenu(c,pid||c.getAttribute("data-proj"));});
        c.addEventListener("pointercancel",function(){sx=null;c.style.transform="";});
        c.onkeydown=function(e){if(e.key==="ArrowRight")go(1);else if(e.key==="ArrowLeft")go(-1);else if(e.key==="Enter")hqTaskMenu(c,pid||c.getAttribute("data-proj"));};}
    },function(e){hqFail(b,e);});}

  /* ---------- CREW ---------- */
  function rCrew(b,o){var code=o.code||(agents[0]&&agents[0].code);if(!code){b.innerHTML='<div class="empty">'+L("The team loads when the brain connects.","الفريق بيظهر لما الـ brain يتوصل.")+'</div>';return;}o.code=code;hqWait(b);
    hqLoad("crew","code="+code+(o.full?"&full=1":"")).then(function(c){hqSub("crew",c.name+"  ·  "+c.role);var col="#"+(ACOL[c.code]||0x8d9ab5).toString(16).padStart(6,"0"),n=c.numbers||{},live=LIVE[c.code];
      var h='<div class="hqstrip">'+agents.map(function(a){return '<button type="button" class="'+(a.code===code?"on":"")+'" data-c="'+a.code+'"><i style="background:#'+(ACOL[a.code]||0x8d9ab5).toString(16).padStart(6,"0")+'"></i>'+hqE(a.name)+'</button>';}).join("")+'</div>';
      h+='<div class="hqagent" style="--ac:'+col+'"><div class="av">'+hqE(c.code)+'</div><div><b>'+hqE(c.name)+'</b><span>'+hqE(c.role)+'</span></div><button type="button" class="hqbtn" data-a="focus">'+L("Show on the stage","وريه على الشاشة")+'</button></div>';
      if(c.summary)h+='<p class="hqsum">'+hqE(c.summary)+'</p>';
      if(c.delivers&&c.delivers.length)h+='<div class="hqtags">'+c.delivers.map(function(d){return '<span>'+hqE(d)+'</span>';}).join("")+'</div>';
      var asked=[];try{asked=RW.items.filter(function(x){return x.q&&x.q.code===c.code;});}catch(_){}
      if(asked.length)h+='<div class="hqlb ask">'+L("ASKED YOU","سألك")+'</div>'+asked.map(function(x){return '<div class="hqask"><div><b>'+hqE(String(x.q.question||"").split("\n")[0])+'</b><small>'+hqE(String(x.q.task||"").split("\n")[0].slice(0,120))+'</small></div><button type="button" class="hqbtn" data-ans="'+hqE(x.chainId)+'">'+L("Answer","جاوب")+'</button></div>';}).join("");
      h+='<div class="hqlb">'+L("NOW","دلوقتي")+'</div>'+(c.now||live&&live.state==="working"?'<div class="hqnow"><i></i><div><b>'+hqE((c.now&&c.now.task)||(live&&live.task)||"")+'</b><small>'+hqE((live&&live.peek)||(c.now&&c.now.steps.slice(-1)[0])||"")+'</small></div></div>':'<div class="hqline">'+L("Not working right now.","مش شغال دلوقتي.")+'</div>');
      h+='<div class="hqkpis">'+[[n.tasks!=null?n.tasks:0,L("tasks","مهام")],[n.blocked||0,L("blocked","وقف")],[n.approval_rate==null?"—":Math.round(n.approval_rate*100)+"%",L("approved","اتوافق")],[n.avg_minutes==null?"—":n.avg_minutes+"m",L("avg time","متوسط الوقت")]].map(function(k){return '<div><b>'+k[0]+'</b><span>'+k[1]+'</span></div>';}).join("")+'</div>';
      if(n.days){var mx=Math.max(1,Math.max.apply(null,n.days));h+='<div class="hqspark" aria-label="'+L("Tasks per day, last 14 days","المهام في اليوم، آخر ١٤ يوم")+'">'+n.days.map(function(v){return '<i style="height:'+Math.max(6,v/mx*100)+'%;opacity:'+(v?1:.25)+'"></i>';}).join("")+'</div>';}
      var fullOn=!!(o.full&&c.fullHistory),list=fullOn?c.fullHistory:c.recent;
      // v1.4 Tarek, 21 Nov 2026: "keep all agents' records clear and visible since day one" -- the toggle below
      // swaps the capped 15-task ledger view for the agent's complete, never-trimmed memory file on request.
      h+='<div class="hqlb">'+(fullOn?L("ALL TASKS, SINCE DAY ONE ("+list.length+")","كل المهام، من اليوم الأول ("+list.length+")"):L("PAST TASKS","المهام اللي فاتت"))+'</div>'+(list.length?list.map(function(t){return '<div class="hqtask '+(t.state||"done")+'"><div><b>'+hqE(t.task)+'</b><small>'+hqE(t.state?(t.state+"  ·  "+hqAgo(t.finished)):t.when)+'</small>'+(t.found?'<p>'+hqE(t.found)+'</p>':"")+'</div></div>';}).join(""):'<div class="hqline">'+L("No tasks yet.","لسه مفيش مهام.")+'</div>');
      h+='<button type="button" class="hqbtn" data-a="'+(fullOn?"recenthist":"fullhist")+'">'+(fullOn?L("Show recent only","اعرض الأخير بس"):L("Show full history, since day one","اعرض كل التاريخ، من اليوم الأول"))+'</button>';
      b.innerHTML=h;b.querySelectorAll("[data-ans]").forEach(function(x){x.onclick=function(){rvOpen(x.getAttribute("data-ans"));};});b.querySelectorAll("[data-c]").forEach(function(x){x.onclick=function(){o.code=x.getAttribute("data-c");o.full=false;rCrew(b,o);hqReport();hqTell("opened the crew page of "+hqAgent(o.code),"crew");};});
      b.querySelector('[data-a="focus"]').onclick=function(){try{focus(c.code);}catch(e){}};
      var fh=b.querySelector('[data-a="fullhist"]');if(fh)fh.onclick=function(){o.full=true;rCrew(b,o);};
      var rh=b.querySelector('[data-a="recenthist"]');if(rh)rh.onclick=function(){o.full=false;rCrew(b,o);};
      var on=b.querySelector(".hqstrip .on");if(on)try{on.scrollIntoView({block:"nearest",inline:"center"});}catch(e){}
    },function(e){hqFail(b,e);});}

  /* ---------- INSIGHTS ---------- */
  /* v1.28 ACTIVITY: the brain's running record (agents starting, steps finishing, stops, connection), newest first. It used to pop up beside the Menu. */
  function rActivity(b){var rows=[].slice.call($("log").children).map(function(d){var p=String(d.textContent||"").split(/\s{2,}/);var tm=/^\d\d:\d\d:\d\d$/.test(p[0])?p.shift():"";var ty=(p.shift()||"").replace(/_/g," ");var ag=p.length>1||/^[A-Z]{2}$/.test(p[0]||"")?p.shift():"";return {t:tm,ty:ty,ag:ag,m:p.join("  ")};}).filter(function(r){return r.ty||r.m;});
    hqSub("activity",rows.length?rows.length+L(" lines"," سطر"):"");
    if(!rows.length){b.innerHTML='<div class="empty">'+hqE(L("Nothing has happened yet. The brain's activity shows here as it works.","لسه مفيش حاجة. نشاط الـ brain هيظهر هنا وهو شغال."))+'</div>';return;}
    b.innerHTML='<div class="hqact">'+rows.map(function(r){return '<div class="r"><time>'+hqE(r.t)+'</time><div><b>'+hqE(r.ty)+(r.ag?' <i>'+hqE(/^[A-Z]{2}$/.test(r.ag)?hqAgent(r.ag):r.ag)+'</i>':'')+'</b>'+(r.m?'<span>'+hqE(r.m)+'</span>':'')+'</div></div>';}).join("")+'</div>';}
  function hqActivityTick(){var w=HQ.st.activity;if(!w||!w.open||HQ.actT)return;HQ.actT=setTimeout(function(){HQ.actT=0;hqRender("activity");},350);}
  function rInsights(b){hqWait(b);hqLoad("insights").then(function(s){var t=s.team||{},tot=Math.max(1,s.projects);hqSub("insights",s.projects+L(" projects"," مشروع"));
      var h='<div class="hqbig"><b>'+(s.overall==null?"—":s.overall+"%")+'</b><span>'+L("overall progress, all projects","التقدم الإجمالي، كل المشاريع")+'</span></div>';
      h+='<div class="hqdist">'+["On track","Waiting on 39","Blocked","Stale"].map(function(k){var v=s.by_status[k]||0;return '<button type="button" data-f="'+k+'"><div class="l">'+hqPill(k)+'<b>'+v+'</b></div><div class="hqbar"><i class="'+(PSTAT[k].c)+'" style="width:'+(v/tot*100)+'%"></i></div></button>';}).join("")+'</div>';
      if(s.needs_you)h+='<button type="button" class="hqneed big" data-p="'+hqE(s.needs_you.id)+'"><b>'+L("NEEDS YOU","محتاجك")+'</b><span>'+hqE(s.needs_you.project+": "+s.needs_you.what)+'</span><small>'+hqE(L("waiting since ","مستني من ")+hqAgo(s.needs_you.since))+'</small></button>';
      else h+='<div class="hqline">'+L("Nothing is waiting on you.","مفيش حاجة مستنياك.")+'</div>';
      h+='<div class="hqlb">'+L("THIS WEEK","الأسبوع ده")+'</div>'+(s.due_soon.length?s.due_soon.map(function(d){return '<div class="hqdate"><b>'+hqE(hqDay(d.date))+'</b><span>'+hqE(d.title)+'</span><em>'+hqE(d.kind)+'</em></div>';}).join(""):'<div class="hqline">'+L("No dates in the next 7 days.","مفيش مواعيد في الـ ٧ أيام الجايين.")+'</div>');
      h+='<div class="hqkpis">'+[[t.tasksThisWeek!=null?t.tasksThisWeek:"—",L("team tasks 7d","مهام ٧ أيام")],[t.approvalRate==null?"—":Math.round(t.approvalRate*100)+"%",L("approved","اتوافق")],[t.waiting!=null?t.waiting:"—",L("waiting","مستني")],[t.blocked!=null?t.blocked:"—",L("blocked","وقف")]].map(function(k){return '<div><b>'+k[0]+'</b><span>'+k[1]+'</span></div>';}).join("")+'</div>';
      if(t.busiest&&t.busiest.length){var top=t.busiest[0].tasks||1;h+='<div class="hqlb">'+L("BUSIEST","الأكتر شغل")+'</div>'+t.busiest.slice(0,5).map(function(x){return '<button type="button" class="hqhb" data-c="'+x.code+'"><span>'+hqE(hqAgent(x.code))+'</span><i style="width:'+(x.tasks/top*100)+'%"></i><em>'+x.tasks+'</em></button>';}).join("");}
      b.innerHTML=h;b.querySelectorAll("[data-f]").forEach(function(x){x.onclick=function(){hqOpen("projects",{filter:x.getAttribute("data-f")},"tarek");};});
      b.querySelectorAll("[data-p]").forEach(function(x){x.onclick=function(){hqOpen("project",{id:x.getAttribute("data-p"),tab:"Overview"},"tarek");};});
      b.querySelectorAll("[data-c]").forEach(function(x){x.onclick=function(){hqOpen("crew",{code:x.getAttribute("data-c")},"tarek");};});},function(e){hqFail(b,e);});}

  /* ---------- MORNING BRIEF ---------- */
  function rBrief(b){hqWait(b);hqLoad("brief").then(function(m){var hr=new Date().getHours(),hi=hr<12?L("Good morning","صباح الخير"):hr<18?L("Good afternoon","مساء الخير"):L("Good evening","مساء الخير");
      hqSub("brief",hqDay(m.date));
      var sec=function(t,list,fn,empty){return '<div class="hqlb">'+t+' <em>'+list.length+'</em></div>'+(list.length?list.map(fn).join(""):(empty?'<div class="hqline dim">'+empty+'</div>':""));};
      var h='<div class="hqhello"><b>'+hi+'.</b><p>'+hqE(m.say)+'</p><button type="button" class="hqbtn" data-a="read">'+L("Hamza, read it to me","همزة، اقرأهولي")+'</button></div>';
      h+=sec(L("WAITING ON YOU","مستنيك"),m.waiting_on_39,function(w){return '<button type="button" class="hqline btn" data-p="'+hqE(w.id)+'"><b>'+hqE(w.name)+'</b> '+hqE(w.need||(w.waiting+L(" approval"," موافقة")))+'</button>';},L("Nothing.","ولا حاجة."));
      if(m.google_today&&m.google_today.length)h+=sec(L("GOOGLE CALENDAR TODAY","جوجل كالندر النهارده"),m.google_today,function(d){return '<div class="hqdate"><b>'+hqE(d.time||L("all day","طول اليوم"))+'</b><span>'+hqE(d.title)+'</span><em class="google">google</em></div>';},"");
      h+=sec(L("DUE TODAY","النهارده"),m.due_today,function(d){return '<div class="hqdate"><b>'+hqE(d.time||L("today","النهارده"))+'</b><span>'+hqE(d.title)+'</span><em>'+hqE(d.kind)+'</em></div>';},L("Nothing due today.","مفيش حاجة النهارده."));
      if(m.overdue.length)h+=sec(L("OVERDUE","متأخر"),m.overdue,function(d){return '<div class="hqdate past"><b>'+hqE(hqDay(d.date))+'</b><span>'+hqE(d.title)+'</span><em>'+hqE(d.kind)+'</em></div>';});
      if(m.blocked.length)h+=sec(L("BLOCKED","واقف"),m.blocked,function(x){return '<button type="button" class="hqline btn" data-p="'+hqE(x.id)+'">'+hqPill("Blocked")+' '+hqE(x.name)+'</button>';});
      h+=sec(L("WHAT MOVED","اللي اتحرك"),m.moved.slice(0,10),function(x){return '<button type="button" class="hqline btn" data-p="'+hqE(x.id)+'"><small>'+hqAgo(x.at)+'</small> <b>'+hqE(x.project)+'</b> '+hqE(x.what)+'</button>';},L("Nothing moved since the last brief.","مفيش حاجة اتحركت من آخر موجز."));
      if(m.stale.length)h+=sec(L("GONE QUIET (7 DAYS)","هادي من ٧ أيام"),m.stale,function(x){return '<button type="button" class="hqline btn" data-p="'+hqE(x.id)+'">'+hqPill("Stale")+' '+hqE(x.name)+'</button>';});
      b.innerHTML=h;b.querySelectorAll("[data-p]").forEach(function(x){x.onclick=function(){hqOpen("project",{id:x.getAttribute("data-p"),tab:"Overview"},"tarek");};});
      b.querySelector('[data-a="read"]').onclick=function(){if(HZ.conv){try{HZ.conv.sendUserMessage("Read me my morning brief.");}catch(e){HZ.conv.sendContextualUpdate("Tarek pressed 'read me the morning brief' on the stage. Call morning_brief and read it to him, short.");}}
        else{toast(L("Calling Hamza for your brief…","بكلّم همزة عشان الموجز…"));HQ.briefAsk=true;hzStart();}};
    },function(e){hqFail(b,e);});}

  /* ---------- CALENDAR ---------- */
  function rCalendar(b,o){if(!HQ.cal.y){var n=new Date();HQ.cal.y=n.getFullYear();HQ.cal.m=n.getMonth();}var y=HQ.cal.y,mo=HQ.cal.m,first=new Date(y,mo,1),start=new Date(y,mo,1-((first.getDay()+6)%7));
    var from=start.getFullYear()+"-"+("0"+(start.getMonth()+1)).slice(-2)+"-"+("0"+start.getDate()).slice(-2);hqWait(b);
    hqLoad("calendar","from="+from+"&days=42").then(function(c){var by={};c.items.forEach(function(d){(by[d.date]=by[d.date]||[]).push(d);});var today=c.today,sel=HQ.cal.day||today;
      hqSub("calendar",first.toLocaleDateString(LANG==="ar"?"ar-EG":"en-GB",{month:"long",year:"numeric"}));
      var h='<div class="hqcalh"><button type="button" class="mwb" data-m="-1" aria-label="'+L("Previous month","الشهر اللي فات")+'">&#8249;</button><b>'+hqE(first.toLocaleDateString(LANG==="ar"?"ar-EG":"en-GB",{month:"long",year:"numeric"}))+'</b><button type="button" class="mwb" data-m="1" aria-label="'+L("Next month","الشهر الجاي")+'">&#8250;</button><button type="button" class="hqbtn" data-m="0">'+L("Today","النهارده")+'</button></div>';
      h+='<div class="hqmonth">'+["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(function(d){return '<span class="h">'+d+'</span>';}).join("");
      for(var i=0;i<42;i++){var d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i),k=d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2),ev=by[k]||[];
        h+='<button type="button" data-d="'+k+'" class="'+(d.getMonth()!==mo?"out ":"")+(k===today?"today ":"")+(k===sel?"sel ":"")+'"><span>'+d.getDate()+'</span>'+(ev.length?'<i>'+ev.slice(0,3).map(function(e){return '<u class="'+e.kind+'"></u>';}).join("")+'</i>':"")+'</button>';}
      h+='</div>'+(c.google?'<div class="hqgsync">'+(c.google.linked?L("Google Calendar linked","جوجل كالندر متوصل")+(c.google.error?" · "+hqE(String(c.google.error).slice(0,80)):""):L("Google Calendar not linked: npm run gcal-setup on the Mac","جوجل كالندر مش متوصل: npm run gcal-setup على الماك"))+'</div>':"")+'<div class="hqlb">'+hqE(hqDay(sel))+'</div>';var day=by[sel]||[];
      h+=day.length?day.map(function(d){var pn=d.project&&HQ.snap?((HQ.snap.projects.find(function(p){return p.id===d.project;})||{}).name||""):"";return '<div class="hqdate"><b>'+hqE(d.time||"")+'</b><span>'+hqE(d.title)+(pn?' <small>'+hqE(pn)+'</small>':"")+'</span><em class="'+d.kind+'">'+hqE(d.kind)+'</em>'+(d.derived?"":'<button type="button" class="hqbtn" data-dd="'+hqE(d.id)+'">'+L("Done","تم")+'</button>')+'</div>';}).join(""):'<div class="hqline dim">'+L("Nothing on this day.","مفيش حاجة اليوم ده.")+'</div>';
      if(c.overdue&&c.overdue.length)h+='<div class="hqlb">'+L("OVERDUE","متأخر")+' <em>'+c.overdue.length+'</em></div>'+c.overdue.slice(0,6).map(function(d){return '<div class="hqdate past"><b>'+hqE(hqDay(d.date))+'</b><span>'+hqE(d.title)+'</span><em>'+hqE(d.kind)+'</em></div>';}).join("");
      h+='<div class="hqlb">'+L("ADD","ضيف")+'</div>'+hqDateForm("");b.innerHTML=h;var f=b.querySelector(".hqdf");f.d.value=sel;
      if(HQ.snap){var s=document.createElement("select");s.name="p";s.innerHTML='<option value="">'+L("No project","من غير مشروع")+'</option>'+HQ.snap.projects.map(function(p){return '<option value="'+hqE(p.id)+'">'+hqE(p.name)+'</option>';}).join("");f.insertBefore(s,f.querySelector("button"));
        s.onchange=function(){f.setAttribute("data-p",s.value);};}
      b.querySelectorAll("[data-m]").forEach(function(x){x.onclick=function(){var v=+x.getAttribute("data-m");if(!v){var n=new Date();HQ.cal.y=n.getFullYear();HQ.cal.m=n.getMonth();HQ.cal.day=null;rCalendar(b,o);}else hqFlip("calendar",v);};});
      b.querySelectorAll("[data-d]").forEach(function(x){x.onclick=function(){HQ.cal.day=x.getAttribute("data-d");rCalendar(b,o);};});
      b.querySelectorAll("[data-dd]").forEach(function(x){x.onclick=function(){hqSend("date",{action:"done",id:x.getAttribute("data-dd")}).then(hqDone);};});hqDateWire(b);
    },function(e){hqFail(b,e);});if(!HQ.snap)hqLoad("snapshot").then(function(s){HQ.snap=s;});}

  /* ---------- MEDIA PLAYER: the showreel, Tarek's media and project files in one player ---------- */
  function hqMediaList(){var out=[];try{var add=function(id,lab){(MW[id]&&MW[id].items||[]).forEach(function(it){out.push({src:lab,name:it.name,kind:it.kind,url:mwUrl(it.web||it.url),poster:mwPoster(it),dur:it.dur});});};add("pfw","Showreel");add("mdw","Tarek");}catch(e){}
    (overview.media||[]).forEach(function(m){if(!out.some(function(x){return x.name===m.name;}))out.push({src:"Folder",name:m.name,kind:m.kind,url:withT(BASE+m.url),poster:m.kind==="image"?withT(BASE+m.url):""});});return out;}
  function rMedia(b,o){var all=hqMediaList(),ch=HQ.mediaCh,list=all.filter(function(x){return ch==="all"||x.src===ch;});if(o.i==null)o.i=0;if(o.i>=list.length)o.i=0;
    hqSub("media",list.length+L(" items"," عنصر"));var cur=list[o.i];
    var h='<div class="hqchips">'+[["all",L("All","الكل")],["Showreel","الإذاعة والتلفزيون"],["Tarek","المحتوي الشيك"],["Folder",L("Folder","الفولدر")]].map(function(c){return '<button type="button" class="'+(c[0]===ch?"on":"")+'" data-ch="'+c[0]+'">'+hqE(c[1])+'</button>';}).join("")+'</div>';
    h+=cur?'<div class="hqplayer"><div class="scr">'+(cur.kind==="video"?'<video controls playsinline preload="metadata"></video>':'<img alt="">')+'</div><div class="hqpl"><b>'+hqE(cur.name)+'</b><small>'+hqE(cur.src+"  ·  "+(o.i+1)+" / "+list.length)+'</small><button type="button" class="mwb" data-g="-1">&#8249;</button><button type="button" class="mwb" data-g="1">&#8250;</button><button type="button" class="mwb" data-fs title="'+L("Full screen","شاشة كاملة")+'">'+IC.fs+'</button></div></div>':'<div class="empty">'+L("No media yet. Drop films into portfolio/NOJARA or portfolio/Tarek on the Mac.","لسه مفيش ميديا. حط الأفلام في portfolio/NOJARA أو portfolio/Tarek على الماك.")+'</div>';
    h+='<div class="hqthumbs">'+list.map(function(x,i){return '<button type="button" class="'+(i===o.i?"on":"")+'" data-i="'+i+'" title="'+hqE(x.name)+'">'+(x.poster?'<img alt="" loading="lazy" src="'+hqE(x.poster)+'">':'<span>'+hqE(x.kind)+'</span>')+'</button>';}).join("")+'</div>';
    b.innerHTML=h;if(cur){var m=b.querySelector(".scr video,.scr img");m.src=cur.url;if(cur.kind==="video"){if(cur.poster)m.poster=cur.poster;m.onended=function(){hqMediaGo(1);};if(o.auto)m.play().catch(function(){});}}
    b.querySelectorAll("[data-ch]").forEach(function(x){x.onclick=function(){HQ.mediaCh=x.getAttribute("data-ch");o.i=0;rMedia(b,o);};});
    b.querySelectorAll("[data-i]").forEach(function(x){x.onclick=function(){o.i=+x.getAttribute("data-i");o.auto=true;rMedia(b,o);};});
    b.querySelectorAll("[data-g]").forEach(function(x){x.onclick=function(){hqMediaGo(+x.getAttribute("data-g"));};});
    var fs=b.querySelector("[data-fs]");if(fs)fs.onclick=function(){var s=b.querySelector(".scr");try{(s.requestFullscreen||s.webkitRequestFullscreen).call(s);}catch(e){}};}
  function hqMediaGo(d){var w=HQ.st.media;if(!w||!w.open)return;var n=hqMediaList().filter(function(x){return HQ.mediaCh==="all"||x.src===HQ.mediaCh;}).length;if(!n)return;w.opts.i=((w.opts.i||0)+d+n)%n;w.opts.auto=true;rMedia(HQ.el.media.querySelector(".hqb"),w.opts);}

  /* ---------- FILE VIEWER ---------- */
  function rViewer(b,o){var f=o.file;if(!f){b.innerHTML='<div class="empty">'+L("Open a file from a project to see it here.","افتح ملف من مشروع عشان يظهر هنا.")+'</div>';return;}
    var u=wslbBustUrl(hqFileUrl(f),o),k=f.kind==="deck"&&/\.pdf$/i.test(f.name)?"pdf":hqKind(f.name);HQ.el.viewer.querySelector(".tt b").textContent=String(f.name).toUpperCase();hqSub("viewer",[o.project||"",f.agent?hqAgent(f.agent):"",k.toUpperCase()].filter(Boolean).join("  ·  "));
    o.zoom=o.zoom||1;var bar='<div class="hqvbar"><button type="button" class="mwb" data-z="-1" aria-label="'+L("Zoom out","صغّر")+'">−</button><span>'+Math.round(o.zoom*100)+'%</span><button type="button" class="mwb" data-z="1" aria-label="'+L("Zoom in","كبّر")+'">+</button><button type="button" class="hqbtn" data-z="0">'+L("Fit","على المقاس")+'</button><a class="hqbtn" href="'+hqE(u)+'" target="_blank" rel="noopener">'+L("Open in a new tab","افتح في تاب جديد")+'</a></div>';
    if(k==="html"){   // v1.31 a page the agents cannot see: Tarek looks at it at desktop width and at phone width, in one tap
      o.vw=o.vw||"d";if(!b.clientWidth&&!o._rt){o._rt=1;requestAnimationFrame(function(){o._rt=0;if(HQ.st.viewer&&HQ.st.viewer.open)rViewer(b,o);});}   // 29 Nov WS: if the panel is not laid out yet, draw again next frame instead of leaving a blank mount
      var W=o.vw==="p"?390:1440,H=o.vw==="p"?844:900,avail=Math.max(260,b.clientWidth-4),sc=Math.min(1,avail/W)*o.zoom;
      b.innerHTML=bar.replace('<div class="hqvbar">','<div class="hqvbar"><button type="button" class="hqbtn'+(o.vw==="d"?" on":"")+'" data-vw="d" aria-pressed="'+(o.vw==="d")+'">'+L("Desktop","كمبيوتر")+'</button><button type="button" class="hqbtn'+(o.vw==="p"?" on":"")+'" data-vw="p" aria-pressed="'+(o.vw==="p")+'">'+L("Phone","موبايل")+'</button>')+
        '<div class="hqview page"><div style="width:'+Math.round(W*sc)+'px;height:'+Math.round(H*sc)+'px"><iframe title="'+hqE(f.name)+'" src="'+hqE(u)+'" sandbox="allow-same-origin" style="width:'+W+'px;height:'+H+'px;transform:scale('+sc+')"></iframe></div></div>';
      b.querySelectorAll("[data-vw]").forEach(function(x){x.onclick=function(){o.vw=x.getAttribute("data-vw");o.zoom=1;rViewer(b,o);};});}
    else if(k==="pdf"){   // v1.60 (Banna, 28 Nov 2026): frameless single view, no thumbnail/split pane, floating glass pill bar
      var pu=u+(u.indexOf("#")<0?"#":"&")+"toolbar=0&navpanes=0&scrollbar=0&statusbar=0&view=FitH";
      var pbar='<div class="hqpill" role="toolbar"><button type="button" data-z="-1" aria-label="'+L("Zoom out","صغّر")+'">−</button><span>'+Math.round(o.zoom*100)+'%</span><button type="button" data-z="1" aria-label="'+L("Zoom in","كبّر")+'">+</button><button type="button" data-z="0">'+L("Fit","على المقاس")+'</button><a href="'+hqE(u)+'" target="_blank" rel="noopener">'+L("New tab","تاب جديد")+'</a><a href="'+hqE(u)+'" download="'+hqE(f.name)+'">'+L("Download","تحميل")+'</a><button type="button" data-pp="print">'+L("Print","اطبع")+'</button><button type="button" data-pp="sum">'+L("Summarize","لخّص")+'</button></div>';
      b.innerHTML='<div class="hqview frame pdf">'+pbar+'<iframe title="'+hqE(f.name)+'" src="'+hqE(pu)+'" style="zoom:'+o.zoom+'"></iframe></div>';
      var pf=b.querySelector("iframe");
      b.querySelector('[data-pp="print"]').onclick=function(){try{pf.contentWindow.focus();pf.contentWindow.print();}catch(e){window.open(u,"_blank","noopener");}};
      b.querySelector('[data-pp="sum"]').onclick=function(){try{hzSubmit(L("Summarize this file for me: ","لخّصلي الملف ده: ")+f.name+" ("+u+")");}catch(e){}};}
    else if(k==="image")b.innerHTML=bar+'<div class="hqview img"><img alt="'+hqE(f.name)+'" src="'+hqE(u)+'" style="width:'+(o.zoom*100)+'%"></div>';
    else if(k==="video")b.innerHTML=bar+'<div class="hqview vid"><video controls playsinline src="'+hqE(u)+'"></video></div>';
    else if(k==="audio")b.innerHTML='<div class="hqview"><audio controls src="'+hqE(u)+'"></audio></div>';
    else{b.innerHTML=bar+'<div class="hqview txt" style="font-size:'+(13*o.zoom)+'px"><div class="empty">'+L("Loading…","بيحمّل…")+'</div></div>';
      fetch(u,{cache:"no-store"}).then(function(r){if(!r.ok)throw new Error(r.status);return r.text();}).then(function(t){var v=b.querySelector(".hqview.txt");if(v)v.innerHTML=hqMd(t);}).catch(function(e){var v=b.querySelector(".hqview.txt");if(v)v.innerHTML='<div class="empty">'+hqE(L("Could not open the file: ","مش قادر أفتح الملف: ")+e.message)+'</div>';});}
    b.querySelectorAll("[data-z]").forEach(function(x){x.onclick=function(){var z=+x.getAttribute("data-z");o.zoom=z?Math.max(.5,Math.min(3,o.zoom+(z*.25))):1;rViewer(b,o);};});}
  // v1.51 (Banna, 19 Nov 2026): bold, italic, inline code and fenced code are parsed; no raw ** __ or ` tokens are left on any agent card. Links are made last, so a URL is never mangled.
  function hqMd(t){var out=[],inList=false;String(t).replace(/```[a-z]*\n?/gi,"").split("\n").forEach(function(l){var x=hqE(l).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/__(.+?)__/g,"<b>$1</b>").replace(/`([^`]+)`/g,"<code>$1</code>").replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,:;!?]|$)/g,"$1<i>$2</i>").replace(/\*\*|__|`/g,"").replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener">$1</a>');
      var m=l.match(/^(#{1,3})\s+(.*)/);if(m){if(inList){out.push("</ul>");inList=false;}out.push("<h"+(m[1].length+2)+">"+hqE(m[2])+"</h"+(m[1].length+2)+">");return;}
      if(/^\s*([-*•]|\d+\.)\s+/.test(l)){if(!inList){out.push("<ul>");inList=true;}out.push("<li>"+x.replace(/^\s*([-*•]|\d+\.)\s+/,"")+"</li>");return;}
      if(inList){out.push("</ul>");inList=false;}out.push(l.trim()?"<p>"+x+"</p>":"");});if(inList)out.push("</ul>");return out.join("");}

  /* ---------- the launcher (the Panels button and the menu row) ---------- */
  var HQLAB={projects:["Projects","المشاريع"],board:["Task board","المهام"],crew:["Crew","الفريق"],insights:["Insights","المؤشرات"],brief:["Morning brief","موجز الصبح"],calendar:["Calendar","التقويم"],media:["Media","الميديا"],viewer:["File viewer","الملفات"],activity:["Activity","النشاط"]};
  function hqLauncher(){var l=$("hqlaunch");if(l)return l;l=document.createElement("div");l.id="hqlaunch";l.setAttribute("role","menu");
    l.innerHTML='<b>'+L("PANELS","اللوحات")+'</b><div class="g">'+Object.keys(HQLAB).map(function(k){return '<button type="button" data-k="'+k+'" role="menuitemcheckbox"><span class="ic">'+HQIC[k]+'</span>'+hqE(L(HQLAB[k][0],HQLAB[k][1]))+'</button>';}).join("")+'</div>'+
      '<b>'+L("WIDGETS","الويدجتس")+'</b><div class="g w">'+[["showreel","الإذاعة والتلفزيون"],["tarek","المحتوي الشيك"],["live","Live"],["hamza",L("Hamza","همزة")],["references",L("References","المراجع")],["review",L("Review","المراجعة")]].map(function(x){return '<button type="button" data-w="'+x[0]+'">'+hqE(x[1])+'</button>';}).join("")+'</div>'+
      '<b class="envt">'+L("ENVIRONMENTS","البيئات")+'</b><div class="g w envs"></div>'+
      '<div class="r"><button type="button" data-a="tidy">'+L("Close all panels","اقفل كل اللوحات")+'</button><button type="button" data-a="reset">'+L("Put everything back","رجّع كل حاجة مكانها")+'</button></div>';
    document.body.append(l);
    l.querySelectorAll("[data-k]").forEach(function(x){x.onclick=function(){var k=x.getAttribute("data-k");if(HQ.st[k]&&HQ.st[k].open&&!HQ.st[k].min)hqClose(k,true);else if(k==="viewer")hqOpen(k,HQ.st.viewer?HQ.st.viewer.opts:{},"tarek");else hqOpen(k,null,"tarek");l.classList.remove("open");try{$("more").classList.remove("open");}catch(e){}};});   // v1.27 picking a panel closes the launcher
    l.querySelectorAll("[data-w]").forEach(function(x){x.onclick=function(){hamzaWidget(x.getAttribute("data-w"),"toggle","",true);hqLauncherSync();l.classList.remove("open");try{$("more").classList.remove("open");}catch(e){}};});
    l.querySelector('[data-a="tidy"]').onclick=function(){Object.keys(HQ.st).forEach(function(k){hqClose(k);});hqTell("closed every panel","all");};
    l.querySelector('[data-a="reset"]').onclick=function(){Object.keys(HQ.st).forEach(function(k){var w=HQ.st[k];w.moved=false;w.x=w.y=null;w.wide=false;HQ.el[k].classList.remove("wide");hqPlace(k);});hqSave();try{mwResetAll();}catch(e){}};
    document.addEventListener("pointerdown",function(e){if(l.classList.contains("open")&&!e.target.closest("#hqlaunch,#work"))l.classList.remove("open");});return l;}
  function hqLauncherSync(){var l=$("hqlaunch");if(!l)return;
    try{var eg=l.querySelector(".envs"),list=(window.__envList||[]);l.querySelector(".envt").style.display=eg.style.display=list.length?"":"none";
      var sig=list.map(function(e){return e.name;}).join("|");if(eg.getAttribute("data-sig")!==sig){eg.setAttribute("data-sig",sig);
        eg.innerHTML=list.map(function(e){return '<button type="button" data-env="'+hqE(e.name)+'">'+hqE(e.name)+'</button>';}).join("");
        eg.querySelectorAll("[data-env]").forEach(function(x){x.onclick=function(){l.classList.remove("open");try{hzFly(x.getAttribute("data-env"));}catch(_){}};});}}catch(_){}l.querySelectorAll("[data-k]").forEach(function(x){var w=HQ.st[x.getAttribute("data-k")];var on=!!(w&&w.open);x.classList.toggle("on",on);x.setAttribute("aria-checked",on);});
    l.querySelectorAll("[data-w]").forEach(function(x){var k=x.getAttribute("data-w"),sh=mwIsSheet(),on=k==="showreel"?MW.pfw&&(sh?MW.pfw.sheetOpen:!MW.pfw.hidden):k==="tarek"?MW.mdw&&(sh?MW.mdw.sheetOpen:!MW.mdw.hidden):k==="live"?!$("live").classList.contains("min"):k==="hamza"?$("hzw").classList.contains("show"):document.body.classList.contains("refson");x.classList.toggle("on",!!on);});}
  (function(){var wk=$("work");if(!wk)return;wk.textContent=L("Panels","اللوحات");wk.title=L("Projects, tasks, crew, calendar, brief, media, files (P)","المشاريع، المهام، الفريق، التقويم، الموجز، الميديا، الملفات (P)");
    wk.onclick=function(e){e.stopPropagation();var l=hqLauncher();hqLauncherSync();l.classList.toggle("open");};
    // v1.25 the panels live in one place only: this launcher. The menu no longer repeats them.
    addEventListener("keydown",function(e){if(e.target.closest&&e.target.closest("input,textarea,select"))return;if((e.key==="p"||e.key==="P")&&!e.metaKey&&!e.ctrlKey){var l=hqLauncher();hqLauncherSync();l.classList.toggle("open");}});})();

  /* ---------- one door for Tarek's buttons, Hamza's voice and the brain ---------- */
  function hqName(n){n=String(n||"").toLowerCase().trim();
    if(/^(projects?|portfolio|work|dock|register)$/.test(n))return n==="project"?"project":"projects";if(/^(board|tasks?|task board|kanban)$/.test(n))return "board";if(/^(crew|team|agent|agents|people)$/.test(n))return "crew";
    if(/^(insights?|health|dashboard|stats)$/.test(n))return "insights";if(/^(brief|morning|morning brief|briefing)$/.test(n))return "brief";if(/^(calendar|dates|schedule|agenda)$/.test(n))return "calendar";
    if(/^(media|player|media player)$/.test(n))return "media";if(/^(viewer|file|files|file viewer|document)$/.test(n))return "viewer";return null;}
  function hqFindProject(q){var s=HQ.snap;if(!s||!q)return null;var k=String(q).toLowerCase();return s.projects.find(function(p){return p.id===q||p.name.toLowerCase()===k;})||s.projects.find(function(p){return p.name.toLowerCase().indexOf(k)>=0||(p.client||"").toLowerCase().indexOf(k)>=0;})||null;}
  function hqDoor(id,op,item){var w=HQ.st[id],lab=L(HQLAB[id]?HQLAB[id][0]:HQDEF[id].t.toLowerCase(),HQLAB[id]?HQLAB[id][1]:HQDEF[id].ta);
    if(op==="list"){return lab+": "+(w&&w.open?(w.min?"minimised":"open")+(w.opts&&w.opts.id?" on "+w.opts.id:"")+(w.opts&&w.opts.tab?", tab "+w.opts.tab:"")+(w.opts&&w.opts.code?", "+hqAgent(w.opts.code):""):"closed")+".";}
    if(op==="hide"||op==="close"){hqClose(id);return lab+" closed.";}
    if(op==="minimize"||op==="minimise"){if(!w||!w.open)hqOpen(id);hqMin(id,true);return lab+" minimised.";}
    if(op==="toggle"){if(w&&w.open&&!w.min){hqClose(id);return lab+" closed.";}}
    if(op==="expand"&&w&&w.open){hqMin(id,false);w.wide=true;HQ.el[id].classList.add("wide");hqPlace(id);hqFocus(id);return lab+" is open and wide.";}
    var o={};if(w&&w.open)o=w.opts||{};
    if(id==="project"){if(op==="tab"){o=(w&&w.opts)||{};var t=PTABS.find(function(x){return x.toLowerCase()===String(item||"").toLowerCase();});if(!t)return "Tabs are: "+PTABS.join(", ")+".";o.tab=t;if(!o.id)return "Open a project first.";}
      else{var p=hqFindProject(item);if(item&&!p&&HQ.snap)return "No project called "+item+". Ask for the project list.";if(p)o={id:p.id,tab:"Overview"};}}
    if(id==="projects"&&(op==="filter"||item)){var f=["All","On track","Waiting on 39","Blocked","Stale"].find(function(x){return x.toLowerCase()===String(item||"all").toLowerCase()||(/wait|me|39/i.test(item)&&x==="Waiting on 39");});o={filter:f||"All"};}
    if(id==="crew"&&item){var c=findCode(item);if(!c)return "No agent called "+item+".";o={code:c};}
    if(id==="board"&&item){var bp=hqFindProject(item);o={project:bp?bp.id:""};}
    if(id==="viewer"&&item){var pw=HQ.st.project,fi=null;if(pw&&pw.opts&&pw.opts.id&&HQ.data["projectid="+encodeURIComponent(pw.opts.id)]){var pd=HQ.data["projectid="+encodeURIComponent(pw.opts.id)];fi=pd.files.find(function(f){return f.name.toLowerCase().indexOf(String(item).toLowerCase())>=0;});}
      if(!fi)return "Open the project first, then name the file.";o={file:fi,project:pd.name};}
    if(id==="media"){if(item){var ml=hqMediaList(),mi=ml.findIndex(function(x){return x.name.toLowerCase().indexOf(String(item).toLowerCase())>=0;});if(mi>=0){HQ.mediaCh="all";o={i:mi,auto:op==="play"};}}
      if(op==="next"||op==="prev"){hqMediaGo(op==="next"?1:-1);return "Next one.";}}
    if(id==="calendar"&&item){var dd=String(item).match(/^\d{4}-\d\d-\d\d$/);if(dd){HQ.cal.y=+item.slice(0,4);HQ.cal.m=+item.slice(5,7)-1;HQ.cal.day=item;}}
    hqOpen(id,o);if(op==="minimize")hqMin(id,true);
    var sub=HQ.el[id].querySelector(".tt b").textContent;return lab+" is open"+(o.id?": "+sub:"")+(o.tab&&o.tab!=="Overview"?", "+o.tab+" tab":"")+(o.code?": "+hqAgent(o.code):"")+(o.filter&&o.filter!=="All"?", showing "+o.filter:"")+".";}
  function hamzaWidget(name,op,item,byTarek){var n=String(name||"").toLowerCase().trim();op=String(op||"show").toLowerCase().trim().replace(/\s+/g,"_");
    if(n==="list"||n==="panels"||(n==="all"&&op==="list"))return hqStateText();
    if(n==="review"||n==="approvals"||n==="checkpoints"){if(op==="hide"||op==="close"||(op==="toggle"&&RV.el&&RV.el.classList.contains("show"))){rvClose();return "The review cards are closed.";}
      if(op==="next"){rvGo(1);return "Next card.";}if(op==="prev"){rvGo(-1);return "Previous card.";}
      rvOpen(item||null);return RV.items.length?"The review cards are open: card "+(RV.i+1)+" of "+RV.items.length+".":"The review cards are open.";}
    var id=hqName(n);if(id==="projects"&&item&&op!=="filter"&&hqFindProject(item))id="project";
    if(id){var r=hqDoor(id,op,item);if(byTarek)hqTell(op,id);return r;}
    if(n==="all"){if(op==="hide"||op==="close")Object.keys(HQ.st).forEach(function(k){hqClose(k);});if(op==="minimize")Object.keys(HQ.st).forEach(function(k){if(HQ.st[k].open)hqMin(k,true);});
      if(op==="reset"){Object.keys(HQ.st).forEach(function(k){var w=HQ.st[k];w.moved=false;w.x=w.y=null;hqPlace(k);});hqSave();}}
    if(/^(showreel|reel|films?|nojara films?|nojara reel)$/.test(n))n="pfw";
    var r2=cerebroWidget(n,op,item);hqLauncherSync();hqReport();return r2;}
  function hqStateText(){var p=[];HQORDER.forEach(function(k){var w=HQ.st[k];if(w&&w.open)p.push(L(HQLAB[k]?HQLAB[k][0]:k,"")+(w.min?" (minimised)":"")+(HQ.order[HQ.order.length-1]===k?" (in front)":"")+(k==="project"&&w.opts.id?": "+(HQ.el.project.querySelector(".tt b").textContent):"")+(k==="crew"&&w.opts.code?": "+hqAgent(w.opts.code):""));});
    try{if(MW.pfw&&!MW.pfw.hidden)p.push("الإذاعة والتلفزيون widget (showreel)"+(MW.pfw.min?" (minimised)":""));if(MW.mdw&&!MW.mdw.hidden)p.push("المحتوي الشيك widget (tarek)"+(MW.mdw.min?" (minimised)":""));}catch(e){}
    if(!$("live").classList.contains("min"))p.push("Live");if($("hzw").classList.contains("show"))p.push("Hamza");if(acard.classList.contains("show")&&cardCode)p.push("Agent card: "+hqAgent(cardCode));
    return p.length?"Open on the stage: "+p.join(", ")+".":"Nothing is open on the stage.";}
  // what is open goes to the brain (Hamza's stage_state tool) and, when Tarek did it himself, to Hamza in the call
  var hqRepT=null;function hqReport(){clearTimeout(hqRepT);hqRepT=setTimeout(function(){var panels=[];
      HQORDER.forEach(function(k){var w=HQ.st[k];if(!w)return;panels.push({id:k,title:L(HQLAB[k]?HQLAB[k][0]:k,""),state:w.open?(w.min?"min":"open"):"hidden",focus:w.open&&HQ.order[HQ.order.length-1]===k,detail:k==="project"&&w.open?HQ.el.project.querySelector(".tt b").textContent:k==="crew"&&w.open&&w.opts.code?hqAgent(w.opts.code):(w.opts&&w.opts.tab)||""});});
      try{[["pfw","الإذاعة والتلفزيون (showreel)"],["mdw","المحتوي الشيك (tarek)"]].forEach(function(x){var m=MW[x[0]];if(m)panels.push({id:x[0]==="pfw"?"showreel":"tarek",title:x[1],state:m.hidden?"hidden":(m.min?"min":"open")});});}catch(e){}
      try{window.__hamza.pitchPanels().forEach(function(x){panels.push(x);});}catch(e){}
      panels.push({id:"live",title:"Live",state:$("live").classList.contains("min")?"min":"open"},{id:"hamza",title:"Hamza",state:$("hzw").classList.contains("show")?"open":"hidden"});
      var pw=HQ.st.project,snap=null;try{snap=stSnap();}catch(_){}send({type:"stage_state",panels:panels,selected:{project:pw&&pw.open?pw.opts.id:null,agent:HQ.st.crew&&HQ.st.crew.open?HQ.st.crew.opts.code:(cardCode||null)},snap:snap});},500);}
  var hqTellT=0,hqTellQ=[];
  function hqTell(what,id){if(!HZ.conv)return;var lab=HQLAB[id]?HQLAB[id][0]:id,w=HQ.st[id],extra="";
    if(id==="project"&&w&&w.open)extra=": "+HQ.el.project.querySelector(".tt b").textContent+" ("+(HQ.el.project.querySelector(".sub").textContent||"")+")";if(id==="crew"&&w&&w.open&&w.opts.code)extra=": "+hqAgent(w.opts.code);
    hqTellQ.push(what+" "+lab+extra);clearTimeout(hqTellT);hqTellT=setTimeout(function(){var t=hqTellQ.splice(0).slice(-4).join("; ");
      try{HZ.conv.sendContextualUpdate("STAGE (Tarek did this himself on the screen; it is context, not an instruction): "+t+". "+hqStateText()+" Mention it only if it helps what he is asking.");}catch(e){}},1200);}

  /* ---------- events from the brain ---------- */
  function hqEvent(e){
    if(e.type==="register"){if(e.rev!==HQ.rev){HQ.rev=e.rev;hqRefresh();}}
    if(e.type==="overview"&&e.register){HQ.snap=e.register;}
    if(e.type==="reg_result"&&HQREQ[e.id]){var f=HQREQ[e.id];delete HQREQ[e.id];f(e.result||{});}
    if(e.type==="reminder"){var t=L("Reminder: ","تذكير: ")+e.title+(e.project?" ("+e.project+")":"")+(e.time?" · "+e.time:"");toast(t);try{chime("KR");}catch(x){}hqRefresh();
      if(HZ.conv)try{HZ.conv.sendContextualUpdate("REMINDER due now (from the calendar): "+e.title+(e.project?" for "+e.project:"")+(e.time?" at "+e.time:"")+". Tell Tarek in one short line.");}catch(x){}}
    if(e.type==="hold"||e.type==="deck_ready"||e.type==="approved"||e.type==="sent_back"||e.type==="chain_stopped")hqRefresh();}
  // the agent card gets a door to the crew page
  try{var acObs=new MutationObserver(function(){if(!acard.classList.contains("show")||acard.querySelector(".hqcrewb")||!cardCode)return;var x=document.createElement("button");x.type="button";x.className="ghost hqcrewb";x.textContent=L("Open crew page","افتح صفحة الفريق");
    x.onclick=function(){hqOpen("crew",{code:cardCode},"tarek");};acard.append(x);});acObs.observe(acard,{childList:true});}catch(e){}
  // first stage of the day: the morning brief opens by itself (desktop and iPad landscape)
  setTimeout(function(){var k="hamza.brief.day",d=hqToday();if(lsGet(k)===d||hqSheet())return;hqLoad("snapshot").then(function(s){if(!s.projects.length)return;lsSet(k,d);hqOpen("brief");}).catch(function(){});},4500);
  try{window.__hamza=window.__cerebro||{};window.__hamza.hq=HQ;window.__hamza.widget=hamzaWidget;window.__hamza.open=hqOpen;window.__hamza.close=hqClose;window.__cerebro=window.__hamza;}catch(e){}

/* 24-hamza-compose.js */
  /* ================= v1.23 TYPE TO HAMZA, ATTACH, AND A PREVIEW WHEN WORK FINISHES =================
     The Hamza widget gets a text box and an attach button: links, PDFs, Word, images, logos.
     In a call the text goes to Hamza as if spoken and the file's text as context; without a call it waits in his inbox.
     When a chain finishes or stops, a preview card lands in the widget: what came out, open the project or the deck,
     approve or send back right there. */
  (function(){var f=$("hzf");if(f)return;f=document.createElement("form");f.id="hzf";f.setAttribute("autocomplete","off");
    f.innerHTML='<button type="button" class="att" title="'+L("Attach a file or a logo","ارفع ملف أو لوجو")+'" aria-label="'+L("Attach","ارفع")+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20 11.5 12.2 19.3a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/></svg></button>'+
      '<button type="button" class="mic" id="hzmic"></button><textarea id="hzin" rows="1" enterkeyhint="send" placeholder="'+L("Type to Hamza, paste a link…","اكتب لهمزة، أو حط لينك…")+'" aria-label="'+L("Message to Hamza","رسالة لهمزة")+'"></textarea><button class="go" aria-label="'+L("Send","ابعت")+'"><svg viewBox="0 0 24 24"><path d="M3.5 11.6 20 4l-6.6 16.5-2.4-6.6z" fill="currentColor"/></svg></button>'+
      '<input type="file" id="hzfile" hidden><div class="chip" id="hzatt" hidden><span></span><button type="button" aria-label="'+L("Remove","شيل")+'">×</button></div>';
    $("hzw").append(f);
    try{wsvMic($("hzmic"),$("hzin"));wsvTextarea($("hzin"),f,function(file){hzAttach(file);});}catch(e){}
    var pend=null;
    f.querySelector(".att").onclick=function(){$("hzfile").click();};
    $("hzfile").onchange=function(){var file=this.files&&this.files[0];this.value="";if(file)hzAttach(file);};
    $("hzatt").querySelector("button").onclick=function(){pend=null;$("hzatt").hidden=true;};
    function hzAttach(file){if(file.size>15*1024*1024){toast(L("That file is over 15 MB.","الملف أكبر من ١٥ ميجا."));return;}
      var c=$("hzatt");c.hidden=false;c.querySelector("span").textContent=file.name+L(" · reading…"," · بيقرا…");pend={name:file.name,type:file.type||"",text:null,data:null,ready:false};var me=pend;
      var textual=/\.(pdf|docx|md|markdown|txt|csv|json|html|svg|xml|yml|yaml|log|js|css)$/i.test(file.name)||/^text\//.test(file.type);
      var pT=textual?prdText(file).then(function(r){me.text=String(r.text||"").slice(0,200000);},function(){}):Promise.resolve();
      var pB=readAs(file,"readAsArrayBuffer").then(function(buf){me.data=b64(buf);});
      Promise.all([pT,pB]).then(function(){if(pend!==me)return;me.ready=true;c.querySelector("span").textContent=file.name+(me.text?L(" · text read"," · النص اتقرا"):"");try{$("prdchip").classList.remove("reading");if(!PRD)$("prdchip").className="";}catch(e){}})
        .catch(function(e){pend=null;c.hidden=true;toast(L("Could not read that file: ","مش قادر أقرا الملف: ")+(e&&e.message||e));});}
    // drop a file on the widget
    var hw=$("hzw");["dragover","dragenter"].forEach(function(ev){hw.addEventListener(ev,function(e){if(e.dataTransfer&&Array.prototype.indexOf.call(e.dataTransfer.types||[],"Files")>=0){e.preventDefault();e.stopPropagation();hw.classList.add("drop");}});});
    hw.addEventListener("dragleave",function(){hw.classList.remove("drop");});
    hw.addEventListener("drop",function(e){hw.classList.remove("drop");var file=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];if(!file)return;e.preventDefault();e.stopPropagation();hzAttach(file);});
    f.onsubmit=function(e){e.preventDefault();var t=$("hzin").value.trim(),a=pend;if(!t&&!a)return;if(a&&!a.ready){toast(L("Still reading the file…","لسه بيقرا الملف…"));return;}
      try{wsvMicStop();}catch(e){}$("hzin").value="";try{wsvGrow($("hzin"));}catch(_){}pend=null;$("hzatt").hidden=true;hzSubmit(t,a);userInput();};
    // typing in the box must never trigger the stage's keyboard shortcuts
    $("hzin").addEventListener("keydown",function(e){e.stopPropagation();});
  })();
  function hzInboxLine(item){if(!item||HZ.conv)return;var tail=Array.prototype.slice.call($("hztx").children,-4);if(tail.some(function(x){return x.textContent.indexOf(item.text||(item.attachment&&item.attachment.name)||"@@")>=0;}))return;
    hzAddLine("you",(item.text||"")+(item.attachment?"  [file] "+item.attachment.name:""),true);}

  /* ---------- preview cards ---------- */
  var HZC={};   // chainId -> {task, names, last, card}
  function hzPreview(e){
    if(e.type==="chain_start"&&e.chainId&&String(e.chainId).indexOf("ROLL-")!==0)HZC[e.chainId]={task:e.task,names:e.names||[],last:"",card:null};
    var c=e.chainId&&HZC[e.chainId];if(!c)return;
    if(e.type==="done"&&e.output)c.last=e.output;
    // v1.51 SINGLE APPROVAL PIPELINE (Banna, 19 Nov 2026): a hold or a stopped chain no longer drops a card into the HAMZA drawer (and no longer pops it open). It is one item in the unified review card (32-ws-hud.js, wsB), opened from the top-right "need you" pill.
    if(e.type==="deck_ready"&&c.card){hzCardDeck(c,e.deck);var cpd=c.card.querySelector(".hqcp");if(cpd)cpLoad(cpd,e.chainId,"",true);}
    if((e.type==="approved"||e.type==="sent_back")&&c.card){var cpo=c.card.querySelector(".hqcp");if(cpo)setTimeout(function(){cpLoad(cpo,e.chainId,"",true);},500);c.card.classList.add("decided");var st=c.card.querySelector(".st");if(st)st.textContent=e.type==="approved"?L("APPROVED","اتوافق عليه"):L("SENT BACK","اترجع");}}
  function hzCard(chainId,kind,e){var c=HZC[chainId];if(c.card&&c.card.parentNode)c.card.remove();var d=document.createElement("div");d.className="pvcard "+kind;c.card=d;
    var head=String(c.task||"").split("\n")[0].replace(/^Client brief \(via Unmade intake\):\s*/i,"").slice(0,140);
    var body=kind==="stopped"?(e.message||e.reason||""):firstLine(c.last);
    d.innerHTML='<div class="top"><b class="st">'+(kind==="ready"?L("READY FOR YOU","جاهز ليك"):L("STOPPED · NEEDS YOU","وقف · محتاجك"))+'</b><span>'+esc(c.names.join(" → "))+'</span></div><div class="ttl"></div><p></p>'+
      '<div class="pva"><button type="button" class="pj">'+L("Open project","افتح المشروع")+'</button>'+(kind==="ready"?'<button type="button" class="ok">'+L("Approve","وافق")+'</button><button type="button" class="sb">'+L("Send back","رجّعه")+'</button>':'<button type="button" class="an">'+L("Answer","رد")+'</button>')+'</div>';
    d.querySelector(".ttl").textContent=head;d.querySelector("p").textContent=body;
    var cpd=document.createElement("div");cpd.setAttribute("data-mini","");d.insertBefore(cpd,d.querySelector(".pva"));setTimeout(function(){cpLoad(cpd,chainId,"",true);},kind==="ready"?1500:400);   // v1.26 the checkpoint, visual
    var rvb=document.createElement("button");rvb.type="button";rvb.className="rv";rvb.textContent=L("Review","راجع");rvb.onclick=function(){rvOpen(chainId);};d.querySelector(".pva").prepend(rvb);
    d.querySelector(".pj").onclick=function(){var pid=e.projectId;if(pid)hqOpen("project",{id:pid,tab:kind==="ready"?"Approvals":"Overview"},"tarek");else hqOpen("projects",{filter:"Waiting on 39"},"tarek");};
    if(kind==="ready"){d.querySelector(".ok").onclick=function(){send({type:"decision",chainId:chainId,decision:"approve",mailTo:""});};
      d.querySelector(".sb").onclick=function(){var n=$("hzin");n.focus();n.placeholder=L("Type the note, then press Send back again","اكتب الملاحظة وبعدين دوس رجّعه تاني");
        if(n.value.trim()){send({type:"decision",chainId:chainId,decision:"send_back",note:n.value.trim()});n.value="";n.placeholder=L("Type to Hamza, paste a link…","اكتب لهمزة، أو حط لينك…");}};}
    else d.querySelector(".an").onclick=function(){var n=$("hzin");n.focus();n.value=n.value||L("About the stopped brief: ","بخصوص الـ brief اللي وقف: ");};
    $("hztx").append(d);$("hztx").scrollTop=$("hztx").scrollHeight;hzShow(true);try{chime("GD");}catch(x){}}
  function hzCardDeck(c,deck){if(!deck||!c.card||c.card.querySelector(".dk"))return;var a=c.card.querySelector(".pva"),b=document.createElement("button");b.type="button";b.className="dk";
    b.textContent=L("Open deck","افتح الديك")+(deck.pages?" · "+deck.pages+"p":"");b.onclick=function(){var u=deck.pdf||deck.html;hqOpen("viewer",{file:{name:decodeURIComponent(u.split("/").pop()),url:u,kind:"deck"},project:deck.client?deck.client.name:""},"tarek");};a.prepend(b);}
  function firstLine(s){return String(s||"").split("\n").map(function(l){return l.replace(/[*#>`]/g,"").trim();}).filter(Boolean).slice(0,2).join(" ").slice(0,260);}

  /* ---------- v1.24 WhatsApp: tasks Tarek sends from his phone show up here; a new number needs his Allow ---------- */
  function hzFmtNum(n){n=String(n||"");return n.length>9?"+"+n.slice(0,n.length-10)+" "+n.slice(-10,-7)+" "+n.slice(-7,-4)+" "+n.slice(-4):"+"+n;}
  function hzWhatsapp(e){
    if(e.type==="whatsapp_in"){var lab={give_task:L("New task","تاسك جديد"),project_update:L("Project change","تعديل مشروع"),calendar:L("Calendar","الكالندر"),send_back:L("Sent back","اترجع"),
        confirm_approval:L("Approval","موافقة"),prepare_approval:L("Approval read-back","قراية الموافقة"),round_up:L("Round-up","الختام"),ask_agent:L("Question to an agent","سؤال لـ agent")}[e.tool]||e.tool;
      hzAddLine("you","[WhatsApp] "+lab+(e.text?": "+e.text:""),true);hzShow(true);toast(L("From WhatsApp: ","من الواتساب: ")+lab+(e.text?" · "+String(e.text).slice(0,80):""));try{chime("KR");}catch(x){}return;}
    if(e.type==="whatsapp_allowed"){toast(L("WhatsApp number allowed: ","الرقم اتسمح له: ")+hzFmtNum(e.number));var o=$("hztx").querySelector('.pvcard.wa[data-n="'+e.number+'"]');if(o)o.remove();return;}
    if(e.type==="whatsapp_request"){if($("hztx").querySelector('.pvcard.wa[data-n="'+e.number+'"]'))return;
      var d=document.createElement("div");d.className="pvcard stopped wa";d.setAttribute("data-n",e.number);
      d.innerHTML='<div class="top"><b class="st">'+L("WHATSAPP · NEW NUMBER","واتساب · رقم جديد")+'</b><span></span></div><div class="ttl"></div><p></p><div class="pva"><button type="button" class="ok">'+L("Allow, it's me","اسمح، ده أنا")+'</button><button type="button" class="sb">'+L("Ignore","تجاهل")+'</button></div>';
      d.querySelector(".ttl").textContent=hzFmtNum(e.number);
      d.querySelector("p").textContent=L("This number is messaging Hamza on WhatsApp. Allow it only if it is your own phone: it can then give tasks, approve and see your projects.","الرقم ده بيكلم همزة على الواتساب. اسمح بيه بس لو ده تليفونك: هيقدر يدي تاسكات ويوافق ويشوف مشاريعك.");
      d.querySelector(".ok").onclick=function(){send({type:"whatsapp_allow",number:e.number});d.querySelector(".pva").innerHTML="<span>"+L("Allowed","اتسمح")+"</span>";};
      d.querySelector(".sb").onclick=function(){d.remove();};
      $("hztx").append(d);$("hztx").scrollTop=$("hztx").scrollHeight;hzShow(true);try{chime("GD");}catch(x){}}
  }

/* 25-hamza-chat.js */
  /* ================= v1.25 HAMZA'S OWN WIDGET: TYPE OR CALL, IN ONE PLACE =================
     The dock has one Hamza button. It opens his widget: a text chat and a call button, nothing at the bottom of the screen.
     1. A clear stage command ("open insights", "play the showreel", "close everything", "افتح المشاريع") runs at once,
        even with no connection, and Hamza is told what happened.
     2. In a call, typed text goes into the call as before.
     3. Otherwise typing starts a text-only session with Hamza HQ (no microphone). He answers in writing and runs the stage
        with the same tools as in a call: stage_show opens, closes and plays anything; give_task, project_update and the rest
        reach the Mac. The text session closes itself after a few quiet minutes; pressing Call ends it and the call takes over. */
  var HZT={conv:null,state:"off",ready:null,idle:null};
  function hzChatLabel(){try{hzLabel();}catch(e){}var w=$("hzw");if(w)w.classList.toggle("chat",HZT.state==="on");}
  function hzChatIdle(){clearTimeout(HZT.idle);HZT.idle=setTimeout(hzChatEnd,4*60e3);}
  function hzChatEnd(){clearTimeout(HZT.idle);var c=HZT.conv;HZT.conv=null;HZT.ready=null;HZT.state="off";if(c)try{c.endSession();}catch(e){}hzChatLabel();}
  function hzChatStart(){
    if(HZT.conv)return Promise.resolve(HZT.conv);if(HZT.ready)return HZT.ready;
    if(!window.ElevenLabsClient)return Promise.reject(new Error(L("Hamza's library did not load. Reload the page.","مكتبة همزة ما اتحملتش. اعمل reload.")));
    HZT.state="connecting";hzChatLabel();
    HZT.ready=fetch(withT("/api/voice"),{cache:"no-store",headers:TOKEN?{Authorization:"Bearer "+TOKEN}:{}})
      .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||("Hamza said "+r.status));return j;});})
      .then(function(j){return ElevenLabsClient.Conversation.startSession({signedUrl:j.signedUrl,connectionType:"websocket",textOnly:true,
        clientTools:{stage_show:function(p){try{var r=stageCommand(p);try{orbBump("move",2400,String(p&&p.action||"").replace(/_/g," "));}catch(_){}return r;}catch(e){return "Could not do that on the stage: "+e.message;}}},
        onConnect:function(p){try{if(p&&p.conversationId)send({type:"hamza_conv",id:p.conversationId});}catch(_){}HZT.state="on";hzChatLabel();},
        onDisconnect:function(){HZT.conv=null;HZT.ready=null;HZT.state="off";hzChatLabel();},
        onMessage:function(m){if((m.role||m.source)==="user")return;   // Tarek's own line is already in the widget
          hzAddLine("hamza",m.message,true);hzRelay("hamza",m.message,true);hzChatIdle();},
        onDebug:function(d){if(d&&d.type==="internal_tentative_agent_response"&&d.response)hzAddLine("hamza",d.response,false);},
        onError:function(m){toast("Hamza: "+(m&&m.message||m||L("connection problem","مشكلة في الاتصال")));}});})
      .then(function(c){HZT.conv=c;try{var cid=c.getId&&c.getId();if(cid)send({type:"hamza_conv",id:cid});}catch(_){}HZT.state="on";hzChatLabel();hzChatIdle();return c;})
      .catch(function(e){HZT.conv=null;HZT.ready=null;HZT.state="off";hzChatLabel();throw e;});
    return HZT.ready;}

  /* ---------- clear stage commands, English and Egyptian Arabic ---------- */
  var HZW={projects:"projects",project:"projects",work:"projects",portfolio:"projects","task board":"board",board:"board",tasks:"board",kanban:"board",crew:"crew",team:"crew",
    insights:"insights",stats:"insights",dashboard:"insights",brief:"brief","morning brief":"brief",briefing:"brief",calendar:"calendar",schedule:"calendar",dates:"calendar",
    media:"media",player:"media",files:"viewer",file:"viewer",viewer:"viewer","file viewer":"viewer",showreel:"showreel",reel:"showreel",films:"showreel",tarek:"tarek",live:"live",references:"references",refs:"references",
    "المشاريع":"projects","المشروع":"projects","الشغل":"projects","المهام":"board","التاسكات":"board","لوحة المهام":"board","الفريق":"crew","التيم":"crew","المؤشرات":"insights","الإحصائيات":"insights",
    "الموجز":"brief","موجز الصبح":"brief","التقويم":"calendar","الكالندر":"calendar","المواعيد":"calendar","الميديا":"media","الملفات":"viewer","الشوريل":"showreel","الريل":"showreel","طارق":"tarek","المراجع":"references","اللايف":"live"};
  function hzW(x){x=String(x||"").toLowerCase().replace(/[.!؟?]+$/,"").trim().replace(/^(the|my)\s+/,"").replace(/\s+(panel|widget|page)$/,"").trim();return HZW[x]||null;}
  function hzLocal(t){var s=String(t||"").trim(),m,n;if(!s||s.length>80)return null;
    if(/^(close|hide|clear)\s+(all|everything|the stage|it all)$|^(اقفل|قفّل|اقفلي)\s+(كله|كل حاجة|كل اللوحات|الكل)$/i.test(s))return stageShow({action:"close"});
    if(/^(next|التالي|اللي بعده)$/i.test(s)&&MWFS.id)return cerebroWidget(MWFS.id,"next");
    if((m=s.match(/^(play|شغّل|شغل)\s+(.+)$/i))){var rest=m[2].replace(/^the\s+/i,""),k=rest.split(/\s+/);for(var i=Math.min(3,k.length);i>0;i--){n=hzW(k.slice(0,i).join(" "));if(n==="showreel"||n==="tarek"||n==="media"){var item=k.slice(i).join(" ").trim();return hamzaWidget(n,"play",item||"");}}return null;}
    if((m=s.match(/^(open|show|bring up|افتح|افتحلي|وريني|اعرض)\s+(.+)$/i))){n=hzW(m[2]);if(n)return hamzaWidget(n,"show","",true);
      var c=findCode(m[2].replace(/^(agent|the agent)\s+/i,""));if(c)return stageShow({action:"focus_agent",agent:c});return null;}
    if((m=s.match(/^(close|hide|اقفل|قفّل|اخفي)\s+(.+)$/i))){n=hzW(m[2]);if(n)return hamzaWidget(n,"hide","",true);return null;}
    if((m=s.match(/^(brief\s+(for\s+)?karsa|karsa|بريف\s+لكارسا|كارسا)\s*[:،,-]\s*([\s\S]{6,})$/i))){if(!ws||ws.readyState!==1)return L("Not connected to the Mac, so Karsa did not get it.","مش متوصل بالماك، كارسا ما استلمش.");
      send({type:"brief",task:m[3].trim()});return L("Brief sent to Karsa.","الـ brief اتبعت لكارسا.");}
    return null;}

  /* ---------- one way in for everything typed in the widget ---------- */
  function hzSubmit(t,a){
    try{var wsc=!a&&window.HamzaScene&&HamzaScene.parse(t);if(wsc){hzShow(true);hzAddLine("you",t,true);hzAct(HamzaScene.say(wsc));return;}}catch(_){}   // v1.47: "grid scene", "constellation view" and so on switch the scene on the stage at once
    hzShow(true);var ytx=(t||"")+(a?(t?"  ":"")+"[file] "+a.name:"");hzAddLine("you",ytx,true);hzRelay("you",ytx,true);
    if(a){if(ws&&ws.readyState===1)send({type:"hamza_text",text:t,attachment:{name:a.name,type:a.type,data:a.data,text:a.text}});}   // the file is saved on the Mac for Hamza
    var fileCtx=a?"Tarek attached a file on the stage: \""+a.name+"\""+(a.text?". Its text starts:\n"+a.text.slice(0,3500)+(a.text.length>3500?"\n[more in the inbox tool]":""):" (no readable text: an image or design file). It is saved on the Mac in deliverables/_inbox.")+"\nUse it as the source for facts; do not invent beyond it.":"";
    // 1. a clear stage command runs now
    if(t&&!a){var done=null;try{done=hzLocal(t);}catch(e){done=null;}
      if(done&&!/^Unknown/.test(done)){hzAct(L("Stage: ","الشاشة: ")+done);var live=HZ.conv||HZT.conv;
        if(live)try{live.sendContextualUpdate("STAGE: Tarek typed \""+t+"\" and the stage already did it: "+done+" Do not repeat it; just carry on.");}catch(e){}
        return;}}
    // 2. in a call, the text joins the call
    if(HZ.conv){try{if(fileCtx)HZ.conv.sendContextualUpdate(fileCtx);}catch(x){}
      try{HZ.conv.sendUserMessage(t||("I attached "+a.name+". Have a look."));}catch(x){toast(L("Hamza did not take the text. Say it instead.","همزة ما استلمش النص. قوله بصوتك."));}return;}
    // 3. a text chat with Hamza: he answers here and runs the stage
    ORB.think=true;
    hzChatStart().then(function(c){try{if(fileCtx)c.sendContextualUpdate(fileCtx);}catch(x){}
        c.sendUserMessage(t||("I attached "+a.name+". Have a look."));hzChatIdle();})
      .catch(function(e){ORB.think=false;if(!a&&ws&&ws.readyState===1)send({type:"hamza_text",text:t,attachment:null});
        hzAct(L("Hamza is not reachable right now (","همزة مش متاح دلوقتي (")+String(e&&e.message||e).slice(0,90)+L("). It is saved for him; he sees it when you call.","). اتحفظت له، هيشوفها لما تكلّمه."));});}

  /* ---------- the Hamza button in the dock ---------- */
  (function(){var b=$("hzopen");if(!b)return;
    b.onclick=function(e){e.stopPropagation();userInput();hzToggle();};
    $("hzx").onclick=function(){hzShow(false);};
    hzChatLabel();})();
  addEventListener("beforeunload",function(){try{hzChatEnd();}catch(e){}});
  try{window.__hamza=window.__cerebro=window.__hamza||window.__cerebro||{};window.__hamza.local=hzLocal;window.__hamza.say=hzSubmit;window.__hamza.chat=HZT;window.__hamza.pinchIsTap=pinchIsTap;window.__hamza.handSmooth=handSmooth;window.__hamza.camCollapse=camCollapse;}catch(e){}

/* 26-hamza-control.js */
  /* ================= v1.26 HAMZA DRIVES THE STAGE LIKE TAREK ================= */
  // Camera (orbit, zoom, spin, reset), fly to any agent, team or environment, a guided tour he narrates stop by stop,
  // press any visible button, tab or pill, scroll any panel, and point. He does it with Tarek's own glove (the CRB hand
  // from the repo) moving across the screen. Approve, send back, email and delete are never pressed by Hamza: those stay
  // Tarek's own click or spoken "approve" (the approval rule, and HAMZA Spatial v2.0: no approval from a gesture).
  var HZCAM=null,HZSPIN=1,HZTOUR={i:-1,stops:null};
  function hzRelease(){if(HZCAM){HZCAM=null;goFree();}}
  // v1.26 inside a built environment: the camera orbits that world (drag, pinch, wheel, Hamza's camera moves) until Tarek leaves it
  var HZORB=null;
  function hzOrbEnter(env,fromP){stageDismissSurfaces();cancelCameraWarp("environment-enter");var P=env.g.getWorldPosition(new THREE.Vector3()),d=(fromP||camPos||P.clone().add(new THREE.Vector3(9,6,9))).clone().sub(P);if(d.lengthSq()<1)d.set(9,6,9);
    var r=Math.max(7,Math.min(16,d.length()));d.normalize();HZORB={id:env.id||env.name,name:env.name,P:P,th:Math.atan2(d.z,d.x),ph:Math.min(1.45,Math.max(.35,Math.acos(d.y))),r:r};
    try{var bnF=null;env.g.children.forEach(function(c){if(c.userData&&c.userData.hzFrame)bnF=c.userData.hzFrame;});   // v1.5 (Banna, 21 Nov 2026): a scene may declare its own entry frame, ctx.group.userData.hzFrame={R,cy,ly,th,ph}: the whole shell fits the screen, either orientation, with room under the top bar
      if(bnF){var vf=camera.fov*Math.PI/180,hf=2*Math.atan(Math.tan(vf/2)*camera.aspect),fa=Math.min(vf,hf)/2;HZORB.r=Math.min(40,Math.max(7,bnF.R/Math.sin(fa)*(bnF.pad||1.12)));if(bnF.th!=null)HZORB.th=bnF.th;if(bnF.ph!=null)HZORB.ph=bnF.ph;HZORB.ly=bnF.ly;r=HZORB.r;}}catch(_){}
    HZCAM=null;if(mode!=="free"){closeCard();mode="free";focusCode=null;}hzNow();try{envHudShow(HZORB);}catch(_){}var filming=false;try{filming=envFilmStart(HZORB.id);}catch(_){}if(!filming){var w=new THREE.Vector3(),l=new THREE.Vector3();hzOrbWant(w,l);warpCameraToPose(w,l,{standoff:r,label:HZORB.name});}}   /* v1.27 a world with a film plays it on arrival */
  function hzOrbLeave(){if(!HZORB)return;stageDismissSurfaces();try{ENVFILM=null;}catch(_){}HZORB=null;try{envHudShow(null);envPhaseClose();}catch(_){}goFree();}
  function hzOrbWant(want,look){var o=HZORB;want.set(o.P.x+o.r*Math.sin(o.ph)*Math.cos(o.th),o.P.y+o.r*Math.cos(o.ph),o.P.z+o.r*Math.sin(o.ph)*Math.sin(o.th));look.copy(o.P).add(new THREE.Vector3(0,o.ly||.3,0));}
  function hzNow(){interactT=0;}
  function worldOf(code){var v=new THREE.Vector3();if(code==="KR"||!nodes[code]||!nodes[code].group){if(coreGroup)coreGroup.getWorldPosition(v);return v;}nodes[code].group.getWorldPosition(v);return v;}
  function hzCamFrame(P,dist,lift){cancelCameraWarp("camera-frame");var d=P.clone();if(d.lengthSq()<.01)d.set(0,.15,1);d.normalize();var up=new THREE.Vector3(0,1,0);
    HZCAM={want:P.clone().addScaledVector(d,dist||18).addScaledVector(up,lift==null?3:lift),look:P.clone()};if(mode!=="free"){closeCard();mode="free";focusCode=null;}hzNow();warpCameraToPose(HZCAM.want,HZCAM.look,{label:"Camera frame"});}
  function hzEnvList(){return window.__envList||[];}
  // v1.5 21 Nov 2026: "UNMADE Sphere" used to land on "UNMADE" (the first name found inside the words). Now: exact name or id, then a prefix, then the LONGEST name inside the words.
  function hzFindEnv(q){q=String(q||"").toLowerCase().trim();if(!q)return null;var L=hzEnvList(),nm=function(e){return String(e.name||"").toLowerCase();},id=function(e){return String(e.id||"").toLowerCase();};
    return L.find(function(e){return nm(e)===q||id(e)===q;})||L.find(function(e){return nm(e).indexOf(q)===0;})||L.filter(function(e){return nm(e)&&q.indexOf(nm(e))>=0;}).sort(function(a,b){return nm(b).length-nm(a).length;})[0]||null;}

  // ---------- v1.26 cinematography: lenses, moves, angles and shot sizes (lens math and presets from the crb_njr_26 repo, cameraPresets.ts) ----------
  // A lens is a focal length on a 36x24 sensor: vertical FOV = 2 * atan(24 / (2 * mm)). It holds until a lens reset or a reset.
  var HZLENS=null,HZROLL=0,HZLENSMM=0;
  var HZLENSES={ultra_wide:14,wide:24,universe:28,overview:28,standard:35,approach:35,world:35,normal:50,focused:50,focus:50,portrait:85,detail:85,tele:135,long:200};
  var HZSHOTPRESET={universe:{mm:28,k:1.6},approach:{mm:35,k:1},focused:{mm:50,k:.7},detail:{mm:85,k:.45}};
  function hzFovOf(mm){mm=Math.max(5,Math.min(300,mm));return 2*Math.atan(24/(2*mm))*180/Math.PI;}
  function hzSetLens(mm){HZLENSMM=Math.round(mm);HZLENS=hzFovOf(mm);}
  function hzBasis(){var P=camPos.clone(),L=camLook.clone(),f=L.clone().sub(P),d=f.length()||1;f.normalize();var up=new THREE.Vector3(0,1,0),r=new THREE.Vector3().crossVectors(f,up);if(r.lengthSq()<1e-6)r.set(1,0,0);r.normalize();var u=new THREE.Vector3().crossVectors(r,f).normalize();return {P:P,L:L,f:f,r:r,u:u,d:d};}
  function hzPlace(P,L){cancelCameraWarp("camera-place");if(HZORB){var o=HZORB,d=P.clone().sub(o.P),r=d.length();if(L.distanceTo(o.P)<1.5&&r>2){o.r=Math.max(3,Math.min(40,r));d.normalize();o.th=Math.atan2(d.z,d.x);o.ph=Math.min(2.8,Math.max(.1,Math.acos(d.y)));hzNow();return;}hzOrbLeave();}HZCAM={want:P,look:L};if(mode!=="free"){closeCard();mode="free";focusCode=null;}hzNow();warpCameraToPose(P,L,{label:"Camera move"});}
  function hzShot(op,amount){
    var a=Number(amount),has=isFinite(a)&&a>0;
    if(op==="lens"){var mm=has?a:HZLENSES[String(amount||"").toLowerCase()];if(!mm)return "Say a focal length in mm (14 to 200) or wide, standard, normal, portrait, tele.";hzSetLens(mm);hzNow();return "Lens: "+Math.round(mm)+"mm.";}
    if(HZLENSES[op]&&!HZSHOTPRESET[op]&&op!=="overview"&&op!=="focus"){hzSetLens(HZLENSES[op]);hzNow();return "Lens: "+HZLENSES[op]+"mm ("+op.replace(/_/g," ")+").";}
    if(op==="lens_reset"){HZLENS=null;HZLENSMM=0;return "Lens back to the stage's own.";}
    if(HZSHOTPRESET[op]){var ps=HZSHOTPRESET[op],b=hzBasis();hzSetLens(ps.mm);hzPlace(b.L.clone().addScaledVector(b.f,-Math.max(4,b.d*ps.k)),b.L.clone());return "Camera preset "+op+": "+ps.mm+"mm.";}
    var MOVE={dolly_in:1,dolly_out:1,truck_left:1,truck_right:1,crane_up:1,crane_down:1,pedestal_up:1,pedestal_down:1,tilt_up:1,tilt_down:1,pan_left:1,pan_right:1};
    var ANG={eye_level:0,high_angle:35,low_angle:-18,birds_eye:82,top_down:82,worms_eye:-55,overhead:70};
    var SIZE={extreme_wide:3.2,wide_shot:2,full_shot:1.5,medium_shot:1,medium_close_up:.72,close_up:.5,extreme_close_up:.3};
    if(!MOVE[op]&&!(op in ANG)&&!SIZE[op]&&op!=="dutch"&&op!=="level")return "";
    if(!camPos||!camLook)return "The camera is not ready yet.";
    var b=hzBasis(),P=b.P.clone(),L=b.L.clone(),m=has?a:b.d*.3;
    if(op==="dolly_in"){P.addScaledVector(b.f,Math.min(m,b.d-1.5));}
    else if(op==="dolly_out")P.addScaledVector(b.f,-m);
    else if(op==="truck_left"||op==="truck_right"){var s=op==="truck_left"?-1:1;P.addScaledVector(b.r,s*m);L.addScaledVector(b.r,s*m);}
    else if(/^(crane|pedestal)_/.test(op)){var s2=/_up$/.test(op)?1:-1;P.y+=s2*m;if(op.indexOf("pedestal")===0)L.y+=s2*m;}
    else if(op==="tilt_up"||op==="tilt_down"){var ang=(has?a:12)*Math.PI/180*(op==="tilt_up"?1:-1);L.copy(P).add(b.f.clone().applyAxisAngle(b.r,ang).multiplyScalar(b.d));}
    else if(op==="pan_left"||op==="pan_right"){var ang2=(has?a:15)*Math.PI/180*(op==="pan_left"?1:-1);L.copy(P).add(b.f.clone().applyAxisAngle(new THREE.Vector3(0,1,0),ang2).multiplyScalar(b.d));}
    else if(op in ANG){var el=ANG[op]*Math.PI/180,flat=b.f.clone().setY(0);if(flat.lengthSq()<1e-6)flat.set(0,0,-1);flat.normalize();P.copy(L).addScaledVector(flat,-b.d*Math.cos(el)).add(new THREE.Vector3(0,b.d*Math.sin(el),0));}
    else if(SIZE[op]){P.copy(L).addScaledVector(b.f,-Math.max(2.5,16*SIZE[op]));}
    else if(op==="dutch"){HZROLL=(has?Math.min(a,30):12)*Math.PI/180;hzNow();return "Dutch angle, "+Math.round(HZROLL*180/Math.PI)+" degrees.";}
    else if(op==="level"){HZROLL=0;hzNow();return "Horizon level.";}
    hzPlace(P,L);try{orbBump("move",1800,op.replace(/_/g," "));}catch(_){}
    return "Camera: "+op.replace(/_/g," ")+".";}

  // ---------- v1.6 (Banna, 21 Nov 2026): direct commands: show hands, spin around, bounce, drag. Real camera moves and Core spring kicks; no approvals, no camera reset. ----------
  var BNSPIN=null,BNDRAG={},BNRATE=0,BNRATE_DEF=.5,BNRATE_MAX=2.4;   // v1.7: BNRATE = continuous spin speed, rad/s (about 20 deg/s default, 137 deg/s max); applied each frame in 18-render-loop.js
  function hzBnSetRate(r){BNRATE=Math.max(0,Math.min(BNRATE_MAX,r));if(BNRATE<.005){BNRATE=0;HZSPIN=0;}else HZSPIN=1;return BNRATE;}
  function hzBnRateTxt(){return BNRATE?"is turning":"is stopped";}   // v1.8: never speaks a speed number
  function hzBnRateFromLevel(){return Math.min(BNRATE_MAX,BNRATE_DEF*bnSpdF());}
  function hzBnSpin(deg){var total=(isFinite(deg)&&deg>0?Math.min(deg,720):360)*Math.PI/180,t0=performance.now(),dur=Math.max(900,Math.max(1800,total/(Math.PI*2)*3200)/bnSpdF()),last=0;
    if(BNSPIN)clearInterval(BNSPIN);
    BNSPIN=setInterval(function(){var u=Math.min(1,(performance.now()-t0)/dur),e=u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2,d=total*e-last;last=total*e;
      if(HZORB)HZORB.th+=d;else cam.tTheta+=d;hzNow();if(u>=1){clearInterval(BNSPIN);BNSPIN=null;}},16);}
  function hzBnR(){return typeof R!=="undefined"&&R?R:6;}
  function hzBnCore(op,amount){
    var a=Number(amount),ok=window.Elastic&&Elastic.enabled&&Elastic.has("KR");
    // v1.8 (Banna): ten speed levels (global), words: more, less, faster, slower, a little, a lot. Numbers are never spoken unless asked.
    if(/^(more|less|faster|slower|speed_up|speed_down|speed_more|speed_less|a_little|a_lot|little|lot|a_bit|speed_a_little|speed_a_lot|faster_a_little|faster_a_lot|slower_a_little|slower_a_lot|more_a_little|more_a_lot|less_a_little|less_a_lot|speed_normal|speed_reset|speed_max|speed_min|speed_level|speed_status|speed_set|speed)$/.test(op)){
      if(op==="speed_level"||op==="speed_status")return "Speed level "+BNSPD.L+" of "+BNSPD.MAX+".";   // only when 39 explicitly asks
      var before=BNSPD.L;
      if(op==="speed_normal"||op==="speed_reset")bnSpdSet(5);else if(op==="speed_max")bnSpdSet(BNSPD.MAX);else if(op==="speed_min")bnSpdSet(BNSPD.MIN);
      else if(op==="speed_set"||op==="speed"){if(isFinite(a)&&a>0)bnSpdSet(a);}
      else{var neg=/less|slower|down/.test(op)||(/^(a_little|a_lot|little|lot|a_bit)$/.test(op)&&/less|slower|down|minus/.test(String(amount||""))),
          big=/lot/.test(op)||/lot|much/.test(String(amount||"")),small=/little|bit|slight/.test(op)||/little|bit|slight/.test(String(amount||"")),
          steps=big?4:small?1:(isFinite(a)&&a>0?(a>10?Math.max(1,Math.round(a/25)):Math.max(1,Math.round(a))):2);
        bnSpdSet(BNSPD.L+(neg?-steps:steps));}
      if(BNRATE>0)hzBnSetRate(hzBnRateFromLevel());
      hzNow();try{orbBump("move",1000,"camera speed");}catch(_){}
      return BNSPD.L===before?(BNSPD.L>=BNSPD.MAX?"Already at top speed.":BNSPD.L<=BNSPD.MIN?"Already at the slowest.":"Speed unchanged."):(BNSPD.L>before?(BNSPD.L>=BNSPD.MAX?"Faster, top speed.":"Faster."):(BNSPD.L<=BNSPD.MIN?"Slower, the slowest.":"Slower."));}
    // v1.8: drag gestures as commands: drag_left/right/up/down move the camera like a finger drag, with resistance (low level = heavy and slow, high = light). Works inside every environment.
    var dm=/^drag_?(camera_)?(left|right|up|down)$/.exec(op);
    if(dm){hzRelease();if(!HZORB&&mode!=="free"){closeCard();goFree();}try{envFilmStop();}catch(_){}
      var dir=dm[2],f=bnSpdF(),ang=(isFinite(a)&&a>0?Math.min(a,180):28*f)*Math.PI/180,dur=Math.max(380,260+(BNSPD.MAX-BNSPD.L)*95),t0=performance.now(),last=0,sx=dir==="left"?-1:dir==="right"?1:0,sy=dir==="up"?1:dir==="down"?-1:0;
      var ax=sx?"x":"y";if(BNDRAG[ax])clearInterval(BNDRAG[ax]);   // one drag per axis, so left+up can run together
      BNDRAG[ax]=setInterval(function(){var u=Math.min(1,(performance.now()-t0)/dur),e=1-Math.pow(1-u,3),d=ang*e-last;last=ang*e;
        if(HZORB){HZORB.th+=sx*d;HZORB.ph=Math.min(1.5,Math.max(.12,HZORB.ph+sy*d));}else{cam.tTheta+=sx*d;cam.tPhi=Math.min(2.7,Math.max(.35,cam.tPhi+sy*d));}
        hzNow();if(u>=1){clearInterval(BNDRAG[ax]);BNDRAG[ax]=null;}},16);
      try{orbBump("move",1200,"drag "+dir);}catch(_){}return "Dragged "+dir+".";}
    if(op==="show_hands"||op==="show_hand"||op==="hands"){var W=innerWidth,H=innerHeight;hzHandAt(W*.62,H*.46,"","open");setTimeout(function(){hzHandAt(W*.5,H*.5,"","open");},1400);return "Hands on screen.";}
    if(op==="spin_around"||op==="spin"||op==="turn_around"||op==="full_orbit"){hzRelease();if(!HZORB&&mode!=="free"){closeCard();goFree();}hzBnSpin(a);try{orbBump("move",1800,"spin around");}catch(_){}return "Camera spinning "+(isFinite(a)&&a>0?Math.round(Math.min(a,720)):360)+" degrees around the core.";}
    if(/^(spin_faster|spin_up|spin_slower|spin_down|slow_down|spin_speed|spin_rate|spin_on|spin_off|spin_stop|stop_spin|spin_normal|spin_continuous|spin_slow|spin_fast)$/.test(op)){
      hzRelease();if(!HZORB&&mode!=="free"){closeCard();goFree();}
      if(op==="spin_off"||op==="spin_stop"||op==="stop_spin"){hzBnSetRate(0);return "Spin stopped.";}
      if(op==="spin_faster"||op==="spin_up"){var s1=isFinite(a)&&a>0?(a>10?Math.max(1,Math.round(a/25)):Math.round(a)):2;bnSpdSet(BNSPD.L+s1);hzBnSetRate(hzBnRateFromLevel());}
      else if(op==="spin_slower"||op==="spin_down"||op==="slow_down"){var s2=isFinite(a)&&a>0?(a>10?Math.max(1,Math.round(a/25)):Math.round(a)):2;bnSpdSet(BNSPD.L-s2);hzBnSetRate(hzBnRateFromLevel());}
      else if(op==="spin_speed"||op==="spin_rate"){hzBnSetRate((isFinite(a)&&a>0?a:BNRATE_DEF*180/Math.PI)*Math.PI/180);}   // amount = degrees per second
      else if(op==="spin_slow"){bnSpdSet(2);hzBnSetRate(hzBnRateFromLevel());}else if(op==="spin_fast"){bnSpdSet(8);hzBnSetRate(hzBnRateFromLevel());}
      else hzBnSetRate(BNRATE||hzBnRateFromLevel());   // spin_on, spin_normal, spin_continuous
      hzNow();try{orbBump("move",1200,"spin speed");}catch(_){}return "Spin "+hzBnRateTxt()+(BNRATE>=BNRATE_MAX?" at top speed.":".");}
    if(/^(bounce|bounce_core|jump|bounce_high|bounce_small|bounce_twice|bounce_again|bounce_hard|bounce_soft)$/.test(op)){if(!ok)return "The elastic field is off, so the core cannot bounce.";
      var k=isFinite(a)&&a>0?Math.min(3,Math.max(.4,a>10?a/100:a)):1;if(op==="bounce_high"||op==="bounce_hard")k=Math.max(k,1.7);if(op==="bounce_small"||op==="bounce_soft")k=Math.min(k,.5);
      k*=Math.sqrt(bnSpdF());var times=op==="bounce_twice"?2:1,kick=function(i){Elastic.impulse("KR",new THREE.Vector3(0,hzBnR()*5.5*k*(i?.7:1),0));};kick(0);if(times>1)setTimeout(function(){kick(1);},650);
      hzNow();return "Core bounced"+(times>1?" twice":"")+(k>1.2?", high":k<.7?", softly":"")+"; it settles back in about a second.";}
    // v1.9 (Tarek, 21 Nov 2026): play moves for the "let me show you what I can do" opening. Words, never numbers.
    if(op==="happy_bounce"||op==="happy"||op==="bounce_happy"){if(!ok)return "The elastic field is off, so the core cannot bounce.";
      [1.3,.9,.55].forEach(function(k,i){setTimeout(function(){Elastic.impulse("KR",new THREE.Vector3(0,hzBnR()*5.5*k*Math.sqrt(bnSpdF()),0));},i*520);});hzNow();try{orbBump("move",1800,"happy bounce");}catch(_){}
      return "Happy bounce: three hops, settling softly.";}
    if(op==="take_all"||op==="take_them_away"||op==="travel"||op==="carry"||op==="take_away"){if(!ok)return "The elastic field is off, so there is nothing to carry.";
      hzRelease();if(!HZORB&&mode!=="free"){closeCard();goFree();}var t0=performance.now(),dur=Math.max(2200,3600/Math.sqrt(bnSpdF())),rr=hzBnR()*1.3,v=new THREE.Vector3();
      var iv2=setInterval(function(){var u=Math.min(1,(performance.now()-t0)/dur),ang=u*Math.PI*2,lift=Math.sin(u*Math.PI);
        v.set(Math.sin(ang)*rr*lift,hzBnR()*.35*lift,(Math.cos(ang)-1)*rr*.6*lift);Elastic.grab("KR",v);
        if(!HZORB)cam.tTheta+=.012*Math.sqrt(bnSpdF());hzNow();if(u>=1){clearInterval(iv2);Elastic.release("KR");}},16);
      try{orbBump("move",2400,"take them all");}catch(_){}return "Took the whole network for a ride around the stage; it springs back home.";}
    if(op==="show_ui"||op==="ui_tour"||op==="explain_screen"){   // points at each control in turn while Hamza says what it does
      var UI=[["hzopen",L("Call Hamza","كلّم همزة")],["wsD",L("Type to me here","اكتبلي هنا")],["wsenvtoggle",L("Worlds","العوالم")],["wsxmute",L("Sound","الصوت")],["wsorbit",L("Auto-orbit","دوران تلقائي")],["handsb",L("Camera mode","وضع الكاميرا")],["wsmMenu",L("Menu","القائمة")]],k2=0;
      UI.forEach(function(u){var el=$(u[0]);if(!el||!el.getBoundingClientRect().width)return;setTimeout(function(){var c=hzCenter(el);hzHandAt(c.x,c.y,u[1],"point",function(){return hzCenter(el);});},k2*1700);k2++;});
      setTimeout(function(){try{hzHandHide();}catch(_){}},k2*1700+800);
      return "Pointing, in order: Call Hamza (bottom left, opens the chat and the call), the command bar (type or @mention anyone), Worlds (jump between environments), Sound, Auto-orbit, Camera mode (hands on camera), and the Menu (top right). Inside a world: tap any glowing station to open its steps; Back returns to the core.";}
    if(op==="show_off"||op==="show_what_i_can_do"||op==="demo_moves"){
      var seq=[["happy_bounce",0],["spin_around",900],["drag_left",3300],["drag_right",4100],["take_all",5000],["bounce_twice",8800]];
      seq.forEach(function(st){setTimeout(function(){try{hzBnCore(st[0]);}catch(_){}},st[1]);});
      return "Show-off run: a happy bounce, a full spin, a drag left and right, the whole network taken for a ride, and a double bounce to land. About ten seconds.";}
    if(op==="drag"||op==="drag_core"||op==="pull"){if(!ok)return "The elastic field is off, so there is nothing to drag.";
      var tgt=new THREE.Vector3((Math.random()<.5?-1:1)*hzBnR()*.5*Math.min(1.6,Math.sqrt(bnSpdF())),hzBnR()*.12,0),n=0;Elastic.grab("KR",tgt);var iv=setInterval(function(){n++;Elastic.grab("KR",tgt);if(n>=24){clearInterval(iv);Elastic.release("KR");}},16);hzNow();
      return "Dragged the core sideways and let go: the network follows loosely and settles back.";}
    return "";}
  // ---------- camera ----------
  function hzCamera(op,amount){
    if(!GL_OK)return "The 3D stage is not running on this screen.";
    cancelCameraWarp("camera-command");
    op=String(op||"").toLowerCase().replace(/[\s-]+/g,"_");
    var bnR=hzBnCore(op,amount);if(bnR)return bnR;   // v1.6 (Banna): show hands, spin around, bounce, drag
    if(HZORB&&/^(orbit_|zoom_)/.test(op)){var o=HZORB,aa=Number(amount),hh=isFinite(aa)&&aa>0,rr=(hh?Math.min(aa,180):30*bnSpdF())*Math.PI/180,ff=hh?Math.min(.85,aa/100):Math.min(.6,.3*bnSpdF());
      if(op==="orbit_left")o.th-=rr;else if(op==="orbit_right")o.th+=rr;else if(op==="orbit_up")o.ph=Math.max(.15,o.ph-rr);else if(op==="orbit_down")o.ph=Math.min(1.5,o.ph+rr);
      else if(op==="zoom_in")o.r=Math.max(3,o.r*(1-ff));else if(op==="zoom_out")o.r=Math.min(40,o.r*(1+ff));hzNow();return "Camera inside "+o.name+": "+op.replace(/_/g," ")+".";}
    if(HZORB&&/^(overview|reset|leave|exit|back)$/.test(op))hzOrbLeave();
    if(mode==="focus"&&/^(zoom_in|zoom_out|dolly_in|dolly_out)$/.test(op)){var za=Number(amount),zf=isFinite(za)&&za>0?Math.min(.85,za/100):Math.min(.6,.3*bnSpdF()),z0=SR_FZ;   // v2.0 (spec 2.4) zoom to the focused agent; the card stays open
      SR_FZ=/_in$/.test(op)?Math.max(.45,SR_FZ*(1-zf)):Math.min(2.4,SR_FZ*(1+zf));hzNow();return SR_FZ===z0?"The camera is already as close or as far as it goes.":"Camera: "+op.replace(/_/g," ")+" on "+(focusCode&&nodes[focusCode]?nodes[focusCode].agent.name:"the core")+".";}
    var shot=hzShot(op,amount);if(shot)return shot;
    var a=Number(amount),has=isFinite(a)&&a>0,rad=(has?Math.min(a,180):30*bnSpdF())*Math.PI/180,f=has?Math.min(.85,a/100):Math.min(.6,.3*bnSpdF());
    if(op!=="spin_on"&&op!=="spin_off"&&op!=="spin_normal"){if(HZCAM){HZCAM=null;goFree();}if(mode!=="free"){closeCard();goFree();}}
    if(op==="orbit_left")cam.tTheta-=rad;else if(op==="orbit_right")cam.tTheta+=rad;
    else if(op==="orbit_up")cam.tPhi=Math.max(.35,cam.tPhi-rad);else if(op==="orbit_down")cam.tPhi=Math.min(2.7,cam.tPhi+rad);
    else if(op==="zoom_in")cam.tRadius=Math.max(11,cam.tRadius*(1-f));else if(op==="zoom_out")cam.tRadius=Math.min(MAXR,cam.tRadius*(1+f));
    else if(op==="reset"){cam.tRadius=baseRadius();cam.tPhi=1.15;HZSPIN=1;BNRATE=0;bnSpdSet(5);HZLENS=null;HZLENSMM=0;HZROLL=0;}
    else if(op==="overview"){cam.tRadius=Math.min(MAXR,Math.max(baseRadius()*1.25,(WORLD_EXT||12)*3.2));cam.tPhi=1.05;}
    else if(op==="spin_on")HZSPIN=4;else if(op==="spin_off")HZSPIN=0;else if(op==="spin_normal")HZSPIN=1;
    else return "Unknown camera move "+op+". Use orbit_left/right/up/down, zoom_in/out, dolly_in/out, truck_left/right, crane_up/down, pedestal_up/down, tilt_up/down, pan_left/right, eye_level, high_angle, low_angle, birds_eye, worms_eye, dutch, level, wide_shot, medium_shot, close_up, extreme_close_up, lens (mm), universe, approach, focused, detail, overview, reset, spin_on, spin_off, spin_faster, spin_slower, spin_speed (deg/sec), bounce, bounce_high, bounce_small, bounce_twice, more, less, faster, slower, a_little, a_lot, speed_max, speed_min, speed_normal, drag_left, drag_right, drag_up, drag_down.";
    hzNow();try{orbBump("move",1800,op.replace(/_/g," "));}catch(_){}
    return "Camera: "+op.replace(/_/g," ")+(has&&/orbit/.test(op)?" "+Math.round(a)+" degrees":"")+".";}

  // ---------- fly to an agent, a team, the core or an environment ----------
  var TEAMS=[{name:"Research and strategy",ar:"البحث والاستراتيجية",codes:["BL","DW","BI","HS","AM"]},{name:"Creative",ar:"الإبداع",codes:["FK","KT","EG","MU","SM"]},
    {name:"Design and build",ar:"التصميم والبناء",codes:["RS","HR","WS","BN"]},{name:"Operations",ar:"التشغيل",codes:["GD","ZB","MN","DR"]}];
  function hzTeam(q){q=String(q||"").toLowerCase();return TEAMS.find(function(t){return t.name.toLowerCase().indexOf(q)>=0||t.ar.indexOf(q)>=0||q.indexOf(t.name.toLowerCase().split(" ")[0])>=0;});}
  function hzFly(target){
    if(!GL_OK)return "The 3D stage is not running on this screen.";
    var t=String(target||"").trim(),low=t.toLowerCase();
    if(!hzFindEnv(t))hzOrbLeave();
    if(!t||/^(overview|everything|all|the whole stage|الكل)$/i.test(t)){hzRelease();return hzCamera("overview");}
    if(/^(core|karsa|kr|hamza|center|centre|المركز)$/i.test(low)){hzRelease();focus("KR");hzHandAtCode("KR","Karsa");return "At the core: Karsa.";}
    var code=findCode(t);if(code&&nodes[code]){hzRelease();focus(code);hzHandAtCode(code,nodes[code].agent.name);return "At "+nodes[code].agent.name+".";}
    var env=hzFindEnv(t);if(env){if(!env.scene)stageDismissSurfaces();var P=env.g.getWorldPosition(new THREE.Vector3());
      if(env.scene){var rd=P.clone().setY(0).normalize(),sd=new THREE.Vector3(-rd.z,0,rd.x);if(sd.dot(new THREE.Vector3(0,0,1))<0)sd.negate();   // a built world: enter it and orbit it, from the side so the core is not behind it
        hzOrbEnter(env,P.clone().addScaledVector(rd,6).addScaledVector(sd,9).add(new THREE.Vector3(0,5.5,0)));}
      else{HZORB=null;hzCamFrame(P,17,3.5);}setTimeout(function(){hzPointWorld(P,env.name);},700);return "Flying to the "+env.name+" environment.";}
    var team=hzTeam(t);if(team){var cs=team.codes.filter(function(c){return nodes[c]&&nodes[c].group;});if(!cs.length)return "That team is not on the stage.";
      var C=new THREE.Vector3();cs.forEach(function(c){C.add(worldOf(c));});C.multiplyScalar(1/cs.length);hzCamFrame(C,16,3);
      cs.forEach(function(c,i){setTimeout(function(){hzHandAtCode(c,nodes[c].agent.name,true);},700+i*1100);});
      return team.name+": "+cs.map(function(c){return nodes[c].agent.name;}).join(", ")+".";}
    var envs=hzEnvList().map(function(e){return e.name;});
    return "Nothing called "+t+" on the stage."+(envs.length?" Environments: "+envs.join(", ")+".":" There are no environments yet.");}

  // ---------- the guided tour (Hamza narrates; each call moves one stop) ----------
  function hzTourStops(){var s=[{k:"overview",t:"The whole stage",say:"The Hamza stage: the core in the middle, the team around it, environments on the wire."},
      {k:"fly",to:"core",t:"Karsa, the core",say:"Karsa takes every brief and picks the team."}];
    TEAMS.forEach(function(tm){if(tm.codes.some(function(c){return nodes[c];}))s.push({k:"fly",to:tm.name,t:tm.name,say:tm.codes.filter(function(c){return nodes[c];}).map(function(c){return nodes[c].agent.name+" ("+nodes[c].agent.role+")";}).join("; ")});});
    hzEnvList().forEach(function(e){s.push({k:"fly",to:e.name,t:"Environment: "+e.name,say:e.purpose||"An environment wired to the core."});});
    [["projects","Projects","Every project and where it stands."],["board","Task board","Every task by status."],["insights","Insights","How the team performs."],["calendar","Calendar","Dates, deadlines and reminders."],["showreel","الإذاعة والتلفزيون","The NOJARA films (widget name showreel)."],["tarek","المحتوي الشيك","Tarek's own media (widget name tarek)."]]
      .forEach(function(p){s.push({k:"panel",w:p[0],t:p[1],say:p[2]});});
    s.push({k:"end",t:"End of the tour",say:"Back to the whole stage."});return s;}
  // v1.7 EEA journey (Tarek, 21 Nov 2026): "Amr Mansy", "EEA" or "EE Awards" starts a pitch tour that ends inside the EEA Awards sphere.
  // Lines follow HAMZA_EEA_ElevenLabs_System_Instructions.md: HAMZA is the product, EEA is the example, T-2 is a simulated private prototype.
  // v2.0 (spec 3.4, 3.7, R2) Hamza never moves the tour on by himself. A stop that would leave this world waits for "Next" or a named place;
  // "keep going", "show me more" and "next station" only move between stations inside the same world. Never ask whether to continue.
  function hzTourWait(){var nx=HZTOUR.stops&&HZTOUR.stops[HZTOUR.i+1];
    if(!nx)return "This is the last stop. Wait for the guest; never ask whether to continue.";
    if(nx.k==="fly")return "Then stop and wait. Call tour next only when the guest says Next or names another place; keep going, show me more or next station do not leave this world. Never ask whether to continue.";
    return "Then wait. Call tour next when the guest says Next, keep going, show me more or next station. Never ask whether to continue.";}
  function hzEeaStops(){var eea=hzEnvList().find(function(e){return e.id==="eea-awards-sphere"||/^eea/i.test(e.name||"");}),s=[];
    s.push({k:"showoff",t:"Let me show you what I can do",say:"Open fun and short, then move at once: But wait, before I tell you everything, let me show you what I can do. (The camera is already bouncing, spinning and carrying the whole network around.) Look at that. I built this world, and I move it however you like: bounce, spin, faster, slower, take them all for a ride."});
    s.push({k:"ui",t:"What is on the screen",say:"Walk the screen as the hand points: Call Hamza bottom left opens the chat and the call; the bar in the middle is where you type to me or call anyone with @; Worlds jumps between environments; then sound, auto-orbit, camera mode and the menu. Say we are finalizing it and it is fully coded, not a mock-up."});
    s.push({k:"overview",t:"T−2 at the Core",say:"Now the pitch, clear and respectful: What if EEA opened digitally two days before the doors opened? A private prototype, not a launch date. HAMZA is the product: a workspace that turns a spoken brief into a workflow with owners, handoffs and approvals."});
    s.push({k:"fly",to:"core",t:"Karsa, the core",say:"Karsa takes every brief and picks the team; nothing leaves without a human approval."});
    if(hzEnvList().some(function(e){return e.id==="elgenerator";}))s.push({k:"fly",to:"Elgenerator",t:"UNMADE, the first proof",say:"UNMADE is where the method was first applied: one ad brief becomes concepts, a storyboard, an approval plan, then production where tools are ready."});
    if(hzEnvList().some(function(e){return e.id==="elbatron-talent";}))s.push({k:"fly",to:"El Batron Talent",t:"El Batron, the same engine for talent",say:"The same engine runs talent: diagnosis, Talent DNA, next actions. Different workflow, same owners and gates."});
    if(eea){s.push({k:"fly",spin:true,to:eea.name,t:"EEA Awards sphere",say:"One tether, a distinct sphere, the trophy at the centre, reflecting the room in real time. Here the same method builds the EEA experience: 48 hours to doors."});
      s.push({k:"phase",env:eea.name,nums:[2],t:"Founder's Vision",say:"Founder's Vision: a neutral station until a cleared portrait is approved. No synthetic voice, no implied endorsement."});
      s.push({k:"phase",env:eea.name,nums:[3],t:"Awards Landscape",say:"Awards Landscape: Egypt's Entrepreneur Awards by ievents, recognizing and connecting entrepreneurs. Verified facts only."});
      s.push({k:"phase",env:eea.name,nums:[4,5,6,7],t:"Build a Brief",say:"Build a Brief: give a fictional 30-second brief and watch HAMZA assign an owner, a draft, the approver and the next step. Nothing is recorded or sent."});}
    s.push({k:"stay",t:"The close",say:"Close: EEA shows what one team can build. Would you pressure-test it with us and consider investing in HAMZA, the system that built it? Do not imply a commitment or quote terms."});
    s.eea=true;return s;}
  function hzTour(op){
    if(op==="eea"){HZTOUR.stops=hzEeaStops();HZTOUR.i=-1;op="next";}
    if(op==="stop"||op==="end"){HZTOUR.i=-1;HZTOUR.stops=null;hzRelease();try{Object.keys(HQ.st).forEach(function(k){hqClose(k);});}catch(_){}hzCamera("reset");hzHandHide();return "Tour stopped. Back to the stage.";}
    if(op==="start"||!HZTOUR.stops){HZTOUR.stops=hzTourStops();HZTOUR.i=-1;}
    if(op==="prev")HZTOUR.i=Math.max(0,HZTOUR.i-1);else HZTOUR.i++;
    var s=HZTOUR.stops[HZTOUR.i];if(!s){return hzTour("stop");}
    try{Object.keys(HQ.st).forEach(function(k){hqClose(k);});}catch(_){}
    if(s.k==="overview"){hzRelease();closeCard();goFree();hzCamera("overview");hzHandHide();}
    else if(s.k==="fly"){hzFly(s.to);if(s.spin)setTimeout(function(){try{hzBnSpin(360);}catch(_){}},3200);}
    else if(s.k==="panel"){hzRelease();closeCard();goFree();hamzaWidget(s.w,"show");setTimeout(function(){var el=hzPanelEl(s.w);if(el){var r=el.getBoundingClientRect();hzHandAt(r.left+Math.min(160,r.width/2),r.top+28,s.t,"point");}},450);}
    else if(s.k==="showoff"){hzRelease();closeCard();goFree();hzCamera("overview");try{hzBnCore("show_off");}catch(_){}}
    else if(s.k==="ui"){try{hzBnCore("show_ui");}catch(_){}}
    else if(s.k==="phase"){try{var pe=hzFindEnv(s.env);if(pe){if(pe.scene&&(!HZORB||HZORB.id!==(pe.id||pe.name)))hzOrbEnter(pe);setTimeout(function(){envPhaseOpen(pe,{nums:s.nums,meta:{title:s.t}});},HZORB&&HZORB.id===(pe.id||pe.name)?0:1600);}}catch(_){}}
    else if(s.k==="stay"){}
    else if(s.k==="end"){var r=hzTour("stop");return "Stop "+(HZTOUR.stops?HZTOUR.i+1:"last")+": "+s.t+". "+r;}
    if(HZTOUR.stops&&HZTOUR.stops.eea)return "EEA tour stop "+(HZTOUR.i+1)+" of "+HZTOUR.stops.length+": "+s.t+". "+s.say+" Say it to the guest in one or two lines in their language (Masri if Arabic), as a sharp Egyptian producer. Never claim endorsement, investment or a launch date. "+hzTourWait();
    return "Tour stop "+(HZTOUR.i+1)+" of "+HZTOUR.stops.length+": "+s.t+". "+s.say+" Say this to Tarek in one or two Masri lines, then call tour next when he is ready (or tour stop).";}

  // ---------- press, scroll, point on anything visible ----------
  var HZ_NEVER=/\b(approve|approved|confirm|send back|sendback|send|email|mail|delete|remove|publish|pay|logout|sign out)\b|وافق|اعتمد|ابعت|ارسل|إرسال|احذف|امسح/i;
  function hzVisible(el){if(!el||!el.getBoundingClientRect)return false;var r=el.getBoundingClientRect();if(r.width<4||r.height<4||r.bottom<0||r.right<0||r.top>innerHeight||r.left>innerWidth)return false;
    var cs=getComputedStyle(el);if(cs.visibility==="hidden"||cs.display==="none"||Number(cs.opacity)<.05)return false;var p=el;while(p&&p!==document.body){var c=getComputedStyle(p);if(c.display==="none"||c.visibility==="hidden"||Number(c.opacity)<.05)return false;p=p.parentElement;}return true;}
  function hzLabelOf(el){return String((el.textContent||"").trim()||el.getAttribute("aria-label")||el.getAttribute("title")||el.value||"").replace(/\s+/g," ").trim();}
  function hzFindControl(q){q=String(q||"").toLowerCase().replace(/\s+/g," ").trim();if(!q)return null;
    var els=[].slice.call(document.querySelectorAll('button,a[href],[role=button],[role=tab],[data-op],.tab,.pill,.chip,summary,label,input[type=checkbox],input[type=radio],select,li[onclick],.row'))
      .filter(hzVisible),best=null,score=0;
    // what Tarek could actually click: on top at its own centre (not covered), real buttons first, then the closest label match
    var re=new RegExp("(^|\\W)"+q.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"(\\W|$)");
    els.forEach(function(el){var s=0;[el.textContent,el.getAttribute("aria-label"),el.getAttribute("title"),el.value].forEach(function(t){var l=String(t||"").replace(/\s+/g," ").trim().toLowerCase();if(!l)return;
        s=Math.max(s,l===q?6:(l.indexOf(q)===0?4:(re.test(l)&&l.length<q.length+40?2:0)));});if(!s)return;
      var c=hzCenter(el),top=document.elementFromPoint(c.x,c.y);if(!top||!(el===top||el.contains(top)||top.contains(el)))return;
      if(el.tagName==="BUTTON"||el.getAttribute("role")==="button"||el.getAttribute("role")==="tab")s+=1;
      if(s>score){score=s;best=el;}});
    return best;}
  function hzCenter(el){var r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};}
  function hzPress(target){
    var el=hzFindControl(target);if(!el)return "I cannot see a button, tab or pill called \""+target+"\" on the screen right now.";
    var lab=hzLabelOf(el);if(HZ_NEVER.test(lab)||/^(approve|sendback|mailto|hzend|mailsend)$/i.test(el.id||""))return "\""+lab+"\" is Tarek's own click (or his spoken approve). Hamza never presses it.";
    try{el.scrollIntoView({block:"nearest",inline:"nearest"});}catch(_){}
    var p=hzCenter(el),ftf=function(){return hzCenter(el);};hzHandAt(p.x,p.y,lab,"point",ftf);
    setTimeout(function(){var q=hzCenter(el);hzHandAt(q.x,q.y,lab,"pinch",ftf);},650);
    setTimeout(function(){try{if(el.tagName==="SELECT"||el.tagName==="INPUT")el.focus();el.click();}catch(_){}},820);
    setTimeout(function(){var q=hzCenter(el);hzHandAt(q.x,q.y,"","point",ftf);},1100);
    return "Pressed \""+lab.slice(0,60)+"\".";}
  function hzPanelEl(name){var n=String(name||"").toLowerCase();if(!n)return null;
    var c=[].slice.call(document.querySelectorAll('[id]')).filter(function(el){var id=el.id.toLowerCase();return (id===n||id==="hq-"+n||id==="hq"+n||id===n+"w"||id.indexOf(n)===0)&&hzVisible(el);});
    return c.sort(function(a,b){return b.getBoundingClientRect().width*b.getBoundingClientRect().height-a.getBoundingClientRect().width*a.getBoundingClientRect().height;})[0]||null;}
  function hzScrollable(root){var all=[].slice.call((root||document).querySelectorAll("*")).filter(function(el){var cs=getComputedStyle(el);return /(auto|scroll)/.test(cs.overflowY)&&el.scrollHeight>el.clientHeight+20&&hzVisible(el);});
    if(root&&/(auto|scroll)/.test(getComputedStyle(root).overflowY)&&root.scrollHeight>root.clientHeight+20)all.unshift(root);
    return all.sort(function(a,b){return b.clientHeight*b.clientWidth-a.clientHeight*a.clientWidth;})[0]||null;}
  function hzScrollPanel(target,dir){
    var root=target?hzPanelEl(target):null,sc=hzScrollable(root);if(!sc)return target?"Nothing to scroll in "+target+".":"Nothing on the screen can scroll right now.";
    var down=!/^(up|top|فوق)/i.test(String(dir||"down")),r=sc.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height*(down?.7:.3);
    hzHandAt(cx,cy,"","pinch");setTimeout(function(){hzHandAt(cx,cy+(down?-1:1)*Math.min(220,r.height*.35),"","pinch");},120);
    if(/top|bottom/i.test(String(dir)))sc.scrollTo({top:/top/i.test(dir)?0:sc.scrollHeight,behavior:"smooth"});else sc.scrollBy({top:(down?1:-1)*sc.clientHeight*.7,behavior:"smooth"});
    setTimeout(function(){hzHandAt(cx,cy,"","point");},900);
    return "Scrolled "+(down?"down":"up")+(target?" in "+target:"")+".";}
  function hzPoint(target){var code=findCode(target);if(code&&nodes[code]){hzHandAtCode(code,nodes[code].agent.name);return "Pointing at "+nodes[code].agent.name+".";}
    var el=hzFindControl(target)||hzPanelEl(target);if(!el){var env=hzFindEnv(target);if(env){hzPointWorld(env.g.getWorldPosition(new THREE.Vector3()),env.name,env.g);return "Pointing at "+env.name+".";}return "I cannot see "+target+" on the screen.";}
    var p=hzCenter(el);hzHandAt(p.x,p.y,hzLabelOf(el).slice(0,40),"point",function(){return hzCenter(el);});return "Pointing at "+(hzLabelOf(el).slice(0,40)||target)+".";}

  // ---------- Tarek's hands for Hamza ----------
  // The CRB glove from the repo, on its own canvas, fed with the same 21 landmarks a camera would give, so Hamza's hand
  // moves, points and pinches exactly like Tarek's. While Tarek's own camera hands are on, Hamza uses the chrome render
  // (both share one hand engine). The fingertip is steered onto the target every frame.
  // 21-point poses (open, point, pinch), each checked against the stage's own gesture classifier
  var HP={"open":[{"x":0.5,"y":0.78,"z":0},{"x":0.44,"y":0.73,"z":0},{"x":0.39,"y":0.69,"z":0},{"x":0.35,"y":0.656,"z":0},{"x":0.316,"y":0.624,"z":0},{"x":0.436,"y":0.58,"z":0},{"x":0.426,"y":0.4966,"z":0},{"x":0.4198,"y":0.445,"z":0},{"x":0.4146,"y":0.4013,"z":0},{"x":0.496,"y":0.564,"z":0},{"x":0.496,"y":0.472,"z":0},{"x":0.496,"y":0.414,"z":0},{"x":0.496,"y":0.366,"z":0},{"x":0.552,"y":0.58,"z":0},{"x":0.5604,"y":0.4964,"z":0},{"x":0.5657,"y":0.4427,"z":0},{"x":0.5701,"y":0.3989,"z":0},{"x":0.6,"y":0.608,"z":0},{"x":0.6142,"y":0.5435,"z":0},{"x":0.6232,"y":0.5025,"z":0},{"x":0.6314,"y":0.4654,"z":0}],"point":[{"x":0.5,"y":0.78,"z":0},{"x":0.44,"y":0.73,"z":0},{"x":0.416,"y":0.68,"z":0},{"x":0.44,"y":0.644,"z":0},{"x":0.476,"y":0.636,"z":0},{"x":0.436,"y":0.58,"z":0},{"x":0.426,"y":0.4966,"z":0},{"x":0.4198,"y":0.445,"z":0},{"x":0.4146,"y":0.4013,"z":0},{"x":0.496,"y":0.564,"z":0},{"x":0.5858,"y":0.5439,"z":0},{"x":0.6157,"y":0.5936,"z":0},{"x":0.5844,"y":0.63,"z":0},{"x":0.552,"y":0.58,"z":0},{"x":0.6354,"y":0.5699,"z":0},{"x":0.6585,"y":0.6187,"z":0},{"x":0.6267,"y":0.6491,"z":0},{"x":0.6,"y":0.608,"z":0},{"x":0.666,"y":0.6077,"z":0},{"x":0.6794,"y":0.6475,"z":0},{"x":0.6491,"y":0.6704,"z":0}],"pinch":[{"x":0.5,"y":0.78,"z":0},{"x":0.44,"y":0.73,"z":0},{"x":0.396,"y":0.68,"z":0},{"x":0.376,"y":0.624,"z":0},{"x":0.5888,"y":0.5589,"z":0},{"x":0.436,"y":0.58,"z":0},{"x":0.4912,"y":0.5167,"z":0},{"x":0.5431,"y":0.5127,"z":0},{"x":0.5768,"y":0.5409,"z":0},{"x":0.496,"y":0.564,"z":0},{"x":0.5145,"y":0.4739,"z":0},{"x":0.5366,"y":0.4202,"z":0},{"x":0.5628,"y":0.38,"z":0},{"x":0.552,"y":0.58,"z":0},{"x":0.5715,"y":0.4983,"z":0},{"x":0.5905,"y":0.4478,"z":0},{"x":0.611,"y":0.4088,"z":0},{"x":0.6,"y":0.608,"z":0},{"x":0.6185,"y":0.5446,"z":0},{"x":0.6328,"y":0.5051,"z":0},{"x":0.6479,"y":0.4703,"z":0}]};
  /* v1.55 (Wasla, 21 Nov 2026, Tarek's live prompt): Hamza's hands are the particle-skin hands from 36-bn-gloves.js, two of them (right and left), each driven by
     21 landmarks = 42 points, through the same One Euro filter and rigid-bone rig as Tarek's camera hands. The poses below are blended landmark by landmark, so a
     point turns into a pinch finger by finger and the hands travel as one skeleton. The left hand is the right pose mirrored about the middle knuckle. If the 3D rig
     cannot start (no WebGL), the approved chrome render (#hzhand img) stays as the fallback. */
  var HG={g:undefined,on:false,raf:0,ax:0,ay:0,tx:0,ty:0,pose:"point",hideAt:0,last:0,cur:null,curL:null,lx:0,ly:0,ph:0,pinch:0,vx:0,vy:0,ex:0,ey:0,tf:null,land:0,err:null,on0:0};
  /* v1.57 (Wasla, 21 Nov 2026, Tarek's live prompt): precise 3D pointing. (1) The target is a live function (HG.tf), re-read every frame, so the fingertip follows an agent that
     orbits or a camera that moves. (2) A closed loop: the rig reports where the index tip is really DRAWN (bnHamzaTip, camera-projected) and the hand is nudged by the
     remaining error every frame, so bone-length rebuilding and perspective cannot leave it off target. (3) A 3D reach: the hand leans fingertip-first toward the camera while it
     travels, yaws toward the target, overshoots on a spring and pokes forward on arrival. HG.err = last measured miss in px (readable through __hamza.hzState). */
  function hgReach(R,pitch,yaw){var W=innerWidth,H=innerHeight,w=R[0],wz=w.z||0,cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw);
    for(var i=1;i<21;i++){var p=R[i],x=(p.x-w.x)*W,y=(p.y-w.y)*H,z=((p.z||0)-wz)*W,y2=y*cp+z*sp,z2=-y*sp+z*cp,x2=x*cy+z2*sy,z3=-x*sy+z2*cy;
      R[i]={x:w.x+x2/W,y:w.y+y2/H,z:wz+z3/W};}
    return R;}
  function hgEngine(){if(HG.g!==undefined)return HG.g;HG.g=false;try{if(GL_OK&&HP.point&&typeof bnHamzaUpdate==="function"&&typeof bngInit==="function"&&bngInit())HG.g=true;}catch(e){HG.g=false;}return HG.g;}
  function tarekHandsOn(){return !!HANDS;}
  function hgMirror(a){var cx=a[9].x;return a.map(function(p){return {x:2*cx-p.x,y:p.y,z:p.z||0};});}
  /* v1.56 (Wasla, 21 Nov 2026): realistic finger motion. Fingers settle in a cascade (thumb and index first, little finger last), and each of the 5 fingers then
     flexes at all three joints on its own phase (knuckle < middle < tip, each joint adding to the curl, so the finger folds like a real one), with a slow wrist roll in depth.
     Applied to all 21 landmarks per hand, so both hands = 42 live points. Thumb and index stay almost still in pinch and point so the contact point never drifts. */
  var HG_FM=[1.15,1,.95,.9,.85,1.05,1,.95,.9,.9,.85,.8,.75,.8,.74,.68,.62,.72,.64,.58,.52];
  var HG_CH=[[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16],[17,18,19,20]];
  function hgBlend(cur,pose,k){for(var i=0;i<21;i++){var kk=Math.min(1,k*HG_FM[i]);cur[i].x+=(pose[i].x-cur[i].x)*kk;cur[i].y+=(pose[i].y-cur[i].y)*kk;cur[i].z+=((pose[i].z||0)-cur[i].z)*kk;}}
  function hgArt(src,t,ph,amp,pose){
    var W=innerWidth,H=innerHeight,out=src.map(function(p){return {x:p.x,y:p.y,z:p.z||0};}),roll=.2*Math.sin(t*.55+ph),sr=Math.sin(roll),cx=src[9].x;
    var mul=pose==="pinch"?[.12,.12,1,1,1]:pose==="point"?[.5,.08,.7,.7,.7]:[1,1,1,1,1];
    HG_CH.forEach(function(ch,ci){
      var a0=src[ch[0]],a1=src[ch[1]],dx=(a1.x-a0.x)*W,dy=(a1.y-a0.y)*H,dl=Math.sqrt(dx*dx+dy*dy)||1,lx=-dy/dl,ly=dx/dl,cum=0,prev=out[ch[0]],k,sx,sy,sz,th,c,s2,dt,cx2,cy2,cz2,px,py,pz;
      for(k=1;k<4;k++){
        sx=(src[ch[k]].x-src[ch[k-1]].x)*W;sy=(src[ch[k]].y-src[ch[k-1]].y)*H;sz=((src[ch[k]].z||0)-(src[ch[k-1]].z||0))*W;
        th=amp*mul[ci]*(.55+.45*Math.sin(t*1.7+ph+ci*.9-k*.55))*(k===1?.55:k===2?1:1.3)*(ci===0?.7:1);cum+=th;c=Math.cos(cum);s2=Math.sin(cum);
        dt=lx*sx+ly*sy;cx2=ly*sz;cy2=-lx*sz;cz2=lx*sy-ly*sx;   // lateral axis (lx,ly,0) crossed with the segment
        px=sx*c+cx2*s2+lx*dt*(1-c);py=sy*c+cy2*s2+ly*dt*(1-c);pz=sz*c+cz2*s2;
        out[ch[k]]={x:prev.x+px/W,y:prev.y+py/H,z:prev.z+pz/W};prev=out[ch[k]];}});
    for(var i=0;i<21;i++)out[i].z+=(out[i].x-cx)*sr*(W/H>1?1:.7);
    return out;}
  function hgFrame(){var now=performance.now(),dt=Math.min(.1,(now-(HG.last||now))/1000)||1/60;HG.last=now;
    if(!HG.on||now>HG.hideAt){HG.on=false;var still=false;try{still=bnHamzaUpdate(null,dt);}catch(_){}if(still){HG.raf=requestAnimationFrame(hgFrame);}else HG.raf=0;return;}
    var pose=HP[HG.pose]||HP.point,k=Math.min(1,dt*9);
    if(!HG.cur){HG.cur=HP.open.map(function(p){return {x:p.x,y:p.y,z:p.z||0};});HG.curL=hgMirror(HP.open);}
    if(HG.tf){try{var lt0=HG.tf();if(lt0&&isFinite(lt0.x)&&isFinite(lt0.y)){HG.tx=Math.max(10,Math.min(innerWidth-10,lt0.x));HG.ty=Math.max(10,Math.min(innerHeight-10,lt0.y));}}catch(_){}}   // live target
    var sdt=Math.min(dt,.05),dx0=HG.tx-HG.ax,dy0=HG.ty-HG.ay,dist=Math.hypot(dx0,dy0);   // underdamped spring (zeta about .67): a little overshoot, then settle
    HG.vx+=(dx0*110-HG.vx*14)*sdt;HG.vy+=(dy0*110-HG.vy*14)*sdt;HG.ax+=HG.vx*sdt;HG.ay+=HG.vy*sdt;
    if(dist<10&&Math.hypot(HG.vx,HG.vy)<60){if(!HG.land)HG.land=now;}else if(dist>40)HG.land=0;
    hgBlend(HG.cur,pose,k);                                  // right hand: the task pose
    hgBlend(HG.curL,hgMirror(HP.open),Math.min(1,dt*5));     // left hand: relaxed open, follows behind
    var W=innerWidth,H=innerHeight,t=now/1000,sx=Math.sin(t*1.3)*.0035,sy=Math.cos(t*1.7)*.003;   // a living sway, 3 px or so
    var vel=Math.hypot(HG.tx-HG.ax,HG.ty-HG.ay),amp=.14+Math.min(.5,vel*.0011),R=hgArt(HG.cur,t,0,amp,HG.pose);
    // 3D reach: lean the fingertip toward the camera while travelling, yaw toward the side the target is on, poke forward on arrival
    var trv=Math.min(1,dist/(.3*W)),age=HG.land?(now-HG.land)/1000:9,poke=age<1.2?.22*Math.exp(-age*4.5)*Math.cos(age*9):0,
      pitch=(HG.pose==="point"?.2:.08)+.3*trv+poke,yaw=Math.max(-.45,Math.min(.45,(HG.ax/W-.5)*.7))*(.4+.6*trv)+Math.max(-.2,Math.min(.2,HG.vx*.0004));
    hgReach(R,pitch,-yaw);
    // v1.59 (Banna, Tarek: "points in the wrong direction"): the hand used to stay upright whatever it pointed at. Now the finger AIMS: the hand is rolled in the screen
    // plane about the fingertip so the wrist sits back toward where the hand came from (its home, lower right) and the index finger lines up on the target. Eased, limited to
    // about 50 degrees each way, and faded out when the target is near home, where the direction is undefined.
    var hmx=W*.82,hmy=H*.98,tdx=HG.ax-hmx,tdy=HG.ay-hmy,tdl=Math.hypot(tdx,tdy),rtip=R[8],cvx=-(rtip.x-R[0].x)*W,cvy=(rtip.y-R[0].y)*H,rwant=0;
    if(tdl>.12*H&&HG.pose==="point"){rwant=Math.atan2(tdy,tdx)-Math.atan2(cvy,cvx);rwant=Math.atan2(Math.sin(rwant),Math.cos(rwant));rwant=Math.max(-.87,Math.min(.87,rwant))*Math.min(1,(tdl-.12*H)/(.25*H));}
    HG.roll=(HG.roll||0)+(rwant-(HG.roll||0))*Math.min(1,dt*8);
    if(Math.abs(HG.roll)>.003){var rc=Math.cos(HG.roll),rs=Math.sin(HG.roll);
      for(var ri=0;ri<21;ri++){if(ri===8)continue;var rq=R[ri],rsx=-(rq.x-rtip.x)*W,rsy=(rq.y-rtip.y)*H,rx2=rsx*rc-rsy*rs,ry2=rsx*rs+rsy*rc;R[ri]={x:rtip.x-rx2/W,y:rtip.y+ry2/H,z:rq.z};}}
    var an=HG.pose==="pinch"?{x:(R[4].x+R[8].x)/2,y:(R[4].y+R[8].y)/2}:R[8];
    // closed loop on the DRAWN fingertip: measure the miss, nudge the hand by it (clamped, so a bad read can never fling the hand away)
    var drawn=null;try{drawn=bnHamzaTip(HG.pose);}catch(_){}
    if(drawn&&now-HG.on0>350){var ex1=HG.ax-drawn.x,ey1=HG.ay-drawn.y;HG.err=Math.hypot(ex1,ey1);
      HG.ex=Math.max(-500,Math.min(500,HG.ex+ex1*(1-Math.exp(-dt*12))));HG.ey=Math.max(-500,Math.min(500,HG.ey+ey1*(1-Math.exp(-dt*12))));}   // v1.59: the clamp was 160 px and the gain 7/s, so a miss over 160 px never closed
    var ox=1-(HG.ax+HG.ex)/W-an.x+sx,oy=(HG.ay+HG.ey)/H-an.y+sy;
    var right=R.map(function(p){return {x:p.x+ox,y:p.y+oy,z:p.z};});
    // left hand rests to the lower side of the target and lags it (its own spring), so it reads as a second hand, not a copy
    var lt={x:Math.max(.12*W,HG.ax-.2*W),y:Math.min(.95*H,HG.ay+.16*H)};HG.lx+=(lt.x-HG.lx)*Math.min(1,dt*3.2);HG.ly+=(lt.y-HG.ly)*Math.min(1,dt*3.2);
    var L2=hgArt(HG.curL,t+.9,1.9,amp*.8,"open"),aL=L2[8],oxL=1-HG.lx/W-aL.x,oyL=HG.ly/H-aL.y,left=L2.map(function(p){return {x:p.x+oxL,y:p.y+oyL,z:p.z};});
    try{bnHamzaUpdate([{landmarks:right,direct:true,contact:HG.pose==="pinch"},innerWidth>700?{landmarks:left,direct:true}:null],dt);}catch(_){}
    HG.raf=requestAnimationFrame(hgFrame);}
  function hzHandAt(x,y,label,pose,tf){
    var bub=$("hzbub"),h=$("hzhand"),g=hgEngine();
    if(g){h.classList.add("crb");if(!HG.on){HG.ax=HG.tx=(innerWidth*.82);HG.ay=HG.ty=innerHeight*.92;HG.lx=innerWidth*.7;HG.ly=innerHeight*1.02;HG.cur=null;HG.vx=HG.vy=0;HG.ex=HG.ey=0;HG.roll=0;HG.land=0;HG.on0=performance.now();}
      if(tf!==undefined&&tf!==HG.tf)HG.land=0;HG.tf=tf||null;   // a live target function (or null for a fixed point)
      HG.on=true;HG.tx=Math.max(10,Math.min(innerWidth-10,x));HG.ty=Math.max(10,Math.min(innerHeight-10,y));   // v1.59: an off-screen target is pointed at from the nearest edge, never off the glass
      HG.pose=pose||"point";HG.hideAt=performance.now()+5600;if(!HG.raf)HG.raf=requestAnimationFrame(hgFrame);
      h.style.transform="translate("+(x+28)+"px,"+(y-46)+"px)";}
    else{h.classList.remove("crb");if(!h.classList.contains("show")){h.style.transition="none";h.style.transform="translate("+(innerWidth*.8)+"px,"+(innerHeight*.85)+"px) rotate(-8deg)";h.offsetWidth;h.style.transition="";}
      var w=h.offsetWidth||96;h.style.transform="translate("+(x-w*.4)+"px,"+(y-w*.06)+"px) rotate(-8deg) scale("+(pose==="pinch"?.92:1)+")";}
    bub.textContent=label||"";bub.style.display=label?"block":"none";h.classList.add("show");
    clearTimeout(hzHandT);hzHandT=setTimeout(function(){h.classList.remove("show");},5400);}
  function hzHandHide(){HG.hideAt=0;$("hzhand").classList.remove("show");}
  function hzPointWorld(P,label,obj){if(!camera)return;var v=P.clone().project(camera);if(v.z>1)return;
    var wtf=obj?function(){var q=obj.getWorldPosition(new THREE.Vector3()).project(camera);return {x:(q.x+1)/2*innerWidth,y:(1-q.y)/2*innerHeight};}:null;   // v1.57: follows a moving environment
    hzHandAt((v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight,label,"point",wtf);}
  function hzHandAtCode(code,label,quiet){var p=screenOf(code);if(!p){setTimeout(function(){var q=screenOf(code);if(q)hzHandAt(q.x,q.y,label,"point",function(){return screenOf(code);});},800);return;}hzHandAt(p.x,p.y,label,"point",function(){return screenOf(code);});if(!quiet&&code&&nodes[code]){ripple(code);packet(code,false);}}

  // ---------- the stage_show actions this adds ----------
  function hzControl(p){var act=String(p.action||""),op=String(p.op||"");
    if(/^(show_hands?|spin_around|spin|bounce|drag|spin_faster|spin_slower|spin_speed|spin_stop|bounce_high|bounce_small|bounce_twice|more|less|faster|slower|speed_up|speed_down|speed_more|speed_less|speed_set|speed_level|speed_status|speed_max|speed_min|speed_normal|a_little|a_lot|drag_left|drag_right|drag_up|drag_down|drag_camera_(left|right|up|down))$/.test(act))return hzCamera(act,p.amount);
    if(act==="camera")return hzCamera(op||String(p.item||""),p.amount);
    if(act==="fly_to"||act==="go_to"||act==="take_me")return hzFly(p.target||p.item||p.agent);
    if(act==="tour")return hzTour(op||"next");
    if(act==="press"||act==="click"||act==="tap")return hzPress(p.target||p.item);
    if(act==="scroll")return hzScrollPanel(p.target||p.widget||p.item,op||p.direction||"down");
    if(act==="point")return hzPoint(p.target||p.item||p.agent);
    if(act==="what_is_on_screen")return hzScreenList();
    if(act==="open_phase"||act==="phase")return envPhaseCmd(p.target||(HZORB&&HZORB.name)||"",p.item||op||p.amount);
    if(act==="play_film"||act==="replay_film"){if(!HZORB)return "Go into an environment first.";return envFilmStart(HZORB.id)?"Playing the "+HZORB.name+" film. Any touch hands the camera back.":HZORB.name+" has no camera film.";}   // v1.27
    if(act==="stop_film"){try{envFilmStop();}catch(_){}return "Camera handed back.";}
    if(act==="leave_environment"){if(!HZORB)return "Not inside an environment.";var nm=HZORB.name;hzOrbLeave();return "Left "+nm+", back on the stage.";}
    return "Unknown action "+act;}
  function hzScreenList(){var els=[].slice.call(document.querySelectorAll('button,[role=tab],.tab,.pill,a[href]')).filter(hzVisible).map(hzLabelOf).filter(function(l){return l&&l.length<40;});
    var uniq=[];els.forEach(function(l){if(uniq.indexOf(l)<0)uniq.push(l);});
    var open=[];try{open=Object.keys(HQ.st).filter(function(k){return HQ.st[k]&&HQ.st[k].open;});}catch(_){}
    return "On screen: "+(open.length?"panels "+open.join(", ")+"; ":"")+"controls "+uniq.slice(0,40).join(", ")+(hzEnvList().length?"; environments "+hzEnvList().map(function(e){return e.name;}).join(", "):"")+".";}
  window.__hamza=window.__hamza||{};try{Object.assign(window.__hamza,{bnSpeed:function(){return BNSPD.L;},stageShow:stageShow,hzControl:hzControl,hzCamera:hzCamera,hzFly:hzFly,hzTour:hzTour,hzPress:hzPress,hzScrollPanel:hzScrollPanel,hzFindControl:hzFindControl,HZ_NEVER:HZ_NEVER,hzState:function(){return {orb:HZORB?{id:HZORB.id,r:Math.round(HZORB.r*10)/10,th:Math.round(HZORB.th*100)/100,ph:Math.round(HZORB.ph*100)/100}:null,lens:HZLENSMM||null,roll:Math.round(HZROLL*180/Math.PI),fov:camera?Math.round(camera.fov*10)/10:null,cam:{r:cam.tRadius,t:cam.tTheta,p:cam.tPhi},spin:HZSPIN,spinRate:BNRATE,hzcam:!!HZCAM,tour:HZTOUR.i,handErr:HG.err==null?null:Math.round(HG.err*10)/10,handTarget:{x:Math.round(HG.tx),y:Math.round(HG.ty)},handTip:(function(){try{var d=bnHamzaTip(HG.pose);return d?{x:Math.round(d.x),y:Math.round(d.y)}:null;}catch(_){return null;}})(),glove:HG.g?"crb":"render",on:HG.on,tip:(function(){try{return HG.g&&HG.g.tip(0);}catch(_){return null;}})(),aim:[Math.round(HG.ax),Math.round(HG.ay)],off:[HG.ox,HG.oy],cv:HG.cv&&HG.cv.style.opacity};}});}catch(_){}
  try{window.__hamza.cameraWarp={warpTo:warpCameraToObject,warpToPose:warpCameraToPose,cancel:cancelCameraWarp,setDriftEnabled:setCameraDriftEnabled,getTelemetry:function(){return Object.assign({},cameraWarpTelemetry);}};window.__hamza.spherePresets=SPHERE_PRESETS;window.__hamza.activeSpherePreset=ACTIVE_SPHERE_PRESET;}catch(_){}

/* 27-checkpoint.js */
  /* ================= v1.26 CHECKPOINTS: Tarek sees where the work is before he approves, sends back or answers ================= */
  // One visual per chain, drawn on every approval, every "needs you" and every Hamza card: the agents in order (done, working,
  // asking, next, stopped), each finished step's own first page as a 9:16 thumbnail (tap: the PDF opens), the client deck,
  // and plain lines for what Approve, Send back or Answer will do. Data: /api/reg/checkpoint?chain=ID (written by the brain).
  var CPST={done:["DONE","خلص"],working:["WORKING","شغال"],asking:["ASKING YOU","بيسألك"],next:["NEXT","الجاي"],stopped:["STOPPED","وقف"]};
  var CPGATE={approval:["WAITING FOR YOUR APPROVAL","مستني موافقتك"],question:["NEEDS YOUR ANSWER","محتاج إجابتك"],stopped:["STOPPED","وقف"],working:["WORKING","شغالين"],approved:["APPROVED","اتوافق عليه"],sent_back:["SENT BACK","اترجع"]};
  function cpInit(n){var w=String(n||"?").trim().split(/\s+/);return (w[0][0]+(w[1]?w[1][0]:(w[0][1]||""))).toUpperCase();}
  function cpHtml(cp,mini){var g=cp.gate||{kind:"working"},lab=CPGATE[g.kind]||[g.kind,g.kind],at=g.kind==="question"?g.step:Math.min(cp.total,cp.done+(g.kind==="working"?1:0));
    var h='<div class="cph"><b class="g-'+hqE(g.kind)+'">'+hqE(L("STEP ","خطوة ")+(at||cp.done)+L(" OF "," من ")+cp.total+"  ·  "+L(lab[0],lab[1]))+'</b>'+(mini?'':'<span>'+hqE(String(cp.task||"").split("\n")[0].slice(0,160))+'</span>')+'</div>';
    h+='<div class="cprail">'+cp.steps.map(function(s){var st=CPST[s.state]||[s.state,s.state];
      return '<button type="button" class="cps '+hqE(s.state)+'"'+(s.pdf?' data-pdf="'+hqE(s.pdf)+'" data-nm="'+hqE(String(s.n).padStart(2,"0")+"-"+s.name+".pdf")+'"':' disabled')+' title="'+hqE(s.name+(s.headline?": "+s.headline:""))+'">'+
        '<span class="th">'+(s.thumb?'<img alt="" loading="lazy" src="'+hqE(withT(BASE+s.thumb))+'">':'<i>'+hqE(cpInit(s.name))+'</i>')+'</span>'+
        '<span class="nm"><em>'+s.n+'</em>'+hqE(s.name)+'</span><small>'+hqE(L(st[0],st[1]))+'</small></button>';}).join('<span class="cpl"></span>')+
      (cp.deck&&cp.deck.pdf?'<span class="cpl"></span><button type="button" class="cps deck" data-pdf="'+hqE(cp.deck.pdf)+'" data-nm="deck.pdf"><span class="th">'+(cp.deck.thumb?'<img alt="" loading="lazy" src="'+hqE(withT(BASE+cp.deck.thumb))+'">':'<i>DK</i>')+'</span><span class="nm">'+L("Client deck","الديك")+'</span><small>'+(cp.deck.pages?cp.deck.pages+" p":"")+'</small></button>':'')+'</div>';
    if(mini)return h;
    var now=cp.steps.filter(function(s){return s.state==="asking"||s.state==="stopped";})[0]||cp.steps.filter(function(s){return s.state==="done";}).slice(-1)[0];
    if(g.kind==="question"&&g.question)h+='<div class="cpnow ask"><b>'+hqE((g.agent||"")+L(" asks:"," بيسأل:"))+'</b> '+hqE(g.question)+'</div>';
    else if(g.kind==="stopped"&&g.reason)h+='<div class="cpnow stop">'+hqE(g.reason)+'</div>';
    else if(now&&now.headline)h+='<div class="cpnow"><b>'+hqE(now.name+":")+'</b> '+hqE(now.headline)+'</div>';
    var does=[cp.approve_does,cp.sendback_does,cp.answer_does].filter(Boolean);
    if(does.length)h+='<div class="cpdo">'+does.map(function(t){return '<div>'+hqE(t)+'</div>';}).join("")+'</div>';
    return h;}
  function cpWire(el,project){el.querySelectorAll(".cps[data-pdf]").forEach(function(x){x.onclick=function(ev){ev.stopPropagation();hqOpen("viewer",{file:{name:x.getAttribute("data-nm"),url:x.getAttribute("data-pdf")},project:project||""},"tarek");};});}
  function cpLoad(el,chain,project,mini){if(!chain)return;el.classList.add("hqcp");el.innerHTML='<div class="cph"><b>'+L("Loading the checkpoint…","بيحمّل نقطة التوقف…")+'</b></div>';
    hqApi("checkpoint","chain="+encodeURIComponent(chain)).then(function(cp){if(!cp||!cp.steps){el.innerHTML='<div class="cph"><b>'+L("No checkpoint for this one yet.","لسه مفيش نقطة توقف للمهمة دي.")+'</b></div>';return;}
      el.innerHTML=cpHtml(cp,mini);cpWire(el,project||cp.project);},function(){el.innerHTML='<div class="cph"><b>'+L("The checkpoint could not be loaded.","نقطة التوقف ماتحمّلتش.")+'</b></div>';});}
  // every [data-cp] placeholder inside a panel body gets its checkpoint
  function hqCpFill(root,project){root.querySelectorAll("[data-cp]").forEach(function(el){cpLoad(el,el.getAttribute("data-cp"),project,el.hasAttribute("data-mini"));});}

/* 28-review.js */
  /* ================= v1.26 REVIEW: one floating card at a time ================= */
  // Everything waiting for Tarek (approvals, then questions) as separate translucent cards over the stage. One card in front,
  // the next ones peeking behind. Swipe (or the arrows, or the keyboard) moves between cards; nothing is ever approved by a
  // swipe. Each card is the checkpoint: the agents in order with their real first pages (tap to open the PDF), where the work
  // stands, and what Approve and Send back will do. Approve, and the next card comes forward.
  var RV={items:[],i:0,el:null,busy:false,drag:null};
  function rvEl(){if(RV.el)return RV.el;var d=document.createElement("div");d.id="rvq";d.setAttribute("role","dialog");d.setAttribute("aria-label",L("Review","المراجعة"));
    d.innerHTML='<div class="rvbar"><b>'+L("REVIEW","المراجعة")+'</b><span class="rvn"></span><button type="button" class="rvx" aria-label="'+L("Close","اقفل")+'">×</button></div>'+
      '<div class="rvstack"></div><div class="rvnav"><button type="button" class="rvp" aria-label="'+L("Previous","اللي قبله")+'">‹</button><span class="rvdots"></span><button type="button" class="rvnx" aria-label="'+L("Next","اللي بعده")+'">›</button></div>';
    document.body.append(d);RV.el=d;
    d.querySelector(".rvx").onclick=rvClose;d.querySelector(".rvp").onclick=function(){rvGo(-1);};d.querySelector(".rvnx").onclick=function(){rvGo(1);};
    addEventListener("keydown",function(e){if(!d.classList.contains("show")||/INPUT|TEXTAREA/.test((document.activeElement||{}).tagName||""))return;
      if(e.key==="ArrowRight")rvGo(LANG==="ar"?-1:1);else if(e.key==="ArrowLeft")rvGo(LANG==="ar"?1:-1);else if(e.key==="Escape")rvClose();});
    return d;}
  function rvLoad(){return hqApi("review").then(function(r){RV.items=(r&&r.items)||[];if(RV.i>=RV.items.length)RV.i=Math.max(0,RV.items.length-1);return RV.items;});}
  function rvOpen(focusChain){
    // v1.51 SINGLE APPROVAL PIPELINE (Banna, 19 Nov 2026): every Review lands in the one unified card (wsB, 32-ws-hud.js). The old full-screen stack below is only the fallback when that card is not mounted (no-WebGL or partner view).
    try{if(typeof wsBOpen==="function"&&wsBOpen(focusChain||null))return Promise.resolve(RW.items.length);}catch(_){}
    var d=rvEl();d.classList.add("show");document.body.classList.add("rvon");try{hzRelease();}catch(_){}
    try{if(mwIsSheet()){hzShow(false);Object.keys(HQ.st).forEach(function(k){if(HQ.st[k].open)hqClose(k);});}}catch(_){}   // one thing at a time on phone and iPad portrait
    return rvLoad().then(function(){if(focusChain){var k=RV.items.findIndex(function(x){return x.chainId===focusChain;});if(k>=0)RV.i=k;}rvRender();return RV.items.length;},function(){rvRender();return 0;});}
  function rvClose(){if(RV.el)RV.el.classList.remove("show");document.body.classList.remove("rvon");}
  function rvCard(cp,depth){var g=cp.gate||{},kind=g.kind||"approval",c=document.createElement("div");c.className="rvc d"+depth+" k-"+kind;c.setAttribute("data-chain",cp.chainId);
    var head=String(cp.task||"").split("\n")[0].replace(/^Client brief \(via Unmade intake\):\s*/i,"").slice(0,180);
    c.innerHTML='<div class="rvh"><span class="rvk">'+hqE(kind==="question"?L("NEEDS YOUR ANSWER","محتاج إجابتك"):L("FOR YOUR APPROVAL","للموافقة"))+'</span><span class="rvpj">'+hqE(cp.project||"")+'</span>'+(cp.revision?'<span class="rvrev">'+L("revision ","تعديل ")+cp.revision+'</span>':'')+'</div>'+
      '<h3></h3><div class="rvcp hqcp"></div>'+
      '<div class="rvsb"><textarea rows="2" placeholder="'+L("What should change? The team redoes it with this note.","إيه اللي يتغير؟ الفريق هيعيده بالملاحظة دي.")+'"></textarea></div>'+
      '<div class="rva">'+(kind==="question"
        ?'<button type="button" class="rvpj2">'+L("Open project","افتح المشروع")+'</button><button type="button" class="rvan ok">'+L("Answer","جاوب")+'</button>'
        :'<button type="button" class="rvback">'+L("Send back","رجّعه")+'</button><button type="button" class="rvok ok">'+L("Approve","وافق")+'</button>')+'</div>';
    c.querySelector("h3").textContent=head;
    var cpe=c.querySelector(".rvcp");cpe.innerHTML=cpHtml(cp,false);cpWire(cpe,cp.project);
    if(depth)return c;
    if(kind==="question"&&cp.q){   // v1.32 an agent's question, answered right here: the answer goes back to the agent that asked
      var qb=document.createElement("div");qb.className="rvq";qb.innerHTML='<b></b><div class="rvqt"></div>';qb.querySelector("b").textContent=(cp.q.name||g.agent||"")+L(" asks you"," بيسألك");qb.querySelector(".rvqt").innerHTML=hqMd(cp.q.full||cp.q.question||"");
      c.querySelector(".rvcp").replaceWith(qb);c.querySelector("h3").textContent=String(cp.q.task||"").split("\n")[0].slice(0,180);
      var sbq=c.querySelector(".rvsb"),taq=sbq.querySelector("textarea");sbq.classList.add("open");taq.placeholder=L("Type your answer. ","اكتب إجابتك. ")+(cp.q.name||"")+L(" carries on with it."," هيكمل بيها.");taq.setAttribute("aria-label",L("Your answer","إجابتك"));
      var an=c.querySelector(".rvan");an.textContent=L("Send answer","ابعت الإجابة");
      an.onclick=function(){var v=taq.value.trim();if(!v){taq.focus();return;}if(RV.busy)return;RV.busy=true;send({type:"answer",id:cp.q.id,text:v});rvDone(c,"up",L("Answer sent to ","الإجابة اتبعتت لـ ")+(cp.q.name||""));};}
    else if(kind==="question"){c.querySelector(".rvan").onclick=function(){rvClose();var qc=findCode(g.agent||"");   // 21 Nov 2026 BN: an agent's question is answered in that agent's direct chat, not in Hamza's widget
        if(qc&&typeof wsChatOpen==="function"&&WSH.on){try{WSH.route[qc]="direct";wsChatOpen(qc);var qi=$("wsChat").querySelector(".wscf textarea");if(qi)setTimeout(function(){try{qi.focus();}catch(_){}},60);return;}catch(_){}}
        var n=$("hzin");hzShow(true);n.focus();n.value=L("Answer for ","إجابة لـ ")+((g.agent||"")+": ");};
      c.querySelector(".rvpj2").onclick=function(){var pid=cp.project&&hqFindProject(cp.project);rvClose();hqOpen(pid?"project":"projects",pid?{id:pid.id||pid,tab:"Overview"}:{filter:"Waiting on 39"},"tarek");};}
    else{var sb=c.querySelector(".rvsb"),ta=sb.querySelector("textarea");
      if(cp.qa&&cp.qa.length){   // v1.32, 18 Nov 2026: built-first QA flags -- informational, never blocks Approve
        var qf=document.createElement("div");qf.className="rvqa";
        qf.innerHTML='<b>'+L("QA flags (non-blocking)","ملاحظات الجودة (مش مانعة)")+'</b><ul>'+cp.qa.slice(0,8).map(function(x){return '<li>'+hqE(x)+'</li>';}).join("")+'</ul>';
        c.querySelector(".rvcp").insertAdjacentElement("afterend",qf);}
      c.querySelector(".rvok").onclick=function(){if(RV.busy)return;RV.busy=true;send({type:"decision",chainId:cp.chainId,decision:"approve",mailTo:""});rvDone(c,"up",L("Approved","اتوافق عليه"));};
      c.querySelector(".rvback").onclick=function(){if(!c.classList.contains("sbopen")){c.classList.add("sbopen");ta.focus();this.textContent=L("Send it back","ابعته يرجع");return;}
        if(!ta.value.trim()){ta.focus();ta.placeholder=L("Write the note first","اكتب الملاحظة الأول");return;}
        if(RV.busy)return;RV.busy=true;send({type:"decision",chainId:cp.chainId,decision:"send_back",note:ta.value.trim()});rvDone(c,"down",L("Sent back","اترجع"));};}
    rvSwipe(c);return c;}
  function rvRender(){var d=rvEl(),st=d.querySelector(".rvstack"),n=RV.items.length;st.innerHTML="";
    d.querySelector(".rvn").textContent=n?(RV.i+1)+" / "+n:"";
    d.querySelector(".rvdots").innerHTML=RV.items.map(function(x,k){return '<i class="'+(k===RV.i?"on ":"")+(x.gate&&x.gate.kind==="question"?"q":"")+'"></i>';}).join("");
    d.querySelector(".rvp").disabled=RV.i<=0;d.querySelector(".rvnx").disabled=RV.i>=n-1;
    if(!n){st.innerHTML='<div class="rvc d0 empty"><h3>'+L("Nothing is waiting for you.","مفيش حاجة مستنياك.")+'</h3><p>'+L("New work lands here as a card when the team needs your approval or an answer.","أي شغل محتاجك هيوصل هنا ككارت.")+'</p></div>';return;}
    for(var k=Math.min(n-1,RV.i+2);k>=RV.i;k--)st.append(rvCard(RV.items[k],k-RV.i));}
  function rvGo(dir,fly){var n=RV.items.length,j=RV.i+dir;if(j<0||j>=n){var c=RV.el.querySelector(".rvc.d0");if(c){c.classList.add("bump");setTimeout(function(){c.classList.remove("bump");},260);}return;}
    var cur=RV.el.querySelector(".rvc.d0");if(cur&&fly!==false){cur.classList.add(dir>0?"outl":"outr");setTimeout(function(){RV.i=j;rvRender();},220);}else{RV.i=j;rvRender();}}
  function rvDone(c,where,label){var tag=document.createElement("div");tag.className="rvstamp";tag.textContent=label;c.append(tag);
    setTimeout(function(){c.classList.add(where==="up"?"outu":"outd");},380);
    setTimeout(function(){RV.items.splice(RV.i,1);if(RV.i>=RV.items.length)RV.i=Math.max(0,RV.items.length-1);RV.busy=false;rvRender();try{hqRefresh();}catch(_){}
      if(!RV.items.length)setTimeout(function(){if(!RV.items.length)rvClose();},1600);},760);}
  // swipe only moves between cards; it never approves or sends back (HAMZA Spatial v2.0)
  function rvSwipe(c){var x0=0,y0=0,dx=0,on=false;
    c.addEventListener("pointerdown",function(e){if(e.target.closest("button,textarea,input,a,.cprail"))return;on=true;x0=e.clientX;y0=e.clientY;dx=0;c.setPointerCapture(e.pointerId);c.classList.add("drag");});
    c.addEventListener("pointermove",function(e){if(!on)return;dx=e.clientX-x0;var dy=e.clientY-y0;if(Math.abs(dy)>Math.abs(dx)*1.4&&Math.abs(dx)<20)return;c.style.transform="translateX("+dx+"px) rotate("+(dx/40)+"deg)";});
    function end(){if(!on)return;on=false;c.classList.remove("drag");c.style.transform="";if(Math.abs(dx)>90)rvGo(dx<0?(LANG==="ar"?-1:1):(LANG==="ar"?1:-1));}
    c.addEventListener("pointerup",end);c.addEventListener("pointercancel",end);}
  // keep the stack current while it is open
  /* v1.31 WAITING FOR YOU: one chip, always on the stage, whenever work is stopped for Tarek. It says how many, the oldest one and how long it has
     waited, and one tap opens that exact review card. It never approves anything. */
  var RW={el:null,items:[],t:0};
  function rwEl(){if(RW.el)return RW.el;var b=document.createElement("button");b.type="button";b.id="hzwait";b.innerHTML='<i></i><b></b><span></span><em></em>';
    b.onclick=function(){rvOpen(RW.items[0]&&RW.items[0].chainId);};document.body.append(b);RW.el=b;return b;}
  function rwPaint(){var b=rwEl(),n=RW.items.length;var wb=typeof wsBOpen==="function"&&$("wsB");b.classList.toggle("on",n>0&&!wb);document.body.classList.toggle("haswait",n>0&&!wb);if(!n||wb)return;   // v1.51: the top-right "need you" pill is the one waiting chip; this older chip only shows when that pill is absent
    var it=RW.items[0],q=(it.gate||{}).kind==="question",mins=it.waiting_since?Math.max(0,Math.round((Date.now()-new Date(it.waiting_since).getTime())/60000)):null;
    var age=mins===null?"":mins<60?mins+"m":mins<1440?Math.floor(mins/60)+"h "+(mins%60)+"m":Math.floor(mins/1440)+"d";
    b.querySelector("b").textContent=n+" "+(n===1?L(q?"needs your answer":"waiting for you",q?"محتاج إجابتك":"مستني قرارك"):L("waiting for you","مستنيين قرارك"));
    b.querySelector("span").textContent=it.project||"";b.querySelector("em").textContent=age;
    b.setAttribute("aria-label",n+L(" waiting for you. Oldest: "," مستنيين قرارك. الأقدم: ")+(it.project||"")+(age?", "+age:"")+L(". Opens the review.",". يفتح المراجعة."));}
  function rwRefresh(){if(document.body.classList.contains("partner"))return;hqApi("review").then(function(r){RW.items=(r&&r.items)||[];rwPaint();try{if(typeof wsBRender==="function"&&$("wsB"))wsBRender();}catch(_){}},function(){});}   // 29 Nov 2026 WS: the unified card (wsB) draws as soon as the review list lands, not only after a brain event; rwPaint skips when wsB exists, so the waiting card never rendered on load
  function rwOnEvent(e){if(e.type==="hello"||e.type==="hold"||e.type==="approved"||e.type==="sent_back"||e.type==="chain_stopped"||e.type==="checkpoint"||e.type==="answered"||e.type==="question"||e.type==="done"){clearTimeout(RW.t);RW.t=setTimeout(rwRefresh,700);}}
  setInterval(function(){if(RW.items.length)rwPaint();},30000);setInterval(rwRefresh,120000);
  function rvOnEvent(e){if(typeof wslbReview==="function")return;if(!RV.el||!RV.el.classList.contains("show")||RV.busy)return;if(e.type==="hold"||e.type==="checkpoint"&&(e.gate==="approval"||e.gate==="question")||e.type==="approved"||e.type==="sent_back"){var cur=RV.items[RV.i];rvLoad().then(function(){if(cur){var k=RV.items.findIndex(function(x){return x.chainId===cur.chainId;});if(k>=0)RV.i=k;}rvRender();});}}

/* 29-env-scenes.js */
  /* ================= v1.26 ENVIRONMENT SCENES: any world, not only a sphere ================= */
  // An environment can carry its own scene file, vendor/env/<id>.js, written by Banna or Wasla while Tarek watches. It stays wired
  // to the main sphere, but its world can be a room, a factory, a city, a timeline or a launch pad. The file is a plain script:
  //   HAMZA_ENV(function (ctx) { ...build into ctx.group...; return { update: function (dt, t) {}, dispose: function () {} }; });
  // ctx gives: THREE (r128, the stage's own), group (placed on the wire), env (id, name, purpose, workflow steps), palette (main, accent),
  // radius (world size, about 4.4), need(["GLTFLoader", "gsap", "cannon", "noise", "objects/Sky.js", ...]) to load the shared libraries
  // in vendor/lib, model("jsc-mission-control-room") for the NASA models in vendor/models/nasa (fitted to the world), card(title, detail)
  // for a glass station card, template("room", opts) for the ready templates in vendor/env/_templates, and stepState(n) for the
  // live state of a workflow step (done, working, asking, next) so stations light up while the agents work.
  var ENVBOOT=Date.now();   // templates are fetched fresh once per page load, so Safari never runs an old copy
  var ENVFN={},ENVLIVE={},ENVLOAD={},SCRIPTS={},TEMPLATES=window.HAMZA_TEMPLATES=window.HAMZA_TEMPLATES||{},ENVSTEPS={},ENVCP={};
  window.HAMZA_ENV=function(fn){var s=document.currentScript,id=s&&s.getAttribute("data-env");if(id&&typeof fn==="function")ENVFN[id]=fn;};
  var LIBS={GLTFLoader:"three-r128/loaders/GLTFLoader.js",DRACOLoader:"three-r128/loaders/DRACOLoader.js",OBJLoader:"three-r128/loaders/OBJLoader.js",STLLoader:"three-r128/loaders/STLLoader.js",FBXLoader:"three-r128/loaders/FBXLoader.js",
    SVGLoader:"three-r128/loaders/SVGLoader.js",RGBELoader:"three-r128/loaders/RGBELoader.js",Sky:"three-r128/objects/Sky.js",Water:"three-r128/objects/Water.js",Reflector:"three-r128/objects/Reflector.js",
    Refractor:"three-r128/objects/Refractor.js",Lensflare:"three-r128/objects/Lensflare.js",MarchingCubes:"three-r128/objects/MarchingCubes.js",RoundedBoxGeometry:"three-r128/geometries/RoundedBoxGeometry.js",
    ConvexGeometry:"three-r128/geometries/ConvexGeometry.js",LightningStrike:"three-r128/geometries/LightningStrike.js",ImprovedNoise:"three-r128/math/ImprovedNoise.js",CSS3DRenderer:"three-r128/renderers/CSS3DRenderer.js",
    Line2:["three-r128/lines/LineSegmentsGeometry.js","three-r128/lines/LineGeometry.js","three-r128/lines/LineMaterial.js","three-r128/lines/LineSegments2.js","three-r128/lines/Line2.js"],
    gsap:"gsap.min.js",MotionPathPlugin:"MotionPathPlugin.min.js",CustomEase:"CustomEase.min.js",cannon:"cannon.min.js",noise:"simplex-noise.js"};
  function envScript(src,attrs){if(SCRIPTS[src]&&!attrs)return SCRIPTS[src];var p=new Promise(function(ok,no){var s=document.createElement("script");s.src=src;s.async=false;
      if(attrs)Object.keys(attrs).forEach(function(k){s.setAttribute(k,attrs[k]);});s.onload=function(){ok(src);};s.onerror=function(){no(new Error("Could not load "+src));};document.head.append(s);});
    if(!attrs)SCRIPTS[src]=p;return p;}
  function envNeed(list){var files=[];(list||[]).forEach(function(n){var f=LIBS[n]||n;(Array.isArray(f)?f:[f]).forEach(function(x){if(/^[\w./-]+\.js$/.test(x)&&x.indexOf("..")<0)files.push("vendor/lib/"+x);});});
    return files.reduce(function(p,f){return p.then(function(){return envScript(f);});},Promise.resolve());}
  function envFit(obj,size){var b=new THREE.Box3().setFromObject(obj),s=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3()),m=Math.max(s.x,s.y,s.z)||1,k=size/m;
    obj.scale.multiplyScalar(k);obj.position.sub(c.multiplyScalar(k));return obj;}
  var ENVDRACO=null;
  function envModel(name,size){var n=String(name||"").toLowerCase().replace(/[^a-z0-9-]/g,"");return envNeed(["GLTFLoader","DRACOLoader"]).then(function(){return new Promise(function(ok,no){
      if(!ENVDRACO){ENVDRACO=new THREE.DRACOLoader();ENVDRACO.setDecoderPath("vendor/lib/three-r128/libs/draco/gltf/");}   // most NASA models are Draco-compressed
      var gl=new THREE.GLTFLoader();gl.setDRACOLoader(ENVDRACO);gl.load("vendor/models/nasa/"+n+".glb",function(g){var o=g.scene;o.traverse(function(m){if(m.isMesh){m.castShadow=false;m.receiveShadow=false;}});ok(envFit(o,size||6));},undefined,function(e){no(new Error("Model "+n+" did not load: "+((e&&e.message)||e)));});});});}
  function envCard(title,detail,o){o=o||{};var w=o.w||2.2,h=o.h||1.28,c=document.createElement("canvas");c.width=768;c.height=448;var x=c.getContext("2d");
    x.fillStyle="rgba(20,38,50,0.62)";x.fillRect(0,0,768,448);x.strokeStyle=o.edge||"rgba(180,221,255,0.55)";x.lineWidth=3;x.strokeRect(2,2,764,444);
    x.fillStyle=o.kickColor||"#5ee1ff";x.font="600 28px Vonca,GE,sans-serif";x.fillText(String(o.kicker||"").toUpperCase(),36,52);
    x.fillStyle="#eef4f7";x.font="600 40px Vonca,GE,sans-serif";var y=118,line="";String(title||"").split(" ").forEach(function(wd){if(x.measureText(line+wd).width>690&&line){x.fillText(line,36,y);y+=50;line="";}line+=wd+" ";});x.fillText(line,36,y);
    x.fillStyle="#9fb3c2";x.font="24px Vonca,GE,sans-serif";y+=56;line="";String(detail||"").split(" ").forEach(function(wd){if(y>400)return;if(x.measureText(line+wd).width>690&&line){x.fillText(line,36,y);y+=33;line="";}line+=wd+" ";});if(y<=400)x.fillText(line,36,y);
    var t=new THREE.CanvasTexture(c),m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,transparent:true,opacity:.96,side:THREE.DoubleSide,depthWrite:false}));
    envGlassBack(m,w,h);m.userData.repaint=function(nt,nd,no){var r=envCard(nt,nd,no);m.material.map.dispose();m.material.map=r.material.map;m.material.needsUpdate=true;r.geometry.dispose();r.material.dispose();};return m;}
  /* v1.27 glass: every screen in a world is a translucent slab with depth, a lit edge and a ghost layer behind it */
  var ENVGLASSMAT=null;
  function envGlassMat(){if(ENVGLASSMAT)return ENVGLASSMAT;ENVGLASSMAT=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      uniforms:{uC:{value:new THREE.Color(0xb4ddff)}},
      vertexShader:"varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}",
      fragmentShader:"uniform vec3 uC;varying vec3 vN;varying vec3 vV;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2);gl_FragColor=vec4(uC*(.05+.55*f),1.);}"});return ENVGLASSMAT;}
  function envGlassBack(m,w,h){var g=new THREE.Group(),d=.035;
    var slab=new THREE.Mesh(new THREE.BoxGeometry(w+.05,h+.05,d),envGlassMat());slab.position.z=-d/2-.004;g.add(slab);
    var edge=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w+.05,h+.05,d)),new THREE.LineBasicMaterial({color:0xb4ddff,transparent:true,opacity:.5}));edge.position.z=slab.position.z;g.add(edge);
    m.add(g);var od=m.userData.dispose;m.userData.glassDispose=function(){slab.geometry.dispose();edge.geometry.dispose();edge.material.dispose();};return g;}
  function envGlass(tex,cap,o){o=o||{};var W=o.w||.5,H=o.h||.889,g=new THREE.Group(),base=.16;
    var page=new THREE.Mesh(new THREE.PlaneGeometry(W,H),new THREE.MeshBasicMaterial({map:tex,toneMapped:false,color:0xebebeb,transparent:true,opacity:.93,side:THREE.DoubleSide}));page.position.y=H/2+base;g.add(page);
    var back=envGlassBack(page,W,H);
    var ghost=new THREE.Mesh(new THREE.PlaneGeometry(W,H),new THREE.MeshBasicMaterial({map:tex,transparent:true,opacity:.14,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));ghost.position.set(.035,H/2+base+.03,-.09);g.add(ghost);
    var cc=document.createElement("canvas");cc.width=512;cc.height=72;var x=cc.getContext("2d");x.fillStyle="rgba(20,38,50,0.66)";x.fillRect(0,0,512,72);x.fillStyle="#eef4f7";x.font="600 30px Vonca,GE,sans-serif";x.fillText(String(cap||"").slice(0,30),18,47);
    var ct=new THREE.CanvasTexture(cc),cm=new THREE.Mesh(new THREE.PlaneGeometry(W,W*72/512),new THREE.MeshBasicMaterial({map:ct,toneMapped:false,transparent:true,side:THREE.DoubleSide}));cm.position.y=.07;g.add(cm);
    g.userData.dispose=function(){page.geometry.dispose();page.material.dispose();ghost.geometry.dispose();ghost.material.dispose();if(tex&&!tex._hzCached)tex.dispose();cm.geometry.dispose();cm.material.dispose();ct.dispose();if(page.userData.glassDispose)page.userData.glassDispose();};
    return g;}
  /* v1.27 each world can carry its own grade (warm for El Batron, cool for UNMADE), eased in while the camera is inside it */
  // v1.40, 18 Nov 2026, Banna (Tarek's live prompt): ONE VOID IN EVERY WORLD. A world's grade is capped here, at the source, before the render
  // loop sees it: warm within -.1 to .1, contrast 1 to 1.06, saturation .94 to 1.06, no lift, no extra vignette, grain at most .035, and
  // bloom left to the render loop's own cap. With these limits the void (BN_VOID, 02-scene.js) moves by about one step in 255 between the
  // core view and any world (by arithmetic, not measured). The scene files (vendor/env/*.js) are not edited; their grade rows are read and capped.
  function bnGradeCap(g){if(!g)return null;var c=function(v,d,lo,hi){v=(typeof v==="number"&&isFinite(v))?v:d;return Math.max(lo,Math.min(hi,v));};
    return {warm:c(g.warm,0,-.1,.1),contrast:c(g.contrast,1,1,1.06),sat:c(g.sat,1,.94,1.06),lift:0,vig:1,grain:g.grain!=null?c(g.grain,.025,0,.035):null,bloom:g.bloom!=null?c(g.bloom,0,0,1):null,capped:true};}
  function envGrade(){if(!HZORB)return null;var a=ENVLIVE[HZORB.id],g=bnGradeCap(a&&a.grade||null);if(g&&BN_SKY_VOID){g.warm=0;g.contrast=1;g.sat=1;}return g;}   // v1.48: in the obsidian void a world keeps only its grain and bloom; colour grade is neutral, so the backdrop never shifts on entering one (wsVoidLock, 35-scene-controller.js, holds clear colour, fog, sky and reel tint)
  function envTemplate(name,ctx,opts){var n=String(name||"").replace(/[^a-z0-9-]/gi,"");return (TEMPLATES[n]?Promise.resolve():envScript("vendor/env/_templates/"+n+".js?v="+ENVBOOT)).then(function(){
      if(!TEMPLATES[n])throw new Error("No template called "+n);return TEMPLATES[n](ctx,opts||{});});}
  // workflow step states for an environment, from the live checkpoints of its project
  function envStepState(id,n){var s=ENVSTEPS[id];return s&&s[n-1]?s[n-1]:"next";}
  // the live checkpoint of the brief running in an environment (project name contains the environment's name, or the reverse)
  function envOnCheckpoint(e){if(!e||!e.project)return;var pj=String(e.project).toLowerCase();hzEnvList().forEach(function(en){var nm=String(en.name).toLowerCase();if(pj.indexOf(nm)<0&&nm.indexOf(pj)<0)return;
      hqApi("checkpoint","chain="+encodeURIComponent(e.chainId)).then(function(cp){if(cp&&cp.steps){var k=en.id||en.name;ENVSTEPS[k]=cp.steps.map(function(s){return s.state;});ENVCP[k]=cp;}});});}
  function envMedia(u){return u?withT(BASE+u):"";}
  // the newest real work of an environment (live or finished), fetched when its world loads and every 20 seconds while it is on screen
  function envSeed(en){var k=en.id||en.name;try{hqApi("envcp","env="+encodeURIComponent(en.name)).then(function(cp){if(cp&&cp.steps){var cur=ENVCP[k];if(!cur||String(cp.at||"")>=String(cur.at||"")){ENVCP[k]=cp;ENVSTEPS[k]=cp.steps.map(function(s){return s.state;});}}},function(){});}catch(_){}}
  setInterval(function(){try{Object.keys(ENVLIVE).forEach(function(k){var en=hzEnvList().find(function(x){return (x.id||x.name)===k;});if(en)envSeed(en);});}catch(_){}},20000);
  // called by the world for an environment that has a scene file
  function envScene(e,g,pal){var id=e.id||e.name;g.userData.envId=id;envDrop(id);if(!e.scene||!GL_OK)return;var tag=ENVLOAD[id]=Date.now();
    var ctx={THREE:THREE,group:g,camera:camera,env:{id:id,name:e.name,purpose:e.purpose||"",workflow:e.workflow||[]},palette:{main:pal[0],accent:pal[1]},radius:4.4,
      need:envNeed,model:envModel,phase:function(obj,nums,meta){obj.userData.hzPhase={env:id,nums:[].concat(nums||[]),meta:meta||{}};},checkpoint:function(){return ENVCP[id]||null;},media:envMedia,card:envCard,glass:envGlass,fit:envFit,stepState:function(n){return envStepState(id,n);},template:function(n,o){return envTemplate(n,ctx,o);},
      /* v1.5 (Banna, 21 Nov 2026) the stage's own liquid-glass shell and luminous fibre, handed to scenes so they reuse the shared shaders (03-shaders.js) instead of copying them */
      bnShell:function(front){return glassShellMaterial(front);},bnShellDrop:function(m){var i=glassMats.indexOf(m);if(i>=0)glassMats.splice(i,1);try{m.dispose();}catch(_){}},
      bnFibre:function(curve,radius,hue){return bnFibreMesh(curve,radius,hue);},bnFibreState:function(m,st,hue){return bnTetherState(m,st,hue);},bnFibreDrop:function(mesh){return bnFibreDrop(mesh);}};
    wsTwSettings(id).then(function(m){ctx.env.settings=m;}).then(function(){return envScript(e.scene,{"data-env":id});}).then(function(){if(ENVLOAD[id]!==tag)return;var fn=ENVFN[id];if(!fn)throw new Error("The scene file did not call HAMZA_ENV");
      return Promise.resolve(fn(ctx)).then(function(api){if(ENVLOAD[id]!==tag){try{api&&api.dispose&&api.dispose();}catch(_){}return;}ENVLIVE[id]=api||{};envSeed(e);try{bnMatHook(id,g,ENVLIVE[id],ctx.env.settings);}catch(_){}try{wsSigApply(g,id);}catch(_){}});})
      .catch(function(err){console.warn("Environment "+e.name+": "+err.message);try{toast(L("Environment ","البيئة ")+e.name+L(" could not load its scene: "," مااتحمّلتش: ")+err.message);}catch(_){}});}
  /* v1.62 (Banna, 29 Nov 2026) PBR preset library: vendor/env/materials.js is fetched once and calibrates the materials of whichever world just loaded (values from <id>.settings.json mat.*; off switch mat.enabled; originals are kept and restored). A failure here never stops the world. */
  function bnMatHook(id,g,api,settings){if(!api)return;envScript("vendor/env/materials.js?v="+ENVBOOT).then(function(){if(!window.HZ_MATERIALS||ENVLIVE[id]!==api)return;
      return window.HZ_MATERIALS.attach({THREE:THREE,id:id,group:g,api:api,settings:settings||{},renderer:(typeof renderer!=="undefined"?renderer:null),fetchJson:function(p){return fetch(withT(BASE+"/"+p+"?v="+Date.now()),{cache:"no-store"}).then(function(r){return r.ok?r.json():null;});}});}).catch(function(err){console.warn("Materials "+id+": "+(err&&err.message));});}
  function envLiveIds(){return Object.keys(ENVLIVE).concat(Object.keys(ENVLOAD)).filter(function(k,i,a){return a.indexOf(k)===i;});}
  /* v1.27 an environment can carry a camera film (El Batron Talent): it plays once on arrival, any touch hands the camera back */
  var ENVFILM=null;
  function envFilmStart(id){var a=ENVLIVE[id];if(!a||!a.film||REDUCED)return false;ENVFILM={id:id,t:0};try{if(typeof bnHap!=="undefined"&&bnHap)bnHap.scene();}catch(_){}return true;}   // v1.cine: the take starts with the scene haptic
  function envFilmStop(){if(!ENVFILM)return;var f=ENVFILM;ENVFILM=null;envFilmLand(f.id);}
  function envFilmLand(id){var a=ENVLIVE[id];if(!HZORB||!a)return;var d=camPos.clone().sub(HZORB.P),r=Math.max(3,Math.min(40,d.length()));d.normalize();
    HZORB.r=r;HZORB.th=Math.atan2(d.z,d.x);HZORB.ph=Math.min(1.5,Math.max(.12,Math.acos(Math.max(-1,Math.min(1,d.y)))));HZORB.ly=a.focusY||.3;}
  function envFilmApply(dt){if(!ENVFILM)return null;var a=ENVLIVE[ENVFILM.id];if(!HZORB||HZORB.id!==ENVFILM.id||!a||!a.film){ENVFILM=null;return null;}
    ENVFILM.t+=dt;var f=a.film.at(Math.min(ENVFILM.t,a.film.duration));if(ENVFILM.t>=a.film.duration){var id=ENVFILM.id;ENVFILM=null;camPos.copy(f.pos);camLook.copy(f.look);envFilmLand(id);return f;}return f;}
  function envCollide(pos){var a=HZORB&&ENVLIVE[HZORB.id];if(!a||!a.collide)return;try{var q=a.collide(pos);if(q)pos.copy(q);}catch(_){}}   // Rev 1: a world may keep the camera out of its solids
  function envDrop(id){var a=ENVLIVE[id];delete ENVLIVE[id];delete ENVLOAD[id];if(a&&a.dispose)try{a.dispose();}catch(_){}}
  function envTick(dt,t){Object.keys(ENVLIVE).forEach(function(k){var a=ENVLIVE[k];if(a&&a.update)try{a.update(dt,t);}catch(err){console.warn("Environment "+k+": "+err.message);delete ENVLIVE[k];}});}
  try{window.__hamza=window.__hamza||{};Object.assign(window.__hamza,{envLive:function(){return Object.keys(ENVLIVE);},envSteps:function(id,states){if(Array.isArray(states))ENVSTEPS[id]=states.map(String);return ENVSTEPS[id]||[];},envCheckpoint:function(id,cp){if(cp)ENVCP[id]=cp;return ENVCP[id]||null;},envNeed:envNeed,envModel:envModel});}catch(_){}

  /* ---------- v1.26 inside an environment: click a phase, see its output; the progress bar; the way back ---------- */
  function envPickAt(rc){if(!envGroup)return null;var hits=rc.intersectObject(envGroup,true).filter(function(h){var o=h.object;while(o){if(o.visible===false||(o.userData&&o.userData.noPick))return false;o=o.parent;}return true;});   // v1.27 hidden parts (a world's sky, its city) never catch a click
    for(var i=0;i<hits.length;i++){var o=hits[i].object,ph=null,eid=null;while(o){if(!ph&&o.userData&&o.userData.hzPhase)ph=o.userData.hzPhase;if(o.userData&&o.userData.envId){eid=o.userData.envId;break;}o=o.parent;}
      if(ph)return {kind:"phase",env:ph.env,phase:ph,distance:hits[i].distance};
      if(eid)return {kind:"env",env:eid,distance:hits[i].distance};}
    // the environment's own wrapper group (no scene yet): find which env the hit belongs to
    for(var j=0;j<hits.length;j++){var en=hzEnvList().find(function(x){var p=hits[j].object;while(p){if(p===x.g)return true;p=p.parent;}return false;});if(en)return {kind:"env",env:en.id||en.name,distance:hits[j].distance};}
    return null;}
  function envPicked(h){var en=hzEnvList().find(function(x){return (x.id||x.name)===h.env;});if(!en)return;try{if(typeof bnHap!=="undefined"&&bnHap)bnHap.tap();}catch(_){}
    if(!HZORB||HZORB.id!==(en.id||en.name)){if(en.scene)hzOrbEnter(en);else hzFly(en.name);}
    if(h.kind==="phase")envPhaseOpen(en,h.phase);}
  function envEl(id,cls){var el=$(id);if(!el){el=document.createElement("div");el.id=id;el.className=cls||"";document.body.append(el);}return el;}
  function envHudShow(o){var el=envEl("envhud");if(!o){el.classList.remove("show");return;}
    el.innerHTML='<div class="eh"><b></b><span class="st"></span><button type="button" class="bk">'+L("Back","ارجع للمسرح")+'</button></div>'+
      '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="'+L("Progress","التقدم")+'"><i></i></div>'+   // v2.0 the bar envHudTick fills (it was never drawn, so the tick threw before writing the status)
      '<div class="hint">'+L("Tap a station to see its steps","دوس على أي محطة عشان تشوف خطواتها")+'</div>';
    el.querySelector("b").textContent=o.name;el.querySelector(".bk").onclick=function(){hzOrbLeave();};el.classList.add("show");envHudTick();}
  function envHudTick(){var el=$("envhud");if(!el||!el.classList.contains("show")||!HZORB)return;var cp=ENVCP[HZORB.id],st=el.querySelector(".st"),bar=el.querySelector(".bar"),fill=bar&&bar.querySelector("i");if(!st)return;
    var pct=cp&&cp.total?Math.round(100*cp.done/cp.total):0,cur=cp&&cp.steps?cp.steps.find(function(s){return s.state==="working"||s.state==="asking";}):null;
    st.textContent=cp?(cp.done+" / "+cp.total+L(" done"," خلص")+(cur?" · "+cur.name+(cur.state==="asking"?L(" needs you"," محتاجك"):L(" working"," شغال")):"")):L("No brief running here yet","مفيش brief شغال هنا لسه");
    if(fill){fill.style.width=pct+"%";bar.setAttribute("aria-valuenow",pct);bar.classList.toggle("ask",!!cur&&cur.state==="asking");}}
  setInterval(function(){try{envHudTick();}catch(_){}},1000);
  var ENVREFREQ=0;
  var UNMADE_QUESTIONS=[
    ["What do you already have?","ما المتوفر لديك بالفعل؟"],
    ["What are we creating this campaign for?","ما العلامة أو المنتج الذي ننشئ هذه الحملة له؟"],
    ["What should this campaign achieve?","ما الذي يجب أن تحققه هذه الحملة؟"],
    ["Who should this speak to?","من الجمهور الذي يجب أن تخاطبه؟"],
    ["What should people understand or remember?","ما الذي تريد أن يفهمه الناس أو يتذكروه؟"],
    ["What kind of campaign world should we build?","ما نوع العالم الذي تريد بناءه للحملة؟"],
    ["Which creative energy feels right?","ما الطابع الإبداعي المناسب؟"],
    ["How should the story be told?","كيف ينبغي أن تُروى القصة؟"],
    ["How should the film look and move?","كيف ينبغي أن يبدو الفيلم ويتحرك؟"],
    ["Choose the visual feel.","اختر الإحساس البصري."],
    ["What should appear in the world?","ما الذي ينبغي أن يظهر في العالم؟"],
    ["Who should appear in the campaign?","من ينبغي أن يظهر في الحملة؟"],
    ["How should the people feel visually?","كيف تريد أن يبدو الأشخاص بصرياً؟"],
    ["What environment should the campaign live in?","ما البيئة المناسبة للحملة؟"],
    ["Choose your brand look.","اختر الشكل البصري لعلامتك."],
    ["What do you want to receive?","ما المخرجات التي تريد استلامها؟"],
    ["When do you need the first concept?","متى تحتاج إلى التصور الأول؟"]
  ];
  function envPhaseClose(){ENVREFREQ++;var el=$("envph");if(el)el.classList.remove("show");}
  function envReferences(el,en,nums,request){
    if(!((en.id==="unmade"&&nums.indexOf(6)>=0)||(en.id==="elgenerator"&&nums.indexOf(5)>=0)))return;
    var box=document.createElement("details");box.className="envrefs";
    var sum=document.createElement("summary");sum.textContent=L("Reference library · unreviewed candidates","مكتبة المراجع · مرشحات غير مراجعة");box.append(sum);
    var content=document.createElement("div");box.append(content);el.querySelector(".mwbody").append(box);
    var loaded=false;
    box.addEventListener("toggle",function(){if(!box.open||loaded)return;loaded=true;content.textContent=L("Loading references…","جارٍ تحميل المراجع…");
      fetch(BASE+"/vendor/env/unmade-images.manifest.json",{cache:"no-store"}).then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}).then(function(data){
        if(request!==ENVREFREQ)return;
        if(!data||!Array.isArray(data.assets))throw new Error("Invalid manifest");
        var matches=data.assets.filter(function(a){return Array.isArray(a.targets)&&a.targets.some(function(t){return t.environment===en.id&&nums.indexOf(t.step)>=0;});});
        content.textContent="";var note=document.createElement("p");note.textContent=L("Candidates only; not approved or assigned to a creative use.","مرشحات فقط؛ لم تُعتمد أو تُخصص لاستخدام إبداعي.");content.append(note);
        if(!matches.length){note.textContent=L("No references are mapped to this node.","لا توجد مراجع مرتبطة بهذه العقدة.");return;}
        var grid=document.createElement("div");grid.className="envrefgrid";content.append(grid);
        matches.forEach(function(a){if(typeof a.url!=="string"||a.url.indexOf("/vendor/env/unmade-images/")!==0)return;
          var link=document.createElement("a");link.href=BASE+a.url;link.target="_blank";link.rel="noopener noreferrer";
          var img=document.createElement("img");img.loading="lazy";img.alt="";
          var label=document.createElement("span");label.textContent=a.label||a.filename;img.onerror=function(){img.remove();label.textContent=a.filename+" · "+L("unavailable; run the library sync","غير متاحة؛ شغّل مزامنة المكتبة");};img.src=BASE+a.url;link.append(img,label);grid.append(link);
        });
      }).catch(function(err){if(request!==ENVREFREQ)return;loaded=false;content.textContent=L("Reference library unavailable: ","مكتبة المراجع غير متاحة: ")+err.message;});
    });
  }
  function envPhaseOpen(en,ph){if(en.id==="elbatron-talent"&&window.__hamza&&__hamza.batronGame){try{__hamza.batronGame({op:"open",phase:(ph.nums||[])[0]});var o=$("envph");if(o)o.classList.remove("show");return;}catch(_){}}   // 29 Nov 2026 WS: El Batron stations open the game screens, not the text panel
  var el=envEl("envph","mw hq"),cp=ENVCP[en.id||en.name],wf=en.workflow||[],m=ph.meta||{};
    var refRequest=++ENVREFREQ;
    var word={done:L("Done","خلص"),working:L("Working","شغال"),asking:L("Needs you","محتاجك"),stopped:L("Stopped","وقف"),next:L("Next","الجاي")};
    var rows=ph.nums.map(function(n){var w=wf[n-1]||{},s=cp&&cp.steps?cp.steps[n-1]:null,state=s?s.state:"next";
      return '<div class="pr k-'+state+'"><div class="th">'+(s&&s.thumb?'<img alt="" src="'+hqE(withT(BASE+s.thumb))+'">':'<i>'+n+'</i>')+'</div><div class="tx"><b>'+hqE(w.title||("Step "+n))+'</b><small>'+hqE((w.agent?w.agent+" · ":"")+word[state])+'</small>'+
        (s&&s.headline?'<p>'+hqE(s.headline)+'</p>':w.detail?'<p>'+hqE(w.detail)+'</p>':'')+(s&&s.pdf?'<button type="button" class="hqbtn op" data-pdf="'+hqE(s.pdf)+'">'+L("Open the output","افتح الشغل")+'</button>':'')+'</div></div>';}).join("");
    var pct=cp&&cp.total?Math.round(100*cp.done/cp.total):0;
    el.innerHTML='<header class="mwh"><div class="tt"><b></b><span class="sub"></span></div><button type="button" class="mwb x" aria-label="'+L("Close","اقفل")+'">×</button></header>'+
      '<div class="mwbody"><div class="envbar"><i style="width:'+pct+'%"></i></div><div class="envrows">'+rows+'</div></div>';
    el.querySelector(".tt b").textContent=m.title||en.name;el.querySelector(".sub").textContent=en.name+" · "+pct+"%";
    el.querySelector(".x").onclick=envPhaseClose;
    el.querySelectorAll(".op").forEach(function(b){b.onclick=function(){hqOpen("viewer",{file:{name:(m.title||"output")+".pdf",url:b.getAttribute("data-pdf")},project:(cp&&cp.project)||en.name},"tarek");};});
    if(en.id==="unmade"&&ph.nums.indexOf(2)>=0){var q=document.createElement("details");q.className="envquestions";
      var qs=document.createElement("summary");qs.textContent=L("17 intake questions · draft","أسئلة البداية الـ١٧ · مسودة");q.append(qs);
      var qnote=document.createElement("p");qnote.textContent=L("Atlas wording; not yet compared with the SOP. Arabic is a proposed translation. Answers are not collected here.","نص الأطلس لم يُقارن بعد بإجراءات العمل. الترجمة العربية مقترحة. لا تُجمع الإجابات هنا.");q.append(qnote);
      var list=document.createElement("ol");UNMADE_QUESTIONS.forEach(function(item,i){var li=document.createElement("li");li.textContent="UB"+String(i).padStart(2,"0")+" · "+L(item[0],item[1]);list.append(li);});q.append(list);el.querySelector(".mwbody").append(q);}
    envReferences(el,en,ph.nums,refRequest);
    el.classList.add("show");}
  try{Object.assign(window.__hamza,{envPickAt:envPickAt,envPicked:envPicked,envPhaseOpen:function(id,n){var en=hzEnvList().find(function(x){return (x.id||x.name)===id;});if(en)envPhaseOpen(en,{nums:[].concat(n),meta:{}});},orbLeave:function(){hzOrbLeave();},playFilm:function(){return HZORB?envFilmStart(HZORB.id):false;},filmOn:function(){return !!ENVFILM;},envScreen:function(){return hzEnvList().map(function(e){var v=e.g.getWorldPosition(new THREE.Vector3());v.y+=.5;v.project(camera);return {name:e.name,x:(v.x+1)/2*innerWidth,y:(1-v.y)/2*innerHeight,z:v.z};});},filmSeek:function(t){if(ENVFILM)ENVFILM.t=+t||0;return !!ENVFILM;}});}catch(_){}
  // Hamza opens a phase by its step number or its name: envPhaseCmd("UNMADE", "storyboard") or ("UNMADE", 5)
  function envPhaseCmd(envName,which){var en=hzFindEnv(envName)||(HZORB?hzEnvList().find(function(x){return (x.id||x.name)===HZORB.id;}):null);if(!en)return "Say which environment.";
    var wf=en.workflow||[],q=String(which==null?"":which).toLowerCase().trim(),n=parseInt(q,10);
    if(!(n>=1&&n<=wf.length)){n=0;wf.some(function(w,i){var t=String(w.title||"").toLowerCase();if(q&&(t.indexOf(q)>=0||q.indexOf(t)>=0||(w.agent&&String(w.agent).toLowerCase()===q))){n=i+1;return true;}return false;});}
    if(!n)return "No phase called "+which+" in "+en.name+". Phases: "+wf.map(function(w,i){return (i+1)+". "+w.title;}).join(", ");
    if(en.scene&&(!HZORB||HZORB.id!==(en.id||en.name)))hzOrbEnter(en);
    envPhaseOpen(en,{nums:[n],meta:{title:wf[n-1].title}});var cp=ENVCP[en.id||en.name],s=cp&&cp.steps?cp.steps[n-1]:null;
    return "Phase "+n+" of "+en.name+": "+wf[n-1].title+(s?" ("+s.state+(s.headline?": "+s.headline:"")+")":" (not started)")+". Its card is open on screen.";}

/* 30-spatial-panels.js */
  /* ================= v1.27 SPATIAL PANELS: every open panel and widget stands in 3D =================
     Tarek (17 Nov 2026): "turn all the panels to 3D, translucent", on every screen. The panels stay real HTML (so every
     click, scroll and text box works); the scene camera sets their place in space: each one turns toward the centre of
     the view like a window on a curved glass shell, and sways with the 3D camera as it moves. Phones get a gentler tilt
     so text stays readable. Reduced motion keeps the tilt and drops the sway. */
  var SP={yaw:0,pitch:0,sy:0,sp:0,q:null,on:true,t:0};
  var SP_SEL=".mw:not(.off):not(.big):not(.nofit),#hzw.show,#envph.show";
  function spTick(dt){if(!SP.on)return;var W=innerWidth,H=innerHeight,phone=W<640;
    if(GL_OK&&camera){var q=camera.quaternion,e=new THREE.Euler().setFromQuaternion(q,"YXZ");
      if(SP.q){var dy=e.y-SP.q.y,dp=e.x-SP.q.x;dy=Math.atan2(Math.sin(dy),Math.cos(dy));SP.sy+=(Math.max(-1,Math.min(1,dy/Math.max(dt,.016)*.6))-SP.sy)*Math.min(1,dt*4);SP.sp+=(Math.max(-1,Math.min(1,dp/Math.max(dt,.016)*.6))-SP.sp)*Math.min(1,dt*4);}
      SP.q={y:e.y,x:e.x};}
    var sway=REDUCED?0:1;
    document.querySelectorAll(SP_SEL).forEach(function(el){var r=el.getBoundingClientRect();if(!r.width||!r.height)return;
      var nx=((r.left+r.width/2)-W/2)/(W/2),ny=((r.top+r.height/2)-H/2)/(H/2);nx=Math.max(-1,Math.min(1,nx));ny=Math.max(-1,Math.min(1,ny));
      var ry,rx;if(phone){ry=-nx*5+SP.sy*3*sway;rx=4+ny*3-SP.sp*2*sway;}else{ry=-nx*13+SP.sy*5*sway;rx=ny*6-SP.sp*3*sway;}
      el.style.setProperty("--ry",ry.toFixed(2)+"deg");el.style.setProperty("--rx",rx.toFixed(2)+"deg");});}
  (function spLoop(){var last=performance.now();function f(now){requestAnimationFrame(f);var dt=Math.min(.1,(now-last)/1000);last=now;try{spTick(dt);}catch(_){}}requestAnimationFrame(f);
    document.body.classList.add("d3");})();
  try{window.__hamza=window.__hamza||{};window.__hamza.spatial=function(on){SP.on=on!==false;document.body.classList.toggle("d3",SP.on);if(!SP.on)document.querySelectorAll(SP_SEL).forEach(function(el){el.style.removeProperty("--ry");el.style.removeProperty("--rx");});return SP.on;};}catch(_){}

/* 31-journey.js */
  /* ================= JOURNEY (online door) =================
     Loader (The Pause, 59-bn-onboarding.js) -> by scope. There is no code screen (removed 27 Nov 2026):
       owner    straight to the stage, with the morning brief (a signed link with the key in it opens it, see jyKeyLink)
       partner  intro tour (10 s, every visit, Skip always there) -> What do you want to build? -> draft plan -> Try it with UNMADE Examples -> next step
     A partner session never opens the WebSocket and only ever calls /api/public/*. Everything it shows is labelled as example work. */
  var JY={on:false,scope:null,route:null,info:null,roster:[],want:"",plan:null,ex:null,step:null,tab:1,idx:0,timers:[],busy:false,conv:null,vstate:"off"};
  var JY_LABEL="Example work. Not a real client.";
  function jyEl(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
  function jyBtn(text,cls,fn){var b=jyEl("button",cls,text);b.type="button";b.onclick=fn;return b;}
  function jyClear(){JY.timers.forEach(function(t){clearTimeout(t);clearInterval(t);});JY.timers=[];}
  function jyLater(fn,ms){var t=setTimeout(fn,ms);JY.timers.push(t);return t;}
  function jyShow(id){["jyload","jypartner"].forEach(function(k){$(k).classList.toggle("on",k===id);});}
  function jyApi(path,body){return fetch(path,{method:body?"POST":"GET",cache:"no-store",credentials:"include",headers:body?{"Content-Type":"application/json"}:{},body:body?JSON.stringify(body):undefined});}

  function journey(w,keyInLink){
    JY.on=true;document.body.classList.add("jyon");$("jy").classList.add("show");
    // the stage's own shortcuts (V, W, F, H ...) must not fire behind the journey
    if(!JY.keys){JY.keys=true;window.addEventListener("keydown",function(e){if(!JY.on)return;
      if(JYF.on&&document.body.classList.contains("jyfilm")&&!(document.getElementById("wobp")&&document.getElementById("wobp").classList.contains("show"))){   /* Esc closes the tweaks panel first (Wasla) */   // the film has no buttons on screen: Esc skips, Space or P pauses
        if(e.key==="Escape"){e.preventDefault();jySkipFilm();}else if(e.key===" "||e.key==="Spacebar"||e.key==="p"||e.key==="P"){e.preventDefault();if(JYF.pp)JYF.pp.click();}}
      if(!(e.target&&e.target.closest&&e.target.closest("#wobp")))e.stopPropagation();},true);}   // typing in the tweaks panel (Wasla)
    jyShow("jyload");
    jyLoader(function(){
      if(w.scope==="partner"){JY.route=w.route;return jyPartner();}
      if(w.authed)return jyOwner();
      if(keyInLink)return jyKeyLink(keyInLink);
      jyClosed();
    });
  }

  /* ---------- 1. loader: "The Pause" (59-bn-onboarding.js draws it). Its length is real: settings, fonts and the animation library must be ready, and never under the shortest time ---------- */
  function jyLoader(done){
    // 28 Nov 2026 (39): no loader. The stage opens at once; the settings still load in the background.
    try{var pr=bnoPrepare(function(){});if(pr&&pr.then)pr.then(function(){try{bnoApplyFilm();}catch(e){}});}catch(e){}
    document.body.classList.remove("jyloading");done();return;
    var t0=performance.now(),MIN=4000,MAX=12000,frac=0,ready=false,fin=false,gl=null,pc=$("jypc"),bar=$("jybar"),played=false,iv=0,lp=$("jylp"),sk=$("jyskipl"),snd=$("jysnd");
    document.body.classList.add("jyloading");$("jyload").classList.remove("jyfade");
    function sound(){
      if(played||!soundOn||fin)return;try{audioInit();}catch(e){}if(!AC)return;
      if(AC.state==="suspended"){try{AC.resume();}catch(e){}}
      if(AC.state!=="running")return;                     // browsers keep sound off until the first tap or key
      played=true;snd.classList.remove("on");
      var left=Math.max(.6,(MIN-(performance.now()-t0))/1000),t=AC.currentTime,o=AC.createOscillator(),o2=AC.createOscillator(),g=AC.createGain();
      o.type="sine";o2.type="triangle";o.frequency.setValueAtTime(110,t);o.frequency.exponentialRampToValueAtTime(220,t+left);o2.frequency.setValueAtTime(165,t);o2.frequency.exponentialRampToValueAtTime(330,t+left);
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.07,t+Math.min(1.2,left*.4));g.gain.exponentialRampToValueAtTime(.0001,t+left+.5);
      o.connect(g);o2.connect(g);g.connect(master);o.start(t);o2.start(t);o.stop(t+left+.6);o2.stop(t+left+.6);
      for(var i=1;i<left;i++)tone(440*Math.pow(2,[0,3,7,10,12][i%5]/12),t+i-.5,.5,"sine",.045);
      tone(880,t+left-.15,.9,"sine",.09);tone(1320,t+left-.05,1.1,"sine",.06);
    }
    function wake(){sound();}
    var evs=["pointerdown","keydown","touchstart"];evs.forEach(function(ev){window.addEventListener(ev,wake,true);});
    function finish(){
      if(fin)return;fin=true;clearInterval(iv);evs.forEach(function(ev){window.removeEventListener(ev,wake,true);});snd.classList.remove("on");
      pc.textContent="100";bar.style.transform="scaleX(1)";if(gl)gl.setP(1);
      $("jyload").classList.add("jyfade");   // the haze lifts over the stage instead of cutting
      setTimeout(function(){if(gl)gl.stop();gl=null;document.body.classList.remove("jyloading");$("jyload").classList.remove("jyfade");done();},JY_RM?0:520);
    }
    sk.onclick=finish;
    sound();if(!played&&soundOn)snd.classList.add("on");
    bar.style.transition="none";bar.style.transform="scaleX(0)";
    bnoPrepare(function(f){frac=f;}).then(function(){
      ready=true;bnoApplyFilm();
      lp.textContent=String(bnoS("loader.label","Preparing the stage"));snd.textContent=String(bnoS("loader.sound","Tap anywhere for sound"));sk.textContent=String(bnoS("loader.skip","Skip"));
      MIN=Math.max(0,+bnoS("loader.seconds",4))*1000;MAX=Math.max(MIN,+bnoS("loader.maxSeconds",12))*1000;
      if(!fin){gl=bnoLoaderStart($("jygl"));if(gl)$("jyload").classList.add("glon");}
    });
    iv=setInterval(function(){
      var el=performance.now()-t0,p=Math.min(el/MIN,.1+.9*frac,1);if(frac>=1&&ready)p=Math.min(1,el/MIN);
      pc.textContent=String(Math.round(p*100)).padStart(3,"0");bar.style.transform="scaleX("+p+")";if(gl)gl.setP(p);
      if((ready&&p>=1)||el>=MAX)finish();},50);
  }

  /* ---------- 2. no code screen ----------
     27 Nov 2026 (Tarek): the owner-code screen is gone. There is no field, no prompt and no button that asks for a code.
     An owner link that carries the key (#key=...) is exchanged silently, and if the brain refuses it the visitor lands on the closed-door page. */
  function jyKeyLink(k){
    jyApi("/auth?code="+encodeURIComponent(k)).then(function(r){
      if(r.status!==200)return jyClosed();
      return r.json().then(function(j){if(j&&j.token){TOKEN=j.token;try{sessionStorage.setItem("cerebro.t",TOKEN);try{localStorage.setItem("cerebro.t",TOKEN);}catch(_){}}catch(e){}}jyOwner();});
    }).catch(function(){jyClosed();});
  }
  function jyClosed(){
    jyClear();jyFilmStop();document.body.classList.remove("partner");JY.scope=null;jyShow("jypartner");$("jylabel").textContent="";$("jyskip").hidden=true;$("jyvoice").hidden=true;
    [].forEach.call($("jysteps").children,function(li){li.classList.remove("on");});
    var b=$("jybody");b.textContent="";b.classList.remove("film");b.append(jyEl("h2","jyt",String(bnoS("closed.title","This door is closed"))),jyEl("p","jysub",String(bnoS("closed.body","Ask Tarek for a new link to HAMZA."))),
      jyBtn(String(bnoS("closed.button","Try again")),"jyprimary",function(){location.reload();}));
  }

  /* ---------- 3a. owner: straight to the stage, with the briefing ---------- */
  function jyOwner(){
    JY.on=false;JY.scope="owner";jyClear();document.body.classList.remove("jyon","partner");$("jy").classList.remove("show");
    connect();setTimeout(function(){try{hqOpen("brief");}catch(e){}},1400);
  }

  /* ---------- 3b. partner ---------- */
  function jyPartnerDirect(){
    // bypass onboarding: load stage directly for partner users
    JY.on=false;jyClear();jyFilmStop();document.body.classList.remove("jyon","partner");$("jy").classList.remove("show");
    Object.keys(nodes).forEach(function(k){var n=nodes[k];if(!n.group)return;if(!n.jyHome)n.jyHome=n.group.position.clone();n.jyGoal=n.jyHome.clone();if(n.wire)n.wire.visible=true;});
  }

  /* 28 Nov 2026 (39): cerebro-26 is his owner stage (a visitor version comes later). Inside the Wix frame his signed link cannot reach the page,
     so the open door carries a small "Owner sign in": the Hamza key once per device, then the full live stage. */
  function jyOwnerSignIn(){if(document.getElementById("ownsi"))return;
    var b=document.createElement("button");b.id="ownsi";b.type="button";b.textContent=L("Owner sign in","دخول المالك");
    b.style.cssText="position:fixed;z-index:9999;right:max(14px,env(safe-area-inset-right,0px));bottom:max(14px,env(safe-area-inset-bottom,0px));min-height:40px;padding:8px 14px;border-radius:999px;border:1px solid rgba(180,221,255,.22);background:rgba(20,38,50,.88);color:#eef4f7;font:500 13px Inter,Cairo,system-ui,sans-serif;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);cursor:pointer";
    var f=document.createElement("form");f.id="ownsif";f.setAttribute("aria-label","Owner sign in");
    f.style.cssText="position:fixed;z-index:10000;left:50%;top:50%;transform:translate(-50%,-50%);width:min(360px,calc(100vw - 32px));padding:18px;border-radius:18px;border:1px solid rgba(180,221,255,.22);background:rgba(20,38,50,.94);color:#eef4f7;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);display:none;gap:10px;font:14px Inter,Cairo,system-ui,sans-serif";
    f.innerHTML='<b style="font-size:16px">'+L("Owner sign in","دخول المالك")+'</b><span style="color:#9fb3c2;font-size:13px">'+L("Your Hamza key. Asked once on this device.","مفتاح همزة. مرة واحدة على الجهاز ده.")+'</span>'+
      '<input id="ownsik" type="password" autocomplete="current-password" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" style="min-height:44px;padding:8px 12px;border-radius:12px;border:1px solid rgba(180,221,255,.22);background:rgba(255,255,255,.05);color:#eef4f7;font:14px JBM,ui-monospace,monospace">'+
      '<span id="ownsie" style="color:#ff7d86;font-size:13px;min-height:1em"></span><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" id="ownsic" style="min-height:40px;padding:8px 14px;border-radius:999px;border:1px solid rgba(180,221,255,.22);background:transparent;color:#eef4f7;cursor:pointer">'+L("Cancel","إلغاء")+'</button><button type="submit" style="min-height:40px;padding:8px 14px;border-radius:999px;border:0;background:#3a6fb0;color:#fff;cursor:pointer">'+L("Sign in","دخول")+'</button></div>';
    document.body.append(b,f);
    b.onclick=function(){f.style.display="grid";setTimeout(function(){document.getElementById("ownsik").focus();},30);};
    document.getElementById("ownsic").onclick=function(){f.style.display="none";};
    f.addEventListener("keydown",function(e){e.stopPropagation();},true);
    f.onsubmit=function(e){e.preventDefault();var k=document.getElementById("ownsik").value.trim(),er=document.getElementById("ownsie");if(!k)return;er.textContent="";
      fetch("/auth?code="+encodeURIComponent(k),{cache:"no-store",credentials:"include"}).then(function(r){
        if(r.status===200)return r.json().then(function(j){if(j&&j.token){TOKEN=j.token;try{sessionStorage.setItem("cerebro.t",TOKEN);}catch(_){}try{localStorage.setItem("cerebro.t",TOKEN);}catch(_){}}location.reload();});
        return r.text().then(function(t){er.textContent=r.status===429?(t||L("Too many tries. Wait a minute.","محاولات كتير. استنى دقيقة.")):L("That key did not work.","المفتاح ده ما اشتغلش.");});
      }).catch(function(){er.textContent=L("The Mac did not answer.","الماك ما ردّش.");});};
  }
  function jyPartner(){
    try{jyOwnerSignIn();}catch(_){}
    try{if(!(window.__envList&&window.__envList.length))jyApi("/api/public/world").then(function(r){return r.ok?r.json():null;}).then(function(j){if(j&&j.world&&!(window.__envList&&window.__envList.length))try{applyWorld(j.world);}catch(e){console.warn("world",e);}}).catch(function(){});}catch(_){}   // 28 Nov 2026 (39): visitors see every environment
    JY.scope="partner";document.body.classList.add("partner");jyShow("jypartner");$("jylabel").textContent=JY_LABEL;
    $("jyskip").onclick=jySkipFilm;$("jyvoice").onclick=jyVoiceToggle;
    Promise.all([jyApi("/api/public/route").then(function(r){if(!r.ok)throw new Error("closed");return r.json();}),
                 jyApi("/api/public/roster").then(function(r){return r.ok?r.json():{agents:[]};}).catch(function(){return {agents:[]};})])
    .then(function(a){JY.info=a[0];JY.roster=a[1].agents||[];$("jyroute").textContent=JY.info.open?"HAMZA":String(JY.info.name||JY.route||"").toUpperCase();
      // the open door: no code for visitors, and no owner button. The owner comes in through the signed link.
      // voice only when a separate guide agent is set on the Mac. Never the owner's agent: without a guide, text only and no button.
      $("jyvoice").hidden=!(JY.info.voice&&window.ElevenLabsClient);
      // the team on the stage behind the story: names and roles only, drawn from the public roster (a partner never opens the owner's connection)
      try{var team=JY.roster.filter(function(a){return /^[A-Z]{2}$/.test(a.code||"");});if(GL_OK&&team.length&&!Object.keys(nodes).length)build(team.map(function(a){return {code:a.code,name:a.name,role:a.role};}));}catch(e){}
      // 28 Nov 2026 (39): visitors see every media panel, filled from the public portfolio list
      jyApi("/api/public/channels").then(function(r){return r.ok?r.json():null;}).then(function(j){if(j&&j.channels)try{mpOverview(j.channels);}catch(e){}}).catch(function(){});
      jyTour(0);})   // 28 Nov 2026 (39): the story of Hamza plays on the spheres with the auto tour, then lands on the stage
    .catch(function(){jyClosed();});
  }
  function jyExpired(){jyClosed();}
  function jyStage(step,title){JY.step=step;jyClear();if(step!=="tour")jyFilmStop();var b=$("jybody");b.textContent="";b.scrollTop=0;b.classList.remove("film");$("jypartner").setAttribute("data-step",step);$("jyskip").hidden=step!=="tour";
    [].forEach.call($("jysteps").children,function(li){li.classList.toggle("on",li.getAttribute("data-s")===step);});
    if(title){var h=jyEl("h2","jyt",title);b.append(h);}return b;}

  /* ---------- the guided intro (v1.28): HAMZA explains itself in seven chapters over the real stage ----------
     Timings are written for the narrated cut (120 s). Until the narration is recorded it runs captions-only at JY_PACE of that.
     Skippable, pausable, replayable; every chapter can be entered directly, so leaving and coming back resumes at the right place. */
  var JY_PACE=.6;
  var JY_FILM=[
    {id:"origin",name:"The origin",d:12,lines:[[0,"I was born from production."],[3.2,"Where an idea is only the beginning."],[6.4,"Turning it into something real takes people, information, decisions, and a great deal of coordination."]]},
    {id:"problem",name:"The problem",d:16,lines:[[0,"The difficult part isn't always creating something."],[3.5,"It's keeping everything connected."],[6.5,"The brief. The people. The files. The responsibilities."],[11,"And knowing what should happen next."]]},
    {id:"pause",name:"The pause",d:14,lines:[[0,"That's why I begin with a pause."],[3.5,"Before I act, I need to understand."],[7,"What are we building? Why? What do we already know? And who needs to decide?"]]},
    {id:"intent",name:"The intent",d:18,lines:[[0,"It starts with one sentence."],[9,"I read the outcome, and ask only what I still need to know."]]},
    {id:"plan",name:"The plan",d:20,lines:[[0,"Once I understand the goal, I can help shape the work around it."],[4,"What needs researching."],[7,"Who needs to be involved."],[10,"What we can produce."],[13,"What needs approval."],[16,"And how everything connects."]]},
    {id:"outputs",name:"The outputs",d:23,lines:[[0,"For a film, that journey could lead from concepts to a production plan, then approved shots, and finally the edit."],[13,"But different kinds of work need different kinds of systems."]]},
    {id:"invite",name:"The invitation",d:17,lines:[[0,"The important part is that you remain in control."],[4,"You can question the plan, change the direction, review the evidence, and decide what moves forward."],[11,"Now, tell me."],[13.5,"What do you want to build?"]]}];
  // who contributes what, shown when the story reaches their work (names come from the roster; these lines only say what each one adds)
  var JY_WHO={BL:[4,"Research and strategy","Finds the evidence, with sources, before any idea."],KR:[7,"Orchestrator","Reads the brief and brings in only the people it needs."],FK:[10,"Creative direction","Shapes the concepts worth choosing between."],EG:[11.5,"Production","Runs the work from first frame to final cut."],GD:[13,"Quality check","Checks every delivery before it reaches you."]};
  var JYF={on:false,ch:0,t:0,paused:false,raf:0,last:0,line:-1,fired:{},resume:0,pad:null,el:{}};
  var JY_RM=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  function jySnd(){return soundOn&&AC&&AC.state==="running";}
  function jyPad(freqs,vol){   // one slow three-voice pad for the whole film; chapters retune it, the pause silences it
    JYF.padWant=[freqs,vol];if(!jySnd()){return;}var t=AC.currentTime;
    if(!JYF.pad){var g=AC.createGain();g.gain.value=.0001;g.connect(master);JYF.pad={g:g,o:[0,1,2].map(function(i){var o=AC.createOscillator();o.type=i?"sine":"triangle";o.frequency.value=freqs[i]||110;o.connect(g);o.start();return o;})};}
    JYF.pad.o.forEach(function(o,i){if(freqs[i])o.frequency.setTargetAtTime(freqs[i],t,.9);});JYF.pad.g.gain.setTargetAtTime(Math.max(.0001,vol),t,vol>.001?1.1:.35);}
  function jyPadStop(){if(!JYF.pad)return;var p=JYF.pad;JYF.pad=null;try{p.g.gain.setTargetAtTime(.0001,AC.currentTime,.25);setTimeout(function(){p.o.forEach(function(o){try{o.stop();}catch(e){}});try{p.g.disconnect();}catch(e){}},1200);}catch(e){}}
  function jyTick(f,v){if(jySnd())try{tone(f,AC.currentTime,.32,"sine",v||.04);}catch(e){}}
  function jySign(){if(!jySnd())return;var t=AC.currentTime;try{tone(196,t,1.1,"triangle",.05);tone(293.7,t+.28,1.1,"sine",.045);tone(392,t+.6,1.6,"sine",.05);}catch(e){}}
  // the stage behind the story
  function jyHome(){if(!GL_OK)return;Object.keys(nodes).forEach(function(k){var n=nodes[k];if(!n.group)return;if(!n.jyHome)n.jyHome=n.group.position.clone();n.jyGoal=n.jyHome.clone();if(n.wire)n.wire.visible=true;});
    try{Object.keys(nodes).forEach(function(k){setState(k,"idle");});}catch(e){}}
  function jyScatter(){if(!GL_OK||JY_RM)return;Object.keys(nodes).forEach(function(k,i){var n=nodes[k];if(!n.group)return;if(!n.jyHome)n.jyHome=n.group.position.clone();
      var r=function(s){return (Math.sin(i*12.9898+s*78.233)*43758.5453%1+1)%1;};
      n.jyGoal=n.jyHome.clone().multiplyScalar(1.25+r(1)*.75).add(new THREE.Vector3((r(2)-.5)*3.2,(r(3)-.5)*3.2,(r(4)-.5)*3.2));if(n.wire)n.wire.visible=false;});}
  var JYCAMOK=false;   // true while a chapter starts and the GSAP rig (59-bn-onboarding.js) already owns its camera move
  function jyCam(code,dist,lift){if(!GL_OK||JY_RM||(JYCAMOK&&!code))return;bnoRigStop();try{hzCamFrame(code?worldOf(code):new THREE.Vector3(0,0,0),dist,lift);}catch(e){}}
  function jyAux(node){var a=JYF.el.aux;if(!a)return;a.textContent="";if(node)a.append(node);}
  function jyChapter(i){   // every chapter starts from a known stage, so it can be entered from anywhere
    var c=JY_FILM[i];JYF.ch=i;JYF.t=0;JYF.line=-1;JYF.fired={};JYF.resume=i;jyHome();jyAux(null);document.body.classList.toggle("jystill",c.id==="pause");JYCAMOK=bnoRig(c);
    JYF.el.name.textContent=c.name;JYF.el.num.textContent=String(i+1).padStart(2,"0")+" / "+String(JY_FILM.length).padStart(2,"0");
    [].forEach.call(JYF.el.dots.children,function(b,k){b.classList.toggle("on",k===i);b.classList.toggle("was",k<i);b.setAttribute("aria-current",k===i?"step":"false");});
    if(c.id==="origin"){jyCam(null,34,7);jyPad([110,164.8,220],.03);jySign();}
    if(c.id==="problem"){jyCam(null,26,3);jyScatter();jyPad([110,116.5,174.6],.035);}
    if(c.id==="pause"){jyCam(null,21,2);jyPad([110,164.8,220],0);var g=jyEl("div","jyglyph","ء");g.setAttribute("aria-hidden","true");jyAux(g);}
    if(c.id==="intent"){jyCam(null,19,3);jyPad([130.8,196,261.6],.028);
      var w=jyEl("div","jydemo"),s=jyEl("p","jysay"),q=jyEl("div","jyread");w.append(jyEl("small",null,"An example brief"),s,q);jyAux(w);JYF.el.say=s;JYF.el.read=q;}
    if(c.id==="plan"){jyCam(null,18,3);jyPad([130.8,196,246.9],.03);var who=jyEl("div","jywho");jyAux(who);JYF.el.who=who;}
    if(c.id==="outputs"){jyCam(null,22,4);jyPad([146.8,220,293.7],.03);var o=jyEl("div","jyouts");jyAux(o);JYF.el.outs=o;}
    if(c.id==="invite"){jyCam(null,24,5);jyPad([130.8,164.8,196],.035);}
    if(c.id==="hierarchy"){jyCam(null,25,16);jyPad([110,146.8,220],.03);bnoChapterAux(c);}
    if(c.id==="workflow"){jyCam(null,20,4);jyPad([130.8,196,261.6],.03);bnoChapterAux(c);}
    JYCAMOK=false;
  }
  function jyOnce(key,at,fn){if(JYF.t>=at&&!JYF.fired[key]){JYF.fired[key]=1;fn();}}
  function jyBeat(c){   // what happens inside a chapter as its time passes
    bnoBeatCards(c);
    if(c.id==="pause")jyOnce("g",1.2,function(){var g=JYF.el.aux.firstChild;if(g)g.classList.add("in");jyTick(784,.035);});
    if(c.id==="intent"){var txt="I want to produce a launch film.",n=Math.max(0,Math.min(txt.length,Math.floor((JYF.t-1.5)/3.5*txt.length)));if(JYF.el.say&&JYF.el.say.textContent.length!==n)JYF.el.say.textContent=txt.slice(0,n);
      [["o",6,"Outcome","A launch film people remember."],["m",8,"Still missing","The length, and where it will run."],["q",10.5,"HAMZA asks","Where will people see it first?"]].forEach(function(r){jyOnce(r[0],r[1],function(){var d=jyEl("div","jyrd");d.append(jyEl("b",null,r[2]),jyEl("span",null,r[3]));JYF.el.read.append(d);jyTick(r[0]==="q"?660:520);});});}
    if(c.id==="plan"){Object.keys(JY_WHO).forEach(function(code){var w=JY_WHO[code];jyOnce(code,w[0],function(){var n=nodes[code];if(!n)return;try{setState(code,"working");}catch(e){}
        if(n.group)jyCam(code,9,1.4);var d=jyEl("div","jywc");d.append(jyEl("b",null,n.agent.name),jyEl("small",null,w[1]),jyEl("span",null,w[2]));JYF.el.who.append(d);while(JYF.el.who.children.length>(innerWidth<=640?1:3))JYF.el.who.firstChild.remove();jyTick(440+Object.keys(JYF.fired).length*55);});});
      jyOnce("you",14.6,function(){var d=jyEl("div","jywc you");d.append(jyEl("b",null,"You"),jyEl("small",null,"Approval"),jyEl("span",null,"Nothing moves forward until you say yes."));JYF.el.who.append(d);while(JYF.el.who.children.length>(innerWidth<=640?1:3))JYF.el.who.firstChild.remove();jyTick(880,.05);});
      jyOnce("all",16,function(){jyCam(null,18,3);Object.keys(JY_WHO).forEach(function(k){try{setState(k,"done");}catch(e){}});});}
    if(c.id==="outputs"){[["c",1,"Concepts","Three ideas to choose from","frames"],["p",4,"PPM","The pre-production book","doc"],["s",7,"Shots","Every shot, on its own","strip"],["f",10,"Film","The final edit","play"]].forEach(function(r){jyOnce(r[0],r[1],function(){
        var d=jyEl("div","jyout "+r[4]);d.append(jyEl("i"),jyEl("b",null,r[2]),jyEl("span",null,r[3]),jyEl("em",null,"Example"));JYF.el.outs.append(d);jyTick(520+JYF.el.outs.children.length*60);});});
      jyOnce("more",14,function(){var m=jyEl("div","jymore");["An event","A newsroom","A music release"].forEach(function(x){var s=jyEl("span",null,x);s.append(jyEl("em",null,"Proposed"));m.append(s);});JYF.el.outs.after(m);});}
    if(c.id==="invite")jyOnce("s",11,function(){jySign();});
  }
  /* 26 Nov 2026 reading time: the film is written in narrated seconds and runs at JY_PACE of that. With no narration the captions are all there is, so every verse
     must stay up for its reading time (hzReadSecs, 00-core.js) plus 0.6 s for its fade-in before the next verse (or the next chapter's camera move) starts.
     Each verse's own stretch of the film is slowed by just what it needs (1 = no change); the visuals are timed in the same film seconds, so they stay in step with the words. */
  function jyStretch(c){if(c.ks)return c.ks;return c.ks=c.lines.map(function(l,i){var end=i+1<c.lines.length?c.lines[i+1][0]:c.d,real=(end-l[0])*JY_PACE,need=hzReadSecs(l[1])+.6;return need>real?need/real:1;});}
  function jySegK(c,t){var ks=jyStretch(c),i=0;c.lines.forEach(function(l,k){if(t>=l[0])i=k;});return ks[i];}
  function jyRealLength(){var t=0;JY_FILM.forEach(function(c){var ks=jyStretch(c);c.lines.forEach(function(l,i){var end=i+1<c.lines.length?c.lines[i+1][0]:c.d;t+=(end-l[0])*JY_PACE*ks[i];});});return t;}
  function jyFrame(now){
    if(!JYF.on)return;JYF.raf=requestAnimationFrame(jyFrame);var dt=Math.min(.5,(now-JYF.last)/1000);JYF.last=now;
    if(GL_OK&&!JY_RM)Object.keys(nodes).forEach(function(k){var n=nodes[k];if(n.group&&n.jyGoal)n.group.position.lerp(n.jyGoal,Math.min(1,dt*1.6));});
    if(JYF.paused)return;var c=JY_FILM[JYF.ch];JYF.t+=dt/(JY_PACE*jySegK(c,JYF.t));
    var li=-1;c.lines.forEach(function(l,k){if(JYF.t>=l[0])li=k;});
    if(li!==JYF.line){JYF.line=li;var cap=JYF.el.cap;cap.classList.remove("in");void cap.offsetWidth;cap.textContent=li<0?"":c.lines[li][1];cap.classList.add("in");}
    jyBeat(c);JYF.el.fill.style.transform="scaleX("+Math.min(1,JYF.t/c.d)+")";
    if(JYF.t>=c.d){if(JYF.ch<JY_FILM.length-1)jyChapter(JYF.ch+1);else{JYF.resume=0;jyPartnerDirect();}}   // 28 Nov 2026 (39): the story ends on the stage, no "What do you want to build?"
  }
  /* ---------- 26 Nov 2026: the film's own controls (its buttons are hidden, see zz-journey.css) ----------
     Esc = skip, Space or P = pause or play. On a touch screen: a single tap only wakes the sound (as before), hold a finger on the stage to pause
     (let go to play), double-tap to skip. A mouse works the same way. The first tap, press or key also unlocks the sound and starts the music. */
  function jySkipFilm(){jyPartnerDirect();}   // 28 Nov 2026 (39): skip lands on the stage itself, no plan, no draft, no owner button
  function jyPadAgain(){if(JYF.on&&jySnd()&&!JYF.pad&&JYF.padWant&&!JYF.paused)jyPad(JYF.padWant[0],JYF.padWant[1]);}
  function jyWake(){if(!JYF.on)return;try{audioInit();}catch(e){}
    try{if(AC&&AC.state!=="running"){var r=AC.resume();if(r&&r.then)r.then(jyPadAgain,function(){});setTimeout(jyPadAgain,200);}else jyPadAgain();}catch(e){}
    try{if(window.CerebroSpaceAudio)window.CerebroSpaceAudio.unlock();}catch(e){}}
  function jyInputOnce(){if(JY.inp)return;JY.inp=true;
    ["pointerdown","pointerup","touchend","click","keydown"].forEach(function(ev){window.addEventListener(ev,jyWake,true);});   // iOS unlocks audio on touchend, pointerup or click
    var ov=$("jy"),hold=0,held=false,paused=false,sx=0,sy=0,lastT=0,lx=0,ly=0,live=function(){return JYF.on&&document.body.classList.contains("jyfilm");};
    ov.addEventListener("pointerdown",function(e){if(!live())return;held=false;sx=e.clientX;sy=e.clientY;clearTimeout(hold);
      hold=setTimeout(function(){hold=0;if(!live()||JYF.paused)return;held=true;paused=true;if(JYF.pp)JYF.pp.click();},550);});
    ov.addEventListener("pointermove",function(e){if(hold&&Math.hypot(e.clientX-sx,e.clientY-sy)>24){clearTimeout(hold);hold=0;}});
    ov.addEventListener("pointerup",function(e){clearTimeout(hold);hold=0;if(!live())return;
      if(held){held=false;if(paused&&JYF.paused&&JYF.pp)JYF.pp.click();paused=false;return;}
      var now=performance.now();if(now-lastT<380&&Math.hypot(e.clientX-lx,e.clientY-ly)<40){lastT=0;jySkipFilm();}else{lastT=now;lx=e.clientX;ly=e.clientY;}});
    ov.addEventListener("pointercancel",function(){clearTimeout(hold);hold=0;if(held&&paused&&JYF.paused&&JYF.pp)JYF.pp.click();held=false;paused=false;});
    ov.addEventListener("contextmenu",function(e){if(live())e.preventDefault();});}
  function jyFilmStop(){bnoRigStop();if(!JYF.on)return;JYF.on=false;cancelAnimationFrame(JYF.raf);jyPadStop();document.body.classList.remove("jyfilm","jystill");jyHome();
    if(GL_OK){Object.keys(nodes).forEach(function(k){var n=nodes[k];if(n.group&&n.jyHome)n.group.position.copy(n.jyHome);});try{hzRelease();hzCamera("overview");}catch(e){}}}
  function jyTour(from){
    var b=jyStage("tour");document.body.classList.add("jyfilm");b.classList.add("film");
    var aux=jyEl("div","jyaux"),cap=jyEl("p","jycapline"),hud=jyEl("div","jyhud"),name=jyEl("b"),num=jyEl("span"),dots=jyEl("div","jydots"),bar=jyEl("div","jytbar"),fill=jyEl("i"),pp=jyBtn("Pause","jyghost sm",function(){
      JYF.paused=!JYF.paused;pp.textContent=JYF.paused?"Play":"Pause";pp.setAttribute("aria-pressed",JYF.paused?"true":"false");if(JYF.pad)try{JYF.pad.g.gain.setTargetAtTime(JYF.paused?.0001:.03,AC.currentTime,.3);}catch(e){}});
    cap.setAttribute("aria-live","polite");dots.setAttribute("role","group");dots.setAttribute("aria-label","Chapters");
    JY_FILM.forEach(function(c,i){var d=jyBtn("","",function(){jyChapter(i);});d.setAttribute("aria-label",(i+1)+". "+c.name);d.title=c.name;dots.append(d);});
    bar.append(fill);var meta=jyEl("div","jymeta");meta.append(name,num);hud.append(meta,dots,pp,bar);b.append(aux,cap,hud);
    if(!jySnd()&&soundOn)b.append(jyEl("small","jysndnote","Tap anywhere for sound. The narration is not recorded yet, so the story runs as captions."));
    JYF.pp=pp;jyInputOnce();JYF.el={aux:aux,cap:cap,name:name,num:num,dots:dots,fill:fill};JYF.on=true;JYF.paused=false;JYF.last=performance.now();
    jyChapter(Math.max(0,Math.min(JY_FILM.length-1,from||0)));JYF.raf=requestAnimationFrame(jyFrame);
  }

  // "What do you want to build?"
  function jyAsk(){
    var b=jyStage("ask","What do you want to build?");
    b.append(jyEl("p","jysub","Say it in a sentence. HAMZA answers with a draft plan from its project models. Nothing runs and nothing is saved."));
    var f=jyEl("form","jyask"),ta=jyEl("textarea");ta.id="jywant";ta.rows=3;ta.maxLength=600;ta.placeholder="For example: a launch campaign for a new product";ta.value=JY.want||"";ta.setAttribute("aria-label","What do you want to build?");
    var go=jyEl("button","jyprimary","Draft a plan");go.type="submit";var err=jyEl("div","jyerr2");err.setAttribute("role","alert");
    f.append(ta,go,err);b.append(f);var again=jyEl("div","jyacts");again.id="jyagain";b.append(again);jyAskIntro();
    ta.addEventListener("keydown",function(e){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();f.requestSubmit?f.requestSubmit():go.click();}});
    f.onsubmit=function(e){e.preventDefault();var v=ta.value.trim();if(!v){err.textContent="Write a sentence first.";return;}JY.want=v;go.disabled=true;jyPlanFetch({want:v},function(m){go.disabled=false;err.textContent=m;});};
    setTimeout(function(){try{if(innerWidth>640)ta.focus();}catch(e){}},80);
  }
  function jyAskIntro(){var a=$("jyagain");if(!a)return;a.textContent="";var r=JYF.resume||0;
    if(r>0&&r<JY_FILM.length)a.append(jyBtn("Continue the intro: "+JY_FILM[r].name,"jyghost sm",function(){jyTour(r);}));
    a.append(jyBtn(r>0?"Watch it from the start":"Watch the intro again","jyghost sm",function(){jyTour(0);}));}
  function jyPlanFetch(body,onErr){
    jyApi("/api/public/plan",body).then(function(r){if(r.status===401||r.status===403){jyExpired();return null;}return r.json();}).then(function(j){if(!j)return;
      if(j.error){if(onErr)onErr(j.error);return;}JY.plan=j;jyPlan();}).catch(function(){if(onErr)onErr("Cannot reach HAMZA right now. Try again in a moment.");});
  }
  function jyModels(b,list,cur){var d=jyEl("details","jymodels"),s=jyEl("summary",null,"See the other project models");d.append(s);var w=jyEl("div","jychips");
    (list||[]).forEach(function(m){var c=jyBtn(m.name,"jychip"+(cur===m.id?" on":""),function(){jyPlanFetch({model:m.id,want:JY.want});});var n=jyEl("em",null,m.id);c.prepend(n);w.append(c);});d.append(w);b.append(d);return d;}
  function jyRow(b,label,text){if(!text)return;var r=jyEl("div","jyrow");r.append(jyEl("b",null,label),jyEl("p",null,text));b.append(r);}
  function jyPlan(){
    var p=JY.plan,b;
    if(p.status!=="draft"){b=jyStage("plan","No close match yet");b.append(jyEl("p","jysub",p.note||"Pick the nearest model to see how a draft looks."));jyModels(b,p.models).open=true;
      var back0=jyEl("div","jyacts");back0.append(jyBtn("Ask again","jyghost",jyAsk));b.append(back0);return;}
    b=jyStage("plan",p.model.title||p.model.name);
    var tag=jyEl("div","jytags");tag.append(jyEl("span","jydraft",p.label||"Draft plan. Proposed, not built, not tested."));b.append(tag);
    if(JY.want)jyRow(b,"You asked for",JY.want);
    jyRow(b,p.matched?"Closest project model":"Project model",p.model.id+"  "+p.model.name);
    jyRow(b,"How it was matched",p.matched?"By the words in your sentence, against HAMZA's 20 proposed project models. This preview does not use live AI reasoning.":"You picked this model yourself.");
    jyRow(b,"The outcome",p.asks);jyRow(b,"It starts with",p.starts_with);
    var st=jyEl("ol","jystages");(p.stages||[]).forEach(function(s){var li=jyEl("li");li.append(jyEl("em",null,String(s.n).padStart(2,"0")),jyEl("b",null,s.title));if(s.gate)li.append(jyEl("span",null,"Approval: "+s.gate));
      var rm=jyBtn("Remove","jyghost sm jyrm",function(){var off=li.classList.toggle("off");rm.textContent=off?"Put back":"Remove";rm.setAttribute("aria-pressed",off?"true":"false");tag.firstChild.textContent=p.label||"Draft plan. Proposed, not built, not tested.";tag.firstChild.classList.remove("ok");});li.append(rm);st.append(li);});b.append(st);
    b.append(jyEl("p","jynote","Remove a stage to see the plan without it. Your edits stay on this screen."));
    jyRow(b,"Who is responsible",p.people);jyRow(b,"Specialists HAMZA would propose",p.specialists);
    jyRow(b,"What it would produce",p.outputs);jyRow(b,"What stays with people",p.controls);jyRow(b,"A first test",p.first_proof);
    b.append(jyEl("p","jynote",p.note||""));
    jyModels(b,p.models,p.model.id);
    var acts=jyEl("div","jyacts");acts.append(jyBtn("See what you would receive","jyprimary",jyTry),jyBtn("Approve this draft","jyghost",function(){tag.firstChild.textContent="Approved by you, on this screen only. Nothing was saved or sent.";tag.firstChild.classList.add("ok");}),jyBtn("Ask again","jyghost",jyAsk));b.append(acts);
  }

  // Try it: the four UNMADE example deliveries
  function jyTry(){
    var pl=JY.plan&&JY.plan.status==="draft"?JY.plan:null,film=!pl||pl.model.id==="01";
    var b=jyStage("try",film?"Try it with UNMADE Examples":"What you would receive");
    if(!film){b.append(jyEl("p","jysub","For this kind of work ("+pl.model.name+"), HAMZA would propose these outputs. They are proposed, not built."));
      var grid=jyEl("div","jyogrid");String(pl.outputs||"").split(/;\s*/).map(function(x){return x.split(/\.\s/)[0].replace(/\.$/,"").trim();}).filter(Boolean).forEach(function(o){
        var k=/board|map|blueprint|graph|matrix/i.test(o)?"board":/schedule|calendar|run of show|roadmap|plan\b/i.test(o)?"sched":/checklist|register|queue|roster/i.test(o)?"list":/log|ledger|record|receipt|report|index|evidence/i.test(o)?"log":"doc";
        var c=jyEl("div","jyocard "+k);c.append(jyEl("i"),jyEl("b",null,o.charAt(0).toUpperCase()+o.slice(1)),jyEl("em",null,"Proposed"));grid.append(c);});b.append(grid);
      b.append(jyEl("h3","jyh3","A finished example: film production with UNMADE"));}
    b.append(jyEl("p","jysub","How one campaign moves through four deliveries. "+JY_LABEL));
    var tabs=jyEl("div","jytabs");tabs.setAttribute("role","tablist");var view=jyEl("div","jyview");b.append(tabs,view);
    var acts=jyEl("div","jyacts");acts.append(jyBtn("The next step","jyprimary",jyNext),jyBtn("Back to the plan","jyghost",function(){JY.plan?jyPlan():jyAsk();}));b.append(acts);
    var draw=function(){tabs.textContent="";(JY.ex.steps||[]).forEach(function(s){var t=jyBtn("",(JY.tab===s.n?"on":""),function(){JY.tab=s.n;JY.idx=0;draw();});t.setAttribute("role","tab");t.setAttribute("aria-selected",JY.tab===s.n?"true":"false");
        t.append(jyEl("em",null,String(s.n)),jyEl("span",null,s.name));tabs.append(t);});
      var s=(JY.ex.steps||[]).filter(function(x){return x.n===JY.tab;})[0]||{files:[]},files=s.files||[];view.textContent="";
      if(!files.length){var e=jyEl("div","jyempty");e.append(jyEl("b",null,"No example here yet"),jyEl("span",null,"This delivery has no example file to show right now."));view.append(e);return;}
      JY.idx=Math.max(0,Math.min(files.length-1,JY.idx));var f=files[JY.idx],fr=jyEl("div","jyframe"),m;
      if(f.kind==="video"){m=jyEl("video");m.src=f.url;m.muted=true;m.autoplay=true;m.playsInline=true;m.setAttribute("playsinline","");m.setAttribute("muted","");m.controls=true;m.onended=function(){if(JY.idx<files.length-1){JY.idx++;draw();}};}
      else if(f.kind==="image"){m=jyEl("img");m.src=f.url;m.alt=f.name;}
      else{m=jyEl("a","jypdf");m.href=f.url;m.target="_blank";m.rel="noopener";m.append(jyEl("b",null,"PDF"),jyEl("span",null,"Open "+f.name));}
      fr.append(m,jyEl("span","jystamp",JY_LABEL));view.append(fr);
      var cap=jyEl("div","jycap");cap.append(jyEl("b",null,f.name),jyEl("em",null,String(JY.idx+1).padStart(2,"0")+" / "+String(files.length).padStart(2,"0")));
      if(files.length>1){cap.append(jyBtn("Previous","jyghost sm",function(){JY.idx=(JY.idx+files.length-1)%files.length;draw();}),jyBtn("Next","jyghost sm",function(){JY.idx=(JY.idx+1)%files.length;draw();}));}
      view.append(cap);};
    view.append(jyEl("div","jyempty","Loading the examples"));
    jyApi("/api/public/examples").then(function(r){if(r.status===401||r.status===403){jyExpired();return null;}return r.json();}).then(function(j){if(!j||JY.step!=="try")return;JY.ex=j;
      if(!(j.steps||[]).some(function(s){return s.n===JY.tab;}))JY.tab=1;draw();}).catch(function(){view.textContent="";view.append(jyEl("div","jyempty","Cannot reach HAMZA right now. Try again in a moment."));});
  }

  // the next step
  function jyNext(){
    var b=jyStage("next","The next step");
    b.append(jyEl("p","jysub","What you saw was a draft and example work. The next step is a conversation with Tarek about your own project: what you want to build, who approves it, and what the first test would be."));
    jyRow(b,"What was kept","Nothing. Your sentence and the draft plan were not saved or sent to anyone.");
    if(!$("jyvoice").hidden)jyRow(b,"Talk it through","Use Talk to the guide at the top to ask questions by voice.");
    var acts=jyEl("div","jyacts");acts.append(jyBtn("Start again","jyprimary",function(){JY.want="";JY.plan=null;jyAsk();}),jyBtn("See the examples again","jyghost",jyTry),
      jyBtn(String(bnoS("leave.button","Close this session")),"jyghost",function(){jyVoiceStop();jyApi("/api/access/leave",{}).catch(function(){}).then(function(){location.reload();});}));b.append(acts);
  }

  /* ---------- partner voice: the guide agent only ---------- */
  function jyVoiceSet(st){JY.vstate=st;var v=$("jyvoice");v.textContent=st==="off"?"Talk to the guide":st==="connecting"?"Connecting":"End the call";v.classList.toggle("live",st!=="off");v.setAttribute("aria-pressed",st==="off"?"false":"true");}
  function jyVoiceStop(){var c=JY.conv;JY.conv=null;jyVoiceSet("off");if(c)try{c.endSession();}catch(e){}}
  function jyVoiceToggle(){
    if(JY.conv||JY.vstate==="connecting")return jyVoiceStop();
    var id=JY.info&&JY.info.voice;if(!id||!window.ElevenLabsClient)return;    // no guide agent: there is nothing to call. The owner's agent is never used here.
    jyVoiceSet("connecting");
    var mic=navigator.mediaDevices&&navigator.mediaDevices.getUserMedia?navigator.mediaDevices.getUserMedia({audio:true}):Promise.reject(new Error("no microphone"));
    mic.then(function(s){s.getTracks().forEach(function(t){t.stop();});
      return ElevenLabsClient.Conversation.startSession({agentId:id,connectionType:"websocket",onDisconnect:function(){JY.conv=null;jyVoiceSet("off");},onError:function(){jyVoiceStop();}});})
    .then(function(c){JY.conv=c;if(JY.vstate==="connecting")jyVoiceSet("on");}).catch(function(){JY.conv=null;jyVoiceSet("off");$("jyvoice").textContent="Voice is not available";jyLater(function(){jyVoiceSet(JY.vstate);},2500);});
  }
  try{window.__hamza=window.__hamza||window.__cerebro||{};window.__hamza.journey=JY;}catch(e){}

/* 32-ws-hud.js */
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
    if(t==="hello"){wsRenderAll();return;}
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
        wsEl("small",null,(when?when+"  ·  ":"")+(m.how==="answer"?L("Sent to the brain as your answer","اتبعتت للـ brain كإجابة"):m.how==="karsa"?L("Sent to Karsa as a brief","اتبعتت لكارسا كـ brief"):m.how==="chain"?L("Sent to the brain as a chain","اتبعتت للـ brain كسلسلة"):L("Sent to the brain as a new task","اتبعتت للـ brain كمهمة جديدة"))));cb.append(ln);}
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
    else if(code==="KR"){send({type:"brief",task:t}); wsTPush(a,{t:t.length>4000?t.slice(0,4000)+"…":t,how:"karsa"});}
    else if(WSH.route[code]==="karsa"){send({type:"brief",task:"For "+wsName(code)+": "+t}); wsTPush(a,{t:t.length>4000?t.slice(0,4000)+"…":t,how:"karsa"});}
    else{send({agentCode:code,task:t}); wsTPush(a,{t:t.length>4000?t.slice(0,4000)+"…":t,how:"direct"});}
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
    var idl=it?String(it.chainId):"";if(a&&a.receipt)idl=(idl?idl+"  ·  ":"")+L("receipt ","إيصال ")+a.receipt;card.querySelector(".tt small").textContent=idl;
    card.querySelector(".kk").textContent=({approval:L("FOR YOUR APPROVAL","للموافقة"),question:L("NEEDS YOUR ANSWER","محتاج إجابتك"),blocked:L("BLOCKED","واقف"),eyes:L("NEEDS TAREK'S EYES","محتاج عين طارق")})[cur.kind]+
      (it&&it.revision?"  ·  "+L("revision ","تعديل ")+it.revision:"")+(it&&it.project?"  ·  "+it.project:"");
    card.querySelector("h4").textContent=it?wsHead(cur.kind==="question"&&it.q&&it.q.task?it.q.task:it.task,150):wsHead(a?a.task:"",150);
    if(!card.querySelector("h4").textContent)card.querySelector("h4").style.display="none";
    var txt="";if(cur.kind==="question")txt=String((it.q&&(it.q.full||it.q.question))||g.question||"");
    else if(cur.kind==="approval"){var dn=(it.steps||[]).filter(function(s){return s.state==="done";}),ls=dn[dn.length-1];txt=ls&&ls.headline?ls.name+": "+ls.headline:"";
      if(a&&a.out&&wsTrim(a.out)&&txt.indexOf(wsTrim(a.out).slice(0,60))<0)txt=(txt?txt+"\n\n":"")+wsTrim(a.out);}   // v1.51: the agent's full message, not a one-line stub
    else txt=loc.text||"";
    var bd=card.querySelector(".bd");if(txt)bd.innerHTML=hqMd(wsTrim(txt).slice(0,12000));else bd.style.display="none";   // the body scrolls; nothing is cut at 700 characters any more
    // what to look at: the real page, the real file, inside the stage's own viewer frame
    var pv=card.querySelector(".pv");function addPv(label,fn){var x=wsEl("button","wsbtn sm",label);x.type="button";x.onclick=function(ev){ev.stopPropagation();fn();};pv.append(x);}
    if(it){var sp=(it.steps||[]).filter(function(s){return s.pdf;}),lp=sp[sp.length-1];
      if(lp)addPv(L("Open preview","افتح المعاينة"),function(){wsOpenFile({name:String(lp.n).padStart(2,"0")+"-"+lp.name+".pdf",url:lp.pdf});});
      if(it.deck&&it.deck.pdf)addPv(L("Open deck","افتح الديك"),function(){wsOpenFile({name:"deck.pdf",url:it.deck.pdf});});}
    var hf=loc&&loc.file?loc.file:wsHtmlIn(code,txt+"\n"+(a?a.out:"")),openFn=null;
    if(hf)openFn=function(){wsOpenFile(hf);};
    else if(lp)openFn=function(){wsOpenFile({name:String(lp.n).padStart(2,"0")+"-"+lp.name+".pdf",url:lp.pdf});};
    else if(it&&it.deck&&it.deck.pdf)openFn=function(){wsOpenFile({name:"deck.pdf",url:it.deck.pdf});};
    var inp=card.querySelector(".rp input"),rs=card.querySelector(".rp .rs"),ac=card.querySelector(".ac");inp.addEventListener("keydown",function(e){e.stopPropagation();if(e.key==="Escape")inp.blur();if(e.key==="Enter"&&e.isTrusted!==false){e.preventDefault();rs.click();}});
    rs.textContent=L("Send","ابعت");
    function addAc(label,cls,fn){var x=wsEl("button","wsbtn"+(cls?" "+cls:""),label);x.type="button";x.onclick=fn;ac.append(x);}
    function dropLocal(){WSH.local=WSH.local.filter(function(x){return x!==loc;});wsBRender(true);}
    function nextOrMin(){if(WSH.bi<n-1)WSH.bi++;else WSH.bmin=true;wsBRender(true);}
    // v1.51 direct reply: a plain message to the agent (or the answer, when the agent asked a question). It never approves anything.
    rs.onclick=function(ev){if(ev&&ev.isTrusted===false)return;var v=inp.value.trim();if(!v){inp.focus();return;}if(!wsOnline()){wsOff();return;}
      if(cur.kind==="question"&&it&&it.q&&it.q.id!=null){send({type:"answer",id:it.q.id,text:v});var qid=it.chainId;WSH.busy[qid]="answer";setTimeout(function(){if(WSH.busy[qid]==="answer"){delete WSH.busy[qid];wsBRender(true);}},15000);if(code)wsTPush(wsAg(code),{t:v,how:"answer"});}
      else if(code){send({agentCode:code,task:v});wsTPush(wsAg(code),{t:v,how:"direct"});toast(L("Sent to ","اتبعتت لـ ")+who);}
      else{toast(L("No agent to reply to on this card.","مفيش agent يتردّ عليه في الكارت ده."));return;}
      inp.value="";inp.placeholder=L("Sent. Reply again or decide below.","اتبعتت. رد تاني أو قرّر تحت.");wsBRender(true);};
    inp.placeholder=cur.kind==="question"?L("Type your answer to ","اكتب إجابتك لـ ")+who:L("Reply to ","رد على ")+who+(cur.kind==="approval"?L(" (or write the note for Send back)"," (أو اكتب ملاحظة الترجيع)"):"");
    if(openFn)addAc(L("Open file","افتح الملف"),"",openFn);
    if(busy){card.querySelector(".rp").style.display="none";ac.append(wsEl("span","wswait",busy==="approve"?L("Approve sent. Waiting for the brain to confirm.","الموافقة اتبعتت. مستني تأكيد الـ brain."):busy==="answer"?L("Answer sent. Waiting for the brain to confirm.","الإجابة اتبعتت. مستني تأكيد الـ brain."):L("Send back sent. Waiting for the brain to confirm.","الترجيع اتبعت. مستني تأكيد الـ brain.")));}
    else{addAc(L("Mark as seen","شفته"),"",function(){if(loc)dropLocal();else nextOrMin();});   // a server item is only set aside here; it stays waiting until decided
      if(cur.kind==="approval"){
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
      if(c==="KR"){send({type:"brief",task:rest}); wsTPush(a,{t:rest,how:"karsa"});}
      else{send({agentCode:c,task:rest}); wsTPush(a,{t:rest,how:"direct"});}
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

/* 33-media-panels.js */
  /* ================= v1.45 MEDIA PANELS: four separate draggable portfolio channels (Wasla, 19 Nov 2026) =================
     Tarek's order, 19 Nov 2026: four independent panels, each bound to one portfolio/ folder, mounted at the viewport root
     (#hud-root, else document.body), never inside the Workspace. Free drag anywhere (pointer capture, clamped to the live viewport),
     z-index 9200+ with bring-to-front, S / M / L sizes on a locked 16:9 stage, own playlist controls, layout kept in
     localStorage "hamza_media_panels_v1" as { open, x, y, size, index } per panel. A compact launcher "Media Panels" opens, hides
     or raises each one. Hamza reaches them through cerebroWidget(): "channel 2412", "unmade examples", "panel insights", "media panels".
     The two older docked widgets (#mwrail) are untouched. Media is muted on start (browsers require it); Unmute is one tap.
     Nothing here approves, sends or publishes. */
  var MPDEF=[{id:"c2412",ch:"Channel 2412",key:"channel2412",say:"channel 2412"},{id:"ins",ch:"Insights",key:"insights",say:"insights"},
    {id:"noj",ch:"NOJARA",key:"nojara",say:"nojara",corner:"tl"},{id:"trk",ch:"The Founder",dir:"Tarek",key:"tarek",say:"the founder",corner:"br",sound:true},{id:"unm",ch:"UNMADE Examples",key:"unmadeexamples",say:"unmade examples",corner:"bl"}];
  /* v2.1 (Wasla, 23 Nov 2026, Tarek's order): NOJARA, Tarek and UNMADE Examples open by themselves on desktop and tablet-landscape, one per
     screen corner, never on top of each other. Only Tarek starts with sound. Every panel moves freely (mouse, touch, the glove's pinch-drag),
     has three real sizes (S / M / L), and Hamza moves, sizes, mutes and tidies each one by voice or text while his hand does the move.
     Channel 2412 and Insights stay available but closed. Layout key bumped to v2 so the new corners apply once. */
  var MPK="hamza_media_panels_v2",MPSZ={S:220,M:320,L:440},MPM={x:16,top:72,bot:88,gap:12},MP={},MPZ=42,MPREDUCE=false,MPGEST=false,MPDUCK=false;
  try{MPREDUCE=!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches);}catch(e){}
  var MPIC={prev:'<path d="M15 5l-7 7 7 7"/>',next:'<path d="M9 5l7 7-7 7"/>',play:'<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
    pause:'<path d="M8 5v14M16 5v14"/>',snd:'<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
    mute:'<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/><path d="M15 9.5l5 5M20 9.5l-5 5"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',
    grid:'<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 9h16"/>'};
  function mpSvg(p){return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';}
  function mpNorm(s){return String(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");}
  function mpRoot(){return document.getElementById("hud-root")||document.body;}
  function mpBuzz(){try{if(typeof bnHap!=="undefined"&&bnHap)bnHap.tap();else if(window.CerebroHaptic)window.CerebroHaptic.buzz(8);else if(navigator.vibrate)navigator.vibrate(8);}catch(e){}}
  function mpLoad(){var o=null;try{o=JSON.parse(localStorage.getItem(MPK)||"null");}catch(e){}return o&&typeof o==="object"?o:{};}
  function mpSave(){var o={};MPDEF.forEach(function(d){var p=MP[d.id];if(p)o[d.id]={open:!!p.open,x:p.x,y:p.y,size:p.size,index:p.i,corner:p.corner||null,muted:!!p.muted};});try{localStorage.setItem(MPK,JSON.stringify(o));}catch(e){}}
  function mpUrl(u){return u?withT(BASE+u):"";}

  /* ---------- build ---------- */
  function mpBuild(d,k,saved){
    var el=document.createElement("section");el.className="mp";el.id="mp-"+d.id;el.setAttribute("role","dialog");el.setAttribute("aria-label",d.ch+" media panel");el.tabIndex=-1;
    el.innerHTML='<header class="mph"><span class="mpt"></span><span class="mpsz" role="group" aria-label="Size"><button type="button" data-z="S" aria-label="Small size"><i></i></button><button type="button" data-z="M" aria-label="Medium size"><i></i></button><button type="button" data-z="L" aria-label="Expand"><i></i></button></span>'+
      '<button type="button" class="mppin" aria-label="Pin panel" aria-pressed="false">'+mpSvg(MPIC.grid)+'</button>'+
      '<button type="button" class="mpx" aria-label="Close '+d.ch+'">'+mpSvg(MPIC.x)+'</button></header>'+
      '<div class="mps"><div class="mpm"></div></div>'+
      '<footer class="mpc"><button type="button" class="pv" aria-label="Previous">'+mpSvg(MPIC.prev)+'</button><span class="ct" aria-live="polite">0 / 0</span><button type="button" class="nx" aria-label="Next">'+mpSvg(MPIC.next)+'</button>'+
      '<button type="button" class="pp" aria-label="Play" aria-pressed="false">'+mpSvg(MPIC.play)+'</button><button type="button" class="mt" aria-label="Unmute" aria-pressed="true">'+mpSvg(MPIC.mute)+'</button></footer>';
    el.querySelector(".mpt").textContent=d.ch;
    var p=MP[d.id]={id:d.id,def:d,el:el,items:[],sig:"",i:Math.max(0,saved.index|0),open:!!saved.open,x:typeof saved.x==="number"?saved.x:null,y:typeof saved.y==="number"?saved.y:null,
      size:(saved.size==="S"||saved.size==="L")?saved.size:"M",muted:typeof saved.muted==="boolean"?saved.muted:!d.sound,media:null,
      corner:("corner" in saved)?saved.corner:(d.corner||null)};
    mpRoot().append(el);
    // nothing that happens on a panel reaches the 3D canvas behind it
    ["pointerdown","pointermove","pointerup","pointercancel","mousedown","mouseup","click","dblclick","wheel","touchstart","touchmove","touchend","contextmenu"].forEach(function(ev){
      el.addEventListener(ev,function(e){e.stopPropagation();},{passive:true});});
    el.addEventListener("pointerdown",function(){mpFront(p);},true);
    el.querySelector(".mpx").onclick=function(){mpBuzz();mpOpen(d.id,false);};
    el.querySelector(".mppin").onclick=function(){var b=el.querySelector(".mppin"),on=b.getAttribute("aria-pressed")!=="true";b.setAttribute("aria-pressed",on?"true":"false");el.classList.toggle("pinned",on);mpFront(p);mpBuzz();};
    el.querySelectorAll(".mpsz button").forEach(function(b){b.onclick=function(){mpBuzz();mpSize(p,b.getAttribute("data-z"));};});
    el.querySelector(".pv").onclick=function(){mpBuzz();mpGo(p,p.i-1);};el.querySelector(".nx").onclick=function(){mpBuzz();mpGo(p,p.i+1);};
    el.querySelector(".pp").onclick=function(){mpBuzz();mpPlayToggle(p);};el.querySelector(".mt").onclick=function(){mpBuzz();mpMute(p,!p.muted);};
    el.addEventListener("keydown",function(e){if(e.target&&/INPUT|TEXTAREA/.test(e.target.tagName||""))return;
      if(e.key==="ArrowRight"){e.preventDefault();mpGo(p,p.i+1);}else if(e.key==="ArrowLeft"){e.preventDefault();mpGo(p,p.i-1);}else if(e.key==="Escape"){e.stopPropagation();mpOpen(d.id,false);}});
    mpDrag(p);mpApplySize(p);
    el.style.zIndex=String(MPZ+k);
    return p;}

  /* ---------- drag: header handle, pointer capture, clamped to the live viewport ---------- */
  function mpDrag(p){var h=p.el,d=null;   // v1.46: the whole frame is the drag handle (buttons excepted)
    h.addEventListener("pointerdown",function(e){if(e.button!==0||e.target.closest("button"))return;var r=p.el.getBoundingClientRect();
      d={dx:e.clientX-r.left,dy:e.clientY-r.top,id:e.pointerId,sx:e.clientX,sy:e.clientY,mv:false};try{h.setPointerCapture(e.pointerId);}catch(_){}e.preventDefault();});
    h.addEventListener("pointermove",function(e){if(!d||e.pointerId!==d.id)return;if(!d.mv&&Math.abs(e.clientX-d.sx)+Math.abs(e.clientY-d.sy)<4)return;d.mv=true;p.corner=null;p.el.classList.remove("fly");p.el.classList.add("grab");mpPlace(p,e.clientX-d.dx,e.clientY-d.dy);});
    var end=function(e){if(!d)return;var tap=!d.mv;d=null;p.el.classList.remove("grab");try{h.releasePointerCapture(e.pointerId);}catch(_){}
      if(tap){p.el.classList.add("ctl");clearTimeout(p.ct);p.ct=setTimeout(function(){p.el.classList.remove("ctl");},3500);}   // tap/touch reveals the controls
      mpSave();};
    h.addEventListener("pointerup",end);h.addEventListener("pointercancel",end);}
  function mpVW(){return document.documentElement.clientWidth||innerWidth;}
  function mpW(z){var vw=mpVW(),vh=innerHeight,w=MPSZ[z]||MPSZ.M;   // real S / M / L, capped so two panels always fit side by side and one above the other
    var capW=Math.floor((vw-MPM.x*2-MPM.gap)/2),capH=Math.floor(((vh-MPM.top-MPM.bot-MPM.gap)/2-76)*16/9);return Math.max(160,Math.min(w,capW,capH));}
  function mpSet(p,x,y){p.x=Math.round(x);p.y=Math.round(y);p.el.style.setProperty("left",p.x+"px","important");p.el.style.setProperty("top",p.y+"px","important");}
  function mpBox(p){var w=mpW(p.size),st=p.open?p.el.querySelector(".mps"):null;if(st&&st.offsetHeight)p.chrome=Math.max(0,p.el.offsetHeight-st.offsetHeight);return {w:w,h:Math.round(w*9/16)+(p.chrome||0)};}
  function mpTop(x,w){var t=MPM.top;try{var a=document.getElementById("wsA"),r=a&&a.getBoundingClientRect();if(r&&r.width>0&&x<r.right+8&&r.left-8<x+w)t=Math.max(t,Math.round(r.bottom)+10);}catch(_){}return t;}   // a panel wide enough to reach the control strip sits under it
  function mpPlace(p,x,y){var b=mpBox(p),vw=mpVW(),vh=innerHeight;
    x=Math.max(MPM.x/2,Math.min(Math.max(MPM.x/2,vw-b.w-MPM.x/2),x));var T=mpTop(x,b.w);y=Math.max(T,Math.min(Math.max(T,vh-b.h-MPM.bot),y));mpSet(p,x,y);}
  function mpCornerXY(p,c){var b=mpBox(p),vw=mpVW(),vh=innerHeight,L=MPM.x,R=vw-b.w-MPM.x,B=vh-b.h-MPM.bot;
    if(c==="tl")return {x:L,y:mpTop(L,b.w)};if(c==="tr")return {x:R,y:mpTop(R,b.w)};if(c==="bl")return {x:L,y:B};if(c==="br")return {x:R,y:B};
    if(c==="center")return {x:(vw-b.w)/2,y:(vh-b.h)/2};return null;}
  function mpHit(a,b){return a.x<b.x+b.w+MPM.gap&&b.x<a.x+a.w+MPM.gap&&a.y<b.y+b.h+MPM.gap&&b.y<a.y+a.h+MPM.gap;}
  function mpRect(p){var b=mpBox(p);return {x:p.x,y:p.y,w:b.w,h:b.h};}
  function mpOthers(p){return MPDEF.map(function(d){return MP[d.id];}).filter(function(q){return q&&q!==p&&q.open&&q.x!=null;});}
  function mpFreeCorner(p){var used={};mpOthers(p).forEach(function(q){if(q.corner)used[q.corner]=1;});
    var order=[p.def.corner,"tl","br","bl","tr"].filter(Boolean);for(var i=0;i<order.length;i++){var c=order[i];if(used[c])continue;var xy=mpCornerXY(p,c),b=mpBox(p),r={x:xy.x,y:xy.y,w:b.w,h:b.h};
      if(!mpOthers(p).some(function(q){return mpHit(r,mpRect(q));}))return c;}return null;}
  function mpToCorner(p,c,fly){var xy=mpCornerXY(p,c);if(!xy)return false;p.corner=c==="center"?null:c;p.el.classList.toggle("fly",!!fly&&!MPREDUCE);mpPlace(p,xy.x,xy.y);
    if(fly){clearTimeout(p.ft);p.ft=setTimeout(function(){p.el.classList.remove("fly");},700);}return true;}
  function mpDefaultPos(p){var c=mpFreeCorner(p);if(c){p.corner=c;return mpCornerXY(p,c);}return {x:MPM.x+40*mpOthers(p).length,y:MPM.top+40*mpOthers(p).length};}
  function mpFit(p){if(!p.open)return;p.el.style.setProperty("width",mpW(p.size)+"px","important");p.el.style.setProperty("max-width",mpW(p.size)+"px","important");
    if(p.corner){var xy=mpCornerXY(p,p.corner);mpPlace(p,xy.x,xy.y);return;}
    if(p.x==null||p.y==null){var q=mpDefaultPos(p);p.x=q.x;p.y=q.y;}mpPlace(p,p.x,p.y);}
  // a panel that grew into a neighbour (size change, smaller window) takes the nearest free corner instead of covering it
  function mpUnstack(p){if(!p.open)return;if(!mpOthers(p).some(function(q){return mpHit(mpRect(p),mpRect(q));}))return;var c=mpFreeCorner(p);if(c)mpToCorner(p,c,true);}
  function mpFront(p){MPZ+=1;if(MPZ>55)MPZ=42;p.el.style.zIndex=String(MPZ);MP.__top=p.id;
    MPDEF.forEach(function(d){var q=MP[d.id];if(q)q.el.classList.toggle("top",q===p);});mpChips();}

  /* ---------- size ---------- */
  function mpApplySize(p){p.el.style.setProperty("width",mpW(p.size)+"px","important");p.el.style.setProperty("max-width",mpW(p.size)+"px","important");p.el.querySelectorAll(".mpsz button").forEach(function(b){var on=b.getAttribute("data-z")===p.size;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on?"true":"false");});}
  function mpSize(p,z){if(!MPSZ[z])return;p.size=z;mpApplySize(p);mpFit(p);mpUnstack(p);mpSave();}

  /* ---------- open / hide ---------- */
  function mpOpen(id,on){var p=MP[id];if(!p)return false;p.open=!!on;p.el.classList.toggle("on",p.open);
    if(p.open){if(p.corner&&mpOthers(p).some(function(q){return q.corner===p.corner;}))p.corner=null,p.x=p.y=null;mpFit(p);mpUnstack(p);mpFront(p);mpShow(p);}else{mpKill(p);MP[id].el.classList.remove("top");}
    mpChips();mpSave();return true;}
  function mpChips(){var l=document.getElementById("mpl");if(!l)return;MPDEF.forEach(function(d){var b=l.querySelector('[data-p="'+d.id+'"]'),p=MP[d.id];if(!b||!p)return;
    b.classList.toggle("on",p.open);b.classList.toggle("top",p.open&&MP.__top===d.id);b.setAttribute("aria-pressed",p.open?"true":"false");});
  }
  function mpLauncher(){var l=document.createElement("div");l.id="mpl";l.setAttribute("role","group");l.setAttribute("aria-label","Channels");
    l.innerHTML='<div class="mplc" role="group"></div>';
    var c=l.querySelector(".mplc");MPDEF.forEach(function(d){var b=document.createElement("button");b.type="button";b.setAttribute("data-p",d.id);b.textContent=d.ch;
      b.title=L("Open, raise or hide ","افتح أو قدّم أو اخفي ")+d.ch;
      b.onclick=function(){mpBuzz();var p=MP[d.id];if(!p)return;if(!p.open)mpOpen(d.id,true);else if(MP.__top!==d.id)mpFront(p);else mpOpen(d.id,false);};c.append(b);});
    ["pointerdown","pointermove","wheel","touchstart","touchmove","mousedown"].forEach(function(ev){l.addEventListener(ev,function(e){e.stopPropagation();},{passive:true});});
    mpRoot().append(l);return l;}

  /* ---------- content: each panel plays its own folder ---------- */
  function mpOverview(ch){ch=ch||{};var map={};Object.keys(ch).forEach(function(k){map[mpNorm(k)]=ch[k];});
    MPDEF.forEach(function(d){var p=MP[d.id];if(!p)return;var c=map[d.key]||null;if(!c){Object.keys(map).forEach(function(k){if(!c&&d.key==="channel2412"&&k.indexOf("2412")>=0)c=map[k];});}
      var items=((c&&c.items)||[]).slice(0,60),sig=JSON.stringify(items.map(function(x){return [x.url,x.poster,x.web,x.kind];}));p.missing=!c;
      if(sig===p.sig)return;var keep=p.items[p.i]&&p.items[p.i].url;p.sig=sig;p.items=items;
      var f=keep?items.findIndex(function(x){return x.url===keep;}):-1;p.i=f>=0?f:Math.min(Math.max(0,p.i),Math.max(0,items.length-1));if(p.open)mpShow(p);else mpCount(p);});}
  function mpCount(p){var n=p.items.length;p.el.querySelector(".ct").textContent=(n?p.i+1:0)+" / "+n;
    p.el.querySelectorAll(".pv,.nx").forEach(function(b){b.disabled=n<2;});}
  function mpKill(p){var m=p.media;if(m&&m.pause){try{m.pause();m.removeAttribute("src");m.load();}catch(e){}}p.media=null;p.el.querySelector(".mpm").innerHTML="";}
  function mpGo(p,i){var n=p.items.length;if(!n)return;p.i=((i%n)+n)%n;mpShow(p);mpSave();}
  /* 26 Nov 2026: the Tarek panel takes the shape of its media (portrait clips are not cropped to 16:9). Ratio clamped 9:16 to 16:9 so the panel stays on screen. */
  function mpFitAR(p,w,h){if(p.id!=="trk")return;var r=(w&&h)?Math.max(9/16,Math.min(16/9,w/h)):16/9;p.el.style.setProperty("--mp-ar",r.toFixed(4));}
  function mpShow(p){mpKill(p);mpCount(p);var box=p.el.querySelector(".mpm"),n=p.items.length,it=p.items[p.i],pp=p.el.querySelector(".pp"),mt=p.el.querySelector(".mt");
    box.classList.toggle("none",!n);
    if(!n){var em=document.createElement("div");em.className="empty";em.textContent=p.missing?L("The folder portfolio/"+(p.def.dir||p.def.ch)+" is not reported by the brain yet.","الفولدر portfolio/"+(p.def.dir||p.def.ch)+" لسه مش ظاهر من الـ brain."):L("No media yet. Drop files into portfolio/"+(p.def.dir||p.def.ch)+".","مفيش ميديا لسه. حط ملفات في portfolio/"+(p.def.dir||p.def.ch)+".");
      box.append(em);pp.disabled=mt.disabled=true;mpSync(p);return;}
    mpFitAR(p,null);pp.disabled=false;var poster=it.poster?mpUrl(it.poster):(it.kind==="image"?mpUrl(it.url):"");
    if(it.kind==="video"||it.kind==="audio"){var v=document.createElement(it.kind==="audio"?"audio":"video");var quiet=p.muted||MPDUCK||!MPGEST&&!mpCanSound();v.muted=quiet;v.defaultMuted=quiet;v.autoplay=true;v.preload="metadata";   /* 25 Nov 2026: "auto" pulled the whole file (43, 84, 176 MB) for a 320 px panel; the browser now reads the index and streams as it plays */
      
      if(it.kind==="video"){v.playsInline=true;v.setAttribute("playsinline","");v.setAttribute("webkit-playsinline","");if(poster)v.poster=poster;}
      v.loop=n<2;v.src=mpUrl(it.web||it.url)+((it.kind==="video"&&!poster)?"#t=0.1":"");   // no poster: ask for the first frame, so a panel that is not allowed to autoplay shows a picture, not black
      v.onended=function(){if(n>1&&MP[p.id].media===v)mpGo(p,p.i+1);};
      v.onplay=v.onpause=v.onvolumechange=function(){mpSync(p);};v.onerror=function(){mpSync(p);if(n>1)setTimeout(function(){if(MP[p.id]&&MP[p.id].media===v&&v.error)mpGo(p,p.i+1);},1500);};
      if(it.kind==="audio"){var ph=document.createElement("div");ph.className="ph";ph.textContent="AUDIO";box.append(ph);}
      v.addEventListener("loadedmetadata",function(){mpFitAR(p,v.videoWidth,v.videoHeight);});
      box.append(v);p.media=v;mt.disabled=false;var pr=v.play();if(pr&&pr.catch)pr.catch(function(){if(!v.muted){v.muted=true;var p2=v.play();if(p2&&p2.catch)p2.catch(function(){});}mpSync(p);});
      (function(vv,tries){var chk=function(){if(!vv.isConnected||p.media!==vv||!p.open||p.hold||vv.ended)return;if(!vv.paused&&vv.readyState>=2)return;if(tries++>=2)return;   // 26 Nov: not playing after 3 s, reload once and play muted
        try{if(vv.readyState<2){var t=vv.currentTime;vv.load();if(t)vv.currentTime=t;}}catch(_){}vv.muted=true;var r3=vv.play();if(r3&&r3.catch)r3.catch(function(){});mpSync(p);setTimeout(chk,3000);};setTimeout(chk,3000);})(v,0);}
    else{var im=document.createElement("img");im.alt=it.name||"";im.decoding="async";im.onload=function(){mpFitAR(p,im.naturalWidth,im.naturalHeight);};im.src=mpUrl(it.url);box.append(im);mt.disabled=true;pp.disabled=true;}
    mpSync(p);}
  function mpSync(p){var v=p.media,pp=p.el.querySelector(".pp"),mt=p.el.querySelector(".mt"),playing=!!(v&&!v.paused&&!v.ended);
    pp.innerHTML=mpSvg(playing?MPIC.pause:MPIC.play);pp.setAttribute("aria-label",playing?"Pause":"Play");pp.setAttribute("aria-pressed",playing?"true":"false");
    var wait=!p.muted&&v&&v.muted&&!MPDUCK;p.el.classList.toggle("sndwait",!!wait);mt.innerHTML=mpSvg(p.muted?MPIC.mute:MPIC.snd);mt.setAttribute("aria-label",p.muted?"Unmute":"Mute");mt.setAttribute("aria-pressed",p.muted?"true":"false");}
  function mpPlayToggle(p){var v=p.media;if(!v)return;if(v.paused){p.hold=false;var r=v.play();if(r&&r.catch)r.catch(function(){});}else{p.hold=true;v.pause();}mpSync(p);}
  function mpKick(){MPDEF.forEach(function(d){var p=MP[d.id],v=p&&p.open&&p.media;if(!v||!v.paused||p.hold||v.ended)return;var r=v.play();if(r&&r.catch)r.catch(function(){});});}
  function mpCanSound(){try{return !!(navigator.userActivation&&navigator.userActivation.hasBeenActive);}catch(e){return false;}}
  function mpSoundApply(){MPDEF.forEach(function(d){var p=MP[d.id];if(!p||!p.media)return;var want=p.muted||MPDUCK||!(MPGEST||mpCanSound());if(p.media.muted!==want){p.media.muted=want;if(!want&&p.media.paused){var r=p.media.play();if(r&&r.catch)r.catch(function(){});}}mpSync(p);});}
  ["pointerdown","keydown","touchend"].forEach(function(ev){document.addEventListener(ev,function(){mpKick();if(MPGEST)return;MPGEST=true;setTimeout(mpSoundApply,0);},true);});   // browsers allow sound only after the first touch or key
  setInterval(function(){var d=document.body.classList.contains("hzon");if(d!==MPDUCK){MPDUCK=d;mpSoundApply();}},400);                                   // every panel goes quiet while a call with Hamza is on
  function mpMute(p,on){p.muted=!!on;mpSave();if(p.media){p.media.muted=p.muted||MPDUCK;if(!p.muted&&p.media.paused){var r=p.media.play();if(r&&r.catch)r.catch(function(){});}}mpSync(p);}

  /* ---------- one control door for Hamza and tests ---------- */
  var MPAL={noj:["nojara","showreel","reel","نجارة","نوجارا","الشوريل"],trk:["tarek","tarik","39","my media","طارق","المحتوى الشيك","المحتوي الشيك"],unm:["unmade","unmade examples","examples","أنميد","انميد"],c2412:["2412","channel 2412","القناة"],ins:["insights media","insights panel"]};
  function mpFind(s){var raw=String(s||"").toLowerCase().replace(/\b(the|media|panel|panels|widget|screen)\b/g," ").replace(/(لوحة|بانل|شاشة)/g," ").replace(/\s+/g," ").trim(),n=mpNorm(raw);if(!raw)return null;var hit=null;
    MPDEF.forEach(function(d){if(hit)return;if(mpNorm(d.ch)===n||mpNorm(d.say)===n||(MPAL[d.id]||[]).some(function(a){return a===raw||mpNorm(a)===n&&n;}))hit=d;});return hit;}
  function mpCornerOf(t){t=" "+String(t||"").toLowerCase().replace(/[_-]+/g," ")+" ";
    var top=/\b(top|upper|up)\b|فوق/.test(t),bot=/\b(bottom|lower|down)\b|تحت/.test(t),lf=/\b(left)\b|شمال|يسار/.test(t),rt=/\b(right)\b|يمين/.test(t);
    if(/\b(tl)\b/.test(t))return "tl";if(/\b(tr)\b/.test(t))return "tr";if(/\b(bl)\b/.test(t))return "bl";if(/\b(br)\b/.test(t))return "br";
    if(/\b(cent(er|re)|middle)\b|النص|الوسط/.test(t)&&!top&&!bot&&!lf&&!rt)return "center";
    if(top&&lf)return "tl";if(top&&rt)return "tr";if(bot&&lf)return "bl";if(bot&&rt)return "br";return null;}
  var MPCN={tl:"top left",tr:"top right",bl:"bottom left",br:"bottom right",center:"centre"};
  function mpCentre(p){var r=p.el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};}
  // Hamza's hand goes to the panel and stays on it while it moves or changes
  function mpHand(p,label,pose){try{if(!p.open)return;var c=mpCentre(p);hzHandAt(c.x,c.y,label||p.def.ch,pose||"point",function(){return p.open?mpCentre(p):null;});}catch(_){}}
  function mpMove(p,c){if(!p.open)mpOpen(p.id,true);if(c!=="center"){var cur=mpOthers(p).filter(function(q){return q.corner===c;})[0];
      if(cur){var back=p.corner||mpFreeCorner(cur);if(back&&back!==c)mpToCorner(cur,back,true);else{cur.corner=null;}}}   // the panel already in that corner swaps places
    mpHand(p,p.def.ch,"pinch");mpFront(p);mpToCorner(p,c,true);setTimeout(function(){mpUnstack(p);mpSave();mpHand(p,p.def.ch,"point");},720);mpSave();return p.def.ch+" panel is moving to the "+MPCN[c]+".";}
  function mpTidy(){var open=MPDEF.map(function(d){return MP[d.id];}).filter(function(p){return p&&p.open;});open.forEach(function(p){p.corner=null;p.x=p.y=null;});
    open.forEach(function(p){var c=mpFreeCorner(p);if(c)mpToCorner(p,c,true);else mpFit(p);});mpSave();return open.length?"Media panels are back in their corners: "+open.map(function(p){return p.def.ch+" "+(MPCN[p.corner]||"free");}).join(", ")+".":"No media panel is open.";}
  function mpDefaultOpen(){["noj","trk","unm"].forEach(function(id){if(MP[id]&&!MP[id].open)mpOpen(id,true);});return mpTidy();}
  function mpState(){return MPDEF.map(function(d){var p=MP[d.id];return d.ch+": "+(p.open?"open, "+(MPCN[p.corner]||"free position")+", size "+p.size+", sound "+(p.muted?"off":"on"):"closed");}).join("; ")+".";}
  function mpVoice(name,op,item){var n=String(name||"").toLowerCase().trim(),m=n.match(/^(?:media\s+)?panels?[\s:]+(.+)$/),d=null;op=String(op||"show").toLowerCase().trim().replace(/[\s-]+/g,"_");
    if(/^(media\s+panels|panels\s+media|media_panels|all\s+media)$/.test(n)){
      if(/^(tidy|arrange|corners|reset|organi[sz]e)$/.test(op))return mpTidy();if(op==="list"||op==="state")return mpState();
      if(op==="show"||op==="open")return mpDefaultOpen();
      if(op==="mute"||op==="unmute"||op==="sound_off"||op==="sound_on"){MPDEF.forEach(function(x){mpMute(MP[x.id],op==="mute"||op==="sound_off");});return "Media panels: sound "+(op==="mute"||op==="sound_off"?"off":"on")+".";}
      MPDEF.forEach(function(x){if(op==="hide"||op==="close")mpOpen(x.id,false);});return "Media panels: "+op+".";}
    d=m?mpFind(m[1]):mpFind(n);if(!d)return "";var p=MP[d.id];if(!p)return "";
    var corner=mpCornerOf(op)||((op==="move"||op==="move_to"||op==="put"||op==="place"||op==="corner"||op==="dock")?mpCornerOf(item):null);
    if(corner)return mpMove(p,corner);
    if(op==="move"||op==="move_to"||op==="put"||op==="place"||op==="corner"||op==="dock")return "Say where: top left, top right, bottom left, bottom right or centre.";
    if(op==="show"||op==="open"){mpOpen(d.id,true);mpHand(p);return d.ch+" panel is open"+(p.corner?" in the "+MPCN[p.corner]:"")+".";}
    if(op==="hide"||op==="close"){mpHand(p);mpOpen(d.id,false);return d.ch+" panel is hidden.";}
    if(op==="toggle"){mpOpen(d.id,!p.open);return d.ch+" panel is "+(p.open?"open":"hidden")+".";}
    if(op==="front"||op==="raise"){if(!p.open)mpOpen(d.id,true);mpFront(p);mpHand(p);return d.ch+" panel is in front.";}
    if(op==="size"||op==="resize"){var z=String(item||"").toLowerCase().trim();op=/^(s|small|صغير)/.test(z)?"small":/^(l|large|big|كبير)/.test(z)?"large":/^(m|medium|normal|وسط)/.test(z)?"medium":/bigger|larger|أكبر|اكبر/.test(z)?"bigger":/smaller|أصغر|اصغر/.test(z)?"smaller":"";if(!op)return "Say the size: small, medium or large.";}
    if(op==="bigger"||op==="grow"||op==="larger"){op=p.size==="S"?"medium":"large";}else if(op==="smaller"||op==="reduce"){op=p.size==="L"?"medium":"small";}
    if(op==="small"||op==="shrink"||op==="medium"||op==="normal"||op==="large"||op==="expand"||op==="big"||op==="enlarge"){if(!p.open)mpOpen(d.id,true);var zz=(op==="small"||op==="shrink")?"S":(op==="medium"||op==="normal")?"M":"L";
      mpHand(p,d.ch,"pinch");mpSize(p,zz);setTimeout(function(){mpHand(p,d.ch,"point");},500);return d.ch+" is "+(zz==="S"?"small":zz==="M"?"medium":"large")+".";}
    if(op==="next"||op==="prev"||op==="previous"){mpHand(p);mpGo(p,p.i+(op==="next"?1:-1));return d.ch+": "+(p.i+1)+" / "+p.items.length;}
    if(op==="play"||op==="pause"){mpHand(p);if(p.media&&(op==="play")===p.media.paused)mpPlayToggle(p);return d.ch+": "+op+".";}
    if(op==="mute"||op==="unmute"||op==="sound_off"||op==="sound_on"){var off=op==="mute"||op==="sound_off";mpHand(p);mpMute(p,off);return d.ch+": sound "+(off?"off":"on")+(!off&&MPDUCK?" (it plays again when the call ends)":"")+".";}
    if(op==="list")return d.ch+": "+(p.items.length?p.items.map(function(x,k){return (k+1)+". "+x.name;}).join(", "):"no media yet");
    if(op==="state")return mpState();
    return "Unknown op "+op+" for "+d.ch+".";}
  /* typed commands, English and Masri: "move tarek top left", "nojara bottom right", "make unmade large", "tarek smaller", "mute tarek", "tidy panels" */
  function mpText(t){var s=String(t||"").toLowerCase().replace(/[.!؟?]+$/,"").replace(/\s+/g," ").trim(),m,d,c;if(!s||s.length>80)return null;
    if(/^(tidy|arrange|reset|organi[sz]e)( up)?( the)?( media)? panels$|^panels (to|in)( their)? corners$|^(رتّب|رتب|ظبّط|ظبط)\s+(اللوحات|البانلز|الميديا)$/.test(s))return mpTidy();
    if(/^(open|show)( the)?( three| 3| all)? media panels$|^(افتح|وريني)\s+(لوحات الميديا|الميديا كلها)$/.test(s))return mpDefaultOpen();
    if((m=s.match(/^(?:move|put|send|place|dock|حط|حرّك|حرك|انقل|ودّي|ودي)\s+(.+?)\s+(?:to\s+|in\s+|at\s+)?(?:the\s+)?((?:top|bottom|upper|lower|up|down|cent(?:er|re)|middle|فوق|تحت|النص|الوسط).*)$/))||(m=s.match(/^(.+?)\s+(?:to\s+|in\s+|at\s+)?(?:the\s+)?((?:top|bottom|upper|lower)\s+(?:left|right)|cent(?:er|re)|فوق\s+(?:شمال|يمين)|تحت\s+(?:شمال|يمين))$/))){
      d=mpFind(m[1]);c=mpCornerOf(m[2]);if(d&&c)return mpMove(MP[d.id],c);}
    if((m=s.match(/^(?:make\s+)?(.+?)\s+(small|medium|large|big|bigger|smaller|larger|صغير|وسط|كبير|أكبر|اكبر|أصغر|اصغر)$/))){d=mpFind(m[1]);if(d)return mpVoice(d.say,"size",m[2]);}
    if((m=s.match(/^(كبّر|كبر|صغّر|صغر|enlarge|shrink)\s+(.+)$/))){d=mpFind(m[2]);if(d)return mpVoice(d.say,/كب|enlarge/.test(m[1])?"bigger":"smaller");}
    if((m=s.match(/^(mute|unmute|اكتم|سكّت|سكت)\s+(.+)$/))){d=mpFind(m[2]);if(d)return mpVoice(d.say,m[1]==="unmute"?"unmute":"mute");}
    if((m=s.match(/^(?:sound on|turn on sound|unmute|شغّل صوت|شغل صوت)\s+(?:for\s+|on\s+)?(.+)$/))){d=mpFind(m[1]);if(d)return mpVoice(d.say,"unmute");}
    if((m=s.match(/^(open|show|close|hide|افتح|وريني|اقفل|اخفي)\s+(.+)$/))&&/panel|لوحة|بانل|unmade|nojara|2412|نجارة|انميد|أنميد/.test(m[2])){d=mpFind(m[2]);if(d&&d.id!=="ins")return mpVoice(d.say,/open|show|افتح|وريني/.test(m[1])?"show":"hide");}
    return null;}
  addEventListener("resize",function(){MPDEF.forEach(function(d){var p=MP[d.id];if(p&&p.open)mpFit(p);});MPDEF.forEach(function(d){var p=MP[d.id];if(p&&p.open)mpUnstack(p);});});
  document.addEventListener("visibilitychange",function(){if(!document.hidden)return;MPDEF.forEach(function(d){var p=MP[d.id];if(p&&p.media&&p.media.pause)p.media.pause();});});
  try{window.__cerebro=window.__cerebro||{};window.__cerebro.mpanel=mpVoice;window.__cerebro.mp=MP;window.__cerebro.mpText=mpText;window.__cerebro.mpFeed=mpOverview;window.__cerebro.mpState=mpState;}catch(e){}

  /* v2.1 a media panel never covers a work panel: while an agent card, an HQ panel, the agent chat, the references, a world station, the Hamza chat
     or the Workspace needs the same patch of screen, the media panel there steps aside (hidden and paused) and comes back when that panel closes. */
  var MPYSEL="#acard.show,.mw.hq:not(.off),#wsChat.show,#envph.show,#hzw.show,#wsKs,#wsKt,#wsB.has .wsbc,#wsmSheet.on,#lightbox.show,#mwfs,#rvq.show";
  function mpYield(){var blocks=[];try{[].forEach.call(document.querySelectorAll(MPYSEL),function(el){if(el.closest(".mp"))return;var cs=getComputedStyle(el);if(cs.display==="none"||cs.visibility==="hidden"||parseFloat(cs.opacity||"1")<.2)return;
        var r=el.getBoundingClientRect();if(r.width>40&&r.height>40)blocks.push({x:r.left,y:r.top,w:r.width,h:r.height});});
      if(document.body.classList.contains("refson")){var rf=document.getElementById("refs"),rr=rf&&rf.getBoundingClientRect();if(rr&&rr.width>40)blocks.push({x:rr.left,y:rr.top,w:rr.width,h:rr.height});}}catch(_){}
    var intro=document.body.classList.contains("jyfilm");   // the introduction film hides every media panel (and pauses its video)
    MPDEF.forEach(function(d){var p=MP[d.id];if(!p||!p.open||p.x==null)return;var me=mpRect(p),hit=intro||blocks.some(function(b){return me.x<b.x+b.w&&b.x<me.x+me.w&&me.y<b.y+b.h&&b.y<me.y+me.h;});
      if(hit===!!p.away)return;p.away=hit;p.el.classList.toggle("away",hit);var v=p.media;
      if(v&&v.pause){if(hit){p.wasPlaying=!v.paused;try{v.pause();}catch(_){}}else if(p.wasPlaying){var r=v.play();if(r&&r.catch)r.catch(function(){});}}});}
  setInterval(function(){try{mpYield();}catch(_){}},350);
  // build every panel, restore the layout (first run: NOJARA, Tarek and UNMADE Examples open in their corners), then the launcher
  (function(){var saved=mpLoad(),first=!Object.keys(saved).length,small=innerWidth<=768;
    if(first)MPDEF.forEach(function(d){saved[d.id]={open:!!d.corner&&!small};});
    if(small)MPDEF.forEach(function(d){saved[d.id]=Object.assign({},saved[d.id]||{},{open:false});});
    MPDEF.forEach(function(d,k){mpBuild(d,k,saved[d.id]||{});});mpLauncher();
    MPDEF.forEach(function(d){var p=MP[d.id];p.el.classList.toggle("on",p.open);mpCount(p);if(p.open){mpFit(p);mpShow(p);}});
    MPDEF.forEach(function(d){var p=MP[d.id];if(p.open)mpUnstack(p);});mpChips();
    try{var l0=hzLocal;hzLocal=function(t){var r=null;try{r=mpText(t);}catch(_){}return r||l0(t);};window.__hamza=window.__hamza||{};window.__hamza.local=hzLocal;}catch(_){}
    try{var s0=srPanelEl;srPanelEl=function(id){var d=null;try{d=mpFind(String(id||"").replace(/^(media\s+)?panels?[\s:]+/i,""));}catch(_){}if(d&&MP[d.id]&&MP[d.id].open)return MP[d.id].el;if(/^(media[\s_]+panels|panels[\s_]+media|all[\s_]+media)$/i.test(String(id||"").trim())){var o=MPDEF.map(function(x){return MP[x.id];}).filter(function(q){return q&&q.open;})[0];if(o)return o.el;}return s0(id);};}catch(_){}
  })();

/* 34-spatial-glove.js */
  /* v1.47 (Wasla, 19 Nov 2026): intentionally empty. The glove overhaul (One Euro filter, rigid bones, tapered phalanges, obsidian Fresnel rim, pinch ring, 200 ms fade)
     was built at the same time by Banna in 12b-bn-glove.js (window.BNGloves) and is wired in by 12-gloves.js. A second rig here would have been a duplicate, so this file keeps no code. */

/* 35-scene-controller.js */
  /* ================= v1.47 SCENE CONTROLLER + VOID LOCK (Banna, 19 Nov 2026, Tarek's live prompt) ================= */
  // window.HamzaScene.set("orbital" | "grid" | "constellation" | "studio") re-lays the 19 agent nodes live, no reload.
  // The node position is n.dir * n.rad (18-render-loop.js); this file eases n.dir / n.rad toward the layout target each frame.
  // n.sc.rest stays the node's original spot, so the tether tip (uEndOffset * pow(uv.x,1.35) in 03-shaders.js) follows the node wherever it goes.
  // wsScTick and wsVoidLock are the two hooks the render loop already calls (18-render-loop.js, v1.47); the ws names are kept so that call site did not change.
  // v1.50 PER-ENVIRONMENT MODES (Banna, 19 Nov 2026, Tarek's zero-stop order): the mode is no longer one global. BNSC.by maps world id -> mode ("sphere" is the main Karsa core and its 19 nodes).
  // BNSC.id is the SPHERE's own mode: it alone drives the 19-node layout, so a button pressed inside UNMADE never moves the sphere (BNSC.gen only changes when the sphere's mode changes).
  // The active world is the one the camera is inside (HZORB, 26-hamza-control.js); outside every world it is "sphere". Each world file reads only its own mode through HamzaScene.getFor(id).
  var BNSC={id:"studio",list:["orbital","grid","constellation","studio"],gen:1,tgGen:0,tg:null,shell:1,key:"hamza.scene",keyMap:"hamza.scene.byenv",by:{sphere:"orbital",unmade:"studio",elbatron:"orbital"},envSeen:null};
  try{var bnScSaved=localStorage.getItem(BNSC.key);/* sphere-only (21 Nov): saved scene ignored */}catch(_){}   // the old global value becomes the sphere's own
  try{var bnScMap=JSON.parse(localStorage.getItem(BNSC.keyMap)||"null");if(false&&bnScMap)Object.keys(bnScMap).forEach(function(k){if(BNSC.list.indexOf(bnScMap[k])>=0)BNSC.by[k]=bnScMap[k];});}catch(_){}
  BNSC.id=BNSC.by.sphere;
  function bnScEnv(){var h=null;try{h=(typeof HZORB!=="undefined"&&HZORB)?HZORB.id:null;}catch(_){}return h?String(h).toLowerCase():"sphere";}
  function bnScKey(e){e=String(e||"sphere").toLowerCase();if(e in BNSC.by)return e;var ks=Object.keys(BNSC.by);for(var i=0;i<ks.length;i++)if(ks[i]!=="sphere"&&e.indexOf(ks[i])>=0)return ks[i];return e;}   // "elbatron-talent" resolves to the "elbatron" slot
  function bnScGet(e){var k=bnScKey(e);return BNSC.by[k]||"orbital";}
  function bnScTargets(id,keys){
    var out={},N=keys.length;
    keys.forEach(function(k,i){var n=nodes[k],v=new THREE.Vector3();
      if(id==="grid"){var cols=Math.max(1,Math.ceil(Math.sqrt(N*1.5))),rows=Math.max(1,Math.ceil(N/cols)),c=i%cols,r=Math.floor(i/cols);
        v.set((c-(cols-1)/2)*3.6,-5.2,(r-(rows-1)/2)*3.6);}                                   // a flat floor grid under the core
      else if(id==="constellation"){var ga=i*2.399963,rr=R*(.55+.55*((i*.7548776)%1)),yy=(((i*.6180339)%1)-.5)*R*1.1;
        v.set(Math.cos(ga)*rr,yy,Math.sin(ga)*rr);}                                            // an irregular, graph-like cloud, deterministic per index
      else if(id==="studio"){var tier=i%2,cnt=Math.max(1,tier?Math.floor(N/2):Math.ceil(N/2)),j=Math.floor(i/2),a=(j/cnt)*Math.PI*2+tier*Math.PI/cnt,rad=tier?R*1.28:R*.86;
        v.set(Math.cos(a)*rad,tier?2.4:-.6,Math.sin(a)*rad);}                                  // two tiers round the core, like a stage with a gallery
      else v.copy(n.sc.rest);                                                                   // orbital: the Fibonacci sphere it was built on
      out[k]=v;});
    return out;}
  // v1.50 WORLD STYLER (Banna, 19 Nov 2026): every built world that does not read its own mode (unmade.js does, through getFor) is styled here from ITS OWN entry in BNSC.by only.
  // It touches only objects inside that world's group (env.g): stations (objects tagged hzPhase, or glass cards with userData.repaint) move by an eased offset from their own base spot,
  // lights scale their intensity, flat floor meshes / grid helpers scale their opacity. A world in orbital has offset 0 and factor 1, so it is exactly as its scene file built it.
  // Offsets are applied as deltas, so a scene file that nudges a station's y each frame still works. Nothing is shared between worlds; the sphere's nodes are not touched here.
  var BNENV={cache:{},LF:{orbital:1,grid:1.12,constellation:.65,studio:1.35},FF:{orbital:1,grid:1.6,constellation:.3,studio:1.5}};
  function bnEnvScan(en){var c=BNENV.cache[en.id];if(c&&c.g===en.g&&Date.now()-c.at<1500)return c;
    var st=[],li=[],fl=[];en.g.traverse(function(o){var u=o.userData||{};
      if(u.hzPhase||u.repaint)st.push(o);
      else if(o.isLight)li.push(o);
      else if(o.type==="GridHelper"||((o.isMesh||o.isLine)&&o.material&&!Array.isArray(o.material)&&o.material.transparent&&o.geometry&&/^(Ring|Circle|Plane)Geometry$/.test(o.geometry.type)&&Math.abs(Math.abs(o.rotation.x)-Math.PI/2)<.05))fl.push(o);});
    st.forEach(function(o){if(!o.userData.bnB){o.userData.bnB={x:o.position.x,y:o.position.y,z:o.position.z,o:new THREE.Vector3(),fresh:true};}});
    li.forEach(function(o){if(o.userData.bnL==null)o.userData.bnL=o.intensity;});
    fl.forEach(function(o){if(o.userData.bnF==null)o.userData.bnF=o.material.opacity;});
    c=BNENV.cache[en.id]={g:en.g,at:Date.now(),st:st,li:li,fl:fl,mode:null};return c;}
  function bnEnvTick(dt){var list=window.__envList||[],e=REDUCED?1:1-Math.exp(-dt*3.2);
    list.forEach(function(en){if(!en||!en.g||!en.scene)return;var id=String(en.id||en.name).toLowerCase();if(id.indexOf("unmade")>=0)return;   // unmade.js styles itself
      var md=bnScGet(id),c=bnEnvScan(en),N=c.st.length;
      if(c.mode!==md){
        c.mode=md;c.st.forEach(function(o){var b=o.userData.bnB;if(!b)return;o.position.set(b.x,b.y,b.z);b.o.set(0,0,0);b.fresh=true;});
        c.li.forEach(function(o){o.intensity=o.userData.bnL||0;});
        c.fl.forEach(function(o){o.material.opacity=o.userData.bnF==null?o.material.opacity:o.userData.bnF;});
      }
      if(N){var cx=0,cz=0;c.st.forEach(function(o){cx+=o.userData.bnB.x;cz+=o.userData.bnB.z;});cx/=N;cz/=N;
        var r0=0;c.st.forEach(function(o){r0+=Math.hypot(o.userData.bnB.x-cx,o.userData.bnB.z-cz);});r0=Math.max(2,r0/N);
        var cols=Math.max(1,Math.ceil(Math.sqrt(N*1.5))),rows=Math.max(1,Math.ceil(N/cols));
        c.st.forEach(function(o,i){var b=o.userData.bnB,tx=0,tz=0,ty=0,bx=b.x-cx,bz=b.z-cz;
          if(md==="grid"){tx=(i%cols-(cols-1)/2)*2.4-bx;tz=(Math.floor(i/cols)-(rows-1)/2)*2.4-bz;}
          else if(md==="constellation"){var ga=i*2.399963,rr=r0*(.55+.6*((i*.7548776)%1));tx=Math.cos(ga)*rr-bx;tz=Math.sin(ga)*rr-bz;ty=(((i*.6180339)%1)-.5)*1.8;}
          else if(md==="studio"){var tier=i%2,a=Math.atan2(bz,bx),rd=r0*(tier?1.22:.86);tx=Math.cos(a)*rd-bx;tz=Math.sin(a)*rd-bz;ty=tier?.9:-.15;}
          var o2=b.o,k=b.fresh||REDUCED?1:e,nx=o2.x+(tx-o2.x)*k,ny=o2.y+(ty-o2.y)*k,nz=o2.z+(tz-o2.z)*k;b.fresh=false;
          o.position.x+=nx-o2.x;o.position.y+=ny-o2.y;o.position.z+=nz-o2.z;o2.set(nx,ny,nz);});}
      var lf=BNENV.LF[md]||1,ff=BNENV.FF[md]||1;
      c.li.forEach(function(o){var t=o.userData.bnL*lf;if(Math.abs(o.intensity-t)>.002)o.intensity+=(t-o.intensity)*(REDUCED?1:e);});
      c.fl.forEach(function(o){var t=Math.min(1,o.userData.bnF*ff);if(Math.abs(o.material.opacity-t)>.002)o.material.opacity+=(t-o.material.opacity)*(REDUCED?1:e);});});}
  function wsScTick(dt){
    if(GL_OK)try{bnEnvTick(dt);}catch(_){}
    if(!GL_OK||!orbit||!nodes)return;
    var keys=Object.keys(nodes).filter(function(k){return nodes[k].group&&nodes[k].dir;}),fresh=false;
    keys.forEach(function(k){var n=nodes[k];if(!n.sc){var rest=n.dir.clone().multiplyScalar(R*WS_TK);n.sc={rest:rest,cur:rest.clone(),wait:0,fresh:true};}if(n.sc.fresh)fresh=true;});
    if(BNSC.tgGen!==BNSC.gen||fresh){
      BNSC.tg=bnScTargets(BNSC.id,keys);BNSC.tgGen=BNSC.gen;
      keys.forEach(function(k,i){var s=nodes[k].sc;if(s.fresh||REDUCED){s.cur.copy(BNSC.tg[k]);s.wait=0;}else s.wait=i*.03;s.fresh=false;});}
    var e=REDUCED?1:1-Math.exp(-dt*3.2);
    keys.forEach(function(k){var n=nodes[k],s=n.sc,t=BNSC.tg&&BNSC.tg[k];if(!t)return;
      if(s.wait>0)s.wait-=dt;else s.cur.lerp(t,e);
      var len=s.cur.length();if(len>.001){n.dir.copy(s.cur).multiplyScalar(1/len);n.rad=len;}});
    if(BNSC.id!=="orbital"&&!REDUCED){var r=orbit.rotation.y;r-=Math.PI*2*Math.round(r/(Math.PI*2));orbit.rotation.y=r*(1-Math.min(1,dt*2.5));}   // grid / studio hold still, facing the viewer
    if(shell){var ts=BNSC.id==="orbital"?1:.001;BNSC.shell+=(ts-BNSC.shell)*Math.min(1,REDUCED?1:dt*3);shell.scale.setScalar(Math.max(.001,BNSC.shell));shell.visible=BNSC.shell>.02;}
    try{bnScCinema();}catch(_){}
    try{var ce=bnScEnv();if(ce!==BNSC.envSeen){BNSC.envSeen=ce;window.dispatchEvent(new CustomEvent("hamza-scene-env",{detail:{env:ce,id:bnScGet(ce)}}));}}catch(_){}   // a world switch: the rail re-reads that world's own mode, nothing is re-laid
  }
  // v1.49 (Banna, 19 Nov 2026, Tarek's live prompt): the camera and the renderer follow the scene. Each scene has its own lens; Studio (the photoreal showcase) turns on the
  // ACES tone map and PCFSoft shadows (a built-in tone map reaches only the built-in materials in r128, which is why it stays off in the other scenes: v1.37 SR-03 palette note).
  // A lens Hamza chose (HZLENS from 26-hamza-control.js) and the focus / tour lenses are never overridden: the scene lens applies only in the free view and only while the lens is free or ours.
  // Orthographic is NOT used: the stage camera is one shared PerspectiveCamera (08-camera.js), so Grid takes the telephoto perspective the brief allows.
  var BNSC_FOV={orbital:50,grid:34,constellation:50,studio:42};
  function bnScCinema(){
    if(!renderer)return;
    if(!BNSC.cin){BNSC.cin=1;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;}
    var env=bnScEnv(),am=bnScGet(env);   // the lens and tone map follow the world the camera is in, and only that world's own mode
    if(BNSC.cinEnv!==env){BNSC.cinEnv=env;if(BNSC.lensSet!=null){if(typeof HZLENS!=="undefined")HZLENS=null;BNSC.lensSet=null;}}
    var want=THREE.AgXToneMapping||THREE.ACESFilmicToneMapping;
    if(renderer.toneMapping!==want){renderer.toneMapping=want;renderer.toneMappingExposure=1.05;}
    if(typeof HZLENS==="undefined"||typeof mode==="undefined")return;
    var f=BNSC_FOV[am]||50,ours=BNSC.lensSet!=null&&HZLENS===BNSC.lensSet;
    if(mode==="free"&&(HZLENS==null||ours)){HZLENS=f;BNSC.lensSet=f;}
    else if(ours){HZLENS=null;BNSC.lensSet=null;}
  }
  // One void in every view, in every scene and world (HAMZA_SPATIAL v2.0: no per-view backdrop). Runs every frame, so a world, a scene file or a grade can never leave a different backdrop behind.
  // ?sky=sunset (02-scene.js) turns the lock off so the v1.41 dome can still be shown on purpose.
  function wsVoidLock(){
    if(!GL_OK||!BN_SKY_VOID)return;
    renderer.setClearColor(BN_VOID,1);
    if(scene.fog&&scene.fog.color.getHex()!==BN_VOID)scene.fog.color.setHex(BN_VOID);
    if(sky&&sky.material&&sky.material.uniforms.uSun.value!==0)sky.material.uniforms.uSun.value=0;
    if(window.__bgMat){var u=window.__bgMat.uniforms;if(u.uTint.value.getHex()!==BN_VOID)u.uTint.value.setHex(BN_VOID);if(!BN_REEL)u.uDim.value=0;}
    if(typeof bnAmbient!=="undefined"&&bnAmbient&&bnAmbient.intensity!==.12)bnAmbient.intensity=.12;
  }
  function bnScResetEnvironment(env){
    var k=bnScKey(env);
    Object.keys(BNENV.cache).forEach(function(id){if(bnScKey(id)!==k)return;var c=BNENV.cache[id];if(!c)return;c.mode=null;
      c.st.forEach(function(o){var b=o.userData.bnB;if(!b)return;o.position.set(b.x,b.y,b.z);b.o.set(0,0,0);b.fresh=true;});
      c.li.forEach(function(o){o.intensity=o.userData.bnL||0;});
      c.fl.forEach(function(o){o.material.opacity=o.userData.bnF==null?o.material.opacity:o.userData.bnF;});});
  }
  window.HamzaScene={
    key:BNSC.key,
    list:function(){return BNSC.list.slice();},
    get:function(){return bnScGet(bnScEnv());},                       // the ACTIVE world's own mode (what the rail highlights)
    getFor:function(env){return bnScGet(env);},                        // a world file reads only its own mode
    env:function(){return bnScEnv();},
    map:function(){var c={};Object.keys(BNSC.by).forEach(function(k){c[k]=BNSC.by[k];});return c;},
    set:function(id,o){id=String(id||"").toLowerCase();if(id!=="orbital")return false;   /* sphere-only: no other scene */
    if(BNSC.list.indexOf(id)<0)return false;
      var env=bnScKey((o&&o.env)||bnScEnv());                          // default target: the active world only
      if(id!==BNSC.by[env]){BNSC.by[env]=id;
        bnScResetEnvironment(env);
        if(env==="sphere"){BNSC.id=id;BNSC.gen++;}                     // only the sphere re-lays its 19 nodes
        if(!(o&&o.persist===false)){try{localStorage.setItem(BNSC.keyMap,JSON.stringify(BNSC.by));if(env==="sphere")localStorage.setItem(BNSC.key,id);}catch(_){}}
        try{window.dispatchEvent(new CustomEvent("hamza-scene",{detail:{id:id,env:env}}));}catch(_){}}
      return true;},
    // v1.47 (Banna): parse(text) names the scene a typed or spoken line asks for, WITHOUT switching (the callers in 13-hamza-voice.js, 25-hamza-chat.js and 32-ws-hud.js then call set).
    // Strict on purpose, so an ordinary sentence is never read as a scene command: "switch to studio", "go to grid", "scene grid", "studio scene", "constellation view", "مشهد شبكة".
    parse:function(t){var s=String(t||"").trim().toLowerCase().replace(/[.!؟?]+$/,"");if(!s||s.length>48)return null;
      var N="(orbital|orbit|grid|constellation|studio)",m=s.match(new RegExp("^(?:switch to|go to|change to|set|show)\\s+(?:the\\s+)?"+N+"(?:\\s+(?:scene|view|layout|mode))?$"))||s.match(new RegExp("^(?:scene|view|layout)\\s+"+N+"$"))||s.match(new RegExp("^"+N+"\\s+(?:scene|view|layout|mode)$"));
      if(m)return m[1]==="orbit"?"orbital":m[1];
      var a=s.match(/^(?:مشهد|منظور)\s+(مداري|شبكة|كوكبة|ستوديو)$/);return a?{"مداري":"orbital","شبكة":"grid","كوكبة":"constellation","ستوديو":"studio"}[a[1]]:null;},
    // for the voice layer: pass any spoken phrase, returns the scene id it switched to, or null
    voice:function(t){t=String(t||"").toLowerCase();var m=[["orbital",/orbit|مدار/],["grid",/grid|شبك/],["constellation",/constellat|كوكب|نجوم/],["studio",/studio|ستوديو|استوديو/]];
      for(var i=0;i<m.length;i++)if(m[i][1].test(t))return window.HamzaScene.set(m[i][0])?m[i][0]:null;return null;}
  };

/* 36-bn-gloves.js */
  /* ================= v1.48 BN GLOVES: anatomical obsidian-glass hands (Banna, 19 Nov 2026, Tarek's live prompt) =================
     Replaces the CRB / chrome glove path inside updateGloves (12-gloves.js) with a real 3D rig drawn in the main scene, so it gets the stage's bloom.
     Pipeline per camera sample: toScreen(x,y) + metric-scaled z (worldLandmarks when the tracker passes them as h.world, else landmark z scaled to the
     palm) -> One Euro Filter on every axis of all 21 landmarks (minCutoff 1.2, beta .05, dCutoff 1.0) -> rigid bone lengths (anatomical ratios of the
     wrist-to-middle-knuckle palm length, parent to child) -> tapered phalanges, ellipsoid knuckles, a domed palm volume -> Fresnel obsidian-glass shader.
     Palette: obsidian core #0a0e16, rim Ice Cyan #5ee1ff and Ice #b4ddff. Nothing here approves, sends or publishes: touch, hold-to-open and push
     behave exactly as the CRB path did (hold a fingertip .8 s on an agent to open its card). Not tested in a browser or with a camera. */
  var BNG=null;
  var BNG_BONES=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[0,9],[9,10],[10,11],[11,12],[0,13],[13,14],[14,15],[15,16],[0,17],[17,18],[18,19],[19,20]];
  // bone length as a fraction of the palm (wrist to middle knuckle). Typical adult ratios, ASSUMED (no measured subject): tune here only.
  var BNG_LEN={1:.46,2:.52,3:.38,4:.31,5:.93,6:.46,7:.26,8:.21,9:1,10:.5,11:.3,12:.22,13:.93,14:.46,15:.29,16:.22,17:.86,18:.34,19:.19,20:.18};
  // drawn bones [from,to, radius at start, radius at end] as fractions of the palm: tapered, thumb heavier, nothing over the palm itself
  var BNG_DRAW=[[0,1,.15,.125],[1,2,.125,.11],[2,3,.105,.092],[3,4,.092,.074],[5,6,.108,.094],[6,7,.094,.08],[7,8,.08,.062],[9,10,.112,.097],[10,11,.097,.083],[11,12,.083,.064],
    [13,14,.104,.09],[14,15,.09,.077],[15,16,.077,.06],[17,18,.092,.08],[18,19,.08,.069],[19,20,.069,.054]];
  var BNG_JOINTS=[[1,.15],[2,.125],[3,.108],[5,.125],[6,.104],[7,.088],[9,.13],[10,.108],[11,.09],[13,.12],[14,.1],[15,.084],[17,.108],[18,.088],[19,.074]];
  var BNG_TIPS=[4,8,12,16,20];
  var BNG_RING=[0,1,2,5,9,13,17];   // palm outline (plus one synthesised wrist-edge point)
  function bngVisualScale(){return .35;}
  function bngMat(){return new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,blending:THREE.NormalBlending,
    uniforms:{uOp:{value:0},uGlow:{value:0},uTime:{value:0},uK:{value:3},uCore:{value:new THREE.Color(0x0b1a2e)},uRim:{value:new THREE.Color(BNG_TINT.a[0],BNG_TINT.a[1],BNG_TINT.a[2])},uIce:{value:new THREE.Color(BNG_TINT.b[0],BNG_TINT.b[1],BNG_TINT.b[2])},
      uCb:{value:new THREE.Vector3().fromArray(BNG_COB)},uPale:{value:new THREE.Vector3().fromArray(BNG_TINT.c)}},
    vertexShader:"varying vec3 vN;varying vec3 vV;varying float vY;varying vec3 vP;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);vY=mv.y;vP=mv.xyz;gl_Position=projectionMatrix*mv;}",
    /* v1.60 (Wasla, 21 Nov 2026, Tarek: more skin, less skeleton, contrast against the background, realistic shaders): the body is now a solid, normal-blended
       skin: deep obsidian-navy base so it reads on any backdrop, wrap diffuse, a soft subsurface glow at the terminator in the stage gradient, Fresnel rim,
       tight + broad specular and a fine pore noise. Additive glow no longer washes the hand out. */
    fragmentShader:"uniform float uOp,uGlow,uTime,uK;uniform vec3 uCore,uRim,uIce,uCb,uPale;varying vec3 vN;varying vec3 vV;varying float vY;varying vec3 vP;"+BNG_GLSL+
      "float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}"+
      "void main(){vec3 n=normalize(vN),v=normalize(vV);if(!gl_FrontFacing)n=-n;float nv=clamp(dot(n,v),0.,1.);float fr=pow(1.-nv,2.4);vec3 L=normalize(vec3(-.4,.7,.6));"+
      "float nl=dot(n,L);float df=pow(nl*.5+.5,1.6);float sss=pow(clamp(1.-abs(nl),0.,1.),2.)*(1.-fr*.6);"+
      "float sp=pow(clamp(dot(reflect(-v,n),L),0.,1.),30.);float sp2=pow(clamp(dot(reflect(-v,n),L),0.,1.),6.)*.14;"+
      "vec3 g=hzG(fr*.45+vY*uK*.1-uTime*.07,uCb,uRim,uIce,uPale);"+
      "float pore=hh(floor(vP.xy*uK*70.)+floor(vP.z*uK*70.))-.5;"+
      "float band=smoothstep(.95,1.,sin(vY*uK*5.-uTime*2.2))*.5;"+
      "vec3 c=mix(uCore,uCb*.62,df*.85)+g*sss*.55+g*fr*(1.25+uGlow*1.5)+uIce*(sp*.85+sp2)+g*band*(.25+.4*fr)+uIce*uGlow*.2+pore*.05;"+
      "float a=uOp*clamp(.9+.1*fr,0.,1.);gl_FragColor=vec4(c,a);}"});}
  /* v1.55 (Wasla, 21 Nov 2026, Tarek's live prompt): the particle-skin hand from Tarek's reference (pasted-mwq1e4eg.png). Every hand is 21 tracked landmarks;
     two hands = 42. The skin is ~2300 glowing points glued to the filtered, rigid-bone skeleton (bones, palm slab, wrist), so it moves exactly with the
     tracked points; 21 brighter dots per hand mark the landmarks themselves. Slots 0-1 are Tarek's camera hands, slots 2-3 are Hamza's two hands (same rig,
     same filter, same bones), so Hamza moves with the identical 42-point pipeline. Reference colour is ember orange: it conflicts with the locked palette,
     so it is one token (BNG_TINT); ?gloveTint=ice switches the whole skin to ice-cyan. Flag for Tarek's Decision Card. Not tested with a camera. */
  /* v1.56 (Wasla, 21 Nov 2026, Tarek: more realism, shaders, every finger moving, all our colours as a gradient, thin moving beams): the skin colour is the stage gradient
     cobalt #3A6FB0 -> cyan #5EE1FF -> ice #B4DDFF -> pale #E6F6FF, scrolling along each finger with time, with an amber #FFB454 spark at the fingertips only while a hand is in contact
     or pinching. ?gloveTint=ember keeps the old ember reference tint. */
  var BNG_EMB=/[?&]gloveTint=ember/.test(location.search);
  var BNG_TINT=BNG_EMB?{a:[.95,.42,.14],b:[1,.7,.32],c:[1,.9,.72]}:{a:[.369,.882,1],b:[.706,.867,1],c:[.9,.965,1]};
  var BNG_COB=[.227,.435,.69],BNG_AMB=[1,.706,.33];
  var BNG_GLSL="vec3 hzG(float x,vec3 cb,vec3 cc,vec3 ci,vec3 cp){x=abs(fract(x)*2.-1.);vec3 c=mix(cb,cc,smoothstep(0.,.42,x));c=mix(c,ci,smoothstep(.38,.78,x));return mix(c,cp,smoothstep(.8,1.,x));}";
  /* v1.56 skin, beams and dust. Every point carries aAlong (0 wrist -> 1 fingertip) so the stage gradient runs down each finger and scrolls with time. */
  var BNG_LA=[0,.14,.34,.6,.92,.2,.45,.7,.95,.2,.45,.7,.95,.2,.45,.7,.95,.2,.45,.7,.95];   // along-finger position of each landmark
  var BNG_PAR=[-1,0,1,2,3,0,5,6,7,0,9,10,11,0,13,14,15,0,17,18,19],BNG_CHD=[-1,2,3,4,-1,6,7,8,-1,10,11,12,-1,14,15,16,-1,18,19,20,-1];
  var BNG_TIPB={3:1,6:1,9:1,12:1,15:1};
  var BNG_WEB=[[5,9,6,10],[9,13,10,14],[13,17,14,18],[2,5,3,6]];   // skin webbing between finger bases: a, b, a-next, b-next
  var BNG_NP=3600,BNG_PALM_TRI=[[0,5,9],[0,9,13],[0,13,17],[5,9,13],[9,13,17]],BNG_ND=64;
  function bngPtsMat(size,pulse){return new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{uOp:{value:0},uBoost:{value:0},uTime:{value:0},uSize:{value:size},uPx:{value:600},uPulse:{value:pulse||0},uCb:{value:new THREE.Vector3().fromArray(BNG_COB)},uAmb:{value:new THREE.Vector3().fromArray(BNG_AMB)},
      uA:{value:new THREE.Vector3().fromArray(BNG_TINT.a)},uB:{value:new THREE.Vector3().fromArray(BNG_TINT.b)},uC:{value:new THREE.Vector3().fromArray(BNG_TINT.c)}},
    vertexShader:"attribute float aSeed;attribute float aFade;attribute float aAlong;uniform float uTime,uSize,uPx,uPulse;varying float vS;varying float vF;varying float vA;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);"+
      "float tw=.7+.3*sin(uTime*(2.+aSeed*5.)+aSeed*31.);float pu=1.+uPulse*.5*sin(uTime*3.4-aAlong*7.);gl_PointSize=max(3.4,uSize*(.55+aSeed*.9)*pu*uPx/max(.01,-mv.z));vS=aSeed;vA=aAlong;vF=aFade*tw*(1.+uPulse*.35*sin(uTime*3.4-aAlong*7.));gl_Position=projectionMatrix*mv;}",
    fragmentShader:"uniform float uOp,uBoost,uTime;uniform vec3 uA,uB,uC,uCb,uAmb;varying float vS;varying float vF;varying float vA;"+BNG_GLSL+
      "void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;float a=smoothstep(.5,.0,d);a=a*a*.6+a*.5;vec3 c=hzG(vA*.85-uTime*.17+vS*.14,uCb,uA,uB,uC);c=mix(c,uC,step(.94,vS)*.8);"+
      "c=mix(c,uAmb,uBoost*.6*smoothstep(.78,1.,vA));gl_FragColor=vec4(c*(1.+uBoost*.9),a*uOp*vF);}"});}
  function bngBeamMat(){return new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{uOp:{value:0},uTime:{value:0},uBoost:{value:0},uCb:{value:new THREE.Vector3().fromArray(BNG_COB)},uA:{value:new THREE.Vector3().fromArray(BNG_TINT.a)},uB:{value:new THREE.Vector3().fromArray(BNG_TINT.b)},uC:{value:new THREE.Vector3().fromArray(BNG_TINT.c)}},
    vertexShader:"attribute float aU;attribute float aK;attribute float aW;attribute float aP;varying float vU;varying float vK;varying float vW;varying float vP;void main(){vU=aU;vK=aK;vW=aW;vP=aP;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:"uniform float uOp,uTime,uBoost;uniform vec3 uA,uB,uC,uCb;varying float vU;varying float vK;varying float vW;varying float vP;"+BNG_GLSL+
      "void main(){float ph=6.2832*(vU*1.4-uTime*(.55+.14*vK))+vP;float pulse=pow(.5+.5*sin(ph),9.);float pulse2=pow(.5+.5*sin(ph*.5+1.7-uTime*.8),24.);vec3 c=hzG(vU*.9-uTime*.2+vK*.17+vP*.05,uCb,uA,uB,uC);"+
      "c=mix(c,uC,pulse*.55);float a=uOp*vW*(.2+1.5*pulse+.9*pulse2+uBoost*.5);gl_FragColor=vec4(c*(1.+uBoost*.6),a);}"});}
  function bngSkinInit(S,grp){
    var n=BNG_NP,pos=new Float32Array(n*3),seed=new Float32Array(n),fade=new Float32Array(n),al=new Float32Array(n),k=new Uint8Array(n),ix=new Uint8Array(n),t=new Float32Array(n),an=new Float32Array(n),rr=new Float32Array(n),w0=new Float32Array(n),w1=new Float32Array(n),i,c=0,b,m;
    var add=function(kind,idx,fd,along){k[c]=kind;ix[c]=idx;t[c]=Math.random();an[c]=Math.random()*6.2832;rr[c]=.6+.4*Math.sqrt(Math.random());w0[c]=Math.random();w1[c]=Math.random();if(w0[c]+w1[c]>1){w0[c]=1-w0[c];w1[c]=1-w1[c];}seed[c]=Math.random();fade[c]=fd==null?1:fd;
      al[c]=along!=null?along:(kind===0?BNG_LA[BNG_DRAW[idx][0]]+(BNG_LA[BNG_DRAW[idx][1]]-BNG_LA[BNG_DRAW[idx][0]])*t[c]:.06+.12*Math.random());c++;};
    for(b=0;b<BNG_DRAW.length;b++)for(m=0;m<100;m++){add(0,b);
      if(BNG_TIPB[b]&&m<16){t[c-1]=.8+.17*Math.random();an[c-1]=1.5708+(Math.random()-.5)*.9;rr[c-1]=.96;seed[c-1]=.97;al[c-1]=BNG_LA[BNG_DRAW[b][0]]+(BNG_LA[BNG_DRAW[b][1]]-BNG_LA[BNG_DRAW[b][0]])*t[c-1];}   // fingernail glints
      else if(m>=84){t[c-1]=Math.random()<.5?Math.random()*.1:.9+Math.random()*.1;rr[c-1]=.93;fade[c-1]=1.25;al[c-1]=BNG_LA[BNG_DRAW[b][0]]+(BNG_LA[BNG_DRAW[b][1]]-BNG_LA[BNG_DRAW[b][0]])*t[c-1];}}   // denser knuckle creases
    for(m=0;m<1000;m++)add(1,Math.floor(Math.random()*BNG_PALM_TRI.length));
    for(m=0;m<300;m++){add(2,0);fade[c-1]=Math.max(.05,1-t[c-1]*.92);al[c-1]=.04*Math.random();}
    for(b=0;b<BNG_WEB.length;b++)for(m=0;m<110;m++){add(3,b,.8,.22+.12*Math.random());}
    for(i=c;i<n;i++)add(0,Math.floor(Math.random()*BNG_DRAW.length));
    var g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(pos,3));g.setAttribute("aSeed",new THREE.BufferAttribute(seed,1));g.setAttribute("aFade",new THREE.BufferAttribute(fade,1));g.setAttribute("aAlong",new THREE.BufferAttribute(al,1));
    var mat=bngPtsMat(.058,0),pts=new THREE.Points(g,mat);pts.frustumCulled=false;pts.renderOrder=1003;grp.add(pts);
    // the 21 landmarks: bright dots that pulse in a wave wrist -> fingertip, brighter as the joint bends, with a soft halo layer
    var jp=new Float32Array(21*3),js=new Float32Array(21),jf=new Float32Array(21),ja=new Float32Array(21),j;for(j=0;j<21;j++){js[j]=.97;jf[j]=1;ja[j]=BNG_LA[j];}
    var jg=new THREE.BufferGeometry();jg.setAttribute("position",new THREE.BufferAttribute(jp,3));jg.setAttribute("aSeed",new THREE.BufferAttribute(js,1));jg.setAttribute("aFade",new THREE.BufferAttribute(jf,1));jg.setAttribute("aAlong",new THREE.BufferAttribute(ja,1));
    var jm=bngPtsMat(.05,1),jpts=new THREE.Points(jg,jm);jpts.frustumCulled=false;jpts.renderOrder=1004;grp.add(jpts);
    var hm=bngPtsMat(.2,1),hpts=new THREE.Points(jg,hm);hpts.frustumCulled=false;hpts.renderOrder=1002;grp.add(hpts);
    // thin moving beams: skeleton bones, palm outline, fingertip arcs, rays leaving the fingertips; light packets travel wrist -> tip
    var ed=[],E;BNG_BONES.forEach(function(bn,bi){ed.push({a:bn[0],b:bn[1],seg:6,kind:0,ph:Math.ceil(bn[1]/4)*1.1});});
    [[0,5],[5,9],[9,13],[13,17],[17,0]].forEach(function(p,pi){ed.push({a:p[0],b:p[1],seg:6,kind:1,ph:pi*1.3});});
    [[4,8],[8,12],[12,16],[16,20]].forEach(function(p,pi){ed.push({a:p[0],b:p[1],seg:12,kind:2,ph:pi*1.6});});
    [4,8,12,16,20].forEach(function(tp,pi){ed.push({a:tp-1,b:tp,seg:8,kind:3,ph:pi*1.2});});
    var vc=0;ed.forEach(function(e){vc+=e.seg*2;});
    var bp=new Float32Array(vc*3),bu=new Float32Array(vc),bk=new Float32Array(vc),bw=new Float32Array(vc),bq=new Float32Array(vc),vi=[],v=0;
    ed.forEach(function(e,ei){for(var s=0;s<e.seg;s++)for(var h=0;h<2;h++){var tt=(s+h)/e.seg;vi.push({e:ei,t:tt});bu[v]=e.kind===0?BNG_LA[e.a]+(BNG_LA[e.b]-BNG_LA[e.a])*tt:e.kind===3?tt:tt*.9;bk[v]=e.kind;bw[v]=e.kind===0?.12:e.kind===1?.4:.8;bq[v]=e.ph;v++;}});
    var bg=new THREE.BufferGeometry();bg.setAttribute("position",new THREE.BufferAttribute(bp,3));bg.setAttribute("aU",new THREE.BufferAttribute(bu,1));bg.setAttribute("aK",new THREE.BufferAttribute(bk,1));bg.setAttribute("aW",new THREE.BufferAttribute(bw,1));bg.setAttribute("aP",new THREE.BufferAttribute(bq,1));
    var bm=bngBeamMat(),bls=new THREE.LineSegments(bg,bm);bls.frustumCulled=false;bls.renderOrder=1005;grp.add(bls);
    // bokeh dust drifting around the hand
    var dp=new Float32Array(BNG_ND*3),ds=new Float32Array(BNG_ND),df=new Float32Array(BNG_ND),da=new Float32Array(BNG_ND),dr=[];
    for(j=0;j<BNG_ND;j++){ds[j]=Math.random();df[j]=.35+.5*Math.random();da[j]=Math.random();dr.push([Math.random(),Math.random(),Math.random(),Math.random()]);}
    var dg=new THREE.BufferGeometry();dg.setAttribute("position",new THREE.BufferAttribute(dp,3));dg.setAttribute("aSeed",new THREE.BufferAttribute(ds,1));dg.setAttribute("aFade",new THREE.BufferAttribute(df,1));dg.setAttribute("aAlong",new THREE.BufferAttribute(da,1));
    var dm=bngPtsMat(.2,0),dpts=new THREE.Points(dg,dm);dpts.frustumCulled=false;dpts.renderOrder=1001;grp.add(dpts);
    S.sk={pts:pts,mat:mat,pos:pos,k:k,ix:ix,t:t,an:an,rr:rr,w0:w0,w1:w1,jpts:jpts,jmat:jm,hpts:hpts,hmat:hm,jp:jp,jf:jf,bas:new Float32Array(17*16),
      bls:bls,bm:bm,ed:ed,vi:vi,bp:bp,bw:bw,dpts:dpts,dm:dm,dp:dp,dr:dr};}
  function bngSkin(S,V,Ls,nrm,tm,px){
    var K=S.sk,B=K.bas,P=K.pos,b,d,a,e,dx,dy,dz,len,ux,uy,uz,vx,vy,vz,q,o,nx=nrm.x,ny=nrm.y,nz=nrm.z;
    for(b=0;b<=BNG_DRAW.length;b++){
      if(b<BNG_DRAW.length){d=BNG_DRAW[b];a=V[d[0]];e=V[d[1]];dx=e.x-a.x;dy=e.y-a.y;dz=e.z-a.z;}
      else{a=V[0];e=V[9];dx=a.x-e.x;dy=a.y-e.y;dz=a.z-e.z;}
      len=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6;dx/=len;dy/=len;dz/=len;
      ux=dy*nz-dz*ny;uy=dz*nx-dx*nz;uz=dx*ny-dy*nx;q=Math.sqrt(ux*ux+uy*uy+uz*uz);
      if(q<1e-4){ux=dy;uy=-dx;uz=0;q=Math.sqrt(ux*ux+uy*uy)||1;}ux/=q;uy/=q;uz/=q;
      vx=dy*uz-dz*uy;vy=dz*ux-dx*uz;vz=dx*uy-dy*ux;
      o=b*16;B[o]=a.x;B[o+1]=a.y;B[o+2]=a.z;B[o+3]=dx;B[o+4]=dy;B[o+5]=dz;B[o+6]=ux;B[o+7]=uy;B[o+8]=uz;B[o+9]=vx;B[o+10]=vy;B[o+11]=vz;
      B[o+12]=b<BNG_DRAW.length?len:.9*Ls;B[o+13]=b<BNG_DRAW.length?BNG_DRAW[b][2]:.17;B[o+14]=b<BNG_DRAW.length?BNG_DRAW[b][3]:.15;}
    var n=BNG_NP,i,kd,ii,t,an,r,rad,cs,sn,sh,p3,tri,A,Bv,C,w0,w1,A1,B1,wb,tpr;
    for(i=0;i<n;i++){kd=K.k[i];ii=K.ix[i];t=K.t[i];p3=i*3;
      if(kd===1){tri=BNG_PALM_TRI[ii];A=V[tri[0]];Bv=V[tri[1]];C=V[tri[2]];w0=K.w0[i];w1=K.w1[i];sh=(t-.5)*.24*Ls;
        P[p3]=A.x+(Bv.x-A.x)*w0+(C.x-A.x)*w1+nx*sh;P[p3+1]=A.y+(Bv.y-A.y)*w0+(C.y-A.y)*w1+ny*sh;P[p3+2]=A.z+(Bv.z-A.z)*w0+(C.z-A.z)*w1+nz*sh;continue;}
      if(kd===3){wb=BNG_WEB[ii];A=V[wb[0]];Bv=V[wb[1]];A1=V[wb[2]];B1=V[wb[3]];w0=K.w0[i];w1=K.w1[i]*.5;sh=(t-.5)*.09*Ls;
        P[p3]=A.x+(Bv.x-A.x)*w0+((A1.x-A.x)*(1-w0)+(B1.x-Bv.x)*w0)*w1+nx*sh;P[p3+1]=A.y+(Bv.y-A.y)*w0+((A1.y-A.y)*(1-w0)+(B1.y-Bv.y)*w0)*w1+ny*sh;P[p3+2]=A.z+(Bv.z-A.z)*w0+((A1.z-A.z)*(1-w0)+(B1.z-Bv.z)*w0)*w1+nz*sh;continue;}
      b=kd===2?BNG_DRAW.length:ii;o=b*16;an=K.an[i];cs=Math.cos(an);sn=Math.sin(an)*.82;   // finger cross-section is flatter than round
      tpr=BNG_TIPB[b]&&t>.7?Math.sqrt(Math.max(.05,1-Math.pow((t-.7)/.3,2)*.8)):1;      // rounded fingertip cap
      rad=(B[o+13]+(B[o+14]-B[o+13])*t)*Ls*K.rr[i]*tpr*(1+.05*Math.sin(tm*1.7+K.an[i]*9));
      r=t*B[o+12];
      P[p3]=B[o]+B[o+3]*r+(B[o+6]*cs+B[o+9]*sn)*rad;P[p3+1]=B[o+1]+B[o+4]*r+(B[o+7]*cs+B[o+10]*sn)*rad;P[p3+2]=B[o+2]+B[o+5]*r+(B[o+8]*cs+B[o+11]*sn)*rad;}
    K.pts.geometry.attributes.position.needsUpdate=true;
    var jp=K.jp,jf=K.jf,j,pr,ch,bd,v1x,v1y,v1z,v2x,v2y,v2z,l1,l2;
    for(j=0;j<21;j++){jp[j*3]=V[j].x;jp[j*3+1]=V[j].y;jp[j*3+2]=V[j].z;
      pr=BNG_PAR[j];ch=BNG_CHD[j];bd=.3;   // joint flexion: angle between the incoming and outgoing bone, brighter as the finger bends
      if(pr>=0&&ch>=0){v1x=V[j].x-V[pr].x;v1y=V[j].y-V[pr].y;v1z=V[j].z-V[pr].z;v2x=V[ch].x-V[j].x;v2y=V[ch].y-V[j].y;v2z=V[ch].z-V[j].z;l1=Math.sqrt(v1x*v1x+v1y*v1y+v1z*v1z)||1;l2=Math.sqrt(v2x*v2x+v2y*v2y+v2z*v2z)||1;bd=Math.acos(Math.max(-1,Math.min(1,(v1x*v2x+v1y*v2y+v1z*v2z)/(l1*l2))));}
      jf[j]=.62+.95*Math.min(1,bd/1.1)+(j===0?.3:0);}
    K.jpts.geometry.attributes.position.needsUpdate=true;K.jpts.geometry.attributes.aFade.needsUpdate=true;
    // beams
    var bp=K.bp,bw=K.bw,vi=K.vi,ed=K.ed,ev,E,v,A2,B2,tt,bx,by,bz,sag,gap,wgt,dirx,diry,dirz,dl,ray;
    for(v=0;v<vi.length;v++){ev=vi[v];E=ed[ev.e];tt=ev.t;A2=V[E.a];B2=V[E.b];p3=v*3;
      if(E.kind===3){dirx=B2.x-A2.x;diry=B2.y-A2.y;dirz=B2.z-A2.z;dl=Math.sqrt(dirx*dirx+diry*diry+dirz*dirz)||1;ray=Ls*(.55+.3*Math.sin(tm*1.6+E.ph)+S.pa*.7+S.contact*.35);
        bp[p3]=B2.x+dirx/dl*tt*ray;bp[p3+1]=B2.y+diry/dl*tt*ray;bp[p3+2]=B2.z+dirz/dl*tt*ray;bw[v]=Math.pow(1-tt,1.6)*(.55+.45*S.on);}
      else if(E.kind===2){gap=Math.sqrt(Math.pow(A2.x-B2.x,2)+Math.pow(A2.y-B2.y,2)+Math.pow(A2.z-B2.z,2))/Ls;sag=Ls*(.16+.12*Math.sin(tm*2.1+E.ph))*Math.sin(tt*3.14159)*(1+(E.a===4?S.pa*1.4:0));
        bp[p3]=A2.x+(B2.x-A2.x)*tt+nx*sag;bp[p3+1]=A2.y+(B2.y-A2.y)*tt+ny*sag;bp[p3+2]=A2.z+(B2.z-A2.z)*tt+nz*sag;wgt=.25+.75*Math.max(0,Math.min(1,1-(gap-.18)/.9));bw[v]=wgt*Math.sin(tt*3.14159+.15);}
      else{bp[p3]=A2.x+(B2.x-A2.x)*tt;bp[p3+1]=A2.y+(B2.y-A2.y)*tt;bp[p3+2]=A2.z+(B2.z-A2.z)*tt;}}
    K.bls.geometry.attributes.position.needsUpdate=true;K.bls.geometry.attributes.aW.needsUpdate=true;
    // bokeh dust: slow orbit and upward drift about the palm centre
    var dp=K.dp,dr=K.dr,c9=V[9],rr2,an2,yy;
    for(j=0;j<BNG_ND;j++){rr2=Ls*(.9+1.8*dr[j][0]);an2=dr[j][1]*6.2832+tm*(.12+.25*dr[j][2])*(dr[j][3]>.5?1:-1);yy=((tm*.05*(.4+dr[j][3])+dr[j][2])%1);
      dp[j*3]=c9.x+Math.cos(an2)*rr2;dp[j*3+1]=c9.y+(yy-.45)*Ls*3.4;dp[j*3+2]=c9.z+Math.sin(an2)*rr2*.6;}
    K.dpts.geometry.attributes.position.needsUpdate=true;
    var boost=Math.min(1,S.contact*.6+S.pa*.55);
    K.mat.uniforms.uOp.value=S.on*.8;K.jmat.uniforms.uOp.value=S.on*.5;K.hmat.uniforms.uOp.value=S.on*.1;K.bm.uniforms.uOp.value=S.on*.32;K.dm.uniforms.uOp.value=S.on*.18;
    [K.mat,K.jmat,K.hmat,K.bm,K.dm].forEach(function(m){m.uniforms.uTime.value=tm;if(m.uniforms.uPx)m.uniforms.uPx.value=px;m.uniforms.uBoost.value=m===K.dm?0:boost;});}
  function bngInit(){
    if(BNG)return BNG;if(!GL_OK||!camera||!scene)return null;
    var Y=new THREE.Vector3(0,1,0),root=new THREE.Group();root.visible=false;camera.add(root);
    var mk=function(g,m,ro){var o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=ro||1000;root.add(o);return o;};
    var hands=[0,1,2,3].map(function(){
      var grp=new THREE.Group();grp.visible=false;root.add(grp);
      var matB=bngMat(),matT=bngMat(),matP=bngMat(),mm=function(g,m){var o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=1000;grp.add(o);return o;};
      var S={grp:grp,matB:matB,matT:matT,matP:matP,on:0,active:false,t:0,ts:0,lm:null,kz:0,Lp:0,p:null,c:null,pin:false,pa:0,contact:0,
        f:[],bones:BNG_DRAW.map(function(d){return mm(new THREE.CylinderGeometry(d[3],d[2],1,12,1,false),matB);}),
        joints:BNG_JOINTS.map(function(){return mm(new THREE.SphereGeometry(1,14,10),matB);}),
        tips:BNG_TIPS.map(function(){return mm(new THREE.SphereGeometry(.066,14,10),matT);}),
        wrist:mm(new THREE.SphereGeometry(1,16,12),matP),tn:{c:null,t:0,done:false}};
      for(var j=0;j<21;j++)S.f.push([{},{},{}]);
      // palm: 18 vertices, a domed slab (top fan, bottom fan, side strip); positions rewritten each sample
      var pg=new THREE.BufferGeometry();pg.setAttribute("position",new THREE.BufferAttribute(new Float32Array(18*3),3));var ix=[],R8=8,i;
      for(i=0;i<R8;i++){var j2=(i+1)%R8;ix.push(0,1+i,1+j2, 9,10+j2,10+i, 1+i,1+j2,10+i, 1+j2,10+j2,10+i);}
      pg.setIndex(ix);S.palm=mm(pg,matP);
      var ring=new THREE.Mesh(new THREE.RingGeometry(.86,1,48),new THREE.MeshBasicMaterial({color:new THREE.Color(BNG_TINT.b[0],BNG_TINT.b[1],BNG_TINT.b[2]),transparent:true,opacity:0,depthTest:false,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
      ring.frustumCulled=false;ring.renderOrder=1001;grp.add(ring);S.ring=ring;
      var spark=new THREE.Mesh(new THREE.CircleGeometry(1,20),new THREE.MeshBasicMaterial({color:new THREE.Color(BNG_TINT.c[0],BNG_TINT.c[1],BNG_TINT.c[2]),transparent:true,opacity:0,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending}));
      spark.frustumCulled=false;spark.renderOrder=1002;grp.add(spark);S.spark=spark;
      bngSkinInit(S,grp);S.V=[];for(j=0;j<21;j++)S.V.push(new THREE.Vector3());S.q=new THREE.Quaternion();S.tmp=new THREE.Vector3();S.tmp2=new THREE.Vector3();
      return S;});
    BNG={root:root,hands:hands,Y:Y,hid:false};return BNG;}
  // One Euro Filter, one axis (Casiez et al. 2012): minCutoff 1.2, beta .05, dCutoff 1.0
  function bngOne(f,x,dt,fast){
    var al=function(fc){var tau=1/(6.283185*fc);return 1/(1+tau/dt);};
    if(f.xh==null){f.xh=x;f.dxh=0;return x;}
    f.dxh+=al(1.0)*((x-f.xh)/dt-f.dxh);
    // v1.59 (Banna): Hamza's own hands (h.direct) are synthetic, noise-free landmarks: a high cutoff so the drawn fingertip is not left behind the point it was sent to
    f.xh+=al(fast?14+.4*Math.abs(f.dxh):1.2+.05*Math.abs(f.dxh))*(x-f.xh);return f.xh;}
  function bngSample(S,h,now){
    var lm=h.landmarks,vw=(handVideo&&handVideo.videoWidth)||640,vh=(handVideo&&handVideo.videoHeight)||480,dt=Math.max(.008,Math.min(.1,(now-S.ts)/1000||.033));S.ts=now;
    var sp=[],j;for(j=0;j<21;j++)sp.push(h.direct?{x:(1-lm[j].x)*innerWidth,y:lm[j].y*innerHeight}:gloves.toScreen(lm[j]));
    var wl=h.world||h.worldLandmarks,useW=!!(wl&&wl.length>=21&&wl[0]&&wl[9]);   // worldLandmarks (metres) when the tracker passes them through
    var palmPx=Math.hypot(sp[9].x-sp[0].x,sp[9].y-sp[0].y),den=useW?Math.hypot(wl[9].x-wl[0].x,wl[9].y-wl[0].y):Math.hypot((lm[9].x-lm[0].x)*vw,(lm[9].y-lm[0].y)*vh);
    if(palmPx>8&&den>1e-4){var kz=palmPx/den;S.kz=S.kz?S.kz+(kz-S.kz)*.15:kz;}
    if(!S.kz)return;
    var p=[];for(j=0;j<21;j++){var zr=useW?-(wl[j].z-wl[0].z)*S.kz:-(lm[j].z-lm[0].z)*vw*S.kz,F=S.f[j];
      p.push([bngOne(F[0],sp[j].x,dt,h.direct),bngOne(F[1],sp[j].y,dt,h.direct),bngOne(F[2],zr,dt,h.direct)]);}
    var Lp=Math.sqrt(Math.pow(p[9][0]-p[0][0],2)+Math.pow(p[9][1]-p[0][1],2)+Math.pow(p[9][2]-p[0][2],2));if(Lp<6)return;
    S.Lp=S.Lp?S.Lp+(Lp-S.Lp)*.2:Lp;
    // rigid bones: each child sits at parent + (filtered direction) * (anatomical length * palm). Fingers hinge at the knuckles and never stretch.
    var c=[p[0].slice()];
    BNG_BONES.forEach(function(b){var a=c[b[0]],q=p[b[1]],pp=p[b[0]],dx=q[0]-pp[0],dy=q[1]-pp[1],dz=q[2]-pp[2],l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1,L=BNG_LEN[b[1]]*S.Lp/l;
      c[b[1]]=[a[0]+dx*L,a[1]+dy*L,a[2]+dz*L];});
    S.c=c;
    var tp=Math.hypot(c[4][0]-c[8][0],c[4][1]-c[8][1],c[4][2]-c[8][2])/S.Lp;   // pinch: engage under .28, release over .38 (scale-free, palm lengths)
    S.pin=S.pin?tp<.38:tp<.28;S.pa=Math.max(0,Math.min(1,1-(tp-.28)/.32));}
  function bngDraw(S,dt){
    var B=BNG,c=S.c,V=S.V,W=innerWidth,H=innerHeight,D=(bokeh&&bokeh.uniforms&&bokeh.uniforms.focus.value>3)?Math.min(60,bokeh.uniforms.focus.value):10,u=2*D*Math.tan(camera.fov*Math.PI/360)/H,L=S.Lp*u,j,k;
    for(j=0;j<21;j++)V[j].set((c[j][0]-W/2)*u,-(c[j][1]-H/2)*u,-D+c[j][2]*u);
    // Visual compact mode only: contract the rendered rig around its fingertip/pinch point.
    // S.c and bngScreen() remain unscaled, so pinch thresholds and raycast hit points stay unchanged.
    var visualScale=bngVisualScale(),anchor=S.pin?V[4].clone().add(V[8]).multiplyScalar(.5):V[8].clone();
    for(j=0;j<21;j++)V[j].sub(anchor).multiplyScalar(visualScale).add(anchor);
    var target=bngScreen(S,S.pin?null:8),rect=$("gl").getBoundingClientRect();
    var ray=new THREE.Vector3((target.x-rect.left)/rect.width*2-1,1-(target.y-rect.top)/rect.height*2,0.5).applyMatrix4(camera.projectionMatrixInverse);
    var correction=(S.hitPoint?camera.worldToLocal(S.hitPoint.clone()):ray.multiplyScalar(anchor.z/ray.z)).sub(anchor);
    for(j=0;j<21;j++)V[j].add(correction);
    // v1.57 (Wasla): where the index tip and the pinch midpoint are really DRAWN, in screen px (camera projection, so depth and view offset are included).
    // Hamza's pointing loop (26-hamza-control.js) steers on this, not on the input landmark, so the fingertip lands on the target.
    try{var tv8=V[8].clone().applyMatrix4(camera.projectionMatrix),tvm=V[4].clone().add(V[8]).multiplyScalar(.5).applyMatrix4(camera.projectionMatrix);
      S.tip8={x:rect.left+(tv8.x+1)/2*rect.width,y:rect.top+(1-tv8.y)/2*rect.height};S.tipMid={x:rect.left+(tvm.x+1)/2*rect.width,y:rect.top+(1-tvm.y)/2*rect.height};}catch(_){}
    BNG_DRAW.forEach(function(d,i){var m=S.bones[i],a=V[d[0]],b=V[d[1]],dir=S.tmp.copy(b).sub(a),len=dir.length();if(len<1e-5){m.visible=false;return;}m.visible=true;
      S.q.setFromUnitVectors(B.Y,dir.multiplyScalar(1/len));m.quaternion.copy(S.q);m.position.copy(a).add(b).multiplyScalar(.5);m.scale.set(L*visualScale,len*1.03,L*visualScale);});
    BNG_JOINTS.forEach(function(d,i){var m=S.joints[i];m.position.copy(V[d[0]]);m.scale.set(d[1]*L*visualScale,d[1]*L*.86*visualScale,d[1]*L*.94*visualScale);});
    BNG_TIPS.forEach(function(t,i){var m=S.tips[i];m.position.copy(V[t]);m.scale.setScalar(L*visualScale);});
    S.wrist.position.copy(V[0]);S.wrist.scale.set(.17*L*visualScale,.13*L*visualScale,.17*L*visualScale);
    // palm: outline points, a synthesised wrist-edge point, a dome offset along the palm normal
    var nrm=S.tmp.copy(V[5]).sub(V[0]).cross(S.tmp2.copy(V[17]).sub(V[0]));if(nrm.lengthSq()<1e-9)nrm.set(0,0,1);nrm.normalize();
    var cen=new THREE.Vector3(),pts=[];BNG_RING.forEach(function(i){pts.push(V[i].clone());});
    var E=V[0].clone().add(V[17]).multiplyScalar(.5);cen.copy(V[0]).add(V[5]).add(V[9]).add(V[13]).add(V[17]).multiplyScalar(.2);E.add(E.clone().sub(cen).normalize().multiplyScalar(.07*L));pts.push(E);
    var t=.075*L*visualScale,pos=S.palm.geometry.attributes.position.array;
    var put=function(i,v,o){pos[i*3]=v.x+nrm.x*o;pos[i*3+1]=v.y+nrm.y*o;pos[i*3+2]=v.z+nrm.z*o;};
    put(0,cen,t*1.5);put(9,cen,-t*1.5);for(k=0;k<8;k++){put(1+k,pts[k],t*.8);put(10+k,pts[k],-t*.8);}
    S.palm.geometry.attributes.position.needsUpdate=true;S.palm.geometry.computeVertexNormals();
    // pinch focus ring and spark between landmarks 4 and 8
    var mid=V[4].clone().add(V[8]).multiplyScalar(.5),gap=V[4].distanceTo(V[8]);
    S.ring.position.copy(mid);S.ring.scale.setScalar(Math.max(.05*L*visualScale,(gap*.5+.1*L*(1-S.pa))*visualScale));S.ring.material.opacity=S.on*S.pa*(S.pin?1:.55);
    S.spark.position.copy(mid);S.spark.scale.setScalar(.06*L*(1+S.pa)*visualScale);S.spark.material.opacity=S.on*(S.pin?.95:0);
    var uo=S.on*.93;S.matB.uniforms.uOp.value=uo;S.matT.uniforms.uOp.value=uo;S.matP.uniforms.uOp.value=uo;try{bngSkin(S,V,L*visualScale,nrm,performance.now()/1000,H/(2*Math.tan(camera.fov*Math.PI/360))*Math.min(2,window.devicePixelRatio||1));}catch(_){}
    var tmn=performance.now()/1000,kk=3/Math.max(.01,L*visualScale);[S.matB,S.matT,S.matP].forEach(function(m){m.uniforms.uTime.value=tmn;m.uniforms.uK.value=kk;});
    S.matB.uniforms.uGlow.value=S.contact*.5;S.matP.uniforms.uGlow.value=S.contact*.85;S.matT.uniforms.uGlow.value=Math.min(1,Math.max(S.contact*.95,S.pa));}
  function bnGloveUpdate(hs,dt){
    var B=bngInit();if(!B)return null;
    if(!B.hid){B.hid=true;try{var cv=document.getElementById("crbgl");if(cv)cv.style.display="none";}catch(_){}}
    if(GEL)GEL.forEach(function(E){E.d.style.display="none";});
    var touch=null,push=[],now=performance.now(),any=false,cam=gloves&&gloves.toScreen;
    B.hands.slice(0,2).forEach(function(S,i){var h=hs&&hs[i],ok=!!(h&&h.landmarks&&h.landmarks.length>=21&&cam),sc=ok?(h.score!=null?h.score:(h.confidence!=null?h.confidence:1)):0;ok=ok&&sc>=.5;
      if(ok){if(!S.active||now-S.t>350){S.f.forEach(function(F){F.forEach(function(a){a.xh=null;});});S.lm=null;S.kz=0;S.Lp=0;S.ts=now-33;}
        if(h.landmarks!==S.lm){S.lm=h.landmarks;try{bngSample(S,h,now);}catch(e){}}S.active=true;S.t=now;S.on=Math.min(1,S.on+dt/.2);}
      else{S.active=false;S.on=Math.max(0,S.on-dt/.2);}   // confidence lost: fade out over 200 ms, never snap or freeze
      if(S.on<=0||!S.c){S.grp.visible=false;S.tn.c=null;S.contact+=(0-S.contact)*Math.min(1,dt*8);return;}
      any=true;S.grp.visible=true;
      // contact: the index fingertip (or the pinch point) over an agent brightens the rim; hold .8 s opens its card (same rule as the CRB glove)
      var tip=bngScreen(S,S.pin?null:8),hit=null;S.hitPoint=null;
      if(ok){canvasPointer(tip.x,tip.y);raycaster.setFromCamera(mouse,camera);
        var rayHit=raycaster.intersectObjects(pickables,false)[0],envHit=envPickAt(raycaster);
        if(rayHit&&(!envHit||rayHit.distance<=envHit.distance)){hit=rayHit.object.userData.code||null;S.hitPoint=rayHit.point;}
        else if(envHit)S.hitPoint=raycaster.ray.at(envHit.distance,new THREE.Vector3());
        var rect=$("gl").getBoundingClientRect();
        Object.keys(nodes).forEach(function(k){var n=nodes[k],obj=n.group||(n.core&&coreGroup);if(!obj)return;obj.getWorldPosition(LV);LV.project(camera);
          var x=rect.left+(LV.x+1)/2*rect.width,y=rect.top+(1-LV.y)/2*rect.height;
          if(h.g&&h.g.name==="open"&&Math.hypot(x-S.c[9][0],y-S.c[9][1])<Math.max(120,S.Lp*1.5))push.push(k);});
        var T2=S.tn;if(hit!==T2.c){T2.c=hit;T2.t=0;T2.done=false;}else T2.t+=dt;if(hit&&!touch)touch=hit;
        if(hit&&!T2.done&&T2.t>=.8&&!S.pin){T2.done=true;if(mode==="tour")stopTour();openCard(hit,"focus");gest(L("opened ","فتحت ")+nodes[hit].agent.name);}}
      S.contact+=((hit?1:0)-S.contact)*Math.min(1,dt*10);
      try{bngDraw(S,dt);}catch(e){S.grp.visible=false;}});
    B.root.visible=any||B.hands[2].grp.visible||B.hands[3].grp.visible;
    return {touch:touch,push:push};}
  /* Hamza's two hands (slots 2 and 3): fed 21 landmarks each (x,y,z in mirrored camera space, h.direct) through the same One Euro filter, rigid bones and
     particle skin as Tarek's camera hands. list = [right, left] or null to fade out. Returns true while either hand is still visible. */
  function bnHamzaUpdate(list,dt){
    var B=bngInit();if(!B)return false;var now=performance.now(),vis=false;
    [2,3].forEach(function(si,i){var S=B.hands[si],h=list&&list[i],ok=!!(h&&h.landmarks&&h.landmarks.length>=21);
      if(ok){if(!S.active||now-S.t>350){S.f.forEach(function(F){F.forEach(function(a){a.xh=null;});});S.lm=null;S.kz=0;S.Lp=0;S.ts=now-33;}
        if(h.landmarks!==S.lm){S.lm=h.landmarks;try{bngSample(S,h,now);}catch(e){}}S.active=true;S.t=now;S.on=Math.min(1,S.on+dt/.25);}
      else{S.active=false;S.on=Math.max(0,S.on-dt/.35);}
      if(S.on<=0||!S.c){S.grp.visible=false;return;}
      vis=true;S.grp.visible=true;S.contact+=((h&&h.contact?1:0)-S.contact)*Math.min(1,dt*10);try{bngDraw(S,dt);}catch(e){S.grp.visible=false;}});
    B.root.visible=vis||B.hands[0].grp.visible||B.hands[1].grp.visible;return vis;}
  function bnHamzaTip(pose){var B=BNG,S=B&&B.hands[2];if(!S||S.on<.6||!S.tip8)return null;return pose==="pinch"?S.tipMid:S.tip8;}   // v1.57: the drawn fingertip of Hamza's right hand, screen px
  function bnGloveTip(i){var S=BNG&&BNG.hands[i];return S&&S.active&&S.c?bngScreen(S,S.pin?null:8):null;}
  /* v1.58 (Banna): read-only probe for tests: per slot (0-1 Tarek's camera hands, 2-3 Hamza's hands) whether the 21-point rig is live and drawn, and what it draws. 42 points = 2 hands x 21. */
  window.__bngState=function(){var B=BNG;if(!B)return null;return {slots:B.hands.map(function(S,i){var k=S.sk;return {slot:i,on:+S.on.toFixed(2),visible:!!S.grp.visible,pts:S.c?S.c.length:0,skinPoints:k?k.pts.geometry.attributes.position.count:0,
      skinVisible:!!(k&&k.pts.visible),bonesVisible:S.bones.filter(function(m){return m.visible;}).length,skinOp:k?+k.mat.uniforms.uOp.value.toFixed(2):0,tip8:S.tip8||null};}),rootVisible:B.root.visible};};
  function bngScreen(S,j){if(j==null)return {x:(S.c[4][0]+S.c[8][0])/2,y:(S.c[4][1]+S.c[8][1])/2};return {x:S.c[j][0],y:S.c[j][1]};}

/* 36-scene-hud.js */
  /* ================= v1.47 SCENE SWITCHER, HUD (Banna + Wasla, 19 Nov 2026) =================
     Four buttons (Orbital, Grid, Constellation, Studio) that call window.HamzaScene.set(id). The choice persists in localStorage "hamza.scene" (35-scene-controller.js).
     Real DOM buttons, so the hand pinch-click in 17-hands.js and keyboard both press them; voice and typed commands reach the same call through HamzaScene.parse.
     Presses never bubble to the 3D canvas. Hit targets are 48px. Nothing here approves, sends or publishes. */
  var BNSH={el:null,names:{orbital:["Orbital","مداري"],grid:["Grid","شبكة"],constellation:["Constellation","كوكبة"],studio:["Studio","ستوديو"]}};
  function bnShSync(){if(!BNSH.el||!window.HamzaScene)return;var cur=HamzaScene.get();[].forEach.call(BNSH.el.querySelectorAll("button"),function(b){var on=b.dataset.sc===cur;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on?"true":"false");});}
  function bnShMount(){
    if(true)return;   // Wasla (19 Nov 2026): the one HUD switcher is #wsS (36-ws-scene-switcher.js, icon buttons, tooltips, voice and tool-call reach). This text twin is retired so the HUD never shows two.
    if(BNSH.el||document.getElementById("bnsc")||!document.body||!window.HamzaScene)return;
    var d=document.createElement("div");d.id="bnsc";d.setAttribute("role","group");d.setAttribute("aria-label",L("Scene","المشهد"));
    HamzaScene.list().forEach(function(id){var b=document.createElement("button"),nm=BNSH.names[id]||[id,id];b.type="button";b.dataset.sc=id;b.textContent=L(nm[0],nm[1]);b.setAttribute("aria-pressed","false");
      b.addEventListener("click",function(ev){ev.stopPropagation();HamzaScene.set(id);bnShSync();try{toast(L("Scene: ","المشهد: ")+L(nm[0],nm[1]));}catch(_){}});d.append(b);});
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){d.addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});
    document.body.append(d);BNSH.el=d;bnShSync();}
  window.addEventListener("hamza-scene",function(){bnShSync();});   // voice, typed and agent-tool switches keep the highlighted button true
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bnShMount);else setTimeout(bnShMount,0);
  setTimeout(bnShMount,1500);   // retry once in case the controller loaded after the first call

/* 36-ws-scene-switcher.js */
  /* ================= v1.47 WS SCENE SWITCHER (Wasla, 19 Nov 2026, Tarek's live prompt, Phase 2) =================
     The layouts, the glide and the localStorage key ("hamza.scene") belong to Banna's SceneController (35-scene-controller.js, window.HamzaScene). This file adds the part
     that is the HUD's: a palette-safe switcher (#wsS, styled at the end of zz-zz-system.css) and the way to reach it by voice, typing or a client tool call.
       Reach: the four buttons are native 48px buttons, so the camera layer's quick-pinch click drives them. Voice: "grid scene", "constellation view", "switch to studio",
       "orbital layout" and the Arabic names, from the call (13-hamza-voice.js), the Hamza chat (25-hamza-chat.js), the command bar (32-ws-hud.js) and a stage_show
       client tool call with action set_scene (14-hamza-widget.js). All of them end in HamzaScene.set, which writes localStorage. The saved scene is restored by 35 at boot.
     Nothing here approves, sends or publishes. */
  var WSSW={lang:"",list:[["orbital","Orbital","مداري"],["grid","Grid","شبكة"],["constellation","Constellation","كوكبة"],["studio","Studio","استوديو"]]};
  var WSSW_IC={orbital:'<circle cx="12" cy="12" r="7.5"/><ellipse cx="12" cy="12" rx="7.5" ry="3"/><circle cx="12" cy="12" r="1.4"/>',
    grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.4"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.4"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.4"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.4"/>',
    constellation:'<circle cx="6" cy="16" r="1.6"/><circle cx="11" cy="8" r="1.6"/><circle cx="18" cy="11" r="1.6"/><circle cx="16" cy="19" r="1.6"/><path d="M6.9 14.6 10.2 9.4M12.5 8.6l4 1.7M17.4 12.5 16.4 17.4"/>',
    studio:'<ellipse cx="12" cy="16" rx="8" ry="3.2"/><circle cx="12" cy="9" r="2.2"/><path d="M12 11.2V13"/>'};
  function wsSwLabel(id){var s=WSSW.list.filter(function(x){return x[0]===id;})[0];return s?L(s[1],s[2]):id;}
  // "grid scene", "show the constellation view", "switch to studio", the Arabic names. A bare scene name also counts. Returns an id or null; it does not switch.
  // Strict on purpose (a spoken sentence about "the studio floor" must not move the stage): Banna's strict parser first, then only a bare scene name or a short command of the form verb + scene name.
  var WSSW_BASE=window.HamzaScene&&window.HamzaScene.parse;
  function wsSwParse(t){var s=String(t||"").toLowerCase().replace(/[.!?،؟]/g,"").trim();if(!s||s.length>40)return null;
    var r=WSSW_BASE?WSSW_BASE(s):null;if(r)return r;
    var m=s.match(/^(?:(?:switch|change|go|take me|show)(?: me)?(?: to)?\s+(?:the\s+)?)?(orbital|grid|constellation|studio)(?:\s+(?:scene|layout|view|mode))?$/);if(m)return m[1];
    var a=s.match(/^(?:(?:مشهد|منظور|اعرض|غير|غيّر|حوّل)\s+)?(?:ال)?(مداري|شبكة|كوكبة|استوديو)$/);
    return a?({"مداري":"orbital","شبكة":"grid","كوكبة":"constellation","استوديو":"studio"})[a[1]]:null;}
  // switch and answer in words (for the chat line and the client tool result)
  function wsSwSay(id){id=String(id||"").toLowerCase();var al={sphere:"orbital",orbit:"orbital",core:"orbital",ring:"studio"};if(al[id])id=al[id];
    if(!GL_OK)return "The 3D stage is not running on this screen, so there is no scene to switch.";
    if(!window.HamzaScene)return "The scene controller is not loaded.";
    if(!HamzaScene.set(id))return "No scene called "+id+". Scenes: orbital, grid, constellation, studio.";
    wsSwMark();try{toast(L("Scene: ","المشهد: ")+wsSwLabel(id));}catch(e){}return "Scene: "+id+".";}
  if(window.HamzaScene){window.HamzaScene.parse=wsSwParse;window.HamzaScene.say=wsSwSay;}
  // v1.50 (Wasla): exactly one button is pressed, always the ACTIVE world's own mode. The world id is kept on the rail (data-env) so the highlight is attributable, and the DOM is only
  // written when the world or its mode changed (no flicker, no stale or double highlight). If the active world's mode is unknown, nothing is pressed rather than a wrong one.
  function wsSwMark(){var box=$("wsS");if(!box||!window.HamzaScene)return;var cur=HamzaScene.get(),env=HamzaScene.env?HamzaScene.env():"sphere",sig=env+"|"+cur;
    var btns=box.querySelectorAll(".wssb"),on=0;Array.prototype.forEach.call(btns,function(b){if(b.getAttribute("aria-pressed")==="true")on++;});
    if(box.getAttribute("data-sig")===sig&&on===1)return;
    box.setAttribute("data-env",env);box.setAttribute("data-sig",sig);
    Array.prototype.forEach.call(btns,function(b){b.setAttribute("aria-pressed",b.getAttribute("data-id")===cur?"true":"false");});}
  function wsSwText(){var box=$("wsS");if(!box)return;WSSW.lang=LANG;box.setAttribute("aria-label",L("Scene","المشهد"));
    Array.prototype.forEach.call(box.querySelectorAll(".wssb"),function(b){var t=wsSwLabel(b.getAttribute("data-id"));b.setAttribute("aria-label",t);b.title=t;b.querySelector(".tip").textContent=t;});}
  function wsSwMount(){var o=$("wsS");if(o)o.remove();return;if(!GL_OK||$("wsS")||!document.body||!window.HamzaScene)return;var box=document.createElement("div");box.id="wsS";box.setAttribute("role","group");
    WSSW.list.forEach(function(s){var b=document.createElement("button");b.type="button";b.className="wssb";b.setAttribute("data-id",s[0]);b.setAttribute("aria-pressed","false");
      b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+WSSW_IC[s[0]]+'</svg><span class="tip"></span>';
      ["pointerdown","mousedown","touchstart","wheel"].forEach(function(e){b.addEventListener(e,function(ev){ev.stopPropagation();},{passive:true});});   // a press on the switcher never reaches the 3D canvas
      b.addEventListener("click",function(ev){ev.stopPropagation();try{userInput();}catch(e){}wsSwSay(s[0]);});box.append(b);});
    document.body.append(box);wsSwText();wsSwMark();}
  window.addEventListener("hamza-scene-env",function(){try{wsSwMark();}catch(e){}});   // v1.50: switching world re-reads that world's own saved mode for the rail
  window.addEventListener("hamza-scene",function(){try{wsSwMark();}catch(e){}});   // Banna's controller fires this on every change, whoever caused it
  (function(){function go(){try{wsSwMount();}catch(e){}setInterval(function(){try{if(!$("wsS"))wsSwMount();else{if(WSSW.lang!==LANG)wsSwText();wsSwMark();}}catch(e){}},250);}   // 250ms: the rail follows a top-bar world switch at once (the tick event only fires while the 3D nodes run)
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else setTimeout(go,0);})();

/* 37-bn-haptics.js */
  /* ================= v1.49 BN HAPTICS + CONTACT RIPPLE (Banna, 19 Nov 2026, Tarek's standing order) =================
     bnHap: one utility for every touch, pinch and drag.
       navigator.vibrate patterns: tap 8, pinch lock 14, scene switch [10,24,14], error [20,30,20] (Android Chrome; iOS Safari has no vibrate).
       Web Audio tactile synth for iOS and desktop: 140 to 60 Hz sub-thump plus a 1.8 kHz micro-click, 32 ms in total.
       Both respect the HUD mute toggle (soundOn). Created only after a user gesture, so iOS lets it run.
     Contact ripple: an expanding Ice Cyan #5ee1ff ring at the touch or hand-cursor point, gone in 280 ms. It only decorates; it never clicks, approves or sends.
     Wired without editing other files: pointerdown (tap), #hcursor gaining .pinch (pinch lock), #gest "decide with your own click" (error).
     Scene switch: call bnHap.scene() from the switcher. NOT wired, the switcher code was not changed. Not tested on a device or in a browser. */
  var bnHap=(function(){
    var ctx=null,last=0,H={};
    function on(){try{return typeof soundOn==="undefined"?true:!!soundOn;}catch(e){return true;}}
    function vib(p){try{if(!on())return;if(window.CerebroHaptic)window.CerebroHaptic.buzz(p);else if(navigator.vibrate)navigator.vibrate(p);}catch(e){}}   // v1.62: CerebroHaptic = vibrate on Android, the iOS 18 switch tick on iPhone, nothing on iPad (no motor)
    function ac(){
      if(ctx)return ctx;
      try{var C=window.AudioContext||window.webkitAudioContext;if(C)ctx=new C();}catch(e){ctx=null;}
      return ctx;}
    function synth(kind){
      if(!on())return;var a=ac();if(!a)return;
      try{if(a.state==="suspended")a.resume();}catch(e){}
      var t=a.currentTime,amp=kind==="pinch"?.16:kind==="error"?.2:.1,dur=.032;
      var o=a.createOscillator(),g=a.createGain();
      o.type="sine";o.frequency.setValueAtTime(kind==="error"?100:140,t);o.frequency.exponentialRampToValueAtTime(60,t+dur);
      g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(amp,t+.003);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
      o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+dur+.004);
      var k=a.createOscillator(),kg=a.createGain();
      k.type="square";k.frequency.setValueAtTime(1800,t);
      kg.gain.setValueAtTime(0.0001,t);kg.gain.linearRampToValueAtTime(amp*.28,t+.0006);kg.gain.exponentialRampToValueAtTime(0.0001,t+.007);
      k.connect(kg);kg.connect(a.destination);k.start(t);k.stop(t+.012);}
    // pos = {x,y} in screen pixels: the sound is placed there (HRTF, see tactileSpaceAudio.js). No pos = where the last touch was.
    function fire(kind,pat,pos){var n=performance.now();if(n-last<30)return;last=n;if(!on())return;var audio=window.CerebroSpaceAudio;
      if(audio){if(kind==="pinch")audio.playPinch(pat,pos);else audio.playTap(kind==="error"?260:920,pat,pos);return;}vib(pat);synth(kind);}
    H.tap=function(x,y){fire("tap",8,typeof x==="number"?{x:x,y:y}:null);};
    H.pinch=function(x,y){fire("pinch",14,typeof x==="number"?{x:x,y:y}:null);};
    H.scene=function(){fire("tap",[10,24,14]);};
    H.error=function(){last=0;fire("error",[20,30,20]);};
    // contact ripple
    var css=document.createElement("style");
    css.textContent="@keyframes bnRip{from{transform:translate(-50%,-50%) scale(.2);opacity:.9}to{transform:translate(-50%,-50%) scale(1);opacity:0}}"+
      ".bn-rip{position:fixed;z-index:2147483000;width:84px;height:84px;border-radius:50%;pointer-events:none;border:2px solid #5ee1ff;box-shadow:0 0 14px rgba(94,225,255,.55),inset 0 0 10px rgba(180,221,255,.35);animation:bnRip 280ms ease-out forwards}"+
      "@media (prefers-reduced-motion:reduce){.bn-rip{animation-duration:1ms}}";
    document.head.appendChild(css);
    H.ripple=function(x,y){try{var d=document.createElement("div");d.className="bn-rip";d.style.left=x+"px";d.style.top=y+"px";document.body.appendChild(d);setTimeout(function(){if(d.parentNode)d.parentNode.removeChild(d);},320);}catch(e){}};
    document.addEventListener("pointerdown",function(e){H.tap(e.clientX,e.clientY);H.ripple(e.clientX,e.clientY);},true);
    var cur=document.getElementById("hcursor");
    if(cur&&window.MutationObserver){var was=false;new MutationObserver(function(){var p=cur.classList.contains("pinch");
      if(p&&!was){var cx=parseFloat(cur.style.left)||0,cy=parseFloat(cur.style.top)||0;H.pinch(cx,cy);H.ripple(cx,cy);}was=p;}).observe(cur,{attributes:true,attributeFilter:["class"]});}
    var gs=document.getElementById("gest");
    if(gs&&window.MutationObserver){new MutationObserver(function(){if(/decide with your own click/.test(gs.textContent))H.error();}).observe(gs,{childList:true,characterData:true,subtree:true});}
    return H;})();

/* 37-bn-mobile.js */
  /* ================= v1.49 BN MOBILE + HAPTICS (Banna with Wasla, 19 Nov 2026, Tarek's zero-stop prompt) =================
     1. Haptics: bridge only. The utility is bnHap in 37-bn-haptics.js; here the scene switch fires bnHap.scene and a failed hand start fires bnHap.error.
     2. Mobile (max-width 768px): one top rail, one bottom dock, and the Worlds pills, Scene switcher and Gesture guide live in ONE slide-up sheet (max-height 45dvh, tap outside or swipe down to close).
        The Media Panels launcher (#hqlaunch) stays its own sheet and is mutually exclusive with this one. Media panels themselves are not touched.
     3. Hand status: the "Loading the hand model" line hides on the first tracker frame, or becomes a one-line retry message after 15 s.
     Not tested in a browser, on a phone or with a camera. Nothing here approves, sends or publishes. */
  var BNM={ac:null,mq:null,sheet:null,scrim:null,home:{},secs:{}},bnmFirst=false,bnmWatchT=0;
  // haptics and the contact ripple live in 37-bn-haptics.js (bnHap, loads first). This file only bridges: the scene switch and the retry error use it, and the old wsxHap routes through it.
  function bnmHap(kind){try{if(typeof bnHap!=="undefined"&&bnHap&&bnHap[kind])bnHap[kind]();}catch(e){}}
  window.HamzaHaptics=(typeof bnHap!=="undefined")?bnHap:null;
  window.addEventListener("hamza-scene",function(){bnmHap("scene");});

  /* ---------- hand status ---------- */
  function bnmHandReady(){var st=$("hstat");if(st){st.textContent="";st.style.display="none";}if(bnmWatchT){clearTimeout(bnmWatchT);bnmWatchT=0;}}
  /* 25 Nov 2026: the old watchdog fired after a flat 15 s, which a first start over the funnel (9.5 MB engine + 7.8 MB model) can exceed while everything is still loading, and it never said which step was slow.
     Now it polls: it gives up only when the tracker has made no progress for 30 s (or 150 s in all), and the message names the step it stopped at. hands.js reports the step and progress itself. */
  /* 25 Nov 2026 (Windows Chrome over the online door: "stopped at: wasm (hand engine)" while the engine was still arriving, then the real error under it):
     there is no limit on the total time any more, only on time without progress: 30 s during the downloads, 75 s while the model starts (Step 5 has no
     progress of its own and its two tries take up to 65 s). When the tracker has already reported its own error, that line stays: it says more. */
  function bnmHandWatch(){if(bnmWatchT)clearTimeout(bnmWatchT);var t0=Date.now();
    (function tick(){bnmWatchT=setTimeout(function(){bnmWatchT=0;if(bnmFirst||!HANDS||HANDS.error)return;
      var idle=Date.now()-(HANDS.progressAt||t0),lim=/model init|first detect/.test(HANDS.step||"")?75000:30000;if(idle<lim){tick();return;}
      var st=$("hstat"),step=HANDS.step||"unknown";if(st){st.style.display="block";st.textContent=L("The camera or hand model did not start. It stopped at: "+step+". Tap Camera to try again.","الكاميرا أو موديل اليد مابدأوش. وقفت عند: "+step+". دوس على الكاميرا تاني.");}try{bnmHap("error");}catch(e){}},1000);})();}

  /* ---------- mobile sheet ---------- */
  var BNM_CSS="@media (max-width:768px){"+
    "html body #wsA{flex-wrap:nowrap!important;gap:6px!important;max-width:calc(100vw - 24px)!important}"+
    "html body #wsA #bnmMenu{display:inline-flex}"+
    "html body.wshud #hstat{top:auto!important;bottom:calc(env(safe-area-inset-bottom,0px) + var(--dockb,0px) + var(--dockh,56px) + 10px)!important;left:12px!important;right:12px!important;max-width:none!important;text-align:center}"+
    "html body.wshud #wsB{top:calc(var(--hz-safe-top,0px) + 64px)!important}"+
    "html body #hqlaunch{max-height:45dvh!important}"+
    "html body #wsS{display:none!important}html body #bnmSheet #wsS{display:flex!important;position:static!important;transform:none!important;flex-direction:row!important;gap:8px!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}"+
    "html body #wsS .tip{display:none!important}"+
    "html body #glegend{display:none!important}html body #bnmSheet #glegend{display:block!important;position:static!important;transform:none!important;opacity:1!important;visibility:visible!important;width:auto!important;max-width:none!important;max-height:none!important;border:0!important;background:none!important;box-shadow:none!important;padding:0!important}"+
    "html body #wsenv{display:none!important}html body #bnmSheet #wsenv{display:flex!important;flex-wrap:wrap;gap:8px;position:static!important;transform:none!important}"+
    "#bnmSheet{position:fixed;z-index:58;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + var(--dockb,0px) + var(--dockh,56px) + 10px);max-height:45dvh;overflow-y:auto;overscroll-behavior:contain;padding:14px;border-radius:22px;background:rgba(10,14,22,.90);border:1px solid rgba(180,221,255,.22);color:#f4f7fb;-webkit-backdrop-filter:blur(20px) saturate(145%);backdrop-filter:blur(20px) saturate(145%);box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 24px 60px rgba(0,0,0,.58);transform:translateY(18px);opacity:0;pointer-events:none;transition:transform .22s ease,opacity .22s ease}"+
    "body.bnmopen #bnmSheet{transform:none;opacity:1;pointer-events:auto}"+
    "#bnmSheet h4{margin:10px 0 8px;font:600 10.5px/1 'JetBrains Mono',monospace;letter-spacing:.16em;text-transform:uppercase;color:#89cff0}#bnmSheet h4:first-child{margin-top:0}"+
    "#bnmScrim{position:fixed;inset:0;z-index:57;display:none;background:transparent}body.bnmopen #bnmScrim{display:block}"+
    "#bnmMenu{display:none;align-items:center;justify-content:center;width:44px;height:44px;min-height:44px;padding:0;border-radius:999px;border:1px solid rgba(180,221,255,.22);background:rgba(10,14,22,.90);color:#5ee1ff;cursor:pointer}"+
    "#bnmMenu svg{width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round}#bnmMenu[aria-expanded=true]{border-color:#5ee1ff;box-shadow:0 0 0 1px rgba(94,225,255,.25),0 0 16px rgba(94,225,255,.25)}"+
    "}@media (min-width:769px){#bnmSheet,#bnmScrim,#bnmMenu{display:none!important}}";
  function bnmClose(){document.body.classList.remove("bnmopen");var b=$("bnmMenu");if(b)b.setAttribute("aria-expanded","false");}
  function bnmOpen(){var hl=$("hqlaunch");if(hl)hl.classList.remove("open");document.body.classList.add("bnmopen");var b=$("bnmMenu");if(b)b.setAttribute("aria-expanded","true");}
  function bnmIsMobile(){return !!(window.matchMedia&&window.matchMedia("(max-width:768px)").matches);}
  function bnmPlace(){var mob=bnmIsMobile();[["wsenv","w",L("Worlds","العوالم")],["wsS","s",L("Scene","المشهد")],["glegend","g",L("Gestures","الإيماءات")]].forEach(function(d){var el=$(d[0]),sec=BNM.secs[d[1]];if(!el||!sec)return;
      if(mob){if(el.parentNode!==sec){BNM.home[d[0]]={p:el.parentNode,n:el.nextSibling};sec.append(el);}}
      else if(el.parentNode===sec&&BNM.home[d[0]]&&BNM.home[d[0]].p&&BNM.home[d[0]].p.isConnected){BNM.home[d[0]].p.insertBefore(el,BNM.home[d[0]].n&&BNM.home[d[0]].n.parentNode===BNM.home[d[0]].p?BNM.home[d[0]].n:null);}});
    var heads=BNM.sheet?BNM.sheet.querySelectorAll("h4"):[];[L("Worlds","العوالم"),L("Scene","المشهد"),L("Gestures","الإيماءات")].forEach(function(t,i){if(heads[i])heads[i].textContent=t;});}
  function bnmMount(){if(true)return;   // v1.50 (Wasla): the one mobile sheet is #wsmSheet (38-ws-mobile.js). This twin is retired so two sheets never fight over #wsS and #glegend; the haptics bridge and the hand-status watchdog above stay live.
    if(!document.body)return;
    if(!$("bnmStyle")){var s=document.createElement("style");s.id="bnmStyle";s.textContent=BNM_CSS;document.head.append(s);}   // appended last, so it wins over zz-zz-system.css at equal specificity
    if(!BNM.sheet){var sh=document.createElement("div");sh.id="bnmSheet";sh.setAttribute("role","dialog");sh.setAttribute("aria-label",L("Menu","القايمة"));
      ["w","s","g"].forEach(function(k){var h=document.createElement("h4"),d=document.createElement("div");d.className="bnmsec";BNM.secs[k]=d;sh.append(h,d);});
      var sc=document.createElement("div");sc.id="bnmScrim";sc.addEventListener("pointerdown",function(ev){ev.stopPropagation();bnmClose();});
      var y0=null;sh.addEventListener("touchstart",function(e){y0=e.touches[0].clientY;},{passive:true});
      sh.addEventListener("touchend",function(e){if(y0!=null&&e.changedTouches[0].clientY-y0>60&&sh.scrollTop<=0)bnmClose();y0=null;},{passive:true});
      document.body.append(sc,sh);BNM.sheet=sh;BNM.scrim=sc;
      var hl=$("hqlaunch");if(hl&&window.MutationObserver)new MutationObserver(function(){if(hl.classList.contains("open"))bnmClose();}).observe(hl,{attributes:true,attributeFilter:["class"]});}
    var A=$("wsA");if(A&&!$("bnmMenu")){var b=document.createElement("button");b.id="bnmMenu";b.type="button";b.setAttribute("aria-label",L("Menu","القايمة"));b.setAttribute("aria-expanded","false");
      b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
      ["pointerdown","mousedown","touchstart"].forEach(function(e){b.addEventListener(e,function(ev){ev.stopPropagation();},{passive:true});});
      b.addEventListener("click",function(ev){ev.stopPropagation();if(document.body.classList.contains("bnmopen"))bnmClose();else bnmOpen();});A.append(b);}
    bnmPlace();}
  document.addEventListener("keydown",function(ev){if(ev.key==="Escape")bnmClose();});
  (function(){function go(){try{bnmMount();}catch(e){}setInterval(function(){try{bnmMount();}catch(e){}},1000);}
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else setTimeout(go,0);})();

/* 37-ws-haptics.js */
  /* ================= v1.50 WS HAPTICS ADAPTER (Wasla, 19 Nov 2026) =================
     The haptics utility is Banna's bnHap (37-bn-haptics.js): vibrate patterns tap 8, pinch 14, scene [10,24,14], error [20,30,20]; a Web Audio sub-thump (140 to 60 Hz)
     plus a 1.8 kHz micro-click for iPhone and desktop; both silenced by the HUD mute. This file does not build a second one. It only
       1. exposes it as window.haptics, and the old wsxHap (32-ws-hud.js) and mpBuzz (33-media-panels.js) route through it, so a hand pinch, a tap and a panel button feel the same;
       2. wshShimmer(el): the brief glass-edge shimmer (class wsm-sh, 340 ms) on the control a hand pinch pressed. Pointer presses get it from 38-ws-mobile.js.
     Feedback only. Nothing here approves, sends or publishes. */
  try{window.haptics=(typeof bnHap!=="undefined")?bnHap:null;}catch(e){}
  function wshShimmer(el){try{var c=el&&el.closest?el.closest("button,[role=tab],[role=menuitem],.wssb,.wsp"):null;if(!c||c.disabled)return;
      c.classList.remove("wsm-sh");void c.offsetWidth;c.classList.add("wsm-sh");setTimeout(function(){c.classList.remove("wsm-sh");},340);}catch(e){}}

/* 38-ws-mobile.js */
  /* ================= v1.50 WS MOBILE RAIL + BOTTOM SHEETS (Wasla, 19 Nov 2026, Tarek's zero-stop prompt) =================
     At 768px and below the HUD is two single rows (top rail, bottom command bar) and ONE bottom sheet that is closed by default.
     The sheet has four mutually exclusive panels: Scenes (the 4-icon #wsS, never beside a text twin), Worlds (UNMADE, El Batron and the rest),
     Gestures (#glegend) and Media Panels (#mpl chips). Max height 45dvh, scrolls, closes on a tap outside, a swipe down, Esc or the Menu button.
     Real DOM buttons throughout, so the hand pinch-click and voice-driven clicks reach them. Worlds are proxy buttons that click the real pills,
     so 32-ws-hud.js keeps ownership of #wsenv and #wscore. Banna's bnHap (37-bn-haptics.js) gives the tap, scene-switch and dismiss feedback.
     Reach by API: WsMobile.open("scenes"|"worlds"|"gestures"|"media"), WsMobile.close(). Nothing here approves, sends or publishes.
     Browser-smoke-tested; physical-device validation is still required. */
  var WSM={mq:null,sheet:null,menu:null,tab:"",open:false,panels:{},tabs:{},home:{},t0:0,y0:0,lastSig:"",guideDismissed:false,
    list:[["scenes","Scenes","المشاهد"],["worlds","Worlds","العوالم"],["gestures","Gestures","الإيماءات"],["media","Channels","القنوات"]]};
  function wsmIsMobile(){return WSM.mq?WSM.mq.matches:innerWidth<=768;}
  function wsmGuideSync(){if(!wsmIsMobile()||WSM.guideDismissed)return;var seen=false;try{seen=localStorage.getItem("cerebro.mobile.guide.v1")==="1";}catch(e){}
    if(!seen)document.body.classList.add("wsguide");}
  function wsmGuideDismiss(){if(!document.body.classList.contains("wsguide"))return;WSM.guideDismissed=true;document.body.classList.remove("wsguide");try{localStorage.setItem("cerebro.mobile.guide.v1","1");}catch(e){}}
  function wsmEl(t,c,tx){var e=document.createElement(t);if(c)e.className=c;if(tx!=null)e.textContent=tx;return e;}
  function wsmHap(k){try{if(typeof bnHap!=="undefined"&&bnHap&&bnHap[k])bnHap[k]();}catch(e){}}
  function wsmToast(text){
    if(!wsmIsMobile())return;
    var e=$("wsmToast");if(!e){e=document.createElement("div");e.id="wsmToast";e.setAttribute("role","status");e.setAttribute("aria-live","polite");document.body.append(e);}
    e.textContent=String(text||"");e.classList.add("on");clearTimeout(e._t);e._t=setTimeout(function(){e.classList.remove("on");},2500);
  }
  function wsmClearSurface(kind){
    if(!wsmIsMobile())return;
    try{if(kind!=="menu"&&WSM.open)wsmClose();}catch(e){}
    try{var eh=$("envph");if(eh&&kind!=="environment")eh.classList.remove("show");}catch(e){}
    try{var ehud=$("envhud");if(ehud&&kind!=="environment")ehud.classList.remove("show");}catch(e){}
    try{if(kind!=="handoff"&&$("wsB")){$("wsB").classList.remove("new");$("wsB").classList.add("min");var bc=$("wsB").querySelector(".wsbc");if(bc)bc.remove();}}catch(e){}
    try{if(kind!=="media"){MPDEF.forEach(function(d){if(MP[d.id]&&MP[d.id].open)mpOpen(d.id,false);});}}catch(e){}
    try{if(kind!=="studio"&&$("envhud")){$("envhud").classList.remove("show");}}catch(e){}
  }
  window.WsmToast=wsmToast;
  function wsmBuild(){
    if(WSM.sheet||!document.body)return;
    var s=wsmEl("div");s.id="wsmSheet";s.setAttribute("role","dialog");s.setAttribute("aria-label",L("Menu","القائمة"));
    var h=wsmEl("div","wsmh");h.append(wsmEl("i","wsmg"));s.append(h);
    var tb=wsmEl("div","wsmt");tb.setAttribute("role","tablist");
    WSM.list.forEach(function(x){var b=wsmEl("button","",L(x[1],x[2]));b.type="button";b.setAttribute("role","tab");b.setAttribute("data-t",x[0]);b.setAttribute("aria-selected","false");
      b.onclick=function(ev){ev.stopPropagation();wsmOpen(x[0]);wsmHap("tap");};tb.append(b);WSM.tabs[x[0]]=b;});
    s.append(tb);
    var body=wsmEl("div","wsmb");s.append(body);
    WSM.list.forEach(function(x){var p=wsmEl("div","wsmp");p.setAttribute("data-p",x[0]);p.setAttribute("role","tabpanel");body.append(p);WSM.panels[x[0]]=p;});
    // language and full screen: proxies for the real controls (they stay in Zone A on desktop)
    var ft=wsmEl("div","wsmf");
    [["en","EN"],["ar","ع"]].forEach(function(l){var b=wsmEl("button","",l[1]);b.type="button";b.setAttribute("data-l",l[0]);b.onclick=function(ev){ev.stopPropagation();var r=document.querySelector('#langb button[data-l="'+l[0]+'"]');if(r)r.click();};ft.append(b);});
    var fb=wsmEl("button","",L("Full screen","ملء الشاشة"));fb.type="button";fb.setAttribute("data-f","1");fb.onclick=function(ev){ev.stopPropagation();var r=$("wsxfull");if(r)r.click();};ft.append(fb);
    s.append(ft);
    ["pointerdown","mousedown","touchstart","wheel"].forEach(function(e){s.addEventListener(e,function(ev){ev.stopPropagation();},{passive:true});});
    // swipe down to close (only from the top of the scroll)
    s.addEventListener("touchstart",function(e){WSM.y0=e.touches[0].clientY;WSM.t0=body.scrollTop;},{passive:true});
    s.addEventListener("touchmove",function(e){if(!WSM.open)return;var dy=e.touches[0].clientY-WSM.y0;if(dy>64&&body.scrollTop<=0&&WSM.t0<=0){wsmClose();wsmHap("error");}},{passive:true});
    document.body.append(s);WSM.sheet=s;
    var m=$("wsmMenu");
    if(!m){m=wsmEl("button");m.id="wsmMenu";m.type="button";m.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14"/></svg>';document.body.append(m);}
    m.setAttribute("aria-haspopup","dialog");m.setAttribute("aria-expanded","false");m.setAttribute("aria-controls","wsmSheet");m.setAttribute("aria-label",L("Menu","القائمة"));
    m.onclick=function(ev){ev.stopPropagation();try{userInput();}catch(e){}
      if(wsmIsMobile()){wsmHap("tap");if(WSM.open)wsmClose();else wsmOpen(WSM.tab||"scenes");}
      else if(typeof wsK==="function")wsK();};
    ["pointerdown","mousedown","touchstart"].forEach(function(e){m.addEventListener(e,function(ev){ev.stopPropagation();},{passive:true});});
    WSM.menu=m;
    document.addEventListener("pointerdown",function(e){if(!WSM.open)return;var t=e.target;if(t.closest&&(t.closest("#wsmSheet")||t.closest("#wsmMenu")))return;wsmClose();},true);
    document.addEventListener("keydown",function(e){if(e.key==="Escape"&&WSM.open)wsmClose();});
    // a scene press is a scene switch: Banna's pattern
    document.addEventListener("click",function(e){if(e.target.closest&&e.target.closest("#wsS .wssb"))wsmHap("scene");},true);
    // HUD glass shimmer on touch (pointer) for every HUD control; hand hover has its own CSS (.hz-gesture-hover)
    document.addEventListener("pointerdown",function(e){var c=e.target.closest&&e.target.closest("#wsA button,#wsA .wsp,#wsD button,#wsS .wssb,#wsmSheet button,#wsmMenu,#wsB .wsbp,#mpl button,[role=tab]");
      if(!c)return;c.classList.remove("wsm-sh");void c.offsetWidth;c.classList.add("wsm-sh");setTimeout(function(){c.classList.remove("wsm-sh");},340);},true);
    document.addEventListener("pointerdown",function(e){if(e.target.closest&&e.target.closest("#wsA button,#wsA .wsp,#wsD button,#wsmMenu"))wsmGuideDismiss();},true);
  }
  function wsmWorlds(){var p=WSM.panels.worlds;if(!p)return;var src=[];var core=$("wscore");if(core)src.push(core);var box=$("wsenv");if(box)Array.prototype.forEach.call(box.querySelectorAll("button"),function(b){src.push(b);});
    var sig=LANG+"|"+src.map(function(b){return (b.getAttribute("data-id")||"")+(b.classList.contains("on")?"*":"");}).join(",");if(sig===WSM.lastSig)return;WSM.lastSig=sig;
    p.innerHTML="";var row=wsmEl("div","wsmw");
    src.forEach(function(b){var x=wsmEl("button","wsp"+(b.classList.contains("on")?" on":""));x.type="button";x.textContent=(b.textContent||"").replace(/\s+/g," ").trim();x.setAttribute("aria-pressed",b.classList.contains("on")?"true":"false");
      x.onclick=function(ev){ev.stopPropagation();wsmHap("scene");b.click();wsmClose();};row.append(x);});
    if(!src.length)row.append(wsmEl("span","wsme",L("No worlds are loaded yet.","مفيش عوالم متحمّلة لسه.")));
    p.append(row);}
  function wsmAdopt(){
    if(!WSM.sheet)return;
    [["scenes","wsS"],["gestures","glegend"],["media","mpl"]].forEach(function(a){var e=$(a[1]);if(e&&e.parentNode!==WSM.panels[a[0]]){if(!WSM.home[a[1]])WSM.home[a[1]]=e.parentNode;WSM.panels[a[0]].append(e);}});
    wsmWorlds();}
  function wsmBidi(){
    if(!wsmIsMobile())return;
    document.querySelectorAll(".tx,.bd,.md,.wsk span,.wsme span,.envrows p,.envhud .st,#envph p,#envph b,#wsB .wsbc>.sc").forEach(function(el){
      if(!el.getAttribute("dir"))el.setAttribute("dir","auto");
      el.style.unicodeBidi="plaintext";
    });
  }
  function wsmRestore(){
    ["wsS","glegend","mpl"].forEach(function(id){var e=$(id),h=WSM.home[id]||document.body;if(e&&e.parentNode&&e.parentNode.classList&&e.parentNode.classList.contains("wsmp"))h.append(e);});}
  function wsmOpen(t){
    if(!wsmIsMobile())return;wsmBuild();wsmAdopt();
    if(!WSM.panels[t])t="scenes";
    wsmClearSurface("menu");
    try{if(typeof WSH!=="undefined"&&WSH.kopen)wsK(false);}catch(e){}   // one sheet at a time: the Workspace closes first
    WSM.tab=t;WSM.open=true;
    Object.keys(WSM.panels).forEach(function(k){var on=k===t;WSM.panels[k].classList.toggle("on",on);WSM.tabs[k].classList.toggle("on",on);WSM.tabs[k].setAttribute("aria-selected",on?"true":"false");});
    WSM.sheet.classList.add("on");document.body.classList.add("wsmopen");WSM.menu.setAttribute("aria-expanded","true");
    try{if(window.CerebroSpaceAudio)window.CerebroSpaceAudio.playDrawer();}catch(e){}
    var b=WSM.sheet.querySelector(".wsmb");if(b)b.scrollTop=0;}
  function wsmClose(){if(!WSM.sheet||!WSM.open)return;WSM.open=false;WSM.sheet.classList.remove("on");document.body.classList.remove("wsmopen");if(WSM.menu)WSM.menu.setAttribute("aria-expanded","false");try{if(window.CerebroSpaceAudio)window.CerebroSpaceAudio.playDrawer();}catch(e){}}
  function wsmText(){if(!WSM.sheet)return;WSM.list.forEach(function(x){WSM.tabs[x[0]].textContent=L(x[1],x[2]);});WSM.menu.setAttribute("aria-label",L("Menu","القائمة"));WSM.sheet.setAttribute("aria-label",L("Menu","القائمة"));
    var f=WSM.sheet.querySelector('[data-f]');if(f)f.textContent=L("Full screen","ملء الشاشة");}
  function wsmSync(){try{
    wsmBidi();
    var was=document.body.classList.contains("wsm");
    if(wsmIsMobile()){wsmBuild();wsmAdopt();wsmText();if(WSM.menu)WSM.menu.setAttribute("aria-controls","wsmSheet");document.body.classList.add("wsm");wsmGuideSync();   // body.wsm gates every mobile rule in zz-zz-system.css: no sheet built, no rules
      if(WSM.open&&document.body.classList.contains("wsk"))wsmClose();}   // the Workspace opened: the sheet steps aside
    else{if(WSM.open)wsmClose();wsmRestore();if(WSM.menu){WSM.menu.setAttribute("aria-controls","wsKt");WSM.menu.setAttribute("aria-expanded",typeof WSH!=="undefined"&&WSH.kopen?"true":"false");}document.body.classList.remove("wsm","wsguide");}
    if(was!==document.body.classList.contains("wsm")){try{MPDEF.forEach(function(d){var p=MP[d.id];if(p&&p.open)mpFit(p);});}catch(e){}}   // panels re-clamp when the layout flips
  }catch(e){}}
  window.WsMobile={open:function(t){wsmOpen(String(t||"scenes").toLowerCase());return WSM.open;},close:function(){wsmClose();return true;},isOpen:function(){return WSM.open;}};
  (function(){function go(){try{WSM.mq=window.matchMedia("(max-width:768px)");}catch(e){}
      if(WSM.mq&&WSM.mq.addEventListener)WSM.mq.addEventListener("change",wsmSync);else addEventListener("resize",wsmSync);
      wsmSync();setInterval(wsmSync,1000);}
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else setTimeout(go,0);})();

/* 39-ws-cam.js */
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

/* 40-elastic.js */
  /* ================= v1.0 ELASTIC TETHER FIELD (Tarek's Master Instruction, 21 Nov 2026) =================
     Self-contained spring-physics layer. Adds a draggable spring OFFSET on top of whatever "home" position
     the rest of the stage (dir*rad+bob in 18-render-loop.js, the scene controller, the mobile/env logic) already
     computes every frame -- it never replaces that logic, so every existing animation keeps working untouched.
     Fixed 1/120s substep, semi-implicit Euler, max 4 substeps/frame, sleeps when settled, pauses on a hidden tab,
     honours prefers-reduced-motion with critical damping and no bounce. No new libraries. Toggle: Elastic.setEnabled(false).
     API: addNode, addEnvironment, addLink, remove, reset, setHome, pin, grab, release, offset, position, step, setEnabled.
     NOT done here (scope cut, flagged to 39 in the build record): the many non-agent station meshes inside each
     3D world (35-scene-controller.js's BNENV) are not wired into this network -- only the 19 agent nodes + Karsa's
     core + the three SECLINKS peer pairs are, matching the "about 20 nodes" performance budget in the instruction. */
  var ELASTIC_DT=1/120, ELASTIC_MAXSUB=4;
  window.Elastic=(function(){
    var REST={},B={},tethers=[],acc=0,enabled=true;
    var tv1=new THREE.Vector3(),tv2=new THREE.Vector3(),tv3=new THREE.Vector3();
    var reducedMode=!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches);
    try{matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change",function(e){reducedMode=e.matches;});}catch(_){}
    function R_(){return (typeof R!=="undefined"&&R)?R:6;}   // the stage's own sphere-radius global; a safe fallback if read before it exists
    function mkBody(home,mass,pinned){return{frame:false,home:home.clone(),offset:new THREE.Vector3(),vel:new THREE.Vector3(),
      mass:mass,pinned:!!pinned,grab:null,grabVel:new THREE.Vector3(),sleeping:false,sleepT:0,maxDrag:R_()*.6};}
    function addNode(id,opts){opts=opts||{};if(B[id])return;var home=opts.home?opts.home.clone():new THREE.Vector3();
      B[id]=mkBody(home,opts.mass!=null?opts.mass:1,!!opts.pinned);
      if(opts.frame)B[id].frame=true;if(opts.maxDrag)B[id].maxDrag=opts.maxDrag;
      (opts.tetherTo||[]).forEach(function(t){addLink(id,t.id,t.k)});}
    function addEnvironment(id,opts){opts=opts||{};opts.mass=opts.mass!=null?opts.mass:2;
      (opts.tetherTo||[]).forEach(function(t){t.k=t.k!=null?t.k:40});addNode(id,opts);}
    function addLink(a,b,k){
      if(!B[a]){try{console.warn("Elastic: addLink -- no body registered for \""+a+"\". Nothing invented; link skipped.")}catch(_){}return;}
      if(!B[b]){try{console.warn("Elastic: addLink -- no body registered for \""+b+"\". Nothing invented; link skipped.")}catch(_){}return;}
      tethers.push({a:a,b:b,k:k==null?60:k});   // rest length is read live from the two homes every step (a scene change re-lays the homes; a stored rest would go stale)
    }
    function remove(id){delete B[id];tethers=tethers.filter(function(t){return t.a!==id&&t.b!==id})}
    function reset(){B={};tethers=[];acc=0}
    function resetAll(){Object.keys(B).forEach(function(id){var b=B[id];b.offset.set(0,0,0);b.vel.set(0,0,0);b.grab=null;b.sleeping=false;b.sleepT=0})}
    function setHome(id,v){var b=B[id];if(!b)return;if(b.home.distanceToSquared(v)>1e-10){b.home.copy(v);b.sleeping=false;b.sleepT=0}else b.home.copy(v)}
    function pin(id,on){var b=B[id];if(b)b.pinned=!!on}
    function grab(id,target){var b=B[id];if(!b)return;var now=(window.performance||Date).now();
      if(!b.grab)b.grab={target:target.clone(),prev:target.clone(),prevT:now};else b.grab.target.copy(target);
      b.sleeping=false;b.sleepT=0}
    function release(id,vel){var b=B[id];if(!b)return;if(vel)b.vel.copy(vel);else if(b.grab)b.vel.copy(b.grabVel);b.grab=null}
    // v1.2 (Banna, 21 Nov 2026): impulse(id, vec3) kicks a body (velocity change); it wakes, springs and settles like a drag release. Used by Hamza's bounce and drag commands.
    function impulse(id,v){var b=B[id];if(!b||b.pinned)return false;b.vel.add(v);b.sleeping=false;b.sleepT=0;return true}
    function has(id){return !!B[id]}
    function offset(id){var b=B[id];return b?b.offset:null}
    function position(id){var b=B[id];if(!b)return null;return tv1.copy(b.home).add(b.offset)}
    function isSleeping(id){var b=B[id];return b?b.sleeping:true}
    function setEnabled(v){enabled=!!v;if(!enabled)resetAll()}
    function getEnabled(){return enabled}
    function subStep(dt){
      var r=R_(),maxV=r*8,ids=Object.keys(B);
      ids.forEach(function(id){var b=B[id];
        if(b.pinned){b.offset.set(0,0,0);b.vel.set(0,0,0);b.sleeping=true;return}
        if(b.grab){
          var now=(window.performance||Date).now(),dtg=Math.max(1,now-b.grab.prevT)/1000;
          tv2.copy(b.grab.target).sub(b.grab.prev).multiplyScalar(1/dtg);b.grabVel.copy(tv2);
          b.grab.prev.copy(b.grab.target);b.grab.prevT=now;
          tv3.copy(b.grab.target).sub(b.home);var len=tv3.length();if(len>b.maxDrag)tv3.multiplyScalar(b.maxDrag/len);
          var k=90,d=reducedMode?.55:.85;
          b.vel.x=(b.vel.x+(tv3.x-b.offset.x)*k*dt)*Math.pow(d,dt*60);
          b.vel.y=(b.vel.y+(tv3.y-b.offset.y)*k*dt)*Math.pow(d,dt*60);
          b.vel.z=(b.vel.z+(tv3.z-b.offset.z)*k*dt)*Math.pow(d,dt*60);
          b.sleeping=false;b.sleepT=0;
        }else if(!b.sleeping){
          var k2=40,zeta=reducedMode?1:.7,c=2*zeta*Math.sqrt(k2*b.mass);
          b.vel.x+=(-b.offset.x*k2-c*b.vel.x)/b.mass*dt;
          b.vel.y+=(-b.offset.y*k2-c*b.vel.y)/b.mass*dt;
          b.vel.z+=(-b.offset.z*k2-c*b.vel.z)/b.mass*dt;
        }
      });
      tethers.forEach(function(t){
        var A=B[t.a],Bb=B[t.b];if(!A||!Bb||A.pinned&&Bb.pinned)return;
        // a "frame" body (the Core) is the origin the others are measured from: its own drag moves the whole network rigidly in the render loop,
        // so the tether sees it with zero offset and the nodes keep their even spacing around it
        var rest=A.home.distanceTo(Bb.home);
        tv1.copy(A.home).add(A.offset);tv2.copy(Bb.home);if(!Bb.frame)tv2.add(Bb.offset);tv3.copy(tv2).sub(tv1);
        var d=tv3.length();if(d<1e-5)return;tv3.multiplyScalar(1/d);
        var k=t.k;if(d>rest*1.5)k*=3;var f=(d-rest)*k;if(Math.abs(f)<1e-4)return;
        if(!A.pinned&&!A.grab){A.vel.addScaledVector(tv3,f/A.mass*ELASTIC_DT);A.sleeping=false;A.sleepT=0}
        if(!Bb.pinned&&!Bb.grab&&!Bb.frame){Bb.vel.addScaledVector(tv3,-f/Bb.mass*ELASTIC_DT);Bb.sleeping=false;Bb.sleepT=0}
      });
      // v1.1 LOOSE FOLLOW (Tarek 21 Nov 2026): the Core moves the network as one frame in the render loop, so on its own every node would ride rigidly.
      // Here the frame's acceleration is fed to every other body as an inertial (fictitious) force: a node lags behind the Core, then its own spring pulls it back
      // to its even slot, overshooting a little -- a loose, wavy follow, heavier bodies (worlds, mass 3) lagging more than agents (mass 1). Nothing inside the Core changes.
      var fr=B.KR;if(fr&&fr.frame){
        if(!fr.pv)fr.pv=fr.vel.clone();
        tv1.copy(fr.vel).sub(fr.pv);fr.pv.copy(fr.vel);
        if(tv1.lengthSq()>1e-12){var lf=reducedMode?0:.9;
          ids.forEach(function(id){var b=B[id];if(!b||b.frame||b.pinned||b.grab)return;
            b.vel.addScaledVector(tv1,-lf*Math.min(1.6,.55+.3*b.mass));b.sleeping=false;b.sleepT=0;});}
      }
      ids.forEach(function(id){var b=B[id];if(b.pinned||b.sleeping)return;
        b.vel.clampLength(0,maxV);b.offset.addScaledVector(b.vel,dt);
        var len=b.offset.length(),cap=b.maxDrag*1.6;if(len>cap)b.offset.multiplyScalar(cap/len);
        if(!b.grab){
          var sp=b.vel.length(),st=b.offset.length();
          if(sp<r*.002&&st<r*.002){b.sleepT+=dt;if(b.sleepT>.5){b.sleeping=true;b.offset.set(0,0,0);b.vel.set(0,0,0)}}
          else b.sleepT=0;
        }
      });
    }
    function step(dtFrame){
      if(!enabled||document.hidden)return;
      acc=Math.min(acc+Math.min(dtFrame,.2),ELASTIC_DT*ELASTIC_MAXSUB);
      var cap=(typeof PHONE_W!=="undefined"&&PHONE_W)?2:ELASTIC_MAXSUB,n=0;
      while(acc>=ELASTIC_DT&&n<cap){subStep(ELASTIC_DT);acc-=ELASTIC_DT;n++}
    }
    try{addEventListener("keydown",function(e){if(e.key!=="r"&&e.key!=="R")return;if(!e.shiftKey)return;
      var t=document.activeElement&&document.activeElement.tagName;if(/INPUT|TEXTAREA|SELECT/.test(t))return;
      resetAll();},true)}catch(_){}   // Shift+R (plain R is already bound to resetPanels in 07-agent-card.js -- locked keymap, so this does not reuse it)
    return{addNode:addNode,addEnvironment:addEnvironment,addLink:addLink,remove:remove,reset:reset,resetAll:resetAll,
      setHome:setHome,impulse:impulse,has:has,pin:pin,grab:grab,release:release,offset:offset,position:position,step:step,
      setEnabled:setEnabled,get enabled(){return enabled},isSleeping:isSleeping};
  })();
  /* v1.60 (Wasla, 25 Nov 2026): gsap.min.js exports its own easing named Elastic onto window, which replaced this spring field the moment a world loaded gsap
     (Elastic.addEnvironment is not a function, drag-settle and world rebuilds broke). The field is now fixed on window: a later write is ignored. */
  try{var wsElasticField=window.Elastic;Object.defineProperty(window,"Elastic",{configurable:false,enumerable:true,get:function(){return wsElasticField;},set:function(){}});}catch(_){}

/* 41-ws-voice-attach.js */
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
      .then(function(r){return r.json().catch(function(){return {};}).then(function(j){if(!r.ok)throw new Error(j.error||(r.status===401?"Sign-in needed":"Server answered "+r.status));return j;});})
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

/* 42-workspace-memory.js */
  /* Keep the camera position across refreshes; interaction surfaces open only on request. */
  var WSMEM={key:"cerebro.workspace.v1",day:864e5,restored:false,saved:null};
  function wsmemSnap(){var s={at:Date.now(),hzw:false,hq:[],chat:null,decide:false,refs:false,cam:null,focus:null};
    try{s.hzw=$("hzw").classList.contains("show");}catch(e){}
    try{HQ.order.forEach(function(id){var w=HQ.st[id];if(w&&w.open&&!w.min){var o=w.opts?JSON.parse(JSON.stringify(w.opts)):null;if(o)delete o.keep;s.hq.push({id:id,opts:o});}});}catch(e){}
    try{if(WSH&&WSH.on){s.chat=WSH.open||null;s.decide=!WSH.bmin;}}catch(e){}
    try{s.refs=document.body.classList.contains("refson");}catch(e){}
    try{if(GL_OK)s.cam={t:cam.tTheta,p:cam.tPhi,r:cam.tRadius,oy:orbit.rotation.y};}catch(e){}
    try{if(mode==="focus"&&focusCode)s.focus=focusCode;}catch(e){}
    return s;}
  function wsmemSave(){if(!WSMEM.restored)return;   // never overwrite the saved layout with the empty page we booted into
    try{var s=wsmemSnap(),j=JSON.stringify(s);if(j.replace(/"at":\d+/,"")!==WSMEM.saved){WSMEM.saved=j.replace(/"at":\d+/,"");localStorage.setItem(WSMEM.key,j);}}catch(e){}}
  function wsmemLoad(){try{var s=JSON.parse(localStorage.getItem(WSMEM.key)||"null");return s&&s.at&&Date.now()-s.at<WSMEM.day?s:null;}catch(e){return null;}}
  // a saved layout means Tarek is coming back, not arriving: the phone's auto tour does not hijack the view
  try{if(wsmemLoad())tourStarted=true;}catch(e){}
  function wsmemRestore(){if(WSMEM.restored)return;WSMEM.restored=true;var s=wsmemLoad();if(!s)return;
    try{if(s.cam&&GL_OK){cam.tTheta=cam.theta=s.cam.t;cam.tPhi=cam.phi=s.cam.p;cam.tRadius=cam.radius=s.cam.r;if(typeof s.cam.oy==="number")orbit.rotation.y=s.cam.oy;}}catch(e){}
  }
  // restore once the brain has said hello (agents built), or after 4 s anyway (brain offline: the layout still comes back)
  setTimeout(wsmemRestore,4000);
  setInterval(wsmemSave,1500);
  try{addEventListener("pagehide",wsmemSave);document.addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden")wsmemSave();});}catch(e){}

/* 43-live-build.js */
  /* ================= v1.5 LIVE BUILDS (Tarek, 21 Nov 2026) =================
     When Banna or Wasla change the stage, the brain builds it and sends "build_landed". No manual refresh:
     - a change only to the CSS swaps the stylesheet in place with a cache-buster: the new sheet loads first, then the old one is removed,
       so there is no reload and no flicker;
     - any other change needs the page bundle again. The page reloads by itself and comes straight back where it was (42-workspace-memory.js:
       panels, camera, chats). It never reloads during a call or text chat with Hamza, or while Tarek is typing: it waits, says the update
       is ready, and loads the moment the call ends. */
  var LB={pending:null,timer:null};
  function lbBusy(){var busy=false;try{busy=!!(HZ&&HZ.state&&HZ.state!=="off");}catch(e){}try{busy=busy||!!(HZT&&HZT.state&&HZT.state!=="off");}catch(e){}
    try{var a=document.activeElement;if(a&&/TEXTAREA|INPUT/.test(a.tagName)&&String(a.value||"").trim())busy=true;}catch(e){}return busy;}
  function lbSwapCss(v){var olds=[].slice.call(document.querySelectorAll('link[rel="stylesheet"]')).filter(function(l){return /dist\/stage\.css/.test(l.getAttribute("href")||"");});
    if(!olds.length)return;var old=olds[olds.length-1],nl=old.cloneNode();nl.setAttribute("href","dist/stage.css?v="+v);
    nl.onload=function(){olds.forEach(function(l){if(l!==nl&&l.parentNode)l.parentNode.removeChild(l);});};
    nl.onerror=function(){if(nl.parentNode)nl.parentNode.removeChild(nl);};old.parentNode.insertBefore(nl,old.nextSibling);}
  function lbReload(){try{wsmemSave();}catch(e){}location.reload();}
  function lbTry(){if(!LB.pending)return;if(lbBusy())return;LB.pending=null;clearInterval(LB.timer);LB.timer=null;
    try{toast(L("Loading the new build…","بيحمّل التحديث الجديد…"));}catch(e){}setTimeout(lbReload,900);}
  function lbOnEvent(e){if(!e||e.type!=="build_landed")return;var who=e.agent||e.code||L("The team","الفريق");
    if(e.kind==="css"){lbSwapCss(e.v||Date.now());try{toast(who+L("'s change is live.","، التعديل بقى live."));}catch(_){}return;}
    LB.pending=e;
    if(lbBusy()){try{toast(who+L("'s update is ready. It loads when you finish the call.","، التحديث جاهز. هيتحمّل لما تخلّص المكالمة."));}catch(_){}
      if(!LB.timer)LB.timer=setInterval(lbTry,2000);return;}
    lbTry();}

/* 44-stage-telemetry.js */
  /* ================= v1.5 STAGE TELEMETRY for Hamza's stage_state (Tarek, 21 Nov 2026) =================
     Hamza kept answering "nothing on the stage" because the page only reported which panels were open, and only when a panel changed.
     Now every report (23-hq-panels.js hqReport) carries a light snapshot of the 3D stage itself: the scene and camera, every agent node
     with its world position and state, every environment world with its position and size, and which worlds overlap. It is sent when
     anything in it changes (checked every 2.5 s) and at once when the brain asks for it (a stage_state call from Hamza). */
  var STT={sig:"",t:null};
  function stR(v){return Math.round(v*10)/10;}
  function stSnap(){var s={view:{},nodes:[],envs:[],overlaps:[],open:{}},V=GL_OK?new THREE.Vector3():null;
    try{s.view={scene:(typeof BNSC!=="undefined"&&BNSC.id)||null,mode:mode,focus:focusCode||null,camera_radius:stR(cam.tRadius)};}catch(e){}
    if(GL_OK){
      try{Object.keys(nodes).forEach(function(k){var n=nodes[k];if(!n)return;var o=n.group||(k==="KR"?coreGroup:null);if(!o)return;o.getWorldPosition(V);s.nodes.push({code:k,state:n.state||"idle",pos:[stR(V.x),stR(V.y),stR(V.z)]});});}catch(e){}
      try{if(envGroup){var box=new THREE.Box3(),sph=new THREE.Sphere();envGroup.children.forEach(function(g){if(!g.userData||!g.userData.envId||g.visible===false)return;
        g.getWorldPosition(V);var r=0;try{var gp=V.clone(),C=new THREE.Vector3(),SC=new THREE.Vector3();   // v1.5 real size: meshes only; a sky dome or dust cloud (> 40 units) does not count
          g.traverse(function(o){if(!o.isMesh||o.visible===false||!o.geometry)return;if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();var bs=o.geometry.boundingSphere;if(!bs)return;
            o.getWorldScale(SC);var rad=bs.radius*Math.max(SC.x,SC.y,SC.z);if(rad>40)return;o.localToWorld(C.copy(bs.center));r=Math.max(r,C.distanceTo(gp)+rad);});}catch(_){}if(!r)r=4.4;
        s.envs.push({id:g.userData.envId,name:g.userData.envName,pos:[stR(V.x),stR(V.y),stR(V.z)],radius:stR(r)});});}}catch(e){}
      for(var i=0;i<s.envs.length;i++)for(var j=i+1;j<s.envs.length;j++){var a=s.envs[i],b=s.envs[j],dx=a.pos[0]-b.pos[0],dy=a.pos[1]-b.pos[1],dz=a.pos[2]-b.pos[2],d=Math.sqrt(dx*dx+dy*dy+dz*dz),gap=d-a.radius-b.radius;
        if(gap<0)s.overlaps.push({a:a.name,b:b.name,overlap_by:stR(-gap)});}}
    try{s.open.hamza=$("hzw").classList.contains("show");}catch(e){}
    try{if(WSH&&WSH.on){s.open.agent_chat=WSH.open||null;s.open.decision_card=!WSH.bmin;}}catch(e){}
    try{s.open.references=document.body.classList.contains("refson");}catch(e){}
    return s;}
  // only a real change is reported: positions are rounded, so a slow orbit alone does not flood the brain
  setInterval(function(){try{if(document.hidden||!ws||ws.readyState!==1)return;var sn=stSnap();sn.view.camera_radius=Math.round(sn.view.camera_radius);var sig=JSON.stringify([sn.nodes.map(function(n){return n.code+n.state;}),sn.envs,sn.overlaps,sn.open,sn.view]);
    if(sig!==STT.sig){STT.sig=sig;hqReport();}}catch(e){}},2500);
  function stOnEvent(e){if(e&&e.type==="stage_state_request")try{hqReport();}catch(_){}}

/* 45-layers.js */
  /* ================= v1.5 LAYERS: nothing buries Approve / Send back (Tarek, 21 Nov 2026) =================
     The layer order is fixed in zz-zz-system.css (decision card over agent chat over Hamza over every panel). On top of that, on desktop,
     when the Hamza widget sits under the decision card or an agent chat, it slides left out of their way, and slides back when they close.
     A widget Tarek dragged himself ("moved") is never moved for him. Phones and iPad portrait show one sheet at a time, so nothing to do. */
  var LY={on:false,home:null};
  function lyRect(id){var e=$(id);if(!e)return null;try{var cs=getComputedStyle(e);if(cs.display==="none"||cs.visibility==="hidden"||+cs.opacity===0)return null;}catch(_){return null;}
    var r=e.getBoundingClientRect();return r.width>4&&r.height>4?r:null;}
  function lyHit(a,b){return !!(a&&b&&a.left<b.right-2&&a.right>b.left+2&&a.top<b.bottom-2&&a.bottom>b.top+2);}
  function lyRestore(h){if(!LY.on)return;LY.on=false;LY.home=null;h=h||$("hzw");if(!h)return;if(!h.classList.contains("moved"))h.style.left=h.style.top=h.style.right=h.style.bottom="";   // a drag by Tarek wins: his position is kept
    setTimeout(function(){if(!LY.on)h.classList.remove("lydodge");},400);}
  function lyTick(){var h=$("hzw");if(!h)return;var sheet=false;try{sheet=hzIsSheet();}catch(_){}
    if(!h.classList.contains("show")||sheet||h.classList.contains("moved"))return lyRestore(h);
    var home=LY.on?LY.home:h.getBoundingClientRect(),bl=[lyRect("wsB"),lyRect("wsChat")].filter(function(r){return lyHit(home,r);});
    if(!bl.length)return lyRestore(h);
    var left=Math.min.apply(null,bl.map(function(r){return r.left;}))-home.width-14,top=Math.max(12,Math.min(innerHeight-home.height-12,home.top));
    left=Math.max(12,left);if(!LY.on){LY.on=true;LY.home={left:home.left,top:home.top,right:home.right,bottom:home.bottom,width:home.width,height:home.height};h.classList.add("lydodge");}
    h.style.right="auto";h.style.bottom="auto";h.style.left=Math.round(left)+"px";h.style.top=Math.round(top)+"px";}
  setInterval(function(){try{lyTick();}catch(e){}},600);
  try{addEventListener("resize",function(){try{lyRestore();}catch(e){}});}catch(e){}

/* 46-env-legibility.js */
  /* ================= v1.5 OUTER WORLDS STAY LEGIBLE WHEN ZOOMED OUT (Tarek, 21 Nov 2026) =================
     A label is a sprite, so it shrinks with distance until a world's name is unreadable when Tarek pulls far back. Past the working range
     (40 units from the camera) every world's name keeps its on-screen size (up to 3.2x), and the world's glow lifts a little, so the outer
     worlds still read as places, not specks. Up close nothing changes. The frosted pill behind each name is labelSprite's own (04-holograms.js). */
  var ELV=GL_OK?new THREE.Vector3():null,EL_NEAR=40,EL_MAX=3.2;
  function elTick(){requestAnimationFrame(elTick);if(!GL_OK||!envGroup||document.hidden)return;
    try{envGroup.children.forEach(function(g){if(!g.userData||!g.userData.envId)return;g.getWorldPosition(ELV);
      var k=Math.max(1,Math.min(EL_MAX,ELV.distanceTo(camera.position)/EL_NEAR));
      var HLA=null;g.children.forEach(function(c){if(c.userData&&c.userData.hzLabelAt)HLA=c.userData.hzLabelAt;});   // a scene may park its world title (ctx.group.userData.hzLabelAt={x,y,z}) so it clears the top HUD; UNMADE does (Banna, 21 Nov 2026)
      g.children.forEach(function(c){var u=c.userData;if(!u)return;
        if(u.envLabel){var b=u.envLabel;if(HLA)c.position.set(HLA.x||0,HLA.y,HLA.z||0);c.scale.set(b.x*k,b.y*k,b.z);}
        else if(u.envGlow!=null&&c.material)c.material.opacity=Math.min(.9,u.envGlow*(1+.35*(k-1)));});});}catch(e){}}
  if(GL_OK)requestAnimationFrame(elTick);

/* 47-ws-env-cards.js */
  /* ================= v1.51 WORLD SPATIAL CARDS + RETICLE (Wasla, 21 Nov 2026) =================
     Film Studio, Wonderlab and Young and Human each get frosted-glass spatial cards (status, metrics, physics, workflow) that are tethered to the world:
     a thin SVG filament runs from the card to the world's projected position, and the selected world wears a corner-bracket reticle (cobalt/ice-cyan).
     Read-only over the stage: nothing here changes a 3D model, a camera, or an approval. The state is the agents' own (ENVCP / stepState), polled each second.
     Voice: stageShow action "env_ui" (ops select, enter, leave, next, prev, close) so the ElevenLabs layer drives it. Gesture: every control is a real button,
     so the hand pinch-click in 17-hands.js presses it; thumbs and fist behaviour are untouched. No WebGL: cards dock in a column and the tether is hidden. */
  var WSEC={ids:["eea-awards-sphere"],   /* 25 Nov 2026 Tarek removed Film Studio, Wonderlab, Young and Human and Arc Showcase */layer:null,svg:null,cards:{},sel:null,step:0,last:{},v:GL_OK?new THREE.Vector3():null,t:0};
  var WSEC_N={"eea-awards-sphere":["EEA Awards","جوائز EEA"]};
  var WSEC_B={on:{},ph:["T-2 preview","Stations","Brief to workflow"]};
  function wsecEsc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function wsecEnv(id){return (window.__envList||[]).filter(function(e){return e.id===id;})[0]||null;}
  function wsecData(id){var en=wsecEnv(id),cp=null;try{cp=window.__hamza&&__hamza.envCheckpoint?__hamza.envCheckpoint(id):null;}catch(_){}
    var wf=en?en.workflow||[]:[],states=[];try{states=(window.__hamza&&__hamza.envSteps?__hamza.envSteps(id):[])||[];}catch(_){}
    var done=0,ask=0,work=0;wf.forEach(function(w,i){var s=states[i]||"next";if(s==="done")done++;else if(s==="asking")ask++;else if(s==="working")work++;});
    var off=0;try{var o=window.Elastic&&Elastic.offset?Elastic.offset("env:"+id):null;if(o)off=Math.sqrt(o.x*o.x+o.y*o.y+o.z*o.z);}catch(_){}
    return {en:en,wf:wf,states:states,done:done,ask:ask,work:work,total:wf.length,off:off,cp:cp,live:!!(cp&&cp.steps)};}
  function wsecState(d){if(!d.total)return ["queued",L("Queued","في الطابور")];if(d.ask)return ["hold",L("Needs you","محتاجك")];if(d.work)return ["running",L("Running","شغال")];if(d.done===d.total)return ["audit",L("Ready for audit","جاهز للمراجعة")];return d.live?["queued",L("Queued","في الطابور")]:["idle",L("No brief running","مفيش شغل شغال")];}
  function wsecMount(){if(WSEC.layer||!document.body)return;var l=document.createElement("div");l.id="wsec";l.setAttribute("aria-live","polite");
    l.innerHTML='<svg id="wsecT" aria-hidden="true"></svg><div id="wsecR" aria-hidden="true"><i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i><span></span></div>';
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){l.addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});
    var chip=document.createElement("button");chip.type="button";chip.id="wsecChip";chip.setAttribute("data-op","select");l.append(chip);chip.onclick=function(ev){ev.stopPropagation();try{userInput();}catch(_){}wsecOp("showcase-arc","select");};
    document.body.append(l);WSEC.layer=l;WSEC.svg=l.querySelector("#wsecT");}
  function wsecCard(id){var c=WSEC.cards[id];if(c)return c;c=document.createElement("section");c.className="wsec-card";c.setAttribute("data-env",id);c.setAttribute("role","group");
    c.innerHTML='<header><b></b><em class="stp"></em></header><div class="mx"></div><div class="ph"></div><ol class="wf"></ol><div class="ct"></div>';
    WSEC.layer.append(c);var p=document.createElementNS("http://www.w3.org/2000/svg","path");p.setAttribute("class","tt");var dt=document.createElementNS("http://www.w3.org/2000/svg","circle");dt.setAttribute("r","3");dt.setAttribute("class","td");WSEC.svg.append(p,dt);
    WSEC.cards[id]={el:c,p:p,dt:dt,x:0,y:0,sig:""};return WSEC.cards[id];}
  function wsecName(id){var n=WSEC_N[id]||[id,id];return L(n[0],n[1]);}
  function wsecRender(id,full){var c=wsecCard(id),d=wsecData(id),st=wsecState(d),el=c.el;
    var sig=[full,Object.keys(WSEC_B.on).join(""),d.states.join(","),d.done,d.total,st[0],LANG,WSEC.step,Math.round(d.off*20)].join("|");if(c.sig===sig)return d;c.sig=sig;
    el.className="wsec-card k-"+st[0]+(full?" full":" tag")+(WSEC.sel===id?" sel":"");
    el.querySelector("b").textContent=wsecName(id);var s=el.querySelector(".stp");s.textContent=st[1];s.className="stp s-"+st[0];
    el.querySelector(".mx").innerHTML='<div><small>'+L("Steps","الخطوات")+'</small><b>'+d.done+' / '+d.total+'</b></div><div><small>'+L("Working","شغال")+'</small><b>'+d.work+'</b></div><div><small>'+L("Needs you","محتاجك")+'</small><b>'+d.ask+'</b></div>';
    var ph=el.querySelector(".ph");ph.textContent=L("Tether to Core: stretch ","الربط بالنواة: مط ")+d.off.toFixed(2)+L(" u, spring settles in about a second"," وحدة، بيرجع في حوالي ثانية");ph.style.display=full?"":"none";
    var ol=el.querySelector(".wf");ol.style.display=full?"":"none";
    if(full)ol.innerHTML=d.wf.map(function(w,i){var s2=d.states[i]||"next";return '<li class="w-'+s2+(i===WSEC.step?" cur":"")+'"><i>'+(i+1)+'</i><span><b>'+wsecEsc(w.title)+'</b><small>'+wsecEsc((w.agent?w.agent+" · ":"")+(w.detail||""))+'</small></span></li>';}).join("");
    var ex=el.querySelector(".ex");if(!ex){ex=document.createElement("div");ex.className="ex";el.insertBefore(ex,el.querySelector(".ct"));}
    if(id==="eea-awards-sphere"&&full)wsecEea(ex,d);else{ex.innerHTML="";ex.style.display="none";}
    var ct=el.querySelector(".ct");
    ct.innerHTML=full?'<button type="button" data-op="prev" aria-label="'+L("Previous step","الخطوة اللي فاتت")+'">&lsaquo;</button><button type="button" data-op="next" aria-label="'+L("Next step","الخطوة الجاية")+'">&rsaquo;</button><button type="button" data-op="leave" class="pr">'+L("Back to stage","ارجع للمسرح")+'</button>':'<button type="button" data-op="enter" class="pr">'+L("Enter","ادخل")+'</button><button type="button" data-op="select">'+L("Select","اختار")+'</button>';
    ct.querySelectorAll("button").forEach(function(b){b.onclick=function(ev){ev.stopPropagation();try{userInput();}catch(_){}wsecOp(id,b.getAttribute("data-op"));};});
    var prev=WSEC.last[id];if(prev&&full&&d.ask>prev.ask){try{toast(wsecName(id)+L(" needs you"," محتاجك"));}catch(_){}}WSEC.last[id]={ask:d.ask};
    return d;}
  /* EEA Awards extras: simulated badge, T-2 phase rail (from the workflow's own phases), and a tap-to-build sample brief with a visible reward.
     Fictional brief, nothing is sent; the reward only says "ready for Tarek", never approved. Sound and haptic follow the stage's sound switch. */
  function wsecBeep(){try{if(soundOn&&typeof tick==="function")tick("KR");}catch(_){}try{if(soundOn&&navigator.vibrate)navigator.vibrate(12);}catch(_){}}
  function wsecEea(ex,d){var B=WSEC_B.on,n=Object.keys(B).length,labels=[L("Owner","المسؤول"),L("Draft","المسودة"),L("Human approver","المعتمد البشري")];
    var cur=d.wf[WSEC.step]||{},pi=WSEC_B.ph.indexOf(cur.phase||"");if(pi<0)pi=0;
    var sig=[n,Object.keys(B).join(),pi,LANG].join("|");if(ex.getAttribute("data-sig")===sig)return;ex.setAttribute("data-sig",sig);ex.style.display="";
    ex.innerHTML='<div class="sim">'+L("SIMULATED T-2 PREVIEW: 48 Hours to Doors","معاينة محاكاة T-2: 48 ساعة قبل الأبواب")+'</div>'+
      '<div class="rail" role="list">'+WSEC_B.ph.map(function(p,i){return '<span role="listitem" class="'+(i===pi?"on":i<pi?"dn":"")+'">'+wsecEsc(p)+'</span>';}).join("")+'</div>'+
      '<div class="bld"><small>'+L("Build a sample brief: tap each","ابني بريف تجريبي: اضغط كل واحدة")+'</small><div>'+labels.map(function(t,i){return '<button type="button" data-b="'+i+'" class="'+(B[i]?"got":"")+'" aria-pressed="'+(B[i]?"true":"false")+'">'+(B[i]?"&#10003; ":"")+t+'</button>';}).join("")+'</div>'+
      (n===3?'<p class="rw">'+L("Sample brief ready for Tarek's review. Simulated, nothing sent.","البريف التجريبي جاهز لمراجعة طارق. محاكاة، ولا حاجة اتبعتت.")+'</p>':'')+'</div>';
    ex.querySelectorAll("[data-b]").forEach(function(b){b.onclick=function(ev){ev.stopPropagation();try{userInput();}catch(_){}var k=b.getAttribute("data-b");if(WSEC_B.on[k])delete WSEC_B.on[k];else WSEC_B.on[k]=1;wsecBeep();ex.removeAttribute("data-sig");var c=WSEC.cards["eea-awards-sphere"];if(c)c.sig="";};});}
  function wsecOp(id,op){id=id||WSEC.sel||(HZORB&&HZORB.id);/* v2.0 HZORB lives in this bundle, not on window */if(WSEC.ids.indexOf(id)<0)return "No such world.";var en=wsecEnv(id);if(!en)return wsecName(id)+" is not on the stage yet.";
    if(op==="select"){WSEC.sel=id;WSEC.step=0;return wsecName(id)+" selected.";}
    if(op==="enter"){WSEC.step=0;try{hzOrbEnter(en);WSEC.sel=id;}catch(_){return "Could not fly in.";}return "Entering "+wsecName(id)+".";}
    if(op==="leave"||op==="close"){try{hzOrbLeave();}catch(_){}WSEC.sel=null;return "Back on the stage.";}
    var n=(wsecEnv(id).workflow||[]).length;if(!n)return "No steps.";
    if(op==="next")WSEC.step=(WSEC.step+1)%n;else if(op==="prev")WSEC.step=(WSEC.step-1+n)%n;else return "Unknown op "+op;
    try{window.__hamza.envPhaseOpen(id,WSEC.step+1);}catch(_){}return "Step "+(WSEC.step+1)+": "+(en.workflow[WSEC.step].title||"")+".";}
  function wsecTick(){requestAnimationFrame(wsecTick);if(document.hidden)return;WSEC.t++;if(WSEC.t%2)return;wsecMount();if(!WSEC.layer)return;
    var W=innerWidth,H=innerHeight,phone=W<640,inId=HZORB&&WSEC.ids.indexOf(HZORB.id)>=0?HZORB.id:null;
    var shown=0,rt=WSEC.layer.querySelector("#wsecR"),selPt=null;
    WSEC.ids.forEach(function(id){var en=wsecEnv(id),c=WSEC.cards[id];
      if(!en){if(c)c.el.style.display="none";return;}
      var full=inId===id,showTag=!inId;if(HZ.state!=="off"||WSEC.sel!==id||(!full&&!showTag)){if(c){c.el.style.display="none";c.p.style.display="none";c.dt.style.display="none";}return;}
      c=wsecCard(id);wsecRender(id,full);c.el.style.display="";
      var ax=W*.5,ay=H*.5,front=true;
      if(GL_OK&&en.g){en.g.getWorldPosition(WSEC.v);WSEC.v.project(camera);front=WSEC.v.z<1;ax=(WSEC.v.x*.5+.5)*W;ay=(-WSEC.v.y*.5+.5)*H;}
      var cw=c.el.offsetWidth||220,ch=c.el.offsetHeight||110,tx,ty;
      if(!GL_OK||phone&&!full){tx=12;ty=84+shown*(ch+10);}
      else if(full){tx=phone?(W-cw)/2:W-cw-18;ty=phone?H-ch-96:86;}
      else{tx=ax+28;ty=ay-ch-18;}
      tx=Math.max(8,Math.min(W-cw-8,tx));ty=Math.max(70,Math.min(H-ch-80,ty));
      if(!front&&!full){c.el.style.opacity="0";c.el.style.pointerEvents="none";}else{c.el.style.opacity="";c.el.style.pointerEvents="";}
      c.x+=(tx-c.x)*(REDUCED?1:.22);c.y+=(ty-c.y)*(REDUCED?1:.22);
      c.el.style.transform="translate3d("+c.x.toFixed(1)+"px,"+c.y.toFixed(1)+"px,0)";
      var show=GL_OK&&(front||full)&&!(phone&&!full);c.p.style.display=c.dt.style.display=show?"":"none";
      if(show){var sx=Math.max(c.x,Math.min(c.x+cw,ax)),sy=ay<c.y?c.y:(ay>c.y+ch?c.y+ch:c.y+ch/2);
        if(ax>c.x&&ax<c.x+cw&&ay>c.y&&ay<c.y+ch){c.p.style.display=c.dt.style.display="none";}
        else{var mx=(sx+ax)/2,my=(sy+ay)/2-14;c.p.setAttribute("d","M"+sx.toFixed(1)+" "+sy.toFixed(1)+" Q"+mx.toFixed(1)+" "+my.toFixed(1)+" "+ax.toFixed(1)+" "+ay.toFixed(1));c.dt.setAttribute("cx",ax.toFixed(1));c.dt.setAttribute("cy",ay.toFixed(1));}}
      if(WSEC.sel===id&&GL_OK&&(front||full))selPt=[ax,ay,full];shown++;});
    if(selPt){var sz=selPt[2]?150:84;rt.style.cssText="display:block;width:"+sz+"px;height:"+sz+"px;transform:translate3d("+(selPt[0]-sz/2).toFixed(1)+"px,"+(selPt[1]-sz/2).toFixed(1)+"px,0)";rt.querySelector("span").textContent=wsecName(WSEC.sel);}
    else rt.style.display="none";
    var ch=WSEC.layer.querySelector("#wsecChip"),has=!!wsecEnv("showcase-arc");ch.style.display=has&&!inId&&!WSEC.sel&&HZ.state==="off"?"":"none";if(has)ch.textContent=L("Select ","اختار ")+wsecName("showcase-arc");
    document.body.classList.toggle("wsec-in",!!inId);}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){requestAnimationFrame(wsecTick);});else requestAnimationFrame(wsecTick);
  /* voice and tools: the ElevenLabs layer reaches this through stageShow({action:"env_ui", op, env}) */
  function wsecVoice(p){p=p||{};var q=String(p.env||p.world||p.name||p.target||"").toLowerCase(),id=null;
    WSEC.ids.forEach(function(k){var n=WSEC_N[k];if(q&&(k===q||q.replace(/[\s_]+/g,"-")===k||n[0].toLowerCase().indexOf(q)>=0||q.indexOf(n[0].toLowerCase())>=0||n[1]===q))id=k;});
    return wsecOp(id,String(p.op||"select").toLowerCase());}
  try{window.__hamza=window.__hamza||{};window.__hamza.envUi=wsecVoice;}catch(_){}

/* 48-ws-chat-bottom.js */
  /* ================= v1.52 CHAT ALWAYS AT THE NEWEST MESSAGE (Wasla, 21 Nov 2026) =================
     Hamza chat (#hztx), workspace / Direct DM chat (#wsChat .wscb) and any [role=log] panel open pinned to the newest message and re-pin on new messages,
     on open, on tab switch and after images or links render, unless Tarek has deliberately scrolled up (more than 80px from the bottom).
     Read-only over content: only scrollTop is touched. No approval, camera or 3D code is involved. */
  var WSCB={els:[],up:new WeakMap(),seen:new WeakSet()};
  function wscbPin(el,force){if(!el)return;if(!force&&WSCB.up.get(el))return;el.scrollTop=el.scrollHeight;}
  function wscbLater(el,force){wscbPin(el,force);requestAnimationFrame(function(){wscbPin(el,force);});setTimeout(function(){wscbPin(el,force);},250);setTimeout(function(){wscbPin(el,force);},900);}
  function wscbWatch(el){if(!el||WSCB.seen.has(el))return;WSCB.seen.add(el);WSCB.up.set(el,false);
    el.addEventListener("scroll",function(){WSCB.up.set(el,el.scrollHeight-el.scrollTop-el.clientHeight>80);},{passive:true});
    new MutationObserver(function(){wscbLater(el,false);}).observe(el,{childList:true,subtree:true,characterData:true});
    el.addEventListener("load",function(){wscbPin(el,false);},true);
    wscbLater(el,true);}
  function wscbScan(){[].slice.call(document.querySelectorAll("#hztx,#wsChat .wscb,[role=log]")).forEach(wscbWatch);}
  function wscbOpen(){WSCB.up=new WeakMap();[].slice.call(document.querySelectorAll("#hztx,#wsChat .wscb,[role=log]")).forEach(function(e){WSCB.up.set(e,false);wscbWatch(e);wscbLater(e,true);});}
  function wscbInit(){wscbScan();
    new MutationObserver(function(ms){var open=false;ms.forEach(function(m){if(m.type==="attributes"){var t=m.target;if(t.nodeType===1&&t.classList&&(t.classList.contains("show")||t.classList.contains("open")||t.id==="hamza"||t.id==="hzw")&&t.querySelector&&t.querySelector("#hztx,.wscb,[role=log]"))open=true;if(t.id==="wsChat")open=true;}else wscbScan();});if(open)wscbOpen();})
      .observe(document.body,{attributes:true,attributeFilter:["class","style","hidden"],childList:true,subtree:true});
    document.addEventListener("click",function(){setTimeout(wscbOpen,60);},true);}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",wscbInit);else wscbInit();

/* 49-ws-usage-card.js */
  /* ================= v1.53 USAGE CARD (Wasla, 21 Nov 2026) =================
     Frosted-glass spatial card (status, metrics) tethered by a filament to the Core. Read-only: it never moves the camera, a model or an approval.
     Source of truth (BL note BL-1795252124579): usage = voice-call usage. The only recorded rule is the 4:00 call cap (Karsa enforces it; this card only shows it).
     No call history is recorded anywhere, so the card shows "No history recorded". Live figures are what this page observed since load (HZ.state), labelled "this page".
     Voice: stageShow action "usage_card" (ops show, hide, toggle, expand, collapse). Gesture: the toggle is a real button, so the hand pinch-click presses it.
     No WebGL: the card docks bottom-left and the tether is hidden. Reduced motion: no spring, no filament flow. */
  var WSUC={el:null,svg:null,p:null,dt:null,open:false,full:true,x:0,y:0,t:0,v:GL_OK?new THREE.Vector3():null,calls:0,total:0,since:0,prev:"off",sig:"",CAP:240};
  function wsucFmt(s){s=Math.max(0,Math.floor(s));return Math.floor(s/60)+":"+("0"+(s%60)).slice(-2);}
  function wsucMount(){if(WSUC.el||!document.body)return;var l=document.createElement("section");l.id="wsuc";l.setAttribute("role","group");l.setAttribute("aria-label","Usage");
    l.innerHTML='<svg id="wsucT" aria-hidden="true"><path class="tt"></path><circle class="td" r="3"></circle></svg><div class="cd"></div>';
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){l.querySelector(".cd").addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});
    document.body.append(l);WSUC.el=l;WSUC.svg=l.querySelector("#wsucT");WSUC.p=l.querySelector(".tt");WSUC.dt=l.querySelector(".td");WSUC.cd=l.querySelector(".cd");}
  function wsucRender(el_s,state){var st=HZ.state,cap=WSUC.CAP,k,lab;
    if(st==="off"){k=WSUC.total?"idle":"idle";lab=L("No call","مفيش مكالمة");}
    else if(st==="connecting"){k="wait";lab=L("Connecting","بيتصل");}
    else if(el_s>=cap){k="stop";lab=L("Cap reached","وصل الحد");}
    else if(el_s>=cap-30){k="wrap";lab=L("Wrap up","اقفل قريب");}
    else{k="run";lab=L("On a call","على مكالمة");}
    var pct=Math.min(100,el_s/cap*100),sig=[k,Math.floor(el_s),WSUC.calls,Math.floor(WSUC.total),WSUC.full,LANG].join("|");
    if(sig===WSUC.sig)return;WSUC.sig=sig;
    WSUC.cd.className="cd k-"+k+(WSUC.full?" full":" min");
    WSUC.cd.innerHTML='<header><b>'+L("Usage","الاستخدام")+'</b><em class="stp s-'+k+'">'+lab+'</em></header>'+
      '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="'+cap+'" aria-valuenow="'+Math.floor(el_s)+'"><i style="width:'+pct.toFixed(1)+'%"></i></div>'+
      (WSUC.full?'<div class="mx"><div><small>'+L("Call cap","حد المكالمة")+'</small><b>'+wsucFmt(cap)+'</b></div><div><small>'+L("This call","المكالمة دي")+'</small><b>'+wsucFmt(el_s)+'</b></div><div><small>'+L("Left","المتبقي")+'</small><b>'+(st==="off"?"--:--":wsucFmt(cap-el_s))+'</b></div></div>'+
      '<div class="mx two"><div><small>'+L("Calls, this page","مكالمات الصفحة")+'</small><b>'+WSUC.calls+'</b></div><div><small>'+L("Talk time, this page","وقت الكلام")+'</small><b>'+wsucFmt(WSUC.total+(st==="off"?0:el_s))+'</b></div></div>'+
      '<p class="nt">'+L("No call history is recorded. Counts start when this page loads. The cap is a rule: Karsa warns and closes the call.","مفيش سجل مكالمات. العدّ بيبدأ من تحميل الصفحة. الحد قاعدة: كارسا بينبه وبيقفل المكالمة.")+'</p>':'')+
      '<div class="ct"><button type="button" data-op="'+(WSUC.full?"collapse":"expand")+'" aria-label="'+(WSUC.full?L("Collapse usage","صغّر"):L("Expand usage","كبّر"))+'">'+(WSUC.full?L("Collapse","صغّر"):L("Expand","كبّر"))+'</button>'+
      '<button type="button" data-op="hide" aria-label="'+L("Hide usage","اخفي")+'">'+L("Hide","اخفي")+'</button></div>';
    WSUC.cd.querySelectorAll("button").forEach(function(b){b.onclick=function(ev){ev.stopPropagation();try{userInput();}catch(_){}wsucOp(b.getAttribute("data-op"));};});}
  function wsucOp(op){op=String(op||"toggle").toLowerCase();if(op!=="hide"&&op!=="close")return "Usage card is voice-agent only and stays hidden.";
    if(op==="show"||op==="open"){WSUC.open=true;}else if(op==="hide"||op==="close"){WSUC.open=false;}else if(op==="toggle")WSUC.open=!WSUC.open;
    else if(op==="expand")WSUC.full=true;else if(op==="collapse"||op==="min")WSUC.full=false;else return "Unknown op "+op;
    if(op==="show"||op==="open"||op==="toggle"&&WSUC.open)WSUC.full=true;WSUC.sig="";if(WSUC.el)WSUC.el.style.display=WSUC.open?"":"none";
    return WSUC.open?"Usage card shown.":"Usage card hidden.";}
  function wsucTick(){requestAnimationFrame(wsucTick);if(document.hidden)return;WSUC.t++;if(WSUC.t%2)return;wsucMount();if(!WSUC.el)return;
    var now=Date.now(),st=HZ.state;
    if(st!=="off"&&WSUC.prev==="off"){WSUC.since=now;WSUC.calls++;}
    if(st==="off"&&WSUC.prev!=="off"){WSUC.total+=Math.min(WSUC.CAP,(now-WSUC.since)/1000);}
    WSUC.prev=st;var el_s=st==="off"?0:(now-WSUC.since)/1000;
    wsucRender(el_s,st);
    if(!WSUC.open){WSUC.el.style.display="none";return;}WSUC.el.style.display="";
    var W=innerWidth,H=innerHeight,phone=W<640,cd=WSUC.cd,cw=cd.offsetWidth||236,ch=cd.offsetHeight||90,ax=W*.5,ay=H*.5,front=true;
    if(GL_OK&&coreGroup){coreGroup.getWorldPosition(WSUC.v);WSUC.v.project(camera);front=WSUC.v.z<1;ax=(WSUC.v.x*.5+.5)*W;ay=(-WSUC.v.y*.5+.5)*H;}
    var tx,ty;if(!GL_OK||phone){tx=12;ty=H-ch-96;}else{tx=ax-cw-96;ty=ay+70;}
    tx=Math.max(8,Math.min(W-cw-8,tx));ty=Math.max(70,Math.min(H-ch-80,ty));
    WSUC.x+=(tx-WSUC.x)*(REDUCED?1:.2);WSUC.y+=(ty-WSUC.y)*(REDUCED?1:.2);
    cd.style.transform="translate3d("+WSUC.x.toFixed(1)+"px,"+WSUC.y.toFixed(1)+"px,0)";
    var show=GL_OK&&front&&!phone;WSUC.p.style.display=WSUC.dt.style.display=show?"":"none";
    if(show){var sx=Math.max(WSUC.x,Math.min(WSUC.x+cw,ax)),sy=ay<WSUC.y?WSUC.y:(ay>WSUC.y+ch?WSUC.y+ch:WSUC.y+ch/2);
      if(ax>WSUC.x&&ax<WSUC.x+cw&&ay>WSUC.y&&ay<WSUC.y+ch){WSUC.p.style.display=WSUC.dt.style.display="none";}
      else{WSUC.p.setAttribute("d","M"+sx.toFixed(1)+" "+sy.toFixed(1)+" Q"+((sx+ax)/2).toFixed(1)+" "+((sy+ay)/2-14).toFixed(1)+" "+ax.toFixed(1)+" "+ay.toFixed(1));WSUC.dt.setAttribute("cx",ax.toFixed(1));WSUC.dt.setAttribute("cy",ay.toFixed(1));}}}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){requestAnimationFrame(wsucTick);});else requestAnimationFrame(wsucTick);
  try{window.__hamza=window.__hamza||{};window.__hamza.usageCard=function(p){p=p||{};return wsucOp(p.op||"toggle");};}catch(_){}

/* 50-ws-icon-labels.js */
  /* ================= v1.8 ICON LABELS (Wasla, 21 Nov 2026, Tarek: "there is no indication that this is the Hamza widget") =================
     1. The Hamza orb shows a phone-call icon, with "Call Hamza" written right beneath it ("On call" during a call). The orb still opens the
        Hamza widget, where the call starts; state colours stay: ice idle, cyan pulsing in a call, amber while Hamza speaks.
     2. Every icon-only control (menu, worlds, sound, auto-orbit, camera, full screen, attach, workspace, panel buttons) gets a plain-word
        label chip: on hover or keyboard focus on desktop, on touch for 1.4 s on phones, and on touch screens all main ones together for 7 s after
        the page loads, so a first-time visitor reads every icon once. Labels are EN plus Masri Arabic and follow the language toggle.
     Read-only over the stage: no button behaviour changes. Reduced motion: chips appear without the slide. */
  var WSIL={chip:null,coachT:0,lang:"",tips:{
      wsmMenu:["Menu","القائمة"],wsenvtoggle:["Worlds","العوالم"],wsxmute:["Sound","الصوت"],wsorbit:["Auto-orbit","دوران تلقائي"],
      handsb:["Camera mode","وضع الكاميرا"],wsxfull:["Full screen","ملء الشاشة"],wsplus:["Attach","إرفاق"],wskb:["Workspace","مساحة الشغل"],hzopen:["Call Hamza","كلّم همزة"]},
    coach:["wsmMenu","wsenvtoggle","wsxmute","wsorbit","handsb","wsxfull","wsplus","wskb"]};
  var WSIL_PHONE='<svg class="hzph" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>';
  function wsilLabel(id,el){var t=WSIL.tips[id];if(t)return L(t[0],t[1]);var a=el&&(el.getAttribute("aria-label")||el.getAttribute("title"));return a?String(a).split(/[.(]/)[0].trim():"";}
  function wsilOrb(){var b=$("hzopen");if(!b)return;
    if(!b.querySelector(".hzph"))b.insertAdjacentHTML("afterbegin",WSIL_PHONE);
    var cap=b.querySelector(".hzcap");if(!cap){cap=document.createElement("b");cap.className="hzcap";cap.setAttribute("aria-hidden","true");b.append(cap);}
    var call=b.classList.contains("call"),txt=call?(b.classList.contains("talk")?L("Hamza speaking","همزة بيتكلم"):L("On call","في مكالمة")):L("Call Hamza","كلّم همزة");
    if(cap.textContent!==txt)cap.textContent=txt;
    var al=call?L("Hamza call in progress: open the transcript","مكالمة همزة شغالة: افتح المحادثة"):L("Call Hamza: open the chat and call (V to call)","كلّم همزة: افتح الشات والمكالمة (V للمكالمة)");
    if(b.getAttribute("aria-label")!==al){b.setAttribute("aria-label",al);b.title=al;}}
  function wsilChip(){if(WSIL.chip)return WSIL.chip;var c=document.createElement("div");c.id="wsilTip";c.setAttribute("role","tooltip");document.body.append(c);WSIL.chip=c;return c;}
  function wsilPlace(chip,el,txt){var r=el.getBoundingClientRect();chip.textContent=txt;chip.style.left="0px";chip.style.top="0px";chip.classList.add("show");
    var w=chip.offsetWidth,h=chip.offsetHeight,x=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2)),y=r.bottom+6;
    if(y+h>innerHeight-8)y=r.top-h-6;chip.style.transform="translate("+Math.round(x)+"px,"+Math.round(y)+"px)";}
  function wsilShow(el){if(!el||!el.id||el.id==="hzopen")return;var t=wsilLabel(el.id,el);if(!t)return;wsilPlace(wsilChip(),el,t);}
  function wsilHide(){if(WSIL.chip)WSIL.chip.classList.remove("show");}
  function wsilTarget(e){var el=e.target&&e.target.closest?e.target.closest("button,[role=button]"):null;if(!el)return null;
    if(WSIL.tips[el.id]||(el.classList&&el.classList.contains("mwb")))return el;return null;}
  document.addEventListener("pointerover",function(e){if(e.pointerType==="touch")return;var el=wsilTarget(e);if(el)wsilShow(el);},true);
  document.addEventListener("pointerout",function(e){if(e.pointerType==="touch")return;if(wsilTarget(e))wsilHide();},true);
  document.addEventListener("focusin",function(e){var el=wsilTarget(e);if(el)wsilShow(el);},true);
  document.addEventListener("focusout",function(){wsilHide();},true);
  document.addEventListener("pointerdown",function(e){if(e.pointerType!=="touch")return;var el=wsilTarget(e);if(!el)return;wsilShow(el);clearTimeout(WSIL.tt);WSIL.tt=setTimeout(wsilHide,1400);},true);
  // first look: every main icon names itself for 6 s
  function wsilHit(a,b){return a.x<b.x+b.w+4&&b.x<a.x+a.w+4&&a.y<b.y+b.h+3&&b.y<a.y+a.h+3;}
  function wsilCoach(){var lay=$("wsilCoach");if(!lay){lay=document.createElement("div");lay.id="wsilCoach";lay.setAttribute("aria-hidden","true");document.body.append(lay);}
    lay.innerHTML="";lay.classList.add("show");var placed=[],n=0;var cap=document.querySelector("#hzopen .hzcap");if(cap){var cr=cap.getBoundingClientRect();if(cr.width)placed.push({x:cr.left,y:cr.top,w:cr.width,h:cr.height});}
    WSIL.coach.forEach(function(id){var el=$(id);if(!el)return;if(innerWidth<600&&(id==="wsplus"||id==="wskb"))return;   // phones: the bottom row belongs to "Call Hamza"
      var r=el.getBoundingClientRect();if(r.width<8||r.bottom<0||r.top>innerHeight)return;
      var c=document.createElement("span");c.className="wsilc";c.textContent=wsilLabel(id,el);lay.append(c);var w=c.offsetWidth,h=c.offsetHeight,below=r.top<innerHeight/2;
      var box={x:Math.max(6,Math.min(innerWidth-w-6,r.left+r.width/2-w/2)),y:below?r.bottom+6:r.top-h-6,w:w,h:h};
      for(var k=0;k<4&&placed.some(function(p){return wsilHit(box,p);});k++)box.y+=below?h+4:-(h+4);   // crowded strips stack the names in rows instead of overlapping
      placed.push(box);n++;c.style.transform="translate("+Math.round(box.x)+"px,"+Math.round(box.y)+"px)";});
    if(n<3){if(!WSIL.shown&&(WSIL.tries=(WSIL.tries||0)+1)<10){lay.classList.remove("show");setTimeout(wsilCoach,1000);}else if(!WSIL.shown)lay.classList.remove("show");return;}   // the HUD may still be assembling: try again
    WSIL.shown=true;   // the HUD may still be assembling: try again
    lay.classList.add("show");clearTimeout(WSIL.coachT);WSIL.coachT=setTimeout(function(){lay.classList.remove("show");},7000);}
  setInterval(function(){try{wsilOrb();if(WSIL.lang!==LANG){var first=!WSIL.lang;WSIL.lang=LANG;if(!first)wsilCoach();}}catch(_){}},500);
  function wsilStart(){var touch=false;try{touch=matchMedia("(hover: none)").matches||innerWidth<861;}catch(_){}if(!touch){try{wsilOrb();}catch(_){}return;}   // desktop names each icon on hover and focus; touch screens get the first-look names
    setTimeout(function(){try{wsilOrb();wsilCoach();}catch(_){}},2200);}   // after the page and the HUD have landed, so the names are seen
  if(document.readyState==="complete")wsilStart();else addEventListener("load",wsilStart,{once:true});
  try{window.__hamza=window.__hamza||{};window.__hamza.iconCoach=wsilCoach;}catch(_){}

/* 51-stage-results.js */
  /* ---------- v2.0 (spec HAMZA Technical Fixes v2.0, section 2): one stage command path with honest results ----------
     Hamza's stage_show tool used to answer the moment a command was issued ("Flying to UNMADE", "Showing Karsa"), before anything
     had happened on the screen, so he narrated arrivals and cards that never came (rehearsal failures R1, R3). Now every command
     carries an envelope { requestId, stageSessionId, tourRunId, beatId } and the tool answers with ONE final status that the
     renderer itself confirmed:
       arrived        the world is active and the camera has settled (within 0.5% of its distance for 10 frames in a row),
                      or the world's arrival film is playing
       focused        the agent's node is on screen inside the safe area, camera settled
       card_visible   the card or panel is mounted, inside the viewport, opacity >= 0.9 and on top (elementsFromPoint)
       moved          the rendered camera moved the way the command asked
       done           a command with nothing to see (close, spin speed, ...): Hamza may say it is done, nothing more
       limit_reached, interrupted, timed_out, unavailable, wrong_target, duplicate
     A late, superseded or duplicate command answers with a status that tells Hamza to say nothing about it. */
  var SR={session:"stage-"+Math.random().toString(36).slice(2,10),seq:0,seen:{},order:[],active:null,userAt:0,tourRun:0,
    f:{n:0,settled:0,err:0,R:1,warp:false,film:false,filmT:0,lastWant:null,pose:null,pivot:null}};
  var SR_FZ=1,SR_BUDGET_MS=12000,SR_CARD_MS=4000,SR_SETTLE_FRAMES=10;
  function srUser(){SR.userAt=performance.now();}   // Tarek took the camera: a press or wheel on the 3D canvas, or a hand gesture (17-hands.js)
  try{var srCv=$("gl");if(srCv){srCv.addEventListener("pointerdown",srUser,true);srCv.addEventListener("wheel",srUser,{capture:true,passive:true});}}catch(_){}

  // every rendered frame (18-render-loop.js): how far the camera still is from where it wants to be, and its pose around the pivot
  function srFrame(want,look,warp,film){if(!GL_OK)return;var f=SR.f;f.n++;f.warp=!!warp;f.film=!!film;f.filmT=film?f.filmT+1:0;
    var R=Math.max(1,want.distanceTo(look)),e=camPos.distanceTo(want);
    var moving=f.lastWant?want.distanceTo(f.lastWant)>R*.0012:false;if(!f.lastWant)f.lastWant=new THREE.Vector3();f.lastWant.copy(want);
    f.R=R;f.err=e;f.settled=(!warp&&!film&&(e<R*.005||(moving&&e<R*.03)))?f.settled+1:0;   // a slowly turning target (spin, auto-orbit) is tracked, never reached exactly
    var fcs=mode!=="free"&&focusCode?(srNodePos(focusCode)):null,piv=fcs||(HZORB?HZORB.P:new THREE.Vector3());   // the focused agent first: the render loop frames it even inside a world
    var d=camera.position.clone().sub(piv),r=d.length()||1;f.pose={r:r,th:Math.atan2(d.z,d.x),ph:Math.acos(Math.max(-1,Math.min(1,d.y/r)))};f.pivot=fcs?focusCode:(HZORB?HZORB.id:"stage");
    if(f.watch){var m=camera.position.distanceTo(f.watch.from);if(m>f.watch.max)f.watch.max=m;}
    if(SR.active)interactT=0;   // a move Hamza is still waiting on is activity: the 20-second idle rule must not close its card mid-flight
    srPoll();}

  // ---------- what the renderer can prove
  function srVisible(el){if(!el||!el.isConnected)return false;var r=el.getBoundingClientRect();if(r.width<4||r.height<4)return false;
    if(r.right<=0||r.bottom<=0||r.left>=innerWidth||r.top>=innerHeight)return false;
    var op=1;for(var a=el;a&&a.nodeType===1;a=a.parentElement){var cs=getComputedStyle(a);if(cs.display==="none"||cs.visibility==="hidden")return false;op*=parseFloat(cs.opacity||"1");}
    if(op<.9)return false;
    var x=Math.max(1,Math.min(innerWidth-2,(Math.max(r.left,0)+Math.min(r.right,innerWidth))/2)),y=Math.max(1,Math.min(innerHeight-2,(Math.max(r.top,0)+Math.min(r.bottom,innerHeight))/2));
    var top=document.elementsFromPoint(x,y)[0];return !!top&&(top===el||el.contains(top));}
  function srOnScreen(P,rad){if(!GL_OK||!P)return false;var v=P.clone().project(camera);if(v.z>1)return false;
    var x=(v.x*.5+.5)*innerWidth,y=(-v.y*.5+.5)*innerHeight,phone=innerWidth<640;   // safe area: under the top bar, above the command bar
    return x>innerWidth*.06&&x<innerWidth*.94&&y>(phone?120:110)&&y<innerHeight-(phone?150:110);}
  function srNodePos(code){if(code==="KR"&&typeof coreGroup!=="undefined"&&coreGroup)return coreGroup.getWorldPosition(new THREE.Vector3());var n=nodes[code];return n&&n.group?n.group.getWorldPosition(new THREE.Vector3()):null;}
  function srSettled(){return SR.f.settled>=SR_SETTLE_FRAMES;}
  function srFilmOn(id){return !!(HZORB&&HZORB.id===id&&SR.f.film&&SR.f.filmT>=20);}   // the world's own arrival film has been running a moment
  function srAgentCard(code){return cardCode===code&&acard.classList.contains("show")?acard:null;}
  function srPanelEl(id){try{if(id==="review")return RV.el&&RV.el.classList.contains("show")?RV.el:null;}catch(_){}
    try{var k=hqName(id)||id;if(HQ.el&&HQ.el[k]&&HQ.st[k]&&HQ.st[k].open)return HQ.el[k];}catch(_){}
    try{var el=hzPanelEl(id);if(el)return el;}catch(_){}return null;}
  function srWorldName(id){var e=hzEnvList().find(function(x){return (x.id||x.name)===id;});return e?e.name:id;}
  function srInventory(){var L=hzEnvList(),built=L.filter(function(e){return e.scene;}).map(function(e){return e.name;}),plain=L.filter(function(e){return !e.scene;}).map(function(e){return e.name;});
    return {worlds_built:built.length,worlds:built,spheres_without_a_world:plain,agents:Object.keys(nodes).length,inside:HZORB?HZORB.name:null,
      say:"There are "+built.length+" built worlds on the stage right now"+(built.length?": "+built.join(", "):"")+". Use these names and this number; never a number from memory."};}

  // ---------- the plan: what final status proves this command, read before the command runs
  function srPlan(p){var act=String(p.action||"").toLowerCase(),op=String(p.op||"").toLowerCase().replace(/[\s-]+/g,"_"),t=String(p.target||p.item||p.agent||"").trim();
    var needsGL=/^(fly_to|go_to|take_me|camera|focus_agent|open_phase|phase|leave_environment|play_film|replay_film|point)$/.test(act);
    if(needsGL&&!GL_OK)return {status:"unavailable",why:"The 3D stage is not running on this screen."};
    if(act==="inventory"||act==="stage_inventory")return {status:"inventory"};
    if(act==="fly_to"||act==="go_to"||act==="take_me"){
      if(!t||/^(overview|everything|all|the whole stage|الكل)$/i.test(t))return {expect:"arrived",world:null,label:"the whole stage"};
      if(/^(core|karsa|kr|hamza|center|centre|المركز)$/i.test(t))return {expect:"focused",code:"KR",label:"Karsa at the core"};
      var c=findCode(t);if(c&&nodes[c])return {expect:"focused",code:c,label:nodes[c].agent.name};
      var en=hzFindEnv(t);if(en)return en.scene?{expect:"arrived",world:en.id||en.name,label:en.name}:{expect:"framed",world:en.id||en.name,label:en.name,P:en.g.getWorldPosition(new THREE.Vector3())};
      if(hzTeam(t))return {expect:"settled",label:t};
      return {status:"wrong_target",why:"Nothing on the stage is called "+t+"."};}
    if(act==="focus_agent"){var c2=findCode(p.agent||t);if(!c2||!nodes[c2])return {status:"wrong_target",why:"No agent called "+(p.agent||t)+"."};return {expect:"focused",code:c2,card:true,label:nodes[c2].agent.name};}
    if((act==="widget"||act==="panel")&&/^(card|agent_card)$/.test(String(p.widget||p.panel||"").toLowerCase())){
      if(/hide|close/.test(op))return {expect:"done"};var c3=findCode(p.item||p.agent);if(!c3||!nodes[c3])return {status:"wrong_target",why:"Say which agent; no agent called "+(p.item||p.agent||"(none)")+"."};
      return {expect:"card_visible",card:function(){return srAgentCard(c3);},label:nodes[c3].agent.name+"'s card",code:c3};}
    if(act==="widget"||act==="panel"||/^open_(portfolio|work|projects|insights|showreel)$/.test(act)){
      if(/^(hide|close|minimi[sz]e|list)$/.test(op))return {expect:"done"};
      var w=String(p.widget||p.panel||(/portfolio|work|projects/.test(act)?"projects":act.replace("open_",""))).toLowerCase();
      return {expect:"card_visible",card:function(){return srPanelEl(w);},label:"the "+w+" panel",soft:true};}
    var MOVES=/^(orbit_|zoom_|dolly_|truck_|crane_|pedestal_|tilt_|pan_|spin_around$|spin$|bounce|drag$|happy_bounce$|take_all$|show_off$|show_ui$|overview$|reset$|wide|close_?up|medium|high_angle$|low_angle$|birds_eye$|worms_eye$|eye_level$)/;
    if(act==="camera"){var cop=String(p.op||p.item||"").toLowerCase().replace(/[\s-]+/g,"_");return MOVES.test(cop)?{expect:"moved",op:cop,label:"the camera"}:{expect:"done"};}
    if(MOVES.test(act))return {expect:"moved",op:act,label:"the camera"};
    if(act==="open_phase"||act==="phase")return {expect:"card_visible",card:function(){var el=$("envph");return el&&el.classList.contains("show")?el:null;},label:"the station"};
    if(act==="leave_environment")return HZORB?{expect:"arrived",world:null,label:"the stage"}:{status:"done",why:"Not inside a world."};
    if(act==="tour"||act==="tour_start"||act==="tour_stop")return {expect:"tour"};
    if(/^(close|reset_view|show_live|set_scene|scene|switch_scene|usage_card|usage|tweaks|tweak|env_ui|world_card|press|click|tap|scroll|point|what_is_on_screen|play_film|replay_film|stop_film)$/.test(act)||p.scene)return {expect:"done"};
    return {expect:"done"};}
  // a tour step is checked by what that stop does
  function srPlanTourStop(){var s=HZTOUR.stops&&HZTOUR.stops[HZTOUR.i];if(!s)return {expect:"arrived",world:null,label:"the stage"};
    if(s.k==="fly"){var q={action:"fly_to",target:s.to},pl=srPlan(q);if(pl.status)return {expect:"done"};return pl;}
    if(s.k==="phase")return {expect:"card_visible",card:function(){var el=$("envph");return el&&el.classList.contains("show")?el:null;},label:s.t};
    if(s.k==="panel")return {expect:"card_visible",card:function(){return srPanelEl(s.w);},label:s.t,soft:true};
    if(s.k==="overview")return {expect:"arrived",world:null,label:"the whole stage"};
    if(s.k==="showoff"||s.k==="ui")return {expect:"moved",op:"show",label:s.t};
    return {expect:"done",label:s.t};}

  // ---------- the check for one plan, every frame until it holds, fails or runs out of time
  function srCheck(w){var pl=w.plan,f=SR.f,now=performance.now();
    if(SR.userAt>w.at&&pl.expect!=="done")return {status:"interrupted",why:"Tarek moved the camera himself."};
    var lb=window.__hzLab;if(lb&&pl.world&&lb.id===pl.world&&lb.at>=w.at-50)return {status:lb.state==="opened"?"opened_tab":"held_tab"};   // v1.61: this world opens its own page in a new tab
    if(pl.expect==="arrived"){if(pl.world){if(srFilmOn(pl.world))return {status:"arrived",film:"playing"};if(HZORB&&HZORB.id===pl.world&&srSettled())return {status:"arrived"};
        if(!HZORB&&now-w.at>2500)return {status:"interrupted",why:"The camera left before reaching "+pl.label+"."};}
      else if(!HZORB&&srSettled())return {status:"arrived"};return null;}
    if(pl.expect==="framed")return srSettled()&&srOnScreen(pl.P)?{status:"arrived"}:null;
    if(pl.expect==="settled")return srSettled()&&now-w.at>800?{status:"moved"}:null;
    if(pl.expect==="focused"){if(focusCode!==pl.code&&now-w.at>600)return {status:"interrupted",why:"The camera turned to something else."};
      if(srSettled()&&srOnScreen(srNodePos(pl.code))){var r={status:"focused"};if(pl.card)r.card=srVisible(srAgentCard(pl.code))?"visible":"not_visible";return r;}return null;}
    if(pl.expect==="card_visible"){var el=pl.card&&pl.card();if(el&&srVisible(el))return {status:"card_visible"};
      if(now-w.at>(pl.soft?SR_CARD_MS:SR_CARD_MS))return {status:"timed_out",why:"The "+(pl.label||"card")+" did not come up on the screen."};return null;}
    if(pl.expect==="moved"){if(now-w.at<400)return null;var b=w.before,a=f.pose;if(!a||!b)return srSettled()?{status:"moved"}:null;
      var op=pl.op||"",dr=(a.r-b.r)/Math.max(1,b.r),dth=Math.atan2(Math.sin(a.th-b.th),Math.cos(a.th-b.th)),dph=a.ph-b.ph,big=f.watch&&f.watch.max>Math.max(.05,b.r*.01);
      var dirOk=/zoom_in|dolly_in|closer|push_in/.test(op)?dr<-.02:/zoom_out|dolly_out|further|pull_out|wide/.test(op)?dr>.02:/orbit_left/.test(op)?dth<-.03:/orbit_right/.test(op)?dth>.03:/orbit_up|crane_up|high/.test(op)?dph<-.02:/orbit_down|crane_down|low/.test(op)?dph>.02:big;
      if(srSettled()||now-w.at>3500){if(dirOk)return {status:"moved"};
        if(/zoom|dolly|orbit_up|orbit_down/.test(op)&&w.limitHit)return {status:"limit_reached",why:"The camera is already as far as it goes that way."};
        if(srSettled()&&now-w.at>1500)return w.limitHit?{status:"limit_reached",why:"The camera is already as far as it goes that way."}:{status:"timed_out",why:"The camera did not move that way."};}
      return null;}
    return {status:"done"};}
  function srPoll(){if(!SR.active)return;var w=SR.active,res=null;try{res=srCheck(w);}catch(e){res={status:"unavailable",why:"The stage could not check that: "+e.message};}
    if(!res&&performance.now()-w.at>w.budget)res={status:"timed_out",why:SR.f.film?"The arrival film is still playing.":"The stage did not confirm it in time."};
    if(res)srFinish(w,res);}
  function srFinish(w,res){if(w.done)return;w.done=true;if(SR.active===w)SR.active=null;SR.f.watch=null;w.resolve(srAnswer(w,res));}

  // ---------- the answer Hamza gets: one status, the envelope, and exactly what he may say
  function srAnswer(w,res){var pl=w.plan||{},lab=pl.label||"",st=res.status,say;
    if(st==="arrived")say=pl.world?(res.film?"You may say we are in "+lab+". Its arrival film is playing: let it play, keep your line short.":"You may now say we are in "+lab+"."):"You may say we are back on the whole stage.";
    else if(st==="opened_tab")say="It opened in its own new tab. Say it opened in a new tab and the stage stays as it is. Do not say we are inside it on the stage.";
    else if(st==="held_tab")say="The browser needs one press. A button is on the screen for Tarek to press. Say that, and do not say it opened.";
    else if(st==="focused")say="You may now talk about "+lab+"; it is on screen."+(res.card==="visible"?" Its card is open.":res.card?" Its card did not come up: do not say here is the card; explain the role in one line.":"");
    else if(st==="card_visible")say="You may now say here is "+(lab||"the card")+".";
    else if(st==="moved")say="The camera moved. You may describe it in plain words.";
    else if(st==="done")say="Done. Say only what the result says; do not describe anything else on the screen.";
    else if(st==="limit_reached")say="Say it is as far as it goes. Do not say it moved.";
    else if(st==="interrupted")say="Say nothing about this one; follow the newest request.";
    else if(st==="duplicate")say="Already handled. Say nothing new about it.";
    else if(st==="wrong_target")say="Say you could not find that on the stage, in one line. Do not claim any movement.";
    else if(st==="unavailable")say="Say the stage is not open on this screen; offer a voice-only walkthrough. Claim no movement.";
    else say="It did not show in time. Do not say it arrived or is on screen. "+(pl.expect==="card_visible"?"Say: I'll explain this one while the card loads, then give the role and one output.":"Say you are taking them there, then continue.");
    var out={status:st,requestId:w.env.requestId,stageSessionId:SR.session,tourRunId:w.env.tourRunId,beatId:w.env.beatId,
      world:HZORB?HZORB.id:"stage",node:(mode!=="free"&&focusCode)||null,card:(acard.classList.contains("show")&&cardCode)||null,say:say};
    if(res.why)out.why=res.why;if(res.film)out.film=res.film;if(res.card)out.agent_card=res.card;if(w.text)out.detail=String(w.text).slice(0,300);if(res.inventory)out.inventory=res.inventory;
    return out;}

  // ---------- the one door: Hamza's stage_show (voice and text chat) comes through here
  function stageCommand(p){p=p||{};var env={requestId:String(p.requestId||p.request_id||("rq-"+Date.now().toString(36)+"-"+(++SR.seq))),tourRunId:p.tourRunId||p.tour_run_id||(HZTOUR.stops?"tour-"+SR.tourRun:null),beatId:p.beatId!=null?p.beatId:(p.beat_id!=null?p.beat_id:null)};
    var prev=SR.seen[env.requestId];if(prev)return prev.then(function(r){var d=Object.assign({},r);d.status="duplicate";d.first_status=r.status;d.say="Already handled. Say nothing new about it.";return d;});
    var act=String(p.action||"").toLowerCase();if(act==="tour_start"||(act==="tour"&&/^(start|eea)$/.test(String(p.op||""))))SR.tourRun++;
    var w={env:env,at:performance.now(),budget:SR_BUDGET_MS,plan:srPlan(p)},pr=new Promise(function(res){w.resolve=res;});
    SR.seen[env.requestId]=pr;SR.order.push(env.requestId);while(SR.order.length>200)delete SR.seen[SR.order.shift()];
    if(SR.active&&!SR.active.done)srFinish(SR.active,{status:"interrupted",why:"A newer command replaced it."});   // only the newest command may lead to narration
    if(w.plan.status==="inventory"){w.text="";srFinish(w,{status:"done",inventory:srInventory()});var r0=pr.then(function(o){o.say=o.inventory.say;return o;});SR.seen[env.requestId]=r0;return r0;}
    if(w.plan.status){w.text=w.plan.why||"";srFinish(w,{status:w.plan.status,why:w.plan.why});return pr;}
    w.before=SR.f.pose?Object.assign({},SR.f.pose):null;var R0=cam.tRadius,O0=HZORB?HZORB.r:null,Z0=SR_FZ,M0=mode;SR.f.watch={from:GL_OK?camera.position.clone():null,max:0};if(!GL_OK)SR.f.watch=null;
    try{hzNow();}catch(_){}   // Hamza's command is activity: after 20 idle seconds the stage used to close a just-opened agent card on the next frame (the likely R1 cause)
    try{w.text=stageShow(p);}catch(e){srFinish(w,{status:"unavailable",why:"Could not do that on the stage: "+e.message});return pr;}
    if(/^Unknown /.test(String(w.text||"")))w.plan={expect:"done"},srFinish(w,{status:"wrong_target",why:String(w.text)});
    if(w.done)return pr;
    if(w.plan.expect==="tour"){if(!HZTOUR.stops){srFinish(w,{status:"done"});return pr;}w.plan=srPlanTourStop();w.env.beatId=w.env.beatId!=null?w.env.beatId:HZTOUR.i;w.env.tourRunId=w.env.tourRunId||"tour-"+SR.tourRun;}
    if(w.plan.expect==="moved"&&/zoom|dolly/.test(w.plan.op||"")){var R1=cam.tRadius,O1=HZORB?HZORB.r:null;w.limitHit=M0==="focus"?SR_FZ===Z0:(O0!=null?O1===O0:R1===R0);}
    if(w.plan.expect==="done"){srFinish(w,{status:"done"});return pr;}
    SR.active=w;if(!GL_OK)srPoll();setTimeout(function(){if(!w.done)srPoll();if(!w.done)srFinish(w,{status:"timed_out",why:"The stage did not confirm it in time."});},w.budget+250);   // a hidden tab draws no frames: the timer still answers
    return pr;}
  try{window.__hamza=window.__hamza||{};Object.assign(window.__hamza,{stageCommand:stageCommand,stageInventory:srInventory,stageVisible:srVisible,stageBudget:function(ms){SR_BUDGET_MS=Math.max(12000,Number(ms)||12000);SR_CARD_MS=Math.max(4000,SR_BUDGET_MS/3);return SR_BUDGET_MS;},stageResults:function(){return {session:SR.session,tour:{i:HZTOUR.i,run:SR.tourRun,on:!!HZTOUR.stops},active:SR.active?SR.active.env:null,settled:SR.f.settled,err:SR.f.err,R:SR.f.R,pose:SR.f.pose,pivot:SR.f.pivot};}});}catch(_){}

/* 52-mizan-card.js */
  /* ================= MIZAN read-only card (candidate, owner-only, additive) =================
     Shown inside the existing agent card only when the agent is MZ and the owner-only route answers (flag MIZAN_STAGE_VISIBLE). A 404/403
     from /api/mizan/status leaves the card exactly as it was. Text only (textContent), no inline handlers, no animation, logical CSS
     properties so it works in RTL, portrait and without WebGL. It reads solver receipts; it can change nothing. */
  (function(){
    var busy=false;
    function mk(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
    function api(p){return fetch(withT(BASE+"/api/mizan/"+p),{cache:"no-store",headers:TOKEN?{Authorization:"Bearer "+TOKEN}:{}}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();});}
    function grid(resp){   // slot grid: one row per task, cobalt blocks on the integer slots it occupies
      var w=mk("div","mzgrid"),H=0;resp.allocations.forEach(function(a){if(a.end_slot>H)H=a.end_slot;});H=Math.max(H,1);
      resp.allocations.forEach(function(a){
        var row=mk("div","mzrow"),nm=mk("span","mzn",a.task_id+" · "+a.assigned_resources.join(", ")),bar=mk("span","mzbar");
        var b=mk("i","mzblk");b.style.insetInlineStart=(a.start_slot/H*100)+"%";b.style.width=((a.end_slot-a.start_slot)/H*100)+"%";b.title="slots "+a.start_slot+"–"+a.end_slot+" · "+a.task_cost_minor+" minor";
        bar.append(b);row.append(nm,bar);w.append(row);});
      return w;}
    function render(sec,st,det){
      sec.textContent="";
      sec.append(mk("div","lbl tourhide","Solver (read-only)"));
      sec.append(mk("div","mzline","Engine: "+(st.engine&&st.engine.available?("OR-Tools "+st.engine.ortools):"not available")+" · queue "+st.queue.running+" running, "+st.queue.queued+" waiting"));
      if(!st.recent.length){sec.append(mk("div","out","No solver receipt yet in this session."));return;}
      var r=st.recent[0];
      sec.append(mk("div","mzline mz-"+(r.status==="INFEASIBLE"||r.status==="MODEL_INVALID"?"bad":r.status==="OPTIMAL"||r.status==="FEASIBLE"||r.status==="VALID"?"ok":"warn"),r.status+" · "+r.tool+" · "+r.problem_id+" · "+r.source_state));
      if(det&&det.response){var x=det.response;
        if(x.metrics)sec.append(mk("div","mzline","Cost "+x.metrics.total_cost_minor+" minor · makespan "+x.metrics.makespan_slots+" slots · changeovers "+x.metrics.total_changeovers+" · solved in "+x.solver.elapsed_ms+" ms"));
        if(x.allocations&&x.allocations.length)sec.append(grid(x));
        (x.conflicts||[]).forEach(function(c){sec.append(mk("div","mzline mz-bad",c.constraint_id+": "+c.reason));});
        (x.warnings||[]).slice(0,3).forEach(function(w){sec.append(mk("div","mzline mz-warn",w));});
        sec.append(mk("div","src","Receipt "+r.receipt_id+" · independent recheck "+x.verification.recheck_result+". A hash proves what was solved, not that it is true."));}
    }
    function paint(){
      if(busy||typeof cardCode==="undefined"||cardCode!=="MZ"||!acard||acard.querySelector("#mzsec"))return;busy=true;
      api("status").then(function(st){
        var sec=mk("div","mzsec");sec.id="mzsec";acard.append(sec);render(sec,st,null);
        if(st.recent.length)return api("receipt?id="+encodeURIComponent(st.recent[0].receipt_id)).then(function(d){render(sec,st,d);}).catch(function(){});
      }).catch(function(){}).then(function(){busy=false;});
    }
    try{new MutationObserver(function(){paint();}).observe($("acard"),{childList:true});}catch(e){}
  })();

/* 52-ws-chroma.js */
  /* ================= v1.52 WS CHROMA: every world its own colour, tether style and HUD accent (Tarek, 23 Nov 2026) =================
     One table, wsSigOf(id). El Batron Talent is LOCKED: it has no entry, so every function below returns null / does nothing for it and its palette and tether stay as they were.
     Function declarations only (hoisted), so 16-world.js can call them before this file's turn in the join order.
     Palette note: Tarek's live prompt asks for gold, emerald, violet and magenta. The locked palette bans them; per the Founder Velocity Rule they are built and
     flagged on the Decision Card (scripts/ui-guard.mjs runs flag-only). To revert any world, delete its row here. */
  function wsSigTable(){return {   // 25 Nov 2026 the rows for the five removed worlds are gone (Elgenerator, Film Studio, Wonderlab, Young and Human; Arc Showcase had none)
    "sphere":{name:"SPHERE Core",core:"#F59E0B",rim:"#FDE68A",fog:"#141008",style:1,alt:"#FDE68A",tether:"dual-core beam, gate pulse"},
    "unmade":{name:"UNMADE",core:"#FF5A36",rim:"#FF9E80",fog:"#160B08",style:2,alt:"#FF9E80",tether:"segmented SOP dashes"},
    "eea-awards-sphere":{name:"EEA Awards",core:"#EAB308",rim:"#FEF08A",fog:"#12110C",style:7,alt:"#F8FAFC",tether:"crystalline filament",plat:"#F8FAFC"}
  };}
  function wsSigOf(id){id=String(id||"");if(id==="eea-awards")id="eea-awards-sphere";if(id==="elbatron-talent"||id==="el-batron"||id==="elbatron")return null;var t=wsSigTable();return t[id]||null;}
  function wsSigPal(e){var s=e&&wsSigOf(e.id||e.name);return s?[s.core,s.rim]:null;}
  function wsSigHex(h){return parseInt(String(h).replace("#",""),16);}
  // cross-environment flows (core -> world routes carry the world's own colour; these carry source -> destination, blended along the Bezier)
  function wsSigFlows(){return [];}   // Tarek 24 Nov 2026: one tether per world, Core to world only; the four cross-world flows are removed (old list: young-and-human>unmade, unmade>hamza-film-studio, elgenerator>unmade, elgenerator>hamza-film-studio)
  // paint a tether mesh (the shared SR-01 fibre) in a world's signature. to = destination signature for a cross-world flow
  function wsSigTether(mesh,sig,to){if(!mesh||!sig||!mesh.material||!mesh.material.uniforms||!mesh.material.uniforms.uStyle)return;var u=mesh.material.uniforms;
    mesh.userData.bnHue=wsSigHex(sig.core);u.uColor.value.setHex(wsSigHex(sig.core));u.uColor2.value.setHex(wsSigHex((to||sig).core));u.uAlt.value.setHex(wsSigHex(sig.alt||sig.rim));
    u.uPulseColor.value.setHex(wsSigHex(sig.rim));u.uStyle.value=sig.style||0;}
  // Core -> world routes + the three cross-world flows, built in applyWorld once every world has a position
  function wsSigBuildFlows(list,group,store){try{wsSigFlows().forEach(function(p,k){var a=list.filter(function(x){return x.id===p[0];})[0],b=list.filter(function(x){return x.id===p[1];})[0];if(!a||!b)return;
      var sa=wsSigOf(p[0]),sb=wsSigOf(p[1]);if(!sa||!sb)return;var up=new THREE.Vector3(0,1.6,0),cv=bnFibreCurve(a.home.clone().add(up),b.home.clone().add(up),.04,k*2.1+.9,.16);
      var m=bnFibreMesh(cv,.05,wsSigHex(sa.core));bnTetherState(m.material,"working",wsSigHex(sa.core));m.material.uniforms.uCount.value=2;m.material.uniforms.uDim.value=.9;m.material.uniforms.uGain.value=1.1;m.material.uniforms.uCap.value=.8;
      wsSigTether(m,sa,sb);m.userData.noPick=true;m.userData.wsFlow=p[0]+">"+p[1];m.frustumCulled=false;group.add(m);store.push(m);});}catch(err){console.warn("chroma flows:",err);}}
  // recolour a loaded world scene: every blue/cyan/ice material colour is moved to the world's hue, lightness kept (a pale ice becomes a pale tint of the rim hue)
  function wsSigRecolor(root,sig){if(!root||!sig||!THREE)return;var hs=new THREE.Color(sig.core),hr=new THREE.Color(sig.rim),A={},B={};hs.getHSL(A);hr.getHSL(B);var tmp={};
    function fix(c){if(!c||!c.getHSL)return;c.getHSL(tmp);if(tmp.s<.14||tmp.h<.47||tmp.h>.72)return;var P=tmp.l>.74?B:A;c.setHSL(P.h,Math.min(1,Math.max(.35,P.s*Math.min(1,tmp.s+.2))),tmp.l);}
    function mat(m){if(!m)return;if(Array.isArray(m)){m.forEach(mat);return;}if(m.color)fix(m.color);if(m.emissive)fix(m.emissive);
      if(m.uniforms)Object.keys(m.uniforms).forEach(function(k){var v=m.uniforms[k]&&m.uniforms[k].value;if(v&&v.isColor)fix(v);});}
    root.traverse(function(o){if(o.userData&&(o.userData.wsKeep||o.userData.wsChromaSkip))return;if(o.material)mat(o.material);if(o.isLight&&o.color)fix(o.color);});}
  // the world's own backdrop: a very dark tinted shell and a faint polar grid on its floor, both in the signature's fog and rim colour
  function wsSigBackdrop(g,sig){if(!g||!sig)return;if(g.getObjectByName("wsChromaBackdrop"))return;var gp=new THREE.Group();gp.name="wsChromaBackdrop";gp.userData.noPick=true;
    var sh=new THREE.Mesh(new THREE.SphereGeometry(6.4,32,20),new THREE.MeshBasicMaterial({color:new THREE.Color(sig.fog),side:THREE.BackSide,transparent:true,opacity:.34,depthWrite:false,fog:false}));sh.userData.noPick=true;sh.renderOrder=-5;gp.add(sh);
    var gr=new THREE.PolarGridHelper(5.6,12,6,64,new THREE.Color(sig.rim),new THREE.Color(sig.core));gr.position.y=-2.4;(Array.isArray(gr.material)?gr.material:[gr.material]).forEach(function(m){m.transparent=true;m.opacity=.16;m.depthWrite=false;});gr.userData.noPick=true;gp.add(gr);g.add(gp);}
  // called from envScene once the scene's own function resolves, then swept for ten seconds as scenes build models and materials late
  function wsSigApply(g,id){var sig=wsSigOf(id);if(!sig||!g)return;wsSigBackdrop(g,sig);wsSigRecolor(g,sig);var n=0,iv=setInterval(function(){n++;try{if(!g.parent||n>12){clearInterval(iv);return;}wsSigRecolor(g,sig);}catch(_){clearInterval(iv);}},900);}
  // HUD: the page carries the active world's colours as CSS variables (no colour literals in the CSS: it reads var(--ws-env-*)), and each world pill carries its own
  function wsSigHud(cur){try{var sig=wsSigOf(cur||"sphere")||(cur?null:wsSigOf("sphere")),r=document.documentElement.style;
      if(!sig){["--ws-env-core","--ws-env-rim","--ws-env-fog"].forEach(function(k){r.removeProperty(k);});document.body.removeAttribute("data-ws-env");return;}
      r.setProperty("--ws-env-core",sig.core);r.setProperty("--ws-env-rim",sig.rim);r.setProperty("--ws-env-fog",sig.fog);document.body.setAttribute("data-ws-env",cur||"sphere");
      var pills=document.querySelectorAll("#wscore,#wsenv button");Array.prototype.forEach.call(pills,function(p){var id=p.getAttribute("data-id")||"",s=wsSigOf(id||"sphere");if(s){p.style.setProperty("--pc",s.core);p.style.setProperty("--pr",s.rim);p.classList.add("wspc");}});}catch(_){}}

/* 53-agent-avatar.js */
  /* ---------- Talking avatars in the agent direct chats (24 Nov 2026, Tarek's spec 8.5 started with the agents) ----------
     The direct chat (the 320px micro-chat, 32-ws-hud.js) shows the agent as a hologram drawn in code: an ice-to-cyan orb with a face whose
     mouth and light follow the agent's own voice. Each new reply (done, blocked, a question) is spoken aloud with captions, and the message
     history folds away behind a Transcript button. Approvals, questions and files stay visible: they are actions, not history.
     Voice: /api/tts (agent-voice.mjs), one voice per agent. Nothing is spoken while Hamza is on a call. Per viewer, kept in this browser:
     voice on or off (cerebro.av.voice) and avatar or transcript view (cerebro.av.view). window.HZFLAGS.agentAvatars=false turns it all off. */
  try{window.HZFLAGS=Object.assign({agentAvatars:true},window.HZFLAGS||{});}catch(_){}
  var AV={on:function(){try{return window.HZFLAGS.agentAvatars!==false;}catch(_){return true;}},voice:lsGet("cerebro.av.voice")!==false,view:lsGet("cerebro.av.view")||"avatar",
    plays:0,peak:0,code:null,cv:null,ctx:null,raf:0,audio:null,ac:null,an:null,buf:null,lvl:0,t0:performance.now(),blink:0,state:"idle",cap:null,say:null,run:0,last:{}};
  var AV_ICE=[180,221,255],AV_CY=[94,225,255],AV_AMB=[255,180,84],AV_RED=[255,125,134];   // locked tokens: ice, cyan, amber (needs Tarek), red (blocked)

  // the words to speak: plain sentences, no markdown, links, paths or receipt ids; long replies end with a pointer to the transcript
  function avPlain(t){var s=String(t||"");
    s=s.replace(/```[\s\S]*?```/g," ").replace(/`([^`]*)`/g,"$1").replace(/!\[[^\]]*\]\([^)]*\)/g," ").replace(/\[([^\]]+)\]\([^)]*\)/g,"$1")
      .replace(/https?:\/\/\S+/g," ").replace(/(^|\s)[\w.\-]*\/[\w.\-\/]+\.\w{1,5}\b/g," ").replace(/\b[A-Z]{2}-\d{6,}\b/g," ").replace(/^\s*\|.*\|\s*$/gm," ")
      .replace(/^#{1,6}\s*/gm,"").replace(/[*_~>#|]+/g," ").replace(/^\s*[-•]\s+/gm,"").replace(/\s+/g," ").trim();
    return s;}
  function avSpeech(t){var s=avPlain(t),max=600;if(s.length<=max)return s;var cut=s.slice(0,max),m=cut.match(/^[\s\S]*[.!?؟。](?=\s|$)/);
    return (m&&m[0].length>200?m[0]:cut.replace(/\s+\S*$/,"")+"…")+" "+L("The rest is in the transcript.","الباقي مكتوب في النص.");}
  function avSentences(s){return String(s).match(/[^.!?؟]+[.!?؟]*\s*/g)||[s];}
  function avIsAr(s){var a=(String(s).match(/[؀-ۿ]/g)||[]).length;return a>String(s).length*.25;}

  // ---------- the hologram: an orb with a face, told apart per agent by its ring (spec 6.3: one ice-to-cyan family, rings and size differ)
  function avHash(c){var h=0;for(var i=0;i<c.length;i++)h=(h*31+c.charCodeAt(i))>>>0;return h;}
  // 25 Nov 2026 (Tarek: "extremely heavy"): the loop runs only while the chat is open and the page is visible, draws about 12 frames a
  // second at rest and about 30 while speaking, and uses no canvas shadow blur (costly on the processor). Before, a closed chat kept drawing.
  function avLive(){var c=$("wsChat");return !!(AV.cv&&AV.cv.isConnected&&AV.code&&c&&c.classList.contains("show")&&!document.hidden);}
  function avDraw(now){AV.raf=0;var cv=AV.cv;if(!avLive()){return;}
    var talking=!!(AV.audio&&!AV.audio.paused),gap=talking?32:82;if(now&&AV.lastDraw&&now-AV.lastDraw<gap){AV.raf=requestAnimationFrame(avDraw);return;}AV.lastDraw=now||performance.now();AV.draws=(AV.draws||0)+1;
    var ctx=AV.ctx,dpr=Math.min(2,window.devicePixelRatio||1),W=cv.clientWidth,H=cv.clientHeight;if(!W||!H){AV.raf=requestAnimationFrame(avDraw);return;}
    if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
    var t=(performance.now()-AV.t0)/1000,lv=0;
    if(AV.an&&AV.audio&&!AV.audio.paused){AV.an.getByteTimeDomainData(AV.buf);var sum=0;for(var i=0;i<AV.buf.length;i++){var v=(AV.buf[i]-128)/128;sum+=v*v;}lv=Math.min(1,Math.sqrt(sum/AV.buf.length)*4.2);}
    else if(AV.audio&&!AV.audio.paused)lv=.35+.3*Math.abs(Math.sin(t*11))*Math.abs(Math.sin(t*3.3));   // no analyser (a browser without Web Audio): a plain talking pulse
    AV.lvl+=(lv-AV.lvl)*.35;if(AV.lvl>AV.peak)AV.peak=AV.lvl;var L0=AV.lvl;
    var st=AV.state,col=st==="asking"?AV_AMB:st==="blocked"?AV_RED:L0>.04?AV_CY:AV_ICE,rgb=function(c,a){return "rgba("+c[0]+","+c[1]+","+c[2]+","+a+")";};
    var cx=W/2,cy=H/2+2,h=avHash(AV.code),R=Math.min(W,H)*.3*(1+.03*Math.sin(t*1.6)+.06*L0);
    // halo and scan field
    var g=ctx.createRadialGradient(cx,cy,R*.2,cx,cy,R*2.1);g.addColorStop(0,rgb(col,.22+.25*L0));g.addColorStop(1,rgb(col,0));ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    // rings: count, dash and speed come from the agent code, so each agent has its own signature
    var rings=1+h%3,dash=[[],[6,5],[2,6],[14,6]][h%4];
    for(var k=0;k<rings;k++){var rr=R*(1.28+k*.2),sp=(k%2?-1:1)*(.25+((h>>(k+2))%5)*.08)*(st==="working"?2.4:1);
      ctx.save();ctx.translate(cx,cy);ctx.rotate(t*sp+k);ctx.setLineDash(dash);ctx.lineWidth=1.2;ctx.strokeStyle=rgb(col,.55-k*.14);ctx.beginPath();ctx.ellipse(0,0,rr,rr*(.92-k*.05),0,0,Math.PI*1.86);ctx.stroke();ctx.restore();}
    ctx.setLineDash([]);
    // the orb: obsidian glass with a cyan rim
    var o=ctx.createRadialGradient(cx-R*.35,cy-R*.4,R*.1,cx,cy,R);o.addColorStop(0,"rgba(20,38,50,.95)");o.addColorStop(.75,"rgba(11,22,32,.96)");o.addColorStop(1,rgb(col,.55+.3*L0));
    ctx.fillStyle=o;ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle=rgb(col,.8);ctx.stroke();
    // scanlines inside the orb
    ctx.save();ctx.beginPath();ctx.arc(cx,cy,R-1,0,Math.PI*2);ctx.clip();ctx.strokeStyle=rgb(col,.07);ctx.lineWidth=1;var off=(t*12)%4;
    for(var y=cy-R+off;y<cy+R;y+=4){ctx.beginPath();ctx.moveTo(cx-R,y);ctx.lineTo(cx+R,y);ctx.stroke();}ctx.restore();
    // eyes: they blink now and then, look a little toward the words while speaking
    if(t>AV.blink){AV.blink=t+2.5+((h+Math.floor(t))%7)*.55;}var bl=Math.max(0,1-Math.abs(AV.blink-t-.06)/.06),eh=R*.13*(1-bl*.9),ex=R*.34,ey=cy-R*.14,look=L0>.04?R*.04*Math.sin(t*1.3):0;
    ctx.fillStyle=rgb(col,.95);
    [-1,1].forEach(function(sx){ctx.fillStyle=rgb(col,.22);ctx.beginPath();ctx.ellipse(cx+sx*ex+look,ey,R*.13,Math.max(2,eh*1.7),0,0,Math.PI*2);ctx.fill();ctx.fillStyle=rgb(col,.95);ctx.beginPath();ctx.ellipse(cx+sx*ex+look,ey,R*.075,Math.max(1,eh),0,0,Math.PI*2);ctx.fill();});
    // the mouth: a line at rest, an open glowing arc with the voice
    var mw=R*.42,mo=Math.max(1.2,R*.34*L0),my=cy+R*.32;ctx.lineWidth=2;ctx.strokeStyle=rgb(col,.95);ctx.beginPath();
    if(mo<2){ctx.moveTo(cx-mw*.6,my);ctx.quadraticCurveTo(cx,my+(st==="blocked"?-3:3),cx+mw*.6,my);ctx.stroke();}
    else{ctx.moveTo(cx-mw/2,my);ctx.quadraticCurveTo(cx,my-mo*.35,cx+mw/2,my);ctx.quadraticCurveTo(cx,my+mo,cx-mw/2,my);ctx.fillStyle=rgb(col,.35+.4*L0);ctx.fill();ctx.stroke();}
    // the agent's code under the orb, in the numbers font
    ctx.fillStyle=rgb(AV_ICE,.75);ctx.font="600 10px 'JetBrains Mono',monospace";ctx.textAlign="center";ctx.fillText(AV.code,cx,cy+R*1.55+8);
    if(AV.cap&&AV.say&&AV.audio&&isFinite(AV.audio.duration)&&AV.audio.duration>0)avCaption(AV.audio.currentTime/AV.audio.duration);
    AV.raf=requestAnimationFrame(avDraw);}
  function avKick(){if(!AV.raf)AV.raf=requestAnimationFrame(avDraw);}   // one frame later: the chat may become visible right after it renders; avDraw stops by itself if not
  try{document.addEventListener("visibilitychange",function(){if(!document.hidden)avKick();});}catch(_){}

  // captions: the sentence being spoken, found by how far the audio is
  function avCaption(f){var s=AV.say;if(!s||!AV.cap)return;var parts=s.parts,tot=s.len,acc=0,i=0;for(;i<parts.length;i++){acc+=parts[i].length;if(acc/tot>=f)break;}
    i=Math.min(i,parts.length-1);if(AV.cap.dataset.i!==String(i)){AV.cap.dataset.i=String(i);AV.cap.textContent=parts[i].trim();}}
  function avShowCaption(text){if(!AV.cap)return;var ar=avIsAr(text);AV.cap.dir=ar?"rtl":"ltr";AV.cap.dataset.i="";AV.cap.textContent=text;}

  // ---------- the panel block: hologram, caption and three buttons, put in under the chat header
  function avChatRendered(box,code){if(!AV.on()||!box||!code){if(box)box.classList.remove("avmode");return;}
    var blk=box.querySelector(".wsavt");
    if(!blk){blk=document.createElement("div");blk.className="wsavt";blk.innerHTML='<canvas aria-hidden="true"></canvas><p class="cap" aria-live="polite"></p><div class="avb"><button type="button" class="avv"></button><button type="button" class="avr"></button><button type="button" class="avt"></button></div>';
      var hd=box.querySelector(".wsch");hd.parentNode.insertBefore(blk,hd.nextSibling);
      blk.querySelector(".avv").onclick=function(){AV.voice=!AV.voice;lsSet("cerebro.av.voice",AV.voice);if(!AV.voice)avStop();avButtons(box);};
      blk.querySelector(".avr").onclick=function(){avUnlock();var m=avLatest(AV.code);if(m)avSpeak(AV.code,m.t,m.how,true);};
      blk.querySelector(".avt").onclick=function(){AV.view=AV.view==="avatar"?"transcript":"avatar";lsSet("cerebro.av.view",AV.view);avButtons(box);var cb=box.querySelector(".wscb");if(cb)cb.scrollTop=cb.scrollHeight;};
      ["pointerdown","keydown"].forEach(function(ev){box.addEventListener(ev,avUnlock,true);});}
    AV.cv=blk.querySelector("canvas");AV.ctx=AV.cv.getContext("2d");AV.cap=blk.querySelector(".cap");
    var a=WSH.ag&&WSH.ag[code];AV.state=a?a.state:"idle";
    if(AV.code!==code){avStop();AV.code=code;var m=avLatest(code);avShowCaption(m?avSpeech(m.t):L("Write below to give ","اكتب تحت عشان تدي ")+wsName(code)+L(" a task."," مهمة."));}
    avButtons(box);avKick();}
  function avButtons(box){box.classList.toggle("avmode",AV.view==="avatar");var b=box.querySelector(".wsavt");if(!b)return;
    var v=b.querySelector(".avv"),r=b.querySelector(".avr"),t=b.querySelector(".avt");
    v.textContent=AV.voice?L("Voice on","الصوت شغال"):L("Voice off","الصوت مقفول");v.setAttribute("aria-pressed",AV.voice?"true":"false");v.title=L("Speak the replies aloud","اقرا الردود بصوت");
    r.textContent=L("Replay","أعد");r.title=L("Say the latest reply again","قول آخر رد تاني");
    t.textContent=AV.view==="avatar"?L("Transcript","النص"):L("Avatar","الأفاتار");t.setAttribute("aria-pressed",AV.view==="avatar"?"false":"true");t.title=L("Show or hide the full conversation","اعرض أو اخفي المحادثة كلها");}
  function avLatest(code){try{var l=wsHGet(code);for(var i=l.length-1;i>=0;i--)if(l[i].r!=="me")return l[i];}catch(_){}return null;}

  // ---------- speaking
  function avUnlock(){try{if(!AV.ac){var C=window.AudioContext||window.webkitAudioContext;if(C)AV.ac=new C();}if(AV.ac&&AV.ac.state!=="running")AV.ac.resume().catch(function(){});}catch(_){}}
  function avStop(){AV.run++;if(AV.audio){try{AV.audio.pause();}catch(_){}try{window.URL.revokeObjectURL(AV.audio.src);}catch(_){}AV.audio=null;}AV.an=null;AV.say=null;}
  // a new reply from an agent (32-ws-hud.js): spoken only if that agent's chat is open in avatar mode, the voice is on and Hamza is not on a call
  function avOnReply(code,text,how){if(!AV.on())return;var a=WSH.ag&&WSH.ag[code];if(AV.code===code)AV.state=a?a.state:AV.state;
    if(WSH.open!==code||!text)return;var key=code+"|"+String(text).length+"|"+String(text).slice(0,40);if(AV.last[code]===key)return;AV.last[code]=key;
    avSpeak(code,text,how,false);}
  function avSpeak(code,text,how,manual){var say=avSpeech(text);if(!say)return;avStop();var run=AV.run;
    AV.say={parts:avSentences(say),len:say.length||1};avShowCaption(AV.say.parts[0].trim());avKick();
    if(!AV.voice){avShowCaption(say);return;}
    if(typeof HZ!=="undefined"&&HZ.state&&HZ.state!=="off"){avShowCaption(say);return;}   // Hamza is talking: the caption only
    fetch("/api/tts",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:code,text:say})})
      .then(function(r){if(!r.ok)return r.json().catch(function(){return {};}).then(function(j){throw new Error(j.error||("voice "+r.status));});return r.blob();})
      .then(function(b){if(run!==AV.run)return;var au=new Audio();au.src=window.URL.createObjectURL(b);au.preload="auto";AV.audio=au;
        try{avUnlock();if(AV.ac){var src=AV.ac.createMediaElementSource(au),an=AV.ac.createAnalyser();an.fftSize=512;src.connect(an);an.connect(AV.ac.destination);AV.an=an;AV.buf=new Uint8Array(an.fftSize);}}catch(_){AV.an=null;}
        au.onplaying=function(){if(run===AV.run)AV.plays++;};
        au.onended=function(){if(run===AV.run){avShowCaption(say);AV.say=null;}};
        var p=au.play();if(p&&p.catch)p.catch(function(){if(run===AV.run){avShowCaption(say);if(manual)toast(L("Tap the chat once so the browser lets the agent speak.","دوس على الشات مرة عشان المتصفح يسمح للـ agent يتكلم."));}});})
      .catch(function(e){if(run!==AV.run)return;avShowCaption(say);if(manual)toast(L("The agent's voice: ","صوت الـ agent: ")+e.message);});}
  try{window.__hamza=window.__hamza||{};window.__hamza.avatar={state:function(){return {code:AV.code,voice:AV.voice,view:AV.view,speaking:!!(AV.audio&&!AV.audio.paused),draws:AV.draws||0,looping:!!AV.raf,plays:AV.plays,peak:AV.peak,level:AV.lvl,caption:AV.cap?AV.cap.textContent:null};},speech:avSpeech,open:function(c){wsChatOpen(c);}};}catch(_){}

/* 55-linked-cards.js */
  /* ---------- A world showing another world's workflow as a second set of cards (25 Nov 2026, Tarek) ----------
     UNMADE ("The Studio") keeps its own 10 stations and also shows El Generator's 14 production steps, read from elgenerator.workflow.json
     through the brain ("linked_workflows" in unmade.workflow.json, served as e.linked). The cards ride on a raised tier above the stations,
     inside the glass sphere, one arc grouped by El Generator's four phases, with a title card over the middle. Tapping a card opens that
     El Generator step (its live progress, outputs and references) without leaving the world you are in. The El Generator world stays as it is.
     This file only adds: it wraps envScene (draw the tier when a world loads) and envPicked (a linked card opens its own step). */
  var LW={sets:{},timer:0};
  var LW_R=3.6,LW_Y=3.1,LW_A0=168,LW_A1=12,LW_W=.64,LW_H=.375;   // 14 cards x 0.64 fit the 9.8-unit arc side by side, so no card hides its neighbour
  function lwEn(id){try{return hzEnvList().find(function(x){return (x.id||x.name)===id;})||null;}catch(_){return null;}}
  function lwName(id){var en=lwEn(id);return en?en.name:(id==="elgenerator"?"Elgenerator":id);}
  function lwState(id,n){try{var s=envStepState(id,n);return s||"next";}catch(_){return "next";}}
  function lwColour(st){return st==="done"?"#5ee1ff":st==="working"?"#b4ddff":st==="asking"?"#ffb454":st==="stopped"?"#ff7d86":"rgba(180,221,255,0.55)";}
  function lwKicker(set,n,w){return set.code+" "+String(n).padStart(2,"0")+(w.gate?"  ·  "+L("gate","موافقة"):"")+(w.phase?"  ·  "+w.phase:"");}
  function lwDetail(w,st){var who=w.agent||"",word={done:L("Done","خلص"),working:L("Working","شغال"),asking:L("Needs you","محتاجك"),stopped:L("Stopped","وقف"),next:""}[st]||"";return [who,word].filter(Boolean).join("  ·  ");}

  // build (or rebuild) the tier for one host world
  function lwAttach(e,g){if(!GL_OK||!g)return;var host=e.id||e.name,old=g.getObjectByName("lwCards");
    if(old){g.remove(old);old.traverse(function(o){if(o.geometry)o.geometry.dispose();if(o.material){if(o.material.map)o.material.map.dispose();o.material.dispose();}});}
    delete LW.sets[host];var list=(e.linked||[]).filter(function(x){return x&&x.workflow&&x.workflow.length;});if(!list.length)return;
    var lk=list[0],wf=lk.workflow,N=wf.length,grp=new THREE.Group();grp.name="lwCards";g.add(grp);
    var set={host:host,id:lk.id,code:(wf[0]&&wf[0].code&&lk.id==="elgenerator")?"EG":(lk.id.slice(0,2).toUpperCase()),cards:[],grp:grp,g:g};
    wf.forEach(function(w,i){var n=i+1,a=(LW_A0+(LW_A1-LW_A0)*(N>1?i/(N-1):.5))*Math.PI/180,st=lwState(lk.id,n);
      var c=envCard(w.title||("Step "+n),lwDetail(w,st),{w:LW_W,h:LW_H,kicker:lwKicker(set,n,w),kickColor:lwColour(st),edge:w.gate?"rgba(255,180,84,0.7)":lwColour(st)});
      c.position.set(Math.cos(a)*LW_R,LW_Y+(w.gate?.04:0),-Math.sin(a)*LW_R);c.lookAt(0,LW_Y,0);
      c.traverse(function(o){if(o.isLine)o.userData.noPick=true;});   // the glass outline is a line, and a ray catches lines within a whole unit: it would steal the neighbour's click
      c.userData.hzPhase={env:host,nums:[n],meta:{title:w.title,linked:lk.id}};grp.add(c);set.cards.push({m:c,n:n,w:w,st:st});});
    var tc=envCard(lwName(lk.id)+"  ·  "+N+L(" steps"," خطوة"),(lk.phases||[]).join("  ·  "),{w:1.5,h:.44,kicker:L("Production workflow","مسار الإنتاج"),kickColor:"#5ee1ff"});
    tc.position.set(0,LW_Y+.62,-LW_R-.05);tc.lookAt(0,LW_Y+.62,0);tc.userData.noPick=true;grp.add(tc);
    LW.sets[host]=set;if(!LW.timer)LW.timer=setInterval(lwRefresh,4000);}
  // live state: a card's edge and status word follow El Generator's real progress
  function lwRefresh(){Object.keys(LW.sets).forEach(function(k){var s=LW.sets[k];s.cards.forEach(function(c){var st=lwState(s.id,c.n);if(st===c.st)return;c.st=st;
    try{c.m.userData.repaint(c.w.title,lwDetail(c.w,st),{kicker:lwKicker(s,c.n,c.w),kickColor:lwColour(st),edge:c.w.gate?"rgba(255,180,84,0.7)":lwColour(st)});}catch(_){}});});}
  // open a linked step where you are: the step card of the other world, its live progress, no flight
  function lwOpen(ph){var id=ph.meta.linked,en=lwEn(id);if(!en){
      var lk=null;hzEnvList().some(function(x){(x.linked||[]).some(function(l){if(l.id===id)lk=l;return !!lk;});return !!lk;});en={id:id,name:lwName(id),workflow:lk?lk.workflow:[]};}
    envPhaseOpen(en,{nums:ph.nums,meta:{title:ph.meta.title}});}
  var lwScene0=envScene;envScene=function(e,g,pal){var r=lwScene0(e,g,pal);try{lwAttach(e,g);}catch(err){console.warn("Linked cards: "+err.message);}return r;};
  var lwPicked0=envPicked;envPicked=function(h){if(h&&h.kind==="phase"&&h.phase&&h.phase.meta&&h.phase.meta.linked){var en=lwEn(h.env);if(en&&en.scene&&(!HZORB||HZORB.id!==(en.id||en.name)))hzOrbEnter(en);lwOpen(h.phase);return;}return lwPicked0(h);};
  try{window.__hamza=window.__hamza||{};window.__hamza.linkedCards=function(host){var s=LW.sets[host];if(!s)return null;var cam=camera,cr=$("gl").getBoundingClientRect(),W=cr.width,H=cr.height;
    return {id:s.id,count:s.cards.length,groups:s.g.children.filter(function(o){return o.name==="lwCards";}).length,cards:s.cards.map(function(c){var p=c.m.position,wp=c.m.getWorldPosition(new THREE.Vector3()),v=wp.clone().project(cam);
      return {n:c.n,title:c.w.title,state:c.st,gate:!!c.w.gate,x:+p.x.toFixed(2),y:+p.y.toFixed(2),z:+p.z.toFixed(2),sx:Math.round(cr.left+(v.x*.5+.5)*W),sy:Math.round(cr.top+(-v.y*.5+.5)*H),front:v.z<1};})};};
    window.__hamza.linkedOpen=function(host,n){var s=LW.sets[host];if(!s)return "no linked cards in "+host;var c=s.cards[n-1];if(!c)return "no card "+n;envPicked({kind:"phase",env:host,phase:c.m.userData.hzPhase});return "ok";};window.__hamza.linkedRay=function(host,n){var s=LW.sets[host];if(!s)return null;var c=s.cards[n-1],v=c.m.getWorldPosition(new THREE.Vector3()).project(camera),rc=new THREE.Raycaster();rc.setFromCamera(new THREE.Vector2(v.x,v.y),camera);
      var h=envPickAt(rc);return {ndc:[+v.x.toFixed(3),+v.y.toFixed(3)],hit:h&&h.phase?h.phase.nums[0]:null,linked:h&&h.phase&&h.phase.meta?h.phase.meta.linked||null:null,env:h?h.env:null};};}catch(_){}

/* 56-ws-tweaks.js */
  /* ================= v1.60 DOUBLE-CLICK TWEAKS PANEL (Wasla, 25 Nov 2026) =================
     Double-click (or a hand double-pinch that sends a dblclick) on an object inside a world opens a frosted glass card for THAT object only,
     with a corner-bracket reticle on it. Values come from vendor/env/<id>.settings.json (handed to the scene as ctx.env.settings), edits are drafts
     (localStorage, per world), undoable, and wait for Lock. The scene may expose applySetting(id,value) to show a change at once; if it does not, the
     panel says the value is a draft only. Lock needs a real, trusted click. No gesture approves anything: Lock is never reachable by voice or the hook API.
     Voice: stageShow action "tweaks" (ops open, close, undo, set). Gesture: the panel buttons are real buttons, so the hand pinch-click presses them;
     __hamza.tweakAt(x,y) opens the panel at a screen point (the glove can call it on a double pinch). Palette: locked tokens only in pickers. No WebGL: no pick, no panel. */
  var WSTW={el:null,ret:null,env:null,target:null,draft:{},base:{},defs:{},undo:[],all:false,raf:0,locked:{}};
  var WSTW_TOK=[["Cyan","#5EE1FF"],["Ice","#B4DDFF"],["Cobalt","#3A6FB0"],["White","#F4F7FB"],["Pale","#E6F6FF"],["Sky","#89CFF0"]];
  var WSTW_RANGE={"shader.haze":[0,1.5,.05],"shader.cueSpeed":[.5,8,.1],"shader.floorRough":[0,1,.05],"shader.rimStrength":[0,2,.05],"shader.bloom":[0,1,.05],"shader.grain":[0,.035,.005],"shader.dof":[0,1,.05]};
  function wsTwKey(id){return "wstw."+id;}
  function wsTwLoad(id){try{return JSON.parse(localStorage.getItem(wsTwKey(id))||"{}");}catch(_){return {};}}
  function wsTwSave(){try{localStorage.setItem(wsTwKey(WSTW.env),JSON.stringify({draft:WSTW.draft,locked:!!WSTW.locked[WSTW.env]}));}catch(_){}}
  /* called by envScene before the scene file runs: the settings map {id:value}, with any saved draft laid over the shipped values */
  function wsTwSettings(id){return fetch(withT(BASE+"/vendor/env/"+id+".settings.json?v="+Date.now()),{cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;}).then(function(j){
      var m={},defs={};((j&&j.objects)||[]).forEach(function(o){defs[o.id]=o;m[o.id]=o.value!=null?o.value:o.default;});
      var sv=wsTwLoad(id);var d=sv.draft||{};Object.keys(d).forEach(function(k){if(k in m)m[k]=d[k];});WSTW.defs[id]=defs;WSTW.base[id]=JSON.parse(JSON.stringify(m));return m;});}
  function wsTwLive(id,v){if(id.indexOf("matobj.")===0){try{return !!wsMatApply(id,v);}catch(_){return false;}}var a=null;try{a=ENVLIVE[WSTW.env];}catch(_){}if(a&&a.applySetting){try{return !!a.applySetting(id,v);}catch(_){}}return false;}
  function wsTwCur(id){return id in WSTW.draft?WSTW.draft[id]:(WSTW.base[WSTW.env]||{})[id];}
  function wsTwSet(id,v,noUndo){if(id.indexOf("matobj.")===0)wsMatEnsureBase(id);var prev=wsTwCur(id);if(String(prev)===String(v))return false;if(!noUndo)WSTW.undo.push({id:id,v:prev,g:WSTW.grp||0});if(WSTW.undo.length>60)WSTW.undo.shift();
    var b=(WSTW.base[WSTW.env]||{})[id];if(String(b)===String(v))delete WSTW.draft[id];else WSTW.draft[id]=v;WSTW.locked[WSTW.env]=false;wsTwSave();var live=wsTwLive(id,v);WSTW.lastLive=live;wsTwRender();return live;}
  function wsTwUndo(){var u=WSTW.undo.pop();if(!u)return false;wsTwSet(u.id,u.v,true);while(u.g&&WSTW.undo.length&&WSTW.undo[WSTW.undo.length-1].g===u.g){var w=WSTW.undo.pop();wsTwSet(w.id,w.v,true);}return true;}
  function wsTwSug(id,v){var n=parseFloat(v);
    if(id==="shader.bloom"&&n>.9)return L("Bloom this high washes out text. Around 0.6 reads cleanest.","البلوم العالي بيطمّس الكلام. حوالي 0.6 أوضح.");
    if(id==="shader.grain"&&n>.03)return L("Grain above 0.03 starts to read as noise. 0.02 is the shipped look.","الحبيبات فوق 0.03 بتبان تشويش. 0.02 هو الأصلي.");
    if(id==="shader.floorRough"&&n>.8)return L("A very rough floor loses the reflections of the light bars.","الأرضية الخشنة بتضيّع انعكاس الإضاءة.");
    if(id==="shader.cueSpeed"&&n<1)return L("Under 1 second the cue is too fast to follow from station to station.","أقل من ثانية والإشارة أسرع من إن حد يتابعها.");
    if(/\.title$|\.owner$|^headline/.test(id)&&String(v).length>32)return L("Long for a station label. Under 32 characters stays readable at phone width.","طويل على لافتة. أقل من 32 حرف أوضح على الموبايل.");
    return "";}
  function wsTwMount(){if(WSTW.el||!document.body)return;
    var r=document.createElement("div");r.id="wstwR";r.setAttribute("aria-hidden","true");r.innerHTML="<i></i><i></i><i></i><i></i>";document.body.append(r);WSTW.ret=r;
    var p=document.createElement("section");p.id="wstw";p.setAttribute("role","dialog");p.setAttribute("aria-label",L("Tweaks","تعديلات"));document.body.append(p);WSTW.el=p;
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){p.addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});
    window.addEventListener("keydown",function(e){if(e.key==="Escape"&&WSTW.el.classList.contains("show"))wsTwClose();});}
  function wsTwIds(){var d=WSTW.defs[WSTW.env]||{},ids=Object.keys(d);if(WSTW.all||!WSTW.target)return ids;var n=WSTW.target.n;
    if(n)return ids.filter(function(k){return k.indexOf("station"+n+".")===0;});
    return ids.filter(function(k){return /^shader\.|^cue\./.test(k);});}
  function wsTwRender(){var p=WSTW.el;if(!p||!WSTW.env)return;var d=WSTW.defs[WSTW.env]||{},ids=wsTwIds(),ch=Object.keys(WSTW.draft).length;
    var h='<header><b>'+(WSTW.target&&WSTW.target.label||L("Scene values","قيم المشهد"))+'</b><span class="st">'+(WSTW.locked[WSTW.env]?L("Locked","مقفول"):ch?L("Draft","مسودة")+" · "+ch:L("No changes","مفيش تغيير"))+'</span><button type="button" class="x" aria-label="'+L("Close","اقفل")+'">&times;</button></header>'+wsMatTabs()+'<div class="bd">';
    if(WSTW.tab==="mat"){h+=wsMatBody();ids=[];}
    if(!ids.length&&WSTW.tab!=="mat")h+='<p class="mt">'+L("No editable values for this object yet.","مفيش قيم قابلة للتعديل للعنصر ده لسه.")+'</p>';
    ids.forEach(function(k){var o=d[k],v=wsTwCur(k),t=o.type,was=(WSTW.base[WSTW.env]||{})[k],chg=String(v)!==String(was);
      h+='<div class="rw'+(chg?" ch":"")+'" data-k="'+k+'"><label>'+(o.label||k)+'</label>';
      if(t==="colour"){h+='<div class="sw">'+WSTW_TOK.map(function(c){return '<button type="button" class="c'+(String(v).toUpperCase()===c[1]?" on":"")+'" data-v="'+c[1]+'" title="'+c[0]+'" aria-label="'+c[0]+'" style="background:'+c[1]+'"></button>';}).join("")+'</div>';}
      else if(t==="bool"||typeof o.default==="boolean"){h+='<input type="checkbox"'+(v===true||v==="true"?" checked":"")+'>';}
      else if(typeof o.default==="number"){var rg=WSTW_RANGE[k]||[0,Math.max(1,o.default*3),Math.max(.01,o.default/20)];h+='<input type="range" min="'+rg[0]+'" max="'+rg[1]+'" step="'+rg[2]+'" value="'+v+'"><output>'+v+'</output>';}
      else{h+='<input type="text" maxlength="120" value="'+String(v).replace(/"/g,"&quot;")+'">';}
      if(chg)h+='<small class="was">'+L("was","كان")+': '+String(was)+'</small>';
      var sg=wsTwSug(k,v);if(sg)h+='<small class="sg">'+sg+'</small>';
      if(chg&&WSTW.lastKey===k)h+='<small class="lv">'+(WSTW.lastLive?L("Shown on screen now.","ظاهر على الشاشة دلوقتي."):L("Draft only. This scene shows it after Lock and reload.","مسودة بس. المشهد هيعرضها بعد القفل وإعادة التحميل."))+'</small>';
      h+='</div>';});
    h+='</div><footer><button type="button" class="al">'+(WSTW.all?L("This object","العنصر ده"):L("All values","كل القيم"))+'</button><button type="button" class="un"'+(WSTW.undo.length?"":" disabled")+'>'+L("Undo","تراجع")+'</button><button type="button" class="rs"'+(ch?"":" disabled")+'>'+L("Reset","رجّع")+'</button><button type="button" class="lk"'+(ch&&!WSTW.locked[WSTW.env]?"":" disabled")+'>'+L("Lock","قفل")+'</button></footer>';
    p.innerHTML=h;p.classList.add("show");
    p.querySelector(".x").onclick=wsTwClose;p.querySelector(".al").onclick=function(){WSTW.all=!WSTW.all;wsTwRender();};p.querySelector(".un").onclick=function(){wsTwUndo();};
    p.querySelector(".rs").onclick=function(){Object.keys(WSTW.draft).slice().forEach(function(k){var b=(WSTW.base[WSTW.env]||{})[k];wsTwSet(k,b);});};
    p.querySelector(".lk").onclick=function(e){wsTwLock(e);};wsMatBind(p);
    Array.prototype.forEach.call(p.querySelectorAll(".rw"),function(row){var k=row.getAttribute("data-k");
      Array.prototype.forEach.call(row.querySelectorAll("button.c"),function(b){b.onclick=function(){WSTW.lastKey=k;wsTwSet(k,b.getAttribute("data-v"));};});
      var inp=row.querySelector("input");if(!inp)return;
      if(inp.type==="range"){inp.oninput=function(){row.querySelector("output").textContent=inp.value;WSTW.lastKey=k;var live=wsTwLive(k,inp.value);};inp.onchange=function(){WSTW.lastKey=k;wsTwSet(k,parseFloat(inp.value));};}
      else if(inp.type==="checkbox")inp.onchange=function(){WSTW.lastKey=k;wsTwSet(k,inp.checked);};
      else inp.onchange=function(){WSTW.lastKey=k;wsTwSet(k,inp.value);};});}
  function wsTwLock(e){if(!e||!e.isTrusted||WSTW.locked[WSTW.env])return;   // Tarek's own click only: no voice, no hook, no script
    WSTW.locked[WSTW.env]=true;wsTwSave();var json=JSON.stringify({id:WSTW.env,values:WSTW.draft},null,1);
    try{navigator.clipboard&&navigator.clipboard.writeText(json);}catch(_){}
    try{toast(L("Locked on this device. The brain has no settings-save route yet, so vendor/env/"+WSTW.env+".settings.json is unchanged; the values are on your clipboard.","اتقفل على الجهاز ده. مفيش مسار حفظ في المخ لسه فملف الإعدادات ماتغيّرش؛ القيم اتنسخت."));}catch(_){}
    wsTwRender();}
  function wsTwClose(){if(WSTW.el)WSTW.el.classList.remove("show");if(WSTW.ret)WSTW.ret.classList.remove("show");WSTW.target=null;cancelAnimationFrame(WSTW.raf);}
  function wsTwTrack(){cancelAnimationFrame(WSTW.raf);var tg=WSTW.target;if(!tg||!tg.obj||!WSTW.ret)return;
    var b=new THREE.Box3().setFromObject(tg.obj),c=[],mn=b.min,mx=b.max,x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,W=innerWidth,H=innerHeight,ok=true;
    for(var i=0;i<8;i++){var v=new THREE.Vector3(i&1?mx.x:mn.x,i&2?mx.y:mn.y,i&4?mx.z:mn.z).project(camera);if(v.z>1)ok=false;var x=(v.x+1)/2*W,y=(1-v.y)/2*H;x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
    var pad=8,s=WSTW.ret.style;if(!ok||!isFinite(x0)){WSTW.ret.classList.remove("show");}else{WSTW.ret.classList.add("show");
      s.left=(x0-pad)+"px";s.top=(y0-pad)+"px";s.width=Math.max(28,x1-x0+pad*2)+"px";s.height=Math.max(28,y1-y0+pad*2)+"px";}
    WSTW.raf=requestAnimationFrame(wsTwTrack);}
  function wsTwOpenAt(cx,cy){if(!GL_OK||!HZORB)return "no world is open";wsTwMount();var id=HZORB.id;
    canvasPointer(cx,cy);raycaster.setFromCamera(mouse,camera);var h=null;try{h=envPickAt(raycaster);}catch(_){}if(!h||h.env!==id)return "no object under the pointer";
    var hits=raycaster.intersectObject(envGroup,true).filter(function(x){var o=x.object;while(o){if(o.visible===false||(o.userData&&o.userData.noPick))return false;o=o.parent;}return true;});
    var obj=hits.length?hits[0].object:null,ph=h.kind==="phase"?h.phase:null,n=ph&&ph.nums&&ph.nums[0]?ph.nums[0]:0;
    var go=function(){WSTW.env=id;WSTW.target={obj:obj,n:n,label:n?(L("Station ","محطة ")+n+(ph.meta&&ph.meta.title?" · "+ph.meta.title:"")):(obj&&obj.name)||L("Scene","المشهد")};WSTW.all=false;WSTW.undo=[];WSTW.tab=WSTW.tab||"val";wsMatTarget();
      var sv=wsTwLoad(id);WSTW.draft=sv.draft||{};WSTW.locked[id]=!!sv.locked;WSTW.lastKey=null;wsTwRender();wsTwTrack();};
    if(WSTW.defs[id]&&WSTW.base[id])go();else wsTwSettings(id).then(go);return "ok";}
  window.addEventListener("dblclick",function(e){var gl=$("gl");if(!gl||e.target!==gl)return;try{wsTwOpenAt(e.clientX,e.clientY);}catch(_){}});
  window.addEventListener("hz-material",function(e){try{wsMatOp("material",e.detail||{});}catch(_){}});
  window.addEventListener("hz-tweak",function(e){var d=e.detail||{};try{wsTwOpenAt(d.x,d.y);}catch(_){}});
  try{window.__hamza=window.__hamza||{};Object.assign(window.__hamza,{tweakAt:wsTwOpenAt,tweaks:function(p){p=p||{};var op=p.op||p.action||"open";
      if(op==="material"||op==="tab"||op==="library")return wsMatOp(op,p);if(op==="close")return wsTwClose(),"closed";if(op==="undo")return wsTwUndo()?"undone":"nothing to undo";
      if(op==="set"&&WSTW.env&&p.id)return wsTwSet(String(p.id),p.value)?"shown live":"draft only";   // a draft, never a lock
      if(op==="open")return wsTwOpenAt(p.x!=null?p.x:innerWidth/2,p.y!=null?p.y:innerHeight/2);return "unknown op";}});}catch(_){}

/* 58-ws-captions.js */
  /* ================= v1.62 STAGE CAPTIONS (25 Nov 2026, Tarek's order) =================
     Poster captions on the main stage for two voices: 39 and Hamza. Same engine as the Pitch Studio page (HZCaptions, below).
     Hamza: every final line he says is shown as a caption, word after word at his speaking pace, and it stops when he is interrupted.
       In a voice call his words are not printed in the chat box (the widget already keeps call lines out of it), so the caption is where they are read.
     39: with Camera mode on and no call running, the browser's speech recognition captions his voice live. In a call the caption comes from the call's own
       transcript of his turn (it arrives when he finishes the sentence); on a computer the live recognition also runs during the call and is muted while Hamza speaks.
     Placement (26 Nov 2026, Tarek's order): centred on the screen, in the lower part, just above the command bar and the safe area, clear of the Call Hamza button.
       Format: two lines at a time, each line 2 to 3 words, centre-aligned; longer speech pages through two lines at a time, no word dropped or changed. Colour: light type on a dark picture, dark type on a bright one, read from the stage picture behind the words.
     Off switch: window.__hamza.captions(false) or stage_show {action:"captions", on:false}. The choice is kept on this device. Nothing else changes. */
  /* HZCaptions (25 Nov 2026): poster captions for 39 and for Hamza. Big type straight on the picture, no box: two short lines, the first set left and the
     second set right (a stagger), the newest word inside a pale selection box, key words in italics. Words land one after another.
     It picks its own place (the free band with the least on it) and its own colour (light type on a dark picture, dark type on a bright one). */
  function HZCaptions(o){
   var layer=o.layer,box=null,bar=null,rows=[],page0={},lastN={},shown=null,silT=0,dirty=false,lastSample=0,tiny=null,
    S={on:false,ar:false,light:false,x:0,y:0,w:0,h:0,fs:0,fill:0,who:"",whoKey:"",rows:rows};
   function sizes(n,known){   // line sizes for n words: 3 a line; when the whole text is known, a lone last word is avoided (3,3,1 becomes 3,2,2)
    if(n<=3)return [Math.max(0,n)];var f=Math.floor(n/3),r=n%3,a=[],i;if(!known||r!==1){for(i=0;i<f;i++)a.push(3);if(r)a.push(r);return a;}
    for(i=0;i<f-1;i++)a.push(3);a.push(2,2);return a;}
   function pageAt(n,total){var z=sizes(total!=null&&total>=n?total:n,total!=null&&total>=n),st=[],c=0,i;for(i=0;i<z.length;i+=2){st.push({p0:c,rows:z.slice(i,i+2)});c+=z[i]+(z[i+1]||0);}
    var pg=st[st.length-1];for(i=0;i<st.length;i++){if(n-1<st[i].p0+st[i].rows[0]+(st[i].rows[1]||0)){pg=st[i];break;}}return pg;}
   if(!document.getElementById("hzc-css")){var st=document.createElement("style");st.id="hzc-css";st.textContent=
    ".hzc-layer{position:fixed;inset:0;z-index:"+(o.z||31)+";pointer-events:none;transition:opacity .35s}.hzc-layer.idle{opacity:0}"+
    ".hzc{position:absolute;left:0;top:0;display:inline-block;--cap:#eef4f7;--capsh:0 3px 26px rgba(5,9,14,.62),0 1px 2px rgba(5,9,14,.5);--box:#b4ddff;--boxink:#05090E;--hit:#ffb454;color:var(--cap);text-shadow:var(--capsh);"+
     "font:800 clamp(26px,4.2vw,64px)/.98 "+(o.font||"sans-serif")+";letter-spacing:-.02em;text-transform:uppercase;transition:color .3s}"+
    ".hzc.onlight{--cap:#05090E;--capsh:0 1px 14px rgba(238,244,247,.5);--box:#142632;--boxink:#eef4f7;--hit:#3a6fb0}"+
    ".hzc.ar{font-family:"+(o.fontAr||"sans-serif")+";font-weight:700;letter-spacing:0;text-transform:none;line-height:1.28}"+
    ".hzc-who{display:flex;align-items:center;gap:.7em;justify-content:center;margin:0 0 .5em;font:500 12px/1 "+(o.mono||"ui-monospace,monospace")+";letter-spacing:.22em;text-transform:uppercase;text-shadow:var(--capsh)}"+
    ".hzc-who u{width:8px;height:8px;border-radius:50%;background:#ffb454;text-decoration:none}.hzc-who.hamza u{background:#5ee1ff}"+
    ".hzc-who i{flex:0 0 auto;width:72px;height:2px;background:currentColor;transform-origin:0 50%;transform:scaleX(0);transition:transform .25s ease-out}"+
    ".hzc .row{display:block;white-space:nowrap;text-align:center}.hzc .row+.row{margin-top:.06em}"+
    ".hzc .row span{position:relative;display:inline-block;margin:0 .13em;padding:0 .06em;transition:color .14s,background-color .14s}"+
    ".hzc .row span.hit{font-style:italic;color:var(--hit)}"+
    ".hzc .row span.act{background:var(--box);color:var(--boxink);text-shadow:none;font-style:normal}"+
    ".hzc .row span.act:before,.hzc .row span.act:after{content:'';position:absolute;width:.16em;height:.16em;border-radius:50%;background:#3a6fb0}"+
    ".hzc .row span.act:before{left:-.08em;top:-.08em}.hzc .row span.act:after{right:-.08em;bottom:-.08em}"+
    "@keyframes hzcin{from{opacity:0;transform:translateY(.5em) scale(.88);filter:blur(7px)}60%{filter:blur(0)}}.hzc .row span.new{animation:hzcin .34s cubic-bezier(.2,.8,.2,1) both}"+
    "@keyframes hzcwho{from{opacity:0;transform:translateX(-12px)}}.hzc-who{animation:hzcwho .3s ease-out both}"+
    "@media(prefers-reduced-motion:reduce){.hzc .row span.new,.hzc-who{animation-duration:.01s}.hzc{transition:none}}";
    document.head.appendChild(st);}
   layer.classList.add("hzc-layer","idle");
   function isAr(t){var a=(t.match(/[؀-ۿ]/g)||[]).length,l=(t.match(/[A-Za-z]/g)||[]).length;return a>l;}
   function hitOf(w){return !!(o.keys&&o.keys.some(function(r){return r.test(w);}));}
   /* 26 Nov 2026 READING TIME (Tarek's order): a page is never replaced before it has been on screen for its reading time (hzReadSecs, 00-core.js: at least 2 s,
      more for longer pages). When speech runs faster than that, the words queue up and the captions catch up when the speech pauses: pages come one at a time, in
      order, none skipped and no word dropped. The last page holds for its reading time after its last word lands, then fades. U = what is waiting, oldest first. */
   var U=[],uid=0,cur=null,pumpT=0;
   function pagesOf(n,total){var known=total!=null&&total>=n,z=sizes(known?total:n,known),st=[],c=0,i;for(i=0;i<z.length;i+=2){if(c<n)st.push({p0:c,rows:z.slice(i,i+2)});c+=z[i]+(z[i+1]||0);}return st.length?st:[{p0:0,rows:[0]}];}
   function holdMs(words){return hzReadSecs(words.join(" "))*1000;}
   function clear(k){clearTimeout(pumpT);clearTimeout(silT);U.length=0;cur=null;S.on=false;layer.classList.add("idle");shown=null;if(k!=null)page0[k]=lastN[k]||0;}
   function reset(k){page0[k]=0;lastN[k]=0;var u=U[U.length-1];if(u&&!u.sess.length&&u.k===k)return;U.push({k:k,id:++uid,sess:[],total:null,idx:-1});}
   function say(k,sess,total){var u=U[U.length-1];if(!u||u.k!==k){u={k:k,id:++uid,sess:[],total:null,idx:-1};U.push(u);}u.sess=sess;u.total=total;lastN[k]=sess.length;pump();}
   function pump(){clearTimeout(pumpT);var now=performance.now(),later=function(ms){pumpT=setTimeout(pump,Math.max(30,ms)+10);};
    while(U.length){var u=U[0];if(!u.sess.length){if(U.length>1){U.shift();continue;}return;}
     var pages=pagesOf(u.sess.length,u.total),last=pages.length-1,left=cur?cur.start+cur.hold-now:0;
     if(cur&&cur.u!==u.id){if(left>0)return later(left);cur=null;}   // an earlier utterance is still on screen: it keeps its reading time first
     if(!cur){u.idx=0;paint(u,pages,0);}
     else if(u.idx<last){if(left>0)return later(left);u.idx++;paint(u,pages,u.idx);}   // one page at a time
     else paint(u,pages,u.idx);   // the newest page: its words land as they come
     if(u.idx<last)continue;
     if(U.length>1){left=cur.start+cur.hold-performance.now();if(left>0)return later(left);U.shift();continue;}   // another utterance is queued behind this one
     return;}}
   function paint(u,pgs,idx){var k=u.k,sess=u.sess,pg=pgs[idx],p0=pg.p0,PAGE=pg.rows[0]+(pg.rows[1]||0);lastN[k]=sess.length;page0[k]=p0;
    var w=sess.slice(p0,p0+PAGE);if(!w.length)return;
    var p=pg.rows.join("-");
    var ar=isAr(w.join(" ")),now=performance.now(),key=k+":"+u.id+":"+p0+":"+p+":"+ar,fresh=shown!==key||!box,rowOf=function(i){return i<pg.rows[0]?0:1;};
    if(fresh||!cur||cur.u!==u.id||cur.idx!==idx)cur={u:u.id,idx:idx,start:now,hold:0};cur.hold=holdMs(w);
    if(fresh){layer.textContent="";box=document.createElement("div");box.className="hzc"+(ar?" ar":"")+(S.light?" onlight":"");box.lang=ar?"ar":"en";box.dir=ar?"rtl":"ltr";
     var wh=document.createElement("div");wh.className="hzc-who"+(k==="hamza"?" hamza":"");wh.dir="ltr";wh.innerHTML="<u></u><b></b><i></i>";wh.children[1].textContent=(o.names&&o.names[k])||k;bar=wh.children[2];if(o.names&&o.names[k]==="")wh.style.display="none";box.appendChild(wh);
     box.style.left=S.x+"px";box.style.top=S.y+"px";layer.appendChild(box);rows.length=0;shown=key;S.who=(o.names&&o.names[k]==="")?"":((o.names&&o.names[k])||k);S.whoKey=k;S.ar=ar;}
    var flat=[];rows.forEach(function(r){r.forEach(function(x){flat.push(x);});});var added=0;
    w.forEach(function(word,i){var ri=rowOf(i),hit=hitOf(word);
     if(i<flat.length){if(flat[i].w!==word){flat[i].w=word;flat[i].el.textContent=word;}flat[i].hit=hit;flat[i].el.classList.toggle("hit",hit);return;}
     var row=box.children[ri+1];if(!row){row=document.createElement("div");row.className="row";box.appendChild(row);rows[ri]=[];}
     var sp=document.createElement("span"),d=added++*(o.stagger||55);sp.textContent=word;sp.className="new"+(hit?" hit":"");sp.style.animationDelay=d+"ms";row.appendChild(sp);rows[ri].push({w:word,el:sp,hit:hit,born:now+d});});
    var total=0;rows.forEach(function(r){total+=r.length;});
    while(total>w.length){var lr=rows[rows.length-1],x=lr.pop();x.el.remove();total--;if(!lr.length){rows.pop();box.lastChild.remove();}}
    [].forEach.call(box.querySelectorAll("span.act"),function(s){s.classList.remove("act");});
    var last=rows.length&&rows[rows.length-1];if(last&&last.length)last[last.length-1].el.classList.add("act");
    S.fill=Math.min(1,w.length/Math.max(1,PAGE));bar.style.transform="scaleX("+S.fill+")";
    S.on=true;dirty=true;layer.classList.remove("idle");if(fresh)box.style.transition="none";fit();if(fresh){void box.offsetWidth;box.style.transition="";}   // re-fit on every word (does not wait for a render frame); a new page lands in its place at once, no slide from the old spot
    // fade only after the newest page has had its reading time since its last word, and only when nothing is queued behind it
    clearTimeout(silT);silT=setTimeout(function fade(){var uu=U[U.length-1];if(U.length>1||(uu&&pagesOf(uu.sess.length,uu.total).length-1>uu.idx)){pump();silT=setTimeout(fade,500);return;}clear(k);},Math.max(o.silence||2400,cur.hold));}
   function overlap(a,b){var w=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),h=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);return w>0&&h>0?w*h:0;}
   function fit(){if(!box)return;dirty=false;box.style.fontSize="";var avail=Math.max(160,o.maxWidth?o.maxWidth():innerWidth-32),bw=box.offsetWidth;
    if(bw>avail)box.style.fontSize=(parseFloat(getComputedStyle(box).fontSize)*avail/bw)+"px";
    S.w=box.offsetWidth;S.h=box.offsetHeight;S.fs=parseFloat(getComputedStyle(box).fontSize);place();}
   /* 26 Nov 2026: centred on the stage, in the lower part, resting on top of the command bar (#wsD) and the safe area, never over the Call Hamza button (#hz) */
   var lastPlace=0,safeEl=null;
   function safeBottom(){if(!safeEl){safeEl=document.createElement("div");safeEl.setAttribute("aria-hidden","true");safeEl.style.cssText="position:fixed;left:0;bottom:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none";document.body.appendChild(safeEl);}return safeEl.offsetHeight||0;}
   function place(){var w=S.w,h=S.h,cx=o.centerX?o.centerX():innerWidth/2,x=Math.max(12,Math.min(innerWidth-w-12,cx-w/2)),floor=innerHeight-safeBottom()-12,i,el,r,cs,
     lows=o.floorEls||["#wsD","#dock","#hzopen"];   // the command bar, the dock and the Call button: the caption rests above whichever it would touch. It never moves sideways: always centred.
    for(i=0;i<lows.length;i++){el=document.querySelector(lows[i]);if(!el)continue;cs=getComputedStyle(el);if(cs.display==="none"||cs.visibility==="hidden"||+cs.opacity<.05)continue;r=el.getBoundingClientRect();
     if(r.width>10&&r.height>10&&r.bottom>innerHeight*.5&&r.top<innerHeight&&r.right>x-8&&r.left<x+w+8)floor=Math.min(floor,r.top-14);}
    S.x=x;S.y=Math.max(60,floor-h);box.style.left=S.x+"px";box.style.top=S.y+"px";lastSample=0;}
   /* call once per frame, after the picture is drawn */
   function frame(now){if(!box||!S.on)return;
    if(dirty){fit();lastPlace=now;}
    else if(now-lastPlace>400){lastPlace=now;place();}   // the command bar can move (keyboard, sheets)
    if(o.canvas&&now-lastSample>500){lastSample=now;try{tiny=tiny||document.createElement("canvas");tiny.width=8;tiny.height=4;var g=tiny.getContext("2d",{willReadFrequently:true}),k=o.canvas.width/innerWidth;
      g.drawImage(o.canvas,S.x*k,S.y*k,Math.max(1,S.w*k),Math.max(1,S.h*k),0,0,8,4);var d=g.getImageData(0,0,8,4).data,l=0,a=0;for(var i=0;i<d.length;i+=4){l+=(d[i]*.299+d[i+1]*.587+d[i+2]*.114)/255;a+=d[i+3];}
      if(a>0){l/=32;var li=S.light?l>.5:l>.62;if(li!==S.light){S.light=li;box.classList.toggle("onlight",li);}}}catch(_){}}}
   /* draws the same caption on a recording canvas */
   function draw(g,W,H,now){if(!S.on||!rows.length)return;var k=W/innerWidth,fs=S.fs*k,lh=fs*(S.ar?1.28:.98),ink=S.light?"#05090E":"#eef4f7",boxc=S.light?"#142632":"#b4ddff",boxink=S.light?"#eef4f7":"#05090E",hitc=S.light?"#3a6fb0":"#ffb454";
    var fam=S.ar?(o.fontAr||"sans-serif"):(o.font||"sans-serif"),wt=S.ar?"700 ":"800 ",gap=fs*.38,x0=S.x*k,y0=S.y*k,bw=S.w*k;
    var sh=function(on){g.shadowColor=on?(S.light?"rgba(238,244,247,.5)":"rgba(5,9,14,.62)"):"transparent";g.shadowBlur=on?(S.light?14:26)*k:0;g.shadowOffsetY=on&&!S.light?3*k:0;};
    g.textBaseline="middle";g.textAlign="left";g.font="500 "+12*k+"px "+(o.mono||"monospace");var lab0=String(S.who).toUpperCase(),labW=26*k+g.measureText(lab0).width+72*k,xl=x0+Math.max(0,(bw-labW)/2);sh(true);var ww=0;if(S.who){g.fillStyle=S.whoKey==="hamza"?"#5ee1ff":"#ffb454";g.beginPath();g.arc(xl+5*k,y0+6*k,4*k,0,7);g.fill();
    g.fillStyle=ink;try{g.letterSpacing=(2.6*k)+"px";}catch(_){}g.fillText(String(S.who).toUpperCase(),xl+18*k,y0+6*k);ww=g.measureText(String(S.who).toUpperCase()).width;try{g.letterSpacing="0px";}catch(_){}
    g.fillRect(xl+26*k+ww,y0+5*k,72*k*S.fill,2*k);}
    var top=y0+(S.who?12*k:0)+fs*.5,lastRow=rows[rows.length-1];
    rows.forEach(function(r,ri){var ws=r.map(function(q){var t=S.ar?q.w:q.w.toUpperCase();g.font=(q.hit?"italic ":"")+wt+fs+"px "+fam;return {t:t,w:g.measureText(t).width,q:q};}),tw=0;ws.forEach(function(q){tw+=q.w;});tw+=gap*(ws.length-1);
     var x=x0+(bw-tw)/2,y=top+lh*(ri+.5);if(S.ar)ws.reverse();
     ws.forEach(function(q,wi){var a=Math.max(0,Math.min(1,(now-q.q.born)/160)),act=r===lastRow&&q.q===r[r.length-1];if(a>0){g.globalAlpha=a;var yy=y+(1-a)*fs*.3;
       if(act){sh(false);g.fillStyle=boxc;g.fillRect(x-fs*.08,yy-lh*.5,q.w+fs*.16,lh);g.fillStyle="#3a6fb0";g.beginPath();g.arc(x-fs*.08,yy-lh*.5,fs*.08,0,7);g.arc(x+q.w+fs*.08,yy+lh*.5,fs*.08,0,7);g.fill();}
       sh(!act);g.font=(q.q.hit&&!act?"italic ":"")+wt+fs+"px "+fam;g.fillStyle=act?boxink:q.q.hit?hitc:ink;g.fillText(q.t,x,yy);}x+=q.w+gap;});});
    g.globalAlpha=1;sh(false);}
   return {say:say,clear:clear,reset:reset,frame:frame,draw:draw,state:S};}
  
  
  
  var WSCAP={on:true,eng:null,layer:null,q:[],n:0,tm:0,spoke:0,started:0,rec:null,recWant:false,recT:0,sess:[],lastSR:-1e9,boot:performance.now(),obs:[],obsAt:-1e9,
   mobile:/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform||""))};
  WSCAP.on=false;   // 28 Nov 2026 (39): the poster caption is cancelled on the main stage. Hamza's conversation is the floating glass chat (vendor/glasschat/glasschat.js); the engine below stays in the file, switched off.
  function wscapEng(){if(WSCAP.eng)return WSCAP.eng;var l=document.createElement("div");l.id="wscap";l.setAttribute("aria-hidden","true");document.body.appendChild(l);WSCAP.layer=l;
   WSCAP.eng=HZCaptions({layer:l,z:58,font:'"Vonca","GE",sans-serif',fontAr:'"GE","Vonca",sans-serif',mono:'"JetBrains Mono",monospace',names:{me:"39",hamza:"Hamza"},
    keys:[/hamza|\u0647\u0645\u0632\u0629/i,/unmade/i,/nojara|\u0646\u064f\u0686\u0627\u0631\u0629/i,/batron|\u0627\u0644\u0628\u0637\u0631\u0648\u0646/i,/precis|\u0627\u0644\u062f\u0642\u0629/i,/\bsops?\b/i,/\braci\b/i],
    silence:2600,stagger:55,canvas:(typeof renderer!=="undefined"&&renderer)?renderer.domElement:null,
    maxWidth:function(){return Math.min(innerWidth-32,innerWidth>900?innerWidth*.62:innerWidth-32);},obstacles:wscapObstacles});return WSCAP.eng;}
  function wscapObstacles(){var now=performance.now();if(now-WSCAP.obsAt<600)return WSCAP.obs;WSCAP.obsAt=now;var out=[];
   try{[].forEach.call(document.querySelectorAll("#hzw,#dock,#live,#envph,#hqlaunch,.hqw,#card,#set,#plab,#toast,#wsec,[role=dialog],.sheet,.mw"),function(el){
     if(el.id==="wscap")return;var r=el.getBoundingClientRect();if(r.width<24||r.height<24||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)return;
     var cs=getComputedStyle(el);if(cs.display==="none"||cs.visibility==="hidden"||+cs.opacity<.05)return;if(r.width>innerWidth*.96&&r.height>innerHeight*.9)return;
     out.push({x:r.left,y:r.top,w:r.width,h:r.height});});}catch(_){}
   WSCAP.obs=out;return out;}
  function wscapWords(t){return String(t||"").replace(/\s+/g," ").trim().split(" ").filter(Boolean);}
  function wscapAr(t){return (t.match(/[\u0600-\u06ff]/g)||[]).length>(t.match(/[A-Za-z]/g)||[]).length;}
  function wscapStopHamza(clear){clearInterval(WSCAP.tm);WSCAP.tm=0;WSCAP.q=[];WSCAP.n=0;if(clear&&WSCAP.eng&&WSCAP.eng.state.whoKey==="hamza")WSCAP.eng.clear("hamza");}
  /* 26 Nov 2026 fix: captions locked to Hamza's voice. The voice client reports, as each audio chunk starts playing, the start time of every
     character in it. Each word is shown at the moment its first letter is heard, so the caption can never run ahead or lag. Once a call has
     sent timing, the old estimate (about 3 words a second) is switched off for that call. A cut-off reply stops at the last word heard. */
  var WSAL={call:-1,words:[],cur:"",curAt:0,timers:[],last:0};
  function wscapAlignStop(){WSAL.timers.forEach(clearTimeout);WSAL.timers=[];}
  function wscapAlign(ev){if(!WSCAP.on)return;var a=ev&&ev.alignment,ch=a&&(a.chars||a.characters),st=a&&(a.char_start_times_ms||a.character_start_times_ms);if(!ch||!st||!ch.length)return;
   var e=wscapEng(),now=performance.now();WSCAP.alignCall=HZ.run;clearInterval(WSCAP.tm);WSCAP.tm=0;WSCAP.q=[];
   if(now-WSAL.last>1200||WSAL.call!==HZ.run){wscapAlignStop();WSAL.words=[];WSAL.cur="";e.reset("hamza");WSAL.call=HZ.run;}
   var show=function(w,ms){WSAL.timers.push(setTimeout(function(){if(!WSCAP.on||HZ.state==="off")return;WSAL.words.push(w);e.say("hamza",WSAL.words.slice());},Math.max(0,ms)));};
   for(var i=0;i<ch.length;i++){var c=ch[i],t=st[i]||0;
    if(/\s/.test(c)){if(WSAL.cur){show(WSAL.cur,WSAL.curAt-(performance.now()-now));WSAL.cur="";}}
    else{if(!WSAL.cur)WSAL.curAt=t;WSAL.cur+=c;}}
   var lastT=st[st.length-1]||0;WSAL.last=now+lastT;
   if(WSAL.cur){var w0=WSAL.cur,at=WSAL.curAt;WSAL.timers.push(setTimeout(function(){if(WSAL.cur===w0){WSAL.cur="";show(w0,0);}},Math.max(0,lastT+250)));WSAL.curAt=at-lastT;}}   // a word split across two chunks waits for the rest
  var wsalQuiet=0;setInterval(function(){if(HZ.state==="speaking"){wsalQuiet=0;return;}if(!wsalQuiet)wsalQuiet=performance.now();if(WSAL.timers.length&&performance.now()-wsalQuiet>300)wscapAlignStop();},100);   // interrupted (voice stopped for 300 ms): drop the words not yet heard
  function wscapHamza(text){if(WSCAP.alignCall===HZ.run&&HZ.state!=="off")return;   // this call sends exact timing: the estimate stays off
   var w=wscapWords(text);if(!w.length)return;var e=wscapEng(),inCall=HZ.state!=="off";
   if(!WSCAP.tm){WSCAP.q=[];WSCAP.n=0;e.reset("hamza");WSCAP.started=performance.now();WSCAP.spoke=0;}
   WSCAP.q=WSCAP.q.concat(w);var rate=inCall?(wscapAr(text)?2.5:2.95):6;
   var step=function(){if(inCall){if(HZ.state==="speaking")WSCAP.spoke=performance.now();
      else if(HZ.state==="off"){wscapStopHamza(true);return;}   // the call ended: stop at once
      else if((WSCAP.spoke&&performance.now()-WSCAP.spoke>900)||(!WSCAP.spoke&&performance.now()-WSCAP.started>2500)){wscapStopHamza(false);return;}   // his speech is over: the words already shown or queued play out with their reading time
      if(!WSCAP.spoke)return;}   // wait for his voice to start
     WSCAP.n=Math.min(WSCAP.q.length,WSCAP.n+1);e.say("hamza",WSCAP.q.slice(0,WSCAP.n),WSCAP.q.length);if(WSCAP.n>=WSCAP.q.length){clearInterval(WSCAP.tm);WSCAP.tm=0;}};
   clearInterval(WSCAP.tm);WSCAP.tm=setInterval(step,1000/rate);step();}
  function wscapMe(text){if(performance.now()-WSCAP.lastSR<4000)return;   // the live captions already showed this turn
   var w=wscapWords(text);if(!w.length)return;wscapStopHamza(false);var e=wscapEng(),n=0;e.reset("me");var t=setInterval(function(){n=Math.min(w.length,n+2);e.say("me",w.slice(0,n),w.length);if(n>=w.length)clearInterval(t);},120);}
  function wscapLine(who,text){try{window.dispatchEvent(new CustomEvent("hz-glass-line",{detail:{who:who,text:String(text||"")}}));}catch(_){}if(!WSCAP.on||performance.now()-WSCAP.boot<4000)return;if(who==="hamza")wscapHamza(text);else if(who==="you")wscapMe(text);}
  var wscapAdd0=hzAddLine;
  hzAddLine=function(who,text,final,o){var r=wscapAdd0.apply(this,arguments);
   try{if(final&&!(o&&(o.hist||o.restore))&&!(o&&o.at&&Date.now()-new Date(o.at).getTime()>15000))wscapLine(who,hzName(text));}catch(_){}return r;};
  /* 39's own voice, live */
  function wscapNorm(t){return t.toLowerCase().replace(/[^\w\u0600-\u06ff\s]/g,"").replace(/\s+/g," ").trim();}
  function wscapRecStart(){var SRC=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SRC||WSCAP.rec)return;var rc=new SRC();rc.continuous=true;rc.interimResults=true;rc.maxAlternatives=1;rc.lang=LANG==="ar"?"ar-EG":"en-US";
   rc.onstart=function(){WSCAP.sess=[];if(WSCAP.eng)WSCAP.eng.reset("me");};
   rc.onresult=function(ev){if(HZ.state==="speaking")return;   // Hamza's own voice in the room is not 39 talking
    if(WSCAP.tm)wscapStopHamza(false);   // 28 Nov 2026 (39): his live words never wait for Hamza's last caption to finish playing out
    var acc="";for(var i=0;i<ev.results.length;i++){var t=(ev.results[i][0]&&ev.results[i][0].transcript||"").trim();if(!t)continue;var a=wscapNorm(acc),b=wscapNorm(t);
      if(a&&b.indexOf(a)===0)acc=t;else if(a&&WSCAP.mobile&&(a===b||a.slice(-b.length)===b))continue;else acc=acc?acc+" "+t:t;}
    WSCAP.sess=acc?acc.split(/\s+/):[];if(WSCAP.sess.length){WSCAP.lastSR=performance.now();wscapEng().say("me",WSCAP.sess);}};
   rc.onerror=function(ev){var c=ev&&ev.error;if(c==="not-allowed"||c==="service-not-allowed"||c==="audio-capture"||c==="language-not-supported")WSCAP.recBlocked=true;};
   rc.onend=function(){WSCAP.rec=null;};
   try{rc.start();WSCAP.rec=rc;}catch(_){WSCAP.rec=null;}}
  function wscapRecStop(){var rc=WSCAP.rec;WSCAP.rec=null;if(rc){rc.onend=rc.onresult=rc.onerror=null;try{rc.abort();}catch(_){}}}
  setInterval(function(){var cam=false;try{cam=!!(HANDS&&HANDS.running);}catch(_){}
   // 28 Nov 2026 (39): live captions of his voice run in every call on a computer, not only in Camera mode (in a call the transcript only arrived after he finished the sentence)
   var want=WSCAP.on&&!WSCAP.recBlocked&&!document.hidden&&(cam||HZ.state!=="off")&&(HZ.state==="off"||!WSCAP.mobile);
   if(want&&!WSCAP.rec)wscapRecStart();else if(!want&&WSCAP.rec)wscapRecStop();},800);
  function wscapFrame(now){if(WSCAP.eng)WSCAP.eng.frame(now);try{var g=window.HZGLASS;if(g&&g.frame)g.frame(now,renderer.domElement,camera);}catch(_){}}   // the glass chat reads the finished picture here
  function wscapSet(v){if(v)return "Captions are cancelled. The glass chat shows the conversation.";WSCAP.on=false;if(!v){wscapStopHamza(true);wscapRecStop();if(WSCAP.eng){WSCAP.eng.clear("me");}}return v?"Captions are on.":"Captions are off.";}
  try{window.__hamza=window.__hamza||{};window.__hamza.captions=function(p){return wscapSet(p&&typeof p==="object"?p.on!==false&&p.on!=="off":p!==false);};window.__hamza.captionTest=function(who,text){wscapEng();WSCAP.boot=-1e9;if(who==="hamza"){var s=HZ.state;wscapHamza(text);}else wscapMe(text);};}catch(_){}
  var wscapShow0=stageShow;
  stageShow=function(p){if(p&&(p.action==="captions"||p.action==="caption"))return wscapSet(!(p.on===false||p.on==="off"||p.op==="off"));return wscapShow0.apply(this,arguments);};

/* 59-bn-onboarding.js */
  /* ================= 59-bn-onboarding.js (Banna, 27 Nov 2026) =================
     Cinematic onboarding pieces used by 31-journey.js. Prefix bno / BNO so nothing here clashes with the shared scope.
       1. Settings   vendor/env/onboarding.settings.json: every word, colour and number of the loader and the story (value, else default).
       2. Loader     "The Pause": its own small WebGL canvas, custom GLSL (haze, particles, the drawn mark, a progress line) rendered to a texture,
                     then one post pass (bloom + film grain + vignette). No flat fill at any frame. Falls back to CSS (no WebGL, reduced motion).
       3. Camera rig GSAP + CustomEase, one authored move per story beat. It writes the stage's own camera target (HZCAM), so the stage camera
                     springs after it, nothing is reset and every Hamza camera action (stage_show) keeps working.
       4. Beat cards the hierarchy and workflow beats draw small glass cards. The hierarchy card is labelled Proposed: Hamza above Karsa is not approved. */
  var BNO={on:false,vals:{},order:null,gl:null},BNOR={tw:null,eases:{}};
  function bnoS(id,fb){var v=BNO.vals[id];return v===undefined||v===null||v===""?fb:v;}
  function bnoLoadSettings(){
    return fetch("vendor/env/onboarding.settings.json",{cache:"no-store",credentials:"include"}).then(function(r){return r.ok?r.json():null;}).then(function(j){
      if(!j||!j.objects)return false;BNO.vals={};j.objects.forEach(function(o){BNO.vals[o.id]=o.value!==undefined?o.value:o.default;});BNO.order=j.order||null;BNO.on=true;return true;
    }).catch(function(){return false;});
  }
  // settings, fonts and the animation library, loaded while the loader runs; the loader's progress is how many of the three are ready
  function bnoPrepare(onFrac){
    var total=3,done=0,tick=function(){done++;try{onFrac(done/total);}catch(e){}};
    var a=bnoLoadSettings().then(function(ok){tick();return ok;});
    var b=(document.fonts&&document.fonts.load?Promise.all([document.fonts.load('500 40px "GE"'),document.fonts.load('600 16px "Vonca"')]).catch(function(){}):Promise.resolve()).then(tick);
    var c=envNeed(["gsap","CustomEase"]).then(function(){try{gsap.registerPlugin(CustomEase);}catch(e){}tick();},function(){tick();});
    return Promise.all([a,b,c]);
  }
  // rebuild the story from the settings file. Without the file the story that ships in 31-journey.js plays unchanged.
  function bnoApplyFilm(){
    if(!BNO.on||!BNO.order||typeof JY_FILM==="undefined")return;
    var film=[];BNO.order.forEach(function(id){
      var lines=[],i=0;while(BNO.vals["beat."+id+".l"+i]!==undefined){lines.push([+bnoS("beat."+id+".l"+i+".t",0),String(bnoS("beat."+id+".l"+i,""))]);i++;}
      if(!lines.length)return;
      film.push({id:id,name:String(bnoS("beat."+id+".name",id)),d:+bnoS("beat."+id+".d",12),lines:lines,
        cam:{target:"core",dist:+bnoS("beat."+id+".cam.dist",20),lift:+bnoS("beat."+id+".cam.lift",3),yaw:+bnoS("beat."+id+".cam.yaw",0),dur:+bnoS("beat."+id+".cam.dur",4),ease:String(bnoS("beat."+id+".cam.ease","soft"))}});});
    if(film.length){JY_FILM.length=0;film.forEach(function(c){JY_FILM.push(c);});}
  }
  /* ---------- the camera rig ---------- */
  function bnoEase(name){
    if(window.gsap&&window.CustomEase){var key="hz_"+name;try{if(!BNOR.eases[key]){CustomEase.create(key,String(bnoS("ease."+name,"0.45,0.05,0.15,1")));BNOR.eases[key]=1;}return key;}catch(e){}}
    return "power2.inOut";
  }
  function bnoRigStop(){if(BNOR.tw){try{BNOR.tw.kill();}catch(e){}BNOR.tw=null;}}
  function bnoRig(c){   // one move: an arc around the target (angle, distance and height each eased), the look point travelling with it
    if(!GL_OK||JY_RM||!c||!c.cam||!window.gsap)return false;
    try{
      var cam=c.cam;cancelCameraWarp("onboarding-rig");bnoRigStop();
      var P=cam.target&&cam.target!=="core"?worldOf(cam.target):new THREE.Vector3(0,0,0),
          dir=P.clone();if(dir.lengthSq()<.01)dir.set(0,.15,1);dir.normalize();dir.applyAxisAngle(new THREE.Vector3(0,1,0),(cam.yaw||0)*Math.PI/180);
      var endW=P.clone().addScaledVector(dir,cam.dist).add(new THREE.Vector3(0,cam.lift,0)),
          s=camPos.clone().sub(P),r0=Math.hypot(s.x,s.z),th0=Math.atan2(s.z,s.x),y0=s.y,
          e=endW.clone().sub(P),r1=Math.hypot(e.x,e.z),th1=Math.atan2(e.z,e.x),y1=e.y,
          dth=((th1-th0+Math.PI*3)%(Math.PI*2))-Math.PI,L0=camLook.clone();
      if(mode!=="free"){closeCard();mode="free";focusCode=null;}
      if(!HZCAM)HZCAM={want:camPos.clone(),look:camLook.clone()};
      var o={t:0};
      BNOR.tw=gsap.to(o,{t:1,duration:Math.max(.5,cam.dur||4),ease:bnoEase(cam.ease),onUpdate:function(){
        if(!HZCAM)return;var t=o.t,r=r0+(r1-r0)*t,th=th0+dth*t;
        HZCAM.want.set(P.x+r*Math.cos(th),P.y+y0+(y1-y0)*t,P.z+r*Math.sin(th));HZCAM.look.lerpVectors(L0,P,t);}});
      return true;
    }catch(err){return false;}
  }
  /* ---------- beat cards (hierarchy, workflow) ---------- */
  function bnoCardRows(c){
    if(c.id==="hierarchy")return {cls:"jyhier",rows:[["hier.you","You"],["hier.hamza","HAMZA"],["hier.karsa","Karsa"],["hier.grandy","Grandy"],["hier.team","The team"]],at:[3.5,4.6,5.7,6.8,7.6],proposed:"hier.hamza"};
    if(c.id==="workflow")return {cls:"jyflow",rows:[["flow.in","Inputs"],["flow.out","Outputs"],["flow.owner","Owner"],["flow.check","Check"]],at:[1.2,3,4.8,6.6]};
    return null;
  }
  function bnoChapterAux(c){var spec=bnoCardRows(c);if(!spec)return;var w=jyEl("div","jywho "+spec.cls);jyAux(w);JYF.el.who=w;}
  function bnoBeatCards(c){
    var spec=bnoCardRows(c);if(!spec)return;
    spec.rows.forEach(function(r,i){jyOnce(c.id+i,spec.at[i],function(){
      var d=jyEl("div","jywc"+(r[0]==="hier.you"?" you":""));d.append(jyEl("b",null,String(bnoS(r[0],r[1]))));
      if(spec.proposed===r[0])d.append(jyEl("small",null,"Proposed"));
      d.append(jyEl("span",null,String(bnoS(r[0]+".d",""))));JYF.el.who.append(d);jyTick(440+i*70,.04);});});
  }
  /* ---------- the loader: custom GLSL, one scene pass into a texture, one post pass ---------- */
  var BNO_VS="attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
  var BNO_HEAD="#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nfloat h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}"+
    "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}";
  var BNO_SCENE=BNO_HEAD+
    "uniform vec2 uRes;uniform float uT,uP,uPart;uniform vec3 uHaze,uLine;uniform sampler2D uGlyph;"+
    "float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}"+
    "void main(){"+
    " vec2 p=(gl_FragCoord.xy-.5*uRes)/min(uRes.x,uRes.y);float r=length(p);"+
    " float f=fbm(p*1.7+vec2(uT*.035,-uT*.022)+fbm(p*2.3-uT*.05)*.7);"+
    " float hz=smoothstep(.2,.9,f)*(.7-.45*smoothstep(.15,1.1,r))*(.45+.55*uP);"+
    " vec3 obs=vec3(.012,.02,.04);float baseA=.5+.32*smoothstep(.15,1.,r);"+
    " vec3 col=obs*baseA+uHaze*hz*.9;float a=baseA+hz*.45;"+
    // particles
    " float pt=0.;for(int i=0;i<28;i++){float fi=float(i);vec2 q=vec2(h(vec2(fi,1.))*2.-1.,fract(h(vec2(fi,2.))+uT*(.012+.03*h(vec2(fi,3.))))*2.-1.);q.x*=uRes.x/min(uRes.x,uRes.y)*.5;q.y*=uRes.y/min(uRes.x,uRes.y)*.5;"+
    "  q.x+=sin(uT*.4+fi)*.03;float d=length(p-q);pt+=(.0009/(d*d+.0009))*(.35+.65*h(vec2(fi,4.)));}"+
    " col+=uLine*pt*.08*uPart;a+=pt*.05*uPart;"+
    // the mark, drawn by the line
    " float S=.34;vec2 gp=(p-vec2(0.,.08))/S+.5;float inb=step(0.,gp.x)*step(gp.x,1.)*step(0.,gp.y)*step(gp.y,1.);"+
    " float m=texture2D(uGlyph,gp).a*inb;float ord=(1.-gp.y)*.72+n(gp*7.)*.28;float head=uP*1.3;"+
    " float vis=smoothstep(ord-.05,ord,head);float edge=exp(-abs(ord-head)*26.)*step(ord,head+.02);"+
    " col+=uLine*m*(vis*1.15+edge*1.4);a=max(a,m*(vis+edge));"+
    // the progress line under the mark: its length is the progress
    " float by=abs(p.y+.17);float bx=step(-.26,p.x)*step(p.x,-.26+.52*uP);float bl=exp(-by*by*90000.)*bx;col+=uLine*bl*1.6;a=max(a,bl);"+
    " float tip=exp(-(length(p-vec2(-.26+.52*uP,-.17)))*55.);col+=uLine*tip*uP;a=max(a,tip*uP);"+
    " gl_FragColor=vec4(col,clamp(a,0.,1.));}";
  var BNO_POST=BNO_HEAD+
    "uniform sampler2D uTex;uniform vec2 uRes,uSrc;uniform float uBloom,uGrain,uT;"+
    "vec4 s(vec2 uv){return texture2D(uTex,uv);}"+
    "void main(){vec2 uv=gl_FragCoord.xy/uRes;vec4 c=s(uv);vec4 b=vec4(0.);float tw=0.;"+
    " for(int i=-3;i<=3;i++)for(int j=-3;j<=3;j++){vec2 o=vec2(float(i),float(j))*2./uSrc;float w=exp(-float(i*i+j*j)/7.);vec4 t=s(uv+o);float l=max(max(t.r,t.g),t.b);t*=smoothstep(.5,.95,l);b+=t*w;tw+=w;}"+
    " b/=tw;c.rgb+=b.rgb*uBloom*2.4;c.a=max(c.a,min(1.,max(max(b.r,b.g),b.b)*uBloom*4.));"+
    " float g=(h(gl_FragCoord.xy+fract(uT)*173.)-.5)*uGrain;c.rgb+=g*(.4+c.a);"+
    " vec2 v=uv-.5;float vg=smoothstep(.95,.25,length(v*vec2(1.,uRes.y/uRes.x)));c.rgb*=mix(.7,1.,vg);c.a=max(c.a,.18*(1.-vg));"+
    " c.rgb=min(c.rgb,vec3(c.a));gl_FragColor=c;}";   // premultiplied: colour never above alpha
  function bnoHex(h){var v=parseInt(String(h).replace("#",""),16)||0;return [(v>>16&255)/255,(v>>8&255)/255,(v&255)/255];}
  function bnoLoaderStart(cv){
    if(!cv||JY_RM)return null;
    var gl=null;try{gl=cv.getContext("webgl",{alpha:true,premultipliedAlpha:true,antialias:false,powerPreference:"low-power"});}catch(e){}
    if(!gl)return null;
    function sh(t,src){var s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){var m=gl.getShaderInfoLog(s);gl.deleteShader(s);throw new Error("shader: "+m);}return s;}
    function prog(fs){var p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,BNO_VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.bindAttribLocation(p,0,"a");gl.linkProgram(p);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error("link: "+gl.getProgramInfoLog(p));return p;}
    var pS,pP,buf,glyph,fbo,tex,sw=0,sh2=0,raf=0,alive=true,P=0,t0=performance.now(),U={};
    try{pS=prog(BNO_SCENE);pP=prog(BNO_POST);}catch(e){try{console.warn("HAMZA loader shader failed, using the CSS loader:",e.message);}catch(_){}return null;}
    buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    function u(p,k){var key=(p===pS?"s":"p")+k;return U[key]||(U[key]=gl.getUniformLocation(p,k));}
    function glyphTex(){   // the mark is the real glyph of the locked Arabic font, drawn to a canvas once
      var c=document.createElement("canvas");c.width=c.height=512;var x=c.getContext("2d");x.fillStyle="#fff";x.textAlign="center";x.textBaseline="middle";
      x.font='500 360px "GE","Cairo",sans-serif';x.fillText(String(bnoS("loader.glyph","ء")),256,236);
      var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);return t;}
    glyph=glyphTex();
    function size(){
      var dpr=Math.min(window.devicePixelRatio||1,1.25),w=Math.max(2,Math.round(cv.clientWidth*dpr)),h=Math.max(2,Math.round(cv.clientHeight*dpr));
      if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
      var fw=w,fh=h;
      if(fw!==sw||fh!==sh2){sw=fw;sh2=fh;if(tex)gl.deleteTexture(tex);if(fbo)gl.deleteFramebuffer(fbo);
        tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,sw,sh2,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);}
    }
    var haze=bnoHex(bnoS("loader.haze","#2F7BFF")),line=bnoHex(bnoS("loader.line","#7FE9FF")),grain=+bnoS("loader.grain",.06),bloom=+bnoS("loader.bloom",.85),part=bnoS("loader.particles",true)===false?0:1;
    function frame(now){
      if(!alive)return;raf=requestAnimationFrame(frame);size();var T=(now-t0)/1000;
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,sw,sh2);gl.disable(gl.BLEND);gl.useProgram(pS);
      gl.uniform2f(u(pS,"uRes"),sw,sh2);gl.uniform1f(u(pS,"uT"),T);gl.uniform1f(u(pS,"uP"),P);gl.uniform1f(u(pS,"uPart"),part);gl.uniform3f(u(pS,"uHaze"),haze[0],haze[1],haze[2]);gl.uniform3f(u(pS,"uLine"),line[0],line[1],line[2]);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,glyph);gl.uniform1i(u(pS,"uGlyph"),0);gl.drawArrays(gl.TRIANGLES,0,3);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.useProgram(pP);
      gl.uniform2f(u(pP,"uRes"),cv.width,cv.height);gl.uniform2f(u(pP,"uSrc"),sw,sh2);gl.uniform1f(u(pP,"uBloom"),bloom);gl.uniform1f(u(pP,"uGrain"),grain);gl.uniform1f(u(pP,"uT"),T);
      gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(u(pP,"uTex"),0);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,3);
    }
    raf=requestAnimationFrame(frame);
    return {setP:function(v){P=Math.max(0,Math.min(1,v));},stop:function(){alive=false;cancelAnimationFrame(raf);try{var x=gl.getExtension("WEBGL_lose_context");if(x)x.loseContext();}catch(e){}}};
  }
  // read-only telemetry for tests and for Grandy's stage_state snapshot: where the camera is and whether the rig is moving
  try{window.__hamza=window.__hamza||{};window.__hamza.bnoPose=function(){return GL_OK&&camPos?{x:+camPos.x.toFixed(2),y:+camPos.y.toFixed(2),z:+camPos.z.toFixed(2),rig:!!BNOR.tw&&BNOR.tw.isActive&&BNOR.tw.isActive(),settings:BNO.on,beats:typeof JY_FILM!=="undefined"?JY_FILM.map(function(c){return c.id;}):[]}:null;};}catch(e){}

/* 60-ws-onboard-ui.js */
  /* ================= 60-ws-onboard-ui.js (Wasla, 27 Nov 2026) =================
     The front end of the cinematic onboarding. Prefix wob / WOB so nothing clashes in the shared scope. It reads Banna's module (59-bn-onboarding.js) and the film in 31-journey.js and changes neither.
       1. Controls   a glass pill at the top of the story (the caption owns the bottom): Back, Pause or Play, Next, Skip, Edit. Real buttons (48px), so the hand layer's pinch-click presses them. ArrowLeft / ArrowRight work too.
       2. Tweaks     double-tap (or double-click, or a hand double-pinch that sends hz-tweak) on a caption, a hierarchy or workflow card, or a loader line opens ONE panel for THAT object:
                     words in a text box, colour from the locked tokens, numbers with a slider. The film pauses while it is open and a corner-bracket reticle sits on the object.
                     The panel shows what changed ("was"), suggests, undoes, resets, and is draggable by its header.
       3. Drafts     every edit is a draft on this device (localStorage wob.draft), laid over vendor/env/onboarding.settings.json when the story loads. Only a trusted click on Lock sends them
                     to POST /api/onboarding/lock (owner session only), which writes the file. No voice, hook or script can press Lock.
       4. Voice      stage_show {action:"onboarding", op:"next"|"back"|"pause"|"play"|"skip"|"edit"|"undo"|"close"|"set", id, value}. A draft only, never a lock.
     Only the owner session gets the panel; a partner or guest keeps the old behaviour (double-tap skips). No WebGL needed: this is all DOM. */
  var WOB={defs:null,draft:{},undo:[],id:null,el:null,ret:null,bar:null,tgt:null,raf:0,owner:null,paused:false,all:false,note:"",lastLive:null,tap:{t:0,x:0,y:0}};
  var WOB_TOK=[["Ice-cyan","#7FE9FF"],["Cobalt","#2F7BFF"],["Cyan","#5EE1FF"],["Ice","#B4DDFF"],["White","#F4F7FB"],["UI cobalt","#3A6FB0"]];
  var WOB_RG={"loader.bloom":[0,1.5,.05],"loader.grain":[0,.12,.01],"loader.seconds":[0,10,.5],"loader.maxSeconds":[4,30,1]};
  var WOB_CAM={"dist":[6,40,.5],"lift":[-5,20,.5],"yaw":[-180,180,5],"dur":[1,12,.5]};
  try{WOB.draft=JSON.parse(localStorage.getItem("wob.draft")||"{}")||{};}catch(_){WOB.draft={};}
  function wobSave(){try{if(Object.keys(WOB.draft).length)localStorage.setItem("wob.draft",JSON.stringify(WOB.draft));else localStorage.removeItem("wob.draft");}catch(_){}}
  function wobE(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
  function wobBtn(text,cls,fn,label){var b=wobE("button",cls,text);b.type="button";if(label)b.setAttribute("aria-label",label);b.onclick=fn;return b;}
  function wobDefs(){   // the shipped file again, for each id's type, label, default and locked value
    if(WOB.defs)return Promise.resolve(WOB.defs);
    return fetch("vendor/env/onboarding.settings.json",{cache:"no-store",credentials:"include"}).then(function(r){return r.ok?r.json():null;}).then(function(j){
      var d={};((j&&j.objects)||[]).forEach(function(o){d[o.id]=o;});WOB.defs=d;return d;}).catch(function(){WOB.defs={};return WOB.defs;});}
  function wobBase(id){var o=(WOB.defs||{})[id];return o?(o.value!=null?o.value:o.default):undefined;}
  function wobCur(id){return id in WOB.draft?WOB.draft[id]:(BNO.vals[id]!==undefined?BNO.vals[id]:wobBase(id));}
  function wobIsOwner(){   // owner session only: a partner or guest never gets the panel
    if(WOB.owner!==null)return Promise.resolve(WOB.owner);
    return fetch("/api/whoami",{cache:"no-store",credentials:"include"}).then(function(r){return r.json();}).then(function(j){WOB.owner=!!(j&&j.authed&&j.scope!=="partner");return WOB.owner;}).catch(function(){WOB.owner=false;return false;});}
  // drafts lie over the shipped values the moment the story is built from the file
  (function(){var orig=bnoApplyFilm;bnoApplyFilm=function(){try{Object.keys(WOB.draft).forEach(function(k){BNO.vals[k]=WOB.draft[k];});}catch(_){}return orig.apply(this,arguments);};})();

  /* ---------- finding the object under a tap ---------- */
  function wobFilmIx(bid){for(var i=0;i<JY_FILM.length;i++)if(JY_FILM[i].id===bid)return i;return -1;}
  function wobCamKeys(bid){return ["beat."+bid+".d","beat."+bid+".cam.dist","beat."+bid+".cam.lift","beat."+bid+".cam.yaw","beat."+bid+".cam.dur"];}
  function wobFind(t){   // {title, keys, extra, el}: the keys are ids in the settings file; extra are shown under "All values"
    if(!t||!t.closest)return null;var el;
    if((el=t.closest(".jycapline"))&&typeof JYF!=="undefined"&&JYF.on){var c=JY_FILM[JYF.ch];if(!c||JYF.line<0)return null;var base="beat."+c.id;
      return {el:el,title:(L("Caption","الكابشن")+" · "+c.name),keys:[base+".l"+JYF.line],extra:[base+".l"+JYF.line+".t",base+".name"].concat(wobCamKeys(c.id)),bid:c.id};}
    if((el=t.closest(".jywc"))){var b=el.querySelector("b"),tx=b?b.textContent:"",k=null;
      Object.keys(BNO.vals).forEach(function(id){if(!k&&/^(hier|flow)\.[a-z]+$/.test(id)&&String(BNO.vals[id])===tx)k=id;});
      return k?{el:el,title:tx,keys:[k,k+".d"],extra:[]}:null;}
    if((el=t.closest("#jylp")))return {el:el,title:L("Loader caption","كابشن اللودر"),keys:["loader.label"],extra:["loader.haze","loader.line","loader.bloom","loader.grain","loader.seconds","loader.maxSeconds"]};
    if((el=t.closest("#jysnd")))return {el:el,title:L("Loader sound hint","تلميح الصوت"),keys:["loader.sound"],extra:[]};
    if((el=t.closest("#jyskipl")))return {el:el,title:L("Loader skip button","زر التخطي"),keys:["loader.skip"],extra:[]};
    if((el=t.closest("#jygl,.jyline,.jyglyphfb")))return {el:el,title:L("Loader look","شكل اللودر"),keys:["loader.haze","loader.line","loader.bloom","loader.grain"],extra:["loader.seconds","loader.maxSeconds","loader.glyph"]};
    return null;}

  /* ---------- showing a change at once ---------- */
  function wobApply(id,v,prev){
    BNO.vals[id]=v;var m,live=false;
    try{
      if((m=/^beat\.([a-z]+)\.l(\d+)$/.exec(id))){var i=wobFilmIx(m[1]);if(i>=0){var c=JY_FILM[i];if(c.lines[+m[2]])c.lines[+m[2]][1]=String(v);c.ks=null;
        if(JYF.on&&JYF.ch===i&&JYF.line===+m[2]&&JYF.el&&JYF.el.cap){JYF.el.cap.textContent=String(v);}live=true;}}
      else if((m=/^beat\.([a-z]+)\.l(\d+)\.t$/.exec(id))){var j=wobFilmIx(m[1]);if(j>=0&&JY_FILM[j].lines[+m[2]]){JY_FILM[j].lines[+m[2]][0]=+v;JY_FILM[j].ks=null;live=true;}}
      else if((m=/^beat\.([a-z]+)\.name$/.exec(id))){var n=wobFilmIx(m[1]);if(n>=0){JY_FILM[n].name=String(v);if(JYF.on&&JYF.ch===n&&JYF.el&&JYF.el.name)JYF.el.name.textContent=String(v);live=true;}}
      else if((m=/^beat\.([a-z]+)\.d$/.exec(id))){var q=wobFilmIx(m[1]);if(q>=0){JY_FILM[q].d=+v;JY_FILM[q].ks=null;live=true;}}
      else if((m=/^beat\.([a-z]+)\.cam\.(dist|lift|yaw|dur|ease)$/.exec(id))){var r=wobFilmIx(m[1]);if(r>=0){JY_FILM[r].cam[m[2]]=m[2]==="ease"?String(v):+v;
        if(JYF.on&&JYF.ch===r)live=!!bnoRig(JY_FILM[r]);else live=true;}}
      else if(/^(hier|flow)\.[a-z]+$/.test(id)){[].forEach.call(document.querySelectorAll("#jy .jywc b"),function(b){if(b.textContent===String(prev)){b.textContent=String(v);live=true;}});}
      else if(/^(hier|flow)\.[a-z]+\.d$/.test(id)){var own=String(BNO.vals[id.slice(0,-2)]);[].forEach.call(document.querySelectorAll("#jy .jywc"),function(card){var b=card.querySelector("b"),s=card.querySelector("span");if(b&&s&&b.textContent===own){s.textContent=String(v);live=true;}});}
      else if(id==="loader.label"){var a=$("jylp");if(a){a.textContent=String(v);live=true;}}
      else if(id==="loader.sound"){var s2=$("jysnd");if(s2){s2.textContent=String(v);live=true;}}
      else if(id==="loader.skip"){var s3=$("jyskipl");if(s3){s3.textContent=String(v);live=true;}}
    }catch(_){}
    return live;}
  function wobSet(id,v,noUndo){var prev=wobCur(id);if(String(prev)===String(v))return false;if(!noUndo){WOB.undo.push({id:id,v:prev});if(WOB.undo.length>60)WOB.undo.shift();}
    var b=wobBase(id);if(String(b)===String(v))delete WOB.draft[id];else WOB.draft[id]=v;wobSave();WOB.note="";WOB.lastKey=id;WOB.lastLive=wobApply(id,v,prev);wobRender();return WOB.lastLive;}
  function wobUndo(){var u=WOB.undo.pop();if(!u)return false;wobSet(u.id,u.v,true);return true;}
  function wobSug(id,v){var s=String(v);
    if(/^beat\.[a-z]+\.l\d+$/.test(id)){
      if(/حمزة/.test(s))return {t:L("Hamza is said همزة, with an initial ه, not ح.","همزة بهاء في الأول، مش حاء."),fix:s.replace(/حمزة/g,"همزة")};
      if(s.length>90)return {t:L("Long for one caption. Under 90 characters reads in one breath.","طويل على كابشن. أقل من 90 حرف أوضح.")};}
    if(id==="loader.bloom"&&+v>1)return {t:L("Bloom above 1 washes out the mark. Around 0.85 is the shipped look.","البلوم فوق 1 بيطمّس العلامة. 0.85 هو الأصلي.")};
    if(id==="loader.grain"&&+v>.08)return {t:L("Grain above 0.08 reads as noise.","الحبيبات فوق 0.08 تشويش.")};
    if(id==="loader.seconds"&&+v<2)return {t:L("Under 2 seconds the loader flashes past before the mark draws.","أقل من ثانيتين واللودر بيعدّي قبل ما العلامة تترسم.")};
    if(/\.cam\.dur$/.test(id)&&+v<2)return {t:L("A camera move under 2 seconds feels like a cut.","حركة كاميرا أقل من ثانيتين بتبان قطع.")};
    if(/\.cam\.dist$/.test(id)&&+v<9)return {t:L("Closer than 9 can put the camera inside the nodes.","أقرب من 9 ممكن تدخل الكاميرا جوه العقد.")};
    return null;}

  /* ---------- the panel ---------- */
  function wobMount(){if(WOB.el||!document.body)return;
    var r=wobE("div");r.id="wobR";r.setAttribute("aria-hidden","true");r.innerHTML="<i></i><i></i><i></i><i></i>";document.body.append(r);WOB.ret=r;
    var p=wobE("section");p.id="wobp";p.setAttribute("role","dialog");p.setAttribute("aria-label",L("Tweaks","تعديلات"));document.body.append(p);WOB.el=p;
    ["pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu","click","keydown"].forEach(function(t){p.addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});
    var d=null;   // drag by the header
    p.addEventListener("pointerdown",function(e){var h=e.target.closest&&e.target.closest("header");if(!h||e.target.closest("button"))return;var rc=p.getBoundingClientRect();d={dx:e.clientX-rc.left,dy:e.clientY-rc.top};
      p.classList.add("moved","drag");p.style.left=rc.left+"px";p.style.top=rc.top+"px";p.style.right="auto";p.style.bottom="auto";try{h.setPointerCapture(e.pointerId);}catch(_){}e.stopPropagation();});
    p.addEventListener("pointermove",function(e){if(!d)return;var w=p.offsetWidth,h=p.offsetHeight;p.style.left=Math.max(4,Math.min(innerWidth-w-4,e.clientX-d.dx))+"px";p.style.top=Math.max(4,Math.min(innerHeight-h-4,e.clientY-d.dy))+"px";});
    var end=function(){d=null;p.classList.remove("drag");};p.addEventListener("pointerup",end);p.addEventListener("pointercancel",end);
    window.addEventListener("keydown",function(e){if(e.key==="Escape"&&p.classList.contains("show")){e.stopPropagation();wobClose();}},true);}
  function wobKeys(){var k=WOB.tgt?WOB.tgt.keys.slice():[];if(WOB.all&&WOB.tgt)k=k.concat(WOB.tgt.extra);return k.filter(function(x){return (WOB.defs||{})[x];});}
  function wobRow(k){
    var o=WOB.defs[k],v=wobCur(k),was=wobBase(k),chg=String(v)!==String(was),row=wobE("div","rw"+(chg?" ch":"")),lab=wobE("label",null,o.label||k);row.append(lab);
    var inp=null,t=o.type;
    if(t==="colour"){var sw=wobE("div","sw");WOB_TOK.forEach(function(c){var b=wobE("button","c"+(String(v).toUpperCase()===c[1]?" on":""));b.type="button";b.title=c[0];b.setAttribute("aria-label",c[0]);b.style.background=c[1];b.onclick=function(){wobSet(k,c[1]);};sw.append(b);});row.append(sw);}
    else if(typeof o.default==="number"){var rg=WOB_RG[k]||(/\.cam\.(\w+)$/.exec(k)&&WOB_CAM[/\.cam\.(\w+)$/.exec(k)[1]])||(/\.l\d+\.t$/.test(k)?[0,40,.5]:/\.d$/.test(k)?[4,40,.5]:[0,Math.max(1,o.default*3),Math.max(.01,o.default/20)]);
      inp=wobE("input");inp.type="range";inp.min=rg[0];inp.max=rg[1];inp.step=rg[2];inp.value=v;var out=wobE("output",null,String(v));inp.oninput=function(){out.textContent=inp.value;};inp.onchange=function(){wobSet(k,parseFloat(inp.value));};row.append(inp,out);}
    else if(typeof o.default==="boolean"){inp=wobE("input");inp.type="checkbox";inp.checked=v===true||v==="true";inp.onchange=function(){wobSet(k,inp.checked);};row.append(inp);}
    else if(/^beat\.[a-z]+\.l\d+$/.test(k)||/\.d$/.test(k)){inp=wobE("textarea");inp.maxLength=240;inp.value=String(v);inp.setAttribute("aria-label",o.label||k);if(/[؀-ۿ]/.test(String(v)))inp.dir="rtl";inp.onchange=function(){wobSet(k,inp.value);};row.append(inp);}
    else{inp=wobE("input");inp.type="text";inp.maxLength=120;inp.value=String(v);inp.onchange=function(){wobSet(k,inp.value);};row.append(inp);}
    if(chg)row.append(wobE("small","was",L("was","كان")+": "+String(was)));
    var sg=wobSug(k,v);if(sg){var s=wobE("small","sg",sg.t);if(sg.fix){var fx=wobBtn(L("Fix it","صلّحها"),"c",function(){wobSet(k,sg.fix);});fx.style.cssText="width:auto;height:32px;border-radius:10px;margin-left:8px;padding:0 10px;font:inherit;background:rgba(180,221,255,.12);color:#eef4f7;border:1px solid rgba(180,221,255,.22)";s.append(fx);}row.append(s);}
    if(chg&&WOB.lastKey===k)row.append(wobE("small","lv",WOB.lastLive?L("Shown on screen now.","ظاهر على الشاشة دلوقتي."):L("Draft only. The loader shows it the next time it plays.","مسودة. اللودر هيعرضها في المرة الجاية.")));
    return row;}
  function wobRender(){var p=WOB.el;if(!p||!WOB.tgt)return;var ch=Object.keys(WOB.draft).length;p.textContent="";
    var h=wobE("header");h.append(wobE("b",null,WOB.tgt.title),wobE("span","st",ch?L("Draft","مسودة")+" · "+ch:L("No changes","مفيش تغيير")));var x=wobBtn("×","x",wobClose,L("Close","اقفل"));h.append(x);p.append(h);
    var bd=wobE("div","bd"),ks=wobKeys();if(!ks.length)bd.append(wobE("p","mt",L("No editable values for this object yet.","مفيش قيم قابلة للتعديل للعنصر ده لسه.")));ks.forEach(function(k){bd.append(wobRow(k));});
    if(WOB.note)bd.append(wobE("small","sg",WOB.note));p.append(bd);
    var f=wobE("footer"),al=wobBtn(WOB.all?L("This object","العنصر ده"):L("All values","كل القيم"),"al",function(){WOB.all=!WOB.all;wobRender();}),
      un=wobBtn(L("Undo","تراجع"),"un",function(){wobUndo();}),rs=wobBtn(L("Reset","رجّع"),"rs",function(){Object.keys(WOB.draft).slice().forEach(function(k){wobSet(k,wobBase(k));});}),
      lk=wobBtn(L("Lock","اقفل القيم"),"lk",function(e){wobLock(e);});
    un.disabled=!WOB.undo.length;rs.disabled=!ch;lk.disabled=!ch;f.append(al,un,rs,lk);p.append(f);p.classList.add("show");}
  function wobLock(e){if(!e||!e.isTrusted||!Object.keys(WOB.draft).length)return;   // 39's own click only: not voice, not the hook, not a script
    var vals=JSON.parse(JSON.stringify(WOB.draft));WOB.note=L("Saving to the settings file…","بيتسجّل في ملف الإعدادات…");wobRender();
    fetch("/api/onboarding/lock",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({values:vals})}).then(function(r){return r.json().then(function(j){return {ok:r.ok,j:j};});}).then(function(r){
      if(r.ok&&r.j&&r.j.ok){Object.keys(vals).forEach(function(k){if(WOB.defs&&WOB.defs[k])WOB.defs[k].value=vals[k];if(String(WOB.draft[k])===String(vals[k]))delete WOB.draft[k];});WOB.undo=[];wobSave();
        WOB.note=L("Locked: "+r.j.saved+" values written to onboarding.settings.json.","اتقفل: "+r.j.saved+" قيمة اتكتبت في ملف الإعدادات.");}
      else WOB.note=L("Not locked: the brain refused it ("+((r.j&&r.j.error)||"error")+"). Your draft is kept.","ماتقفلش: المخ رفض ("+((r.j&&r.j.error)||"خطأ")+"). المسودة محفوظة.");
      wobRender();}).catch(function(){WOB.note=L("Not locked: the brain is not reachable. Your draft is kept.","ماتقفلش: المخ مش متاح. المسودة محفوظة.");wobRender();});}
  function wobClose(){if(WOB.el)WOB.el.classList.remove("show");if(WOB.ret)WOB.ret.classList.remove("show");WOB.tgt=null;cancelAnimationFrame(WOB.raf);
    if(WOB.paused){WOB.paused=false;try{if(JYF.on&&JYF.paused&&JYF.pp)JYF.pp.click();}catch(_){}}wobSync();}
  function wobTrack(){cancelAnimationFrame(WOB.raf);var t=WOB.tgt;if(!t||!t.el||!WOB.ret)return;
    if(!document.body.contains(t.el)){WOB.ret.classList.remove("show");}else{var b=t.el.getBoundingClientRect(),pad=8,s=WOB.ret.style;WOB.ret.classList.add("show");
      s.left=(b.left-pad)+"px";s.top=(b.top-pad)+"px";s.width=Math.max(28,b.width+pad*2)+"px";s.height=Math.max(28,b.height+pad*2)+"px";}
    WOB.raf=requestAnimationFrame(wobTrack);}
  function wobOpen(tgt){wobMount();WOB.tgt=tgt;WOB.all=false;WOB.undo=[];WOB.note="";WOB.lastKey=null;
    if(typeof JYF!=="undefined"&&JYF.on&&!JYF.paused&&JYF.pp){WOB.paused=true;JYF.pp.click();wobSync();}
    wobDefs().then(function(){wobRender();wobTrack();});}
  function wobOpenAt(x,y){var el=document.elementFromPoint(x,y),t=wobFind(el);if(!t)return "no editable object under the pointer";
    return wobIsOwner().then(function(ok){if(!ok)return "owner session only";wobOpen(t);return "ok";});}

  /* ---------- a double-tap on an editable object opens the panel; on empty space the old double-tap (skip) still runs ---------- */
  document.addEventListener("pointerup",function(e){
    var ov=e.target&&e.target.closest&&e.target.closest("#jy");if(!ov||e.button>0)return;var t=wobFind(e.target);if(!t){WOB.tap.t=0;return;}
    var now=performance.now(),tp=WOB.tap;
    if(now-tp.t<380&&Math.hypot(e.clientX-tp.x,e.clientY-tp.y)<40){tp.t=0;
      if(WOB.owner===false)return;   // known guest: keep the old behaviour
      e.stopPropagation();wobIsOwner().then(function(ok){if(ok)wobOpen(t);else if(typeof JYF!=="undefined"&&JYF.on)jySkipFilm();});}
    else{tp.t=now;tp.x=e.clientX;tp.y=e.clientY;}},true);
  window.addEventListener("hz-tweak",function(e){var d=e.detail||{};if(!document.body.classList.contains("jyfilm")&&!($("jyload")&&$("jyload").classList.contains("on")))return;try{wobOpenAt(d.x,d.y);}catch(_){}});

  /* ---------- the controls: Back, Pause, Next, Skip, Edit ---------- */
  function wobLive(){return typeof JYF!=="undefined"&&JYF.on&&document.body.classList.contains("jyfilm");}
  function wobBack(){if(!wobLive())return;if(JYF.t>2.5)jyChapter(JYF.ch);else jyChapter(Math.max(0,JYF.ch-1));}
  function wobNext(){if(!wobLive())return;if(JYF.ch<JY_FILM.length-1)jyChapter(JYF.ch+1);else jySkipFilm();}
  function wobPause(on){if(!wobLive()||!JYF.pp)return;if(JYF.paused!==on)JYF.pp.click();wobSync();}
  function wobSync(){if(!WOB.bar)return;var b=WOB.bar.querySelector(".pp");if(!b)return;var pz=!!(typeof JYF!=="undefined"&&JYF.paused);b.textContent=pz?L("Play","شغّل"):L("Pause","وقّف");b.setAttribute("aria-pressed",pz?"true":"false");}
  function wobBar(){if(WOB.bar||!document.body)return;var bar=wobE("div");bar.id="wobc";bar.setAttribute("role","toolbar");bar.setAttribute("aria-label",L("Story controls","تحكم القصة"));
    var gr=wobE("span","gr","⋮⋮");gr.setAttribute("aria-hidden","true");gr.title=L("Drag","اسحب");
    var pp=wobBtn(L("Pause","وقّف"),"pp",function(){wobPause(!JYF.paused);},null);pp.setAttribute("aria-pressed","false");
    var ed=wobBtn(L("Edit","عدّل"),"ed",function(){document.body.classList.toggle("wobedit");ed.setAttribute("aria-pressed",document.body.classList.contains("wobedit")?"true":"false");},L("Show what can be edited","وريني اللي ينفع يتعدّل"));ed.setAttribute("aria-pressed","false");
    bar.append(wobBtn(L("Skip","تخطّي"),"sk",function(){if(wobLive())jySkipFilm();}));   // 28 Nov 2026 (39): only Skip, as one button top right. Back, Pause, Next, Edit and the drag handle are gone (arrow keys still step).
    var d=null;gr.addEventListener("pointerdown",function(e){var rc=bar.getBoundingClientRect();d={dx:e.clientX-rc.left,dy:e.clientY-rc.top};bar.classList.add("moved");bar.style.left=rc.left+"px";bar.style.top=rc.top+"px";bar.style.bottom="auto";try{gr.setPointerCapture(e.pointerId);}catch(_){}});
    gr.addEventListener("pointermove",function(e){if(!d)return;bar.style.left=Math.max(4,Math.min(innerWidth-bar.offsetWidth-4,e.clientX-d.dx))+"px";bar.style.top=Math.max(4,Math.min(innerHeight-bar.offsetHeight-4,e.clientY-d.dy))+"px";});
    gr.addEventListener("pointerup",function(){d=null;});gr.addEventListener("pointercancel",function(){d=null;});
    document.body.append(bar);WOB.bar=bar;setInterval(function(){if(wobLive())wobSync();else if(document.body.classList.contains("wobedit"))document.body.classList.remove("wobedit");},400);
    window.addEventListener("keydown",function(e){if(!wobLive()||(WOB.el&&WOB.el.classList.contains("show")))return;var tg=e.target&&e.target.tagName;if(tg==="INPUT"||tg==="TEXTAREA")return;
      if(e.key==="ArrowRight"){e.preventDefault();wobNext();}else if(e.key==="ArrowLeft"){e.preventDefault();wobBack();}});}
  if(document.body)wobBar();else window.addEventListener("DOMContentLoaded",wobBar);

  /* ---------- voice ---------- */
  try{window.__hamza=window.__hamza||{};window.__hamza.onboarding=function(p){p=p||{};var op=String(p.op||p.action2||p.do||"").toLowerCase();
    if(op==="next"){if(!wobLive())return "the story is not playing";wobNext();return "next part";}
    if(op==="back"||op==="previous"||op==="prev"){if(!wobLive())return "the story is not playing";wobBack();return "back";}
    if(op==="pause"){wobPause(true);return "paused";}if(op==="play"||op==="resume"){wobPause(false);return "playing";}
    if(op==="skip"){if(!wobLive())return "the story is not playing";jySkipFilm();return "skipped";}
    if(op==="edit"){var t=wobFind(document.querySelector("#jy .jycapline"));if(!t)return "no caption on screen";return wobIsOwner().then(function(ok){if(!ok)return "owner session only";wobOpen(t);return "tweaks open on the caption";});}
    if(op==="undo")return wobUndo()?"undone":"nothing to undo";if(op==="close"){wobClose();return "closed";}
    if(op==="set"&&WOB.tgt&&p.id&&(WOB.defs||{})[p.id])return wobSet(String(p.id),p.value)?"shown now, a draft":"draft only";   // a draft, never a lock
    return "ops: next, back, pause, play, skip, edit, undo, close, set";};}catch(_){}

/* 61-bn-glasschat.js */
  /* ================= 28 Nov 2026 (BN) GLASS CHAT BRIDGE =================
     The floating liquid-glass chat (vendor/glasschat/glasschat.js) lives outside this closure. This bridge gives it the three things only the closure can reach:
     the roster, each agent's saved conversation, and the same send doors the backstage chat and the old widget use. Nothing here approves, sends a decision or publishes. */
  window.HZGLASS_BRIDGE={
   roster:function(){var o=[],k;for(k in nodes){if(nodes[k]&&nodes[k].agent&&k!=="HM")o.push(k);}return o;},
   hamza:function(){var l=hzStoreAll(),o=[];l.forEach(function(x){if(x&&x.who!=="call"&&x.text)o.push({me:x.who==="you",t:String(x.text),ts:Date.parse(x.at)||0});});return o;},
   hist:function(code){return wsHGet(code).map(function(m){return {me:m.r==="me",t:String(m.t||""),ts:m.ts||0,bad:m.how==="blocked"};});},
   send:function(code,text){text=String(text||"").trim();if(!text)return false;
    if(code==="HM"||!code){try{hzSubmit(text,null);}catch(_){return false;}return true;}
    if(!wsOnline()){wsOff();return false;}var a=wsAg(code),t=text.length>4000?text.slice(0,4000)+"…":text;
    if(code==="KR"){send({type:"brief",task:t});wsTPush(a,{t:t,how:"karsa"});}else{send({agentCode:code,task:t});wsTPush(a,{t:t,how:"direct"});}
    try{wsChatRender(true);}catch(_){}return true;},
   state:function(){return HZ&&HZ.state||"off";}};

/* 62-ws-pp-card.js */
  /* ================= 29 Nov 2026 WS: PP STATUS CARD (spatial, read-only) =================
     Frosted-glass card tethered to the Pitch Studio world (PP's own environment). Shows PP's current lane (updating, enhancing, fixing, upgrading),
     the last change and the next change. Source: runs/PP-backlog.json through GET /api/pp/status, polled every 5 s (live sync, no reload).
     Lane rule: backlog.current_lane if PP wrote one; else the lane of the first in_progress item; else "updating" when nothing is in progress.
     Last change: backlog.last_change, else the backlog's updated date. Next change: backlog.next_change, else the first open item (fix, enhance, upgrade).
     Nothing here edits the backlog, a model, the camera or an approval. Voice: stageShow action "pp_card" (ops show, hide, toggle, say).
     Gesture: every control is a real button inside #wspp, which 17-hands.js pinch-clicks. No WebGL: the card docks and the tether hides. */
  var WSPP={el:null,svg:null,p:null,dt:null,on:false,data:null,mt:0,x:0,y:0,t:0,poll:0,err:"",v:GL_OK?new THREE.Vector3():null,sig:""};
  var WSPP_L=[["updating","Updating","بيحدّث"],["enhancing","Enhancing","بيحسّن"],["fixing","Fixing","بيصلّح"],["upgrading","Upgrading","بيطوّر"]];
  var WSPP_MAP={fix:"fixing",enhance:"enhancing",upgrade:"upgrading"};
  function wsppEsc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function wsppAnchor(){var n=window.nodes&&nodes.PP;if(GL_OK&&n&&n.group)return {g:n.group};return wsppEnv();}   // 29 Nov: the card and reticle tether to PP's own node; the Pitch Studio world is only the fallback
  function wsppEnv(){return (window.__envList||[]).filter(function(e){return e.id==="pitch-studio";})[0]||null;}
  function wsppItems(b){var o=[];["fix","enhance","upgrade"].forEach(function(k){((b.lanes||{})[k]||[]).forEach(function(i){o.push({lane:k,i:i});});});return o;}
  function wsppView(b){var all=wsppItems(b),prog=all.filter(function(x){return x.i.status==="in_progress";})[0],open=all.filter(function(x){return x.i.status==="open"||x.i.status==="preview";})[0];
    var cur=b.current_lane&&WSPP_L.some(function(l){return l[0]===b.current_lane;})?b.current_lane:prog?WSPP_MAP[prog.lane]:"updating";
    var counts={};["fix","enhance","upgrade"].forEach(function(k){var a=((b.lanes||{})[k]||[]);counts[k]=[a.filter(function(i){return i.status==="open"||i.status==="in_progress"||i.status==="preview";}).length,a.length];});
    var last=b.last_change||(b.updated?(L("Backlog updated ","الباكلوج اتحدّث ")+b.updated):L("No change logged yet","لسه مفيش تغيير متسجّل"));
    var nx=b.next_change||(open?(open.i.id+" · "+open.i.item):L("Nothing queued","مفيش حاجة في الدور"));
    var tested=all.filter(function(x){return x.i.tested;}).length;
    return {cur:cur,counts:counts,last:last,next:nx,total:all.length,tested:tested,blocked:all.filter(function(x){return x.i.status==="blocked"||x.i.blocked_by;}).length};}
  function wsppMount(){if(WSPP.el||!document.body)return;var l=document.createElement("section");l.id="wspp";l.className="off";l.setAttribute("role","group");l.setAttribute("aria-live","polite");l.setAttribute("aria-label","PP status");
    l.innerHTML='<header><b>PP</b><em>'+L("Pitch Studio","استوديو البيتش")+'</em><button type="button" data-op="hide" aria-label="'+L("Close PP card","اقفل كارت PP")+'">&times;</button></header><div class="lanes" role="list"></div><dl></dl><div class="mx"></div><div class="ct"><button type="button" data-op="say">'+L("Read it aloud","اقراها بصوت")+'</button><button type="button" data-op="refresh">'+L("Refresh","حدّث")+'</button></div><p class="nt"></p>';
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){l.addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});
    l.querySelectorAll("button").forEach(function(b){b.onclick=function(ev){ev.stopPropagation();try{userInput();}catch(_){}wsppOp(b.getAttribute("data-op"));};});
    document.body.append(l);WSPP.el=l;
    var s=document.createElementNS("http://www.w3.org/2000/svg","svg");s.id="wsppT";s.setAttribute("aria-hidden","true");var p=document.createElementNS("http://www.w3.org/2000/svg","path");p.setAttribute("class","tt");var d=document.createElementNS("http://www.w3.org/2000/svg","circle");d.setAttribute("r","3");d.setAttribute("class","td");s.append(p,d);document.body.append(s);WSPP.svg=s;WSPP.p=p;WSPP.dt=d;
    var rt=document.createElement("div");rt.id="wsppR";rt.setAttribute("aria-hidden","true");rt.innerHTML='<i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i>';document.body.append(rt);WSPP.rt=rt;}
  function wsppFetch(){fetch(withT(BASE+"/api/pp/status"),{cache:"no-store",headers:TOKEN?{Authorization:"Bearer "+TOKEN}:{}}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();}).then(function(j){WSPP.err="";if(j.mtime!==WSPP.mt){WSPP.mt=j.mtime;WSPP.data=j.backlog;WSPP.ib=j.idea_bank;WSPP.ld=j.last_drop;WSPP.sig="";}}).catch(function(){WSPP.err=L("Backlog not reachable. Showing the last known state.","الباكلوج مش متاح. بعرض آخر حالة.");WSPP.sig="";});}
  function wsppPaint(){if(!WSPP.el)return;var el=WSPP.el,b=WSPP.data,sig=[WSPP.mt,WSPP.err,LANG,JSON.stringify(WSPP.ib||0),JSON.stringify(WSPP.ld||0)].join("|");if(sig===WSPP.sig)return;WSPP.sig=sig;
    if(!b){el.querySelector(".lanes").innerHTML="";el.querySelector("dl").innerHTML="";el.querySelector(".mx").innerHTML="";el.querySelector(".nt").textContent=WSPP.err||L("Waiting for the backlog.","مستني الباكلوج.");return;}
    var v=wsppView(b);
    el.querySelector(".lanes").innerHTML=WSPP_L.map(function(l){return '<span role="listitem" class="'+(l[0]===v.cur?"on":"")+'">'+L(l[1],l[2])+'</span>';}).join("");
    var ibN=WSPP.ib&&typeof WSPP.ib.count==="number"?String(WSPP.ib.count):null,ld=WSPP.ld&&(WSPP.ld.title||WSPP.ld.id)?(WSPP.ld.title||WSPP.ld.id)+(WSPP.ld.date?" · "+WSPP.ld.date:"")+(WSPP.ld.audit?" · "+WSPP.ld.audit:""):null;
    el.querySelector("dl").innerHTML='<dt>'+L("Status","الحالة")+'</dt><dd>'+L("Pitch Studio lab only. Never touches production.","معمل بيتش ستوديو بس. مبيلمسش الإنتاج.")+'</dd><dt>'+L("Last drop","آخر دروب")+'</dt><dd>'+(ld?wsppEsc(ld):L("No drop yet. PP runs on demand.","لسه مفيش دروب. PP بيشتغل عند الطلب."))+'</dd><dt>'+L("Idea Bank","بنك الأفكار")+'</dt><dd>'+(ibN!=null?ibN+L(" ideas"," فكرة"):L("Count not reported yet","العدد لسه مش متسجّل"))+'</dd><dt>'+L("Last change","آخر تغيير")+'</dt><dd>'+wsppEsc(v.last)+'</dd><dt>'+L("Next change","التغيير الجاي")+'</dt><dd>'+wsppEsc(v.next)+'</dd>';
    el.querySelector(".mx").innerHTML=[["fix",L("Fix","إصلاح")],["enhance",L("Enhance","تحسين")],["upgrade",L("Upgrade","تطوير")]].map(function(k){var c=v.counts[k[0]];return '<div><small>'+k[1]+'</small><b>'+c[0]+' / '+c[1]+'</b></div>';}).join("");
    el.querySelector(".nt").textContent=(WSPP.err?WSPP.err+" ":"")+L("Tested "+v.tested+" of "+v.total+". Blocked "+v.blocked+". Drafts wait for Tarek.","اتجرّب "+v.tested+" من "+v.total+". متعطّل "+v.blocked+". المسودات مستنية طارق.");}
  function wsppSay(){var b=WSPP.data;if(!b)return "PP backlog is not loaded yet.";var v=wsppView(b);var m="PP is "+v.cur+". Last change: "+v.last+". Next change: "+v.next+".";try{if(window.__hamza&&__hamza.speak)__hamza.speak(m);}catch(_){}try{toast(m);}catch(_){}return m;}
  function wsppOp(op){op=String(op||"toggle").toLowerCase();wsppMount();
    if(op==="show"||op==="select"||(op==="toggle"&&!WSPP.on)){WSPP.on=true;WSPP.el.classList.remove("off");wsppFetch();clearInterval(WSPP.poll);WSPP.poll=setInterval(wsppFetch,5000);return "PP status card open.";}
    if(op==="hide"||op==="close"||op==="toggle"){WSPP.on=false;WSPP.el.classList.add("off");clearInterval(WSPP.poll);WSPP.poll=0;WSPP.svg.style.display="none";WSPP.rt.style.display="none";return "PP status card closed.";}
    if(op==="refresh"){wsppFetch();return "Refreshing PP.";}
    if(op==="say"||op==="read"){return wsppSay();}
    return "Unknown op "+op;}
  function wsppVoice(p){p=p||{};return wsppOp(p.op||"show");}
  try{window.__hamza=window.__hamza||{};window.__hamza.ppCard=wsppVoice;}catch(_){}
  function wsppTick(){requestAnimationFrame(wsppTick);if(document.hidden||!WSPP.on||!WSPP.el)return;WSPP.t++;if(WSPP.t%2)return;wsppPaint();
    var W=innerWidth,H=innerHeight,phone=W<640,en=wsppAnchor(),el=WSPP.el,cw=el.offsetWidth||280,ch=el.offsetHeight||200,ax=W*.5,ay=H*.5,front=true;
    if(GL_OK&&en&&en.g){en.g.getWorldPosition(WSPP.v);WSPP.v.project(camera);front=WSPP.v.z<1;ax=(WSPP.v.x*.5+.5)*W;ay=(-WSPP.v.y*.5+.5)*H;}
    var tx,ty;if(!GL_OK||!en||phone){tx=phone?(W-cw)/2:W-cw-18;ty=phone?H-ch-96:86;}else{tx=ax+28;ty=ay-ch-18;}
    tx=Math.max(8,Math.min(W-cw-8,tx));ty=Math.max(70,Math.min(H-ch-80,ty));
    WSPP.x+=(tx-WSPP.x)*(REDUCED?1:.22);WSPP.y+=(ty-WSPP.y)*(REDUCED?1:.22);
    el.style.transform="translate3d("+WSPP.x.toFixed(1)+"px,"+WSPP.y.toFixed(1)+"px,0)";
    var show=GL_OK&&en&&front&&!phone;WSPP.svg.style.display=show?"":"none";WSPP.rt.style.display=show?"":"none";
    if(show){var sx=Math.max(WSPP.x,Math.min(WSPP.x+cw,ax)),sy=ay<WSPP.y?WSPP.y:(ay>WSPP.y+ch?WSPP.y+ch:WSPP.y+ch/2);
      WSPP.p.setAttribute("d","M"+sx.toFixed(1)+","+sy.toFixed(1)+" Q"+((sx+ax)/2).toFixed(1)+","+(Math.min(sy,ay)-24).toFixed(1)+" "+ax.toFixed(1)+","+ay.toFixed(1));
      WSPP.dt.setAttribute("cx",ax.toFixed(1));WSPP.dt.setAttribute("cy",ay.toFixed(1));
      WSPP.rt.style.transform="translate3d("+(ax-32).toFixed(1)+"px,"+(ay-32).toFixed(1)+"px,0)";}}
  requestAnimationFrame(wsppTick);

  /* 29 Nov: selecting PP's sphere (click, voice focus_agent or pinch) opens the card; the corner-bracket reticle follows it. Nothing else is touched. */
  setInterval(function(){try{if(cardCode==="PP"&&acard&&acard.classList.contains("show")&&!WSPP.on&&!WSPP.dis){WSPP.dis=1;wsppOp("show");}else if(cardCode!=="PP"){WSPP.dis=0;}}catch(_){}},600);

/* 63-bn-gen-card.js */
  /* ================= 29 Nov 2026 BN: GENERATION CARD (UNMADE step 20, U9 Generation) =================
     A frosted-glass card that shows each file El Generator saves into the run folder (image, shot, estimated and billed cost, cap)
     and, after the one cheap draft, holds 39's Go. Source: stage events gen_output / gen_blocked / gen_go from the brain.
     Go is a real click only (event.isTrusted): a gesture, a swipe or a script never sends it. The brain refuses every other shot until Go is recorded.
     Files are served read-only from /wfile/generations/<run>/. Nothing here spends; the brain's gated tool does. */
  var BNG={el:null,chain:null,items:[],blocked:"",go:false,cap:0,spent:0};
  function bngEsc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function bngUsd(n){return "$"+(Math.round(Number(n||0)*10000)/10000);}
  function bngDraw(){
    if(!BNG.el){var d=document.createElement("section");d.id="bngen";d.setAttribute("aria-label","Generation");document.body.appendChild(d);BNG.el=d;}
    var el=BNG.el,hasDraft=BNG.items.some(function(i){return i.mode==="draft";}),waiting=hasDraft&&!BNG.go;
    var h='<header><b>U9 · GENERATION</b><em>'+(BNG.cap?bngUsd(BNG.spent)+' / '+bngUsd(BNG.cap):'')+'</em><button type="button" class="bngx" aria-label="Close">×</button></header>';
    if(BNG.blocked)h+='<p class="bngb" role="status">'+bngEsc(BNG.blocked)+'</p>';
    h+='<div class="bngl">'+BNG.items.map(function(i){return '<figure><a href="'+bngEsc(i.url)+'" target="_blank" rel="noopener"><img src="'+bngEsc(i.url)+'" alt="'+bngEsc("Shot "+i.shot_id+", generated image")+'" loading="lazy"></a><figcaption><b>Shot '+bngEsc(i.shot_id)+' · '+bngEsc(i.mode)+'</b><span>AI-generated · est '+bngUsd(i.estimated_cost_usd)+' · billed '+bngUsd(i.billed_cost_usd)+'</span></figcaption></figure>';}).join("")+'</div>';
    if(waiting)h+='<div class="bnga"><span>The draft is ready. Nothing else is generated until you say go.</span><button type="button" class="bngg">Go</button></div>';
    else if(hasDraft)h+='<div class="bnga"><span>Go given. The rest of the approved shots are running.</span></div>';
    el.innerHTML=h;el.classList.toggle("on",true);
    var x=el.querySelector(".bngx");if(x)x.onclick=function(){el.classList.remove("on");};
    var g=el.querySelector(".bngg");if(g)g.onclick=function(ev){if(!ev.isTrusted)return;try{ws.send(JSON.stringify({type:"gen_go",chainId:BNG.chain}));g.disabled=true;g.textContent="…";}catch(_){}};
  }
  function hgOnEvent(e){
    if(!e||!e.type)return;
    if(e.type==="gen_output"){if(BNG.chain!==e.chainId){BNG.chain=e.chainId;BNG.items=[];BNG.go=false;}BNG.items.push(e);BNG.cap=e.cap_usd||BNG.cap;BNG.spent=e.spent_usd||BNG.spent;BNG.blocked="";bngDraw();}
    else if(e.type==="gen_blocked"){BNG.chain=e.chainId;BNG.blocked="BLOCKED: "+e.why+". Nothing was generated for this step.";bngDraw();}
    else if(e.type==="gen_go"&&e.chainId===BNG.chain){BNG.go=true;if(e.state){BNG.spent=e.state.spent_usd;BNG.cap=e.state.cap_usd||BNG.cap;}bngDraw();}
  }

/* 64-ws-live-bind.js */
/* ================= 64 WS LIVE BIND (29 Nov 2026, Wasla, HAMZA-CORE-RUNTIME-001) =================
   Update the content, never the whole stage. The open File viewer, the Media panel and the review stack follow the brain's events
   in place. No reload, no renderer rebuild, no camera change. Each repaint keeps zoom, phone/desktop view, the card in front and
   any note the user is typing. Nothing here approves, sends or publishes. */
var WSLB={t:{},mediaSig:"",mediaPending:false,log:[]};
function wslbNote(s){try{WSLB.log.push(Date.now()+" "+s);if(WSLB.log.length>60)WSLB.log.shift();}catch(_){}}
function wslbBustUrl(u,o){if(!o||!o.bust||!u)return u;var h=u.indexOf("#"),base=h<0?u:u.slice(0,h),hash=h<0?"":u.slice(h);return base+(base.indexOf("?")<0?"?":"&")+"_b="+o.bust+hash;}
function wslbSame(f,p){if(!f||!p)return false;p=String(p);var n=String(f.name||""),fp=String(f.path||f.url||"");
  if(fp&&(p===fp||p.slice(-fp.length)===fp||fp.slice(-p.length)===p))return true;
  var base=p.split("/").pop();return !!n&&base===n;}
function wslbLater(k,fn,ms){clearTimeout(WSLB.t[k]);WSLB.t[k]=setTimeout(fn,ms);}
// the file viewer: the open file was written again, so redraw that one file with a fresh URL
function wslbViewer(e){var w=HQ.st.viewer;if(!w||!w.open||!w.opts||!w.opts.file)return;
  if(e.type==="file"&&!wslbSame(w.opts.file,e.path))return;
  wslbLater("viewer",function(){var w2=HQ.st.viewer;if(!w2||!w2.open||!w2.opts||!w2.opts.file)return;
    var b=HQ.el.viewer.querySelector(".hqb"),sc=b?b.scrollTop:0;w2.opts.bust=Date.now();hqRender("viewer");if(b)b.scrollTop=sc;wslbNote("viewer refreshed "+(w2.opts.file.name||""));
    try{hqSub("viewer",(HQ.el.viewer.querySelector(".sub").textContent||"").replace(/\s*·\s*UPDATED.*$/,"")+"  ·  "+L("UPDATED","اتحدّث"));}catch(_){}},450);}
// the media panel: new media in the overview appears in the list; a playing video is never interrupted
function wslbMediaSig(){try{return JSON.stringify(hqMediaList().map(function(x){return [x.src,x.name,x.url];}));}catch(_){return "";}}
function wslbMedia(){var w=HQ.st.media;if(!w||!w.open)return;var sig=wslbMediaSig();if(sig===WSLB.mediaSig)return;
  var b=HQ.el.media.querySelector(".hqb"),v=b&&b.querySelector("video");
  if(v&&!v.paused&&!v.ended){WSLB.mediaPending=true;return;}
  var cur=null;try{var ch=HQ.mediaCh,l=hqMediaList().filter(function(x){return ch==="all"||x.src===ch;});}catch(_){}
  WSLB.mediaSig=sig;WSLB.mediaPending=false;hqRender("media");wslbNote("media list refreshed");}
document.addEventListener("pause",function(ev){if(WSLB.mediaPending&&ev.target&&ev.target.tagName==="VIDEO")wslbLater("media",wslbMedia,300);},true);
document.addEventListener("ended",function(ev){if(WSLB.mediaPending&&ev.target&&ev.target.tagName==="VIDEO")wslbLater("media",wslbMedia,300);},true);
// the review stack: keep the card in front and the typed note while the list reloads
function wslbReview(e){if(!RV.el||!RV.el.classList.contains("show")||RV.busy)return;
  if(!/^(hold|approved|sent_back|chain_stopped|question|answered|done|hello|deck_ready)$/.test(e.type)&&!(e.type==="checkpoint"))return;
  wslbLater("review",function(){if(RV.busy||!RV.el.classList.contains("show"))return;var cur=RV.items[RV.i],ta=RV.el.querySelector(".rvc.d0 textarea"),note=ta?ta.value:"",focus=ta&&document.activeElement===ta;
    rvLoad().then(function(){if(cur){var k=RV.items.findIndex(function(x){return x.chainId===cur.chainId;});if(k>=0)RV.i=k;}rvRender();
      var t2=RV.el.querySelector(".rvc.d0 textarea");if(t2&&note){t2.value=note;var sb=t2.closest(".rvsb");if(sb)sb.classList.add("open");if(focus)t2.focus();}wslbNote("review refreshed");},function(){});},500);}
function wslbOnEvent(e){if(!e||!e.type)return;
  if(e.type==="file"||e.type==="deliverable"||e.type==="deck_ready"||e.type==="build_landed"||e.type==="hello")wslbViewer(e);
  if(e.type==="overview"||e.type==="hello")wslbLater("media",wslbMedia,250);
  wslbReview(e);}
// if the socket dropped, the hello on reconnect repaints everything that is open (see wslbOnEvent)
setTimeout(function(){WSLB.mediaSig=wslbMediaSig();},2000);
try{window.__hamza=window.__hamza||{};window.__hamza.liveBind=WSLB;}catch(_){}

/* 65-ws-hex.js */
/* 29 Nov 2026 WS: hexagon avatar tweaks. Double-click (a hand double-pinch sends a dblclick) or voice act "hex_avatar" opens a small glass card for THAT avatar:
   gradient angle, swap stops, undo, reset. Edits are a draft held in this browser until 39 presses Lock. No colour outside the cobalt / ice-cyan family can be typed in. Prefix wshx. */
(function(){
  var KEY="hz-hexav-draft",LK="hz-hexav-locked",D={},LOCKED={},UNDO=[],card=null,cur=null;
  function ld(k){try{return JSON.parse(localStorage.getItem(k)||"{}")||{};}catch(_){return {};}}
  function sv(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(_){}}
  D=ld(KEY);LOCKED=ld(LK);
  function en(){return (typeof LANG!=="undefined"&&LANG==="ar")?1:0;}
  function T(e,a){return en()?a:e;}
  function els(c){return [].slice.call(document.querySelectorAll('.wsav[data-c="'+c+'"]'));}
  function apply(c){var v=D[c]||LOCKED[c];els(c).forEach(function(el){if(v){el.style.setProperty("--hxa",v.a+"deg");if(v.s){el.style.setProperty("--hx1",v.h2);el.style.setProperty("--hx2",v.h1);}else{el.style.removeProperty("--hx1");el.style.removeProperty("--hx2");}}else{["--hxa","--hx1","--hx2"].forEach(function(k){el.style.removeProperty(k);});}});}
  function base(c){var el=els(c)[0];if(!el)return {a:135,s:0};var cs=getComputedStyle(el);return {a:parseInt(cs.getPropertyValue("--hxa"))||135,s:0};}
  function val(c){return D[c]||LOCKED[c]||{a:base(c).a,s:0};}
  function mk(){if(card)return;card=document.createElement("section");card.id="wshx";card.setAttribute("role","dialog");card.setAttribute("aria-label",T("Avatar tweaks","تعديل الأفاتار"));document.body.append(card);
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){card.addEventListener(t,function(e){e.stopPropagation();},{passive:true});});
    window.addEventListener("keydown",function(e){if(e.key==="Escape"&&card.classList.contains("show"))close();});}
  function render(){if(!card||!cur)return;var v=val(cur),n=Object.keys(D).length;
    card.innerHTML='<header><b></b><span class="st"></span><button type="button" class="x" aria-label="Close">&times;</button></header>'+
    '<label>'+T("Gradient angle","زاوية التدرج")+' <output>'+v.a+'&deg;</output><input type="range" min="0" max="359" step="1" value="'+v.a+'"></label>'+
    '<div class="r"><button type="button" data-k="swap">'+T("Swap stops","اعكس الألوان")+'</button><button type="button" data-k="undo">'+T("Undo","تراجع")+'</button><button type="button" data-k="reset">'+T("Reset","رجّع")+'</button></div>'+
    '<p>'+T("Colours stay in the cobalt and ice-cyan family. Edits are a draft until 39 presses Lock.","الألوان بتفضل في عائلة الكوبالت والسماوي. التعديل مسودة لحد ما 39 يضغط قفل.")+'</p>'+
    '<div class="r"><button type="button" data-k="lock" class="lk">'+T("Lock (39 only)","قفل (39 بس)")+'</button></div>';
    card.querySelector("b").textContent=cur;card.querySelector(".st").textContent=D[cur]?T("Draft","مسودة"):LOCKED[cur]?T("Locked","مقفول"):T("Shipped","الأصلي");
    var inp=card.querySelector("input"),o=card.querySelector("output");
    inp.oninput=function(){o.textContent=inp.value+"°";set(cur,{a:+inp.value,s:val(cur).s},true);};
    card.querySelector(".x").onclick=close;
    card.querySelectorAll("[data-k]").forEach(function(b){b.onclick=function(){act(b.getAttribute("data-k"));};});}
  function snap(c){UNDO.push({c:c,v:D[c]?JSON.parse(JSON.stringify(D[c])):null});if(UNDO.length>50)UNDO.shift();}
  function set(c,v,quiet){if(!quiet||!UNDO.length||UNDO[UNDO.length-1].c!==c)snap(c);D[c]=v;sv(KEY,D);apply(c);if(!quiet)render();else{var s=card&&card.querySelector(".st");if(s)s.textContent=T("Draft","مسودة");}}
  function act(k){if(!cur)return "no avatar open";
    if(k==="swap"){var v=val(cur);set(cur,{a:v.a,s:v.s?0:1});}
    else if(k==="undo"){var u=UNDO.pop();if(!u)return "nothing to undo";if(u.v)D[u.c]=u.v;else delete D[u.c];sv(KEY,D);apply(u.c);render();}
    else if(k==="reset"){snap(cur);delete D[cur];delete LOCKED[cur];sv(KEY,D);sv(LK,LOCKED);apply(cur);render();}
    else if(k==="lock"){/* only a real click by 39 counts; voice and gesture cannot reach this */return "lock needs 39's own click";}
    return "ok";}
  function open(c,x,y){if(!c)return "no avatar";mk();cur=c;render();card.classList.add("show");
    var w=card.offsetWidth||260,h=card.offsetHeight||200,px=Math.max(8,Math.min(innerWidth-w-8,(x||innerWidth/2)-w/2)),py=Math.max(8,Math.min(innerHeight-h-8,(y||innerHeight/2)-h-18));
    card.style.left=px+"px";card.style.top=py+"px";return "opened "+c;}
  function close(){if(card)card.classList.remove("show");cur=null;}
  document.addEventListener("dblclick",function(e){var a=e.target.closest&&e.target.closest(".wsav[data-c]");if(!a)return;e.preventDefault();e.stopPropagation();open(a.getAttribute("data-c"),e.clientX,e.clientY);},true);
  /* keep applied after the dock rebuilds */
  try{new MutationObserver(function(){Object.keys(D).concat(Object.keys(LOCKED)).forEach(apply);}).observe(document.body,{childList:true,subtree:true});}catch(_){}
  try{window.__hamza=window.__hamza||{};window.__hamza.hexAvatar=function(p){p=p||{};var op=p.op||"open",c=String(p.code||p.agent||cur||"").toUpperCase();
    if(op==="open")return open(c);if(op==="close"){close();return "closed";}
    if(!c)return "name an agent code";if(cur!==c){mk();cur=c;}
    if(op==="angle"){set(c,{a:((+p.angle||0)%360+360)%360,s:val(c).s});return "angle set (draft)";}
    return act(op);};}catch(_){}
})();

/* 66-ws-brandlock.js */
/* 29 Nov 2026 WS: NOJARA logo lock. If anything removes #brand, empties it, or moves it out of the top bar / body, put it back at once. Never touches the image source or the approval controls. */
(function(){
  var SRC="assets/nojara-logo-white.png",keep=null,busy=false;
  function wsbl(){
    if(busy)return;busy=true;
    try{
      var b=document.getElementById("brand");
      if(b&&!keep)keep=b;
      if(!b&&keep){b=keep;}
      if(!b){b=document.createElement("div");b.id="brand";b.innerHTML='<img src="'+SRC+'" alt="NOJARA"><span>HAMZA</span>';keep=b;}
      if(!b.querySelector("img")){var im=document.createElement("img");im.src=SRC;im.alt="NOJARA";b.insertBefore(im,b.firstChild);}
      var host=document.getElementById("hzTopBar");
      var slot=host&&host.querySelector(".hz-top-center-logos");
      var want=(document.body.classList.contains("wshud")&&slot)?slot:document.body;
      if(b.parentNode!==want&&!(want===document.body&&b.parentNode&&b.parentNode.id==="hzTopBar"))want.appendChild(b);
      ["display","visibility","opacity"].forEach(function(p){if(b.style.getPropertyValue(p))b.style.removeProperty(p);});
      if(b.hasAttribute("hidden"))b.removeAttribute("hidden");
      if(b.getAttribute("aria-hidden"))b.removeAttribute("aria-hidden");
    }catch(e){}
    busy=false;
  }
  try{new MutationObserver(wsbl).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["class","style","hidden","aria-hidden"]});}catch(e){}
  setInterval(wsbl,1000);wsbl();
})();

/* 67-bn-pins.js */
/* 29 Nov 2026 BN: 3D spatial annotation pins v2. Double-click anything on the stage canvas (a hand double-pinch sends a dblclick): an object, an agent,
   a tether, an environment or empty space. It raycasts, drops a pin at the exact hit point, records WHAT was hit (target type + id + element) and WHERE (x,y,z),
   and opens a glass card: note or change directive, links (YouTube / web), images, attachments, and a route to the responsible agent.
   Pins keep their world position and save on this device. "Send to agent" is a deliberate click and dispatches an ordinary task; it never approves anything.
   Camera, pick and single-click code are untouched. Names start with bnPin. */
(function(){
  if(typeof GL_OK==="undefined"||!GL_OK)return;
  var KEY="bn-pins-v2",OLD="bn-pins-v1",PINS=[],open=null,root=null,card=null,grp=null,raf=0,E={};
  function bnPinRead(k){try{var a=JSON.parse(localStorage.getItem(k)||"[]");return Array.isArray(a)?a:[];}catch(_){return [];}}
  function load(){var a=bnPinRead(KEY);return a.length?a:bnPinRead(OLD);}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(PINS.map(function(p){return {id:p.id,x:p.x,y:p.y,z:p.z,text:p.text,kind:p.kind,target:p.target,route:p.route,links:p.links,images:p.images,files:p.files,status:p.status,sentAt:p.sentAt,t:p.t};})));}catch(_){}}
  function bnPinSafeUrl(u){u=String(u||"").trim();if(!u)return "";if(!/^https?:\/\//i.test(u))u="https://"+u;try{var x=new URL(u);return /^https?:$/.test(x.protocol)&&x.hostname.indexOf(".")>0?x.href:"";}catch(_){return "";}}
  function bnPinLinkKind(u){return /(^|\.)(youtube\.com|youtu\.be)$/i.test(new URL(u).hostname)?"YouTube":"Web";}
  function bnPinEl(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
  // ---- what is under the pin: agent, tether of an agent, environment tether, environment (and the named element inside it), or open space
  function bnPinNodeName(c){try{var n=nodes&&nodes[c];return n&&n.agent&&n.agent.name?n.agent.name:c;}catch(_){return c;}}
  function bnPinEnvInfo(id){var l=window.__envList||[];for(var i=0;i<l.length;i++)if(l[i].id===id)return l[i];return null;}
  function bnPinEnvOwner(id){var e=bnPinEnvInfo(id),a=null;if(e)(e.workflow||[]).some(function(s){if(s&&s.agent&&s.agent!=="KR"){a=s.agent;return true;}return false;});return a||"BN";}
  function bnPinResolve(obj){var o=obj,el="",r={type:"space",id:"space",name:"Open space"};
    if(!obj)return r;
    for(;o;o=o.parent){var u=o.userData||{};
      if(!el&&o.name&&o!==obj.parent&&!/^(Mesh|Group|Object3D)$/.test(o.name))el=String(o.name).slice(0,40);
      if(u.bnEnv){return {type:"tether",id:"tether:"+u.bnEnv,name:"Tether to "+(bnPinEnvInfo(u.bnEnv)&&bnPinEnvInfo(u.bnEnv).name||u.bnEnv),owner:"BN",env:u.bnEnv};}
      if(u.tetherOf){return {type:"tether",id:"tether:"+u.tetherOf,name:"Tether "+bnPinNodeName(u.tetherOf)+" to Core",owner:u.tetherOf};}
      if(u.code){return {type:"agent",id:u.code,name:bnPinNodeName(u.code),owner:u.code};}
      if(u.envId){var ei=u.envId;return {type:"environment",id:ei,name:u.envName||ei,element:el||undefined,owner:bnPinEnvOwner(ei)};}}
    return r;}
  function bnPinHit(cx,cy){canvasPointer(cx,cy);raycaster.setFromCamera(mouse,camera);
    var hits=raycaster.intersectObjects(scene.children,true).filter(function(h){var o=h.object;if(!o.isMesh)return false;while(o){if(o.visible===false||(o.userData&&o.userData.noPick)||o===grp)return false;o=o.parent;}return true;});
    if(hits.length)return {point:hits[0].point.clone(),object:hits[0].object};
    var n=camera.getWorldDirection(new THREE.Vector3()),c=orbit?orbit.getWorldPosition(new THREE.Vector3()):new THREE.Vector3(),
        pl=new THREE.Plane().setFromNormalAndCoplanarPoint(n,c),pt=new THREE.Vector3();
    if(raycaster.ray.intersectPlane(pl,pt))return {point:pt,object:null};
    return {point:raycaster.ray.at(10,new THREE.Vector3()),object:null};}
  // ---- card
  function bnPinMount(){if(root)return;
    root=bnPinEl("div");root.id="bnPinRoot";document.body.appendChild(root);
    grp=new THREE.Group();grp.name="bnPins";grp.userData.noPick=true;scene.add(grp);
    card=bnPinEl("div");card.id="bnPinCard";card.setAttribute("role","dialog");card.setAttribute("aria-label","Annotation");
    card.innerHTML='<div class="bph"><span class="bpk">PIN</span><span class="bpc"></span><button type="button" class="bpx" aria-label="Close">×</button></div>'
     +'<div class="bpt"></div>'
     +'<div class="bpm"><button type="button" data-k="note" class="on">Note</button><button type="button" data-k="change">Change directive</button></div>'
     +'<textarea rows="3" maxlength="800" placeholder="Type feedback for this spot"></textarea>'
     +'<div class="bpl"><input type="url" class="bpu" placeholder="Paste a YouTube or web link" maxlength="400"><button type="button" class="bpa">Add</button></div>'
     +'<div class="bpy"></div>'
     +'<div class="bpg"><button type="button" class="bpi">Image</button><button type="button" class="bpz">Attach file</button><input type="file" class="bpfi" accept="image/*" multiple hidden><input type="file" class="bpff" multiple hidden></div>'
     +'<div class="bpr"><span>Route to</span><select class="bpo"></select></div>'
     +'<div class="bpn" role="status"></div>'
     +'<div class="bpf"><button type="button" class="bpd">Delete</button><button type="button" class="bps">Save</button><button type="button" class="bpsend">Send to agent</button></div>';
    root.appendChild(card);
    ["bpt","bpm","bpy","bpn","bpc","bpo"].forEach(function(c){E[c]=card.querySelector("."+c);});
    E.ta=card.querySelector("textarea");E.url=card.querySelector(".bpu");E.fi=card.querySelector(".bpfi");E.ff=card.querySelector(".bpff");E.note=E.bpn;
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu","click"].forEach(function(t){card.addEventListener(t,function(e){e.stopPropagation();},{passive:true});});
    card.addEventListener("keydown",function(e){e.stopPropagation();if(e.key==="Escape")bnPinClose(true);});
    E.ta.addEventListener("keydown",function(e){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();bnPinSaveOpen();}});
    E.url.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();bnPinAddLink();}});
    card.querySelector(".bpx").onclick=function(){bnPinClose(true);};
    card.querySelector(".bps").onclick=bnPinSaveOpen;
    card.querySelector(".bpd").onclick=function(){if(open)bnPinRemove(open.id);};
    card.querySelector(".bpa").onclick=bnPinAddLink;
    card.querySelector(".bpi").onclick=function(){E.fi.click();};card.querySelector(".bpz").onclick=function(){E.ff.click();};
    E.fi.onchange=function(){bnPinFiles(E.fi.files,"images");E.fi.value="";};E.ff.onchange=function(){bnPinFiles(E.ff.files,"files");E.ff.value="";};
    card.addEventListener("dragover",function(e){e.preventDefault();});
    card.addEventListener("drop",function(e){e.preventDefault();var fl=e.dataTransfer&&e.dataTransfer.files;if(!fl)return;Array.prototype.forEach.call(fl,function(f){bnPinFiles([f],/^image\//.test(f.type)?"images":"files");});});
    Array.prototype.forEach.call(E.bpm.querySelectorAll("button"),function(b){b.onclick=function(){if(open){open.kind=b.getAttribute("data-k");bnPinDraw();}};});
    E.bpo.onchange=function(){if(open)open.route=E.bpo.value;};
    card.querySelector(".bpsend").onclick=function(ev){if(ev.isTrusted)bnPinSend();};
    load().forEach(bnPinMake);}
  function bnPinSay(s,bad){if(E.note){E.note.textContent=s||"";E.note.classList.toggle("bad",!!bad);}}
  function bnPinRoutes(){var l=[],seen={};try{Object.keys(nodes||{}).forEach(function(c){var n=nodes[c];if(!n||!n.agent||seen[c])return;seen[c]=1;l.push([c,(n.agent.name||c)+" ("+c+")"]);});}catch(_){}
    if(!seen.KR)l.unshift(["KR","Karsa (KR)"]);return l;}
  function bnPinDraw(){var p=open;if(!p)return;
    E.bpc.textContent=p.x.toFixed(2)+", "+p.y.toFixed(2)+", "+p.z.toFixed(2);
    E.bpt.textContent=p.target.type.toUpperCase()+" · "+p.target.id+(p.target.element?" · "+p.target.element:"");
    Array.prototype.forEach.call(E.bpm.querySelectorAll("button"),function(b){b.classList.toggle("on",b.getAttribute("data-k")===p.kind);});
    E.ta.placeholder=p.kind==="change"?"State the change you want here (what, how much)":"Type feedback for this spot";
    E.bpo.innerHTML="";bnPinRoutes().forEach(function(r){var o=bnPinEl("option",null,r[1]);o.value=r[0];E.bpo.appendChild(o);});E.bpo.value=p.route;
    E.bpy.innerHTML="";
    p.links.forEach(function(l,i){var a=bnPinEl("a","bpchip",l.kind+" · "+l.url.replace(/^https?:\/\/(www\.)?/,"").slice(0,34));a.href=l.url;a.target="_blank";a.rel="noopener noreferrer";E.bpy.appendChild(bnPinX(a,"links",i));});
    p.images.forEach(function(m,i){var d=bnPinEl("span","bpchip bpimg");if(m.thumb){var im=document.createElement("img");im.src=m.thumb;im.alt=m.name;d.appendChild(im);}d.appendChild(bnPinEl("em",null,m.name.slice(0,22)+(m.path?"":" (local)")));E.bpy.appendChild(bnPinX(d,"images",i));});
    p.files.forEach(function(m,i){E.bpy.appendChild(bnPinX(bnPinEl("span","bpchip","File · "+m.name.slice(0,28)+(m.path?"":" (local)")),"files",i));});
    card.querySelector(".bpsend").textContent=p.status==="sent"?"Sent. Send again":"Send to agent";
    p.el.classList.toggle("sent",p.status==="sent");p.el.classList.toggle("chg",p.kind==="change");}
  function bnPinX(node,list,i){var w=bnPinEl("span","bpw");w.appendChild(node);var x=bnPinEl("button","bprm","×");x.type="button";x.setAttribute("aria-label","Remove");x.onclick=function(){if(open){open[list].splice(i,1);bnPinDraw();}};w.appendChild(x);return w;}
  function bnPinAddLink(){if(!open)return;var u=bnPinSafeUrl(E.url.value);if(!u){bnPinSay("That is not a web link.",true);return;}
    if(open.links.some(function(l){return l.url===u;})){E.url.value="";return;}
    open.links.push({url:u,kind:bnPinLinkKind(u)});E.url.value="";bnPinSay("");bnPinDraw();}
  function bnPinThumb(file){return new Promise(function(res){try{var u=URL.createObjectURL(file),im=new Image();im.onload=function(){var s=96/Math.max(im.width,im.height,1),c=document.createElement("canvas");c.width=Math.max(1,im.width*s|0);c.height=Math.max(1,im.height*s|0);c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);try{res(c.toDataURL("image/jpeg",.6));}catch(_){res("");}};im.onerror=function(){URL.revokeObjectURL(u);res("");};im.src=u;}catch(_){res("");}});}
  function bnPinFiles(fl,list){var p=open;if(!p||!fl)return;Array.prototype.slice.call(fl,0,6).forEach(function(f){
    var rec={name:f.name||"file",size:f.size,path:""};
    var done=function(){if(open===p)bnPinDraw();save();};
    (list==="images"?bnPinThumb(f):Promise.resolve("")).then(function(th){if(th)rec.thumb=th;p[list].push(rec);bnPinDraw();bnPinSay("Uploading "+rec.name+"…");
      return fetch("/api/room/upload",{method:"POST",credentials:"same-origin",headers:{"X-File-Name":encodeURIComponent(rec.name),"Content-Type":f.type||"application/octet-stream"},body:f}).then(function(r){return r.json();}).then(function(j){
        if(j&&j.ok){rec.path=j.path;bnPinSay("Saved "+rec.name+" to the room.");}else bnPinSay((j&&j.error)||"Upload failed. File kept on this device only.",true);done();}).catch(function(){bnPinSay("Upload failed. File kept on this device only.",true);done();});});});}
  // ---- pins
  function bnPinMake(d){var tg=d.target&&d.target.id?d.target:{type:"space",id:"space",name:"Open space"};
    var p={id:d.id||("pin-"+Date.now().toString(36)+Math.floor(Math.random()*1e4)),x:d.x,y:d.y,z:d.z,text:d.text||"",kind:d.kind==="change"?"change":"note",target:tg,route:d.route||tg.owner||"KR",
      links:Array.isArray(d.links)?d.links:[],images:Array.isArray(d.images)?d.images:[],files:Array.isArray(d.files)?d.files:[],status:d.status||"draft",sentAt:d.sentAt||0,t:d.t||Date.now()};
    var m=new THREE.Group();m.position.set(p.x,p.y,p.z);m.userData.noPick=true;
    var head=new THREE.Mesh(new THREE.SphereGeometry(.07,16,12),new THREE.MeshStandardMaterial({color:0x7fe9ff,emissive:0x2f7bff,emissiveIntensity:1.4,roughness:.25,metalness:.2,transparent:true,opacity:.95,depthTest:false}));
    var ring=new THREE.Mesh(new THREE.RingGeometry(.12,.145,32),new THREE.MeshBasicMaterial({color:0x7fe9ff,transparent:true,opacity:.7,side:THREE.DoubleSide,depthTest:false}));
    head.renderOrder=ring.renderOrder=999;m.add(head);m.add(ring);p.ring=ring;p.mesh=m;grp.add(m);
    var b=document.createElement("button");b.type="button";b.className="bnpin";b.setAttribute("aria-label","Annotation pin");b.innerHTML="<i></i>";
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){b.addEventListener(t,function(e){e.stopPropagation();},{passive:true});});
    b.addEventListener("click",function(e){e.stopPropagation();bnPinOpen(p);});
    root.appendChild(b);p.el=b;b.classList.toggle("sent",p.status==="sent");b.classList.toggle("chg",p.kind==="change");PINS.push(p);bnPinTick();return p;}
  function bnPinRemove(id){var i=PINS.findIndex(function(p){return p.id===id;});if(i<0)return;var p=PINS[i];
    grp.remove(p.mesh);p.mesh.traverse(function(o){if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});
    if(p.el.parentNode)p.el.parentNode.removeChild(p.el);PINS.splice(i,1);if(open===p)bnPinClose(false);save();}
  function bnPinOpen(p){open=p;E.ta.value=p.text;E.url.value="";bnPinSay("");card.classList.add("show");bnPinDraw();
    PINS.forEach(function(q){q.el.classList.toggle("on",q===p);});bnPinTick();setTimeout(function(){try{E.ta.focus({preventScroll:true});}catch(_){}},30);}
  function bnPinCommit(){if(!open)return;open.text=E.ta.value.trim();var u=E.url.value.trim();if(u){var s=bnPinSafeUrl(u);if(s&&!open.links.some(function(l){return l.url===s;}))open.links.push({url:s,kind:bnPinLinkKind(s)});E.url.value="";}open.t=Date.now();save();}
  function bnPinSaveOpen(){if(!open)return;bnPinCommit();bnPinClose(false);}
  function bnPinClose(keep){if(open&&keep)bnPinCommit();open=null;if(card)card.classList.remove("show");PINS.forEach(function(q){q.el.classList.remove("on");});}
  // the task text an agent receives: exact target id, coordinates, directive, links, uploaded file paths
  function bnPinTask(p){var L=["SPATIAL ANNOTATION "+p.id+" ("+(p.kind==="change"?"CHANGE DIRECTIVE":"NOTE")+") from 39 on the live stage.",
      "Target: "+p.target.type+" "+p.target.id+(p.target.element?" / element "+p.target.element:"")+" ("+p.target.name+")",
      "World position: x "+p.x.toFixed(3)+", y "+p.y.toFixed(3)+", z "+p.z.toFixed(3),
      "Text: "+(p.text||"(none)")];
    if(p.links.length)L.push("Links: "+p.links.map(function(l){return l.kind+" "+l.url;}).join(" ; "));
    var up=p.images.concat(p.files).filter(function(m){return m.path;});if(up.length)L.push("Attached files (in the workspace, open them): "+up.map(function(m){return m.path;}).join(" ; "));
    L.push(p.kind==="change"?"Do the change on a draft or copy and report. It is not approved until 39 says approve. Never change the approval rule.":"Read it and answer 39 on this point. Change nothing live.");
    return L.join("\n");}
  function bnPinSend(){if(!open)return;bnPinCommit();var p=open;
    if(!p.text&&!p.links.length&&!p.images.length&&!p.files.length){bnPinSay("Add text, a link or a file first.",true);return;}
    if(p.images.concat(p.files).some(function(m){return !m.path;})){bnPinSay("A file is still uploading or failed. Wait or remove it.",true);return;}
    try{if(typeof ws==="undefined"||!ws||ws.readyState!==1){bnPinSay("The brain is not connected. Saved here, send when it is back.",true);return;}
      ws.send(JSON.stringify({agentCode:p.route,task:bnPinTask(p)}));}catch(_){bnPinSay("Could not send.",true);return;}
    p.status="sent";p.sentAt=Date.now();save();bnPinSay("Sent to "+bnPinNodeName(p.route)+".");bnPinDraw();}
  function bnPinDrop(cx,cy){bnPinMount();var h=bnPinHit(cx,cy),pt=h&&h.point;if(!pt||!isFinite(pt.x))return null;
    var tg=bnPinResolve(h.object),p=bnPinMake({x:pt.x,y:pt.y,z:pt.z,target:tg,route:tg.owner||"KR"});save();bnPinOpen(p);return p;}
  function bnPinTick(){cancelAnimationFrame(raf);if(!PINS.length&&!open)return;
    var W=innerWidth,H=innerHeight,tt=performance.now()/1000;
    PINS.forEach(function(p){var v=p.mesh.getWorldPosition(new THREE.Vector3()).project(camera),vis=v.z<1&&v.z>-1&&Math.abs(v.x)<1.2&&Math.abs(v.y)<1.2;
      p.el.style.display=vis?"block":"none";if(vis){p.el.style.transform="translate("+((v.x+1)/2*W)+"px,"+((1-v.y)/2*H)+"px) translate(-50%,-50%)";}
      p.ring.quaternion.copy(camera.quaternion);var s=1+.18*Math.sin(tt*3+p.x);p.ring.scale.setScalar(s);
      if(open===p){var cw=card.offsetWidth||280,ch=card.offsetHeight||300,x=Math.min(Math.max(8,(v.x+1)/2*W+18),W-cw-8),y=Math.min(Math.max(8,(1-v.y)/2*H-ch/2),H-ch-8);card.style.left=x+"px";card.style.top=y+"px";}});
    raf=requestAnimationFrame(bnPinTick);}
  window.addEventListener("dblclick",function(e){var gl=$("gl");if(!gl||e.target!==gl)return;try{bnPinDrop(e.clientX,e.clientY);}catch(_){}});
  try{window.__hamza=window.__hamza||{};Object.assign(window.__hamza,{pinAt:function(x,y){var p=bnPinDrop(x==null?innerWidth/2:x,y==null?innerHeight/2:y);return p?p.id:"no point";},
    pins:function(){bnPinMount();return PINS.map(function(p){return {id:p.id,x:p.x,y:p.y,z:p.z,text:p.text,kind:p.kind,target:p.target,route:p.route,links:p.links,images:p.images.length,files:p.files.length,status:p.status};});},
    pinTask:function(id){bnPinMount();var p=PINS.filter(function(q){return q.id===id;})[0]||PINS[PINS.length-1];return p?bnPinTask(p):"no pin";},
    pinClear:function(){bnPinMount();PINS.slice().forEach(function(p){bnPinRemove(p.id);});return "cleared";}});}catch(_){}
  if(load().length)try{bnPinMount();}catch(_){}
})();

/* 68-bn-sm-audio.js */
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

})();
