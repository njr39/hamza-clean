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
    var C={want:P.clone().addScaledVector(d,dist||18).addScaledVector(up,lift==null?3:lift),look:P.clone()};if(mode!=="free"){closeCard();mode="free";focusCode=null;}HZCAM=C;hzNow();warpCameraToPose(C.want,C.look,{label:"Camera frame"});}   /* 25 Nov 2026: closeCard() cleared HZCAM before it was read ("reading want" of null) when a card was open */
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
  /* 25 Nov 2026 (39): guest-facing tour lines per world; a world's "purpose" field is a design note and is never read out. Lines use only facts already on the stage. */
  var HZ_TOUR_LINES={
    "unmade":["UNMADE, the studio: one ad brief becomes concepts, a storyboard, an approval plan, then production where the tools are ready.","UNMADE، الاستوديو: brief إعلان واحد بيتحول لأفكار، ستوري بورد، خطة اعتماد، وبعدين إنتاج لما الأدوات تكون جاهزة."],
    "elbatron-talent":["El Batron Talent: the same engine for artists. Diagnosis, Talent DNA and the next moves.","البطرون تالنت: نفس المحرك للفنانين. تشخيص، Talent DNA، والخطوات الجاية."],
    "elgenerator":["El Generator: the production line. Fourteen steps from the brief to the delivered film, with five approvals on the way.","الجينيريتور: خط الإنتاج. ١٤ خطوة من الـbrief للفيلم المتسلّم، وفي السكة ٥ موافقات."],
    "eea-awards-sphere":["EEA Awards: a private prototype of the awards experience, built with the same method.","EEA Awards: نموذج خاص لتجربة الجوايز، مبني بنفس الطريقة."]};
  function hzTourLine(e){var k=e&&(e.id||"").toLowerCase(),x=HZ_TOUR_LINES[k];if(x)return L(x[0],x[1]);var n=(e&&e.name)||"This world";return L(n+": a world on the stage, wired to the core.",n+": عالم على المسرح، متوصل بالكور.");}
  function hzTourStops(){var s=[{k:"overview",t:"The whole stage",say:"The Hamza stage: the core in the middle, the team around it, environments on the wire."},
      {k:"fly",to:"core",t:"Karsa, the core",say:"Karsa takes every brief and picks the team."}];
    TEAMS.forEach(function(tm){if(tm.codes.some(function(c){return nodes[c];}))s.push({k:"fly",to:tm.name,t:tm.name,say:tm.codes.filter(function(c){return nodes[c];}).map(function(c){return nodes[c].agent.name+" ("+nodes[c].agent.role+")";}).join("; ")});});
    hzEnvList().forEach(function(e){s.push({k:"fly",to:e.name,t:"Environment: "+e.name,say:hzTourLine(e)});});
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

  /* 25 Nov 2026 (39): typing "tour" anywhere (the dock, Hamza's chat, any agent's chat) plays Hamza's own tour at once and keeps going
     stop after stop, with Hamza's narration in Hamza's chat. It ends on "stop", Esc, or a touch on the stage. Nothing is sent to an agent. */
  var HZAUTO={on:false,t:null,first:false};
  var HZ_TOUR_RE=/^(@\S+\s+)?(please\s+)?((take|give|show)\s+(me|us)\s+(on|in|for|around)?\s*(a|the)?\s*tour|tour|start\s+(the\s+)?tour|(a|the)\s+tour|walk\s+me\s+through(\s+the\s+stage)?|show\s+me\s+around)\s*(please)?[.!]?$/i,
      HZ_TOUR_AR=/^(@\S+\s+)?(عايز\s+|عاوز\s+|خدني\s+|خدنا\s+|اعملي\s+|اعملنا\s+)?(جول[ةه]|لفّ?ة|لفّ?ني|فرّ?جني)(\s.{0,24})?$/;
  function hzIsTourAsk(t){t=String(t||"").trim();return t.length>0&&t.length<=60&&(HZ_TOUR_RE.test(t)||HZ_TOUR_AR.test(t));}
  function hzIsTourStop(t){return HZAUTO.on&&/^(@\S+\s+)?(stop|stop the tour|end( the)? tour|وقف|بس|خلاص|كفاية)[.!]?$/i.test(String(t||"").trim());}
  function hzAutoStop(why){if(!HZAUTO.on)return;HZAUTO.on=false;clearTimeout(HZAUTO.t);try{hzTour("stop");}catch(_){}if(why)try{hzAddLine("hamza",why);}catch(_){}}
  function hzAutoStep(){if(!HZAUTO.on)return;try{hzTour(HZAUTO.first?"start":"next");}catch(e){hzAutoStop(L("The tour stopped: ","الجولة وقفت: ")+(e&&e.message||e));return;}HZAUTO.first=false;
    var s=HZTOUR.stops&&HZTOUR.stops[HZTOUR.i];if(!s){HZAUTO.on=false;try{hzAddLine("hamza",L("That was the whole stage.","ده كان الستيدج كله."));}catch(_){}return;}
    try{if(innerWidth>640)hzShow(true);hzAddLine("hamza",s.t+" — "+s.say);}catch(_){}
    HZAUTO.t=setTimeout(hzAutoStep,s.k==="fly"?7000:5500);}
  function hzAutoTour(){if(HZAUTO.on){HZAUTO.on=false;clearTimeout(HZAUTO.t);}HZAUTO.on=true;HZAUTO.first=true;hzAutoStep();}
  document.addEventListener("pointerdown",function(e){if(HZAUTO.on&&e.target&&e.target.id==="gl")hzAutoStop(L("Tour stopped. The stage is yours.","الجولة وقفت. الستيدج معاك."));},true);
  document.addEventListener("keydown",function(e){if(HZAUTO.on&&e.key==="Escape")hzAutoStop(L("Tour stopped.","الجولة وقفت."));},true);
  /* one entry for every chat box: returns true when the text was a tour start or stop and has been handled here */
  function hzTourTyped(t){t=String(t||"").trim();if(hzIsTourStop(t)){try{hzAddLine("you",t,true);}catch(_){}hzAutoStop(L("Tour stopped.","الجولة وقفت."));return true;}
    if(hzIsTourAsk(t)){try{if(innerWidth>640)hzShow(true);hzAddLine("you",t,true);}catch(_){}hzAutoTour();return true;}return false;}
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
    if(act==="camera"&&/^(blueprint|spatial|toggle_view)$/.test(op)&&window.BN95)return bn95SetView(op);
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
