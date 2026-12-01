  /* ================= 29 Nov 2026 BN: GENERATION CARD (UNMADE step 20, U9 Generation) =================
     A frosted-glass card that shows each file El Generator saves into the run folder (image, shot, estimated and billed cost, cap)
     and, after the one cheap draft, holds 39's Go. Source: stage events gen_output / gen_blocked / gen_go from the brain.
     Go is a real click only (event.isTrusted): a gesture, a swipe or a script never sends it. The brain refuses every other shot until Go is recorded.
     Files are served read-only from /wfile/generations/<run>/. Nothing here spends; the brain's gated tool does. */
  var BNG={el:null,chain:null,items:[],blocked:"",go:false,cap:0,spent:0};
  function bngEsc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function bngUsd(n){return "$"+(Math.round(Number(n||0)*10000)/10000);}
  function bngDraw(){
    if(!BNG.el){var d=document.createElement("section");d.id="bngen";d.setAttribute("aria-label","Generation");document.body.appendChild(d);BNG.el=d;}
    var el=BNG.el,hasDraft=BNG.items.some(function(i){return i.mode==="draft";}),waiting=hasDraft&&!BNG.go;
    var h='<header><b>U9 · GENERATION</b><em>'+(BNG.cap?bngUsd(BNG.spent)+' / '+bngUsd(BNG.cap):'')+'</em><button type="button" class="bngx" aria-label="Close">×</button></header>';
    if(BNG.blocked)h+='<p class="bngb" role="status">'+bngEsc(BNG.blocked)+'</p>';
    h+='<div class="bngl">'+BNG.items.map(function(i){return '<figure><a href="'+bngEsc(i.url)+'" target="_blank" rel="noopener"><img src="'+bngEsc(i.url)+'" alt="'+bngEsc("Shot "+i.shot_id+", generated image")+'" loading="lazy"></a><figcaption><b>Shot '+bngEsc(i.shot_id)+' · '+bngEsc(i.mode)+'</b><span>AI-generated · est '+bngUsd(i.estimated_cost_usd)+' · billed '+bngUsd(i.billed_cost_usd)+'</span></figcaption></figure>';}).join("")+'</div>';
    if(waiting)h+='<div class="bnga"><span>The draft is ready. Nothing else is generated until you say go.</span><button type="button" class="bngg">Go</button></div>';
    else if(hasDraft)h+='<div class="bnga"><span>Go given. The rest of the approved shots are running.</span></div>';
    el.innerHTML=h;el.classList.toggle("on",true);
    var x=el.querySelector(".bngx");if(x)x.onclick=function(){el.classList.remove("on");};
    var g=el.querySelector(".bngg");if(g)g.onclick=function(ev){if(!ev.isTrusted)return;try{ws.send(JSON.stringify({type:"gen_go",chainId:BNG.chain}));g.disabled=true;g.textContent="…";}catch(_){}};
  }
  function hgOnEvent(e){
    if(!e||!e.type)return;
    if(e.type==="gen_output"){if(BNG.chain!==e.chainId){BNG.chain=e.chainId;BNG.items=[];BNG.go=false;}BNG.items.push(e);BNG.cap=e.cap_usd||BNG.cap;BNG.spent=e.spent_usd||BNG.spent;BNG.blocked="";bngDraw();}
    else if(e.type==="gen_blocked"){BNG.chain=e.chainId;BNG.blocked="BLOCKED: "+e.why+". Nothing was generated for this step.";bngDraw();}
    else if(e.type==="gen_go"&&e.chainId===BNG.chain){BNG.go=true;if(e.state){BNG.spent=e.state.spent_usd;BNG.cap=e.state.cap_usd||BNG.cap;}bngDraw();}
  }
