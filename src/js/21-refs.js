  /* ================= v1.21 REFERENCES: Bilal scouts live, Tarek swipes, the board locks into the PRD, Banna builds ================= */
  var REFS={q:"",deck:[],kept:[],board:null,busy:false};
  function refsOpen(on){var b=document.body;if(on===undefined)on=!b.classList.contains("refson");b.classList.toggle("refson",on);if(!on)b.classList.remove("refsfull");
    $("refs").setAttribute("aria-hidden",on?"false":"true");if(on){closeCard();$("dock").classList.add("off");setTimeout(function(){if(!REFS.deck.length)try{$("refin").focus({preventScroll:true});}catch(e){}},350);}}
  $("refsb").onclick=function(){userInput();refsOpen();};
  $("refsx").onclick=function(){refsOpen(false);};
  $("refsfull").onclick=function(){var f=document.body.classList.toggle("refsfull");$("refsfull").textContent=f?L("Side panel","جنب"):L("Expand","كبّر");};
  $("refq").onsubmit=function(ev){ev.preventDefault();var q=$("refin").value.trim();if(!q)return;refsScout(q);};
  function refsScout(q,src){REFS.q=q;REFS.deck=[];REFS.busy=true;refsDraw();refsOpen(true);$("refin").value=q;
    $("refst").textContent=L("Bilal is scouting: ","بلال بيدوّر: ")+q;
    send({type:"refs_scout",query:q,sources:src||{open:$("refopen").checked,award:$("refaward").checked}});}
  function refImg(it){return it.img?(/^data:/.test(it.img)?it.img:withT(BASE+it.img)):"";}
  function refsDraw(){
    var st=$("refstack");st.innerHTML="";
    REFS.deck.slice(0,3).reverse().forEach(function(it,ri,arr){var depth=arr.length-1-ri,c=document.createElement("article");c.className="rc"+(depth===1?" back1":depth===2?" back2":"");
      c.innerHTML='<div class="im"></div><span class="stamp k">KEEP</span><span class="stamp d">DROP</span><span class="stamp o">OPEN</span><div class="meta"><span class="src"></span><span class="tt"></span><span class="why"></span><a class="ln" target="_blank" rel="noopener noreferrer"></a></div>';
      var im=refImg(it);if(im)c.querySelector(".im").style.backgroundImage='url("'+im.replace(/"/g,"%22")+'")';
      c.querySelector(".src").textContent=(it.source||"web")+(it.year?" · "+it.year:"");c.querySelector(".tt").textContent=it.title||"";c.querySelector(".why").textContent=it.why||"";
      var a=c.querySelector(".ln");a.href=it.url||"#";a.textContent=(it.url||"").replace(/^https?:\/\/(www\.)?/,"").slice(0,80);
      if(depth===0)swipeable(c,it);st.append(c);});
    var n=REFS.deck.length;$("refctl").style.visibility=n?"visible":"hidden";
    if(!n&&!REFS.busy&&REFS.q)$("refst").textContent=REFS.kept.length?L("Deck finished. Lock the board when you are happy.","خلصنا. اقفل البورد لما تكون مرتاح."):L("No more references. Try another description.","مفيش تاني. جرّب وصف تاني.");
    var ks=$("refstrip");ks.innerHTML="";REFS.kept.forEach(function(it,i){var k=document.createElement("div");k.className="k";k.title=it.title||"";var im=refImg(it);if(im)k.style.backgroundImage='url("'+im.replace(/"/g,"%22")+'")';
      var x=document.createElement("button");x.type="button";x.textContent="×";x.setAttribute("aria-label","Remove "+(it.title||"reference"));x.onclick=function(){REFS.kept.splice(i,1);REFS.board=null;refsDraw();};k.append(x);ks.append(k);});
    $("refcount").textContent=REFS.kept.length+L(" kept"," محفوظ");$("reflock").disabled=!REFS.kept.length;$("refbuild").disabled=!REFS.board;
    $("reflock").textContent=REFS.board?L("Board locked","البورد اتقفل"):L("Lock board for the PRD","اقفل البورد للـ PRD");
  }
  function refsDecide(dir){var it=REFS.deck[0];if(!it)return;var top=$("refstack").lastChild;
    if(dir==="up"){window.open(it.url,"_blank","noopener");if(top)top.style.transform="";return;}
    if(top){top.style.transition="transform .35s ease,opacity .3s ease";top.style.transform="translateX("+(dir==="right"?140:-140)+"%) rotate("+(dir==="right"?18:-18)+"deg)";top.style.opacity="0";}
    if(dir==="right"){REFS.kept.push(it);REFS.board=null;try{chime("BL");}catch(e){}}
    send({type:"refs_decision",id:it.id,keep:dir==="right"});
    setTimeout(function(){REFS.deck.shift();refsDraw();},220);}
  function swipeable(c,it){var x0=0,y0=0,dx=0,dy=0,on=false;
    c.addEventListener("pointerdown",function(e){if(e.target.tagName==="A")return;on=true;x0=e.clientX;y0=e.clientY;dx=dy=0;c.classList.add("drag");c.setPointerCapture(e.pointerId);});
    c.addEventListener("pointermove",function(e){if(!on)return;dx=e.clientX-x0;dy=e.clientY-y0;c.style.transform="translate("+dx+"px,"+dy+"px) rotate("+(dx*.05)+"deg)";
      c.querySelector(".stamp.k").style.opacity=Math.max(0,Math.min(1,dx/90));c.querySelector(".stamp.d").style.opacity=Math.max(0,Math.min(1,-dx/90));c.querySelector(".stamp.o").style.opacity=Math.max(0,Math.min(1,-dy/90-Math.abs(dx)/120));});
    function end(){if(!on)return;on=false;c.classList.remove("drag");var w=c.offsetWidth||300;
      if(dx>w*.28)refsDecide("right");else if(dx<-w*.28)refsDecide("left");else if(dy<-110&&Math.abs(dx)<w*.25){c.style.transform="";refsDecide("up");}
      else{c.style.transform="";c.querySelectorAll(".stamp").forEach(function(s){s.style.opacity=0;});}}
    c.addEventListener("pointerup",end);c.addEventListener("pointercancel",end);}
  $("refyes").onclick=function(){refsDecide("right");};$("refno").onclick=function(){refsDecide("left");};$("reflink").onclick=function(){refsDecide("up");};
  $("reflock").onclick=function(){if(!REFS.kept.length)return;send({type:"refs_lock",query:REFS.q,kept:REFS.kept});$("refst").textContent=L("Locking the board...","بقفل البورد...");};
  $("refbuild").onclick=function(){if(!REFS.board)return;send({type:"refs_build",board:REFS.board});$("refbuild").disabled=true;$("refst").textContent=L("Sent to Banna with the board and the PRD.","اتبعت لبنّا مع البورد والـ PRD.");};
  addEventListener("keydown",function(e){if(!document.body.classList.contains("refson"))return;var t=document.activeElement&&document.activeElement.tagName;if(/INPUT|TEXTAREA|SELECT/.test(t))return;
    if(e.key==="ArrowRight"){e.preventDefault();refsDecide("right");}else if(e.key==="ArrowLeft"){e.preventDefault();refsDecide("left");}else if(e.key==="ArrowUp"){e.preventDefault();refsDecide("up");}
    else if(e.key==="Escape"){refsOpen(false);}},true);
  addEventListener("keydown",function(e){var t=document.activeElement&&document.activeElement.tagName;if(/INPUT|TEXTAREA|SELECT/.test(t))return;if((e.key==="f"||e.key==="F")&&!e.metaKey&&!e.ctrlKey){refsOpen();}});
  function onRefs(e){
    if(e.type==="refs_start"){REFS.q=e.query;REFS.busy=true;refsOpen(true);$("refin").value=e.query;$("refst").textContent=L("Bilal is scouting: ","بلال بيدوّر: ")+e.query;try{packet("BL",false);setState("BL","working","Scouting references: "+e.query);}catch(_){} }
    if(e.type==="refs_item"&&e.item){REFS.deck.push(e.item);if(REFS.deck.length<=3)refsDraw();else $("refctl").style.visibility="visible";
      $("refst").textContent=L("Bilal found ","بلال لقى ")+(REFS.deck.length+REFS.kept.length)+L(" · swipe to choose"," · اسحب واختار");}
    if(e.type==="refs_done"){REFS.busy=false;try{setState("BL","done","Scouted "+e.count+" references for: "+REFS.q);packet("BL",true);}catch(_){}refsDraw();
      if(!e.count)$("refst").textContent=L("Bilal found nothing he could stand behind. Try a sharper description.","بلال ملقاش حاجة مقنعة. جرّب وصف أوضح.");}
    if(e.type==="refs_failed"){REFS.busy=false;$("refst").textContent=L("Scout stopped: ","البحث وقف: ")+e.message;try{setState("BL","blocked","Scout stopped: "+e.message);}catch(_){}refsDraw();}
    if(e.type==="refs_locked"){REFS.board=e.board;$("refst").textContent=L("Board locked: ","البورد اتقفل: ")+e.count+L(" references saved for the PRD."," مرجع اتحفظ للـ PRD.");refsDraw();toast(L("Reference board locked","البورد اتقفل"));}
    if(e.type==="refs_build_started"){toast(L("Banna is building from the board and the PRD","بنّا بيبني من البورد والـ PRD"));}
  }
  window.__refs={scout:refsScout,open:refsOpen,state:function(){return REFS;}};

  /* ---------- v1.21 button placement per screen: phones and tablets move the extra buttons into More ---------- */
  (function placeButtons(){
    var more=$("more"),row=more.querySelector(".mrow"),top=$("top"),tog=$("tog");
    var extra=["refsb","prdb","handsb"],tablet=["prdb","handsb"];   // v1.25 Panels stays in the dock on every screen
    function apply(){var w=innerWidth;extra.forEach(function(id){var b=$(id);if(!b||!row)return;
      if(b.closest&&b.closest("#wsA,#wsD,#wsKm"))return;   // v1.35: a control the HUD has taken into its zones stays there; a resize used to pull the camera button back into the old footer
      var inMenu=w<=640||(w<=1100&&tablet.indexOf(id)>=0);
      if(inMenu&&b.parentNode!==row)row.insertBefore(b,row.firstChild);
      if(!inMenu&&b.parentNode!==top)top.insertBefore(b,tog);});}
    apply();addEventListener("resize",function(){clearTimeout(window.__pbT);window.__pbT=setTimeout(apply,120);});
  })();
  /* the status line above the buttons clears itself when nothing needs Tarek */
  (function holdAutoHide(){var t=null;new MutationObserver(function(){clearTimeout(t);if(holdWaiting)return;t=setTimeout(function(){if(!holdWaiting&&!holdBox.classList.contains("waiting"))holdBox.style.display="none";},10000);}).observe(holdTxt,{childList:true,characterData:true,subtree:true});})();
  try{window.__cerebro=window.__cerebro||{};window.__cerebro.open=function(c){openCard(c,"focus");};}catch(e){}
  /* ---------- v1.21 live feed into the Hamza call: starts, real steps (throttled), results, files ---------- */
  var HZF={last:{},q:[],t:null};
  function hzFeed(e){try{if(!HZ.conv||!e||!e.type)return;var name=e.agent||(nodes[e.code]&&nodes[e.code].agent.name)||e.code,line=null,now=Date.now();
    if(e.type==="start"&&e.chainId&&String(e.chainId).indexOf("ROLL-")===0)return;
    if(e.type==="start")line=name+" started: "+String(e.task||"").slice(0,160);
    else if(e.type==="working"&&e.step&&now-(HZF.last[e.code]||0)>20000){HZF.last[e.code]=now;line=name+" — "+String(e.peek||"").slice(0,140);}
    else if(e.type==="file")line=name+" wrote a file: "+e.path;
    else if(e.type==="done")line=name+" finished. First lines of the result: "+String(e.output||"").replace(/\s+/g," ").slice(0,300);
    else if(e.type==="blocked")line=name+" is blocked: "+String(e.message||"").slice(0,200);
    else if(e.type==="chain_stopped")line="The work stopped"+(e.message?": "+String(e.message).slice(0,240):" at step "+e.atStep+".");
    else if(e.type==="refs_done")line="Bilal found "+e.count+" references; they are on the stage for Tarek to swipe.";
    else if(e.type==="refs_locked")line="Tarek locked a reference board with "+e.count+" references.";
    if(!line)return;HZF.q.push(line);clearTimeout(HZF.t);HZF.t=setTimeout(function(){var msg=HZF.q.splice(0).join("\n");if(!msg||!HZ.conv)return;
      HZ.conv.sendContextualUpdate("LIVE TEAM UPDATE (from the Hamza stage, real events):\n"+msg+"\nTell Tarek the important parts briefly at the next natural pause: who did what and what they found. Do not invent details beyond these lines; use task_result for the full answer.");},1500);}catch(_){}}
  try{window.__cerebro.world=function(w){applyWorld(w);};}catch(e){}
