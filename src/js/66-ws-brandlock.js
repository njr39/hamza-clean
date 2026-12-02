/* 29 Nov 2026 WS: NOJARA logo lock. If anything removes #brand, empties it, or moves it out of the top bar / body, put it back at once. Never touches the image source or the approval controls. */
(function(){
  var SRC="assets/nojara-logo-white.png",keep=null,busy=false;
  function wsbl(){
    if(busy)return;busy=true;
    try{
      var b=document.getElementById("brand");
      if(b&&!keep)keep=b;
      if(!b&&keep){b=keep;}
      if(!b){b=document.createElement("div");b.id="brand";b.innerHTML='<img src="'+SRC+'" alt="NOJARA"><span>HAMZA</span>';keep=b;}
      if(!b.querySelector("img")){var im=document.createElement("img");im.src=SRC;im.alt="NOJARA";b.insertBefore(im,b.firstChild);}
      var host=document.getElementById("hzTopBar");
      var slot=host&&host.querySelector(".hz-top-center-logos");
      var want=(document.body.classList.contains("wshud")&&slot)?slot:document.body;
      if(b.parentNode!==want&&!(want===document.body&&b.parentNode&&b.parentNode.id==="hzTopBar"))want.appendChild(b);
      ["display","visibility","opacity"].forEach(function(p){if(b.style.getPropertyValue(p))b.style.removeProperty(p);});
      if(b.hasAttribute("hidden"))b.removeAttribute("hidden");
      if(b.getAttribute("aria-hidden"))b.removeAttribute("aria-hidden");
    }catch(e){}
    busy=false;
  }
  try{new MutationObserver(wsbl).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["class","style","hidden","aria-hidden"]});}catch(e){}
  setInterval(wsbl,1000);wsbl();
})();
