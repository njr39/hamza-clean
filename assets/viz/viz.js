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
        var it=clean(s.replace(/^([-*•]|\d+[.)])\s*/,""));if(it)cur.items.push({b:/^([-*•]|\d+[.)])\s/.test(s),t:it})});
      secs=secs.filter(function(x){return x.items.length||x.rows.length}).slice(0,10);
      head=reply.split(/[.!?]/)[0]||(secs[0]&&secs[0].title)||"";
      var hw=head.split(/,|;| - | but /)[0].split(/\s+/);head=hw.slice(0,6).join(" ")+(hw.length>6?"...":"");
      if(!viz.length)viz=derive(secs);
      return{reply:words(reply.split(/(?<=[.!?])\s/)[0],18),head:head,secs:secs,viz:viz,imgs:imgs,srcs:srcs}}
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
    /* pages */
    function frame(cls,st,M,body,i,n,label){return'<article class="vp '+cls+'" style="'+st+'"><div class="band"></div><div class="mf">'+(M.face?'<img alt="" src="'+e(M.face)+'">':"")+e(M.name)+'</div>'+body+'<div class="foot"><span>'+e(label||M.name+" · "+M.code)+'</span><span>'+String(i).padStart(2,"0")+"/"+String(n).padStart(2,"0")+'</span></div></article>'}
    function vizPage(v){var p=v.p,h="";
      if(v.k==="STATS")h='<div class="vstats">'+p.map(function(s){return'<div class="vs"><b'+dir(s[0])+'>'+e(s[0])+'</b><span'+dir(s[1]||"")+'>'+e(words(s[1]||"",8))+'</span></div>'}).join("")+'</div>';
      else if(v.k==="BARS"){var mx=Math.max.apply(null,p.map(function(b){return Math.abs(b[1])||0}).concat([1]));
        h='<div class="vbars">'+p.slice(0,8).map(function(b){var w=Math.max(4,Math.round(Math.abs(b[1])/mx*100));return'<div class="vb"><span class="l"'+dir(b[0])+'>'+e(words(b[0],4))+'</span><span class="t"><i style="width:'+w+'%"></i></span><b>'+e(b[2]||b[1])+'</b></div>'}).join("")+'</div>'}
      else if(v.k==="FLOW")h='<div class="vflow">'+p.slice(0,6).map(function(s,i){return'<div class="vf"><i>'+String(i+1).padStart(2,"0")+'</i><span'+dir(s)+'>'+e(words(s,5))+'</span></div>'}).join("")+'</div>';
      else if(v.k==="COMPARE")h='<div class="vcmp"><div><b'+dir(p[0]||"")+'>'+e(words(p[0],3))+'</b><span'+dir(p[1]||"")+'>'+e(words(p[1],14))+'</span></div><div><b'+dir(p[2]||"")+'>'+e(words(p[2],3))+'</b><span'+dir(p[3]||"")+'>'+e(words(p[3],14))+'</span></div></div>';
      else if(v.k==="DONUT"){var pc=Math.max(0,Math.min(100,num(p[0])||0)),C=2*Math.PI*42;
        h='<div class="vdonut"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="rgba(29,29,27,.08)" stroke-width="10"/><circle cx="50" cy="50" r="42" fill="none" stroke="var(--mark)" stroke-width="10" stroke-linecap="round" stroke-dasharray="'+(C*pc/100).toFixed(1)+" "+C.toFixed(1)+'" transform="rotate(-90 50 50)"/></svg><b>'+e(Math.round(pc))+'%</b><span'+dir(p[1]||"")+'>'+e(words(p[1]||"",10))+'</span></div>'}
      else if(v.k==="QUOTE")h='<div class="vquote"'+dir(p[0]||"")+'>'+e(words(p[0],16))+'</div>';
      return h}
    function html(raw,M){var k=parse(raw),pages=group(k.viz),st="--c:"+M.col+";--ink:"+M.ink+";--mark:"+M.mark,list=[];
      pages.forEach(function(v){var b=vizPage(v);if(b)list.push({b:(v.title?'<h2'+dir(v.title)+'>'+e(words(v.title,6))+'</h2>':"")+b})});
      k.secs.forEach(function(s){var its=s.items.slice(0,3),body;
        if(!its.length||s.used)return;
        body='<h2'+dir(s.title)+'>'+e(words(s.title||k.head,6))+'</h2><div class="vtxt">'+its.map(function(x){return'<p'+dir(x.t)+'>'+e(words(x.t,14))+'</p>'}).join("")+'</div>';
        list.push({b:body})});
      if(k.imgs.length)list.push({b:'<div class="gal">'+k.imgs.slice(0,4).map(function(u){return'<img alt="" onerror="this.remove()" src="'+e(u)+'">'}).join("")+'</div>'});
      var n=list.length+1,h='<article class="vp cover" style="'+st+'"><div class="lg"><span>NOJARA</span><span>HAMZA</span></div><div class="mid">'+(M.face?'<img class="face" alt="" src="'+e(M.face)+'">':"")+'<div class="k">'+e(M.name)+' · '+e(M.role||"")+'</div><h1'+dir(k.head)+'>'+e(k.head)+'</h1><div class="rule"></div>'+(k.reply&&k.reply.toLowerCase().indexOf(k.head.replace(/\.\.\.$/,"").toLowerCase())!==0?'<div class="task"'+dir(k.reply)+'>'+e(k.reply)+'</div>':"")+'</div><div class="foot"><span>'+e(M.name)+" · "+e(M.code)+'</span><span>01/'+String(n).padStart(2,"0")+'</span></div></article>';
      list.forEach(function(x,i){h+=frame("sec",st,M,'<div class="vbody">'+x.b+'</div>',i+2,n,i===list.length-1&&k.srcs.length?k.srcs.length+" sources on file":null)});
      return{html:h,pages:n,head:k.head,reply:k.reply,model:k}}
    return{parse:parse,html:html,words:words}})();
