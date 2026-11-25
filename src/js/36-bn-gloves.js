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
  function bngMat(){return new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,blending:THREE.NormalBlending,
    uniforms:{uOp:{value:0},uGlow:{value:0},uTime:{value:0},uK:{value:3},uAcc:{value:0},uCore:{value:new THREE.Color(0x0b1a2e)},uRim:{value:new THREE.Color(BNG_TINT.a[0],BNG_TINT.a[1],BNG_TINT.a[2])},uIce:{value:new THREE.Color(BNG_TINT.b[0],BNG_TINT.b[1],BNG_TINT.b[2])},
      uCb:{value:new THREE.Vector3().fromArray(BNG_COB)},uPale:{value:new THREE.Vector3().fromArray(BNG_TINT.c)}},
    vertexShader:"varying vec3 vN;varying vec3 vV;varying float vY;varying vec3 vP;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);vY=mv.y;vP=mv.xyz;gl_Position=projectionMatrix*mv;}",
    /* v1.60 (Wasla, 21 Nov 2026, Tarek: more skin, less skeleton, contrast against the background, realistic shaders): the body is now a solid, normal-blended
       skin: deep obsidian-navy base so it reads on any backdrop, wrap diffuse, a soft subsurface glow at the terminator in the stage gradient, Fresnel rim,
       tight + broad specular and a fine pore noise. Additive glow no longer washes the hand out. */
    /* v2 (Banna, 25 Nov 2026, Tarek: clean futuristic translucent silhouette, not skin): #142632 dark glass body, ice-cyan #b4ddff Fresnel rim, knuckle/joint accent through uAcc,
       soft specular, no pore noise and no scrolling bands. Alpha stays translucent (.58 core, .9 rim). */
    fragmentShader:"uniform float uOp,uGlow,uTime,uK,uAcc;uniform vec3 uCore,uRim,uIce,uCb,uPale;varying vec3 vN;varying vec3 vV;varying float vY;varying vec3 vP;"+
      "void main(){vec3 n=normalize(vN),v=normalize(vV);if(!gl_FrontFacing)n=-n;float nv=clamp(dot(n,v),0.,1.);float fr=pow(1.-nv,2.2);vec3 L=normalize(vec3(-.4,.7,.6));"+
      "float df=clamp(dot(n,L)*.5+.5,0.,1.);float sp=pow(clamp(dot(reflect(-v,n),L),0.,1.),36.);"+
      "vec3 base=vec3(.078,.149,.196);vec3 c=base*(.7+.5*df)+uIce*fr*(.85+uGlow*.9)+uIce*sp*.6+uIce*uAcc*(.5+.5*uGlow)+uRim*uGlow*.15;"+
      "float a=uOp*clamp(.58+.4*fr+uAcc*.3,0.,1.);gl_FragColor=vec4(c,a);}"});}
  /* v1.55 (Wasla, 21 Nov 2026, Tarek's live prompt): the particle-skin hand from Tarek's reference (pasted-mwq1e4eg.png). Every hand is 21 tracked landmarks;
     two hands = 42. The skin is ~2300 glowing points glued to the filtered, rigid-bone skeleton (bones, palm slab, wrist), so it moves exactly with the
     tracked points; 21 brighter dots per hand mark the landmarks themselves. Slots 0-1 are Tarek's camera hands, slots 2-3 are Hamza's two hands (same rig,
     same filter, same bones), so Hamza moves with the identical 42-point pipeline. Reference colour is ember orange: it conflicts with the locked palette,
     so it is one token (BNG_TINT); ?gloveTint=ice switches the whole skin to ice-cyan. Flag for Tarek's Decision Card. Not tested with a camera. */
  /* v1.56 (Wasla, 21 Nov 2026, Tarek: more realism, shaders, every finger moving, all our colours as a gradient, thin moving beams): the skin colour is the stage gradient
     cobalt #3A6FB0 -> cyan #5EE1FF -> ice #B4DDFF -> pale #E6F6FF, scrolling along each finger with time, with an amber #FFB454 spark at the fingertips only while a hand is in contact
     or pinching. ?gloveTint=ember keeps the old ember reference tint. */
  var BNG_PART=/[?&]gloveSkin=particles/.test(location.search);   // v2: the particle skin is off by default (sleek glass silhouette); ?gloveSkin=particles brings it back
  var BNG_EMB=/[?&]gloveTint=ember/.test(location.search);
  var BNG_TINT=BNG_EMB?{a:[.95,.42,.14],b:[1,.7,.32],c:[1,.9,.72]}:{a:[.369,.882,1],b:[.706,.867,1],c:[.9,.965,1]};
  var BNG_COB=[.227,.435,.69],BNG_AMB=[1,.706,.33];
  var BNG_GLSL="vec3 hzG(float x,vec3 cb,vec3 cc,vec3 ci,vec3 cp){x=abs(fract(x)*2.-1.);vec3 c=mix(cb,cc,smoothstep(0.,.42,x));c=mix(c,ci,smoothstep(.38,.78,x));return mix(c,cp,smoothstep(.8,1.,x));}";
  /* v1.56 skin, beams and dust. Every point carries aAlong (0 wrist -> 1 fingertip) so the stage gradient runs down each finger and scrolls with time. */
  var BNG_LA=[0,.14,.34,.6,.92,.2,.45,.7,.95,.2,.45,.7,.95,.2,.45,.7,.95,.2,.45,.7,.95];   // along-finger position of each landmark
  var BNG_PAR=[-1,0,1,2,3,0,5,6,7,0,9,10,11,0,13,14,15,0,17,18,19],BNG_CHD=[-1,2,3,4,-1,6,7,8,-1,10,11,12,-1,14,15,16,-1,18,19,20,-1];
  var BNG_TIPB={3:1,6:1,9:1,12:1,15:1};
  var BNG_WEB=[[5,9,6,10],[9,13,10,14],[13,17,14,18],[2,5,3,6]];   // skin webbing between finger bases: a, b, a-next, b-next
  var BNG_NP=3600,BNG_PALM_TRI=[[0,5,9],[0,9,13],[0,13,17],[5,9,13],[9,13,17]],BNG_ND=64;
  function bngPtsMat(size,pulse){return new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{uOp:{value:0},uBoost:{value:0},uTime:{value:0},uSize:{value:size},uPx:{value:600},uPulse:{value:pulse||0},uCb:{value:new THREE.Vector3().fromArray(BNG_COB)},uAmb:{value:new THREE.Vector3().fromArray(BNG_AMB)},
      uA:{value:new THREE.Vector3().fromArray(BNG_TINT.a)},uB:{value:new THREE.Vector3().fromArray(BNG_TINT.b)},uC:{value:new THREE.Vector3().fromArray(BNG_TINT.c)}},
    vertexShader:"attribute float aSeed;attribute float aFade;attribute float aAlong;uniform float uTime,uSize,uPx,uPulse;varying float vS;varying float vF;varying float vA;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);"+
      "float tw=.7+.3*sin(uTime*(2.+aSeed*5.)+aSeed*31.);float pu=1.+uPulse*.5*sin(uTime*3.4-aAlong*7.);gl_PointSize=max(3.4,uSize*(.55+aSeed*.9)*pu*uPx/max(.01,-mv.z));vS=aSeed;vA=aAlong;vF=aFade*tw*(1.+uPulse*.35*sin(uTime*3.4-aAlong*7.));gl_Position=projectionMatrix*mv;}",
    fragmentShader:"uniform float uOp,uBoost,uTime;uniform vec3 uA,uB,uC,uCb,uAmb;varying float vS;varying float vF;varying float vA;"+BNG_GLSL+
      "void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;float a=smoothstep(.5,.0,d);a=a*a*.6+a*.5;vec3 c=hzG(vA*.85-uTime*.17+vS*.14,uCb,uA,uB,uC);c=mix(c,uC,step(.94,vS)*.8);"+
      "c=mix(c,uAmb,uBoost*.6*smoothstep(.78,1.,vA));gl_FragColor=vec4(c*(1.+uBoost*.9),a*uOp*vF);}"});}
  function bngBeamMat(){return new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{uOp:{value:0},uTime:{value:0},uBoost:{value:0},uCb:{value:new THREE.Vector3().fromArray(BNG_COB)},uA:{value:new THREE.Vector3().fromArray(BNG_TINT.a)},uB:{value:new THREE.Vector3().fromArray(BNG_TINT.b)},uC:{value:new THREE.Vector3().fromArray(BNG_TINT.c)}},
    vertexShader:"attribute float aU;attribute float aK;attribute float aW;attribute float aP;varying float vU;varying float vK;varying float vW;varying float vP;void main(){vU=aU;vK=aK;vW=aW;vP=aP;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:"uniform float uOp,uTime,uBoost;uniform vec3 uA,uB,uC,uCb;varying float vU;varying float vK;varying float vW;varying float vP;"+BNG_GLSL+
      "void main(){float ph=6.2832*(vU*1.4-uTime*(.55+.14*vK))+vP;float pulse=pow(.5+.5*sin(ph),9.);float pulse2=pow(.5+.5*sin(ph*.5+1.7-uTime*.8),24.);vec3 c=hzG(vU*.9-uTime*.2+vK*.17+vP*.05,uCb,uA,uB,uC);"+
      "c=mix(c,uC,pulse*.55);float a=uOp*vW*(.2+1.5*pulse+.9*pulse2+uBoost*.5);gl_FragColor=vec4(c*(1.+uBoost*.6),a);}"});}
  function bngSkinInit(S,grp){
    var n=BNG_NP,pos=new Float32Array(n*3),seed=new Float32Array(n),fade=new Float32Array(n),al=new Float32Array(n),k=new Uint8Array(n),ix=new Uint8Array(n),t=new Float32Array(n),an=new Float32Array(n),rr=new Float32Array(n),w0=new Float32Array(n),w1=new Float32Array(n),i,c=0,b,m;
    var add=function(kind,idx,fd,along){k[c]=kind;ix[c]=idx;t[c]=Math.random();an[c]=Math.random()*6.2832;rr[c]=.6+.4*Math.sqrt(Math.random());w0[c]=Math.random();w1[c]=Math.random();if(w0[c]+w1[c]>1){w0[c]=1-w0[c];w1[c]=1-w1[c];}seed[c]=Math.random();fade[c]=fd==null?1:fd;
      al[c]=along!=null?along:(kind===0?BNG_LA[BNG_DRAW[idx][0]]+(BNG_LA[BNG_DRAW[idx][1]]-BNG_LA[BNG_DRAW[idx][0]])*t[c]:.06+.12*Math.random());c++;};
    for(b=0;b<BNG_DRAW.length;b++)for(m=0;m<100;m++){add(0,b);
      if(BNG_TIPB[b]&&m<16){t[c-1]=.8+.17*Math.random();an[c-1]=1.5708+(Math.random()-.5)*.9;rr[c-1]=.96;seed[c-1]=.97;al[c-1]=BNG_LA[BNG_DRAW[b][0]]+(BNG_LA[BNG_DRAW[b][1]]-BNG_LA[BNG_DRAW[b][0]])*t[c-1];}   // fingernail glints
      else if(m>=84){t[c-1]=Math.random()<.5?Math.random()*.1:.9+Math.random()*.1;rr[c-1]=.93;fade[c-1]=1.25;al[c-1]=BNG_LA[BNG_DRAW[b][0]]+(BNG_LA[BNG_DRAW[b][1]]-BNG_LA[BNG_DRAW[b][0]])*t[c-1];}}   // denser knuckle creases
    for(m=0;m<1000;m++)add(1,Math.floor(Math.random()*BNG_PALM_TRI.length));
    for(m=0;m<300;m++){add(2,0);fade[c-1]=Math.max(.05,1-t[c-1]*.92);al[c-1]=.04*Math.random();}
    for(b=0;b<BNG_WEB.length;b++)for(m=0;m<110;m++){add(3,b,.8,.22+.12*Math.random());}
    for(i=c;i<n;i++)add(0,Math.floor(Math.random()*BNG_DRAW.length));
    var g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(pos,3));g.setAttribute("aSeed",new THREE.BufferAttribute(seed,1));g.setAttribute("aFade",new THREE.BufferAttribute(fade,1));g.setAttribute("aAlong",new THREE.BufferAttribute(al,1));
    var mat=bngPtsMat(.058,0),pts=new THREE.Points(g,mat);pts.frustumCulled=false;pts.renderOrder=1003;grp.add(pts);
    // the 21 landmarks: bright dots that pulse in a wave wrist -> fingertip, brighter as the joint bends, with a soft halo layer
    var jp=new Float32Array(21*3),js=new Float32Array(21),jf=new Float32Array(21),ja=new Float32Array(21),j;for(j=0;j<21;j++){js[j]=.97;jf[j]=1;ja[j]=BNG_LA[j];}
    var jg=new THREE.BufferGeometry();jg.setAttribute("position",new THREE.BufferAttribute(jp,3));jg.setAttribute("aSeed",new THREE.BufferAttribute(js,1));jg.setAttribute("aFade",new THREE.BufferAttribute(jf,1));jg.setAttribute("aAlong",new THREE.BufferAttribute(ja,1));
    var jm=bngPtsMat(.05,1),jpts=new THREE.Points(jg,jm);jpts.frustumCulled=false;jpts.renderOrder=1004;grp.add(jpts);
    var hm=bngPtsMat(.2,1),hpts=new THREE.Points(jg,hm);hpts.frustumCulled=false;hpts.renderOrder=1002;grp.add(hpts);
    // thin moving beams: skeleton bones, palm outline, fingertip arcs, rays leaving the fingertips; light packets travel wrist -> tip
    var ed=[],E;BNG_BONES.forEach(function(bn,bi){ed.push({a:bn[0],b:bn[1],seg:6,kind:0,ph:Math.ceil(bn[1]/4)*1.1});});
    [[0,5],[5,9],[9,13],[13,17],[17,0]].forEach(function(p,pi){ed.push({a:p[0],b:p[1],seg:6,kind:1,ph:pi*1.3});});
    [[4,8],[8,12],[12,16],[16,20]].forEach(function(p,pi){ed.push({a:p[0],b:p[1],seg:12,kind:2,ph:pi*1.6});});
    [4,8,12,16,20].forEach(function(tp,pi){ed.push({a:tp-1,b:tp,seg:8,kind:3,ph:pi*1.2});});
    var vc=0;ed.forEach(function(e){vc+=e.seg*2;});
    var bp=new Float32Array(vc*3),bu=new Float32Array(vc),bk=new Float32Array(vc),bw=new Float32Array(vc),bq=new Float32Array(vc),vi=[],v=0;
    ed.forEach(function(e,ei){for(var s=0;s<e.seg;s++)for(var h=0;h<2;h++){var tt=(s+h)/e.seg;vi.push({e:ei,t:tt});bu[v]=e.kind===0?BNG_LA[e.a]+(BNG_LA[e.b]-BNG_LA[e.a])*tt:e.kind===3?tt:tt*.9;bk[v]=e.kind;bw[v]=e.kind===0?.12:e.kind===1?.4:.8;bq[v]=e.ph;v++;}});
    var bg=new THREE.BufferGeometry();bg.setAttribute("position",new THREE.BufferAttribute(bp,3));bg.setAttribute("aU",new THREE.BufferAttribute(bu,1));bg.setAttribute("aK",new THREE.BufferAttribute(bk,1));bg.setAttribute("aW",new THREE.BufferAttribute(bw,1));bg.setAttribute("aP",new THREE.BufferAttribute(bq,1));
    var bm=bngBeamMat(),bls=new THREE.LineSegments(bg,bm);bls.frustumCulled=false;bls.renderOrder=1005;grp.add(bls);
    // bokeh dust drifting around the hand
    var dp=new Float32Array(BNG_ND*3),ds=new Float32Array(BNG_ND),df=new Float32Array(BNG_ND),da=new Float32Array(BNG_ND),dr=[];
    for(j=0;j<BNG_ND;j++){ds[j]=Math.random();df[j]=.35+.5*Math.random();da[j]=Math.random();dr.push([Math.random(),Math.random(),Math.random(),Math.random()]);}
    var dg=new THREE.BufferGeometry();dg.setAttribute("position",new THREE.BufferAttribute(dp,3));dg.setAttribute("aSeed",new THREE.BufferAttribute(ds,1));dg.setAttribute("aFade",new THREE.BufferAttribute(df,1));dg.setAttribute("aAlong",new THREE.BufferAttribute(da,1));
    var dm=bngPtsMat(.2,0),dpts=new THREE.Points(dg,dm);dpts.frustumCulled=false;dpts.renderOrder=1001;grp.add(dpts);
    S.sk={pts:pts,mat:mat,pos:pos,k:k,ix:ix,t:t,an:an,rr:rr,w0:w0,w1:w1,jpts:jpts,jmat:jm,hpts:hpts,hmat:hm,jp:jp,jf:jf,bas:new Float32Array(17*16),
      bls:bls,bm:bm,ed:ed,vi:vi,bp:bp,bw:bw,dpts:dpts,dm:dm,dp:dp,dr:dr};}
  function bngSkin(S,V,Ls,nrm,tm,px){
    var K=S.sk,B=K.bas,P=K.pos,b,d,a,e,dx,dy,dz,len,ux,uy,uz,vx,vy,vz,q,o,nx=nrm.x,ny=nrm.y,nz=nrm.z;
    for(b=0;b<=BNG_DRAW.length;b++){
      if(b<BNG_DRAW.length){d=BNG_DRAW[b];a=V[d[0]];e=V[d[1]];dx=e.x-a.x;dy=e.y-a.y;dz=e.z-a.z;}
      else{a=V[0];e=V[9];dx=a.x-e.x;dy=a.y-e.y;dz=a.z-e.z;}
      len=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6;dx/=len;dy/=len;dz/=len;
      ux=dy*nz-dz*ny;uy=dz*nx-dx*nz;uz=dx*ny-dy*nx;q=Math.sqrt(ux*ux+uy*uy+uz*uz);
      if(q<1e-4){ux=dy;uy=-dx;uz=0;q=Math.sqrt(ux*ux+uy*uy)||1;}ux/=q;uy/=q;uz/=q;
      vx=dy*uz-dz*uy;vy=dz*ux-dx*uz;vz=dx*uy-dy*ux;
      o=b*16;B[o]=a.x;B[o+1]=a.y;B[o+2]=a.z;B[o+3]=dx;B[o+4]=dy;B[o+5]=dz;B[o+6]=ux;B[o+7]=uy;B[o+8]=uz;B[o+9]=vx;B[o+10]=vy;B[o+11]=vz;
      B[o+12]=b<BNG_DRAW.length?len:.9*Ls;B[o+13]=b<BNG_DRAW.length?BNG_DRAW[b][2]:.17;B[o+14]=b<BNG_DRAW.length?BNG_DRAW[b][3]:.15;}
    var n=BNG_NP,i,kd,ii,t,an,r,rad,cs,sn,sh,p3,tri,A,Bv,C,w0,w1,A1,B1,wb,tpr;
    for(i=0;i<n;i++){kd=K.k[i];ii=K.ix[i];t=K.t[i];p3=i*3;
      if(kd===1){tri=BNG_PALM_TRI[ii];A=V[tri[0]];Bv=V[tri[1]];C=V[tri[2]];w0=K.w0[i];w1=K.w1[i];sh=(t-.5)*.24*Ls;
        P[p3]=A.x+(Bv.x-A.x)*w0+(C.x-A.x)*w1+nx*sh;P[p3+1]=A.y+(Bv.y-A.y)*w0+(C.y-A.y)*w1+ny*sh;P[p3+2]=A.z+(Bv.z-A.z)*w0+(C.z-A.z)*w1+nz*sh;continue;}
      if(kd===3){wb=BNG_WEB[ii];A=V[wb[0]];Bv=V[wb[1]];A1=V[wb[2]];B1=V[wb[3]];w0=K.w0[i];w1=K.w1[i]*.5;sh=(t-.5)*.09*Ls;
        P[p3]=A.x+(Bv.x-A.x)*w0+((A1.x-A.x)*(1-w0)+(B1.x-Bv.x)*w0)*w1+nx*sh;P[p3+1]=A.y+(Bv.y-A.y)*w0+((A1.y-A.y)*(1-w0)+(B1.y-Bv.y)*w0)*w1+ny*sh;P[p3+2]=A.z+(Bv.z-A.z)*w0+((A1.z-A.z)*(1-w0)+(B1.z-Bv.z)*w0)*w1+nz*sh;continue;}
      b=kd===2?BNG_DRAW.length:ii;o=b*16;an=K.an[i];cs=Math.cos(an);sn=Math.sin(an)*.82;   // finger cross-section is flatter than round
      tpr=BNG_TIPB[b]&&t>.7?Math.sqrt(Math.max(.05,1-Math.pow((t-.7)/.3,2)*.8)):1;      // rounded fingertip cap
      rad=(B[o+13]+(B[o+14]-B[o+13])*t)*Ls*K.rr[i]*tpr*(1+.05*Math.sin(tm*1.7+K.an[i]*9));
      r=t*B[o+12];
      P[p3]=B[o]+B[o+3]*r+(B[o+6]*cs+B[o+9]*sn)*rad;P[p3+1]=B[o+1]+B[o+4]*r+(B[o+7]*cs+B[o+10]*sn)*rad;P[p3+2]=B[o+2]+B[o+5]*r+(B[o+8]*cs+B[o+11]*sn)*rad;}
    K.pts.geometry.attributes.position.needsUpdate=true;
    var jp=K.jp,jf=K.jf,j,pr,ch,bd,v1x,v1y,v1z,v2x,v2y,v2z,l1,l2;
    for(j=0;j<21;j++){jp[j*3]=V[j].x;jp[j*3+1]=V[j].y;jp[j*3+2]=V[j].z;
      pr=BNG_PAR[j];ch=BNG_CHD[j];bd=.3;   // joint flexion: angle between the incoming and outgoing bone, brighter as the finger bends
      if(pr>=0&&ch>=0){v1x=V[j].x-V[pr].x;v1y=V[j].y-V[pr].y;v1z=V[j].z-V[pr].z;v2x=V[ch].x-V[j].x;v2y=V[ch].y-V[j].y;v2z=V[ch].z-V[j].z;l1=Math.sqrt(v1x*v1x+v1y*v1y+v1z*v1z)||1;l2=Math.sqrt(v2x*v2x+v2y*v2y+v2z*v2z)||1;bd=Math.acos(Math.max(-1,Math.min(1,(v1x*v2x+v1y*v2y+v1z*v2z)/(l1*l2))));}
      jf[j]=.62+.95*Math.min(1,bd/1.1)+(j===0?.3:0);}
    K.jpts.geometry.attributes.position.needsUpdate=true;K.jpts.geometry.attributes.aFade.needsUpdate=true;
    // beams
    var bp=K.bp,bw=K.bw,vi=K.vi,ed=K.ed,ev,E,v,A2,B2,tt,bx,by,bz,sag,gap,wgt,dirx,diry,dirz,dl,ray;
    for(v=0;v<vi.length;v++){ev=vi[v];E=ed[ev.e];tt=ev.t;A2=V[E.a];B2=V[E.b];p3=v*3;
      if(E.kind===3){dirx=B2.x-A2.x;diry=B2.y-A2.y;dirz=B2.z-A2.z;dl=Math.sqrt(dirx*dirx+diry*diry+dirz*dirz)||1;ray=Ls*(.55+.3*Math.sin(tm*1.6+E.ph)+S.pa*.7+S.contact*.35);
        bp[p3]=B2.x+dirx/dl*tt*ray;bp[p3+1]=B2.y+diry/dl*tt*ray;bp[p3+2]=B2.z+dirz/dl*tt*ray;bw[v]=Math.pow(1-tt,1.6)*(.55+.45*S.on);}
      else if(E.kind===2){gap=Math.sqrt(Math.pow(A2.x-B2.x,2)+Math.pow(A2.y-B2.y,2)+Math.pow(A2.z-B2.z,2))/Ls;sag=Ls*(.16+.12*Math.sin(tm*2.1+E.ph))*Math.sin(tt*3.14159)*(1+(E.a===4?S.pa*1.4:0));
        bp[p3]=A2.x+(B2.x-A2.x)*tt+nx*sag;bp[p3+1]=A2.y+(B2.y-A2.y)*tt+ny*sag;bp[p3+2]=A2.z+(B2.z-A2.z)*tt+nz*sag;wgt=.25+.75*Math.max(0,Math.min(1,1-(gap-.18)/.9));bw[v]=wgt*Math.sin(tt*3.14159+.15);}
      else{bp[p3]=A2.x+(B2.x-A2.x)*tt;bp[p3+1]=A2.y+(B2.y-A2.y)*tt;bp[p3+2]=A2.z+(B2.z-A2.z)*tt;}}
    K.bls.geometry.attributes.position.needsUpdate=true;K.bls.geometry.attributes.aW.needsUpdate=true;
    // bokeh dust: slow orbit and upward drift about the palm centre
    var dp=K.dp,dr=K.dr,c9=V[9],rr2,an2,yy;
    for(j=0;j<BNG_ND;j++){rr2=Ls*(.9+1.8*dr[j][0]);an2=dr[j][1]*6.2832+tm*(.12+.25*dr[j][2])*(dr[j][3]>.5?1:-1);yy=((tm*.05*(.4+dr[j][3])+dr[j][2])%1);
      dp[j*3]=c9.x+Math.cos(an2)*rr2;dp[j*3+1]=c9.y+(yy-.45)*Ls*3.4;dp[j*3+2]=c9.z+Math.sin(an2)*rr2*.6;}
    K.dpts.geometry.attributes.position.needsUpdate=true;
    var boost=Math.min(1,S.contact*.6+S.pa*.55);
    K.mat.uniforms.uOp.value=S.on*.8;K.jmat.uniforms.uOp.value=S.on*.5;K.hmat.uniforms.uOp.value=S.on*.1;K.bm.uniforms.uOp.value=S.on*.32;K.dm.uniforms.uOp.value=S.on*.18;
    [K.mat,K.jmat,K.hmat,K.bm,K.dm].forEach(function(m){m.uniforms.uTime.value=tm;if(m.uniforms.uPx)m.uniforms.uPx.value=px;m.uniforms.uBoost.value=m===K.dm?0:boost;});}
  function bngInit(){
    if(BNG)return BNG;if(!GL_OK||!camera||!scene)return null;
    var Y=new THREE.Vector3(0,1,0),root=new THREE.Group();root.visible=false;camera.add(root);
    var mk=function(g,m,ro){var o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=ro||1000;root.add(o);return o;};
    var hands=[0,1,2,3].map(function(){
      var grp=new THREE.Group();grp.visible=false;root.add(grp);
      var matB=bngMat(),matT=bngMat(),matP=bngMat(),matJ=bngMat(),mm=function(g,m){var o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=1000;grp.add(o);return o;};
      matJ.uniforms.uAcc.value=1;matT.uniforms.uAcc.value=1;var S={grp:grp,matB:matB,matT:matT,matP:matP,matJ:matJ,on:0,active:false,t:0,ts:0,lm:null,kz:0,Lp:0,p:null,c:null,pin:false,pa:0,contact:0,
        f:[],bones:BNG_DRAW.map(function(d){return mm(new THREE.CylinderGeometry(d[3],d[2],1,12,1,false),matB);}),
        joints:BNG_JOINTS.map(function(){return mm(new THREE.SphereGeometry(1,14,10),matJ);}),
        tips:BNG_TIPS.map(function(){return mm(new THREE.SphereGeometry(.066,14,10),matT);}),
        wrist:mm(new THREE.SphereGeometry(1,16,12),matP),tn:{c:null,t:0,done:false}};
      for(var j=0;j<21;j++)S.f.push([{},{},{}]);
      // palm: 18 vertices, a domed slab (top fan, bottom fan, side strip); positions rewritten each sample
      var pg=new THREE.BufferGeometry();pg.setAttribute("position",new THREE.BufferAttribute(new Float32Array(18*3),3));var ix=[],R8=8,i;
      for(i=0;i<R8;i++){var j2=(i+1)%R8;ix.push(0,1+i,1+j2, 9,10+j2,10+i, 1+i,1+j2,10+i, 1+j2,10+j2,10+i);}
      pg.setIndex(ix);S.palm=mm(pg,matP);
      var ring=new THREE.Mesh(new THREE.RingGeometry(.86,1,48),new THREE.MeshBasicMaterial({color:new THREE.Color(BNG_TINT.b[0],BNG_TINT.b[1],BNG_TINT.b[2]),transparent:true,opacity:0,depthTest:false,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
      ring.frustumCulled=false;ring.renderOrder=1001;grp.add(ring);S.ring=ring;
      var spark=new THREE.Mesh(new THREE.CircleGeometry(1,20),new THREE.MeshBasicMaterial({color:new THREE.Color(BNG_TINT.c[0],BNG_TINT.c[1],BNG_TINT.c[2]),transparent:true,opacity:0,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending}));
      spark.frustumCulled=false;spark.renderOrder=1002;grp.add(spark);S.spark=spark;
      bngSkinInit(S,grp);S.V=[];for(j=0;j<21;j++)S.V.push(new THREE.Vector3());S.q=new THREE.Quaternion();S.tmp=new THREE.Vector3();S.tmp2=new THREE.Vector3();
      return S;});
    BNG={root:root,hands:hands,Y:Y,hid:false};return BNG;}
  // One Euro Filter, one axis (Casiez et al. 2012): minCutoff 1.2, beta .05, dCutoff 1.0
  function bngOne(f,x,dt,fast){
    var al=function(fc){var tau=1/(6.283185*fc);return 1/(1+tau/dt);};
    if(f.xh==null){f.xh=x;f.dxh=0;return x;}
    f.dxh+=al(1.0)*((x-f.xh)/dt-f.dxh);
    // v1.59 (Banna): Hamza's own hands (h.direct) are synthetic, noise-free landmarks: a high cutoff so the drawn fingertip is not left behind the point it was sent to
    f.xh+=al(fast?14+.4*Math.abs(f.dxh):.9+.05*Math.abs(f.dxh))*(x-f.xh);return f.xh;}   // v2 4.1 (25 Nov 2026): minCutoff 1.2 -> .9, steadier at rest
  function bngSample(S,h,now){
    var lm=h.landmarks,vw=(handVideo&&handVideo.videoWidth)||640,vh=(handVideo&&handVideo.videoHeight)||480,dt=Math.max(.008,Math.min(.1,(now-S.ts)/1000||.033));S.ts=now;
    var sp=[],j;for(j=0;j<21;j++)sp.push(h.direct?{x:(1-lm[j].x)*innerWidth,y:lm[j].y*innerHeight}:gloves.toScreen(lm[j]));
    var wl=h.world||h.worldLandmarks,useW=!!(wl&&wl.length>=21&&wl[0]&&wl[9]);   // worldLandmarks (metres) when the tracker passes them through
    var palmPx=Math.hypot(sp[9].x-sp[0].x,sp[9].y-sp[0].y),den=useW?Math.hypot(wl[9].x-wl[0].x,wl[9].y-wl[0].y):Math.hypot((lm[9].x-lm[0].x)*vw,(lm[9].y-lm[0].y)*vh);
    if(palmPx>8&&den>1e-4){var kz=palmPx/den;S.kz=S.kz?S.kz+(kz-S.kz)*.15:kz;}
    if(!S.kz)return;
    var p=[];for(j=0;j<21;j++){var zr=useW?-(wl[j].z-wl[0].z)*S.kz:-(lm[j].z-lm[0].z)*vw*S.kz,F=S.f[j];
      p.push([bngOne(F[0],sp[j].x,dt,h.direct),bngOne(F[1],sp[j].y,dt,h.direct),bngOne(F[2],zr,dt,h.direct)]);}
    // v2 4.1 (25 Nov 2026): soft dead zone. A joint that moves less than 2% of a palm length eases by (d/dz)^2, so a still hand stays still
    // and a real move passes through with no step. Hamza's synthetic hands (h.direct) skip it.
    if(!h.direct&&S.Lp>0){var dz=.02*S.Lp;if(!S.hold)S.hold=[];for(j=0;j<21;j++){var hp=S.hold[j];if(!hp){S.hold[j]=p[j].slice();continue;}
      var ddx=p[j][0]-hp[0],ddy=p[j][1]-hp[1],ddz=p[j][2]-hp[2],dd=Math.sqrt(ddx*ddx+ddy*ddy+ddz*ddz);if(dd<dz){var ks=(dd/dz)*(dd/dz);p[j]=[hp[0]+ddx*ks,hp[1]+ddy*ks,hp[2]+ddz*ks];}S.hold[j]=p[j].slice();}}
    var Lp=Math.sqrt(Math.pow(p[9][0]-p[0][0],2)+Math.pow(p[9][1]-p[0][1],2)+Math.pow(p[9][2]-p[0][2],2));if(Lp<6)return;
    S.Lp=S.Lp?S.Lp+(Lp-S.Lp)*.2:Lp;
    // v2 (Banna, 25 Nov 2026, Tarek: fingers twisting, collapsing, inverting, stretching): anatomical solve. Bone lengths locked, MCP/PIP/DIP flexion and splay clamped,
    // collapsed or degenerate bones fall back to the rest pose, then a quaternion SLERP on every bone direction. See bngSolve.
    var c=bngSolve(S,p,dt);
    S.c=c;
    // pinch: thumb tip (4) to index tip (8) over palm length (scale-free). Engage under .30 for 3 steady samples, release over .46 for 2 (hysteresis in distance AND time): no false clicks.
    var tp=Math.hypot(c[4][0]-c[8][0],c[4][1]-c[8][1],c[4][2]-c[8][2])/S.Lp;S.tp=tp;
    if(!S.pin){S.pc=tp<.30?(S.pc||0)+1:0;if(S.pc>=3){S.pin=true;S.pr=0;}}
    else{S.pr=tp>.46?(S.pr||0)+1:0;if(S.pr>=2){S.pin=false;S.pc=0;}}
    S.pa=Math.max(0,Math.min(1,1-(tp-.30)/.30));}
  /* ---- v2 anatomical hand solver ----
     Limits in degrees (typical adult ranges, ASSUMED, no measured subject): flexion toward the palm, hyperextension, splay (side to side). Tune here only. */
  var BNG_D=Math.PI/180;
  // [flexMax, extMax (backward), splayMax]; the hinge joints (PIP, DIP) get almost no splay
  var BNG_LIM={MCP:[95*BNG_D,20*BNG_D,26*BNG_D],PIP:[112*BNG_D,2*BNG_D,5*BNG_D],DIP:[85*BNG_D,6*BNG_D,5*BNG_D],T2:[62*BNG_D,10*BNG_D,28*BNG_D],T3:[78*BNG_D,8*BNG_D,8*BNG_D],T4:[82*BNG_D,10*BNG_D,8*BNG_D]};
  // finger chains: [palm bone child, proximal, middle, distal] and the limit key for each phalanx
  var BNG_CHAIN=[[5,6,7,8],[9,10,11,12],[13,14,15,16],[17,18,19,20]],BNG_CK=['MCP','PIP','DIP'];
  // rest pose (calibration): curl of each phalanx in a relaxed open hand, used when a bone collapses or tracking is lost. Radians.
  var BNG_REST=[6*BNG_D,8*BNG_D,5*BNG_D];
  function bngUnit(d){var l=Math.sqrt(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]);if(!(l>1e-9))return null;return [d[0]/l,d[1]/l,d[2]/l];}
  function bngDot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
  function bngCross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
  // clamp a child direction against its parent direction inside the hinge frame (parent axis, flex axis f toward the palm, splay axis u). Returns a unit vector.
  function bngClampDir(dc,dp,f,lim,collapsed,restFlex){
    var fo=bngCross(bngCross(dp,f),dp);fo=bngUnit(fo)||f;var u=bngCross(dp,fo);
    var a=bngDot(dc,dp),fl=bngDot(dc,fo),sp=bngDot(dc,u);
    var flex=Math.atan2(fl,a);   // signed flexion in the hinge plane, toward the palm positive, may pass 90 degrees
    var spl=Math.atan2(sp,Math.sqrt(a*a+fl*fl)+1e-6);   // splay out of that plane
    if(collapsed){flex=restFlex;spl=0;}
    flex=Math.max(-lim[1],Math.min(lim[0],flex));spl=Math.max(-lim[2],Math.min(lim[2],spl));
    var cf=Math.cos(flex),sf=Math.sin(flex),cs=Math.cos(spl),ss=Math.sin(spl);
    var o=[dp[0]*cf*cs+fo[0]*sf*cs+u[0]*ss,dp[1]*cf*cs+fo[1]*sf*cs+u[1]*ss,dp[2]*cf*cs+fo[2]*sf*cs+u[2]*ss];
    return bngUnit(o)||dp;}
  // cone clamp for the thumb joints that have no palm-sided hinge: the angle to the parent may not exceed max, so it can never fold backward onto itself
  function bngConeDir(dc,dp,max){var a=Math.acos(Math.max(-1,Math.min(1,bngDot(dc,dp))));if(a<=max)return dc;
    var perp=bngUnit([dc[0]-dp[0]*bngDot(dc,dp),dc[1]-dp[1]*bngDot(dc,dp),dc[2]-dp[2]*bngDot(dc,dp)]);if(!perp)return dp;var c1=Math.cos(max),s1=Math.sin(max);
    return [dp[0]*c1+perp[0]*s1,dp[1]*c1+perp[1]*s1,dp[2]*c1+perp[2]*s1];}
  function bngSolve(S,p,dt){
    var L=S.Lp,c=new Array(21),dir=new Array(21),j,k;
    c[0]=[p[0][0],p[0][1],p[0][2]];
    function rawDir(pa,ch){return bngUnit([p[ch][0]-p[pa][0],p[ch][1]-p[pa][1],p[ch][2]-p[pa][2]]);}
    function chk(pa,ch){var dx=p[ch][0]-p[pa][0],dy=p[ch][1]-p[pa][1],dz=p[ch][2]-p[pa][2];return Math.sqrt(dx*dx+dy*dy+dz*dz)<.3*BNG_LEN[ch]*L;}   // a bone seen at under 30% of its true length has collapsed (pointing at the camera / occluded)
    // 1) palm bones from the wrist: direction from the tracker, length locked. These form the rigid palm.
    var rest0=S.rd||(S.rd={});   // rest-pose palm directions, captured from the first good open-hand sample and reused
    [1,5,9,13,17].forEach(function(ch){var d=rawDir(0,ch);if(!d||chk(0,ch))d=rest0[ch]||d||[0,-1,0];
      if(!rest0[ch]&&d&&S.pa<.2)rest0[ch]=d.slice();dir[ch]=d;});
    // slerp helper below needs the previous directions
    var prev=S.dq||(S.dq={});
    function smooth(ch,d){var q=new THREE.Quaternion().setFromUnitVectors(BNG.Y,new THREE.Vector3(d[0],d[1],d[2]));var o=prev[ch];
      if(!o||S.fresh){prev[ch]=q;return d;}
      var sp=Math.min(1,o.angleTo(q)/.35),al=1-Math.exp(-dt*(S.hz?60:(14+34*sp)));   // still hand: strong smoothing; fast hand: follows at once (no lag)
      var an=o.angleTo(q);if(an*al>.7*dt/.033)al=.7*dt/.033/an;   // outlier guard: no bone turns more than ~40 degrees per frame
      o.slerp(q,al);var v=new THREE.Vector3(0,1,0).applyQuaternion(o);return [v.x,v.y,v.z];}
    [1,5,9,13,17].forEach(function(ch){var d=smooth(ch,dir[ch]);dir[ch]=d;var l=BNG_LEN[ch]*L;c[ch]=[c[0][0]+d[0]*l,c[0][1]+d[1]*l,c[0][2]+d[2]*l];});
    // palm frame: normal from the rebuilt knuckles, sign fixed by which side the fingers curl toward (majority of PIP flexion), hysteresis on the sign
    var e1=[c[5][0]-c[0][0],c[5][1]-c[0][1],c[5][2]-c[0][2]],e2=[c[17][0]-c[0][0],c[17][1]-c[0][1],c[17][2]-c[0][2]],nrm=bngUnit(bngCross(e1,e2))||[0,0,1];
    // curl sense: rotation of each finger's bones about the palm's lateral axis w (index side to little-finger side). Fingers curl toward the palm, so whichever way the majority rotates is the palm side.
    var wl=bngUnit([e2[0]-e1[0],e2[1]-e1[1],e2[2]-e1[2]])||[1,0,0],vote=0;
    BNG_CHAIN.forEach(function(ch){for(var q=0;q<3;q++){var d1=q?rawDir(ch[q-1],ch[q]):rawDir(0,ch[0]),d2=rawDir(ch[q],ch[q+1]);if(d1&&d2)vote-=bngDot(bngCross(d1,d2),wl);}});
    if(S.fs==null)S.fs=1;if(Math.abs(vote)>.35)S.fs=vote>0?1:-1;
    var f=[nrm[0]*S.fs,nrm[1]*S.fs,nrm[2]*S.fs];
    // 2) fingers: MCP (relative to the metacarpal 0->knuckle), PIP, DIP. Each bone: raw direction, clamp, smooth, place at locked length.
    BNG_CHAIN.forEach(function(ch){
      for(k=1;k<4;k++){var ch0=ch[k-1],cc=ch[k],dp=dir[ch0],dr=rawDir(ch0,cc),col=!dr||chk(ch0,cc);
        var lim=BNG_LIM[BNG_CK[k-1]],rf=BNG_REST[k-1];
        var fb=bngUnit(bngCross(dp,wl)),fh=fb?[fb[0]*S.fs,fb[1]*S.fs,fb[2]*S.fs]:f;   // hinge axis = the knuckle line, so flexion past 90 degrees keeps its sense
        var d=bngClampDir(dr||dp,dp,fh,lim,col,rf);
        // a joint can never exceed what the parent allows in total: DIP follows PIP (about 2/3 coupling) when the tracker is unsure
        d=smooth(cc,d);
        // clamp AFTER smoothing too, so the SLERP can never leave the anatomical range
        d=bngClampDir(d,dp,fh,lim,false,rf);dir[cc]=d;var l=BNG_LEN[cc]*L,pc=c[ch0];c[cc]=[pc[0]+d[0]*l,pc[1]+d[1]*l,pc[2]+d[2]*l];}});
    // 3) thumb: CMC 0->1 is free inside the palm cone; 1->2, 2->3, 3->4 hinge with flexion limits and a cone clamp so it never folds backward
    var th=[1,2,3,4],tl=[null,BNG_LIM.T2,BNG_LIM.T3,BNG_LIM.T4];
    for(k=1;k<4;k++){var a0=th[k-1],a1=th[k],dp2=dir[a0],dr2=rawDir(a0,a1),col2=!dr2||chk(a0,a1);
      var d2=dr2||dp2;if(col2)d2=[dp2[0]*.98+f[0]*.1,dp2[1]*.98+f[1]*.1,dp2[2]*.98+f[2]*.1],d2=bngUnit(d2)||dp2;
      d2=bngClampDir(d2,dp2,f,tl[k],false,0);d2=bngConeDir(d2,dp2,tl[k][0]);d2=smooth(a1,d2);d2=bngConeDir(d2,dp2,tl[k][0]);dir[a1]=d2;
      var l2=BNG_LEN[a1]*L,pc2=c[a0];c[a1]=[pc2[0]+d2[0]*l2,pc2[1]+d2[1]*l2,pc2[2]+d2[2]*l2];}
    S.fresh=false;
    return c;}
  function bngDraw(S,dt){
    var B=BNG,c=S.c,V=S.V,W=innerWidth,H=innerHeight,D=(bokeh&&bokeh.uniforms&&bokeh.uniforms.focus.value>3)?Math.min(60,bokeh.uniforms.focus.value):10,u=2*D*Math.tan(camera.fov*Math.PI/360)/H,L=S.Lp*u,j,k;
    for(j=0;j<21;j++)V[j].set((c[j][0]-W/2)*u,-(c[j][1]-H/2)*u,-D+c[j][2]*u);
    // Visual compact mode only: contract the rendered rig around its fingertip/pinch point.
    // S.c and bngScreen() remain unscaled, so pinch thresholds and raycast hit points stay unchanged.
    var visualScale=bngVisualScale(),anchor=S.pin?V[4].clone().add(V[8]).multiplyScalar(.5):V[8].clone();
    for(j=0;j<21;j++)V[j].sub(anchor).multiplyScalar(visualScale).add(anchor);
    var target=bngScreen(S,S.pin?null:8),rect=$("gl").getBoundingClientRect();
    var ray=new THREE.Vector3((target.x-rect.left)/rect.width*2-1,1-(target.y-rect.top)/rect.height*2,0.5).applyMatrix4(camera.projectionMatrixInverse);
    var correction=(S.hitPoint?camera.worldToLocal(S.hitPoint.clone()):ray.multiplyScalar(anchor.z/ray.z)).sub(anchor);
    for(j=0;j<21;j++)V[j].add(correction);
    // v1.57 (Wasla): where the index tip and the pinch midpoint are really DRAWN, in screen px (camera projection, so depth and view offset are included).
    // Hamza's pointing loop (26-hamza-control.js) steers on this, not on the input landmark, so the fingertip lands on the target.
    try{var tv8=V[8].clone().applyMatrix4(camera.projectionMatrix),tvm=V[4].clone().add(V[8]).multiplyScalar(.5).applyMatrix4(camera.projectionMatrix);
      S.tip8={x:rect.left+(tv8.x+1)/2*rect.width,y:rect.top+(1-tv8.y)/2*rect.height};S.tipMid={x:rect.left+(tvm.x+1)/2*rect.width,y:rect.top+(1-tvm.y)/2*rect.height};}catch(_){}
    // S4 rigged hands (36-bn-rig-hands.js): one skinned mesh draws the hand; the primitives and the particle skin stay hidden. ?hands=glove turns it off.
    var RIGD=false;try{RIGD=typeof rigHandsDraw==="function"&&rigHandsDraw(S,V);}catch(_){RIGD=false;}
    var hid0=function(m){m.visible=false;};
    if(RIGD){S.bones.forEach(hid0);S.joints.forEach(hid0);S.tips.forEach(hid0);S.wrist.visible=false;S.palm.visible=false;if(S.sk)["pts","jpts","hpts"].forEach(function(n){if(S.sk[n])S.sk[n].visible=false;});S.rigHid=true;var nrm=S.tmp.set(0,0,1);}
    else{if(S.rigHid){S.rigHid=false;if(typeof rigHandsHide==="function")rigHandsHide(S);S.joints.forEach(function(m){m.visible=true;});S.tips.forEach(function(m){m.visible=true;});S.wrist.visible=true;S.palm.visible=true;if(S.sk)["pts","jpts","hpts"].forEach(function(n){if(S.sk[n])S.sk[n].visible=true;});}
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
    S.palm.geometry.attributes.position.needsUpdate=true;S.palm.geometry.computeVertexNormals();}
    // pinch focus ring and spark between landmarks 4 and 8
    var mid=V[4].clone().add(V[8]).multiplyScalar(.5),gap=V[4].distanceTo(V[8]);
    S.ring.position.copy(mid);S.ring.scale.setScalar(Math.max(.05*L*visualScale,(gap*.5+.1*L*(1-S.pa))*visualScale));S.ring.material.opacity=S.on*S.pa*(S.pin?1:.55);
    S.spark.position.copy(mid);S.spark.scale.setScalar(.06*L*(1+S.pa)*visualScale);S.spark.material.opacity=S.on*(S.pin?.95:0);
    try{if(typeof grabTethers==="function"&&BNG)grabTethers(S,V,BNG.hands.indexOf(S));}catch(_){}   // grab: amber tethers from the fingertips to the held agent
    var uo=S.on*.93;S.matB.uniforms.uOp.value=uo;S.matT.uniforms.uOp.value=uo;S.matP.uniforms.uOp.value=uo;S.matJ.uniforms.uOp.value=uo;if(S.sk)S.sk.pts.visible=S.sk.jpts.visible=S.sk.hpts.visible=S.sk.bls.visible=S.sk.dpts.visible=BNG_PART;if(!RIGD&&BNG_PART)try{bngSkin(S,V,L*visualScale,nrm,performance.now()/1000,H/(2*Math.tan(camera.fov*Math.PI/360))*Math.min(2,window.devicePixelRatio||1));}catch(_){}
    var tmn=performance.now()/1000,kk=3/Math.max(.01,L*visualScale);[S.matB,S.matT,S.matP,S.matJ].forEach(function(m){m.uniforms.uTime.value=tmn;m.uniforms.uK.value=kk;});
    S.matJ.uniforms.uGlow.value=S.contact*.5+S.pa*.4;S.matB.uniforms.uGlow.value=S.contact*.5;S.matP.uniforms.uGlow.value=S.contact*.85;S.matT.uniforms.uGlow.value=Math.min(1,Math.max(S.contact*.95,S.pa));}
  function bnGloveUpdate(hs,dt){
    var B=bngInit();if(!B)return null;
    if(!B.hid){B.hid=true;try{var cv=document.getElementById("crbgl");if(cv)cv.style.display="none";}catch(_){}}
    if(GEL)GEL.forEach(function(E){E.d.style.display="none";});
    var touch=null,push=[],now=performance.now(),any=false,cam=gloves&&gloves.toScreen;
    B.hands.slice(0,2).forEach(function(S,i){var h=hs&&hs[i],ok=!!(h&&h.landmarks&&h.landmarks.length>=21&&cam),sc=ok?(h.score!=null?h.score:(h.confidence!=null?h.confidence:1)):0;ok=ok&&sc>=.5;
      if(ok){if(!S.active||now-S.t>350){S.f.forEach(function(F){F.forEach(function(a){a.xh=null;});});S.lm=null;S.hold=null;S.kz=0;S.Lp=0;S.ts=now-33;S.fresh=true;S.dq={};S.pin=false;S.pc=0;S.pr=0;S.hz=false;}
        if(h.landmarks!==S.lm){S.lm=h.landmarks;S.handLabel=h.handed;try{bngSample(S,h,now);}catch(e){}}S.active=true;S.t=now;S.on=Math.min(1,S.on+dt/.2);}
      else{S.active=false;S.on=Math.max(0,S.on-dt/.2);}   // confidence lost: fade out over 200 ms, never snap or freeze
      if(S.on<=0||!S.c){S.grp.visible=false;S.tn.c=null;S.contact+=(0-S.contact)*Math.min(1,dt*8);return;}
      any=true;S.grp.visible=true;
      // contact: the index fingertip (or the pinch point) over an agent brightens the rim; hold .8 s opens its card (same rule as the CRB glove)
      var tip=bngScreen(S,S.pin?null:8),hit=null;S.hitPoint=null;
      if(ok){canvasPointer(tip.x,tip.y);raycaster.setFromCamera(mouse,camera);
        var rayHit=raycaster.intersectObjects(pickables,false)[0],envHit=envPickAt(raycaster);
        if(rayHit&&(!envHit||rayHit.distance<=envHit.distance)){hit=rayHit.object.userData.code||null;S.hitPoint=rayHit.point;}
        else if(envHit)S.hitPoint=raycaster.ray.at(envHit.distance,new THREE.Vector3());
        var rect=$("gl").getBoundingClientRect();
        Object.keys(nodes).forEach(function(k){var n=nodes[k],obj=n.group||(n.core&&coreGroup);if(!obj)return;obj.getWorldPosition(LV);LV.project(camera);
          var x=rect.left+(LV.x+1)/2*rect.width,y=rect.top+(1-LV.y)/2*rect.height;
          if(h.g&&h.g.name==="open"&&Math.hypot(x-S.c[9][0],y-S.c[9][1])<Math.max(120,S.Lp*1.5))push.push(k);});
        var T2=S.tn;if(hit!==T2.c){T2.c=hit;T2.t=0;T2.done=false;}else T2.t+=dt;if(hit&&!touch)touch=hit;
        if(hit&&!T2.done&&T2.t>=.8&&!S.pin){T2.done=true;if(mode==="tour")stopTour();openCard(hit,"focus");gest(L("opened ","فتحت ")+nodes[hit].agent.name);}}
      S.contact+=((hit||(typeof grabHeld==="function"&&grabHeld(i))?1:0)-S.contact)*Math.min(1,dt*10);
      try{bngDraw(S,dt);}catch(e){S.grp.visible=false;}});
    B.root.visible=any||B.hands[2].grp.visible||B.hands[3].grp.visible;
    return {touch:touch,push:push};}
  /* Hamza's two hands (slots 2 and 3): fed 21 landmarks each (x,y,z in mirrored camera space, h.direct) through the same One Euro filter, rigid bones and
     particle skin as Tarek's camera hands. list = [right, left] or null to fade out. Returns true while either hand is still visible. */
  function bnHamzaUpdate(list,dt){
    var B=bngInit();if(!B)return false;var now=performance.now(),vis=false;
    [2,3].forEach(function(si,i){var S=B.hands[si],h=list&&list[i],ok=!!(h&&h.landmarks&&h.landmarks.length>=21);
      if(ok){if(!S.active||now-S.t>350){S.f.forEach(function(F){F.forEach(function(a){a.xh=null;});});S.lm=null;S.hold=null;S.kz=0;S.Lp=0;S.ts=now-33;S.fresh=true;S.dq={};S.pin=false;S.pc=0;S.pr=0;}
        if(h.landmarks!==S.lm){S.lm=h.landmarks;S.hz=true;try{bngSample(S,h,now);}catch(e){}}S.active=true;S.t=now;S.on=Math.min(1,S.on+dt/.25);}
      else{S.active=false;S.on=Math.max(0,S.on-dt/.35);}
      if(S.on<=0||!S.c){S.grp.visible=false;return;}
      vis=true;S.grp.visible=true;S.contact+=((h&&h.contact?1:0)-S.contact)*Math.min(1,dt*10);try{bngDraw(S,dt);}catch(e){S.grp.visible=false;}});
    B.root.visible=vis||B.hands[0].grp.visible||B.hands[1].grp.visible;return vis;}
  function bnHamzaTip(pose){var B=BNG,S=B&&B.hands[2];if(!S||S.on<.6||!S.tip8)return null;return pose==="pinch"?S.tipMid:S.tip8;}   // v1.57: the drawn fingertip of Hamza's right hand, screen px
  function bnGloveTip(i){var S=BNG&&BNG.hands[i];return S&&S.active&&S.c?bngScreen(S,S.pin?null:8):null;}
  /* v1.58 (Banna): read-only probe for tests: per slot (0-1 Tarek's camera hands, 2-3 Hamza's hands) whether the 21-point rig is live and drawn, and what it draws. 42 points = 2 hands x 21. */
  window.__bngState=function(){var B=BNG;if(!B)return null;return {slots:B.hands.map(function(S,i){var k=S.sk;return {slot:i,on:+S.on.toFixed(2),visible:!!S.grp.visible,pts:S.c?S.c.length:0,skinPoints:k?k.pts.geometry.attributes.position.count:0,
      skinVisible:!!(k&&k.pts.visible),bonesVisible:S.bones.filter(function(m){return m.visible;}).length,skinOp:k?+k.mat.uniforms.uOp.value.toFixed(2):0,tip8:S.tip8||null};}),rootVisible:B.root.visible};};
  function bngScreen(S,j){if(j==null)return {x:(S.c[4][0]+S.c[8][0])/2,y:(S.c[4][1]+S.c[8][1])/2};return {x:S.c[j][0],y:S.c[j][1]};}
