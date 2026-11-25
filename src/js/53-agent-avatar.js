  /* ---------- Talking avatars in the agent direct chats (24 Nov 2026, Tarek's spec 8.5 started with the agents) ----------
     The direct chat (the 320px micro-chat, 32-ws-hud.js) shows the agent as a hologram drawn in code: an ice-to-cyan orb with a face whose
     mouth and light follow the agent's own voice. Each new reply (done, blocked, a question) is spoken aloud with captions, and the message
     history folds away behind a Transcript button. Approvals, questions and files stay visible: they are actions, not history.
     Voice: /api/tts (agent-voice.mjs), one voice per agent. Nothing is spoken while Hamza is on a call. Per viewer, kept in this browser:
     voice on or off (cerebro.av.voice) and avatar or transcript view (cerebro.av.view). window.HZFLAGS.agentAvatars=false turns it all off. */
  try{window.HZFLAGS=Object.assign({agentAvatars:true},window.HZFLAGS||{});}catch(_){}
  var AV={on:function(){try{return window.HZFLAGS.agentAvatars!==false;}catch(_){return true;}},voice:lsGet("cerebro.av.voice")!==false,view:lsGet("cerebro.av.view")||"avatar",
    plays:0,peak:0,code:null,cv:null,ctx:null,raf:0,audio:null,ac:null,an:null,buf:null,lvl:0,t0:performance.now(),blink:0,state:"idle",cap:null,say:null,run:0,last:{}};
  var AV_ICE=[180,221,255],AV_CY=[94,225,255],AV_AMB=[255,180,84],AV_RED=[255,125,134];   // locked tokens: ice, cyan, amber (needs Tarek), red (blocked)

  // the words to speak: plain sentences, no markdown, links, paths or receipt ids; long replies end with a pointer to the transcript
  function avPlain(t){var s=String(t||"");
    s=s.replace(/```[\s\S]*?```/g," ").replace(/`([^`]*)`/g,"$1").replace(/!\[[^\]]*\]\([^)]*\)/g," ").replace(/\[([^\]]+)\]\([^)]*\)/g,"$1")
      .replace(/https?:\/\/\S+/g," ").replace(/(^|\s)[\w.\-]*\/[\w.\-\/]+\.\w{1,5}\b/g," ").replace(/\b[A-Z]{2}-\d{6,}\b/g," ").replace(/^\s*\|.*\|\s*$/gm," ")
      .replace(/^#{1,6}\s*/gm,"").replace(/[*_~>#|]+/g," ").replace(/^\s*[-•]\s+/gm,"").replace(/\s+/g," ").trim();
    return s;}
  function avSpeech(t){var s=avPlain(t),max=600;if(s.length<=max)return s;var cut=s.slice(0,max),m=cut.match(/^[\s\S]*[.!?؟。](?=\s|$)/);
    return (m&&m[0].length>200?m[0]:cut.replace(/\s+\S*$/,"")+"…")+" "+L("The rest is in the transcript.","الباقي مكتوب في النص.");}
  function avSentences(s){return String(s).match(/[^.!?؟]+[.!?؟]*\s*/g)||[s];}
  function avIsAr(s){var a=(String(s).match(/[؀-ۿ]/g)||[]).length;return a>String(s).length*.25;}

  // ---------- the hologram: an orb with a face, told apart per agent by its ring (spec 6.3: one ice-to-cyan family, rings and size differ)
  function avHash(c){var h=0;for(var i=0;i<c.length;i++)h=(h*31+c.charCodeAt(i))>>>0;return h;}
  // 25 Nov 2026 (Tarek: "extremely heavy"): the loop runs only while the chat is open and the page is visible, draws about 12 frames a
  // second at rest and about 30 while speaking, and uses no canvas shadow blur (costly on the processor). Before, a closed chat kept drawing.
  function avLive(){var c=$("wsChat");return !!(AV.cv&&AV.cv.isConnected&&AV.code&&c&&c.classList.contains("show")&&!document.hidden);}
  function avDraw(now){AV.raf=0;var cv=AV.cv;if(!avLive()){return;}
    var talking=!!(AV.audio&&!AV.audio.paused),gap=talking?32:82;if(now&&AV.lastDraw&&now-AV.lastDraw<gap){AV.raf=requestAnimationFrame(avDraw);return;}AV.lastDraw=now||performance.now();AV.draws=(AV.draws||0)+1;
    var ctx=AV.ctx,dpr=Math.min(2,window.devicePixelRatio||1),W=cv.clientWidth,H=cv.clientHeight;if(!W||!H){AV.raf=requestAnimationFrame(avDraw);return;}
    if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
    var t=(performance.now()-AV.t0)/1000,lv=0;
    if(AV.an&&AV.audio&&!AV.audio.paused){AV.an.getByteTimeDomainData(AV.buf);var sum=0;for(var i=0;i<AV.buf.length;i++){var v=(AV.buf[i]-128)/128;sum+=v*v;}lv=Math.min(1,Math.sqrt(sum/AV.buf.length)*4.2);}
    else if(AV.audio&&!AV.audio.paused)lv=.35+.3*Math.abs(Math.sin(t*11))*Math.abs(Math.sin(t*3.3));   // no analyser (a browser without Web Audio): a plain talking pulse
    AV.lvl+=(lv-AV.lvl)*.35;if(AV.lvl>AV.peak)AV.peak=AV.lvl;var L0=AV.lvl;
    var st=AV.state,col=st==="asking"?AV_AMB:st==="blocked"?AV_RED:L0>.04?AV_CY:AV_ICE,rgb=function(c,a){return "rgba("+c[0]+","+c[1]+","+c[2]+","+a+")";};
    var cx=W/2,cy=H/2+2,h=avHash(AV.code),R=Math.min(W,H)*.3*(1+.03*Math.sin(t*1.6)+.06*L0);
    // halo and scan field
    var g=ctx.createRadialGradient(cx,cy,R*.2,cx,cy,R*2.1);g.addColorStop(0,rgb(col,.22+.25*L0));g.addColorStop(1,rgb(col,0));ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    // rings: count, dash and speed come from the agent code, so each agent has its own signature
    var rings=1+h%3,dash=[[],[6,5],[2,6],[14,6]][h%4];
    for(var k=0;k<rings;k++){var rr=R*(1.28+k*.2),sp=(k%2?-1:1)*(.25+((h>>(k+2))%5)*.08)*(st==="working"?2.4:1);
      ctx.save();ctx.translate(cx,cy);ctx.rotate(t*sp+k);ctx.setLineDash(dash);ctx.lineWidth=1.2;ctx.strokeStyle=rgb(col,.55-k*.14);ctx.beginPath();ctx.ellipse(0,0,rr,rr*(.92-k*.05),0,0,Math.PI*1.86);ctx.stroke();ctx.restore();}
    ctx.setLineDash([]);
    // the orb: obsidian glass with a cyan rim
    var o=ctx.createRadialGradient(cx-R*.35,cy-R*.4,R*.1,cx,cy,R);o.addColorStop(0,"rgba(20,38,50,.95)");o.addColorStop(.75,"rgba(11,22,32,.96)");o.addColorStop(1,rgb(col,.55+.3*L0));
    ctx.fillStyle=o;ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle=rgb(col,.8);ctx.stroke();
    // scanlines inside the orb
    ctx.save();ctx.beginPath();ctx.arc(cx,cy,R-1,0,Math.PI*2);ctx.clip();ctx.strokeStyle=rgb(col,.07);ctx.lineWidth=1;var off=(t*12)%4;
    for(var y=cy-R+off;y<cy+R;y+=4){ctx.beginPath();ctx.moveTo(cx-R,y);ctx.lineTo(cx+R,y);ctx.stroke();}ctx.restore();
    // eyes: they blink now and then, look a little toward the words while speaking
    if(t>AV.blink){AV.blink=t+2.5+((h+Math.floor(t))%7)*.55;}var bl=Math.max(0,1-Math.abs(AV.blink-t-.06)/.06),eh=R*.13*(1-bl*.9),ex=R*.34,ey=cy-R*.14,look=L0>.04?R*.04*Math.sin(t*1.3):0;
    ctx.fillStyle=rgb(col,.95);
    [-1,1].forEach(function(sx){ctx.fillStyle=rgb(col,.22);ctx.beginPath();ctx.ellipse(cx+sx*ex+look,ey,R*.13,Math.max(2,eh*1.7),0,0,Math.PI*2);ctx.fill();ctx.fillStyle=rgb(col,.95);ctx.beginPath();ctx.ellipse(cx+sx*ex+look,ey,R*.075,Math.max(1,eh),0,0,Math.PI*2);ctx.fill();});
    // the mouth: a line at rest, an open glowing arc with the voice
    var mw=R*.42,mo=Math.max(1.2,R*.34*L0),my=cy+R*.32;ctx.lineWidth=2;ctx.strokeStyle=rgb(col,.95);ctx.beginPath();
    if(mo<2){ctx.moveTo(cx-mw*.6,my);ctx.quadraticCurveTo(cx,my+(st==="blocked"?-3:3),cx+mw*.6,my);ctx.stroke();}
    else{ctx.moveTo(cx-mw/2,my);ctx.quadraticCurveTo(cx,my-mo*.35,cx+mw/2,my);ctx.quadraticCurveTo(cx,my+mo,cx-mw/2,my);ctx.fillStyle=rgb(col,.35+.4*L0);ctx.fill();ctx.stroke();}
    // the agent's code under the orb, in the numbers font
    ctx.fillStyle=rgb(AV_ICE,.75);ctx.font="600 10px 'JetBrains Mono',monospace";ctx.textAlign="center";ctx.fillText(AV.code,cx,cy+R*1.55+8);
    if(AV.cap&&AV.say&&AV.audio&&isFinite(AV.audio.duration)&&AV.audio.duration>0)avCaption(AV.audio.currentTime/AV.audio.duration);
    AV.raf=requestAnimationFrame(avDraw);}
  function avKick(){if(!AV.raf)AV.raf=requestAnimationFrame(avDraw);}   // one frame later: the chat may become visible right after it renders; avDraw stops by itself if not
  try{document.addEventListener("visibilitychange",function(){if(!document.hidden)avKick();});}catch(_){}

  // captions: the sentence being spoken, found by how far the audio is
  function avCaption(f){var s=AV.say;if(!s||!AV.cap)return;var parts=s.parts,tot=s.len,acc=0,i=0;for(;i<parts.length;i++){acc+=parts[i].length;if(acc/tot>=f)break;}
    i=Math.min(i,parts.length-1);if(AV.cap.dataset.i!==String(i)){AV.cap.dataset.i=String(i);AV.cap.textContent=parts[i].trim();}}
  function avShowCaption(text){if(!AV.cap)return;var ar=avIsAr(text);AV.cap.dir=ar?"rtl":"ltr";AV.cap.dataset.i="";AV.cap.textContent=text;}

  // ---------- the panel block: hologram, caption and three buttons, put in under the chat header
  function avChatRendered(box,code){if(!AV.on()||!box||!code){if(box)box.classList.remove("avmode");return;}
    var blk=box.querySelector(".wsavt");
    if(!blk){blk=document.createElement("div");blk.className="wsavt";blk.innerHTML='<canvas aria-hidden="true"></canvas><p class="cap" aria-live="polite"></p><div class="avb"><button type="button" class="avv"></button><button type="button" class="avr"></button><button type="button" class="avt"></button></div>';
      var hd=box.querySelector(".wsch");hd.parentNode.insertBefore(blk,hd.nextSibling);
      blk.querySelector(".avv").onclick=function(){AV.voice=!AV.voice;lsSet("cerebro.av.voice",AV.voice);if(!AV.voice)avStop();avButtons(box);};
      blk.querySelector(".avr").onclick=function(){avUnlock();var m=avLatest(AV.code);if(m)avSpeak(AV.code,m.t,m.how,true);};
      blk.querySelector(".avt").onclick=function(){AV.view=AV.view==="avatar"?"transcript":"avatar";lsSet("cerebro.av.view",AV.view);avButtons(box);var cb=box.querySelector(".wscb");if(cb)cb.scrollTop=cb.scrollHeight;};
      ["pointerdown","keydown"].forEach(function(ev){box.addEventListener(ev,avUnlock,true);});}
    AV.cv=blk.querySelector("canvas");AV.ctx=AV.cv.getContext("2d");AV.cap=blk.querySelector(".cap");
    var a=WSH.ag&&WSH.ag[code];AV.state=a?a.state:"idle";
    if(AV.code!==code){avStop();AV.code=code;var m=avLatest(code);avShowCaption(m?avSpeech(m.t):L("Write below to give ","اكتب تحت عشان تدي ")+wsName(code)+L(" a task."," مهمة."));}
    avButtons(box);avKick();}
  function avButtons(box){box.classList.toggle("avmode",AV.view==="avatar");var b=box.querySelector(".wsavt");if(!b)return;
    var v=b.querySelector(".avv"),r=b.querySelector(".avr"),t=b.querySelector(".avt");
    v.textContent=AV.voice?L("Voice on","الصوت شغال"):L("Voice off","الصوت مقفول");v.setAttribute("aria-pressed",AV.voice?"true":"false");v.title=L("Speak the replies aloud","اقرا الردود بصوت");
    r.textContent=L("Replay","أعد");r.title=L("Say the latest reply again","قول آخر رد تاني");
    t.textContent=AV.view==="avatar"?L("Transcript","النص"):L("Avatar","الأفاتار");t.setAttribute("aria-pressed",AV.view==="avatar"?"false":"true");t.title=L("Show or hide the full conversation","اعرض أو اخفي المحادثة كلها");}
  function avLatest(code){try{var l=wsHGet(code);for(var i=l.length-1;i>=0;i--)if(l[i].r!=="me")return l[i];}catch(_){}return null;}

  // ---------- speaking
  function avUnlock(){try{if(!AV.ac){var C=window.AudioContext||window.webkitAudioContext;if(C)AV.ac=new C();}if(AV.ac&&AV.ac.state!=="running")AV.ac.resume().catch(function(){});}catch(_){}}
  function avStop(){AV.run++;if(AV.audio){try{AV.audio.pause();}catch(_){}try{window.URL.revokeObjectURL(AV.audio.src);}catch(_){}AV.audio=null;}AV.an=null;AV.say=null;}
  // a new reply from an agent (32-ws-hud.js): spoken only if that agent's chat is open in avatar mode, the voice is on and Hamza is not on a call
  function avOnReply(code,text,how){if(!AV.on())return;var a=WSH.ag&&WSH.ag[code];if(AV.code===code)AV.state=a?a.state:AV.state;
    if(WSH.open!==code||!text)return;var key=code+"|"+String(text).length+"|"+String(text).slice(0,40);if(AV.last[code]===key)return;AV.last[code]=key;
    avSpeak(code,text,how,false);}
  function avSpeak(code,text,how,manual){var say=avSpeech(text);if(!say)return;avStop();var run=AV.run;
    AV.say={parts:avSentences(say),len:say.length||1};avShowCaption(AV.say.parts[0].trim());avKick();
    if(!AV.voice){avShowCaption(say);return;}
    if(typeof HZ!=="undefined"&&HZ.state&&HZ.state!=="off"){avShowCaption(say);return;}   // Hamza is talking: the caption only
    fetch("/api/tts",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:code,text:say})})
      .then(function(r){if(!r.ok)return r.json().catch(function(){return {};}).then(function(j){throw new Error(j.error||("voice "+r.status));});return r.blob();})
      .then(function(b){if(run!==AV.run)return;var au=new Audio();au.src=window.URL.createObjectURL(b);au.preload="auto";AV.audio=au;
        try{avUnlock();if(AV.ac){var src=AV.ac.createMediaElementSource(au),an=AV.ac.createAnalyser();an.fftSize=512;src.connect(an);an.connect(AV.ac.destination);AV.an=an;AV.buf=new Uint8Array(an.fftSize);}}catch(_){AV.an=null;}
        au.onplaying=function(){if(run===AV.run)AV.plays++;};
        au.onended=function(){if(run===AV.run){avShowCaption(say);AV.say=null;}};
        var p=au.play();if(p&&p.catch)p.catch(function(){if(run===AV.run){avShowCaption(say);if(manual)toast(L("Tap the chat once so the browser lets the agent speak.","دوس على الشات مرة عشان المتصفح يسمح للـ agent يتكلم."));}});})
      .catch(function(e){if(run!==AV.run)return;avShowCaption(say);if(manual)toast(L("The agent's voice: ","صوت الـ agent: ")+e.message);});}
  try{window.__hamza=window.__hamza||{};window.__hamza.avatar={state:function(){return {code:AV.code,voice:AV.voice,view:AV.view,speaking:!!(AV.audio&&!AV.audio.paused),draws:AV.draws||0,looping:!!AV.raf,plays:AV.plays,peak:AV.peak,level:AV.lvl,caption:AV.cap?AV.cap.textContent:null};},speech:avSpeech,open:function(c){wsChatOpen(c);}};}catch(_){}
