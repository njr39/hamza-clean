  /* ================= v1.62 STAGE CAPTIONS (25 Nov 2026, Tarek's order) =================
     Poster captions on the main stage for two voices: 39 and Hamza. Same engine as the Pitch Studio page (HZCaptions, below).
     Hamza: every final line he says is shown as a caption, word after word at his speaking pace, and it stops when he is interrupted.
       In a voice call his words are not printed in the chat box (the widget already keeps call lines out of it), so the caption is where they are read.
     39: with Camera mode on and no call running, the browser's speech recognition captions his voice live. In a call the caption comes from the call's own
       transcript of his turn (it arrives when he finishes the sentence); on a computer the live recognition also runs during the call and is muted while Hamza speaks.
     Placement (26 Nov 2026, Tarek's order): centred on the screen, in the lower part, just above the command bar and the safe area, clear of the Call Hamza button.
       Format: two lines at a time, each line 2 to 3 words, centre-aligned; longer speech pages through two lines at a time, no word dropped or changed. Colour: light type on a dark picture, dark type on a bright one, read from the stage picture behind the words.
     Off switch: window.__hamza.captions(false) or stage_show {action:"captions", on:false}. The choice is kept on this device. Nothing else changes. */
  /* HZCaptions (25 Nov 2026): poster captions for 39 and for Hamza. Big type straight on the picture, no box: two short lines, the first set left and the
     second set right (a stagger), the newest word inside a pale selection box, key words in italics. Words land one after another.
     It picks its own place (the free band with the least on it) and its own colour (light type on a dark picture, dark type on a bright one). */
  function HZCaptions(o){
   var layer=o.layer,box=null,bar=null,rows=[],page0={},lastN={},shown=null,silT=0,dirty=false,lastSample=0,tiny=null,
    S={on:false,ar:false,light:false,x:0,y:0,w:0,h:0,fs:0,fill:0,who:"",whoKey:"",rows:rows};
   function sizes(n,known){   // line sizes for n words: 3 a line; when the whole text is known, a lone last word is avoided (3,3,1 becomes 3,2,2)
    if(n<=3)return [Math.max(0,n)];var f=Math.floor(n/3),r=n%3,a=[],i;if(!known||r!==1){for(i=0;i<f;i++)a.push(3);if(r)a.push(r);return a;}
    for(i=0;i<f-1;i++)a.push(3);a.push(2,2);return a;}
   function pageAt(n,total){var z=sizes(total!=null&&total>=n?total:n,total!=null&&total>=n),st=[],c=0,i;for(i=0;i<z.length;i+=2){st.push({p0:c,rows:z.slice(i,i+2)});c+=z[i]+(z[i+1]||0);}
    var pg=st[st.length-1];for(i=0;i<st.length;i++){if(n-1<st[i].p0+st[i].rows[0]+(st[i].rows[1]||0)){pg=st[i];break;}}return pg;}
   if(!document.getElementById("hzc-css")){var st=document.createElement("style");st.id="hzc-css";st.textContent=
    ".hzc-layer{position:fixed;inset:0;z-index:"+(o.z||31)+";pointer-events:none;transition:opacity .35s}.hzc-layer.idle{opacity:0}"+
    ".hzc{position:absolute;left:0;top:0;display:inline-block;--cap:#eef4f7;--capsh:0 3px 26px rgba(5,9,14,.62),0 1px 2px rgba(5,9,14,.5);--box:#b4ddff;--boxink:#05090E;--hit:#ffb454;color:var(--cap);text-shadow:var(--capsh);"+
     "font:800 clamp(26px,4.2vw,64px)/.98 "+(o.font||"sans-serif")+";letter-spacing:-.02em;text-transform:uppercase;transition:color .3s}"+
    ".hzc.onlight{--cap:#05090E;--capsh:0 1px 14px rgba(238,244,247,.5);--box:#142632;--boxink:#eef4f7;--hit:#3a6fb0}"+
    ".hzc.ar{font-family:"+(o.fontAr||"sans-serif")+";font-weight:700;letter-spacing:0;text-transform:none;line-height:1.28}"+
    ".hzc-who{display:flex;align-items:center;gap:.7em;justify-content:center;margin:0 0 .5em;font:500 12px/1 "+(o.mono||"ui-monospace,monospace")+";letter-spacing:.22em;text-transform:uppercase;text-shadow:var(--capsh)}"+
    ".hzc-who u{width:8px;height:8px;border-radius:50%;background:#ffb454;text-decoration:none}.hzc-who.hamza u{background:#5ee1ff}"+
    ".hzc-who i{flex:0 0 auto;width:72px;height:2px;background:currentColor;transform-origin:0 50%;transform:scaleX(0);transition:transform .25s ease-out}"+
    ".hzc .row{display:block;white-space:nowrap;text-align:center}.hzc .row+.row{margin-top:.06em}"+
    ".hzc .row span{position:relative;display:inline-block;margin:0 .13em;padding:0 .06em;transition:color .14s,background-color .14s}"+
    ".hzc .row span.hit{font-style:italic;color:var(--hit)}"+
    ".hzc .row span.act{background:var(--box);color:var(--boxink);text-shadow:none;font-style:normal}"+
    ".hzc .row span.act:before,.hzc .row span.act:after{content:'';position:absolute;width:.16em;height:.16em;border-radius:50%;background:#3a6fb0}"+
    ".hzc .row span.act:before{left:-.08em;top:-.08em}.hzc .row span.act:after{right:-.08em;bottom:-.08em}"+
    "@keyframes hzcin{from{opacity:0;transform:translateY(.5em) scale(.88);filter:blur(7px)}60%{filter:blur(0)}}.hzc .row span.new{animation:hzcin .34s cubic-bezier(.2,.8,.2,1) both}"+
    "@keyframes hzcwho{from{opacity:0;transform:translateX(-12px)}}.hzc-who{animation:hzcwho .3s ease-out both}"+
    "@media(prefers-reduced-motion:reduce){.hzc .row span.new,.hzc-who{animation-duration:.01s}.hzc{transition:none}}";
    document.head.appendChild(st);}
   layer.classList.add("hzc-layer","idle");
   function isAr(t){var a=(t.match(/[؀-ۿ]/g)||[]).length,l=(t.match(/[A-Za-z]/g)||[]).length;return a>l;}
   function hitOf(w){return !!(o.keys&&o.keys.some(function(r){return r.test(w);}));}
   /* 26 Nov 2026 READING TIME (Tarek's order): a page is never replaced before it has been on screen for its reading time (hzReadSecs, 00-core.js: at least 2 s,
      more for longer pages). When speech runs faster than that, the words queue up and the captions catch up when the speech pauses: pages come one at a time, in
      order, none skipped and no word dropped. The last page holds for its reading time after its last word lands, then fades. U = what is waiting, oldest first. */
   var U=[],uid=0,cur=null,pumpT=0;
   function pagesOf(n,total){var known=total!=null&&total>=n,z=sizes(known?total:n,known),st=[],c=0,i;for(i=0;i<z.length;i+=2){if(c<n)st.push({p0:c,rows:z.slice(i,i+2)});c+=z[i]+(z[i+1]||0);}return st.length?st:[{p0:0,rows:[0]}];}
   function holdMs(words){return hzReadSecs(words.join(" "))*1000;}
   function clear(k){clearTimeout(pumpT);clearTimeout(silT);U.length=0;cur=null;S.on=false;layer.classList.add("idle");shown=null;if(k!=null)page0[k]=lastN[k]||0;}
   function reset(k){page0[k]=0;lastN[k]=0;var u=U[U.length-1];if(u&&!u.sess.length&&u.k===k)return;U.push({k:k,id:++uid,sess:[],total:null,idx:-1});}
   function say(k,sess,total){var u=U[U.length-1];if(!u||u.k!==k){u={k:k,id:++uid,sess:[],total:null,idx:-1};U.push(u);}u.sess=sess;u.total=total;lastN[k]=sess.length;pump();}
   function pump(){clearTimeout(pumpT);var now=performance.now(),later=function(ms){pumpT=setTimeout(pump,Math.max(30,ms)+10);};
    while(U.length){var u=U[0];if(!u.sess.length){if(U.length>1){U.shift();continue;}return;}
     var pages=pagesOf(u.sess.length,u.total),last=pages.length-1,left=cur?cur.start+cur.hold-now:0;
     if(cur&&cur.u!==u.id){if(left>0)return later(left);cur=null;}   // an earlier utterance is still on screen: it keeps its reading time first
     if(!cur){u.idx=0;paint(u,pages,0);}
     else if(u.idx<last){if(left>0)return later(left);u.idx++;paint(u,pages,u.idx);}   // one page at a time
     else paint(u,pages,u.idx);   // the newest page: its words land as they come
     if(u.idx<last)continue;
     if(U.length>1){left=cur.start+cur.hold-performance.now();if(left>0)return later(left);U.shift();continue;}   // another utterance is queued behind this one
     return;}}
   function paint(u,pgs,idx){var k=u.k,sess=u.sess,pg=pgs[idx],p0=pg.p0,PAGE=pg.rows[0]+(pg.rows[1]||0);lastN[k]=sess.length;page0[k]=p0;
    var w=sess.slice(p0,p0+PAGE);if(!w.length)return;
    var p=pg.rows.join("-");
    var ar=isAr(w.join(" ")),now=performance.now(),key=k+":"+u.id+":"+p0+":"+p+":"+ar,fresh=shown!==key||!box,rowOf=function(i){return i<pg.rows[0]?0:1;};
    if(fresh||!cur||cur.u!==u.id||cur.idx!==idx)cur={u:u.id,idx:idx,start:now,hold:0};cur.hold=holdMs(w);
    if(fresh){layer.textContent="";box=document.createElement("div");box.className="hzc"+(ar?" ar":"")+(S.light?" onlight":"");box.lang=ar?"ar":"en";box.dir=ar?"rtl":"ltr";
     var wh=document.createElement("div");wh.className="hzc-who"+(k==="hamza"?" hamza":"");wh.dir="ltr";wh.innerHTML="<u></u><b></b><i></i>";wh.children[1].textContent=(o.names&&o.names[k])||k;bar=wh.children[2];if(o.names&&o.names[k]==="")wh.style.display="none";box.appendChild(wh);
     box.style.left=S.x+"px";box.style.top=S.y+"px";layer.appendChild(box);rows.length=0;shown=key;S.who=(o.names&&o.names[k]==="")?"":((o.names&&o.names[k])||k);S.whoKey=k;S.ar=ar;}
    var flat=[];rows.forEach(function(r){r.forEach(function(x){flat.push(x);});});var added=0;
    w.forEach(function(word,i){var ri=rowOf(i),hit=hitOf(word);
     if(i<flat.length){if(flat[i].w!==word){flat[i].w=word;flat[i].el.textContent=word;}flat[i].hit=hit;flat[i].el.classList.toggle("hit",hit);return;}
     var row=box.children[ri+1];if(!row){row=document.createElement("div");row.className="row";box.appendChild(row);rows[ri]=[];}
     var sp=document.createElement("span"),d=added++*(o.stagger||55);sp.textContent=word;sp.className="new"+(hit?" hit":"");sp.style.animationDelay=d+"ms";row.appendChild(sp);rows[ri].push({w:word,el:sp,hit:hit,born:now+d});});
    var total=0;rows.forEach(function(r){total+=r.length;});
    while(total>w.length){var lr=rows[rows.length-1],x=lr.pop();x.el.remove();total--;if(!lr.length){rows.pop();box.lastChild.remove();}}
    [].forEach.call(box.querySelectorAll("span.act"),function(s){s.classList.remove("act");});
    var last=rows.length&&rows[rows.length-1];if(last&&last.length)last[last.length-1].el.classList.add("act");
    S.fill=Math.min(1,w.length/Math.max(1,PAGE));bar.style.transform="scaleX("+S.fill+")";
    S.on=true;dirty=true;layer.classList.remove("idle");if(fresh)box.style.transition="none";fit();if(fresh){void box.offsetWidth;box.style.transition="";}   // re-fit on every word (does not wait for a render frame); a new page lands in its place at once, no slide from the old spot
    // fade only after the newest page has had its reading time since its last word, and only when nothing is queued behind it
    clearTimeout(silT);silT=setTimeout(function fade(){var uu=U[U.length-1];if(U.length>1||(uu&&pagesOf(uu.sess.length,uu.total).length-1>uu.idx)){pump();silT=setTimeout(fade,500);return;}clear(k);},Math.max(o.silence||2400,cur.hold));}
   function overlap(a,b){var w=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),h=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);return w>0&&h>0?w*h:0;}
   function fit(){if(!box)return;dirty=false;box.style.fontSize="";var avail=Math.max(160,o.maxWidth?o.maxWidth():innerWidth-32),bw=box.offsetWidth;
    if(bw>avail)box.style.fontSize=(parseFloat(getComputedStyle(box).fontSize)*avail/bw)+"px";
    S.w=box.offsetWidth;S.h=box.offsetHeight;S.fs=parseFloat(getComputedStyle(box).fontSize);place();}
   /* 26 Nov 2026: centred on the stage, in the lower part, resting on top of the command bar (#wsD) and the safe area, never over the Call Hamza button (#hz) */
   var lastPlace=0,safeEl=null;
   function safeBottom(){if(!safeEl){safeEl=document.createElement("div");safeEl.setAttribute("aria-hidden","true");safeEl.style.cssText="position:fixed;left:0;bottom:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none";document.body.appendChild(safeEl);}return safeEl.offsetHeight||0;}
   function place(){var w=S.w,h=S.h,cx=o.centerX?o.centerX():innerWidth/2,x=Math.max(12,Math.min(innerWidth-w-12,cx-w/2)),floor=innerHeight-safeBottom()-12,i,el,r,cs,
     lows=o.floorEls||["#wsD","#dock","#hzopen"];   // the command bar, the dock and the Call button: the caption rests above whichever it would touch. It never moves sideways: always centred.
    for(i=0;i<lows.length;i++){el=document.querySelector(lows[i]);if(!el)continue;cs=getComputedStyle(el);if(cs.display==="none"||cs.visibility==="hidden"||+cs.opacity<.05)continue;r=el.getBoundingClientRect();
     if(r.width>10&&r.height>10&&r.bottom>innerHeight*.5&&r.top<innerHeight&&r.right>x-8&&r.left<x+w+8)floor=Math.min(floor,r.top-14);}
    S.x=x;S.y=Math.max(60,floor-h);box.style.left=S.x+"px";box.style.top=S.y+"px";lastSample=0;}
   /* call once per frame, after the picture is drawn */
   function frame(now){if(!box||!S.on)return;
    if(dirty){fit();lastPlace=now;}
    else if(now-lastPlace>400){lastPlace=now;place();}   // the command bar can move (keyboard, sheets)
    if(o.canvas&&now-lastSample>500){lastSample=now;try{tiny=tiny||document.createElement("canvas");tiny.width=8;tiny.height=4;var g=tiny.getContext("2d",{willReadFrequently:true}),k=o.canvas.width/innerWidth;
      g.drawImage(o.canvas,S.x*k,S.y*k,Math.max(1,S.w*k),Math.max(1,S.h*k),0,0,8,4);var d=g.getImageData(0,0,8,4).data,l=0,a=0;for(var i=0;i<d.length;i+=4){l+=(d[i]*.299+d[i+1]*.587+d[i+2]*.114)/255;a+=d[i+3];}
      if(a>0){l/=32;var li=S.light?l>.5:l>.62;if(li!==S.light){S.light=li;box.classList.toggle("onlight",li);}}}catch(_){}}}
   /* draws the same caption on a recording canvas */
   function draw(g,W,H,now){if(!S.on||!rows.length)return;var k=W/innerWidth,fs=S.fs*k,lh=fs*(S.ar?1.28:.98),ink=S.light?"#05090E":"#eef4f7",boxc=S.light?"#142632":"#b4ddff",boxink=S.light?"#eef4f7":"#05090E",hitc=S.light?"#3a6fb0":"#ffb454";
    var fam=S.ar?(o.fontAr||"sans-serif"):(o.font||"sans-serif"),wt=S.ar?"700 ":"800 ",gap=fs*.38,x0=S.x*k,y0=S.y*k,bw=S.w*k;
    var sh=function(on){g.shadowColor=on?(S.light?"rgba(238,244,247,.5)":"rgba(5,9,14,.62)"):"transparent";g.shadowBlur=on?(S.light?14:26)*k:0;g.shadowOffsetY=on&&!S.light?3*k:0;};
    g.textBaseline="middle";g.textAlign="left";g.font="500 "+12*k+"px "+(o.mono||"monospace");var lab0=String(S.who).toUpperCase(),labW=26*k+g.measureText(lab0).width+72*k,xl=x0+Math.max(0,(bw-labW)/2);sh(true);var ww=0;if(S.who){g.fillStyle=S.whoKey==="hamza"?"#5ee1ff":"#ffb454";g.beginPath();g.arc(xl+5*k,y0+6*k,4*k,0,7);g.fill();
    g.fillStyle=ink;try{g.letterSpacing=(2.6*k)+"px";}catch(_){}g.fillText(String(S.who).toUpperCase(),xl+18*k,y0+6*k);ww=g.measureText(String(S.who).toUpperCase()).width;try{g.letterSpacing="0px";}catch(_){}
    g.fillRect(xl+26*k+ww,y0+5*k,72*k*S.fill,2*k);}
    var top=y0+(S.who?12*k:0)+fs*.5,lastRow=rows[rows.length-1];
    rows.forEach(function(r,ri){var ws=r.map(function(q){var t=S.ar?q.w:q.w.toUpperCase();g.font=(q.hit?"italic ":"")+wt+fs+"px "+fam;return {t:t,w:g.measureText(t).width,q:q};}),tw=0;ws.forEach(function(q){tw+=q.w;});tw+=gap*(ws.length-1);
     var x=x0+(bw-tw)/2,y=top+lh*(ri+.5);if(S.ar)ws.reverse();
     ws.forEach(function(q,wi){var a=Math.max(0,Math.min(1,(now-q.q.born)/160)),act=r===lastRow&&q.q===r[r.length-1];if(a>0){g.globalAlpha=a;var yy=y+(1-a)*fs*.3;
       if(act){sh(false);g.fillStyle=boxc;g.fillRect(x-fs*.08,yy-lh*.5,q.w+fs*.16,lh);g.fillStyle="#3a6fb0";g.beginPath();g.arc(x-fs*.08,yy-lh*.5,fs*.08,0,7);g.arc(x+q.w+fs*.08,yy+lh*.5,fs*.08,0,7);g.fill();}
       sh(!act);g.font=(q.q.hit&&!act?"italic ":"")+wt+fs+"px "+fam;g.fillStyle=act?boxink:q.q.hit?hitc:ink;g.fillText(q.t,x,yy);}x+=q.w+gap;});});
    g.globalAlpha=1;sh(false);}
   return {say:say,clear:clear,reset:reset,frame:frame,draw:draw,state:S};}
  
  
  
  var WSCAP={on:true,eng:null,layer:null,q:[],n:0,tm:0,spoke:0,started:0,rec:null,recWant:false,recT:0,sess:[],lastSR:-1e9,boot:performance.now(),obs:[],obsAt:-1e9,
   mobile:/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform||""))};
  WSCAP.on=false;   // 28 Nov 2026 (39): the poster caption is cancelled on the main stage. Hamza's conversation is the floating glass chat (vendor/glasschat/glasschat.js); the engine below stays in the file, switched off.
  function wscapEng(){if(WSCAP.eng)return WSCAP.eng;var l=document.createElement("div");l.id="wscap";l.setAttribute("aria-hidden","true");document.body.appendChild(l);WSCAP.layer=l;
   WSCAP.eng=HZCaptions({layer:l,z:58,font:'"Vonca","GE",sans-serif',fontAr:'"GE","Vonca",sans-serif',mono:'"JetBrains Mono",monospace',names:{me:"39",hamza:"Hamza"},
    keys:[/hamza|\u0647\u0645\u0632\u0629/i,/unmade/i,/nojara|\u0646\u064f\u0686\u0627\u0631\u0629/i,/batron|\u0627\u0644\u0628\u0637\u0631\u0648\u0646/i,/precis|\u0627\u0644\u062f\u0642\u0629/i,/\bsops?\b/i,/\braci\b/i],
    silence:2600,stagger:55,canvas:(typeof renderer!=="undefined"&&renderer)?renderer.domElement:null,
    maxWidth:function(){return Math.min(innerWidth-32,innerWidth>900?innerWidth*.62:innerWidth-32);},obstacles:wscapObstacles});return WSCAP.eng;}
  function wscapObstacles(){var now=performance.now();if(now-WSCAP.obsAt<600)return WSCAP.obs;WSCAP.obsAt=now;var out=[];
   try{[].forEach.call(document.querySelectorAll("#hzw,#dock,#live,#envph,#hqlaunch,.hqw,#card,#set,#plab,#toast,#wsec,[role=dialog],.sheet,.mw"),function(el){
     if(el.id==="wscap")return;var r=el.getBoundingClientRect();if(r.width<24||r.height<24||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)return;
     var cs=getComputedStyle(el);if(cs.display==="none"||cs.visibility==="hidden"||+cs.opacity<.05)return;if(r.width>innerWidth*.96&&r.height>innerHeight*.9)return;
     out.push({x:r.left,y:r.top,w:r.width,h:r.height});});}catch(_){}
   WSCAP.obs=out;return out;}
  function wscapWords(t){return String(t||"").replace(/\s+/g," ").trim().split(" ").filter(Boolean);}
  function wscapAr(t){return (t.match(/[\u0600-\u06ff]/g)||[]).length>(t.match(/[A-Za-z]/g)||[]).length;}
  function wscapStopHamza(clear){clearInterval(WSCAP.tm);WSCAP.tm=0;WSCAP.q=[];WSCAP.n=0;if(clear&&WSCAP.eng&&WSCAP.eng.state.whoKey==="hamza")WSCAP.eng.clear("hamza");}
  /* 26 Nov 2026 fix: captions locked to Hamza's voice. The voice client reports, as each audio chunk starts playing, the start time of every
     character in it. Each word is shown at the moment its first letter is heard, so the caption can never run ahead or lag. Once a call has
     sent timing, the old estimate (about 3 words a second) is switched off for that call. A cut-off reply stops at the last word heard. */
  var WSAL={call:-1,words:[],cur:"",curAt:0,timers:[],last:0};
  function wscapAlignStop(){WSAL.timers.forEach(clearTimeout);WSAL.timers=[];}
  function wscapAlign(ev){if(!WSCAP.on)return;var a=ev&&ev.alignment,ch=a&&(a.chars||a.characters),st=a&&(a.char_start_times_ms||a.character_start_times_ms);if(!ch||!st||!ch.length)return;
   var e=wscapEng(),now=performance.now();WSCAP.alignCall=HZ.run;clearInterval(WSCAP.tm);WSCAP.tm=0;WSCAP.q=[];
   if(now-WSAL.last>1200||WSAL.call!==HZ.run){wscapAlignStop();WSAL.words=[];WSAL.cur="";e.reset("hamza");WSAL.call=HZ.run;}
   var show=function(w,ms){WSAL.timers.push(setTimeout(function(){if(!WSCAP.on||HZ.state==="off")return;WSAL.words.push(w);e.say("hamza",WSAL.words.slice());},Math.max(0,ms)));};
   for(var i=0;i<ch.length;i++){var c=ch[i],t=st[i]||0;
    if(/\s/.test(c)){if(WSAL.cur){show(WSAL.cur,WSAL.curAt-(performance.now()-now));WSAL.cur="";}}
    else{if(!WSAL.cur)WSAL.curAt=t;WSAL.cur+=c;}}
   var lastT=st[st.length-1]||0;WSAL.last=now+lastT;
   if(WSAL.cur){var w0=WSAL.cur,at=WSAL.curAt;WSAL.timers.push(setTimeout(function(){if(WSAL.cur===w0){WSAL.cur="";show(w0,0);}},Math.max(0,lastT+250)));WSAL.curAt=at-lastT;}}   // a word split across two chunks waits for the rest
  var wsalQuiet=0;setInterval(function(){if(HZ.state==="speaking"){wsalQuiet=0;return;}if(!wsalQuiet)wsalQuiet=performance.now();if(WSAL.timers.length&&performance.now()-wsalQuiet>300)wscapAlignStop();},100);   // interrupted (voice stopped for 300 ms): drop the words not yet heard
  function wscapHamza(text){if(WSCAP.alignCall===HZ.run&&HZ.state!=="off")return;   // this call sends exact timing: the estimate stays off
   var w=wscapWords(text);if(!w.length)return;var e=wscapEng(),inCall=HZ.state!=="off";
   if(!WSCAP.tm){WSCAP.q=[];WSCAP.n=0;e.reset("hamza");WSCAP.started=performance.now();WSCAP.spoke=0;}
   WSCAP.q=WSCAP.q.concat(w);var rate=inCall?(wscapAr(text)?2.5:2.95):6;
   var step=function(){if(inCall){if(HZ.state==="speaking")WSCAP.spoke=performance.now();
      else if(HZ.state==="off"){wscapStopHamza(true);return;}   // the call ended: stop at once
      else if((WSCAP.spoke&&performance.now()-WSCAP.spoke>900)||(!WSCAP.spoke&&performance.now()-WSCAP.started>2500)){wscapStopHamza(false);return;}   // his speech is over: the words already shown or queued play out with their reading time
      if(!WSCAP.spoke)return;}   // wait for his voice to start
     WSCAP.n=Math.min(WSCAP.q.length,WSCAP.n+1);e.say("hamza",WSCAP.q.slice(0,WSCAP.n),WSCAP.q.length);if(WSCAP.n>=WSCAP.q.length){clearInterval(WSCAP.tm);WSCAP.tm=0;}};
   clearInterval(WSCAP.tm);WSCAP.tm=setInterval(step,1000/rate);step();}
  function wscapMe(text){if(performance.now()-WSCAP.lastSR<4000)return;   // the live captions already showed this turn
   var w=wscapWords(text);if(!w.length)return;wscapStopHamza(false);var e=wscapEng(),n=0;e.reset("me");var t=setInterval(function(){n=Math.min(w.length,n+2);e.say("me",w.slice(0,n),w.length);if(n>=w.length)clearInterval(t);},120);}
  function wscapLine(who,text){try{window.dispatchEvent(new CustomEvent("hz-glass-line",{detail:{who:who,text:String(text||"")}}));}catch(_){}if(!WSCAP.on||performance.now()-WSCAP.boot<4000)return;if(who==="hamza")wscapHamza(text);else if(who==="you")wscapMe(text);}
  var wscapAdd0=hzAddLine;
  hzAddLine=function(who,text,final,o){var r=wscapAdd0.apply(this,arguments);
   try{if(final&&!(o&&(o.hist||o.restore))&&!(o&&o.at&&Date.now()-new Date(o.at).getTime()>15000))wscapLine(who,hzName(text));}catch(_){}return r;};
  /* 39's own voice, live */
  function wscapNorm(t){return t.toLowerCase().replace(/[^\w\u0600-\u06ff\s]/g,"").replace(/\s+/g," ").trim();}
  function wscapRecStart(){var SRC=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SRC||WSCAP.rec)return;var rc=new SRC();rc.continuous=true;rc.interimResults=true;rc.maxAlternatives=1;rc.lang=LANG==="ar"?"ar-EG":"en-US";
   rc.onstart=function(){WSCAP.sess=[];if(WSCAP.eng)WSCAP.eng.reset("me");};
   rc.onresult=function(ev){if(HZ.state==="speaking")return;   // Hamza's own voice in the room is not 39 talking
    if(WSCAP.tm)wscapStopHamza(false);   // 28 Nov 2026 (39): his live words never wait for Hamza's last caption to finish playing out
    var acc="";for(var i=0;i<ev.results.length;i++){var t=(ev.results[i][0]&&ev.results[i][0].transcript||"").trim();if(!t)continue;var a=wscapNorm(acc),b=wscapNorm(t);
      if(a&&b.indexOf(a)===0)acc=t;else if(a&&WSCAP.mobile&&(a===b||a.slice(-b.length)===b))continue;else acc=acc?acc+" "+t:t;}
    WSCAP.sess=acc?acc.split(/\s+/):[];if(WSCAP.sess.length){WSCAP.lastSR=performance.now();wscapEng().say("me",WSCAP.sess);}};
   rc.onerror=function(ev){var c=ev&&ev.error;if(c==="not-allowed"||c==="service-not-allowed"||c==="audio-capture"||c==="language-not-supported")WSCAP.recBlocked=true;};
   rc.onend=function(){WSCAP.rec=null;};
   try{rc.start();WSCAP.rec=rc;}catch(_){WSCAP.rec=null;}}
  function wscapRecStop(){var rc=WSCAP.rec;WSCAP.rec=null;if(rc){rc.onend=rc.onresult=rc.onerror=null;try{rc.abort();}catch(_){}}}
  setInterval(function(){var cam=false;try{cam=!!(HANDS&&HANDS.running);}catch(_){}
   // 28 Nov 2026 (39): live captions of his voice run in every call on a computer, not only in Camera mode (in a call the transcript only arrived after he finished the sentence)
   var want=WSCAP.on&&!WSCAP.recBlocked&&!document.hidden&&(cam||HZ.state!=="off")&&(HZ.state==="off"||!WSCAP.mobile);
   if(want&&!WSCAP.rec)wscapRecStart();else if(!want&&WSCAP.rec)wscapRecStop();},800);
  function wscapFrame(now){if(WSCAP.eng)WSCAP.eng.frame(now);try{var g=window.HZGLASS;if(g&&g.frame)g.frame(now,renderer.domElement,camera);}catch(_){}}   // the glass chat reads the finished picture here
  function wscapSet(v){if(v)return "Captions are cancelled. The glass chat shows the conversation.";WSCAP.on=false;if(!v){wscapStopHamza(true);wscapRecStop();if(WSCAP.eng){WSCAP.eng.clear("me");}}return v?"Captions are on.":"Captions are off.";}
  try{window.__hamza=window.__hamza||{};window.__hamza.captions=function(p){return wscapSet(p&&typeof p==="object"?p.on!==false&&p.on!=="off":p!==false);};window.__hamza.captionTest=function(who,text){wscapEng();WSCAP.boot=-1e9;if(who==="hamza"){var s=HZ.state;wscapHamza(text);}else wscapMe(text);};}catch(_){}
  var wscapShow0=stageShow;
  stageShow=function(p){if(p&&(p.action==="captions"||p.action==="caption"))return wscapSet(!(p.on===false||p.on==="off"||p.op==="off"));return wscapShow0.apply(this,arguments);};
