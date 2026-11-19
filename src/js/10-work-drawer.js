  /* ================= WORK: projects, portfolio, insights ================= */
  var BASE=URL.replace(/^ws/,"http"), overview={media:[],projects:[],insights:null,portfolio:null}, dockTab="projects", galleryItems=[];
  if(innerWidth<640)$("dock").classList.add("off");
  $("work").onclick=function(){$("dock").classList.toggle("off");};
  Array.prototype.forEach.call(document.querySelectorAll("#dock .tabs button"),function(b){b.onclick=function(){dockTab=b.getAttribute("data-t");
    Array.prototype.forEach.call(document.querySelectorAll("#dock .tabs button"),function(x){x.classList.toggle("on",x===b);});renderDock();};});
  function statusClass(st){st=String(st||"").toLowerCase();return /approved|done|live|shipped|signed|delivered/.test(st)?"ok":/sent back|blocked|stopped|lost/.test(st)?"bad":"wait";}
  function renderDock(){
    var el=$("dockbody"),o=overview,h="";
    if(dockTab==="projects"){
      if(!o.projects.length)h='<div class="empty">No projects yet. Briefs you run appear here with their status. You can also list your own in projects.txt in the Hamza folder, one per line: Name | Status | Note.</div>';
      o.projects.forEach(function(p){var stepsW=p.steps?Math.min(100,p.steps/6*100):0;
        h+='<div class="pj"><b>'+esc(p.name)+'</b><div class="meta"><span class="chipS '+statusClass(p.status)+'">'+esc(String(p.status).slice(0,26))+'</span>'+
          (p.steps!=null?'<div class="steps" title="'+p.steps+' steps"><i style="width:'+stepsW+'%"></i></div><span>'+p.steps+' steps</span>':'<span>'+esc(p.note||"")+'</span>')+
          '</div><div class="meta"><span>'+esc(p.source==="cerebro"?"Hamza  /  "+(p.date||""):"projects.txt")+'</span></div></div>';});
    }else if(dockTab==="portfolio"){
      h='<div class="lb">'+esc(o.portfolio?"Folder: "+o.portfolio:"Portfolio folder not found")+'</div>';
      if(!o.media.length)h+='<div class="empty">No media yet. Put images or videos of your work in the portfolio folder inside the Hamza folder, or write the path of a Google Drive folder in portfolio.txt, then restart the brain.</div>';
      else{h+='<div class="grid">';o.media.slice(0,24).forEach(function(m,i){h+='<div class="th" data-i="'+i+'">'+(m.kind==="video"?'<video src="'+esc(withT(BASE+m.url))+'#t=0.5" muted preload="metadata"></video>':'<img loading="lazy" src="'+esc(withT(BASE+m.url))+'" alt="">')+'<span>'+esc(m.name)+'</span></div>';});h+='</div>';}
    }else{
      var I=o.insights;if(!I){el.innerHTML='<div class="empty">Waiting for the brain.</div>';return;}
      var max=Math.max(1,Math.max.apply(null,I.daily)),bars="",bw=290/14;
      I.daily.forEach(function(v,i){var hh=Math.max(2,v/max*54);bars+='<rect x="'+(i*bw+2).toFixed(1)+'" y="'+(58-hh).toFixed(1)+'" width="'+(bw-4).toFixed(1)+'" height="'+hh.toFixed(1)+'" rx="2" fill="'+(i===13?"#5ee1ff":"#3a6fb0")+'" opacity="'+(v?.95:.3)+'"/>';});
      h='<div class="kp"><div><b>'+I.tasksThisWeek+'</b><span>TASKS 7D</span></div><div><b>'+(I.approvalRate==null?"none":Math.round(I.approvalRate*100)+"%")+'</b><span>APPROVED</span></div><div><b>'+I.waiting+'</b><span>WAITING</span></div>'+
        '<div><b>'+I.projects+'</b><span>PROJECTS</span></div><div><b>'+I.media+'</b><span>MEDIA</span></div><div><b>'+I.blocked+'</b><span>BLOCKED</span></div></div>'+
        '<div class="lb">Team tasks, last 14 days</div><svg viewBox="0 0 290 60" width="100%" height="60">'+bars+'</svg>'+
        '<div class="lb">Busiest agents</div>';
      var top=I.busiest&&I.busiest[0]?I.busiest[0].tasks:1;
      if(!I.busiest||!I.busiest.length)h+='<div class="empty">No work counted yet.</div>';
      else I.busiest.forEach(function(b){var nm=nodes[b.code]?nodes[b.code].agent.name:b.code;h+='<div class="hb"><span style="width:96px">'+esc(nm)+'</span><i style="width:'+(b.tasks/top*150)+'px"></i><span>'+b.tasks+'</span></div>';});
      h+='<div class="lb">'+(o.stub?"Stub test data: not real work.":"Counted from the receipts on this Mac.")+'</div>';
    }
    el.innerHTML=h;
    Array.prototype.forEach.call(el.querySelectorAll(".th"),function(t){t.onclick=function(){openMedia(+t.getAttribute("data-i"));};});
  }
  function openMedia(i){var m=overview.media[i];if(!m)return;var box=$("lbmedia");
    box.innerHTML=m.kind==="video"?'<video src="'+esc(withT(BASE+m.url))+'" controls autoplay playsinline></video>':'<img src="'+esc(withT(BASE+m.url))+'" alt="">';
    $("lbcap").textContent=m.name+(m.folder?"  /  "+m.folder:"");$("lightbox").classList.add("show");userInput();}
  $("lightbox").onclick=function(e){if(e.target.tagName!=="VIDEO"){$("lightbox").classList.remove("show");$("lbmedia").innerHTML="";}};
  function gifHost(){var h=$("gifhost");if(!h){h=document.createElement("div");h.id="gifhost";h.setAttribute("aria-hidden","true");
    h.style.cssText="position:fixed;left:0;top:0;width:2px;height:2px;overflow:hidden;opacity:.01;pointer-events:none;z-index:-1";document.body.append(h);}return h;}
  // GIFs: decoded here frame by frame (omggif), so they loop on the 3D screens in every browser, Safari included.
  function loadGif(url,g,tex){
    fetch(url).then(function(r){if(!r.ok)throw new Error(r.status);return r.arrayBuffer();}).then(function(buf){
      if(!window.GifReader)throw new Error("no decoder");var rd=new GifReader(new Uint8Array(buf));
      g.r=rd;g.w=rd.width;g.h=rd.height;g.n=rd.numFrames();g.px=new Uint8ClampedArray(g.w*g.h*4);
      g.fc=document.createElement("canvas");g.fc.width=g.w;g.fc.height=g.h;g.fx=g.fc.getContext("2d");g.img=g.fx.createImageData(g.w,g.h);g.tex=tex;gifStep(g);
    }).catch(function(){var gi=document.createElement("img");gi.crossOrigin="anonymous";gi.src=url;gifHost().append(gi);g.el=gi;});}
  function gifStep(g){
    var info=g.r.frameInfo(g.i);
    if(g.i===0)g.px.fill(0);
    try{g.r.decodeAndBlitFrameRGBA(g.i,g.px);}catch(e){}
    g.img.data.set(g.px);g.fx.putImageData(g.img,0,0);
    if(info.disposal===2){for(var y=info.y;y<info.y+info.height;y++){var o=(y*g.w+info.x)*4;g.px.fill(0,o,o+info.width*4);}}
    var sc=Math.max(g.c.width/g.w,g.c.height/g.h),w=g.w*sc,h=g.h*sc;g.x.fillStyle="#08101f";g.x.fillRect(0,0,g.c.width,g.c.height);
    g.x.drawImage(g.fc,(g.c.width-w)/2,(g.c.height-h)/2,w,h);g.tex.needsUpdate=true;
    g.wait=Math.max(.06,(info.delay||8)/100);g.i=(g.i+1)%g.n;}
  function tickGifs(dt){galleryItems.forEach(function(it){var g=it.gif;if(!g)return;
    if(g.r){g.t+=dt;if(g.t>=g.wait){g.t=0;gifStep(g);}return;}
    if(g.el&&g.el.complete&&g.el.naturalWidth){g.t+=dt;if(g.t<.07)return;g.t=0;var iw=g.el.naturalWidth,ih=g.el.naturalHeight,sc=Math.max(g.c.width/iw,g.c.height/ih),w=iw*sc,h=ih*sc;
      try{g.x.drawImage(g.el,(g.c.width-w)/2,(g.c.height-h)/2,w,h);it.tex.needsUpdate=true;}catch(e){}}});}
  function buildGallery(){
    if(!GL_OK)return;
    galleryItems.forEach(function(it){gallery.remove(it.g);if(it.gif){it.gif.r=null;if(it.gif.el&&it.gif.el.parentNode)it.gif.el.remove();}if(it.video){it.video.pause();it.video.removeAttribute("src");}if(it.tex)it.tex.dispose();});
    galleryItems=[];pickables=pickables.filter(function(p){return p.userData.media==null;});
    if(!/[?&]ring=1/.test(location.search))return;   // v1.21 the floating media ring is off: the work lives in the Work drawer (add ?ring=1 to bring it back)
    var isMov=function(m){return m.kind==="video"||/\.gif$/i.test(m.url||"");},all=overview.media||[],list=all.filter(isMov).slice(0,10).concat(all.filter(function(m){return !isMov(m);})).slice(0,8),N=Math.max(list.length,1),RG=15.5,loader=new THREE.TextureLoader();loader.setCrossOrigin("anonymous");
    var items=list.length?list:[{empty:true,name:"Your work goes here"}];
    items.forEach(function(m,i){
      var a=i/N*Math.PI*2,g=new THREE.Group(),mat=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false,side:THREE.DoubleSide,transparent:true,opacity:.92});
      var tex=null,video=null,gif=null;
      if(m.empty){var c=document.createElement("canvas");c.width=1024;c.height=640;var x=c.getContext("2d");x.fillStyle="#08101f";x.fillRect(0,0,1024,640);x.fillStyle="#5ee1ff";
        x.font="600 44px -apple-system,Helvetica,Arial";x.fillText("YOUR WORK GOES HERE",60,280);x.fillStyle="#8d9ab5";x.font="30px -apple-system,Helvetica,Arial";
        x.fillText("Add images or videos to the portfolio folder,",60,350);x.fillText("or put a Drive folder path in portfolio.txt.",60,395);tex=new THREE.CanvasTexture(c);}
      else if(m.kind==="video"){video=document.createElement("video");video.crossOrigin="anonymous";video.muted=true;video.loop=true;video.playsInline=true;video.src=withT(BASE+m.url);
        video.play().catch(function(){});tex=new THREE.VideoTexture(video);}
      else if(/\.gif$/i.test(m.url||m.name||"")){var gc=document.createElement("canvas");gc.width=512;gc.height=320;tex=new THREE.CanvasTexture(gc);
        gif={c:gc,x:gc.getContext("2d"),t:0,wait:0,i:0,r:null};loadGif(withT(BASE+m.url),gif,tex);}
      else tex=loader.load(withT(BASE+m.url));
      if(tex){mat.map=tex;}
      var panel=new THREE.Mesh(new THREE.PlaneGeometry(4.8,3),mat);panel.userData.media=m.empty?-1:all.indexOf(m);g.add(panel);
      var edge=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(4.95,3.15)),new THREE.LineBasicMaterial({color:0x5ee1ff,transparent:true,opacity:.7}));g.add(edge);
      var cap=labelSprite((m.name||"").slice(0,22),m.kind==="video"?"VIDEO":"");cap.position.set(0,-2.05,0);cap.scale.set(2.6,.8,1);g.add(cap);
      g.position.set(Math.cos(a)*RG,-12+Math.sin(i*1.7)*.8,Math.sin(a)*RG);
      gallery.add(g);galleryItems.push({g:g,tex:tex,video:video,gif:gif,panel:panel,edge:edge});if(!m.empty)pickables.push(panel);
    });
  }

