  /* Keep the camera position across refreshes; interaction surfaces open only on request. */
  var WSMEM={key:"cerebro.workspace.v1",day:864e5,restored:false,saved:null};
  function wsmemSnap(){var s={at:Date.now(),hzw:false,hq:[],chat:null,decide:false,refs:false,cam:null,focus:null};
    try{s.hzw=$("hzw").classList.contains("show");}catch(e){}
    try{HQ.order.forEach(function(id){var w=HQ.st[id];if(w&&w.open&&!w.min){var o=w.opts?JSON.parse(JSON.stringify(w.opts)):null;if(o)delete o.keep;s.hq.push({id:id,opts:o});}});}catch(e){}
    try{if(WSH&&WSH.on){s.chat=WSH.open||null;s.decide=!WSH.bmin;}}catch(e){}
    try{s.refs=document.body.classList.contains("refson");}catch(e){}
    try{if(GL_OK)s.cam={t:cam.tTheta,p:cam.tPhi,r:cam.tRadius,oy:orbit.rotation.y};}catch(e){}
    try{if(mode==="focus"&&focusCode)s.focus=focusCode;}catch(e){}
    return s;}
  function wsmemSave(){if(!WSMEM.restored)return;   // never overwrite the saved layout with the empty page we booted into
    try{var s=wsmemSnap(),j=JSON.stringify(s);if(j.replace(/"at":\d+/,"")!==WSMEM.saved){WSMEM.saved=j.replace(/"at":\d+/,"");localStorage.setItem(WSMEM.key,j);}}catch(e){}}
  function wsmemLoad(){try{var s=JSON.parse(localStorage.getItem(WSMEM.key)||"null");return s&&s.at&&Date.now()-s.at<WSMEM.day?s:null;}catch(e){return null;}}
  // a saved layout means Tarek is coming back, not arriving: the phone's auto tour does not hijack the view
  try{if(wsmemLoad())tourStarted=true;}catch(e){}
  function wsmemRestore(){if(WSMEM.restored)return;WSMEM.restored=true;var s=wsmemLoad();if(!s)return;
    try{if(s.cam&&GL_OK){cam.tTheta=cam.theta=s.cam.t;cam.tPhi=cam.phi=s.cam.p;cam.tRadius=cam.radius=s.cam.r;if(typeof s.cam.oy==="number")orbit.rotation.y=s.cam.oy;}}catch(e){}
  }
  // restore once the brain has said hello (agents built), or after 4 s anyway (brain offline: the layout still comes back)
  setTimeout(wsmemRestore,4000);
  setInterval(wsmemSave,1500);
  try{addEventListener("pagehide",wsmemSave);document.addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden")wsmemSave();});}catch(e){}
