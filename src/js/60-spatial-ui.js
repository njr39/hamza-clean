  /* ================= SPATIAL UI LAYER (contract v2 Part II + Phase 5; approved by 39, 25 Nov 2026, private preview) =================
     Every panel, card, sheet and chat box becomes a depth slab inside one shared perspective (html.sa3d):
       - camera-coupled parallax tilt: the slabs lean with the camera's turn and the pointer (2.2 degrees at most, eased),
         using the CSS "rotate" property so no existing transform, drag or animation is touched;
       - light response: the specular highlight on every slab follows the same light direction (--sa-lx/--sa-ly);
       - object-anchored spawning: an agent card grows out of its agent, a station card out of its world, a Hamza panel out of
         the core, each joined to its owner by a luminous tether (one SVG, redrawn only while something anchored is open);
       - tactile press: buttons lift on hover and depress on press, with a cyan or amber spark, a soft click and a haptic tick;
       - keyboard-safe dock: the visual viewport sets --sa-kb so the dock and chat input ride above the on-screen keyboard.
     Off switch for testing: ?flat=1. Reduced motion: no tilt, no spawn flight, the materials stay. No library, no second three.js. */
  var SAU={on:!/[?&]flat=1/.test(location.search),rm:!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches),
    rx:0,ry:0,q:null,anch:[],svg:null,raf:0,ac:null,lastClick:0,px:0,py:0};
  if(SAU.on)document.documentElement.classList.add("sa3d");
  try{matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change",function(e){SAU.rm=e.matches;});}catch(_){}
  addEventListener("pointermove",function(e){SAU.px=e.clientX/innerWidth-.5;SAU.py=e.clientY/innerHeight-.5;},{passive:true});
  // ---------- parallax tilt + light direction, from the camera's turn rate and the pointer ----------
  function sauTilt(){var R=document.documentElement.style;if(!SAU.on||SAU.rm||!GL_OK||!camera){R.setProperty("--sa-rot","0 0 1 0deg");return;}
    if(!SAU.q)SAU.q=camera.quaternion.clone();var dq=SAU.q.clone().invert().multiply(camera.quaternion);SAU.q.copy(camera.quaternion);
    var e=new THREE.Euler().setFromQuaternion(dq,"YXZ"),ty=Math.max(-2.2,Math.min(2.2,-e.y*260+SAU.px*1.6)),tx=Math.max(-2.2,Math.min(2.2,e.x*260-SAU.py*1.2));
    SAU.rx+=(tx-SAU.rx)*.08;SAU.ry+=(ty-SAU.ry)*.08;var a=Math.hypot(SAU.rx,SAU.ry);
    R.setProperty("--sa-rot",a<.01?"0 0 1 0deg":(SAU.rx/a).toFixed(3)+" "+(SAU.ry/a).toFixed(3)+" 0 "+a.toFixed(2)+"deg");
    R.setProperty("--sa-sx",(-SAU.ry*.9).toFixed(2)+"px");R.setProperty("--sa-sy",(1+Math.max(0,SAU.rx)*.6).toFixed(2)+"px");}
  // ---------- tethers: a luminous curve from the 3D owner to the panel it opened ----------
  function sauSvg(){if(SAU.svg)return SAU.svg;var s=document.createElementNS("http://www.w3.org/2000/svg","svg");s.id="satether";s.setAttribute("aria-hidden","true");
    s.innerHTML='<defs><linearGradient id="satg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5ee1ff" stop-opacity=".95"/><stop offset="1" stop-color="#b4ddff" stop-opacity=".35"/></linearGradient></defs>';
    document.body.appendChild(s);SAU.svg=s;return s;}
  function sauVisible(el){if(!el||!el.isConnected)return false;var r=el.getBoundingClientRect();if(r.width<8||r.height<8)return false;var cs=getComputedStyle(el);return cs.display!=="none"&&cs.visibility!=="hidden"&&Number(cs.opacity)>.15;}
  var SAV=null;
  function sauScreen(obj){if(!obj||!GL_OK||!camera)return null;SAV=SAV||new THREE.Vector3();obj.getWorldPosition(SAV);var cv=SAV.clone().applyMatrix4(camera.matrixWorldInverse);if(cv.z>-.1)return null;SAV.project(camera);
    var r=$("gl").getBoundingClientRect();return {x:r.left+(SAV.x+1)/2*r.width,y:r.top+(1-SAV.y)/2*r.height};}
  function sauAnchor(el,objFn,key){if(!el)return;SAU.anch=SAU.anch.filter(function(a){return a.el!==el;});SAU.anch.push({el:el,obj:objFn,key:key,born:performance.now()});
    // spawn: the slab grows out of its owner's screen point (individual translate/scale, so !important transforms are untouched)
    if(SAU.on&&!SAU.rm&&el.animate){var p=sauScreen(objFn());if(p){var r=el.getBoundingClientRect();if(r.width>8){var dx=p.x-(r.left+r.width/2),dy=p.y-(r.top+r.height/2);
      try{el.animate([{translate:dx+"px "+dy+"px",scale:".22",opacity:0},{translate:"0px 0px",scale:"1",opacity:1}],{duration:420,easing:"cubic-bezier(.2,.8,.2,1)"});}catch(_){}}}}
    sauLoop();}
  function sauDraw(){var s=sauSvg(),out="",any=false,t=performance.now();
    SAU.anch=SAU.anch.filter(function(a){return a.el.isConnected;});
    SAU.anch.forEach(function(a,i){if(!sauVisible(a.el))return;var p=sauScreen(a.obj());if(!p)return;var r=a.el.getBoundingClientRect();any=true;
      // the end point: the middle of the panel edge that faces the owner
      var cx=r.left+r.width/2,cy=r.top+r.height/2,ex,ey;if(Math.abs(p.x-cx)/r.width>Math.abs(p.y-cy)/r.height){ex=p.x<cx?r.left:r.right;ey=Math.max(r.top+14,Math.min(r.bottom-14,p.y));}else{ey=p.y<cy?r.top:r.bottom;ex=Math.max(r.left+14,Math.min(r.right-14,p.x));}
      if(Math.hypot(ex-p.x,ey-p.y)<24)return;var mx=(p.x+ex)/2,my=(p.y+ey)/2+Math.min(90,Math.abs(ex-p.x)*.18),k=Math.min(1,(t-a.born)/420);
      out+='<path class="sat" d="M'+p.x.toFixed(1)+' '+p.y.toFixed(1)+' Q'+mx.toFixed(1)+' '+my.toFixed(1)+' '+ex.toFixed(1)+' '+ey.toFixed(1)+'" style="opacity:'+(.85*k).toFixed(2)+'"/>'+
        '<circle class="sad" cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="4"/><circle class="sad e" cx="'+ex.toFixed(1)+'" cy="'+ey.toFixed(1)+'" r="3"/>';});
    var g=s.querySelector("g.sag");if(!g){g=document.createElementNS("http://www.w3.org/2000/svg","g");g.setAttribute("class","sag");s.appendChild(g);}g.innerHTML=out;return any;}
  function sauLoop(){if(SAU.raf)return;(function f(){/* tilt removed 25 Nov 2026 */var any=false;try{any=sauDraw();}catch(_){}SAU.raf=requestAnimationFrame(f);})();}
  // owners: an agent card from its agent, a station card from its world, a Hamza panel from the core
  if(typeof openCard==="function"){var sauOC=openCard;openCard=function(code,m){var r=sauOC(code,m);try{if(nodes[code])sauAnchor($("acard"),function(){return nodes[code]&&(nodes[code].group||coreGroup);},"agent:"+code);}catch(_){}return r;};}
  if(typeof envPhaseOpen==="function"){var sauEP=envPhaseOpen;envPhaseOpen=function(en,ph){var r=sauEP(en,ph);try{var el=$("envph");if(el&&en&&en.g)sauAnchor(el,function(){return en.g;},"env:"+(en.id||en.name));}catch(_){}return r;};}
  if(typeof hqOpen==="function"){var sauHQ=hqOpen;hqOpen=function(id,opts,who){var r=sauHQ(id,opts,who);try{var el=HQ.el&&HQ.el[id];if(el&&!(typeof hqSheet==="function"&&hqSheet()))setTimeout(function(){sauAnchor(el,function(){return coreGroup;},"hq:"+id);},30);}catch(_){}return r;};}
  // ---------- tactile press: spark, click, haptic ----------
  var SAU_SEL='button,[role=button],[role=tab],.pill,.chip,.hqbtn,.wsbtn,a.btn';
  function sauClick(){try{var A=SAU.ac||(SAU.ac=new (window.AudioContext||window.webkitAudioContext)()),t=A.currentTime,o=A.createOscillator(),g=A.createGain();o.type="triangle";o.frequency.setValueAtTime(1900,t);o.frequency.exponentialRampToValueAtTime(700,t+.035);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.05,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+.06);o.connect(g).connect(A.destination);o.start(t);o.stop(t+.07);}catch(_){}}
  document.addEventListener("pointerdown",function(e){if(!SAU.on)return;var b=e.target&&e.target.closest&&e.target.closest(SAU_SEL);if(!b||b.disabled)return;
    var now=performance.now();if(now-SAU.lastClick<60)return;SAU.lastClick=now;
    var amber=/\b(ok|primary|approve|wait|warn)\b/.test(b.className||"")||b.getAttribute("data-tone")==="amber",sp=document.createElement("i");sp.className="saspark"+(amber?" am":"");
    sp.style.left=e.clientX+"px";sp.style.top=e.clientY+"px";document.body.appendChild(sp);setTimeout(function(){sp.remove();},520);
    var mute=false;try{mute=localStorage.getItem("cerebro.uiClick")==="off";}catch(_){}if(!mute)sauClick();
    if(e.pointerType==="touch"&&navigator.vibrate)try{navigator.vibrate(8);}catch(_){}},true);
  // ---------- on-screen keyboard: keep the dock and chat input above it ----------
  function sauKb(){var vv=window.visualViewport;if(!vv)return;var kb=Math.max(0,Math.round(innerHeight-vv.height-vv.offsetTop));document.documentElement.style.setProperty("--sa-kb",(kb>80?kb:0)+"px");document.documentElement.classList.toggle("sakb",kb>80);}
  if(window.visualViewport){visualViewport.addEventListener("resize",sauKb);visualViewport.addEventListener("scroll",sauKb);}sauKb();
  sauLoop();
  window.__hamza=window.__hamza||{};window.__hamza.spatial={on:function(){return SAU.on;},anchors:function(){return SAU.anch.map(function(a){return {key:a.key,visible:sauVisible(a.el)};});}};
