/* ================= 75 WS PM TOOLS HUB (1 Dec 2026, Wasla) =================
   One labelled top-bar entry, "Project tools", opening a frosted card with every project-management tool and its honest state:
   Approvals (live panel), Status board, Job register, Decision log, Dashboard (not built). Read-only: it opens things, it never approves.
   Voice: stage_show action "pm_tools" (op open/close/toggle or item approvals/status/register/log). Gesture: plain DOM buttons, so the hand pinch-click works. */
var WSPM={open:false,el:null,btn:null,base:"/vendor/pm/"};
var WSPM_T=[
 {id:"approvals",en:"Approvals",ar:"الموافقات",d:"What waits on Tarek, one card at a time",da:"اللي مستني طارق، بند بند",st:"live",kind:"panel"},
 {id:"status",en:"Status board",ar:"لوحة الحالة",d:"Karsa's jobs: running, waiting, blocked",da:"شغل كارسا: شغال ومستني وواقف",st:"live",href:"/vendor/karsa-status/index.html"},
 {id:"register",en:"Job register",ar:"سجل الشغل",d:"Jobs and approvals in one list, read live from both files",da:"الشغل والموافقات في قايمة واحدة",st:"live",href:"/vendor/pm/register.html"},
 {id:"log",en:"Decision log",ar:"سجل القرارات",d:"Tarek's words, holds and handoffs. A copy from 1 Dec, not live",da:"كلام طارق والتوقفات. نسخة من ١ ديسمبر",st:"snapshot",href:"/vendor/pm/decision-log.html"},
 {id:"dash",en:"Workflow dashboard",ar:"لوحة سير الشغل",d:"Direction only. Not built yet",da:"اتجاه بس. لسه مش مبنية",st:"notbuilt"}];
var WSPM_S={live:["Live","شغال"],snapshot:["Snapshot","نسخة"],notbuilt:["Not built","مش مبني"]};
function wspmE(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
function wspmL(a,b){try{return L(a,b);}catch(_){return a;}}
function wspmRender(){var el=WSPM.el;if(!el)return;var n=0;try{n=wsapCounts().pending;}catch(_){}
 el.innerHTML='<div class="ph"><b>'+wspmE(wspmL("PROJECT TOOLS","أدوات المشروع"))+'</b><span>'+(n?n+wspmE(wspmL(" waiting on Tarek"," مستنية طارق")):"")+'</span><button type="button" class="x" aria-label="'+wspmE(wspmL("Close","اقفل"))+'">&times;</button></div><div class="pl">'+
 WSPM_T.map(function(t){var tag=t.href&&t.st!=="notbuilt"?'a':'button',at=t.href&&t.st!=="notbuilt"?' href="'+t.href+'" target="_blank" rel="noopener"':' type="button"'+(t.st==="notbuilt"?' aria-disabled="true"':"");
  return '<'+tag+' class="pr st-'+t.st+'" data-pm="'+t.id+'"'+at+'><span class="tt">'+wspmE(wspmL(t.en,t.ar))+'</span><span class="ds">'+wspmE(wspmL(t.d,t.da))+'</span><span class="ch">'+wspmE(wspmL(WSPM_S[t.st][0],WSPM_S[t.st][1]))+'</span></'+tag+'>';}).join("")+'</div><div class="pf">'+wspmE(wspmL("Opening a tool never approves anything. Approve is Tarek's own tap.","فتح الأداة مش بيوافق على حاجة. الموافقة بإيد طارق بس."))+'</div>';}
function wspmOpen(){if(!WSPM.el)wspmBuild();try{wsapClose();}catch(_){}WSPM.open=true;WSPM.el.classList.add("on");WSPM.btn.setAttribute("aria-expanded","true");wspmRender();try{wsapLoad(false).then(wspmRender);}catch(_){}return "Project tools open.";}
function wspmClose(){if(!WSPM.el)return "closed";WSPM.open=false;WSPM.el.classList.remove("on");WSPM.btn.setAttribute("aria-expanded","false");return "Project tools closed.";}
function wspmToggle(){return WSPM.open?wspmClose():wspmOpen();}
function wspmPick(id){if(id==="approvals"){wspmClose();return wsapOpen(true);}var t=WSPM_T.filter(function(x){return x.id===id;})[0];if(!t)return "Unknown tool.";if(!t.href)return t.en+" is not built yet.";try{window.open(t.href,"_blank","noopener");}catch(_){}return t.en+" opened.";}
function wspmBuild(){if(WSPM.el)return;var el=document.createElement("div");el.id="wspm";el.setAttribute("role","dialog");el.setAttribute("aria-label","Project tools");el.dir=(document.documentElement.dir||"ltr");
 el.addEventListener("click",function(e){if(e.target.closest(".x")){wspmClose();return;}var b=e.target.closest("button[data-pm]");if(b&&b.getAttribute("aria-disabled")!=="true")wspmPick(b.getAttribute("data-pm"));});
 document.body.appendChild(el);WSPM.el=el;
 document.addEventListener("keydown",function(e){if(e.key==="Escape"&&WSPM.open)wspmClose();});
 document.addEventListener("pointerdown",function(e){if(WSPM.open&&!e.target.closest("#wspm,#wspmb"))wspmClose();});}
function wspmPlace(){var b=WSPM.btn;if(!b)return;var t=document.querySelector("#hzTopBar .hz-top-right");
 if(t){var ref=$("wsapb")||$("wsB")||$("wsmMenu");if(b.parentNode!==t||b.nextSibling!==ref)t.insertBefore(b,ref);b.classList.add("inbar");}else b.classList.remove("inbar");}
function wspmInit(){if($("wspmb"))return;var b=document.createElement("button");b.id="wspmb";b.type="button";b.className="ghost";b.setAttribute("aria-expanded","false");b.setAttribute("aria-controls","wspm");b.title=wspmL("Project tools: approvals, status, register, log","أدوات المشروع");
 b.innerHTML='<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><rect x="3" y="3" width="6" height="6" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="11" y="3" width="6" height="6" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="3" y="11" width="6" height="6" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="11" y="11" width="6" height="6" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span class="lb">'+wspmE(wspmL("Project tools","أدوات المشروع"))+'</span>';
 document.body.appendChild(b);WSPM.btn=b;wspmPlace();var pn=0,pt=setInterval(function(){wspmPlace();if(++pn>40)clearInterval(pt);},500);setInterval(wspmPlace,5000);b.addEventListener("click",wspmToggle);wspmBuild();}
function wspmVoice(p){var it=String((p&&(p.item||p.target))||"").toLowerCase(),op=String((p&&p.op)||"toggle").toLowerCase();
 if(/approv/.test(it))return wspmPick("approvals");if(/status|board/.test(it))return wspmPick("status");if(/regist|job/.test(it))return wspmPick("register");if(/log|decision/.test(it))return wspmPick("log");if(/dash/.test(it))return wspmPick("dash");
 return /close|hide|shut/.test(op)?wspmClose():/open|show/.test(op)?wspmOpen():wspmToggle();}
try{window.__hamza=window.__hamza||{};window.__hamza.pmtools={open:wspmOpen,close:wspmClose,toggle:wspmToggle,pick:wspmPick,state:WSPM};}catch(_){}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",wspmInit);else setTimeout(wspmInit,0);
