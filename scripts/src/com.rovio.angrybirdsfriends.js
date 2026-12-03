// name: Angry Birds Friends
// url: https://play.google.com/store/apps/details?id=com.rovio.angrybirdsfriends
// author: SMFDrummer
// description: All-in-one trainer with a floating panel (English, bottom-right). Unlimited free powerups for repeatable types (SuperSeed/BirdQuake/Wingman/TNT): usage is never recorded nor reported, so the inventory mismatch popup never fires and the counts do not drop. SlingScope and KingSling keep vanilla one-per-level behaviour and grey out after the free use. Inventory amounts are never overridden. Rewarded videos and interstitials are skipped, with callbacks dispatched on the Unity main thread via Beacon.InternalMonoBehaviour.AdvanceTime (the old setTimeout path deadlocked the game after an ad). Also: all slingshots unlocked, every purchase affordable, score multiplier x1/x2/x5/x10, always-3-stars.
// modified-at: 3/12/2026 9:05
// version: 1
(function () {
  var TAG = "[AngryBirdsFriends]";
  function L(s) { console.log(TAG + " " + s); }

  var cfg = { scoreMul: 1, stars3: false };
  function saveCfg() { L("cfg " + JSON.stringify(cfg)); }

  // ---------------- game hooks ----------------
  function hooks() {
    Il2Cpp.perform(function () {
      try {
        var img = Il2Cpp.domain.assembly("AngryBirdsFriends.Core").image;
        L("cfg " + JSON.stringify(cfg));

        var scoreCls = null, lvlCls = null, inv = null, pm = null, pa = null, pb = null, adm = null;
        img.classes.forEach(function (c) {
          var n = c.name || "";
          if (n === "Score" && !scoreCls) scoreCls = c;
          else if (n === "ScoreLevel" && !lvlCls) lvlCls = c;
          else if (n === "Inventory" && !inv) inv = c;
          else if (n === "PowerupModel" && !pm) pm = c;
          else if (n === "PowerupActivator" && !pa) pa = c;
          else if (n === "PowerupButton" && !pb) pb = c;
          else if (n === "AdManager" && !adm) adm = c;
        });

        if (scoreCls) {
          try {
            var gm = scoreCls.method("GetMultipliedScore", 2);
            gm.implementation = function (a, b) {
              var o = 0; try { o = gm.invokeRaw(NULL, a, b); } catch (e) { return 0; }
              return cfg.scoreMul > 1 ? Math.round(o * cfg.scoreMul) : o;
            };
          } catch (e) { }
          try {
            var cs2 = scoreCls.method("CalculateScore", 4);
            cs2.implementation = function (a, b, c2, d) {
              var o = 0; try { o = cs2.invokeRaw(NULL, a, b, c2, d); } catch (e) { return 0; }
              return cfg.scoreMul > 1 ? o * cfg.scoreMul : o;
            };
            L("score hooked");
          } catch (e) { L("calc err " + e); }
          try {
            if (lvlCls && lvlCls.isEnum) {
              var gold = null;
              lvlCls.fields.forEach(function (f) { if (f.isStatic && f.name === "Gold") { try { gold = f.value; } catch (e) { } } });
              if (gold !== null) {
                scoreCls.methods.filter(function (m) { return m.name === "GetScoreLevel" && m.parameterCount === 2; }).forEach(function (m) {
                  m.implementation = function (a, b) {
                    if (cfg.stars3) return gold;
                    return m.invokeRaw(NULL, a, b);
                  };
                });
                L("stars hooked");
              }
            }
          } catch (e) { }
        }

        if (inv) {
          // GetItemAmount is deliberately NOT hooked: the game rebuilds its
          // inventory snapshot from it when saving/syncing, so overriding it
          // writes bogus amounts back to the server (this emptied the account
          // once). Amounts always come from the game itself.
          try { var sl = inv.method("GetSlingBySlingshotModel", 1); sl.implementation = function (a) { return true; }; } catch (e) { }
          try { var ca = inv.method("CanAfford", 1); ca.implementation = function (a) { return true; }; } catch (e) { }
          L("inventory hooked (amounts untouched)");
        }

        if (pm) {
          try {
            var h = pm.method("HasUsedMaxAmountOfPowerupDuringLevel", 1);
            h.implementation = function (a) {
              var nm = ""; try { nm = "" + a; } catch (e) { }
              if (/Sling/i.test(nm)) return h.invokeRaw(this, a);
              return false;
            };
          } catch (e) { }
        }
        if (pa) {
          try {
            var al = pa.method("IsPowerupUseAllowedAtTheMoment", 1);
            al.implementation = function (a) {
              var nm = ""; try { nm = "" + a; } catch (e) { }
              if (/Sling/i.test(nm)) return al.invokeRaw(this, a);
              return true;
            };
          } catch (e) { }
        }

        // ---- powerups stay local: never record usage, never report it ----
        // The inventory-mismatch popup ("Error 2985537113") comes from the server
        // rejecting a PowerupRequest: the client reports "used TNT x1" while the
        // cloud inventory has none left. MarkPowerupAsUsed feeds both the local
        // counter and the reported usage list, so making it a no-op keeps the
        // powerup purely local (effect still happens in DoUsePowerup) and the
        // server never receives a usage it cannot match.
        if (pm) {
          try {
            pm.methods.filter(function (m) { return m.name === "MarkPowerupAsUsed" && m.parameterCount === 1; })
              .forEach(function (m) {
                m.implementation = function (id) {
                  var nm = ""; try { nm = "" + id; } catch (e) { }
                  if (/Sling/i.test(nm)) return m.invokeRaw(this, id);   // vanilla: let the game grey it out
                  L("MarkPowerupAsUsed skipped " + nm);
                };
              });
            L("powerup usage kept local");
          } catch (e) { L("mark hook err " + e); }
          try {
            pm.methods.filter(function (m) { return m.name === "CanUsePowerup" && m.parameterCount === 1; })
              .forEach(function (m) {
                m.implementation = function (id) {
                  var nm = ""; try { nm = "" + id; } catch (e) { }
                  if (/Sling/i.test(nm)) return m.invokeRaw(this, id);
                  return true;
                };
              });
            L("CanUsePowerup always true");
          } catch (e) { L("canuse hook err " + e); }
          try {
            pm.methods.filter(function (m) { return m.name === "IsFreePowerup" && m.parameterCount === 1; })
              .forEach(function (m) { m.implementation = function () { return true; }; });
            pm.methods.filter(function (m) { return m.name === "CanUsePowerupForFree" && m.parameterCount === 1; })
              .forEach(function (m) { m.implementation = function () { return true; }; });
            L("free powerup hooks on");
          } catch (e) { L("free hook err " + e); }
        }
        if (pa) {
          try {
            var he = pa.method("HandleErrorAsync", 3);
            he.implementation = function (req, err, ct) {
              var n = ""; try { n = err.class.name; } catch (e) { }
              L("powerup request error " + n);
              return he.invokeRaw(this, req, err, ct);
            };
            L("error logger on");
          } catch (e) { L("err hook err " + e); }
        }
        L("powerup hooked");

        // ---- ad handling -------------------------------------------------
        // A callback handed to the game must run on the Unity main thread and
        // after the calling frame has unwound, otherwise the ad state machine
        // deadlocks and the game freezes once an ad would have closed.
        // Beacon.InternalMonoBehaviour.AdvanceTime drives the ad event queue
        // once per frame, so it is used as the main-thread dispatcher.
        var queue = [];
        function flush() {
          if (!queue.length) return;
          var item = queue.shift();
          L("ad " + item.tag + " firing on main thread");
          try { item.call(); L("ad " + item.tag + " fired"); } catch (e) { L("cb err " + e); }
          try { if (item.free) item.free(); } catch (e) { }
        }
        var dispatcher = "";
        try {
          var cands = [];
          var imgs = [];
          try { imgs.push(img); } catch (e) { }
          try {
            Il2Cpp.domain.assemblies.forEach(function (a) {
              try { var i2 = a.image; if (i2 && imgs.indexOf(i2) < 0) imgs.push(i2); } catch (e) { }
            });
          } catch (e) { }
          L("scan images=" + imgs.length);
          var scan = function (c) {
            var ns = "" + (c.namespace || "");
            var cn = "" + (c.name || "");
            try {
              c.methods.forEach(function (m) {
                if (m.name === "AdvanceTime" && m.parameterCount === 1) cands.push({ c: c, m: m, ns: ns, cn: cn });
              });
            } catch (e) { }
          };
          imgs.forEach(function (i3) { try { i3.classes.forEach(scan); } catch (e) { } });
          var pick = null;
          for (var ci = 0; ci < cands.length; ci++) {
            L("dispatcher candidate " + cands[ci].ns + "." + cands[ci].cn + ".AdvanceTime");
          }
          for (var cj = 0; cj < cands.length && !pick; cj++) {
            if (cands[cj].cn.indexOf("InternalMonoBehaviour") >= 0) pick = cands[cj];
          }
          for (var ck = 0; ck < cands.length && !pick; ck++) {
            if (cands[ck].ns.indexOf("Beacon") >= 0) pick = cands[ck];
          }
          if (!pick && cands.length) pick = cands[0];
          if (pick) {
            var at = pick.m;
            var owner = pick.ns + "." + pick.cn;
            at.implementation = function (t) {
              var r = null;
              try { r = at.invokeRaw(this, t); } catch (e) { }
              try { flush(); } catch (e) { }
              return r;
            };
            dispatcher = owner;
          }
        } catch (e) { L("dispatcher err " + e); }
        L("dispatcher=" + (dispatcher || "none"));

        function enqueue(action, tag, delayFrames) {
          if (!action || action.isNull()) return;
          var inv = null;
          try { inv = action.class.method("Invoke", 0); } catch (e) { L("inv err " + e); return; }
          // Keep the delegate alive until it has been invoked: ref() hands out a
          // GCHandle that pins the object, and the handle is freed after the call.
          var handle = null;
          try { handle = action.ref(true); } catch (e) { L("ref err " + e); }
          var item = { tag: tag, call: function () { try { inv.invokeRaw(action); } catch (e) { L("invoke err " + e); } } };
          if (handle) item.free = function () { try { handle.free(); } catch (e) { } };
          L("ad " + tag + " queued");
          if (dispatcher) {
            queue.push(item);
          } else {
            L("no dispatcher, invoking inline");
            try { item.call(); if (item.free) item.free(); } catch (e) { }
          }
        }

        if (adm) {
          try {
            var sv = adm.method("ShowVideoForReward", 3);
            sv.implementation = function (p, ok, fail) {
              var pl = ""; try { pl = "" + p; } catch (e) { }
              L("ShowVideoForReward " + pl);
              enqueue(ok, "reward");
            };
            L("rewarded hooked");
          } catch (e) { L("rewarded hook err " + e); }
          try {
            var si = adm.method("ShowInterstitialIfReady", 2);
            si.implementation = function (p, onClose) {
              var pl = ""; try { pl = "" + p; } catch (e) { }
              L("ShowInterstitialIfReady " + pl);
              enqueue(onClose, "interstitial-close");
            };
            L("interstitial hooked");
          } catch (e) { L("interstitial hook err " + e); }
        }
        L("hooks ready");
      } catch (e) { L("hook fatal " + e); }
    });
  }

  // ---------------- android overlay ----------------
  var ui = { built: false, header: null, panel: null, mulLabel: null, starLabel: null };

  function js(s) { return Java.use("java.lang.String").$new(s); }

  function refreshUI() {
    try { if (ui.mulLabel) ui.mulLabel.setText(js("Score x" + cfg.scoreMul)); } catch (e) { }
    try { if (ui.starLabel) ui.starLabel.setText(js("3 stars: " + (cfg.stars3 ? "ON" : "OFF"))); } catch (e) { }
  }

  function buildUI(act) {
    if (ui.built) return;
    ui.built = true;
    try {
      var LL = Java.use("android.widget.LinearLayout");
      var TV = Java.use("android.widget.TextView");
      var View = Java.use("android.view.View");

      var Click = Java.registerClass({
        name: "com.fkiab.Click",
        implements: [Java.use("android.view.View$OnClickListener")],
        methods: {
          onClick: function (v) {
            var tag = "" + v.getTag();
            if (tag === "tgl") {
              try { ui.panel.setVisibility(ui.panel.getVisibility() === 8 ? 0 : 8); } catch (e) { }
            } else if (tag === "m1") { cfg.scoreMul = 1; saveCfg(); refreshUI(); }
            else if (tag === "m2") { cfg.scoreMul = 2; saveCfg(); refreshUI(); }
            else if (tag === "m5") { cfg.scoreMul = 5; saveCfg(); refreshUI(); }
            else if (tag === "m10") { cfg.scoreMul = 10; saveCfg(); refreshUI(); }
            else if (tag === "s3") { cfg.stars3 = !cfg.stars3; saveCfg(); refreshUI(); }
            else if (tag === "cls") { try { ui.panel.setVisibility(8); } catch (e) { } }
          }
        }
      });

      var root = LL.$new(act);
      root.setOrientation(1);

      var header = TV.$new(act);
      header.setText(js("FKIAB ▾"));
      header.setTextColor(-1);
      header.setTextSize(16.0);
      header.setPadding(28, 14, 28, 14);
      header.setBackgroundColor(-872415232);
      header.setTag(js("tgl"));
      header.setOnClickListener(Click.$new());
      root.addView(header);
      ui.header = header;

      var panel = LL.$new(act);
      panel.setOrientation(1);
      panel.setBackgroundColor(-872415232);
      panel.setVisibility(8);

      var mulLabel = TV.$new(act);
      mulLabel.setTextColor(-1);
      mulLabel.setTextSize(14.0);
      mulLabel.setPadding(24, 8, 24, 4);
      panel.addView(mulLabel);
      ui.mulLabel = mulLabel;

      [["×1", "m1"], ["×2", "m2"], ["×5", "m5"], ["×10", "m10"]].forEach(function (pair) {
        var b = TV.$new(act);
        b.setText(js("  " + pair[0]));
        b.setTextColor(-16711936);
        b.setTextSize(15.0);
        b.setPadding(40, 10, 24, 10);
        b.setTag(js(pair[1]));
        b.setOnClickListener(Click.$new());
        panel.addView(b);
      });

      var starLabel = TV.$new(act);
      starLabel.setTextColor(-1);
      starLabel.setTextSize(14.0);
      starLabel.setPadding(24, 12, 24, 4);
      panel.addView(starLabel);
      ui.starLabel = starLabel;

      var sb = TV.$new(act);
      sb.setText(js("  toggle on/off"));
      sb.setTextColor(-16711936);
      sb.setTextSize(15.0);
      sb.setPadding(40, 10, 24, 10);
      sb.setTag(js("s3"));
      sb.setOnClickListener(Click.$new());
      panel.addView(sb);

      var close = TV.$new(act);
      close.setText(js("  collapse"));
      close.setTextColor(-1711276033);
      close.setTextSize(15.0);
      close.setPadding(40, 10, 24, 10);
      close.setTag(js("cls"));
      close.setOnClickListener(Click.$new());
      panel.addView(close);

      root.addView(panel);
      ui.panel = panel;

      var LP = Java.use("android.widget.FrameLayout$LayoutParams");
      var lp = LP.$new(-2, -2, 0x800055);
      act.addContentView(root, lp);
      refreshUI();
      L("overlay built");
    } catch (e) { L("overlay err " + e); }
  }

  function overlay() {
    Java.perform(function () {
      try {
        var Instr = Java.use("android.app.Instrumentation");
        Instr.callActivityOnResume.implementation = function (activity) {
          var r = this.callActivityOnResume(activity);
          try { buildUI(activity); } catch (e) { L("build err " + e); }
          return r;
        };
        Instr.callActivityOnCreate.overload("android.app.Activity", "android.os.Bundle").implementation = function (activity, bundle) {
          var r2 = this.callActivityOnCreate(activity, bundle);
          try { buildUI(activity); } catch (e) { }
          return r2;
        };
        L("overlay hooked");
      } catch (e) { L("overlay hook err " + e); }
    });
  }

  overlay();

  var mod = null;
  try { mod = Process.findModuleByName ? Process.findModuleByName("libil2cpp.so") : null; } catch (e) { }
  if (!mod) { try { mod = Process.getModuleByName("libil2cpp.so"); } catch (e) { } }
  if (mod) setImmediate(hooks);
  else {
    var obs = Process.attachModuleObserver({
      onAdded: function (m) {
        if (m.name !== "libil2cpp.so") return;
        try { obs.detach(); } catch (e) { }
        setImmediate(hooks);
      }
    });
  }
})();