// name: Subway City
// url: https://play.google.com/store/apps/details?id=com.sybogames.subway.surfers.game
// author: SMFDrummer
// description: In-app purchase unlock plus ad-free rewards. Paid items are granted by forcing SYBO.IAP purchase results to Success. Every "watch an ad for a reward" flow is short-circuited: AdServiceV2.RequestRewardedVideoAdAsync is answered with a freshly built, GC-pinned completed Task<bool>, AdServiceV2.PlayRewardedAd likewise, and AbstractRewardedAd.Play/PresentAd (base class plus all 4 SDK overrides) are intercepted so no video is ever shown and the game grants its own reward. Two rules that matter: always build a new TaskCompletionSource and pin it with Il2Cpp.gc.handleNew (a cached Task gets collected and crashes with SEGV on a UTF-16 address), and never let the fake success reach a null ad object.
// modified-at: 5/12/2026 21:43
// version: 1
(function () {
  var P = "/sdcard/Android/data/com.sybogames.subway.surfers.game/files/fkiab.log";
  var log = [];
  function w() { try { File.writeAllText(P, log.join("\n")); } catch (e) { } }
  function L(s) { log.push(s); if (log.length > 300) log.shift(); w(); }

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
                  L(tag + " IN");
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
                  L(tag + " OUT");
                  return r;
                };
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

            // ---------------- rewarded ads: grant the reward without playing ----------------
            // AbstractRewardedAd keeps the placement it was built with in the
            // "_placement" field, and PresentAd() is the last step before the ad
            // UI appears. Skipping PresentAd and calling OnRewardedAdSuccess with
            // that placement runs the game's own reward path (RewardAdListener),
            // so the player gets the reward and never sees the video.
            try {
              var adsImg = findImage("SYBO.Ads.RewardedAd.AbstractRewardedAd");
              if (!adsImg) { L("ad skip: base class not found"); }
              else {
                var baseAd = adsImg.class("SYBO.Ads.RewardedAd.AbstractRewardedAd");
                var onSuccess = baseAd.method("OnRewardedAdSuccess", 1);
                var onClosed = baseAd.method("OnRewardedAdClosed", 0);

                // Collect PresentAd() from the base class and from every subclass
                // in every assembly, since the real implementations live outside
                // the SYBO.Ads image.
                var presentMethods = [];
                var collectPresent = function (img) {
                  img.classes.forEach(function (c) {
                    var isAd = false;
                    try {
                      var cur = c;
                      for (var d = 0; d < 6 && cur; d++) {
                        if (("" + cur.name) === "AbstractRewardedAd") { isAd = true; break; }
                        cur = cur.parent;
                      }
                    } catch (e) { }
                    if (!isAd) return;
                    try {
                      c.methods.forEach(function (m) {
                        if (m.name === "PresentAd" && m.parameterCount === 0) presentMethods.push(m);
                      });
                    } catch (e) { }
                  });
                };
                try { collectPresent(adsImg); } catch (e) { }
                try {
                  Il2Cpp.domain.assemblies.forEach(function (a) {
                    try { var i2 = a.image; if (i2 && i2 !== adsImg) collectPresent(i2); } catch (e) { }
                  });
                } catch (e) { }

                // Play() is the entry point: grant there so the reward works even
                // when no video is cached, then return true so the caller believes
                // the ad ran.
                var playMethods = [];
                var collectPlay = function (img) {
                  img.classes.forEach(function (c) {
                    var isAd = false;
                    try {
                      var cur = c;
                      for (var d = 0; d < 6 && cur; d++) {
                        if (("" + cur.name) === "AbstractRewardedAd") { isAd = true; break; }
                        cur = cur.parent;
                      }
                    } catch (e) { }
                    if (!isAd) return;
                    try {
                      c.methods.forEach(function (m) {
                        if (m.name === "Play" && m.parameterCount === 0) playMethods.push(m);
                      });
                    } catch (e) { }
                  });
                };
                try { collectPlay(adsImg); } catch (e) { }
                try {
                  Il2Cpp.domain.assemblies.forEach(function (a) {
                    try { var i3 = a.image; if (i3 && i3 !== adsImg) collectPlay(i3); } catch (e) { }
                  });
                } catch (e) { }

                // The game subscribes its reward listener *after* Play() returns,
                // so notifying synchronously is lost and the spinner hangs forever.
                // Return true now, fire the reward shortly after on a later tick.
                playMethods.forEach(function (playAd) {
                  playAd.implementation = function () {
                    var name = ""; try { name = "" + this.field("placementName").value; } catch (e) { }
                    var ad = this;
                    L("ad Play skipped, placement=" + name);
                    setTimeout(function () {
                      var placement = null;
                      try { placement = ad.field("_placement").value; } catch (e) { L("no placement " + e); }
                      // 1) let the ad object do its own bookkeeping (status, stopwatch)
                      try { onSuccess.invokeRaw(ad, placement); L("OnRewardedAdSuccess ok"); }
                      catch (e) { L("OnRewardedAdSuccess failed " + e); }
                      // 2) OnRewardedAdSuccess does NOT notify the listener, so fire
                      //    the game-side callback ourselves with Status=Success.
                      try {
                        var listener = ad.field("_listener").value;
                        L("listener class=" + listener.class.name);
                        var statusEnumCls = adsImg.class("SYBO.Ads.RewardedAd.RewardedAdStatus");
                        var successStatus = null;
                        statusEnumCls.fields.forEach(function (f) {
                          if (f.isStatic && f.name === "Success") successStatus = f.value;
                        });
                        var closedCb = listener.class.method("OnRewardedAdClosed", 2);
                        closedCb.invokeRaw(listener, successStatus, placement);
                        L("listener notified with Success");
                      } catch (e) { L("listener notify failed " + e); }
                    }, 150);
                    return true;
                  };
                });
                L("ad skip installed on " + playMethods.length + " Play method(s)");

                try {
                  // RewardAdListener has an empty namespace, so look it up by name.
                  var listenerCls = null;
                  Il2Cpp.domain.assemblies.forEach(function (a) {
                    if (listenerCls) return;
                    try {
                      a.image.classes.forEach(function (c) {
                        if (!listenerCls && ("" + c.name) === "RewardAdListener") listenerCls = c;
                      });
                    } catch (e) { }
                  });
                  if (listenerCls) {
                    var closed = listenerCls.method("OnRewardedAdClosed", 2);
                    closed.implementation = function (status, placement) {
                      var info = ""; try { info = " status=" + status; } catch (e) { }
                      L("RewardAdListener.OnRewardedAdClosed" + info);
                      return closed.invokeRaw(this, status, placement);
                    };
                    var failure = listenerCls.method("OnRewardedAdWatchFailure", 0);
                    failure.implementation = function () {
                      L("RewardAdListener.OnRewardedAdWatchFailure");
                      return failure.invokeRaw(this);
                    };
                    L("reward listener instrumented");
                  } else { L("RewardAdListener not found"); }
                } catch (e) { L("listener hook failed " + e); }

                presentMethods.forEach(function (presentAd) {
                  presentAd.implementation = function () {
                    var placementName = ""; try { placementName = "" + this.field("placementName").value; } catch (e) { }
                    L("ad skipped for placement=" + placementName);
                    var placement = null;
                    try { placement = this.field("_placement").value; } catch (e) { L("no _placement " + e); }
                    try {
                      onSuccess.invokeRaw(this, placement);
                      L("reward granted");
                      return;
                    } catch (e) { L("OnRewardedAdSuccess failed " + e); }
                    try { onClosed.invokeRaw(this); L("closed only"); } catch (e) { }
                  };
                });
                L("ad skip installed on " + presentMethods.length + " PresentAd method(s)");
              }
            } catch (e) { L("ad skip fatal " + e); }

            // ---------------- skip the whole ad request, not just Play() ----------------
            // When no video is filled, the game hangs in RequestRewardedAd before it
            // ever calls Play(). PlayRewardedAd(placement, ct) -> Task<bool> is the
            // outermost seam: return an already-completed true and the caller takes
            // the "user watched the video" branch, granting its own reward.
            // Every call builds a fresh Task<bool> and pins both the source and the
            // task with a real GC handle. Reusing a cached instance crashed with
            // SEGV on a UTF-16 address: the managed object had been collected while
            // the JS side still held a raw pointer to it.
            var pinnedHandles = [];
            function keepAlive(obj) {
              try { if (Il2Cpp.gc && Il2Cpp.gc.handleNew) pinnedHandles.push(Il2Cpp.gc.handleNew(obj)); } catch (e) { }
            }
            function makeCompletedBooleanTask() {
              try {
                var boolCls = Il2Cpp.corlib.class("System.Boolean");
                var tcsCls = Il2Cpp.corlib.class("System.Threading.Tasks.TaskCompletionSource`1").inflate(boolCls);
                var tcs = tcsCls.alloc();
                try { tcsCls.method(".ctor", 0).invoke(tcs); } catch (e) { tcs.method(".ctor", 0).invoke(); }
                keepAlive(tcs);
                tcs.method("SetResult", 1).invoke(true);
                var completed = tcs.method("get_Task", 0).invoke();
                keepAlive(completed);
                L("fresh completed Task<bool> built");
                return completed;
              } catch (e) {
                L("completed Task<bool> failed: " + e);
                return null;
              }
            }

            try {
              var svcImg = findImage("SYBO.Subway2.AdServiceV2");
              if (svcImg) {
                var svc = svcImg.class("SYBO.Subway2.AdServiceV2");
                try {
                  var playRewardedAd = svc.method("PlayRewardedAd", 2);
                  playRewardedAd.implementation = function (placementId, cancellationToken) {
                    L("PlayRewardedAd short-circuited: " + ("" + placementId));
                    var completed = makeCompletedBooleanTask();
                    if (completed) return completed;
                    return playRewardedAd.invokeRaw(this, placementId, cancellationToken);
                  };
                  L("PlayRewardedAd hooked");
                } catch (e) { L("PlayRewardedAd hook failed " + e); }
                // Request first, play second: the request has to answer true or the
                // caller never reaches PlayRewardedAd. Each answer is a freshly
                // built, GC-pinned Task<bool>.
                try {
                  var requestRewarded = svc.method("RequestRewardedVideoAdAsync", 2);
                  requestRewarded.implementation = function (adContext, cancellationToken) {
                    L("RequestRewardedVideoAdAsync short-circuited");
                    var completed = makeCompletedBooleanTask();
                    if (completed) return completed;
                    return requestRewarded.invokeRaw(this, adContext, cancellationToken);
                  };
                  L("RequestRewardedVideoAdAsync hooked");
                } catch (e) { L("RequestRewardedVideoAdAsync hook failed " + e); }
              } else { L("AdServiceV2 not found"); }
            } catch (e) { L("ad service hook fatal " + e); }

            L("TRACE READY");
          } catch (e) { L("FATAL " + e); }
        });
      });
    }
  });
})();