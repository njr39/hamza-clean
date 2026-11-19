  /* ================= v1.16 PRD INTAKE ================= */
  // Tarek attaches a PRD here. The text is read in this browser, saved on the Mac, Hamza reads it and asks his questions,
  // then Hamza hands it with Tarek's answers to Karsa (give_task with no agent).
  var PRD=null,prdTold=null;
  function loadJs(src){return new Promise(function(res,rej){var s=document.createElement("script");s.src=src;s.onload=res;s.onerror=function(){rej(new Error("Could not load "+src));};document.head.append(s);});}
  function readAs(f,how){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(r.result);};r.onerror=function(){rej(new Error("Could not read the file"));};r[how](f);});}
  function b64(buf){var b=new Uint8Array(buf),s="",i;for(i=0;i<b.length;i+=32768)s+=String.fromCharCode.apply(null,b.subarray(i,i+32768));return btoa(s);}
  function prdText(f){var n=f.name.toLowerCase();
    if(/\.(md|markdown|txt)$/.test(n)||/^text\//.test(f.type))return readAs(f,"readAsText").then(function(t){return {text:t,pages:null,buf:null};});
    if(/\.docx$/.test(n))return readAs(f,"readAsArrayBuffer").then(function(buf){return (window.mammoth?Promise.resolve():loadJs("vendor/mammoth.browser.min.js")).then(function(){return mammoth.extractRawText({arrayBuffer:buf});}).then(function(r){return {text:r.value,pages:null,buf:buf};});});
    if(/\.pdf$/.test(n)||f.type==="application/pdf")return readAs(f,"readAsArrayBuffer").then(function(buf){return (window.pdfjsLib?Promise.resolve():loadJs("vendor/pdf.min.js")).then(function(){
        pdfjsLib.GlobalWorkerOptions.workerSrc=withT("vendor/pdf.worker.min.js");
        return pdfjsLib.getDocument({data:new Uint8Array(buf.slice(0))}).promise;}).then(function(doc){var out=[],p=Promise.resolve();
        for(var i=1;i<=doc.numPages;i++)(function(i){p=p.then(function(){$("prdst").textContent=L("reading page ","بيقرا صفحة ")+i+L(" of "," من ")+doc.numPages;return doc.getPage(i);}).then(function(pg){return pg.getTextContent();}).then(function(tc){
          var line="",last=null;tc.items.forEach(function(it){if(last!==null&&Math.abs(it.transform[5]-last)>2){out.push(line);line="";}line+=it.str+(it.hasEOL?"\n":"");last=it.transform[5];});out.push(line,"\n[page "+i+"]\n");});})(i);
        return p.then(function(){return {text:out.map(prdFixRtl).join("\n").replace(/\n{3,}/g,"\n\n"),pages:doc.numPages,buf:buf};});});});
    return Promise.reject(new Error(L("Attach a PDF, Word (.docx), Markdown or text file.","ارفع PDF أو Word (.docx) أو Markdown أو text.")));}
  // Arabic in many PDFs comes out in visual order with presentation forms: put it back in reading order.
  function prdFixRtl(line){if(!/[\uFB50-\uFDFF\uFE70-\uFEFF]/.test(line))return line;
    var r=Array.from(line).reverse().join("").normalize("NFKC");
    return r.replace(/[A-Za-z0-9][A-Za-z0-9 .,:%&'’\/+\-–]*[A-Za-z0-9%]|[A-Za-z0-9]/g,function(m){return Array.from(m).reverse().join("");}).replace(/[()\[\]]/g,function(c){return {"(":")",")":"(","[":"]","]":"["}[c];});}
  function prdAttach(f){if(!f)return;
    if(f.size>15*1024*1024){toast(L("That file is over 15 MB. Attach a lighter export.","الملف أكبر من 15 ميجا. ابعت نسخة أخف."));return;}
    if(!ws||ws.readyState!==1){toast(L("Not connected to the brain yet. Try again in a moment.","لسه مش متوصل بالـ brain. جرب كمان شوية."));return;}
    var c=$("prdchip");c.className="show reading";$("prdname").textContent=f.name;$("prdst").textContent=L("reading...","بيقرا...");
    prdText(f).then(function(r){var text=String(r.text||"").trim();
      if(text.replace(/\s/g,"").length<40)throw new Error(L("No readable text in that file. If it is a scanned PDF, export it with text or attach the Word file.","مفيش نص يتقري في الملف. لو PDF متصوّر، صدّره بنص أو ابعت ملف الـ Word."));
      var msg={type:"intake_prd",name:f.name,text:text,pages:r.pages};if(r.buf&&r.buf.byteLength<=15*1024*1024)msg.data=b64(r.buf);
      send(msg);$("prdst").textContent=L("saving on the Mac...","بيتحفظ على الماك...");})
    .catch(function(e){c.classList.remove("reading");if(PRD)onIntake(PRD);else c.className="";toast(L("PRD: ","الـ PRD: ")+(e&&e.message||e));});}
  function onIntake(i){var c=$("prdchip"),prev=PRD;PRD=i||null;var changed=!prev||!i||prev.id!==i.id||!!prev.handed!==!!i.handed;
    if(!i){c.className="";prdTold=null;return;}
    c.className="show"+(i.handed?" handed":"");$("prdname").textContent=i.name;
    $("prdst").textContent=i.handed?L("with Karsa","مع Karsa"):((i.pages?i.pages+L(" pages · "," صفحة · "):"")+Math.round(i.chars/1000)+L("k characters · Hamza asks first","k حرف · همزة يسأل الأول"));
    $("prdtalk").style.display=i.handed?"none":"";
    if(!changed||(!prev&&i.handed))return;
    if(!i.handed){if(HZ.conv)prdTellHamza();else if(prdTold!==i.id)toast(L("PRD saved. Press Talk to Hamza: he asks his questions, then hands it to Karsa.","الـ PRD اتحفظ. دوس كلّم همزة: هيسألك أسئلته وبعدين يسلّمه لـ Karsa."));}
    else toast(L("The PRD is with Karsa. Watch him pick the team.","الـ PRD مع Karsa دلوقتي. شوفه وهو بيختار الفريق."));}
  function prdTellHamza(){if(!PRD||PRD.handed||!HZ.conv||prdTold===PRD.id)return;prdTold=PRD.id;
    try{HZ.conv.sendContextualUpdate("Tarek just attached a PRD on the Hamza stage: \""+PRD.name+"\""+(PRD.pages?" ("+PRD.pages+" pages)":"")+". Call cerebro_read_prd to read it (part 0 first, then more parts if needed). "+
      "Then, before anything goes to Karsa: tell him in one Masri line what you understood, and ask only the questions whose answers change the work (objective, audience, what is locked, deadline, what done looks like), one at a time. "+
      "When he says go, call cerebro_give_task with no agent, and put his answers in the task text. The PRD itself is attached to Karsa automatically.");
      hzAct(L("Hamza is reading the PRD: ","همزة بيقرا الـ PRD: ")+PRD.name);}catch(e){prdTold=null;}}
  $("prdb").onclick=function(e){e.stopPropagation();userInput();$("prdfile").click();};
  $("prdfile").onchange=function(){var f=this.files&&this.files[0];this.value="";prdAttach(f);};
  $("prdx").onclick=function(){send({type:"intake_clear"});};
  $("prdtalk").onclick=function(e){e.stopPropagation();userInput();if(HZ.conv)prdTellHamza();else hzStart();};
  (function(){var depth=0,dz=$("prddrop");function has(e){return e.dataTransfer&&Array.prototype.indexOf.call(e.dataTransfer.types||[],"Files")>=0;}
    addEventListener("dragenter",function(e){if(!has(e))return;e.preventDefault();depth++;dz.classList.add("show");});
    addEventListener("dragover",function(e){if(has(e))e.preventDefault();});
    addEventListener("dragleave",function(e){if(!has(e))return;depth=Math.max(0,depth-1);if(!depth)dz.classList.remove("show");});
    addEventListener("drop",function(e){if(!has(e))return;e.preventDefault();depth=0;dz.classList.remove("show");prdAttach(e.dataTransfer.files[0]);});})();
  window.__cerebro=window.__cerebro||{};window.__cerebro.prdAttach=prdAttach;window.__cerebro.prd=function(){return PRD;};
  applyLang();
  $("hz").onclick=function(e){e.stopPropagation();userInput();hzToggle();};
  $("gbtn").onclick=sendCode;$("gcode").addEventListener("keydown",function(e){if(e.key==="Enter")sendCode();e.stopPropagation();});
  gate();
