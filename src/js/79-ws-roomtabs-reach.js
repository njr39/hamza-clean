/* 2 Dec 2026 WS, Batch L: voice and hand reach for the room widget tabs. Reads the tab buttons the room registry (hz-room-tabs) already relabels; presses them like a finger.
   Voice: stage_show action "room_tab" with item = a label, "next" or "previous" (English or Arabic words). Hand: window.WSRT.step(1|-1). Never approves anything. */
(function(){
  var AR={"المحادثة":"chat","شات":"chat","الطاقم":"persona","الفريق":"persona","الحالة":"output","الملفات":"files"},EN={chat:"chat","group chat":"chat",crew:"persona",persona:"persona",status:"output",output:"output",files:"files",takes:"files"};
  function bar(){return document.querySelector(".hzg.hzb .hzg-tabs");}
  function list(){var b=bar();return b?[].filter.call(b.querySelectorAll(".hzg-tab"),function(x){return !x.hidden&&x.style.display!=="none";}).sort(function(a,c){return (+a.style.order||0)-(+c.style.order||0);}):[];}
  function press(b){if(!b)return false;b.classList.add("hzrt-voice");setTimeout(function(){b.classList.remove("hzrt-voice");},900);b.click();return true;}
  function step(d){var l=list();if(!l.length)return false;var i=l.findIndex(function(x){return x.classList.contains("on");});return press(l[(i+d+l.length)%l.length]);}
  function go(q){q=String(q||"").trim().toLowerCase();if(!q)return "Say which tab: group chat, crew, status or files.";if(/^(next|التالي|اللي بعده)$/.test(q))return step(1)?"Next tab.":"No tabs here yet.";if(/^(previous|back|prev|السابق|اللي قبله)$/.test(q))return step(-1)?"Previous tab.":"No tabs here yet.";
    var l=list(),slot=AR[q]||EN[q],b=l.filter(function(x){return String(x.textContent).trim().toLowerCase()===q||(slot&&x.dataset.t===slot);})[0];return press(b)?"Opened "+b.textContent+".":"This room has no tab called "+q+".";}
  window.WSRT={go:go,step:step,list:function(){return list().map(function(b){return b.textContent;});}};
})();
/* 2 Dec 2026 WS: voice and hand reach for the review controls in the Decisions room. Voice: like, dislike, next, previous (EN/AR). Hand: next/previous only; a gesture never likes or approves. */
(function(){var AR={"اعجبني":"like","عجبني":"like","لايك":"like","معجبنيش":"dislike","ما عجبنيش":"dislike","التالي":"next","السابق":"previous"};
  function norm(a){a=String(a||"").trim().toLowerCase();return AR[a]||a;}
  window.WSRV={go:function(a,hand){var d=window.HZGLASS_DEC;if(!d||!d.review)return "Review is not loaded yet.";try{d.open&&d.open();}catch(_){}return d.review(norm(a),!!hand);}};
})();
