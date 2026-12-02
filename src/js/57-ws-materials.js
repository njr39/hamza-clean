/* v1.61 MATERIAL TAB for the double-click tweaks panel (Wasla, 30 Nov 2026). Written because 56-ws-tweaks.js already calls these functions.
   Double-click a mesh in UNMADE (or any world the material loader runs on): the panel's Material tab shows THAT object's colour, roughness, metalness,
   clearcoat, glow, reflection strength and the two shader values (rim, light sweep), plus the preset grid from vendor/env/materials.library.json.
   Each edit is a draft (localStorage via wsTwSet), shown at once, undoable (a preset swap undoes as one step), and waits for Lock (a trusted click).
   An edit clones the object's material first, so only that object changes. Ids are matobj.<child-path>.<prop>; the path is stable while the world is the same build.
   Voice: stageShow tweaks, ops tab / material {prop,value | preset} / library. Gesture: a double-pinch sends dblclick; every control is a real 44px button or slider.
   Scene-wide values (mat.*, in unmade.settings.json) are on the Values tab under All values. Palette: locked tokens only. Never touches Lock. */
  var WSMAT={lib:null,libP:null,key:null,mesh:null,grp:0,card:null};
  var WSMAT_P={color:{t:"colour",en:"Colour",ar:"اللون"},roughness:{r:[0,1,.05],en:"Roughness",ar:"الخشونة"},metalness:{r:[0,1,.05],en:"Metalness",ar:"المعدنية"},
    clearcoat:{r:[0,1,.05],en:"Clearcoat",ar:"الطبقة اللامعة"},emissiveIntensity:{r:[0,3,.05],en:"Glow",ar:"التوهج"},envMapIntensity:{r:[0,3,.05],en:"Reflection strength",ar:"قوة الانعكاس"},
    rim:{r:[0,3,.05],en:"Shader: rim light",ar:"شيدر: ضوء الحافة"},sweep:{r:[0,2,.05],en:"Shader: light sweep",ar:"شيدر: مسحة الضوء"}};
  var WSMAT_ORDER=["color","roughness","metalness","clearcoat","emissiveIntensity","envMapIntensity","rim","sweep"];
  function wsMatLib(){if(WSMAT.lib)return Promise.resolve(WSMAT.lib);if(!WSMAT.libP)WSMAT.libP=fetch(withT(BASE+"/vendor/env/materials.library.json?v="+Date.now()),{cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;}).then(function(j){WSMAT.lib=j||{presets:{}};return WSMAT.lib;});return WSMAT.libP;}
  function wsMatPath(o){var p=[];while(o&&o!==envGroup){var par=o.parent;if(!par)return null;p.unshift(par.children.indexOf(o));o=par;}return o===envGroup?p:null;}
  function wsMatFind(path){var o=envGroup;for(var i=0;i<path.length;i++){if(!o||!o.children[path[i]])return null;o=o.children[path[i]];}return o;}
  function wsMatParse(id){var a=String(id).split(".");if(a[0]!=="matobj"||a.length<3)return null;var path=a[1]===""?[]:a[1].split("-").map(Number);return {path:path,prop:a[2],key:a[1]};}
  function wsMatOwn(mesh){var m=mesh.material;if(!m||Array.isArray(m))return null;
    if(!mesh.userData.wsMatOwn){var c=m.clone();c.onBeforeCompile=m.onBeforeCompile;c.customProgramCacheKey=m.customProgramCacheKey;c.userData=m.userData;mesh.userData.wsMatOwn=m;mesh.material=c;m=c;}   // one clone per edited object; the shader uniforms stay shared so the sweep keeps moving
    return mesh.material;}
  function wsMatRead(m,prop){if(!m)return null;var u=m.userData||{};
    if(prop==="color")return m.color?"#"+m.color.getHexString().toUpperCase():null;
    if(prop==="rim")return u.hzU&&u.hzU.hzRim?+(+u.hzU.hzRim.value).toFixed(3):null;
    if(prop==="sweep")return u.hzS&&u.hzS.hzSwAmt?+(+u.hzS.hzSwAmt.value).toFixed(3):null;
    if(prop==="emissiveIntensity")return m.emissive&&(m.emissive.r+m.emissive.g+m.emissive.b>0)?+(+m.emissiveIntensity).toFixed(3):null;
    if(prop==="clearcoat"||prop==="metalness"||prop==="roughness"||prop==="envMapIntensity")return typeof m[prop]==="number"?+(+m[prop]).toFixed(3):null;
    return null;}
  function wsMatApply(id,v){var q=wsMatParse(id);if(!q)return false;var mesh=wsMatFind(q.path);if(!mesh||!mesh.isMesh)return false;var m=wsMatOwn(mesh);if(!m)return false;var u=m.userData||{};
    if(q.prop==="color"){if(!m.color)return false;m.color.set(String(v));}
    else if(q.prop==="rim"){if(!(u.hzU&&u.hzU.hzRim))return false;u.hzU.hzRim.value=+v;}
    else if(q.prop==="sweep"){if(!(u.hzS&&u.hzS.hzSwAmt))return false;u.hzS.hzSwAmt.value=+v;}
    else if(typeof m[q.prop]==="number"||q.prop in m){m[q.prop]=+v;}else return false;
    return true;}
  function wsMatEnsureBase(id){var q=wsMatParse(id);if(!q||!WSTW.env)return;var b=WSTW.base[WSTW.env]=WSTW.base[WSTW.env]||{};if(id in b)return;var mesh=wsMatFind(q.path);if(!mesh||!mesh.isMesh)return;
    var m=mesh.material;if(mesh.userData.wsMatOwn)m=mesh.userData.wsMatOwn;   // the first value ever seen is the base, read from the untouched material
    var v=wsMatRead(m,q.prop);if(v!=null)b[id]=v;}
  function wsMatTarget(){WSMAT.mesh=null;WSMAT.key=null;var t=WSTW.target,o=t&&t.obj;while(o&&!(o.isMesh&&o.material&&!Array.isArray(o.material)))o=o.parent===envGroup?null:o.parent;   // a hit on a group falls back to its nearest mesh
    if(!o||!o.isMesh||!o.material||Array.isArray(o.material))return;var p=wsMatPath(o);if(!p)return;WSMAT.mesh=o;WSMAT.key=p.join("-");
    WSMAT_ORDER.forEach(function(k){wsMatEnsureBase("matobj."+WSMAT.key+"."+k);});wsMatLib();}
  function wsMatReapply(){var d=WSTW.draft||{};Object.keys(d).forEach(function(k){if(k.indexOf("matobj.")===0){try{wsMatApply(k,d[k]);}catch(_){}}});}   // a saved draft shows again when the panel reopens on this world
  function wsMatTabs(){var m=WSTW.tab==="mat";return '<div class="tb" role="tablist"><button type="button" role="tab" data-tab="val" class="'+(m?"":"on")+'" aria-selected="'+(!m)+'">'+L("Values","القيم")+'</button><button type="button" role="tab" data-tab="mat" class="'+(m?"on":"")+'" aria-selected="'+m+'">'+L("Material","الخامة")+'</button></div>';}
  function wsMatSug(prop,v,k){var n=parseFloat(v),r=function(p){return parseFloat(wsTwCur("matobj."+k+"."+p));};
    if(prop==="roughness"&&n>.85&&r("metalness")>.7)return L("Very rough metal reads as plastic. Under 0.6 keeps the steel look.","المعدن الخشن بيبان بلاستيك. أقل من 0.6 يحافظ على شكل الصلب.");
    if(prop==="metalness"&&n>.9&&r("roughness")<.03)return L("A perfect mirror shows every light bar. Roughness 0.04 is the shipped chrome.","مراية كاملة بتبيّن كل شريط ضوء. 0.04 هو الكروم الأصلي.");
    if(prop==="envMapIntensity"&&n>2.2)return L("Reflections above 2.2 blow out under bloom.","الانعكاس فوق 2.2 بيحرق تحت البلوم.");
    if(prop==="emissiveIntensity"&&n>1.8)return L("Glow this strong bleeds into the next part. About 1 is the preset.","التوهج ده بيسرح على اللي جنبه. حوالي 1 هو الأصلي.");
    return "";}
  function wsMatBody(){var h="",k=WSMAT.key;
    if(!k||!WSMAT.mesh)return '<p class="mt">'+L("This object has no editable material. Double-click a solid part of the set.","العنصر ده مالوش خامة قابلة للتعديل. دوس مرتين على جزء صلب من المشهد.")+'</p>';
    var mesh=WSMAT.mesh,pn=(mesh.material&&mesh.material.userData&&(mesh.material.userData.hzMatMine||mesh.material.userData.hzPartName))||"";
    h+='<p class="mt">'+L("Only this object changes. Preset: ","الجزء ده بس بيتغير. الخامة: ")+'<b>'+(pn||L("original","الأصلية"))+'</b></p>';
    WSMAT_ORDER.forEach(function(p){var id="matobj."+k+"."+p,cur=wsTwCur(id);if(cur==null)return;var d=WSMAT_P[p],was=(WSTW.base[WSTW.env]||{})[id],chg=String(cur)!==String(was);
      h+='<div class="rw'+(chg?" ch":"")+'" data-k="'+id+'"><label>'+L(d.en,d.ar)+'</label>';
      if(d.t==="colour")h+='<div class="sw">'+WSTW_TOK.map(function(c){return '<button type="button" class="c'+(String(cur).toUpperCase()===c[1]?" on":"")+'" data-v="'+c[1]+'" title="'+c[0]+'" aria-label="'+c[0]+'" style="background:'+c[1]+'"></button>';}).join("")+'</div>';
      else h+='<input type="range" min="'+d.r[0]+'" max="'+d.r[1]+'" step="'+d.r[2]+'" value="'+cur+'" aria-label="'+L(d.en,d.ar)+'"><output>'+cur+'</output>';
      if(chg)h+='<small class="was">'+L("was","كان")+': '+String(was)+'</small>';var sg=wsMatSug(p,cur,k);if(sg)h+='<small class="sg">'+sg+'</small>';
      h+='</div>';});
    var pr=(WSMAT.lib&&WSMAT.lib.presets)||{},names=Object.keys(pr);
    h+='<div class="rw"><label>'+L("Preset","الخامة الجاهزة")+'</label><div class="mp">'+(names.length?names.map(function(n){var P=pr[n],hd=P.status==="hold";return '<button type="button" class="pt'+(hd?" hd":"")+'" data-p="'+n+'"'+(hd?' disabled aria-disabled="true"':'')+' title="'+(hd?L("On hold","معلّقة"):n)+'"><i style="background:'+(P.color||"#142632")+'"></i><span>'+n.replace(/-/g," ")+'</span></button>';}).join(""):'<small class="mt">'+L("Loading the library…","بيحمّل المكتبة…")+'</small>')+'</div></div>';
    h+='<button type="button" class="lb" data-lib="1">'+L("Open the material library","افتح مكتبة الخامات")+'</button>';
    return h;}
  function wsMatPreset(name){var P=WSMAT.lib&&WSMAT.lib.presets&&WSMAT.lib.presets[name];if(!P||P.status==="hold"||!WSMAT.key)return "preset unavailable";
    WSTW.grp=++WSMAT.grp;var k=WSMAT.key;   // one undo step for the whole swap
    ["color","metalness","roughness","clearcoat","envMapIntensity"].forEach(function(p){var v=P[p];if(v==null)return;if(wsTwCur("matobj."+k+"."+p)==null)return;wsTwSet("matobj."+k+"."+p,v);});
    WSTW.grp=0;return "preset "+name+" applied as a draft";}
  function wsMatBind(p){Array.prototype.forEach.call(p.querySelectorAll(".tb button"),function(b){b.onclick=function(){WSTW.tab=b.getAttribute("data-tab");wsTwRender();};});
    Array.prototype.forEach.call(p.querySelectorAll(".pt[data-p]"),function(b){b.onclick=function(){wsMatPreset(b.getAttribute("data-p"));};});
    var lb=p.querySelector(".lb");if(lb)lb.onclick=function(){wsMatCard(true);};
    if(WSTW.tab==="mat"&&!WSMAT.lib)wsMatLib().then(function(){if(WSTW.tab==="mat"&&WSTW.el&&WSTW.el.classList.contains("show"))wsTwRender();});}
  function wsMatCard(show){if(!WSMAT.card){var c=document.createElement("section");c.id="wsml";c.setAttribute("role","dialog");c.setAttribute("aria-label",L("Material library","مكتبة الخامات"));document.body.append(c);WSMAT.card=c;
      ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","wheel","dblclick"].forEach(function(t){c.addEventListener(t,function(e){e.stopPropagation();},{passive:true});});}
    var c=WSMAT.card;if(show===false){c.classList.remove("show");return "closed";}
    return wsMatLib().then(function(lib){var pr=lib.presets||{},ns=Object.keys(pr),st={stage:0,library:0,hold:0};ns.forEach(function(n){st[pr[n].status]=(st[pr[n].status]||0)+1;});
      c.innerHTML='<header><b>'+L("Material library","مكتبة الخامات")+'</b><span class="st">'+ns.length+'</span><button type="button" class="x" aria-label="'+L("Close","اقفل")+'">&times;</button></header><p class="mt">'+L("Stage-ready "+st.stage+", library only "+st.library+", on hold "+st.hold+". Tap one to put it on the object you double-clicked, as a draft.","جاهزة "+st.stage+"، مكتبة بس "+st.library+"، معلّقة "+st.hold+". دوس على واحدة تتحط على الجزء اللي دوست عليه كمسودة.")+'</p><div class="mp">'+ns.map(function(n){var P=pr[n],hd=P.status==="hold";return '<button type="button" class="pt'+(hd?" hd":"")+'" data-p="'+n+'"'+(hd?' disabled':'')+'><i style="background:'+(P.color||"#142632")+'"></i><span>'+n.replace(/-/g," ")+'</span><em>'+P.status+'</em></button>';}).join("")+'</div>';
      c.querySelector(".x").onclick=function(){wsMatCard(false);};Array.prototype.forEach.call(c.querySelectorAll(".pt[data-p]"),function(b){b.onclick=function(){var r=wsMatPreset(b.getAttribute("data-p"));try{toast(WSMAT.key?L("Draft: ","مسودة: ")+b.getAttribute("data-p"):L("Double-click an object first.","دوس مرتين على جزء الأول."));}catch(_){}};});
      c.classList.add("show");return "library open";});}
  function wsMatOp(op,p){p=p||{};
    if(op==="tab"){WSTW.tab=p.tab==="val"||p.tab==="values"?"val":"mat";if(WSTW.env&&WSTW.el&&WSTW.el.classList.contains("show"))wsTwRender();return "tab "+WSTW.tab;}
    if(op==="library")return wsMatCard(p.close?false:true);
    if(!WSTW.env||!WSMAT.key)return "double-click an object first";
    if(p.preset)return wsMatPreset(String(p.preset).toLowerCase().replace(/\s+/g,"-"));
    var prop=String(p.prop||p.property||"").replace(/^glow$/,"emissiveIntensity").replace(/^reflection$/,"envMapIntensity");if(WSMAT_ORDER.indexOf(prop)<0)return "unknown property; use "+WSMAT_ORDER.join(", ");
    var id="matobj."+WSMAT.key+"."+prop,cur=wsTwCur(id);if(cur==null)return "this object has no "+prop;var v=p.value;
    if(prop!=="color"){var d=WSMAT_P[prop].r;v=p.delta!=null?parseFloat(cur)+parseFloat(p.delta):parseFloat(v);if(!isFinite(v))return "need a number";v=+Math.min(d[1],Math.max(d[0],v)).toFixed(3);}
    else if(!WSTW_TOK.some(function(c){return c[1]===String(v).toUpperCase();}))return "colour must be a locked token: "+WSTW_TOK.map(function(c){return c[0]+" "+c[1];}).join(", ");
    WSTW.tab="mat";return wsTwSet(id,v)?prop+" shown live as a draft":prop+" is already that value";}
