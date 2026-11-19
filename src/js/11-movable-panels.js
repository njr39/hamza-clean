  /* ================= MOVABLE PANELS (mouse or a pinch) ================= */
  var PANELS=[],pxN=0,pyN=0,saved={};
  try{saved=JSON.parse(localStorage.getItem("cerebro.panels")||"{}");}catch(e){}
  function placePanel(el,x,y){x=Math.max(4,Math.min(innerWidth-80,x));y=Math.max(4,Math.min(innerHeight-40,y));el.style.left=x+"px";el.style.top=y+"px";el.classList.add("moved");}
  function savePanels(){var o={};PANELS.forEach(function(id){var el=$(id);if(el.classList.contains("moved"))o[id]={x:parseFloat(el.style.left),y:parseFloat(el.style.top)};});try{localStorage.setItem("cerebro.panels",JSON.stringify(o));}catch(e){}}
  function resetPanels(){PANELS.forEach(function(id){var el=$(id);el.classList.remove("moved");el.style.left="";el.style.top="";});try{localStorage.removeItem("cerebro.panels");}catch(e){}}
  PANELS.forEach(function(id){var el=$(id);if(saved[id])placePanel(el,saved[id].x,saved[id].y);var drag=null;
    el.addEventListener("pointerdown",function(e){if(e.button!==0||/INPUT|BUTTON|SELECT|TEXTAREA|VIDEO|IMG|A/.test(e.target.tagName)||(e.target.closest&&e.target.closest(".th,.x,.out,#log")))return;
      var r=el.getBoundingClientRect();drag={dx:e.clientX-r.left,dy:e.clientY-r.top,x0:e.clientX,y0:e.clientY,on:false};});
    addEventListener("pointermove",function(e){if(!drag)return;if(!drag.on&&Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)<6)return;
      if(!drag.on){drag.on=true;el.classList.add("grabbed");el.style.translate="0px 0px";}placePanel(el,e.clientX-drag.dx,e.clientY-drag.dy);userInput();});
    addEventListener("pointerup",function(){if(drag&&drag.on){el.classList.remove("grabbed");savePanels();}drag=null;});});
  addEventListener("mousemove",function(e){pxN=e.clientX/innerWidth*2-1;pyN=e.clientY/innerHeight*2-1;});
  function parallax(){if(REDUCED)return;PANELS.forEach(function(id,i){var el=$(id);if(el.classList.contains("grabbed"))return;var k=[5,8,6,4,3][i];
    el.style.translate=(-pxN*k).toFixed(1)+"px "+(-pyN*k).toFixed(1)+"px";});}

