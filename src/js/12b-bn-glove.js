  /* ================= v1.43 BN GLOVE: anatomical obsidian-glass hand (Banna, 19 Nov 2026, Tarek's standing order) =================
     Same interface as CRBGloves.make(canvas): resize(), clear(), draw(hands, video, dt, fb), tip(i), pinching(i). 12-gloves.js prefers this module and
     falls back to CRBGloves, then to the chrome renders, if it cannot start.
     What it does:
       1. One Euro filter on every landmark axis (minCutoff 1.2, beta .05, dCutoff 1.0), run once per tracker frame, so a still hand has no micro-jitter
          and a fast hand has no lag.
       2. Rigid bone lengths: every bone (wrist, CMC, MCP, PIP, DIP, tip) is re-projected to a self-calibrated length (palm-relative, held within 10% of a
          slow running average), so fingers bend at the joints and never stretch or collapse. NOTE: the tracker only hands the stage the 21 image
          landmarks (x, y, z), not MediaPipe worldLandmarks, so the lengths are calibrated from the hand itself, not read from metric world space.
       3. Tapered phalanges, round knuckle joints and a contoured palm, drawn far-to-near by depth.
       4. Obsidian core with an ice rim and a cyan accent at the joints and tips. This is a 2D-canvas emulation of a Fresnel rim (rim underlay + dark
          core + a lighter sheen line); it is not a GLSL shader.
       5. Pinch feedback: a focus ring tightens between landmarks 4 and 8 as they close, a spark when pinched (engage < .28 palm lengths, release > .38).
          fb (from updateGlovesCRB) brightens the rim and draws the hold arc when a fingertip is on an agent node.
       6. Opacity fades to 0 over 200 ms when the hand is lost or the tracker goes quiet for 250 ms.
     Palette: ice cyan 94,225,255 and ice 180,221,255 only. Nothing here approves, sends or publishes. */
  window.BNGloves=(function(){
    var CH=[[0,1,2,3,4],[0,5,6,7,8],[0,9,10,11,12],[0,13,14,15,16],[0,17,18,19,20]];
    var RAD=[[0,.115,.1,.088,.072],[0,.095,.085,.075,.064],[0,.098,.088,.078,.066],[0,.092,.082,.072,.061],[0,.082,.073,.065,.055]];
    var MINC=1.2,BETA=.05,DC=1.0,RM=!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches);
    var DARK="rgba(10,14,22,.92)";
    function al(c,dt){var tau=1/(6.2831853*c);return 1/(1+tau/dt);}
    function mkF(){return {x:0,dx:0,on:false};}
    function oe(f,x,dt){if(!f.on){f.on=true;f.x=x;f.dx=0;return x;}var d=(x-f.x)/dt;f.dx+=al(DC,dt)*(d-f.dx);f.x+=al(MINC+BETA*Math.abs(f.dx),dt)*(x-f.x);return f.x;}
    function newHand(){var h={f:[],p:[],ref:[],op:0,pin:false,pk:0,fb:0,prog:0,vis:false,lt:0,ps:100,pd:1};
      for(var i=0;i<21;i++){h.f.push([mkF(),mkF(),mkF()]);h.p.push({x:0,y:0,z:0});h.ref.push(0);}return h;}
    function resetF(h){for(var i=0;i<21;i++){for(var k=0;k<3;k++)h.f[i][k].on=false;h.ref[i]=0;}h.pin=false;h.pk=0;}
    function d3(a,b){var x=a.x-b.x,y=a.y-b.y,z=a.z-b.z;return Math.sqrt(x*x+y*y+z*z);}
    function make(cv){
      var cx=cv.getContext("2d"),dpr=1,W=0,H=0,hs=[newHand(),newHand()],lastFresh=0,api={map:null};
      function resize(){dpr=Math.min(window.devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
        cv.style.cssText="position:fixed;left:0;top:0;width:100%;height:100%;z-index:20;pointer-events:none";}
      function scr(p){var s=null;if(api.map){try{s=api.map(p);}catch(e){s=null;}}return (s&&isFinite(s.x)&&isFinite(s.y))?s:{x:(1-p.x)*W,y:p.y*H};}
      function ingest(h,lm,now){
        var dt=h.lt?Math.max(.008,Math.min(.1,(now-h.lt)/1000)):1/30;if(!h.vis)resetF(h);h.lt=now;h.vis=true;
        var raw=[],i,s;
        for(i=0;i<21;i++){s=scr(lm[i]);raw.push({x:oe(h.f[i][0],s.x,dt),y:oe(h.f[i][1],s.y,dt),z:oe(h.f[i][2],-(lm[i].z||0)*W,dt)});}
        var ps=Math.max(24,d3(raw[0],raw[9]));h.ps=ps;
        var out=h.p;out[0]={x:raw[0].x,y:raw[0].y,z:raw[0].z};
        for(var c=0;c<CH.length;c++){var ch=CH[c];
          for(var k=1;k<ch.length;k++){var a=out[ch[k-1]],b=raw[ch[k]],vx=b.x-a.x,vy=b.y-a.y,vz=b.z-a.z,len=Math.sqrt(vx*vx+vy*vy+vz*vz)||1e-6,ratio=len/ps,r0=h.ref[ch[k]];
            if(!r0){r0=h.ref[ch[k]]=ratio;}
            var rc=Math.max(r0*.9,Math.min(r0*1.1,ratio));h.ref[ch[k]]=r0+(rc-r0)*.04;
            var L=rc*ps/len;out[ch[k]]={x:a.x+vx*L,y:a.y+vy*L,z:a.z+vz*L};}}
        var pd=d3(out[4],out[8])/ps;h.pd=pd;if(h.pin){if(pd>.38)h.pin=false;}else if(pd<.28)h.pin=true;
      }
      function shape(a,b,r0,r1,fill,e){var dx=b.x-a.x,dy=b.y-a.y,L=Math.sqrt(dx*dx+dy*dy)||1,nx=-dy/L,ny=dx/L;r0+=e;r1+=e;cx.fillStyle=fill;
        cx.beginPath();cx.moveTo(a.x+nx*r0,a.y+ny*r0);cx.lineTo(b.x+nx*r1,b.y+ny*r1);cx.lineTo(b.x-nx*r1,b.y-ny*r1);cx.lineTo(a.x-nx*r0,a.y-ny*r0);cx.closePath();cx.fill();
        cx.beginPath();cx.arc(a.x,a.y,r0*1.03,0,6.2832);cx.fill();cx.beginPath();cx.arc(b.x,b.y,r1*1.1,0,6.2832);cx.fill();}
      function drawHand(h,now){
        if(h.op<=.01)return;var p=h.p,ps=h.ps,e=1.5+1.5*h.fb+.8*h.pk,ra=Math.min(1,.6+.3*h.fb+.25*h.pk);
        var ICE="rgba(180,221,255,"+ra.toFixed(2)+")",CYN="rgba(94,225,255,"+Math.min(1,ra+.15).toFixed(2)+")",i,c,k;
        cx.save();cx.globalAlpha=h.op;cx.lineJoin="round";cx.lineCap="round";
        // Compact visual transform only. Keep h.p and tip()/pinch thresholds on their original landmarks.
        var compact=.35;
        var anchor=(h.pin||h.pk>.6)?{x:(p[4].x+p[8].x)/2,y:(p[4].y+p[8].y)/2}:p[8];
        cx.translate(anchor.x,anchor.y);cx.scale(compact,compact);cx.translate(-anchor.x,-anchor.y);
        // palm: contoured volume from the wrist, thumb base and the four knuckles
        var pp=[0,1,5,9,13,17];function palm(){cx.beginPath();cx.moveTo(p[pp[0]].x,p[pp[0]].y);for(i=1;i<pp.length;i++)cx.lineTo(p[pp[i]].x,p[pp[i]].y);cx.closePath();}
        cx.fillStyle=ICE;cx.strokeStyle=ICE;cx.lineWidth=.2*ps+2*e;palm();cx.fill();cx.stroke();
        cx.fillStyle=DARK;cx.strokeStyle=DARK;cx.lineWidth=.2*ps;palm();cx.fill();cx.stroke();
        // fingers, far to near
        var order=[0,1,2,3,4].sort(function(a,b){return (p[CH[a][4]].z+p[CH[a][2]].z)-(p[CH[b][4]].z+p[CH[b][2]].z);});
        for(var oi=0;oi<order.length;oi++){c=order[oi];var ch=CH[c],R=RAD[c];
          for(k=2;k<=4;k++){shape(p[ch[k-1]],p[ch[k]],R[k-1]*ps,R[k]*ps,k===4?CYN:ICE,e);shape(p[ch[k-1]],p[ch[k]],R[k-1]*ps,R[k]*ps,DARK,0);}}
        // sheen along one side of each phalanx (the lighter glass edge), then cyan joint accents
        cx.globalCompositeOperation="lighter";
        for(c=0;c<5;c++){var cc=CH[c],RR=RAD[c];for(k=2;k<=4;k++){var a=p[cc[k-1]],b=p[cc[k]],dx=b.x-a.x,dy=b.y-a.y,L=Math.sqrt(dx*dx+dy*dy)||1,nx=-dy/L,ny=dx/L,o0=RR[k-1]*ps*.45,o1=RR[k]*ps*.45;
          cx.strokeStyle="rgba(180,221,255,"+(.13+.1*h.fb).toFixed(3)+")";cx.lineWidth=Math.max(1.2,RR[k]*ps*.3);cx.beginPath();cx.moveTo(a.x+nx*o0,a.y+ny*o0);cx.lineTo(b.x+nx*o1,b.y+ny*o1);cx.stroke();}}
        cx.fillStyle="rgba(94,225,255,"+(.45+.35*h.fb).toFixed(2)+")";
        for(c=0;c<5;c++)for(k=2;k<=4;k++){var j=p[CH[c][k-1]];cx.beginPath();cx.arc(j.x,j.y,Math.max(1.6,ps*.014),0,6.2832);cx.fill();}
        if(h.fb>.02){var pc={x:(p[0].x+p[5].x+p[9].x+p[13].x+p[17].x)/5,y:(p[0].y+p[5].y+p[9].y+p[13].y+p[17].y)/5},g=cx.createRadialGradient(pc.x,pc.y,0,pc.x,pc.y,ps*.6);
          g.addColorStop(0,"rgba(94,225,255,"+(.2*h.fb).toFixed(3)+")");g.addColorStop(1,"rgba(94,225,255,0)");cx.fillStyle=g;cx.beginPath();cx.arc(pc.x,pc.y,ps*.6,0,6.2832);cx.fill();}
        cx.globalCompositeOperation="source-over";
        // pinch: a focus ring that tightens between landmarks 4 and 8, a spark at contact
        var t4=p[4],t8=p[8],mx=(t4.x+t8.x)/2,my=(t4.y+t8.y)/2;
        if(h.pk>.02){var rr=ps*(.06+.26*(1-h.pk));cx.shadowColor="rgba(94,225,255,.9)";cx.shadowBlur=10+8*h.pk;cx.strokeStyle="rgba(94,225,255,"+(.2+.75*h.pk).toFixed(2)+")";cx.lineWidth=1.6+1.4*h.pk;
          cx.beginPath();cx.arc(mx,my,rr,0,6.2832);cx.stroke();
          if(h.pin){cx.fillStyle="rgba(230,246,255,.95)";cx.beginPath();cx.arc(mx,my,Math.max(2.4,ps*.03),0,6.2832);cx.fill();
            var rot=RM?0:now/900;cx.lineWidth=1.4;for(i=0;i<6;i++){var an=rot+i*1.0472,r1=rr*1.3,r2=rr*1.9;cx.beginPath();cx.moveTo(mx+Math.cos(an)*r1,my+Math.sin(an)*r1);cx.lineTo(mx+Math.cos(an)*r2,my+Math.sin(an)*r2);cx.stroke();}}
          cx.shadowBlur=0;}
        // fingertip rings, brighter on proximity; the hold arc while the index tip rests on an agent
        cx.lineWidth=1.4;[4,8].forEach(function(t){var q=p[t];cx.strokeStyle="rgba(94,225,255,"+(.28+.5*Math.max(h.pk,h.fb)).toFixed(2)+")";cx.beginPath();cx.arc(q.x,q.y,RAD[t===4?0:1][4]*ps*1.7,0,6.2832);cx.stroke();});
        if(h.prog>.01&&h.fb>.02){cx.strokeStyle="rgba(94,225,255,.95)";cx.lineWidth=2.4;cx.beginPath();cx.arc(t8.x,t8.y,RAD[1][4]*ps*2.4,-1.5708,-1.5708+6.2832*Math.min(1,h.prog));cx.stroke();}
        cx.restore();
      }
      function clear(){hs.forEach(function(h){h.vis=false;h.op=0;resetF(h);h.lt=0;});if(W)cx.clearRect(0,0,cv.width,cv.height);}
      function draw(hands,video,dt,fb){
        var now=performance.now();if(!W)resize();
        if(!hands&&!(dt>0)){clear();return;}
        dt=(dt>0&&dt<.25)?dt:1/60;
        if(hands){lastFresh=now;for(var i=0;i<2;i++){if(hands[i]&&hands[i].landmarks&&hands[i].landmarks.length>=21)ingest(hs[i],hands[i].landmarks,now);else hs[i].vis=false;}}
        else if(now-lastFresh>250){hs[0].vis=false;hs[1].vis=false;}
        cx.setTransform(dpr,0,0,dpr,0,0);cx.clearRect(0,0,W,H);
        for(var j=0;j<2;j++){var h=hs[j],f=fb&&fb[j],tg=f?({aim:.45,ready:.8,activate:1}[f.phase]||.45):0;
          h.op=h.vis?Math.min(1,h.op+dt/.12):Math.max(0,h.op-dt/.2);   // 200 ms fade out when tracking is lost
          if(h.op<=0&&!h.vis&&h.lt){resetF(h);h.lt=0;}
          var pt=h.vis?Math.max(0,Math.min(1,(.75-h.pd)/(.75-.28))):0;h.pk+=(pt-h.pk)*Math.min(1,dt*14);
          h.fb+=(tg-h.fb)*Math.min(1,dt*10);h.prog=f&&f.progress?f.progress:0;
          drawHand(h,now);}
      }
      function tip(i){var h=hs[i];if(!h||h.op<.05)return null;var q=(h.pin||h.pk>.6)?{x:(h.p[4].x+h.p[8].x)/2,y:(h.p[4].y+h.p[8].y)/2}:h.p[8];return {x:q.x,y:q.y};}
      function pinching(i){var h=hs[i];return !!(h&&h.pin&&h.op>.3);}
      api.resize=resize;api.clear=clear;api.draw=draw;api.tip=tip;api.pinching=pinching;resize();return api;
    }
    return {make:make};
  })();
