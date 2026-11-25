# Applies the 25 Nov 2026 UI/UX audit fixes to existing files. Safe to run twice (each edit checks its own marker).
import re, sys
def ed(p, a, b, mark=None):
    s = open(p, encoding="utf8").read()
    if (mark or b[:60]) in s and a not in s: print("skip (done)", p, (mark or "")[:40]); return
    assert s.count(a) == 1, (p, a[:70], s.count(a))
    open(p, "w", encoding="utf8").write(s.replace(a, b)); print("ok", p, (mark or a)[:50])

# ---- build.mjs: one type scale and one radius set for every stylesheet (audit A1, A3)
ed("build.mjs",
   'const c = await transform(readdirSync("src/css").filter((f) => f.endsWith(".css")).sort().map((f) => read("src/css/" + f)).join("\\n"), { loader: "css", minify: true });',
   '''// Audit A1 + A3 (25 Nov 2026, 39): the contract type scale and radius set are enforced here for every stylesheet, old and new.
// Text never renders under 13px (12px for JetBrains Mono numbers and codes). Radii 10/12/16 become 14, 24/26/30 become 22. font-size:0 (hidden labels) is kept.
function uiScale(css) {
  return css.replace(/([^{}]*)\\{([^{}]*)\\}/g, (m, sel, body) => {
    if (/@font-face/.test(sel) || !/font|radius/.test(body)) return m;
    const mono = /mono|JetBrains/i.test(body) || /\\bkbd\\b|\\bcode\\b|\\bpre\\b|-num\\b|mono/i.test(sel), floor = mono ? 12 : 13;
    const up = (v) => v.replace(/(\\d*\\.?\\d+)px/g, (x, n) => (+n > 0 && +n < floor ? floor + "px" : x));
    body = body.replace(/(font-size\\s*:\\s*)([^;]+)/g, (a, p, v) => p + up(v));
    body = body.replace(/((?:^|;|\\s)font\\s*:\\s*)([^;]+)/g, (a, p, v) => p + v.replace(/(\\d*\\.?\\d+)px(?=\\s*\\/|\\s)/, (x, n) => (+n > 0 && +n < floor ? floor + "px" : x)));
    body = body.replace(/(border-radius\\s*:\\s*)(9|10|11|12|16|18|20|24|26|30|32)px(?=\\s*(!important)?\\s*(;|$))/g, (a, p, n) => p + (+n <= 16 ? 14 : 22) + "px");
    return sel + "{" + body + "}";
  });
}
const c = await transform(uiScale(readdirSync("src/css").filter((f) => f.endsWith(".css")).sort().map((f) => read("src/css/" + f)).join("\\n")), { loader: "css", minify: true });''',
   mark="function uiScale(css)")

# ---- stage.html: loader titles above the card at display size (B11)
ed("stage.html",
   '<div class="c"><div class="e">HAMZA</div><div class="m" id="hzbootm" aria-hidden="true"><b>One brief goes in.</b><b>The team builds it.</b><b>You approve every step.</b></div><div class="t" id="hzboott">',
   '<div class="w"><div class="m" id="hzbootm" aria-hidden="true"><b>One brief goes in.</b><b>The team builds it.</b><b>You approve every step.</b></div><div class="c"><div class="e">HAMZA</div><div class="t" id="hzboott">',
   mark='<div class="w"><div class="m" id="hzbootm"')
ed("stage.html", '<div class="b"><i id="hzbootb"></i></div></div></div>', '<div class="b"><i id="hzbootb"></i></div></div></div></div>', mark='<i id="hzbootb"></i></div></div></div></div>')
ed("stage.html", "#hzboot .m{height:44px;margin:0 0 14px;position:relative;overflow:hidden}",
   "#hzboot .w{display:grid;justify-items:center;gap:22px;width:min(720px,calc(100vw - 32px))}\n#hzboot .m{height:clamp(44px,7vw,64px);width:100%;position:relative;overflow:hidden}\n#hzboot .m b{font-size:clamp(28px,5.2vw,52px)!important;letter-spacing:-.02em!important}",
   mark="#hzboot .w{display:grid")

# ---- 13-hamza-voice.js: plain error sentences (A6)
p = "src/js/13-hamza-voice.js"; s = open(p, encoding="utf8").read()
if "No microphone found" not in s:
    a = 'toast("Hamza: "+(m&&m.message||m||"connection problem"));'
    assert s.count(a) == 1
    s = s.replace(a, 'toast(hzErrText(m&&m.message||m||""));')
    a2 = 'if(/Permission|NotAllowed|denied/i.test(m))m="Allow the microphone for this page, then press Hamza again.";toast("Hamza: "+m);'
    assert s.count(a2) == 1
    s = s.replace(a2, 'toast(hzErrText(m));')
    s = s.rstrip("\n") + '''
  /* Audit A6 (25 Nov 2026): no raw browser errors on screen. One plain sentence with the next step. */
  function hzErrText(m){m=String(m||"");
    if(/Permission|NotAllowed|denied/i.test(m))return L("Allow the microphone for this page, then press Call again.","اسمح بالمايك للصفحة دي، وبعدين دوس Call تاني.");
    if(/not found|NotFound|Requested device|no device/i.test(m))return L("No microphone found. Plug one in, or type to Hamza instead.","مفيش مايك. وصّل مايك، أو اكتب لهمزة.");
    if(/network|fetch|socket|connect|offline|timeout/i.test(m)||!m)return L("Hamza could not connect. Check the connection, then press Call again.","همزة معرفش يتصل. شوف الاتصال ودوس Call تاني.");
    return L("The call did not start. Press Call again, or type to Hamza.","المكالمة مبدأتش. دوس Call تاني أو اكتب لهمزة.");}
'''
    open(p, "w", encoding="utf8").write(s); print("ok", p)
else: print("skip (done)", p)

# ---- 59-stage-aware.js: the tour owns the screen; the card has progress and controls; hands hidden while the camera moves (A7, B10, B12)
p = "src/js/59-stage-aware.js"
ed(p, 'try{if(innerWidth>640)hzShow(true);hzAddLine("hamza",saL(s.t[0],s.t[1])+" — "+line);}catch(_){}',
      'try{hzAddLine("hamza",saL(s.t[0],s.t[1])+" — "+line);}catch(_){}   // audit A7: the chat stays closed during the tour; the title card is the only text on screen', mark="audit A7: the chat stays closed")
ed(p, 'hzAutoTour=function(){saTourEnd();SAT.on=true;',
      'hzAutoTour=function(){saTourEnd();try{hzShow(false);}catch(_){}SAT.on=true;', mark='saTourEnd();try{hzShow(false);}catch(_){}SAT.on=true;')
ed(p, '''el.innerHTML='<div class="hztc-in"><span class="hztc-pill"></span><b class="hztc-t"></b><p class="hztc-s"></p></div>';document.body.appendChild(el);}''',
      '''el.innerHTML='<div class="hztc-in"><span class="hztc-pill"></span><b class="hztc-t"></b><p class="hztc-s"></p><div class="hztc-ctl"><button type="button" class="bk"></button><button type="button" class="nx"></button><span class="sp"></span><button type="button" class="st"></button></div></div>';document.body.appendChild(el);
      el.querySelector(".bk").onclick=function(){saSkip(-1);};el.querySelector(".nx").onclick=function(){saSkip(1);};el.querySelector(".st").onclick=function(){hzAutoStop(saL("Tour stopped.","الجولة وقفت."));};}
    el.querySelector(".bk").textContent=saL("Back","ارجع");el.querySelector(".nx").textContent=saL("Next","التالي");el.querySelector(".st").textContent=saL("Stop","وقف");''', mark='class="hztc-ctl"')
ed(p, '''el.querySelector(".hztc-pill").textContent=st.n?(("0"+st.n).slice(-2)+" / "+("0"+st.of).slice(-2)):saL("Tour","جولة");''',
      '''el.querySelector(".hztc-pill").textContent=(st.n?saL("Station ","محطة ")+st.n+" / "+st.of+"  ·  ":"")+saL("Stop ","وقفة ")+(SAT.i+1)+" / "+(SAT.stops?SAT.stops.length:1);''', mark='saL("Stop ","وقفة ")+(SAT.i+1)')
ed(p, '  function saTourEnd(msg){',
      '''  // Next / Back on the card: drop the current line and go to the neighbouring stop
  function saSkip(d){if(!SAT.on)return;clearTimeout(SAT.timer);if(SAT.raf)cancelAnimationFrame(SAT.raf);if(SAT.audio){try{SAT.audio.pause();}catch(_){}SAT.audio=null;}SAT.i=Math.max(-1,SAT.i+(d<0?-2:0));SAT.run++;saStep(SAT.run);}
  function saTourEnd(msg){''', mark="function saSkip(d)")
ed(p, '  function saAct(s){try{Object.keys(HQ.st).forEach(function(k){hqClose(k);});}catch(_){}',
      '  function saAct(s){try{Object.keys(HQ.st).forEach(function(k){hqClose(k);});}catch(_){}try{hzHandHide();}catch(_){}   // audit B12: no hands while the camera moves', mark="audit B12: no hands")
ed(p, 'u.style.transition="none";u.style.width="10%";el.classList.add("show");',
      'u.style.transition="none";u.style.width="10%";el.classList.add("show");document.body.classList.add("saload");try{hzHandHide();}catch(_){}', mark='document.body.classList.add("saload")')
ed(p, 'setTimeout(function(){el.classList.remove("show");},260);',
      'setTimeout(function(){el.classList.remove("show");document.body.classList.remove("saload");},260);', mark='document.body.classList.remove("saload")')

# ---- 36-bn-rig-hands.js: the stage has stronger lights than the lab; darker slate so the hands do not read white (B12)
ed("src/js/36-bn-rig-hands.js", "color:0x41576a,roughness:.38,metalness:.1,clearcoat:.3,clearcoatRoughness:.4,envMapIntensity:.85,",
   "color:0x24323f,roughness:.42,metalness:.1,clearcoat:.15,clearcoatRoughness:.5,envMapIntensity:.45,", mark="color:0x24323f")
print("done")
