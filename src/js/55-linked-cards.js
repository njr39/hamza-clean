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
    delete LW.sets[host];if(window.HZ_LINKED_TIER!==true)return;   /* 2 Dec 2026, 12:37 (39, screenshot): the raised arc of 14 El Generator step cards over UNMADE is off; set window.HZ_LINKED_TIER=true to bring it back */
    var list=(e.linked||[]).filter(function(x){return x&&x.workflow&&x.workflow.length;});if(!list.length)return;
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
