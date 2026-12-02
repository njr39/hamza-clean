/* 29 Nov 2026 BN: 3D spatial annotation pins v2. Double-click anything on the stage canvas (a hand double-pinch sends a dblclick): an object, an agent,
   a tether, an environment or empty space. It raycasts, drops a pin at the exact hit point, records WHAT was hit (target type + id + element) and WHERE (x,y,z),
   and opens a glass card: note or change directive, links (YouTube / web), images, attachments, and a route to the responsible agent.
   Pins keep their world position and save on this device. "Send to agent" is a deliberate click and dispatches an ordinary task; it never approves anything.
   Camera, pick and single-click code are untouched. Names start with bnPin. */
(function(){
  if(typeof GL_OK==="undefined"||!GL_OK)return;
  var KEY="bn-pins-v2",OLD="bn-pins-v1",PINS=[],open=null,root=null,card=null,grp=null,raf=0,E={},SHOWKEY="bn-pins-showsent",SHOWSENT=false,tgl=null;
  try{SHOWSENT=localStorage.getItem(SHOWKEY)==="1";}catch(_){}
  /* 2 Dec 2026 (Batch C 1): once a pin is sent its dot hides from the stage; a small toggle shows sent pins again. Every pin is already a task for Hamza, who hands it to Karsa. */
  function bnPinHidden(p){return p.status==="sent"&&!SHOWSENT;}
  function bnPinToggleSync(){if(!tgl)return;var n=PINS.filter(function(p){return p.status==="sent";}).length;tgl.style.display=n?"block":"none";tgl.textContent=(SHOWSENT?"Hide sent pins":"Show sent pins")+" ("+n+")";tgl.setAttribute("aria-pressed",SHOWSENT?"true":"false");}
  function bnPinRead(k){try{var a=JSON.parse(localStorage.getItem(k)||"[]");return Array.isArray(a)?a:[];}catch(_){return [];}}
  function load(){var a=bnPinRead(KEY);return a.length?a:bnPinRead(OLD);}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(PINS.map(function(p){return {id:p.id,x:p.x,y:p.y,z:p.z,text:p.text,kind:p.kind,target:p.target,route:p.route,links:p.links,images:p.images,files:p.files,status:p.status,sentAt:p.sentAt,t:p.t};})));}catch(_){}}
  function bnPinSafeUrl(u){u=String(u||"").trim();if(!u)return "";if(!/^https?:\/\//i.test(u))u="https://"+u;try{var x=new URL(u);return /^https?:$/.test(x.protocol)&&x.hostname.indexOf(".")>0?x.href:"";}catch(_){return "";}}
  function bnPinLinkKind(u){return /(^|\.)(youtube\.com|youtu\.be)$/i.test(new URL(u).hostname)?"YouTube":"Web";}
  function bnPinEl(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
  // ---- what is under the pin: agent, tether of an agent, environment tether, environment (and the named element inside it), or open space
  function bnPinNodeName(c){try{var n=nodes&&nodes[c];return n&&n.agent&&n.agent.name?n.agent.name:c;}catch(_){return c;}}
  function bnPinEnvInfo(id){var l=window.__envList||[];for(var i=0;i<l.length;i++)if(l[i].id===id)return l[i];return null;}
  function bnPinEnvOwner(id){var e=bnPinEnvInfo(id),a=null;if(e)(e.workflow||[]).some(function(s){if(s&&s.agent&&s.agent!=="KR"){a=s.agent;return true;}return false;});return a||"BN";}
  function bnPinResolve(obj){var o=obj,el="",r={type:"space",id:"space",name:"Open space"};
    if(!obj)return r;
    for(;o;o=o.parent){var u=o.userData||{};
      if(!el&&o.name&&o!==obj.parent&&!/^(Mesh|Group|Object3D)$/.test(o.name))el=String(o.name).slice(0,40);
      if(u.bnEnv){return {type:"tether",id:"tether:"+u.bnEnv,name:"Tether to "+(bnPinEnvInfo(u.bnEnv)&&bnPinEnvInfo(u.bnEnv).name||u.bnEnv),owner:"BN",env:u.bnEnv};}
      if(u.tetherOf){return {type:"tether",id:"tether:"+u.tetherOf,name:"Tether "+bnPinNodeName(u.tetherOf)+" to Core",owner:u.tetherOf};}
      if(u.code){return {type:"agent",id:u.code,name:bnPinNodeName(u.code),owner:u.code};}
      if(u.envId){var ei=u.envId;return {type:"environment",id:ei,name:u.envName||ei,element:el||undefined,owner:bnPinEnvOwner(ei)};}}
    return r;}
  function bnPinHit(cx,cy){canvasPointer(cx,cy);raycaster.setFromCamera(mouse,camera);
    var hits=raycaster.intersectObjects(scene.children,true).filter(function(h){var o=h.object;if(!o.isMesh)return false;while(o){if(o.visible===false||(o.userData&&o.userData.noPick)||o===grp)return false;o=o.parent;}return true;});
    if(hits.length)return {point:hits[0].point.clone(),object:hits[0].object};
    var n=camera.getWorldDirection(new THREE.Vector3()),c=orbit?orbit.getWorldPosition(new THREE.Vector3()):new THREE.Vector3(),
        pl=new THREE.Plane().setFromNormalAndCoplanarPoint(n,c),pt=new THREE.Vector3();
    if(raycaster.ray.intersectPlane(pl,pt))return {point:pt,object:null};
    return {point:raycaster.ray.at(10,new THREE.Vector3()),object:null};}
  // ---- card
  function bnPinMount(){if(root)return;
    root=bnPinEl("div");root.id="bnPinRoot";document.body.appendChild(root);
    grp=new THREE.Group();grp.name="bnPins";grp.userData.noPick=true;scene.add(grp);
    card=bnPinEl("div");card.id="bnPinCard";card.setAttribute("role","dialog");card.setAttribute("aria-label","Annotation");
    card.innerHTML='<div class="bph"><span class="bpk">PIN</span><span class="bpc"></span><button type="button" class="bpx" aria-label="Close">×</button></div>'
     +'<div class="bpt"></div>'
     +'<div class="bpm"><button type="button" data-k="note" class="on">Note</button><button type="button" data-k="change">Change directive</button></div>'
     +'<textarea rows="3" maxlength="800" placeholder="Type feedback for this spot"></textarea>'
     +'<div class="bpl"><input type="url" class="bpu" placeholder="Paste a YouTube or web link" maxlength="400"><button type="button" class="bpa">Add</button></div>'
     +'<div class="bpy"></div>'
     +'<div class="bpg"><button type="button" class="bpi">Image</button><button type="button" class="bpz">Attach file</button><input type="file" class="bpfi" accept="image/*" multiple hidden><input type="file" class="bpff" multiple hidden></div>'
     +'<div class="bpr"><span>Route to</span><select class="bpo"></select></div>'
     +'<div class="bpn" role="status"></div>'
     +'<div class="bpf"><button type="button" class="bpd">Delete</button><button type="button" class="bps">Save</button><button type="button" class="bpsend">Send to agent</button></div>';
    root.appendChild(card);
    ["bpt","bpm","bpy","bpn","bpc","bpo"].forEach(function(c){E[c]=card.querySelector("."+c);});
    E.ta=card.querySelector("textarea");E.url=card.querySelector(".bpu");E.fi=card.querySelector(".bpfi");E.ff=card.querySelector(".bpff");E.note=E.bpn;
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu","click"].forEach(function(t){card.addEventListener(t,function(e){e.stopPropagation();},{passive:true});});
    card.addEventListener("keydown",function(e){e.stopPropagation();if(e.key==="Escape")bnPinClose(true);});
    E.ta.addEventListener("keydown",function(e){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();bnPinSaveOpen();}});
    E.url.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();bnPinAddLink();}});
    card.querySelector(".bpx").onclick=function(){bnPinClose(true);};
    card.querySelector(".bps").onclick=bnPinSaveOpen;
    card.querySelector(".bpd").onclick=function(){if(open)bnPinRemove(open.id);};
    card.querySelector(".bpa").onclick=bnPinAddLink;
    card.querySelector(".bpi").onclick=function(){E.fi.click();};card.querySelector(".bpz").onclick=function(){E.ff.click();};
    E.fi.onchange=function(){bnPinFiles(E.fi.files,"images");E.fi.value="";};E.ff.onchange=function(){bnPinFiles(E.ff.files,"files");E.ff.value="";};
    card.addEventListener("dragover",function(e){e.preventDefault();});
    card.addEventListener("drop",function(e){e.preventDefault();var fl=e.dataTransfer&&e.dataTransfer.files;if(!fl)return;Array.prototype.forEach.call(fl,function(f){bnPinFiles([f],/^image\//.test(f.type)?"images":"files");});});
    Array.prototype.forEach.call(E.bpm.querySelectorAll("button"),function(b){b.onclick=function(){if(open){open.kind=b.getAttribute("data-k");bnPinDraw();}};});
    E.bpo.onchange=function(){if(open)open.route=E.bpo.value;};
    card.querySelector(".bpsend").onclick=function(ev){if(ev.isTrusted)bnPinSend();};
    tgl=bnPinEl("button","bnpin-tgl");tgl.type="button";tgl.id="bnPinToggle";tgl.onclick=function(e){e.stopPropagation();SHOWSENT=!SHOWSENT;try{localStorage.setItem(SHOWKEY,SHOWSENT?"1":"0");}catch(_){}bnPinToggleSync();bnPinTick();};["pointerdown","pointerup","mousedown","touchstart","dblclick"].forEach(function(t){tgl.addEventListener(t,function(e){e.stopPropagation();},{passive:true});});root.appendChild(tgl);
    load().forEach(bnPinMake);bnPinToggleSync();}
  function bnPinSay(s,bad){if(E.note){E.note.textContent=s||"";E.note.classList.toggle("bad",!!bad);}}
  function bnPinRoutes(){var l=[],seen={};try{Object.keys(nodes||{}).forEach(function(c){var n=nodes[c];if(!n||!n.agent||seen[c])return;seen[c]=1;l.push([c,(n.agent.name||c)+" ("+c+")"]);});}catch(_){}
    if(!seen.KR)l.unshift(["KR","Karsa (KR)"]);return l;}
  function bnPinDraw(){var p=open;if(!p)return;
    E.bpc.textContent=p.x.toFixed(2)+", "+p.y.toFixed(2)+", "+p.z.toFixed(2);
    E.bpt.textContent=p.target.type.toUpperCase()+" · "+p.target.id+(p.target.element?" · "+p.target.element:"");
    Array.prototype.forEach.call(E.bpm.querySelectorAll("button"),function(b){b.classList.toggle("on",b.getAttribute("data-k")===p.kind);});
    E.ta.placeholder=p.kind==="change"?"State the change you want here (what, how much)":"Type feedback for this spot";
    E.bpo.innerHTML="";bnPinRoutes().forEach(function(r){var o=bnPinEl("option",null,r[1]);o.value=r[0];E.bpo.appendChild(o);});E.bpo.value=p.route;
    E.bpy.innerHTML="";
    p.links.forEach(function(l,i){var a=bnPinEl("a","bpchip",l.kind+" · "+l.url.replace(/^https?:\/\/(www\.)?/,"").slice(0,34));a.href=l.url;a.target="_blank";a.rel="noopener noreferrer";E.bpy.appendChild(bnPinX(a,"links",i));});
    p.images.forEach(function(m,i){var d=bnPinEl("span","bpchip bpimg");if(m.thumb){var im=document.createElement("img");im.src=m.thumb;im.alt=m.name;d.appendChild(im);}d.appendChild(bnPinEl("em",null,m.name.slice(0,22)+(m.path?"":" (local)")));E.bpy.appendChild(bnPinX(d,"images",i));});
    p.files.forEach(function(m,i){E.bpy.appendChild(bnPinX(bnPinEl("span","bpchip","File · "+m.name.slice(0,28)+(m.path?"":" (local)")),"files",i));});
    card.querySelector(".bpsend").textContent=p.status==="sent"?"Sent. Send again":"Send to agent";
    p.el.classList.toggle("sent",p.status==="sent");p.el.classList.toggle("chg",p.kind==="change");}
  function bnPinX(node,list,i){var w=bnPinEl("span","bpw");w.appendChild(node);var x=bnPinEl("button","bprm","×");x.type="button";x.setAttribute("aria-label","Remove");x.onclick=function(){if(open){open[list].splice(i,1);bnPinDraw();}};w.appendChild(x);return w;}
  function bnPinAddLink(){if(!open)return;var u=bnPinSafeUrl(E.url.value);if(!u){bnPinSay("That is not a web link.",true);return;}
    if(open.links.some(function(l){return l.url===u;})){E.url.value="";return;}
    open.links.push({url:u,kind:bnPinLinkKind(u)});E.url.value="";bnPinSay("");bnPinDraw();}
  function bnPinThumb(file){return new Promise(function(res){try{var u=URL.createObjectURL(file),im=new Image();im.onload=function(){var s=96/Math.max(im.width,im.height,1),c=document.createElement("canvas");c.width=Math.max(1,im.width*s|0);c.height=Math.max(1,im.height*s|0);c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);try{res(c.toDataURL("image/jpeg",.6));}catch(_){res("");}};im.onerror=function(){URL.revokeObjectURL(u);res("");};im.src=u;}catch(_){res("");}});}
  function bnPinFiles(fl,list){var p=open;if(!p||!fl)return;Array.prototype.slice.call(fl,0,6).forEach(function(f){
    var rec={name:f.name||"file",size:f.size,path:""};
    var done=function(){if(open===p)bnPinDraw();save();};
    (list==="images"?bnPinThumb(f):Promise.resolve("")).then(function(th){if(th)rec.thumb=th;p[list].push(rec);bnPinDraw();bnPinSay("Uploading "+rec.name+"…");
      return fetch("/api/room/upload",{method:"POST",credentials:"same-origin",headers:{"X-File-Name":encodeURIComponent(rec.name),"Content-Type":f.type||"application/octet-stream"},body:f}).then(function(r){return r.json();}).then(function(j){
        if(j&&j.ok){rec.path=j.path;bnPinSay("Saved "+rec.name+" to the room.");}else bnPinSay((j&&j.error)||"Upload failed. File kept on this device only.",true);done();}).catch(function(){bnPinSay("Upload failed. File kept on this device only.",true);done();});});});}
  // ---- pins
  function bnPinMake(d){var tg=d.target&&d.target.id?d.target:{type:"space",id:"space",name:"Open space"};
    var p={id:d.id||("pin-"+Date.now().toString(36)+Math.floor(Math.random()*1e4)),x:d.x,y:d.y,z:d.z,text:d.text||"",kind:d.kind==="change"?"change":"note",target:tg,route:d.route||tg.owner||"KR",
      links:Array.isArray(d.links)?d.links:[],images:Array.isArray(d.images)?d.images:[],files:Array.isArray(d.files)?d.files:[],status:d.status||"draft",sentAt:d.sentAt||0,t:d.t||Date.now()};
    var m=new THREE.Group();m.position.set(p.x,p.y,p.z);m.userData.noPick=true;
    var head=new THREE.Mesh(new THREE.SphereGeometry(.07,16,12),new THREE.MeshStandardMaterial({color:0x7fe9ff,emissive:0x2f7bff,emissiveIntensity:1.4,roughness:.25,metalness:.2,transparent:true,opacity:.95,depthTest:false}));
    var ring=new THREE.Mesh(new THREE.RingGeometry(.12,.145,32),new THREE.MeshBasicMaterial({color:0x7fe9ff,transparent:true,opacity:.7,side:THREE.DoubleSide,depthTest:false}));
    head.renderOrder=ring.renderOrder=999;m.add(head);m.add(ring);p.ring=ring;p.mesh=m;grp.add(m);
    var b=document.createElement("button");b.type="button";b.className="bnpin";b.setAttribute("aria-label","Annotation pin");b.innerHTML="<i></i>";
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){b.addEventListener(t,function(e){e.stopPropagation();},{passive:true});});
    b.addEventListener("click",function(e){e.stopPropagation();bnPinOpen(p);});
    root.appendChild(b);p.el=b;b.classList.toggle("sent",p.status==="sent");b.classList.toggle("chg",p.kind==="change");PINS.push(p);bnPinTick();return p;}
  function bnPinRemove(id){var i=PINS.findIndex(function(p){return p.id===id;});if(i<0)return;var p=PINS[i];
    grp.remove(p.mesh);p.mesh.traverse(function(o){if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});
    if(p.el.parentNode)p.el.parentNode.removeChild(p.el);PINS.splice(i,1);if(open===p)bnPinClose(false);save();bnPinToggleSync();}
  function bnPinOpen(p){open=p;E.ta.value=p.text;E.url.value="";bnPinSay("");card.classList.add("show");bnPinDraw();
    PINS.forEach(function(q){q.el.classList.toggle("on",q===p);});bnPinTick();setTimeout(function(){try{E.ta.focus({preventScroll:true});}catch(_){}},30);}
  function bnPinCommit(){if(!open)return;open.text=E.ta.value.trim();var u=E.url.value.trim();if(u){var s=bnPinSafeUrl(u);if(s&&!open.links.some(function(l){return l.url===s;}))open.links.push({url:s,kind:bnPinLinkKind(s)});E.url.value="";}open.t=Date.now();save();}
  function bnPinSaveOpen(){if(!open)return;bnPinCommit();bnPinClose(false);}
  function bnPinClose(keep){if(open&&keep)bnPinCommit();open=null;if(card)card.classList.remove("show");PINS.forEach(function(q){q.el.classList.remove("on");});}
  // the task text an agent receives: exact target id, coordinates, directive, links, uploaded file paths
  function bnPinTask(p){var L=["SPATIAL ANNOTATION "+p.id+" ("+(p.kind==="change"?"CHANGE DIRECTIVE":"NOTE")+") from 39 on the live stage.",
      "Target: "+p.target.type+" "+p.target.id+(p.target.element?" / element "+p.target.element:"")+" ("+p.target.name+")",
      "World position: x "+p.x.toFixed(3)+", y "+p.y.toFixed(3)+", z "+p.z.toFixed(3),
      "Text: "+(p.text||"(none)")];
    if(p.links.length)L.push("Links: "+p.links.map(function(l){return l.kind+" "+l.url;}).join(" ; "));
    var up=p.images.concat(p.files).filter(function(m){return m.path;});if(up.length)L.push("Attached files (in the workspace, open them): "+up.map(function(m){return m.path;}).join(" ; "));
    L.push(p.kind==="change"?"Do the change on a draft or copy and report. It is not approved until 39 says approve. Never change the approval rule.":"Read it and answer 39 on this point. Change nothing live.");
    return L.join("\n");}
  function bnPinSend(){if(!open)return;bnPinCommit();var p=open;
    if(!p.text&&!p.links.length&&!p.images.length&&!p.files.length){bnPinSay("Add text, a link or a file first.",true);return;}
    if(p.images.concat(p.files).some(function(m){return !m.path;})){bnPinSay("A file is still uploading or failed. Wait or remove it.",true);return;}
    try{if(typeof ws==="undefined"||!ws||ws.readyState!==1){bnPinSay("The brain is not connected. Saved here, send when it is back.",true);return;}
      /* 1 Dec 2026 (39): every annotation is a task for Hamza. He frames it and hands it to Karsa, so a pin never goes straight to an agent
         or into an environment's campaign workflow (that is what made pins look like they "create an environment"). Fallback: a brief to Karsa. */
      var sentTo="Hamza";try{hzSubmit(bnPinTask(p)+"\nThe pin points at: "+bnPinNodeName(p.route)+".",null);}catch(_h){sentTo="Karsa";ws.send(JSON.stringify({type:"brief",task:bnPinTask(p)}));}}catch(_){bnPinSay("Could not send.",true);return;}
    p.status="sent";p.sentAt=Date.now();save();bnPinSay("Sent to "+sentTo+". The pin is hidden from the stage; use Show sent pins to see it again.");bnPinDraw();p.el.classList.add("sent");bnPinToggleSync();setTimeout(function(){if(open===p&&bnPinHidden(p))bnPinClose(false);},1400);}
  function bnPinDrop(cx,cy){bnPinMount();var h=bnPinHit(cx,cy),pt=h&&h.point;if(!pt||!isFinite(pt.x))return null;
    var tg=bnPinResolve(h.object),p=bnPinMake({x:pt.x,y:pt.y,z:pt.z,target:tg,route:tg.owner||"KR"});save();bnPinOpen(p);return p;}
  function bnPinTick(){cancelAnimationFrame(raf);bnPinToggleSync();if(!PINS.length&&!open)return;
    var W=innerWidth,H=innerHeight,tt=performance.now()/1000;
    PINS.forEach(function(p){var hid=bnPinHidden(p)&&open!==p;p.mesh.visible=!hid;var v=p.mesh.getWorldPosition(new THREE.Vector3()).project(camera),vis=!hid&&v.z<1&&v.z>-1&&Math.abs(v.x)<1.2&&Math.abs(v.y)<1.2;
      p.el.style.display=vis?"block":"none";if(vis){p.el.style.transform="translate("+((v.x+1)/2*W)+"px,"+((1-v.y)/2*H)+"px) translate(-50%,-50%)";}
      p.ring.quaternion.copy(camera.quaternion);var s=1+.18*Math.sin(tt*3+p.x);p.ring.scale.setScalar(s);
      if(open===p){var cw=card.offsetWidth||280,ch=card.offsetHeight||300,x=Math.min(Math.max(8,(v.x+1)/2*W+18),W-cw-8),y=Math.min(Math.max(8,(1-v.y)/2*H-ch/2),H-ch-8);card.style.left=x+"px";card.style.top=y+"px";}});
    raf=requestAnimationFrame(bnPinTick);}
  window.addEventListener("dblclick",function(e){var gl=$("gl");if(!gl||e.target!==gl)return;try{bnPinDrop(e.clientX,e.clientY);}catch(_){}});
  try{window.__hamza=window.__hamza||{};Object.assign(window.__hamza,{pinAt:function(x,y){var p=bnPinDrop(x==null?innerWidth/2:x,y==null?innerHeight/2:y);return p?p.id:"no point";},
    pins:function(){bnPinMount();return PINS.map(function(p){return {id:p.id,x:p.x,y:p.y,z:p.z,text:p.text,kind:p.kind,target:p.target,route:p.route,links:p.links,images:p.images.length,files:p.files.length,status:p.status};});},
    pinTask:function(id){bnPinMount();var p=PINS.filter(function(q){return q.id===id;})[0]||PINS[PINS.length-1];return p?bnPinTask(p):"no pin";},
    pinSentVisible:function(v){SHOWSENT=v==null?!SHOWSENT:!!v;try{localStorage.setItem(SHOWKEY,SHOWSENT?"1":"0");}catch(_){}bnPinMount();bnPinToggleSync();bnPinTick();return SHOWSENT;},pinClear:function(){bnPinMount();PINS.slice().forEach(function(p){bnPinRemove(p.id);});return "cleared";}});}catch(_){}
  if(load().length)try{bnPinMount();}catch(_){}
})();
