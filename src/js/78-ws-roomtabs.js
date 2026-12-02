  /* ================= HAMZA widget Batch L: Chat / Output / Files / Persona inside every room (2 Dec 2026, WS; Banna supports) =================
     Decisions and every environment room (Core included) keep the four tabs visible and clickable above the content; nothing covers them.
     Tapping an avatar (the strip in Decisions, the crew row in a world) selects that person; the four tabs then show that person's content in this room.
     Tapping the room name returns to everyone. Tapping an avatar never types into the box any more; the @ button on the Persona tab does.
     Chat = this room's conversation, newest at the bottom. Output = the run's steps as cards, with Comment / Send back / Approve under the card waiting on 39.
     Files = the selected run's files grouped Documents, PPM, Generated images, Film, opened in the file viewer. Persona = role, room led, current task, last delivery, @.
     Read only apart from the same Comment / Send back / Approve calls the Decisions cards already made (39's own click). DOM nodes only, no innerHTML from data.
     Palette: locked tokens (cobalt #3A6FB0, cyan #5EE1FF, ice #B4DDFF, amber #FFB454 waiting, red #FF7D86 send back). */
  (function(){
   if(window.HZRT)return;window.HZRT={active:function(){return false;},pick:function(){}};
   var Q=function(s,r){return (r||document).querySelector(s);},tries=0,root,rooms,strip,tabs,inn,pane,bar,body,lastRoom="",lastSig="";
   var RT={sel:null,tab:"chat",run:null,items:[],itemsAt:0,cp:{},snap:null,proj:{},busy:false};
   var css=document.createElement("style");css.id="hzr-css";css.textContent=[
    /* the four tabs: always shown, full strength, above everything else */
    "html.hz-one .hzg.hzb.hz-dec .hzg-tabs,html.hz-one .hzg.hzb.hz-envroom .hzg-tabs{display:flex!important;opacity:1!important;position:relative;z-index:4;flex:0 0 auto;pointer-events:auto}",
    "html.hz-one .hzg.hzb.hz-dec .hzg-tabs .hzg-tab,html.hz-one .hzg.hzb.hz-envroom .hzg-tabs .hzg-tab{opacity:1!important;min-height:44px;pointer-events:auto}",
    "html.hz-one .hzg.hzb.hz-dec .hzg-strip{display:flex!important;flex:0 0 auto;position:relative;z-index:3}",
    "html.hz-one .hzg.hzb.hz-dec .hzg-cmd,html.hz-one .hzg.hzb.hz-envroom .hzg-cmd{display:block!important;flex:0 0 auto}",
    "html.hz-one .hzg.hzb.hz-dec .hzg-dec{display:none!important}",
    "html.hz-one .hzg.hzb.hzb.hz-envroom .hzg-in>.hzg-envr{flex:0 0 auto!important;min-height:0!important;overflow:visible!important;margin-top:6px;gap:6px}",
    "html.hz-one .hzg.hzb.hzb.hz-envroom .hzg-in>.hzr-pane,html.hz-one .hzg.hzb.hzb.hz-dec .hzg-in>.hzr-pane{flex:1 1 auto;min-height:120px;overflow:hidden}",
    "html.hz-one .hzg.hzb.hz-envroom .hzg-envr :is(.hze-feed,.hze-note,.hze-dec){display:none!important}",
    "html.hz-one .hzg.hzb.hz-envroom .hze-head b{cursor:pointer}",
    "html.hz-one .hzg.hzb.hz-envroom .hze-crew{position:relative;z-index:2;flex:0 0 auto;min-height:44px;align-items:center;padding:3px 2px;touch-action:pan-x}",
    "html.hz-one .hzg.hzb.hz-envroom .hze-m{width:40px;height:40px}",
    "html.hz-one .hzg .hze-m.hzr-sel,html.hz-one .hzg .hzg-sb.hzr-sel{opacity:1;box-shadow:0 0 0 2.5px #7FE9FF,0 0 14px rgba(127,233,255,.5)}",
    "html.hz-one .hzg.hz-dec .hzg-sb.on:not(.hzr-sel){opacity:.62;box-shadow:none}",
    /* the room content */
    ".hzr-pane{display:none;flex-direction:column;gap:8px;margin-top:8px;pointer-events:auto}",
    "html.hz-one .hzg.hzb.hz-dec .hzr-pane,html.hz-one .hzg.hzb.hz-envroom .hzr-pane{display:flex;flex:1 1 auto;min-height:120px;order:7;overflow:hidden}",
    ".hzr-bar{display:flex;align-items:center;gap:6px;flex:0 0 auto;flex-wrap:wrap}",
    ".hzr-room,.hzr-who{min-height:36px;padding:0 12px;border-radius:99px;border:1px solid rgba(180,221,255,.25);background:rgba(255,255,255,.06);color:#eef4f7;font:600 12px 'Vonca','GE',sans-serif;cursor:pointer}",
    ".hzr-room{border-color:rgba(94,225,255,.5);background:rgba(94,225,255,.1)}.hzr-who{display:inline-flex;align-items:center;gap:6px}",
    ".hzr-bar small{font:500 10.5px 'JetBrains Mono',monospace;color:#9fb3c2}",
    ".hzr-room:focus-visible,.hzr-who:focus-visible,.hzr-btn:focus-visible,.hzr-file:focus-visible,.hzr-chip:focus-visible{outline:2px solid #5ee1ff;outline-offset:2px}",
    ".hzr-body{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:8px;padding-right:2px}",
    ".hzr-empty{margin:18px 6px;color:#9fb3c2;text-align:center;font:400 13px/1.5 'Vonca','GE',sans-serif}",
    ".hzr-chips{display:flex;gap:6px;overflow-x:auto;flex:0 0 auto;padding-bottom:2px}.hzr-chip{flex:0 0 auto;min-height:36px;max-width:220px;padding:0 12px;border-radius:99px;border:1px solid rgba(180,221,255,.2);background:rgba(10,18,30,.5);color:#a8bccb;font:600 11.5px 'Vonca','GE',sans-serif;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hzr-chip.on{color:#f4f7fb;border-color:rgba(94,225,255,.6);background:rgba(94,225,255,.14)}",
    ".hzr-step{border-radius:14px;border:1px solid rgba(180,221,255,.16);background:rgba(10,18,30,.55);padding:10px 12px;display:flex;flex-direction:column;gap:6px}",
    ".hzr-step.wait{border-color:rgba(255,180,84,.6)}",
    ".hzr-sh{display:flex;align-items:center;gap:10px}.hzr-n{font:600 12px 'JetBrains Mono',monospace;color:#89cff0;flex:0 0 auto}",
    ".hzr-sn{font:600 13px 'Vonca','GE',sans-serif;color:#f4f7fb;flex:1 1 auto;min-width:0;overflow-wrap:anywhere}",
    ".hzr-st{flex:0 0 auto;font:600 10.5px 'JetBrains Mono',monospace;letter-spacing:.06em;padding:3px 9px;border-radius:99px;border:1px solid rgba(94,225,255,.5);color:#5ee1ff}",
    ".hzr-step.wait .hzr-st{border-color:rgba(255,180,84,.6);color:#ffb454}.hzr-step.work .hzr-st{border-color:rgba(137,207,240,.6);color:#b4ddff}",
    ".hzr-sd{margin:0;font:400 12.5px/1.45 'Vonca','GE',sans-serif;color:#dfeaf2;overflow-wrap:anywhere}",
    ".hzr-step textarea{width:100%;box-sizing:border-box;min-height:44px;resize:vertical;border-radius:12px;border:1px solid rgba(180,221,255,.2);background:rgba(5,9,14,.55);color:#eef4f7;font:400 13px/1.4 'Vonca','GE',sans-serif;padding:8px 10px}",
    ".hzr-acts{display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap}.hzr-btn{min-height:44px;padding:0 16px;border-radius:99px;border:1px solid rgba(180,221,255,.25);background:rgba(255,255,255,.06);color:#eef4f7;font:600 12px 'Vonca','GE',sans-serif;cursor:pointer}",
    ".hzr-btn.ok{border:0;background:linear-gradient(135deg,#3A6FB0,#5EE1FF);color:#04121a}.hzr-btn.back{border-color:rgba(255,125,134,.55);color:#ffd9dc}",
    ".hzr-done{font:600 12px 'Vonca','GE',sans-serif;color:#5ee1ff;align-self:center}",
    ".hzr-g{font:600 11px 'JetBrains Mono',monospace;letter-spacing:.08em;text-transform:uppercase;color:#89cff0;margin:6px 2px 0}",
    ".hzr-file{display:block;width:100%;text-align:start;min-height:44px;padding:8px 12px;border-radius:12px;border:1px solid rgba(180,221,255,.16);background:rgba(10,18,30,.55);color:#eef4f7;font:600 12.5px 'Vonca','GE',sans-serif;cursor:pointer;overflow-wrap:anywhere}",
    ".hzr-file small{display:block;font:500 10.5px 'JetBrains Mono',monospace;color:#9fb3c2;margin-top:2px}",
    ".hzr-per{border-radius:16px;border:1px solid rgba(180,221,255,.16);background:rgba(10,18,30,.55);padding:12px;display:flex;flex-direction:column;gap:8px}",
    ".hzr-ph{display:flex;align-items:center;gap:10px}.hzr-av{width:48px;height:48px;border-radius:50%;flex:0 0 48px;background:#12202c center/cover no-repeat;box-shadow:0 0 0 2px rgba(127,233,255,.5);display:grid;place-items:center;font:600 12px 'JetBrains Mono',monospace;color:#b4ddff}",
    ".hzr-ph b{font:600 15px 'Vonca','GE',sans-serif;color:#f4f7fb}",
    ".hzr-pf small{display:block;font:600 10px 'JetBrains Mono',monospace;letter-spacing:.1em;text-transform:uppercase;color:#89cff0}.hzr-pf p{margin:2px 0 0;font:400 13px/1.45 'Vonca','GE',sans-serif;color:#eef4f7;overflow-wrap:anywhere}"].join("\n");
   document.head.appendChild(css);
   var B=function(){return window.HZGLASS_BRIDGE||{};};
   function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
   function inDec(){return !!root&&root.classList.contains("hz-dec");}
   function inEnv(){return !!root&&root.classList.contains("hz-envroom");}
   function active(){return inDec()||inEnv();}
   function meta(c){var m=null;try{m=window.HAMZA_VIZ&&HAMZA_VIZ.meta?HAMZA_VIZ.meta(c):null;}catch(_){}return {name:(m&&m.name)||c,face:m&&m.face,role:(m&&m.role)||""};}
   function codes(){var l=["HM"];try{(B().roster()||[]).forEach(function(c){if(l.indexOf(c)<0)l.push(c);});}catch(_){}return l;}
   function codeOf(name){var n=String(name).trim().toLowerCase(),l=codes(),i;for(i=0;i<l.length;i++)if(meta(l[i]).name.toLowerCase()===n||l[i].toLowerCase()===n)return l[i];return name;}
   function roomName(){if(inDec())return "Decisions";var h=Q(".hze-head b",root),t=Q(".hze-tab.on",rooms);var n=(h&&h.textContent.trim())||(t&&t.textContent.replace(/\d+$/,"").trim());return n||"Core";}
   function clock(ts){var d=new Date(ts||Date.now());return ("0"+d.getHours()).slice(-2)+":"+("0"+d.getMinutes()).slice(-2)+" · "+d.getDate()+"/"+(d.getMonth()+1);}
   function title(it){return String(it.task||it.title||"").split(/\n\s*\n\[Room style/)[0].replace(/^Tarek's brief:\s*/i,"").trim().split("\n")[0].slice(0,140)||"Untitled run";}
   /* members of this room */
   function members(){var out=[];
    if(inEnv()){[].forEach.call(root.querySelectorAll(".hzg-envr .hze-m"),function(b){var n=String(b.title||"").split(" · ")[0].replace(/\s*\(lead\)\s*$/,"");if(n)out.push(codeOf(n));});}
    else{RT.items.forEach(function(it){(it.steps||[]).forEach(function(s){if(s.code&&out.indexOf(s.code)<0)out.push(s.code);});});}
    return out;}
   /* data */
   function loadItems(){if(!B().review||RT.busy)return;RT.busy=true;B().review().then(function(i){RT.items=i||[];RT.itemsAt=Date.now();RT.busy=false;draw(true);},function(){RT.busy=false;});}
   function matchEnv(it,n){var p=String(it.project||it.env||"").toLowerCase(),k=String(n).toLowerCase();return !!p&&(p===k||p.indexOf(k)>-1||k.indexOf(p)>-1);}
   function runNow(){var n=roomName(),it=null;
    if(inDec()||n==="Core"){it=RT.items.filter(function(x){return x.chainId===RT.run;})[0]||RT.items[0]||null;}
    else it=RT.items.filter(function(x){return matchEnv(x,n);})[0]||null;
    if(it)return {chainId:it.chainId,title:title(it),project:String(it.project||it.env||""),steps:it.steps||[],item:it};
    var c=RT.cp[n];if(c===undefined){RT.cp[n]=null;try{hqApi("envcp","env="+encodeURIComponent(n)).then(function(j){RT.cp[n]=j;draw(true);},function(){RT.cp[n]=null;});}catch(_){}return null;}
    return c?{chainId:c.chainId,title:title(c),project:String(c.project||n),steps:c.steps||[],item:null}:null;}
   /* header bar */
   function drawBar(){bar.textContent="";var r=el("button","hzr-room",roomName());r.type="button";r.setAttribute("aria-label","Back to everyone in "+roomName());r.onclick=function(){pick(null);};bar.appendChild(r);
    if(RT.sel){var m=meta(RT.sel),w=el("button","hzr-who",m.name+"  ×");w.type="button";w.setAttribute("aria-label","Showing "+m.name+". Tap for everyone.");w.onclick=function(){pick(null);};bar.appendChild(w);}
    else bar.appendChild(el("small","","Everyone · tap an avatar to pick one person"));}
   function empty(t){body.appendChild(el("p","hzr-empty",t));}
   /* CHAT */
   function chat(){var rows=[],me=RT.sel;
    if(inEnv()){var nm=roomName()==="Core"?"":roomName().toLowerCase();members().forEach(function(c){if(me&&c!==me)return;var h=[];try{h=c==="HM"?(B().hamza()||[]):(B().hist(c)||[]);}catch(_){}h.slice(me?-30:-12).forEach(function(m){if(nm&&(c==="HM"||c==="KR")&&String(m.t||"").toLowerCase().indexOf(nm)<0)return;rows.push({c:c,me:m.me,t:m.t,ts:m.ts||0});});});}
    else{var l=[];try{l=JSON.parse(localStorage.getItem("hz-glass-room-pm")||"[]");}catch(_){}var nn=me?meta(me).name.toLowerCase():"";l.forEach(function(x){if(nn&&String(x.who||x.t||"").toLowerCase().indexOf(nn)<0)return;rows.push({c:codeOf(x.who||"HM"),me:x.me!==false&&!x.who,t:(x.who&&x.me===false?"":"")+x.t,ts:x.ts||0});});}
    rows.sort(function(a,b){return a.ts-b.ts;});rows=rows.slice(-40);
    if(!rows.length){empty(me?"No messages from "+meta(me).name+" in this room yet.":"No messages in this room yet.");return;}
    rows.forEach(function(x){var m=meta(x.c),l=el("div","hze-l"+(x.me?" me":"")),a=el("i","a");if(!x.me){if(m.face)a.style.backgroundImage="url("+m.face+")";else a.textContent=x.c;}
     var b=el("div","b"),sm=el("small","",(x.me?"You → ":"")+m.name+"  ·  "+clock(x.ts));b.appendChild(sm);b.appendChild(document.createTextNode(String(x.t||"").slice(0,600)));l.appendChild(a);l.appendChild(b);body.appendChild(l);});
    body.scrollTop=body.scrollHeight;}
   /* OUTPUT */
   function waitingIndex(run){var st=run.steps;if(!run.item)return -1;for(var i=0;i<st.length;i++)if(st[i].state==="asking"||st[i].state==="hold")return i;return st.length-1;}
   function actions(card,run,w){var it=run.item,g=it.gate||{},isq=g.kind==="question"||!!it.q,ta=el("textarea");ta.rows=2;ta.placeholder=isq?"Your answer":"Comment, or what should change";ta.addEventListener("keydown",function(e){e.stopPropagation();});card.appendChild(ta);
    var acts=el("div","hzr-acts");card.appendChild(acts);
    function btn(t,c,fn){var b=el("button","hzr-btn"+(c?" "+c:""),t);b.type="button";b.onclick=function(e){e.stopPropagation();fn();};acts.appendChild(b);}
    function done(msg){acts.textContent="";acts.appendChild(el("span","hzr-done",msg));ta.disabled=true;setTimeout(loadItems,1500);}
    var code=w.code||(it.q&&it.q.code);
    if(isq){btn("Answer","ok",function(){var v=ta.value.trim();if(!v){ta.focus();return;}if(B().answer(it.q&&it.q.id,v))done("Answer sent.");});return;}
    btn("Comment","",function(){var v=ta.value.trim();if(!v){ta.focus();return;}if(code&&B().send(code,"Comment from 39 on \""+run.title+"\": "+v)){ta.value="";acts.insertBefore(el("span","hzr-done","Comment sent. Still waiting on you."),acts.firstChild);}});
    btn("Send back","back",function(){var v=ta.value.trim();if(!v){ta.placeholder="Write what should change, then Send back";ta.focus();return;}if(B().decide(run.chainId,"send_back",v))done("Sent back with your note.");});
    btn("Approve","ok",function(){if(B().decide(run.chainId,"approve"))done("Approved.");});}
   function output(){var run=runNow();
    if(!run){empty(RT.cp[roomName()]===undefined||inDec()?"No run to show yet.":"No run in this room yet.");return;}
    if(inDec()&&RT.items.length>1){var ch=el("div","hzr-chips");RT.items.forEach(function(it,i){var b=el("button","hzr-chip"+(it.chainId===run.chainId?" on":""),(i+1)+" · "+title(it));b.type="button";b.onclick=function(){RT.run=it.chainId;draw(true);};ch.appendChild(b);});body.appendChild(ch);}
    body.appendChild(el("div","hzr-g",run.title));
    var wi=waitingIndex(run),shown=0;
    run.steps.forEach(function(s,i){if(RT.sel&&s.code!==RT.sel)return;shown++;var st=s.state,done=st==="done",work=st==="working",w=i===wi&&run.item&&!done||(i===wi&&run.item&&run.item.gate);
     var c=el("div","hzr-step"+(done&&!w?"":work?" work":" wait")),h=el("div","hzr-sh");h.appendChild(el("span","hzr-n",("0"+(s.n||i+1)).slice(-2)));h.appendChild(el("span","hzr-sn",s.name||meta(s.code).name));h.appendChild(el("span","hzr-st",done?"DONE":work?"WORKING":"WAITING"));c.appendChild(h);
     var d=s.title||s.step||s.say||s.summary;if(d)c.appendChild(el("p","hzr-sd",String(d).slice(0,200)));
     if(i===wi&&run.item&&!done)actions(c,run,s);else if(i===wi&&run.item)actions(c,run,s);
     body.appendChild(c);});
    if(!shown)empty(meta(RT.sel).name+" has no step in this run.");}
   /* FILES */
   function snapProj(name){var s=RT.snap;if(!s)return null;var k=String(name).toLowerCase();return (s.projects||[]).filter(function(p){return String(p.name).toLowerCase()===k;})[0]||(s.projects||[]).filter(function(p){return String(p.name).toLowerCase().indexOf(k)>-1||k.indexOf(String(p.name).toLowerCase())>-1;})[0]||null;}
   function runFiles(run){var o=[];function add(u,nm,ag,k){if(!u)return;var n=nm||String(u).split("/").pop();if(o.some(function(x){return x.url===u;}))return;o.push({name:n,url:u,agent:ag||"",kind:k||"step",chain:run.chainId});}
    (run.steps||[]).forEach(function(s){add(s.pdf,"",s.name,"step");});var dk=run.item&&run.item.deck;if(dk){add(dk.pdf,"","","deck");}return o;}
   function files(){var run=runNow();if(!run){empty("No run to list files for yet.");return;}
    if(!RT.snap){RT.snap={projects:[]};try{hqApi("snapshot").then(function(s){RT.snap=s;draw(true);});}catch(_){}}
    var fl=runFiles(run),p=snapProj(run.project);
    if(p){var d=RT.proj[p.id];if(!d||Date.now()-d.at>20000){if(!d||!d.busy){RT.proj[p.id]={busy:true,at:d?d.at:0,files:d?d.files:null};try{hqApi("project","id="+encodeURIComponent(p.id)).then(function(j){RT.proj[p.id]={at:Date.now(),files:j.files||[]};draw(true);},function(){RT.proj[p.id]={at:Date.now(),files:[]};});}catch(_){}}}
     ((RT.proj[p.id]||{}).files||[]).forEach(function(f){if(f.chain===run.chainId&&!fl.some(function(x){return x.name===f.name;}))fl.push(f);});}
    var nm=RT.sel?meta(RT.sel).name:"";fl=fl.filter(function(f){return f.chain===run.chainId&&(!nm||f.agent===nm);});
    var G=[["Documents (PDF)",[]],["PPM · desktop",[]],["PPM · mobile",[]],["PPM",[]],["Generated images (generated, not client work)",[]],["Film",[]]];
    fl.forEach(function(f){var n=String(f.name).toLowerCase(),g;
     if(/\.(mp4|mov|webm)$/.test(n))g=5;else if(/\.(png|jpe?g|webp|gif)$/.test(n))g=4;else if(/ppm/.test(n))g=/mobile|9x16|1080x1920/.test(n)?2:/desktop|16x9|1920x1080/.test(n)?1:3;else g=0;G[g][1].push(f);});
    if(!fl.length)empty((nm?nm+" has no file":"This run has no file")+" yet.");
    G.forEach(function(g,gi){if(!g[1].length&&gi===3)return;body.appendChild(el("div","hzr-g",g[0]+" · "+g[1].length));
     if(!g[1].length){body.appendChild(el("p","hzr-sd","None yet."));return;}
     g[1].forEach(function(f){var b=el("button","hzr-file",f.name);b.type="button";b.appendChild(el("small","",(f.agent||"")+(f.at?"  ·  "+clock(Date.parse(f.at)):"")));b.onclick=function(){try{hqOpen("viewer",{file:f,project:run.project},"tarek");}catch(_){}};body.appendChild(b);});});}
   /* PERSONA */
   function mention(code){var inp=Q("#wscmd");if(!(inp&&inp.offsetParent!==null))inp=Q(".hzg-pill input");if(!inp)return;var nm=meta(code).name,tag=/\s/.test(nm)?code:String(nm).replace(/[^\w؀-ۿ]/g,"");
    inp.value=(code==="HM"?"":"@"+tag+" ")+inp.value.replace(/^@\S+\s*/,"");inp.dispatchEvent(new Event("input",{bubbles:true}));try{inp.focus({preventScroll:true});}catch(_){}}
   function persona(){if(!RT.sel){empty("Tap an avatar to see that person's card.");return;}
    var c=RT.sel,m=meta(c),card=el("div","hzr-per"),h=el("div","hzr-ph"),av=el("i","hzr-av");if(m.face)av.style.backgroundImage="url("+m.face+")";else av.textContent=c;h.appendChild(av);var nb=el("div");nb.appendChild(el("b","",m.name));nb.appendChild(el("div","hzr-sd",m.role||c));h.appendChild(nb);card.appendChild(h);
    function f(k,v){var d=el("div","hzr-pf");d.appendChild(el("small","",k));d.appendChild(el("p","",v));card.appendChild(d);}
    var leads=[];try{(window.__hamza&&__hamza.routes?__hamza.routes():[]).forEach(function(r){if(r.agent===c&&r.env&&leads.indexOf(String(r.env))<0)leads.push(String(r.env));});}catch(_){}
    var ls=Q(".hze-head span",root);if(inEnv()&&ls&&ls.textContent.indexOf("Lead: "+m.name)===0&&leads.indexOf(roomName())<0)leads.push(roomName());
    if(c==="HM"&&leads.indexOf("Core")<0)leads.unshift("Core (PMO)");
    f("Leads",leads.length?leads.join(", "):"Not a room lead.");
    var run=runNow(),task="",stt="idle";try{stt=B().state(c)||"idle";}catch(_){}
    if(run)run.steps.forEach(function(s){if(s.code===c&&(s.state==="working"||s.state==="asking"))task=(s.title||s.step||run.title);});
    if(!task){try{var hh=(c==="HM"?B().hamza():B().hist(c))||[];for(var i=hh.length-1;i>=0;i--)if(hh[i].me){task=String(hh[i].t).replace(/\s+/g," ").slice(0,140);break;}}catch(_){}}
    f("Current task",(task||"No task recorded")+"  ·  "+stt);
    var fl=[];try{fl=B().files?B().files(c):[];}catch(_){}var lf=fl[0];f("Last delivery",lf?lf.name+"  ·  "+clock(lf.ts):"No delivery recorded yet.");
    var b=el("button","hzr-btn ok","@ Mention "+m.name);b.type="button";b.setAttribute("aria-label","Mention "+m.name+" in the message box");b.onclick=function(){mention(c);};card.appendChild(b);
    body.appendChild(card);}
   /* draw */
   function draw(force){if(!root||!pane||!active())return;
    var ae=document.activeElement;if(!force&&ae&&pane.contains(ae)&&/TEXTAREA|INPUT/.test(ae.tagName))return;
    if(force&&ae&&pane.contains(ae)&&ae.tagName==="TEXTAREA"&&ae.value)return;
    var k=roomName();if(k!==lastRoom){lastRoom=k;RT.sel=null;RT.run=RT.run;}
    var sig=[k,RT.tab,RT.sel,RT.run,RT.items.length,RT.itemsAt,Object.keys(RT.cp).length,JSON.stringify(RT.cp[k]||0).length,Object.keys(RT.proj).length,RT.snap?1:0].join("|");
    if(RT.tab==="chat"||RT.tab==="persona"){var t=0;try{members().forEach(function(c){var h=c==="HM"?B().hamza():B().hist(c);t+=(h||[]).length;});}catch(_){}sig+="|"+t+"|"+(inDec()?(localStorage.getItem("hz-glass-room-pm")||"").length:0);}
    if(!force&&sig===lastSig)return;lastSig=sig;
    [].forEach.call(tabs.children,function(b){b.classList.toggle("on",b.dataset.t===RT.tab);b.setAttribute("aria-selected",b.dataset.t===RT.tab);});
    try{if(window.HZGLASS&&HZGLASS.state)HZGLASS.state.tab=RT.tab;}catch(_){}
    mark();drawBar();body.textContent="";
    ({chat:chat,output:output,files:files,persona:persona})[RT.tab]();}
   function mark(){[].forEach.call(root.querySelectorAll(".hze-m"),function(b){var n=String(b.title||"").split(" · ")[0].replace(/\s*\(lead\)\s*$/,"");b.classList.toggle("hzr-sel",!!RT.sel&&codeOf(n)===RT.sel);b.setAttribute("aria-pressed",!!RT.sel&&codeOf(n)===RT.sel);});
    [].forEach.call(root.querySelectorAll(".hzg-sb"),function(b){b.classList.toggle("hzr-sel",!!RT.sel&&b.dataset.c===RT.sel);});}
   function pick(c){RT.sel=c||null;if(c&&inDec()){try{HZGLASS.state.code=c;HZGLASS.state.sig="";}catch(_){}}lastSig="";draw(true);}
   function boot(){
    root=Q(".hzg.hzb");rooms=root&&Q(".hzg-rooms",root);strip=root&&Q(".hzg-strip",root);tabs=root&&Q(".hzg-tabs",root);inn=root&&Q(".hzg-in",root);
    if(!root||!rooms||!strip||!tabs||!inn||!window.HZGLASS_DEC||!window.HZGLASS_ROOMS){if(++tries<300)setTimeout(boot,400);return;}
    pane=el("div","hzr-pane");pane.setAttribute("role","region");pane.setAttribute("aria-label","Room content");bar=el("div","hzr-bar");body=el("div","hzr-body");body.setAttribute("aria-live","polite");pane.appendChild(bar);pane.appendChild(body);
    inn.insertBefore(pane,Q(".hzg-cmd",inn)||null);
    /* tabs: handled here in the two rooms; the glass body underneath is hidden there */
    tabs.addEventListener("click",function(e){if(!active())return;var b=e.target.closest&&e.target.closest(".hzg-tab");if(!b)return;e.stopImmediatePropagation();e.preventDefault();RT.tab=b.dataset.t||"chat";lastSig="";draw(true);},true);
    /* avatars: select, never type */
    root.addEventListener("click",function(e){if(!active())return;var t=e.target;
     var m=t.closest&&t.closest(".hze-m");if(m){e.stopImmediatePropagation();e.preventDefault();var n=String(m.title||"").split(" · ")[0].replace(/\s*\(lead\)\s*$/,"");pick(codeOf(n)===RT.sel?null:codeOf(n));return;}
     var s=t.closest&&t.closest(".hzg-sb");if(s&&inDec()){e.stopImmediatePropagation();e.preventDefault();pick(s.dataset.c===RT.sel?null:s.dataset.c);return;}
     var hb=t.closest&&t.closest(".hze-head b");if(hb){e.stopImmediatePropagation();pick(null);}},true);
    var o=HZGLASS_DEC.open;HZGLASS_DEC.open=function(chain,group){if(chain){RT.run=chain;RT.tab="output";}return o.apply(this,arguments);};
    new MutationObserver(function(){cancelAnimationFrame(boot.r);boot.r=requestAnimationFrame(function(){if(active()){mark();draw(false);}});}).observe(root,{attributes:true,attributeFilter:["class"],childList:true,subtree:true});
    window.addEventListener("hz-dec-dirty",function(){setTimeout(loadItems,600);});
    setInterval(function(){if(active()&&!document.hidden){if(Date.now()-RT.itemsAt>20000)loadItems();draw(false);}},2500);
    loadItems();
    window.HZRT={active:active,pick:pick,state:RT,draw:function(){draw(true);},tab:function(t){RT.tab=t;lastSig="";draw(true);}};
   }
   if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
  })();
