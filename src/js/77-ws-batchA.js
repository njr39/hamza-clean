  /* ================= HAMZA widget Batch A + Batch B screens (2 Dec 2026, WS; Banna supports) =================
     Added on top of the one glass widget (vendor/glasschat/*). The earlier files are not rewritten; this IIFE waits for them.
     1 fit: width capped to the screen with a 16px margin and the safe area, always below the top bar (#hzTopBar), never cut off.
     2 the room tabs row and the agent avatar strip scroll sideways inside the widget.
     3 room tabs, avatar strip and Chat / Output / Files / Persona tabs are one fixed block at the top in every room and for every agent; only the message area scrolls.
     4 two fixed quick buttons, Back to Core and Back to Hamza; an @mention in a room never changes the header.
     5 room messages show formatted text (headings, bold, bullets) through a safe formatter (DOM nodes, never innerHTML from message text).
     6 the widget drags by its header with mouse or finger, stays on screen, remembers its place per device.
     7 Projects (#dock) and Project tools (#wspm) live inside the widget as two more tabs; the old floating openers open them here.
     8 one approval count: the top Approvals badge reads the same live list as the Decisions tab.
     B approval card in plain words (what, who, done criteria, what to open, receipt small at the end); an alert when a job stops (no sources etc.).
     Palette: locked tokens only (cobalt #3A6FB0, cyan #5EE1FF, ice #B4DDFF, amber #FFB454 waiting, red #FF7D86 blocked). Nothing here approves, sends or publishes. */
  (function(){
   if(window.HZBA)return;window.HZBA=1;
   var q=function(s,r){return (r||document).querySelector(s);},tries=0,root,rooms,strip,tabs,quick,pane,fitting=false,pos=null,ITEMS={};
   var css=document.createElement("style");css.id="hzb-css";css.textContent=[
    ".hzb-probe{position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}",
    "html.hz-one .hzg.hzb{right:auto;bottom:auto;max-width:calc(100vw - 32px);box-sizing:border-box}",
    "html.hz-one .hzg.hzb.hzb .hzg-in{overflow:hidden;min-height:0}",
    "html.hz-one .hzg.hzb.hzb .hzg-in>*{flex-shrink:0}",
    "html.hz-one .hzg.hzb.hzb .hzg-in>.hzg-body,html.hz-one .hzg.hzb.hzb .hzg-in>.hzg-dec,html.hz-one .hzg.hzb.hzb .hzg-in>.hzg-envr,html.hz-one .hzg.hzb.hzb .hzg-in>.hzb-pane{flex:1 1 auto;min-height:96px;overflow-y:auto;overscroll-behavior:contain}",
    "html.hz-one .hzg.hzb.hzb .hzg-in>.hzg-envr .hze-feed{min-height:0}",
    "html.hz-one .hzg.hzb.hzb .hzg-rooms,html.hz-one .hzg.hzb.hzb .hzg-strip,html.hz-one .hzg.hzb.hzb .hzg-tabs,html.hz-one .hzg.hzb.hzb .hzb-quick{display:flex!important}",
    "html.hz-one .hzg.hzb.hzb .hzg-rooms,html.hz-one .hzg.hzb.hzb .hzg-strip{min-width:0;max-width:100%;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;touch-action:pan-x;scrollbar-width:none}",
    "html.hz-one .hzg.hzb.hzb .hzg-rooms::-webkit-scrollbar,html.hz-one .hzg.hzb.hzb .hzg-strip::-webkit-scrollbar{display:none}",
    "html.hz-one .hzg.hzb.hzb .hzg-rm,html.hz-one .hzg.hzb.hzb .hzg-sb{flex:0 0 auto}",
    "html.hz-one .hzg.hzb.hzb .hzg-sb{width:40px;height:40px;flex-basis:40px}",
        "html.hz-one .hzg.hzb.hzb .hzg-tab{min-height:44px}",
    "html.hz-one .hzg.hzb.hzb .hzg-in>.hzg-h{order:0}html.hz-one .hzg.hzb.hzb .hzg-in>.hzb-quick{order:1}html.hz-one .hzg.hzb.hzb .hzg-in>.hzg-rooms{order:2}html.hz-one .hzg.hzb.hzb .hzg-in>.hzb-alert{order:3}html.hz-one .hzg.hzb.hzb .hzg-in>.hzg-rmnote{order:4}html.hz-one .hzg.hzb.hzb .hzg-in>.hzg-strip{order:5}html.hz-one .hzg.hzb.hzb .hzg-in>.hzg-tabs{order:6}",
    "html.hz-one .hzg.hzb.hzb .hzg-in>.hzg-body,html.hz-one .hzg.hzb.hzb .hzg-in>.hzg-dec,html.hz-one .hzg.hzb.hzb .hzg-in>.hzg-envr,html.hz-one .hzg.hzb.hzb .hzg-in>.hzb-pane{order:7}html.hz-one .hzg.hzb.hzb .hzg-in>.hzg-cmd{order:8}html.hz-one .hzg.hzb.hzb .hzg-in>.hzg-pill{order:9}",
    "html.hz-one .hzg.hzb.hzb .hzg-strip{padding:6px 2px 2px}html.hz-one .hzg.hzb.hzb .hzg-tabs{margin:4px 0 6px}",
    ".hzb-quick{gap:8px;margin:4px 0 2px}",
    ".hzb-q{flex:1 1 0;min-width:0;min-height:44px;padding:0 10px;border-radius:99px;border:1px solid rgba(94,225,255,.4);background:rgba(94,225,255,.1);color:#eef4f7;font:600 12px 'Vonca','GE',sans-serif;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".hzb-q:hover{background:rgba(94,225,255,.2)}.hzb-q:focus-visible{outline:2px solid #5ee1ff;outline-offset:2px}",
    ".hzg.hzb .hzg-h{cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;min-height:66px;flex:0 0 66px}",
    ".hzg.hzb.hzb-drag .hzg-h{cursor:grabbing}",
    ".hzb-pane{display:none;flex-direction:column;gap:8px;margin-top:8px;padding-right:2px;pointer-events:auto}",
    "html.hz-one .hzg.hzb-proj .hzb-pane{display:flex}",
    "html.hz-one .hzg.hzb-proj .hzg-body,html.hz-one .hzg.hzb-proj .hzg-dec,html.hz-one .hzg.hzb-proj .hzg-envr,html.hz-one .hzg.hzb-proj .hzg-pill,html.hz-one .hzg.hzb-proj .hzg-rmnote{display:none!important}",
    "html.hz-one .hzg.hzb-proj .hzg-cmd{display:block!important}",
    "html.hz-one .hzg .hzb-pane #dock,html.hz-one .hzg .hzb-pane #dock.off,html.hz-one .hzg .hzb-pane #wspm,html.hz-one .hzg .hzb-pane #wspm.on{position:static!important;inset:auto!important;left:auto!important;top:auto!important;right:auto!important;bottom:auto!important;transform:none!important;width:100%!important;max-width:none!important;max-height:none!important;margin:0!important;padding:4px 2px!important;display:block!important;opacity:1!important;visibility:visible!important;pointer-events:auto!important;background:transparent!important;border:0!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;overflow:visible!important}",
    "html.hz-one .hzg .hzb-pane #wspm .x{display:none!important}html.hz-one .hzg .hzb-pane #dock .tabs button,html.hz-one .hzg .hzb-pane #wspm button{min-height:44px}",
    ".hzb-alert{display:none;flex:0 0 auto;margin:8px 0 0;padding:10px 12px;border-radius:14px;border:1px solid rgba(255,125,134,.6);background:rgba(255,125,134,.1);color:#eef4f7;font:500 12.5px/1.45 'Vonca','GE',sans-serif;pointer-events:auto;max-height:40%;overflow-y:auto}",
    ".hzb-alert.on{display:block}.hzb-alert.wait{border-color:rgba(255,180,84,.6);background:rgba(255,180,84,.1)}",
    ".hzb-alert b{display:block;font:700 13px 'Vonca','GE',sans-serif;color:#fff;margin-bottom:4px}",
    ".hzb-alert dl{margin:4px 0 0;display:grid;grid-template-columns:auto 1fr;gap:2px 10px}.hzb-alert dt{font:600 10.5px 'JetBrains Mono',monospace;letter-spacing:.06em;text-transform:uppercase;color:#b4ddff}.hzb-alert dd{margin:0}",
    ".hzb-alert button{margin-top:8px;min-height:44px;padding:0 16px;border-radius:99px;border:1px solid rgba(180,221,255,.3);background:rgba(255,255,255,.07);color:#eef4f7;font:600 12px 'Vonca','GE',sans-serif;cursor:pointer}",
    ".hzb-fmt{white-space:normal!important}.hzb-fmt .hzb-h{display:block;margin:6px 0 2px;font:700 13.5px/1.3 'Vonca','GE',sans-serif;color:#f4f7fb}",
    ".hzb-fmt .hzb-p{display:block;margin:2px 0}.hzb-fmt ul,.hzb-fmt ol{margin:3px 0;padding-inline-start:18px}.hzb-fmt li{margin:1px 0}.hzb-fmt strong{color:#fff}",
    ".hzb-facts{display:flex;flex-direction:column;gap:7px}.hzb-facts .f{padding:7px 10px;border-radius:10px;background:rgba(180,221,255,.06);border:1px solid rgba(180,221,255,.12)}",
    ".hzb-facts small{display:block;font:600 10px 'JetBrains Mono',monospace;letter-spacing:.08em;text-transform:uppercase;color:#89cff0;margin-bottom:2px}",
    ".hzb-facts p{margin:0;font:400 13px/1.45 'Vonca','GE',sans-serif;color:#eef4f7;overflow-wrap:anywhere}",
    ".hzb-open{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}.hzb-open a,.hzb-open button{min-height:44px;display:inline-flex;align-items:center;padding:0 14px;border-radius:99px;border:1px solid rgba(94,225,255,.45);background:rgba(94,225,255,.1);color:#eef4f7;font:600 12px 'Vonca','GE',sans-serif;text-decoration:none;cursor:pointer}",
    ".hzb-open img{width:100%;max-height:130px;object-fit:cover;border-radius:10px;border:1px solid rgba(180,221,255,.16)}",
    ".hzb-rc{margin:2px 0 0;font:500 10px 'JetBrains Mono',monospace;color:#9fb3c2;text-align:end;opacity:.8}"].join("\n");
   document.head.appendChild(css);
   function G(){return window.HZGLASS||null;}
   function inRoom(){if(!root)return false;var s=G()&&G().state;return !!((s&&s.room&&s.room!=="main")||root.classList.contains("hz-envroom")||root.classList.contains("hz-dec")||root.classList.contains("hzb-proj"));}
   function safe(){var p=q(".hzb-probe");if(!p){p=document.createElement("div");p.className="hzb-probe";document.body.appendChild(p);}var c=getComputedStyle(p);return {t:parseFloat(c.paddingTop)||0,r:parseFloat(c.paddingRight)||0,b:parseFloat(c.paddingBottom)||0,l:parseFloat(c.paddingLeft)||0};}
   function topLimit(){var s=safe(),b=document.getElementById("hzTopBar"),t=0;if(b){var r=b.getBoundingClientRect();if(r.height>0&&r.top<100&&r.bottom>0)t=r.bottom;}return Math.max(16+s.t,t?t+10:0);}
   function devKey(){var c=false;try{c=matchMedia("(pointer:coarse)").matches;}catch(_){}return "hz-glass-pos-"+(c?"touch":"mouse")+"-"+screen.width+"x"+screen.height;}
   function loadPos(){try{var p=JSON.parse(localStorage.getItem(devKey())||"null");if(p&&isFinite(p.x)&&isFinite(p.y))return p;}catch(_){}return null;}
   function savePos(){try{localStorage.setItem(devKey(),JSON.stringify(pos));}catch(_){}}
   /* 1 fit, 6 place */
   function fit(){if(!root)return;var s=safe(),vw=innerWidth,vh=innerHeight,g=G(),bw=(g&&+g.get("slab.width"))||380,bh=(g&&+g.get("slab.height"))||560;
    var top=topLimit(),w=Math.max(280,Math.min(bw,vw-32-s.l-s.r)),maxH=Math.max(320,vh-top-16-s.b),h=Math.min(Math.max(bh,Math.round(vh*.6)),maxH);if(vw<=700){w=vw-32-s.l-s.r;h=Math.min(maxH,Math.round(vh*.82));}
    var minX=16+s.l,maxX=Math.max(minX,vw-16-s.r-w),minY=top,maxY=Math.max(minY,vh-16-s.b-h),x,y;
    if(pos){x=pos.x;y=pos.y;}else{x=maxX;y=maxY;if(vw>700)y=Math.max(minY,Math.min(maxY,vh-h-92));}
    x=Math.max(minX,Math.min(maxX,x));y=Math.max(minY,Math.min(maxY,y));
    var st=root.style;st.width=w+"px";st.height=h+"px";st.maxHeight=maxH+"px";st.left=x+"px";st.top=y+"px";st.right="auto";st.bottom="auto";root.dataset.fit=Math.round(w)+"x"+Math.round(h);
    fitting=true;try{window.dispatchEvent(new Event("resize"));}catch(_){}fitting=false;}
   function drag(h){var d=null,moved=false;
    h.addEventListener("pointerdown",function(e){if(e.button!==undefined&&e.button!==0)return;if(e.target.closest&&e.target.closest("button,a,input,textarea,select"))return;var r=root.getBoundingClientRect();d={dx:e.clientX-r.left,dy:e.clientY-r.top,sx:e.clientX,sy:e.clientY};moved=false;try{h.setPointerCapture(e.pointerId);}catch(_){}});
    h.addEventListener("pointermove",function(e){if(!d)return;if(!moved&&Math.abs(e.clientX-d.sx)+Math.abs(e.clientY-d.sy)<5)return;moved=true;root.classList.add("hzb-drag");
     var s=safe(),w=root.offsetWidth,hh=root.offsetHeight,x=Math.max(16+s.l,Math.min(innerWidth-16-s.r-w,e.clientX-d.dx)),y=Math.max(topLimit(),Math.min(innerHeight-16-s.b-hh,e.clientY-d.dy));
     root.style.left=x+"px";root.style.top=y+"px";pos={x:x,y:y};});
    function end(){if(d&&moved&&pos)savePos();d=null;moved=false;root.classList.remove("hzb-drag");}
    h.addEventListener("pointerup",end);h.addEventListener("pointercancel",end);}
   /* 5 safe formatter */
   var NEEDS=/(^|\n)\s{0,3}#{1,6}\s|\*\*[^*\n]+\*\*|(^|\n)\s*[-*•]\s+\S|(^|\n)\s*\d+[.)]\s+\S/;
   function inl(el,t){String(t).split(/(\*\*[^*\n]+\*\*)/).forEach(function(p){if(!p)return;var m=p.match(/^\*\*([^*\n]+)\*\*$/);if(m){var s=document.createElement("strong");s.textContent=m[1];el.appendChild(s);}else el.appendChild(document.createTextNode(p.replace(/`/g,"")));});}
   function fmt(text){var f=document.createDocumentFragment(),list=null,lt="";
    String(text).replace(/\r/g,"").split("\n").forEach(function(raw){var l=raw.replace(/\s+$/,"");if(!l.trim()){list=null;lt="";return;}
     var h=l.match(/^\s{0,3}#{1,6}\s*(.*)$/);if(h){list=null;lt="";var e=document.createElement("span");e.className="hzb-h";inl(e,h[1].replace(/\s*#+\s*$/,""));f.appendChild(e);return;}
     var b=l.match(/^\s*[-*•]\s+(.*)$/),n=l.match(/^\s*\d+[.)]\s+(.*)$/);
     if(b||n){var t=b?"ul":"ol";if(!list||lt!==t){list=document.createElement(t);lt=t;f.appendChild(list);}var li=document.createElement("li");inl(li,(b||n)[1]);list.appendChild(li);return;}
     list=null;lt="";var p=document.createElement("span");p.className="hzb-p";inl(p,l.trim());f.appendChild(p);});return f;}
   function scan(){if(!root)return;
    [].forEach.call(root.querySelectorAll(".hze-l .b:not([data-hzb])"),function(b){b.dataset.hzb="1";var tn=null;for(var i=b.childNodes.length-1;i>=0;i--)if(b.childNodes[i].nodeType===3){tn=b.childNodes[i];break;}
     if(tn&&NEEDS.test(tn.nodeValue)){b.replaceChild(fmt(tn.nodeValue),tn);b.classList.add("hzb-fmt");}});
    [].forEach.call(root.querySelectorAll(".hzg-body .hzg-m:not(.me) > span:not([data-hzb])"),function(s){s.dataset.hzb="1";var t=s.textContent;if(NEEDS.test(t)){s.textContent="";s.appendChild(fmt(t));s.classList.add("hzb-fmt");}});
    enhance();}
   /* B approval card in plain words */
   function wrapReview(){var B=window.HZGLASS_BRIDGE;if(!B||!B.review||B.review.__hzb)return;var o=B.review;B.review=function(){return o.apply(B,arguments).then(function(items){ITEMS={};(items||[]).forEach(function(it){ITEMS[it.chainId]=it;});return items;});};B.review.__hzb=1;try{window.HZGLASS_DEC&&HZGLASS_DEC.refresh&&HZGLASS_DEC.refresh();}catch(_){}}
   function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
   function row(label,body){var f=el("div","f");f.appendChild(el("small","",label));if(typeof body==="string")f.appendChild(el("p","",body));else f.appendChild(body);return f;}
   function qaList(qa){if(!qa)return [];var a=Array.isArray(qa)?qa:(typeof qa==="object"?Object.keys(qa).map(function(k){return qa[k];}):[qa]);return a.map(function(x){return typeof x==="string"?x:(x&&(x.text||x.title||x.flag||x.note||x.msg))||"";}).filter(Boolean);}
   function facts(it){var g=it.gate||{},isq=g.kind==="question"||!!it.q,steps=it.steps||[],names=[];
    steps.forEach(function(s){if((s.state==="done"||s.state==="asking")&&s.name&&names.indexOf(s.name)<0)names.push(s.name);});
    var total=it.total||steps.length,done=it.done!=null?it.done:steps.filter(function(s){return s.state==="done"}).length,box=el("div","hzb-facts");
    var approving=isq?"Your answer to "+(g.agent||(it.q&&it.q.name)||"the agent")+": "+String((it.q&&it.q.question)||g.question||"").slice(0,300):String(it.approve_does||"").replace(/^(Approve|Accept):\s*/i,"")||("The work for \""+String(it.task||"").split("\n")[0].slice(0,140)+"\"");
    box.appendChild(row(isq?"What I am asking you":"What you are approving",approving));
    box.appendChild(row("Who did it",names.length?names.join(", ")+(total?" ("+done+" of "+total+" steps done)":""):"The step owners are not recorded on this card."));
    var qa=qaList(it.qa),crit=(total&&done>=total?"All "+total+" steps are finished. ":(total?done+" of "+total+" steps are finished. ":""))+(qa.length?qa.length+" flag"+(qa.length>1?"s":"")+" raised: "+qa.slice(0,2).join("; ").slice(0,220)+". ":"No QA flags raised. ")+"The exact done criteria are not stored on this card, so judge the output below.";
    box.appendChild(row("Done criteria met?",crit));
    var op=el("div","");var o=el("div","hzb-open");var th=it.deck&&it.deck.thumb||(steps.filter(function(s){return s.thumb;}).pop()||{}).thumb;if(th){var im=el("img");im.src=th;im.alt="Preview";im.loading="lazy";op.appendChild(im);}
    function link(txt,u){var a=el("a","",txt);a.href=u;a.target="_blank";a.rel="noopener";o.appendChild(a);}
    if(it.deck&&it.deck.pdf)link("Open the deck (PDF)",it.deck.pdf);
    steps.filter(function(s){return s.pdf;}).slice(-3).forEach(function(s){link("Open "+(s.name||"step "+s.n)+"'s file",s.pdf);});
    var proj=String(it.project||it.env||"").trim(),B=window.HZGLASS_BRIDGE,envs=[];try{envs=(B&&B.envs&&B.envs())||[];}catch(_){}var hit=envs.filter(function(e){var n=String(e.name||"").toLowerCase(),k=proj.toLowerCase();return n&&k&&(n===k||k.indexOf(n)>-1||n.indexOf(k)>-1);})[0];if(hit&&B.fly){proj=hit.name;var fb=el("button","","Fly the camera to "+proj.slice(0,28));fb.type="button";fb.onclick=function(e){e.stopPropagation();try{B.fly(proj);}catch(_){}};o.appendChild(fb);}
    if(!o.children.length)o.appendChild(el("p","","Nothing to open yet. The output is in the preview above or in the agent's chat."));
    op.appendChild(o);box.appendChild(row("What to open or test",op));return box;}
   function enhance(){[].forEach.call(root.querySelectorAll(".hzd-card[data-chain]:not([data-hzbf])"),function(c){var it=ITEMS[c.getAttribute("data-chain")];if(!it)return;c.dataset.hzbf="1";
     try{var cp=c.querySelector(".hzd-cp");c.insertBefore(facts(it),cp);var qEl=c.querySelector(".hzd-q");if(qEl&&qEl.parentNode)qEl.remove();
      var g=it.gate||{},rc=g.receipt||it.receipt||it.lastReceipt||String(it.chainId||"").slice(-10);c.appendChild(el("p","hzb-rc","Receipt "+rc));}catch(_){}});}
   /* 4 quick buttons, mention lock */
   function goCore(){var b=rooms&&rooms.querySelector(".hze-tab");if(b)b.click();else if(window.HZGLASS_ROOMS)HZGLASS_ROOMS.open("core");}
   function goHamza(){var m=rooms&&rooms.querySelector('[data-r="main"]');if(m)m.click();var g=G();if(g){g.state.tab="chat";g.state.sig="";g.select("HM");}}
   function mention(code,name){var inp=q("#wscmd");if(!(inp&&inp.offsetParent!==null))inp=q(".hzg-pill input");if(!inp)return;
    var tag=/\s/.test(name)?code:String(name).replace(/[^\w؀-ۿ]/g,""),rest=inp.value.replace(/^@\S+\s*/,"");inp.value=(code==="HM"?"":"@"+tag+" ")+rest;inp.dispatchEvent(new Event("input",{bubbles:true}));try{inp.focus({preventScroll:true});}catch(_){}}
   /* 7 projects and tools in the widget */
   var held={dock:null,wspm:null};
   function stash(id){var e=document.getElementById(id);if(e&&!held[id])held[id]={p:e.parentNode,n:e.nextSibling};return e;}
   function release(){["dock","wspm"].forEach(function(id){var e=document.getElementById(id),h=held[id];if(!e||!h)return;if(h.p&&h.p.isConnected){if(h.n&&h.n.parentNode===h.p)h.p.insertBefore(e,h.n);else h.p.appendChild(e);}if(id==="dock")e.classList.add("off");if(id==="wspm")e.classList.remove("on");held[id]=null;});
    root.classList.remove("hzb-proj");[].forEach.call(rooms.querySelectorAll(".hzb-tab"),function(b){b.classList.remove("on");});}
   function showPane(which){try{if(window.HZGLASS_ROOMS)HZGLASS_ROOMS.close();}catch(_){}root.classList.remove("hz-dec","hz-envroom");
    [].forEach.call(rooms.querySelectorAll(".hzd-tab,.hze-tab,.hzg-rm[data-r]"),function(b){b.classList.remove("on");});release();pane.textContent="";
    if(which==="projects"){var dk=stash("dock");if(dk){dk.classList.remove("off");pane.appendChild(dk);}else pane.textContent="Projects are not ready yet.";}
    else{try{window.__hamza&&__hamza.pmtools&&__hamza.pmtools.open();}catch(_){}var w=stash("wspm");if(w){w.classList.add("on");pane.appendChild(w);}else pane.textContent="Project tools are not ready yet.";}
    root.classList.add("hzb-proj");[].forEach.call(rooms.querySelectorAll(".hzb-tab"),function(b){b.classList.toggle("on",b.dataset.p===which);});}
   /* 8 one approval count */
   function syncCount(){var d=window.HZGLASS_DEC;if(!d||!d.count)return;var n=d.count(),b=q("#wsapb .bd");if(b){var want=String(n);if(b.textContent!==want||b.hidden!==!n){b.textContent=want;b.hidden=!n;}}
    var t=q(".hzd-tab b",rooms),w2=n?String(n):"";if(t&&t.textContent!==w2)t.textContent=w2;}
   /* B alert */
   var AL=null;
   function showAlert(e){var r=String(e.reason||""),title,missing,blocked,next;
    if(r==="no_sources"){title="Stopped: the research has no sources";missing=String(e.missing||"Web sources for the research. The agents came back with none.");blocked=(e.blocked_next===false?"No. ":"Yes. ")+String(e.blocked_steps||"No PDF was made and nothing was sent for your approval.");next=String(e.next||"Check the brain has web access, then send the job again.");}
    else if(r==="hold"){title="Stopped: "+(e.agent||"an agent")+" needs something from you";missing=String(e.message||"An answer from you.").slice(0,260);blocked="Yes. The steps after "+(e.agent||"this one")+" wait for your answer.";next="Open Decisions and answer.";}
    else{title="A job stopped";missing=String(e.message||"The reason was not given.").slice(0,260);blocked="Steps after step "+(e.atStep||"?")+" are not running.";next="Open Decisions, or ask Hamza why it stopped.";}
    if(!AL){AL=el("div","hzb-alert");AL.setAttribute("role","alert");var inn=q(".hzg-in",root);inn.insertBefore(AL,quick.nextSibling);}
    AL.className="hzb-alert on"+(r==="hold"?" wait":"");AL.textContent="";AL.appendChild(el("b","",title));var dl=el("dl");[["Missing",missing],["Blocked?",blocked],["Next",next]].forEach(function(p){dl.appendChild(el("dt","",p[0]));dl.appendChild(el("dd","",p[1]));});AL.appendChild(dl);
    var x=el("button","","Dismiss");x.type="button";x.onclick=function(){AL.className="hzb-alert";};AL.appendChild(x);try{G()&&G().open(true);}catch(_){}}
   function boot(){
    root=q(".hzg");rooms=root&&q(".hzg-rooms",root);strip=root&&q(".hzg-strip",root);tabs=root&&q(".hzg-tabs",root);var inn=root&&q(".hzg-in",root),h=root&&q(".hzg-h",root);
    if(!root||!rooms||!strip||!tabs||!inn||!h||!G()||!window.HZGLASS_DEC||!document.documentElement.classList.contains("hz-one")){if(++tries<240)setTimeout(boot,400);return;}
    root.classList.add("hzb");
    quick=el("div","hzb-quick");quick.setAttribute("role","group");quick.setAttribute("aria-label","Quick moves");
    [["Back to Core",goCore],["Back to Hamza",goHamza]].forEach(function(p){var b=el("button","hzb-q",p[0]);b.type="button";b.onclick=function(e){e.stopPropagation();p[1]();};quick.appendChild(b);});
    inn.insertBefore(quick,rooms);
    [["projects","Projects"],["tools","Tools"]].forEach(function(p){var b=el("button","hzg-rm hzb-tab",p[1]);b.type="button";b.dataset.p=p[0];b.setAttribute("role","tab");b.onclick=function(e){e.stopPropagation();showPane(p[0]);};rooms.appendChild(b);});
    pane=el("div","hzb-pane");pane.setAttribute("role","region");pane.setAttribute("aria-label","Projects and project tools");inn.insertBefore(pane,inn.querySelector(".hzg-body"));
    rooms.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest(".hzg-rm");if(b&&!b.classList.contains("hzb-tab")&&root.classList.contains("hzb-proj"))release();},true);
    strip.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest(".hzg-sb");if(!b||!inRoom())return;if(window.HZRT&&HZRT.active())return;e.stopImmediatePropagation();e.preventDefault();mention(b.dataset.c,b.title||b.dataset.c);},true);
    tabs.addEventListener("click",function(e){if(inRoom()&&!(window.HZRT&&HZRT.active())){e.stopImmediatePropagation();e.preventDefault();}},true);
    var g=G(),oSel=g.select;g.select=function(c){if(inRoom())return;return oSel.apply(g,arguments);};
    function flag(){root.classList.toggle("hzb-inroom",inRoom());}new MutationObserver(flag).observe(root,{attributes:true,attributeFilter:["class"]});setInterval(flag,500);flag();
    pos=loadPos();drag(h);fit();
    addEventListener("resize",function(){if(!fitting)fit();});addEventListener("orientationchange",function(){setTimeout(fit,250);});
    try{var hb=document.getElementById("hzTopBar");if(hb&&window.ResizeObserver)new ResizeObserver(function(){fit();}).observe(hb);}catch(_){}
    new MutationObserver(function(){cancelAnimationFrame(boot.raf);boot.raf=requestAnimationFrame(scan);}).observe(inn,{childList:true,subtree:true});
    wrapReview();scan();
    document.addEventListener("click",function(e){var t=e.target&&e.target.closest&&e.target.closest("#work,#wspmb");if(!t)return;e.preventDefault();e.stopImmediatePropagation();try{G().open(true);}catch(_){}showPane(t.id==="work"?"projects":"tools");},true);
    pane.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest('button[data-pm="approvals"]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();release();try{HZGLASS_DEC.open(null);}catch(_){}},true);
    syncCount();setInterval(syncCount,1500);var wb=q("#wsapb");if(wb)new MutationObserver(syncCount).observe(wb,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["hidden"]});
    window.addEventListener("hz-chain-event",function(ev){var e=ev.detail||{};if(e.type==="chain_stopped")showAlert(e);});
    window.HZBA={fit:fit,showPane:showPane,release:release,alert:showAlert,count:syncCount,pos:function(){return pos;},resetPos:function(){pos=null;try{localStorage.removeItem(devKey());}catch(_){}fit();}};
   }
   if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
  })();
