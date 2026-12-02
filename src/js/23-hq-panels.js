  /* ================= v1.23 HAMZA HQ PANELS =================
     Projects, Project page, Task board, Crew, Insights, Morning brief, Calendar, Media player, File viewer.
     Same glass look and behaviour as the media widgets: drag the header (double-click puts it back), minimise, widen, close.
     On iPad portrait and phone each panel is a bottom sheet, one at a time. Swipe sideways to flip tabs, agents and months.
     Tarek and Hamza drive the same panels through hamzaWidget(); Hamza is told what Tarek opens. */
  var HQ={el:{},st:{},z:40,order:[],data:{},rev:-1,busy:{},snap:null,cal:{y:0,m:0,day:null},boardP:"",mediaCh:"all",reqN:0};
  var HQIC={
    projects:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M7.5 9h9M7.5 12.5h9M7.5 16h5"/></svg>',
    project:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 7.5 12 4l8 3.5v9L12 20l-8-3.5z"/><path d="M4 7.5 12 11l8-3.5M12 11v9"/></svg>',
    board:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="9.5" y="4" width="5" height="11" rx="1.5"/><rect x="16" y="4" width="5" height="7" rx="1.5"/></svg>',
    crew:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="9" cy="8.5" r="3"/><circle cx="16.5" cy="9.5" r="2.3"/><path d="M3.5 19c.9-3 3-4.6 5.5-4.6s4.6 1.6 5.5 4.6M14.5 14.9c2.4-.4 4.5.9 5.5 3.6"/></svg>',
    insights:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 19.5h16"/><rect x="5.5" y="11" width="3" height="6" rx="1"/><rect x="10.5" y="7" width="3" height="10" rx="1"/><rect x="15.5" y="4.5" width="3" height="12.5" rx="1"/></svg>',
    brief:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="13" r="4"/><path d="M12 4v2.5M4.5 13H3M21 13h-1.5M6.3 7.3l1.1 1.1M17.7 7.3l-1.1 1.1M5 19.5h14"/></svg>',
    calendar:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.4" fill="currentColor"/></svg>',
    media:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor"/></svg>',
    viewer:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 3.5h8l4 4V20.5H6z"/><path d="M14 3.5v4h4M9 12h6M9 15.5h6"/></svg>',
    activity:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 12h4l2.5-6 4 12 2.5-6h5"/></svg>'};
  var HQDEF={
    projects:{t:"PROJECTS",ta:"المشاريع",w:470},project:{t:"PROJECT",ta:"المشروع",w:640},board:{t:"TASK BOARD",ta:"لوحة المهام",w:460},crew:{t:"CREW",ta:"الفريق",w:560},
    insights:{t:"INSIGHTS",ta:"المؤشرات",w:430},brief:{t:"MORNING BRIEF",ta:"موجز الصبح",w:460},calendar:{t:"CALENDAR",ta:"التقويم",w:580},media:{t:"MEDIA",ta:"الميديا",w:660},viewer:{t:"FILE",ta:"ملف",w:700},activity:{t:"ACTIVITY",ta:"النشاط",w:460}};
  var HQORDER=["projects","project","board","crew","insights","brief","calendar","media","viewer","activity"];
  var PSTAT={"On track":{g:"●",c:"ok"},"Waiting on 39":{g:"◐",c:"wait"},"Blocked":{g:"■",c:"bad"},"Stale":{g:"○",c:"stale"},"Archived":{g:"–",c:"stale"}};
  var TSTATES=["Received","In progress","Review","Awaiting approval","Accepted","Blocked","Delivered"];
  var PTABS=["Overview","Tasks","Approvals","Files","Dates","Activity"];
  function hqE(t){return esc(t);}
  function hqAgent(code){var n=nodes[code];return n?n.agent.name:(code||"");}
  function hqAgo(iso){if(!iso)return "";var s=(Date.now()-Date.parse(iso))/1000;if(s<60)return L("just now","دلوقتي");if(s<3600)return Math.round(s/60)+L(" min ago"," دقيقة");if(s<86400)return Math.round(s/3600)+L(" h ago"," ساعة");return Math.round(s/86400)+L(" d ago"," يوم");}
  function hqDay(d){if(!d)return "";var x=new Date(d+"T12:00:00");return x.toLocaleDateString(LANG==="ar"?"ar-EG":"en-GB",{weekday:"short",day:"numeric",month:"short"});}
  function hqToday(){var d=new Date();return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2);}
  function hqPill(st){var p=PSTAT[st]||{g:"·",c:"stale"};return '<span class="hqpill '+p.c+'"><i>'+p.g+'</i>'+hqE(st)+'</span>';}
  function hqProg(v){return v==null?'<span class="hqnot">'+L("No tasks yet","لسه مفيش مهام")+'</span>':'<div class="hqbar" role="img" aria-label="'+v+'% done"><i style="width:'+v+'%"></i></div><span class="hqpc">'+v+'%</span>';}
  function hqApi(what,q){return fetch(withT(BASE+"/api/reg/"+what+(q?"?"+q:"")),{cache:"no-store",headers:TOKEN?{Authorization:"Bearer "+TOKEN}:{}}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||r.status);return j;});});}
  var HQREQ={};
  function hqSend(op,args){return new Promise(function(res){var id="R"+(++HQ.reqN);HQREQ[id]=res;send({type:"reg",id:id,op:op,args:args});setTimeout(function(){if(HQREQ[id]){delete HQREQ[id];res({error:L("No answer from the brain.","الـ brain ما ردّش.")});}},8000);});}
  function hqFileUrl(f){if(!f)return "";if(f.url)return withT(BASE+f.url);if(f.folder)return withT(BASE+"/dfile/"+encodeURIComponent(f.folder)+"/"+encodeURIComponent(f.name));
    if(f.path){var p=String(f.path),k=p.indexOf("/workspace/"),kd=p.indexOf("/deliverables/"),pre="/wfile/";   // 1 Dec BN: a path under deliverables/ goes to /dfile/ (was sent to /wfile/ and answered 404)
      if(kd>=0&&(k<0||kd<k)){p=p.slice(kd+14);pre="/dfile/";}else if(k>=0)p=p.slice(k+11);else p=p.replace(/^\/+/,"");
      return withT(BASE+pre+p.split("/").map(encodeURIComponent).join("/"));}return "";}
  function hqKind(n){n=String(n||"").toLowerCase();return /\.pdf$/.test(n)?"pdf":/\.html?$/.test(n)?"html":/\.(png|jpe?g|webp|gif|svg)$/.test(n)?"image":/\.(mp4|mov|webm|m4v)$/.test(n)?"video":/\.(mp3|wav|m4a)$/.test(n)?"audio":"text";}

  /* ---------- the window frame ---------- */
  function hqBuild(id){var d=HQDEF[id],el=document.createElement("section");el.id="hq-"+id;el.className="mw hq hq-"+id+" off";el.setAttribute("role","dialog");el.setAttribute("aria-label",d.t);
    el.innerHTML='<header class="mwh"><button type="button" class="mwb bk" title="'+L("Back","رجوع")+'" hidden>&#8249;</button><span class="ic">'+HQIC[id]+'</span><div class="tt"><b>'+L(d.t,d.ta)+'</b><span class="sub"></span></div>'+
      '<button type="button" class="mwb wd" title="'+L("Wider","أعرض")+'">'+'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/></svg></button>'+
      '<button type="button" class="mwb mn" title="'+L("Minimise","صغّر")+'">'+IC.min+'</button><button type="button" class="mwb x" title="'+L("Close","اقفل")+'">'+IC.x+'</button></header><div class="mwbody hqb"></div>';
    document.body.append(el);var s=(lsGet("hamza.hq")||{})[id]||{};HQ.st[id]={id:id,open:false,min:false,wide:!!s.wide,moved:s.x!=null,x:s.x,y:s.y,opts:{},hist:[],user:false};HQ.el[id]=el;
    el.querySelector(".x").onclick=function(){hqClose(id,true);};el.querySelector(".mn").onclick=function(){hqMin(id,!HQ.st[id].min,true);};
    el.querySelector(".wd").onclick=function(){var w=HQ.st[id];w.wide=!w.wide;el.classList.toggle("wide",w.wide);hqSave();hqPlace(id);};
    el.querySelector(".bk").onclick=function(){var w=HQ.st[id];if(w.hist.length){var o=w.hist.pop();w.opts=o;hqRender(id);}};
    el.addEventListener("pointerdown",function(){hqFocus(id);},true);
    hqDrag(id);hqSwipe(id);return el;}
  function hqDrag(id){var el=HQ.el[id],h=el.querySelector(".mwh"),w=HQ.st[id],d=null;
    h.addEventListener("pointerdown",function(e){if(e.button!==0||e.target.closest("button")||el.classList.contains("sheet"))return;var r=el.getBoundingClientRect();d={dx:e.clientX-r.left,dy:e.clientY-r.top,x0:e.clientX,y0:e.clientY,on:false};h.setPointerCapture(e.pointerId);});
    h.addEventListener("pointermove",function(e){if(!d)return;if(!d.on&&Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<5)return;if(!d.on){d.on=true;el.classList.add("grab");}w.moved=true;hqPut(id,e.clientX-d.dx,e.clientY-d.dy);userInput();});
    h.addEventListener("pointerup",function(){if(d&&d.on){el.classList.remove("grab");hqSave();}d=null;});
    h.addEventListener("dblclick",function(e){if(e.target.closest("button"))return;w.moved=false;w.x=w.y=null;hqSave();hqPlace(id);});}
  function hqSwipe(id){var b=HQ.el[id].querySelector(".hqb"),s=null;
    b.addEventListener("pointerdown",function(e){if(e.pointerType==="mouse"||e.target.closest("input,select,textarea,.hqcols,.hqstrip,video,iframe"))return;s={x:e.clientX,y:e.clientY,t:Date.now()};});
    b.addEventListener("pointerup",function(e){if(!s)return;var dx=e.clientX-s.x,dy=e.clientY-s.y,dt=Date.now()-s.t;s=null;if(dt<700&&Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.6)hqFlip(id,dx<0?1:-1);});}
  function hqPut(id,x,y){var el=HQ.el[id],w=HQ.st[id],r=el.getBoundingClientRect();x=Math.max(4,Math.min(innerWidth-Math.min(r.width,160),x));y=Math.max(4,Math.min(innerHeight-52,y));w.x=x;w.y=y;el.style.left=x+"px";el.style.top=y+"px";}
  function hqSave(){var o={};Object.keys(HQ.st).forEach(function(k){var w=HQ.st[k];o[k]={wide:w.wide,x:w.moved?w.x:null,y:w.moved?w.y:null};});lsSet("hamza.hq",o);}
  function hqSheet(){return mwIsSheet();}
  function hqPlace(id){var el=HQ.el[id],w=HQ.st[id];if(!w.open)return;var sheet=hqSheet();el.classList.toggle("sheet",sheet);
    if(sheet){el.style.left=el.style.top=el.style.width="";return;}
    var cs=getComputedStyle(document.documentElement),E=parseFloat(cs.getPropertyValue("--e"))||16,band=parseFloat(cs.getPropertyValue("--band"))||70;
    var leftCol=E+Math.min(360,innerWidth*.28)+14,right=innerWidth-E-(document.body.classList.contains("carding")?Math.min(400,innerWidth*.3)+14:0);
    var want=Math.min((w.wide?1.55:1)*HQDEF[id].w,Math.max(340,right-leftCol));el.style.width=Math.round(want)+"px";
    if(w.moved&&w.x!=null)return hqPut(id,w.x,w.y);
    var k=HQ.order.filter(function(x){return HQ.st[x].open&&!HQ.st[x].moved;}).indexOf(id);if(k<0)k=0;
    var x=Math.max(leftCol,Math.min(right-want,(leftCol+right-want)/2))+k*26,y=band+k*26;el.style.left=Math.round(Math.min(x,innerWidth-want-E))+"px";el.style.top=Math.round(y)+"px";}
  function hqFocus(id){var el=HQ.el[id];if(!el)return;HQ.z++;el.style.zIndex=HQ.z>55?(HQ.z=41):HQ.z;HQ.order=HQ.order.filter(function(x){return x!==id;});HQ.order.push(id);
    Object.keys(HQ.el).forEach(function(k){HQ.el[k].classList.toggle("front",k===id);});hqReport();}
  function hqOpen(id,opts,who){if(!HQDEF[id])return false;if(hqSheet()&&$("hzw").classList.contains("show"))try{hzShow(false);}catch(e){}var el=HQ.el[id]||hqBuild(id),w=HQ.st[id];
    if(opts&&w.open&&JSON.stringify(opts)!==JSON.stringify(w.opts)&&(id==="project"||id==="crew"||id==="viewer"))w.hist.push(w.opts);if(w.hist.length>8)w.hist.shift();
    if(opts)w.opts=opts;w.user=who==="tarek";
    if(!hqSheet()&&!(opts&&opts.keep)){Object.keys(HQ.st).forEach(function(k){if(k!==id&&HQ.st[k].open)hqClose(k);});try{$("more").classList.remove("open");var lq=$("hqlaunch");if(lq)lq.classList.remove("open");}catch(e){}}   // v1.27 one panel at a time: moving to another panel closes the last one
    if(hqSheet()){Object.keys(HQ.st).forEach(function(k){if(k!==id&&HQ.st[k].open)hqClose(k);});try{Object.keys(MW).forEach(function(k){if(MW[k].sheetOpen){MW[k].sheetOpen=false;}});mwLayout();}catch(e){}$("more").classList.remove("open");}
    w.open=true;w.min=false;el.classList.remove("off","min");el.classList.toggle("wide",w.wide);if(HQ.order.indexOf(id)<0)HQ.order.push(id);
    hqPlace(id);hqFocus(id);hqRender(id);hqBodyClass();hqLauncherSync();if(who==="tarek")hqTell("opened",id);return true;}
  function hqClose(id,user){var w=HQ.st[id];if(!w||!w.open)return;w.open=false;HQ.el[id].classList.add("off");var v=HQ.el[id].querySelector("video");if(v)try{v.pause();}catch(e){}
    if(id==="viewer"||id==="media")setTimeout(function(){if(!w.open)HQ.el[id].querySelector(".hqb").innerHTML="";},400);
    HQ.order=HQ.order.filter(function(x){return x!==id;});hqBodyClass();hqLauncherSync();hqReport();if(user)hqTell("closed",id);}
  function hqMin(id,on,user){var w=HQ.st[id];if(!w||!w.open)return;w.min=on;HQ.el[id].classList.toggle("min",on);hqReport();if(user)hqTell(on?"minimised":"restored",id);}
  function hqBodyClass(){document.body.classList.toggle("hqsheet",hqSheet()&&Object.keys(HQ.st).some(function(k){return HQ.st[k].open;}));}
  function hqSub(id,t){var s=HQ.el[id]&&HQ.el[id].querySelector(".sub");if(s)s.textContent=t||"";}
  function hqRender(id){var w=HQ.st[id];if(!w||!w.open)return;var b=HQ.el[id].querySelector(".hqb");HQ.el[id].querySelector(".bk").hidden=!w.hist.length;
    try{({projects:rProjects,project:rProject,board:rBoard,crew:rCrew,insights:rInsights,brief:rBrief,calendar:rCalendar,media:rMedia,viewer:rViewer,activity:rActivity})[id](b,w.opts||{},w);}catch(e){b.innerHTML='<div class="empty">'+hqE(L("Could not draw this panel: ","مش قادر أعرض اللوحة: ")+e.message)+'</div>';}}
  function hqFlip(id,dir){var w=HQ.st[id],o=w.opts||{};
    if(id==="project"){var i=PTABS.indexOf(o.tab||"Overview");o.tab=PTABS[(i+dir+PTABS.length)%PTABS.length];hqRender(id);}
    else if(id==="crew"){var list=agents.map(function(a){return a.code;}),j=list.indexOf(o.code);o.code=list[(j+dir+list.length)%list.length];hqRender(id);}
    else if(id==="calendar"){HQ.cal.m+=dir;if(HQ.cal.m>11){HQ.cal.m=0;HQ.cal.y++;}if(HQ.cal.m<0){HQ.cal.m=11;HQ.cal.y--;}rCalendar(HQ.el.calendar.querySelector(".hqb"),o,w);}
    else if(id==="projects"){var F=["All","On track","Waiting on 39","Blocked","Stale"],k=F.indexOf(o.filter||"All");o.filter=F[(k+dir+F.length)%F.length];hqRender(id);}
    else if(id==="media"){hqMediaGo(dir);}
    userInput();hqReport();}
  addEventListener("resize",function(){clearTimeout(HQ.rt);HQ.rt=setTimeout(function(){Object.keys(HQ.st).forEach(hqPlace);hqBodyClass();},90);});
  addEventListener("keydown",function(e){if(e.key!=="Escape"||MWFS.id)return;var top=HQ.order.slice().reverse().find(function(k){return HQ.st[k].open&&!HQ.st[k].min;});
    if(top&&!e.target.closest("input,textarea,select")){e.stopImmediatePropagation();
      if(typeof WSH!=="undefined"&&WSH.kopen&&typeof wsK==="function"){wsK(false);return;}   // v1.46 Escape closes the whole Workspace, not just the panel under it
      hqClose(top,true);}},true);

  /* ---------- data ---------- */
  function hqLoad(what,q,key){key=key||what+(q||"");if(HQ.busy[key])return HQ.busy[key];
    var p=hqApi(what,q).then(function(j){HQ.data[key]=j;delete HQ.busy[key];return j;},function(e){delete HQ.busy[key];throw e;});HQ.busy[key]=p;return p;}
  function hqWait(b,txt){if(!b.firstChild)b.innerHTML='<div class="empty">'+hqE(txt||L("Loading…","بيحمّل…"))+'</div>';}
  function hqFail(b,e){b.innerHTML='<div class="empty">'+hqE(L("Could not load: ","مش قادر أحمّل: ")+(e&&e.message||e))+'</div>';}
  var hqRefT=null;function hqRefresh(){clearTimeout(hqRefT);hqRefT=setTimeout(function(){HQ.data={};Object.keys(HQ.st).forEach(function(k){if(HQ.st[k].open&&k!=="media"&&k!=="viewer")hqRender(k);});},350);}

  /* ---------- PROJECTS ---------- */
  function rProjects(b,o){var F=["All","On track","Waiting on 39","Blocked","Stale"],f=o.filter||"All";hqWait(b);
    hqLoad("snapshot").then(function(s){HQ.snap=s;var ps=s.projects.filter(function(p){return f==="All"||p.status===f;});
      hqSub("projects",s.projects.length+L(" projects"," مشروع")+(s.insights&&s.insights.overall!=null?"  ·  "+s.insights.overall+L("% overall","% إجمالي"):""));
      var h='<div class="hqchips" role="tablist">'+F.map(function(c){var n=c==="All"?s.projects.length:s.projects.filter(function(p){return p.status===c;}).length;return '<button type="button" class="'+(c===f?"on":"")+'" data-f="'+c+'">'+hqE(c)+' <em>'+n+'</em></button>';}).join("")+'</div>';
      h+='<div class="hqrows">'+(ps.length?ps.map(function(p){return '<button type="button" class="hqrow" data-p="'+hqE(p.id)+'"><div class="g"><b>'+hqE(p.name)+'</b><small>'+hqE([p.client&&p.client!==p.name?p.client:"",p.need?L("Needs you: ","محتاجك: ")+p.need:(p.next_date?hqDay(p.next_date.date)+" · "+p.next_date.title:hqAgo(p.last_activity))].filter(Boolean).join("  ·  "))+'</small>'+
        '<div class="pr">'+hqProg(p.progress)+'</div></div>'+hqPill(p.status)+'</button>';}).join(""):'<div class="empty">'+hqE(f==="All"?L("No projects yet. Brief Hamza or Karsa and the project appears here by itself.","لسه مفيش مشاريع. ابعت brief لهمزة أو Karsa والمشروع هيظهر هنا لوحده."):L("Nothing in this filter. Tap All to see every project.","مفيش حاجة هنا. دوس All تشوف كل المشاريع."))+'</div>')+'</div>';
      h+='<form class="hqadd"><input name="n" placeholder="'+L("New project name","اسم مشروع جديد")+'" autocomplete="off"><input name="c" placeholder="'+L("Client (optional)","العميل (اختياري)")+'" autocomplete="off"><button>'+L("Add","ضيف")+'</button></form>';
      h+='<div class="hqsrc">'+L("From the project register on the Mac","من سجل المشاريع على الماك")+(s.archived?"  ·  "+s.archived+L(" archived"," متأرشف"):"")+'</div>';b.innerHTML=h;
      b.querySelectorAll("[data-f]").forEach(function(x){x.onclick=function(){o.filter=x.getAttribute("data-f");rProjects(b,o);hqReport();};});
      b.querySelectorAll("[data-p]").forEach(function(x){x.onclick=function(){hqOpen("project",{id:x.getAttribute("data-p"),tab:"Overview"},"tarek");};});
      b.querySelector(".hqadd").onsubmit=function(e){e.preventDefault();var n=this.n.value.trim();if(!n)return;hqSend("update",{action:"create",name:n,client:this.c.value.trim()||null}).then(hqDone);};
    },function(e){hqFail(b,e);});}
  function hqDone(r){if(r&&r.error)toast(r.error);else if(r&&r.say)toast(r.say);hqRefresh();}

  /* ---------- PROJECT PAGE ---------- */
  function rProject(b,o,w){if(!o.id){b.innerHTML='<div class="empty">'+L("Pick a project from Projects.","اختار مشروع من المشاريع.")+'</div>';return;}hqWait(b);var tab=o.tab||"Overview";
    hqLoad("project","id="+encodeURIComponent(o.id)).then(function(p){HQ.el.project.querySelector(".tt b").textContent=p.name.toUpperCase();hqSub("project",[p.client,p.status,p.progress!=null?p.progress+"%":""].filter(Boolean).join("  ·  "));
      var h='<div class="hqhd">'+hqPill(p.status)+'<div class="pr">'+hqProg(p.progress)+'</div><span class="hqmeta">'+hqE([p.priority!=="normal"?p.priority:"",p.due?L("due ","التسليم ")+hqDay(p.due):""].filter(Boolean).join("  ·  "))+'</span></div>';
      if(p.need)h+='<div class="hqneed"><b>'+L("NEEDS YOU","محتاجك")+'</b><span>'+hqE(p.need)+'</span><button type="button" class="hqbtn" data-a="need">'+L("Answered","اتحلّت")+'</button></div>'+((p.chains||[]).length?'<div data-cp="'+hqE(p.chains[p.chains.length-1])+'"></div>':'');
      h+='<div class="hqtabs" role="tablist">'+PTABS.map(function(t){var n=t==="Tasks"?p.tasks.length:t==="Files"?p.files.length:t==="Approvals"?p.approvals.length:t==="Dates"?p.dates.length:null;return '<button type="button" role="tab" aria-selected="'+(t===tab)+'" class="'+(t===tab?"on":"")+'" data-t="'+t+'">'+hqE(t)+(n?" <em>"+n+"</em>":"")+'</button>';}).join("")+'</div><div class="hqpane">';
      if(tab==="Overview"){h+='<p class="hqsum">'+hqE(p.summary||L("No summary yet.","لسه مفيش ملخص."))+'</p><div class="hqkpis">'+
          [[p.tasks.length,L("tasks","مهام")],[p.counts.Accepted+p.counts.Delivered,L("done","خلص")],[p.waiting,L("waiting on you","مستنيك")],[p.files.length,L("files","ملفات")]].map(function(k){return '<div><b>'+k[0]+'</b><span>'+k[1]+'</span></div>';}).join("")+'</div>';
        if(p.crew.length)h+='<div class="hqlb">'+L("CREW","الفريق")+'</div><div class="hqcrew">'+p.crew.map(function(c){return '<button type="button" data-c="'+hqE(c)+'"><i style="background:#'+(ACOL[c]||0x8d9ab5).toString(16).padStart(6,"0")+'"></i>'+hqE(hqAgent(c))+'</button>';}).join("")+'</div>';
        if(p.next_date)h+='<div class="hqlb">'+L("NEXT","الجاي")+'</div><div class="hqline">'+hqE(hqDay(p.next_date.date)+"  ·  "+p.next_date.title)+'</div>';
        if(p.drive)h+='<div class="hqlb">DRIVE</div><a class="hqlink" href="'+hqE(p.drive)+'" target="_blank" rel="noopener">'+hqE(p.drive)+'</a>';
        h+='<div class="hqlb">'+L("LATEST","آخر حاجة")+'</div>'+p.activity.slice(0,4).map(function(a){return '<div class="hqline"><small>'+hqAgo(a.at)+'</small> '+hqE(a.text)+'</div>';}).join("");}
      else if(tab==="Tasks"){h+=hqTaskCols(p.tasks,true)+'<form class="hqadd"><input name="t" placeholder="'+L("New task","مهمة جديدة")+'" autocomplete="off"><select name="o"><option value="">'+L("Tarek","طارق")+'</option>'+agents.map(function(a){return '<option value="'+a.code+'">'+hqE(a.name)+'</option>';}).join("")+'</select><input name="d" type="date"><button>'+L("Add","ضيف")+'</button></form>';}
      else if(tab==="Approvals"){var nw=p.approvals.filter(function(a){return a.state==="waiting";}).length;if(nw)h+='<button type="button" class="hqbtn ok rvgo">'+L("Review "+nw+" one by one","راجع "+nw+" واحدة واحدة")+'</button>';h+=p.approvals.length?p.approvals.map(function(a){return '<div class="hqappr '+(a.state==="waiting"?"wait":"")+'"><div><b>'+hqE(a.state==="waiting"?L("Waiting for your approval","مستني موافقتك"):a.state)+'</b><small>'+hqE(hqAgo(a.decided||a.at)+(a.revision?"  ·  revision "+a.revision:"")+(a.note?"  ·  "+a.note:""))+'</small></div>'+(a.state==="waiting"?'<div data-cp="'+hqE(a.chain)+'"></div>':'')+
          (a.state==="waiting"?'<div class="hqbtns"><input placeholder="'+L("Note to send back","ملاحظة للرجوع")+'" data-n="'+hqE(a.chain)+'"><button type="button" class="hqbtn ok" data-ok="'+hqE(a.chain)+'">'+L("Approve","وافق")+'</button><button type="button" class="hqbtn" data-sb="'+hqE(a.chain)+'">'+L("Send back","رجّعه")+'</button></div>':'')+'</div>';}).join(""):'<div class="empty">'+L("Nothing has come to you for approval on this project yet.","لسه مفيش حاجة جاتلك للموافقة في المشروع ده.")+'</div>';}
      else if(tab==="Files"){h+=p.files.length?'<div class="hqfiles">'+p.files.map(function(f,i){var k=f.kind==="deck"?"DECK":hqKind(f.name).toUpperCase();return '<button type="button" class="hqfile" data-i="'+i+'"><span class="k">'+k+'</span><span class="n">'+hqE(f.name)+'</span><small>'+hqE((f.agent?hqAgent(f.agent)+"  ·  ":"")+hqAgo(f.at))+'</small></button>';}).join("")+'</div>':'<div class="empty">'+L("No files yet. The team's work lands here as it is written.","لسه مفيش ملفات. شغل الفريق بيظهر هنا أول ما يتكتب.")+'</div>';}
      else if(tab==="Dates"){h+=(p.dates.length?p.dates.map(function(d){return '<div class="hqdate '+(d.date<hqToday()?"past":"")+'"><b>'+hqE(hqDay(d.date))+(d.time?" "+d.time:"")+'</b><span>'+hqE(d.title)+'</span><em>'+hqE(d.kind)+'</em>'+(d.derived?"":'<button type="button" class="hqbtn" data-dd="'+hqE(d.id)+'">'+L("Done","تم")+'</button>')+'</div>';}).join(""):'<div class="empty">'+L("No dates on this project.","مفيش مواعيد على المشروع ده.")+'</div>')+hqDateForm(p.id);}
      else{h+=p.activity.map(function(a){return '<div class="hqline"><small>'+hqAgo(a.at)+'</small> '+hqE(a.text)+'</div>';}).join("")||'<div class="empty">—</div>';}
      h+='</div>';b.innerHTML=h;
      b.querySelectorAll("[data-t]").forEach(function(x){x.onclick=function(){o.tab=x.getAttribute("data-t");rProject(b,o,w);hqReport();};});
      b.querySelectorAll("[data-c]").forEach(function(x){x.onclick=function(){hqOpen("crew",{code:x.getAttribute("data-c")},"tarek");};});
      var nb=b.querySelector('[data-a="need"]');if(nb)nb.onclick=function(){hqSend("update",{action:"resolve_need",project:p.id}).then(hqDone);};
      b.querySelectorAll("[data-i]").forEach(function(x){x.onclick=function(){var f=p.files[+x.getAttribute("data-i")];hqOpen("viewer",{file:f,project:p.name},"tarek");};});
      b.querySelectorAll("[data-ok]").forEach(function(x){x.onclick=function(){send({type:"decision",chainId:x.getAttribute("data-ok"),decision:"approve",mailTo:""});toast(L("Approved.","اتوافق عليه."));setTimeout(hqRefresh,600);};});
      b.querySelectorAll("[data-sb]").forEach(function(x){x.onclick=function(){var c=x.getAttribute("data-sb"),n=b.querySelector('[data-n="'+c+'"]');if(!n.value.trim()){n.focus();n.placeholder=L("Write a note first","اكتب ملاحظة الأول");return;}send({type:"decision",chainId:c,decision:"send_back",note:n.value.trim()});toast(L("Sent back.","اترجع."));setTimeout(hqRefresh,600);};});
      b.querySelectorAll("[data-dd]").forEach(function(x){x.onclick=function(){hqSend("date",{action:"done",id:x.getAttribute("data-dd")}).then(hqDone);};});
      hqTaskWire(b,p.id);hqDateWire(b);hqCpFill(b,p.name);var rg=b.querySelector(".rvgo");if(rg)rg.onclick=function(){var f=p.approvals.filter(function(a){return a.state==="waiting";})[0];rvOpen(f&&f.chain);};
      var tf=b.querySelector(".hqpane>.hqadd");if(tf&&tab==="Tasks")tf.onsubmit=function(e){e.preventDefault();var t=this.t.value.trim();if(!t)return;hqSend("update",{action:"add_task",project:p.id,title:t,owner:this.o.value||null,due:this.d.value||null}).then(hqDone);};
    },function(e){hqFail(b,e);});}
  function hqDateForm(pid){return '<form class="hqadd hqdf" data-p="'+hqE(pid||"")+'"><input name="t" placeholder="'+L("What","إيه")+'" autocomplete="off"><input name="d" type="date" value="'+hqToday()+'"><input name="h" type="time"><select name="k">'+["deadline","shoot","approval","meeting","reminder"].map(function(k){return '<option>'+k+'</option>';}).join("")+'</select>'+
    '<select name="r" title="'+L("Remind me","فكّرني")+'"><option value="">'+L("No reminder","من غير تذكير")+'</option><option value="0">'+L("At the time","في الميعاد")+'</option><option value="60">'+L("1 hour before","قبلها بساعة")+'</option><option value="1440">'+L("1 day before","قبلها بيوم")+'</option></select><button>'+L("Add date","ضيف ميعاد")+'</button></form>';}
  function hqDateWire(b){b.querySelectorAll(".hqdf").forEach(function(f){f.onsubmit=function(e){e.preventDefault();var t=this.t.value.trim();if(!t||!this.d.value)return;
    hqSend("date",{action:"add",title:t,date:this.d.value,time:this.h.value||null,kind:this.k.value,project:f.getAttribute("data-p")||null,remind_before_minutes:this.r.value===""?null:+this.r.value}).then(hqDone);};});}

  /* ---------- tasks as columns (project tab and the board) ---------- */
  function hqTaskCols(tasks,compact){return '<div class="hqcols'+(compact?" compact":"")+'">'+TSTATES.map(function(s){var ts=tasks.filter(function(t){return t.status===s;});
      return '<div class="hqcol" data-s="'+s+'"><h5>'+hqE(s)+' <em>'+ts.length+'</em></h5>'+ts.map(function(t){var od=t.due&&t.due<hqToday()&&s!=="Accepted"&&s!=="Delivered";
        return '<div class="hqcard" draggable="true" data-task="'+hqE(t.id)+'" data-proj="'+hqE(t.project||"")+'" tabindex="0"><b>'+hqE(t.title)+'</b><small>'+hqE([t.project_name||"",hqAgent(t.owner)].filter(Boolean).join("  ·  "))+'</small>'+
          (t.due?'<span class="due'+(od?" od":"")+'">'+(od?L("overdue ","متأخر "):"")+hqE(hqDay(t.due))+'</span>':"")+(t.result?'<p>'+hqE(t.result)+'</p>':"")+'</div>';}).join("")+'</div>';}).join("")+'</div>';}
  function hqTaskWire(b,pid){var drag=null;
    b.querySelectorAll(".hqcard").forEach(function(c){c.addEventListener("dragstart",function(e){drag=c;c.classList.add("drag");try{e.dataTransfer.setData("text/plain",c.getAttribute("data-task"));}catch(x){}});
      c.addEventListener("dragend",function(){c.classList.remove("drag");drag=null;});
      c.onclick=function(){hqTaskMenu(c,pid||c.getAttribute("data-proj"));};c.onkeydown=function(e){if(e.key==="Enter")hqTaskMenu(c,pid||c.getAttribute("data-proj"));};});
    b.querySelectorAll(".hqcol").forEach(function(col){col.addEventListener("dragover",function(e){if(drag){e.preventDefault();col.classList.add("over");}});col.addEventListener("dragleave",function(){col.classList.remove("over");});
      col.addEventListener("drop",function(e){e.preventDefault();col.classList.remove("over");if(!drag)return;var tid=drag.getAttribute("data-task"),p=pid||drag.getAttribute("data-proj"),st=col.getAttribute("data-s");col.append(drag);
        hqSend("update",{action:"move_task",project:p,task_id:tid,status:st}).then(hqDone);hqTell("moved a task to "+st,"board");});});}
  function hqTaskMenu(card,pid){var old=document.querySelector(".hqmenu");if(old)old.remove();var m=document.createElement("div");m.className="hqmenu";
    m.innerHTML='<b>'+L("MOVE TO","انقل لـ")+'</b>'+TSTATES.map(function(s){return '<button type="button" data-s="'+s+'">'+hqE(s)+'</button>';}).join("")+'<label>'+L("Due","التسليم")+' <input type="date"></label><button type="button" class="o">'+L("Open project","افتح المشروع")+'</button><button type="button" class="x">'+L("Close","اقفل")+'</button>';
    card.after(m);var tid=card.getAttribute("data-task");
    m.querySelectorAll("[data-s]").forEach(function(x){x.onclick=function(){hqSend("update",{action:"move_task",project:pid,task_id:tid,whole_brief:card.getAttribute("data-brief")==="1",status:x.getAttribute("data-s")}).then(hqDone);m.remove();};});
    m.querySelector("input").onchange=function(){hqSend("update",{action:"set_task_due",project:pid,task_id:tid,due:this.value}).then(hqDone);m.remove();};
    m.querySelector(".o").onclick=function(){m.remove();hqOpen("project",{id:pid,tab:"Tasks"},"tarek");};m.querySelector(".x").onclick=function(){m.remove();};}

  /* ---------- TASK BOARD ---------- */
  /* v1.27 the task board is one card at a time: three piles (needs you, working, done), swipe or arrow through them, tap a card to move it */
  var TPILE={need:["Awaiting approval","Blocked"],work:["Received","In progress","Review"],done:["Accepted","Delivered"]};
  function rBoard(b,o){var pid=o.project||"";hqWait(b);Promise.all([hqLoad("board",pid?"project="+encodeURIComponent(pid):""),hqLoad("snapshot")]).then(function(r){var cols=r[0].columns,s=r[1],all=[];cols.forEach(function(c){all=all.concat(c.tasks);});
      var pile=function(k){return all.filter(function(t){return TPILE[k].indexOf(t.status)>=0;});},cnt={need:pile("need").length,work:pile("work").length,done:pile("done").length};
      if(!o.pile)o.pile=cnt.need?"need":cnt.work?"work":"done";var list=pile(o.pile);o.i=Math.max(0,Math.min(list.length-1,o.i||0));
      hqSub("board",all.length+L(" briefs and tasks"," brief ومهمة")+(pid?"  ·  "+((s.projects.find(function(p){return p.id===pid;})||{}).name||pid):""));
      var lab={need:L("Needs you","محتاجك"),work:L("Working","شغالين"),done:L("Done","خلص")};
      var h='<div class="tbtop"><div class="tbpiles" role="tablist">'+["need","work","done"].map(function(k){return '<button type="button" role="tab" data-p="'+k+'" class="'+(k===o.pile?"on":"")+'" aria-selected="'+(k===o.pile)+'">'+lab[k]+' <em>'+cnt[k]+'</em></button>';}).join("")+'</div>'+
        '<select class="pf" aria-label="'+L("Project","المشروع")+'"><option value="">'+L("All projects","كل المشاريع")+'</option>'+s.projects.map(function(p){return '<option value="'+hqE(p.id)+'"'+(p.id===pid?" selected":"")+'>'+hqE(p.name)+'</option>';}).join("")+'</select></div>';
      if(!list.length)h+='<div class="tbempty">'+(o.pile==="need"?L("Nothing is waiting on you.","مفيش حاجة مستنياك."):o.pile==="work"?L("Nobody is working on a task right now.","مفيش حد شغال على مهمة دلوقتي."):L("No finished tasks yet.","مفيش مهام خلصت لسه."))+'</div>';
      else{var t=list[o.i],od=t.due&&t.due<hqToday()&&o.pile!=="done";
        h+='<div class="tbdeck"><button type="button" class="tbnav" data-d="-1" aria-label="'+L("Previous task","المهمة اللي قبل")+'"'+(o.i?"":" disabled")+'>&#8249;</button>'+
          '<div class="tbcard hqcard s-'+o.pile+'" data-task="'+hqE(t.id)+'" data-proj="'+hqE(t.project||"")+'"'+(t.brief?' data-brief="1"':"")+' tabindex="0" role="button" aria-label="'+hqE(t.title)+'">'+
          '<span class="tbst">'+hqE(t.status)+'</span><b>'+hqE(t.title)+'</b><small>'+hqE([t.project_name||"",t.steps?t.steps.length+L(" steps"," خطوات"):hqAgent(t.owner)].filter(Boolean).join("  ·  "))+'</small>'+
          (t.steps?'<div class="tbsteps">'+t.steps.map(function(st){return '<span class="'+(/Accepted|Delivered|Review/.test(st.status)?"dn":/Blocked/.test(st.status)?"bl":/In progress/.test(st.status)?"wk":/Awaiting/.test(st.status)?"aw":"")+'">'+hqE(hqAgent(st.owner))+'</span>';}).join("")+'</div>':"")+
          (t.due?'<span class="due'+(od?" od":"")+'">'+(od?L("overdue ","متأخر "):"")+hqE(hqDay(t.due))+'</span>':"")+(t.result?'<p>'+hqE(t.result)+'</p>':"")+
          '<i class="tbhint">'+L("Tap to move it or set a date","دوس عشان تنقلها أو تحدد ميعاد")+'</i></div>'+
          '<button type="button" class="tbnav" data-d="1" aria-label="'+L("Next task","المهمة اللي بعد")+'"'+(o.i<list.length-1?"":" disabled")+'>&#8250;</button></div>'+
          '<div class="tbcount"><span class="mono">'+(o.i+1)+' / '+list.length+'</span><div class="tbdots">'+list.slice(0,12).map(function(_,k){return '<i class="'+(k===o.i?"on":"")+'"></i>';}).join("")+'</div></div>';}
      b.innerHTML=h;
      b.querySelector(".pf").onchange=function(){o.project=this.value;o.i=0;o.pile=null;rBoard(b,o);hqReport();};
      b.querySelectorAll("[data-p]").forEach(function(x){x.onclick=function(){o.pile=x.getAttribute("data-p");o.i=0;rBoard(b,o);};});
      var go=function(d){var n=o.i+d;if(n<0||n>=list.length)return;o.i=n;rBoard(b,o);};
      b.querySelectorAll(".tbnav").forEach(function(x){x.onclick=function(){go(+x.getAttribute("data-d"));};});
      var c=b.querySelector(".tbcard");if(c){var sx=null,dx=0,moved=false;
        c.addEventListener("pointerdown",function(e){sx=e.clientX;dx=0;moved=false;c.setPointerCapture(e.pointerId);});
        c.addEventListener("pointermove",function(e){if(sx==null)return;dx=e.clientX-sx;if(Math.abs(dx)>6)moved=true;c.style.transform="translateX("+dx+"px) rotate("+(dx*.02)+"deg)";});
        c.addEventListener("pointerup",function(){if(sx==null)return;sx=null;c.style.transform="";if(Math.abs(dx)>60)go(dx<0?1:-1);else if(!moved)hqTaskMenu(c,pid||c.getAttribute("data-proj"));});
        c.addEventListener("pointercancel",function(){sx=null;c.style.transform="";});
        c.onkeydown=function(e){if(e.key==="ArrowRight")go(1);else if(e.key==="ArrowLeft")go(-1);else if(e.key==="Enter")hqTaskMenu(c,pid||c.getAttribute("data-proj"));};}
    },function(e){hqFail(b,e);});}

  /* ---------- CREW ---------- */
  function rCrew(b,o){var code=o.code||(agents[0]&&agents[0].code);if(!code){b.innerHTML='<div class="empty">'+L("The team loads when the brain connects.","الفريق بيظهر لما الـ brain يتوصل.")+'</div>';return;}o.code=code;hqWait(b);
    hqLoad("crew","code="+code+(o.full?"&full=1":"")).then(function(c){hqSub("crew",c.name+"  ·  "+c.role);var col="#"+(ACOL[c.code]||0x8d9ab5).toString(16).padStart(6,"0"),n=c.numbers||{},live=LIVE[c.code];
      var h='<div class="hqstrip">'+agents.map(function(a){return '<button type="button" class="'+(a.code===code?"on":"")+'" data-c="'+a.code+'"><i style="background:#'+(ACOL[a.code]||0x8d9ab5).toString(16).padStart(6,"0")+'"></i>'+hqE(a.name)+'</button>';}).join("")+'</div>';
      h+='<div class="hqagent" style="--ac:'+col+'"><div class="av">'+hqE(c.code)+'</div><div><b>'+hqE(c.name)+'</b><span>'+hqE(c.role)+'</span></div><button type="button" class="hqbtn" data-a="focus">'+L("Show on the stage","وريه على الشاشة")+'</button></div>';
      if(c.summary)h+='<p class="hqsum">'+hqE(c.summary)+'</p>';
      if(c.delivers&&c.delivers.length)h+='<div class="hqtags">'+c.delivers.map(function(d){return '<span>'+hqE(d)+'</span>';}).join("")+'</div>';
      var asked=[];try{asked=RW.items.filter(function(x){return x.q&&x.q.code===c.code;});}catch(_){}
      if(asked.length)h+='<div class="hqlb ask">'+L("ASKED YOU","سألك")+'</div>'+asked.map(function(x){return '<div class="hqask"><div><b>'+hqE(String(x.q.question||"").split("\n")[0])+'</b><small>'+hqE(String(x.q.task||"").split("\n")[0].slice(0,120))+'</small></div><button type="button" class="hqbtn" data-ans="'+hqE(x.chainId)+'">'+L("Answer","جاوب")+'</button></div>';}).join("");
      h+='<div class="hqlb">'+L("NOW","دلوقتي")+'</div>'+(c.now||live&&live.state==="working"?'<div class="hqnow"><i></i><div><b>'+hqE((c.now&&c.now.task)||(live&&live.task)||"")+'</b><small>'+hqE((live&&live.peek)||(c.now&&c.now.steps.slice(-1)[0])||"")+'</small></div></div>':'<div class="hqline">'+L("Not working right now.","مش شغال دلوقتي.")+'</div>');
      h+='<div class="hqkpis">'+[[n.tasks!=null?n.tasks:0,L("tasks","مهام")],[n.blocked||0,L("blocked","وقف")],[n.approval_rate==null?"—":Math.round(n.approval_rate*100)+"%",L("approved","اتوافق")],[n.avg_minutes==null?"—":n.avg_minutes+"m",L("avg time","متوسط الوقت")]].map(function(k){return '<div><b>'+k[0]+'</b><span>'+k[1]+'</span></div>';}).join("")+'</div>';
      if(n.days){var mx=Math.max(1,Math.max.apply(null,n.days));h+='<div class="hqspark" aria-label="'+L("Tasks per day, last 14 days","المهام في اليوم، آخر ١٤ يوم")+'">'+n.days.map(function(v){return '<i style="height:'+Math.max(6,v/mx*100)+'%;opacity:'+(v?1:.25)+'"></i>';}).join("")+'</div>';}
      var fullOn=!!(o.full&&c.fullHistory),list=fullOn?c.fullHistory:c.recent;
      // v1.4 Tarek, 21 Nov 2026: "keep all agents' records clear and visible since day one" -- the toggle below
      // swaps the capped 15-task ledger view for the agent's complete, never-trimmed memory file on request.
      h+='<div class="hqlb">'+(fullOn?L("ALL TASKS, SINCE DAY ONE ("+list.length+")","كل المهام، من اليوم الأول ("+list.length+")"):L("PAST TASKS","المهام اللي فاتت"))+'</div>'+(list.length?list.map(function(t){return '<div class="hqtask '+(t.state||"done")+'"><div><b>'+hqE(t.task)+'</b><small>'+hqE(t.state?(t.state+"  ·  "+hqAgo(t.finished)):t.when)+'</small>'+(t.found?'<p>'+hqE(t.found)+'</p>':"")+'</div></div>';}).join(""):'<div class="hqline">'+L("No tasks yet.","لسه مفيش مهام.")+'</div>');
      h+='<button type="button" class="hqbtn" data-a="'+(fullOn?"recenthist":"fullhist")+'">'+(fullOn?L("Show recent only","اعرض الأخير بس"):L("Show full history, since day one","اعرض كل التاريخ، من اليوم الأول"))+'</button>';
      b.innerHTML=h;b.querySelectorAll("[data-ans]").forEach(function(x){x.onclick=function(){rvOpen(x.getAttribute("data-ans"));};});b.querySelectorAll("[data-c]").forEach(function(x){x.onclick=function(){o.code=x.getAttribute("data-c");o.full=false;rCrew(b,o);hqReport();hqTell("opened the crew page of "+hqAgent(o.code),"crew");};});
      b.querySelector('[data-a="focus"]').onclick=function(){try{focus(c.code);}catch(e){}};
      var fh=b.querySelector('[data-a="fullhist"]');if(fh)fh.onclick=function(){o.full=true;rCrew(b,o);};
      var rh=b.querySelector('[data-a="recenthist"]');if(rh)rh.onclick=function(){o.full=false;rCrew(b,o);};
      var on=b.querySelector(".hqstrip .on");if(on)try{on.scrollIntoView({block:"nearest",inline:"center"});}catch(e){}
    },function(e){hqFail(b,e);});}

  /* ---------- INSIGHTS ---------- */
  /* v1.28 ACTIVITY: the brain's running record (agents starting, steps finishing, stops, connection), newest first. It used to pop up beside the Menu. */
  function rActivity(b){var rows=[].slice.call($("log").children).map(function(d){var p=String(d.textContent||"").split(/\s{2,}/);var tm=/^\d\d:\d\d:\d\d$/.test(p[0])?p.shift():"";var ty=(p.shift()||"").replace(/_/g," ");var ag=p.length>1||/^[A-Z]{2}$/.test(p[0]||"")?p.shift():"";return {t:tm,ty:ty,ag:ag,m:p.join("  ")};}).filter(function(r){return r.ty||r.m;});
    hqSub("activity",rows.length?rows.length+L(" lines"," سطر"):"");
    if(!rows.length){b.innerHTML='<div class="empty">'+hqE(L("Nothing has happened yet. The brain's activity shows here as it works.","لسه مفيش حاجة. نشاط الـ brain هيظهر هنا وهو شغال."))+'</div>';return;}
    b.innerHTML='<div class="hqact">'+rows.map(function(r){return '<div class="r"><time>'+hqE(r.t)+'</time><div><b>'+hqE(r.ty)+(r.ag?' <i>'+hqE(/^[A-Z]{2}$/.test(r.ag)?hqAgent(r.ag):r.ag)+'</i>':'')+'</b>'+(r.m?'<span>'+hqE(r.m)+'</span>':'')+'</div></div>';}).join("")+'</div>';}
  function hqActivityTick(){var w=HQ.st.activity;if(!w||!w.open||HQ.actT)return;HQ.actT=setTimeout(function(){HQ.actT=0;hqRender("activity");},350);}
  function rInsights(b){hqWait(b);hqLoad("insights").then(function(s){var t=s.team||{},tot=Math.max(1,s.projects);hqSub("insights",s.projects+L(" projects"," مشروع"));
      var h='<div class="hqbig"><b>'+(s.overall==null?"—":s.overall+"%")+'</b><span>'+L("overall progress, all projects","التقدم الإجمالي، كل المشاريع")+'</span></div>';
      h+='<div class="hqdist">'+["On track","Waiting on 39","Blocked","Stale"].map(function(k){var v=s.by_status[k]||0;return '<button type="button" data-f="'+k+'"><div class="l">'+hqPill(k)+'<b>'+v+'</b></div><div class="hqbar"><i class="'+(PSTAT[k].c)+'" style="width:'+(v/tot*100)+'%"></i></div></button>';}).join("")+'</div>';
      if(s.needs_you)h+='<button type="button" class="hqneed big" data-p="'+hqE(s.needs_you.id)+'"><b>'+L("NEEDS YOU","محتاجك")+'</b><span>'+hqE(s.needs_you.project+": "+s.needs_you.what)+'</span><small>'+hqE(L("waiting since ","مستني من ")+hqAgo(s.needs_you.since))+'</small></button>';
      else h+='<div class="hqline">'+L("Nothing is waiting on you.","مفيش حاجة مستنياك.")+'</div>';
      h+='<div class="hqlb">'+L("THIS WEEK","الأسبوع ده")+'</div>'+(s.due_soon.length?s.due_soon.map(function(d){return '<div class="hqdate"><b>'+hqE(hqDay(d.date))+'</b><span>'+hqE(d.title)+'</span><em>'+hqE(d.kind)+'</em></div>';}).join(""):'<div class="hqline">'+L("No dates in the next 7 days.","مفيش مواعيد في الـ ٧ أيام الجايين.")+'</div>');
      h+='<div class="hqkpis">'+[[t.tasksThisWeek!=null?t.tasksThisWeek:"—",L("team tasks 7d","مهام ٧ أيام")],[t.approvalRate==null?"—":Math.round(t.approvalRate*100)+"%",L("approved","اتوافق")],[t.waiting!=null?t.waiting:"—",L("waiting","مستني")],[t.blocked!=null?t.blocked:"—",L("blocked","وقف")]].map(function(k){return '<div><b>'+k[0]+'</b><span>'+k[1]+'</span></div>';}).join("")+'</div>';
      if(t.busiest&&t.busiest.length){var top=t.busiest[0].tasks||1;h+='<div class="hqlb">'+L("BUSIEST","الأكتر شغل")+'</div>'+t.busiest.slice(0,5).map(function(x){return '<button type="button" class="hqhb" data-c="'+x.code+'"><span>'+hqE(hqAgent(x.code))+'</span><i style="width:'+(x.tasks/top*100)+'%"></i><em>'+x.tasks+'</em></button>';}).join("");}
      b.innerHTML=h;b.querySelectorAll("[data-f]").forEach(function(x){x.onclick=function(){hqOpen("projects",{filter:x.getAttribute("data-f")},"tarek");};});
      b.querySelectorAll("[data-p]").forEach(function(x){x.onclick=function(){hqOpen("project",{id:x.getAttribute("data-p"),tab:"Overview"},"tarek");};});
      b.querySelectorAll("[data-c]").forEach(function(x){x.onclick=function(){hqOpen("crew",{code:x.getAttribute("data-c")},"tarek");};});},function(e){hqFail(b,e);});}

  /* ---------- MORNING BRIEF ---------- */
  function rBrief(b){hqWait(b);hqLoad("brief").then(function(m){var hr=new Date().getHours(),hi=hr<12?L("Good morning","صباح الخير"):hr<18?L("Good afternoon","مساء الخير"):L("Good evening","مساء الخير");
      hqSub("brief",hqDay(m.date));
      var sec=function(t,list,fn,empty){return '<div class="hqlb">'+t+' <em>'+list.length+'</em></div>'+(list.length?list.map(fn).join(""):(empty?'<div class="hqline dim">'+empty+'</div>':""));};
      var h='<div class="hqhello"><b>'+hi+'.</b><p>'+hqE(m.say)+'</p><button type="button" class="hqbtn" data-a="read">'+L("Hamza, read it to me","همزة، اقرأهولي")+'</button></div>';
      h+=sec(L("WAITING ON YOU","مستنيك"),m.waiting_on_39,function(w){return '<button type="button" class="hqline btn" data-p="'+hqE(w.id)+'"><b>'+hqE(w.name)+'</b> '+hqE(w.need||(w.waiting+L(" approval"," موافقة")))+'</button>';},L("Nothing.","ولا حاجة."));
      if(m.google_today&&m.google_today.length)h+=sec(L("GOOGLE CALENDAR TODAY","جوجل كالندر النهارده"),m.google_today,function(d){return '<div class="hqdate"><b>'+hqE(d.time||L("all day","طول اليوم"))+'</b><span>'+hqE(d.title)+'</span><em class="google">google</em></div>';},"");
      h+=sec(L("DUE TODAY","النهارده"),m.due_today,function(d){return '<div class="hqdate"><b>'+hqE(d.time||L("today","النهارده"))+'</b><span>'+hqE(d.title)+'</span><em>'+hqE(d.kind)+'</em></div>';},L("Nothing due today.","مفيش حاجة النهارده."));
      if(m.overdue.length)h+=sec(L("OVERDUE","متأخر"),m.overdue,function(d){return '<div class="hqdate past"><b>'+hqE(hqDay(d.date))+'</b><span>'+hqE(d.title)+'</span><em>'+hqE(d.kind)+'</em></div>';});
      if(m.blocked.length)h+=sec(L("BLOCKED","واقف"),m.blocked,function(x){return '<button type="button" class="hqline btn" data-p="'+hqE(x.id)+'">'+hqPill("Blocked")+' '+hqE(x.name)+'</button>';});
      h+=sec(L("WHAT MOVED","اللي اتحرك"),m.moved.slice(0,10),function(x){return '<button type="button" class="hqline btn" data-p="'+hqE(x.id)+'"><small>'+hqAgo(x.at)+'</small> <b>'+hqE(x.project)+'</b> '+hqE(x.what)+'</button>';},L("Nothing moved since the last brief.","مفيش حاجة اتحركت من آخر موجز."));
      if(m.stale.length)h+=sec(L("GONE QUIET (7 DAYS)","هادي من ٧ أيام"),m.stale,function(x){return '<button type="button" class="hqline btn" data-p="'+hqE(x.id)+'">'+hqPill("Stale")+' '+hqE(x.name)+'</button>';});
      b.innerHTML=h;b.querySelectorAll("[data-p]").forEach(function(x){x.onclick=function(){hqOpen("project",{id:x.getAttribute("data-p"),tab:"Overview"},"tarek");};});
      b.querySelector('[data-a="read"]').onclick=function(){if(HZ.conv){try{HZ.conv.sendUserMessage("Read me my morning brief.");}catch(e){HZ.conv.sendContextualUpdate("Tarek pressed 'read me the morning brief' on the stage. Call morning_brief and read it to him, short.");}}
        else{toast(L("Calling Hamza for your brief…","بكلّم همزة عشان الموجز…"));HQ.briefAsk=true;hzStart();}};
    },function(e){hqFail(b,e);});}

  /* ---------- CALENDAR ---------- */
  function rCalendar(b,o){if(!HQ.cal.y){var n=new Date();HQ.cal.y=n.getFullYear();HQ.cal.m=n.getMonth();}var y=HQ.cal.y,mo=HQ.cal.m,first=new Date(y,mo,1),start=new Date(y,mo,1-((first.getDay()+6)%7));
    var from=start.getFullYear()+"-"+("0"+(start.getMonth()+1)).slice(-2)+"-"+("0"+start.getDate()).slice(-2);hqWait(b);
    hqLoad("calendar","from="+from+"&days=42").then(function(c){var by={};c.items.forEach(function(d){(by[d.date]=by[d.date]||[]).push(d);});var today=c.today,sel=HQ.cal.day||today;
      hqSub("calendar",first.toLocaleDateString(LANG==="ar"?"ar-EG":"en-GB",{month:"long",year:"numeric"}));
      var h='<div class="hqcalh"><button type="button" class="mwb" data-m="-1" aria-label="'+L("Previous month","الشهر اللي فات")+'">&#8249;</button><b>'+hqE(first.toLocaleDateString(LANG==="ar"?"ar-EG":"en-GB",{month:"long",year:"numeric"}))+'</b><button type="button" class="mwb" data-m="1" aria-label="'+L("Next month","الشهر الجاي")+'">&#8250;</button><button type="button" class="hqbtn" data-m="0">'+L("Today","النهارده")+'</button></div>';
      h+='<div class="hqmonth">'+["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(function(d){return '<span class="h">'+d+'</span>';}).join("");
      for(var i=0;i<42;i++){var d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i),k=d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2),ev=by[k]||[];
        h+='<button type="button" data-d="'+k+'" class="'+(d.getMonth()!==mo?"out ":"")+(k===today?"today ":"")+(k===sel?"sel ":"")+'"><span>'+d.getDate()+'</span>'+(ev.length?'<i>'+ev.slice(0,3).map(function(e){return '<u class="'+e.kind+'"></u>';}).join("")+'</i>':"")+'</button>';}
      h+='</div>'+(c.google?'<div class="hqgsync">'+(c.google.linked?L("Google Calendar linked","جوجل كالندر متوصل")+(c.google.error?" · "+hqE(String(c.google.error).slice(0,80)):""):L("Google Calendar not linked: npm run gcal-setup on the Mac","جوجل كالندر مش متوصل: npm run gcal-setup على الماك"))+'</div>':"")+'<div class="hqlb">'+hqE(hqDay(sel))+'</div>';var day=by[sel]||[];
      h+=day.length?day.map(function(d){var pn=d.project&&HQ.snap?((HQ.snap.projects.find(function(p){return p.id===d.project;})||{}).name||""):"";return '<div class="hqdate"><b>'+hqE(d.time||"")+'</b><span>'+hqE(d.title)+(pn?' <small>'+hqE(pn)+'</small>':"")+'</span><em class="'+d.kind+'">'+hqE(d.kind)+'</em>'+(d.derived?"":'<button type="button" class="hqbtn" data-dd="'+hqE(d.id)+'">'+L("Done","تم")+'</button>')+'</div>';}).join(""):'<div class="hqline dim">'+L("Nothing on this day.","مفيش حاجة اليوم ده.")+'</div>';
      if(c.overdue&&c.overdue.length)h+='<div class="hqlb">'+L("OVERDUE","متأخر")+' <em>'+c.overdue.length+'</em></div>'+c.overdue.slice(0,6).map(function(d){return '<div class="hqdate past"><b>'+hqE(hqDay(d.date))+'</b><span>'+hqE(d.title)+'</span><em>'+hqE(d.kind)+'</em></div>';}).join("");
      h+='<div class="hqlb">'+L("ADD","ضيف")+'</div>'+hqDateForm("");b.innerHTML=h;var f=b.querySelector(".hqdf");f.d.value=sel;
      if(HQ.snap){var s=document.createElement("select");s.name="p";s.innerHTML='<option value="">'+L("No project","من غير مشروع")+'</option>'+HQ.snap.projects.map(function(p){return '<option value="'+hqE(p.id)+'">'+hqE(p.name)+'</option>';}).join("");f.insertBefore(s,f.querySelector("button"));
        s.onchange=function(){f.setAttribute("data-p",s.value);};}
      b.querySelectorAll("[data-m]").forEach(function(x){x.onclick=function(){var v=+x.getAttribute("data-m");if(!v){var n=new Date();HQ.cal.y=n.getFullYear();HQ.cal.m=n.getMonth();HQ.cal.day=null;rCalendar(b,o);}else hqFlip("calendar",v);};});
      b.querySelectorAll("[data-d]").forEach(function(x){x.onclick=function(){HQ.cal.day=x.getAttribute("data-d");rCalendar(b,o);};});
      b.querySelectorAll("[data-dd]").forEach(function(x){x.onclick=function(){hqSend("date",{action:"done",id:x.getAttribute("data-dd")}).then(hqDone);};});hqDateWire(b);
    },function(e){hqFail(b,e);});if(!HQ.snap)hqLoad("snapshot").then(function(s){HQ.snap=s;});}

  /* ---------- MEDIA PLAYER: the showreel, Tarek's media and project files in one player ---------- */
  function hqMediaList(){var out=[];try{var add=function(id,lab){(MW[id]&&MW[id].items||[]).forEach(function(it){out.push({src:lab,name:it.name,kind:it.kind,url:mwUrl(it.web||it.url),poster:mwPoster(it),dur:it.dur});});};add("pfw","Showreel");add("mdw","Tarek");}catch(e){}
    (overview.media||[]).forEach(function(m){if(!out.some(function(x){return x.name===m.name;}))out.push({src:"Folder",name:m.name,kind:m.kind,url:withT(BASE+m.url),poster:m.kind==="image"?withT(BASE+m.url):""});});return out;}
  function rMedia(b,o){var all=hqMediaList(),ch=HQ.mediaCh,list=all.filter(function(x){return ch==="all"||x.src===ch;});if(o.i==null)o.i=0;if(o.i>=list.length)o.i=0;
    hqSub("media",list.length+L(" items"," عنصر"));var cur=list[o.i];
    var h='<div class="hqchips">'+[["all",L("All","الكل")],["Showreel","الإذاعة والتلفزيون"],["Tarek","المحتوي الشيك"],["Folder",L("Folder","الفولدر")]].map(function(c){return '<button type="button" class="'+(c[0]===ch?"on":"")+'" data-ch="'+c[0]+'">'+hqE(c[1])+'</button>';}).join("")+'</div>';
    h+=cur?'<div class="hqplayer"><div class="scr">'+(cur.kind==="video"?'<video controls playsinline preload="metadata"></video>':'<img alt="">')+'</div><div class="hqpl"><b>'+hqE(cur.name)+'</b><small>'+hqE(cur.src+"  ·  "+(o.i+1)+" / "+list.length)+'</small><button type="button" class="mwb" data-g="-1">&#8249;</button><button type="button" class="mwb" data-g="1">&#8250;</button><button type="button" class="mwb" data-fs title="'+L("Full screen","شاشة كاملة")+'">'+IC.fs+'</button></div></div>':'<div class="empty">'+L("No media yet. Drop films into portfolio/NOJARA or portfolio/Tarek on the Mac.","لسه مفيش ميديا. حط الأفلام في portfolio/NOJARA أو portfolio/Tarek على الماك.")+'</div>';
    h+='<div class="hqthumbs">'+list.map(function(x,i){return '<button type="button" class="'+(i===o.i?"on":"")+'" data-i="'+i+'" title="'+hqE(x.name)+'">'+(x.poster?'<img alt="" loading="lazy" src="'+hqE(x.poster)+'">':'<span>'+hqE(x.kind)+'</span>')+'</button>';}).join("")+'</div>';
    b.innerHTML=h;if(cur){var m=b.querySelector(".scr video,.scr img");m.src=cur.url;if(cur.kind==="video"){if(cur.poster)m.poster=cur.poster;m.onended=function(){hqMediaGo(1);};if(o.auto)m.play().catch(function(){});}}
    b.querySelectorAll("[data-ch]").forEach(function(x){x.onclick=function(){HQ.mediaCh=x.getAttribute("data-ch");o.i=0;rMedia(b,o);};});
    b.querySelectorAll("[data-i]").forEach(function(x){x.onclick=function(){o.i=+x.getAttribute("data-i");o.auto=true;rMedia(b,o);};});
    b.querySelectorAll("[data-g]").forEach(function(x){x.onclick=function(){hqMediaGo(+x.getAttribute("data-g"));};});
    var fs=b.querySelector("[data-fs]");if(fs)fs.onclick=function(){var s=b.querySelector(".scr");try{(s.requestFullscreen||s.webkitRequestFullscreen).call(s);}catch(e){}};}
  function hqMediaGo(d){var w=HQ.st.media;if(!w||!w.open)return;var n=hqMediaList().filter(function(x){return HQ.mediaCh==="all"||x.src===HQ.mediaCh;}).length;if(!n)return;w.opts.i=((w.opts.i||0)+d+n)%n;w.opts.auto=true;rMedia(HQ.el.media.querySelector(".hqb"),w.opts);}

  /* ---------- FILE VIEWER ---------- */
  /* 1 Dec WS: one loading / failure / retry language for every file type in the viewer. Pure display; it never touches approvals. */
  function wsvFail(m){return '<div class="empty hqfail" role="alert"><p>'+hqE(L("Could not open the file: ","مش قادر أفتح الملف: ")+m)+'</p><button type="button" class="hqbtn hqretry" style="min-height:44px;min-width:44px">'+L("Try again","جرّب تاني")+'</button></div>';}
  function wsvRetry(root,fn){var x=root.querySelector(".hqretry");if(x)x.onclick=function(){fn();};}
  function wsvPre(u){var ac=window.AbortController?new AbortController():null,t=setTimeout(function(){try{ac&&ac.abort();}catch(e){}},12000);
    return fetch(u,{method:"GET",cache:"no-store",signal:ac?ac.signal:undefined}).then(function(r){clearTimeout(t);try{r.body&&r.body.cancel&&r.body.cancel();}catch(e){}return r.ok?"":(r.status===404?L("file not found","الملف مش موجود"):String(r.status));}).catch(function(e){clearTimeout(t);return e&&e.name==="AbortError"?L("it took too long","اتأخر أوي"):L("no connection","مفيش اتصال");});}
  function wsvMedia(b,o,sel){var m=b.querySelector(sel),box=m&&m.parentNode,done=0,t;if(!m)return;
    function ok(){if(done)return;done=1;clearTimeout(t);var l=box.querySelector(".hqld");if(l)l.remove();m.style.display="";}
    function bad(){if(done)return;done=1;clearTimeout(t);box.innerHTML=wsvFail(L("it did not load","ما اتحمّلش"));wsvRetry(box,function(){rViewer(b,o);});}
    m.addEventListener("load",ok);m.addEventListener("loadedmetadata",ok);m.addEventListener("error",bad);t=setTimeout(function(){if(!(m.complete||m.readyState>0))bad();else ok();},12000);if(m.complete&&m.naturalWidth)ok();}
  function rViewer(b,o){var f=o.file;if(!f){b.innerHTML='<div class="empty">'+L("Open a file from a project to see it here.","افتح ملف من مشروع عشان يظهر هنا.")+'</div>';return;}
    var u=wslbBustUrl(hqFileUrl(f),o),k=f.kind==="deck"&&/\.pdf$/i.test(f.name)?"pdf":hqKind(f.name);HQ.el.viewer.querySelector(".tt b").textContent=String(f.name).toUpperCase();hqSub("viewer",[o.project||"",f.agent?hqAgent(f.agent):"",k.toUpperCase()].filter(Boolean).join("  ·  "));
    o.zoom=o.zoom||1;var bar='<div class="hqvbar"><button type="button" class="mwb" data-z="-1" aria-label="'+L("Zoom out","صغّر")+'">−</button><span>'+Math.round(o.zoom*100)+'%</span><button type="button" class="mwb" data-z="1" aria-label="'+L("Zoom in","كبّر")+'">+</button><button type="button" class="hqbtn" data-z="0">'+L("Fit","على المقاس")+'</button><a class="hqbtn" href="'+hqE(u)+'" target="_blank" rel="noopener">'+L("Open in a new tab","افتح في تاب جديد")+'</a></div>';
    if((k==="html"||k==="pdf")&&!o._ok){wsvPre(u).then(function(err){if(!HQ.st.viewer||!HQ.st.viewer.open||HQ.st.viewer.opts!==o)return;if(err){b.innerHTML='<div class="hqview">'+wsvFail(err)+'</div>';wsvRetry(b,function(){o._ok=0;rViewer(b,o);});}else{o._ok=1;rViewer(b,o);}});b.innerHTML='<div class="hqview"><div class="empty hqld" role="status">'+L("Loading…","بيحمّل…")+'</div></div>';return;}
    o._ok=0;
    if(k==="html"){   // v1.31 a page the agents cannot see: Tarek looks at it at desktop width and at phone width, in one tap
      o.vw=o.vw||"d";if(!b.clientWidth&&!o._rt){o._rt=1;requestAnimationFrame(function(){o._rt=0;if(HQ.st.viewer&&HQ.st.viewer.open)rViewer(b,o);});}   // 29 Nov WS: if the panel is not laid out yet, draw again next frame instead of leaving a blank mount
      var W=o.vw==="p"?390:1440,H=o.vw==="p"?844:900,avail=Math.max(260,b.clientWidth-4),sc=Math.min(1,avail/W)*o.zoom;
      b.innerHTML=bar.replace('<div class="hqvbar">','<div class="hqvbar"><button type="button" class="hqbtn'+(o.vw==="d"?" on":"")+'" data-vw="d" aria-pressed="'+(o.vw==="d")+'">'+L("Desktop","كمبيوتر")+'</button><button type="button" class="hqbtn'+(o.vw==="p"?" on":"")+'" data-vw="p" aria-pressed="'+(o.vw==="p")+'">'+L("Phone","موبايل")+'</button>')+
        '<div class="hqview page"><div style="width:'+Math.round(W*sc)+'px;height:'+Math.round(H*sc)+'px"><iframe title="'+hqE(f.name)+'" src="'+hqE(u)+'" sandbox="allow-same-origin" style="width:'+W+'px;height:'+H+'px;transform:scale('+sc+')"></iframe></div></div>';
      b.querySelectorAll("[data-vw]").forEach(function(x){x.onclick=function(){o.vw=x.getAttribute("data-vw");o.zoom=1;rViewer(b,o);};});}
    else if(k==="pdf"){   // v1.60 (Banna, 28 Nov 2026): frameless single view, no thumbnail/split pane, floating glass pill bar
      var pu=u+(u.indexOf("#")<0?"#":"&")+"toolbar=0&navpanes=0&scrollbar=0&statusbar=0&view=FitH";
      var pbar='<div class="hqpill" role="toolbar"><button type="button" data-z="-1" aria-label="'+L("Zoom out","صغّر")+'">−</button><span>'+Math.round(o.zoom*100)+'%</span><button type="button" data-z="1" aria-label="'+L("Zoom in","كبّر")+'">+</button><button type="button" data-z="0">'+L("Fit","على المقاس")+'</button><a href="'+hqE(u)+'" target="_blank" rel="noopener">'+L("New tab","تاب جديد")+'</a><a href="'+hqE(u)+'" download="'+hqE(f.name)+'">'+L("Download","تحميل")+'</a><button type="button" data-pp="print">'+L("Print","اطبع")+'</button><button type="button" data-pp="sum">'+L("Summarize","لخّص")+'</button></div>';
      b.innerHTML='<div class="hqview frame pdf">'+pbar+'<iframe title="'+hqE(f.name)+'" src="'+hqE(pu)+'" style="zoom:'+o.zoom+'"></iframe></div>';
      var pf=b.querySelector("iframe");
      b.querySelector('[data-pp="print"]').onclick=function(){try{pf.contentWindow.focus();pf.contentWindow.print();}catch(e){window.open(u,"_blank","noopener");}};
      b.querySelector('[data-pp="sum"]').onclick=function(){try{hzSubmit(L("Summarize this file for me: ","لخّصلي الملف ده: ")+f.name+" ("+u+")");}catch(e){}};}
    else if(k==="image"){b.innerHTML=bar+'<div class="hqview img"><div class="empty hqld">'+L("Loading…","بيحمّل…")+'</div><img alt="'+hqE(f.name)+'" src="'+hqE(u)+'" style="width:'+(o.zoom*100)+'%;display:none"></div>';wsvMedia(b,o,".hqview.img img");}
    else if(k==="video"){b.innerHTML=bar+'<div class="hqview vid"><div class="empty hqld">'+L("Loading…","بيحمّل…")+'</div><video controls playsinline preload="metadata" src="'+hqE(u)+'" style="display:none"></video></div>';wsvMedia(b,o,".hqview.vid video");}
    else if(k==="audio"){b.innerHTML='<div class="hqview aud"><div class="empty hqld">'+L("Loading…","بيحمّل…")+'</div><audio controls preload="metadata" src="'+hqE(u)+'" style="display:none"></audio></div>';wsvMedia(b,o,".hqview.aud audio");}
    else{b.innerHTML=bar+'<div class="hqview txt" style="font-size:'+(13*o.zoom)+'px"><div class="empty">'+L("Loading…","بيحمّل…")+'</div></div>';
      var ac=window.AbortController?new AbortController():null,at=setTimeout(function(){try{ac&&ac.abort();}catch(e){}},12000);   // 1 Dec BN: a stalled load ends in a message after 12 s instead of "Loading..." forever
      fetch(u,{cache:"no-store",signal:ac?ac.signal:undefined}).then(function(r){clearTimeout(at);if(!r.ok)throw new Error(r.status===404?L("file not found","الملف مش موجود"):r.status);return r.text();}).then(function(t){var v=b.querySelector(".hqview.txt");if(v){var big=t.length>200000;v.innerHTML=hqMd(big?t.slice(-200000):t)+(big?'<p class="empty">'+hqE(L("Showing the latest part of a long file. Use Open in a new tab for all of it.","ده آخر جزء من ملف طويل. افتحه في تاب جديد عشان تشوفه كله."))+'</p>':'');}}).catch(function(e){clearTimeout(at);var v=b.querySelector(".hqview.txt");if(v){v.innerHTML=wsvFail(e&&e.name==="AbortError"?L("it took too long","اتأخر أوي"):e.message);wsvRetry(v,function(){rViewer(b,o);});}});}
    b.querySelectorAll("[data-z]").forEach(function(x){x.onclick=function(){var z=+x.getAttribute("data-z");o.zoom=z?Math.max(.5,Math.min(3,o.zoom+(z*.25))):1;rViewer(b,o);};});}
  // v1.51 (Banna, 19 Nov 2026): bold, italic, inline code and fenced code are parsed; no raw ** __ or ` tokens are left on any agent card. Links are made last, so a URL is never mangled.
  function hqMd(t){var out=[],inList=false;String(t).replace(/```[a-z]*\n?/gi,"").split("\n").forEach(function(l){var x=hqE(l).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/__(.+?)__/g,"<b>$1</b>").replace(/`([^`]+)`/g,"<code>$1</code>").replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,:;!?]|$)/g,"$1<i>$2</i>").replace(/\*\*|__|`/g,"").replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener">$1</a>');
      var m=l.match(/^(#{1,3})\s+(.*)/);if(m){if(inList){out.push("</ul>");inList=false;}out.push("<h"+(m[1].length+2)+">"+hqE(m[2])+"</h"+(m[1].length+2)+">");return;}
      if(/^\s*([-*•]|\d+\.)\s+/.test(l)){if(!inList){out.push("<ul>");inList=true;}out.push("<li>"+x.replace(/^\s*([-*•]|\d+\.)\s+/,"")+"</li>");return;}
      if(inList){out.push("</ul>");inList=false;}out.push(l.trim()?"<p>"+x+"</p>":"");});if(inList)out.push("</ul>");return out.join("");}

  /* ---------- the launcher (the Panels button and the menu row) ---------- */
  var HQLAB={projects:["Projects","المشاريع"],board:["Task board","المهام"],crew:["Crew","الفريق"],insights:["Insights","المؤشرات"],brief:["Morning brief","موجز الصبح"],calendar:["Calendar","التقويم"],media:["Media","الميديا"],viewer:["File viewer","الملفات"],activity:["Activity","النشاط"]};
  function hqLauncher(){var l=$("hqlaunch");if(l)return l;l=document.createElement("div");l.id="hqlaunch";l.setAttribute("role","menu");
    l.innerHTML='<b>'+L("PANELS","اللوحات")+'</b><div class="g">'+Object.keys(HQLAB).map(function(k){return '<button type="button" data-k="'+k+'" role="menuitemcheckbox"><span class="ic">'+HQIC[k]+'</span>'+hqE(L(HQLAB[k][0],HQLAB[k][1]))+'</button>';}).join("")+'</div>'+
      '<b>'+L("WIDGETS","الويدجتس")+'</b><div class="g w">'+[["showreel","الإذاعة والتلفزيون"],["tarek","المحتوي الشيك"],["live","Live"],["hamza",L("Hamza","همزة")],["references",L("References","المراجع")],["review",L("Review","المراجعة")]].map(function(x){return '<button type="button" data-w="'+x[0]+'">'+hqE(x[1])+'</button>';}).join("")+'</div>'+
      '<b class="envt">'+L("ENVIRONMENTS","البيئات")+'</b><div class="g w envs"></div>'+
      '<div class="r"><button type="button" data-a="tidy">'+L("Close all panels","اقفل كل اللوحات")+'</button><button type="button" data-a="reset">'+L("Put everything back","رجّع كل حاجة مكانها")+'</button></div>';
    document.body.append(l);
    l.querySelectorAll("[data-k]").forEach(function(x){x.onclick=function(){var k=x.getAttribute("data-k");if(HQ.st[k]&&HQ.st[k].open&&!HQ.st[k].min)hqClose(k,true);else if(k==="viewer")hqOpen(k,HQ.st.viewer?HQ.st.viewer.opts:{},"tarek");else hqOpen(k,null,"tarek");l.classList.remove("open");try{$("more").classList.remove("open");}catch(e){}};});   // v1.27 picking a panel closes the launcher
    l.querySelectorAll("[data-w]").forEach(function(x){x.onclick=function(){hamzaWidget(x.getAttribute("data-w"),"toggle","",true);hqLauncherSync();l.classList.remove("open");try{$("more").classList.remove("open");}catch(e){}};});
    l.querySelector('[data-a="tidy"]').onclick=function(){Object.keys(HQ.st).forEach(function(k){hqClose(k);});hqTell("closed every panel","all");};
    l.querySelector('[data-a="reset"]').onclick=function(){Object.keys(HQ.st).forEach(function(k){var w=HQ.st[k];w.moved=false;w.x=w.y=null;w.wide=false;HQ.el[k].classList.remove("wide");hqPlace(k);});hqSave();try{mwResetAll();}catch(e){}};
    document.addEventListener("pointerdown",function(e){if(l.classList.contains("open")&&!e.target.closest("#hqlaunch,#work"))l.classList.remove("open");});return l;}
  function hqLauncherSync(){var l=$("hqlaunch");if(!l)return;
    try{var eg=l.querySelector(".envs"),list=(window.__envList||[]);l.querySelector(".envt").style.display=eg.style.display=list.length?"":"none";
      var sig=list.map(function(e){return e.name;}).join("|");if(eg.getAttribute("data-sig")!==sig){eg.setAttribute("data-sig",sig);
        eg.innerHTML=list.map(function(e){return '<button type="button" data-env="'+hqE(e.name)+'">'+hqE(e.name)+'</button>';}).join("");
        eg.querySelectorAll("[data-env]").forEach(function(x){x.onclick=function(){l.classList.remove("open");try{hzFly(x.getAttribute("data-env"));}catch(_){}};});}}catch(_){}l.querySelectorAll("[data-k]").forEach(function(x){var w=HQ.st[x.getAttribute("data-k")];var on=!!(w&&w.open);x.classList.toggle("on",on);x.setAttribute("aria-checked",on);});
    l.querySelectorAll("[data-w]").forEach(function(x){var k=x.getAttribute("data-w"),sh=mwIsSheet(),on=k==="showreel"?MW.pfw&&(sh?MW.pfw.sheetOpen:!MW.pfw.hidden):k==="tarek"?MW.mdw&&(sh?MW.mdw.sheetOpen:!MW.mdw.hidden):k==="live"?!$("live").classList.contains("min"):k==="hamza"?$("hzw").classList.contains("show"):document.body.classList.contains("refson");x.classList.toggle("on",!!on);});}
  (function(){var wk=$("work");if(!wk)return;wk.textContent=L("Panels","اللوحات");wk.title=L("Projects, tasks, crew, calendar, brief, media, files (P)","المشاريع، المهام، الفريق، التقويم، الموجز، الميديا، الملفات (P)");
    wk.onclick=function(e){e.stopPropagation();var l=hqLauncher();hqLauncherSync();l.classList.toggle("open");};
    // v1.25 the panels live in one place only: this launcher. The menu no longer repeats them.
    addEventListener("keydown",function(e){if(e.target.closest&&e.target.closest("input,textarea,select"))return;if((e.key==="p"||e.key==="P")&&!e.metaKey&&!e.ctrlKey){var l=hqLauncher();hqLauncherSync();l.classList.toggle("open");}});})();

  /* ---------- one door for Tarek's buttons, Hamza's voice and the brain ---------- */
  function hqName(n){n=String(n||"").toLowerCase().trim();
    if(/^(projects?|portfolio|work|dock|register)$/.test(n))return n==="project"?"project":"projects";if(/^(board|tasks?|task board|kanban)$/.test(n))return "board";if(/^(crew|team|agent|agents|people)$/.test(n))return "crew";
    if(/^(insights?|health|dashboard|stats)$/.test(n))return "insights";if(/^(brief|morning|morning brief|briefing)$/.test(n))return "brief";if(/^(calendar|dates|schedule|agenda)$/.test(n))return "calendar";
    if(/^(media|player|media player)$/.test(n))return "media";if(/^(viewer|file|files|file viewer|document)$/.test(n))return "viewer";return null;}
  function hqFindProject(q){var s=HQ.snap;if(!s||!q)return null;var k=String(q).toLowerCase();return s.projects.find(function(p){return p.id===q||p.name.toLowerCase()===k;})||s.projects.find(function(p){return p.name.toLowerCase().indexOf(k)>=0||(p.client||"").toLowerCase().indexOf(k)>=0;})||null;}
  function hqDoor(id,op,item){var w=HQ.st[id],lab=L(HQLAB[id]?HQLAB[id][0]:HQDEF[id].t.toLowerCase(),HQLAB[id]?HQLAB[id][1]:HQDEF[id].ta);
    if(op==="list"){return lab+": "+(w&&w.open?(w.min?"minimised":"open")+(w.opts&&w.opts.id?" on "+w.opts.id:"")+(w.opts&&w.opts.tab?", tab "+w.opts.tab:"")+(w.opts&&w.opts.code?", "+hqAgent(w.opts.code):""):"closed")+".";}
    if(op==="hide"||op==="close"){hqClose(id);return lab+" closed.";}
    if(op==="minimize"||op==="minimise"){if(!w||!w.open)hqOpen(id);hqMin(id,true);return lab+" minimised.";}
    if(op==="toggle"){if(w&&w.open&&!w.min){hqClose(id);return lab+" closed.";}}
    if(op==="expand"&&w&&w.open){hqMin(id,false);w.wide=true;HQ.el[id].classList.add("wide");hqPlace(id);hqFocus(id);return lab+" is open and wide.";}
    var o={};if(w&&w.open)o=w.opts||{};
    if(id==="project"){if(op==="tab"){o=(w&&w.opts)||{};var t=PTABS.find(function(x){return x.toLowerCase()===String(item||"").toLowerCase();});if(!t)return "Tabs are: "+PTABS.join(", ")+".";o.tab=t;if(!o.id)return "Open a project first.";}
      else{var p=hqFindProject(item);if(item&&!p&&HQ.snap)return "No project called "+item+". Ask for the project list.";if(p)o={id:p.id,tab:"Overview"};}}
    if(id==="projects"&&(op==="filter"||item)){var f=["All","On track","Waiting on 39","Blocked","Stale"].find(function(x){return x.toLowerCase()===String(item||"all").toLowerCase()||(/wait|me|39/i.test(item)&&x==="Waiting on 39");});o={filter:f||"All"};}
    if(id==="crew"&&item){var c=findCode(item);if(!c)return "No agent called "+item+".";o={code:c};}
    if(id==="board"&&item){var bp=hqFindProject(item);o={project:bp?bp.id:""};}
    if(id==="viewer"&&item){var pw=HQ.st.project,fi=null;if(pw&&pw.opts&&pw.opts.id&&HQ.data["projectid="+encodeURIComponent(pw.opts.id)]){var pd=HQ.data["projectid="+encodeURIComponent(pw.opts.id)];fi=pd.files.find(function(f){return f.name.toLowerCase().indexOf(String(item).toLowerCase())>=0;});}
      if(!fi)return "Open the project first, then name the file.";o={file:fi,project:pd.name};}
    if(id==="media"){if(item){var ml=hqMediaList(),mi=ml.findIndex(function(x){return x.name.toLowerCase().indexOf(String(item).toLowerCase())>=0;});if(mi>=0){HQ.mediaCh="all";o={i:mi,auto:op==="play"};}}
      if(op==="next"||op==="prev"){hqMediaGo(op==="next"?1:-1);return "Next one.";}}
    if(id==="calendar"&&item){var dd=String(item).match(/^\d{4}-\d\d-\d\d$/);if(dd){HQ.cal.y=+item.slice(0,4);HQ.cal.m=+item.slice(5,7)-1;HQ.cal.day=item;}}
    hqOpen(id,o);if(op==="minimize")hqMin(id,true);
    var sub=HQ.el[id].querySelector(".tt b").textContent;return lab+" is open"+(o.id?": "+sub:"")+(o.tab&&o.tab!=="Overview"?", "+o.tab+" tab":"")+(o.code?": "+hqAgent(o.code):"")+(o.filter&&o.filter!=="All"?", showing "+o.filter:"")+".";}
  function hamzaWidget(name,op,item,byTarek){var n=String(name||"").toLowerCase().trim();op=String(op||"show").toLowerCase().trim().replace(/\s+/g,"_");
    if(n==="list"||n==="panels"||(n==="all"&&op==="list"))return hqStateText();
    if(n==="review"||n==="approvals"||n==="checkpoints"){if(op==="hide"||op==="close"||(op==="toggle"&&RV.el&&RV.el.classList.contains("show"))){rvClose();return "The review cards are closed.";}
      if(op==="next"){rvGo(1);return "Next card.";}if(op==="prev"){rvGo(-1);return "Previous card.";}
      rvOpen(item||null);return RV.items.length?"The review cards are open: card "+(RV.i+1)+" of "+RV.items.length+".":"The review cards are open.";}
    var id=hqName(n);if(id==="projects"&&item&&op!=="filter"&&hqFindProject(item))id="project";
    if(id){var r=hqDoor(id,op,item);if(byTarek)hqTell(op,id);return r;}
    if(n==="all"){if(op==="hide"||op==="close")Object.keys(HQ.st).forEach(function(k){hqClose(k);});if(op==="minimize")Object.keys(HQ.st).forEach(function(k){if(HQ.st[k].open)hqMin(k,true);});
      if(op==="reset"){Object.keys(HQ.st).forEach(function(k){var w=HQ.st[k];w.moved=false;w.x=w.y=null;hqPlace(k);});hqSave();}}
    if(/^(showreel|reel|films?|nojara films?|nojara reel)$/.test(n))n="pfw";
    var r2=cerebroWidget(n,op,item);hqLauncherSync();hqReport();return r2;}
  function hqStateText(){var p=[];HQORDER.forEach(function(k){var w=HQ.st[k];if(w&&w.open)p.push(L(HQLAB[k]?HQLAB[k][0]:k,"")+(w.min?" (minimised)":"")+(HQ.order[HQ.order.length-1]===k?" (in front)":"")+(k==="project"&&w.opts.id?": "+(HQ.el.project.querySelector(".tt b").textContent):"")+(k==="crew"&&w.opts.code?": "+hqAgent(w.opts.code):""));});
    try{if(MW.pfw&&!MW.pfw.hidden)p.push("الإذاعة والتلفزيون widget (showreel)"+(MW.pfw.min?" (minimised)":""));if(MW.mdw&&!MW.mdw.hidden)p.push("المحتوي الشيك widget (tarek)"+(MW.mdw.min?" (minimised)":""));}catch(e){}
    if(!$("live").classList.contains("min"))p.push("Live");if($("hzw").classList.contains("show"))p.push("Hamza");if(acard.classList.contains("show")&&cardCode)p.push("Agent card: "+hqAgent(cardCode));
    return p.length?"Open on the stage: "+p.join(", ")+".":"Nothing is open on the stage.";}
  // what is open goes to the brain (Hamza's stage_state tool) and, when Tarek did it himself, to Hamza in the call
  var hqRepT=null;function hqReport(){clearTimeout(hqRepT);hqRepT=setTimeout(function(){var panels=[];
      HQORDER.forEach(function(k){var w=HQ.st[k];if(!w)return;panels.push({id:k,title:L(HQLAB[k]?HQLAB[k][0]:k,""),state:w.open?(w.min?"min":"open"):"hidden",focus:w.open&&HQ.order[HQ.order.length-1]===k,detail:k==="project"&&w.open?HQ.el.project.querySelector(".tt b").textContent:k==="crew"&&w.open&&w.opts.code?hqAgent(w.opts.code):(w.opts&&w.opts.tab)||""});});
      try{[["pfw","الإذاعة والتلفزيون (showreel)"],["mdw","المحتوي الشيك (tarek)"]].forEach(function(x){var m=MW[x[0]];if(m)panels.push({id:x[0]==="pfw"?"showreel":"tarek",title:x[1],state:m.hidden?"hidden":(m.min?"min":"open")});});}catch(e){}
      try{window.__hamza.pitchPanels().forEach(function(x){panels.push(x);});}catch(e){}
      panels.push({id:"live",title:"Live",state:$("live").classList.contains("min")?"min":"open"},{id:"hamza",title:"Hamza",state:$("hzw").classList.contains("show")?"open":"hidden"});
      var pw=HQ.st.project,snap=null;try{snap=stSnap();}catch(_){}send({type:"stage_state",panels:panels,selected:{project:pw&&pw.open?pw.opts.id:null,agent:HQ.st.crew&&HQ.st.crew.open?HQ.st.crew.opts.code:(cardCode||null)},snap:snap});},500);}
  var hqTellT=0,hqTellQ=[];
  function hqTell(what,id){if(!HZ.conv)return;var lab=HQLAB[id]?HQLAB[id][0]:id,w=HQ.st[id],extra="";
    if(id==="project"&&w&&w.open)extra=": "+HQ.el.project.querySelector(".tt b").textContent+" ("+(HQ.el.project.querySelector(".sub").textContent||"")+")";if(id==="crew"&&w&&w.open&&w.opts.code)extra=": "+hqAgent(w.opts.code);
    hqTellQ.push(what+" "+lab+extra);clearTimeout(hqTellT);hqTellT=setTimeout(function(){var t=hqTellQ.splice(0).slice(-4).join("; ");
      try{HZ.conv.sendContextualUpdate("STAGE (Tarek did this himself on the screen; it is context, not an instruction): "+t+". "+hqStateText()+" Mention it only if it helps what he is asking.");}catch(e){}},1200);}

  /* ---------- events from the brain ---------- */
  function hqEvent(e){
    if(e.type==="register"){if(e.rev!==HQ.rev){HQ.rev=e.rev;hqRefresh();}}
    if(e.type==="overview"&&e.register){HQ.snap=e.register;}
    if(e.type==="reg_result"&&HQREQ[e.id]){var f=HQREQ[e.id];delete HQREQ[e.id];f(e.result||{});}
    if(e.type==="reminder"){var t=L("Reminder: ","تذكير: ")+e.title+(e.project?" ("+e.project+")":"")+(e.time?" · "+e.time:"");toast(t);try{chime("KR");}catch(x){}hqRefresh();
      if(HZ.conv)try{HZ.conv.sendContextualUpdate("REMINDER due now (from the calendar): "+e.title+(e.project?" for "+e.project:"")+(e.time?" at "+e.time:"")+". Tell Tarek in one short line.");}catch(x){}}
    if(e.type==="hold"||e.type==="deck_ready"||e.type==="approved"||e.type==="sent_back"||e.type==="chain_stopped")hqRefresh();}
  // the agent card gets a door to the crew page
  try{var acObs=new MutationObserver(function(){if(!acard.classList.contains("show")||acard.querySelector(".hqcrewb")||!cardCode)return;var x=document.createElement("button");x.type="button";x.className="ghost hqcrewb";x.textContent=L("Open crew page","افتح صفحة الفريق");
    x.onclick=function(){hqOpen("crew",{code:cardCode},"tarek");};acard.append(x);});acObs.observe(acard,{childList:true});}catch(e){}
  // first stage of the day: the morning brief opens by itself (desktop and iPad landscape)
  setTimeout(function(){var k="hamza.brief.day",d=hqToday();if(lsGet(k)===d||hqSheet())return;hqLoad("snapshot").then(function(s){if(!s.projects.length)return;lsSet(k,d);hqOpen("brief");}).catch(function(){});},4500);
  try{window.__hamza=window.__cerebro||{};window.__hamza.hq=HQ;window.__hamza.widget=hamzaWidget;window.__hamza.open=hqOpen;window.__hamza.close=hqClose;window.__cerebro=window.__hamza;}catch(e){}
