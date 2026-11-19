  /* ================= v1.48 BN GLOVES: anatomical obsidian-glass hands (Banna, 19 Nov 2026, Tarek's live prompt) =================
     Replaces the CRB / chrome glove path inside updateGloves (12-gloves.js) with a real 3D rig drawn in the main scene, so it gets the stage's bloom.
     Pipeline per camera sample: toScreen(x,y) + metric-scaled z (worldLandmarks when the tracker passes them as h.world, else landmark z scaled to the
     palm) -> One Euro Filter on every axis of all 21 landmarks (minCutoff 1.2, beta .05, dCutoff 1.0) -> rigid bone lengths (anatomical ratios of the
     wrist-to-middle-knuckle palm length, parent to child) -> tapered phalanges, ellipsoid knuckles, a domed palm volume -> Fresnel obsidian-glass shader.
     Palette: obsidian core #0a0e16, rim Ice Cyan #5ee1ff and Ice #b4ddff. Nothing here approves, sends or publishes: touch, hold-to-open and push
     behave exactly as the CRB path did (hold a fingertip .8 s on an agent to open its card). Not tested in a browser or with a camera. */
  var BNG=null;
  var BNG_BONES=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[0,9],[9,10],[10,11],[11,12],[0,13],[13,14],[14,15],[15,16],[0,17],[17,18],[18,19],[19,20]];
  // bone length as a fraction of the palm (wrist to middle knuckle). Typical adult ratios, ASSUMED (no measured subject): tune here only.
  var BNG_LEN={1:.46,2:.52,3:.38,4:.31,5:.93,6:.46,7:.26,8:.21,9:1,10:.5,11:.3,12:.22,13:.93,14:.46,15:.29,16:.22,17:.86,18:.34,19:.19,20:.18};
  // drawn bones [from,to, radius at start, radius at end] as fractions of the palm: tapered, thumb heavier, nothing over the palm itself
  var BNG_DRAW=[[0,1,.15,.125],[1,2,.125,.11],[2,3,.105,.092],[3,4,.092,.074],[5,6,.108,.094],[6,7,.094,.08],[7,8,.08,.062],[9,10,.112,.097],[10,11,.097,.083],[11,12,.083,.064],
    [13,14,.104,.09],[14,15,.09,.077],[15,16,.077,.06],[17,18,.092,.08],[18,19,.08,.069],[19,20,.069,.054]];
  var BNG_JOINTS=[[1,.15],[2,.125],[3,.108],[5,.125],[6,.104],[7,.088],[9,.13],[10,.108],[11,.09],[13,.12],[14,.1],[15,.084],[17,.108],[18,.088],[19,.074]];
  var BNG_TIPS=[4,8,12,16,20];
  var BNG_RING=[0,1,2,5,9,13,17];   // palm outline (plus one synthesised wrist-edge point)
  function bngVisualScale(){return .35;}
  function bngMat(){return new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{uOp:{value:0},uGlow:{value:0},uCore:{value:new THREE.Color(0x0a0e16)},uRim:{value:new THREE.Color(0x5ee1ff)},uIce:{value:new THREE.Color(0xb4ddff)}},
    vertexShader:"varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}",
    fragmentShader:"uniform float uOp,uGlow;uniform vec3 uCore,uRim,uIce;varying vec3 vN;varying vec3 vV;void main(){float nv=clamp(abs(dot(normalize(vN),normalize(vV))),0.,1.);float fr=pow(1.-nv,2.4);"+
      "vec3 c=uCore*.8+mix(uIce,uRim,fr)*fr*(1.15+uGlow*1.6)+uIce*uGlow*.22;float a=uOp*clamp(.46+.5*fr+.22*uGlow,0.,1.);gl_FragColor=vec4(c,a);}"});}
  function bngInit(){
    if(BNG)return BNG;if(!GL_OK||!camera||!scene)return null;
    var Y=new THREE.Vector3(0,1,0),root=new THREE.Group();root.visible=false;camera.add(root);
    var mk=function(g,m,ro){var o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=ro||1000;root.add(o);return o;};
    var hands=[0,1].map(function(){
      var grp=new THREE.Group();root.add(grp);
      var matB=bngMat(),matT=bngMat(),matP=bngMat(),mm=function(g,m){var o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=1000;grp.add(o);return o;};
      var S={grp:grp,matB:matB,matT:matT,matP:matP,on:0,active:false,t:0,ts:0,lm:null,kz:0,Lp:0,p:null,c:null,pin:false,pa:0,contact:0,
        f:[],bones:BNG_DRAW.map(function(d){return mm(new THREE.CylinderGeometry(d[3],d[2],1,12,1,false),matB);}),
        joints:BNG_JOINTS.map(function(){return mm(new THREE.SphereGeometry(1,14,10),matB);}),
        tips:BNG_TIPS.map(function(){return mm(new THREE.SphereGeometry(.066,14,10),matT);}),
        wrist:mm(new THREE.SphereGeometry(1,16,12),matP),tn:{c:null,t:0,done:false}};
      for(var j=0;j<21;j++)S.f.push([{},{},{}]);
      // palm: 18 vertices, a domed slab (top fan, bottom fan, side strip); positions rewritten each sample
      var pg=new THREE.BufferGeometry();pg.setAttribute("position",new THREE.BufferAttribute(new Float32Array(18*3),3));var ix=[],R8=8,i;
      for(i=0;i<R8;i++){var j2=(i+1)%R8;ix.push(0,1+i,1+j2, 9,10+j2,10+i, 1+i,1+j2,10+i, 1+j2,10+j2,10+i);}
      pg.setIndex(ix);S.palm=mm(pg,matP);
      var ring=new THREE.Mesh(new THREE.RingGeometry(.86,1,48),new THREE.MeshBasicMaterial({color:0x5ee1ff,transparent:true,opacity:0,depthTest:false,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
      ring.frustumCulled=false;ring.renderOrder=1001;grp.add(ring);S.ring=ring;
      var spark=new THREE.Mesh(new THREE.CircleGeometry(1,20),new THREE.MeshBasicMaterial({color:0xb4ddff,transparent:true,opacity:0,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending}));
      spark.frustumCulled=false;spark.renderOrder=1002;grp.add(spark);S.spark=spark;
      S.V=[];for(j=0;j<21;j++)S.V.push(new THREE.Vector3());S.q=new THREE.Quaternion();S.tmp=new THREE.Vector3();S.tmp2=new THREE.Vector3();
      return S;});
    BNG={root:root,hands:hands,Y:Y,hid:false};return BNG;}
  // One Euro Filter, one axis (Casiez et al. 2012): minCutoff 1.2, beta .05, dCutoff 1.0
  function bngOne(f,x,dt){
    var al=function(fc){var tau=1/(6.283185*fc);return 1/(1+tau/dt);};
    if(f.xh==null){f.xh=x;f.dxh=0;return x;}
    f.dxh+=al(1.0)*((x-f.xh)/dt-f.dxh);
    f.xh+=al(1.2+.05*Math.abs(f.dxh))*(x-f.xh);return f.xh;}
  function bngSample(S,h,now){
    var lm=h.landmarks,vw=(handVideo&&handVideo.videoWidth)||640,vh=(handVideo&&handVideo.videoHeight)||480,dt=Math.max(.008,Math.min(.1,(now-S.ts)/1000||.033));S.ts=now;
    var sp=[],j;for(j=0;j<21;j++)sp.push(gloves.toScreen(lm[j]));
    var wl=h.world||h.worldLandmarks,useW=!!(wl&&wl.length>=21&&wl[0]&&wl[9]);   // worldLandmarks (metres) when the tracker passes them through
    var palmPx=Math.hypot(sp[9].x-sp[0].x,sp[9].y-sp[0].y),den=useW?Math.hypot(wl[9].x-wl[0].x,wl[9].y-wl[0].y):Math.hypot((lm[9].x-lm[0].x)*vw,(lm[9].y-lm[0].y)*vh);
    if(palmPx>8&&den>1e-4){var kz=palmPx/den;S.kz=S.kz?S.kz+(kz-S.kz)*.15:kz;}
    if(!S.kz)return;
    var p=[];for(j=0;j<21;j++){var zr=useW?-(wl[j].z-wl[0].z)*S.kz:-(lm[j].z-lm[0].z)*vw*S.kz,F=S.f[j];
      p.push([bngOne(F[0],sp[j].x,dt),bngOne(F[1],sp[j].y,dt),bngOne(F[2],zr,dt)]);}
    var Lp=Math.sqrt(Math.pow(p[9][0]-p[0][0],2)+Math.pow(p[9][1]-p[0][1],2)+Math.pow(p[9][2]-p[0][2],2));if(Lp<6)return;
    S.Lp=S.Lp?S.Lp+(Lp-S.Lp)*.2:Lp;
    // rigid bones: each child sits at parent + (filtered direction) * (anatomical length * palm). Fingers hinge at the knuckles and never stretch.
    var c=[p[0].slice()];
    BNG_BONES.forEach(function(b){var a=c[b[0]],q=p[b[1]],pp=p[b[0]],dx=q[0]-pp[0],dy=q[1]-pp[1],dz=q[2]-pp[2],l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1,L=BNG_LEN[b[1]]*S.Lp/l;
      c[b[1]]=[a[0]+dx*L,a[1]+dy*L,a[2]+dz*L];});
    S.c=c;
    var tp=Math.hypot(c[4][0]-c[8][0],c[4][1]-c[8][1],c[4][2]-c[8][2])/S.Lp;   // pinch: engage under .28, release over .38 (scale-free, palm lengths)
    S.pin=S.pin?tp<.38:tp<.28;S.pa=Math.max(0,Math.min(1,1-(tp-.28)/.32));}
  function bngDraw(S,dt){
    var B=BNG,c=S.c,V=S.V,W=innerWidth,H=innerHeight,D=(bokeh&&bokeh.uniforms&&bokeh.uniforms.focus.value>3)?Math.min(60,bokeh.uniforms.focus.value):10,u=2*D*Math.tan(camera.fov*Math.PI/360)/H,L=S.Lp*u,j,k;
    for(j=0;j<21;j++)V[j].set((c[j][0]-W/2)*u,-(c[j][1]-H/2)*u,-D+c[j][2]*u);
    // Visual compact mode only: contract the rendered rig around its fingertip/pinch point.
    // S.c and bngScreen() remain unscaled, so pinch thresholds and raycast hit points stay unchanged.
    var visualScale=bngVisualScale(),anchor=S.pin?V[4].clone().add(V[8]).multiplyScalar(.5):V[8].clone();
    for(j=0;j<21;j++)V[j].sub(anchor).multiplyScalar(visualScale).add(anchor);
    BNG_DRAW.forEach(function(d,i){var m=S.bones[i],a=V[d[0]],b=V[d[1]],dir=S.tmp.copy(b).sub(a),len=dir.length();if(len<1e-5){m.visible=false;return;}m.visible=true;
      S.q.setFromUnitVectors(B.Y,dir.multiplyScalar(1/len));m.quaternion.copy(S.q);m.position.copy(a).add(b).multiplyScalar(.5);m.scale.set(L*visualScale,len*1.03,L*visualScale);});
    BNG_JOINTS.forEach(function(d,i){var m=S.joints[i];m.position.copy(V[d[0]]);m.scale.set(d[1]*L*visualScale,d[1]*L*.86*visualScale,d[1]*L*.94*visualScale);});
    BNG_TIPS.forEach(function(t,i){var m=S.tips[i];m.position.copy(V[t]);m.scale.setScalar(L*visualScale);});
    S.wrist.position.copy(V[0]);S.wrist.scale.set(.17*L*visualScale,.13*L*visualScale,.17*L*visualScale);
    // palm: outline points, a synthesised wrist-edge point, a dome offset along the palm normal
    var nrm=S.tmp.copy(V[5]).sub(V[0]).cross(S.tmp2.copy(V[17]).sub(V[0]));if(nrm.lengthSq()<1e-9)nrm.set(0,0,1);nrm.normalize();
    var cen=new THREE.Vector3(),pts=[];BNG_RING.forEach(function(i){pts.push(V[i].clone());});
    var E=V[0].clone().add(V[17]).multiplyScalar(.5);cen.copy(V[0]).add(V[5]).add(V[9]).add(V[13]).add(V[17]).multiplyScalar(.2);E.add(E.clone().sub(cen).normalize().multiplyScalar(.07*L));pts.push(E);
    var t=.075*L*visualScale,pos=S.palm.geometry.attributes.position.array;
    var put=function(i,v,o){pos[i*3]=v.x+nrm.x*o;pos[i*3+1]=v.y+nrm.y*o;pos[i*3+2]=v.z+nrm.z*o;};
    put(0,cen,t*1.5);put(9,cen,-t*1.5);for(k=0;k<8;k++){put(1+k,pts[k],t*.8);put(10+k,pts[k],-t*.8);}
    S.palm.geometry.attributes.position.needsUpdate=true;S.palm.geometry.computeVertexNormals();
    // pinch focus ring and spark between landmarks 4 and 8
    var mid=V[4].clone().add(V[8]).multiplyScalar(.5),gap=V[4].distanceTo(V[8]);
    S.ring.position.copy(mid);S.ring.scale.setScalar(Math.max(.05*L*visualScale,(gap*.5+.1*L*(1-S.pa))*visualScale));S.ring.material.opacity=S.on*S.pa*(S.pin?1:.55);
    S.spark.position.copy(mid);S.spark.scale.setScalar(.06*L*(1+S.pa)*visualScale);S.spark.material.opacity=S.on*(S.pin?.95:0);
    var uo=S.on;S.matB.uniforms.uOp.value=uo;S.matT.uniforms.uOp.value=uo;S.matP.uniforms.uOp.value=uo;
    S.matB.uniforms.uGlow.value=S.contact*.5;S.matP.uniforms.uGlow.value=S.contact*.85;S.matT.uniforms.uGlow.value=Math.min(1,Math.max(S.contact*.95,S.pa));}
  function bnGloveUpdate(hs,dt){
    var B=bngInit();if(!B)return null;
    if(!B.hid){B.hid=true;try{var cv=document.getElementById("crbgl");if(cv)cv.style.display="none";}catch(_){}}
    if(GEL)GEL.forEach(function(E){E.d.style.display="none";});
    var touch=null,push=[],now=performance.now(),any=false,cam=gloves&&gloves.toScreen;
    B.hands.forEach(function(S,i){var h=hs&&hs[i],ok=!!(h&&h.landmarks&&h.landmarks.length>=21&&cam),sc=ok?(h.score!=null?h.score:(h.confidence!=null?h.confidence:1)):0;ok=ok&&sc>=.5;
      if(ok){if(!S.active||now-S.t>350){S.f.forEach(function(F){F.forEach(function(a){a.xh=null;});});S.lm=null;S.kz=0;S.Lp=0;S.ts=now-33;}
        if(h.landmarks!==S.lm){S.lm=h.landmarks;try{bngSample(S,h,now);}catch(e){}}S.active=true;S.t=now;S.on=Math.min(1,S.on+dt/.2);}
      else{S.active=false;S.on=Math.max(0,S.on-dt/.2);}   // confidence lost: fade out over 200 ms, never snap or freeze
      if(S.on<=0||!S.c){S.grp.visible=false;S.tn.c=null;S.contact+=(0-S.contact)*Math.min(1,dt*8);return;}
      any=true;S.grp.visible=true;
      // contact: the index fingertip (or the pinch point) over an agent brightens the rim; hold .8 s opens its card (same rule as the CRB glove)
      var tip=bngScreen(S,S.pin?null:8),best=56,hit=null;
      if(ok){Object.keys(nodes).forEach(function(k){var n=nodes[k],obj=n.group||(n.core&&coreGroup);if(!obj)return;obj.getWorldPosition(LV);LV.project(camera);
          var x=(LV.x+1)/2*innerWidth,y=(1-LV.y)/2*innerHeight,d=Math.hypot(x-tip.x,y-tip.y);if(d<best){best=d;hit=k;}
          if(h.g&&h.g.name==="open"&&Math.hypot(x-S.c[9][0],y-S.c[9][1])<Math.max(120,S.Lp*1.5))push.push(k);});
        var T2=S.tn;if(hit!==T2.c){T2.c=hit;T2.t=0;T2.done=false;}else T2.t+=dt;if(hit&&!touch)touch=hit;
        if(hit&&!T2.done&&T2.t>=.8&&!S.pin){T2.done=true;if(mode==="tour")stopTour();openCard(hit,"focus");gest(L("opened ","فتحت ")+nodes[hit].agent.name);}}
      S.contact+=((hit?1:0)-S.contact)*Math.min(1,dt*10);
      try{bngDraw(S,dt);}catch(e){S.grp.visible=false;}});
    B.root.visible=any;
    return {touch:touch,push:push};}
  function bngScreen(S,j){if(j==null)return {x:(S.c[4][0]+S.c[8][0])/2,y:(S.c[4][1]+S.c[8][1])/2};return {x:S.c[j][0],y:S.c[j][1]};}
