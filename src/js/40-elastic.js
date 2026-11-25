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
