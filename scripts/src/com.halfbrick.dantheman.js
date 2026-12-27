// name: Dan The Man
// url: https://play.google.com/store/apps/details?id=com.halfbrick.dantheman
// author: you1mak
// description: Free In-App purchases
// modified-at: 27/12/2026 19:06
// version: 1
// tested: 1.14.16

const TARGETS = [
    {
        arch: "arm64",
        off: 0x6923bc,
        expectedHex: "28008052", // mov w8, #1
        patchHex:    "08008052", // mov w8, #0
        anchorOff:   0x6923a8,
        anchorHex:   "d55400d094c22291814900d0f30300aab522089128008052217c2e91e00314aae2031faaa80200b9e460fd97e00313aa",
        name: "arm64 IAP_Support::DoPurchase (mov w8, #0)"
    },
    {
        arch: "arm",
        off: 0x547832,
        expectedHex: "0120", // Thumb: movs r0, #1 (little-endian 20 01 -> bytes 01 20)
        patchHex:    "0020", // Thumb: movs r0, #0
        anchorOff:   0x547824,
        anchorHex:   "104e044610490120104d7e44794400227d44306005f11c004ff0000845f73ae9",
        name: "armv7 IAP_Support::DoPurchase (movs r0, #0)"
    }
];

const STRICT_ANCHOR = true;
let done = false;
let timer = null;

function hexToBytes(hex) {
    const clean = hex.replace(/\s+/g, "").toLowerCase();
    const out = [];
    for (let i = 0; i < clean.length; i += 2) out.push(parseInt(clean.substr(i, 2), 16));
    return out;
}

function toHex(buf) {
    if (!buf) return "";
    const u8 = new Uint8Array(buf);
    let s = "";
    for (let i = 0; i < u8.length; i++) s += u8[i].toString(16).padStart(2, "0");
    return s;
}

function findMortarMod() {
    try {
        if (typeof Process.findModuleByName === "function") {
            const m = Process.findModuleByName("libmortargame.so");
            if (m) return m;
        }
    } catch (_) {}

    try {
        if (typeof Process.enumerateModules === "function") {
            const mods = Process.enumerateModules();
            for (let i = 0; i < mods.length; i++) {
                const n = mods[i] && mods[i].name ? mods[i].name : "";
                if (/mortargame.*\.so$/i.test(n)) return mods[i];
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
    return "";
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

function pickTarget() {
    const arch = Process.arch;
    return TARGETS.find(t => t.arch === arch) || null;
}

function applyPatch(mod) {
    if (done) return;
    const t = pickTarget();
    if (!t) {
        console.log("[-] Unsupported arch: " + Process.arch);
        done = true;
        return;
    }

    const base = ptr(String(mod.base));
    const anchorAddr = base.add(t.anchorOff);
    const patchAddr = base.add(t.off);
    const patchBytes = hexToBytes(t.patchHex);

    try {
        const anchorLen = Math.floor(t.anchorHex.length / 2);
        const actualAnchor = readHex(anchorAddr, anchorLen);
        if (actualAnchor !== t.anchorHex) {
            console.log("[!] Anchor mismatch (" + t.name + ")");
            console.log("    got: " + actualAnchor);
            console.log("    exp: " + t.anchorHex);
            if (STRICT_ANCHOR) {
                console.log("[-] Aborting patch to prevent crash (wrong game version/build).");
                done = true;
                return;
            }
        }

        const before = readHex(patchAddr, patchBytes.length);
        console.log("[*] Before @ +" + t.off.toString(16) + ": " + before + " (expected " + t.expectedHex + ")");

        writeBytes(patchAddr, patchBytes);
        const after = readHex(patchAddr, patchBytes.length);
        console.log("[+] Patched " + t.name + " -> after: " + after);
        done = true;
        if (timer) { clearInterval(timer); timer = null; }
    } catch (err) {
        console.log("[-] Patch error: " + (err && err.stack ? err.stack : err));
        done = true;
    }
}

function watcher() {
    const mod = findMortarMod();
    if (mod) {
        console.log("[+] Found " + mod.name + " (" + Process.arch + ") at " + mod.base);
        setTimeout(() => applyPatch(mod), 300);
        return;
    }

    let tries = 0;
    timer = setInterval(() => {
        tries++;
        const m = findMortarMod();
        if (m) {
            clearInterval(timer);
            timer = null;
            console.log("[+] Found " + m.name + " (" + Process.arch + ") at " + m.base);
            setTimeout(() => applyPatch(m), 300);
        } else if (tries >= 1200) {
            clearInterval(timer);
            timer = null;
            console.log("[-] Timed out waiting for libmortargame.so");
        }
    }, 50);
}

watcher();
