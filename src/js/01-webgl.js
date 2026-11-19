  /* ================= WEBGL CHECK ================= */
  var GL_OK=(function(){try{var c=document.createElement("canvas");return !!(window.THREE&&(c.getContext("webgl")||c.getContext("experimental-webgl")));}catch(e){return false;}})();

