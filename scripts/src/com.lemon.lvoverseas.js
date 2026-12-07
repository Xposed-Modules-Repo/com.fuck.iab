// name: CapCut (Modded version)
// url: https://t.me/fkiab_group/2270
// author: staleroot
// description: Removes the BadShah Modz "expired" nag in the modded CapCut: it no longer opens a Telegram channel to force an update, closes itself, shows an expired dialog, or auto-opens the login page.
// modified-at: 7/12/2026 10:28
// version: 1
// CapCut (com.lemon.lvoverseas): BadShah Modz repack nags on expired mod.
// Root cause: the repack injects BadShahModz (libBadShahModz2.so is just a trampoline
// that RegisterNatives classesInit0 and runs the injected bytecode through CapCut's own
// vadvma/vcachecache interpreter, com.badshah.mod.ModController in classes17.dex). When
// assets/bhadva.json expire_date (2026-09-30) has passed, the check fires on activity
// lifecycle events and runs up to 3 side effects each time (nondeterministic lottery):
// ACTION_VIEW https://t.me/Badshahmodz (-> Telegram), Activity.finish() on the current
// activity (kills MainActivity at startup, and freshly opened picker/login activities
// during navigation = "taps do nothing"), and an "expired" AlertDialog (reshown on
// every resume/navigation). See D:/projects/capcut/report.md for evidence.
//
// Suppression strategy (all four, since which of them fire is a per-event lottery):
//   1) execStartActivity: swallow the nag intent whose data is the t.me/Badshahmodz URL.
//   2) Activity.finish: the mod always starts its nag intent immediately before calling
//      finish(), so swallow a finish within a short window after a blocked nag. CapCut's
//      own finishes (closing pickers/pages) never coincide with a just-blocked nag.
//   3) Dialog.show: after the original, walk the decor view; if any TextView text matches
//      the mod's known strings (bhadva.json), dismiss it. CapCut's own dialogs never
//      carry those texts and are left alone.
//   4) execStartActivity (same hooks as 1): swallow CapCut's login upsell
//      (LoginActivity component or snssdk3006://login data) so it never auto-opens.
(() => {
    globalThis.DONT_SEND_READY = true; // send("ready") only once our hooks are actually in place
    console.log("[capcut] script start");

    const nagUrl = /^https?:\/\/(www\.)?t\.me\/Badshahmodz\/?$/i;
    const loginUp = /\.lemon\.account\.view\.LoginActivity$/i;   // upsell component
    const loginData = /^snss+s?dk3006:\/\/login\/?$/i;          // upsell data URI
    const finishCorrMs = 1500; // the mod's finish() always runs right after its nag
    let lastNag = -1; // uptimeMillis of the last blocked nag

    function uptime() {
        return Java.use("android.os.SystemClock").uptimeMillis();
    }

    function modDialogText(text) {
        return /expir|badshahmodz|update this app/i.test(text);
    }

    // Walk the decor view of a shown dialog and collect short TextView texts.
    function dialogTexts(dialog) {
        try {
            const decor = Java.cast(dialog.getWindow().getDecorView(),
                Java.use("android.view.View"));
            const TextView = Java.use("android.widget.TextView");
            const ViewGroup = Java.use("android.view.ViewGroup");
            const texts = [];
            (function walk(v, depth) {
                if (v === null || depth > 25 || texts.length > 40) return;
                try {
                    const t = Java.cast(v, TextView).getText();
                    if (t !== null) {
                        const s = t.toString();
                        if (s && s.length < 300) texts.push(s);
                    }
                } catch (e) { /* not a TextView */ }
                try {
                    const group = Java.cast(v, ViewGroup);
                    for (let i = 0; i < group.getChildCount(); i++)
                        walk(group.getChildAt(i), depth + 1);
                } catch (e) { /* not a ViewGroup */ }
            })(decor, 0);
            return texts;
        } catch (e) {
            return [];
        }
    }

    function isModDialog(dialog) {
        const texts = dialogTexts(dialog);
        const isMod = texts.some(modDialogText);
        if (isMod) console.log("[capcut] dialog texts: " + JSON.stringify(texts.slice(0, 6)));
        return isMod;
    }

    Java.perform(function () {
        const Activity = Java.use("android.app.Activity");
        const Dialog = Java.use("android.app.Dialog");
        const Instrumentation = Java.use("android.app.Instrumentation");

        // 1) Swallow the t.me/Badshahmodz VIEW intent before Android resolves it.
        //    Guard: data non-null and matching the nag URL, so we never return null
        //    (no activity started) for CapCut's own intents.
        Instrumentation.execStartActivity.overloads.forEach(function (ov) {
            let dataIdx = -1;
            const ptypes = ov.argumentTypes;
            for (let i = 0; i < ptypes.length; i++)
                if (ptypes[i].className === "android.content.Intent") dataIdx = i;
            if (dataIdx === -1) return;
            ov.implementation = function () {
                const intent = arguments[dataIdx];
                if (intent !== null) {
                    const data = intent.getData();
                    if (data !== null && nagUrl.test(data.toString())) {
                        lastNag = uptime();
                        console.log("[capcut] Telegram channel nag blocked: " + data);
                        return null; // ActivityResult, unused by startActivity
                    }
                    // Login upsell: CapCut auto-opens its login page (component
                    // com.lemon.account.view.LoginActivity, or data snssdk3006://login)
                    // when logged out. The user asked for it not to open on its own;
                    // login is optional, so swallow it here. Deliberate taps on Login
                    // (from the Me tab) route through CapCut's own launcher and stay.
                    const comp = intent.getComponent();
                    if (comp !== null && loginUp.test(comp.getClassName())) {
                        console.log("[capcut] login upsell blocked (component): " + data);
                        return null;
                    }
                    if (data !== null && loginData.test(data.toString())) {
                        console.log("[capcut] login upsell blocked (data): " + data);
                        return null;
                    }
                }
                return ov.apply(this, arguments);
            };
            console.log("[capcut] hook execStartActivity(" +
                Array.prototype.map.call(ptypes, function (t) { return t.className; }).join(",") + ")");
        });

        // 2) Swallow the mod's quit (Activity.finish). The mod always fires its nag
        //    intent immediately before finishing the activity, and our nag hook runs
        //    first, so a finish within a short window after a blocked nag is the mod's
        //    quit. CapCut's own finishes (login flow, closing pickers) never coincide
        //    with a just-blocked nag and stay intact, at any point in the session.
        Activity.finish.overload().implementation = function () {
            if (lastNag !== -1 && uptime() - lastNag < finishCorrMs) {
                console.log("[capcut] swallow mod finish: " +
                    Java.cast(this, Activity).getClass().getName());
                return;
            }
            return Activity.finish.overload().apply(this, arguments);
        };

        // 3) Auto-dismiss the mod's expired dialog, identified by its known texts
        //    (bhadva.json strings). The same check catches the dialog when the mod
        //    re-shows it on MainActivity resumes. No blind fallback: CapCut's own
        //    dialogs must never be dismissed.
        Dialog.show.overload().implementation = function () {
            Dialog.show.overload().apply(this, arguments);
            const dlg = Java.cast(this, Dialog);
            if (isModDialog(dlg)) {
                console.log("[capcut] dismiss expired dialog: " + dlg.getClass().getName());
                dlg.dismiss();
            }
        };

        console.log("[capcut] hooks installed");
        send("ready"); // release Application.onCreate now that hooks are live
    });

    console.log("[capcut] script body done");
})();
