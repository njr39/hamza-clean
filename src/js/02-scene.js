  /* ================= SCENE ================= */
  var renderer,scene,camera,coreGroup,shell,orbit,gallery,raycaster,mouse,composer=null,bloom=null,bokeh=null,lens=null,flare=null,sky=null,pickables=[],packets=[],ripples=[],holoMats=[],flowMats=[];
  var REDUCED_FX=/[?&]lite=1/.test(location.search);
  var BN_VOID=0x07111f;   // v1.37 SR-03: THE void colour, one value in one place (locked stage token --hz-stage, flag F3). The clear colour, the fog, the reel tint and the sky dome all read it.
  // v1.40, 18 Nov 2026, Banna (Tarek's live prompt): the media-kit reel behind the sphere is OFF by default. It was the one thing that made the
  // background differ by view: the reel at .58 on the core view, and inside a world the same plane dimmed to 0, which painted the centre of
  // the frame pure black over the sky dome. With it off, every view shows the one sky dome built from BN_VOID. stage.html?reel=1 brings it back.
  var BN_REEL=/[?&]reel=1/.test(location.search);
  // v1.41, 19 Nov 2026, Banna (Tarek's live prompt): the main background is a sunset sky and cloud dome, painted in the calm, soft-streaked, photographic
  // style of Tarek's reference (clean gradient, long thin stratus, hazy horizon, one low sun). stage.html?sky=void brings the old dark void dome back.
  var BN_SKY_VOID=!/[?&]sky=sunset/.test(location.search);   // v1.47 (19 Nov 2026, Tarek's live prompt): the default is the deep obsidian void again; ?sky=sunset brings the v1.41 dome back
  var SPHERE_PRESETS={
    hamzaSphereCore:{id:"hamza-sphere-core",atmosphereStrength:.72,surfaceDriftSpeed:.22,ringOpacity:.42,haloScale:1.32},
    futureEnvironmentSphere:{id:"future-environment-sphere",atmosphereStrength:.55,surfaceDriftSpeed:.14,ringOpacity:.28,haloScale:1.24}
  };
  var ACTIVE_SPHERE_PRESET=SPHERE_PRESETS.hamzaSphereCore;
  var R=9; function baseRadius(){var a=innerWidth/innerHeight,tv=Math.tan(23*Math.PI/180);return Math.max((typeof WORLD_EXT==="number"?WORLD_EXT:12.2)/(tv*a),11.6/tv)*1.04;}   // fit the whole sphere, any screen shape
  function initialRadius(){return innerWidth<=768?Math.max(20,R*2.85):baseRadius();}
  var LV=GL_OK?new THREE.Vector3():null,PHONE_W=innerWidth<640, MAXR=Math.max(70,baseRadius()*1.7), cam={theta:0.6,phi:1.15,radius:initialRadius(),tTheta:0.6,tPhi:1.15,tRadius:initialRadius(),vT:0,vP:0,vR:0};
  if(GL_OK){
    var WANT_COMPOSER=!!(THREE.EffectComposer&&THREE.UnrealBloomPass&&!REDUCED_FX);
    renderer=new THREE.WebGLRenderer({canvas:$("gl"),antialias:!WANT_COMPOSER,powerPreference:"high-performance"});   // v1.96: post-processing targets ignore canvas MSAA, so it is off whenever the composer runs
    renderer.setPixelRatio(hzDpr()); renderer.setSize(innerWidth,innerHeight);
    // v1.96 context loss: keep the HUD alive, pause rendering, let three.js rebuild on restore; if it does not come back in 4 s, reload once into ?lite=1
    (function(){var cv=renderer.domElement,tm=0;
      cv.addEventListener("webglcontextlost",function(e){e.preventDefault();HZP.glLost=true;console.warn("[hamza] WebGL context lost: render loop paused");clearTimeout(tm);tm=setTimeout(function(){if(!HZP.glLost)return;var k="hamza.glreload";try{if(sessionStorage.getItem(k)||REDUCED_FX){console.warn("[hamza] WebGL did not recover");return;}sessionStorage.setItem(k,"1");}catch(_){}console.warn("[hamza] WebGL did not recover: reloading in lite mode");location.replace(location.pathname+(location.search?location.search+"&":"?")+"lite=1"+location.hash);},4000);},false);
      cv.addEventListener("webglcontextrestored",function(){clearTimeout(tm);console.warn("[hamza] WebGL context restored");try{try{renderer.resetState&&renderer.resetState();}catch(_){}if(typeof bnBuildEnv==="function"){try{pmrem&&pmrem.dispose&&pmrem.dispose();}catch(_){}pmrem=null;bnBuildEnv();}renderer.setPixelRatio(hzDpr());renderer.setSize(innerWidth,innerHeight);if(composer){composer.setPixelRatio&&composer.setPixelRatio(hzDpr());composer.setSize(innerWidth,innerHeight);}HZP.fbChk=0;HZP.fbN=0;/* v1.97: re-run the framebuffer check so a composer that did not survive falls back to direct rendering */}catch(er){console.warn("[hamza] restore rebuild failed",er);try{composer=null;bloom=null;bokeh=null;lens=null;}catch(_){}}HZP.glLost=false;hzpWake();},false);
      /* v1.97 BN watchdog: if the browser dropped the context without firing the event, notice within 1.5 s and take the same path */
      setInterval(function(){try{var g=renderer.getContext();if(g&&g.isContextLost&&g.isContextLost()&&!HZP.glLost){HZP.glLost=true;console.warn("[hamza] WebGL context found lost by watchdog");cv.dispatchEvent(new Event("webglcontextlost",{cancelable:true}));}}catch(_){}},1500);})();
    renderer.setClearColor(BN_VOID,1);
    // v1.37 SR-03, 18 Nov 2026, Banna: the ACES tone map added earlier today (toneMapping=ACESFilmicToneMapping, exposure 1.05) is taken out again.
    // In r128 it runs inside every built-in material (node bodies, glow sprites, labels, world models) but not inside the custom shaders
    // (core, shells, sky, tethers), so half the scene was graded and half was not: dim emissive hues were crushed and desaturated, and
    // bright parts were pressed under the bloom threshold. The yellow flip it was added for is held by the grade cap in 18-render-loop.js and the ice rim below.
    renderer.toneMapping=THREE.AgXToneMapping||THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.0;   /* v3 benchmark 25 Nov 2026: exposure 1.0 */renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;   // v1.95 BN: AgX when the engine has it (r128 does not, so ACES), exposure 1.08, soft shadows
    scene=new THREE.Scene(); scene.fog=new THREE.FogExp2(BN_SKY_VOID?BN_VOID:0x6f7f9a,GLASS?0.012:0.016);   // v1.41: far parts fade into the dusk haze, not into black, under the sunset dome
    camera=new THREE.PerspectiveCamera(50,innerWidth/innerHeight,0.1,400);
    raycaster=new THREE.Raycaster(); mouse=new THREE.Vector2();
    // image-based lighting: a studio environment so metal and glass reflect like real materials
    var pmrem=null;function bnBuildEnv(){if(!THREE.RoomEnvironment)return;if(!pmrem)pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(new THREE.RoomEnvironment(),0.04).texture;}bnBuildEnv();   // v1.96: a function so a restored context can rebuild it
    var bnAmbient=new THREE.AmbientLight(BN_SKY_VOID?0x1c2a40:0x6080b0,BN_SKY_VOID?0.12:0.25);scene.add(bnAmbient);var faceLight=new THREE.PointLight(0xeef4f7,.22,0);camera.add(faceLight);scene.add(camera);   // bnAmbient is named so wsVoidLock (35-scene-controller.js) can hold it
    // v1.19 NOJJ media-kit reel as the cinematic backdrop: muted loop, graded + dimmed so the stage keeps contrast
    try{
      var bgv=document.createElement("video");bgv.muted=true;bgv.loop=true;bgv.autoplay=true;bgv.playsInline=true;bgv.setAttribute("playsinline","");bgv.setAttribute("webkit-playsinline","");bgv.preload=BN_REEL?"auto":"none";if(BN_REEL)bgv.src="assets/bg-reel.mp4";   // v1.40: no source unless ?reel=1, so the plane below never becomes visible and the video is never downloaded
      var bgPlay=function(){var pr=bgv.play();if(pr&&pr.catch)pr.catch(function(){});};bgPlay();
      addEventListener("pointerdown",bgPlay,{once:true});document.addEventListener("visibilitychange",function(){if(!document.hidden)bgPlay();});
      var vtex=new THREE.VideoTexture(bgv);vtex.minFilter=THREE.LinearFilter;vtex.magFilter=THREE.LinearFilter;
      var bgMat=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,
        uniforms:{tV:{value:vtex},uAsp:{value:innerWidth/innerHeight},uDim:{value:.58},uTint:{value:new THREE.Color(BN_VOID)}},
        vertexShader:"varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:"uniform sampler2D tV;uniform float uAsp,uDim;uniform vec3 uTint;varying vec2 vUv;void main(){"+
          "vec2 c=vUv-.5;vec2 uv=.5+c*vec2(min(1.,uAsp),min(1.,1./uAsp));"+
          "vec3 col=texture2D(tV,uv).rgb;col=pow(col,vec3(1.18));"+
          "float vg=smoothstep(.95,.3,length(c)*1.55);"+
          "col=mix(uTint,col*uDim,vg);gl_FragColor=vec4(col,1.);}"});
      var bgPlane=new THREE.Mesh(new THREE.PlaneGeometry(1,1),bgMat);bgPlane.renderOrder=-999;bgPlane.frustumCulled=false;bgPlane.visible=false;
      var BGD=170;bgPlane.position.set(0,0,-BGD);camera.add(bgPlane);
      bgv.addEventListener("loadeddata",function(){bgPlane.visible=BN_REEL;});bgv.addEventListener("error",function(){bgPlane.visible=false;});
      var bgFit=function(){var h=2*BGD*Math.tan(camera.fov*Math.PI/360),w=h*camera.aspect;bgPlane.scale.set(w,h,1);bgMat.uniforms.uAsp.value=camera.aspect;};
      bgFit();window.__bgFit=bgFit;window.__bgMat=bgMat;
    }catch(e){}
    var key=new THREE.PointLight(0x4cc9f0,2.2,60); scene.add(key);
    var rim=new THREE.DirectionalLight(0x4cc9f0,1.8); rim.position.set(-10,8,-6); scene.add(rim);
    var hemi=new THREE.HemisphereLight(0x142632,0x050505,.45); scene.add(hemi);
    // bloom: glowing parts bleed light like a real lens
    if(WANT_COMPOSER)try{
      /* v1.98 WS: real MSAA inside the composer (WebGL2 multisample target, 4 samples); falls back to the plain target */
      var wsRT=null;try{if(renderer.capabilities&&renderer.capabilities.isWebGL2&&THREE.WebGLMultisampleRenderTarget){var wsPr=renderer.getPixelRatio();wsRT=new THREE.WebGLMultisampleRenderTarget(Math.round(innerWidth*wsPr),Math.round(innerHeight*wsPr),{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat});wsRT.samples=4;}}catch(_){wsRT=null;}
      composer=wsRT?new THREE.EffectComposer(renderer,wsRT):new THREE.EffectComposer(renderer); composer.addPass(new THREE.RenderPass(scene,camera));
      if(false&&THREE.BokehPass&&!PERF_EMB){/* 25 Nov 2026 BN: full-screen depth of field off, it softened edges and labels (Tarek). bokeh stays null; every use is guarded. */bokeh=new THREE.BokehPass(scene,camera,{focus:20,aperture:.0012,maxblur:.009,width:innerWidth,height:innerHeight});composer.addPass(bokeh);}
      bloom=new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.30,GLASS?.55:0.5,.88); composer.addPass(bloom);
      if(PERF_EMB){/* v1.96: bloom at half the viewport; no lens/grain pass in a frame */
        var bsz=bloom.setSize;bloom.setSize=function(w,h){bsz.call(this,Math.max(1,w*.5),Math.max(1,h*.5));};bloom.setSize(innerWidth,innerHeight);
      }else lens=new THREE.ShaderPass({uniforms:{tDiffuse:{value:null},uTime:{value:0},uCA:{value:GLASS?0:.0013},uGrain:{value:GLASS?.025:.045},uVig:{value:1.0},uWarm:{value:0},uCon:{value:1},uSat:{value:1},uLift:{value:0}},
        vertexShader:"varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:"uniform sampler2D tDiffuse;uniform float uTime,uCA,uGrain,uVig,uWarm,uCon,uSat,uLift;varying vec2 vUv;"+
          "float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}"+
          "void main(){vec2 c=vUv-.5;float r2=dot(c,c);vec2 o=c*uCA*(1.+r2*3.);"+
          "vec3 col=vec3(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b);"+
          "float lum=dot(col,vec3(.299,.587,.114));"+
          "col+=vec3(-.012,.012,.03)*(1.-lum)+vec3(.012,.014,.018)*lum;"+   // teal shadows, neutral-cool highlights (v1.33: the warm highlight push is gone)
          "col=(col-.5)*uCon+.5+uLift;float l2=dot(col,vec3(.299,.587,.114));col=mix(vec3(l2),col,uSat);col*=vec3(1.+uWarm*.1,1.+uWarm*.02,1.-uWarm*.12);"+"col*=mix(1.,smoothstep(.98,.22,length(c)*1.25),min(1.,uVig*.85));"+
          "col+=(h(vUv*vec2(1733.,977.)+uTime)-.5)*uGrain;gl_FragColor=vec4(col,1.);}"});
      if(lens)composer.addPass(lens);
    }catch(e){console.warn("[hamza] post-processing failed, rendering direct",e);composer=null;bloom=null;bokeh=null;lens=null;}

    // v1.33, 18 Nov 2026, Banna: obsidian void. The warm amber haze that filled the lower hemisphere is removed, the
    // nebula is darker, the low sky falls off to black, and the result is capped so no view angle can leave the cool dark range.
    sky=new THREE.Mesh(new THREE.SphereGeometry(190,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{uTime:{value:0},uSun:{value:BN_SKY_VOID?0:1},uVoid:{value:new THREE.Color(BN_VOID)}},
      vertexShader:"varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:"uniform float uTime,uSun;uniform vec3 uVoid;varying vec3 vD;float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}"+
        "float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}"+
        "float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}"+
        // v1.41 sunset dome: soft gradient (deep dusk blue at the zenith, hazy peach-coral at the horizon, one low sun), two layers of long thin stratus
        // streaks (a thicker one and a high cirrus one) lit orange on the sun side and blue-grey away from it. The camera sits above the horizon looking
        // down, so most of the frame is the lower hemisphere: it is painted as the same sky seen from above (a calm sunlit cloud sea), mirrored with its own seed.
        "float bnf(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p*=2.02;a*=.5;}return s;}"+
        "vec3 bnSky(vec3 d){float y=d.y,ay=abs(y),dn=step(y,0.);vec3 sd=normalize(vec3(-.42,.03,-.9));float sd0=dot(d,sd),sf=sd0*.5+.5,warm=pow(sf,2.4);"+
          "vec3 hor=mix(vec3(.74,.60,.55),vec3(1.,.70,.42),warm);vec3 low=mix(vec3(.55,.62,.74),vec3(.95,.55,.36),warm);"+
          "vec3 mid=mix(vec3(.30,.46,.67),vec3(.52,.56,.66),warm*.6);vec3 zen=mix(vec3(.10,.22,.42),vec3(.15,.23,.38),dn);"+
          "vec3 c=mix(hor,low,smoothstep(0.,.09,ay));c=mix(c,mid,smoothstep(.05,.36,ay));c=mix(c,zen,smoothstep(.28,.95,ay));"+
          "float sp=max(sd0,0.);c+=vec3(.50,.22,.05)*pow(sp,4.)*(1.-smoothstep(0.,.5,ay));c+=vec3(1.,.78,.5)*(pow(sp,90.)*.9+pow(sp,900.)*3.);"+
          "vec2 uv=d.xz/(ay+.16);uv.y+=dn*11.;float t=uTime;"+
          "float f1=bnf(vec3(uv.x*.34+t*.004,uv.y*1.4,3.1+dn*2.));float f2=bnf(vec3(uv.x*.16-t*.003,uv.y*3.1+7.,1.7));"+
          "float haze=smoothstep(0.,.11,ay);float cov1=smoothstep(.44,.72,f1)*haze;float cov2=smoothstep(.5,.78,f2)*.5*haze;"+
          "vec3 lit=mix(vec3(.60,.64,.78),vec3(1.,.66,.42),clamp(warm*1.5,0.,1.));vec3 cc=mix(lit*1.06,lit*vec3(.58,.62,.78),smoothstep(.56,.9,f1));"+
          "c=mix(c,cc,cov1*.92);c=mix(c,lit*1.12,cov2);c+=(h(d*913.)-.5)/255.;return min(c,vec3(1.4));}"+
        "void main(){if(uSun>.5){gl_FragColor=vec4(bnSky(normalize(vD)),1.);return;}vec3 d=normalize(vD);float m=fbm(d*2.4+vec3(uTime*.006,0.,0.));float k=fbm(d*5.1-vec3(0.,uTime*.004,0.));"+
        // v1.37 SR-03: every dome colour is derived from uVoid (BN_VOID). The cloud only moves between .45 and 1.5 times the void, so the
        // dome is one dark void from every angle: Core, UNMADE and El Batron Talent share this one dome, there is no per-view sky.
        "vec3 navy=uVoid*.45,blue=uVoid*vec3(.9,1.1,1.5),teal=uVoid*vec3(.6,.9,.9);"+
        "vec3 c=navy;c=mix(c,blue,smoothstep(.35,.8,m)*.9);c=mix(c,teal,smoothstep(.5,.85,k)*.8);c*=mix(1.,.55,smoothstep(.15,-.45,d.y));"+
        "c=min(c,uVoid*1.5);c.r=min(c.r,c.b*.6);"+   // hard clamp: never brighter than 1.5 times the void, and red can never lead blue, so the dome cannot read warm
        "gl_FragColor=vec4(c,1.);}"}));
    scene.add(sky);
    // starfield
    var sg=new THREE.BufferGeometry(), sp=new Float32Array(2400*3);
    for(var i=0;i<2400;i++){var r=60+Math.random()*120,t=Math.random()*Math.PI*2,p=Math.acos(2*Math.random()-1);
      sp[i*3]=r*Math.sin(p)*Math.cos(t);sp[i*3+1]=r*Math.cos(p);sp[i*3+2]=r*Math.sin(p)*Math.sin(t);}
    sg.setAttribute("position",new THREE.BufferAttribute(sp,3));
    var bnStars=new THREE.Points(sg,new THREE.PointsMaterial({color:0x9fb6e0,size:0.22,transparent:true,opacity:.38,fog:false}));bnStars.visible=false;window.wsCinStars=bnStars;   // 25 Nov 2026 WS: replaced by the galaxy layers in 55-ws-galaxy.js   // v1.41: no stars in a sunset sky
    scene.add(bnStars);

    // the sphere: lat-long shell
    shell=new THREE.Group();
    var sm=new THREE.LineBasicMaterial({color:0x2c4a80,transparent:true,opacity:GLASS?0:.22,visible:!GLASS});
    if(GLASS){shell.add(new THREE.Mesh(new THREE.SphereGeometry(R*1.08,96,64),glassShellMaterial(true)));shell.add(new THREE.Mesh(new THREE.SphereGeometry(R*1.08,96,64),glassShellMaterial(false)));
      }
    if(!GLASS)for(var la=-60;la<=60;la+=30){var pts=[],rr=R*Math.cos(la*Math.PI/180),y=R*Math.sin(la*Math.PI/180);
      for(var a=0;a<=64;a++){var an=a/64*Math.PI*2;pts.push(new THREE.Vector3(rr*Math.cos(an),y,rr*Math.sin(an)));}
      shell.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),sm));}
    if(!GLASS)for(var lo=0;lo<180;lo+=30){var pts2=[];for(var b=0;b<=64;b++){var an2=b/64*Math.PI*2;
      pts2.push(new THREE.Vector3(R*Math.sin(an2)*Math.cos(lo*Math.PI/180),R*Math.cos(an2),R*Math.sin(an2)*Math.sin(lo*Math.PI/180)));}
      shell.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts2),sm));}
    scene.add(shell);

    orbit=new THREE.Group(); scene.add(orbit);
    // Karsa core
    coreGroup=new THREE.Group(); scene.add(coreGroup); coreGroup.userData={};
    gallery=new THREE.Group(); scene.add(gallery);
    // v1.21 core: one liquid-light orb inside one glass lens. The cage, the two rings and the second streak are gone.
    var coreMat=new THREE.ShaderMaterial({uniforms:{uTime:{value:0},uColor:{value:new THREE.Color(COL.core)},uHot:{value:0},
        uAtmosphereStrength:{value:ACTIVE_SPHERE_PRESET.atmosphereStrength},uSurfaceDriftSpeed:{value:ACTIVE_SPHERE_PRESET.surfaceDriftSpeed},
        uRingOpacity:{value:ACTIVE_SPHERE_PRESET.ringOpacity},uHaloScale:{value:ACTIVE_SPHERE_PRESET.haloScale}},
      vertexShader:"varying vec3 vN;varying vec3 vV;varying vec3 vP;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);vP=position;gl_Position=projectionMatrix*mv;}",
      fragmentShader:"uniform float uTime,uHot,uAtmosphereStrength,uSurfaceDriftSpeed,uRingOpacity,uHaloScale;uniform vec3 uColor;varying vec3 vN;varying vec3 vV;varying vec3 vP;"+
        "float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}"+
        "float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}"+
        "void main(){float nv=clamp(dot(vN,vV),0.,1.);float fr=pow(1.-nv,2.6/max(.1,uHaloScale));vec3 q=vP*1.7;"+
        "float w=n(q+vec3(0.,uTime*uSurfaceDriftSpeed,0.)+n(q*1.9-uTime*uSurfaceDriftSpeed*.67)*1.6);float caust=pow(smoothstep(.45,.95,w),2.);"+
        "vec3 deep=uColor*.18;vec3 lit=mix(uColor,vec3(1.,.82,.55),uHot);"+
        "vec3 c=deep+lit*(.25+caust*1.1)*(.55+nv*.6)+vec3(.85,.95,1.)*fr*uAtmosphereStrength*1.6+uColor*fr*uRingOpacity*.22;gl_FragColor=vec4(c,1.);}"});   /* 21 Nov 2026 BN: solid sphere shading restored */
    var core=new THREE.Mesh(new THREE.SphereGeometry(1.0,96,96),coreMat); coreGroup.add(core);
    var glass=new THREE.Mesh(new THREE.SphereGeometry(1.42,96,96),new THREE.MeshPhysicalMaterial({color:0xeaf4ff,metalness:0,roughness:.04,transmission:.96,thickness:.6,ior:1.35,transparent:true,opacity:.34,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:1.8,specularIntensity:1}));
    coreGroup.add(glass);
    if(GLASS)coreMat.uniforms.uColor.value.set(0x4c8dff);
    var cage=new THREE.Object3D();coreGroup.add(cage);   // kept as an empty handle: other sections scale it with Hamza's voice
    coreGroup.userData.core=core;coreGroup.userData.cage=cage;coreGroup.userData.mat=coreMat;coreGroup.userData.rings=[];coreGroup.userData.spherePreset=ACTIVE_SPHERE_PRESET.id;
    coreGroup.add(glowSprite(acol("KR"),5.2,.26));
    flare=glowSprite(0x6ca8ff,1,.001);flare.visible=false;   // streak removed: the core is the sphere only
  }
