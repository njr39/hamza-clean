/* HAMZA glass chat tweaks v1 (28 Nov 2026, WS). Double-click any part of the floating glass chat to edit THAT part only.
   Text (words), colour (locked swatches only), size, position and glass values. Every edit is a draft through HZGLASS.set (undoable, kept on this device).
   Lock is Tarek's own trusted click: no voice, hand or script can press it. Voice and hand hooks: window.__hamza.glassTweaks({op}) and the "hz-glass-tweak" event;
   a hand double-pinch that sends a dblclick opens it the same way. Panel keeps the locked glass tokens (cobalt #3A6FB0, cyan #5EE1FF, ice #B4DDFF). */
(function(){
 if(window.HZGTW)return;
 var G=function(){return window.HZGLASS;},el=null,cur=null,hist=[],ret=null,locked=false,KEY="hz-glass-locked";
 var SW={cobalt:["#2F7BFF","#3A6FB0"],ice:["#7FE9FF","#5EE1FF","#8CE6FF","#B4DDFF"],tint:["#0b1722","#142632","#05090e"]};
 var MOT=[["motion.float"],["motion.period"],["motion.tilt"],["motion.open"]];
 var OBJ={ /* class -> {label, controls} ; control = [id, kind] */
  "hzg-slab":{l:"Glass slab",c:[["slab.refraction"],["slab.rim"],["slab.frost"],["slab.grain"],["slab.bloom"],["slab.tint","sw","tint"],["slab.width"],["slab.height"],["slab.offx"],["slab.offy"]]},
  "hzg-h":{l:"Header",c:[["slab.cobalt","sw","cobalt"],["slab.ice","sw","ice"],["slab.offx"],["slab.offy"]]},
  "hzg-av":{l:"Avatar ring",c:[["slab.ice","sw","ice"],["slab.rim"]]},
  "hzg-nm":{l:"Agent name",c:[["note","say","Name and role come from the roster, so every agent stays identical. Colour follows the ice-cyan edge."],["slab.ice","sw","ice"]]},
  "hzg-role":{l:"Role chip",c:[["note","say","Role text comes from the roster. Colour follows cobalt."],["slab.cobalt","sw","cobalt"]]},
  "hzg-orb":{l:"State orb",c:[["note","say","Listening, thinking and speaking states follow the Core orb live."],["slab.ice","sw","ice"],["slab.bloom"]]},
  "hzg-tabs":{l:"Tabs",c:[["slab.cobalt","sw","cobalt"],["slab.frost"]]},
  "hzg-pill":{l:"Input pill",c:[["text.title","txt"],["slab.frost"],["slab.cobalt","sw","cobalt"]]},
  "hzg-go":{l:"Send button",c:[["slab.cobalt","sw","cobalt"],["slab.ice","sw","ice"],["slab.bloom"]]},
  "hzg-m":{l:"Message bubble",c:[["slab.bloom"],["slab.cobalt","sw","cobalt"],["slab.ice","sw","ice"]]},
  "hzg-body":{l:"Message area",c:[["slab.frost"],["slab.grain"]]},
  "hzg-motion":{l:"Motion",c:MOT},
  "hzg-strip":{l:"Agent strip",c:[["note","say","The strip lists the whole roster. Same chat for every agent."]]}
 };
 function $(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
 function meta(id){try{return window.HZGLASS_META&&HZGLASS_META[id];}catch(_){}return null;}
 var DEFS=null;
 function defs(){if(DEFS)return Promise.resolve(DEFS);return fetch("vendor/env/glasschat.settings.json?"+Date.now()).then(function(r){return r.json();}).then(function(j){DEFS={};(j.objects||[]).forEach(function(o){DEFS[o.id]=o;});return DEFS;}).catch(function(){DEFS={};return DEFS;});}
 var CSS=".hzgtw{position:fixed;z-index:70;width:300px;max-height:70vh;overflow:auto;padding:14px;border-radius:22px;color:#eef4f7;font:400 13px/1.4 'Vonca','GE',sans-serif;background:linear-gradient(160deg,rgba(20,38,50,.9),rgba(20,38,50,.96));backdrop-filter:blur(22px) saturate(145%);border:1px solid rgba(180,221,255,.22);box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 24px 60px rgba(0,0,0,.58),0 4px 16px rgba(0,0,0,.35)}"+
 ".hzgtw header{display:flex;align-items:center;gap:8px;margin-bottom:8px}.hzgtw header b{flex:1;font-size:14px}.hzgtw .st{font:500 10px 'JetBrains Mono',monospace;letter-spacing:.1em;text-transform:uppercase;color:#b4ddff}.hzgtw .st.d{color:#5ee1ff}"+
 ".hzgtw button{cursor:pointer;border-radius:99px;border:1px solid rgba(180,221,255,.25);background:rgba(255,255,255,.07);color:#dfeaf2;padding:7px 12px;min-height:32px;font:600 12px 'Vonca','GE',sans-serif}.hzgtw button:disabled{opacity:.4;cursor:default}.hzgtw button.pri{background:#3A6FB0;border-color:#5ee1ff;color:#fff}"+
 ".hzgtw .r{margin:10px 0}.hzgtw label{display:flex;justify-content:space-between;color:#9fb3c2;font-size:12px}.hzgtw label i{font:500 11px 'JetBrains Mono',monospace;color:#eef4f7;font-style:normal}.hzgtw input[type=range]{width:100%;accent-color:#3A6FB0;min-height:24px}.hzgtw input[type=text]{width:100%;margin-top:4px;padding:8px 10px;border-radius:12px;border:1px solid rgba(180,221,255,.22);background:rgba(180,221,255,.06);color:#eef4f7;font:inherit}"+
 ".hzgtw .sw{display:flex;gap:8px;margin-top:6px}.hzgtw .sw button{width:32px;height:32px;min-height:32px;padding:0;border-radius:50%}.hzgtw .sw button.on{box-shadow:0 0 0 2px #5ee1ff}.hzgtw small{display:block;color:#9fb3c2;margin-top:3px}.hzgtw .sg{margin:8px 0;padding:8px 10px;border-radius:12px;background:rgba(94,225,255,.08);border:1px solid rgba(94,225,255,.2);color:#b4ddff}.hzgtw footer{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}"+
 ".hzgtw .ch{color:#5ee1ff;font:500 11px 'JetBrains Mono',monospace}"+
 ".hzg-ret{position:fixed;z-index:69;pointer-events:none;border:0;transition:all .18s ease}.hzg-ret i{position:absolute;width:12px;height:12px;border:2px solid #5ee1ff}.hzg-ret i:nth-child(1){left:0;top:0;border-right:0;border-bottom:0}.hzg-ret i:nth-child(2){right:0;top:0;border-left:0;border-bottom:0}.hzg-ret i:nth-child(3){left:0;bottom:0;border-right:0;border-top:0}.hzg-ret i:nth-child(4){right:0;bottom:0;border-left:0;border-top:0}"+
 "@media(max-width:700px){.hzgtw{left:8px!important;right:8px;top:auto!important;bottom:8px;width:auto;max-height:55vh}}@media(prefers-reduced-motion:reduce){.hzg-ret{transition:none}}";
 function css(){if(document.getElementById("hzgtw-css"))return;var s=$("style");s.id="hzgtw-css";s.textContent=CSS;document.head.appendChild(s);}
 function pick(t){var n=t;while(n&&n.classList){for(var k in OBJ){if(n.classList.contains(k))return {k:k,n:n};}n=n.parentNode;if(n&&n.classList&&n.classList.contains("hzg")&&n===document.querySelector(".hzg"))break;}return null;}
 function reticle(n){if(!ret){ret=$("div","hzg-ret");for(var i=0;i<4;i++)ret.appendChild($("i"));document.body.appendChild(ret);}var r=n.getBoundingClientRect();ret.style.cssText="left:"+(r.left-4)+"px;top:"+(r.top-4)+"px;width:"+(r.width+8)+"px;height:"+(r.height+8)+"px;display:block";}
 function chg(){var c=0,g=G();(g.objects()||[]).forEach(function(id){if(DEFS&&DEFS[id]&&g.get(id)!==DEFS[id].default)c++;});return c;}
 function sugg(spec){var g=G(),o=[];
  if(g.get("slab.frost")<.4&&spec.c.some(function(c){return c[0]==="slab.frost";}))o.push("Frost is low: long replies may be hard to read. Try 0.5 or more.");
  if(g.get("slab.width")<340)o.push("Under 340 px the persona tab gets tight. Try 360.");
  if(Math.abs(g.get("slab.offx"))>300)o.push("Far from the corner it can cover the focus point. Try the lower-right default.");
  return o[0]||"";}
 function close(){if(el){el.remove();el=null;}if(ret)ret.style.display="none";cur=null;}
 function render(){if(!el||!cur)return;var g=G(),spec=OBJ[cur.k],n=chg();el.innerHTML="";
  var h=$("header");h.appendChild($("b",0,spec.l));h.appendChild($("span","st"+(n&&!locked?" d":""),locked?"Locked":n?"Draft · "+n:"No changes"));var x=$("button",0,"×");x.setAttribute("aria-label","Close");x.onclick=close;h.appendChild(x);el.appendChild(h);
  var sg=sugg(spec);if(sg)el.appendChild($("div","sg",sg));
  spec.c.forEach(function(c){var id=c[0],kind=c[1],d=DEFS&&DEFS[id],r=$("div","r");
   if(id==="note"){r.appendChild($("small",0,c[2]));el.appendChild(r);return;}
   if(!d)return;var v=g.get(id),lb=$("label");lb.appendChild($("span",0,d.label));
   if(kind==="sw"){var sw=$("div","sw");SW[c[2]].forEach(function(col){var b=$("button",v&&String(v).toLowerCase()===col.toLowerCase()?"on":"");b.style.background=col;b.setAttribute("aria-label",col);b.onclick=function(){hist.push([id,v]);g.set(id,col);render();};sw.appendChild(b);});r.appendChild(lb);r.appendChild(sw);}
   else if(kind==="txt"){r.appendChild(lb);var t=$("input");t.type="text";t.value=v;t.maxLength=40;t.oninput=function(){g.set(id,t.value);var s=el.querySelector(".st");};t.onchange=function(){render();};r.appendChild(t);}
   else{var iv=$("i",0,String(v));lb.appendChild(iv);var s=$("input");s.type="range";s.min=d.min;s.max=d.max;s.step=d.step;s.value=v;s.oninput=function(){g.set(id,+s.value);iv.textContent=s.value;reticle(cur.n);};s.onchange=render;r.appendChild(lb);r.appendChild(s);}
   if(g.get(id)!==d.default){var rs=$("button",0,"Reset");rs.style.marginTop="4px";rs.onclick=function(){g.reset(id);render();};r.appendChild(rs);}
   el.appendChild(r);});
  var f=$("footer"),un=$("button",0,"Undo");un.disabled=!hist.length&&0;un.onclick=function(){g.undo();render();};
  var mo=$("button",0,"Motion"),rA=$("button",0,"Reset all");
  mo.onclick=function(){cur.k="hzg-motion";render();};
  rA.onclick=function(){(g.objects()||[]).forEach(function(i){g.reset(i);});render();};
  var lk=$("button","pri",locked?"Locked":"Lock");lk.disabled=locked||!n;lk.onclick=function(e){if(!e.isTrusted)return;locked=true;try{localStorage.setItem(KEY,"1");}catch(_){}
   var o={};(g.objects()||[]).forEach(function(i){if(DEFS[i]&&g.get(i)!==DEFS[i].default)o[i]=g.get(i);});var j=JSON.stringify({id:"glasschat",values:o},null,1);try{navigator.clipboard.writeText(j);}catch(_){}render();};
  f.appendChild(un);f.appendChild(rA);f.appendChild(lk);el.appendChild(f);
  el.appendChild($("small",0,locked?"Locked on this device. The brain has no save route yet, so the file is unchanged; values are on your clipboard.":"Edits are drafts until 39 presses Lock."));}
 function openFor(t,x,y){css();defs().then(function(){var p=pick(t);if(!p)return;cur=p;locked=false;
  if(!el){el=$("div","hzgtw");el.setAttribute("role","dialog");["pointerdown","mousedown","wheel","dblclick","touchstart"].forEach(function(e){el.addEventListener(e,function(ev){ev.stopPropagation();},{passive:true});});document.body.appendChild(el);}
  var r=p.n.getBoundingClientRect(),left=r.left-316;if(left<8)left=Math.min(innerWidth-308,r.right+16);el.style.left=Math.max(8,left)+"px";el.style.top=Math.max(8,Math.min(innerHeight-340,r.top))+"px";
  reticle(p.n);render();});}
 document.addEventListener("dblclick",function(e){if(!e.target||!e.target.closest||!e.target.closest(".hzg"))return;if(e.target.closest(".hzgtw"))return;var p=pick(e.target);if(p){e.preventDefault();openFor(e.target,e.clientX,e.clientY);}},true);
 document.addEventListener("keydown",function(e){if(e.key==="Escape"&&el)close();});
 window.addEventListener("hz-glass-tweak",function(e){var d=e.detail||{},t=document.elementFromPoint(d.x||0,d.y||0);if(t)openFor(t,d.x,d.y);});
 /* voice and hand hook: set, undo, close, open. Never Lock. */
 try{window.__hamza=window.__hamza||{};window.__hamza.glassTweaks=function(p){p=p||{};var op=p.op||"open",g=G();
  if(op==="close"){close();return "closed";}if(op==="undo")return g&&g.undo()?"undone":"nothing to undo";
  if(op==="set"&&p.id)return g&&g.set(String(p.id),p.value)?(render(),"draft set"):"unknown value";
  if(op==="open"){var n=document.querySelector(".hzg-slab");if(n){openFor(n,0,0);return "opened";}return "chat not on screen";}return "unknown op";};}catch(_){}
 window.HZGTW={open:openFor,close:close};
})();
