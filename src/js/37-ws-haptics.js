  /* ================= v1.50 WS HAPTICS ADAPTER (Wasla, 19 Nov 2026) =================
     The haptics utility is Banna's bnHap (37-bn-haptics.js): vibrate patterns tap 8, pinch 14, scene [10,24,14], error [20,30,20]; a Web Audio sub-thump (140 to 60 Hz)
     plus a 1.8 kHz micro-click for iPhone and desktop; both silenced by the HUD mute. This file does not build a second one. It only
       1. exposes it as window.haptics, and the old wsxHap (32-ws-hud.js) and mpBuzz (33-media-panels.js) route through it, so a hand pinch, a tap and a panel button feel the same;
       2. wshShimmer(el): the brief glass-edge shimmer (class wsm-sh, 340 ms) on the control a hand pinch pressed. Pointer presses get it from 38-ws-mobile.js.
     Feedback only. Nothing here approves, sends or publishes. */
  try{window.haptics=(typeof bnHap!=="undefined")?bnHap:null;}catch(e){}
  function wshShimmer(el){try{var c=el&&el.closest?el.closest("button,[role=tab],[role=menuitem],.wssb,.wsp"):null;if(!c||c.disabled)return;
      c.classList.remove("wsm-sh");void c.offsetWidth;c.classList.add("wsm-sh");setTimeout(function(){c.classList.remove("wsm-sh");},340);}catch(e){}}
