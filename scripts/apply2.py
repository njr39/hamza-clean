# Rebuild directive, part 1 (25 Nov 2026). Safe to run twice.
def ed(p, a, b, mark):
    s = open(p, encoding="utf8").read()
    if mark in s and a not in s: print("skip", p, mark[:40]); return
    assert s.count(a) == 1, (p, a[:70], s.count(a)); open(p, "w", encoding="utf8").write(s.replace(a, b)); print("ok", p, mark[:40])
# camera: headless, orb only
p = "src/js/58-ui-contract.js"; s = open(p, encoding="utf8").read()
if "headless" not in s:
    a = s.index("  (function(){var pip=null,min=false;"); b = s.index("setInterval(function(){try{uiPip();}catch(_){}},700);})();") + len("setInterval(function(){try{uiPip();}catch(_){}},700);})();")
    new = '''  /* 25 Nov 2026 (39, rebuild directive 3): the camera runs headless. No video of the room is ever drawn; only this 40px status orb with one word. */
  (function(){var pip=null;
    function uiPip(){var hb=document.getElementById("handsb"),on=!!(hb&&hb.getAttribute("aria-pressed")==="true");
      if(!on){if(pip)pip.classList.remove("on");return;}
      if(!pip){pip=document.createElement("div");pip.id="uipip";pip.setAttribute("role","status");pip.innerHTML='<i class="orb" aria-hidden="true"></i><span class="lb"></span>';document.body.append(pip);}
      var tr=hb.classList.contains("track");pip.classList.add("on");pip.classList.toggle("trk",tr);pip.querySelector(".lb").textContent=tr?L("Tracking","شايف إيدك"):L("Live","شغّالة");}
    setInterval(function(){try{uiPip();}catch(_){}},500);})();'''
    s = s[:a] + new + s[b:]; open(p, "w", encoding="utf8").write(s); print("ok", p)
else: print("skip", p)
# spatial layer: no page-wide perspective, no per-frame tilt (the source of the top-bar flicker and of menus opening behind panels)
p = "src/css/zzzz-z-spatial.css"; s = open(p, encoding="utf8").read()
if "tilt removed" not in s:
    s = s.replace("html.sa3d{perspective:1600px;perspective-origin:50% 45%}", "/* tilt removed 25 Nov 2026: a perspective on the page root and a per-frame rotate made the top bar flicker and broke menu layering */")
    s = s.replace("  rotate:var(--sa-rot);transform-style:flat;backface-visibility:hidden;\n  transition:rotate .12s linear,box-shadow .25s ease;", "  transition:box-shadow .25s ease;")
    open(p, "w", encoding="utf8").write(s); print("ok", p)
else: print("skip", p)
ed("src/js/60-spatial-ui.js", "function sauLoop(){if(SAU.raf)return;(function f(){sauTilt();var any=false;", "function sauLoop(){if(SAU.raf)return;(function f(){/* tilt removed 25 Nov 2026 */var any=false;", "tilt removed 25 Nov 2026")
# hands: pinch-drag moves any panel or card
p = "src/js/17-hands.js"
ed(p, 'hst.scr=null;if(!hst.drag)try{hst.scr=typeof wsxScroller==="function"?wsxScroller(el):null;}catch(_){hst.scr=null;}}',
   'if(!hst.drag&&el&&el.closest&&!el.closest("button,a,input,select,textarea,[role=tab]")){var rfp=el.closest(".mw.hq,#envph,#hzw,#acard,#envhud,#wsChat");if(rfp&&el.closest(".mwh,#hzwh,.eh,.hd,header")){var rfr=rfp.getBoundingClientRect();hst.drag={el:rfp,rf:true,dx:x-rfr.left,dy:y-rfr.top};}}   // rebuild directive 3: a pinch on a header grabs that panel or card\n        hst.scr=null;if(!hst.drag)try{hst.scr=typeof wsxScroller==="function"?wsxScroller(el):null;}catch(_){hst.scr=null;}}',
   "a pinch on a header grabs that panel")
ed(p, 'if(hst.drag){hst.drag.el.classList.add("grabbed");if(hst.drag.mp){', 'if(hst.drag){hst.drag.el.classList.add("grabbed");if(hst.drag.rf){rfMove(hst.drag.el,x-hst.drag.dx,y-hst.drag.dy);gest("move");}else if(hst.drag.mp){', "if(hst.drag.rf){rfMove(")
ed("src/js/36-bn-gloves.js", "S.palm.visible=false;if(S.sk&&S.sk.pts)S.sk.pts.visible=false;S.rigHid=true;", 'S.palm.visible=false;if(S.sk)["pts","jpts","hpts"].forEach(function(n){if(S.sk[n])S.sk[n].visible=false;});S.rigHid=true;', '["pts","jpts","hpts"].forEach(function(n){if(S.sk[n])S.sk[n].visible=false;})')
ed("src/js/36-bn-gloves.js", "S.wrist.visible=true;S.palm.visible=true;if(S.sk&&S.sk.pts)S.sk.pts.visible=true;}", 'S.wrist.visible=true;S.palm.visible=true;if(S.sk)["pts","jpts","hpts"].forEach(function(n){if(S.sk[n])S.sk[n].visible=true;});}', 'forEach(function(n){if(S.sk[n])S.sk[n].visible=true;})')
print("done")
