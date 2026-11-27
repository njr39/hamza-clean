/* V3-26: Dismiss All during a staggered full reveal cancels the queued objects; nothing reappears afterwards. SYNTHETIC logic check. */
(async()=>{const S=window.__hzStage,sl=ms=>new Promise(r=>setTimeout(r,ms));
if(!S)return {error:'no __hzStage'};
S.dismissAll();await sl(300);
const n=S.all();await sl(450);const mid=S.shown().length;
S.dismissAll();const queued=S.timers.length;await sl(4000);const after=S.shown();
const problems=[];if(!(n>2))problems.push('reveal queued fewer than 3 ('+n+')');
if(queued!==0)problems.push('timers left after dismiss: '+queued);
if(after.length)problems.push('objects reappeared after dismiss: '+after.join(','));
return {ok:!problems.length,problems,queuedItems:n,shownBeforeDismiss:mid,after};})()
