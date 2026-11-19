  /* ================= v1.26 CHECKPOINTS: Tarek sees where the work is before he approves, sends back or answers ================= */
  // One visual per chain, drawn on every approval, every "needs you" and every Hamza card: the agents in order (done, working,
  // asking, next, stopped), each finished step's own first page as a 9:16 thumbnail (tap: the PDF opens), the client deck,
  // and plain lines for what Approve, Send back or Answer will do. Data: /api/reg/checkpoint?chain=ID (written by the brain).
  var CPST={done:["DONE","خلص"],working:["WORKING","شغال"],asking:["ASKING YOU","بيسألك"],next:["NEXT","الجاي"],stopped:["STOPPED","وقف"]};
  var CPGATE={approval:["WAITING FOR YOUR APPROVAL","مستني موافقتك"],question:["NEEDS YOUR ANSWER","محتاج إجابتك"],stopped:["STOPPED","وقف"],working:["WORKING","شغالين"],approved:["APPROVED","اتوافق عليه"],sent_back:["SENT BACK","اترجع"]};
  function cpInit(n){var w=String(n||"?").trim().split(/\s+/);return (w[0][0]+(w[1]?w[1][0]:(w[0][1]||""))).toUpperCase();}
  function cpHtml(cp,mini){var g=cp.gate||{kind:"working"},lab=CPGATE[g.kind]||[g.kind,g.kind],at=g.kind==="question"?g.step:Math.min(cp.total,cp.done+(g.kind==="working"?1:0));
    var h='<div class="cph"><b class="g-'+hqE(g.kind)+'">'+hqE(L("STEP ","خطوة ")+(at||cp.done)+L(" OF "," من ")+cp.total+"  ·  "+L(lab[0],lab[1]))+'</b>'+(mini?'':'<span>'+hqE(String(cp.task||"").split("\n")[0].slice(0,160))+'</span>')+'</div>';
    h+='<div class="cprail">'+cp.steps.map(function(s){var st=CPST[s.state]||[s.state,s.state];
      return '<button type="button" class="cps '+hqE(s.state)+'"'+(s.pdf?' data-pdf="'+hqE(s.pdf)+'" data-nm="'+hqE(String(s.n).padStart(2,"0")+"-"+s.name+".pdf")+'"':' disabled')+' title="'+hqE(s.name+(s.headline?": "+s.headline:""))+'">'+
        '<span class="th">'+(s.thumb?'<img alt="" loading="lazy" src="'+hqE(withT(BASE+s.thumb))+'">':'<i>'+hqE(cpInit(s.name))+'</i>')+'</span>'+
        '<span class="nm"><em>'+s.n+'</em>'+hqE(s.name)+'</span><small>'+hqE(L(st[0],st[1]))+'</small></button>';}).join('<span class="cpl"></span>')+
      (cp.deck&&cp.deck.pdf?'<span class="cpl"></span><button type="button" class="cps deck" data-pdf="'+hqE(cp.deck.pdf)+'" data-nm="deck.pdf"><span class="th">'+(cp.deck.thumb?'<img alt="" loading="lazy" src="'+hqE(withT(BASE+cp.deck.thumb))+'">':'<i>DK</i>')+'</span><span class="nm">'+L("Client deck","الديك")+'</span><small>'+(cp.deck.pages?cp.deck.pages+" p":"")+'</small></button>':'')+'</div>';
    if(mini)return h;
    var now=cp.steps.filter(function(s){return s.state==="asking"||s.state==="stopped";})[0]||cp.steps.filter(function(s){return s.state==="done";}).slice(-1)[0];
    if(g.kind==="question"&&g.question)h+='<div class="cpnow ask"><b>'+hqE((g.agent||"")+L(" asks:"," بيسأل:"))+'</b> '+hqE(g.question)+'</div>';
    else if(g.kind==="stopped"&&g.reason)h+='<div class="cpnow stop">'+hqE(g.reason)+'</div>';
    else if(now&&now.headline)h+='<div class="cpnow"><b>'+hqE(now.name+":")+'</b> '+hqE(now.headline)+'</div>';
    var does=[cp.approve_does,cp.sendback_does,cp.answer_does].filter(Boolean);
    if(does.length)h+='<div class="cpdo">'+does.map(function(t){return '<div>'+hqE(t)+'</div>';}).join("")+'</div>';
    return h;}
  function cpWire(el,project){el.querySelectorAll(".cps[data-pdf]").forEach(function(x){x.onclick=function(ev){ev.stopPropagation();hqOpen("viewer",{file:{name:x.getAttribute("data-nm"),url:x.getAttribute("data-pdf")},project:project||""},"tarek");};});}
  function cpLoad(el,chain,project,mini){if(!chain)return;el.classList.add("hqcp");el.innerHTML='<div class="cph"><b>'+L("Loading the checkpoint…","بيحمّل نقطة التوقف…")+'</b></div>';
    hqApi("checkpoint","chain="+encodeURIComponent(chain)).then(function(cp){if(!cp||!cp.steps){el.innerHTML='<div class="cph"><b>'+L("No checkpoint for this one yet.","لسه مفيش نقطة توقف للمهمة دي.")+'</b></div>';return;}
      el.innerHTML=cpHtml(cp,mini);cpWire(el,project||cp.project);},function(){el.innerHTML='<div class="cph"><b>'+L("The checkpoint could not be loaded.","نقطة التوقف ماتحمّلتش.")+'</b></div>';});}
  // every [data-cp] placeholder inside a panel body gets its checkpoint
  function hqCpFill(root,project){root.querySelectorAll("[data-cp]").forEach(function(el){cpLoad(el,el.getAttribute("data-cp"),project,el.hasAttribute("data-mini"));});}
