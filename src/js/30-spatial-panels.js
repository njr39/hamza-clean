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
  (function spLoop(){var last=performance.now();function f(now){requestAnimationFrame(f);if(hzpPaused()){last=now;return;}var dt=Math.min(.1,(now-last)/1000);last=now;try{spTick(dt);}catch(_){}}requestAnimationFrame(f);
    document.body.classList.add("d3");})();
  try{window.__hamza=window.__hamza||{};window.__hamza.spatial=function(on){SP.on=on!==false;document.body.classList.toggle("d3",SP.on);if(!SP.on)document.querySelectorAll(SP_SEL).forEach(function(el){el.style.removeProperty("--ry");el.style.removeProperty("--rx");});return SP.on;};}catch(_){}
