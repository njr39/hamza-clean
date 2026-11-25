  /* 58 UI contract v1 (25 Nov 2026, 39; GLOBAL_UI_AND_SCENE_CONTRACT S1 + S3). Additive only: it decorates the world bar that 29-env-scenes.js draws.
     S1: the world bar title becomes a breadcrumb, "Sphere Core > <world>", and Sphere Core takes you back in one tap (44px target).
     S3: "No brief running here yet" becomes a glass card with one sentence and "+ Start New Brief", which puts "@Karsa " in the command bar. */
  (function(){
    function uiCrumb(el){var b=el.querySelector(".eh b");if(!b||b.getAttribute("data-crumb"))return;var name=b.textContent;b.setAttribute("data-crumb","1");
      b.innerHTML='<button type="button" class="uicr-root">'+esc(L("Sphere Core","الكور"))+'</button><span class="uicr-sep" aria-hidden="true">›</span><span class="uicr-here">'+esc(name)+'</span>';
      b.querySelector(".uicr-root").onclick=function(){var bk=el.querySelector(".bk");if(bk)bk.click();};}
    function uiEmpty(el){var st=el.querySelector(".st");if(!st)return;var none=/No brief running here yet|مفيش brief شغال هنا لسه/.test(st.textContent),c=el.querySelector(".uiempty");
      if(none&&!c){c=document.createElement("div");c.className="uiempty";
        c.innerHTML='<p>'+esc(L("Nothing is running in this world yet. Give Karsa a brief and the team picks it up.","مفيش شغل في العالم ده لسه. ادّي كارسا brief والفريق يمسكه."))+'</p><button type="button" class="uiempty-go">'+esc(L("+ Start New Brief","+ ابدأ brief جديد"))+'</button>';
        el.insertBefore(c,el.querySelector(".hint")||null);
        c.querySelector("button").onclick=function(){var i=document.getElementById("wscmd");if(!i)return;i.value="@Karsa ";try{i.focus();i.setSelectionRange(i.value.length,i.value.length);i.dispatchEvent(new Event("input",{bubbles:true}));}catch(_){}};}
      if(c)c.hidden=!none;st.classList.toggle("uihide",none);}
    setInterval(function(){try{var el=document.getElementById("envhud");if(el&&el.classList.contains("show")){uiCrumb(el);uiEmpty(el);}}catch(_){}},600);
  })();
