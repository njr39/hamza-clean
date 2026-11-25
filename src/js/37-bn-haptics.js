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
