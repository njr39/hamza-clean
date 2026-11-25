/* ================= v2.2 SOUND PANEL (Wasla, 25 Nov 2026, Karsa's order: sound controls and render layer for sm-audio) =================
   A frosted-glass spatial card (master volume, mute, guardian switch) and an on-stage sound-state chip in cobalt and ice-cyan.
   - Master volume and Mute drive SM.setVolume / SM.setMuted (vendor/sm-audio.js) and scale the stage synth master too, so both layers obey one slider.
   - Guardian = the stage's own sound switch (#snd, localStorage cerebro.sound): off means no sound and no vibration, at once. One switch, three places.
   - State chip: always a word next to the colour (Sound ready / Playing / Muted / Guardian off), never colour alone.
   - Reach: real buttons (hands pinch-tap them, hzPress finds them by label), stage_show action "sound" for voice, Escape or fist closes.
   - HUD layering: z-index 58, above the dock, below Hamza and approval holds. Corner-bracket reticle on the open card. Draft and approvals untouched.
   Names start with wssp. */
  var WSSP={open:false,el:null,chip:null,lastOn:null,lastKey:"",pl:0};
  function wsspSM(){return window.SM||null;}
  function wsspState(){var s=null;try{s=wsspSM()&&SM.state();}catch(_){}return s||{volume:.9,muted:false,armed:false,last:"",lastAt:0};}
  function wsspApplyStage(){try{var st=wsspState();if(master&&AC)master.gain.setTargetAtTime(st.muted||!soundOn?0:.55*(st.volume/.9>1?1:st.volume/.9),AC.currentTime,.03);}catch(_){}}
  function wsspKind(){var st=wsspState();if(!soundOn)return"off";if(st.muted||st.volume<=0)return"muted";if(Date.now()-(st.lastAt||0)<700)return"play";return st.armed?"ready":"wait";}
  function wsspLabel(k){return{off:L("Guardian off","الحارس مقفول"),muted:L("Muted","مكتوم"),play:L("Playing","شغّال"),ready:L("Sound ready","الصوت جاهز"),wait:L("Tap to wake sound","المس لتفعيل الصوت")}[k];}
  function wsspBuild(){
    var c=document.createElement("button");c.id="wssp-chip";c.type="button";c.setAttribute("aria-haspopup","dialog");c.setAttribute("aria-expanded","false");
    c.innerHTML='<i class="wssp-dot" aria-hidden="true"></i><span class="wssp-chip-t"></span>';
    c.onclick=function(e){e.stopPropagation();wsspToggle();};document.body.appendChild(c);WSSP.chip=c;
    var d=document.createElement("section");d.id="wssp";d.setAttribute("role","dialog");d.setAttribute("aria-label",L("Sound controls","التحكم في الصوت"));d.hidden=true;
    d.innerHTML='<i class="wssp-b tl"></i><i class="wssp-b tr"></i><i class="wssp-b bl"></i><i class="wssp-b br"></i>'+
      '<header><b>'+L("Sound","الصوت")+'</b><span id="wssp-st" role="status"></span><button type="button" id="wssp-x" aria-label="'+L("Close sound panel","اقفل لوحة الصوت")+'">&times;</button></header>'+
      '<div class="wssp-row"><label for="wssp-vol">'+L("Master volume","مستوى الصوت")+'</label><output id="wssp-vo" for="wssp-vol">90</output></div>'+
      '<div class="wssp-vr"><button type="button" id="wssp-dn" aria-label="'+L("Volume down","وطّي الصوت")+'">&minus;</button>'+
      '<input id="wssp-vol" type="range" min="0" max="100" step="1" value="90"><button type="button" id="wssp-up" aria-label="'+L("Volume up","علّي الصوت")+'">+</button></div>'+
      '<div class="wssp-meter" aria-hidden="true"><i></i></div>'+
      '<div class="wssp-sw"><button type="button" id="wssp-mu" aria-pressed="false"></button>'+
      '<button type="button" id="wssp-gd" aria-pressed="true"></button></div>'+
      '<p id="wssp-note"></p>';
    document.body.appendChild(d);WSSP.el=d;
    var vol=d.querySelector("#wssp-vol");
    vol.oninput=function(){wsspVol(+vol.value/100);};
    d.querySelector("#wssp-dn").onclick=function(){wsspVol(wsspState().volume-.1);};
    d.querySelector("#wssp-up").onclick=function(){wsspVol(wsspState().volume+.1);};
    d.querySelector("#wssp-mu").onclick=function(){wsspMute();};
    d.querySelector("#wssp-gd").onclick=function(){wsspGuardian();};
    d.querySelector("#wssp-x").onclick=function(){wsspClose();};
    d.addEventListener("keydown",function(e){if(e.key==="Escape"){e.stopPropagation();wsspClose();c.focus();}});
    addEventListener("keydown",function(e){if(e.key==="Escape"&&WSSP.open)wsspClose();});
    addEventListener("sm:state",wsspSync);
    setInterval(wsspSync,350);wsspSync();}
  function wsspVol(v){try{if(wsspSM())SM.setVolume(v);}catch(_){}if(v>0&&wsspState().muted){try{SM.setMuted(false);}catch(_){}}wsspApplyStage();wsspSync();}
  function wsspMute(m){try{var st=wsspState();if(wsspSM())SM.setMuted(m===undefined?!st.muted:!!m);}catch(_){}wsspApplyStage();wsspSync();}
  function wsspGuardian(on){var want=on===undefined?!soundOn:!!on;if(want!==soundOn){var s=$("snd");if(s)s.click();else{soundOn=want;try{localStorage.setItem("cerebro.sound",soundOn?"on":"off");}catch(_){}}}
    try{if(wsspSM())SM.sync();}catch(_){}try{wsxMuteSync();}catch(_){}wsspApplyStage();wsspSync();}
  function wsspOpen(){if(!WSSP.el)return;WSSP.open=true;WSSP.el.hidden=false;requestAnimationFrame(function(){WSSP.el.classList.add("on");});WSSP.chip.setAttribute("aria-expanded","true");wsspSync();
    try{if(wsspSM()&&!wsspState().armed)SM.arm();}catch(_){}}
  function wsspClose(){if(!WSSP.el)return;WSSP.open=false;WSSP.el.classList.remove("on");WSSP.chip.setAttribute("aria-expanded","false");setTimeout(function(){if(!WSSP.open)WSSP.el.hidden=true;},180);}
  function wsspToggle(){WSSP.open?wsspClose():wsspOpen();}
  function wsspSync(){if(!WSSP.el)return;var st=wsspState(),k=wsspKind(),pct=Math.round(st.volume*100),key=[k,pct,st.muted,soundOn,WSSP.open,LANG].join("|");
    if(WSSP.lastOn!==soundOn)wsspApplyStage();WSSP.lastOn=soundOn;
    if(key===WSSP.lastKey&&k!=="play")return;WSSP.lastKey=key;
    var lb=wsspLabel(k);WSSP.chip.dataset.k=k;WSSP.chip.querySelector(".wssp-chip-t").textContent=lb;
    WSSP.chip.setAttribute("aria-label",L("Sound: ","الصوت: ")+lb+". "+L("Open sound controls","افتح التحكم في الصوت"));
    var e=WSSP.el;e.dataset.k=k;e.querySelector("#wssp-st").textContent=lb;
    var v=e.querySelector("#wssp-vol");if(+v.value!==pct)v.value=pct;e.querySelector("#wssp-vo").textContent=pct;e.style.setProperty("--wssp-v",pct+"%");
    e.querySelector(".wssp-meter i").style.width=(soundOn&&!st.muted?pct:0)+"%";
    var mu=e.querySelector("#wssp-mu");mu.setAttribute("aria-pressed",st.muted?"true":"false");mu.textContent=st.muted?L("Unmute","شغّل الصوت"):L("Mute","اكتم");mu.classList.toggle("act",!!st.muted);
    var gd=e.querySelector("#wssp-gd");gd.setAttribute("aria-pressed",soundOn?"true":"false");gd.textContent=soundOn?L("Guardian: sound on","الحارس: الصوت شغّال"):L("Guardian: all off","الحارس: كله مقفول");gd.classList.toggle("act",!soundOn);
    e.querySelector("#wssp-note").textContent=soundOn?L("Mute silences sound only. Guardian off also stops vibration and the ambient bed.","الكتم بيسكّت الصوت بس. الحارس بيوقّف الاهتزاز والخلفية كمان."):L("Guardian is off: no sound, no vibration. Switch it on to hear the stage.","الحارس مقفول: مفيش صوت ولا اهتزاز. شغّله عشان تسمع.");}
  // voice and hands reach: stage_show action "sound"
  function wsspControl(p){var op=String(p.op||p.item||p.target||"open").toLowerCase().replace(/[\s-]+/g,"_"),amt=p.amount;
    if(/^(open|show|panel|controls?)$/.test(op)){wsspOpen();return"Sound controls open.";}
    if(/^(close|hide)$/.test(op)){wsspClose();return"Sound controls closed.";}
    if(/^(mute|silence|quiet)$/.test(op)){wsspMute(true);return"Muted.";}
    if(/^unmute$/.test(op)){wsspMute(false);return"Unmuted.";}
    if(/^(up|louder|volume_up)$/.test(op)){wsspVol(wsspState().volume+.15);return"Volume "+Math.round(wsspState().volume*100)+".";}
    if(/^(down|softer|quieter|volume_down)$/.test(op)){wsspVol(wsspState().volume-.15);return"Volume "+Math.round(wsspState().volume*100)+".";}
    if(/^(set|volume|level)$/.test(op)&&amt!=null){var n=+amt;wsspVol((n>1?n/100:n));return"Volume "+Math.round(wsspState().volume*100)+".";}
    if(/^(guardian_off|all_off|off)$/.test(op)){wsspGuardian(false);return"Guardian off: no sound, no vibration.";}
    if(/^(guardian_on|all_on|on)$/.test(op)){wsspGuardian(true);return"Guardian on.";}
    return"Unknown sound option "+op;}
  try{var wsspH0=hzControl;hzControl=function(p){if(p&&String(p.action||"")==="sound")return wsspControl(p);return wsspH0.apply(this,arguments);};}catch(_){}
  try{window.__hamza=window.__hamza||{};window.__hamza.sound={open:wsspOpen,close:wsspClose,mute:wsspMute,volume:wsspVol,guardian:wsspGuardian,control:wsspControl};}catch(_){}
  if(document.body)wsspBuild();else addEventListener("DOMContentLoaded",wsspBuild);
