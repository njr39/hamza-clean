  /* ================= UI/UX AUDIT FIXES (HAMZA_UI_UX_Audit_and_Fix_Instructions_2026-11-25, approved by 39 "go ahead, all at once") =================
     B1 top bar: sound, auto-orbit and full screen (plus camera and the view switch on phones) fold into one "More" button.
     B2 arrival: the sphere fills the frame on desktop; phones arrive on the whole sphere, then ease in; one arrival line for 5 s.
     A4 panels open on the free right side on desktop, never over the core.
     B6 the agent card sits beside its agent once the camera has landed.
     A5 empty panels show one sentence and one action; add-forms sit behind a button.
     Part C: auto-orbit is off until asked for. Assumption (39 to confirm): the palette ban covers the interface, not the 3D worlds. */
  function afL(en,ar){return typeof L==="function"?L(en,ar):en;}
  // ---------- B1: More ----------
  (function(){function build(){var hw=document.querySelector(".wshardware");if(!hw)return false;if(document.getElementById("uimore"))return true;
      var b=document.createElement("button");b.id="uimore";b.type="button";b.setAttribute("aria-haspopup","true");b.setAttribute("aria-expanded","false");b.setAttribute("aria-label",afL("More controls","تحكم أكتر"));b.title=afL("More","أكتر");
      b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="5" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="19" cy="12" r="1.8" fill="currentColor"/></svg>';
      hw.appendChild(b);var names={wsxmute:afL("Sound","الصوت"),wsorbit:afL("Auto-orbit","دوران تلقائي"),wsxfull:afL("Full screen","ملء الشاشة"),handsb:afL("Camera mode","الكاميرا")};
      Object.keys(names).forEach(function(id){var x=document.getElementById(id);if(x)x.setAttribute("data-more",names[id]);});
      var set=function(on){hw.classList.toggle("more-open",on);b.setAttribute("aria-expanded",on?"true":"false");};
      b.addEventListener("click",function(e){e.stopPropagation();set(!hw.classList.contains("more-open"));});
      document.addEventListener("pointerdown",function(e){if(hw.classList.contains("more-open")&&!hw.contains(e.target))set(false);},true);
      document.addEventListener("keydown",function(e){if(e.key==="Escape"&&hw.classList.contains("more-open")){set(false);b.focus();}});
      document.documentElement.classList.add("uimore-on");
      try{WSIL.tips.uimore=["More","أكتر"];WSIL.coach=innerWidth<=640?["wsmMenu","wsenvtoggle","uimore","wsplus","wskb"]:["wsmMenu","wsenvtoggle","handsb","uimore","wsplus","wskb"];}catch(_){}   // the first-run labels only point at what is still on the bar
      return true;}
    var n=0,iv=setInterval(function(){if(build()||++n>40)clearInterval(iv);},250);})();
  // ---------- Part C: auto-orbit off until asked for ----------
  try{var afOrb=null;try{afOrb=localStorage.getItem("cerebro.autoOrbit");}catch(_){}if(afOrb!=="on"){autoOrbit=false;setTimeout(function(){try{wsOrbitSync();}catch(_){}},1500);}
    setTimeout(function(){var o=document.getElementById("wsorbit");if(o)o.addEventListener("click",function(){setTimeout(function(){try{localStorage.setItem("cerebro.autoOrbit",autoOrbit?"on":"off");}catch(_){}},50);});},2000);}catch(_){}
  // ---------- B2: arrival framing + arrival line ----------
  (function(){if(!GL_OK)return;var tv=Math.tan(23*Math.PI/180),t0=performance.now(),first=true;
    function fill(frac,byWidth){var a=innerWidth/innerHeight;return R/(frac*tv*(byWidth?a:1));}   // camera distance at which the sphere fills "frac" of the height (or width)
    function want(){if(innerWidth>768)return fill(.58,false);var t=(performance.now()-t0-2600)/2600;return t<0?fill(.8,true):Math.max(fill(1.05,true),fill(.8,true)*(1-Math.min(1,t)*.42));}
    var iv=setInterval(function(){var el=performance.now()-t0;if(cameraTouched||typeof HZORB!=="undefined"&&HZORB||mode!=="free"||el>9000){clearInterval(iv);return;}if(el<900)return;try{if(first){first=false;var def=innerWidth>768?baseRadius():initialRadius();if(cam.tRadius<def-.8&&innerWidth>768){clearInterval(iv);return;}}   // a saved camera (42-workspace-memory.js) wins
      cam.tRadius=want();}catch(_){}},120);
    setTimeout(function(){if(document.getElementById("uiarrive"))return;var d=document.createElement("div");d.id="uiarrive";d.setAttribute("role","status");d.textContent=afL("Ask Hamza anything, or type tour.","اسأل همزة أي حاجة، أو اكتب tour.");document.body.appendChild(d);
      requestAnimationFrame(function(){d.classList.add("show");});var off=function(){d.classList.remove("show");setTimeout(function(){d.remove();},600);removeEventListener("pointerdown",off,true);removeEventListener("keydown",off,true);};
      setTimeout(off,7600);addEventListener("pointerdown",off,true);addEventListener("keydown",off,true);},2800);})();
  // ---------- A4: panels open on the free right side (desktop), below the top bar, never over the core ----------
  if(typeof hqPlace==="function"){var afPlace0=hqPlace;hqPlace=function(id){afPlace0(id);try{var el=HQ.el[id],w=HQ.st[id];if(!el||!w||!w.open||w.moved||hqSheet()||innerWidth<1100)return;
      var E=16,wd=el.offsetWidth||parseFloat(el.style.width)||460,k=HQ.order.filter(function(x){return HQ.st[x].open&&!HQ.st[x].moved;}).indexOf(id);if(k<0)k=0;
      var carding=document.body.classList.contains("carding")&&document.getElementById("acard").getBoundingClientRect().left>innerWidth/2;
      el.style.left=Math.round(carding?E+k*26:innerWidth-wd-E-k*26)+"px";el.style.top=Math.round(112+k*26)+"px";}catch(_){}};}
  // ---------- B6: the agent card sits beside its agent ----------
  if(typeof openCard==="function"){var afOC=openCard,afRun=0;openCard=function(code,m){var r=afOC(code,m),run=++afRun;try{var el=$("acard");
      if(innerWidth>=1100&&nodes[code]&&!el.classList.contains("moved")){var go=function(){if(run!==afRun||!el.classList.contains("show")||el.classList.contains("moved"))return;var n=nodes[code],obj=n.group||coreGroup,v=new THREE.Vector3();obj.getWorldPosition(v);v.project(camera);
          var rc=$("gl").getBoundingClientRect(),ax=rc.left+(v.x+1)/2*rc.width,ay=rc.top+(1-v.y)/2*rc.height,cw=el.offsetWidth,ch=el.offsetHeight,gap=Math.min(96,innerWidth*.06);
          var right=ax+gap+cw<innerWidth-16,x=right?ax+gap:ax-gap-cw,y=ay-ch*.35;x=Math.max(16,Math.min(innerWidth-cw-16,x));y=Math.max(112,Math.min(innerHeight-ch-120,y));
          el.style.setProperty("--af-x",Math.round(x)+"px");el.style.setProperty("--af-y",Math.round(y)+"px");el.classList.add("uibeside");};
        (typeof saLanded==="function"?saLanded():new Promise(function(ok){setTimeout(ok,1400);})).then(go);}}catch(_){}return r;};}
  if(typeof closeCard==="function"){var afCC=closeCard;closeCard=function(){afRun++;try{var el=$("acard");el.classList.remove("uibeside");}catch(_){}return afCC.apply(this,arguments);};}
  // ---------- A5: empty states and collapsed add-forms ----------
  function afBrief(){try{Object.keys(HQ.st).forEach(function(k){if(HQ.st[k].open)hqClose(k);});}catch(_){}var c=document.getElementById("wscmd");if(c){c.focus();if(!c.value)c.value="@Karsa ";c.dispatchEvent(new Event("input",{bubbles:true}));try{c.setSelectionRange(c.value.length,c.value.length);}catch(_){}}}
  function afEmpty(b,text,label,fn){var e=b.querySelector(":scope>.uiempty");if(!e){e=document.createElement("div");e.className="uiempty";e.innerHTML='<p></p><button type="button" class="uiempty-go"></button>';b.insertBefore(e,b.firstChild);}
    e.querySelector("p").textContent=text;var g=e.querySelector("button");g.textContent=label;g.onclick=fn;return e;}
  function afCollapse(b,form,label){if(!form||form.getAttribute("data-af"))return;form.setAttribute("data-af","1");form.classList.add("af-hidden");var t=document.createElement("button");t.type="button";t.className="hqbtn af-add";t.textContent=label;
    t.onclick=function(){form.classList.remove("af-hidden");t.remove();var i=form.querySelector("input,select");if(i)i.focus();};form.parentNode.insertBefore(t,form);}
  function afPanel(id,b){if(b.querySelector(":scope>.empty")&&/Loading|بيحمّل/.test(b.textContent))return;
    var zero=function(sel){var x=b.querySelector(sel);return !!x;};
    if(id==="insights"){var big=b.querySelector(".hqbig b"),none=big&&big.textContent.trim()==="—"&&!b.querySelector(".hqneed")&&[].every.call(b.querySelectorAll(".hqdist .l b"),function(x){return x.textContent.trim()==="0";});
      b.classList.toggle("uiz",!!none);if(none)afEmpty(b,afL("No projects are running. Give Karsa a brief and the numbers appear here.","مفيش مشاريع شغالة. ابعت brief لكرسة والأرقام هتظهر هنا."),afL("+ Start New Brief","+ ابدأ Brief جديد"),afBrief);else{var e=b.querySelector(":scope>.uiempty");if(e)e.remove();}}
    else if(id==="projects"){var em=b.querySelector(".hqrows .empty"),on=b.querySelector(".hqchips .on"),all=em&&on&&on.getAttribute("data-f")==="All";b.classList.toggle("uiz",!!all);
      if(all)afEmpty(b,afL("No projects yet. Brief Hamza or Karsa and the project appears here by itself.","لسه مفيش مشاريع. ابعت brief لهمزة أو كرسة والمشروع هيظهر هنا لوحده."),afL("+ Start New Brief","+ ابدأ Brief جديد"),afBrief);else{var e2=b.querySelector(":scope>.uiempty");if(e2)e2.remove();}
      afCollapse(b,b.querySelector(".hqadd"),afL("+ New project","+ مشروع جديد"));}
    else if(id==="calendar"){afCollapse(b,b.querySelector(".hqadd"),afL("+ Add date","+ ضيف ميعاد"));var g=b.querySelector(".hqgsync");if(g&&/fetch failed|Failed to fetch/i.test(g.textContent)&&!g.getAttribute("data-af")){g.setAttribute("data-af","1");g.classList.add("uierr");
        g.textContent=afL("Calendar could not load. Check the connection, then press Retry.","الكالندر محمّلش. شوف الاتصال ودوس Retry.");var rb=document.createElement("button");rb.type="button";rb.className="hqbtn";rb.textContent=afL("Retry","جرّب تاني");rb.onclick=function(){try{hqRender("calendar");}catch(_){}};g.appendChild(rb);}}
    else if(id==="board"){var be=b.querySelector(".empty");b.classList.toggle("uiz1",!!be);}}
  if(typeof hqOpen==="function"){var afHQ=hqOpen,afObs={};hqOpen=function(id,opts,who){var r=afHQ(id,opts,who);try{var el=HQ.el&&HQ.el[id],b=el&&el.querySelector(".hqb");
      if(b&&!afObs[id]){var busy=false,run=function(){if(busy)return;busy=true;try{afPanel(id,b);}catch(_){}setTimeout(function(){busy=false;},0);};afObs[id]=new MutationObserver(run);afObs[id].observe(b,{childList:true});run();}}catch(_){}return r;};}
  window.__hamza=window.__hamza||{};window.__hamza.auditFix="2026-11-25";
