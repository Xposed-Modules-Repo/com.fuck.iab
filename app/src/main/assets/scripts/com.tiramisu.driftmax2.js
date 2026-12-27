// name: Drift Max Pro
// url: https://play.google.com/store/apps/details?id=com.tiramisu.driftmax2
// author: LoloGX
// description: Unlocks premium IAPs in Drift Max Pro by forcing local purchase completion.
// modified-at: 5/12/2026 22:30
// version: 1
(()=>{var p=0;function r(){if(typeof Il2Cpp>"u"||!Process.findModuleByName("libil2cpp.so")){p++,p<120&&setTimeout(r,500);return}Il2Cpp.perform(()=>{try{let s=Il2Cpp.domain.assembly("Assembly-CSharp");["InAppItem_BASE","InAppItem_EventTicket","InAppItemBundle","InAppItemCardPacks","InAppItem","InAppItemListener"].forEach(e=>{let o=s.image.tryClass(e);if(o){try{let t=o.method("BuyItem");t.implementation=function(){console.log("[+] "+e+".BuyItem intercepted.");let c=Il2Cpp.string("hack");try{this.method("ActionAfterItemIsBought").invoke(c)}catch{}}}catch{}try{let t=o.method("Purchase");t.implementation=function(){console.log("[+] "+e+".Purchase intercepted.");let c=Il2Cpp.string("hack");try{let n=this.field("buttonBase").value;n&&!n.isNull()&&n.method("ActionAfterItemIsBought").invoke(c)}catch{}}}catch{}}});let i=s.image.tryClass("InAppManagerHelper");if(i)try{let e=i.method("BuyProductID");e.implementation=function(o,t){console.log("[+] BuyProductID intercepted for index: "+o)}}catch{}console.log("[+] Hooks applied successfully. Tap Buy!")}catch(s){console.log("[-] Hook error: "+s.message)}})}setImmediate(r);})();
