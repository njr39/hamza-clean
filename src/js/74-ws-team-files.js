  /* ================= 30 Nov 2026 (WS) TEAM FILES FOR THE GLASS CHAT =================
     Adds HZGLASS_BRIDGE.files(code): every file an agent wrote (live "file"/"deliverable" events, kept in localStorage hz-team-files) plus the finished outputs from /api/reg/history.
     Read only. Opens files in the existing File viewer (hqOpen "viewer"). Approves, sends and publishes nothing. */
  var WTF={hist:null,loading:false,at:0};
  function wtfGet(){try{return JSON.parse(localStorage.getItem("hz-team-files")||"{}");}catch(_){return {};}}
  function wtfNote(e){if(!e||(e.type!=="file"&&e.type!=="deliverable"))return;var c=e.code||e.agentCode;var p=e.path||e.name||e.title;if(!c||!p)return;
    var m=wtfGet(),l=m[c]||[];if(l.some(function(x){return x.path===p;}))return;l.push({name:String(p).split("/").pop(),path:String(p),at:Date.now()});m[c]=l.slice(-60);
    try{localStorage.setItem("hz-team-files",JSON.stringify(m));}catch(_){}try{window.dispatchEvent(new CustomEvent("hz-team-files"));}catch(_){}}
  function wtfLoad(){if(WTF.loading||Date.now()-WTF.at<20000)return;WTF.loading=true;
    try{hqApi("history").then(function(j){WTF.hist=j&&j.items||[];WTF.at=Date.now();WTF.loading=false;try{window.dispatchEvent(new CustomEvent("hz-team-files"));}catch(_){}},function(){WTF.loading=false;WTF.at=Date.now();});}catch(_){WTF.loading=false;}}
  if(window.HZGLASS_BRIDGE){
   window.HZGLASS_BRIDGE.files=function(code){wtfLoad();var o=[],seen={};
    (wtfGet()[code]||[]).slice().reverse().forEach(function(f){if(seen[f.path])return;seen[f.path]=1;o.push({kind:"file",name:f.name,path:f.path,ts:f.at});});
    (WTF.hist||[]).forEach(function(x){if(x.code!==code||!x.output)return;o.push({kind:"output",name:(x.task||"Output").slice(0,90),project:x.project||"",status:x.status,ts:Date.parse(x.at)||0,text:x.output});});
    return o;};
   window.HZGLASS_BRIDGE.openFile=function(f){try{if(f&&f.path){hqOpen("viewer",{file:{name:f.name,path:f.path,kind:"file"},project:""},"tarek");return true;}}catch(_){}return false;};
   window.HZGLASS_BRIDGE.fileUrl=function(f){try{return hqFileUrl({path:f.path});}catch(_){return "";}};}
  window.addEventListener("hz-team-file-evt",function(ev){wtfNote(ev.detail);});
