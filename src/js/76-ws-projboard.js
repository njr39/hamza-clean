/* ================= 76 WS PROJECTS BOARD (1 Dec 2026, Wasla) =================
   One labelled top-bar entry, "Projects", opening a frosted glass panel: a card per project with a six-step strip (Brief .. Deliver),
   a state edge, the next move, and its files. Tap a card to open it: its latest output and every file open in the File viewer panel.
   Live: reads Zebda's JSON (workspace/ZB_project_progress/ZB_project_progress_<date>.json, newest date wins) every 20 s and redraws only when it changed.
   Honest: the strip is the furthest step the record proves; no percentages; the record's own "not known" and "assumed" labels are shown.
   Voice: stage_show action "projects_board" (op open/close/toggle; item = a project id P01..P18 or part of a name). Gesture: plain DOM buttons, so the hand pinch-click works.
   Read-only: it opens files, it never approves. No WebGL needed. Reduced motion: no card entrance. */
var WSPJ={open:false,el:null,btn:null,data:null,txt:"",sel:"",flt:"all",err:"",file:"",busy:false,t:0};
var WSPJ_ST={"pending approval":{k:"wait",en:"Waiting on Tarek",ar:"مستني طارق",o:0},"blocked":{k:"bad",en:"Blocked",ar:"واقف",o:1},"in progress":{k:"run",en:"In progress",ar:"شغال",o:2},"not known":{k:"nk",en:"Not known",ar:"مش معروف",o:3}};
var WSPJ_STEPS=[["Brief","الملخص"],["Direction","الاتجاه"],["Create","الإنتاج"],["Assemble","التجميع"],["Decide","القرار"],["Deliver","التسليم"]];
function wspjE(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
function wspjL(a,b){try{return L(a,b);}catch(_){return a;}}
function wspjSt(p){return WSPJ_ST[String(p.state||"").toLowerCase()]||WSPJ_ST["not known"];}
function wspjStep(p){var i=-1;WSPJ_STEPS.forEach(function(s,n){if(s[0].toLowerCase()===String(p.stage||"").toLowerCase())i=n;});return i;}
/* the record's file field is free text: pull out real paths, make a viewer URL for those the brain can serve, keep the rest as plain notes */
function wspjFiles(p){var out=[],seen={};String(p.file||"").split(/;|\n/).forEach(function(raw){var s=raw.replace(/\(.*?\)/g,"").trim();if(!s||/^none/i.test(s))return;
  var m=s.match(/^(workspace\/)?(.+\.(html?|md|txt|json|pdf|png|jpe?g|webp|svg|css|mp4|webm))$/i),nm=s.split("/").pop();
  if(seen[s])return;seen[s]=1;
  if(m&&!/^(workspace|vendor|deliverables)\//.test(s)&&s.indexOf("/")>0&&!/\s/.test(s)){s="workspace/"+s;m=s.match(/^(workspace\/)?(.+\.(html?|md|txt|json|pdf|png|jpe?g|webp|svg|css|mp4|webm))$/i);}   /* bare folder paths in the record live under workspace */
  if(m&&/^workspace\//.test(s)){out.push({name:nm,path:s,url:withT(BASE+"/wfile/"+m[2].split("/").map(encodeURIComponent).join("/"))});}
  else if(m&&/^vendor\//.test(s)){out.push({name:nm,path:s,url:withT(BASE+"/"+s.split("/").map(encodeURIComponent).join("/"))});}
  else if(m&&/^deliverables\//.test(s)){out.push({name:nm,path:s,url:withT(BASE+"/dfile/"+s.slice(13).split("/").map(encodeURIComponent).join("/"))});}
  else out.push({name:s,path:s,url:""});});return out;}
function wspjCounts(ps){var c={all:ps.length,wait:0,bad:0,run:0,nk:0};ps.forEach(function(p){c[wspjSt(p).k]++;});return c;}
function wspjRender(){var el=WSPJ.el;if(!el)return;var d=WSPJ.data,ps=d&&d.projects?d.projects.slice():[];
  ps.sort(function(a,b){return wspjSt(a).o-wspjSt(b).o||String(a.id).localeCompare(String(b.id));});
  var c=wspjCounts(ps),h='<div class="pjh"><div class="pjt"><b>'+wspjE(wspjL("PROJECTS","المشاريع"))+'</b><span>'+(d?wspjE(ps.length+wspjL(" projects, none delivered"," مشروع، ولا واحد اتسلّم")):"")+'</span></div><button type="button" class="x" aria-label="'+wspjE(wspjL("Close","اقفل"))+'">&times;</button></div>';
  if(!d){h+='<div class="pjm">'+wspjE(WSPJ.err||wspjL("Loading the project record…","بحمّل سجل المشاريع…"))+'</div><button type="button" class="pjr" data-act="reload">'+wspjE(wspjL("Try again","جرّب تاني"))+'</button>';el.innerHTML=h;return;}
  h+='<div class="pjf" role="tablist">'+[["all","All","الكل"],["wait","Waiting on Tarek","مستني طارق"],["bad","Blocked","واقف"],["run","In progress","شغال"],["nk","Not known","مش معروف"]].map(function(f){return '<button type="button" role="tab" class="f k-'+f[0]+(WSPJ.flt===f[0]?' on':'')+'" aria-selected="'+(WSPJ.flt===f[0])+'" data-f="'+f[0]+'"><b>'+c[f[0]]+'</b>'+wspjE(wspjL(f[1],f[2]))+'</button>';}).join("")+'</div>';
  h+='<div class="pjl">'+ps.filter(function(p){return WSPJ.flt==="all"||wspjSt(p).k===WSPJ.flt;}).map(function(p,i){var s=wspjSt(p),n=wspjStep(p),op=WSPJ.sel===p.id,fl=wspjFiles(p);
    var strip='<ol class="pjs" aria-label="'+wspjE(wspjL("Furthest step proven: ","أبعد خطوة مثبتة: ")+(n>=0?wspjL(WSPJ_STEPS[n][0],WSPJ_STEPS[n][1]):"-"))+'">'+WSPJ_STEPS.map(function(x,j){return '<li class="'+(j<n?'d':j===n?'c':'')+'"><i></i><span>'+wspjE(wspjL(x[0],x[1]))+'</span></li>';}).join("")+'</ol>';
    var body='';if(op){body='<div class="pjb"><p class="mv"><small>'+wspjE(wspjL("Last move","آخر حركة"))+'</small>'+wspjE(p.last_move||"-")+'</p><p class="mv"><small>'+wspjE(wspjL("Next move","الخطوة الجاية"))+'</small>'+wspjE(p.next_move||"-")+'</p>'+
      '<p class="mv"><small>'+wspjE(wspjL("Client","العميل"))+' · '+wspjE(wspjL("Owner","المسؤول"))+'</small>'+wspjE((p.client||"-")+" · "+(p.owner||"-"))+'</p>'+
      '<div class="pjfl"><small>'+wspjE(wspjL("Files and latest output","الملفات وآخر مخرج"))+'</small>'+(fl.length?fl.map(function(f,k){return f.url?'<button type="button" class="fi" data-open="'+wspjE(p.id)+'" data-k="'+k+'"><span>'+wspjE(f.name)+'</span><em>'+wspjE(wspjL(k?"Open":"Latest · open","افتح"))+'</em></button>':'<span class="fi no"><span>'+wspjE(f.name)+'</span><em>'+wspjE(wspjL("No file to open","مفيش ملف يتفتح"))+'</em></span>';}).join(""):'<span class="fi no"><span>'+wspjE(wspjL("No file recorded yet","لسه مفيش ملف"))+'</span></span>')+'</div></div>';}
    return '<article class="pjc k-'+s.k+(op?' open':'')+'" style="--i:'+Math.min(i,12)+'"><button type="button" class="pjk" data-p="'+wspjE(p.id)+'" aria-expanded="'+op+'"><span class="id">'+wspjE(p.id)+'</span><span class="nm">'+wspjE(p.name)+'</span><span class="sp">'+wspjE(wspjL(s.en,s.ar))+'</span></button>'+strip+(op?'':'<p class="nx">'+wspjE(p.next_move||"")+'</p>')+body+'</article>';}).join("")+'</div>';
  h+='<div class="pf">'+wspjE(wspjL("The strip lights to the furthest step the record proves. No percentages exist. Source: ","الشريط بيضيء لأبعد خطوة مثبتة. مفيش نسب. المصدر: "))+wspjE(WSPJ.file.split("/").pop())+'</div>';
  el.innerHTML=h;}
function wspjLoad(force){if(WSPJ.busy)return Promise.resolve();WSPJ.busy=true;var days=[],i,d=new Date();for(i=0;i<8;i++){var x=new Date(d.getTime()-i*864e5);days.push(x.getFullYear()+"-"+("0"+(x.getMonth()+1)).slice(-2)+"-"+("0"+x.getDate()).slice(-2));}
  var hdr=TOKEN?{Authorization:"Bearer "+TOKEN}:{};
  function tryDay(k){if(k>=days.length)return Promise.reject(new Error("no record"));var f="ZB_project_progress/ZB_project_progress_"+days[k]+".json";
    return fetch(withT(BASE+"/wfile/"+f),{cache:"no-store",headers:hdr}).then(function(r){if(!r.ok)return tryDay(k+1);return r.text().then(function(t){return {t:t,f:f};});}).catch(function(){return tryDay(k+1);});}
  return tryDay(0).then(function(o){WSPJ.busy=false;WSPJ.err="";if(o.t===WSPJ.txt&&!force&&WSPJ.data)return;WSPJ.txt=o.t;WSPJ.file=o.f;WSPJ.data=JSON.parse(o.t);if(WSPJ.open)wspjRender();wspjBadge();})
   .catch(function(){WSPJ.busy=false;WSPJ.err=wspjL("The project record could not be read. Zebda's file is missing or the brain is offline.","سجل المشاريع مش بيتقرأ. ملف زبدة ناقص أو الـ brain مقفول.");if(WSPJ.open)wspjRender();});}
function wspjBadge(){var b=WSPJ.btn;if(!b||!WSPJ.data)return;var n=wspjCounts(WSPJ.data.projects||[]).wait,q=b.querySelector(".nb");if(q)q.textContent=n?String(n):"";b.classList.toggle("has",!!n);}
function wspjOpen(){if(!WSPJ.el)wspjBuild();try{if(WSPM.open)wspmClose();}catch(_){}WSPJ.open=true;WSPJ.el.classList.add("on");WSPJ.btn.setAttribute("aria-expanded","true");wspjRender();wspjLoad(true);return "Projects board open.";}
function wspjClose(){if(!WSPJ.el)return "closed";WSPJ.open=false;WSPJ.el.classList.remove("on");WSPJ.btn.setAttribute("aria-expanded","false");return "Projects board closed.";}
function wspjToggle(){return WSPJ.open?wspjClose():wspjOpen();}
function wspjPick(id){var ps=(WSPJ.data&&WSPJ.data.projects)||[],q=String(id||"").toLowerCase(),p=ps.filter(function(x){return String(x.id).toLowerCase()===q;})[0]||ps.filter(function(x){return q&&String(x.name).toLowerCase().indexOf(q)>=0;})[0];
  if(!p)return "No project matches "+id+".";if(!WSPJ.open)wspjOpen();WSPJ.sel=WSPJ.sel===p.id?"":p.id;wspjRender();setTimeout(function(){var c=WSPJ.el&&WSPJ.el.querySelector(".pjc.open");if(c)c.scrollIntoView({block:"nearest",behavior:REDUCED?"auto":"smooth"});},30);return p.name+(WSPJ.sel?" opened.":" closed.");}
function wspjFile(id,k){var p=((WSPJ.data&&WSPJ.data.projects)||[]).filter(function(x){return x.id===id;})[0];if(!p)return;var f=wspjFiles(p)[k];if(!f||!f.url)return;
  try{hqOpen("viewer",{file:{name:f.name,url:f.url},project:p.name},"tarek");}catch(_){try{window.open(f.url,"_blank","noopener");}catch(__){}}}
function wspjBuild(){if(WSPJ.el)return;var el=document.createElement("section");el.id="wspj";el.setAttribute("role","dialog");el.setAttribute("aria-label","Projects");el.dir=(document.documentElement.dir||"ltr");
  ["pointerdown","mousedown","touchstart","wheel","dblclick","contextmenu"].forEach(function(t){el.addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});
  el.addEventListener("click",function(e){var t=e.target;if(t.closest(".x")){wspjClose();return;}var f=t.closest("[data-f]");if(f){WSPJ.flt=f.getAttribute("data-f");wspjRender();return;}
    var o=t.closest("[data-open]");if(o){wspjFile(o.getAttribute("data-open"),+o.getAttribute("data-k"));return;}var p=t.closest("[data-p]");if(p){var id=p.getAttribute("data-p");WSPJ.sel=WSPJ.sel===id?"":id;wspjRender();return;}
    if(t.closest("[data-act=reload]")){WSPJ.err="";wspjRender();wspjLoad(true);}});
  document.body.appendChild(el);WSPJ.el=el;
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&WSPJ.open)wspjClose();});
  document.addEventListener("pointerdown",function(e){if(WSPJ.open&&!e.target.closest("#wspj,#wspjb,#hq-viewer"))wspjClose();});}
function wspjPlace(){var b=WSPJ.btn;if(!b)return;var t=document.querySelector("#hzTopBar .hz-top-right");
  if(t){var ref=$("wspmb")||$("wsapb")||$("wsB")||$("wsmMenu");if(b.parentNode!==t||b.nextSibling!==ref)t.insertBefore(b,ref);b.classList.add("inbar");}else b.classList.remove("inbar");}
function wspjInit(){if($("wspjb"))return;var b=document.createElement("button");b.id="wspjb";b.type="button";b.className="ghost";b.setAttribute("aria-expanded","false");b.setAttribute("aria-controls","wspj");b.title=wspjL("Projects and their progress","المشاريع وتقدّمها");
  b.innerHTML='<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/><circle cx="7" cy="5" r="1.8" fill="currentColor"/><circle cx="13" cy="10" r="1.8" fill="currentColor"/><circle cx="9" cy="15" r="1.8" fill="currentColor"/></svg><span class="lb">'+wspjE(wspjL("Projects","المشاريع"))+'</span><span class="nb" aria-hidden="true"></span>';
  document.body.appendChild(b);WSPJ.btn=b;wspjPlace();var pn=0,pt=setInterval(function(){wspjPlace();if(++pn>40)clearInterval(pt);},500);setInterval(wspjPlace,5000);b.addEventListener("click",wspjToggle);wspjBuild();
  wspjLoad(false);setInterval(function(){if(!document.hidden)wspjLoad(false);},20000);}
function wspjVoice(p){var it=String((p&&(p.item||p.target||p.project))||""),op=String((p&&p.op)||"toggle").toLowerCase();
  if(/^(close|hide|shut)$/.test(op))return wspjClose();if(/^(wait|waiting|blocked|block|progress|run|running|all)/i.test(it)){var m={wait:"wait",blo:"bad",pro:"run",run:"run",all:"all"};WSPJ.flt=m[it.toLowerCase().slice(0,3)]||"all";wspjOpen();return "Projects filtered.";}
  if(it&&!/^(open|show|toggle)$/i.test(it))return wspjPick(it);return /open|show/.test(op)?wspjOpen():wspjToggle();}
try{window.__hamza=window.__hamza||{};window.__hamza.projectsBoard={open:wspjOpen,close:wspjClose,toggle:wspjToggle,pick:wspjPick,state:WSPJ};}catch(_){}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",wspjInit);else setTimeout(wspjInit,0);
