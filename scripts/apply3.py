# Guest intro (25 Nov 2026, 39): verse by verse, word by word, camera lands on what each line names, full reading time,
# and no "What do you want to build?" / "Draft a plan" step. After the intro the guest explores the stage. Safe to run twice.
p = "src/js/31-journey.js"; s = open(p, encoding="utf8").read()
if "jyVerse" in s: print("skip", p); raise SystemExit
def R(a, b, n=1):
    global s
    assert s.count(a) == n, (a[:70], s.count(a)); s = s.replace(a, b)
R("var JY_PACE=.6;", "var JY_PACE=1;   // 25 Nov 2026 (39): full written timings, so every verse has its time on screen")
# camera cues per verse: a = agent code, e = world id, w = wide shot distance
R('[[0,"I was born from production."],[3.2,"Where an idea is only the beginning."],', '[[0,"I was born from production.",{a:"EG",d:9}],[3.2,"Where an idea is only the beginning.",{a:"FK",d:9}],')
R('[6.4,"Turning it into something real takes people, information, decisions, and a great deal of coordination."]]}', '[6.4,"Turning it into something real takes people, information, decisions, and a great deal of coordination.",{w:30}]]}')
R('[3.5,"It\'s keeping everything connected."],', '[3.5,"It\'s keeping everything connected.",{a:"KR",d:14}],')
R('[11,"And knowing what should happen next."]]}', '[11,"And knowing what should happen next.",{a:"KR",d:11}]]}')
R('[[0,"It starts with one sentence."],', '[[0,"It starts with one sentence.",{a:"KR",d:11}],')
R('[[0,"For a film, that journey could lead from concepts to a production plan, then approved shots, and finally the edit."],[13,"But different kinds of work need different kinds of systems."]]}', '[[0,"For a film, that journey could lead from concepts to a production plan, then approved shots, and finally the edit.",{e:"unmade",a:"EG",d:12}],[13,"But different kinds of work need different kinds of systems.",{w:40}]]}')
R('{id:"invite",name:"The invitation",d:17,lines:[[0,"The important part is that you remain in control."],[4,"You can question the plan, change the direction, review the evidence, and decide what moves forward."],[11,"Now, tell me."],[13.5,"What do you want to build?"]]}];',
  '{id:"invite",name:"The invitation",d:15,lines:[[0,"The important part is that you remain in control.",{w:26}],[4,"You can question the plan, change the direction, review the evidence, and decide what moves forward."],[11.5,"Now, look around.",{w:34}]]}];   // 25 Nov 2026 (39): the "What do you want to build?" ask is removed; the guest explores. "Now, look around." is new copy for 39 to confirm')
# verse renderer + cue runner + explore mode
R("  function jyOnce(key,at,fn){", '''  // one verse: every word lands on its own beat (110 ms apart), big, and stays until the next verse
  function jyVerse(cap,text){cap.textContent="";if(!text)return;cap.setAttribute("aria-label",text);String(text).split(/\\s+/).forEach(function(w,i){var sp=jyEl("span","jyw",w);sp.style.animationDelay=(i*110)+"ms";sp.setAttribute("aria-hidden","true");cap.append(sp," ");});}
  // show, then tell: the camera goes to what the verse names (an agent, a world, or the whole stage)
  function jyCue(q){if(!q||!GL_OK||JY_RM)return;try{
      if(q.e){var en=(typeof hzEnvList==="function"?hzEnvList():[]).find(function(x){return (x.id||"")===q.e;});if(en&&en.g){hzCamFrame(en.g.getWorldPosition(new THREE.Vector3()),q.d||12,2);return;}}
      if(q.a&&nodes[q.a]){if(nodes[q.a].group)jyCam(q.a,q.d||9,1.4);else jyCam(null,q.d||12,2);return;}
      if(q.w)jyCam(null,q.w,q.w*.14);}catch(e){}}
  /* after the intro the guest explores the stage: no question, no draft plan. A small bar keeps the label and two ways back in. */
  function jyExplore(){jyClear();jyFilmStop();jyVoiceStop&&jyVoiceStop();JY.on=false;JY.step="explore";document.body.classList.remove("jyon","jyfilm","jystill");document.body.classList.add("jyexplore");$("jy").classList.remove("show");
    var b=$("jyxbar");if(!b){b=jyEl("div");b.id="jyxbar";b.append(jyEl("span",null,JY_LABEL),jyBtn("Watch the intro","",function(){jyReturn(function(){jyTour(0);});}),jyBtn("UNMADE examples","",function(){jyReturn(jyTry);}));document.body.append(b);}
    b.classList.add("show");try{hzRelease();hzCamera("overview");}catch(e){}}
  function jyReturn(fn){JY.on=true;document.body.classList.remove("jyexplore");document.body.classList.add("jyon");$("jy").classList.add("show");var b=$("jyxbar");if(b)b.classList.remove("show");jyShow("jypartner");fn();}
  function jyOnce(key,at,fn){''')
R('cap.textContent=li<0?"":c.lines[li][1];cap.classList.add("in");}', 'jyVerse(cap,li<0?"":c.lines[li][1]);cap.classList.add("in");if(li>=0)jyCue(c.lines[li][2]);}')
R("else{JYF.resume=0;jyAsk();}}", "else{JYF.resume=0;jyExplore();}}")
R('$("jyskip").onclick=function(){var at=JYF.ch;jyAsk();JYF.resume=at;jyAskIntro();};', '$("jyskip").onclick=function(){var at=JYF.ch;jyExplore();JYF.resume=at;};')
R('jyBtn("Back to the plan","jyghost",function(){JY.plan?jyPlan():jyAsk();})', 'jyBtn("Back to the stage","jyghost",jyExplore)')
open(p, "w", encoding="utf8").write(s); print("ok", p)
