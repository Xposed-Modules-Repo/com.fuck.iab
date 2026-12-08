// name: Rodeo Stampede
// url: https://play.google.com/store/apps/details?id=com.yodo1.rodeo.safari
// author: A A
// description: Unlocks animals, Evo animals, zoo slots, hats and decorations, and refills coins to 1 billion on every launch.
// modified-at: 08/12/2026 11:24
// version: 1

"use strict";

(function () {
  const PKG = "com.yodo1.rodeo.safari";
  const PREFS = PKG + ".v2.playerprefs.xml";

  // Turn things off here if the game misbehaves.
  const CFG = {
    animals: true,      // every variant, including event / pass / PvP skins
    openSlots: true,    // HasZooSlot for all species
    buildPens: true,    // EnclosureBuilt for all species
    bred: true,         // <variant>Bred = True
    evo: true,          // Evo animals (level 1 if locked)
    hats: true,
    decorations: true,
    coins: 1000000000,  // null = leave coins alone
  };

  const BLOBS = ["GameData_dat", "BackupSynced", "TrollpantsDevString"];
  const BASE = "TrollpantsDevString";
  const log = (m) => console.log("[rodeo-unlock] " + m);

  // ---- JSON that keeps "5.0" as "5.0" (like Python does) ----
  const MARK = "\u0001N";
  const parseKeep = (text) => JSON.parse(text.replace(
    /"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g,
    (t) => t[0] !== '"' && (/[.eE]/.test(t) || !Number.isSafeInteger(+t)) ? '"\\u0001N' + t + '"' : t));
  const dumpKeep = (obj) => JSON.stringify(obj)
    .replace(/"\\u0001N([^"]*)"/g, "$1")
    .replace(/[\u007f-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  const isFloat = (v) => typeof v === "string" && v.startsWith(MARK);
  const num = (v) => Number(isFloat(v) ? v.slice(2) : v || 0);
  const like = (old, n) => isFloat(old) ? MARK + (Number.isInteger(n) ? n.toFixed(1) : String(n)) : n;

  // ---- base64 / bytes ----
  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function b64dec(s) {
    const out = [];
    let acc = 0, bits = 0;
    for (const ch of s) {
      const v = B64.indexOf(ch);
      if (v < 0) continue;
      acc = (acc << 6) | v;
      bits += 6;
      if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); acc &= (1 << bits) - 1; }
    }
    return Uint8Array.from(out);
  }
  function b64enc(u8) {
    let s = "";
    for (let i = 0; i < u8.length; i += 3) {
      const a = u8[i], b = u8[i + 1], c = u8[i + 2];
      const n = (a << 16) | ((b || 0) << 8) | (c || 0);
      s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] +
        (b === undefined ? "=" : B64[(n >> 6) & 63]) +
        (c === undefined ? "=" : B64[n & 63]);
    }
    return s;
  }
  function toBin(u8) {
    let s = "";
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return s;
  }
  function fromBin(s) {
    const u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  }

  const blobRe = (name) => new RegExp('(<string name="' + name + '">)([^<]*)(</string>)');
  function readBlob(xml, name) {
    const m = blobRe(name).exec(xml);
    if (!m) return null;
    const bin = toBin(b64dec(decodeURIComponent(m[2])));
    return parseKeep(decodeURIComponent(escape(bin)).replace(/^\uFEFF/, ""));
  }

  // ---- unlock logic (port of rodeo_tool.py) ----
  function apply(data) {
    const si = data.SIs;
    const ts = String((BigInt(Date.now()) * 10000n + 621355968000000000n) | 0x4000000000000000n);
    const n = { zoo: 0, animals: 0, bred: 0, evo: 0, hats: 0, decorations: 0 };
    let changed = false;

    const set = (k, val) => {
      if (!si[k] || si[k]._vs === val) return false;
      si[k]._vs = val; si[k]._md.tS = ts;
      return (changed = true);
    };
    const create = (k, val, dT, pT, dV) => {
      if (si[k]) return;
      si[k] = { _vs: val, _md: { pT, dT, dV, tS: ts } };
      changed = true;
    };
    const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    const addName = (k) => create(k + "Name",
      (Math.random() < 0.5 ? "M" : "F") + "_" + rnd(57, 987) + "_" + rnd(0, 17) + "_" + rnd(0, 97) + "_-1",
      "String", "Latest", "");

    const species = Object.keys(si)
      .filter((k) => k.endsWith("UpgradeLevels"))
      .map((k) => k.slice(0, -13))
      .filter((s) => !["epic", "evolution", "vip", "human"].includes(s))
      .sort((a, b) => b.length - a.length);

    const sufs = [];
    if (CFG.openSlots || CFG.buildPens) sufs.push("HasZooSlot");
    if (CFG.buildPens) sufs.push("EnclosureBuilt");
    const lower = new Map(Object.keys(si).map((k) => [k.toLowerCase(), k]));
    for (const sp of species)
      for (const suf of sufs)
        if (set(lower.get((sp + suf).toLowerCase()), "True")) n.zoo++;

    if (CFG.animals) {
      for (const k of Object.keys(si)) {
        const v = si[k];
        if (v._md.dT !== "Int" || v._md.pT !== "Highest" || (v._vs !== "0" && v._vs !== "1")) continue;
        if (/(VIP|Bred|Levels|Count|Experience|evo|Evo\d|Unlocked)/.test(k)) continue;
        const p = species.find((s) => k.toLowerCase().startsWith(s.toLowerCase()) &&
          /^[A-Za-z0-9]+$/.test(k.slice(s.length)));
        if (!p || /(Tutorial|Boss)/i.test(k.slice(p.length))) continue;
        if (set(k, "1")) n.animals++;
        addName(k);
      }
    }

    if (CFG.evo) {
      for (const k of Object.keys(si).filter((x) => /^[A-Za-z]+Evo\d+$/.test(x))) {
        const level = si[k + "_evo_level"];
        if (!level || (si[k]._vs === "1" && level._vs !== "0")) continue;
        set(k, "1");
        if (level._vs === "0") set(k + "_evo_level", "1");
        addName(k);
        create(k + "Bred", "False", "Bool", "Highest", "False");
        n.evo++;
      }
    }

    if (CFG.bred) {
      for (const k of Object.keys(si)) {
        if (!k.endsWith("Bred")) continue;
        const base = si[k.slice(0, -4)];
        if (base && base._md.dT === "Int" && base._vs === "1" && set(k, "True")) n.bred++;
      }
    }

    for (const k of Object.keys(si)) {
      if (CFG.hats && /^hat\d+Unlocked$/.test(k) && set(k, "True")) n.hats++;
      if (CFG.decorations && /^Decoration_.*_isUnlock$/.test(k) && set(k, "True")) n.decorations++;
    }

    if (CFG.coins !== null) {
      const cd = data.SCs.money.cData;
      const ids = Object.keys(cd);
      const mine = cd[ids.reduce((a, b) => num(cd[b].cdAdd) > num(cd[a].cdAdd) ? b : a)];
      const now = ids.reduce((t, d) => t + num(cd[d].cdAdd) + num(cd[d].cdSub), 0);
      const delta = CFG.coins - now;
      if (delta !== 0) {
        const f = delta > 0 ? "cdAdd" : "cdSub";
        mine[f] = like(mine[f], num(mine[f]) + delta);
        changed = true;
        log("coins: " + Math.round(now) + " -> " + CFG.coins);
      }
    }
    return changed ? n : null;
  }

  function patchXml(xml) {
    const data = readBlob(xml, BASE);
    if (!data) { log(BASE + " not found (play once first)"); return xml; }
    const n = apply(data);
    if (!n) return xml;
    const enc = encodeURIComponent(b64enc(fromBin(dumpKeep(data))));
    for (const name of BLOBS) xml = xml.replace(blobRe(name), (_, a, __, c) => a + enc + c);
    log("changes: " + JSON.stringify(n));
    return xml;
  }

  // ---- file access through libc (no Java, so it runs before the game starts) ----
  function makeLibc() {
    const so = Process.getModuleByName("libc.so");
    const f = (name, r, a) => new NativeFunction(so.getExportByName(name), r, a);
    const fopen = f("fopen", "pointer", ["pointer", "pointer"]);
    const fclose = f("fclose", "int", ["pointer"]);
    const fseek = f("fseek", "int", ["pointer", "long", "int"]);
    const ftell = f("ftell", "long", ["pointer"]);
    const fread = f("fread", "size_t", ["pointer", "size_t", "size_t", "pointer"]);
    const fwrite = f("fwrite", "size_t", ["pointer", "size_t", "size_t", "pointer"]);
    const rename = f("rename", "int", ["pointer", "pointer"]);
    const access = f("access", "int", ["pointer", "int"]);
    const int = (v) => (typeof v === "number" ? v : v.toNumber());
    const S = (s) => Memory.allocUtf8String(s);
    return {
      exists: (p) => access(S(p), 0) === 0,
      rename: (a, b) => rename(S(a), S(b)) === 0,
      read(p) {
        const fp = fopen(S(p), S("rb"));
        if (fp.isNull()) throw new Error("cannot open " + p);
        fseek(fp, 0, 2);
        const len = int(ftell(fp));
        fseek(fp, 0, 0);
        const buf = Memory.alloc(Math.max(len, 1));
        const got = int(fread(buf, 1, len, fp));
        fclose(fp);
        if (got !== len) throw new Error("short read " + p);
        return len ? new Uint8Array(buf.readByteArray(len)) : new Uint8Array(0);
      },
      write(p, u8) {
        const fp = fopen(S(p), S("wb"));
        if (fp.isNull()) throw new Error("cannot open " + p);
        const buf = Memory.alloc(Math.max(u8.length, 1));
        buf.writeByteArray(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.length));
        const wrote = int(fwrite(buf, 1, u8.length, fp));
        fclose(fp);
        if (wrote !== u8.length) throw new Error("short write " + p);
      },
    };
  }

  function main() {
    const libc = makeLibc();
    const path = ["/data/user/0/", "/data/data/"]
      .map((b) => b + PKG + "/shared_prefs/" + PREFS)
      .find((p) => libc.exists(p));
    if (!path) return log("playerprefs not found (play once first)");
    const before = toBin(libc.read(path));
    const after = patchXml(before);
    if (after === before) return log("already up to date");
    if (!libc.exists(path + ".orig")) libc.write(path + ".orig", fromBin(before));
    libc.write(path + ".tmp", fromBin(after));
    if (!libc.rename(path + ".tmp", path)) throw new Error("rename failed");
    log("patched " + path);
  }

  if (typeof Process !== "undefined") {
    try { main(); } catch (e) { log("error: " + (e && e.stack || e)); }
  } else {
    module.exports = { patchXml, readBlob };
  }
})();
