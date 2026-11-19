  /* ================= v1.10 LANGUAGE: English / Egyptian Arabic ================= */
  var I18N=[
    ["hzmute",null,"Mute","كتم"],["work",null,"Panels","اللوحات"],["roll",null,"Roll call","نداء الفريق"],
    ["full",null,"Full screen","ملء الشاشة"],
    ["task","placeholder","Task for one agent","مهمة لـ agent واحد"],
    ["ctask","placeholder","Chain of two","سلسلة من اتنين"],["note","placeholder","Note (required to send back)","ملاحظة (لازم عشان ترجّعها)"],
    ["approve",null,"Approve","وافق"],["sendback",null,"Send back","رجّعها"],["mailto","placeholder","Leave empty to not email","سيبه فاضي لو مش عايز تبعت إيميل"],
    ["prdb",null,"Attach PRD","ارفع PRD"],["prdx",null,"Remove","شيله"],["prdtalk",null,"Talk to Hamza","كلّم همزة"],["hzx",null,"Hide","اخفي"],["glx",null,"Hide","اخفي"],["gbtn",null,"Connect","ادخل"]
  ];
  var ACT_AR={status:"بيشوف الحالة",list_waiting:"بيشوف اللي مستنيك",agents:"بيقرا الفريق",give_task:"بيدّي مهمة",ask_agent:"بيسأل",roll_call:"بينادي الفريق",
    prepare_approval:"بيجهّز موافقتك",confirm_approval:"بيوافق",send_back:"بيرجّعها",propose_change:"بيقترح تغيير",prepare_change:"بيجهّز التغيير",confirm_change:"بيخلّيه live",round_up:"بيقفل المكالمة"};
  function applyLang(){
    var ar=LANG==="ar";document.documentElement.lang=ar?"ar":"en";document.documentElement.dir=ar?"rtl":"ltr";
    document.querySelectorAll("#langb button").forEach(function(b){b.classList.toggle("on",b.dataset.l===LANG);});
    I18N.forEach(function(r){var el=$(r[0]);if(!el)return;var v=ar?r[3]:r[2];if(r[1])el.setAttribute(r[1],v);else el.textContent=v;});
    var hzo=$("hzopen");if(hzo)hzo.querySelector("span").textContent=L("Hamza","همزة");
    if($("tog"))$("tog").textContent=PHONE?($("top").classList.contains("expanded")?L("Close","اقفل"):L("Menu","القايمة")):L("Menu","القايمة");
    $("snd").textContent=L("Sound: ","الصوت: ")+(soundOn?L("on","شغال"):L("off","مقفول"));
    $("handsb").textContent=L("Camera mode: ","الكاميرا: ")+(HANDS?L("on","شغالة"):L("off","مقفولة"));
    var tabs={projects:["Projects","المشاريع"],portfolio:["Portfolio","البورتفوليو"],insights:["Insights","المؤشرات"]};
    document.querySelectorAll("#dock .tabs button").forEach(function(b){var t=tabs[b.dataset.t];if(t)b.textContent=ar?t[1]:t[0];});
    var mr=document.querySelector("#mailrow label");if(mr)mr.textContent=L("EMAIL TO","إيميل لـ");
    $("hzwh").firstChild.nodeValue=L("HAMZA ","همزة ");$("livewh").firstChild.nodeValue=L("LIVE ","مباشر ");
    $("livemin").textContent=$("live").classList.contains("min")?L("Show","اظهر"):L("Hide","اخفي");
    var gl=$("glegend");if(gl){var rows=gl.querySelectorAll("div"),G2=[["Point","move the cursor","شاوِر","حرّك المؤشر"],["Quick pinch","tap / select","قرصة سريعة","دوس / اختار"],["Pinch and move","rotate the sphere, or drag a panel","اقرص وحرّك","لِف الكورة أو اسحب لوحة"],["Two-hand pinch","zoom in and out","قرصة بالإيدين","قرّب وبعّد"],
      ["Open hand, swipe","next or previous agent","إيد مفتوحة واسحب","الـ agent اللي بعده أو قبله"],["Hold a fist","close the card","اقفل إيدك","اقفل الكارت"],["Hold thumbs up","approve","صباع لفوق","موافقة"],["Hold thumbs down","send back","صباع لتحت","رجّعها"]];   // v1.25 all eight rows, in the order of the legend
      gl.querySelector("b").textContent=L("CAMERA MODE · GESTURES","الكاميرا · الحركات");rows.forEach(function(r,i){if(!G2[i])return;r.querySelector("i").textContent=ar?G2[i][2]:G2[i][0];r.querySelector("span").textContent=ar?G2[i][3]:G2[i][1];});}
    try{hzSet(HZ.state,HZ.state==="off"?"":null);hzMute(hzMuted);}catch(e){}
    try{renderLive();}catch(e){}
  }
  document.querySelectorAll("#langb button").forEach(function(b){b.onclick=function(e){e.stopPropagation();LANG=b.dataset.l;try{localStorage.setItem("cerebro.lang",LANG);}catch(x){}applyLang();};});
