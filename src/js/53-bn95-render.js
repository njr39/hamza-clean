  /* ================= v1.95 BN render upgrade (Banna, 24 Nov 2026, 39's Spatial OS overhaul, Part 3) =================
     Adds to the existing composer (bloom, depth of field, lens/grain stay as they are): lazy SSAO (contact shadows) behind a frame-time governor, an ice-cyan OutlinePass on the focused or hovered node,
     an optical view offset that slides the 3D stage into the free space when a side panel is open, and a Spatial / Blueprint view.
     Blueprint is a long-lens dolly-zoom on the same PerspectiveCamera (fov 20, distance x2.4, top angle), NOT a second OrthographicCamera: picking, label projection, bokeh and the elastic tethers all bind to one camera.
     Nothing here approves, sends or publishes. Names are prefixed bn95. */
  var BN95={bp:false,ssao:null,outline:null,loading:false,slow:0,frames:0,vx:0,off:false,btn:null};
  window.BN95=BN95;
  function bn95Load(urls,done){var i=0;(function next(){if(i>=urls.length)return done(true);var s=document.createElement("script");s.src=urls[i++];s.onload=next;s.onerror=function(){done(false);};document.head.appendChild(s);})();}
  function bn95Setup(){
    if(!GL_OK||!composer||BN95.loading||BN95.ssao||BN95.off||REDUCED_FX||PERF_EMB||/[?&]ssao=0/.test(location.search))return;
    if(innerWidth<900||(window.devicePixelRatio||1)>2.5)return;   // phones and small tablets keep the lighter chain
    BN95.loading=true;var base="vendor/lib/three-r128/";
    bn95Load([base+"shaders/SSAOShader.js",base+"postprocessing/SSAOPass.js",base+"postprocessing/OutlinePass.js"],function(ok){
      BN95.loading=false;if(!ok||!THREE.SSAOPass||!THREE.OutlinePass){BN95.off=true;return;}
      try{
        var ss=new THREE.SSAOPass(scene,camera,innerWidth,innerHeight);ss.kernelRadius=1.1;ss.minDistance=.0004;ss.maxDistance=.006;ss.output=THREE.SSAOPass.OUTPUT.Default;
        composer.insertPass(ss,1);BN95.ssao=ss;   // right after RenderPass so bloom and grain grade the occluded image
        var ol=new THREE.OutlinePass(new THREE.Vector2(innerWidth,innerHeight),scene,camera,[]);ol.visibleEdgeColor.set(0x5ee1ff);ol.hiddenEdgeColor.set(0x3a6fb0);ol.edgeStrength=2.6;ol.edgeGlow=.35;ol.edgeThickness=1.4;ol.pulsePeriod=0;
        composer.insertPass(ol,composer.passes.length-1);BN95.outline=ol;   // just before the lens/grain pass, which stays last
        composer.setSize(innerWidth,innerHeight);
      }catch(e){BN95.off=true;try{console.warn("bn95 passes off:",e);}catch(_){}}
    });
  }
  function bn95Kill(why){BN95.off=true;try{if(BN95.ssao){composer.removePass(BN95.ssao);BN95.ssao=null;}if(BN95.outline){composer.removePass(BN95.outline);BN95.outline=null;}}catch(_){}try{console.warn("bn95 SSAO off:",why);}catch(_){}}
  // governor: 120 slow frames (>30 ms) in a session drop SSAO and outline for good; the stage keeps its bloom, depth of field and grain
  /* v1.97 BN perf trim: only the world nearest the camera (the hero) may cast or receive shadows; every other world's meshes lose both. frustumCulled is left as each object set it (three.js default is on; shader-displaced points opt out on purpose). Runs every ~3 s. */
  function bn95PerfTrim(){var L=window.__envList;if(!L||!L.length||!camera)return;var best=null,bd=1e9,v=new THREE.Vector3();
    L.forEach(function(en){if(!en||!en.g)return;en.g.getWorldPosition(v);var d=v.distanceTo(camera.position);if(d<bd){bd=d;best=en;}});
    L.forEach(function(en){if(!en||!en.g||en===best)return;en.g.traverse(function(o){if(o.isMesh&&(o.castShadow||o.receiveShadow)){o.castShadow=false;o.receiveShadow=false;}});});}
  function bn95Frame(dt){
    if(++HZP.trimN>180){HZP.trimN=0;try{bn95PerfTrim();}catch(_){}}
    if(!GL_OK)return;
    if(!BN95.ssao&&!BN95.loading&&!BN95.off&&composer&&++BN95.frames>90)bn95Setup();
    if(BN95.ssao){if(dt>.03){if(++BN95.slow>120)bn95Kill("slow frames");}else if(BN95.slow>0&&dt<.02)BN95.slow-=.02;
      BN95.ssao.enabled=!HZORB&&mode!=="tour";}
    if(BN95.outline){var sel=[],h=(typeof hovered!=="undefined"?hovered:null),f=(typeof focusCode!=="undefined"?focusCode:null);
      [f,h].forEach(function(k){if(k&&nodes[k]&&nodes[k].body&&sel.indexOf(nodes[k].body)<0)sel.push(nodes[k].body);});
      BN95.outline.selectedObjects=sel;BN95.outline.enabled=sel.length>0;}
    // adaptive DPR: on iPad and phones (touch, or narrower than 1300px) a run of slow frames steps the pixel ratio down toward 1; it never goes back up in a session
    if(!BN95.dprOff&&!HZP.throttled){BN95.dprAcc=(BN95.dprAcc||0)*.97+dt*.03;BN95.dprN=(BN95.dprN||0)+1;   // v1.97 BN: idle 24 fps frames are skipped, they are not a slow machine
      if(BN95.dprN>150&&BN95.dprAcc>.0222){var pr=renderer.getPixelRatio();var bnFloor=Math.min(window.devicePixelRatio||1,1.25);if(pr>bnFloor){var np=Math.max(bnFloor,pr-.25);BN95.dprMax=np;renderer.setPixelRatio(np);try{composer&&composer.setPixelRatio&&composer.setPixelRatio(np);composer&&composer.setSize(innerWidth,innerHeight);}catch(_){}BN95.dprN=0;BN95.dprAcc=.016;try{console.info("[hamza] fps under 45: pixel ratio "+np);}catch(_){}}else BN95.dprOff=true;}}   // v1.97: below 45 fps steps down by .25 to a floor of .75
    // optical view offset: a panel on the right pushes the stage left (and the reverse); free view on desktop and tablet only, so focus/tour framing is never double-shifted
    var want=0;
    if(innerWidth>=900&&mode==="free"&&!HZORB){["acard","refs","hzw","hold","wsChat","mzCard"].forEach(function(id){var el=document.getElementById(id);if(!el||el.offsetParent===null)return;var r=el.getBoundingClientRect();if(r.width<120||r.height<120)return;
      if(getComputedStyle(el).opacity<.2)return;var w=Math.min(innerWidth*.22,(r.width+32)/2);if(r.left>innerWidth*.5)want=Math.max(want,w);else if(r.right<innerWidth*.5)want=Math.min(want,-w);});}
    BN95.vx+=(want-BN95.vx)*Math.min(1,dt*(REDUCED?60:4));
    if(Math.abs(BN95.vx)>.5){camera.setViewOffset(innerWidth,innerHeight,BN95.vx,0,innerWidth,innerHeight);BN95.had=true;}
    else if(BN95.had){camera.clearViewOffset();BN95.had=false;}
    // blueprint: the haze that hides far parts of the sphere is thinned so the flat view reads cleanly
    if(scene.fog&&BN95.fog0==null)BN95.fog0=scene.fog.density;
    if(scene.fog&&BN95.fog0!=null){var ft=BN95.bp?BN95.fog0*.3:BN95.fog0;scene.fog.density+=(ft-scene.fog.density)*Math.min(1,dt*3);}
  }
  function bn95SetView(op){
    var bp=/blueprint|toggle/.test(op)?(/toggle/.test(op)?!BN95.bp:true):false;BN95.bp=bp;
    if(bp){if(mode!=="free"){try{closeCard();goFree();}catch(_){}}cam.tPhi=.75;}else cam.tPhi=1.15;
    try{if(BN95.btn){BN95.btn.setAttribute("aria-pressed",bp?"true":"false");BN95.btn.textContent=bp?L("Blueprint","مخطط"):L("Spatial","مجسم");}}catch(_){}
    try{document.body.classList.toggle("bn95-bp",bp);}catch(_){}
    return bp?"View: Blueprint (long lens, top angle, flat).":"View: Spatial.";
  }
  if(GL_OK){try{var bnb=document.createElement("button");bnb.id="bn95View";bnb.type="button";bnb.setAttribute("aria-pressed","false");bnb.setAttribute("aria-label","View: Spatial or Blueprint");bnb.textContent="Spatial";
    bnb.addEventListener("click",function(e){e.stopPropagation();bn95SetView("toggle");});["pointerdown","wheel","touchstart"].forEach(function(t){bnb.addEventListener(t,function(e){e.stopPropagation();},{passive:true});});
    document.body.appendChild(bnb);BN95.btn=bnb;}catch(_){}}
  try{window.__hamza=window.__hamza||{};window.__hamza.bnView=bn95SetView;}catch(_){}
