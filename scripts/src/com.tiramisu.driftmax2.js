// name: Drift Max Pro
// url: https://play.google.com/store/apps/details?id=com.tiramisu.driftmax2
// author: LoloGX
// description: Unlocks premium IAPs in Drift Max Pro by forcing local purchase completion.
// modified-at: 5/12/2026 22:30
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
            const assembly = Il2Cpp.domain.assembly("Assembly-CSharp");
            const classesToHook = ["InAppItem_BASE", "InAppItem_EventTicket", "InAppItemBundle", "InAppItemCardPacks", "InAppItem", "InAppItemListener"];

            classesToHook.forEach(className => {
                const klass = assembly.image.tryClass(className);
                if (!klass) return;

                try {
                    const buyItem = klass.method("BuyItem");
                    buyItem.implementation = function() {
                        console.log("[+] " + className + ".BuyItem intercepted.");
                        const dummyStr = Il2Cpp.string("hack");
                        try { this.method("ActionAfterItemIsBought").invoke(dummyStr); } catch(e) {}
                    };
                } catch(e) {}

                try {
                    const purchase = klass.method("Purchase");
                    purchase.implementation = function() {
                        console.log("[+] " + className + ".Purchase intercepted.");
                        const dummyStr = Il2Cpp.string("hack");
                        try {
                            const base = this.field("buttonBase").value;
                            if (base && !base.isNull()) base.method("ActionAfterItemIsBought").invoke(dummyStr);
                        } catch(e) {}
                    };
                } catch(e) {}
            });

            const InAppManagerHelper = assembly.image.tryClass("InAppManagerHelper");
            if (InAppManagerHelper) {
                try {
                    const BuyProductID = InAppManagerHelper.method("BuyProductID");
                    BuyProductID.implementation = function(index, tier) {
                        console.log("[+] BuyProductID intercepted for index: " + index);
                    };
                } catch(e) {}
            }

            console.log("[+] Hooks applied successfully. Tap Buy!");
        } catch(e) {
            console.log("[-] Hook error: " + e.message);
        }
    });
}
setImmediate(init);