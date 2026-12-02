/* ================= 71 WS APPROVAL LIST (30 Nov 2026, Wasla) =================
   Top-bar button "Approvals" beside Hamza (chat) and Work, with a pending badge, and a frosted card that reads
   /vendor/approvals/approval-list.json (Zebda's data, RS's design). It refreshes in place (poll + brain events), no reload, no camera change.
   Approve / Send back: only a real, trusted click by 39 on a two-step confirm. Voice, gesture and scripted clicks are refused.
   Decisions are kept as a LOCAL draft record (localStorage) and shown as "recorded locally, not final". Nothing is sent to the brain,
   nothing is published. The list is read-only data otherwise. */
var WSAP={data:null,filter:"pending",open:false,sel:null,arm:null,el:null,btn:null,t:0,url:"/vendor/approvals/approval-list.json",key:"wsap.local.v1",sig:"",dec:null,dsig:"",seen:0,ci:0,note:"",sync:"",durl:"/vendor/approvals/approval-decisions.json"};
function wsapE(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
function wsapL(a,b){try{return L(a,b);}catch(_){return a;}}
function wsapLocal(){try{return JSON.parse(localStorage.getItem(WSAP.key)||"{}");}catch(_){return {};}}
function wsapSetLocal(o){try{localStorage.setItem(WSAP.key,JSON.stringify(o));}catch(_){}}
function wsapDec(it){var d=WSAP.dec&&WSAP.dec.items&&WSAP.dec.items[it.id];return d||null;}
function wsapState(it){var l=wsapLocal()[it.id],d=wsapDec(it);return l?l.state:d?d.state:String(it.state||"pending").replace(" ","_");}
function wsapNorm(s){return String(s).replace(/\s+/g,"_");}
function wsapItems(){return ((WSAP.data&&WSAP.data.items)||[]).map(function(it){var d=wsapDec(it),o=Object.assign({},it,{_s:wsapNorm(wsapState(it))});if(d&&!wsapLocal()[it.id]&&o._s===d.state){o.approved_by=(WSAP.dec.decided_by||"Tarek")+', "'+(WSAP.dec.words||"")+'" ('+(WSAP.dec.date||"")+")";o._flag=d.flag||"";o.date=WSAP.dec.date||o.date;}return o;});}
function wsapCounts(){var c={all:0,pending:0,approved:0,sent_back:0};wsapItems().forEach(function(i){c.all++;c[i._s]=(c[i._s]||0)+1;});return c;}
function wsapBadge(){if(!WSAP.btn)return;var n=wsapCounts().pending,b=WSAP.btn.querySelector(".bd");b.textContent=n;b.hidden=!n;
  WSAP.btn.setAttribute("aria-label",wsapL("Approvals, ","الموافقات، ")+n+wsapL(" waiting"," منتظرة"));}
function wsapLoadDec(force){return fetch(WSAP.durl+"?_="+(force?Date.now():Math.floor(Date.now()/15000)),{cache:"no-store"}).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(d){var sg=JSON.stringify(d);if(sg!==WSAP.dsig){WSAP.dsig=sg;WSAP.dec=d;}},function(){});}
function wsapLoad(force){return wsapLoadDec(force).then(function(){return wsapLoad0(force);});}
function wsapLoad0(force){return fetch(WSAP.url+"?_="+(force?Date.now():Math.floor(Date.now()/15000)),{cache:"no-store"}).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(d){
  var sig=JSON.stringify(d.items||[])+WSAP.dsig;if(sig===WSAP.sig&&WSAP.data)return;WSAP.sig=sig;WSAP.data=d;wsapBadge();if(WSAP.open)wsapRender();},function(){if(!WSAP.data){WSAP.data={items:[],error:1};wsapBadge();if(WSAP.open)wsapRender();}});}
var WSAP_CH={pending:["Pending","منتظر"],approved:["Approved","اتوافق"],sent_back:["Sent back","اترجع"]};
function wsapCard(list){var n=list.length;if(!n)return "";if(WSAP.ci>=n)WSAP.ci=n-1;if(WSAP.ci<0)WSAP.ci=0;var i=list[WSAP.ci],A=WSAP.arm;
  return '<div class="cd" data-id="'+wsapE(i.id)+'"><div class="cn">'+wsapE(wsapL("Item ","بند "))+(WSAP.ci+1)+wsapE(wsapL(" of "," من "))+n+'</div><h3>'+wsapE(i.title)+'</h3><div class="mt">'+wsapE(i.owner_agent||"")+(i.date?" · "+wsapE(i.date):"")+'</div><p>'+wsapE(i.note||"")+'</p>'+(i.file_link?'<p class="fl"><button type="button" class="fo" data-open="'+wsapE(i.file_link)+'">'+wsapE(wsapL("Open file","افتح الملف"))+'</button> <span>'+wsapE(String(i.file_link).split("/").pop())+'</span></p>':'')+'<div class="dcslot" data-dc="'+wsapE(i.id)+'"></div>'+
   '<label class="nl">'+wsapE(wsapL("Note (needed to Send back)","ملاحظة (لازم للرجوع)"))+'<textarea rows="2" data-note>'+wsapE(WSAP.note)+'</textarea></label>'+
   '<div class="ac big" data-gate><button type="button" class="ok" disabled data-d="approved" data-id="'+wsapE(i.id)+'">'+wsapE(A===i.id+"approved"?wsapL("Tap again to confirm Approve","دوس تاني للتأكيد"):wsapL("Approve","وافق"))+'</button><button type="button" class="no" disabled data-d="sent_back" data-id="'+wsapE(i.id)+'">'+wsapE(A===i.id+"sent_back"?wsapL("Tap again to confirm Send back","دوس تاني للتأكيد"):wsapL("Send back","رجّع"))+'</button></div>'+
   '<div class="pn"><button type="button" data-nav="-1" '+(n<2?"disabled":"")+'>&larr; '+wsapE(wsapL("Previous","السابق"))+'</button><button type="button" data-nav="1" '+(n<2?"disabled":"")+'>'+wsapE(wsapL("Next","التالي"))+' &rarr;</button></div></div>';}
function wsapNav(d){var n=wsapItems().filter(function(i){return i._s==="pending";}).length;if(!n)return "No items waiting.";WSAP.ci=(WSAP.ci+d+n)%n;WSAP.arm=null;WSAP.note="";if(WSAP.open)wsapRender();return "Item "+(WSAP.ci+1)+" of "+n;}
function wsapPost(id,d,note,at){try{return fetch("/api/approvals/decide",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:id,state:d,note:note,at:at,by:"Tarek, own click"})}).then(function(r){return r.ok;},function(){return false;});}catch(_){return Promise.resolve(false);}}
function wsapRender(){var el=WSAP.el;if(!el)return;var its=wsapItems(),c=wsapCounts(),f=WSAP.filter,sc=el.querySelector(".ab")?el.querySelector(".ab").scrollTop:0;
  var order={pending:0,approved:1,sent_back:2};its.sort(function(a,b){return order[a._s]-order[b._s];});
  var list=its.filter(function(i){return f==="all"||i._s===f;});
  var tabs=[["all","All","الكل"],["pending","Pending","منتظر"],["approved","Approved","اتوافق"],["sent_back","Back","رجع"]].map(function(t){return '<button type="button" role="tab" aria-selected="'+(f===t[0])+'" data-f="'+t[0]+'">'+wsapE(wsapL(t[1],t[2]))+' <i>'+(c[t[0]]||0)+'</i></button>';}).join("");
  var rows=list.map(function(i){var s=i._s,sel=WSAP.sel===i.id,who=s==="approved"?i.approved_by:s==="sent_back"?i.sent_back_by:(i.waiting_on||i.owner_agent),loc=wsapLocal()[i.id];
    var det=sel?'<div class="dt"><p>'+wsapE(i.note||"")+'</p><p><b>'+wsapE(s==="pending"?wsapL("Waiting on","منتظر"):s==="approved"?wsapL("Approved by","وافق"):wsapL("Sent back by","رجّع"))+':</b> '+wsapE(who||wsapL("not named in the record","مش مكتوب اسمه في السجل"))+'</p>'+
      (i._flag?'<p class="lc"><b>'+wsapE(wsapL("Flag","تنبيه"))+':</b> '+wsapE(i._flag)+'</p>':'')+(i.file_link?'<p class="fl"><button type="button" class="fo" data-open="'+wsapE(i.file_link)+'">'+wsapE(wsapL("Open file","افتح الملف"))+'</button> <span>'+wsapE(String(i.file_link).split("/").pop())+'</span></p>':'')+(loc?'<p class="lc">'+wsapE(wsapL("Recorded locally, not final. Nothing was sent.","اتسجّل محلي، مش نهائي. ماتبعتش حاجة."))+'</p>':'')+
      (s==="pending"?'<div class="ac"><button type="button" class="ok" data-d="approved" data-id="'+wsapE(i.id)+'">'+wsapE(WSAP.arm===i.id+"approved"?wsapL("Tap again to confirm Approve","دوس تاني للتأكيد"):wsapL("Approve","وافق"))+'</button><button type="button" class="no" data-d="sent_back" data-id="'+wsapE(i.id)+'">'+wsapE(WSAP.arm===i.id+"sent_back"?wsapL("Tap again to confirm Send back","دوس تاني للتأكيد"):wsapL("Send back","رجّع"))+'</button></div>':
       (loc?'<div class="ac"><button type="button" data-u="'+wsapE(i.id)+'">'+wsapE(wsapL("Undo local record","امسح التسجيل المحلي"))+'</button></div>':''))+'</div>':'';
    return '<div class="rw s-'+s+(sel?" sel":"")+'" data-id="'+wsapE(i.id)+'"><button type="button" class="hd" aria-expanded="'+sel+'"><span class="tt">'+wsapE(i.title)+'</span><span class="mt">'+wsapE(i.owner_agent||"")+(i.date?" · "+wsapE(i.date):"")+'</span><span class="ch">'+wsapE(wsapL(WSAP_CH[s][0],WSAP_CH[s][1]))+'</span></button>'+det+'</div>';}).join("");
  var empty=!list.length?'<div class="em"><i></i><b>'+wsapE(f==="pending"?wsapL("Nothing waiting on Tarek","مفيش حاجة مستنية طارق"):wsapL("Nothing here","مفيش حاجة هنا"))+'</b></div>':"";
  el.innerHTML='<div class="ah"><b>'+wsapE(wsapL("APPROVALS","الموافقات"))+'</b><span>'+c.pending+wsapE(wsapL(" waiting on Tarek"," مستنية طارق"))+'</span><button type="button" class="x" aria-label="'+wsapE(wsapL("Close","اقفل"))+'">&times;</button></div>'+
    '<div class="at" role="tablist">'+tabs+'</div><div class="ab">'+(f==="pending"&&list.length?wsapCard(list):rows+empty)+'</div><div class="af">'+wsapE(WSAP.data&&WSAP.data.status?WSAP.data.status:"")+'</div>';
  var b=el.querySelector(".ab");if(b)b.scrollTop=sc;wsapCardFill(list);}
// the card is filled by the shared decision card: the real thing inline, what it is, what to judge. Until it verifies, Approve and Send back stay off.
function wsapCardFill(list){var slot=WSAP.el&&WSAP.el.querySelector(".dcslot");if(!slot||!window.WSDC)return;var it=list.filter(function(x){return x.id===slot.getAttribute("data-dc");})[0];if(!it)return;
  var c=WSDC.fromApproval(it),tok=(WSAP.tok=(WSAP.tok||0)+1);
  WSDC.verify(c).then(function(r){if(tok!==WSAP.tok||!slot.isConnected)return;slot.textContent="";
    if(r.ok){slot.appendChild(WSDC.render(c));[].forEach.call(WSAP.el.querySelectorAll("[data-gate] button"),function(x){x.disabled=false;});}
    else{var h=document.createElement("p");h.className="wsdc-held";h.textContent=wsapL("Held: nothing to look at yet, so there is nothing to approve. Missing: ","موقوف: مفيش حاجة تتشاف لسه، فمفيش حاجة تتوافق عليها. الناقص: ")+r.problems.join("; ");slot.appendChild(h);
      try{WSDC.post(c);}catch(_){}}});}
function wsapClick(e){var t=e.target,x;
  if(t.closest(".x")){wsapClose(true);return;}
  if((x=t.closest("[data-open]"))){var fp=x.getAttribute("data-open");e.stopPropagation();   // 1 Dec BN: the file link opens the shared file viewer; it never approves anything
    try{if(typeof hqOpen==="function"&&hqOpen("viewer",{file:{name:String(fp).split("/").pop(),path:fp,kind:"file"},project:"Approvals"},"tarek")){wsapClose(false);return;}}catch(_){}
    try{window.open(typeof hqFileUrl==="function"?hqFileUrl({path:fp}):"/wfile/"+String(fp).split("/").map(encodeURIComponent).join("/"),"_blank","noopener");}catch(_){}return;}
  if((x=t.closest("[data-nav]"))){wsapNav(+x.getAttribute("data-nav"));return;}
  if((x=t.closest("[data-f]"))){WSAP.filter=x.getAttribute("data-f");wsapRender();return;}
  if((x=t.closest("[data-d]"))){
    // 39's own word only: a real user click (isTrusted). Voice, gesture, scripts and the hand pinch-click are refused.
    if(!e.isTrusted){try{toast(wsapL("Only 39's own tap can approve.","طارق بس بإيده يوافق."));}catch(_){}return;}
    var id=x.getAttribute("data-id"),d=x.getAttribute("data-d");
    if(WSAP.arm!==id+d){WSAP.arm=id+d;clearTimeout(WSAP.armT);WSAP.armT=setTimeout(function(){WSAP.arm=null;if(WSAP.open)wsapRender();},4000);wsapRender();return;}
    var nt=(WSAP.note||"").trim();if(d==="sent_back"&&!nt){WSAP.arm=null;try{toast(wsapL("Write a short note to Send back.","اكتب ملاحظة قصيرة عشان ترجّع."));}catch(_){}wsapRender();var ta=WSAP.el.querySelector("[data-note]");if(ta)ta.focus();return;}
    WSAP.arm=null;var at=new Date().toISOString(),l=wsapLocal();l[id]={state:d,at:at,note:nt,by:"39, own tap (local draft)"};wsapSetLocal(l);WSAP.note="";wsapBadge();wsapRender();
    wsapPost(id,d,nt,at).then(function(ok){WSAP.sync=ok?"written":"local";try{toast(ok?wsapL("Saved to the approvals file.","اتحفظ في ملف الموافقات."):wsapL("Recorded locally. The file write is not connected yet.","اتسجّل محلي. الكتابة في الملف لسه مش متوصلة."));}catch(_){}});return;
    try{toast(d==="approved"?wsapL("Approval recorded locally. Not final.","الموافقة اتسجلت محلي. مش نهائية."):wsapL("Send-back recorded locally. Not final.","الرجوع اتسجّل محلي. مش نهائي."));}catch(_){}return;}
  if((x=t.closest("[data-u]"))){var l2=wsapLocal();delete l2[x.getAttribute("data-u")];wsapSetLocal(l2);wsapBadge();wsapRender();return;}
  if((x=t.closest(".rw .hd"))){var id2=x.parentNode.getAttribute("data-id");WSAP.sel=WSAP.sel===id2?null:id2;WSAP.arm=null;wsapRender();}}
function wsapOpen(user){if(!WSAP.el)wsapBuild();if(!WSAP.seen&&WSAP.data&&!wsapCounts().pending&&wsapCounts().approved)WSAP.filter="approved";WSAP.seen=1;WSAP.open=true;WSAP.el.classList.add("on");WSAP.btn.setAttribute("aria-expanded","true");wsapRender();wsapLoad(true);return "Approvals list open.";}
function wsapClose(user){if(!WSAP.el)return "closed";WSAP.open=false;WSAP.el.classList.remove("on");WSAP.btn.setAttribute("aria-expanded","false");WSAP.arm=null;return "Approvals list closed.";}
function wsapToggle(){return WSAP.open?wsapClose(true):wsapOpen(true);}
function wsapBuild(){if(WSAP.el)return;var el=document.createElement("div");el.id="wsap";el.setAttribute("role","dialog");el.setAttribute("aria-label","Approvals");el.dir=(document.documentElement.dir||"ltr");
  el.addEventListener("click",wsapClick);el.addEventListener("input",function(e){if(e.target.matches("[data-note]"))WSAP.note=e.target.value;});document.body.appendChild(el);WSAP.el=el;
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&WSAP.open)wsapClose(true);else if(WSAP.open&&WSAP.filter==="pending"&&!/TEXTAREA|INPUT/.test((e.target||{}).tagName||"")){if(e.key==="ArrowRight")wsapNav(1);else if(e.key==="ArrowLeft")wsapNav(-1);}});
  document.addEventListener("pointerdown",function(e){if(WSAP.open&&!e.target.closest("#wsap,#wsapb"))wsapClose(true);});}
// the HUD (32-ws-hud.js) builds the live top bar after load, so the button follows it: beside Hamza chat, Journey and Menu in .hz-top-right
function wsapPlace(){var b=WSAP.btn;if(!b)return;var t=document.querySelector("#hzTopBar .hz-top-right");
  if(t){if(b.parentNode!==t||b.nextSibling!==($("wsB")||$("wsmMenu")))t.insertBefore(b,$("wsB")||$("wsmMenu"));b.classList.add("inbar");}
  else{var top=$("top"),h=$("hzopen");if(top&&h&&h.parentNode===top){if(b.previousSibling!==h)top.insertBefore(b,h.nextSibling);}b.classList.remove("inbar");}}
function wsapInit(){if($("wsapb"))return;var top=document.body;var b=document.createElement("button");b.id="wsapb";b.type="button";b.className="ghost";b.setAttribute("aria-expanded","false");b.setAttribute("aria-controls","wsap");b.title=wsapL("Approvals: what waits on Tarek","الموافقات: اللي مستني طارق");
  b.innerHTML='<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="lb">'+wsapE(wsapL("Approvals","الموافقات"))+'</span><span class="bd" hidden>0</span>';
  document.body.appendChild(b);WSAP.btn=b;wsapPlace();var pn=0,pt=setInterval(function(){wsapPlace();if(++pn>40)clearInterval(pt);},500);setInterval(wsapPlace,5000);b.addEventListener("click",wsapToggle);wsapBuild();wsapLoad(true);
  setInterval(function(){if(!document.hidden)wsapLoad(false);},20000);}
// live: the brain's events and the review decisions refresh the list in place
function wsapOnEvent(e){if(!e||!e.type)return;if(/^(hold|approved|sent_back|checkpoint|done|hello|build_landed|file|deliverable)$/.test(e.type)){clearTimeout(WSAP.t);WSAP.t=setTimeout(function(){wsapLoad(true);},600);}}
function wsapVoice(p){var op=String((p&&(p.op||p.item||p.target))||"toggle").toLowerCase();if(/next|forward/.test(op)){if(!WSAP.open)wsapOpen();return wsapNav(1);}if(/prev|back|last/.test(op)){if(!WSAP.open)wsapOpen();return wsapNav(-1);}if(/approve|send/.test(op))return "Approve and Send back need Tarek own tap.";return /close|hide|shut/.test(op)?wsapClose():/open|show/.test(op)||op==="toggle"&&!WSAP.open?wsapOpen():wsapToggle();}
try{window.__hamza=window.__hamza||{};window.__hamza.approvals={next:function(){return wsapNav(1);},prev:function(){return wsapNav(-1);},open:wsapOpen,close:wsapClose,toggle:wsapToggle,state:WSAP,refresh:function(){return wsapLoad(true);}};}catch(_){}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",wsapInit);else setTimeout(wsapInit,0);
