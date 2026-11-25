/* DIGISAY SIGNAL STACK (BN, 25 Nov 2026). Eight service rings on one spine; one pulse rises to the last completed step.
   Sources: Bilal BL-1795586021671 (services, unconfirmed identity), Fakir FK-1795586076302 (direction), Rasma RS-1795586145245 (controls).
   PLACEHOLDER branding: cobalt #3A6FB0 on graphite #0E1217 is a proposal, not DigiSay's colours. No client names, awards, counts or founding year are shown.
   Custom GLSL: ring rim light with state tint, protection ring (step 4) with a dissolve, rising spine pulse, mirrored-ring reflective floor, drifting signal motes.
   Materials: MeshStandardMaterial ring edges and spine collar (roughness .35, metalness .1-.8), hemisphere + key spot + cobalt point light.
   Camera film: overview, slow eased climb through the rings, back to overview. Stage composer owns bloom (.26), grain, vignette. No depth of field.
   World layer only for cobalt; text and card chrome stay locked glass. Overrides: vendor/env/digisay.settings.json. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(), kill = [], gone = false;
  ctx.group.add(root);
  function own(x) { kill.push(x); return x; }
  var COL = { done: "#b4ddff", working: "#5ee1ff", asking: "#ffb454", stopped: "#ff7d86", next: "#9fb3c2" };
  var WORD = { done: "DONE", working: "WORKING", asking: "NEEDS 39", stopped: "STOPPED", next: "NEXT" };
  var SNUM = { next: 0, done: 1, working: 2, asking: 3, stopped: 4 };
  var RIMC = [new T.Color("#9fb3c2"), new T.Color("#b4ddff"), new T.Color("#5ee1ff"), new T.Color("#ffb454"), new T.Color("#ff7d86")];
  var cfg = { clientName: "DIGISAY (UNCONFIRMED)", clientNote: "Logo and brand colours pending", pulseLabel: "SIGNAL (SIMULATED)",
    accentColour: "#3A6FB0", signalWhite: "#F4F7FB", ringScale: 1, pulseSpeed: 1, grain: .4, floorGlow: 1, keyIntensity: 1.4, camRig: true };
  var uT = { value: 0 }, uA = { value: new T.Color(cfg.accentColour) }, uW = { value: new T.Color(cfg.signalWhite) };
  var uG = { value: cfg.grain }, uPS = { value: cfg.pulseSpeed }, uFG = { value: cfg.floorGlow }, uProg = { value: .02 };
  var N = 8, YB = .5, DY = .5, RAD = [1.55, 1.45, 1.38, 1.5, 1.38, 1.3, 1.22, 1.15], TOP = YB + DY * (N - 1) + .2;
  var VS = "varying vec2 vUv;varying vec3 vN;varying vec3 vV;varying vec3 vP;void main(){vUv=uv;vP=position;vN=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}";
  var HASH = "float h(vec2 s){return fract(sin(dot(s,vec2(12.9898,78.233)))*43758.5453);}";

  root.add(new T.HemisphereLight(0xb4ddff, 0x05080c, .5));
  var key = new T.SpotLight(0xf4f7fb, cfg.keyIntensity, 16, .75, .6, 1); key.position.set(-1.2, 7, 3.2); key.target.position.set(0, 2, 0); root.add(key); root.add(key.target);
  var lamp = new T.PointLight(0x3A6FB0, 1.2, 7, 2); lamp.position.set(0, 1.2, 0); root.add(lamp);
  var rimL = new T.PointLight(0xf4f7fb, .5, 8, 2); rimL.position.set(3.2, 3.5, -3); root.add(rimL);

  var steps = ctx.env.workflow || [];
  if (!steps.length) steps = [{ title: ctx.env.name, detail: ctx.env.purpose || "" }];

  // floor: graphite, concentric cobalt lines, and a mirrored ghost of the rings fading downward (shader reflection, no extra render pass)
  var floor = new T.Mesh(own(new T.CircleGeometry(4.4, 72)), own(new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: uT, uA: uA, uG: uG, uFG: uFG, uProg: uProg },
    vertexShader: "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "uniform float uT,uG,uFG,uProg;uniform vec3 uA;varying vec3 p;" + HASH +
      "void main(){float r=length(p.xy)/4.4;vec3 c=vec3(.055,.07,.09)*.4+h(floor(p.xy*160.))*.018*uG;" +
      "float ring=smoothstep(.014,0.,abs(fract(r*11.)-.5)-.486)*smoothstep(1.,.25,r);" +
      "float refl=smoothstep(.0,.38,r)*(1.-smoothstep(.34,.48,r));" +
      "float sweep=smoothstep(.04,0.,abs(r-fract(uT*.08)*1.))*.5;" +
      "c+=uA*ring*.12*uFG+uA*refl*(.22+.5*uProg)*uFG*(.7+.3*sin(uT*1.4))+uA*sweep*.06;" +
      "gl_FragColor=vec4(c,smoothstep(1.,.82,r));}" })));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.02; floor.userData.noPick = true; root.add(floor);
  floor.userData.hzEdit = { env: "digisay", ids: ["floorGlow", "accentColour", "grain"] };

  // spine: cylinder whose shader carries the rising pulse; brightness below uProg, ghost above
  var spine = new T.Mesh(own(new T.CylinderGeometry(.07, .07, TOP + .1, 24, 1, true)), own(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uT: uT, uA: uA, uW: uW, uProg: uProg, uPS: uPS },
    vertexShader: VS,
    fragmentShader: "uniform float uT,uProg,uPS;uniform vec3 uA,uW;varying vec2 vUv;varying vec3 vN;varying vec3 vV;" +
      "void main(){float y=vUv.y;float f=pow(1.-abs(dot(vN,vV)),2.);float lit=1.-smoothstep(uProg-.02,uProg+.02,y);" +
      "float pp=fract(uT*.18*uPS);float head=smoothstep(.07,0.,abs(y-pp*uProg))*step(y,uProg+.001);" +
      "float tail=smoothstep(.0,.35,pp*uProg-y)*smoothstep(.4,0.,pp*uProg-y)*step(y,pp*uProg);" +
      "vec3 c=uA*(.25+.9*lit)+uW*head*1.1+uA*tail*.7+uA*f*.6;float a=.28+.5*lit+.4*head+.2*f;gl_FragColor=vec4(c,a);}" })));
  spine.position.y = (TOP + .1) / 2; spine.userData.noPick = true; root.add(spine);
  spine.userData.hzEdit = { env: "digisay", ids: ["pulseSpeed", "accentColour"] };
  var collarMat = own(new T.MeshStandardMaterial({ color: new T.Color("#142632"), roughness: .35, metalness: .8, envMapIntensity: 1 }));
  var collar = new T.Mesh(own(new T.CylinderGeometry(.34, .44, .12, 40)), collarMat); collar.position.y = .06; root.add(collar);
  var cap = new T.Mesh(own(new T.SphereGeometry(.11, 24, 16)), own(new T.MeshStandardMaterial({ color: new T.Color(cfg.signalWhite), emissive: new T.Color(cfg.accentColour), emissiveIntensity: .8, roughness: .35, metalness: .1 })));
  cap.position.y = TOP + .12; root.add(cap);

  // ring disc shader: annulus with rim light, state tint, and for the protection ring a dissolve that eats the disc in noisy bands
  function ringMat(idx, protect) {
    return own(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uT: uT, uA: uA, uW: uW, uG: uG, uLit: { value: 0 }, uRim: { value: RIMC[idx].clone() }, uS: { value: idx }, uPr: { value: protect ? 1 : 0 } },
      vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "uniform float uT,uG,uLit,uS,uPr;uniform vec3 uA,uW,uRim;varying vec2 vUv;" + HASH +
        "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}" +
        "void main(){vec2 q=vUv*2.-1.;float r=length(q);float ang=atan(q.y,q.x);" +
        "float edge=smoothstep(.82,.94,r)*(1.-smoothstep(.97,1.,r));float body=smoothstep(.2,.9,r)*(1.-smoothstep(.97,1.,r));" +
        "float spoke=smoothstep(.04,0.,abs(fract(ang*1.2732395+uT*.05)-.5)-.47)*smoothstep(.25,.7,r)*(1.-smoothstep(.8,.9,r));" +
        "float scan=.5+.5*sin(ang*3.+uT*(uS>1.5&&uS<2.5?2.4:.6));" +
        "vec3 c=uA*(body*.1+spoke*.18*uLit)+uRim*edge*(.4+.9*uLit)+uW*edge*scan*.12*uLit;" +
        "float a=(body*.16+edge*.9+spoke*.5)*(.35+.65*uLit);" +
        "if(uPr>.5){float d=n(vec2(ang*3.,r*7.-uT*.35))*.7+n(vec2(ang*9.+3.,r*14.))*.3;float cut=.55+.35*sin(uT*.5);float m=smoothstep(cut-.05,cut+.05,d);" +
        "float rimd=smoothstep(.07,0.,abs(d-cut))*(1.-m*0.);c+=uW*rimd*.8;a=a*m+rimd*.6*(.4+.6*uLit);c*=m+.4;" +
        "float shield=smoothstep(.02,0.,abs(r-.6))*.5*uLit;c+=uRim*shield;a+=shield;}" +
        "c+=(h(floor(vUv*220.))-.5)*.03*uG;gl_FragColor=vec4(c,clamp(a,0.,1.));}" }));
  }
  var ringGeo = own(new T.PlaneGeometry(2, 2)), edgeGeo = [], rings = [];
  for (var ri = 0; ri < N; ri++) {
    (function (i) {
      var n = i + 1, state = ctx.stepState(n), sx = steps[i] || { title: "Step " + n, detail: "" }, y = YB + DY * i, R = RAD[i];
      var g = new T.Group(); g.position.y = y; g.rotation.y = i * .21; root.add(g);
      var mat = ringMat(SNUM[state] || 0, i === 3);
      var disc = new T.Mesh(ringGeo, mat); disc.rotation.x = -Math.PI / 2; disc.scale.setScalar(R); disc.userData.noPick = true; g.add(disc);
      // PBR edge: a thin metal torus carries real specular highlights from the key and rim lights
      var eg = own(new T.TorusGeometry(R * .985, .014, 10, 96));
      var em = own(new T.MeshStandardMaterial({ color: new T.Color("#9fb3c2"), roughness: .35, metalness: .8, emissive: new T.Color(cfg.accentColour), emissiveIntensity: .1, envMapIntensity: 1 }));
      var edge = new T.Mesh(eg, em); edge.rotation.x = Math.PI / 2; edge.userData.noPick = true; g.add(edge);
      var ang = i * 2.4 + .4, cr = R + .95;
      var card = ctx.card(sx.title || ("Step " + n), sx.detail || "", { kicker: n + "  " + WORD[state], kickColor: COL[state], w: 1.2, h: .86 });
      card.position.set(Math.cos(ang) * cr, y + .12, Math.sin(ang) * cr); root.add(card);
      card.userData.hzEdit = { env: "digisay", ids: ["accentColour"] };
      g.userData.hzEdit = { env: "digisay", ids: ["ringScale", "accentColour", "grain"] };
      rings.push({ g: g, mat: mat, em: em, card: card, state: state, s: sx, n: n, lit: 0, litT: 0, R: R, ang: ang });
    })(ri);
  }
  function litFor(s) { return s === "done" ? 1 : s === "working" ? .8 : s === "asking" ? .5 : s === "stopped" ? .35 : .1; }
  rings.forEach(function (x) { x.lit = x.litT = litFor(x.state); x.mat.uniforms.uLit.value = x.lit; });

  // client plate: honest placeholder, no logo
  var plate = ctx.card(cfg.clientName, cfg.clientNote, { kicker: "CLIENT", kickColor: "#b4ddff", w: 1.8, h: .62 });
  plate.position.set(-2.9, 1.0, 2.6); root.add(plate); plate.userData.hzEdit = { env: "digisay", ids: ["clientName", "clientNote"] };
  var pCard = ctx.card(cfg.pulseLabel, "Progress follows the agents' checkpoints", { kicker: "PULSE", kickColor: "#5ee1ff", w: 1.7, h: .6 });
  pCard.position.set(0, TOP + .75, 0); root.add(pCard); pCard.userData.hzEdit = { env: "digisay", ids: ["pulseLabel"] };

  // signal motes
  var MN = 260, mp = new Float32Array(MN * 3), ms = new Float32Array(MN);
  for (var q = 0; q < MN; q++) { var a = Math.random() * 6.283, rr = .4 + Math.random() * 3.6; mp[q * 3] = Math.cos(a) * rr; mp[q * 3 + 1] = Math.random() * (TOP + .5); mp[q * 3 + 2] = Math.sin(a) * rr; ms[q] = Math.random(); }
  var mGeo = own(new T.BufferGeometry()); mGeo.setAttribute("position", new T.BufferAttribute(mp, 3)); mGeo.setAttribute("seed", new T.BufferAttribute(ms, 1));
  var motes = new T.Points(mGeo, own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: uT, uW: uW },
    vertexShader: "attribute float seed;uniform float uT;varying float vA;void main(){vec3 p=position;p.y=mod(p.y+uT*(.05+seed*.12),4.9);float c=cos(uT*.05*seed),s=sin(uT*.05*seed);p.xz=mat2(c,-s,s,c)*p.xz;vec4 m=modelViewMatrix*vec4(p,1.);vA=.25+.75*fract(seed*9.);gl_PointSize=(1.2+seed*2.)*(6./-m.z);gl_Position=projectionMatrix*m;}",
    fragmentShader: "uniform vec3 uW;varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d)*vA*.2;gl_FragColor=vec4(uW*a,a);}" })));
  motes.userData.noPick = true; root.add(motes);

  function paint(x) { x.card.userData.repaint(x.s.title || ("Step " + x.n), x.s.detail || "", { kicker: x.n + "  " + WORD[x.state], kickColor: COL[x.state], w: 1.2, h: .86 }); }
  function syncProgress() { var k = 0; while (k < N && rings[k].state === "done") k++;
    var y = function (i) { return (YB + DY * i) / (TOP + .1); };
    uProg.target = k === 0 ? .04 : Math.min(1, y(k - 1) + .03); if (k < N && rings[k].state === "working") uProg.target = y(k) + .01; }
  syncProgress(); uProg.value = uProg.target;

  function applyAll() {
    uA.value.set(String(cfg.accentColour)); uW.value.set(String(cfg.signalWhite)); uG.value = +cfg.grain || 0; uPS.value = +cfg.pulseSpeed; uFG.value = +cfg.floorGlow;
    key.intensity = +cfg.keyIntensity; lamp.color.set(String(cfg.accentColour)); cap.material.emissive.set(String(cfg.accentColour));
    rings.forEach(function (x) { x.g.scale.setScalar(+cfg.ringScale || 1); x.em.emissive.set(String(cfg.accentColour)); });
    if (plate.userData.repaint) plate.userData.repaint(String(cfg.clientName), String(cfg.clientNote), { kicker: "CLIENT", kickColor: "#b4ddff", w: 1.8, h: .62 });
    if (pCard.userData.repaint) pCard.userData.repaint(String(cfg.pulseLabel), "Progress follows the agents' checkpoints", { kicker: "PULSE", kickColor: "#5ee1ff", w: 1.7, h: .6 });
  }
  try { if (ctx.settings) ctx.settings().then(function (c) { if (gone || !c) return; for (var k in cfg) if (c[k] !== undefined) cfg[k] = c[k]; applyAll(); }); } catch (e) {}
  if (ctx.onSetting) ctx.onSetting(function (k, v) { if (gone) return; cfg[k] = v; applyAll(); });

  // arrival settle (the main camera is never reset)
  var rig = null, easeFn = function (s) { return s * s * (3 - 2 * s); };
  ctx.need(["gsap", "CustomEase"]).then(function () { if (gone || !window.gsap) return;
    try { if (window.CustomEase) { window.gsap.registerPlugin(window.CustomEase); easeFn = window.CustomEase.create("digisayClimb", "M0,0 C0.25,0 0.1,1 1,1"); } } catch (_) {}
    if (!cfg.camRig) return; root.scale.setScalar(.86); rig = window.gsap.to(root.scale, { x: 1, y: 1, z: 1, duration: 2.4, ease: "power3.out" }); }).catch(function () {});

  // camera film: overview, spiral climb through the rings, back out
  function V(x, y, z) { return new T.Vector3(x, y, z); }
  var KEYS = [[0, V(0, 4.6, 8), V(0, 2.1, 0), 50, 0], [5, V(3.6, 1.0, 4.2), V(0, 1.0, 0), 40, 0], [12, V(-3.2, 1.9, 3.6), V(0, 1.9, 0), 38, .01],
    [19, V(-3.6, 2.8, -2.4), V(0, 2.8, 0), 38, -.01], [26, V(2.8, 3.6, -3.4), V(0, 3.5, 0), 38, 0], [32, V(3.8, 4.4, 3.2), V(0, 3.9, 0), 40, 0], [38, V(0, 4.8, 8.2), V(0, 2.1, 0), 50, 0]];
  var fcam = new T.CatmullRomCurve3(KEYS.map(function (k) { return k[1]; })), flook = new T.CatmullRomCurve3(KEYS.map(function (k) { return k[2]; })), FILM = KEYS[KEYS.length - 1][0], fp = new T.Vector3(), fl = new T.Vector3();
  function filmAt(t) {
    t = Math.max(0, Math.min(FILM, t)); var i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
    var a = KEYS[i], b = KEYS[i + 1], s = (t - a[0]) / Math.max(.001, b[0] - a[0]), e = Math.max(0, Math.min(1, easeFn(s))), u = (i + e) / (KEYS.length - 1);
    fcam.getPoint(u, fp); flook.getPoint(u, fl);
    return { pos: root.localToWorld(fp.clone()), look: root.localToWorld(fl.clone()), fov: a[3] + (b[3] - a[3]) * e, roll: a[4] + (b[4] - a[4]) * e };
  }
  var grade = { warm: 0, contrast: 1.04, sat: 1, lift: 0, grain: .03, vig: 1, bloom: .26 };

  var poll = 0;
  return {
    film: { duration: FILM, at: filmAt }, grade: grade, focusY: 2.1,
    update: function (dt, t) {
      poll += dt; uT.value = t; lamp.intensity = 1.0 + .3 * Math.sin(t * 1.3);
      uProg.value += (uProg.target - uProg.value) * Math.min(1, dt * 1.6);
      rings.forEach(function (x, i) { x.lit += (x.litT - x.lit) * Math.min(1, dt * 2.5); x.mat.uniforms.uLit.value = x.lit; x.em.emissiveIntensity = .1 + .5 * x.lit;
        x.g.rotation.y += dt * .05 * (i % 2 ? -1 : 1) * (x.state === "working" ? 3 : 1); x.card.lookAt(ctx.camera.position); });
      plate.lookAt(ctx.camera.position); pCard.lookAt(ctx.camera.position);
      if (poll > 1) { poll = 0; var ch = false; rings.forEach(function (x) { var ns = ctx.stepState(x.n); if (ns !== x.state) { x.state = ns; var si = SNUM[ns] || 0; x.mat.uniforms.uRim.value.copy(RIMC[si]); x.mat.uniforms.uS.value = si; x.litT = litFor(ns); paint(x); ch = true; } });
        if (ch) syncProgress(); }
    },
    dispose: function () {
      gone = true; if (rig) rig.kill(); ctx.group.remove(root);
      rings.forEach(function (x) { x.card.geometry.dispose(); x.card.material.map.dispose(); x.card.material.dispose(); });
      [plate, pCard].forEach(function (c) { c.geometry.dispose(); c.material.map.dispose(); c.material.dispose(); });
      kill.forEach(function (k) { try { k.dispose(); } catch (_) {} });
    }
  };
});
