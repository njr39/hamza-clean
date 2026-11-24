  /* ================= MIZAN read-only card (candidate, owner-only, additive) =================
     Shown inside the existing agent card only when the agent is MZ and the owner-only route answers (flag MIZAN_STAGE_VISIBLE). A 404/403
     from /api/mizan/status leaves the card exactly as it was. Text only (textContent), no inline handlers, no animation, logical CSS
     properties so it works in RTL, portrait and without WebGL. It reads solver receipts; it can change nothing. */
  (function(){
    var busy=false;
    function mk(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
    function api(p){return fetch(withT(BASE+"/api/mizan/"+p),{cache:"no-store",headers:TOKEN?{Authorization:"Bearer "+TOKEN}:{}}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();});}
    function grid(resp){   // slot grid: one row per task, cobalt blocks on the integer slots it occupies
      var w=mk("div","mzgrid"),H=0;resp.allocations.forEach(function(a){if(a.end_slot>H)H=a.end_slot;});H=Math.max(H,1);
      resp.allocations.forEach(function(a){
        var row=mk("div","mzrow"),nm=mk("span","mzn",a.task_id+" · "+a.assigned_resources.join(", ")),bar=mk("span","mzbar");
        var b=mk("i","mzblk");b.style.insetInlineStart=(a.start_slot/H*100)+"%";b.style.width=((a.end_slot-a.start_slot)/H*100)+"%";b.title="slots "+a.start_slot+"–"+a.end_slot+" · "+a.task_cost_minor+" minor";
        bar.append(b);row.append(nm,bar);w.append(row);});
      return w;}
    function render(sec,st,det){
      sec.textContent="";
      sec.append(mk("div","lbl tourhide","Solver (read-only)"));
      sec.append(mk("div","mzline","Engine: "+(st.engine&&st.engine.available?("OR-Tools "+st.engine.ortools):"not available")+" · queue "+st.queue.running+" running, "+st.queue.queued+" waiting"));
      if(!st.recent.length){sec.append(mk("div","out","No solver receipt yet in this session."));return;}
      var r=st.recent[0];
      sec.append(mk("div","mzline mz-"+(r.status==="INFEASIBLE"||r.status==="MODEL_INVALID"?"bad":r.status==="OPTIMAL"||r.status==="FEASIBLE"||r.status==="VALID"?"ok":"warn"),r.status+" · "+r.tool+" · "+r.problem_id+" · "+r.source_state));
      if(det&&det.response){var x=det.response;
        if(x.metrics)sec.append(mk("div","mzline","Cost "+x.metrics.total_cost_minor+" minor · makespan "+x.metrics.makespan_slots+" slots · changeovers "+x.metrics.total_changeovers+" · solved in "+x.solver.elapsed_ms+" ms"));
        if(x.allocations&&x.allocations.length)sec.append(grid(x));
        (x.conflicts||[]).forEach(function(c){sec.append(mk("div","mzline mz-bad",c.constraint_id+": "+c.reason));});
        (x.warnings||[]).slice(0,3).forEach(function(w){sec.append(mk("div","mzline mz-warn",w));});
        sec.append(mk("div","src","Receipt "+r.receipt_id+" · independent recheck "+x.verification.recheck_result+". A hash proves what was solved, not that it is true."));}
    }
    function paint(){
      if(busy||typeof cardCode==="undefined"||cardCode!=="MZ"||!acard||acard.querySelector("#mzsec"))return;busy=true;
      api("status").then(function(st){
        var sec=mk("div","mzsec");sec.id="mzsec";acard.append(sec);render(sec,st,null);
        if(st.recent.length)return api("receipt?id="+encodeURIComponent(st.recent[0].receipt_id)).then(function(d){render(sec,st,d);}).catch(function(){});
      }).catch(function(){}).then(function(){busy=false;});
    }
    try{new MutationObserver(function(){paint();}).observe($("acard"),{childList:true});}catch(e){}
  })();
