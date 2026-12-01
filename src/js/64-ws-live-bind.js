/* ================= 64 WS LIVE BIND (29 Nov 2026, Wasla, HAMZA-CORE-RUNTIME-001) =================
   Update the content, never the whole stage. The open File viewer, the Media panel and the review stack follow the brain's events
   in place. No reload, no renderer rebuild, no camera change. Each repaint keeps zoom, phone/desktop view, the card in front and
   any note the user is typing. Nothing here approves, sends or publishes. */
var WSLB={t:{},mediaSig:"",mediaPending:false,log:[]};
function wslbNote(s){try{WSLB.log.push(Date.now()+" "+s);if(WSLB.log.length>60)WSLB.log.shift();}catch(_){}}
function wslbBustUrl(u,o){if(!o||!o.bust||!u)return u;var h=u.indexOf("#"),base=h<0?u:u.slice(0,h),hash=h<0?"":u.slice(h);return base+(base.indexOf("?")<0?"?":"&")+"_b="+o.bust+hash;}
function wslbSame(f,p){if(!f||!p)return false;p=String(p);var n=String(f.name||""),fp=String(f.path||f.url||"");
  if(fp&&(p===fp||p.slice(-fp.length)===fp||fp.slice(-p.length)===p))return true;
  var base=p.split("/").pop();return !!n&&base===n;}
function wslbLater(k,fn,ms){clearTimeout(WSLB.t[k]);WSLB.t[k]=setTimeout(fn,ms);}
// the file viewer: the open file was written again, so redraw that one file with a fresh URL
function wslbViewer(e){var w=HQ.st.viewer;if(!w||!w.open||!w.opts||!w.opts.file)return;
  if(e.type==="file"&&!wslbSame(w.opts.file,e.path))return;
  wslbLater("viewer",function(){var w2=HQ.st.viewer;if(!w2||!w2.open||!w2.opts||!w2.opts.file)return;
    var b=HQ.el.viewer.querySelector(".hqb"),sc=b?b.scrollTop:0;w2.opts.bust=Date.now();hqRender("viewer");if(b)b.scrollTop=sc;wslbNote("viewer refreshed "+(w2.opts.file.name||""));
    try{hqSub("viewer",(HQ.el.viewer.querySelector(".sub").textContent||"").replace(/\s*·\s*UPDATED.*$/,"")+"  ·  "+L("UPDATED","اتحدّث"));}catch(_){}},450);}
// the media panel: new media in the overview appears in the list; a playing video is never interrupted
function wslbMediaSig(){try{return JSON.stringify(hqMediaList().map(function(x){return [x.src,x.name,x.url];}));}catch(_){return "";}}
function wslbMedia(){var w=HQ.st.media;if(!w||!w.open)return;var sig=wslbMediaSig();if(sig===WSLB.mediaSig)return;
  var b=HQ.el.media.querySelector(".hqb"),v=b&&b.querySelector("video");
  if(v&&!v.paused&&!v.ended){WSLB.mediaPending=true;return;}
  var cur=null;try{var ch=HQ.mediaCh,l=hqMediaList().filter(function(x){return ch==="all"||x.src===ch;});}catch(_){}
  WSLB.mediaSig=sig;WSLB.mediaPending=false;hqRender("media");wslbNote("media list refreshed");}
document.addEventListener("pause",function(ev){if(WSLB.mediaPending&&ev.target&&ev.target.tagName==="VIDEO")wslbLater("media",wslbMedia,300);},true);
document.addEventListener("ended",function(ev){if(WSLB.mediaPending&&ev.target&&ev.target.tagName==="VIDEO")wslbLater("media",wslbMedia,300);},true);
// the review stack: keep the card in front and the typed note while the list reloads
function wslbReview(e){if(!RV.el||!RV.el.classList.contains("show")||RV.busy)return;
  if(!/^(hold|approved|sent_back|chain_stopped|question|answered|done|hello|deck_ready)$/.test(e.type)&&!(e.type==="checkpoint"))return;
  wslbLater("review",function(){if(RV.busy||!RV.el.classList.contains("show"))return;var cur=RV.items[RV.i],ta=RV.el.querySelector(".rvc.d0 textarea"),note=ta?ta.value:"",focus=ta&&document.activeElement===ta;
    rvLoad().then(function(){if(cur){var k=RV.items.findIndex(function(x){return x.chainId===cur.chainId;});if(k>=0)RV.i=k;}rvRender();
      var t2=RV.el.querySelector(".rvc.d0 textarea");if(t2&&note){t2.value=note;var sb=t2.closest(".rvsb");if(sb)sb.classList.add("open");if(focus)t2.focus();}wslbNote("review refreshed");},function(){});},500);}
function wslbOnEvent(e){if(!e||!e.type)return;
  if(e.type==="file"||e.type==="deliverable"||e.type==="deck_ready"||e.type==="build_landed"||e.type==="hello")wslbViewer(e);
  if(e.type==="overview"||e.type==="hello")wslbLater("media",wslbMedia,250);
  wslbReview(e);}
// if the socket dropped, the hello on reconnect repaints everything that is open (see wslbOnEvent)
setTimeout(function(){WSLB.mediaSig=wslbMediaSig();},2000);
try{window.__hamza=window.__hamza||{};window.__hamza.liveBind=WSLB;}catch(_){}
