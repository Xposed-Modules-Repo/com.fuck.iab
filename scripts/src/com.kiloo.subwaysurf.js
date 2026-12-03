// name: Subway Surfers
// url: https://play.google.com/store/apps/details?id=com.kiloo.subwaysurf
// author: SMFDrummer
// description: In-app purchase unlock plus ad-free rewards. Forces every awaited PurchaseEventData (and its Status field) to Success so paid coins, keys, boards and bundles are granted without server validation, and hooks AdPlacementsManager.RequestRewardedVideo so NotifyRewardedAdShown fires immediately and rewarded-video prizes are granted without watching an ad.
// modified-at: 2/12/2026 19:33
// version: 2
(function () {
  var TAG = "[SubwaySurfers]";
  function L(s) { console.log(TAG + " " + s); }

  function start() {
    Il2Cpp.perform(function () {
      try {
        var img = Il2Cpp.domain.assembly("Assembly-CSharp").image;
        var ped = img.tryClass("SYBO.Subway.Meta.PurchaseEventData");
        var st = img.tryClass("SYBO.Subway.Meta.PurchaseEventData/PurchaseStatus");
        if (!ped || !st) { L("missing ped=" + !!ped + " st=" + !!st); return; }

        var success = null;
        st.fields.forEach(function (f) {
          if (f.isStatic && f.name === "Success") { try { success = f.value; } catch (e) { } }
        });
        L("success=" + success);
        if (success === null) return;

        function force(r) {
          try {
            if (!r || r.isNull()) return r;
            var cn = ""; try { cn = r.class.name; } catch (e) { }
            if (cn.indexOf("PurchaseEventData") < 0) return r;
            var f = r.field("<Status>k__BackingField");
            if (f.value !== success) {
              f.value = success;
              L("forced success");
            }
          } catch (e) { L("force err " + e); }
          return r;
        }

        try {
          var aw = Il2Cpp.corlib.class("System.Runtime.CompilerServices.TaskAwaiter`1").inflate(ped);
          var gr = aw.method("GetResult", 0);
          gr.implementation = function () {
            var r = null;
            try { r = gr.invokeRaw(this); } catch (e) { L("await throw " + e); return ptr(0); }
            return force(r);
          };
          L("awaiter hooked");
        } catch (e) { L("awaiter err " + e); }

        try {
          var isOk = ped.method("IsSuccess", 0);
          isOk.implementation = function () { return true; };
          L("IsSuccess hooked");
        } catch (e) { }

        try {
          ["BuildFailure", "BuildDeferred"].forEach(function (n) {
            var pc = n === "BuildFailure" ? 2 : 1;
            var m = ped.method(n, pc);
            m.implementation = function () {
              var args = Array.prototype.slice.call(arguments);
              var r = m.invokeRaw.apply(m, [NULL].concat(args));
              L(n + " forced");
              return force(r);
            };
          });
          L("builders hooked");
        } catch (e) { }

        try {
          var c = null;
          img.classes.forEach(function (x) { if (x.name === "AdPlacementsManager" && !c) c = x; });
          if (c) {
            var req = c.method("RequestRewardedVideo", 5);
            var notify = c.method("NotifyRewardedAdShown", 1);
            var ctrl2 = null;
            img.classes.forEach(function (x) { if (x.name === "RewardedAdWatchingControl" && !ctrl2) ctrl2 = x; });
            var amEnum2 = img.tryClass("SYBO.Subway.AdWatchMethod");
            var watched2 = null;
            if (amEnum2) amEnum2.fields.forEach(function (f) { if (f.isStatic && f.name === "Watched") { try { watched2 = f.value; } catch (e) { } } });
            var lastCtrl2 = null;
            if (ctrl2) {
              try {
                var en2 = ctrl2.method("OnEnable", 0);
                en2.implementation = function () { lastCtrl2 = this; return en2.invokeRaw(this); };
                L("ctrl cache hooked");
              } catch (e) { L("onEnable err " + e); }
            }
            var last = {};
            req.implementation = function (placement, rtype, cts, cb, flag) {
              var p = "";
              try { p = placement.content; } catch (e) { }
              var t = Date.now();
              L("ad skip " + p + " flag=" + flag);
              if (lastCtrl2 && watched2 !== null) {
                try { lastCtrl2.method("WatchAdButton_HandleGiveRewards", 1).invokeRaw(lastCtrl2, watched2); L("ctrl path"); } catch (e) { L("ctrl err " + e); }
                return;
              }
              if (!last[p] || t - last[p] > 5000) {
                last[p] = t;
                try { notify.invokeRaw(this, placement); L("notify ok"); } catch (e) { L("notify err " + e); }
                try { this.method("NotifyRewardedAdResolved", 0).invokeRaw(this); L("resolved ok"); } catch (e) { L("resolved err " + e); }
              }
              try {
                var iv = cb.class.method("Invoke", 1);
                var resp = null;
                try {
                  var asms2 = Il2Cpp.domain.assemblies;
                  for (var ai = 0; ai < asms2.length && !resp; ai++) {
                    var im2 = null; try { im2 = asms2[ai].image; } catch (e) { continue; }
                    if (!im2) continue;
                    var rc = null; try { rc = im2.tryClass("SYBO.Ads.Services.AdResponse"); } catch (e) { }
                    if (rc) { resp = rc.alloc(); L("resp cls " + asms2[ai].name); }
                  }
                } catch (e) { L("resp find err " + e); }
                if (resp && /FreeCoins/i.test(p)) {
                  try {
                    var stCls = null;
                    for (var si = 0; si < asms2.length && !stCls; si++) {
                      var im3 = null; try { im3 = asms2[si].image; } catch (e) { continue; }
                      if (!im3) continue;
                      try { stCls = im3.tryClass("SYBO.Ads.Services.ResponseStatus"); } catch (e) { }
                    }
                    var okVal = null;
                    if (stCls) stCls.fields.forEach(function (f) { if (f.isStatic && /ok|success/i.test(f.name)) { try { okVal = f.value; } catch (e) { } } });
                    if (okVal !== null) { resp.field("<Status>k__BackingField").value = okVal; L("status set"); }
                    try { resp.field("<Id>k__BackingField").value = 1; } catch (e) { }
                    try { resp.field("<ElapsedTimeMS>k__BackingField").value = 1000; } catch (e) { }
                  } catch (e) { L("status err " + e); }
                }
                iv.invokeRaw(cb, resp ? resp : ptr(0));
                L("cb ok");
              } catch (e) { L("cb err " + e); }
            };
            L("ad skip hooked");
          } else {
            L("AdPlacementsManager not found");
          }
        } catch (e) { L("ad err " + e); }
        L("ready");
      } catch (e) { L("fatal " + e); }
    });
  }

  var mod = null;
  try { mod = Process.findModuleByName ? Process.findModuleByName("libil2cpp.so") : null; } catch (e) { }
  if (!mod) { try { mod = Process.getModuleByName("libil2cpp.so"); } catch (e) { } }
  if (mod) setImmediate(start);
  else {
    var obs = Process.attachModuleObserver({
      onAdded: function (m) {
        if (m.name !== "libil2cpp.so") return;
        try { obs.detach(); } catch (e) { }
        setImmediate(start);
      }
    });
  }
})();
