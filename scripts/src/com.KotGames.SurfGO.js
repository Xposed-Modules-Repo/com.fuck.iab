// name: Surf GO
// url: https://play.google.com/store/apps/details?id=com.KotGames.SurfGO
// author: LoloGX
// description: IAP bypass via Purchaser.BuyProductID -> ProcessPurchase(id) + static flag unlock + fake receipt.
// modified-at: 22/12/2026 02:40
// version: 1
// tested-on: 3.518

var attempts = 0;

function init() {
    if (typeof Il2Cpp === "undefined") {
        attempts++;
        if (attempts < 120) setTimeout(init, 500);
        return;
    }
    var mod = null;
    try { mod = Process.getModuleByName("libil2cpp.so"); } catch (e) { mod = null; }
    if (!mod) {
        attempts++;
        if (attempts < 120) setTimeout(init, 500);
        return;
    }
    console.log("[+] libil2cpp.so loaded");
    Il2Cpp.perform(hook);
}

function toJs(v) {
    if (v === null || v === undefined) return "";
    if (typeof v === "string") return v;
    if (typeof v === "object" && v.content !== undefined) return v.content;
    return String(v);
}

function toastMsg(m) { try { if (typeof toast === "function") toast(m); } catch (e) {} }

function findClass(name) {
    for (var i = 0; i < Il2Cpp.domain.assemblies.length; i++) {
        var c = Il2Cpp.domain.assemblies[i].image.tryClass(name);
        if (c) return c;
    }
    return null;
}

function hook() {
    console.log("[+] Il2Cpp.perform entered");

    var Purchaser = findClass("Purchaser");
    if (!Purchaser) { console.log("[-] Purchaser not found"); return; }
    console.log("[+] Purchaser found");

    try {
        var f1 = Purchaser.tryField("_initialized");
        if (f1) { f1.value = true; console.log("[+] _initialized = true"); }
    } catch (e) { console.log("[-] _initialized: " + e.message); }

    try {
        var f2 = Purchaser.tryField("PurchasesAvailable");
        if (f2) { f2.value = true; console.log("[+] PurchasesAvailable = true"); }
    } catch (e) { console.log("[.] PurchasesAvailable: " + e.message); }

    try {
        var f3 = Purchaser.tryField("PurchasesAvailableInitialized");
        if (f3) { f3.value = true; console.log("[+] PurchasesAvailableInitialized = true"); }
    } catch (e) { console.log("[-] PurchasesAvailableInitialized: " + e.message); }

    try {
        var isInit = Purchaser.tryMethod("IsInitialized", 0);
        if (isInit) {
            isInit.implementation = function () { return true; };
            console.log("[+] IsInitialized hooked");
        }
    } catch (e) { console.log("[-] IsInitialized: " + e.message); }

    try {
        var bpi = Purchaser.tryMethod("BuyProductID", 1);
        if (bpi) {
            bpi.implementation = function (productId) {
                var pid = toJs(productId);
                console.log("[+] BuyProductID: " + pid);
                try {
                    this.method("ProcessPurchase").overload("System.String").invoke(Il2Cpp.string(pid));
                    console.log("[+] ProcessPurchase(string) invoked: " + pid);
                    toastMsg("IAP granted: " + pid);
                } catch (e) {
                    console.log("[-] ProcessPurchase(string): " + e.message);
                }
            };
            console.log("[+] BuyProductID hooked");
        }
    } catch (e) { console.log("[-] BuyProductID: " + e.message); }

    try {
        var ip = Purchaser.tryMethod("InitiatePurchase", 1);
        if (ip) {
            ip.implementation = function (product) {
                var pid = "";
                try { pid = toJs(product.method("get_definition").invoke().method("get_id").invoke()); } catch (e) {}
                console.log("[+] InitiatePurchase(Product): " + pid);
            };
            console.log("[+] InitiatePurchase hooked");
        }
    } catch (e) { console.log("[-] InitiatePurchase: " + e.message); }

    var Product = findClass("UnityEngine.Purchasing.Product");
    if (Product) {
        try {
            var hr = Product.tryMethod("get_hasReceipt", 0);
            if (hr) { hr.implementation = function () { return true; }; console.log("[+] hasReceipt hooked"); }
        } catch (e) {}
        try {
            var gr = Product.tryMethod("get_receipt", 0);
            if (gr) {
                gr.implementation = function () {
                    return Il2Cpp.string('{"Store":"GooglePlay","TransactionID":"surf-fake","Payload":"surf-fake"}');
                };
                console.log("[+] get_receipt hooked");
            }
        } catch (e) {}
        try {
            var gt = Product.tryMethod("get_transactionID", 0);
            if (gt) {
                gt.implementation = function () { return Il2Cpp.string("surf-fake-" + Date.now()); };
                console.log("[+] get_transactionID hooked");
            }
        } catch (e) {}
    }

    var bought = ["StarterKitBought", "PremiumPassBought", "BigCurrencyPackBought",
                  "DiamondResearchBought", "MegapackBought", "PrimepackBought", "NoDonateKitBought"];
    for (var i = 0; i < bought.length; i++) {
        (function (mname) {
            try {
                var m = Purchaser.tryMethod(mname, 0);
                if (m) {
                    var va = m.virtualAddress;
                    if (!va.isNull()) {
                        Interceptor.attach(va, {
                            onEnter: function () {
                                console.log("[GRANT] Purchaser." + mname + " fired");
                            }
                        });
                        console.log("[i] " + mname + " traced");
                    }
                }
            } catch (e) {}
        })(bought[i]);
    }

    console.log("[+] v1 ready - tap a store item");
}

setImmediate(init);
