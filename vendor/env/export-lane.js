/* EXPORT LANE (BN, 25 Nov 2026). A market-to-shipment readiness corridor: six container-profile gates on a curved lane, a container waiting at the end.
   Sources: Bilal dossier BL-1795573240098 (HAMZA_20_Project_Models_QA_v0.1.txt sheet 09 Export: proposed hypotheses, not validated demand), Fakir direction note FK-1795573300975,
   Rasma control map RS_export_controls.json. All gate content is SIMULATED: no real exporter, product pair, logo or Egyptian broker checklist has been supplied (open items).
   Custom GLSL: corrugated painted-steel gates with per-state rim, lane ribbon whose flow runs only up to the last completed gate, obsidian ground, floor streaks, container doors, dock haze.
   Calibrated PBR (MeshStandardMaterial): bone-paper gate plates and lane rails, lit by a hemisphere light + key spot + vermilion point at the container.
   Authored camera film (dolly along the lane, 50 deg overview, 38 deg lane lens, slow push-in at gate 6, eased, no shake). The stage owns bloom (grade.bloom .26), grain and vignette; no depth of field.
   Gate state is live from the agents' checkpoints (ctx.stepState). Only 39 opens gate 6: the container opens only when step 6 reads done. Overrides: vendor/env/export-lane.settings.json. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(), kill = [], gone = false;
  ctx.group.add(root);
  function own(x) { kill.push(x); return x; }
  var COL = { done: "#b4ddff", working: "#5ee1ff", asking: "#ffb454", stopped: "#ff7d86", next: "#9fb3c2" };
  var WORD = { done: "DONE", working: "WORKING", asking: "NEEDS 39", stopped: "STOPPED", next: "NEXT" };
  var SNUM = { next: 0, done: 1, working: 2, asking: 3, stopped: 4 };
  var cfg = { exporterName: "EXPORTER (SIMULATED)", pairLabel: "Product and country pair: pending", containerLabel: "SYNTHETIC SHIPMENT",
    accentColour: "#89cff0", boneColour: "#E6F6FF", gateScale: 1, laneFlow: 1, grain: .5, haze: 1, keyIntensity: 1.5, camRig: true };
  var uT = { value: 0 }, uA = { value: new T.Color(cfg.accentColour) }, uB = { value: new T.Color(cfg.boneColour) };
  var uG = { value: cfg.grain }, uH = { value: cfg.haze }, uF = { value: cfg.laneFlow }, uProg = { value: .02 };
  var VS = "varying vec2 vUv;varying vec3 vN;varying vec3 vV;varying vec3 vP;void main(){vUv=uv;vP=position;vN=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}";
  var RIM = [new T.Color("#9fb3c2"), new T.Color("#b4ddff"), new T.Color("#5ee1ff"), new T.Color("#ffb454"), new T.Color("#ff7d86")];

  // lights: cold dock fill, one key over the lane, a vermilion point at the container
  root.add(new T.HemisphereLight(0xb4ddff, 0x05080c, .55));
  var key = new T.SpotLight(0xeef4f7, cfg.keyIntensity, 14, .8, .6, 1); key.position.set(-.6, 5, 1.6); key.target.position.set(.2, 0, -.4); root.add(key); root.add(key.target);
  var lamp = new T.PointLight(0x5ee1ff, 1.0, 5, 2); lamp.position.set(2.2, .9, -2.2); root.add(lamp);

  // lane curve (local xz, y = 0): front-left to back-right, inside radius ~4.4
  var lane = new T.CatmullRomCurve3([new T.Vector3(-3.0, 0, 2.6), new T.Vector3(-1.3, 0, 1.0), new T.Vector3(.5, 0, -.5), new T.Vector3(1.7, 0, -1.7), new T.Vector3(2.2, 0, -2.2)]);
  var N = 6, GU = [.08, .24, .40, .56, .72, .88], tmpV = new T.Vector3();

  // obsidian ground: grain, a faint vermilion polar ring set, soft vignette to the edge
  var ground = new T.Mesh(own(new T.CircleGeometry(4.4, 64)), own(new T.ShaderMaterial({ transparent: true, uniforms: { uT: uT, uA: uA, uG: uG },
    vertexShader: "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "uniform float uT,uG;uniform vec3 uA;varying vec3 p;float h(vec2 s){return fract(sin(dot(s,vec2(12.9898,78.233)))*43758.5453);}" +
      "void main(){float r=length(p.xy)/4.4;vec3 c=vec3(.016,.02,.026)+h(floor(p.xy*150.))*.02*uG;" +
      "float ring=smoothstep(.01,0.,abs(fract(r*5.)-.5)-.488)*smoothstep(1.,.3,r);c+=uA*ring*.07;" +
      "gl_FragColor=vec4(c,smoothstep(1.,.8,r));}" })));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.02; ground.userData.noPick = true; root.add(ground);

  // lane ribbon: flow dashes run only up to uProg (last completed gate); beyond it the lane is a dim ghost
  var LS = 90, lp = [], li = [], luv = [];
  for (var s = 0; s <= LS; s++) { var u = s / LS, P = lane.getPoint(u), tg = lane.getTangent(u), nx = -tg.z, nz = tg.x, hw = .62 * (1 - .32 * u);
    lp.push(P.x + nx * hw, .005, P.z + nz * hw, P.x - nx * hw, .005, P.z - nz * hw); luv.push(0, u, 1, u);
    if (s < LS) { var a = s * 2; li.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  var lGeo = own(new T.BufferGeometry()); lGeo.setAttribute("position", new T.Float32BufferAttribute(lp, 3)); lGeo.setAttribute("uv", new T.Float32BufferAttribute(luv, 2)); lGeo.setIndex(li);
  var laneMesh = new T.Mesh(lGeo, own(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uT: uT, uA: uA, uB: uB, uF: uF, uProg: uProg, uG: uG },
    vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "uniform float uT,uF,uProg,uG;uniform vec3 uA,uB;varying vec2 vUv;float h(vec2 s){return fract(sin(dot(s,vec2(12.9898,78.233)))*43758.5453);}" +
      "void main(){float ex=abs(vUv.x-.5)*2.;vec3 c=vec3(.03,.034,.04)+h(floor(vUv*vec2(60.,600.)))*.025*uG;" +
      "float edge=smoothstep(.86,.95,ex)*(1.-smoothstep(.95,1.,ex));" +
      "float lit=1.-smoothstep(uProg-.03,uProg+.01,vUv.y);" +
      "float dash=smoothstep(.35,.5,fract(vUv.y*34.-uT*uF*.55))*(1.-smoothstep(.5,.65,fract(vUv.y*34.-uT*uF*.55)));" +
      "float mid=1.-smoothstep(0.,.5,ex);" +
      "c+=uA*edge*(.18+.5*lit);c+=uA*dash*mid*lit*.55;c+=uB*dash*mid*lit*.08;c+=uA*edge*.03;" +
      "float fade=smoothstep(0.,.04,vUv.y)*smoothstep(1.,.96,vUv.y);gl_FragColor=vec4(c,fade*.96);}" })));
  laneMesh.userData.noPick = true; root.add(laneMesh);
  laneMesh.userData.hzEdit = { env: "export-lane", ids: ["laneFlow", "accentColour"] };

  // painted steel: corrugated ribs, key-light diffuse, state-coloured fresnel rim; used by gates and the container
  function steel(rimIdx) {
    return own(new T.ShaderMaterial({ uniforms: { uA: uA, uT: uT, uG: uG, uS: { value: rimIdx }, uRim: { value: RIM[rimIdx].clone() }, uLit: { value: 0 }, uPaint: { value: 1 } }, vertexShader: VS,
      fragmentShader: "uniform vec3 uA,uRim;uniform float uT,uG,uS,uLit,uPaint;varying vec3 vN;varying vec3 vV;varying vec3 vP;varying vec2 vUv;float h(vec2 s){return fract(sin(dot(s,vec2(12.9898,78.233)))*43758.5453);}" +
        "void main(){float rib=.5+.5*sin((vP.x+vP.z*.7)*95.);vec3 n=normalize(vN+vec3(cos((vP.x+vP.z*.7)*95.)*.22,0.,0.));" +
        "float d=.28+.72*max(dot(n,normalize(vec3(.35,.8,.5))),0.);float f=pow(1.-abs(dot(vN,vV)),2.6);" +
        "vec3 dark=vec3(.05,.052,.058);vec3 paint=uA*(.22+.34*rib)*d;vec3 base=mix(dark*d+uA*.03,paint,uLit*uPaint);" +
        "base+=(h(floor(vP.xy*260.+vP.zz*90.))-.5)*.05*uG;" +
        "float pulse=uS>1.5&&uS<2.5?.55+.45*sin(uT*3.):1.;" +
        "base+=uRim*f*(.28+.9*uLit)*pulse;gl_FragColor=vec4(base,1.);}" }));
  }
  /* WS 25 Nov 2026 realism pass: real CC0 Poly Haven concrete (vendor/env/tex/concrete.jpg) drives bump and roughness on the PBR plates and rails. */
  var wsTex = null, wsList = [];
  function wsApply(e) { /* BN 25 Nov 2026 (39: no grey textured geometry): the concrete bump and roughness maps are removed; materials keep their own calibrated roughness */ }
  function wsReal(m, b) { var e = [m, b]; wsList.push(e); if (wsTex) wsApply(e); return m; }
  try { var wsLd = false && new T.TextureLoader().load('vendor/env/tex/concrete.jpg', function (tx) { tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(2, 2); wsTex = tx; kill.push(tx); wsList.forEach(wsApply); }, undefined, function () {}); } catch (wse) {}
  var boneMat = own(wsReal(new T.MeshStandardMaterial({ color: new T.Color(cfg.boneColour), roughness: .95, metalness: .02 }), 1.2));
  var railMat = own(wsReal(new T.MeshStandardMaterial({ color: new T.Color("#142632"), roughness: .6, metalness: .9 }), 0.6));
  var streakGeo = own(new T.PlaneGeometry(1, 1));
  var gates = [], steps = ctx.env.workflow || [];
  if (!steps.length) steps = [{ title: ctx.env.name, detail: ctx.env.purpose || "" }];
  var boxGeo = own(new T.BoxGeometry(1, 1, 1)), plateGeo = own(new T.BoxGeometry(1, 1, .02));
  for (var gi = 0; gi < N; gi++) {
    (function (i) {
      var sc = Math.pow(.92, i), u = GU[i], P = lane.getPoint(u), tg = lane.getTangent(u), n = i + 1, state = ctx.stepState(n), sx = steps[i] || { title: "Step " + n, detail: "" };
      var g = new T.Group(); g.position.copy(P); g.rotation.y = Math.atan2(tg.x, tg.z); root.add(g);
      var mat = steel(SNUM[state] || 0), W = 1.5, Hh = 1.55, th = .13, dp = .3;
      var pL = new T.Mesh(boxGeo, mat), pR = new T.Mesh(boxGeo, mat), lin = new T.Mesh(boxGeo, mat);
      pL.scale.set(th, Hh, dp); pL.position.set(-(W / 2 + th / 2), Hh / 2, 0); pR.scale.set(th, Hh, dp); pR.position.set(W / 2 + th / 2, Hh / 2, 0);
      lin.scale.set(W + th * 2, th * 1.3, dp); lin.position.set(0, Hh + th * .65, 0);
      var plate = new T.Mesh(plateGeo, boneMat); plate.scale.set(.62, .2, 1); plate.position.set(0, Hh + th * .65, dp / 2 + .012);
      var sill = new T.Mesh(boxGeo, railMat); sill.scale.set(W + th * 2, .03, dp * 1.1); sill.position.set(0, .015, 0);
      var stk = new T.Mesh(streakGeo, own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uA: uA, uLit: mat.uniforms.uLit, uT: uT }, vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: "uniform vec3 uA;uniform float uLit,uT;varying vec2 vUv;void main(){float a=(1.-abs(vUv.x-.5)*2.);a=a*a*(1.-vUv.y)*uLit*(.22+.04*sin(uT*2.));gl_FragColor=vec4(uA*a,a);}" })));
      stk.rotation.x = -Math.PI / 2; stk.scale.set(W * .9, 2.0, 1); stk.position.set(0, .012, -.9); stk.userData.noPick = true;
      g.add(pL, pR, lin, plate, sill, stk);
      g.scale.setScalar(sc * cfg.gateScale);
      g.userData.hzEdit = { env: "export-lane", ids: ["gateScale", "accentColour", "grain", "keyIntensity"] };
      var card = ctx.card(sx.title || ("Step " + n), sx.detail || "", { kicker: n + "  " + WORD[state], kickColor: COL[state], w: 1.15, h: 1.15 });
      card.position.set(P.x - tg.z * .0, (Hh + .55) * sc * cfg.gateScale + .35, P.z); root.add(card);
      card.userData.hzEdit = { env: "export-lane", ids: ["accentColour"] };
      gates.push({ g: g, mat: mat, card: card, state: state, s: sx, n: n, sc: sc, P: P.clone(), lit: 0, litT: 0, plate: plate });
    })(gi);
  }

  // container waiting at the end of the lane: body + two doors that open only when step 6 reads done
  var cP = lane.getPoint(1), cT = lane.getTangent(1), cL = 1.9, cH = .82, cW = .84;
  var cont = new T.Group(); cont.position.copy(cP).addScaledVector(cT, cL * .5 + .1); cont.rotation.y = Math.atan2(cT.x, cT.z); root.add(cont);
  var cMat = steel(1); cMat.uniforms.uPaint.value = 1; cMat.uniforms.uLit.value = .9;
  var body = new T.Mesh(boxGeo, cMat); body.scale.set(cW, cH, cL); body.position.y = cH / 2 + .04; cont.add(body);
  var glow = new T.Mesh(own(new T.PlaneGeometry(cW * .92, cH * .9)), own(new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uB: uB, uO: { value: 0 }, uT: uT },
    vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "uniform vec3 uB;uniform float uO,uT;varying vec2 vUv;void main(){float d=distance(vUv,vec2(.5,.45));float a=uO*(1.-smoothstep(0.,.75,d))*(.8+.2*sin(uT*2.));gl_FragColor=vec4(uB*a*.85,a);}" })));
  glow.rotation.y = Math.PI; glow.position.set(0, cH / 2 + .04, -cL / 2 - .004); glow.userData.noPick = true; cont.add(glow);
  var dMat = steel(1); dMat.uniforms.uLit.value = .9;
  var doors = [-1, 1].map(function (sd) {
    var pv = new T.Group(); pv.position.set(sd * cW / 2, 0, -cL / 2); var d = new T.Mesh(boxGeo, dMat); d.scale.set(cW / 2, cH, .04); d.position.set(-sd * cW / 4, cH / 2 + .04, -.02); pv.add(d); cont.add(pv); return pv; });
  var contBase = new T.Mesh(boxGeo, railMat); contBase.scale.set(cW * 1.1, .04, cL * 1.04); contBase.position.y = .02; contBase.userData.noPick = true; cont.add(contBase);
  var cCard = ctx.card(cfg.containerLabel, "Locked until 39 opens gate 6", { kicker: "CONTAINER", kickColor: COL.asking, w: 1.5, h: .6 });
  cCard.position.set(cont.position.x, cH + 1.0, cont.position.z); root.add(cCard);
  cCard.userData.hzEdit = { env: "export-lane", ids: ["containerLabel", "accentColour"] };
  cont.userData.hzEdit = { env: "export-lane", ids: ["containerLabel", "accentColour", "grain"] };
  var exCard = ctx.card(cfg.exporterName, cfg.pairLabel, { kicker: "EXPORTER", kickColor: "#b4ddff", w: 1.7, h: .62 });
  exCard.position.set(-3.05, 1.15, 2.7); root.add(exCard);
  exCard.userData.hzEdit = { env: "export-lane", ids: ["exporterName", "pairLabel"] };
  var contOpen = 0, contTarget = 0;

  // dock haze: bone-white motes drifting along the lane
  var HN = 240, hp = new Float32Array(HN * 3), hs = new Float32Array(HN);
  for (var q = 0; q < HN; q++) { hp[q * 3] = (Math.random() - .5) * 8; hp[q * 3 + 1] = Math.random() * 2.6; hp[q * 3 + 2] = (Math.random() - .5) * 8; hs[q] = Math.random(); }
  var hGeo = own(new T.BufferGeometry()); hGeo.setAttribute("position", new T.BufferAttribute(hp, 3)); hGeo.setAttribute("seed", new T.BufferAttribute(hs, 1));
  var haze = new T.Points(hGeo, own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: uT, uH: uH, uB: uB },
    vertexShader: "attribute float seed;uniform float uT;varying float vA;void main(){vec3 p=position;p.x+=sin(uT*.12+seed*30.)*.4+uT*.05*(seed-.5);p.y+=sin(uT*.1+seed*17.)*.15;vec4 m=modelViewMatrix*vec4(p,1.);vA=.25+.75*fract(seed*7.);gl_PointSize=(1.3+seed*2.2)*(6./-m.z);gl_Position=projectionMatrix*m;}",
    fragmentShader: "uniform float uH;uniform vec3 uB;varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d)*vA*.18*uH;gl_FragColor=vec4(uB*a,a);}" })));
  haze.userData.noPick = true; root.add(haze);

  function paintGate(x) { x.card.userData.repaint(x.s.title || ("Step " + x.n), x.s.detail || "", { kicker: x.n + "  " + WORD[x.state], kickColor: COL[x.state], w: 1.15, h: 1.15 }); }
  function applyState(x, ns) {
    x.state = ns; var si = SNUM[ns] || 0; x.mat.uniforms.uRim.value.copy(RIM[si]); x.mat.uniforms.uS.value = si;
    x.litT = ns === "done" ? 1 : ns === "working" ? .75 : ns === "asking" ? .45 : ns === "stopped" ? .3 : .08; paintGate(x);
  }
  function syncProgress() {
    var k = 0; while (k < N && gates[k].state === "done") k++;
    uProg.target = k === 0 ? .03 : Math.min(1, GU[k - 1] + .05); if (k < N && gates[k].state === "working") uProg.target = GU[k] - .02;
    contTarget = gates[N - 1].state === "done" ? 1 : 0;
  }
  gates.forEach(function (x) { x.litT = x.lit = x.state === "done" ? 1 : x.state === "working" ? .75 : x.state === "asking" ? .45 : x.state === "stopped" ? .3 : .08; x.mat.uniforms.uLit.value = x.lit; });
  syncProgress(); uProg.value = uProg.target;

  function applyAll() {
    uA.value.set(String(cfg.accentColour)); uB.value.set(String(cfg.boneColour)); boneMat.color.set(String(cfg.boneColour)); uG.value = +cfg.grain || 0; uH.value = +cfg.haze; uF.value = +cfg.laneFlow;
    key.intensity = +cfg.keyIntensity; lamp.color.set(String(cfg.accentColour));
    gates.forEach(function (x) { x.g.scale.setScalar(x.sc * (+cfg.gateScale || 1)); x.card.position.y = (1.55 + .55) * x.sc * (+cfg.gateScale || 1) + .15; });
    if (cCard.userData.repaint) cCard.userData.repaint(String(cfg.containerLabel), contTarget ? "Opened by 39 at gate 6" : "Locked until 39 opens gate 6", { kicker: "CONTAINER", kickColor: contTarget ? COL.done : COL.asking, w: 1.5, h: .6 });
    if (exCard.userData.repaint) exCard.userData.repaint(String(cfg.exporterName), String(cfg.pairLabel), { kicker: "EXPORTER", kickColor: "#b4ddff", w: 1.7, h: .62 });
  }
  try { if (ctx.settings) ctx.settings().then(function (c) { if (gone || !c) return; for (var k in cfg) if (c[k] !== undefined) cfg[k] = c[k]; applyAll(); }); } catch (e) {}
  if (ctx.onSetting) ctx.onSetting(function (k, v) { if (gone) return; cfg[k] = v; applyAll(); });

  // authored camera rig on load: eased settle of the group (the main camera is never reset)
  var rig = null, easeFn = function (s) { return s * s * (3 - 2 * s); };
  ctx.need(["gsap", "CustomEase"]).then(function () { if (gone || !window.gsap) return;
    try { if (window.CustomEase) { window.gsap.registerPlugin(window.CustomEase); easeFn = window.CustomEase.create("exportDolly", "M0,0 C0.2,0 0.1,1 1,1"); } } catch (_) {}
    if (!cfg.camRig) return; root.scale.setScalar(.84); rig = window.gsap.to(root.scale, { x: 1, y: 1, z: 1, duration: 2.4, ease: "power3.out" }); }).catch(function () {});

  // authored camera film: overview 50 deg, lane lens 38 deg, dolly behind each gate, slow push-in at gate 6, back out to overview
  function laneKey(u, back, up, side, ahead, lift) { var p = lane.getPoint(u), t = lane.getTangent(u), l = lane.getPoint(Math.min(1, u + ahead));
    return [new T.Vector3(p.x - t.x * back - t.z * side, up, p.z - t.z * back + t.x * side), new T.Vector3(l.x, lift, l.z)]; }
  var k1 = laneKey(.02, 1.3, 1.0, .5, .2, .7), k2 = laneKey(.30, 1.2, .95, -.4, .2, .7), k3 = laneKey(.58, 1.1, .9, .4, .2, .7), k4 = laneKey(.80, 1.0, .85, -.3, .18, .65), k5 = laneKey(.86, .55, .8, .15, .14, .55);
  var KEYS = [[0, new T.Vector3(0, 4.8, 7.4), new T.Vector3(0, .3, -.3), 50, 0], [4, k1[0], k1[1], 38, 0], [8.5, k2[0], k2[1], 38, .02], [13, k3[0], k3[1], 38, -.02],
    [17.5, k4[0], k4[1], 38, 0], [22, k5[0], k5[1], 34, 0], [26, new T.Vector3(0, 5.2, 7.6), new T.Vector3(0, .3, -.3), 50, 0]];
  var fcam = new T.CatmullRomCurve3(KEYS.map(function (k) { return k[1]; })), flook = new T.CatmullRomCurve3(KEYS.map(function (k) { return k[2]; })), FILM = KEYS[KEYS.length - 1][0], fp = new T.Vector3(), fl = new T.Vector3();
  function filmAt(t) {
    t = Math.max(0, Math.min(FILM, t)); var i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
    var a = KEYS[i], b = KEYS[i + 1], s = (t - a[0]) / Math.max(.001, b[0] - a[0]), e = Math.max(0, Math.min(1, easeFn(s))), u = (i + e) / (KEYS.length - 1);
    fcam.getPoint(u, fp); flook.getPoint(u, fl);
    return { pos: root.localToWorld(fp.clone()), look: root.localToWorld(fl.clone()), fov: a[3] + (b[3] - a[3]) * e, roll: a[4] + (b[4] - a[4]) * e };
  }
  // post: stage composer owns bloom, grain, vignette (capped); the scene asks for bloom .26 and light grain. No depth of field.
  var grade = { warm: 0, contrast: 1, sat: 1, lift: 0, grain: .03, vig: 1, bloom: .26 };

  var poll = 0;
  return {
    film: { duration: FILM, at: filmAt }, grade: grade, focusY: .5,
    update: function (dt, t) {
      poll += dt; uT.value = t; lamp.intensity = .7 + .3 * contOpen + Math.sin(t * 1.5) * .1;
      uProg.value += (uProg.target - uProg.value) * Math.min(1, dt * 1.6); contOpen += (contTarget - contOpen) * Math.min(1, dt * 1.2);
      doors[0].rotation.y = -contOpen * 1.75; doors[1].rotation.y = contOpen * 1.75; glow.material.uniforms.uO.value = contOpen;
      gates.forEach(function (x) { x.lit += (x.litT - x.lit) * Math.min(1, dt * 2.5); x.mat.uniforms.uLit.value = x.lit; x.card.lookAt(ctx.camera.position); });
      cCard.lookAt(ctx.camera.position); exCard.lookAt(ctx.camera.position);
      if (poll > 1) { poll = 0; var ch = false; gates.forEach(function (x) { var ns = ctx.stepState(x.n); if (ns !== x.state) { applyState(x, ns); ch = true; } });
        if (ch) { syncProgress(); applyAll(); } }
    },
    dispose: function () {
      gone = true; if (rig) rig.kill(); ctx.group.remove(root);
      gates.forEach(function (x) { x.card.geometry.dispose(); x.card.material.map.dispose(); x.card.material.dispose(); });
      [cCard, exCard].forEach(function (c) { c.geometry.dispose(); c.material.map.dispose(); c.material.dispose(); });
      kill.forEach(function (k) { try { k.dispose(); } catch (_) {} });
    }
  };
});
