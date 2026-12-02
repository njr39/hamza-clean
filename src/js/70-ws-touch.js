  /* ================= 70 · WS · TOUCH PARITY AND VISIBLE-AREA VARS (29 Nov 2026) =================
     Touch on the stage canvas (#gl): a double tap (two taps within 320 ms and 28 px) and a long press (550 ms, finger moves under 10 px)
     send ONE dblclick to the canvas, so tweaks, pins and avatars open exactly like a mouse double-click. A second finger cancels both,
     so the existing two-finger pinch zoom in 08-camera.js is untouched. Also sets --ws-kb (keyboard height) and --ws-vh from visualViewport,
     and re-runs after rotation. Rollback: delete this file. Not tested on a real phone. */
  (function wsTouch(){
    var gl=null,last={t:0,x:0,y:0},press=0,pd=null,lastFire=0;
    function fire(x,y){var n=performance.now();if(n-lastFire<400)return;lastFire=n;gl=gl||document.getElementById("gl");if(!gl)return;
      try{gl.dispatchEvent(new MouseEvent("dblclick",{bubbles:true,cancelable:true,clientX:x,clientY:y,view:window}));}catch(_){}
      try{if(navigator.vibrate)navigator.vibrate(8);}catch(_){}}
    function clear(){if(press){clearTimeout(press);press=0;}pd=null;}
    function bind(){gl=document.getElementById("gl");if(!gl)return false;
      gl.addEventListener("touchstart",function(e){if(e.touches.length!==1){clear();last.t=0;return;}var t=e.touches[0];pd={x:t.clientX,y:t.clientY};clear();pd={x:t.clientX,y:t.clientY};
        press=setTimeout(function(){press=0;if(pd){fire(pd.x,pd.y);last.t=0;pd=null;}},550);},{passive:true});
      gl.addEventListener("touchmove",function(e){if(!pd)return;if(e.touches.length!==1){clear();return;}var t=e.touches[0];if(Math.hypot(t.clientX-pd.x,t.clientY-pd.y)>10)clear();},{passive:true});
      gl.addEventListener("touchend",function(e){var had=!!pd,p=pd;clear();if(!had||e.touches.length||!p)return;var n=performance.now();
        if(n-last.t<320&&Math.hypot(p.x-last.x,p.y-last.y)<28){fire(p.x,p.y);last.t=0;}else{last.t=n;last.x=p.x;last.y=p.y;}},{passive:true});
      gl.addEventListener("touchcancel",function(){clear();last.t=0;},{passive:true});return true;}
    function vars(){var r=document.documentElement.style,vv=window.visualViewport,h=vv?vv.height:innerHeight;
      r.setProperty("--ws-vh",Math.round(h)+"px");var kb=vv?Math.max(0,innerHeight-vv.height-vv.offsetTop):0;r.setProperty("--ws-kb",(kb>80?Math.round(kb):0)+"px");}
    var raf=0;function sched(){if(raf)return;raf=requestAnimationFrame(function(){raf=0;vars();});}
    window.addEventListener("resize",sched);window.addEventListener("orientationchange",function(){sched();setTimeout(sched,250);setTimeout(sched,700);});
    if(window.visualViewport){visualViewport.addEventListener("resize",sched);visualViewport.addEventListener("scroll",sched);}
    vars();if(!bind())document.addEventListener("DOMContentLoaded",bind);
    try{window.__hamza=window.__hamza||{};window.__hamza.wsFrame=function(){return{vh:document.documentElement.style.getPropertyValue("--ws-vh"),kb:document.documentElement.style.getPropertyValue("--ws-kb")};};}catch(_){}
  })();
