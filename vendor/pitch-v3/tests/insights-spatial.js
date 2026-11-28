(async()=>{
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const raf=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 const c=window.__ironoj,I=window.__hzInsights;
 if(!c||!I||!window.__hzMedia)throw new Error("Spatial Insights or media registry did not initialize");
 const ids=I.styles.map(x=>x.id),areas=[...document.querySelectorAll("#hudEd textarea[data-insight]")];
 if(ids.length!==10||new Set(ids).size!==10||areas.length!==10)throw new Error("Expected ten stable Insight records and ten independent editors");
 if(new Set(I.styles.map(x=>x.layout)).size!==10||new Set(I.styles.map(x=>x.motion)).size!==10)throw new Error("Insight layouts and motions must be distinct");

 document.getElementById("bIns").click();
 I.showAll();
 await raf();
 const untouched=I.records["insight-04"].rawText;
 const independent=I.apply("insight-03","Orbit source 4.2% with 2025-03-14 milestone",false);
 const stayedIndependent=I.records["insight-04"].rawText===untouched;
 I.apply("insight-04","Evidence source 12 units",false);
 const independentUpdate=stayedIndependent&&independent.rawText.includes("4.2%")&&I.records["insight-03"].parsed.numbers.some(x=>x.value===4.2)&&I.records["insight-04"].rawText!==untouched;
 const tenObjects=ids.every(id=>I.records[id].visible&&I.records[id].object&&I.records[id].object.kind==="insight");
 const escaped=I.apply("insight-05","<img src=x onerror=alert(1)>",false);
 const safeText=escaped.rawText.includes("<img")&&!document.querySelector("#hudEd img");
 const mobile=innerWidth<700||innerWidth/innerHeight<.8;
 I.focus("insight-03");
 const focused=I.focusedId==="insight-03"&&I.records["insight-03"].focused&&I.records["insight-03"].object.scaleT===(mobile?.92:1.12);
 const visibleGroups=ids.filter(id=>I.records[id].object.g.visible).length;
 const mobileReachable=!mobile||(ids.every(id=>I.records[id].visible)&&visibleGroups===1);

 c.towers.list.forEach(q=>q.enabled=true);
 c.towers.setVisible(true);
 document.getElementById("bCar").click();
 await wait(100);
 await raf();
 const towersAndCards=c.towers.list.length===2&&c.towers.list.every(q=>q.screens.length===5&&q.visible&&q.g.visible&&!q.hid)&&c.CAR.on&&c.CAR.cards.some(card=>card.m.visible);
 document.getElementById("bEl").click();
 const cardId="card:operate",cardToggle=document.querySelector('[data-tg="'+cardId+'"]');
 if(!cardToggle)throw new Error("Individual Cards are missing from Elements");
 cardToggle.click();
 await raf();
 const cardDismissed=!window.__hzStage.shown().includes(cardId)&&!c.CAR.list.some(card=>card.id===cardId)&&c.CAR.list.length>0;
 document.querySelector('[data-tg="'+cardId+'"]').click();
 await raf();
 const cardRestored=window.__hzStage.shown().includes(cardId)&&c.CAR.list.some(card=>card.id===cardId);
 document.getElementById("bEl").click();
 const screen=c.towers.list[0].screens[0],canvas=document.createElement("canvas");canvas.width=2;canvas.height=2;
 const oldTexture=new THREE.CanvasTexture(canvas);
 c.towers.setMedia(screen.id,canvas,"image",oldTexture);
 const old=screen.media;
 let failedReplacement=false;
 try{await window.__hzMedia.replaceMedia(screen.id,new Blob(["not an image"],{type:"image/png"}));}
 catch(_){failedReplacement=true;}
 const failedMediaPreserved=failedReplacement&&screen.media===old;
 const replacementBlob=new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect width="2" height="2" fill="#49D9FF"/></svg>'],{type:"image/svg+xml"});
 await window.__hzMedia.replaceMedia(screen.id,replacementBlob);
 const replacementApplied=screen.media!==old&&screen.media.kind==="image";
 window.__hzMedia.clearMedia(screen.id);
 I.hideAll();
 return {ok:independentUpdate&&tenObjects&&safeText&&focused&&mobileReachable&&towersAndCards&&cardDismissed&&cardRestored&&failedMediaPreserved&&replacementApplied,
  checks:{tenEditors:areas.length,distinctLayouts:I.styles.length,tenObjects,independentUpdate,safeText,focused,mobile,mobileReachable,visibleGroups,towersAndCards,cardDismissed,cardRestored,failedMediaPreserved,replacementApplied},
  note:"Synthetic Playwright/SwiftShader result only; not real-camera or owner visual acceptance."};
})().catch(error=>({ok:false,error:String(error&&error.stack||error)}));
