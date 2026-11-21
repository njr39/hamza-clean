  /* ================= v1.5 LAYERS: nothing buries Approve / Send back (Tarek, 21 Nov 2026) =================
     The layer order is fixed in zz-zz-system.css (decision card over agent chat over Hamza over every panel). On top of that, on desktop,
     when the Hamza widget sits under the decision card or an agent chat, it slides left out of their way, and slides back when they close.
     A widget Tarek dragged himself ("moved") is never moved for him. Phones and iPad portrait show one sheet at a time, so nothing to do. */
  var LY={on:false,home:null};
  function lyRect(id){var e=$(id);if(!e)return null;try{var cs=getComputedStyle(e);if(cs.display==="none"||cs.visibility==="hidden"||+cs.opacity===0)return null;}catch(_){return null;}
    var r=e.getBoundingClientRect();return r.width>4&&r.height>4?r:null;}
  function lyHit(a,b){return !!(a&&b&&a.left<b.right-2&&a.right>b.left+2&&a.top<b.bottom-2&&a.bottom>b.top+2);}
  function lyRestore(h){if(!LY.on)return;LY.on=false;LY.home=null;h=h||$("hzw");if(!h)return;if(!h.classList.contains("moved"))h.style.left=h.style.top=h.style.right=h.style.bottom="";   // a drag by Tarek wins: his position is kept
    setTimeout(function(){if(!LY.on)h.classList.remove("lydodge");},400);}
  function lyTick(){var h=$("hzw");if(!h)return;var sheet=false;try{sheet=hzIsSheet();}catch(_){}
    if(!h.classList.contains("show")||sheet||h.classList.contains("moved"))return lyRestore(h);
    var home=LY.on?LY.home:h.getBoundingClientRect(),bl=[lyRect("wsB"),lyRect("wsChat")].filter(function(r){return lyHit(home,r);});
    if(!bl.length)return lyRestore(h);
    var left=Math.min.apply(null,bl.map(function(r){return r.left;}))-home.width-14,top=Math.max(12,Math.min(innerHeight-home.height-12,home.top));
    left=Math.max(12,left);if(!LY.on){LY.on=true;LY.home={left:home.left,top:home.top,right:home.right,bottom:home.bottom,width:home.width,height:home.height};h.classList.add("lydodge");}
    h.style.right="auto";h.style.bottom="auto";h.style.left=Math.round(left)+"px";h.style.top=Math.round(top)+"px";}
  setInterval(function(){try{lyTick();}catch(e){}},600);
  try{addEventListener("resize",function(){try{lyRestore();}catch(e){}});}catch(e){}
