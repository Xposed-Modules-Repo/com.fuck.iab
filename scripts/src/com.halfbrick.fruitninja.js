// name: Fruit Ninja Classic
// url: https://play.google.com/store/apps/details?id=com.halfbrick.fruitninja
// author: you1mak
// description: Removes the Halfbrick+ subscription pop-up that blocks the game, And lets the game start and play offline
// modified-at: 26/12/2026 23:28
// version: 1
// tested: 3.39.6

const EDITS = [
    // --- Halfbrick+ ---
    { off: 0x2DBB350, val: 1, expected: "fe0f1df8f65701a9", name: "Subscription.IsGamePurchased" },
    { off: 0x2D5EC88, val: 1, expected: "fe0f1ef8f44f01a9", name: "halfbrickPlusSystem.IsGamePurchased" },
    { off: 0x2D67ACC, val: 1, expected: "fe57bea9f44f01a9", name: "CanPlayTheGame" },
    { off: 0x2D6AC4C, val: 0, expected: "ff4302d1fe2300f9", name: "OnPlacement" },

    // --- Offline mode ---
    { off: 0x1D09818, raw: "2f000014", expected: "e8050035", name: "StartupLogin.PrivacySkip" },
    { off: 0x1D098E0, raw: "1f2003d5", expected: "e8030034", name: "StartupLogin.WaitNop" },
    { off: 0x1D299C0, raw: "13000014", expected: "48f0ff34", name: "PlayFabAuth.DefaultSignInSkip" },
    { off: 0x1CB5220, val: 0, expected: "ff4301d1fe6701a9", name: "CheckForCloudSaveConflict" },
    { off: 0x2DC16BC, val: 0, expected: "fe4fbfa9f30300aa", name: "IsRefreshRequired" },
    { off: 0x2D60300, val: 1, expected: "087840f91f0100f1", name: "isSignedIn" },
    {
        off: 0x2DBB584,
        raw: "fe0f1ff8e1031faae98c3494fe0741f801008052e2031faaf89b3414",
        expected: "fe0f1ff8e80300aa001440f9a00000b401c14039e2031faafe0741f8",
        name: "ScreenProfileButton"
    },
    {
        off: 0x1E886E0,
        raw: "fe0f1ff8e1031faa92587194fe0741f801008052e2031faaa1677114",
        expected: "fe0f1cf8f85f01a9f65702a9f44f03a9b41f01f088227639f30300aa",
        name: "HBPlusInbox"
    },
    {
        off: 0x2DA0EF4,
        raw: "fe0f1ff8e1031faa8df63494fe0741f801008052e2031faa9c053514",
        expected: "fe5fbda9f65701a9f44f02a914a700f088de6639f30300aa28010037",
        name: "InboxNotification"
    },
    {
        off: 0x32C334C,
        raw: "e20301aa211040f9ca010014",
        expected: "fe57bea9f44f01a9157e00f0",
        name: "PlayFabUnityHttp.MakeApiCall"
    },
    { off: 0x2D844CC, raw: "1d000014", expected: "e0031faa", name: "halfbrickPlusSystem.StartFetch" },
    { off: 0x1D2B9F0, val: 0, expected: "e80f1bfe6701a9", name: "UnitySocialAuthWrapper.Authenticate" },
    { off: 0x1C9F224, raw: "e00313aa", expected: "e00316aa", name: "BankPlayerDataObject.ApplyDelta_mov" },
    { off: 0x1C9F234, raw: "a0ffff97", expected: "ea201e94", name: "BankPlayerDataObject.ApplyDelta_bl" }
];

const STRICT_BYTES = false;
const RET_TRUE  = [0x20, 0x00, 0x80, 0x52, 0xc0, 0x03, 0x5f, 0xd6];
const RET_FALSE = [0x00, 0x00, 0x80, 0x52, 0xc0, 0x03, 0x5f, 0xd6];

let patchedNative = false;
let pollTimer = null;

function hexToBytes(hex) {
    const clean = hex.replace(/\s+/g, "");
    const out = [];
    for (let i = 0; i < clean.length; i += 2) out.push(parseInt(clean.substr(i, 2), 16));
    return out;
}

function toHex(buf) {
    if (!buf) return null;
    const u8 = new Uint8Array(buf);
    let s = "";
    for (let i = 0; i < u8.length; i++) s += u8[i].toString(16).padStart(2, "0");
    return s;
}

function findMod() {
    try {
        if (typeof Process.findModuleByName === "function") {
            const m = Process.findModuleByName("libil2cpp.so");
            if (m) return m;
        }
    } catch (_) {}

    try {
        if (typeof Process.enumerateModules === "function") {
            const mods = Process.enumerateModules();
            for (let i = 0; i < mods.length; i++) {
                const name = mods[i] && mods[i].name ? mods[i].name : "";
                if (/il2cpp.*\.so$/i.test(name)) return mods[i];
            }
        }
    } catch (_) {}
    return null;
}

function readHex(addr, len) {
    if (typeof addr.readByteArray === "function") return toHex(addr.readByteArray(len));
    if (typeof Memory !== "undefined" && typeof Memory.readByteArray === "function") {
        return toHex(Memory.readByteArray(addr, len));
    }
    return null;
}

function writeBytes(addr, bytes) {
    const len = bytes.length;
    if (typeof Memory !== "undefined" && typeof Memory.patchCode === "function") {
        Memory.patchCode(addr, len, function (p) {
            if (typeof p.writeByteArray === "function") p.writeByteArray(bytes);
            else Memory.writeByteArray(p, bytes);
        });
        return;
    }
    if (typeof Memory !== "undefined" && typeof Memory.protect === "function") {
        Memory.protect(addr, len, "rwx");
    }
    if (typeof addr.writeByteArray === "function") addr.writeByteArray(bytes);
    else Memory.writeByteArray(addr, bytes);
}

function applyNativePatches(mod) {
    if (patchedNative) return;
    patchedNative = true;
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }

    const base = ptr(String(mod.base));
    console.log("[+] Instant patch on " + mod.name + " at " + base);

    for (let i = 0; i < EDITS.length; i++) {
        const e = EDITS[i];
        const target = base.add(e.off);
        const bytes = e.raw ? hexToBytes(e.raw) : (e.val ? RET_TRUE : RET_FALSE);
        const expectedHex = e.expected ? e.expected.replace(/\s+/g, "").toLowerCase() : null;

        try {
            if (expectedHex) {
                const before = readHex(target, Math.max(bytes.length, Math.floor(expectedHex.length / 2)));
                if (before && !before.startsWith(expectedHex) && before !== expectedHex) {
                    console.log("[!] " + e.name + ": got " + before.slice(0, expectedHex.length) + " exp " + expectedHex);
                    if (STRICT_BYTES) continue;
                }
            }
            writeBytes(target, bytes);
            console.log("[+] Patched " + e.name);
        } catch (err) {
            console.log("[-] " + e.name + ": " + err);
        }
    }
}

function startFastWatcher() {
    const first = findMod();
    if (first) {
        applyNativePatches(first);
        return;
    }

    let tries = 0;
    pollTimer = setInterval(function () {
        tries++;
        const mod = findMod();
        if (mod) {
            applyNativePatches(mod);
        } else if (tries >= 1200) { // ~60s
            clearInterval(pollTimer);
            pollTimer = null;
            console.log("[-] Timed out waiting for libil2cpp.so");
        }
    }, 50);
}

function installDiagnostics() {
    if (typeof Java === "undefined" || typeof Java.available === "undefined" || !Java.available) return;

    Java.perform(function () {
        const seen = Object.create(null);
        function once(key, msg) {
            if (seen[key]) return;
            seen[key] = true;
            console.log("[DIAG] " + msg);
        }

        try {
            const CM = Java.use("android.net.ConnectivityManager");
            CM.getActiveNetworkInfo.overload().implementation = function () {
                const info = this.getActiveNetworkInfo();
                once("net_info", "ConnectivityManager.getActiveNetworkInfo -> " + (info ? info.toString() : "null"));
                return info;
            };
        } catch (_) {}

        try {
            const CM = Java.use("android.net.ConnectivityManager");
            if (CM.getActiveNetwork) {
                CM.getActiveNetwork.overload().implementation = function () {
                    const net = this.getActiveNetwork();
                    once("net_active", "ConnectivityManager.getActiveNetwork -> " + (net ? net.toString() : "null"));
                    return net;
                };
            }
        } catch (_) {}

        try {
            Java.enumerateLoadedClasses({
                onMatch: function (name) {
                    if (/playfab|auth|signin|billing|halfbrick|firebase|remoteconfig/i.test(name)) {
                        once("cls_" + name, "Loaded class: " + name);
                    }
                },
                onComplete: function () {}
            });
        } catch (_) {}
    });
}

startFastWatcher();
setTimeout(installDiagnostics, 1500);
