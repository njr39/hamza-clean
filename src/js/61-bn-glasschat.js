  /* ================= 28 Nov 2026 (BN) GLASS CHAT BRIDGE =================
     The floating liquid-glass chat (vendor/glasschat/glasschat.js) lives outside this closure. This bridge gives it the three things only the closure can reach:
     the roster, each agent's saved conversation, and the same send doors the backstage chat and the old widget use. Nothing here approves, sends a decision or publishes. */
  window.HZGLASS_BRIDGE={
   roster:function(){var o=[],k;for(k in nodes){if(nodes[k]&&nodes[k].agent&&k!=="HM")o.push(k);}return o;},
   hamza:function(){var l=hzStoreAll(),o=[];l.forEach(function(x){if(x&&x.who!=="call"&&x.text)o.push({me:x.who==="you",t:String(x.text),ts:Date.parse(x.at)||0});});return o;},
   hist:function(code){return wsHGet(code).map(function(m){return {me:m.r==="me",t:String(m.t||""),ts:m.ts||0,bad:m.how==="blocked"};});},
   send:function(code,text){text=String(text||"").trim();if(!text)return false;
    if(code==="HM"||!code){try{hzSubmit(text,null);}catch(_){return false;}return true;}
    if(!wsOnline()){wsOff();return false;}var a=wsAg(code),t=text.length>4000?text.slice(0,4000)+"…":text;
    if(code==="KR"){send({type:"brief",task:t});wsTPush(a,{t:t,how:"karsa"});}else{send({agentCode:code,task:t});wsTPush(a,{t:t,how:"direct"});}
    try{wsChatRender(true);}catch(_){}return true;},
   state:function(){return HZ&&HZ.state||"off";}};
