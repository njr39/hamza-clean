  /* ================= v1.5 LIVE BUILDS (Tarek, 21 Nov 2026) =================
     When Banna or Wasla change the stage, the brain builds it and sends "build_landed". No manual refresh:
     - a change only to the CSS swaps the stylesheet in place with a cache-buster: the new sheet loads first, then the old one is removed,
       so there is no reload and no flicker;
     - any other change needs the page bundle again. The page reloads by itself and comes straight back where it was (42-workspace-memory.js:
       panels, camera, chats). It never reloads during a call or text chat with Hamza, or while Tarek is typing: it waits, says the update
       is ready, and loads the moment the call ends. */
  var LB={pending:null,timer:null};
  function lbBusy(){var busy=false;try{busy=!!(HZ&&HZ.state&&HZ.state!=="off");}catch(e){}try{busy=busy||!!(HZT&&HZT.state&&HZT.state!=="off");}catch(e){}
    try{var a=document.activeElement;if(a&&/TEXTAREA|INPUT/.test(a.tagName)&&String(a.value||"").trim())busy=true;}catch(e){}return busy;}
  function lbSwapCss(v){var olds=[].slice.call(document.querySelectorAll('link[rel="stylesheet"]')).filter(function(l){return /dist\/stage\.css/.test(l.getAttribute("href")||"");});
    if(!olds.length)return;var old=olds[olds.length-1],nl=old.cloneNode();nl.setAttribute("href","dist/stage.css?v="+v);
    nl.onload=function(){olds.forEach(function(l){if(l!==nl&&l.parentNode)l.parentNode.removeChild(l);});};
    nl.onerror=function(){if(nl.parentNode)nl.parentNode.removeChild(nl);};old.parentNode.insertBefore(nl,old.nextSibling);}
  function lbReload(){try{wsmemSave();}catch(e){}location.reload();}
  function lbTry(){if(!LB.pending)return;if(lbBusy())return;LB.pending=null;clearInterval(LB.timer);LB.timer=null;
    try{toast(L("Loading the new build…","بيحمّل التحديث الجديد…"));}catch(e){}setTimeout(lbReload,900);}
  function lbOnEvent(e){if(!e||e.type!=="build_landed")return;var who=e.agent||e.code||L("The team","الفريق");
    if(e.kind==="css"){lbSwapCss(e.v||Date.now());try{toast(who+L("'s change is live.","، التعديل بقى live."));}catch(_){}return;}
    LB.pending=e;
    if(lbBusy()){try{toast(who+L("'s update is ready. It loads when you finish the call.","، التحديث جاهز. هيتحمّل لما تخلّص المكالمة."));}catch(_){}
      if(!LB.timer)LB.timer=setInterval(lbTry,2000);return;}
    lbTry();}
