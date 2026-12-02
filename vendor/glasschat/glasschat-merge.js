/* HAMZA one widget (1 Dec 2026, 39: "this glass is the main Hamza widget: remove the one on the left and merge the workspace chat from the bottom
   nav bar into it, so I don't see many widgets; keep every connection and function"). Loads after glasschat.js and glasschat-tweaks.js.
   Nothing is rewritten: the real command bar (#wsD, with its attach menu, Reference Scout, @mentions, dictation, file routing and the Workspace
   launcher) is MOVED inside the glass, so every handler it already had keeps working. The old left chat (#hzw) and the bottom Call orb (#hzopen)
   are hidden, not removed: Hamza's text session, transcripts and the call still run through them. The Call button now sits in the glass header and
   presses the same call button (#hz). Group rooms (PM Group, Group 1, Group 2) keep the glass note field. Backup of stage.html: stage.html.bak-onewidget-20261201. */
(function(){
 if(window.HZMERGE)return;window.HZMERGE=1;
 var tries=0,q=function(s){return document.querySelector(s);};
 var css=document.createElement("style");css.id="hzg-merge-css";css.textContent=[
  "html.hz-one body #rvq,html.hz-one body #wsap.show,html.hz-one body #hzw#hzw,html.hz-one body .wdg#hzw#hzw.show,html.hz-one body #hzopen#hzopen,html.hz-one body #hzopen#hzopen.wsorb{display:none!important}",
  "html.hz-one .hzg-cmd{flex:0 0 auto;position:relative;margin-top:10px;pointer-events:auto}",
  "html.hz-one .hzg:not(.hz-room) .hzg-pill{display:none!important}",
  "html.hz-one .hzg.hz-room .hzg-cmd{display:none!important}",
  "html.hz-one .hzg-cmd #wsD{position:relative!important;inset:auto!important;left:auto!important;right:auto!important;bottom:auto!important;top:auto!important;transform:none!important;width:100%!important;max-width:none!important;min-width:0!important;margin:0!important;display:flex!important;align-items:center;gap:6px;padding:6px 6px 6px 8px!important;border-radius:26px!important;background:rgba(10,18,30,.55)!important;-webkit-backdrop-filter:blur(14px) saturate(140%)!important;backdrop-filter:blur(14px) saturate(140%)!important;border:1px solid rgba(180,221,255,.22)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.12)!important;box-sizing:border-box!important}",
  "html.hz-one .hzg-cmd #wscmd{flex:1 1 auto!important;min-width:0!important;width:auto!important;font:400 14px/1.4 'Vonca','GE',sans-serif!important;color:#eef4f7!important;background:transparent!important;border:0!important;max-height:120px}",
  "html.hz-one .hzg-cmd #wskb span,html.hz-one .hzg-cmd #wskb kbd{display:none!important}",
  "html.hz-one .hzg-cmd #wsplus,html.hz-one .hzg-cmd #wsmic,html.hz-one .hzg-cmd #wskb{flex:0 0 auto!important;width:40px!important;min-width:40px!important;height:40px!important;padding:0!important;border-radius:50%!important;margin:0!important}",
  "html.hz-one .hzg-cmd #wsatt,html.hz-one .hzg-cmd #wsmen{bottom:calc(100% + 8px)!important;top:auto!important;left:0!important;right:0!important;max-width:none!important;z-index:5}",
  "html.hz-one .hzg-call{width:auto;min-width:56px;height:32px;padding:0 14px;border-radius:99px;border:1px solid rgba(94,225,255,.45);background:rgba(94,225,255,.12);color:#eef4f7;font:600 12px 'Vonca','GE',sans-serif;cursor:pointer;margin-left:auto}",
  "html.hz-one .hzg-call.on{border-color:rgba(255,125,134,.6);background:rgba(255,125,134,.16)}",
  "html.hz-one .hzg-call+.hzg-x{margin-left:8px}",
  "html.hz-one .hzg.hz-dec :is(.hzg-tabs,.hzg-body,.hzg-strip,.hzg-cmd,.hzg-pill,.hzg-rmnote){display:none!important}",
  "html.hz-one .hzg-dec{display:none}",
  "html.hz-one .hzg.hz-dec .hzg-dec{display:flex;flex-direction:column;gap:10px;flex:1 1 auto;min-height:0;overflow-y:auto;margin-top:10px;padding-right:2px;pointer-events:auto}",
  "html.hz-one .hzg-rm.hzd-tab b{font:600 11px 'JetBrains Mono',monospace;margin-left:6px;color:#ffb454}",
  "html.hz-one .hzd-chips{display:flex;gap:6px;flex-wrap:wrap}",
  "html.hz-one .hzd-chip{min-height:32px;padding:0 11px;border-radius:99px;border:1px solid rgba(180,221,255,.2);background:rgba(10,18,30,.5);color:#a8bccb;font:600 11.5px 'Vonca','GE',sans-serif;cursor:pointer}",
  "html.hz-one .hzd-chip.on{color:#f4f7fb;border-color:rgba(94,225,255,.6);background:rgba(94,225,255,.14)}",
  "html.hz-one .hzd-grp{font:600 11px 'JetBrains Mono',monospace;letter-spacing:.08em;text-transform:uppercase;color:#89cff0;margin:6px 2px 0}",
  "html.hz-one .hzd-card{border-radius:16px;border:1px solid rgba(180,221,255,.16);background:rgba(10,18,30,.55);padding:11px 12px;display:flex;flex-direction:column;gap:8px}",
  "html.hz-one .hzd-card.focus{border-color:rgba(94,225,255,.7)}",
  "html.hz-one .hzd-who{display:flex;align-items:center;gap:9px}",
  "html.hz-one .hzd-av{width:30px;height:30px;border-radius:50%;flex:0 0 30px;background:#12202c center/cover no-repeat;box-shadow:0 0 0 1.5px rgba(127,233,255,.5);display:grid;place-items:center;font:600 10px 'JetBrains Mono',monospace;color:#b4ddff}",
  "html.hz-one .hzd-who b{font:600 13px 'Vonca','GE',sans-serif;color:#f4f7fb}",
  "html.hz-one .hzd-who span{font:500 11px 'JetBrains Mono',monospace;color:#9fb3c2;margin-left:auto;white-space:nowrap}",
  "html.hz-one .hzd-k{font:600 10.5px 'JetBrains Mono',monospace;letter-spacing:.06em;color:#ffb454}",
  "html.hz-one .hzd-t{font:500 13.5px/1.4 'Vonca','GE',sans-serif;color:#eef4f7;margin:0}",
  "html.hz-one .hzd-q{font:400 13px/1.45 'Vonca','GE',sans-serif;color:#dfeaf2;margin:0;padding:8px 10px;border-radius:10px;background:rgba(255,180,84,.08);border:1px solid rgba(255,180,84,.3)}",
  "html.hz-one .hzd-cp{max-width:100%;overflow-x:auto}",
  "html.hz-one .hzd-card textarea{width:100%;box-sizing:border-box;min-height:44px;resize:vertical;border-radius:12px;border:1px solid rgba(180,221,255,.2);background:rgba(5,9,14,.55);color:#eef4f7;font:400 13px/1.4 'Vonca','GE',sans-serif;padding:8px 10px}",
  "html.hz-one .hzd-reg{font:600 11px 'JetBrains Mono',monospace;color:#9fb3c2;letter-spacing:.04em;margin:2px 0 6px}",
  "html.hz-one .hzd-judge{margin:4px 0 8px;font:500 12px 'Vonca','GE',sans-serif;color:#b4ddff}",
  "html.hz-one .hzd-rev{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}",
  "html.hz-one .hzd-rev[hidden]{display:none}",
  "html.hz-one .hzd-rev b{flex:1 0 100%;font:600 12px 'Vonca','GE',sans-serif;color:#eef4f7}",
  "html.hz-one .hzd-rev button{min-height:44px;padding:0 14px;border-radius:99px;border:1px solid rgba(180,221,255,.25);background:rgba(255,255,255,.06);color:#eef4f7;font:600 12px 'Vonca','GE',sans-serif;cursor:pointer}",
  "html.hz-one .hzd-rev button.on{border-color:#5EE1FF;background:rgba(94,225,255,.16)}",
  "html.hz-one .hzd-card:focus-visible,html.hz-one .hzd-rev button:focus-visible,html.hz-one .hzd-acts button:focus-visible{outline:2px solid #5EE1FF;outline-offset:2px}",
  "html[dir=rtl].hz-one .hzd-acts{justify-content:flex-start}",
  "html.hz-one .hzd-acts{display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap}",
  "html.hz-one .hzd-acts button{min-height:44px;padding:0 14px;border-radius:99px;border:1px solid rgba(180,221,255,.25);background:rgba(255,255,255,.06);color:#eef4f7;font:600 12px 'Vonca','GE',sans-serif;cursor:pointer}",
  "html.hz-one .hzd-acts .ok{border:0;background:linear-gradient(135deg,#3A6FB0,#5EE1FF);color:#04121a}",
  "html.hz-one .hzd-acts .back{border-color:rgba(255,125,134,.55);color:#ffd9dc}",
  "html.hz-one .hzd-done{font:600 12px 'Vonca','GE',sans-serif;color:#5ee1ff}",
  "html.hz-one .hzd-empty{color:#9fb3c2;font:400 13px/1.5 'Vonca','GE',sans-serif;text-align:center;padding:24px 8px}",
  "html.hz-one .hzg.hz-envroom :is(.hzg-tabs,.hzg-body,.hzg-strip,.hzg-pill,.hzg-rmnote){display:none!important}",
  "html.hz-one .hzg.hz-envroom .hzg-cmd{display:block!important}",
  "html.hz-one .hzg-envr{display:none}",
  "html.hz-one .hzg.hz-envroom .hzg-envr{display:flex;flex-direction:column;gap:8px;flex:1 1 auto;min-height:0;margin-top:10px;pointer-events:auto}",
  "html.hz-one .hze-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}",
  "html.hz-one .hze-head b{font:600 14px 'Vonca','GE',sans-serif;color:#f4f7fb}",
  "html.hz-one .hze-head span{font:500 11px 'JetBrains Mono',monospace;color:#9fb3c2}",
  "html.hz-one .hze-head button{margin-left:auto;min-height:32px;padding:0 12px;border-radius:99px;border:1px solid rgba(94,225,255,.45);background:rgba(94,225,255,.12);color:#eef4f7;font:600 11.5px 'Vonca','GE',sans-serif;cursor:pointer}",
  "html.hz-one .hze-crew{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px}",
  "html.hz-one .hze-m{flex:0 0 auto;position:relative;width:38px;height:38px;border-radius:50%;border:0;padding:0;background:#12202c center/cover no-repeat;box-shadow:0 0 0 1.5px rgba(180,221,255,.3);cursor:pointer;font:600 10px 'JetBrains Mono',monospace;color:#b4ddff}",
  "html.hz-one .hze-m.lead{box-shadow:0 0 0 2px #5ee1ff}",
  "html.hz-one .hze-m i{position:absolute;right:-1px;bottom:-1px;width:10px;height:10px;border-radius:50%;background:#33475a;border:2px solid #0a121c}",
  "html.hz-one .hze-m.working i{background:#5ee1ff;box-shadow:0 0 8px #5ee1ff}",
  "html.hz-one .hze-m.hold i,html.hz-one .hze-m.asking i{background:#ffb454}",
  "html.hz-one .hze-m.blocked i{background:#ff7d86}",
  "html.hz-one .hze-note{font:500 11.5px 'Vonca','GE',sans-serif;color:#9fb3c2}",
  "html.hz-one .hze-dec{align-self:flex-start;min-height:30px;padding:0 12px;border-radius:99px;border:1px solid rgba(255,180,84,.5);background:rgba(255,180,84,.1);color:#ffe2b8;font:600 11.5px 'Vonca','GE',sans-serif;cursor:pointer}",
  "html.hz-one .hze-feed{flex:1 1 auto;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:2px}",
  "html.hz-one .hze-l{display:flex;gap:8px;align-items:flex-start}",
  "html.hz-one .hze-l.me{flex-direction:row-reverse}",
  "html.hz-one .hze-l .a{width:26px;height:26px;border-radius:50%;flex:0 0 26px;background:#12202c center/cover no-repeat;font:600 9px 'JetBrains Mono',monospace;color:#b4ddff;display:grid;place-items:center}",
  "html.hz-one .hze-l .b{max-width:85%;padding:8px 10px;border-radius:12px;background:rgba(180,221,255,.07);border:1px solid rgba(180,221,255,.1);font:400 12.5px/1.45 'Vonca','GE',sans-serif;color:#eef4f7;white-space:pre-wrap;overflow-wrap:anywhere}",
  "html.hz-one .hze-l.me .b{background:rgba(94,225,255,.14)}",
  "html.hz-one .hze-l .b small{display:block;font:600 10.5px 'JetBrains Mono',monospace;color:#89cff0;margin-bottom:3px}",
  "html.hz-one .hzg-call:focus-visible{outline:2px solid #5ee1ff;outline-offset:2px}"].join("\n");
 document.head.appendChild(css);
 function room(){var r="main";try{r=localStorage.getItem("hz-glass-room")||"main";}catch(_){}return r;}
 function boot(){
  var root=q(".hzg"),pill=root&&root.querySelector(".hzg-pill"),inn=root&&root.querySelector(".hzg-in"),D=q("#wsD");
  if(!root||!pill||!inn||!D){if(++tries<160)setTimeout(boot,500);return;}
  document.documentElement.classList.add("hz-one");
  var box=document.createElement("div");box.className="hzg-cmd";inn.insertBefore(box,pill);box.appendChild(D);
  var ph=q("#wscmd");if(ph&&!ph.placeholder)ph.placeholder="Message Hamza, or @ an agent";
  var h=root.querySelector(".hzg-h"),x=root.querySelector(".hzg-x"),call=document.createElement("button");call.type="button";call.className="hzg-call";
  function sync(){var b=q("#hz"),on=!!(b&&b.getAttribute("aria-pressed")==="true");call.classList.toggle("on",on);call.textContent=on?"End":"Call";call.setAttribute("aria-label",on?"End the call with Hamza":"Call Hamza");}
  call.onclick=function(e){e.stopPropagation();var b=q("#hz");if(b)b.click();setTimeout(sync,250);};
  if(h&&x)h.insertBefore(call,x);else if(h)h.appendChild(call);sync();
  var hzb=q("#hz");if(hzb)new MutationObserver(sync).observe(hzb,{attributes:true,attributeFilter:["aria-pressed"]});
  function mode(){root.classList.toggle("hz-room",room()!=="main");}
  root.addEventListener("click",function(){setTimeout(mode,0);},true);mode();
  var strip=root.querySelector(".hzg-strip");
  if(strip)strip.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest(".hzg-sb");if(!b)return;var c=b.dataset.c,inp=q("#wscmd");if(!inp||room()!=="main")return;
    var nm=String(b.title||c).trim(),tag=/\s/.test(nm)?c:nm.replace(/[^\w؀-ۿ]/g,"");
    var rest=inp.value.replace(/^@\S+\s*/,"");inp.value=(c==="HM"?"":"@"+tag+" ")+rest;
    inp.dispatchEvent(new Event("input",{bubbles:true}));try{inp.focus({preventScroll:true});}catch(_){}});
  var w=q("#hzw");if(w)new MutationObserver(function(){if(w.classList.contains("show")){try{window.HZGLASS&&HZGLASS.open(true);}catch(_){}}}).observe(w,{attributes:true,attributeFilter:["class"]});
  try{decisions(root,inn);}catch(_){}
  try{envRooms(root,inn);}catch(_){}
  try{var o=localStorage.getItem("hz-glass-open");if(o!=="0"&&window.HZGLASS)HZGLASS.open(true);}catch(_){}
 }

 /* ---- Decisions room: everything waiting on 39, separated by environment and task, with the output, Approve / Comment / Send back / Answer ---- */
 function decisions(root,inn){
  var B=function(){return window.HZGLASS_BRIDGE||null;},rooms=root.querySelector(".hzg-rooms");if(!rooms||!B()||!B().review)return;
  var tab=document.createElement("button");tab.type="button";tab.className="hzg-rm hzd-tab";tab.setAttribute("role","tab");tab.innerHTML='Decisions<b></b>';rooms.insertBefore(tab,rooms.firstChild);
  var box=document.createElement("div");box.className="hzg-dec";box.setAttribute("role","region");box.setAttribute("aria-label","Decisions waiting on you");
  var ref=root.querySelector(".hzg-tabs")||root.querySelector(".hzg-body");inn.insertBefore(box,ref);
  var D={items:[],filter:"all",focus:null,busy:{},loading:false};
  function esc(t){return String(t==null?"":t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function title(it){var t=String(it.task||"").split(/\n\s*\n\[Room style/)[0].replace(/^Tarek's brief:\s*/i,"").replace(/^Client brief \(via Unmade intake\):\s*/i,"").trim();return t.split("\n")[0].slice(0,200)||"Untitled task";}
  function group(it){return String(it.project||it.env||"").trim()||"Not filed";}
  function ago(ts){var t=Date.parse(ts||"");if(!t)return "";var m=Math.round((Date.now()-t)/60000);return m<60?m+"m":m<1440?Math.round(m/60)+"h":Math.round(m/1440)+"d";}
  function who(it){var st=(it.steps||[]).filter(function(x){return x.state==="done"||x.state==="asking";}),s=st[st.length-1]||(it.steps||[])[0]||{};var m=window.HAMZA_VIZ&&HAMZA_VIZ.meta?HAMZA_VIZ.meta(s.code):{name:s.name||s.code};return {code:s.code,name:(m&&m.name)||s.name||s.code||"Team",face:m&&m.face};}
  function badge(){var n=D.items.length;tab.querySelector("b").textContent=n?String(n):"";}
  function setOn(on){if(on){try{window.HZGLASS_ROOMS&&HZGLASS_ROOMS.close();}catch(_){}}root.classList.toggle("hz-dec",on);tab.classList.toggle("on",on);if(on){[].forEach.call(rooms.children,function(b){if(b!==tab)b.classList.remove("on");});draw();D.loading=false;load();}}
  tab.onclick=function(e){e.stopPropagation();setOn(true);};
  rooms.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest(".hzg-rm");if(b&&b!==tab)setOn(false);},true);
  function load(){if(D.loading)return;D.loading=true;B().review().then(function(items){D.items=items||[];D.loading=false;badge();if(root.classList.contains("hz-dec"))draw();},function(){D.loading=false;if(root.classList.contains("hz-dec")){box.innerHTML='<div class="hzd-empty">The decisions could not load. Check that Cerebro is running and this screen is signed in.</div>';}});}
  function draw(){var groups={},order=[];D.items.forEach(function(it){var g=group(it);if(!groups[g]){groups[g]=[];order.push(g);}groups[g].push(it);});
   if(D.filter!=="all"&&!groups[D.filter])D.filter="all";
   box.textContent="";
   if(!D.items.length){box.innerHTML='<div class="hzd-empty">Nothing is waiting on you. When anyone finishes a task, it lands here with the output.</div>';return;}
   var chips=document.createElement("div");chips.className="hzd-chips";chips.setAttribute("aria-label","Filter by environment or project");
   [["all","All "+D.items.length]].concat(order.map(function(g){return [g,g+" "+groups[g].length];})).forEach(function(c){var b=document.createElement("button");b.type="button";b.className="hzd-chip"+(D.filter===c[0]?" on":"");b.textContent=c[1];b.setAttribute("aria-pressed",D.filter===c[0]);b.onclick=function(){D.filter=c[0];draw();};chips.appendChild(b);});
   box.appendChild(chips);
   order.forEach(function(g){if(D.filter!=="all"&&D.filter!==g)return;var h=document.createElement("div");h.className="hzd-grp";h.textContent=g;box.appendChild(h);groups[g].forEach(function(it){box.appendChild(card(it));});});
   if(D.focus){var f=box.querySelector('[data-chain="'+CSS.escape(D.focus)+'"]');if(f){f.classList.add("focus");f.scrollIntoView({block:"center"});}D.focus=null;}}
  function JUDGE(it){var t=(title(it)+" "+String((it.gate&&it.gate.title)||"")+" "+String(it.output||"")).toLowerCase();
   if(/pdf|deck|ppm|document|report/.test(t))return "page order, fonts, and whether every claim has a source.";
   if(/image|frame|poster|graphic|storyboard|design|logo/.test(t))return "fonts, colours, composition, and whether it is labelled as generated.";
   if(/ui|ux|panel|widget|screen|stage|layout/.test(t))return "UI, colour contrast, spacing, and how it feels by touch and voice.";
   if(/copy|script|caption|text|headline/.test(t))return "tone, wording, Arabic and English, and anything invented.";
   return "does it answer what you asked, and is anything missing or invented.";}
  function CHECK(it){var t=(title(it)+" "+String(it.output||"")).toLowerCase(),base=["Not what I asked","Something is missing","Too long or too dense"];
   if(/image|frame|poster|graphic|design|logo|pdf|deck|ui|panel|stage/.test(t))base=["Fonts","Colours","Layout","Contrast","Not on brand"];
   else if(/copy|script|caption|text/.test(t))base=["Tone","Wording","Arabic","Too long","Something invented"];
   return base.concat(["Other, I will write it"]).slice(0,6);}
  function card(it){var g=it.gate||{},q=g.kind==="question"||!!it.q,w=who(it),c=document.createElement("div");c.className="hzd-card";c.setAttribute("data-chain",it.chainId);
   c.innerHTML='<div class="hzd-who"><i class="hzd-av"></i><b></b><span></span></div><div class="hzd-k"></div><div class="hzd-reg" role="status"></div><p class="hzd-t"></p><p class="hzd-judge"></p>'+(q?'<p class="hzd-q"></p>':'')+'<div class="hzd-cp"></div><div class="hzd-rev" hidden></div><textarea rows="2"></textarea><div class="hzd-acts"></div>';
   var av=c.querySelector(".hzd-av");if(w.face)av.style.backgroundImage="url("+w.face+")";else av.textContent=w.code||"";
   c.querySelector(".hzd-who b").textContent=w.name;c.querySelector(".hzd-who span").textContent=ago(it.waiting_since||it.at);
   c.querySelector(".hzd-k").textContent=(q?"NEEDS YOUR ANSWER":"FOR YOUR APPROVAL")+(it.revision?" · REVISION "+it.revision:"")+(g.title?" · "+String(g.title).toUpperCase():"");
   c.querySelector(".hzd-t").textContent=title(it);
   c.querySelector(".hzd-reg").textContent="Register · "+(q?"Waiting on your answer":"Awaiting approval")+(it.revision?" · Revision "+it.revision+" of 3":"")+(it.solo?" · Single task":" · Chain")+(ago(it.waiting_since||it.at)?" · "+ago(it.waiting_since||it.at)+" waiting":"");
   c.querySelector(".hzd-judge").textContent="Judge: "+JUDGE(it);
   if(q)c.querySelector(".hzd-q").textContent=String((it.q&&it.q.question)||g.question||"").slice(0,900);
   try{B().cp(c.querySelector(".hzd-cp"),it);}catch(_){}
   var ta=c.querySelector("textarea"),acts=c.querySelector(".hzd-acts");ta.placeholder=q?"Your answer":"Comment, or what should change";ta.addEventListener("keydown",function(e){e.stopPropagation();});
   function btn(t,cls,fn){var b=document.createElement("button");b.type="button";b.textContent=t;if(cls)b.className=cls;b.onclick=function(e){e.stopPropagation();fn();};acts.appendChild(b);return b;}
   function done(msg){acts.innerHTML='<span class="hzd-done"></span>';acts.firstChild.textContent=msg;ta.disabled=true;setTimeout(load,1500);}
   if(q){btn("Answer","ok",function(){var v=ta.value.trim();if(!v){ta.focus();return;}if(B().answer(it.q&&it.q.id,v))done("Answer sent to "+((it.q&&it.q.name)||w.name)+".");});}
   else{
    var gated=/spend|money|cost|budget|price|route|publish|live|client|send|email|deploy|pay/i.test(String(g.title||"")+" "+String(g.kind||""));
    var rv=c.querySelector(".hzd-rev"),picked={};
    function dislike(){rv.hidden=false;rv.innerHTML="";var h=document.createElement("b");h.textContent="Revisit: tap what you did not like";rv.appendChild(h);
     CHECK(it).forEach(function(t){var x=document.createElement("button");x.type="button";x.textContent=t;x.setAttribute("aria-pressed","false");x.onclick=function(e){e.stopPropagation();picked[t]=!picked[t];x.setAttribute("aria-pressed",String(!!picked[t]));x.classList.toggle("on",!!picked[t]);};rv.appendChild(x);});
     ta.placeholder="Add a line, or just send the ticked items back";ta.focus();
     if(!c.querySelector(".hzd-acts .go")){var go=btn("Send back with these","back go",function(){var ks=Object.keys(picked).filter(function(k){return picked[k];}),v=ta.value.trim();if(!ks.length&&!v){ta.focus();return;}
       var note=(ks.length?"Revisit: "+ks.join("; ")+". ":"")+v;if(B().decide(it.chainId,"send_back",note))done("Sent back. "+w.name+" will redo it and it returns here.");});}}
    btn("Comment","",function(){var v=ta.value.trim();if(!v){ta.focus();return;}if(w.code&&B().send(w.code,"Comment from 39 on \""+title(it)+"\": "+v)){ta.value="";var n=document.createElement("span");n.className="hzd-done";n.textContent="Comment sent to "+w.name+". Still waiting on your decision.";acts.prepend(n);setTimeout(function(){n.remove();},4000);}});
    btn("Dislike","back dis",dislike);
    btn(gated?"Approve (spoken approve needed)":"Like","ok like",function(){if(!gated||window.confirm("This touches spend, a route or going live. Only your own approve counts. Approve now?")){if(B().decide(it.chainId,"approve"))done(gated?"Approved.":"Liked. Accepted, nothing is sent or published.");}});
    c._ws={dislike:dislike,like:function(){if(gated){c.classList.add("focus");return false;}return !!B().decide(it.chainId,"approve")&&(done("Liked. Accepted, nothing is sent or published."),true);}};}
   c.tabIndex=0;
   return c;}
  window.addEventListener("hz-dec-dirty",function(){clearTimeout(D.t);D.t=setTimeout(load,800);});
  setInterval(load,60000);load();
  function cur(){var cs=[].slice.call(box.querySelectorAll(".hzd-card"));return box.querySelector(".hzd-card.focus")||cs[0]||null;}
  function mark(c){[].forEach.call(box.querySelectorAll(".hzd-card.focus"),function(x){x.classList.remove("focus");});if(c){c.classList.add("focus");c.scrollIntoView({block:"center",behavior:"smooth"});}}
  /* voice and hand: next/previous move the focus (a hand may do this); dislike opens the checklist; like is voice only and refuses spend, route and live items. A gesture never likes or approves. */
  function wsReview(a,viaHand){var cs=[].slice.call(box.querySelectorAll(".hzd-card")),c=cur(),i=cs.indexOf(c);if(!cs.length)return "Nothing is waiting for review.";
   if(a==="next"||a==="previous"){mark(cs[(i+(a==="next"?1:-1)+cs.length)%cs.length]);return a==="next"?"Next item.":"Previous item.";}
   if(a==="dislike"&&c&&c._ws){c._ws.dislike();return "Tick what you did not like, then say or press send back.";}
   if(a==="like"){if(viaHand)return "A gesture cannot like. Say it or press Like.";if(c&&c._ws)return c._ws.like()?"Liked.":"That one touches spend, a route or going live, so it needs your spoken approve.";}
   return "Say like, dislike, next or previous.";}
  window.HZGLASS_DEC={review:wsReview,open:function(chain,group){try{window.HZGLASS&&HZGLASS.open(true);}catch(_){}D.focus=chain||null;if(group)D.filter=group;setOn(true);},refresh:load,count:function(g){if(!g)return D.items.length;var k=String(g).toLowerCase();return D.items.filter(function(it){return group(it).toLowerCase()===k;}).length;}};
 }

 /* ---- Environment rooms: one group chat per world. Core = PMO; UNMADE = the crew unit led by El Generator, with Hamza and Karsa in the room. ---- */
 var CREW_UNIT=["DI","DP","PR","AD","PH","PD","CA","WD","CH","PO","EX","SO","LG"];   /* the crew unit: every environment room has it */
 var ROOMDEF={
  core:{name:"Core · PMO",lead:"HM",members:["HM","KR","ZB","MZ","BL","FK","RS","KT","WS","BN","HS","AM","MN","DR","MU","SM","HR","DW","BI","EG"],crew:[]},
  unmade:{lead:"EG",members:["EG","HM","KR","DI","DP","PR","AD","PH","PD","CA","WD","CH","PO","EX","SO","LG"],crew:["EG","DI","DP","PR","AD","PH","PD","CA","WD","CH","PO","EX","SO","LG"]},
  "cistern-hall":{lead:"RS",members:["RS","HM","KR","BN","WS","FK"].concat(CREW_UNIT),crew:["RS"]},   /* 2 Dec 2026: The Cistern. Lead Rasma (proposed by Fikra, 39 to confirm), with Hamza, Karsa, Banna, Wasla, Fikra and the full crew unit */
  "elbatron-talent":{lead:"SM",members:["SM","HM","KR"].concat(CREW_UNIT),crew:["SM"]}};   /* 1 Dec 2026 (39): Samna leads El Batron Talent with the full crew unit; anyone in the room can take a change, or Samna assigns it by role */
 function envRooms(root,inn){
  var B=function(){return window.HZGLASS_BRIDGE||null;},rooms=root.querySelector(".hzg-rooms");if(!rooms||!B()||!B().envs)return;
  var box=document.createElement("div");box.className="hzg-envr";var ref=root.querySelector(".hzg-tabs")||root.querySelector(".hzg-body");inn.insertBefore(box,ref);
  var R={cur:null,tabs:{},t:0};
  function list(){var out=[{id:"core",name:ROOMDEF.core.name,fly:""}];(B().envs()||[]).forEach(function(e){out.push({id:e.id,name:e.name,fly:e.name});});return out;}
  function def(r){var d=ROOMDEF[r.id];if(d)return d;   /* 1 Dec 2026 (39): every new environment gets its room automatically: its lead, with Hamza and Karsa */
   var lead="";try{var rt=(window.__hamza&&__hamza.routes?__hamza.routes():[]).find(function(x){return String(x.env)===String(r.id)||String(x.env)===String(r.name);});if(rt&&rt.agent&&rt.agent!=="HM")lead=rt.agent;}catch(_){}
   if(!lead||lead==="KR")return {lead:"KR",members:["KR","HM"].concat(CREW_UNIT),crew:[]};return {lead:lead,members:[lead,"HM","KR"].concat(CREW_UNIT),crew:[lead]};}
  function meta(c){var m=window.HAMZA_VIZ&&HAMZA_VIZ.meta?HAMZA_VIZ.meta(c):null;return {name:(m&&m.name)||c,face:m&&m.face};}
  function esc(t){return String(t==null?"":t);}
  function sync(){var L=list(),dec=rooms.querySelector(".hzd-tab"),after=dec?dec.nextSibling:rooms.firstChild;
   L.forEach(function(r){if(R.tabs[r.id])return;var b=document.createElement("button");b.type="button";b.className="hzg-rm hze-tab";b.setAttribute("role","tab");b.textContent=r.id==="core"?"Core":r.name;b.onclick=function(e){e.stopPropagation();open(r.id);};rooms.insertBefore(b,after);R.tabs[r.id]=b;});
   var busy={};L.forEach(function(r){var d=def(r);if(r.id!=="core"&&d.crew.length)busy[r.id]=d.crew;});B().crewBusy=busy;}
  function open(id){var r=list().find(function(x){return x.id===id;});if(!r)return;R.cur=r;root.classList.remove("hz-dec");root.classList.add("hz-envroom");
   [].forEach.call(rooms.children,function(b){b.classList.toggle("on",b===R.tabs[id]);});try{B().fly(r.fly);}catch(_){}draw(true);}
  function close(){R.cur=null;root.classList.remove("hz-envroom");Object.keys(R.tabs).forEach(function(k){R.tabs[k].classList.remove("on");});}
  rooms.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest(".hzg-rm");if(b&&!b.classList.contains("hze-tab"))close();},true);
  function feed(d){var out=[];d.members.filter(function(c,i,A){return A.indexOf(c)===i;}).forEach(function(c){var h=[];try{h=c==="HM"?(B().hamza()||[]):(B().hist(c)||[]);}catch(_){}var nm=R.cur&&R.cur.id!=="core"?String(R.cur.name).toLowerCase():"";h.slice(-12).forEach(function(m){if(nm&&(c==="HM"||c==="KR")&&String(m.t||"").toLowerCase().indexOf(nm)<0)return;out.push({c:c,me:m.me,t:m.t,ts:m.ts||0});});});
   out.sort(function(a,b){return a.ts-b.ts;});
   /* 2 Dec 2026, 12:34 (39: "I don't need to see the crew and agents duplicated each time"): one line per message. The same text from the same sender
      (or 39's own line, stored in every member's history) within 10 s is shown once. */
   var seen={},clean=[];out.forEach(function(x){var k=(x.me?"ME":x.c)+"|"+String(x.t||"").replace(/\s+/g," ").trim().slice(0,240);var t=seen[k];if(t!=null&&Math.abs((x.ts||0)-t)<10000)return;seen[k]=x.ts||0;clean.push(x);});
   return clean.slice(-40);}
  function draw(scroll){if(!R.cur)return;var r=R.cur,d=def(r),lm=meta(d.lead);box.textContent="";
   var hd=document.createElement("div");hd.className="hze-head";hd.innerHTML="<b></b><span></span><button type='button'>Go there</button>";hd.querySelector("b").textContent=r.id==="core"?"Core · PMO":r.name;
   hd.querySelector("span").textContent=r.id==="core"?"Hamza and Karsa run the house":"Lead: "+lm.name+(d.lead!=="KR"?" · with Hamza and Karsa":"");hd.querySelector("button").onclick=function(){try{B().fly(r.fly);}catch(_){}};box.appendChild(hd);
   var crew=document.createElement("div");crew.className="hze-crew";crew.setAttribute("aria-label","Who is in this room");
   d.members.forEach(function(c){var m=meta(c),b=document.createElement("button");b.type="button";var st="idle";try{st=B().state(c)||"idle";}catch(_){}b.className="hze-m "+st+(c===d.lead?" lead":"");b.title=m.name+(c===d.lead?" (lead)":"")+" · "+st;
    if(m.face)b.style.backgroundImage="url("+m.face+")";else b.textContent=c;b.appendChild(document.createElement("i"));
    b.onclick=function(){var inp=document.querySelector("#wscmd");if(!inp)return;var tag=/\s/.test(m.name)?c:m.name;inp.value=(c==="HM"?"":"@"+tag+" ")+inp.value.replace(/^@\S+\s*/,"");inp.dispatchEvent(new Event("input",{bubbles:true}));try{inp.focus({preventScroll:true});}catch(_){}};crew.appendChild(b);});
   box.appendChild(crew);
   var n=0;try{n=(window.HZGLASS_DEC&&HZGLASS_DEC.count)?HZGLASS_DEC.count(r.id==="core"?null:r.name):0;}catch(_){}
   if(n){var db=document.createElement("button");db.type="button";db.className="hze-dec";db.textContent=n+(n===1?" decision":" decisions")+" waiting here";db.onclick=function(){HZGLASS_DEC.open(null,r.id==="core"?null:r.name);};box.appendChild(db);}
   var note=document.createElement("div");note.className="hze-note";note.textContent=r.id==="core"?"Type to Hamza, or tap someone to @ them. The crews report here.":"Messages here go to "+lm.name+" for this world. Tap someone to @ them. Lit route = this crew is working.";box.appendChild(note);
   var f=document.createElement("div");f.className="hze-feed";f.setAttribute("role","log");var rows=feed(d);
   if(!rows.length){var e0=document.createElement("div");e0.className="hze-note";e0.textContent="No messages in this room yet.";f.appendChild(e0);}
   rows.forEach(function(x){var m=meta(x.c),l=document.createElement("div");l.className="hze-l"+(x.me?" me":"");var a=document.createElement("i");a.className="a";if(!x.me){if(m.face)a.style.backgroundImage="url("+m.face+")";else a.textContent=x.c;}
    var b=document.createElement("div");b.className="b";var sm=document.createElement("small");sm.textContent=x.me?"You → "+m.name:m.name;b.appendChild(sm);b.appendChild(document.createTextNode(esc(x.t).slice(0,600)));l.appendChild(a);l.appendChild(b);f.appendChild(l);});
   box.appendChild(f);if(scroll!==false)f.scrollTop=f.scrollHeight;}
  // a message typed in a world's room goes to that world's lead, with the room named
  document.addEventListener("keydown",function(e){if(e.key!=="Enter"||e.shiftKey||!R.cur||R.cur.id==="core")return;var inp=e.target;if(!inp||inp.id!=="wscmd")return;var v=inp.value.trim();if(!v||/^@/.test(v))return;
   var d=def(R.cur),lm=meta(d.lead),tag=/\s/.test(lm.name)?d.lead:lm.name;inp.value="@"+tag+" [Room: "+R.cur.name+"] "+v;},true);
  setInterval(function(){sync();if(R.cur&&!document.hidden)draw(false);},4000);sync();
  window.HZGLASS_ROOMS={open:open,close:close};
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();

/* 2 Dec 2026 (39: "the chat widget is very small inside UNMADE; make it extend itself"). While Decisions or an environment room is open, the glass grows
   upward to just under the top bar and a little wider (desktop and iPad landscape). Leaving the room puts back the size from glasschat.settings.json. */
(function(){
  var TOP=76;
  function fit(r,on){
    if(!on||innerWidth<=700){if(r.dataset.fitH!=null){r.style.setProperty("--h",r.dataset.fitH);r.style.setProperty("--w",r.dataset.fitW);delete r.dataset.fitH;delete r.dataset.fitW;}return;}
    if(r.dataset.fitH==null){r.dataset.fitH=r.style.getPropertyValue("--h");r.dataset.fitW=r.style.getPropertyValue("--w");}
    var b=r.getBoundingClientRect(),h=Math.max(420,Math.round(b.bottom-TOP)),w=Math.max(Math.round(b.width),Math.min(520,Math.round(innerWidth*.36)));
    r.style.setProperty("--h",h+"px");r.style.setProperty("--w",w+"px");
  }
  function hook(){var r=document.querySelector(".hzg");if(!r)return setTimeout(hook,800);
    var want=function(){return r.classList.contains("hz-dec")||r.classList.contains("hz-envroom")||r.classList.contains("hz-apr");},last=null;
    var check=function(){var on=want();if(on!==last){last=on;fit(r,on);}};
    new MutationObserver(check).observe(r,{attributes:true,attributeFilter:["class"]});
    addEventListener("resize",function(){if(last){fit(r,false);fit(r,true);}});
    check();}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",hook);else hook();
})();

/* 2 Dec 2026, 12:30 (39: "inside UNMADE I can't see the text box, the widget is scattered"). In an environment room the glass becomes three fixed bands:
   room header + crew (top, compact), the feed (middle, the only part that scrolls), and the message box (bottom, always visible, never pushed off).
   The widget never grows past the screen: its height is capped to the space between the top bar and the dock. */
(function(){
  var css=[
   "html.hz-one .hzg.hz-envroom .hzg-in{display:flex!important;flex-direction:column!important;min-height:0!important;overflow:hidden!important}",
   "html.hz-one .hzg.hz-envroom .hzg-h{flex:0 0 auto}",
   "html.hz-one .hzg.hz-envroom .hzg-envr{flex:1 1 0!important;min-height:0!important;overflow:hidden!important;margin-top:8px!important}",
   "html.hz-one .hzg.hz-envroom .hze-head,html.hz-one .hzg.hz-envroom .hze-crew,html.hz-one .hzg.hz-envroom .hze-note,html.hz-one .hzg.hz-envroom .hze-dec{flex:0 0 auto}",
   "html.hz-one .hzg.hz-envroom .hze-crew{flex-wrap:nowrap!important;max-height:44px}",
   "html.hz-one .hzg.hz-envroom .hze-feed{flex:1 1 0!important;min-height:60px!important;overflow-y:auto!important}",
   "html.hz-one .hzg.hz-envroom .hzg-cmd{display:block!important;position:relative!important;flex:0 0 auto!important;margin-top:8px!important;z-index:6;order:99}",
   "html.hz-one .hzg.hz-envroom .hzg-cmd #wsD{display:flex!important;visibility:visible!important;opacity:1!important;position:relative!important;inset:auto!important;transform:none!important;width:100%!important;max-width:100%!important}",
   "html.hz-one .hzg.hz-envroom{max-height:calc(100dvh - 76px - 92px)!important}"
  ].join("\n");
  function add(){if(document.getElementById("hzg-roomcmd-css"))return;var s=document.createElement("style");s.id="hzg-roomcmd-css";s.textContent=css;document.head.appendChild(s);}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",add);else add();
})();

/* 2 Dec 2026, 12:32: the stage rebuilds its command bar (#wsD) when the HUD is switched off and on (for example on entering a world). The rebuilt bar landed
   on the page body, outside the glass, so the glass had no text box and a loose bar floated on screen. Whenever #wsD is outside the glass, put it back in. */
(function(){
  function adopt(){var D=document.getElementById("wsD"),box=document.querySelector(".hzg .hzg-cmd");if(D&&box&&D.parentNode!==box){box.appendChild(D);var ph=document.getElementById("wscmd");if(ph&&!ph.placeholder)ph.placeholder="Message Hamza, or @ an agent";}}
  function start(){adopt();new MutationObserver(function(){adopt();}).observe(document.body,{childList:true});setInterval(adopt,1500);}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();

/* 2 Dec 2026, 12:34 (39: "clean it up"): an environment room shows only the room line (name, lead, Go there), the messages and the text box.
   The crew avatar strip and the helper notes are hidden; the crew still work and still report in the feed. */
(function(){var css=["html.hz-one .hzg.hz-envroom .hze-crew,html.hz-one .hzg.hz-envroom .hze-note{display:none!important}",
 "html.hz-one .hzg.hz-envroom .hze-head{flex-wrap:nowrap!important}html.hz-one .hzg.hz-envroom .hze-head span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}",
 "html.hz-one .hzg.hz-envroom .hze-l .a{flex:0 0 28px;width:28px;height:28px}"].join("\n");
 function add(){if(document.getElementById("hzg-roomclean-css"))return;var st=document.createElement("style");st.id="hzg-roomclean-css";st.textContent=css;document.head.appendChild(st);}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",add);else add();})();
