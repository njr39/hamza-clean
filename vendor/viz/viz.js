/* HAMZA shared output renderer (28 Nov 2026, Banna). The ONE path that turns an agent reply into the visual document.
   Used by room.html, stage-2d.html and the main stage (src/js/32-ws-hud.js). Window API: HAMZA_VIZ. */
(function(){
  /* ---------- 27 Nov 2026 (39): outputs are visuals first. Charts, big numbers, flows, one idea per page, negative space. ---------- */
  var VIZ=(function(){
    var RT=/[\u0600-\u06FF]/;
    function e(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]})}
    function words(s,n){var w=String(s||"").trim().split(/\s+/);return w.slice(0,n).join(" ")+(w.length>n?"...":"")}
    function dir(s){return RT.test(s)?' dir="rtl"':""}
    function num(s){var m=String(s).replace(/,/g,"").match(/-?\d+(\.\d+)?/);return m?parseFloat(m[0]):NaN}
    function clean(s){return String(s||"").replace(/\*\*/g,"").replace(/\(?https?:\/\/\S+\)?/g,"").replace(/(^|\s)\*+|\*+(\s|$)/g,"$1$2").replace(/[,:;]\s*$/,"").trim()}
    /* parse: the reply line, the sections, and the VISUALS block (STAT | BAR | FLOW | COMPARE | DONUT | QUOTE) */
    function parse(raw){var t=String(raw||"").replace(/\r/g,""),imgs=[],srcs=[],viz=[];
      var cut=function(re){var i=t.search(re);return i};
      var iv=cut(/\n\s*VISUALS\s*:?\s*\n/i),mi=cut(/\n\s*IMAGES\s*:?\s*\n/i),ms=cut(/\n\s*SOURCES\s*:?\s*\n/i);
      var blocks=[iv,mi,ms].filter(function(x){return x>=0}).sort(function(a,b){return a-b});
      function block(i){if(i<0)return"";var nxt=blocks.filter(function(x){return x>i})[0];return t.slice(i,nxt==null?t.length:nxt)}
      block(iv).split("\n").slice(2).forEach(function(l){var p=l.split("|").map(function(x){return x.trim()});var k=(p[0]||"").toUpperCase();
        if(["STAT","BAR","FLOW","COMPARE","DONUT","QUOTE"].indexOf(k)>=0)viz.push({k:k,p:p.slice(1)})});
      imgs=(block(mi).match(/https?:\/\/[^\s)<>"\]]+/g)||[]).filter(function(u){return/\.(png|jpe?g|webp|gif)(\?|$)/i.test(u)}).slice(0,6);
      srcs=(block(ms).match(/https?:\/\/[^\s)<>"\]]+/g)||[]).slice(0,30);
      if(blocks.length)t=t.slice(0,blocks[0]);
      t=t.split("\n").filter(function(l){return!/^\s*(SIGNATURE|Receipt|Status|Confidence|Owner|Next owner|Open issues|Revision|Locked elements)\s*[:\-]/i.test(l)&&!/^\s*-{3,}\s*$/.test(l)}).join("\n");
      var parts=t.split(/\n\s*\n/),reply=clean((parts.shift()||"").replace(/^[#>*\-\s]+/,""));
      var head="",secs=[],cur=null;
      parts.join("\n\n").split("\n").forEach(function(l){var s=l.trim();if(!s)return;
        var h=s.match(/^#{1,4}\s+(.*)/)||(s.length<60&&/^[A-Z0-9 &'\-,]{4,}$/.test(s)?[0,s]:null)||s.match(/^\*\*([^*]{2,60})\*\*:?$/);
        if(h){var ti=clean(h[1].replace(/[#]+/g,""));cur={title:ti,items:[],rows:[]};secs.push(cur);return}
        if(!cur){cur={title:"",items:[],rows:[]};secs.push(cur)}
        if(/^\|/.test(s)){var c=s.split("|").map(function(x){return x.trim()}).filter(Boolean);if(c.length&&!/^:?-+:?$/.test(c[0]))cur.rows.push(c);return}
        var it=clean(s.replace(/^([-*•]|\d+[.)])\s*/,""));if(it)cur.items.push({b:/^([-*•]|\d+[.)])\s/.test(s),n:/^\d+[.)]\s/.test(s),t:it})});
      secs=secs.filter(function(x){return x.items.length||x.rows.length}).slice(0,10);
      head=reply.split(/[.!?]/)[0]||(secs[0]&&secs[0].title)||"";
      var hw=head.split(/,|;| - | but /)[0].split(/\s+/);head=hw.slice(0,6).join(" ")+(hw.length>6?"...":"");
      if(!viz.length)viz=derive(secs);
      return{reply:words(reply.split(/(?:[.!?])\s/)[0],18),head:head,secs:secs,viz:viz,imgs:imgs,srcs:srcs}}
    /* when an agent sent no VISUALS block: chart what the text already holds */
    function derive(secs){var out=[],stats=[];
      secs.forEach(function(s){var bars=[];
        s.rows.slice(1).forEach(function(r){if(r.length>=2&&!isNaN(num(r[r.length-1])))bars.push([r[0],num(r[r.length-1])])});
        s.items.forEach(function(it){var m=it.t.match(/^(.{2,40}?)\s*[:\-–]\s*(-?[\d.,]+\s*(%|k|m|million|bn|billion|x)?)\b/i);
          if(m){bars.push([m[1],num(m[2]),m[2]]);return}
          var n=it.t.match(/(-?[\d][\d.,]*\s*(%|k|K|m|M|million|bn|billion|x|EGP|SAR|USD|days|weeks)?)/);
          if(n&&/\d{2,}|%/.test(n[0])&&stats.length<6)stats.push([n[0].trim(),words(it.t.replace(n[0],"").replace(/^[\s,:\-–]+/,""),8)])});
        var steps=s.items.filter(function(x){return x.b}).map(function(x){return words(x.t.split(/[:.]/)[0],4)});
        if(bars.length>=2){out.push({k:"BARS",p:bars.slice(0,8),title:s.title});s.used=true}
        if(/step|process|flow|journey|timeline|phase|plan|how/i.test(s.title)&&steps.length>=3){out.push({k:"FLOW",p:steps.slice(0,6),title:s.title});s.used=true}});
      if(stats.length)for(var i=0;i<stats.length;i+=3)out.unshift({k:"STATS",p:stats.slice(i,i+3)});
      return out}
    function group(viz){var out=[],stats=[],bars=[];viz.forEach(function(v){if(v.k==="STAT")stats.push(v.p);else if(v.k==="BAR")bars.push([v.p[0],num(v.p[1]),v.p[1]]);else out.push(v)});
      for(var i=0;i<stats.length;i+=3)out.unshift({k:"STATS",p:stats.slice(i,i+3)});if(bars.length)out.unshift({k:"BARS",p:bars});return out}
    /* 28 Nov 2026 (39): pages are full, not empty. Charts, numbers and insights share a page (a weight budget per page),
       the cover carries the key numbers and the top insights, text never shrinks below reading size. */
    function frame(cls,st,M,body,i,n,label){return'<article class="vp '+cls+'" style="'+st+'"><div class="band"></div><div class="mf">'+(M.face?'<img alt="" src="'+e(M.face)+'">':"")+e(M.name)+'</div>'+body+'<div class="foot"><span>'+e(label||M.name+" · "+M.code)+'</span><span>'+String(i).padStart(2,"0")+"/"+String(n).padStart(2,"0")+'</span></div></article>'}
    function vizPage(v){var p=v.p,h="";
      if(v.k==="STATS")h='<div class="vstats n'+Math.min(3,p.length)+'">'+p.map(function(s){return'<div class="vs"><b'+dir(s[0])+'>'+e(s[0])+'</b><span'+dir(s[1]||"")+'>'+e(words(s[1]||"",9))+'</span></div>'}).join("")+'</div>';
      else if(v.k==="BARS"){var mx=Math.max.apply(null,p.map(function(b){return Math.abs(b[1])||0}).concat([1]));
        h='<div class="vbars">'+p.slice(0,8).map(function(b){var w=Math.max(4,Math.round(Math.abs(b[1])/mx*100));return'<div class="vb"><span class="l"'+dir(b[0])+'>'+e(words(b[0],5))+'</span><b>'+e(b[2]||b[1])+'</b><span class="t"><i style="width:'+w+'%"></i></span></div>'}).join("")+'</div>'}
      else if(v.k==="FLOW")h='<div class="vflow"'+dir(p.join(" "))+'>'+p.slice(0,6).map(function(s,i){return'<div class="vf"><i>'+String(i+1).padStart(2,"0")+'</i><span'+dir(s)+'>'+e(words(s,10))+'</span></div>'}).join("")+'</div>';
      else if(v.k==="COMPARE")h='<div class="vcmp"><div><b'+dir(p[0]||"")+'>'+e(words(p[0],3))+'</b><span'+dir(p[1]||"")+'>'+e(words(p[1],16))+'</span></div><div><b'+dir(p[2]||"")+'>'+e(words(p[2],3))+'</b><span'+dir(p[3]||"")+'>'+e(words(p[3],16))+'</span></div></div>';
      else if(v.k==="DONUT"){var pc=Math.max(0,Math.min(100,num(p[0])||0)),C=2*Math.PI*42;
        h='<div class="vdonut"><div class="dw"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="rgba(29,29,27,.08)" stroke-width="10"/><circle cx="50" cy="50" r="42" fill="none" stroke="var(--mark)" stroke-width="10" stroke-linecap="round" stroke-dasharray="'+(C*pc/100).toFixed(1)+" "+C.toFixed(1)+'" transform="rotate(-90 50 50)"/></svg><b>'+e(Math.round(pc))+'%</b></div><span'+dir(p[1]||"")+'>'+e(words(p[1]||"",14))+'</span></div>'}
      else if(v.k==="QUOTE")h='<div class="vquote"'+dir(p[0]||"")+'>'+e(words(p[0],18))+'</div>';
      return h}
    /* weights are the block's height in px on a 540x960 page (content area ~830px), measured in Chrome */
    function lines(t,per){return Math.max(1,Math.ceil(String(t||"").length/per))}
    function weight(b){var h=b.title?46:0;
      if(b.k==="TEXT")return h+b.items.reduce(function(a,x){return a+lines(x,48)*25+12},0);
      if(b.k==="INS")return h+b.items.reduce(function(a,x){return a+lines(x,44)*25+13},0);
      if(b.k==="STATS")return h+(b.p.length===1?150:130);
      if(b.k==="BARS")return h+46*Math.min(8,b.p.length);
      if(b.k==="FLOW")return h+54*Math.min(6,b.p.length);
      if(b.k==="COMPARE")return h+60+Math.max(lines(b.p[1],22),lines(b.p[3],22))*21;
      if(b.k==="DONUT")return h+230;if(b.k==="QUOTE")return h+lines(b.p[0],20)*36;if(b.k==="GAL")return 520;return h+150}
    function blockHTML(b){var t=b.title?'<h2'+dir(b.title)+'>'+e(words(b.title,7))+'</h2>':"";
      if(b.k==="TEXT")return t+'<div class="vtxt">'+b.items.map(function(x){return'<p'+dir(x)+'>'+e(x)+'</p>'}).join("")+'</div>';
      if(b.k==="INS")return t+'<ol class="vins">'+b.items.map(function(x,i){return'<li'+dir(x)+'><i>'+String(i+1).padStart(2,"0")+'</i><span>'+e(x)+'</span></li>'}).join("")+'</ol>';
      if(b.k==="GAL")return'<div class="gal">'+b.p.map(function(u){return'<img alt="" onerror="this.remove()" src="'+e(u)+'">'}).join("")+'</div>';
      return t+vizPage(b)}
    function html(raw,M){var k=parse(raw),viz=group(k.viz),st="--c:"+M.col+";--ink:"+M.ink+";--mark:"+M.mark,blocks=[];
      /* insights: the lead line of every bullet the agent wrote, five at most */
      var ins=[];k.secs.forEach(function(s){s.items.forEach(function(x){if(x.b&&!x.n&&ins.length<5)ins.push(words(x.t.split(/(?:[.!?])\s/)[0],22))})});
      var stats=viz.filter(function(v){return v.k==="STATS"}),coverStats=stats.length?stats.shift().p.slice(0,3):[];
      if(ins.length>=2)blocks.push({k:"INS",title:RT.test(ins.join(""))?"أهم النقاط":"Key insights",items:ins});
      viz.forEach(function(v){if(v.k!=="STATS"||stats.indexOf(v)>=0)blocks.push(v)});
      k.secs.forEach(function(s){if(s.used)return;var its=s.items.filter(function(x){return!x.b||ins.indexOf(words(x.t.split(/(?:[.!?])\s/)[0],22))<0}).slice(0,6).map(function(x){return words(x.t,34)});
        var stp=s.items.filter(function(x){return x.b}).map(function(x){return words(x.t.replace(/[:\-–]\s+/," · "),10)});
        if(/step|process|flow|journey|timeline|phase|plan|how|runs|roadmap|خطوات|مراحل|خطة|تنفيذ|رحلة/i.test(s.title||"")&&stp.length>=3&&!blocks.some(function(b){return b.k==="FLOW"})){blocks.push({k:"FLOW",title:s.title,p:stp.slice(0,6)});return}
        if(its.length)blocks.push({k:"TEXT",title:s.title||"",items:its})});
      if(k.imgs.length)blocks.push({k:"GAL",p:k.imgs.slice(0,4)});
      /* pack: a page takes blocks until it is full (budget 9.5), so no page is left with one number on it */
      var pages=[],cur=[],used=0,B=880,G=56;blocks.forEach(function(b){var w=Math.min(B,weight(b));if(cur.length&&used+G+w>B){pages.push(cur);cur=[];used=0}used+=(cur.length?G:0)+w;cur.push(b)});if(cur.length)pages.push(cur);
      var n=pages.length+1,strip=coverStats.length?'<div class="cstats">'+coverStats.map(function(s){return'<div><b'+dir(s[0])+'>'+e(s[0])+'</b><span'+dir(s[1]||"")+'>'+e(words(s[1]||"",6))+'</span></div>'}).join("")+'</div>':"";
      var h='<article class="vp cover" style="'+st+'"><div class="lg"><span>NOJARA</span><span>HAMZA</span></div><div class="mid">'+(M.face?'<img class="face" alt="" src="'+e(M.face)+'">':"")+'<div class="k">'+e(M.name)+' · '+e(M.role||"")+'</div><h1'+dir(k.head)+'>'+e(k.head)+'</h1><div class="rule"></div>'+(k.reply&&k.reply.toLowerCase().indexOf(k.head.replace(/\.\.\.$/,"").toLowerCase())!==0?'<div class="task"'+dir(k.reply)+'>'+e(k.reply)+'</div>':"")+strip+'</div><div class="foot"><span>'+e(M.name)+" · "+e(M.code)+'</span><span>01/'+String(n).padStart(2,"0")+'</span></div></article>';
      pages.forEach(function(pg,i){h+=frame("sec",st,M,'<div class="vbody">'+pg.map(function(b){return'<section class="blk k-'+b.k.toLowerCase()+'">'+blockHTML(b)+'</section>'}).join("")+'</div>',i+2,n,i===pages.length-1&&k.srcs.length?k.srcs.length+" sources on file":null)});
      return{html:h,pages:n,head:k.head,reply:k.reply,model:k}}
    /* fit: after the pages are on screen (or in the print document), measure them. Blocks that fit are pulled up to the
       page before, a page that overflows pushes its last block down, empty pages go, and the page numbers are redone. */
    function fit(root){if(!root||!root.querySelectorAll)return;var secs=function(){return[].slice.call(root.querySelectorAll(".vp.sec"))};
      var over=function(b){return b.scrollHeight>b.clientHeight+1},body=function(p){return p.querySelector(".vbody")};
      for(var guard=0;guard<200;guard++){var ps=secs(),moved=false;
        for(var i=0;i<ps.length&&!moved;i++){var b=body(ps[i]);
          if(over(b)&&b.children.length>1){var last=b.lastElementChild,nx=ps[i+1];if(!nx){nx=ps[i].cloneNode(true);body(nx).innerHTML="";ps[i].parentNode.insertBefore(nx,ps[i].nextSibling)}
            body(nx).insertBefore(last,body(nx).firstChild);moved=true;break}
          var n=ps[i+1];if(!n)continue;var f=body(n).firstElementChild;if(!f)continue;
          b.appendChild(f);if(over(b)){body(n).insertBefore(f,body(n).firstChild)}else{if(!body(n).children.length)n.remove();moved=true}}
        if(!moved)break}
      var all=[].slice.call(root.querySelectorAll(".vp")),N=all.length;all.forEach(function(p,j){var sp=p.querySelectorAll(".foot span");if(sp.length>1)sp[sp.length-1].textContent=String(j+1).padStart(2,"0")+"/"+String(N).padStart(2,"0")});
      return N}
    return{parse:parse,html:html,words:words,fit:fit}})();

  /* ---------- shared UI layer: personas, card, document overlay, PDF ---------- */
  var BASE=(function(){try{var s=document.currentScript&&document.currentScript.src;if(s)return s.replace(/[^\/]*$/,"");}catch(_){}return location.origin+"/vendor/viz/"})();
  var ASSET=BASE.replace(/vendor\/viz\/$/,"");   // site root, with a trailing slash
  var PERS={},REG={},cssText="",seq=0;
  var lum=function(h){var n=parseInt(h.slice(1),16),c=[n>>16,(n>>8)&255,n&255].map(function(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*c[0]+.7152*c[1]+.0722*c[2]};
  var mix=function(h,t){var n=parseInt(h.slice(1),16);return"#"+[16,8,0].map(function(s){return Math.round(((n>>s)&255)*(1-t)+29*t).toString(16).padStart(2,"0")}).join("")};
  function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]})}
  function hhmm(t){var d=new Date(t||Date.now());return(d.getHours()<10?"0":"")+d.getHours()+":"+(d.getMinutes()<10?"0":"")+d.getMinutes()}
  function addPersonas(list){(list||[]).forEach(function(p){if(p&&p.code)PERS[p.code]=p})}
  function meta(code,over){var p=PERS[code]||{},c=/^#[0-9a-f]{6}$/i.test(p.color||"")?p.color:"#9fb3c2",m={code:code,name:p.name||code,role:p.role||"",face:p.face?(ASSET+p.face.replace(/^\//,"")):"",col:c,
      ink:lum(c)>.32?"#1D1D1B":"#FFFFFF",mark:lum(c)>.25?mix(c,.45):c};if(over)for(var k in over)if(over[k]!=null)m[k]=over[k];return m}
  var ready=(function(){
    if(window.PERS_INLINE)addPersonas(window.PERS_INLINE);
    var a=fetch(ASSET+"assets/agents/personas.json").then(function(r){return r.json()}).then(function(j){addPersonas(j.agents)}).catch(function(){});
    var b=fetch(BASE+"viz.css").then(function(r){return r.text()}).then(function(t){cssText=t}).catch(function(){});
    return Promise.all([a,b])})();
  function need(){if(document.getElementById("hzv-css-link"))return;var l=document.createElement("link");l.id="hzv-css-link";l.rel="stylesheet";l.href=BASE+"viz.css";document.head.appendChild(l)}
  /* the card: a short cover with the headline and up to three points. Click opens the full pages. */
  function cardHTML(raw,code,o){o=o||{};need();var m=meta(code,o.meta),k=VIZ.parse(raw),pts=[];
    k.secs.forEach(function(s){if(pts.length<3){var x=s.title||(s.items[0]&&s.items[0].t);if(x)pts.push(x)}});
    var key="v"+(++seq);REG[key]={raw:raw,code:code,pdf:o.pdf||"",meta:o.meta};
    var pages=VIZ.html(raw,m).pages;
    return'<button class="hzv-card" type="button" data-hzv="'+key+'" style="--c:'+m.col+';--ink:'+m.ink+';--mark:'+m.mark+'"><div class="cv" style="background:'+m.col+'">'+(m.face?'<img alt="" src="'+esc(m.face)+'">':"")+
      '<div><div class="k">'+esc(m.name)+' · '+pages+' pages</div><h4'+(/[؀-ۿ]/.test(k.head)?' dir="rtl"':"")+'>'+esc(k.head)+'</h4></div></div>'+
      (k.imgs.length?'<div class="imgs">'+k.imgs.slice(0,3).map(function(u){return'<img alt="" loading="lazy" onerror="this.remove()" src="'+esc(u)+'">'}).join("")+'</div>':"")+
      '<div class="bd">'+pts.map(function(p){return'<div class="row"><i></i><span>'+esc(p.length>90?p.slice(0,88)+"...":p)+'</span></div>'}).join("")+'</div><div class="ft"><span>Open</span><span>'+hhmm(o.at)+'</span></div></button>'}
  /* a whole agent reply as it appears in a chat: the human first line, then the card. Same on every surface. */
  function replyHTML(raw,code,o){var k=VIZ.parse(raw);return(k.reply?'<p class="hzv-line"'+(/[؀-ۿ]/.test(k.reply)?' dir="rtl"':"")+'>'+esc(k.reply)+'</p>':"")+cardHTML(raw,code,o)}
  function overlay(){var d=document.getElementById("hzv-doc");if(d)return d;need();d=document.createElement("section");d.id="hzv-doc";d.setAttribute("role","dialog");d.setAttribute("aria-label","Document");
    d.innerHTML='<div class="bar"><button class="hzv-btn p" data-a="pdf" type="button">Save as PDF</button><a class="hzv-btn" data-a="real" target="_blank" rel="noopener" style="display:none">Studio PDF</a><button class="hzv-btn" data-a="x" type="button">Close</button></div><div id="hzv-pages"></div>';
    d.addEventListener("click",function(e){var b=e.target.closest("[data-a]");if(!b)return;if(b.getAttribute("data-a")==="x")close();if(b.getAttribute("data-a")==="pdf")print(document.getElementById("hzv-pages").innerHTML,"HAMZA")});
    document.body.appendChild(d);return d}
  function close(){var d=document.getElementById("hzv-doc");if(d)d.classList.remove("open")}
  function open(raw,code,o){o=o||{};var d=overlay(),m=meta(code,o.meta),pg=document.getElementById("hzv-pages");pg.innerHTML=VIZ.html(raw,m).html;
    var real=d.querySelector('[data-a="real"]');real.style.display=o.pdf?"inline-flex":"none";if(o.pdf)real.href=o.pdf;d.classList.add("open");d.scrollTop=0;
    VIZ.fit(pg);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){VIZ.fit(pg)})}
  /* clean PDF: the designed pages alone, one 9:16 page each, printed from their own document */
  function print(pagesHTML,title){var base=ASSET,css=cssText||"";
    var doc='<!doctype html><html><head><meta charset="utf-8"><title>'+String(title||"HAMZA").replace(/</g,"")+'</title><base href="'+base+'"><style>'+
      '@font-face{font-family:Vonca;src:url("assets/fonts/Vonca-Bold.otf");font-weight:700}@font-face{font-family:Inter;src:url("assets/fonts/Inter-Variable-latin.woff2");font-weight:100 900}'+
      '@font-face{font-family:Cairo;src:url("assets/fonts/Cairo-Arabic-400.woff2")}@font-face{font-family:JBM;src:url("assets/fonts/JetBrainsMono-Regular.ttf")}'+
      ':root{--ui:Inter,Cairo,system-ui,sans-serif;--mono:JBM,ui-monospace,Menlo,monospace}@page{size:540px 960px;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff;font-family:var(--ui)}'+
      css.replace(/url\("\.\.\/\.\.\/assets\//g,'url("assets/')+'.vp{width:540px!important;height:960px!important;aspect-ratio:auto!important;border-radius:0!important;box-shadow:none!important;break-after:page;page-break-after:always;-webkit-print-color-adjust:exact;print-color-adjust:exact}.vp:last-child{break-after:auto}.vb .t i{animation:none!important}'+
      '</style></head><body>'+pagesHTML+'</body></html>';
    var f=document.createElement("iframe");f.style.cssText="position:fixed;right:0;bottom:0;width:540px;height:960px;border:0;opacity:0;pointer-events:none";document.body.appendChild(f);
    var d=f.contentDocument;d.open();d.write(doc);d.close();
    var go=function(){try{(f.contentDocument.fonts&&f.contentDocument.fonts.ready||Promise.resolve()).then(function(){try{VIZ.fit(f.contentDocument.body)}catch(x){}setTimeout(function(){f.contentWindow.focus();f.contentWindow.print();setTimeout(function(){f.remove()},2000)},250)})}catch(e){f.contentWindow.print()}};
    if(d.readyState==="complete")go();else f.onload=go}
  document.addEventListener("click",function(e){var c=e.target.closest&&e.target.closest("[data-hzv]");if(!c)return;var r=REG[c.getAttribute("data-hzv")];if(r){e.preventDefault();open(r.raw,r.code,{pdf:r.pdf,meta:r.meta})}});
  document.addEventListener("keydown",function(e){if(e.key==="Escape")close()});
  window.HAMZA_VIZ={VIZ:VIZ,parse:VIZ.parse,html:VIZ.html,fit:VIZ.fit,meta:meta,addPersonas:addPersonas,cardHTML:cardHTML,replyHTML:replyHTML,open:open,close:close,print:print,ready:ready,need:need};
})();
