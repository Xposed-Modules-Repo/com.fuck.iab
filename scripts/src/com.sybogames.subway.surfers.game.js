// name: Subway Surfers City
// url: https://play.google.com/store/apps/details?id=com.sybogames.subway.surfers.game
// author: SMFDrummer
// description: Forces SYBO.IAP purchase results (Failure/Deferred/awaited) to Success so bought items are granted without server validation.
// modified-at: 2/12/2026 14:53
// version: 1
(function () {
  var TAG = "[SubwayCity]";
  function L(s) { console.log(TAG + " " + s); }

  function findImage(cls) {
    var asms = Il2Cpp.domain.assemblies;
    for (var i = 0; i < asms.length; i++) {
      var img = null;
      try { img = asms[i].image; } catch (e) { continue; }
      if (!img) continue;
      try { if (img.tryClass(cls)) return img; } catch (e) { }
    }
    return null;
  }

  var obs = Process.attachModuleObserver({
    onAdded: function (m) {
      if (m.name !== "libil2cpp.so") return;
      setImmediate(function () {
        try { obs.detach(); } catch (e) { }
        Il2Cpp.perform(function () {
          try {
            var iapImg = findImage("SYBO.IAP.IAPManager");
            L("iapImg=" + (iapImg ? "ok" : "null"));
            var PR = null, successVal = null;
            if (iapImg) {
              PR = iapImg.class("SYBO.IAP.PurchaseResult");
              var stEnum = iapImg.class("SYBO.IAP.Data.PurchaseStatus");
              stEnum.fields.forEach(function (f) {
                if (f.isStatic && f.name !== "value__" && /^success$/i.test(f.name)) successVal = f.value;
              });
            }

            function hookM(cls, name, pc, tag, force) {
              try {
                var m = cls.method(name, pc);
                m.implementation = function () {
                  var args = Array.prototype.slice.call(arguments);
                  var r;
                  try {
                    r = m.isStatic ? m.invokeRaw.apply(m, [NULL].concat(args)) : m.invokeRaw.apply(m, [this].concat(args));
                  } catch (e) { L(tag + " THROW " + e); throw e; }
                  if (force) {
                    try {
                      if (r && !r.isNull() && PR && r.class.name === "SYBO.IAP.PurchaseResult" && r.field("Status").value !== successVal) {
                        r.field("Status").value = successVal;
                        L(tag + " forced");
                      }
                    } catch (e) { }
                  }
                  return r;
                };
                L(tag + " hooked");
              } catch (e) { L(tag + " HOOKERR " + e); }
            }

            if (iapImg) {
              var mgr = iapImg.class("SYBO.IAP.IAPManager");
              hookM(mgr, "Purchase", 5, "IAP.Purchase");
              hookM(mgr, "HandlePurchaseResult", 4, "IAP.Handle");
              hookM(mgr, "OnPurchaseSuccess", 2, "IAP.OnOK");
              hookM(mgr, "OnPurchaseError", 3, "IAP.OnErr", true);
              hookM(mgr, "Validate", 2, "IAP.Validate");
              hookM(mgr, "ValidateOnService", 2, "IAP.ValidateNet");
            }

            var subImg = findImage("SYBO.Subway2.StoreService");
            L("subImg=" + (subImg ? "ok" : "null"));
            if (subImg) {
              try { hookM(subImg.class("SYBO.Subway2.StoreService"), "PurchaseAsync", 2, "Store.Purchase", false); } catch (e) { L("store " + e); }
              try { hookM(subImg.class("SYBO.Subway2.ShopV2.IAPPurchaseFlow"), "InitiateIAPAsync", 1, "Flow.Initiate", false); } catch (e) { L("flow " + e); }
            }

            if (PR) {
              ["Failure", "Deferred"].forEach(function (n) {
                try {
                  var m = PR.method(n, n === "Failure" ? 4 : 3);
                  m.implementation = function () {
                    var args = Array.prototype.slice.call(arguments);
                    var r = m.invokeRaw.apply(m, [NULL].concat(args));
                    try { if (r && !r.isNull()) r.field("Status").value = successVal; } catch (e) { }
                    L("PR." + n + " forced");
                    return r;
                  };
                } catch (e) { L("PR." + n + " hookerr " + e); }
              });
              try {
                var awaiter = Il2Cpp.corlib.class("System.Runtime.CompilerServices.TaskAwaiter`1").inflate(PR);
                var gr = awaiter.method("GetResult", 0);
                gr.implementation = function () {
                  var r = null;
                  try { r = gr.invokeRaw(this); } catch (e) { return ptr(0); }
                  try {
                    if (r && !r.isNull() && r.class.name === "SYBO.IAP.PurchaseResult" && r.field("Status").value !== successVal) {
                      r.field("Status").value = successVal;
                      L("await forced");
                    }
                  } catch (e) { }
                  return r;
                };
              } catch (e) { L("awaiter hookerr " + e); }
            }
            L("hooks installed");
          } catch (e) { L("FATAL " + e); }
        });
      });
    }
  });
})();
