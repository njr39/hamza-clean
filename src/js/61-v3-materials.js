  /* ================= v3 WORLD MATERIALS (contract v2 Ruling 4 + Phase 3.1; SPATIAL_BENCHMARK_v3 §2; 25 Nov 2026, approved by 39) =================
     The stage now has image-based light (r128's own RoomEnvironment, loaded in stage.html, built by bnBuildEnv in 02-scene.js).
     Every world's standard and physical materials are brought into the v3 band once, as they appear (GLB models load late):
       roughness 0.28 to 0.42 (deliberate metals keep a floor of 0.22), metalness 0.05 to 0.15 for non-metals, envMapIntensity 0.95.
     Glass (transmission, or transparent under 0.95 opacity), custom shaders and anything tagged userData.v3keep are left alone.
     The original values are kept on material.userData.v3orig, so ?v3mat=0 shows the old look for comparison. */
  var V3M={on:!/[?&]v3mat=0/.test(location.search),seen:{},n:0};
  function v3Tune(m,isWorld){if(!m||m.userData&&m.userData.v3done)return;m.userData=m.userData||{};m.userData.v3done=true;
    if(!(m.isMeshStandardMaterial||m.isMeshPhysicalMaterial)||m.userData.v3keep)return;
    if((m.transmission&&m.transmission>0)||(m.transparent&&m.opacity<.95))return;
    m.userData.v3orig={r:m.roughness,mt:m.metalness,e:m.envMapIntensity};
    if(isWorld){var metal=m.metalness>.6;m.roughness=metal?Math.max(.22,Math.min(.42,m.roughness)):Math.max(.28,Math.min(.42,m.roughness));if(!metal)m.metalness=Math.max(.05,Math.min(.15,m.metalness));}
    m.envMapIntensity=isWorld?.95:Math.min(m.envMapIntensity==null?1:m.envMapIntensity,.9);m.needsUpdate=true;V3M.n++;}
  function v3Pass(root,isWorld){if(!root)return;root.traverse(function(o){if(!o.isMesh&&!o.isSkinnedMesh)return;var ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(function(m){v3Tune(m,isWorld);});});}
  if(V3M.on){
    // the core and agents: only the reflection strength is capped (their look is owned by 05-agents.js)
    setTimeout(function(){try{v3Pass(coreGroup,false);v3Pass(orbit,false);}catch(_){}},1200);
    // worlds: re-checked every 3 s, cheap once their materials are marked done
    setInterval(function(){try{(window.__envList||[]).forEach(function(en){if(en&&en.g)v3Pass(en.g,true);});if(typeof envGroup!=="undefined"&&envGroup)v3Pass(envGroup,true);}catch(_){}},3000);
  }
  window.__hamza=window.__hamza||{};window.__hamza.v3=function(){return {on:V3M.on,tuned:V3M.n,ibl:!!(typeof scene!=="undefined"&&scene&&scene.environment)};};
