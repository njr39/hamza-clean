  /* ================= v1.47 WS SCENE SWITCHER (Wasla, 19 Nov 2026, Tarek's live prompt, Phase 2) =================
     The layouts, the glide and the localStorage key ("hamza.scene") belong to Banna's SceneController (35-scene-controller.js, window.HamzaScene). This file adds the part
     that is the HUD's: a palette-safe switcher (#wsS, styled at the end of zz-zz-system.css) and the way to reach it by voice, typing or a client tool call.
       Reach: the four buttons are native 48px buttons, so the camera layer's quick-pinch click drives them. Voice: "grid scene", "constellation view", "switch to studio",
       "orbital layout" and the Arabic names, from the call (13-hamza-voice.js), the Hamza chat (25-hamza-chat.js), the command bar (32-ws-hud.js) and a stage_show
       client tool call with action set_scene (14-hamza-widget.js). All of them end in HamzaScene.set, which writes localStorage. The saved scene is restored by 35 at boot.
     Nothing here approves, sends or publishes. */
  var WSSW={lang:"",list:[["orbital","Orbital","مداري"],["grid","Grid","شبكة"],["constellation","Constellation","كوكبة"],["studio","Studio","استوديو"]]};
  var WSSW_IC={orbital:'<circle cx="12" cy="12" r="7.5"/><ellipse cx="12" cy="12" rx="7.5" ry="3"/><circle cx="12" cy="12" r="1.4"/>',
    grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.4"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.4"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.4"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.4"/>',
    constellation:'<circle cx="6" cy="16" r="1.6"/><circle cx="11" cy="8" r="1.6"/><circle cx="18" cy="11" r="1.6"/><circle cx="16" cy="19" r="1.6"/><path d="M6.9 14.6 10.2 9.4M12.5 8.6l4 1.7M17.4 12.5 16.4 17.4"/>',
    studio:'<ellipse cx="12" cy="16" rx="8" ry="3.2"/><circle cx="12" cy="9" r="2.2"/><path d="M12 11.2V13"/>'};
  function wsSwLabel(id){var s=WSSW.list.filter(function(x){return x[0]===id;})[0];return s?L(s[1],s[2]):id;}
  // "grid scene", "show the constellation view", "switch to studio", the Arabic names. A bare scene name also counts. Returns an id or null; it does not switch.
  // Strict on purpose (a spoken sentence about "the studio floor" must not move the stage): Banna's strict parser first, then only a bare scene name or a short command of the form verb + scene name.
  var WSSW_BASE=window.HamzaScene&&window.HamzaScene.parse;
  function wsSwParse(t){var s=String(t||"").toLowerCase().replace(/[.!?،؟]/g,"").trim();if(!s||s.length>40)return null;
    var r=WSSW_BASE?WSSW_BASE(s):null;if(r)return r;
    var m=s.match(/^(?:(?:switch|change|go|take me|show)(?: me)?(?: to)?\s+(?:the\s+)?)?(orbital|grid|constellation|studio)(?:\s+(?:scene|layout|view|mode))?$/);if(m)return m[1];
    var a=s.match(/^(?:(?:مشهد|منظور|اعرض|غير|غيّر|حوّل)\s+)?(?:ال)?(مداري|شبكة|كوكبة|استوديو)$/);
    return a?({"مداري":"orbital","شبكة":"grid","كوكبة":"constellation","استوديو":"studio"})[a[1]]:null;}
  // switch and answer in words (for the chat line and the client tool result)
  function wsSwSay(id){id=String(id||"").toLowerCase();var al={sphere:"orbital",orbit:"orbital",core:"orbital",ring:"studio"};if(al[id])id=al[id];
    if(!GL_OK)return "The 3D stage is not running on this screen, so there is no scene to switch.";
    if(!window.HamzaScene)return "The scene controller is not loaded.";
    if(!HamzaScene.set(id))return "No scene called "+id+". Scenes: orbital, grid, constellation, studio.";
    wsSwMark();try{toast(L("Scene: ","المشهد: ")+wsSwLabel(id));}catch(e){}return "Scene: "+id+".";}
  if(window.HamzaScene){window.HamzaScene.parse=wsSwParse;window.HamzaScene.say=wsSwSay;}
  // v1.50 (Wasla): exactly one button is pressed, always the ACTIVE world's own mode. The world id is kept on the rail (data-env) so the highlight is attributable, and the DOM is only
  // written when the world or its mode changed (no flicker, no stale or double highlight). If the active world's mode is unknown, nothing is pressed rather than a wrong one.
  function wsSwMark(){var box=$("wsS");if(!box||!window.HamzaScene)return;var cur=HamzaScene.get(),env=HamzaScene.env?HamzaScene.env():"sphere",sig=env+"|"+cur;
    var btns=box.querySelectorAll(".wssb"),on=0;Array.prototype.forEach.call(btns,function(b){if(b.getAttribute("aria-pressed")==="true")on++;});
    if(box.getAttribute("data-sig")===sig&&on===1)return;
    box.setAttribute("data-env",env);box.setAttribute("data-sig",sig);
    Array.prototype.forEach.call(btns,function(b){b.setAttribute("aria-pressed",b.getAttribute("data-id")===cur?"true":"false");});}
  function wsSwText(){var box=$("wsS");if(!box)return;WSSW.lang=LANG;box.setAttribute("aria-label",L("Scene","المشهد"));
    Array.prototype.forEach.call(box.querySelectorAll(".wssb"),function(b){var t=wsSwLabel(b.getAttribute("data-id"));b.setAttribute("aria-label",t);b.title=t;b.querySelector(".tip").textContent=t;});}
  function wsSwMount(){var o=$("wsS");if(o)o.remove();return;if(!GL_OK||$("wsS")||!document.body||!window.HamzaScene)return;var box=document.createElement("div");box.id="wsS";box.setAttribute("role","group");
    WSSW.list.forEach(function(s){var b=document.createElement("button");b.type="button";b.className="wssb";b.setAttribute("data-id",s[0]);b.setAttribute("aria-pressed","false");
      b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+WSSW_IC[s[0]]+'</svg><span class="tip"></span>';
      ["pointerdown","mousedown","touchstart","wheel"].forEach(function(e){b.addEventListener(e,function(ev){ev.stopPropagation();},{passive:true});});   // a press on the switcher never reaches the 3D canvas
      b.addEventListener("click",function(ev){ev.stopPropagation();try{userInput();}catch(e){}wsSwSay(s[0]);});box.append(b);});
    document.body.append(box);wsSwText();wsSwMark();}
  window.addEventListener("hamza-scene-env",function(){try{wsSwMark();}catch(e){}});   // v1.50: switching world re-reads that world's own saved mode for the rail
  window.addEventListener("hamza-scene",function(){try{wsSwMark();}catch(e){}});   // Banna's controller fires this on every change, whoever caused it
  (function(){function go(){try{wsSwMount();}catch(e){}setInterval(function(){try{if(!$("wsS"))wsSwMount();else{if(WSSW.lang!==LANG)wsSwText();wsSwMark();}}catch(e){}},250);}   // 250ms: the rail follows a top-bar world switch at once (the tick event only fires while the 3D nodes run)
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else setTimeout(go,0);})();
