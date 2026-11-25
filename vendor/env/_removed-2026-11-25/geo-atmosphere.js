/* Geospatial Globe (BN, 25 Nov 2026). Own idea after the r/threejs post "3D geospatial tiles rendering with atmosphere (Vanilla JS)":
   a planet streamed as a quadtree of terrain tiles (six cube faces, split by distance to the camera and to a scan lens, skirts hide cracks),
   wrapped in a Rayleigh + Mie atmosphere (ray-marched in GLSL) and a cloud shell. The terrain is procedural simplex noise computed in the
   shaders, so no tile service, API key or network is used. Palette: obsidian, cobalt and ice-cyan. Settings: geo-atmosphere.settings.json. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(), kill = [], gone = false;
  var R = 2.3, AMP = 0.075, RA = 2.62, RC = 2.36, GRID = 16, MAXL = 7, BASEL = 2, CAP = 380;
  var COBALT = 0x2f7bff, ICE = 0x7fe9ff;
  ctx.group.add(root);
  function own(x) { kill.push(x); return x; }
  var low = (typeof innerWidth !== "undefined" && innerWidth < 700);
  var cfg = { atmosphereOn: true, atmosphereDensity: 1, cloudsOn: true, cloudCover: 0.5, tilesOverlay: true, probeOn: true, tileDetail: 0.55, sunSpeed: 0.08, seaLevel: 0, relief: 1, lensColour: "#7fe9ff", title: "Geospatial telemetry" };

  // ---- shared GLSL: Ashima 3D simplex noise and the terrain function (same code in vertex and fragment, so tiles agree) ----
  var NOISE = [
    "vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}",
    "vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}vec4 tis(vec4 r){return 1.79284291400159-.85373472095314*r;}",
    "float snoise(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);",
    "vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);",
    "vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=mod289(i);",
    "vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));",
    "float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);",
    "vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);",
    "vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;",
    "vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);",
    "vec4 nr=tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=nr.x;p1*=nr.y;p2*=nr.z;p3*=nr.w;",
    "vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}"
  ].join("\n");
  var TERR = [
    "uniform float uSea;uniform float uOct;",
    "float terr(vec3 d){float c=snoise(d*1.25+vec3(3.1))*.62+snoise(d*2.7+vec3(7.7))*.3;",
    "float land=smoothstep(uSea-.02,uSea+.14,c);float h=0.,a=.5,f=3.;",
    "for(int i=0;i<7;i++){if(float(i)>=uOct)break;float n=1.-abs(snoise(d*f));h+=a*n*n;f*=2.03;a*=.5;}",
    "return land*(.1+h*.7);}"
  ].join("\n");
  var U = { // shared uniforms (one object, every material reads it)
    uSea: { value: 0 }, uOct: { value: low ? 4 : 6 }, uSun: { value: new T.Vector3(1, .3, 0) }, uCam: { value: new T.Vector3(0, 0, 9) },
    uTiles: { value: 1 }, uT: { value: 0 }, uR: { value: R }, uAmp: { value: AMP }
  };

  // ---- tile material ----
  var tileMat = own(new T.ShaderMaterial({
    side: T.DoubleSide, extensions: { derivatives: true }, uniforms: U,
    vertexShader: [NOISE, TERR, "uniform float uR;uniform float uAmp;attribute float skirt;attribute float lvl;",
      "varying vec3 vD;varying float vH;varying vec2 vUv;varying float vLv;varying vec3 vP;",
      "void main(){vec3 d=normalize(position);float v=terr(d);float r=uR+uAmp*v-skirt;vec3 p=d*r;vD=d;vH=v;vUv=uv;vLv=lvl;vP=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}"].join("\n"),
    fragmentShader: [NOISE, TERR, "uniform vec3 uSun;uniform vec3 uCam;uniform float uTiles;uniform float uR;uniform float uAmp;",
      "varying vec3 vD;varying float vH;varying vec2 vUv;varying float vLv;varying vec3 vP;",
      "void main(){vec3 d=normalize(vD);float v=vH;vec3 V=normalize(uCam-vP);",
      "vec3 t1=normalize(cross(d,vec3(0.,1.,.001)));vec3 t2=cross(d,t1);float e=.004;",
      "float p1=terr(normalize(d+t1*e));float p2=terr(normalize(d+t2*e));",
      "vec3 N=normalize(d-(uAmp/uR)*(((p1-v)/e)*t1+((p2-v)/e)*t2)*1.6);",
      "float dd=dot(d,uSun);float day=smoothstep(-.12,.25,dd);float diff=max(dot(N,uSun),0.);",
      "vec3 sunC=vec3(.9,.97,1.);vec3 col;",
      "if(v<.012){vec3 deep=vec3(.015,.05,.14);vec3 shallow=vec3(.05,.2,.45);col=mix(deep,shallow,smoothstep(.0,.012,v)+pow(1.-max(dot(d,V),0.),3.)*.5);",
      " float sp=pow(max(dot(reflect(-uSun,d),V),0.),70.);col=col*(.1+max(dd,0.)*.8)*sunC+sunC*sp*.5*day;}",
      "else{vec3 lo=vec3(.09,.2,.38);vec3 mi=vec3(.28,.5,.78);vec3 hi=vec3(.86,.95,1.);",
      " vec3 base=mix(lo,mi,smoothstep(.05,.45,v));base=mix(base,hi,smoothstep(.5,1.05,v));",
      " col=base*(.07+diff*.78)*sunC;}",
      // coastline, graticule (strong on the night side), rim light
      "float coast=smoothstep(.008,.014,v)*(1.-smoothstep(.014,.07,v));",
      "float la=asin(clamp(d.y,-1.,1.));float lo2=atan(d.z,d.x);vec2 g=vec2(la,lo2)*(12./3.14159265);vec2 gf=abs(fract(g-.5)-.5)/max(fwidth(g),vec2(1e-4));",
      "float grid=1.-smoothstep(0.,.9,min(gf.x,gf.y));",
      "float night=1.-day;vec3 cob=vec3(.18,.48,1.);vec3 ice=vec3(.5,.91,1.);",
      "col+=cob*grid*(.04+night*.38)+ice*coast*(.15+night*.55);",
      "float fres=pow(1.-max(dot(d,V),0.),3.);col+=vec3(.1,.3,.8)*fres*(.1+day*.3);",
      // tile borders, tinted by level
      "float w=max(fwidth(vUv.x),fwidth(vUv.y))*1.4;float ed=min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y));float ln=(1.-smoothstep(0.,w,ed))*uTiles;",
      "col=mix(col,mix(cob,ice,clamp(vLv/7.,0.,1.))*1.15,ln*.55);",
      "gl_FragColor=vec4(col,1.);}"].join("\n")
  }));

  // ---- tile geometry: (GRID+1)^2 grid on a cube face, normalised to the sphere on the CPU, plus a skirt ring ----
  var FACES = [
    { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] }, { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
    { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] }, { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
    { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] }, { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] }
  ];
  function cube2sph(x, y, z, o) { // equal-area-ish cube to sphere
    var x2 = x * x, y2 = y * y, z2 = z * z;
    o[0] = x * Math.sqrt(1 - y2 / 2 - z2 / 2 + y2 * z2 / 3); o[1] = y * Math.sqrt(1 - z2 / 2 - x2 / 2 + z2 * x2 / 3); o[2] = z * Math.sqrt(1 - x2 / 2 - y2 / 2 + x2 * y2 / 3);
  }
  function facePoint(f, a, b, o) { var F = FACES[f]; cube2sph(F.n[0] + F.u[0] * a + F.v[0] * b, F.n[1] + F.u[1] * a + F.v[1] * b, F.n[2] + F.u[2] * a + F.v[2] * b, o); }
  var tmp3 = [0, 0, 0];
  function makeTile(f, l, x, y) {
    var s = 2 / Math.pow(2, l), a0 = -1 + x * s, b0 = -1 + y * s, N = GRID, nv = (N + 1) * (N + 1);
    var pos = [], uv = [], sk = [], lv = [], idx = [], i, j;
    var edge = s * R * 1.2, drop = edge * 0.14;
    for (j = 0; j <= N; j++) for (i = 0; i <= N; i++) {
      facePoint(f, a0 + s * i / N, b0 + s * j / N, tmp3); pos.push(tmp3[0] * R, tmp3[1] * R, tmp3[2] * R); uv.push(i / N, j / N); sk.push(0); lv.push(l);
    }
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) { var k = j * (N + 1) + i; idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); }
    var ring = [], q;
    for (i = 0; i <= N; i++) ring.push(i);                       // bottom edge, left to right
    for (j = 1; j <= N; j++) ring.push(j * (N + 1) + N);         // right edge up
    for (i = N - 1; i >= 0; i--) ring.push(N * (N + 1) + i);     // top edge right to left
    for (j = N - 1; j >= 1; j--) ring.push(j * (N + 1));         // left edge down
    var base = nv;
    ring.forEach(function (vi) { pos.push(pos[vi * 3], pos[vi * 3 + 1], pos[vi * 3 + 2]); uv.push(uv[vi * 2], uv[vi * 2 + 1]); sk.push(drop); lv.push(l); });
    for (q = 0; q < ring.length; q++) { var n2 = (q + 1) % ring.length; idx.push(ring[q], ring[n2], base + q, ring[n2], base + n2, base + q); }
    var g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("skirt", new T.Float32BufferAttribute(sk, 1)); g.setAttribute("lvl", new T.Float32BufferAttribute(lv, 1)); g.setIndex(idx);
    g.computeBoundingSphere(); g.boundingSphere.radius += AMP + 0.1;
    var m = new T.Mesh(g, tileMat); m.userData.noPick = true; return m;
  }

  // ---- quadtree: refine by distance to the camera and to the scan lens ----
  var tiles = {}, tileCount = 0, frame = 0, leaves = [], maxLevelNow = 0, lensP = new T.Vector3(), camL = new T.Vector3(), lensOn = true;
  function key(f, l, x, y) { return f + "/" + l + "/" + x + "/" + y; }
  function visit(f, l, x, y) {
    var s = 2 / Math.pow(2, l), a = -1 + (x + .5) * s, b = -1 + (y + .5) * s, c = [0, 0, 0];
    facePoint(f, a, b, c);
    var cx = c[0] * R, cy = c[1] * R, cz = c[2] * R, edge = s * R * 1.2, split = false;
    if (l < MAXL) {
      if (l < BASEL) split = true;
      else {
        var dc = Math.sqrt((cx - camL.x) * (cx - camL.x) + (cy - camL.y) * (cy - camL.y) + (cz - camL.z) * (cz - camL.z)), eff = dc;
        // horizon test for the camera: tiles on the far side are not refined by the camera
        var camLen = camL.length(), facing = (c[0] * camL.x + c[1] * camL.y + c[2] * camL.z) / camLen;
        if (facing < R / camLen - 0.25) eff = 1e9;
        if (lensOn) { var dl = Math.sqrt((cx - lensP.x) * (cx - lensP.x) + (cy - lensP.y) * (cy - lensP.y) + (cz - lensP.z) * (cz - lensP.z)); dl = Math.max(dl - edge * .5, .1); if (dl < eff) eff = dl; }
        else eff = Math.max(eff - edge * .5, .1);
        split = edge / eff > cfg.tileDetail;
      }
    }
    if (split) { var h = x * 2, k = y * 2, L = l + 1; visit(f, L, h, k); visit(f, L, h + 1, k); visit(f, L, h, k + 1); visit(f, L, h + 1, k + 1); }
    else leaves.push([f, l, x, y]);
  }
  function lodUpdate() {
    leaves.length = 0; maxLevelNow = 0;
    for (var f = 0; f < 6; f++) { var n = Math.pow(2, 0); visit(f, 0, 0, 0); }
    var want = {};
    leaves.forEach(function (q) {
      var kk = key(q[0], q[1], q[2], q[3]); want[kk] = 1; if (q[1] > maxLevelNow) maxLevelNow = q[1];
      var m = tiles[kk]; if (!m) { m = makeTile(q[0], q[1], q[2], q[3]); tiles[kk] = m; tileCount++; root.add(m); }
      m.visible = true; m.userData.seen = frame;
    });
    var hidden = [];
    for (var k in tiles) if (!want[k]) { tiles[k].visible = false; hidden.push(k); }
    if (tileCount > CAP) { // evict the oldest hidden tiles
      hidden.sort(function (a, b) { return tiles[a].userData.seen - tiles[b].userData.seen; });
      for (var i = 0; i < hidden.length && tileCount > CAP * .75; i++) { var tm = tiles[hidden[i]]; root.remove(tm); tm.geometry.dispose(); delete tiles[hidden[i]]; tileCount--; }
    }
  }

  // ---- atmosphere: ray-marched Rayleigh + Mie on a back-faced shell, additive, drawn over the planet disc ----
  var AU = { uCam: U.uCam, uSun: U.uSun, uR: { value: R }, uRa: { value: RA }, uDens: { value: 1 }, uExp: { value: 1.1 } };
  var atmo = new T.Mesh(own(new T.SphereGeometry(RA, 64, 48)), own(new T.ShaderMaterial({
    side: T.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: AU,
    vertexShader: "varying vec3 vPos;void main(){vPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: [
      "uniform vec3 uCam;uniform vec3 uSun;uniform float uR;uniform float uRa;uniform float uDens;uniform float uExp;varying vec3 vPos;",
      "vec2 rs(vec3 ro,vec3 rd,float r){float b=dot(ro,rd);float c=dot(ro,ro)-r*r;float h=b*b-c;if(h<0.)return vec2(-1.);h=sqrt(h);return vec2(-b-h,-b+h);}",
      "void main(){vec3 ro=uCam;vec3 rd=normalize(vPos-uCam);vec2 a=rs(ro,rd,uRa);if(a.y<0.)discard;",
      "float t0=max(a.x,0.);float t1=a.y;vec2 p=rs(ro,rd,uR);if(p.x>0.)t1=min(t1,p.x);if(t1<=t0)discard;",
      "float thick=uRa-uR;float dt=(t1-t0)/14.;vec3 bR=vec3(.9,2.2,5.4);vec3 bM=vec3(.45);",
      "float odR=0.,odM=0.;vec3 sR=vec3(0.),sM=vec3(0.);",
      "for(int i=0;i<14;i++){vec3 pos=ro+rd*(t0+dt*(float(i)+.5));float h=max((length(pos)-uR)/thick,0.);",
      " float dR=exp(-h/.22)*dt/thick;float dM=exp(-h/.07)*dt/thick;odR+=dR;odM+=dM;",
      " vec2 pl=rs(pos,uSun,uR);if(pl.x>0.)continue;",
      " vec2 l=rs(pos,uSun,uRa);float ls=l.y/5.;float lR=0.,lM=0.;",
      " for(int j=0;j<5;j++){vec3 lp=pos+uSun*(ls*(float(j)+.5));float lh=max((length(lp)-uR)/thick,0.);lR+=exp(-lh/.22)*ls/thick;lM+=exp(-lh/.07)*ls/thick;}",
      " vec3 att=exp(-(bR*(odR+lR)+bM*1.1*(odM+lM))*uDens);sR+=att*dR;sM+=att*dM;}",
      "float mu=dot(rd,uSun);float phR=.75*(1.+mu*mu);float g=.76;float phM=1.5*(1.-g*g)/(2.+g*g)*(1.+mu*mu)/pow(1.+g*g-2.*g*mu,1.5);",
      "vec3 col=(sR*bR*phR+sM*bM*phM)*.85*uDens;",
      // keep the hue cool: never let red or green climb above blue, so the terminator stays cobalt and ice
      "col.g=min(col.g,col.b*.78);col.r=min(col.r,col.g*.55);",
      "col=1.-exp(-col*uExp);gl_FragColor=vec4(col,1.);}"].join("\n")
  })));
  atmo.renderOrder = 3; atmo.userData.noPick = true; root.add(atmo);

  // ---- cloud shell ----
  var CU = { uSun: U.uSun, uT: U.uT, uCover: { value: .5 } };
  var clouds = new T.Mesh(own(new T.SphereGeometry(RC, 96, 64)), own(new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: CU,
    vertexShader: "varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: [NOISE, "uniform vec3 uSun;uniform float uT;uniform float uCover;varying vec3 vD;",
      "void main(){vec3 d=vD;float c=0.,a=.5,f=2.6;vec3 q=d+vec3(uT*.012,0.,uT*.008);",
      "for(int i=0;i<5;i++){c+=a*snoise(q*f);f*=2.1;a*=.5;}",
      "float cov=smoothstep(.46-uCover*.5,.82-uCover*.5,c*.5+.5);float diff=clamp(dot(d,uSun)*.9+.18,0.,1.);",
      "vec3 col=mix(vec3(.12,.2,.38),vec3(.9,.97,1.),diff);gl_FragColor=vec4(col,cov*.4*(.15+diff*.6));}"].join("\n")
  })));
  clouds.renderOrder = 1; clouds.userData.noPick = true; root.add(clouds);

  // ---- scan lens: a ring and a plumb line over the surface point that drives the finest tiles ----
  var lensMat = own(new T.MeshBasicMaterial({ color: ICE, transparent: true, opacity: .9, depthTest: false }));
  var lens = new T.Mesh(own(new T.TorusGeometry(.2, .008, 8, 64)), lensMat); lens.renderOrder = 4; lens.userData.noPick = true; root.add(lens);
  var lens2 = new T.Mesh(own(new T.TorusGeometry(.12, .005, 8, 48)), own(new T.MeshBasicMaterial({ color: COBALT, transparent: true, opacity: .8, depthTest: false }))); lens2.renderOrder = 4; lens2.userData.noPick = true; lens.add(lens2);
  var plumbG = own(new T.BufferGeometry()); plumbG.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0, 0, 0, -.35], 3));
  var plumb = new T.Line(plumbG, own(new T.LineBasicMaterial({ color: ICE, transparent: true, opacity: .7 }))); plumb.userData.noPick = true; lens.add(plumb);

  // ---- workflow cards on a ring below the planet, and a telemetry card ----
  var COL = { done: "#7fe9ff", working: "#7fe9ff", asking: "#ffb454", stopped: "#ff7d86", next: "#b4ddff" };
  var WORD = { done: "DONE", working: "WORKING", asking: "NEEDS TAREK", stopped: "STOPPED", next: "NEXT" };
  var steps = ctx.env.workflow || []; if (!steps.length) steps = [{ title: ctx.env.name, detail: ctx.env.purpose || "" }];
  var ring = new T.Group(); root.add(ring); var st = [];
  steps.forEach(function (s, i) {
    var n = i + 1, a = (i / steps.length) * Math.PI * 2, state = ctx.stepState(n);
    var card = ctx.card(s.title || ("Step " + n), s.detail || "", { kicker: n + "  " + WORD[state], kickColor: COL[state], w: 1.15, h: 1.35 });
    card.position.set(Math.cos(a) * 3.65, -2.05, Math.sin(a) * 3.65); card.renderOrder = 6; ring.add(card); st.push({ card: card, s: s, n: n, state: state });
  });
  function telemetryText() { return "tiles " + tileCount + " cached · " + leaves.length + " drawn · level " + maxLevelNow + " of " + MAXL; }
  var tel = ctx.card(cfg.title, telemetryText(), { kicker: "LIVE", kickColor: "#7fe9ff", w: 1.5, h: .9 });
  tel.position.set(-3.1, 1.9, .6); tel.renderOrder = 6; root.add(tel);
  var telTxt = "", poll = 0, lodT = 0, sunA = 1.2, lensT = 0, tmpV = new T.Vector3(), up = new T.Vector3(0, 0, 1), nrm = new T.Vector3();

  function apply() {
    U.uSea.value = +cfg.seaLevel || 0; U.uTiles.value = cfg.tilesOverlay ? 1 : 0; U.uAmp.value = AMP * (cfg.relief === undefined ? 1 : +cfg.relief);
    AU.uDens.value = +cfg.atmosphereDensity || 0; atmo.visible = !!cfg.atmosphereOn; clouds.visible = !!cfg.cloudsOn; CU.uCover.value = +cfg.cloudCover;
    lensOn = !!cfg.probeOn; lens.visible = lensOn; try { lensMat.color.set(cfg.lensColour); } catch (e) {}
  }
  apply();
  try { if (ctx.settings) ctx.settings().then(function (c) { if (gone) return; for (var k in cfg) if (c[k] !== undefined) cfg[k] = c[k]; apply(); lodT = 9; telTxt = ""; }); } catch (e) {}

  return {
    update: function (dt, t) {
      if (gone) return; frame++; poll += dt; lodT += dt; lensT += dt; U.uT.value = t;
      sunA += dt * (+cfg.sunSpeed || 0); U.uSun.value.set(Math.cos(sunA) * .92, .34, Math.sin(sunA) * .92).normalize();
      root.updateMatrixWorld(true); camL.copy(ctx.camera.position); root.worldToLocal(camL); U.uCam.value.copy(camL);
      // lens path: a slow lissajous over the sphere
      var lat = Math.sin(lensT * .21) * 1.0, lon = lensT * .17;
      nrm.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
      lensP.copy(nrm).multiplyScalar(R + AMP * .3);
      lens.position.copy(nrm).multiplyScalar(R + AMP + .06); lens.quaternion.setFromUnitVectors(up, nrm);
      lens.scale.setScalar(1 + Math.sin(t * 3) * .05); lens2.rotation.z = t * .8;
      if (lodT > .12) { lodT = 0; lodUpdate(); }
      ring.rotation.y = t * .05;
      st.forEach(function (x) { x.card.lookAt(ctx.camera.position); });
      tel.lookAt(ctx.camera.position);
      if (poll > .6) {
        poll = 0; var tx = telemetryText() + " · cam " + camL.length().toFixed(1);
        if (tx !== telTxt) { telTxt = tx; try { tel.userData.repaint(cfg.title, tx, { kicker: "LIVE", kickColor: "#7fe9ff", w: 1.5, h: .9 }); } catch (e) {} }
        st.forEach(function (x) { var ns = ctx.stepState(x.n); if (ns !== x.state) { x.state = ns; x.card.userData.repaint(x.s.title || ("Step " + x.n), x.s.detail || "", { kicker: x.n + "  " + WORD[ns], kickColor: COL[ns], w: 1.15, h: 1.35 }); } });
      }
    },
    dispose: function () {
      gone = true; ctx.group.remove(root);
      for (var k in tiles) { try { tiles[k].geometry.dispose(); } catch (e) {} }
      st.concat([{ card: tel }]).forEach(function (x) { try { x.card.geometry.dispose(); x.card.material.map.dispose(); x.card.material.dispose(); } catch (e) {} });
      kill.forEach(function (k) { try { k.dispose(); } catch (_) {} });
    }
  };
});
