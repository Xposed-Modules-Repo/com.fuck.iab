// name: Race Max Pro
// url: https://play.google.com/store/apps/details?id=game.revani.racemaxpro
// author: LoloGX
// description: Unlocks premium IAPs in Race Max Pro by forcing local purchase completion.
// modified-at: 5/12/2026 22:45
// version: 1
// ========================
// IAP Bypass made by LoloGX
// ========================
let attempts = 0;
function init() {
    // FKIAB already has Il2Cpp, we just wait for the game to load
    if (typeof Il2Cpp === 'undefined' || !Process.findModuleByName("libil2cpp.so")) {
        attempts++;
        if (attempts < 120) setTimeout(init, 500);
        return;
    }

    Il2Cpp.perform(() => {
        try {
            let targetClass = null;
            for (const assembly of Il2Cpp.domain.assemblies) {
                targetClass = assembly.image.tryClass("Tiramisu.StoreSystem.InAppPurchaseController");
                if (targetClass) break;
            }

            if (!targetClass) return console.log("[-] Controller not found");

            // 1. Hook TryBuyProduct
            try {
                const TryBuyProduct = targetClass.method("TryBuyProduct");
                TryBuyProduct.implementation = function(product, productSo) {
                    console.log("[+] TryBuyProduct intercepted.");
                    if (productSo) {
                        productSo.method("OnBuy").invoke();
                        console.log("[+] SUCCESS: Triggered productSo.OnBuy()");
                    }
                };
            } catch(e) { console.log("[-] TryBuyProduct hook error: " + e.message); }

            // 2. Bypass Playfab Validation
            try {
                const ValidateIAPForPlayfab = targetClass.method("ValidateIAPForPlayfab");
                ValidateIAPForPlayfab.implementation = function(order) {
                    console.log("[+] Playfab validation bypassed.");
                };
            } catch(e) { console.log("[-] Playfab hook error: " + e.message); }

            console.log("[+] Hooks applied successfully. Tap Buy!");
        } catch(e) {
            console.log("[-] Global hook error: " + e.message);
        }
    });
}
setImmediate(init);