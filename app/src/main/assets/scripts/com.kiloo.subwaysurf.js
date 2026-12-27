// name: Subway Surf
// url: https://play.google.com/store/apps/details?id=com.kiloo.subwaysurf
// author: staleroot
// description: Makes all purchases in Subway Surfers appear valid so paid coins and items are unlocked.
// modified-at: 20/9/2026 10:52
// version: 1
(()=>{var l=Process.attachModuleObserver({onAdded(s){s.name==="libil2cpp.so"&&(console.log("Loaded:",s.name),setImmediate(()=>{l.detach(),n()}))}});function n(){Il2Cpp.perform(()=>{let s=Il2Cpp.domain.assembly("Assembly-CSharp").image,a=s.class("SYBO.Subway.Services.IAPValidateResponse"),t=Il2Cpp.corlib.class("System.Runtime.CompilerServices.TaskAwaiter`1").inflate(a).method("GetResult"),c=s.class("SYBO.Subway.Meta.PurchaseEventData/PurchaseStatus").field("Success").value;t.implementation=function(){try{let e=t.invokeRaw(this);return e&&!e.isNull()&&e.class.name=="PurchaseEventData"&&(e.field("<Status>k__BackingField").value=c),e}catch{return ptr(0)}}})}})();
