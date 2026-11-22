  /* ================= CERRBRO GLOVES: Tarek's glove renders (v1.49 ember particle-dust skin, ref pasted-mwq1e4eg; originals in workspace/WS_gloves/backup-chrome), one fixed size, fingertip-led ================= */
  // Each pose is one of the approved renders. The glove keeps one size, tilts with the wrist, mirrors for the other hand,
  // and is placed so its index fingertip (or pinch point) sits exactly on the point you aim at, with the glove below it.
  var GPOSE={open:{f:"right-open",ax:322,ay:130},point:{f:"right-point",ax:413,ay:55},pinch:{f:"right-pinch",ax:265,ay:250},
    pinchL:{f:"left-pinch",ax:785,ay:270},release:{f:"right-release",ax:392,ay:80}};
  var GW=1024,GH=1535,GEL=null;
  function gloveEls(){if(GEL)return GEL;GEL=[0,1].map(function(){var d=document.createElement("div");d.className="cglove";var im=document.createElement("img");im.alt="";im.draggable=false;d.append(im);document.body.append(d);return {d:d,im:im,x:0,y:0,a:0,pose:"",on:0};});
    Object.keys(GPOSE).forEach(function(k){var i=new Image();i.src="assets/gloves/"+GPOSE[k].f+".webp";});return GEL;}
  function poseOf(name){return name==="pinch"?"pinch":name==="point"?"point":name==="open"?"open":"release";}
  /* v1.10 gloves: the CRB_NJR_26 hand (liquid glass, cobalt/amber rim, craft miniatures, fingertip reticle, activation pulse).
     The approved chrome renders stay as the fallback if this cannot start. */
  var CRB=null,crbTouch=[{c:null,t:0},{c:null,t:0}],crbLast=null;
  function crbGloves(){if(CRB!==null)return CRB;CRB=false;try{var GMK=(typeof wsgGloveMake==="function"?{make:wsgGloveMake}:null)||window.BNGloves||(window.CRBGloves&&GL_OK?window.CRBGloves:null);if(GMK){var cv=document.createElement("canvas");cv.id="crbgl";document.body.append(cv);CRB=GMK.make(cv);
      if(typeof CRB.clear!=="function")CRB.clear=function(){try{var c2=cv.getContext("2d");c2.setTransform(1,0,0,1,0,0);c2.clearRect(0,0,cv.width,cv.height);}catch(e){}};   // v1.47 (Banna): the spatial rig (34-spatial-glove.js) has no clear(); 17-hands.js calls it when the camera goes off
      if(CRB.pinching&&!CRB.tip)CRB.tip=function(){return null;};addEventListener("resize",function(){CRB&&CRB.resize();});}}catch(e){CRB=false;}return CRB;}
  function updateGlovesCRB(hs,dt){
    var G2=crbGloves(),touch=null,push=[],fb=[];if(!G2)return null;
    if(typeof gloves!=="undefined"&&gloves&&gloves.toScreen)G2.map=function(p){return gloves.toScreen(p);};   // v1.43: BN glove maps landmarks with the same camera-to-screen function the old glove used
    (hs||[]).slice(0,2).forEach(function(h,i){var tp=G2.tip(i);if(!tp){fb.push(null);return;}var best=56,hit=null,pc=null;
      Object.keys(nodes).forEach(function(c){var n=nodes[c],obj=n.group||(n.core&&coreGroup);if(!obj)return;obj.getWorldPosition(LV);LV.project(camera);
        var x=(LV.x+1)/2*innerWidth,y=(1-LV.y)/2*innerHeight,d=Math.hypot(x-tp.x,y-tp.y);if(d<best){best=d;hit=c;}
        if(h.g&&h.g.name==="open"&&Math.hypot(x-tp.x,y-(tp.y+90))<120)push.push(c);});
      var T2=crbTouch[i],pin=G2.pinching(i);if(hit!==T2.c){T2.c=hit;T2.t=0;T2.done=false;}else T2.t+=dt;if(hit&&!touch)touch=hit;
      // hold the fingertip on an agent until the gold arc fills (0.8 s): its card opens. Pinch stays for rotate and move.
      if(hit&&!T2.done&&T2.t>=.8&&!pin){T2.done=true;if(mode==="tour")stopTour();openCard(hit,"focus");gest(L("opened ","فتحت ")+nodes[hit].agent.name);}
      T2.pin=pin;
      fb.push(hit?{phase:pin?"activate":(T2.done?"ready":(T2.t>.2?"ready":"aim")),progress:T2.done?1:Math.min(1,T2.t/.8)}:null);});
    var fresh=hs!==crbLast;crbLast=hs;G2.draw(fresh?(hs||[]):null,handVideo,dt,fb);
    return {touch:touch,push:push};
  }
  function updateGloves(hs,dt){
    if(!/[?&]gloves=(canvas|crb|chrome)/.test(location.search)){var bnGR=null;try{bnGR=bnGloveUpdate(hs,dt);}catch(_){bnGR=null;}if(bnGR)return bnGR;}   // v1.48: the 3D obsidian-glass Fresnel rig (36-bn-gloves.js) is first; ?gloves=canvas keeps the v1.43 canvas rig (12b-bn-glove.js), which is also the fallback if the 3D rig cannot start
    if((typeof wsgGloveMake==="function"||window.BNGloves||window.CRBGloves)&&crbGloves()){if(GEL)GEL.forEach(function(E){E.d.style.display="none";});return updateGlovesCRB(hs,dt);}
    var els=gloveEls(),Hfull=Math.round(Math.max(150,Math.min(300,innerHeight*(innerWidth<640?.22:.27)))),H=Math.round(Hfull*.35),k=H/GH,touch=null,push=[];
    els.forEach(function(E,i){var h=hs&&hs[i];
      if(!h||!gloves||!gloves.toScreen){E.on=Math.max(0,E.on-dt*5);E.d.style.opacity=E.on.toFixed(2);if(E.on<=0)E.d.style.display="none";return;}
      var S=function(j){return gloves.toScreen(h.landmarks[j]);},w=S(0),m=S(9),t=S(4),ix=S(8),pk=S(17);
      // which side the thumb is on decides the mirror: thumb left of the wrist-to-knuckle line = the renders as drawn
      var axx=m.x-w.x,axy=m.y-w.y,thumbLeft=(axx*(t.y-w.y)-axy*(t.x-w.x))<0;
      var pose=poseOf(h.g.name),P=GPOSE[pose],mir=!thumbLeft;if(pose==="pinch"&&mir){P=GPOSE.pinchL;mir=false;}
      var tx=pose==="pinch"?(t.x+ix.x)/2:ix.x,ty=pose==="pinch"?(t.y+ix.y)/2:ix.y;
      var ang=Math.atan2(axx,-axy);ang=Math.max(-1.1,Math.min(1.1,ang));
      var s=E.on>0?Math.min(1,dt*14):1;E.x+=(tx-E.x)*s;E.y+=(ty-E.y)*s;E.a+=(ang-E.a)*Math.min(1,dt*10);
      if(E.pose!==P.f){E.pose=P.f;E.im.src="assets/gloves/"+P.f+".webp";}
      var ax=(mir?GW-P.ax:P.ax)*k,ay=P.ay*k;
      E.d.style.display="block";E.on=Math.min(1,E.on+dt*6);E.d.style.opacity=E.on.toFixed(2);
      E.d.style.width=Math.round(GW*k)+"px";E.d.style.height=H+"px";E.d.style.transformOrigin=ax+"px "+ay+"px";
      E.d.style.transform="translate("+(E.x-ax).toFixed(1)+"px,"+(E.y-ay).toFixed(1)+"px) rotate("+E.a.toFixed(3)+"rad)"+(mir?" scaleX(-1)":"");
      E.d.classList.toggle("pinching",pose==="pinch");
      // touch: the glove's fingertip on an agent lights it; an open glove pushes nearby agents back
      var best=56,pc={x:E.x,y:E.y+Hfull*.45};
      Object.keys(nodes).forEach(function(c){var n=nodes[c];if(!n.group)return;n.group.getWorldPosition(LV);LV.project(camera);
        var x=(LV.x+1)/2*innerWidth,y=(1-LV.y)/2*innerHeight,d=Math.hypot(x-E.x,y-E.y);if(d<best){best=d;touch=c;}
        if(pose==="open"&&Math.hypot(x-pc.x,y-pc.y)<H*.45)push.push(c);});
    });
    return {touch:touch,push:push};
  }
