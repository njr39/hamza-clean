  /* ================= v1.5 OUTER WORLDS STAY LEGIBLE WHEN ZOOMED OUT (Tarek, 21 Nov 2026) =================
     A label is a sprite, so it shrinks with distance until a world's name is unreadable when Tarek pulls far back. Past the working range
     (40 units from the camera) every world's name keeps its on-screen size (up to 3.2x), and the world's glow lifts a little, so the outer
     worlds still read as places, not specks. Up close nothing changes. The frosted pill behind each name is labelSprite's own (04-holograms.js). */
  var ELV=GL_OK?new THREE.Vector3():null,EL_NEAR=40,EL_MAX=3.2;
  /* 25 Nov 2026 (iPad: the world title sat half hidden behind the top toolbar): a world title that projects into the top HUD band fades out; the breadcrumb already names the world.
     Everywhere else it stays as it was. The band is the lowest edge of the toolbar buttons (+16px). */
  var ELP=GL_OK?new THREE.Vector3():null,ELB=0,ELBN=0;
  function elLabelClear(c){try{if(!c.material)return;if(++ELBN%20===1){var y=0,tb=document.getElementById("wsA"),tp=document.getElementById("hzTopBar");if(tp)y=tp.getBoundingClientRect().bottom;if(tb)tb.querySelectorAll("button").forEach(function(x){var r=x.getBoundingClientRect();if(r.width>0)y=Math.max(y,r.bottom);});ELB=y+16;}
      c.getWorldPosition(ELP);ELP.project(camera);var sy=(-ELP.y*.5+.5)*innerHeight,want=(ELP.z<1&&sy<ELB)?0:1,cur=c.material.opacity==null?1:c.material.opacity;if(c.userData.envLabelOp==null)c.userData.envLabelOp=cur>0?cur:1;
      c.material.transparent=true;c.material.opacity=cur+((want?c.userData.envLabelOp:0)-cur)*.2;c.visible=c.material.opacity>.02;}catch(e){}}
  try{window.__hamza=window.__hamza||{};window.__hamza.envLabels=function(){var o=[];if(!GL_OK||!envGroup)return o;envGroup.children.forEach(function(g){if(!g.userData||!g.userData.envId)return;g.children.forEach(function(c){if(c.userData&&c.userData.envLabel){c.getWorldPosition(ELP);ELP.project(camera);o.push({env:g.userData.envId,y:Math.round((-ELP.y*.5+.5)*innerHeight),z:+ELP.z.toFixed(2),op:c.material?+c.material.opacity.toFixed(2):null,vis:c.visible,band:Math.round(ELB)});}});});return o;};}catch(e){}
  function elTick(){requestAnimationFrame(elTick);if(!GL_OK||!envGroup||document.hidden)return;
    try{envGroup.children.forEach(function(g){if(!g.userData||!g.userData.envId)return;g.getWorldPosition(ELV);
      var k=Math.max(1,Math.min(EL_MAX,ELV.distanceTo(camera.position)/EL_NEAR));
      var HLA=null;g.children.forEach(function(c){if(c.userData&&c.userData.hzLabelAt)HLA=c.userData.hzLabelAt;});   // a scene may park its world title (ctx.group.userData.hzLabelAt={x,y,z}) so it clears the top HUD; UNMADE does (Banna, 21 Nov 2026)
      g.children.forEach(function(c){var u=c.userData;if(!u)return;
        if(u.envLabel){var b=u.envLabel;if(HLA)c.position.set(HLA.x||0,HLA.y,HLA.z||0);c.scale.set(b.x*k,b.y*k,b.z);elLabelClear(c);}
        else if(u.envGlow!=null&&c.material)c.material.opacity=Math.min(.9,u.envGlow*(1+.35*(k-1)));});});}catch(e){}}
  if(GL_OK)requestAnimationFrame(elTick);
