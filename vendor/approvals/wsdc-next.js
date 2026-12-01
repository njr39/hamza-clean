/* ================= 75 WS DECISION CARD (1 Dec 2026, Wasla) =================
   One card format for everything Tarek is asked to judge. A card can never reach him empty:
   - check(): a card must carry an id, a title, a one-line plain description, what to judge, and at least one real thing to look at
     (image, PDF read page by page, board page, video, or a text document) from this server. Anything else is refused.
   - verify(): each thing to look at is fetched before the card is allowed through. A file that does not open stops the card.
   - post(): the only door into the main-stage chat. It runs check + verify. A card that fails is NOT sent; it is recorded as held back
     with the exact reason, so its owner sees what is missing.
   - render(): builds the card with DOM calls only (no HTML from data): the thing itself inline, the line saying what it is, what to judge,
     Like / Dislike, and the spoken approve line. Dislike opens a checklist of what he may not like.
   Like and Dislike need a real tap by Tarek (isTrusted). No gesture, voice or script can record them. A Like never approves money, a route,
   spend, or anything going live: those say so on the card and need the spoken approve with read-back.
   Self-contained (own CSS, own state), so it loads in the stage bundle and in a plain test page. Nothing here changes the camera or reloads. */
(function(){
 if(window.WSDC)return;
 var KEY_CARDS="wsdc.cards.v1",KEY_BLOCK="wsdc.blocked.v1",KEY_VOTE="wsdc.votes.v1",FEED="/vendor/approvals/decision-cards.json",TYPES={image:1,pdf:1,html:1,video:1,text:1},MAXPAGES=40;
 var AR=/^ar/i.test((document.documentElement.lang||navigator.language||"")),pdfReady=null;
 function T(en,ar){return AR&&ar?ar:en;}
 function $(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
 function jget(k,d){try{var v=JSON.parse(localStorage.getItem(k)||"null");return v==null?d:v;}catch(_){return d;}}
 function jset(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(_){}}
 function ev(n,d){try{window.dispatchEvent(new CustomEvent(n,{detail:d}));}catch(_){}}
 /* only files from this server, never a script, data or foreign address */
 function safeSrc(s){s=String(s||"").trim();if(!s||/^(javascript|data|blob|file):/i.test(s))return "";
  if(/^https?:\/\//i.test(s)){try{if(new URL(s).origin!==location.origin)return "";}catch(_){return "";}}else if(s.charAt(0)!=="/")s="/"+s;
  return /\.\./.test(s)?"":s;}
 function kindOf(m){var t=String(m.type||"").toLowerCase();if(TYPES[t])return t;var n=String(m.src||"").split("?")[0].toLowerCase();
  return /\.pdf$/.test(n)?"pdf":/\.html?$/.test(n)?"html":/\.(png|jpe?g|webp|gif|svg)$/.test(n)?"image":/\.(mp4|mov|webm|m4v)$/.test(n)?"video":/\.(md|txt|json|csv)$/.test(n)?"text":"";}
 function cleanMedia(c){return (Array.isArray(c.media)?c.media:[]).map(function(m){m=m||{};var s=safeSrc(m.src),k=kindOf({type:m.type,src:s});return s&&k?{type:k,src:s,label:String(m.label||"").slice(0,80)}:null;}).filter(Boolean);}
 /* the gate. Returns the list of what is missing; empty list = the card may go on to verify() */
 function check(c){var p=[];c=c||{};
  if(!String(c.id||"").trim())p.push("no id");
  if(!String(c.title||"").trim())p.push("no title");
  var w=String(c.what||"").trim();if(!w)p.push("no one-line description of what it is");else if(w.length>200||/\n/.test(w))p.push("the description is not one short line");
  if(!(Array.isArray(c.judge)&&c.judge.filter(function(x){return String(x||"").trim();}).length))p.push("nothing named to judge (fonts, colours, layout...)");
  if(!cleanMedia(c).length)p.push("nothing to look at: no image, page, PDF, board or video attached");
  else if(!cleanMedia(c).some(function(m){return m.type!=="html";}))p.push("a board page needs a picture or PDF of it beside it, because a board alone can render blank");
  return p;}
 function probe(src){return fetch(src,{method:"GET",headers:{Range:"bytes=0-0"},cache:"no-store"}).then(function(r){return r.ok||r.status===206;},function(){return false;});}
 function verify(c){var p=check(c);if(p.length)return Promise.resolve({ok:false,problems:p});
  var ms=cleanMedia(c);return Promise.all(ms.map(function(m){return probe(m.src);})).then(function(r){var bad=ms.filter(function(m,i){return !r[i];}).map(function(m){return "does not open: "+m.src;});
   return {ok:!bad.length,problems:bad};});}
 /* the only door into the chat */
 function post(c){return verify(c).then(function(r){
  if(!r.ok){var b=jget(KEY_BLOCK,[]).filter(function(x){return x.id!==(c&&c.id);});b.push({id:(c&&c.id)||"(no id)",title:(c&&c.title)||"",owner:(c&&c.owner)||"",problems:r.problems,at:new Date().toISOString()});jset(KEY_BLOCK,b.slice(-50));ev("wsdc-blocked",{id:c&&c.id,problems:r.problems});return {sent:false,problems:r.problems};}
  var l=jget(KEY_CARDS,[]),at=Date.now(),clean=Object.assign({},c,{media:cleanMedia(c)});
  var i=l.findIndex(function(x){return x.card&&x.card.id===c.id;});if(i>=0)l[i]={card:clean,ts:l[i].ts};else l.push({card:clean,ts:at});jset(KEY_CARDS,l.slice(-30));
  var b2=jget(KEY_BLOCK,[]).filter(function(x){return x.id!==c.id;});jset(KEY_BLOCK,b2);ev("hz-glass-line",{});ev("wsdc-posted",{id:c.id});return {sent:true,problems:[]};});}
 /* agents register cards by adding rows to vendor/approvals/decision-cards.json; every row still goes through post() */
 function feed(){return fetch(FEED+"?_="+Date.now(),{cache:"no-store"}).then(function(r){return r.ok?r.json():{cards:[]};},function(){return {cards:[]};}).then(function(j){
  var l=(j&&j.cards)||[];return Promise.all(l.map(function(c){var done=jget(KEY_CARDS,[]).some(function(x){return x.card&&x.card.id===c.id;});return done?null:post(c);}));});}
 /* an approvals-list row becomes a card when its file can be shown; otherwise it stays empty and check() refuses it */
 function fromApproval(it){var src="",fl=String(it.file_link||"");var k=fl.indexOf("/workspace/");if(k>=0)src="/wfile/"+fl.slice(k+11).split("/").map(encodeURIComponent).join("/");
  else{k=fl.indexOf("/deliverables/");if(k>=0&&!/_memory\//.test(fl))src="/dfile/"+fl.slice(k+14).split("/").map(encodeURIComponent).join("/");}
  var media=[];if(it.media&&it.media.length)media=it.media;else if(src&&kindOf({src:src}))media=[{src:src,label:fl.split("/").pop()}];
  var nt=String(it.note||it.title||""),mm=nt.match(/^.*?[.!?](\s|$)/),first=(mm?mm[0].trim():nt).slice(0,190);
  return {id:it.id,title:it.title,owner:it.owner_agent||it.owner||"",what:it.what||first,judge:it.judge||defaultJudge(media),media:media,scope:it.scope||"",approve_line:it.approve_line||""};}
 function defaultJudge(m){var k=m[0]&&kindOf(m[0]);return k==="image"?["Colours","Fonts","Layout","Does it feel like HAMZA"]:k==="pdf"?["Page order","Fonts","Colours","Is anything missing"]:k==="video"?["Pacing","Picture","Sound"]:k==="html"?["Layout","Fonts","Colours","Does it open and respond"]:["Wording","Is anything missing","Is it clear"];}
 /* ---- render ---- */
 function loadPdf(){if(window.pdfjsLib)return Promise.resolve(window.pdfjsLib);if(pdfReady)return pdfReady;
  pdfReady=new Promise(function(res,rej){var s=document.createElement("script");s.src="/vendor/pdf.min.js";s.onload=function(){try{window.pdfjsLib.GlobalWorkerOptions.workerSrc="/vendor/pdf.worker.min.js";res(window.pdfjsLib);}catch(e){rej(e);}};s.onerror=rej;document.head.appendChild(s);});return pdfReady;}
 function fail(box,msg,card,src){box.textContent="";box.classList.add("bad");box.appendChild($("p","wsdc-msg",msg));if(card)card.setAttribute("data-held","1");var a=$("a","wsdc-link",T("Open the file","افتح الملف"));a.href=src;a.target="_blank";a.rel="noopener";box.appendChild(a);hold(card,msg);}
 function hold(card,msg){if(!card)return;card.setAttribute("data-held","1");var b=card.querySelector(".wsdc-act");if(b){[].forEach.call(b.querySelectorAll("button"),function(x){x.disabled=true;});}
  var n=card.querySelector(".wsdc-held");if(!n){n=$("p","wsdc-held");card.insertBefore(n,card.querySelector(".wsdc-act"));}n.textContent=T("Held: this card cannot be judged yet. ","موقوف: مش ينفع تتقيّم دلوقتي. ")+msg;}
 function mImage(m,box,card){var im=$("img","wsdc-img");im.alt=m.label||"";im.loading="lazy";im.decoding="async";im.onerror=function(){fail(box,T("The picture did not load.","الصورة ماحمّلتش."),card,m.src);};im.src=m.src;box.appendChild(im);}
 function mVideo(m,box,card){var v=$("video","wsdc-vid");v.controls=true;v.playsInline=true;v.preload="metadata";v.setAttribute("aria-label",m.label||"video");v.onerror=function(){fail(box,T("The video did not load.","الفيديو ماحمّلش."),card,m.src);};v.src=m.src;box.appendChild(v);}
 function mHtml(m,box,card){var f=$("iframe","wsdc-frame");f.title=m.label||"board";f.setAttribute("sandbox","allow-scripts");f.loading="lazy";f.src=m.src;box.appendChild(f);var a=$("a","wsdc-link",T("Open full size","افتح بالحجم الكامل"));a.href=m.src;a.target="_blank";a.rel="noopener";box.appendChild(a);}
 function mText(m,box,card){var pre=$("pre","wsdc-txt",T("Loading...","بيحمّل..."));box.appendChild(pre);fetch(m.src,{cache:"no-store"}).then(function(r){if(!r.ok)throw 0;return r.text();}).then(function(t){pre.textContent=t.slice(0,2400)+(t.length>2400?"\n...":"");},function(){fail(box,T("The document did not load.","المستند ماحمّلش."),card,m.src);});}
 function mPdf(m,box,card){var bar=$("div","wsdc-pg"),prev=$("button","",T("Previous page","الصفحة اللي قبلها")),nx=$("button","",T("Next page","الصفحة اللي بعدها")),lab=$("span","wsdc-pgn","1"),cv=$("canvas","wsdc-cv");
  prev.type=nx.type="button";bar.appendChild(prev);bar.appendChild(lab);bar.appendChild(nx);box.appendChild(cv);box.appendChild(bar);var doc=null,n=0,cur=1,busy=false;
  function show(p){if(!doc||busy)return;cur=Math.min(n,Math.max(1,p));busy=true;doc.getPage(cur).then(function(pg){var w=Math.max(240,box.clientWidth||320),v0=pg.getViewport({scale:1}),sc=Math.min(2,w/v0.width*Math.min(2,window.devicePixelRatio||1)),v=pg.getViewport({scale:sc});
    cv.width=v.width;cv.height=v.height;cv.style.aspectRatio=v.width+"/"+v.height;return pg.render({canvasContext:cv.getContext("2d"),viewport:v}).promise;}).then(function(){lab.textContent=T("Page ","صفحة ")+cur+T(" of "," من ")+n;prev.disabled=cur<2;nx.disabled=cur>=n;busy=false;},function(){busy=false;fail(box,T("This page did not draw.","الصفحة ماترسمتش."),card,m.src);});}
  prev.onclick=function(){show(cur-1);};nx.onclick=function(){show(cur+1);};
  loadPdf().then(function(L){return L.getDocument(m.src).promise;}).then(function(d){doc=d;n=Math.min(d.numPages,MAXPAGES);show(1);},function(){fail(box,T("The PDF did not open.","الـPDF ماتفتحش."),card,m.src);});}
 var DRAW={image:mImage,video:mVideo,html:mHtml,text:mText,pdf:mPdf};
 function vote(c,v,checks,note){var all=jget(KEY_VOTE,{});all[c.id]={vote:v,at:new Date().toISOString(),checks:checks||[],note:note||"",by:"Tarek, own tap (local record)"};jset(KEY_VOTE,all);ev("wsdc-vote",{id:c.id,vote:v,checks:checks,note:note});}
 function render(c,o){o=o||{};var root=$("article","wsdc"),ms=cleanMedia(c),p=check(c);root.dir=AR?"rtl":"ltr";root.setAttribute("aria-label",T("Decision card: ","كارت قرار: ")+(c&&c.title||""));
  root.appendChild($("div","wsdc-k",T("TO JUDGE","للتقييم")+(c&&c.owner?"  ·  "+c.owner:"")));root.appendChild($("h3","wsdc-t",c&&c.title||""));
  var stage=$("div","wsdc-media");root.appendChild(stage);
  ms.forEach(function(m,i){var box=$("figure","wsdc-fig");if(m.label&&ms.length>1)box.appendChild($("figcaption","",m.label));DRAW[m.type](m,box,root);stage.appendChild(box);});
  root.appendChild($("p","wsdc-what",String(c&&c.what||"")));
  var j=$("div","wsdc-judge");j.appendChild($("b","",T("Judge","احكم على")));var ul=$("ul");(c&&c.judge||[]).forEach(function(x){ul.appendChild($("li","",String(x)));});j.appendChild(ul);root.appendChild(j);
  var spoken=c&&c.scope==="spoken",act=$("div","wsdc-act"),like=$("button","wsdc-like",T("Like","عجبني")),dis=$("button","wsdc-dis",T("Dislike","ماعجبنيش"));like.type=dis.type="button";act.appendChild(like);act.appendChild(dis);
  var ap=$("p","wsdc-ap");ap.appendChild($("span","",spoken?T("Going live, money or a route needs your spoken approve. Say: ","الإطلاق أو الفلوس أو المسار محتاج موافقتك بصوتك. قول: "):T("A like keeps this. To approve it out loud, say: ","اللايك بيحتفظ بيه. للموافقة بصوتك قول: ")));
  ap.appendChild($("strong","",String(c&&c.approve_line||T("approve","وافق"))));ap.appendChild($("span","",T(" and Hamza will read it back.","، وهمزة هيقرأها لك تاني.")));
  var dl=$("div","wsdc-dl");dl.hidden=true;dl.appendChild($("b","",T("What did you not like? Tick what applies.","إيه اللي ماعجبكش؟ علّم على اللي ينطبق.")));var boxes=[];
  (c&&c.judge||[]).concat([T("Something else","حاجة تانية")]).forEach(function(x){var lb=$("label","wsdc-ck"),cb=document.createElement("input");cb.type="checkbox";cb.value=String(x);boxes.push(cb);lb.appendChild(cb);lb.appendChild($("span","",String(x)));dl.appendChild(lb);});
  var ta=$("textarea");ta.rows=2;ta.placeholder=T("One line for the team (optional)","سطر للفريق (اختياري)");ta.setAttribute("aria-label",ta.placeholder);dl.appendChild(ta);var sb=$("button","wsdc-send",T("Send back with these points","رجّع بالنقاط دي"));sb.type="button";dl.appendChild(sb);
  var st=$("p","wsdc-st");st.setAttribute("aria-live","polite");
  function trusted(e){if(e&&e.isTrusted)return true;st.textContent=T("Only Tarek's own tap records this.","طارق بس بإيده يسجّل ده.");return false;}
  like.onclick=function(e){if(!trusted(e)||root.getAttribute("data-held"))return;vote(c,"like");root.setAttribute("data-vote","like");st.textContent=spoken?T("Liked. This is a look, not an approval: say approve to go on.","اتسجّل لايك. ده مش موافقة: قول وافق عشان نكمّل."):T("Liked. It stays.","اتسجّل لايك. هيفضل.");dl.hidden=true;};
  dis.onclick=function(e){if(!trusted(e)||root.getAttribute("data-held"))return;dl.hidden=!dl.hidden;if(!dl.hidden)dl.querySelector("input").focus();};
  sb.onclick=function(e){if(!trusted(e))return;vote(c,"dislike",boxes.filter(function(b){return b.checked;}).map(function(b){return b.value;}),ta.value.trim());root.setAttribute("data-vote","dislike");st.textContent=T("Noted. It goes back to revisit with your points.","اتسجّل. هيرجع للمراجعة بنقاطك.");dl.hidden=true;};
  root.appendChild(act);root.appendChild(dl);root.appendChild(ap);root.appendChild(st);
  if(p.length)hold(root,p.join("; "));var prior=jget(KEY_VOTE,{})[c&&c.id];if(prior){root.setAttribute("data-vote",prior.vote);st.textContent=prior.vote==="like"?T("You liked this.","إنت عجبك."):T("You sent this back.","إنت رجّعته.");}
  return root;}
 var CSS="\
.wsdc{display:block;max-width:100%;padding:12px;border-radius:18px;border:1px solid rgba(180,221,255,.22);border-left:3px solid #5ee1ff;background:rgba(20,38,50,.88);color:#eef4f7;font:500 13px/1.4 Vonca,GE,sans-serif;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 10px 28px rgba(0,0,0,.35)}\
.wsdc[data-held]{border-left-color:#ffb454}.wsdc[data-vote=like]{border-left-color:#5ee1ff}.wsdc[data-vote=dislike]{border-left-color:#ff7d86}\
.wsdc-k{font:600 10px 'JetBrains Mono',monospace;letter-spacing:.14em;color:#b4ddff}.wsdc-t{margin:4px 0 8px;font-size:17px;line-height:1.25}\
.wsdc-media{display:flex;flex-direction:column;gap:8px}.wsdc-fig{margin:0;border-radius:12px;overflow:hidden;background:rgba(5,9,14,.55);border:1px solid rgba(180,221,255,.14)}.wsdc-fig figcaption{padding:6px 10px;font-size:11px;color:#9fb3c2}\
.wsdc-img,.wsdc-vid,.wsdc-cv{display:block;width:100%;height:auto;max-height:340px;object-fit:contain;background:#05090e}.wsdc-frame{display:block;width:100%;height:300px;border:0;background:#05090e}\
.wsdc-txt{margin:0;padding:10px;max-height:240px;overflow:auto;white-space:pre-wrap;word-break:break-word;font:400 11px/1.5 'JetBrains Mono',monospace;color:#dbe7ee}\
.wsdc-pg{display:flex;align-items:center;gap:6px;padding:6px}.wsdc-pg button{flex:0 0 auto;min-height:44px;padding:0 12px;border-radius:12px;border:1px solid rgba(180,221,255,.22);background:rgba(180,221,255,.08);color:#eef4f7;font:inherit;cursor:pointer}.wsdc-pg button:disabled{opacity:.4}.wsdc-pgn{flex:1;text-align:center;font:600 11px 'JetBrains Mono',monospace;color:#b4ddff}\
.wsdc-link{display:inline-block;margin:6px 10px;color:#5ee1ff;font-size:12px;min-height:24px}.wsdc-msg{margin:10px;color:#ffb454}.wsdc-fig.bad{border-color:#ffb454}\
.wsdc-what{margin:10px 0 6px;color:#eef4f7;font-size:14px}.wsdc-judge{margin:6px 0;padding:8px 10px;border-radius:12px;background:rgba(180,221,255,.06)}.wsdc-judge b{font:600 10px 'JetBrains Mono',monospace;letter-spacing:.12em;color:#b4ddff;text-transform:uppercase}.wsdc-judge ul{margin:4px 0 0;padding-inline-start:18px;color:#dbe7ee}\
.wsdc-act{display:flex;gap:8px;margin-top:8px}.wsdc-act button{flex:1;min-height:48px;border-radius:14px;border:1px solid rgba(180,221,255,.22);background:rgba(180,221,255,.08);color:#eef4f7;font:700 14px Vonca,GE,sans-serif;cursor:pointer}.wsdc-like{border-color:#5ee1ff!important}.wsdc-dis{border-color:#ff7d86!important}.wsdc-act button:disabled{opacity:.4;cursor:default}\
.wsdc button:focus-visible,.wsdc a:focus-visible,.wsdc textarea:focus-visible,.wsdc input:focus-visible{outline:2px solid #5ee1ff;outline-offset:2px}\
.wsdc-ap{margin:8px 0 0;color:#9fb3c2;font-size:12px}.wsdc-ap strong{color:#5ee1ff}.wsdc-held{margin:8px 0 0;padding:8px 10px;border-radius:12px;border:1px solid #ffb454;color:#ffb454;font-size:12px}.wsdc-st{margin:6px 0 0;min-height:16px;color:#b4ddff;font-size:12px}\
.wsdc-dl{margin-top:8px;padding:10px;border-radius:12px;border:1px solid rgba(255,125,134,.5);background:rgba(255,125,134,.06)}.wsdc-dl[hidden]{display:none}.wsdc-ck{display:flex;align-items:center;gap:10px;min-height:44px}.wsdc-ck input{width:22px;height:22px;accent-color:#3a6fb0}\
.wsdc-dl textarea{display:block;width:100%;box-sizing:border-box;margin:6px 0;padding:10px;border-radius:12px;border:1px solid rgba(180,221,255,.22);background:rgba(5,9,14,.5);color:#eef4f7;font:inherit}.wsdc-send{width:100%;min-height:48px;border-radius:14px;border:1px solid #ff7d86;background:rgba(255,125,134,.1);color:#eef4f7;font:700 14px Vonca,GE,sans-serif;cursor:pointer}\
.hzg-cardmsg{max-width:100%!important;padding:0!important;background:none!important;border:0!important;box-shadow:none!important}";
 var s=document.createElement("style");s.id="wsdc-css";s.textContent=CSS;document.head.appendChild(s);
 /* the chat's own bridge shows cards: merge saved cards into the Hamza message list, newest last */
 function wrapBridge(){var b=window.HZGLASS_BRIDGE;if(!b){setTimeout(wrapBridge,600);return;}if(b.__wsdc)return;var h=b.hamza;b.__wsdc=1;
  b.hamza=function(){var l=h?h.call(b):[],cs=jget(KEY_CARDS,[]).map(function(x){return {me:false,t:"Decision card: "+x.card.title,ts:x.ts,card:x.card};});return l.concat(cs).sort(function(a,c){return (a.ts||0)-(c.ts||0);});};}
 wrapBridge();
 window.WSDC={check:check,verify:verify,post:post,render:render,feed:feed,fromApproval:fromApproval,blocked:function(){return jget(KEY_BLOCK,[]);},votes:function(){return jget(KEY_VOTE,{});},
  clear:function(){jset(KEY_CARDS,[]);jset(KEY_BLOCK,[]);}};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){setTimeout(feed,1500);});else setTimeout(feed,1500);
 setInterval(function(){if(!document.hidden)feed();},30000);
 try{window.__hamza=window.__hamza||{};window.__hamza.decisionCards={post:post,check:check,blocked:window.WSDC.blocked};}catch(_){}
})();
