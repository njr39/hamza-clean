  /* ================= 29 Nov 2026 BN: GENERATION CARD (UNMADE step 20, U9 Generation) =================
     A frosted-glass card that shows each file El Generator saves into the run folder (image, shot, estimated and billed cost, cap)
     and, after the one cheap draft, holds 39's Go. Source: stage events gen_output / gen_blocked / gen_go from the brain.
     Go is a real click only (event.isTrusted): a gesture, a swipe or a script never sends it. The brain refuses every other shot until Go is recorded.
     Files are served read-only from /wfile/generations/<run>/. Nothing here spends; the brain's gated tool does. */
  var BNGC={el:null,chain:null,items:[],blocked:"",go:false,cap:0,spent:0};
  function bngEsc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function bngUsd(n){return "$"+(Math.round(Number(n||0)*10000)/10000);}
  function bngDraw(){
    if(!BNGC.el){var d=document.createElement("section");d.id="bngen";d.setAttribute("aria-label","Generation");document.body.appendChild(d);BNGC.el=d;}
    var el=BNGC.el,hasDraft=BNGC.items.some(function(i){return i.mode==="draft";}),waiting=hasDraft&&!BNGC.go;
    var h='<header><b>10 · THE SHOOT · GENERATION</b><em>'+(BNGC.cap?bngUsd(BNGC.spent)+' / '+bngUsd(BNGC.cap):'')+'</em><button type="button" class="bngx" aria-label="Close">×</button></header>';
    if(BNGC.blocked)h+='<p class="bngb" role="status">'+bngEsc(BNGC.blocked)+'</p>';
    h+='<div class="bngl">'+BNGC.items.map(function(i){return '<figure><a href="'+bngEsc(i.url)+'" target="_blank" rel="noopener"><img src="'+bngEsc(i.url)+'" alt="'+bngEsc("Shot "+i.shot_id+", generated image")+'" loading="lazy"></a><figcaption><b>Shot '+bngEsc(i.shot_id)+' · '+bngEsc(i.mode)+'</b><span>AI-generated · est '+bngUsd(i.estimated_cost_usd)+' · billed '+bngUsd(i.billed_cost_usd)+'</span></figcaption></figure>';}).join("")+'</div>';
    if(waiting)h+='<div class="bnga"><span>The draft is ready. Nothing else is generated until you say go.</span><button type="button" class="bngg">Go</button></div>';
    else if(hasDraft)h+='<div class="bnga"><span>Go given. The rest of the approved shots are running.</span></div>';
    el.innerHTML=h;el.classList.toggle("on",true);
    var x=el.querySelector(".bngx");if(x)x.onclick=function(){el.classList.remove("on");};
    var g=el.querySelector(".bngg");if(g)g.onclick=function(ev){if(!ev.isTrusted)return;try{ws.send(JSON.stringify({type:"gen_go",chainId:BNGC.chain}));g.disabled=true;g.textContent="…";}catch(_){}};
  }
  /* 1 Dec 2026: the cap check asks 39 for the cap (4 Dec 2026: there is no Spend Gate; this only opens if a plan would pass a cap). The brain refuses an approval that has no cap (event cap_needed); this asks for it and sends the same
     decision again with cap_usd. A real click only (isTrusted), like Go. The brain checks the number again (above zero, under the limit). */
  function bngCap(e){
    var old=document.getElementById("bngcap");if(old)old.remove();
    var mx=Number(e.max)||500,d=document.createElement("div");d.id="bngcap";d.setAttribute("role","dialog");d.setAttribute("aria-label","Spend cap");
    d.style.cssText="position:fixed;inset:0;z-index:90;display:grid;place-items:center;background:rgba(4,8,12,.6);";
    var sum=(e.shots?e.shots+" shot"+(e.shots===1?"":"s"):"")+(e.est_total_usd!=null?(e.shots?", ":"")+"estimated total "+bngUsd(e.est_total_usd):"");
    d.innerHTML='<form style="box-sizing:border-box;width:min(380px,calc(100vw - 32px));padding:18px;border-radius:18px;background:rgba(20,38,50,.96);border:1px solid rgba(180,221,255,.22);color:#eef4f7;font:14px/1.45 Inter,system-ui,sans-serif">'+
      '<b style="display:block;font-size:16px;color:#b4ddff;margin-bottom:6px">Set the spend cap</b>'+
      '<p style="margin:0 0 10px;color:#9fb3c2">'+bngEsc(e.why?("Needed: "+e.why+". "):"")+(sum?bngEsc(sum)+". ":"")+'Enter the most you allow to be spent on this run, in US dollars (up to '+bngUsd(mx)+'). Nothing is generated above it.</p>'+
      '<input type="number" inputmode="decimal" min="0.01" max="'+mx+'" step="0.01" required aria-label="Cap in US dollars" style="box-sizing:border-box;width:100%;min-height:44px;padding:8px 12px;border-radius:12px;border:1px solid rgba(180,221,255,.22);background:rgba(0,0,0,.25);color:#eef4f7;font:inherit">'+
      '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button type="button" class="bngcx" style="min-height:44px;padding:8px 16px;border-radius:999px;border:1px solid rgba(180,221,255,.22);background:transparent;color:#eef4f7;font:inherit">Cancel</button>'+
      '<button type="button" class="bngok" style="min-height:44px;padding:8px 16px;border-radius:999px;border:1px solid #3a6fb0;background:#3a6fb0;color:#eef4f7;font:inherit">Approve with this cap</button></div></form>';
    document.body.appendChild(d);var f=d.querySelector("form"),inp=d.querySelector("input");inp.focus();
    d.querySelector(".bngcx").onclick=function(){d.remove();};
    function go(ev){if(!ev.isTrusted)return;   /* a real click or key press only, like Go */
      var v=Number(inp.value);if(!(v>0)||v>mx){inp.setCustomValidity("Enter an amount above 0 and up to "+mx);inp.reportValidity();return;}
      inp.setCustomValidity("");try{ws.send(JSON.stringify({type:"decision",chainId:e.chainId,decision:"approve",mailTo:"",cap_usd:v}));}catch(_){}d.remove();}
    f.onsubmit=function(ev){ev.preventDefault();};
    d.querySelector(".bngok").onclick=go;
    inp.onkeydown=function(ev){if(ev.key==="Enter"){ev.preventDefault();go(ev);}};
  }
  function hgOnEvent(e){
    if(!e||!e.type)return;
    if(e.type==="cap_needed"){bngCap(e);return;}
    if(e.type==="gen_output"){if(BNGC.chain!==e.chainId){BNGC.chain=e.chainId;BNGC.items=[];BNGC.go=false;}BNGC.items.push(e);BNGC.cap=e.cap_usd||BNGC.cap;BNGC.spent=e.spent_usd||BNGC.spent;BNGC.blocked="";bngDraw();}
    else if(e.type==="gen_blocked"){BNGC.chain=e.chainId;BNGC.blocked="BLOCKED: "+e.why+". Nothing was generated for this step.";bngDraw();}
    else if(e.type==="gen_go"&&e.chainId===BNGC.chain){BNGC.go=true;if(e.state){BNGC.spent=e.state.spent_usd;BNGC.cap=e.state.cap_usd||BNGC.cap;}bngDraw();}
  }
