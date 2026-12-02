  /* ================= 1 Dec 2026 (39): ONE PLACE FOR EVERY DECISION, INSIDE THE HAMZA GLASS WIDGET =================
     "I want everything in the Hamza widget: anyone sends his final file, it comes in as a group chat, I approve, comment or send back, and I see the output
     visualized, like the backstage." This gives the glass (vendor/glasschat/glasschat-merge.js) the review stack and the decision door, and routes every
     old review surface (review cards, the unified card, the Approvals button) to the glass Decisions room, so nothing opens in other windows.
     Decisions still go through the same brain message as before: {type:"decision"} and {type:"answer"}. Nothing here approves on its own. */
  function gdFire(){try{window.dispatchEvent(new Event("hz-dec-dirty"));}catch(_){}}
  function gdOnEvent(e){var t=e&&e.type;try{if(t==="chain_stopped")window.dispatchEvent(new CustomEvent("hz-chain-event",{detail:e}));}catch(_){}if(t==="hold"||t==="approved"||t==="sent_back"||t==="question"||t==="answered"||t==="chain_stopped"||t==="checkpoint")gdFire();}
  if(window.HZGLASS_BRIDGE){
   HZGLASS_BRIDGE.review=function(){return hqApi("review").then(function(r){return (r&&r.items)||[];});};
   HZGLASS_BRIDGE.decide=function(chain,d,note){note=String(note||"").trim();if(!chain)return false;
     if(d==="approve"){send({type:"decision",chainId:chain,decision:"approve",mailTo:""});return true;}
     if(d==="send_back"){if(!note)return false;send({type:"decision",chainId:chain,decision:"send_back",note:note});return true;}return false;};
   HZGLASS_BRIDGE.answer=function(qid,text){text=String(text||"").trim();if(qid==null||!text)return false;send({type:"answer",id:qid,text:text});return true;};
   HZGLASS_BRIDGE.cp=function(el,cp){try{el.classList.add("hqcp");el.innerHTML=cpHtml(cp,true);cpWire(el,cp.project||"");}catch(_){el.textContent="";}};
   HZGLASS_BRIDGE.online=function(){try{return wsOnline();}catch(_){return true;}};
  }
  // every old way into a review now opens the glass Decisions room
  function gdOpen(chain){try{if(window.HZGLASS_DEC){window.HZGLASS_DEC.open(chain||null);return true;}}catch(_){}return false;}
  (function(){var oR=rvOpen,oB=wsBOpen;
    rvOpen=function(c){if(gdOpen(c))return Promise.resolve(0);return oR(c);};
    wsBOpen=function(c){if(gdOpen(c))return true;return oB(c);};})();
  document.addEventListener("click",function(e){var b=e.target&&e.target.closest&&e.target.closest("#wsapb");if(!b||!window.HZGLASS_DEC)return;e.preventDefault();e.stopImmediatePropagation();gdOpen(null);},true);
  /* ---- 1 Dec 2026 (39): ENVIRONMENT ROOMS. Each world has its own group chat in the glass: Core is the PMO room (Hamza, Karsa and the core team);
     UNMADE is the crew unit led by El Generator with Hamza and Karsa in the room. Opening a room flies the camera to that world. When anyone in a
     world's crew is working, that world's route to the Core lights as running, so the work is seen travelling between the world and the PMO. ---- */
  if(window.HZGLASS_BRIDGE){
   HZGLASS_BRIDGE.fly=function(envName){try{wsFly(envName||"");return true;}catch(_){return false;}};
   HZGLASS_BRIDGE.state=function(code){var n=nodes[code];return n&&n.state||"idle";};
   HZGLASS_BRIDGE.envs=function(){return (window.__envList||[]).map(function(e){return {id:String(e.id||e.name),name:e.name||e.id};});};
   HZGLASS_BRIDGE.crewBusy={};   // envId -> [codes]; filled by the glass from its room crews
  }
  (function(){var oT=bnRouteTick;bnRouteTick=function(){var saved={};try{var cb=window.HZGLASS_BRIDGE&&HZGLASS_BRIDGE.crewBusy;if(cb)Object.keys(cb).forEach(function(env){
      var busy=(cb[env]||[]).some(function(c){var n=nodes[c];return n&&(n.state==="working"||n.state==="queued");});
      if(busy){saved[env]=ENVSTEPS[env];ENVSTEPS[env]=(ENVSTEPS[env]||[]).concat(["working"]);}});}catch(_){}
    try{oT();}finally{Object.keys(saved).forEach(function(env){if(saved[env]===undefined)delete ENVSTEPS[env];else ENVSTEPS[env]=saved[env];});}};})();
