/* ================= v2.1 SM BRIDGE (Banna, 25 Nov 2026, Karsa's order: install Samna's sm-audio) =================
   Hands the stage's closure state to vendor/sm-audio.js and vendor/sm-audio-wire.js, which load as plain scripts. Nothing here plays a sound.
   - window.__hzSoundOn(): the HUD / guardian sound switch (soundOn). Off means no SM sound, no SM vibration.
   - window.__hzAC: the stage's one AudioContext (09-sound.js), so SM shares it and no second context is made.
   - handle(): wrapped so a live (non-replay) agent start fires sm:trigger agent_dispatch; replayed history stays silent.
   - hzOrbEnter / hzOrbLeave: bed by world (sm:bed) and scene_switch.
   - CerebroSpaceAudio.playTap / playPinch / playDrawer: when the SM buffer has decoded they play it instead of the synth (never both); until then the synth stays as fallback.
   Never touches the camera, approvals or any environment. Names start with smb. */
  (function smbInit(){
    function ev(n,d){try{window.dispatchEvent(new CustomEvent(n,{detail:d||{}}));}catch(_){}}
    window.__hzSoundOn=function(){try{return !!soundOn;}catch(_){return true;}};
    try{var a0=audioInit;audioInit=function(){a0();try{window.__hzAC=AC;}catch(_){}};}catch(_){}
    try{var h0=handle;handle=function(e){try{if(e&&e.type==="start"&&!e.replay)ev("sm:trigger",{id:"agent_dispatch"});}catch(_){}return h0(e);};}catch(_){}
    try{var en0=hzOrbEnter;hzOrbEnter=function(env,fromP){var r=en0(env,fromP);try{ev("sm:trigger",{id:"scene_switch"});ev("sm:bed",{world:env&&(env.id||env.name)});}catch(_){}return r;};}catch(_){}
    try{var lv0=hzOrbLeave;hzOrbLeave=function(){var r=lv0.apply(this,arguments);try{ev("sm:bed",{world:"core"});}catch(_){}return r;};}catch(_){}
    try{var A=window.CerebroSpaceAudio;if(A&&!A.__smWrapped){A.__smWrapped=1;
      var pt=A.playTap,pp=A.playPinch,pd=A.playDrawer;
      A.playTap=function(p,pat){var id=p===260?"error":"tap";if(window.SM&&SM.ready&&SM.ready(id)){SM.trigger(id);return;}return pt.apply(this,arguments);};
      A.playPinch=function(pat){if(window.SM&&SM.ready&&SM.ready("pinch_lock")){SM.trigger("pinch_lock");return;}return pp.apply(this,arguments);};
      A.playDrawer=function(){if(window.SM&&SM.ready&&SM.ready("card_open")){SM.trigger("card_open");return;}return pd.apply(this,arguments);};}}catch(_){}
  })();
