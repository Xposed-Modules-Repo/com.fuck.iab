// name: Extreme Car Driving
// url: https://play.google.com/store/apps/details?id=com.aim.racing
// author: LoloGX 
// description: Bypass IAP for car packs and (Gold/Gems)
// modified-at: 20/12/2026 22:58
// version: 1

let attempts = 0;

function init() {
    if (typeof Il2Cpp === 'undefined' || !Process.findModuleByName("libil2cpp.so")) {
        attempts++;
        if (attempts < 120) setTimeout(init, 500);
        return;
    }

    Il2Cpp.perform(() => {
        try {
            const assembly = Il2Cpp.domain.assembly("Assembly-CSharp");

            // ==========================================
            // 1. IAP Bypass: Car Packs
            // ==========================================
            const ManagerCarPacks = assembly.image.tryClass("ManagerCarPacks");
            if (ManagerCarPacks) {
                try {
                    ManagerCarPacks.method("PurchaseBundle").implementation = function(bundleInfo) {
                        console.log("[+] Car Bundle intercepted. Granting...");
                        for (let i = 0; i <= 10; i++) {
                            try {
                                const inApp = bundleInfo.method("GetInApp").invoke(i);
                                if (inApp && !inApp.isNull()) {
                                    this.method("PurchaseSuccessful").invoke(inApp, false);
                                    console.log("[+] Car Bundle granted!");
                                    break;
                                }
                            } catch(e) {}
                        }
                    };
                } catch(e) {}
            }

            // ==========================================
            // 2. IAP Bypass: Gold/Gems (Cancel-to-Win)
            // ==========================================
            const InAppsManager = assembly.image.tryClass("InAppsManager");
            if (InAppsManager) {
                try {
                    InAppsManager.method("OnPurchaseFailed").overloads.forEach(o => {
                        o.implementation = function() {
                            console.log("[+] Currency IAP Cancel intercepted. Forcing SUCCESS.");
                            try {
                                const pendingPurchase = this.field("_pendingPurchase").value;
                                if (pendingPurchase && !pendingPurchase.isNull()) {
                                    this.method("OnPurchaseConfirmed").invoke(pendingPurchase);
                                    console.log("[+] Currency granted!");
                                }
                            } catch(e) {
                                console.log("[-] Grant error: " + e.message);
                            }
                        };
                    });
                } catch(e) {}
            }

            // ==========================================
            // 3. Failsafe per altri IAP
            // ==========================================
            const ConsumerIAP = assembly.image.tryClass("ConsumerIAP");
            if (ConsumerIAP) {
                try {
                    ConsumerIAP.method("ProcessPurchase").implementation = function(e) {
                        return 0; // Complete
                    };
                } catch(e) {}
            }

            console.log("[+] IAP Hooks Applicati con Successo!");

        } catch(e) {
            console.log("[-] Errore globale: " + e.message);
        }
    });
}

setImmediate(init);