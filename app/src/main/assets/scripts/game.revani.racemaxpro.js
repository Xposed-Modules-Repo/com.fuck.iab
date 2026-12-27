// name: Race Max Pro
// url: https://play.google.com/store/apps/details?id=game.revani.racemaxpro
// author: LoloGX
// description: Unlocks premium IAPs in Race Max Pro by forcing local purchase completion.
// modified-at: 5/12/2026 22:45
// version: 1
(()=>{var l=0;function r(){if(typeof Il2Cpp>"u"||!Process.findModuleByName("libil2cpp.so")){l++,l<120&&setTimeout(r,500);return}Il2Cpp.perform(()=>{try{let e=null;for(let o of Il2Cpp.domain.assemblies)if(e=o.image.tryClass("Tiramisu.StoreSystem.InAppPurchaseController"),e)break;if(!e)return console.log("[-] Controller not found");try{let o=e.method("TryBuyProduct");o.implementation=function(s,t){console.log("[+] TryBuyProduct intercepted."),t&&(t.method("OnBuy").invoke(),console.log("[+] SUCCESS: Triggered productSo.OnBuy()"))}}catch(o){console.log("[-] TryBuyProduct hook error: "+o.message)}try{let o=e.method("ValidateIAPForPlayfab");o.implementation=function(s){console.log("[+] Playfab validation bypassed.")}}catch(o){console.log("[-] Playfab hook error: "+o.message)}console.log("[+] Hooks applied successfully. Tap Buy!")}catch(e){console.log("[-] Global hook error: "+e.message)}})}setImmediate(r);})();
