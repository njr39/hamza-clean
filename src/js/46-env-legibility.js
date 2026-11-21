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
