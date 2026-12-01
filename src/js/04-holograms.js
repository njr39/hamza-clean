  /* ================= HOLOGRAMS: each agent projects the kind of work it makes ================= */
  var KIND={BL:"bars",DW:"bars",HS:"line",BI:"line",BN:"code",WS:"code",KT:"text",ZB:"text",AM:"text",EG:"frames",MU:"frames",
            RS:"grid",HR:"wave",SM:"wave",GD:"check",DR:"tiles",MN:"tiles",FK:"idea",MZ:"grid",PP:"idea"};
  function box(w,h,d,m){return new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);}
  function plane(w,h,m){return new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);}
  function frameLines(w,h,m){var g=new THREE.EdgesGeometry(new THREE.PlaneGeometry(w,h));return new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0x5ee1ff,transparent:true,opacity:.8,blending:THREE.AdditiveBlending}));}
  function makeHolo(code){
    var kind=KIND[code]||"bars",g=new THREE.Group(),m=holoMaterial(0x5ee1ff),parts=[],upd;
    var base=new THREE.Mesh(new THREE.RingGeometry(.5,.56,40),m);base.rotation.x=-Math.PI/2;base.position.y=-.62;g.add(base);
    if(kind==="bars"){for(var i=0;i<5;i++){var b=box(.16,1,.16,m);b.position.x=(i-2)*.24;g.add(b);parts.push(b);}
      upd=function(t,sp){parts.forEach(function(b,i){var h=.25+.75*(.5+.5*Math.sin(t*sp*1.4+i*1.3));b.scale.y=h;b.position.y=-.55+h/2;});};}
    else if(kind==="line"){var pts=[];for(var j=0;j<9;j++)pts.push(new THREE.Vector3(-.6+j*.15,0,0));var lg=new THREE.BufferGeometry().setFromPoints(pts);
      var ln=new THREE.Line(lg,new THREE.LineBasicMaterial({color:0x8af0ff,transparent:true,opacity:.95,blending:THREE.AdditiveBlending}));g.add(ln);
      var dot=box(.08,.08,.08,m);g.add(dot);var ax=frameLines(1.3,1.0);ax.position.y=-.05;g.add(ax);
      upd=function(t,sp){var p=lg.attributes.position;for(var k=0;k<9;k++){var y=-.45+k*.09+.12*Math.sin(t*sp+k*.9);p.setY(k,y);}p.needsUpdate=true;
        var u=(t*sp*.25)%1,idx=Math.floor(u*8);dot.position.set(p.getX(idx),p.getY(idx),0);};}
    else if(kind==="code"){var scr=frameLines(1.3,1.0);g.add(scr);for(var c=0;c<6;c++){var l=box(.3+((c*37)%5)*.15,.05,.02,m);g.add(l);parts.push(l);}
      upd=function(t,sp){parts.forEach(function(l,i){var y=.4-((i*.16+t*sp*.12)%.96);l.position.set(-.55+l.geometry.parameters.width/2+(i%3)*.08,y,0);});};}
    else if(kind==="text"){var pg=frameLines(1.0,1.25);g.add(pg);for(var tl=0;tl<7;tl++){var w=tl===0?.5:.55+((tl*29)%4)*.07;var ll=box(w,.045,.01,m);ll.position.set(-.38+w/2,.45-tl*.14,0);g.add(ll);parts.push(ll);}
      upd=function(t,sp){parts.forEach(function(l,i){l.scale.x=.6+.4*(.5+.5*Math.sin(t*sp*.8+i));});};}
    else if(kind==="frames"){for(var f=0;f<3;f++){var fr=new THREE.Group();fr.add(frameLines(.62,.4));var inner=plane(.56,.34,m);fr.add(inner);g.add(fr);parts.push(fr);}
      upd=function(t,sp){parts.forEach(function(fr,i){var x=((i*.7+t*sp*.25)%2.1)-1.05;fr.position.set(x,0,-Math.abs(x)*.4);fr.scale.setScalar(1-Math.abs(x)*.25);});};}
    else if(kind==="grid"){for(var gi=0;gi<6;gi++){var cell=frameLines(.36,.28);cell.position.set(((gi%3)-1)*.42,(gi<3?.18:-.18),0);g.add(cell);var fill=plane(.33,.25,m);fill.position.copy(cell.position);g.add(fill);parts.push(fill);}
      upd=function(t,sp){var on=Math.floor(t*sp*.8)%6;parts.forEach(function(p,i){p.visible=(i===on)||(i===(on+3)%6);});};}
    else if(kind==="wave"){for(var wi=0;wi<13;wi++){var wb=box(.05,1,.05,m);wb.position.x=(wi-6)*.095;g.add(wb);parts.push(wb);}
      upd=function(t,sp){parts.forEach(function(b,i){var h=.08+.62*Math.abs(Math.sin(t*sp*2.2+i*.55)*Math.cos(t*sp*.7+i*.2));b.scale.y=h;});};}
    else if(kind==="check"){for(var ci=0;ci<3;ci++){var row=new THREE.Group();var cb=frameLines(.16,.16);cb.position.x=-.45;row.add(cb);var tick=plane(.1,.1,m);tick.position.x=-.45;row.add(tick);
        var bar=box(.6,.045,.01,m);bar.position.x=.05;row.add(bar);row.position.y=.3-ci*.3;g.add(row);parts.push(tick);}
      upd=function(t,sp){var n=Math.floor(t*sp*.6)%4;parts.forEach(function(p,i){p.visible=i<n;});};}
    else if(kind==="tiles"){for(var ti=0;ti<4;ti++){var tile=new THREE.Group();tile.add(frameLines(.55,.4));tile.add(plane(.5,.35,m));g.add(tile);parts.push(tile);}
      upd=function(t,sp){parts.forEach(function(p,i){var a=Math.sin(t*sp*.6)*.5+.5;p.position.set((i-1.5)*.12*a,(i-1.5)*.08,-(i*.05));p.rotation.z=(i-1.5)*.12*a;});};}
    else if(kind==="idea"){var ico=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(.42,0)),new THREE.LineBasicMaterial({color:0x8af0ff,transparent:true,opacity:.9,blending:THREE.AdditiveBlending}));g.add(ico);
      for(var pi=0;pi<8;pi++){var sp2=box(.05,.05,.05,m);g.add(sp2);parts.push(sp2);}
      upd=function(t,sp){ico.rotation.y=t*sp*.5;ico.rotation.x=t*sp*.3;parts.forEach(function(p,i){var a=t*sp*.7+i*.785;p.position.set(Math.cos(a)*.62,Math.sin(a*1.3)*.25,Math.sin(a)*.62);});};}
    g.scale.setScalar(.85);
    return {group:g,mat:m,update:upd||function(){}};
  }
  var outHolo=null;
  function showOutputHolo(code){
    if(!GL_OK)return;hideOutputHolo();var n=nodes[code];if(!n||!n.out)return;
    var c=document.createElement("canvas");c.width=1024;c.height=560;var x=c.getContext("2d");x.fillStyle="#000";x.fillRect(0,0,1024,560);
    x.fillStyle="#fff";x.font="600 30px Menlo,ui-monospace,monospace";x.fillText((n.agent.name+"  /  latest output").toUpperCase(),44,60);
    x.fillRect(44,78,936,2);x.font="26px Menlo,ui-monospace,monospace";
    var lines=[];String(n.out).split("\n").forEach(function(par){var w=par;while(w.length>58){lines.push(w.slice(0,58));w=w.slice(58);}lines.push(w);});
    lines.slice(0,13).forEach(function(l,i){x.fillText(l,44,126+i*32);});
    var tex=new THREE.CanvasTexture(c);var mesh=plane(4.3,2.36,holoTextMaterial(tex));
    var host=n.group||coreGroup;mesh.position.set(0,n.group?3.4:4.6,0);host.add(mesh);outHolo={mesh:mesh,host:host,born:0};
  }
  function hideOutputHolo(){if(outHolo){outHolo.host.remove(outHolo.mesh);var i=holoMats.indexOf(outHolo.mesh.material);if(i>=0)holoMats.splice(i,1);outHolo.mesh.material.uniforms.uMap.value.dispose();outHolo=null;}}

  function glowSprite(color,size,op){
    var c=document.createElement("canvas");c.width=c.height=128;var g=c.getContext("2d"),gr=g.createRadialGradient(64,64,0,64,64,64);
    gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(.25,"rgba(255,255,255,.45)");gr.addColorStop(1,"rgba(255,255,255,0)");
    g.fillStyle=gr;g.fillRect(0,0,128,128);
    var s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),color:color,transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false}));
    s.scale.set(size,size,1);return s;
  }
  function labelSprite(name,code){
    // v1.50 (21 Nov 2026, Banna, Tarek's live prompt): every name sits on a frosted obsidian pill (rgba(8,12,22,.58), 1px top specular edge) so it stays crisp over any geometry or grid line; a second child sprite carries the agent-coloured accent ring, shown only when the agent is active or hovered (18-render-loop.js)
    var c=document.createElement("canvas");c.width=512;c.height=160;var g=c.getContext("2d");
    g.font="500 56px Vonca,GE,sans-serif";var nw=g.measureText(name).width;g.font="28px 'JetBrains Mono',ui-monospace,monospace";var cw=g.measureText(code).width;
    var px=6,py=34,ph=92,pw=Math.min(500,52+nw+18+cw+22-px);
    g.fillStyle="rgba(8,12,22,.58)";roundRect(g,px,py,pw,ph,ph/2);g.fill();
    var sg=g.createLinearGradient(0,py,0,py+ph);sg.addColorStop(0,"rgba(255,255,255,.34)");sg.addColorStop(.12,"rgba(255,255,255,.06)");sg.addColorStop(1,"rgba(255,255,255,0)");
    g.save();roundRect(g,px+.5,py+.5,pw-1,ph-1,(ph-1)/2);g.lineWidth=1;g.strokeStyle=sg;g.stroke();g.restore();
    g.shadowColor="rgba(5,9,14,.95)";g.shadowBlur=10;g.shadowOffsetY=2;
    g.fillStyle=acss(code);g.beginPath();g.arc(30,80,9,0,7);g.fill();
    g.fillStyle="#e2f1ff";g.font="500 56px Vonca,GE,sans-serif";g.textBaseline="middle";g.fillText(name,52,80);
    g.fillStyle=acss(code);g.font="28px 'JetBrains Mono',ui-monospace,monospace";g.fillText(code,Math.min(440,52+nw+18),84);
    var t=new THREE.CanvasTexture(c);t.minFilter=THREE.LinearFilter;
    var s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false}));s.scale.set(3.2,1,1);
    var c2=document.createElement("canvas");c2.width=512;c2.height=160;var g2=c2.getContext("2d");
    g2.strokeStyle=acss(code);g2.lineWidth=3;roundRect(g2,px+1.5,py+1.5,pw-3,ph-3,(ph-3)/2);g2.stroke();
    var t2=new THREE.CanvasTexture(c2);t2.minFilter=THREE.LinearFilter;
    var rs=new THREE.Sprite(new THREE.SpriteMaterial({map:t2,transparent:true,opacity:0,depthWrite:false}));rs.position.z=.001;s.add(rs);s.userData.ring=rs;return s;
  }
  function roundRect(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}

