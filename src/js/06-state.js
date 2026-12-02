  /* ================= STATE ================= */
  function srMirror(){var ul=document.getElementById("srmirror");if(!ul||!agents)return;ul.innerHTML=agents.map(function(a){var n=nodes[a.code]||{};return "<li>"+a.name+" ("+a.code+"): "+(n.state||"idle")+(n.out?". Last output: "+String(n.out).replace(/[<>&]/g," ").slice(0,140):"")+"</li>";}).join("");}
  function setState(code,state,text){
    var n=nodes[code];if(!n)return;n.state=state;if(text!==undefined)n.out=text;srMirror();
    if(n.card){n.card.className="card "+state;n.card.style.borderColor=(state==="hold"||state==="asking"||state==="waiting")?"#ffb454":"";n.card.setAttribute("data-state",state);}   // v1.38: the no-WebGL cards show waiting on Tarek in amber too
    if(n.core&&coreGroup){coreGroup.userData.mat.uniforms.uHot.value=state==="working"?1:0;coreGroup.userData.mat.uniforms.uColor.value.setHex(state==="blocked"?0xff7d86:wsSigHex(wsSigOf("sphere").core));}   // v1.39: COL.bad never existed, so a blocked Karsa core went black; it is the stage red
    // v1.37 SR-02, 18 Nov 2026, Banna: the node keeps its own hue in every state. The heart, the glass body and the shell rim stay in the
    // agent's hue; the halo and the ring carry the state (working cyan, done ice, hold amber, blocked red, idle and queued the hue itself, dimmer).
    // Before this, any state but idle replaced the hue with a state colour, and an agent with no hue fell to 0x24406e, a grey navy.
    if(n.mat){var hue=n.col||0x65acff,sc=GLASS?({working:0x5ee1ff,running:0x5ee1ff,done:0xb4ddff,hold:0xffb454,asking:0xffb454,waiting:0xffb454,blocked:0xff7d86}[state]||hue):(state==="stopped"?COL.idle:(COL[state]||COL.idle));
      /* 2 Dec 2026 Batch C 3: amber = waiting on 39, red = blocked only (never stopped or idle), cobalt = selected. The selected node rings in cobalt unless it is waiting, working or blocked. */
      var bnSelN=cardCode===code&&acard&&acard.classList.contains("show");
      if(bnSelN&&state!=="blocked"&&state!=="hold"&&state!=="asking"&&state!=="waiting"&&state!=="working")sc=0x2f7bff;
      var stop=state==="blocked",wait=state==="hold"||state==="asking"||state==="waiting";
      n.mat.emissive.setHex(GLASS?hue:sc);n.ring.material.color.setHex(sc);n.glow.material.color.setHex(sc);
      if(n.coreMat)n.coreMat.uniforms.uColor.value.setHex(hue);
      (n.shellMats||[]).forEach(function(m,si){m.uniforms.uRim.value.setHex(si===0?hue:(stop?0xff7d86:wait?0xffb454:hue));});   // v1.40: the front shell rim keeps the agent's hue in every state; only the back shell (behind the heart) takes amber or red
      n.glow.material.opacity=state==="idle"?.3:state==="queued"?.42:.7;n.pulse=1;}
    // v1.37 SR-01: the tether has a uniforms block again, so its state is set here directly (the v1.33 no-uniforms guard is gone).
    if(n.wireMat&&n.wireMat.uniforms&&n.wireMat.uniforms.uState)bnTetherState(n.wireMat,state,n.col);
    else if(n.wireMat&&n.wireMat.uniforms&&n.wireMat.uniforms.uDimFactor){var cu=n.wireMat.uniforms;cu.uColor.value.setHex(state==="blocked"?0xff5666:(n.col||0x65acff));
      cu.uDimFactor.value=state==="working"?1.15:state==="idle"?.6:.85;cu.uSpeed.value=state==="working"?.7:.42;}
    else if(n.wireMat&&n.wireMat.uniforms){var u=n.wireMat.uniforms;u.uColor.value.setHex(state==="working"?COL.working:state==="done"?COL.done:state==="blocked"?COL.blocked:COL.wire);
      u.uSpeed.value=state==="working"?1.3:0;u.uPulse.value=state==="working"?1:0;u.uInt.value=state==="working"?1.5:state==="done"?.5:state==="blocked"?1.1:.3;u.uBlink.value=state==="blocked"?1:0;}
    if(n.av)try{n.av.setMood(state);}catch(e){}
    if(n.core&&coreGroup.userData.av)try{coreGroup.userData.av.setMood(state);}catch(e){}
    // v1.38, 18 Nov 2026, Banna: the work hologram follows the same state colours as the halo. Working was a warm 0xffc27a left from the rope era,
    // which now read as "waiting on 39"; it is ice. Amber is only hold or a question; red is only blocked.
    if(n.holo){n.holo.mat.uniforms.uColor.value.setHex(state==="working"?0xb4ddff:(state==="blocked")?0xff7d86:(state==="hold"||state==="asking"||state==="waiting")?0xffb454:0x5ee1ff);}
    if(cardCode===code&&acard.classList.contains("show"))renderCard(code);
  }
  function resetAll(){Object.keys(nodes).forEach(function(k){if(nodes[k].state!=="idle")setState(k,"idle");});}
  // v1.40, 18 Nov 2026, Banna (Wasla's flag Q2): a new brief or roll call clears only the agents that have finished (done) or stopped (blocked).
  // An agent that is working, queued, asking Tarek or held for his decision keeps its state, so a direct task is no longer wiped off the
  // stage when Karsa starts planning something else. resetAll stays for callers that really mean everything.
  function bnResetSettled(){Object.keys(nodes).forEach(function(k){var s=nodes[k].state;if(s==="done"||s==="blocked"||s==="stopped")setState(k,"idle");});}
