  /* ================= BANBAN MEDIA PLAYER (Wasla, 25 Nov 2026) =================
     World banban-films. Every media panel in the scene carries userData.hzEdit.play {vimeo,title,link}. A click or a pinch on one (both go through pick()) opens a frosted-glass player
     card with the real player.vimeo.com embed (dnt=1) and a link to the work page. A rail of real thumbnails is the DOM route: real buttons, so a pinch tap and the keyboard work too.
     Replace an image: double-click the panel (tweaks panel, draft, undo). The film itself is the site's own; replacing a thumbnail does not change which film plays.
     Voice: stageShow({action:"env_ui", env:"banban-films", op:"play|close", panel:"<title words>"}). Nothing here approves, sends or publishes. */
  var WSBM={layer:null,rail:null,card:null,frame:null,open:null,t:0,railSig:""};
  function wsbmEsc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function wsbmIn(){return !!(HZORB&&HZORB.id==="banban-films");}
  function wsbmList(){try{return (window.__hzBanbanMedia&&window.__hzBanbanMedia.list())||[];}catch(_){return [];}}
  function wsbmMount(){if(WSBM.layer||!document.body)return;var l=document.createElement("div");l.id="wsbm";
    l.innerHTML='<div id="wsbmRail" role="toolbar" aria-label="BANBAN films"></div><section id="wsbmCard" role="dialog" aria-label="BANBAN film" hidden><header><b></b><button type="button" data-op="close"></button></header><div class="fr"></div><footer><a target="_blank" rel="noopener"></a><em></em></footer></section>';
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){l.addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});
    document.body.append(l);WSBM.layer=l;WSBM.rail=l.querySelector("#wsbmRail");WSBM.card=l.querySelector("#wsbmCard");WSBM.frame=l.querySelector(".fr");
    WSBM.card.querySelector("[data-op=close]").onclick=function(ev){ev.stopPropagation();wsbmClose();};
    WSBM.rail.onclick=function(ev){var b=ev.target.closest&&ev.target.closest("button[data-v]");if(!b)return;ev.stopPropagation();try{userInput();}catch(_){}var it=wsbmList().filter(function(x){return x.vimeo===b.getAttribute("data-v");})[0];if(it)wsbmPlay(it);};}
  function wsbmPlay(it){wsbmMount();if(!it||!/^\d+$/.test(String(it.vimeo)))return "No film on that panel.";WSBM.open=it.vimeo;var c=WSBM.card;c.hidden=false;
    c.querySelector("header b").textContent=it.title;c.querySelector("[data-op=close]").textContent=L("Close","اقفل");
    var a=c.querySelector("footer a");a.href=it.link;a.textContent=L("Open on banbanfilms.com","افتح على banbanfilms.com");c.querySelector("footer em").textContent=L("Client work, internal preview only.","شغل عميل، للمعاينة الداخلية فقط.");
    WSBM.frame.innerHTML='<iframe title="'+wsbmEsc(it.title)+'" src="https://player.vimeo.com/video/'+it.vimeo+'?autoplay=1&title=0&byline=0&portrait=0&dnt=1" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>';
    try{wsxSnd("open");}catch(_){}return "Playing "+it.title+".";}
  function wsbmClose(){if(!WSBM.card)return "Closed.";WSBM.card.hidden=true;WSBM.frame.innerHTML="";WSBM.open=null;return "Closed.";}
  // called from pick(): click or pinch on a panel with a film opens it
  function wsbmPlayAt(rc){if(!wsbmIn()||!envGroup)return false;var hs=rc.intersectObject(envGroup,true);for(var i=0;i<hs.length;i++){var o=hs[i].object;while(o){if(o.visible===false)break;var h=o.userData&&o.userData.hzEdit;if(h&&h.play){wsbmPlay(h.play);return true;}o=o.parent;}}return false;}
  function wsbmVoice(p){p=p||{};var q=String(p.env||p.world||p.name||"").toLowerCase();if(!/banban-films|banban films|بانبان/.test(q)&&!(wsbmIn()&&/^(play|close)$/.test(String(p.op||""))&&!q))return null;
    var op=String(p.op||"play").toLowerCase();if(op==="close")return wsbmClose();var w=String(p.panel||p.title||"").toLowerCase(),l=wsbmList(),it=l.filter(function(x){return w&&x.title.toLowerCase().indexOf(w)>=0;})[0]||l[0];return it?wsbmPlay(it):"No films yet.";}
  function wsbmTick(){requestAnimationFrame(wsbmTick);if(document.hidden)return;if(++WSBM.t%10)return;wsbmMount();if(!WSBM.layer)return;var inw=wsbmIn();WSBM.layer.style.display=inw?"":"none";
    if(!inw){if(WSBM.open)wsbmClose();return;}var l=wsbmList(),sig=l.length+LANG;if(sig===WSBM.railSig)return;WSBM.railSig=sig;
    WSBM.rail.innerHTML=l.map(function(x){return '<button type="button" data-v="'+x.vimeo+'" aria-label="'+wsbmEsc(L("Play ","شغّل ")+x.title)+'"><img alt="" loading="lazy" src="'+wsbmEsc(withT(BASE+x.thumb))+'"><span>'+wsbmEsc(x.title)+'</span></button>';}).join("");}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){requestAnimationFrame(wsbmTick);});else requestAnimationFrame(wsbmTick);
  try{window.__hamza=window.__hamza||{};window.__hamza.wsbmVoice=wsbmVoice;window.__hamza.wsbmPlayAt=wsbmPlayAt;}catch(_){}
