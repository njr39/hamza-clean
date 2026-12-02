  /* ================= HOT-PATCH BRIDGE (BN, 30 Nov 2026, Rev 2) =================
     The brain sends {type:"hot_patch", files:[...]} when only vendor/env/hot/*.js changed. Each file is fetched and swapped in place by
     vendor/env/hot/hz-hot-core.js: no reload, the renderer, the camera, the WebSocket, calls and text inputs are not touched.
     Only a syntax error or a module that does not register (critical) falls back to the stage's own dark reload (43-live-build.js: waits for a call to end). */
  var BNHOT={core:null,loading:null,raf:0,last:0,q:Promise.resolve()};
  function bnHotCore(){if(BNHOT.core)return Promise.resolve(BNHOT.core);if(BNHOT.loading)return BNHOT.loading;
    BNHOT.loading=new Promise(function(ok,no){var s=document.createElement("script");s.src=withT(BASE+"/vendor/env/hot/hz-hot-core.js?v="+Date.now());s.onload=function(){ok(window.HZ_HOT_CORE);};s.onerror=function(){no(new Error("core not loaded"));};document.head.appendChild(s);})
    .then(function(c){c.init({THREE:THREE,scene:scene,camera:camera,log:function(){try{console.log.apply(console,["[hot]"].concat([].slice.call(arguments)));}catch(e){}}});BNHOT.core=c;
      var tick=function(t){BNHOT.raf=requestAnimationFrame(tick);var dt=Math.min(.1,(t-(BNHOT.last||t))/1000);BNHOT.last=t;try{c.update(dt,t/1000);}catch(e){}};BNHOT.raf=requestAnimationFrame(tick);
      window.HZ_HOT=c;return c;});
    return BNHOT.loading;}
  function bnHotFallback(why,files){try{console.warn("[hot] critical, dark reload:",why);}catch(e){}try{lbOnEvent({type:"build_landed",kind:"js",agent:"hot-patch",files:files||[],v:Date.now()});}catch(e){}}
  function bnHotOne(core,rel){var m=/vendor\/env\/hot\/([a-z0-9-]+)\.js$/i.exec(rel);if(!m||m[1]==="hz-hot-core")return Promise.resolve(null);
    return fetch(withT(BASE+"/"+rel+"?v="+Date.now()),{cache:"no-store"}).then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.text();}).then(function(src){var res=core.apply(m[1],src);res.name=m[1];return res;});}
  function bnHotOnEvent(e){if(!e||e.type!=="hot_patch"||!e.files||!e.files.length)return;
    BNHOT.q=BNHOT.q.then(function(){return bnHotCore().then(function(core){return Promise.all(e.files.map(function(f){return bnHotOne(core,f);}));}).then(function(rs){var crit=null,bad=null,okN=0;
      rs.forEach(function(r){if(!r)return;if(r.ok)okN++;else if(r.critical)crit=crit||(r.name+": "+r.reason);else bad=bad||(r.name+": "+r.reason);});
      if(crit){bnHotFallback(crit,e.files);return;}
      try{toast(bad?L("Update kept the old version: ","التحديث اتأجل: ")+bad:L("Update applied live, nothing reloaded.","التحديث اتطبّق live من غير إعادة تحميل."));}catch(_){}
    }).catch(function(err){bnHotFallback(String(err&&err.message||err),e.files);});});}
