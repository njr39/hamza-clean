  /* ================= v1.23 TYPE TO HAMZA, ATTACH, AND A PREVIEW WHEN WORK FINISHES =================
     The Hamza widget gets a text box and an attach button: links, PDFs, Word, images, logos.
     In a call the text goes to Hamza as if spoken and the file's text as context; without a call it waits in his inbox.
     When a chain finishes or stops, a preview card lands in the widget: what came out, open the project or the deck,
     approve or send back right there. */
  (function(){var f=$("hzf");if(f)return;f=document.createElement("form");f.id="hzf";f.setAttribute("autocomplete","off");
    f.innerHTML='<button type="button" class="att" title="'+L("Attach a file or a logo","ارفع ملف أو لوجو")+'" aria-label="'+L("Attach","ارفع")+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20 11.5 12.2 19.3a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/></svg></button>'+
      '<button type="button" class="mic" id="hzmic"></button><textarea id="hzin" rows="1" enterkeyhint="send" placeholder="'+L("Type to Hamza, paste a link…","اكتب لهمزة، أو حط لينك…")+'" aria-label="'+L("Message to Hamza","رسالة لهمزة")+'"></textarea><button class="go" aria-label="'+L("Send","ابعت")+'"><svg viewBox="0 0 24 24"><path d="M3.5 11.6 20 4l-6.6 16.5-2.4-6.6z" fill="currentColor"/></svg></button>'+
      '<input type="file" id="hzfile" hidden><div class="chip" id="hzatt" hidden><span></span><button type="button" aria-label="'+L("Remove","شيل")+'">×</button></div>';
    $("hzw").append(f);
    try{wsvMic($("hzmic"),$("hzin"));wsvTextarea($("hzin"),f,function(file){hzAttach(file);});}catch(e){}
    var pend=null;
    f.querySelector(".att").onclick=function(){$("hzfile").click();};
    $("hzfile").onchange=function(){var file=this.files&&this.files[0];this.value="";if(file)hzAttach(file);};
    $("hzatt").querySelector("button").onclick=function(){pend=null;$("hzatt").hidden=true;};
    function hzAttach(file){if(file.size>15*1024*1024){toast(L("That file is over 15 MB.","الملف أكبر من ١٥ ميجا."));return;}
      var c=$("hzatt");c.hidden=false;c.querySelector("span").textContent=file.name+L(" · reading…"," · بيقرا…");pend={name:file.name,type:file.type||"",text:null,data:null,ready:false};var me=pend;
      var textual=/\.(pdf|docx|md|markdown|txt|csv|json|html|svg|xml|yml|yaml|log|js|css)$/i.test(file.name)||/^text\//.test(file.type);
      var pT=textual?prdText(file).then(function(r){me.text=String(r.text||"").slice(0,200000);},function(){}):Promise.resolve();
      var pB=readAs(file,"readAsArrayBuffer").then(function(buf){me.data=b64(buf);});
      Promise.all([pT,pB]).then(function(){if(pend!==me)return;me.ready=true;c.querySelector("span").textContent=file.name+(me.text?L(" · text read"," · النص اتقرا"):"");try{$("prdchip").classList.remove("reading");if(!PRD)$("prdchip").className="";}catch(e){}})
        .catch(function(e){pend=null;c.hidden=true;toast(L("Could not read that file: ","مش قادر أقرا الملف: ")+(e&&e.message||e));});}
    // drop a file on the widget
    var hw=$("hzw");["dragover","dragenter"].forEach(function(ev){hw.addEventListener(ev,function(e){if(e.dataTransfer&&Array.prototype.indexOf.call(e.dataTransfer.types||[],"Files")>=0){e.preventDefault();e.stopPropagation();hw.classList.add("drop");}});});
    hw.addEventListener("dragleave",function(){hw.classList.remove("drop");});
    hw.addEventListener("drop",function(e){hw.classList.remove("drop");var file=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];if(!file)return;e.preventDefault();e.stopPropagation();hzAttach(file);});
    f.onsubmit=function(e){e.preventDefault();var t=$("hzin").value.trim(),a=pend;if(!t&&!a)return;if(a&&!a.ready){toast(L("Still reading the file…","لسه بيقرا الملف…"));return;}
      try{wsvMicStop();}catch(e){}$("hzin").value="";try{wsvGrow($("hzin"));}catch(_){}pend=null;$("hzatt").hidden=true;hzSubmit(t,a);userInput();};
    // typing in the box must never trigger the stage's keyboard shortcuts
    $("hzin").addEventListener("keydown",function(e){e.stopPropagation();});
  })();
  function hzInboxLine(item){if(!item||HZ.conv)return;var tail=Array.prototype.slice.call($("hztx").children,-4);if(tail.some(function(x){return x.textContent.indexOf(item.text||(item.attachment&&item.attachment.name)||"@@")>=0;}))return;
    hzAddLine("you",(item.text||"")+(item.attachment?"  [file] "+item.attachment.name:""),true);}

  /* ---------- preview cards ---------- */
  var HZC={};   // chainId -> {task, names, last, card}
  function hzPreview(e){
    if(e.type==="chain_start"&&e.chainId&&String(e.chainId).indexOf("ROLL-")!==0)HZC[e.chainId]={task:e.task,names:e.names||[],last:"",card:null};
    var c=e.chainId&&HZC[e.chainId];if(!c)return;
    if(e.type==="done"&&e.output)c.last=e.output;
    // v1.51 SINGLE APPROVAL PIPELINE (Banna, 19 Nov 2026): a hold or a stopped chain no longer drops a card into the HAMZA drawer (and no longer pops it open). It is one item in the unified review card (32-ws-hud.js, wsB), opened from the top-right "need you" pill.
    if(e.type==="deck_ready"&&c.card){hzCardDeck(c,e.deck);var cpd=c.card.querySelector(".hqcp");if(cpd)cpLoad(cpd,e.chainId,"",true);}
    if((e.type==="approved"||e.type==="sent_back")&&c.card){var cpo=c.card.querySelector(".hqcp");if(cpo)setTimeout(function(){cpLoad(cpo,e.chainId,"",true);},500);c.card.classList.add("decided");var st=c.card.querySelector(".st");if(st)st.textContent=e.type==="approved"?L("APPROVED","اتوافق عليه"):L("SENT BACK","اترجع");}}
  function hzCard(chainId,kind,e){var c=HZC[chainId];if(c.card&&c.card.parentNode)c.card.remove();var d=document.createElement("div");d.className="pvcard "+kind;c.card=d;
    var head=String(c.task||"").split("\n")[0].replace(/^Client brief \(via Unmade intake\):\s*/i,"").slice(0,140);
    var body=kind==="stopped"?(e.message||e.reason||""):firstLine(c.last);
    d.innerHTML='<div class="top"><b class="st">'+(kind==="ready"?L("READY FOR YOU","جاهز ليك"):L("STOPPED · NEEDS YOU","وقف · محتاجك"))+'</b><span>'+esc(c.names.join(" → "))+'</span></div><div class="ttl"></div><p></p>'+
      '<div class="pva"><button type="button" class="pj">'+L("Open project","افتح المشروع")+'</button>'+(kind==="ready"?'<button type="button" class="ok">'+L("Approve","وافق")+'</button><button type="button" class="sb">'+L("Send back","رجّعه")+'</button>':'<button type="button" class="an">'+L("Answer","رد")+'</button>')+'</div>';
    d.querySelector(".ttl").textContent=head;d.querySelector("p").textContent=body;
    var cpd=document.createElement("div");cpd.setAttribute("data-mini","");d.insertBefore(cpd,d.querySelector(".pva"));setTimeout(function(){cpLoad(cpd,chainId,"",true);},kind==="ready"?1500:400);   // v1.26 the checkpoint, visual
    var rvb=document.createElement("button");rvb.type="button";rvb.className="rv";rvb.textContent=L("Review","راجع");rvb.onclick=function(){rvOpen(chainId);};d.querySelector(".pva").prepend(rvb);
    d.querySelector(".pj").onclick=function(){var pid=e.projectId;if(pid)hqOpen("project",{id:pid,tab:kind==="ready"?"Approvals":"Overview"},"tarek");else hqOpen("projects",{filter:"Waiting on 39"},"tarek");};
    if(kind==="ready"){d.querySelector(".ok").onclick=function(){send({type:"decision",chainId:chainId,decision:"approve",mailTo:""});};
      d.querySelector(".sb").onclick=function(){var n=$("hzin");n.focus();n.placeholder=L("Type the note, then press Send back again","اكتب الملاحظة وبعدين دوس رجّعه تاني");
        if(n.value.trim()){send({type:"decision",chainId:chainId,decision:"send_back",note:n.value.trim()});n.value="";n.placeholder=L("Type to Hamza, paste a link…","اكتب لهمزة، أو حط لينك…");}};}
    else d.querySelector(".an").onclick=function(){var n=$("hzin");n.focus();n.value=n.value||L("About the stopped brief: ","بخصوص الـ brief اللي وقف: ");};
    $("hztx").append(d);$("hztx").scrollTop=$("hztx").scrollHeight;hzShow(true);try{chime("GD");}catch(x){}}
  function hzCardDeck(c,deck){if(!deck||!c.card||c.card.querySelector(".dk"))return;var a=c.card.querySelector(".pva"),b=document.createElement("button");b.type="button";b.className="dk";
    b.textContent=L("Open deck","افتح الديك")+(deck.pages?" · "+deck.pages+"p":"");b.onclick=function(){var u=deck.pdf||deck.html;hqOpen("viewer",{file:{name:decodeURIComponent(u.split("/").pop()),url:u,kind:"deck"},project:deck.client?deck.client.name:""},"tarek");};a.prepend(b);}
  function firstLine(s){return String(s||"").split("\n").map(function(l){return l.replace(/[*#>`]/g,"").trim();}).filter(Boolean).slice(0,2).join(" ").slice(0,260);}

  /* ---------- v1.24 WhatsApp: tasks Tarek sends from his phone show up here; a new number needs his Allow ---------- */
  function hzFmtNum(n){n=String(n||"");return n.length>9?"+"+n.slice(0,n.length-10)+" "+n.slice(-10,-7)+" "+n.slice(-7,-4)+" "+n.slice(-4):"+"+n;}
  function hzWhatsapp(e){
    if(e.type==="whatsapp_in"){var lab={give_task:L("New task","تاسك جديد"),project_update:L("Project change","تعديل مشروع"),calendar:L("Calendar","الكالندر"),send_back:L("Sent back","اترجع"),
        confirm_approval:L("Approval","موافقة"),prepare_approval:L("Approval read-back","قراية الموافقة"),round_up:L("Round-up","الختام"),ask_agent:L("Question to an agent","سؤال لـ agent")}[e.tool]||e.tool;
      hzAddLine("you","[WhatsApp] "+lab+(e.text?": "+e.text:""),true);hzShow(true);toast(L("From WhatsApp: ","من الواتساب: ")+lab+(e.text?" · "+String(e.text).slice(0,80):""));try{chime("KR");}catch(x){}return;}
    if(e.type==="whatsapp_allowed"){toast(L("WhatsApp number allowed: ","الرقم اتسمح له: ")+hzFmtNum(e.number));var o=$("hztx").querySelector('.pvcard.wa[data-n="'+e.number+'"]');if(o)o.remove();return;}
    if(e.type==="whatsapp_request"){if($("hztx").querySelector('.pvcard.wa[data-n="'+e.number+'"]'))return;
      var d=document.createElement("div");d.className="pvcard stopped wa";d.setAttribute("data-n",e.number);
      d.innerHTML='<div class="top"><b class="st">'+L("WHATSAPP · NEW NUMBER","واتساب · رقم جديد")+'</b><span></span></div><div class="ttl"></div><p></p><div class="pva"><button type="button" class="ok">'+L("Allow, it's me","اسمح، ده أنا")+'</button><button type="button" class="sb">'+L("Ignore","تجاهل")+'</button></div>';
      d.querySelector(".ttl").textContent=hzFmtNum(e.number);
      d.querySelector("p").textContent=L("This number is messaging Hamza on WhatsApp. Allow it only if it is your own phone: it can then give tasks, approve and see your projects.","الرقم ده بيكلم همزة على الواتساب. اسمح بيه بس لو ده تليفونك: هيقدر يدي تاسكات ويوافق ويشوف مشاريعك.");
      d.querySelector(".ok").onclick=function(){send({type:"whatsapp_allow",number:e.number});d.querySelector(".pva").innerHTML="<span>"+L("Allowed","اتسمح")+"</span>";};
      d.querySelector(".sb").onclick=function(){d.remove();};
      $("hztx").append(d);$("hztx").scrollTop=$("hztx").scrollHeight;hzShow(true);try{chime("GD");}catch(x){}}
  }
