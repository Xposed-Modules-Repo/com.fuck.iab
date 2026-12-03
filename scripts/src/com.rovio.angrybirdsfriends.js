// name: Angry Birds Friends
// url: https://play.google.com/store/apps/details?id=com.rovio.angrybirdsfriends
// author: SMFDrummer
// description: All-in-one trainer with a floating panel (English, bottom-right corner). Unlimited free powerups for repeatable types (SuperSeed/BirdQuake/Wingman/TNT): their usage is never recorded nor reported, so the inventory-mismatch popup never fires and the counts do not drop. SlingScope and KingSling keep the vanilla one-per-level behaviour and grey out after the free use. Inventory amounts are never overridden. Rewarded videos and interstitials are skipped, with the callbacks dispatched on the Unity main thread through Beacon.InternalMonoBehaviour.AdvanceTime (a JS timer there used to deadlock the game after an ad). Also: all slingshots unlocked, every purchase affordable, score multiplier x1/x2/x5/x10, always-3-stars.
// modified-at: 3/12/2026 9:52
// version: 1
//
// ---------------------------------------------------------------------------
// Maintainer notes
// ---------------------------------------------------------------------------
// The game is Unity + IL2CPP, so every hook below targets a managed method of
// AngryBirdsFriends.Core. Three rules were learned the hard way and must stay:
//
//  1. Never hook Inventory.GetItemAmount. The game rebuilds its inventory
//     snapshot from that value when saving/syncing, so returning a fake number
//     writes it back to the server (it once made the whole account look empty
//     until the next login re-synced).
//  2. "Free powerup" means "never recorded". PowerupModel.MarkPowerupAsUsed
//     feeds both the per-level counter and the usage report, so a no-op keeps
//     the effect local. The button layer (PowerupButton.Disable / HasUsesLeft /
//     HasAnyInWallet / PowerupButtons.DisableButtons / SetUpUseLeftCounter)
//     must never be touched, otherwise no powerup ever greys out again.
//  3. Ad callbacks handed to the game must run on the Unity main thread and
//     after the calling frame, otherwise the ad state machine deadlocks.
//     Beacon.InternalMonoBehaviour.AdvanceTime ticks once per frame and is used
//     as that dispatcher.
// ---------------------------------------------------------------------------
(function () {
  // ---------------- logging / settings ----------------
  var TAG = "[AngryBirdsFriends]";

  function logLine(message) { console.log(TAG + " " + message); }

  var MULTIPLIER_MIN = 1;
  var MULTIPLIER_MAX = 10;

  var settings = { scoreMultiplier: 1, alwaysThreeStars: false };

  function saveSettings() { logLine("settings " + JSON.stringify(settings)); }

  // ---------------- game hooks (IL2CPP) ----------------
  function installGameHooks() {
    Il2Cpp.perform(function () {
      try {
        var gameImage = Il2Cpp.domain.assembly("AngryBirdsFriends.Core").image;
        logLine("settings " + JSON.stringify(settings));

        // Resolve the classes once; the game has no stable namespaces for these.
        var scoreClass = null;
        var scoreLevelEnumClass = null;
        var inventoryClass = null;
        var powerupModelClass = null;
        var powerupActivatorClass = null;
        var adManagerClass = null;

        gameImage.classes.forEach(function (gameClass) {
          var className = gameClass.name || "";
          if (className === "Score" && !scoreClass) scoreClass = gameClass;
          else if (className === "ScoreLevel" && !scoreLevelEnumClass) scoreLevelEnumClass = gameClass;
          else if (className === "Inventory" && !inventoryClass) inventoryClass = gameClass;
          else if (className === "PowerupModel" && !powerupModelClass) powerupModelClass = gameClass;
          else if (className === "PowerupActivator" && !powerupActivatorClass) powerupActivatorClass = gameClass;
          else if (className === "AdManager" && !adManagerClass) adManagerClass = gameClass;
        });

        // ---- score multiplier + always-three-stars ----
        if (scoreClass) {
          try {
            var getMultipliedScoreMethod = scoreClass.method("GetMultipliedScore", 2);
            getMultipliedScoreMethod.implementation = function (level, bird) {
              var originalScore = 0;
              try { originalScore = getMultipliedScoreMethod.invokeRaw(NULL, level, bird); }
              catch (e) { return 0; }
              return settings.scoreMultiplier > 1 ? Math.round(originalScore * settings.scoreMultiplier) : originalScore;
            };
          } catch (e) { }

          try {
            var calculateScoreMethod = scoreClass.method("CalculateScore", 4);
            calculateScoreMethod.implementation = function (arg0, arg1, arg2, arg3) {
              var originalScore = 0;
              try { originalScore = calculateScoreMethod.invokeRaw(NULL, arg0, arg1, arg2, arg3); }
              catch (e) { return 0; }
              return settings.scoreMultiplier > 1 ? originalScore * settings.scoreMultiplier : originalScore;
            };
            logLine("score multiplier hooked");
          } catch (e) { logLine("score multiplier hook failed " + e); }

          try {
            if (scoreLevelEnumClass && scoreLevelEnumClass.isEnum) {
              var goldLevel = null;
              scoreLevelEnumClass.fields.forEach(function (enumField) {
                if (enumField.isStatic && enumField.name === "Gold") {
                  try { goldLevel = enumField.value; } catch (e) { }
                }
              });
              if (goldLevel !== null) {
                scoreClass.methods
                  .filter(function (m) { return m.name === "GetScoreLevel" && m.parameterCount === 2; })
                  .forEach(function (getScoreLevelMethod) {
                    getScoreLevelMethod.implementation = function (level, bird) {
                      if (settings.alwaysThreeStars) return goldLevel;
                      return getScoreLevelMethod.invokeRaw(NULL, level, bird);
                    };
                  });
                logLine("three stars hooked");
              }
            }
          } catch (e) { }
        }

        // ---- inventory: read-only helpers only ----
        // GetItemAmount is deliberately NOT hooked (see maintainer note 1).
        if (inventoryClass) {
          try {
            var getSlingMethod = inventoryClass.method("GetSlingBySlingshotModel", 1);
            getSlingMethod.implementation = function (slingModel) { return true; };
          } catch (e) { }
          try {
            var canAffordMethod = inventoryClass.method("CanAfford", 1);
            canAffordMethod.implementation = function (price) { return true; };
          } catch (e) { }
          logLine("inventory hooked (amounts untouched)");
        }

        // ---- powerups: local-only for repeatable types, vanilla for slings ----
        // SlingScope (aim helper) and KingSling are one-per-level by design, so
        // they are passed straight through and the game greys their button out.
        function isSlingPowerup(powerupId) {
          var name = ""; try { name = "" + powerupId; } catch (e) { }
          return /Sling/i.test(name);
        }

        if (powerupModelClass) {
          try {
            var hasUsedMaxMethod = powerupModelClass.method("HasUsedMaxAmountOfPowerupDuringLevel", 1);
            hasUsedMaxMethod.implementation = function (powerupId) {
              if (isSlingPowerup(powerupId)) return hasUsedMaxMethod.invokeRaw(this, powerupId);
              return false;
            };
          } catch (e) { }

          try {
            powerupModelClass.methods
              .filter(function (m) { return m.name === "MarkPowerupAsUsed" && m.parameterCount === 1; })
              .forEach(function (markPowerupAsUsedMethod) {
                markPowerupAsUsedMethod.implementation = function (powerupId) {
                  if (isSlingPowerup(powerupId)) return markPowerupAsUsedMethod.invokeRaw(this, powerupId);
                  logLine("powerup use not recorded: " + ("" + powerupId));
                };
              });
            logLine("powerup usage kept local");
          } catch (e) { logLine("MarkPowerupAsUsed hook failed " + e); }

          try {
            powerupModelClass.methods
              .filter(function (m) { return m.name === "CanUsePowerup" && m.parameterCount === 1; })
              .forEach(function (canUsePowerupMethod) {
                canUsePowerupMethod.implementation = function (powerupId) {
                  if (isSlingPowerup(powerupId)) return canUsePowerupMethod.invokeRaw(this, powerupId);
                  return true;
                };
              });
            logLine("CanUsePowerup forced true (non-sling)");
          } catch (e) { logLine("CanUsePowerup hook failed " + e); }

          try {
            powerupModelClass.methods
              .filter(function (m) { return m.name === "IsFreePowerup" && m.parameterCount === 1; })
              .forEach(function (isFreePowerupMethod) {
                isFreePowerupMethod.implementation = function (powerupId) { return true; };
              });
            powerupModelClass.methods
              .filter(function (m) { return m.name === "CanUsePowerupForFree" && m.parameterCount === 1; })
              .forEach(function (canUseForFreeMethod) {
                canUseForFreeMethod.implementation = function (powerupId) { return true; };
              });
            logLine("free powerup flags forced");
          } catch (e) { logLine("free powerup hook failed " + e); }
        }

        if (powerupActivatorClass) {
          try {
            var isUseAllowedMethod = powerupActivatorClass.method("IsPowerupUseAllowedAtTheMoment", 1);
            isUseAllowedMethod.implementation = function (powerupId) {
              if (isSlingPowerup(powerupId)) return isUseAllowedMethod.invokeRaw(this, powerupId);
              return true;
            };
          } catch (e) { }

          // Diagnostic only: never changes the flow, just names the error class.
          try {
            var handleErrorMethod = powerupActivatorClass.method("HandleErrorAsync", 3);
            handleErrorMethod.implementation = function (powerupRequest, errorData, cancellationToken) {
              var errorClassName = ""; try { errorClassName = errorData.class.name; } catch (e) { }
              logLine("powerup request error: " + errorClassName);
              return handleErrorMethod.invokeRaw(this, powerupRequest, errorData, cancellationToken);
            };
            logLine("powerup error logger hooked");
          } catch (e) { logLine("HandleErrorAsync hook failed " + e); }
        }

        // ---- ads: skip them, but hand the callbacks back on the game thread ----
        // Beacon.InternalMonoBehaviour.AdvanceTime ticks once per frame on the
        // Unity main thread, so queued callbacks are flushed there.
        var callbackQueue = [];

        function flushCallbackQueue() {
          if (!callbackQueue.length) return;
          var queuedCallback = callbackQueue.shift();
          logLine("ad callback " + queuedCallback.label + " firing");
          try { queuedCallback.invoke(); logLine("ad callback " + queuedCallback.label + " done"); }
          catch (e) { logLine("ad callback failed " + e); }
          try { if (queuedCallback.releaseHandle) queuedCallback.releaseHandle(); } catch (e) { }
        }

        var dispatcherOwner = "";

        try {
          var images = [];
          try { images.push(gameImage); } catch (e) { }
          try {
            Il2Cpp.domain.assemblies.forEach(function (assembly) {
              try {
                var assemblyImage = assembly.image;
                if (assemblyImage && images.indexOf(assemblyImage) < 0) images.push(assemblyImage);
              } catch (e) { }
            });
          } catch (e) { }
          logLine("scanning " + images.length + " assemblies for AdvanceTime");

          var candidates = [];
          var scanImage = function (image) {
            image.classes.forEach(function (gameClass) {
              var namespace = "" + (gameClass.namespace || "");
              var className = "" + (gameClass.name || "");
              try {
                gameClass.methods.forEach(function (method) {
                  if (method.name === "AdvanceTime" && method.parameterCount === 1) {
                    candidates.push({ method: method, namespace: namespace, className: className });
                  }
                });
              } catch (e) { }
            });
          };
          images.forEach(function (image) { try { scanImage(image); } catch (e) { } });

          candidates.forEach(function (candidate) {
            logLine("AdvanceTime candidate " + candidate.namespace + "." + candidate.className);
          });

          var chosenCandidate = null;
          candidates.forEach(function (candidate) {
            if (!chosenCandidate && candidate.className.indexOf("InternalMonoBehaviour") >= 0) chosenCandidate = candidate;
          });
          candidates.forEach(function (candidate) {
            if (!chosenCandidate && candidate.namespace.indexOf("Beacon") >= 0) chosenCandidate = candidate;
          });
          if (!chosenCandidate && candidates.length) chosenCandidate = candidates[0];

          if (chosenCandidate) {
            var advanceTimeMethod = chosenCandidate.method;
            advanceTimeMethod.implementation = function (deltaTime) {
              var originalResult = null;
              try { originalResult = advanceTimeMethod.invokeRaw(this, deltaTime); } catch (e) { }
              try { flushCallbackQueue(); } catch (e) { }
              return originalResult;
            };
            dispatcherOwner = chosenCandidate.namespace + "." + chosenCandidate.className;
          }
        } catch (e) { logLine("dispatcher scan failed " + e); }
        logLine("dispatcher=" + (dispatcherOwner || "none"));

        // Queues a managed Action (a Unity delegate) to run on the next frame.
        function enqueueAdCallback(action, label) {
          if (!action || action.isNull()) return;

          var invokeMethod = null;
          try { invokeMethod = action.class.method("Invoke", 0); }
          catch (e) { logLine("delegate lookup failed " + e); return; }

          // Keep the delegate alive while it sits in the queue. ref() returns a
          // GCHandle that pins the object; the handle is freed once it has run.
          var gcHandle = null;
          try { gcHandle = action.ref(true); } catch (e) { logLine("delegate ref failed " + e); }

          var queuedCallback = {
            label: label,
            invoke: function () { try { invokeMethod.invokeRaw(action); } catch (e) { logLine("delegate invoke failed " + e); } }
          };
          if (gcHandle) {
            queuedCallback.releaseHandle = function () { try { gcHandle.free(); } catch (e) { } };
          }

          logLine("ad callback " + label + " queued");
          if (dispatcherOwner) {
            callbackQueue.push(queuedCallback);
          } else {
            logLine("no main-thread dispatcher, invoking inline");
            try { queuedCallback.invoke(); if (queuedCallback.releaseHandle) queuedCallback.releaseHandle(); } catch (e) { }
          }
        }

        if (adManagerClass) {
          try {
            var showVideoForRewardMethod = adManagerClass.method("ShowVideoForReward", 3);
            showVideoForRewardMethod.implementation = function (placement, onComplete, onFail) {
              logLine("ShowVideoForReward placement=" + ("" + placement));
              enqueueAdCallback(onComplete, "reward");
            };
            logLine("rewarded video hooked");
          } catch (e) { logLine("rewarded video hook failed " + e); }

          try {
            var showInterstitialMethod = adManagerClass.method("ShowInterstitialIfReady", 2);
            showInterstitialMethod.implementation = function (placement, onClose) {
              logLine("ShowInterstitialIfReady placement=" + ("" + placement));
              enqueueAdCallback(onClose, "interstitial closed");
            };
            logLine("interstitial hooked");
          } catch (e) { logLine("interstitial hook failed " + e); }
        }

        logLine("hooks ready");
      } catch (e) { logLine("hook installation failed " + e); }
    });
  }

  // ---------------- floating panel (Android views) ----------------
  var VIEW_VISIBLE = 0;
  var VIEW_GONE = 8;
  var WRAP_CONTENT = -2;
  // Gravity.BOTTOM | Gravity.END
  var GRAVITY_BOTTOM_END = 0x800055;

  var COLOR_WHITE = -1;              // 0xFFFFFFFF
  var COLOR_PANEL_BACKGROUND = -872415232; // 0xCC000000, translucent black
  var COLOR_ACCENT_GREEN = -16711936;      // 0xFF00FF00
  var COLOR_DIM_TEXT = -1711276033;        // 0x99FFFFFF

  var TEXT_SIZE_HEADER = 16.0;
  var TEXT_SIZE_SECTION_LABEL = 14.0;
  var TEXT_SIZE_ROW = 15.0;

  // View tags: each row carries its action as a tag, the click handler dispatches on it.
  var TAG_TOGGLE_PANEL = "toggle-panel";
  var TAG_SCORE_MULTIPLIER_PREFIX = "score-multiplier-";
  var TAG_TOGGLE_THREE_STARS = "toggle-three-stars";
  var TAG_COLLAPSE_PANEL = "collapse-panel";

  var panel = { built: false, header: null, body: null, multiplierLabel: null, starsLabel: null };

  function javaString(text) { return Java.use("java.lang.String").$new(text); }

  function refreshPanelLabels() {
    try {
      if (panel.multiplierLabel) panel.multiplierLabel.setText(javaString("Score x" + settings.scoreMultiplier));
    } catch (e) { }
    try {
      if (panel.starsLabel) panel.starsLabel.setText(javaString("3 stars: " + (settings.alwaysThreeStars ? "ON" : "OFF")));
    } catch (e) { }
  }

  function applyScoreMultiplier(value) {
    settings.scoreMultiplier = value;
    saveSettings();
    refreshPanelLabels();
  }

  function buildPanel(activity) {
    if (panel.built) return;
    panel.built = true;
    try {
      var LinearLayout = Java.use("android.widget.LinearLayout");
      var TextView = Java.use("android.widget.TextView");

      var ClickHandler = Java.registerClass({
        name: "com.fkiab.Click",
        implements: [Java.use("android.view.View$OnClickListener")],
        methods: {
          onClick: function (view) {
            var tag = "" + view.getTag();
            if (tag === TAG_TOGGLE_PANEL) {
              try { panel.body.setVisibility(panel.body.getVisibility() === VIEW_GONE ? VIEW_VISIBLE : VIEW_GONE); } catch (e) { }
            } else if (tag.indexOf(TAG_SCORE_MULTIPLIER_PREFIX) === 0) {
              applyScoreMultiplier(parseInt(tag.substring(TAG_SCORE_MULTIPLIER_PREFIX.length), 10));
            } else if (tag === TAG_TOGGLE_THREE_STARS) {
              settings.alwaysThreeStars = !settings.alwaysThreeStars;
              saveSettings();
              refreshPanelLabels();
            } else if (tag === TAG_COLLAPSE_PANEL) {
              try { panel.body.setVisibility(VIEW_GONE); } catch (e) { }
            }
          }
        }
      });

      var rootLayout = LinearLayout.$new(activity);
      rootLayout.setOrientation(1); // VERTICAL

      var headerView = TextView.$new(activity);
      headerView.setText(javaString("FKIAB ▾"));
      headerView.setTextColor(COLOR_WHITE);
      headerView.setTextSize(TEXT_SIZE_HEADER);
      headerView.setPadding(28, 14, 28, 14);
      headerView.setBackgroundColor(COLOR_PANEL_BACKGROUND);
      headerView.setTag(javaString(TAG_TOGGLE_PANEL));
      headerView.setOnClickListener(ClickHandler.$new());
      rootLayout.addView(headerView);
      panel.header = headerView;

      var bodyLayout = LinearLayout.$new(activity);
      bodyLayout.setOrientation(1);
      bodyLayout.setBackgroundColor(COLOR_PANEL_BACKGROUND);
      bodyLayout.setVisibility(VIEW_GONE);

      var multiplierLabel = TextView.$new(activity);
      multiplierLabel.setTextColor(COLOR_WHITE);
      multiplierLabel.setTextSize(TEXT_SIZE_SECTION_LABEL);
      multiplierLabel.setPadding(24, 8, 24, 4);
      bodyLayout.addView(multiplierLabel);
      panel.multiplierLabel = multiplierLabel;

      [1, 2, 5, 10].forEach(function (multiplier) {
        var multiplierRow = TextView.$new(activity);
        multiplierRow.setText(javaString("  ×" + multiplier));
        multiplierRow.setTextColor(COLOR_ACCENT_GREEN);
        multiplierRow.setTextSize(TEXT_SIZE_ROW);
        multiplierRow.setPadding(40, 10, 24, 10);
        multiplierRow.setTag(javaString(TAG_SCORE_MULTIPLIER_PREFIX + multiplier));
        multiplierRow.setOnClickListener(ClickHandler.$new());
        bodyLayout.addView(multiplierRow);
      });

      var starsLabel = TextView.$new(activity);
      starsLabel.setTextColor(COLOR_WHITE);
      starsLabel.setTextSize(TEXT_SIZE_SECTION_LABEL);
      starsLabel.setPadding(24, 12, 24, 4);
      bodyLayout.addView(starsLabel);
      panel.starsLabel = starsLabel;

      var starsToggleRow = TextView.$new(activity);
      starsToggleRow.setText(javaString("  toggle on/off"));
      starsToggleRow.setTextColor(COLOR_ACCENT_GREEN);
      starsToggleRow.setTextSize(TEXT_SIZE_ROW);
      starsToggleRow.setPadding(40, 10, 24, 10);
      starsToggleRow.setTag(javaString(TAG_TOGGLE_THREE_STARS));
      starsToggleRow.setOnClickListener(ClickHandler.$new());
      bodyLayout.addView(starsToggleRow);

      var collapseRow = TextView.$new(activity);
      collapseRow.setText(javaString("  collapse"));
      collapseRow.setTextColor(COLOR_DIM_TEXT);
      collapseRow.setTextSize(TEXT_SIZE_ROW);
      collapseRow.setPadding(40, 10, 24, 10);
      collapseRow.setTag(javaString(TAG_COLLAPSE_PANEL));
      collapseRow.setOnClickListener(ClickHandler.$new());
      bodyLayout.addView(collapseRow);

      rootLayout.addView(bodyLayout);
      panel.body = bodyLayout;

      var LayoutParams = Java.use("android.widget.FrameLayout$LayoutParams");
      var layoutParams = LayoutParams.$new(WRAP_CONTENT, WRAP_CONTENT, GRAVITY_BOTTOM_END);
      activity.addContentView(rootLayout, layoutParams);
      refreshPanelLabels();
      logLine("panel built");
    } catch (e) { logLine("panel build failed " + e); }
  }

  function installPanel() {
    Java.perform(function () {
      try {
        var Instrumentation = Java.use("android.app.Instrumentation");
        Instrumentation.callActivityOnResume.implementation = function (activity) {
          var result = this.callActivityOnResume(activity);
          try { buildPanel(activity); } catch (e) { logLine("panel attach failed " + e); }
          return result;
        };
        Instrumentation.callActivityOnCreate
          .overload("android.app.Activity", "android.os.Bundle")
          .implementation = function (activity, savedInstanceState) {
            var result = this.callActivityOnCreate(activity, savedInstanceState);
            try { buildPanel(activity); } catch (e) { }
            return result;
          };
        logLine("panel hooks installed");
      } catch (e) { logLine("panel hook failed " + e); }
    });
  }

  installPanel();

  // ---------------- wait for libil2cpp, then hook ----------------
  var il2cppModule = null;
  try { il2cppModule = Process.findModuleByName ? Process.findModuleByName("libil2cpp.so") : null; } catch (e) { }
  if (!il2cppModule) { try { il2cppModule = Process.getModuleByName("libil2cpp.so"); } catch (e) { } }

  if (il2cppModule) {
    setImmediate(installGameHooks);
  } else {
    var moduleObserver = Process.attachModuleObserver({
      onAdded: function (addedModule) {
        if (addedModule.name !== "libil2cpp.so") return;
        try { moduleObserver.detach(); } catch (e) { }
        setImmediate(installGameHooks);
      }
    });
  }
})();
