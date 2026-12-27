// name: TX Legends
// url: https://play.google.com/store/apps/details?id=com.x3m.tx4r
// author: LoloGX
// description: Ads bypass - no ads (activity block) + reward without watching.
// modified-at: 23/12/2026 20:00
// version: 1
// tested: 0.9.13

Java.perform(function() {
    try {
        var Instrumentation = Java.use("android.app.Instrumentation");
        var prefixes = [
            "com.applovin.",
            "com.google.android.gms.ads.",
            "com.unity3d.services.ads.",
            "com.unity3d.ads.",
            "com.ironsource.",
            "com.fyber.",
            "com.mbridge.",
            "com.inmobi.",
            "com.chartboost.",
            "com.vungle.",
            "com.adcolony.",
            "io.bidmachine.",
            "com.facebook.ads.",
            "tv.superawesome.",
            "com.kpadplayer."
        ];
        var ov = Instrumentation.execStartActivity.overloads;
        for (var i = 0; i < ov.length; i++) {
            (function(overload) {
                overload.implementation = function() {
                    var args = arguments;
                    var intent = null;
                    for (var j = 0; j < args.length; j++) {
                        if (args[j] && args[j].getClass && args[j].getClass().getName() === "android.content.Intent") {
                            intent = args[j];
                            break;
                        }
                    }
                    if (intent) {
                        try {
                            var comp = intent.getComponent();
                            if (comp) {
                                var cls = comp.getClassName();
                                for (var k = 0; k < prefixes.length; k++) {
                                    if (cls.indexOf(prefixes[k]) === 0) {
                                        console.log("[BLOCK] " + cls);
                                        return 0;
                                    }
                                }
                            }
                        } catch (e) {}
                    }
                    return overload.apply(this, args);
                };
            })(ov[i]);
        }
        console.log("[+] Ad activity blocker installed (" + ov.length + " overloads)");
    } catch (e) {
        console.log("[-] Activity blocker: " + e.message);
    }
});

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

function findClass(name) {
    for (var i = 0; i < Il2Cpp.domain.assemblies.length; i++) {
        var c = Il2Cpp.domain.assemblies[i].image.tryClass(name);
        if (c) return c;
    }
    return null;
}

function toastMsg(m) {
    try { if (typeof toast === "function") toast(m); } catch (e) {}
}

function hook() {
    console.log("[+] Il2Cpp.perform entered");

    var AdsManager = findClass("TX4R.Meta.Ads.AppComponents.AdsManager");
    if (AdsManager) {
        console.log("[+] AdsManager found");
        try {
            var m = AdsManager.tryMethod("WatchRewardedAds", 2);
            if (m) {
                m.implementation = function (watchRequest, callback) {
                    console.log("[+] WatchRewardedAds intercepted");
                    try {
                        if (callback && !callback.isNull()) {
                            callback.method("Invoke").invoke(0);
                            console.log("[+] callback(Succeed=0) fired");
                            toastMsg("Reward granted");
                        }
                    } catch (e) {
                        console.log("[-] callback invoke: " + e.message);
                    }
                };
                console.log("[+] WatchRewardedAds hooked (bypass)");
            } else {
                console.log("[-] WatchRewardedAds not found");
            }
        } catch (e) { console.log("[-] WatchRewardedAds: " + e.message); }

        try {
            var mi = AdsManager.tryMethod("WatchInterstitialAds", 2);
            if (mi) {
                mi.implementation = function (watchRequest, callback) {
                    console.log("[+] WatchInterstitialAds intercepted (skip)");
                    try {
                        if (callback && !callback.isNull()) {
                            callback.method("Invoke").invoke(0);
                        }
                    } catch (e) {}
                };
                console.log("[+] WatchInterstitialAds hooked (skip)");
            }
        } catch (e) {}
    } else {
        console.log("[-] AdsManager not found");
    }

    var APC = findClass("AdsPriceController");
    if (APC) {
        try {
            var spend = APC.tryMethod("Spend", 3);
            if (spend) {
                spend.implementation = function (priceData, ctx, cb) {
                    console.log("[+] AdsPriceController.Spend intercepted");
                    try {
                        if (cb && !cb.isNull()) {
                            cb.method("Invoke").invoke(0);
                            console.log("[+] spend callback(Success=0) fired");
                        }
                    } catch (e) { console.log("[-] spend cb: " + e.message); }
                };
                console.log("[+] AdsPriceController.Spend hooked");
            }
        } catch (e) { console.log("[-] Spend: " + e.message); }
    }

    var APB = findClass("AdsProviderBase");
    if (APB) {
        try {
            var fin = APB.tryMethod("FinishWatch", 2);
            if (fin) {
                var va = fin.virtualAddress;
                if (!va.isNull()) {
                    Interceptor.attach(va, {
                        onEnter: function () { console.log("[TRACE] FinishWatch fired"); }
                    });
                    console.log("[i] FinishWatch traced");
                }
            }
        } catch (e) {}
    }

    console.log("[+] v1 ready - tap a reward ad button");
}

setImmediate(init);
