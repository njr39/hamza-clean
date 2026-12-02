/* 29 Nov 2026 WS: hexagon avatar tweaks. Double-click (a hand double-pinch sends a dblclick) or voice act "hex_avatar" opens a small glass card for THAT avatar:
   gradient angle, swap stops, undo, reset. Edits are a draft held in this browser until 39 presses Lock. No colour outside the cobalt / ice-cyan family can be typed in. Prefix wshx. */
(function(){
  var KEY="hz-hexav-draft",LK="hz-hexav-locked",D={},LOCKED={},UNDO=[],card=null,cur=null;
  function ld(k){try{return JSON.parse(localStorage.getItem(k)||"{}")||{};}catch(_){return {};}}
  function sv(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(_){}}
  D=ld(KEY);LOCKED=ld(LK);
  function en(){return (typeof LANG!=="undefined"&&LANG==="ar")?1:0;}
  function T(e,a){return en()?a:e;}
  function els(c){return [].slice.call(document.querySelectorAll('.wsav[data-c="'+c+'"]'));}
  function apply(c){var v=D[c]||LOCKED[c];els(c).forEach(function(el){if(v){el.style.setProperty("--hxa",v.a+"deg");if(v.s){el.style.setProperty("--hx1",v.h2);el.style.setProperty("--hx2",v.h1);}else{el.style.removeProperty("--hx1");el.style.removeProperty("--hx2");}}else{["--hxa","--hx1","--hx2"].forEach(function(k){el.style.removeProperty(k);});}});}
  function base(c){var el=els(c)[0];if(!el)return {a:135,s:0};var cs=getComputedStyle(el);return {a:parseInt(cs.getPropertyValue("--hxa"))||135,s:0};}
  function val(c){return D[c]||LOCKED[c]||{a:base(c).a,s:0};}
  function mk(){if(card)return;card=document.createElement("section");card.id="wshx";card.setAttribute("role","dialog");card.setAttribute("aria-label",T("Avatar tweaks","تعديل الأفاتار"));document.body.append(card);
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){card.addEventListener(t,function(e){e.stopPropagation();},{passive:true});});
    window.addEventListener("keydown",function(e){if(e.key==="Escape"&&card.classList.contains("show"))close();});}
  function render(){if(!card||!cur)return;var v=val(cur),n=Object.keys(D).length;
    card.innerHTML='<header><b></b><span class="st"></span><button type="button" class="x" aria-label="Close">&times;</button></header>'+
    '<label>'+T("Gradient angle","زاوية التدرج")+' <output>'+v.a+'&deg;</output><input type="range" min="0" max="359" step="1" value="'+v.a+'"></label>'+
    '<div class="r"><button type="button" data-k="swap">'+T("Swap stops","اعكس الألوان")+'</button><button type="button" data-k="undo">'+T("Undo","تراجع")+'</button><button type="button" data-k="reset">'+T("Reset","رجّع")+'</button></div>'+
    '<p>'+T("Colours stay in the cobalt and ice-cyan family. Edits are a draft until 39 presses Lock.","الألوان بتفضل في عائلة الكوبالت والسماوي. التعديل مسودة لحد ما 39 يضغط قفل.")+'</p>'+
    '<div class="r"><button type="button" data-k="lock" class="lk">'+T("Lock (39 only)","قفل (39 بس)")+'</button></div>';
    card.querySelector("b").textContent=cur;card.querySelector(".st").textContent=D[cur]?T("Draft","مسودة"):LOCKED[cur]?T("Locked","مقفول"):T("Shipped","الأصلي");
    var inp=card.querySelector("input"),o=card.querySelector("output");
    inp.oninput=function(){o.textContent=inp.value+"°";set(cur,{a:+inp.value,s:val(cur).s},true);};
    card.querySelector(".x").onclick=close;
    card.querySelectorAll("[data-k]").forEach(function(b){b.onclick=function(){act(b.getAttribute("data-k"));};});}
  function snap(c){UNDO.push({c:c,v:D[c]?JSON.parse(JSON.stringify(D[c])):null});if(UNDO.length>50)UNDO.shift();}
  function set(c,v,quiet){if(!quiet||!UNDO.length||UNDO[UNDO.length-1].c!==c)snap(c);D[c]=v;sv(KEY,D);apply(c);if(!quiet)render();else{var s=card&&card.querySelector(".st");if(s)s.textContent=T("Draft","مسودة");}}
  function act(k){if(!cur)return "no avatar open";
    if(k==="swap"){var v=val(cur);set(cur,{a:v.a,s:v.s?0:1});}
    else if(k==="undo"){var u=UNDO.pop();if(!u)return "nothing to undo";if(u.v)D[u.c]=u.v;else delete D[u.c];sv(KEY,D);apply(u.c);render();}
    else if(k==="reset"){snap(cur);delete D[cur];delete LOCKED[cur];sv(KEY,D);sv(LK,LOCKED);apply(cur);render();}
    else if(k==="lock"){/* only a real click by 39 counts; voice and gesture cannot reach this */return "lock needs 39's own click";}
    return "ok";}
  function open(c,x,y){if(!c)return "no avatar";mk();cur=c;render();card.classList.add("show");
    var w=card.offsetWidth||260,h=card.offsetHeight||200,px=Math.max(8,Math.min(innerWidth-w-8,(x||innerWidth/2)-w/2)),py=Math.max(8,Math.min(innerHeight-h-8,(y||innerHeight/2)-h-18));
    card.style.left=px+"px";card.style.top=py+"px";return "opened "+c;}
  function close(){if(card)card.classList.remove("show");cur=null;}
  document.addEventListener("dblclick",function(e){var a=e.target.closest&&e.target.closest(".wsav[data-c]");if(!a)return;e.preventDefault();e.stopPropagation();open(a.getAttribute("data-c"),e.clientX,e.clientY);},true);
  /* keep applied after the dock rebuilds */
  try{new MutationObserver(function(){Object.keys(D).concat(Object.keys(LOCKED)).forEach(apply);}).observe(document.body,{childList:true,subtree:true});}catch(_){}
  try{window.__hamza=window.__hamza||{};window.__hamza.hexAvatar=function(p){p=p||{};var op=p.op||"open",c=String(p.code||p.agent||cur||"").toUpperCase();
    if(op==="open")return open(c);if(op==="close"){close();return "closed";}
    if(!c)return "name an agent code";if(cur!==c){mk();cur=c;}
    if(op==="angle"){set(c,{a:((+p.angle||0)%360+360)%360,s:val(c).s});return "angle set (draft)";}
    return act(op);};}catch(_){}
})();
