  /* ================= 59-bn-onboarding.js (Banna, 27 Nov 2026) =================
     Cinematic onboarding pieces used by 31-journey.js. Prefix bno / BNO so nothing here clashes with the shared scope.
       1. Settings   vendor/env/onboarding.settings.json: every word, colour and number of the loader and the story (value, else default).
       2. Loader     "The Pause": its own small WebGL canvas, custom GLSL (haze, particles, the drawn mark, a progress line) rendered to a texture,
                     then one post pass (bloom + film grain + vignette). No flat fill at any frame. Falls back to CSS (no WebGL, reduced motion).
       3. Camera rig GSAP + CustomEase, one authored move per story beat. It writes the stage's own camera target (HZCAM), so the stage camera
                     springs after it, nothing is reset and every Hamza camera action (stage_show) keeps working.
       4. Beat cards the hierarchy and workflow beats draw small glass cards. The hierarchy card is labelled Proposed: Hamza above Karsa is not approved. */
  var BNO={on:false,vals:{},order:null,gl:null},BNOR={tw:null,eases:{}};
  function bnoS(id,fb){var v=BNO.vals[id];return v===undefined||v===null||v===""?fb:v;}
  function bnoLoadSettings(){
    return fetch("vendor/env/onboarding.settings.json",{cache:"no-store",credentials:"include"}).then(function(r){return r.ok?r.json():null;}).then(function(j){
      if(!j||!j.objects)return false;BNO.vals={};j.objects.forEach(function(o){BNO.vals[o.id]=o.value!==undefined?o.value:o.default;});BNO.order=j.order||null;BNO.on=true;return true;
    }).catch(function(){return false;});
  }
  // settings, fonts and the animation library, loaded while the loader runs; the loader's progress is how many of the three are ready
  function bnoPrepare(onFrac){
    var total=3,done=0,tick=function(){done++;try{onFrac(done/total);}catch(e){}};
    var a=bnoLoadSettings().then(function(ok){tick();return ok;});
    var b=(document.fonts&&document.fonts.load?Promise.all([document.fonts.load('500 40px "GE"'),document.fonts.load('600 16px "Vonca"')]).catch(function(){}):Promise.resolve()).then(tick);
    var c=envNeed(["gsap","CustomEase"]).then(function(){try{gsap.registerPlugin(CustomEase);}catch(e){}tick();},function(){tick();});
    return Promise.all([a,b,c]);
  }
  // rebuild the story from the settings file. Without the file the story that ships in 31-journey.js plays unchanged.
  function bnoApplyFilm(){
    if(!BNO.on||!BNO.order||typeof JY_FILM==="undefined")return;
    var film=[];BNO.order.forEach(function(id){
      var lines=[],i=0;while(BNO.vals["beat."+id+".l"+i]!==undefined){lines.push([+bnoS("beat."+id+".l"+i+".t",0),String(bnoS("beat."+id+".l"+i,""))]);i++;}
      if(!lines.length)return;
      film.push({id:id,name:String(bnoS("beat."+id+".name",id)),d:+bnoS("beat."+id+".d",12),lines:lines,
        cam:{target:"core",dist:+bnoS("beat."+id+".cam.dist",20),lift:+bnoS("beat."+id+".cam.lift",3),yaw:+bnoS("beat."+id+".cam.yaw",0),dur:+bnoS("beat."+id+".cam.dur",4),ease:String(bnoS("beat."+id+".cam.ease","soft"))}});});
    if(film.length){JY_FILM.length=0;film.forEach(function(c){JY_FILM.push(c);});}
  }
  /* ---------- the camera rig ---------- */
  function bnoEase(name){
    if(window.gsap&&window.CustomEase){var key="hz_"+name;try{if(!BNOR.eases[key]){CustomEase.create(key,String(bnoS("ease."+name,"0.45,0.05,0.15,1")));BNOR.eases[key]=1;}return key;}catch(e){}}
    return "power2.inOut";
  }
  function bnoRigStop(){if(BNOR.tw){try{BNOR.tw.kill();}catch(e){}BNOR.tw=null;}}
  function bnoRig(c){   // one move: an arc around the target (angle, distance and height each eased), the look point travelling with it
    if(!GL_OK||JY_RM||!c||!c.cam||!window.gsap)return false;
    try{
      var cam=c.cam;cancelCameraWarp("onboarding-rig");bnoRigStop();
      var P=cam.target&&cam.target!=="core"?worldOf(cam.target):new THREE.Vector3(0,0,0),
          dir=P.clone();if(dir.lengthSq()<.01)dir.set(0,.15,1);dir.normalize();dir.applyAxisAngle(new THREE.Vector3(0,1,0),(cam.yaw||0)*Math.PI/180);
      var endW=P.clone().addScaledVector(dir,cam.dist).add(new THREE.Vector3(0,cam.lift,0)),
          s=camPos.clone().sub(P),r0=Math.hypot(s.x,s.z),th0=Math.atan2(s.z,s.x),y0=s.y,
          e=endW.clone().sub(P),r1=Math.hypot(e.x,e.z),th1=Math.atan2(e.z,e.x),y1=e.y,
          dth=((th1-th0+Math.PI*3)%(Math.PI*2))-Math.PI,L0=camLook.clone();
      if(mode!=="free"){closeCard();mode="free";focusCode=null;}
      if(!HZCAM)HZCAM={want:camPos.clone(),look:camLook.clone()};
      var o={t:0};
      BNOR.tw=gsap.to(o,{t:1,duration:Math.max(.5,cam.dur||4),ease:bnoEase(cam.ease),onUpdate:function(){
        if(!HZCAM)return;var t=o.t,r=r0+(r1-r0)*t,th=th0+dth*t;
        HZCAM.want.set(P.x+r*Math.cos(th),P.y+y0+(y1-y0)*t,P.z+r*Math.sin(th));HZCAM.look.lerpVectors(L0,P,t);}});
      return true;
    }catch(err){return false;}
  }
  /* ---------- beat cards (hierarchy, workflow) ---------- */
  function bnoCardRows(c){
    if(c.id==="hierarchy")return {cls:"jyhier",rows:[["hier.you","You"],["hier.hamza","HAMZA"],["hier.karsa","Karsa"],["hier.grandy","Grandy"],["hier.team","The team"]],at:[3.5,4.6,5.7,6.8,7.6],proposed:"hier.hamza"};
    if(c.id==="workflow")return {cls:"jyflow",rows:[["flow.in","Inputs"],["flow.out","Outputs"],["flow.owner","Owner"],["flow.check","Check"]],at:[1.2,3,4.8,6.6]};
    return null;
  }
  function bnoChapterAux(c){var spec=bnoCardRows(c);if(!spec)return;var w=jyEl("div","jywho "+spec.cls);jyAux(w);JYF.el.who=w;}
  function bnoBeatCards(c){
    var spec=bnoCardRows(c);if(!spec)return;
    spec.rows.forEach(function(r,i){jyOnce(c.id+i,spec.at[i],function(){
      var d=jyEl("div","jywc"+(r[0]==="hier.you"?" you":""));d.append(jyEl("b",null,String(bnoS(r[0],r[1]))));
      if(spec.proposed===r[0])d.append(jyEl("small",null,"Proposed"));
      d.append(jyEl("span",null,String(bnoS(r[0]+".d",""))));JYF.el.who.append(d);jyTick(440+i*70,.04);});});
  }
  /* ---------- the loader: custom GLSL, one scene pass into a texture, one post pass ---------- */
  var BNO_VS="attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
  var BNO_HEAD="#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nfloat h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}"+
    "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}";
  var BNO_SCENE=BNO_HEAD+
    "uniform vec2 uRes;uniform float uT,uP,uPart;uniform vec3 uHaze,uLine;uniform sampler2D uGlyph;"+
    "float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}"+
    "void main(){"+
    " vec2 p=(gl_FragCoord.xy-.5*uRes)/min(uRes.x,uRes.y);float r=length(p);"+
    " float f=fbm(p*1.7+vec2(uT*.035,-uT*.022)+fbm(p*2.3-uT*.05)*.7);"+
    " float hz=smoothstep(.2,.9,f)*(.7-.45*smoothstep(.15,1.1,r))*(.45+.55*uP);"+
    " vec3 obs=vec3(.012,.02,.04);float baseA=.5+.32*smoothstep(.15,1.,r);"+
    " vec3 col=obs*baseA+uHaze*hz*.9;float a=baseA+hz*.45;"+
    // particles
    " float pt=0.;for(int i=0;i<28;i++){float fi=float(i);vec2 q=vec2(h(vec2(fi,1.))*2.-1.,fract(h(vec2(fi,2.))+uT*(.012+.03*h(vec2(fi,3.))))*2.-1.);q.x*=uRes.x/min(uRes.x,uRes.y)*.5;q.y*=uRes.y/min(uRes.x,uRes.y)*.5;"+
    "  q.x+=sin(uT*.4+fi)*.03;float d=length(p-q);pt+=(.0009/(d*d+.0009))*(.35+.65*h(vec2(fi,4.)));}"+
    " col+=uLine*pt*.08*uPart;a+=pt*.05*uPart;"+
    // the mark, drawn by the line
    " float S=.34;vec2 gp=(p-vec2(0.,.08))/S+.5;float inb=step(0.,gp.x)*step(gp.x,1.)*step(0.,gp.y)*step(gp.y,1.);"+
    " float m=texture2D(uGlyph,gp).a*inb;float ord=(1.-gp.y)*.72+n(gp*7.)*.28;float head=uP*1.3;"+
    " float vis=smoothstep(ord-.05,ord,head);float edge=exp(-abs(ord-head)*26.)*step(ord,head+.02);"+
    " col+=uLine*m*(vis*1.15+edge*1.4);a=max(a,m*(vis+edge));"+
    // the progress line under the mark: its length is the progress
    " float by=abs(p.y+.17);float bx=step(-.26,p.x)*step(p.x,-.26+.52*uP);float bl=exp(-by*by*90000.)*bx;col+=uLine*bl*1.6;a=max(a,bl);"+
    " float tip=exp(-(length(p-vec2(-.26+.52*uP,-.17)))*55.);col+=uLine*tip*uP;a=max(a,tip*uP);"+
    " gl_FragColor=vec4(col,clamp(a,0.,1.));}";
  var BNO_POST=BNO_HEAD+
    "uniform sampler2D uTex;uniform vec2 uRes,uSrc;uniform float uBloom,uGrain,uT;"+
    "vec4 s(vec2 uv){return texture2D(uTex,uv);}"+
    "void main(){vec2 uv=gl_FragCoord.xy/uRes;vec4 c=s(uv);vec4 b=vec4(0.);float tw=0.;"+
    " for(int i=-3;i<=3;i++)for(int j=-3;j<=3;j++){vec2 o=vec2(float(i),float(j))*2./uSrc;float w=exp(-float(i*i+j*j)/7.);vec4 t=s(uv+o);float l=max(max(t.r,t.g),t.b);t*=smoothstep(.5,.95,l);b+=t*w;tw+=w;}"+
    " b/=tw;c.rgb+=b.rgb*uBloom*2.4;c.a=max(c.a,min(1.,max(max(b.r,b.g),b.b)*uBloom*4.));"+
    " float g=(h(gl_FragCoord.xy+fract(uT)*173.)-.5)*uGrain;c.rgb+=g*(.4+c.a);"+
    " vec2 v=uv-.5;float vg=smoothstep(.95,.25,length(v*vec2(1.,uRes.y/uRes.x)));c.rgb*=mix(.7,1.,vg);c.a=max(c.a,.18*(1.-vg));"+
    " c.rgb=min(c.rgb,vec3(c.a));gl_FragColor=c;}";   // premultiplied: colour never above alpha
  function bnoHex(h){var v=parseInt(String(h).replace("#",""),16)||0;return [(v>>16&255)/255,(v>>8&255)/255,(v&255)/255];}
  function bnoLoaderStart(cv){
    if(!cv||JY_RM)return null;
    var gl=null;try{gl=cv.getContext("webgl",{alpha:true,premultipliedAlpha:true,antialias:false,powerPreference:"low-power"});}catch(e){}
    if(!gl)return null;
    function sh(t,src){var s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){var m=gl.getShaderInfoLog(s);gl.deleteShader(s);throw new Error("shader: "+m);}return s;}
    function prog(fs){var p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,BNO_VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.bindAttribLocation(p,0,"a");gl.linkProgram(p);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error("link: "+gl.getProgramInfoLog(p));return p;}
    var pS,pP,buf,glyph,fbo,tex,sw=0,sh2=0,raf=0,alive=true,P=0,t0=performance.now(),U={};
    try{pS=prog(BNO_SCENE);pP=prog(BNO_POST);}catch(e){try{console.warn("HAMZA loader shader failed, using the CSS loader:",e.message);}catch(_){}return null;}
    buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    function u(p,k){var key=(p===pS?"s":"p")+k;return U[key]||(U[key]=gl.getUniformLocation(p,k));}
    function glyphTex(){   // the mark is the real glyph of the locked Arabic font, drawn to a canvas once
      var c=document.createElement("canvas");c.width=c.height=512;var x=c.getContext("2d");x.fillStyle="#fff";x.textAlign="center";x.textBaseline="middle";
      x.font='500 360px "GE","Cairo",sans-serif';x.fillText(String(bnoS("loader.glyph","ء")),256,236);
      var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);return t;}
    glyph=glyphTex();
    function size(){
      var dpr=Math.min(window.devicePixelRatio||1,1.25),w=Math.max(2,Math.round(cv.clientWidth*dpr)),h=Math.max(2,Math.round(cv.clientHeight*dpr));
      if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
      var fw=w,fh=h;
      if(fw!==sw||fh!==sh2){sw=fw;sh2=fh;if(tex)gl.deleteTexture(tex);if(fbo)gl.deleteFramebuffer(fbo);
        tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,sw,sh2,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);}
    }
    var haze=bnoHex(bnoS("loader.haze","#2F7BFF")),line=bnoHex(bnoS("loader.line","#7FE9FF")),grain=+bnoS("loader.grain",.06),bloom=+bnoS("loader.bloom",.85),part=bnoS("loader.particles",true)===false?0:1;
    function frame(now){
      if(!alive)return;raf=requestAnimationFrame(frame);size();var T=(now-t0)/1000;
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,sw,sh2);gl.disable(gl.BLEND);gl.useProgram(pS);
      gl.uniform2f(u(pS,"uRes"),sw,sh2);gl.uniform1f(u(pS,"uT"),T);gl.uniform1f(u(pS,"uP"),P);gl.uniform1f(u(pS,"uPart"),part);gl.uniform3f(u(pS,"uHaze"),haze[0],haze[1],haze[2]);gl.uniform3f(u(pS,"uLine"),line[0],line[1],line[2]);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,glyph);gl.uniform1i(u(pS,"uGlyph"),0);gl.drawArrays(gl.TRIANGLES,0,3);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.useProgram(pP);
      gl.uniform2f(u(pP,"uRes"),cv.width,cv.height);gl.uniform2f(u(pP,"uSrc"),sw,sh2);gl.uniform1f(u(pP,"uBloom"),bloom);gl.uniform1f(u(pP,"uGrain"),grain);gl.uniform1f(u(pP,"uT"),T);
      gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(u(pP,"uTex"),0);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,3);
    }
    raf=requestAnimationFrame(frame);
    return {setP:function(v){P=Math.max(0,Math.min(1,v));},stop:function(){alive=false;cancelAnimationFrame(raf);try{var x=gl.getExtension("WEBGL_lose_context");if(x)x.loseContext();}catch(e){}}};
  }
  // read-only telemetry for tests and for Grandy's stage_state snapshot: where the camera is and whether the rig is moving
  try{window.__hamza=window.__hamza||{};window.__hamza.bnoPose=function(){return GL_OK&&camPos?{x:+camPos.x.toFixed(2),y:+camPos.y.toFixed(2),z:+camPos.z.toFixed(2),rig:!!BNOR.tw&&BNOR.tw.isActive&&BNOR.tw.isActive(),settings:BNO.on,beats:typeof JY_FILM!=="undefined"?JY_FILM.map(function(c){return c.id;}):[]}:null;};}catch(e){}
