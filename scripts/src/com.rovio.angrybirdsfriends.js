// name: Angry Birds Friends
// url: https://play.google.com/store/apps/details?id=com.rovio.angrybirdsfriends
// author: SMFDrummer
// description: All-in-one trainer with an in-game floating panel (English, bottom-right corner). Features: unlimited items and boosters (9999, bird coins excluded), all slingshots unlocked, every purchase always affordable, 99 power-up uses per level, rewarded ads skipped and the reward granted instantly, score multiplier x1/x2/x5/x10 applied in real time, and an always-3-stars toggle.
// modified-at: 2/12/2026 16:08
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
          inv.methods.filter(function (m) { return m.name === "GetItemAmount" && m.parameterCount === 1; }).forEach(function (m) {
            m.implementation = function (a) {
              var o = 0; try { o = m.invokeRaw(this, a); } catch (e) { }
              var id = ""; try { id = a.content; } catch (e) { }
              if (/VirtualCurrency/i.test(id)) return o;
              return 9999;
            };
          });
          try { var sl = inv.method("GetSlingBySlingshotModel", 1); sl.implementation = function (a) { return true; }; } catch (e) { }
          try { var ca = inv.method("CanAfford", 1); ca.implementation = function (a) { return true; }; } catch (e) { }
          L("inventory hooked");
        }

        if (pm) {
          try { var h = pm.method("HasUsedMaxAmountOfPowerupDuringLevel", 1); h.implementation = function (a) { return false; }; } catch (e) { }
          try { var u = pm.method("get_UsedPowerupCount", 0); u.implementation = function () { return 0; }; } catch (e) { }
        }
        if (pa) { try { var al = pa.method("IsPowerupUseAllowedAtTheMoment", 1); al.implementation = function (a) { return true; }; } catch (e) { } }
        if (pb) { try { var cn = pb.method("SetUpUseLeftCounter", 1); cn.implementation = function (a) { return cn.invokeRaw(this, 99); }; } catch (e) { } }
        L("powerup hooked");

        if (adm) {
          try {
            var sv = adm.method("ShowVideoForReward", 3);
            sv.implementation = function (p, ok, fail) {
              try {
                var iv = ok.class.method("Invoke", 0);
                setTimeout(function () { try { iv.invokeRaw(ok); } catch (e) { } }, 80);
              } catch (e) { }
            };
            L("ads hooked");
          } catch (e) { }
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
