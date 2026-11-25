  /* ================= v1.8 ICON LABELS (Wasla, 21 Nov 2026, Tarek: "there is no indication that this is the Hamza widget") =================
     1. The Hamza orb shows a phone-call icon, with "Call Hamza" written right beneath it ("On call" during a call). The orb still opens the
        Hamza widget, where the call starts; state colours stay: ice idle, cyan pulsing in a call, amber while Hamza speaks.
     2. Every icon-only control (menu, worlds, sound, auto-orbit, camera, full screen, attach, workspace, panel buttons) gets a plain-word
        label chip: on hover or keyboard focus on desktop, on touch for 1.4 s on phones, and on touch screens all main ones together for 7 s after
        the page loads, so a first-time visitor reads every icon once. Labels are EN plus Masri Arabic and follow the language toggle.
     Read-only over the stage: no button behaviour changes. Reduced motion: chips appear without the slide. */
  var WSIL={chip:null,coachT:0,lang:"",tips:{
      wsmMenu:["Menu","القائمة"],wsenvtoggle:["Worlds","العوالم"],wsxmute:["Sound","الصوت"],wsorbit:["Auto-orbit","دوران تلقائي"],
      handsb:["Camera mode","وضع الكاميرا"],wsxfull:["Full screen","ملء الشاشة"],wsplus:["Attach","إرفاق"],wskb:["Workspace","مساحة الشغل"],hzopen:["Call Hamza","كلّم همزة"],wsuc:["Usage: items and time left","الاستهلاك والوقت المتبقي"]},
    coach:["wsmMenu","wsenvtoggle","wsxmute","wsorbit","handsb","wsxfull","wsplus","wskb"]};
  var WSIL_PHONE='<svg class="hzph" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>';
  function wsilLabel(id,el){var t=WSIL.tips[id];if(t)return L(t[0],t[1]);var a=el&&(el.getAttribute("aria-label")||el.getAttribute("title"));return a?String(a).split(/[.(]/)[0].trim():"";}
  function wsilOrb(){var b=$("hzopen");if(!b)return;
    if(!b.querySelector(".hzph"))b.insertAdjacentHTML("afterbegin",WSIL_PHONE);
    var cap=b.querySelector(".hzcap");if(!cap){cap=document.createElement("b");cap.className="hzcap";cap.setAttribute("aria-hidden","true");b.append(cap);}
    var call=b.classList.contains("call"),txt=call?(b.classList.contains("talk")?L("Hamza speaking","همزة بيتكلم"):L("On call","في مكالمة")):L("Call Hamza","كلّم همزة");
    if(cap.textContent!==txt)cap.textContent=txt;
    var al=call?L("Hamza call in progress: open the transcript","مكالمة همزة شغالة: افتح المحادثة"):L("Call Hamza: open the chat and call (V to call)","كلّم همزة: افتح الشات والمكالمة (V للمكالمة)");
    if(b.getAttribute("aria-label")!==al){b.setAttribute("aria-label",al);b.title=al;}}
  function wsilChip(){if(WSIL.chip)return WSIL.chip;var c=document.createElement("div");c.id="wsilTip";c.setAttribute("role","tooltip");document.body.append(c);WSIL.chip=c;return c;}
  function wsilPlace(chip,el,txt){var r=el.getBoundingClientRect();chip.textContent=txt;chip.style.left="0px";chip.style.top="0px";chip.classList.add("show");
    var w=chip.offsetWidth,h=chip.offsetHeight,x=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2)),y=r.bottom+6;
    if(y+h>innerHeight-8)y=r.top-h-6;chip.style.transform="translate("+Math.round(x)+"px,"+Math.round(y)+"px)";}
  function wsilShow(el){if(!el||!el.id||el.id==="hzopen")return;var t=wsilLabel(el.id,el);if(!t)return;wsilPlace(wsilChip(),el,t);}
  function wsilHide(){if(WSIL.chip)WSIL.chip.classList.remove("show");}
  function wsilTarget(e){var el=e.target&&e.target.closest?e.target.closest("button,[role=button],#wsuc"):null;if(!el)return null;
    if(WSIL.tips[el.id]||(el.classList&&el.classList.contains("mwb")))return el;return null;}
  document.addEventListener("pointerover",function(e){if(e.pointerType==="touch")return;var el=wsilTarget(e);if(el)wsilShow(el);},true);
  document.addEventListener("pointerout",function(e){if(e.pointerType==="touch")return;if(wsilTarget(e))wsilHide();},true);
  document.addEventListener("focusin",function(e){var el=wsilTarget(e);if(el)wsilShow(el);},true);
  document.addEventListener("focusout",function(){wsilHide();},true);
  document.addEventListener("pointerdown",function(e){if(e.pointerType!=="touch")return;var el=wsilTarget(e);if(!el)return;wsilShow(el);clearTimeout(WSIL.tt);WSIL.tt=setTimeout(wsilHide,1400);},true);
  // first look: every main icon names itself for 6 s
  function wsilHit(a,b){return a.x<b.x+b.w+4&&b.x<a.x+a.w+4&&a.y<b.y+b.h+3&&b.y<a.y+a.h+3;}
  function wsilCoach(){var lay=$("wsilCoach");if(!lay){lay=document.createElement("div");lay.id="wsilCoach";lay.setAttribute("aria-hidden","true");document.body.append(lay);}
    lay.innerHTML="";lay.classList.add("show");var placed=[],n=0;var cap=document.querySelector("#hzopen .hzcap");if(cap){var cr=cap.getBoundingClientRect();if(cr.width)placed.push({x:cr.left,y:cr.top,w:cr.width,h:cr.height});}
    WSIL.coach.forEach(function(id){var el=$(id);if(!el)return;if(innerWidth<600&&(id==="wsplus"||id==="wskb"))return;   // phones: the bottom row belongs to "Call Hamza"
      var r=el.getBoundingClientRect();if(r.width<8||r.bottom<0||r.top>innerHeight)return;
      var c=document.createElement("span");c.className="wsilc";c.textContent=wsilLabel(id,el);lay.append(c);var w=c.offsetWidth,h=c.offsetHeight,below=r.top<innerHeight/2;
      var box={x:Math.max(6,Math.min(innerWidth-w-6,r.left+r.width/2-w/2)),y:below?r.bottom+6:r.top-h-6,w:w,h:h};
      for(var k=0;k<4&&placed.some(function(p){return wsilHit(box,p);});k++)box.y+=below?h+4:-(h+4);   // crowded strips stack the names in rows instead of overlapping
      placed.push(box);n++;c.style.transform="translate("+Math.round(box.x)+"px,"+Math.round(box.y)+"px)";});
    if(n<3){if(!WSIL.shown&&(WSIL.tries=(WSIL.tries||0)+1)<10){lay.classList.remove("show");setTimeout(wsilCoach,1000);}else if(!WSIL.shown)lay.classList.remove("show");return;}   // the HUD may still be assembling: try again
    WSIL.shown=true;   // the HUD may still be assembling: try again
    lay.classList.add("show");clearTimeout(WSIL.coachT);WSIL.coachT=setTimeout(function(){lay.classList.remove("show");},7000);}
  setInterval(function(){try{wsilOrb();if(WSIL.lang!==LANG){var first=!WSIL.lang;WSIL.lang=LANG;if(!first)wsilCoach();}}catch(_){}},500);
  function wsilStart(){var touch=false;try{touch=matchMedia("(hover: none)").matches||innerWidth<861;}catch(_){}if(!touch){try{wsilOrb();}catch(_){}return;}   // desktop names each icon on hover and focus; touch screens get the first-look names
    setTimeout(function(){try{wsilOrb();wsilCoach();}catch(_){}},2200);}   // after the page and the HUD have landed, so the names are seen
  if(document.readyState==="complete")wsilStart();else addEventListener("load",wsilStart,{once:true});
  try{window.__hamza=window.__hamza||{};window.__hamza.iconCoach=wsilCoach;}catch(_){}
