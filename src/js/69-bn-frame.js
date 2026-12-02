  /* ================= 69 · BN · ONE FRAME, EVERY SCREEN (29 Nov 2026, Tarek: "fix the screen size frame optimised for all devices") =================
     One place sets the canvas size, the pixel ratio and the composer size. It listens to resize, orientationchange and visualViewport,
     joins them into one fit per animation frame, and re-checks after a rotation (some phones report the new size late).
     The camera is never reset: the old resize handler wrote cam.tRadius on every resize (an address-bar change moved the zoom);
     now the radius is re-fitted only when the screen SHAPE changes a lot and Tarek has not touched the camera.
     Lens is aspect-aware (bnfFov): a tall phone widens a little, an ultrawide narrows a little. Added to the target lens in 18-render-loop.js.
     Weak devices: the pixel ratio cap is lower, and a frame-rate governor steps it down (and drops depth of field) when the stage runs under ~42 fps.
     Rollback: ?frame=off in the URL, or delete this file and restore the three backed-up lines in workspace/BN_frame/backup.
     Not tested in a browser, on a phone or at a measured frame rate. */
  var BNF={w:0,h:0,pr:0,asp:0,lvl:0,raf:0,fps:0,off:/[?&]frame=off\b/.test(location.search),log:[]};
  function bnfWeak(){try{return (navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=4;}catch(e){return false;}}
  function bnfCap(){var coarse=!!(window.matchMedia&&matchMedia("(pointer:coarse)").matches),cap=coarse?1.5:1.75;if(bnfWeak())cap=Math.min(cap,1.25);return cap;}
  function bnfRatio(){var steps=[1,.85,.7,.6],r=Math.min(window.devicePixelRatio||1,bnfCap())*steps[Math.min(BNF.lvl,3)];r=Math.min(r,Math.sqrt(4.5e6/Math.max(1,innerWidth*innerHeight)));   /* pixel budget: about 4.5 million drawn pixels, so 4K and ultrawide stay smooth */
    return Math.max(.75,Math.round(r*100)/100);}
  function bnfFov(){var a=innerWidth/Math.max(1,innerHeight);if(a<.75)return Math.min(10,(.75-a)*32);if(a>2.1)return -Math.min(6,(a-2.1)*8);return 0;}
  function bnfFit(why){
    if(BNF.off&&why!=="force"){try{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();if(composer)composer.setSize(innerWidth,innerHeight);}catch(e){}return;}
    if(!renderer||!camera)return;
    var w=innerWidth,h=innerHeight,pr=bnfRatio();if(w<1||h<1)return;
    if(w===BNF.w&&h===BNF.h&&pr===BNF.pr)return;
    var asp=w/h,shape=BNF.asp?Math.abs(asp-BNF.asp)/BNF.asp:1,wide=BNF.w?Math.abs(w-BNF.w)/BNF.w:1;
    BNF.w=w;BNF.h=h;BNF.pr=pr;
    try{
      renderer.setPixelRatio(pr);renderer.setSize(w,h);
      camera.aspect=asp;camera.updateProjectionMatrix();
      if(composer){if(composer.setPixelRatio)composer.setPixelRatio(pr);composer.setSize(w,h);}
      if(typeof bloom!=="undefined"&&bloom&&bloom.resolution)bloom.resolution.set(w,h);
      if(bokeh&&bokeh.uniforms&&bokeh.uniforms.aspect)bokeh.uniforms.aspect.value=asp;
      if(window.__bgFit)__bgFit();
      PHONE_W=w<640;MAXR=Math.max(70,baseRadius()*1.7);
      // camera: never reset. Re-fit the distance only when the shape changed by more than 12% (rotation, window drag) and nobody has moved the camera.
      if(shape>.12&&wide>.05&&!cameraTouched&&mode!=="focus"&&mode!=="tour")cam.tRadius=initialRadius();
      else if(cam.tRadius>MAXR)cam.tRadius=MAXR;
      if(gloves&&gloves.resize)gloves.resize();
    }catch(e){BNF.log.push(String(e&&e.message||e));}
    BNF.asp=asp;
  }
  function bnfSchedule(why){if(BNF.raf)return;BNF.raf=requestAnimationFrame(function(){BNF.raf=0;bnfFit(why);});}
  (function(){
    function later(){bnfSchedule("late");setTimeout(function(){bnfSchedule("late");},280);setTimeout(function(){bnfSchedule("late");},700);}
    addEventListener("resize",function(){bnfSchedule("resize");});
    addEventListener("orientationchange",later);
    if(window.visualViewport)visualViewport.addEventListener("resize",function(){bnfSchedule("vv");});
    if(screen.orientation&&screen.orientation.addEventListener)screen.orientation.addEventListener("change",later);
    // frame-rate governor: starts after 5 s, looks at 3 s windows, steps the ratio down when under 42 fps, never raises it back (no flip-flop)
    var n=0,t0=0,last=0,start=performance.now();
    function tick(now){
      requestAnimationFrame(tick);
      if(document.hidden||!renderer){last=0;return;}
      if(last){var dt=now-last;if(dt<250){n++;t0+=dt;}}last=now;
      if(now-start<5000||t0<3000)return;
      BNF.fps=Math.round(n/(t0/1000)*10)/10;n=0;t0=0;
      if(!BNF.off&&BNF.fps<42&&BNF.lvl<3&&!/[?&]lite=1/.test(location.search)){BNF.lvl++;if(BNF.lvl>=2&&bokeh)bokeh.enabled=false;BNF.pr=0;bnfFit("governor");BNF.log.push("fps "+BNF.fps+" -> level "+BNF.lvl);}
    }
    requestAnimationFrame(tick);
    window.__bnFrame={state:BNF,fit:function(){BNF.w=0;bnfFit("force");return {w:BNF.w,h:BNF.h,pr:BNF.pr,fov:bnfFov()};}};
    setTimeout(function(){BNF.pr=0;bnfFit("boot");},0);
  })();
