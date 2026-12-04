  /* ================= 30 Nov 2026 (WS) TEAM FEED INTO THE GLASS CHAT ROOMS =================
     Read-only mirror of brain events into PM Group (decisions, chain, holds), Group 1 (work, handoffs, files), Group 2 (audits, builds, mail). Writes only localStorage hz-glass-room-<id>; approves nothing. */
  var WRF={seen:{}};
  function wrfRoom(e){var t=e.type;
    if(t==="chain_start"||t==="chain_stopped"||t==="hold"||t==="approved"||t==="sent_back"||t==="question"||t==="answered"||t==="chat_mirror"||t==="brief_received"||t==="brief_plan"||t==="brief_start"||t==="brief_stopped"||t==="rollcall_done")return "pm";
    if(t==="start"||t==="done"||t==="blocked"||t==="file"||t==="deliverable"||t==="checkpoint")return "g1";
    if(t==="audit"||t==="proposal"||t==="build_landed"||t==="hot_patch"||t==="world"||t==="deck_ready"||t==="deck_failed"||t==="mail_sent"||t==="mail_failed")return "g2";
    return "";}
  function wrfText(e){var n=e.agent||e.code||"Team",t=e.type,s=function(x){return String(x||"").replace(/\s+/g," ").slice(0,220);};
    if(t==="start")return n+" started: "+s(e.task);
    if(t==="done")return n+" finished.";
    if(t==="blocked")return n+" blocked: "+s(e.message);
    if(t==="file")return n+" wrote "+s(e.path);
    if(t==="deliverable")return n+" delivered "+s(e.name||e.path||e.title);
    if(t==="checkpoint")return n+" checkpoint: "+s(e.title||e.say||e.summary||e.step);
    if(t==="audit")return "Audit: "+s(e.say);
    if(t==="proposal")return n+" proposed a change: "+s(e.title||e.summary||e.say);
    if(t==="build_landed")return "Build landed live"+(e.file?": "+s(e.file):".");
    if(t==="hot_patch")return "Hot patch: "+s(e.say||e.file||e.status);
    if(t==="world")return "World update: "+s(e.id||e.name||"environment");
    if(t==="chain_start")return "Chain running: "+s(e.names&&e.names.join?e.names.join(", "):e.names);
    if(t==="chain_stopped")return "Chain stopped"+(e.reason?" ("+s(e.reason)+")":".");
    if(t==="hold")return n+" is on hold, waiting on Tarek.";
    if(t==="approved")return "Approved by Tarek.";
    if(t==="sent_back")return "Sent back to "+n+".";
    if(t==="question")return n+" asks: "+s(String(e.question||"").split("\n")[0]);
    if(t==="answered")return n+" question answered.";
    if(t==="chat_mirror")return "39 via "+s(e.ui||"stage")+" → "+(e.mode==="all"?"ALL":"@"+s(e.targetCode||"KR"))+": "+s(e.text);
    if(t==="brief_received"||t==="brief_plan"||t==="brief_start")return "Karsa brief: "+s(e.task||e.say||e.plan);
    if(t==="brief_stopped")return "Brief stopped.";
    if(t==="rollcall_done")return "Roll call finished.";
    if(t==="deck_ready")return "Deck ready.";if(t==="deck_failed")return "Deck failed.";
    if(t==="mail_sent")return "Mail sent.";if(t==="mail_failed")return "Mail failed.";
    return "";}
  function wrfOnEvent(e){try{window.dispatchEvent(new CustomEvent("hz-team-file-evt",{detail:e}));}catch(_){}var r=wrfRoom(e);if(!r)return;var x=wrfText(e);if(!x)return;
    var k=r+"|"+e.type+"|"+(e.code||"")+"|"+x;if(WRF.seen[k]&&Date.now()-WRF.seen[k]<4000)return;WRF.seen[k]=Date.now();
    var key="hz-glass-room-"+r,l=[];try{l=JSON.parse(localStorage.getItem(key)||"[]");}catch(_){}
    l.push({me:false,t:x,ts:Date.now(),who:e.agent||e.code||"Team"});try{localStorage.setItem(key,JSON.stringify(l.slice(-200)));}catch(_){}
    try{window.dispatchEvent(new CustomEvent("hz-room-feed",{detail:{room:r}}));}catch(_){}}
