  // 55-ws-galaxy.js (WS, 25 Nov 2026, Tarek: "change and upgrade the background to galactic, with comets and stars far away from the environment").
  // Adds a far galactic backdrop to the obsidian void: a Milky Way dome, three layers of twinkling stars, and a few comets that cross the far sky.
  // Everything sits at radius 120-186, outside any world (worlds stay inside about 4.4), is fog-free, never touches the camera, and never changes an environment.
  // Palette: cobalt, ice and cyan only (red never leads blue, so no purple or warm tint). Reduced motion keeps the stars still and shows no comets.
  var WSGX={ready:0,t0:0,last:0,comets:[],layers:[],dome:null,grp:null,tries:0};
  function wsGxRnd(a,b){return a+Math.random()*(b-a);}
  function wsGxBuild(){
    var T=THREE,dpr=Math.min(2,window.devicePixelRatio||1);
    WSGX.grp=new T.Group();WSGX.grp.name="ws-galaxy";WSGX.grp.renderOrder=-20;
    // 1. Milky Way dome: a dust band, a soft bright core, cobalt nebula patches and fine star dust, all derived from direction so it has no seams.
    WSGX.dome=new T.Mesh(new T.SphereGeometry(186,48,32),new T.ShaderMaterial({side:T.BackSide,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending,
      uniforms:{uTime:{value:0},uMotion:{value:1}},
      vertexShader:"varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:"uniform float uTime,uMotion;varying vec3 vD;"+
        "float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}"+
        "float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}"+
        "float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}"+
        "void main(){vec3 d=normalize(vD);vec3 g=normalize(vec3(.35,.82,.45));float lat=dot(d,g);"+
          "float band=exp(-lat*lat*16.);float wide=exp(-lat*lat*3.2);"+
          "vec3 q=d*3.2+vec3(uTime*.002*uMotion,0.,0.);float cl=fbm(q),fine=fbm(d*9.+3.7);"+
          "float lane=smoothstep(.46,.7,fbm(d*5.4+vec3(1.3,4.1,2.2)))*band;"+          // dark dust lanes cut the band
          "vec3 c0=normalize(vec3(-.6,.12,-.8));float core=pow(max(dot(d,c0),0.),7.);"+
          "vec3 ice=vec3(.52,.80,1.),cob=vec3(.10,.28,.66),cy=vec3(.22,.78,.92);"+
          "vec3 col=ice*band*(.10+.34*cl+.2*fine)*(1.-lane*.85);"+
          "col+=mix(cob,cy,.35)*wide*cl*.16;col+=ice*core*(.28+.4*fine)*(1.-lane*.6);"+
          "float neb=smoothstep(.52,.82,fbm(d*1.7+vec3(8.,2.,5.)));col+=cob*neb*.22*(1.-band*.4);"+
          "vec3 sd=d*210.;vec3 ci=floor(sd);vec3 cf=fract(sd)-.5;float hs=h(ci);float st=step(.985-band*.02,hs)*smoothstep(.45,0.,length(cf));"+
          "col+=mix(ice,vec3(.9,.97,1.),h(ci+1.))*st*(.22+.5*band)*(.75+.25*sin(uTime*(1.2+hs*3.)*uMotion+hs*40.));"+
          "col=min(col,vec3(.62));col.r=min(col.r,col.b*.72);gl_FragColor=vec4(col,1.);}"}));
    WSGX.dome.renderOrder=-19;WSGX.dome.frustumCulled=false;WSGX.grp.add(WSGX.dome);
    // 2. Three star layers: far dust, mid stars, a few bright ones with a cyan glint. Per-star size, colour and twinkle phase, all far from the worlds.
    var spec=[{n:2600,r0:150,r1:182,s0:.9,s1:1.8,a:.55},{n:900,r0:120,r1:170,s0:1.6,s1:2.8,a:.8},{n:70,r0:115,r1:165,s0:3.4,s1:5.6,a:1}];
    var sv="attribute float aS;attribute float aP;attribute vec3 aC;uniform float uDpr,uTime,uMotion;varying vec3 vC;varying float vA;void main(){vC=aC;vA=.7+.3*sin(uTime*(.6+aP*1.4)*uMotion+aP*60.);"+
      "vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aS*uDpr;gl_Position=projectionMatrix*mv;}";
    var sf="uniform float uAlpha;varying vec3 vC;varying float vA;void main(){vec2 p=gl_PointCoord-.5;float r=length(p);if(r>.5)discard;float f=smoothstep(.5,0.,r);gl_FragColor=vec4(vC*f*f*1.4,1.)*vA*uAlpha;}";
    var pal=[[.92,.97,1.],[.55,.88,1.],[.55,.74,1.]];
    spec.forEach(function(L){
      var pos=new Float32Array(L.n*3),sz=new Float32Array(L.n),ph=new Float32Array(L.n),cl=new Float32Array(L.n*3);
      for(var i=0;i<L.n;i++){var r=wsGxRnd(L.r0,L.r1),t=Math.random()*Math.PI*2,p=Math.acos(2*Math.random()-1);
        pos[i*3]=r*Math.sin(p)*Math.cos(t);pos[i*3+1]=r*Math.cos(p);pos[i*3+2]=r*Math.sin(p)*Math.sin(t);
        sz[i]=wsGxRnd(L.s0,L.s1);ph[i]=Math.random();var pc=pal[Math.random()<.62?0:(Math.random()<.55?1:2)],br=.55+Math.random()*.45;
        cl[i*3]=pc[0]*br;cl[i*3+1]=pc[1]*br;cl[i*3+2]=pc[2]*br;}
      var g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(pos,3));g.setAttribute("aS",new T.BufferAttribute(sz,1));g.setAttribute("aP",new T.BufferAttribute(ph,1));g.setAttribute("aC",new T.BufferAttribute(cl,3));
      var m=new T.ShaderMaterial({transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending,uniforms:{uDpr:{value:dpr},uTime:{value:0},uMotion:{value:1},uAlpha:{value:L.a}},vertexShader:sv,fragmentShader:sf});
      var pts=new T.Points(g,m);pts.frustumCulled=false;pts.renderOrder=-18;WSGX.grp.add(pts);WSGX.layers.push(pts);});
    // 3. Comets: a bright head and a fading dust tail, crossing the far sky on a path that never comes within 110 units of the origin.
    var TN=46,cv="attribute float aS;attribute float aA;uniform float uDpr;varying float vA;void main(){vA=aA;gl_PointSize=aS*uDpr;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      cf="uniform vec3 uCol;varying float vA;void main(){vec2 p=gl_PointCoord-.5;float r=length(p);if(r>.5)discard;float f=smoothstep(.5,0.,r);gl_FragColor=vec4(uCol*(.35+f*1.1)*f*vA,1.);}";
    for(var k=0;k<5;k++){
      var cg=new T.BufferGeometry(),cp=new Float32Array(TN*3),cs=new Float32Array(TN),ca=new Float32Array(TN);
      for(var j=0;j<TN;j++){var u=j/(TN-1);cs[j]=j===0?9:Math.max(.8,6.2*Math.pow(1-u,1.4));ca[j]=j===0?1:Math.pow(1-u,1.9)*.85;}
      cg.setAttribute("position",new T.BufferAttribute(cp,3));cg.setAttribute("aS",new T.BufferAttribute(cs,1));cg.setAttribute("aA",new T.BufferAttribute(ca,1));
      var cm=new T.ShaderMaterial({transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending,uniforms:{uDpr:{value:dpr},uCol:{value:new T.Color(k%2?0x8ce6ff:0xb4ddff)}},vertexShader:cv,fragmentShader:cf});
      var cpts=new T.Points(cg,cm);cpts.frustumCulled=false;cpts.visible=false;cpts.renderOrder=-17;WSGX.grp.add(cpts);
      WSGX.comets.push({o:cpts,pos:cp,n:TN,wait:wsGxRnd(1.5,5)+k*2.2,life:0,dur:1,p:new T.Vector3(),v:new T.Vector3(),sp:0});}
    scene.add(WSGX.grp);
  }
  function wsGxLaunch(c){
    var T=THREE,r=wsGxRnd(130,165),t=Math.random()*Math.PI*2,ph=Math.acos(2*Math.random()-1);
    c.p.set(r*Math.sin(ph)*Math.cos(t),r*Math.cos(ph),r*Math.sin(ph)*Math.sin(t));
    var rv=new T.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.5);c.v.crossVectors(c.p,rv).normalize();   // perpendicular to the radius: the path stays far out
    c.sp=wsGxRnd(26,46);c.dur=wsGxRnd(3.2,5.2);c.life=0;c.o.visible=true;
    c.p.addScaledVector(c.v,-c.sp*c.dur*.5);   // centre the crossing on the launch point
  }
  function wsGxTick(){
    requestAnimationFrame(wsGxTick);if(hzpPaused()){WSGX.last=performance.now();return;}
    if(typeof scene==="undefined"||!scene||typeof camera==="undefined"||!camera)return;
    if(!WSGX.ready){if(typeof GL_OK!=="undefined"&&!GL_OK)return;try{wsGxBuild();WSGX.ready=1;WSGX.last=performance.now();}catch(e){WSGX.ready=-1;try{console.warn("ws-galaxy",e);}catch(_){}}return;}
    if(WSGX.ready<0)return;
    var now=performance.now(),dt=Math.min(.1,(now-WSGX.last)/1000);WSGX.last=now;WSGX.t0+=dt;
    var red=(typeof REDUCED!=="undefined"&&REDUCED)?1:0,mo=red?0:1;
    WSGX.grp.position.copy(camera.position);   // the galaxy is infinitely far: it never parallaxes against the worlds
    WSGX.dome.material.uniforms.uTime.value=WSGX.t0;WSGX.dome.material.uniforms.uMotion.value=mo;
    WSGX.layers.forEach(function(p,i){p.material.uniforms.uTime.value=WSGX.t0;p.material.uniforms.uMotion.value=mo;if(!red)p.rotation.y+=dt*(.0016+i*.0009);});
    if(!red)WSGX.dome.rotation.y+=dt*.0012;
    WSGX.comets.forEach(function(c){
      if(red){c.o.visible=false;return;}
      if(!c.o.visible){c.wait-=dt;if(c.wait<=0)wsGxLaunch(c);return;}
      c.life+=dt;var u=c.life/c.dur;if(u>=1){c.o.visible=false;c.wait=wsGxRnd(5,13);return;}
      var hx=c.p.x+c.v.x*c.sp*c.life,hy=c.p.y+c.v.y*c.sp*c.life,hz=c.p.z+c.v.z*c.sp*c.life,sp=c.sp,fade=Math.min(1,u*6,(1-u)*6);
      for(var j=0;j<c.n;j++){var back=j*.045*sp*.5;c.pos[j*3]=hx-c.v.x*back;c.pos[j*3+1]=hy-c.v.y*back;c.pos[j*3+2]=hz-c.v.z*back;}
      c.o.geometry.attributes.position.needsUpdate=true;c.o.material.uniforms.uDpr.value=Math.min(2,window.devicePixelRatio||1)*Math.max(.01,fade);});
  }
  try{requestAnimationFrame(wsGxTick);window.__hamza=window.__hamza||{};window.__hamza.galaxy=function(){return {ready:WSGX.ready,comets:WSGX.comets.filter(function(c){return c.o.visible;}).length,layers:WSGX.layers.length};};}catch(_){}
