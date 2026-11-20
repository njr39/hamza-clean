  /* ================= v1.26 HAMZA DRIVES THE STAGE LIKE TAREK ================= */
  // Camera (orbit, zoom, spin, reset), fly to any agent, team or environment, a guided tour he narrates stop by stop,
  // press any visible button, tab or pill, scroll any panel, and point. He does it with Tarek's own glove (the CRB hand
  // from the repo) moving across the screen. Approve, send back, email and delete are never pressed by Hamza: those stay
  // Tarek's own click or spoken "approve" (the approval rule, and HAMZA Spatial v2.0: no approval from a gesture).
  var HZCAM=null,HZSPIN=1,HZTOUR={i:-1,stops:null};
  function hzRelease(){if(HZCAM){HZCAM=null;goFree();}}
  // v1.26 inside a built environment: the camera orbits that world (drag, pinch, wheel, Hamza's camera moves) until Tarek leaves it
  var HZORB=null;
  function hzOrbEnter(env,fromP){cancelCameraWarp("environment-enter");var P=env.g.getWorldPosition(new THREE.Vector3()),d=(fromP||camPos||P.clone().add(new THREE.Vector3(9,6,9))).clone().sub(P);if(d.lengthSq()<1)d.set(9,6,9);
    var r=Math.max(7,Math.min(16,d.length()));d.normalize();HZORB={id:env.id||env.name,name:env.name,P:P,th:Math.atan2(d.z,d.x),ph:Math.min(1.45,Math.max(.35,Math.acos(d.y))),r:r};
    HZCAM=null;if(mode!=="free"){closeCard();mode="free";focusCode=null;}hzNow();try{envHudShow(HZORB);}catch(_){}var filming=false;try{filming=envFilmStart(HZORB.id);}catch(_){}if(!filming){var w=new THREE.Vector3(),l=new THREE.Vector3();hzOrbWant(w,l);warpCameraToPose(w,l,{standoff:r,label:HZORB.name});}}   /* v1.27 a world with a film plays it on arrival */
  function hzOrbLeave(){if(!HZORB)return;try{ENVFILM=null;}catch(_){}HZORB=null;try{envHudShow(null);envPhaseClose();}catch(_){}goFree();}
  function hzOrbWant(want,look){var o=HZORB;want.set(o.P.x+o.r*Math.sin(o.ph)*Math.cos(o.th),o.P.y+o.r*Math.cos(o.ph),o.P.z+o.r*Math.sin(o.ph)*Math.sin(o.th));look.copy(o.P).add(new THREE.Vector3(0,o.ly||.3,0));}
  function hzNow(){interactT=0;}
  function worldOf(code){var v=new THREE.Vector3();if(code==="KR"||!nodes[code]||!nodes[code].group){if(coreGroup)coreGroup.getWorldPosition(v);return v;}nodes[code].group.getWorldPosition(v);return v;}
  function hzCamFrame(P,dist,lift){cancelCameraWarp("camera-frame");var d=P.clone();if(d.lengthSq()<.01)d.set(0,.15,1);d.normalize();var up=new THREE.Vector3(0,1,0);
    HZCAM={want:P.clone().addScaledVector(d,dist||18).addScaledVector(up,lift==null?3:lift),look:P.clone()};if(mode!=="free"){closeCard();mode="free";focusCode=null;}hzNow();warpCameraToPose(HZCAM.want,HZCAM.look,{label:"Camera frame"});}
  function hzEnvList(){return window.__envList||[];}
  function hzFindEnv(q){q=String(q||"").toLowerCase().trim();if(!q)return null;return hzEnvList().find(function(e){var n=String(e.name).toLowerCase();return n===q||n.indexOf(q)===0||q.indexOf(n)>=0;})||null;}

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

  // ---------- camera ----------
  function hzCamera(op,amount){
    if(!GL_OK)return "The 3D stage is not running on this screen.";
    cancelCameraWarp("camera-command");
    op=String(op||"").toLowerCase().replace(/[\s-]+/g,"_");
    if(HZORB&&/^(orbit_|zoom_)/.test(op)){var o=HZORB,aa=Number(amount),hh=isFinite(aa)&&aa>0,rr=(hh?Math.min(aa,180):30)*Math.PI/180,ff=hh?Math.min(.85,aa/100):.3;
      if(op==="orbit_left")o.th-=rr;else if(op==="orbit_right")o.th+=rr;else if(op==="orbit_up")o.ph=Math.max(.15,o.ph-rr);else if(op==="orbit_down")o.ph=Math.min(1.5,o.ph+rr);
      else if(op==="zoom_in")o.r=Math.max(3,o.r*(1-ff));else if(op==="zoom_out")o.r=Math.min(40,o.r*(1+ff));hzNow();return "Camera inside "+o.name+": "+op.replace(/_/g," ")+".";}
    if(HZORB&&/^(overview|reset|leave|exit|back)$/.test(op))hzOrbLeave();
    var shot=hzShot(op,amount);if(shot)return shot;
    var a=Number(amount),has=isFinite(a)&&a>0,rad=(has?Math.min(a,180):30)*Math.PI/180,f=has?Math.min(.85,a/100):.3;
    if(op!=="spin_on"&&op!=="spin_off"&&op!=="spin_normal"){if(HZCAM){HZCAM=null;goFree();}if(mode!=="free"){closeCard();goFree();}}
    if(op==="orbit_left")cam.tTheta-=rad;else if(op==="orbit_right")cam.tTheta+=rad;
    else if(op==="orbit_up")cam.tPhi=Math.max(.35,cam.tPhi-rad);else if(op==="orbit_down")cam.tPhi=Math.min(2.7,cam.tPhi+rad);
    else if(op==="zoom_in")cam.tRadius=Math.max(11,cam.tRadius*(1-f));else if(op==="zoom_out")cam.tRadius=Math.min(MAXR,cam.tRadius*(1+f));
    else if(op==="reset"){cam.tRadius=baseRadius();cam.tPhi=1.15;HZSPIN=1;HZLENS=null;HZLENSMM=0;HZROLL=0;}
    else if(op==="overview"){cam.tRadius=Math.min(MAXR,Math.max(baseRadius()*1.25,(WORLD_EXT||12)*3.2));cam.tPhi=1.05;}
    else if(op==="spin_on")HZSPIN=4;else if(op==="spin_off")HZSPIN=0;else if(op==="spin_normal")HZSPIN=1;
    else return "Unknown camera move "+op+". Use orbit_left/right/up/down, zoom_in/out, dolly_in/out, truck_left/right, crane_up/down, pedestal_up/down, tilt_up/down, pan_left/right, eye_level, high_angle, low_angle, birds_eye, worms_eye, dutch, level, wide_shot, medium_shot, close_up, extreme_close_up, lens (mm), universe, approach, focused, detail, overview, reset, spin_on, spin_off.";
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
    var env=hzFindEnv(t);if(env){var P=env.g.getWorldPosition(new THREE.Vector3());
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
  function hzTour(op){
    if(op==="stop"||op==="end"){HZTOUR.i=-1;HZTOUR.stops=null;hzRelease();try{Object.keys(HQ.st).forEach(function(k){hqClose(k);});}catch(_){}hzCamera("reset");hzHandHide();return "Tour stopped. Back to the stage.";}
    if(op==="start"||!HZTOUR.stops){HZTOUR.stops=hzTourStops();HZTOUR.i=-1;}
    if(op==="prev")HZTOUR.i=Math.max(0,HZTOUR.i-1);else HZTOUR.i++;
    var s=HZTOUR.stops[HZTOUR.i];if(!s){return hzTour("stop");}
    try{Object.keys(HQ.st).forEach(function(k){hqClose(k);});}catch(_){}
    if(s.k==="overview"){hzRelease();closeCard();goFree();hzCamera("overview");hzHandHide();}
    else if(s.k==="fly")hzFly(s.to);
    else if(s.k==="panel"){hzRelease();closeCard();goFree();hamzaWidget(s.w,"show");setTimeout(function(){var el=hzPanelEl(s.w);if(el){var r=el.getBoundingClientRect();hzHandAt(r.left+Math.min(160,r.width/2),r.top+28,s.t,"point");}},450);}
    else if(s.k==="end"){var r=hzTour("stop");return "Stop "+(HZTOUR.stops?HZTOUR.i+1:"last")+": "+s.t+". "+r;}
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
    var p=hzCenter(el);hzHandAt(p.x,p.y,lab,"point");
    setTimeout(function(){var q=hzCenter(el);hzHandAt(q.x,q.y,lab,"pinch");},650);
    setTimeout(function(){try{if(el.tagName==="SELECT"||el.tagName==="INPUT")el.focus();el.click();}catch(_){}},820);
    setTimeout(function(){var q=hzCenter(el);hzHandAt(q.x,q.y,"","point");},1100);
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
    var el=hzFindControl(target)||hzPanelEl(target);if(!el){var env=hzFindEnv(target);if(env){hzPointWorld(env.g.getWorldPosition(new THREE.Vector3()),env.name);return "Pointing at "+env.name+".";}return "I cannot see "+target+" on the screen.";}
    var p=hzCenter(el);hzHandAt(p.x,p.y,hzLabelOf(el).slice(0,40),"point");return "Pointing at "+(hzLabelOf(el).slice(0,40)||target)+".";}

  // ---------- Tarek's hands for Hamza ----------
  // The CRB glove from the repo, on its own canvas, fed with the same 21 landmarks a camera would give, so Hamza's hand
  // moves, points and pinches exactly like Tarek's. While Tarek's own camera hands are on, Hamza uses the chrome render
  // (both share one hand engine). The fingertip is steered onto the target every frame.
  // 21-point poses (open, point, pinch), each checked against the stage's own gesture classifier
  var HP={"open":[{"x":0.5,"y":0.78,"z":0},{"x":0.44,"y":0.73,"z":0},{"x":0.39,"y":0.69,"z":0},{"x":0.35,"y":0.656,"z":0},{"x":0.316,"y":0.624,"z":0},{"x":0.436,"y":0.58,"z":0},{"x":0.426,"y":0.4966,"z":0},{"x":0.4198,"y":0.445,"z":0},{"x":0.4146,"y":0.4013,"z":0},{"x":0.496,"y":0.564,"z":0},{"x":0.496,"y":0.472,"z":0},{"x":0.496,"y":0.414,"z":0},{"x":0.496,"y":0.366,"z":0},{"x":0.552,"y":0.58,"z":0},{"x":0.5604,"y":0.4964,"z":0},{"x":0.5657,"y":0.4427,"z":0},{"x":0.5701,"y":0.3989,"z":0},{"x":0.6,"y":0.608,"z":0},{"x":0.6142,"y":0.5435,"z":0},{"x":0.6232,"y":0.5025,"z":0},{"x":0.6314,"y":0.4654,"z":0}],"point":[{"x":0.5,"y":0.78,"z":0},{"x":0.44,"y":0.73,"z":0},{"x":0.416,"y":0.68,"z":0},{"x":0.44,"y":0.644,"z":0},{"x":0.476,"y":0.636,"z":0},{"x":0.436,"y":0.58,"z":0},{"x":0.426,"y":0.4966,"z":0},{"x":0.4198,"y":0.445,"z":0},{"x":0.4146,"y":0.4013,"z":0},{"x":0.496,"y":0.564,"z":0},{"x":0.5858,"y":0.5439,"z":0},{"x":0.6157,"y":0.5936,"z":0},{"x":0.5844,"y":0.63,"z":0},{"x":0.552,"y":0.58,"z":0},{"x":0.6354,"y":0.5699,"z":0},{"x":0.6585,"y":0.6187,"z":0},{"x":0.6267,"y":0.6491,"z":0},{"x":0.6,"y":0.608,"z":0},{"x":0.666,"y":0.6077,"z":0},{"x":0.6794,"y":0.6475,"z":0},{"x":0.6491,"y":0.6704,"z":0}],"pinch":[{"x":0.5,"y":0.78,"z":0},{"x":0.44,"y":0.73,"z":0},{"x":0.396,"y":0.68,"z":0},{"x":0.376,"y":0.624,"z":0},{"x":0.5888,"y":0.5589,"z":0},{"x":0.436,"y":0.58,"z":0},{"x":0.4912,"y":0.5167,"z":0},{"x":0.5431,"y":0.5127,"z":0},{"x":0.5768,"y":0.5409,"z":0},{"x":0.496,"y":0.564,"z":0},{"x":0.5145,"y":0.4739,"z":0},{"x":0.5366,"y":0.4202,"z":0},{"x":0.5628,"y":0.38,"z":0},{"x":0.552,"y":0.58,"z":0},{"x":0.5715,"y":0.4983,"z":0},{"x":0.5905,"y":0.4478,"z":0},{"x":0.611,"y":0.4088,"z":0},{"x":0.6,"y":0.608,"z":0},{"x":0.6185,"y":0.5446,"z":0},{"x":0.6328,"y":0.5051,"z":0},{"x":0.6479,"y":0.4703,"z":0}]};
  var HG={g:undefined,cv:null,on:false,raf:0,ax:0,ay:0,tx:0,ty:0,ox:0,oy:0,pose:"point",hideAt:0,last:0,seeded:false};
  function hgEngine(){if(HG.g!==undefined)return HG.g;HG.g=null;try{if(window.CRBGloves&&GL_OK&&HP.point){HG.cv=document.createElement("canvas");HG.cv.id="hzcrb";document.body.append(HG.cv);HG.g=CRBGloves.make(HG.cv);addEventListener("resize",function(){HG.g&&HG.g.resize();});}}catch(e){HG.g=null;}return HG.g;}
  function tarekHandsOn(){return !!HANDS;}
  function hgFrame(){var g=HG.g,now=performance.now(),dt=Math.min(.1,(now-(HG.last||now))/1000)||1/60;HG.last=now;
    if(!HG.on||now>HG.hideAt){HG.on=false;try{g.clear();g.draw([],null,dt,null);}catch(_){}HG.cv.style.opacity="0";HG.raf=0;return;}
    HG.ax+=(HG.tx-HG.ax)*Math.min(1,dt*7);HG.ay+=(HG.ty-HG.ay)*Math.min(1,dt*7);
    var pose=HP[HG.pose]||HP.point,tip=null;try{tip=g.tip(0);}catch(_){}
    if(tip&&HG.seeded){HG.ox-=(HG.ax-tip.x)/innerWidth*.35;HG.oy+=(HG.ay-tip.y)/innerHeight*.35;}
    else if(!HG.seeded){HG.ox=(1-HG.ax/innerWidth)-pose[8].x;HG.oy=HG.ay/innerHeight-pose[8].y;HG.seeded=true;}
    var lm=pose.map(function(p){return {x:p.x+HG.ox,y:p.y+HG.oy,z:p.z||0};});
    try{g.draw([{landmarks:lm,handed:"Right"}],null,dt,[{phase:HG.pose==="pinch"?"activate":"ready",progress:1}]);}catch(_){}
    HG.raf=requestAnimationFrame(hgFrame);}
  function hzHandAt(x,y,label,pose){
    var bub=$("hzbub"),h=$("hzhand"),g=tarekHandsOn()?null:hgEngine();
    if(g){h.classList.add("crb");HG.cv.style.opacity="1";if(!HG.on){HG.ax=HG.tx=(innerWidth*.82);HG.ay=HG.ty=innerHeight*.92;HG.seeded=false;}
      HG.on=true;HG.tx=x;HG.ty=y;HG.pose=pose||"point";HG.hideAt=performance.now()+5600;if(!HG.raf)HG.raf=requestAnimationFrame(hgFrame);
      h.style.transform="translate("+(x+28)+"px,"+(y-46)+"px)";}
    else{h.classList.remove("crb");if(!h.classList.contains("show")){h.style.transition="none";h.style.transform="translate("+(innerWidth*.8)+"px,"+(innerHeight*.85)+"px) rotate(-8deg)";h.offsetWidth;h.style.transition="";}
      var w=h.offsetWidth||96;h.style.transform="translate("+(x-w*.4)+"px,"+(y-w*.06)+"px) rotate(-8deg) scale("+(pose==="pinch"?.92:1)+")";}
    bub.textContent=label||"";bub.style.display=label?"block":"none";h.classList.add("show");
    clearTimeout(hzHandT);hzHandT=setTimeout(function(){h.classList.remove("show");},5400);}
  function hzHandHide(){HG.hideAt=0;$("hzhand").classList.remove("show");}
  function hzPointWorld(P,label){if(!camera)return;var v=P.clone().project(camera);if(v.z>1)return;hzHandAt((v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight,label,"point");}
  function hzHandAtCode(code,label,quiet){var p=screenOf(code);if(!p){setTimeout(function(){var q=screenOf(code);if(q)hzHandAt(q.x,q.y,label,"point");},800);return;}hzHandAt(p.x,p.y,label,"point");if(!quiet&&code&&nodes[code]){ripple(code);packet(code,false);}}

  // ---------- the stage_show actions this adds ----------
  function hzControl(p){var act=String(p.action||""),op=String(p.op||"");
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
  window.__hamza=window.__hamza||{};try{Object.assign(window.__hamza,{stageShow:stageShow,hzControl:hzControl,hzCamera:hzCamera,hzFly:hzFly,hzTour:hzTour,hzPress:hzPress,hzScrollPanel:hzScrollPanel,hzFindControl:hzFindControl,HZ_NEVER:HZ_NEVER,hzState:function(){return {orb:HZORB?{id:HZORB.id,r:Math.round(HZORB.r*10)/10,th:Math.round(HZORB.th*100)/100,ph:Math.round(HZORB.ph*100)/100}:null,lens:HZLENSMM||null,roll:Math.round(HZROLL*180/Math.PI),fov:camera?Math.round(camera.fov*10)/10:null,cam:{r:cam.tRadius,t:cam.tTheta,p:cam.tPhi},spin:HZSPIN,hzcam:!!HZCAM,tour:HZTOUR.i,glove:HG.g?"crb":"render",on:HG.on,tip:(function(){try{return HG.g&&HG.g.tip(0);}catch(_){return null;}})(),aim:[Math.round(HG.ax),Math.round(HG.ay)],off:[HG.ox,HG.oy],cv:HG.cv&&HG.cv.style.opacity};}});}catch(_){}
  try{window.__hamza.cameraWarp={warpTo:warpCameraToObject,warpToPose:warpCameraToPose,cancel:cancelCameraWarp,setDriftEnabled:setCameraDriftEnabled,getTelemetry:function(){return Object.assign({},cameraWarpTelemetry);}};window.__hamza.spherePresets=SPHERE_PRESETS;window.__hamza.activeSpherePreset=ACTIVE_SPHERE_PRESET;}catch(_){}
