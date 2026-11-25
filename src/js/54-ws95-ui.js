  /* ================= v95 WS (25 Nov 2026): spatial UI layer. Additive, prefix ws95. Same closure as 32-ws-hud.js.
     1. The Spatial/Blueprint chip (#bn95View, built by 53-bn95-render.js) joins the top toolbar group beside camera mode.
     2. Single surface: below 1100px only one of Agent card, References, Workspace or Agent chat is open; the older one folds away through its own close function.
        Desktop (1100px and up) keeps the locked multi-window rule.
     3. Agent card: the file-level detail folds into a "Technical receipt" drawer.
     4. Pointer isolation: wheel, touch and pointer events inside panels never reach the camera.
     5. Tweaks panel: double-click a world-space card or any [data-ws95-edit] text. Edits are a DRAFT in this browser only; Lock stays disabled
        because no settings save route exists in the brain yet. 3D picking of meshes is NOT wired (needs Banna).
     Nothing here approves, sends or publishes. */
  var WS95={tw:null,target:null,undo:[],orig:null,lastOpen:"",seen:{}};
  function ws95$(i){return document.getElementById(i);}
  function ws95Mount(){
    try{var chip=ws95$("bn95View"),hw=document.querySelector("#wsA .wshardware");if(chip&&hw&&chip.parentNode!==hw){hw.insertBefore(chip,ws95$("wsxfull")||null);}}catch(_){}
    return !!(ws95$("bn95View")&&ws95$("bn95View").closest(".wshardware"));
  }
  function ws95Open(){var b=document.body,o=[];
    if(ws95$("acard")&&ws95$("acard").classList.contains("show"))o.push("card");
    if(b.classList.contains("refson"))o.push("refs");
    if(b.classList.contains("wsk"))o.push("workspace");
    if(ws95$("wsChat")&&ws95$("wsChat").classList.contains("show"))o.push("chat");return o;}
  function ws95Close(k){try{
    if(k==="card"&&typeof closeCard==="function")closeCard();
    else if(k==="refs"&&typeof refsOpen==="function")refsOpen(false);
    else if(k==="workspace"&&typeof wsK==="function")wsK(false);
    else if(k==="chat"&&typeof wsChatClose==="function")wsChatClose();}catch(_){}}
  function ws95One(){
    if(innerWidth>=1100){WS95.lastOpen="";return;}
    var o=ws95Open(),key=o.join("|");if(key===WS95.lastOpen)return;
    var fresh=o.filter(function(k){return WS95.lastOpen.split("|").indexOf(k)<0;});
    WS95.lastOpen=key;
    if(o.length>1&&fresh.length){o.forEach(function(k){if(fresh.indexOf(k)<0)ws95Close(k);});WS95.lastOpen=ws95Open().join("|");}
  }
  function ws95Receipt(){var c=ws95$("acard");if(!c||!c.classList.contains("show")||c.querySelector("details.ws95-rcpt"))return;
    var kids=[].slice.call(c.querySelectorAll(":scope>.lbl.tourhide, :scope>.chips, :scope>.out, :scope>.src"));if(!kids.length)return;
    var d=document.createElement("details");d.className="ws95-rcpt";var s=document.createElement("summary");s.textContent=(typeof L==="function"?L("Technical receipt","الإيصال التقني"):"Technical receipt");d.append(s);
    kids[0].parentNode.insertBefore(d,kids[0]);kids.forEach(function(k){d.append(k);});}
  function ws95Isolate(){["acard","dock","refs","wsChat","wsKt","ws95tw","hzw"].forEach(function(id){var e=ws95$(id);if(!e||e.__ws95)return;e.__ws95=1;
    ["wheel","touchmove","pointerdown","dblclick","contextmenu"].forEach(function(t){e.addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});});}
  var WS95_SW=[["#5ee1ff","cyan"],["#b4ddff","ice"],["#3a6fb0","cobalt"],["#eef4f7","text"],["#142632","surface"]];
  function ws95Tw(){if(WS95.tw)return WS95.tw;var p=document.createElement("div");p.id="ws95tw";p.setAttribute("role","dialog");p.setAttribute("aria-label","Tweaks");
    p.innerHTML='<h3></h3><span class="dr"></span><label for="ws95tx"></label><input type="text" id="ws95tx" autocomplete="off"><label></label><div class="sw"></div><label for="ws95fs"></label><select id="ws95fs"><option value="">Auto</option><option value="en">Vonca (EN)</option><option value="ar">GE (AR)</option><option value="num">JetBrains Mono (numbers)</option></select><div class="sug" aria-live="polite"></div><div class="chg" aria-live="polite"></div><div class="bar"><button type="button" data-a="undo"></button><button type="button" data-a="close"></button><button type="button" data-a="lock" disabled></button></div>';
    document.body.append(p);WS95.tw=p;ws95Isolate();
    var sw=p.querySelector(".sw");WS95_SW.forEach(function(c){var b=document.createElement("button");b.type="button";b.style.background=c[0];b.setAttribute("aria-label",c[1]);b.setAttribute("aria-pressed","false");b.onclick=function(){ws95Set("color",c[0]);};sw.append(b);});
    p.querySelector("#ws95tx").oninput=function(){ws95Set("text",this.value);};
    p.querySelector("#ws95fs").onchange=function(){ws95Set("font",this.value);};
    p.querySelector(".bar").onclick=function(e){var a=e.target.getAttribute&&e.target.getAttribute("data-a");if(a==="undo")ws95Undo();else if(a==="close")ws95CloseTw();};
    return p;}
  function ws95Lbl(){var p=ws95Tw(),t=function(en,ar){return typeof L==="function"?L(en,ar):en;};
    p.querySelector("h3").textContent=t("TWEAKS","التعديلات");p.querySelector(".dr").textContent=t("Draft, this browser only","مسودة، على هذا المتصفح فقط");
    var ls=p.querySelectorAll("label");ls[0].textContent=t("Words","الكلمات");ls[1].textContent=t("Colour","اللون");ls[2].textContent=t("Font","الخط");
    var bs=p.querySelectorAll(".bar button");bs[0].textContent=t("Undo","تراجع");bs[1].textContent=t("Done","تم");bs[2].textContent=t("Lock (needs 39)","قفل (يحتاج ٣٩)");
    bs[2].title=t("Saving to the settings file is not built yet. Only 39 can lock.","الحفظ في ملف الإعدادات لم يُبنَ بعد. ٣٩ فقط يقفل.");}
  function ws95Set(k,v){var el=WS95.target;if(!el)return;var prev={text:el.textContent,color:el.style.color,font:el.getAttribute("data-ws95-font")||""};
    WS95.undo.push(prev);if(WS95.undo.length>30)WS95.undo.shift();
    if(k==="text")el.textContent=v;if(k==="color")el.style.color=v;
    if(k==="font"){el.setAttribute("data-ws95-font",v);el.style.fontFamily=v==="num"?'"JetBrains Mono",monospace':v==="ar"?'"GE",sans-serif':v==="en"?'"Vonca",sans-serif':"";if(v==="num"){el.classList.add("ws95-num");}}
    ws95Sync(k);}
  function ws95Undo(){var el=WS95.target,p=WS95.undo.pop();if(!el||!p)return;el.textContent=p.text;el.style.color=p.color;el.setAttribute("data-ws95-font",p.font);ws95Sync("undo");}
  function ws95Sync(why){var el=WS95.target,p=WS95.tw;if(!el||!p)return;p.querySelector("#ws95tx").value=el.textContent;
    p.querySelectorAll(".sw button").forEach(function(b,i){b.setAttribute("aria-pressed",el.style.color&&ws95Hex(el.style.color)===WS95_SW[i][0]?"true":"false");});
    var o=WS95.orig,ch=[];if(o.text!==el.textContent)ch.push("text");if((o.color||"")!==(el.style.color||""))ch.push("colour");if((o.font||"")!==(el.getAttribute("data-ws95-font")||""))ch.push("font");
    p.querySelector(".chg").textContent=ch.length?"changed: "+ch.join(", ")+"  ("+WS95.undo.length+" undo)":"no change yet";
    var low=el.style.color&&ws95Hex(el.style.color)==="#142632";p.querySelector(".sug").textContent=low?"Suggestion: #142632 is the glass colour, it will vanish on glass. Try ice #b4ddff.":"Suggestion: ice #b4ddff or text #eef4f7 read best on the dark glass.";}
  function ws95Hex(c){var m=/rgb\((\d+),\s*(\d+),\s*(\d+)/.exec(c||"");if(!m)return String(c||"").toLowerCase();return "#"+[1,2,3].map(function(i){return ("0"+(+m[i]).toString(16)).slice(-2);}).join("");}
  function ws95OpenTw(el){if(WS95.target)WS95.target.classList.remove("ws95-sel");WS95.target=el;el.classList.add("ws95-sel");WS95.undo=[];
    WS95.orig={text:el.textContent,color:el.style.color,font:el.getAttribute("data-ws95-font")||""};ws95Lbl();WS95.tw.classList.add("on");ws95Sync();}
  function ws95CloseTw(){if(WS95.target)WS95.target.classList.remove("ws95-sel");WS95.target=null;if(WS95.tw)WS95.tw.classList.remove("on");}
  function ws95Dbl(e){var t=e.target&&e.target.closest?e.target.closest("[data-ws95-edit],#wsec .ct,#wsec .ex,#wsec h4,#wsec b"):null;
    if(!t||(WS95.tw&&WS95.tw.contains(t)))return;if(!t.hasAttribute("data-ws95-edit"))t.setAttribute("data-ws95-edit","text");ws95OpenTw(t);}
  document.addEventListener("dblclick",ws95Dbl,true);

  /* v1.96 WS: double-click a 3D object that carries userData.hzEdit {env,ids} and a tweaks panel opens with that object's controls from vendor/env/<env>.settings.json. Edits apply live as a draft (ctx.onSetting), with undo and a changed list. Lock stays disabled: the owner-only save route to the brain is not built. */
  var WSE={el:null,env:null,spec:[],vals:{},orig:{},undo:[]};
  function wseEl(){if(WSE.el)return WSE.el;var d=document.createElement("div");d.id="ws95env";d.setAttribute("role","dialog");d.setAttribute("aria-label","Object tweaks");document.body.append(d);WSE.el=d;
    ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick","contextmenu"].forEach(function(t){d.addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});});return d;}
  function wseT(en,ar){return typeof L==="function"?L(en,ar):en;}
  function wseApply(k,v,rec){if(rec!==false){WSE.undo.push({k:k,v:WSE.vals[k]});if(WSE.undo.length>40)WSE.undo.shift();}WSE.vals[k]=v;try{window.__hamza.envApply(WSE.env,k,v);}catch(_){}wseChg();}
  function wseChg(){var d=WSE.el;if(!d)return;var ch=Object.keys(WSE.vals).filter(function(k){return String(WSE.vals[k])!==String(WSE.orig[k]);});
    d.querySelector(".chg").textContent=ch.length?"changed: "+ch.join(", ")+"  ("+WSE.undo.length+" undo)":"no change yet";
    d.querySelectorAll("[data-k]").forEach(function(n){var k=n.getAttribute("data-k"),t=n.getAttribute("data-t");if(t==="colour")n.querySelectorAll("button").forEach(function(b){b.setAttribute("aria-pressed",String(b.getAttribute("data-c")===String(WSE.vals[k]).toLowerCase()));});});}
  function wseOpen(hit){var id=hit.env;fetch(withT(BASE+"vendor/env/"+id+".settings.json?v="+Date.now()),{cache:"no-store"}).then(function(r){return r.json();}).then(function(j){
    var spec=(j.objects||[]).filter(function(o){return hit.ids.indexOf(o.id)>=0;});WSE.env=id;WSE.spec=spec;WSE.vals={};WSE.orig={};WSE.undo=[];
    var d=wseEl();d.innerHTML='<h3></h3><span class="dr"></span><div class="bd"></div><div class="sug"></div><div class="chg" aria-live="polite"></div><div class="bar"><button type="button" data-a="undo"></button><button type="button" data-a="close"></button><button type="button" data-a="lock" disabled></button></div>';
    d.querySelector("h3").textContent=(j.label||id)+" / "+hit.ids[0];d.querySelector(".dr").textContent=wseT("Draft, this browser only","مسودة، على هذا المتصفح فقط");
    var bd=d.querySelector(".bd");
    spec.forEach(function(o){var v=o.value!==undefined?o.value:o["default"];WSE.vals[o.id]=v;WSE.orig[o.id]=v;var w=document.createElement("div");w.className="f";w.setAttribute("data-k",o.id);w.setAttribute("data-t",o.type);var lb=document.createElement("label");lb.textContent=o.label||o.id;w.append(lb);
      if(o.type==="text"){var i=document.createElement("input");i.type="text";i.value=v;i.oninput=function(){wseApply(o.id,i.value);};w.append(i);}
      else if(o.type==="number"){var r=document.createElement("input");r.type="range";r.min=o.min;r.max=o.max;r.step=o.step||.05;r.value=v;r.oninput=function(){wseApply(o.id,+r.value);};w.append(r);}
      else if(o.type==="toggle"){var c=document.createElement("input");c.type="checkbox";c.checked=!!v;c.onchange=function(){wseApply(o.id,c.checked);};w.append(c);}
      else if(o.type==="colour"){var sw=document.createElement("div");sw.className="sw";(o.palette||["#b4ddff","#5ee1ff","#3a6fb0"]).forEach(function(h){var b=document.createElement("button");b.type="button";b.style.background=h;b.setAttribute("data-c",h.toLowerCase());b.setAttribute("aria-label",h);b.onclick=function(){wseApply(o.id,h);};sw.append(b);});w.append(sw);}
      else if(o.type==="media"){var f=document.createElement("input");f.type="file";f.accept="image/*";var pv=document.createElement("img");pv.alt="";pv.style.display="none";var ap=document.createElement("button");ap.type="button";ap.textContent=wseT("Apply preview","طبّق المعاينة");ap.disabled=true;var url="";
        f.onchange=function(){var fl=f.files&&f.files[0];if(!fl)return;var rd=new FileReader();rd.onload=function(){url=rd.result;pv.src=url;pv.style.display="block";ap.disabled=false;};rd.readAsDataURL(fl);};ap.onclick=function(){wseApply(o.id,url);ap.disabled=true;};w.append(f,pv,ap);}
      bd.append(w);});
    d.querySelector(".sug").textContent=wseSug(id,hit)||(hit.ids.indexOf("accentColour")>=0?"Suggestion: accent is a placeholder. Brand hex is not supplied yet (open item, Tarek).":"Suggestion: the logo slot stays empty until Tarek supplies the file.");
    d.querySelector(".bar").onclick=function(e){var a=e.target.getAttribute&&e.target.getAttribute("data-a");if(a==="close"){d.classList.remove("on");wseRetOff();}else if(a==="undo"){var p=WSE.undo.pop();if(!p)return;wseApply(p.k,p.v,false);wseOpenSync();}};
    var bs=d.querySelectorAll(".bar button");bs[0].textContent=wseT("Undo","تراجع");bs[1].textContent=wseT("Done","تم");bs[2].textContent=wseT("Lock (needs 39)","قفل (يحتاج ٣٩)");bs[2].title=wseT("Saving to the settings file is not built yet. Only 39 can lock.","الحفظ في ملف الإعدادات لم يُبنَ بعد. ٣٩ فقط يقفل.");
    d.classList.add("on");wseRetOn(window.__hamza&&window.__hamza.envHitObj);wseChg();}).catch(function(){});}
  function wseOpenSync(){var d=WSE.el;if(!d)return;d.querySelectorAll(".f").forEach(function(w){var k=w.getAttribute("data-k"),i=w.querySelector("input");if(i&&i.type==="text")i.value=WSE.vals[k];if(i&&(i.type==="range"))i.value=WSE.vals[k];if(i&&i.type==="checkbox")i.checked=!!WSE.vals[k];});wseChg();}
  (function(){var cv=document.getElementById("gl");if(!cv)return;cv.addEventListener("dblclick",function(e){try{canvasPointer(e.clientX,e.clientY);raycaster.setFromCamera(mouse,camera);var h=window.__hamza.envEditHit(raycaster);if(h)wseOpen(h);}catch(_){}});})();

  /* v1.97 WS: export-lane tweaks. Per-object suggestions, a corner-bracket reticle that follows the double-clicked 3D object, and a voice/gesture entry point.
     Gesture: a pinch tap already clicks real DOM buttons (17-hands.js), so every control here is reachable; Lock is disabled and stays on 39's own click.
     Voice: window.__hamza.wseVoice("undo" | "close" | "reset") is the hook for the ElevenLabs layer; no recogniser is attached to it yet. */
  function wseSug(env,hit){var i=hit.ids||[];
    if(env==="banban-budget-desk"){
      if(i.indexOf("founderName")>=0||i.indexOf("founderMedia")>=0)return wseT("Name and title are as printed on the About page. The portrait is not verified as that person; keep the label \"per about page\".","الاسم والمسمى زي المكتوب في About. الصورة مش متأكدة إنها للشخص، سيب عبارة \"حسب صفحة About\".");
      if(i.indexOf("currency")>=0||i.indexOf("totalBudget")>=0)return wseT("EGP is a placeholder until Banban confirms its currency. Figures are simulated, not Banban data.","EGP مؤقتة لحد ما بانبان تأكد العملة. الأرقام محاكاة مش بيانات بانبان.");
      if(i.indexOf("logoMedia")>=0)return wseT("Use the logo exactly as supplied, transparent background. Replace only with Banban's own file.","استخدم اللوجو زي ما اتورد، خلفية شفافة. بدّله بملف بانبان بس.");
      if(i.indexOf("brandName")>=0)return wseT("Brand wordmark and tagline come from the site header. Site fonts are not licensed, so the stage font shows.","اسم البراند والشعار من هيدر الموقع. خطوط الموقع مش مرخصة فبيظهر خط المسرح.");
      if(i.indexOf("columnScale")>=0)return wseT("Column height is illustrative. Line-item approval stays with Tarek and cannot be set here.","ارتفاع العمود توضيحي. اعتماد البنود عند طارق ومش بيتغير من هنا.");
      return wseT("The accent follows the site red. The panel keeps the stage glass.","اللون المميز من أحمر الموقع. اللوحة بتحافظ على زجاج المسرح.");}
    if(env==="digisay"){
      if(i.indexOf("clientName")>=0)return wseT("Identity is unconfirmed: this Ahmed Abbas is not yet confirmed as the DigiSay founder. Keep \"(unconfirmed)\" until Tarek says so.","الهوية غير مؤكدة: لم يتأكد أن أحمد عباس هو مؤسس DigiSay. أبقِ \"غير مؤكد\" حتى يقرر طارق.");
      if(i.indexOf("pulseLabel")>=0)return wseT("Pulse is simulated and runs only to the last completed step. No client figures go on this card.","النبضة محاكاة وتصل لآخر خطوة مكتملة فقط. لا أرقام عميل على البطاقة.");
      if(i.indexOf("ringScale")>=0)return wseT("Ring order follows the workflow file. Size is illustrative; step state is live from the agents.","ترتيب الحلقات من ملف سير العمل. الحجم توضيحي وحالة الخطوة حيّة من الوكلاء.");
      if(i.indexOf("pulseSpeed")>=0)return wseT("Spine pulse speed. Cobalt #2F6BFF is a placeholder, not the client's brand colour; check the rendered hue.","سرعة نبضة العمود. الكوبالت #2F6BFF مؤقت وليس لون العميل؛ افحص اللون بعد العرض.");
      return wseT("Floor reflection and grain are scene materials only. No logo or brand hex has been supplied yet.","انعكاس الأرضية والحبيبات خامات مشهد فقط. لم يصل لوجو ولا ألوان البراند بعد.");}
    if(env!=="export-lane")return "";
    if(i.indexOf("containerLabel")>=0)return wseT("Container opening is locked. Only 39 opens gate 6. You can edit the marking text.","فتح الحاوية مقفل. ٣٩ فقط يفتح البوابة ٦. تقدر تعدّل نص العلامة.");
    if(i.indexOf("exporterName")>=0)return wseT("Name and pair are simulated. Real exporter and product pair are open items for Fakir and Karsa.","الاسم والزوج تجريبيان. المصدّر الحقيقي والمنتج بند مفتوح عند فكير وكارسا.");
    if(i.indexOf("gateScale")>=0)return wseT("Vermilion is a scene material only. Gate state is live from the agents and cannot be set here.","الفيرميليون خامة مشهد فقط. حالة البوابة حيّة من الوكلاء ولا تتغير هنا.");
    return wseT("Lane flow only runs up to the last completed gate.","حركة المسار تصل فقط لآخر بوابة مكتملة.");}
  var WSR={el:null,obj:null,raf:0,box:null};
  function wseRetOff(){WSR.obj=null;cancelAnimationFrame(WSR.raf);if(WSR.el)WSR.el.classList.remove("on");}
  function wseRetOn(o){if(!o||typeof THREE==="undefined")return;WSR.obj=o;WSR.box=new THREE.Box3();
    if(!WSR.el){var r=document.createElement("div");r.id="ws95ret";r.setAttribute("aria-hidden","true");r.innerHTML="<i></i><i></i><i></i><i></i>";document.body.append(r);WSR.el=r;}
    WSR.el.classList.add("on");cancelAnimationFrame(WSR.raf);
    (function f(){if(!WSR.obj||!WSR.el)return;try{WSR.box.setFromObject(WSR.obj);var c=document.getElementById("gl").getBoundingClientRect(),mn=1e9,mx=1e9,Mn=-1e9,My=-1e9,b=WSR.box,v=new THREE.Vector3(),k;
      for(k=0;k<8;k++){v.set(k&1?b.max.x:b.min.x,k&2?b.max.y:b.min.y,k&4?b.max.z:b.min.z).project(camera);var x=c.left+(v.x*.5+.5)*c.width,y=c.top+(-v.y*.5+.5)*c.height;mn=Math.min(mn,x);Mn=Math.max(Mn,x);mx=Math.min(mx,y);My=Math.max(My,y);}
      var s=WSR.el.style;s.left=(mn-8)+"px";s.top=(mx-8)+"px";s.width=(Mn-mn+16)+"px";s.height=(My-mx+16)+"px";}catch(_){}
      WSR.raf=requestAnimationFrame(f);})();}
  try{window.__hamza=window.__hamza||{};window.__hamza.wseVoice=function(t){t=String(t||"").toLowerCase();if(!WSE.el||!WSE.el.classList.contains("on"))return false;
    if(/undo|تراجع/.test(t)){var p=WSE.undo.pop();if(p){wseApply(p.k,p.v,false);wseOpenSync();}return true;}
    if(/reset|ارجع/.test(t)){Object.keys(WSE.orig).forEach(function(k){wseApply(k,WSE.orig[k]);});wseOpenSync();return true;}
    if(/close|done|تم|اقفل/.test(t)){WSE.el.classList.remove("on");wseRetOff();return true;}
    return false;};}catch(_){}
  addEventListener("keydown",function(e){if(e.key==="Escape"&&WSE.el){WSE.el.classList.remove("on");wseRetOff();}});
  addEventListener("keydown",function(e){if(e.key==="Escape"&&WS95.tw&&WS95.tw.classList.contains("on"))ws95CloseTw();});
  // handles like @bn get isolated LTR in the mention list and chat
  function ws95Handles(){document.querySelectorAll("#wsmen b,#wsmen small,#wsChat .hd b").forEach(function(n){n.classList.add("ws95-num");});}
  var ws95Busy=0;
  function ws95Tick(){ws95Busy=0;ws95Mount();ws95One();ws95Receipt();ws95Isolate();ws95Handles();}
  function ws95Kick(){if(!ws95Busy)ws95Busy=requestAnimationFrame(ws95Tick);}
  try{new MutationObserver(ws95Kick).observe(document.body,{attributes:true,attributeFilter:["class"],childList:true,subtree:true});}catch(_){}
  addEventListener("resize",ws95Kick);ws95Kick();
  try{window.__hamza=window.__hamza||{};window.__hamza.ws95={tweaks:ws95OpenTw,state:function(){return {open:ws95Open(),tweaks:!!(WS95.tw&&WS95.tw.classList.contains("on"))};}};}catch(_){}
