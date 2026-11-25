  /* ================= v1.52 WS CHROMA: every world its own colour, tether style and HUD accent (Tarek, 23 Nov 2026) =================
     One table, wsSigOf(id). El Batron Talent is LOCKED: it has no entry, so every function below returns null / does nothing for it and its palette and tether stay as they were.
     Function declarations only (hoisted), so 16-world.js can call them before this file's turn in the join order.
     Palette note: Tarek's live prompt asks for gold, emerald, violet and magenta. The locked palette bans them; per the Founder Velocity Rule they are built and
     flagged on the Decision Card (scripts/ui-guard.mjs runs flag-only). To revert any world, delete its row here. */
  function wsSigTable(){return {
    "sphere":{name:"SPHERE Core",core:"#F59E0B",rim:"#FDE68A",fog:"#141008",style:1,alt:"#FDE68A",tether:"dual-core beam, gate pulse"},
    "unmade":{name:"The Studio",core:"#FF5A36",rim:"#FF9E80",fog:"#160B08",style:2,alt:"#FF9E80",tether:"segmented SOP dashes"},
    "elgenerator":{name:"Elgenerator",core:"#10B981",rim:"#6EE7B7",fog:"#061510",style:3,alt:"#6EE7B7",tether:"particle stream"},
    "hamza-film-studio":{name:"HAMZA Film Studio",core:"#E11D48",rim:"#FDA4AF",fog:"#17070C",style:4,alt:"#FDA4AF",tether:"volumetric ribbon, chromatic edge"},
    "wonderlab":{name:"Wonderlab",core:"#A855F7",rim:"#D8B4FE",fog:"#11081A",style:5,alt:"#D946EF",tether:"braided helix, violet to magenta"},
    "young-and-human":{name:"Young and Human",core:"#F97316",rim:"#FDBA74",fog:"#180E06",style:6,alt:"#FDBA74",tether:"wave pulse, ripple hubs"},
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
