// name: Crossy Road
// url: https://play.google.com/store/apps/details?id=com.yodo1.crossyroad
// author: A A
// description: Unlocks all Crossy Road characters, whether secret or limited.
// modified-at: 07/12/2026 23:04
// version: 1

"use strict";

const PKG = "com.yodo1.crossyroad";
const PREFS = "com.yodo1.crossyroad.v2.playerprefs.xml";
const UNLOCK = [
  "001-274", "276-299",
  "303-304", "306", "308-376", "378-470", "472-498",
  "500-699",
  "800-999"
];

const TAG = "[cr-unlock] ";
const log = (m) => console.log(TAG + m);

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

let CRC_T = null;
function crc32(u8) {
  if (!CRC_T) {
    CRC_T = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRC_T[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const u16 = (u, o) => u[o] | (u[o + 1] << 8);
const u32 = (u, o) => (u[o] | (u[o + 1] << 8) | (u[o + 2] << 16) | (u[o + 3] << 24)) >>> 0;
function put16(u, o, v) { u[o] = v & 255; u[o + 1] = (v >> 8) & 255; }
function put32(u, o, v) { put16(u, o, v & 0xffff); put16(u, o + 2, (v >>> 16) & 0xffff); }

function parseZip(u) {
  if (u32(u, 0) !== 0x04034b50) throw new Error("cloudsave is not a ZIP (bad local header)");
  const method = u16(u, 8), n = u16(u, 26), x = u16(u, 28);
  if (method !== 8) throw new Error("unsupported ZIP method " + method);
  let comment = new Uint8Array(0);
  for (let i = u.length - 22; i >= Math.max(0, u.length - 22 - 65535); i--) {
    if (u32(u, i) === 0x06054b50) { comment = u.slice(i + 22, i + 22 + u16(u, i + 20)); break; }
  }
  return { name: u.slice(30, 30 + n), comment, data: u.subarray(30 + n + x) };
}

function buildZip(z, plain, comp) {
  const crc = crc32(plain), n = z.name.length, L = 30 + n, C = 46 + n, cd = L + comp.length;
  const out = new Uint8Array(cd + C + 22 + z.comment.length);
  put32(out, 0, 0x04034b50); put16(out, 4, 20); put16(out, 8, 8); put16(out, 12, 0x21);
  put32(out, 14, crc); put32(out, 18, comp.length); put32(out, 22, plain.length); put16(out, 26, n);
  out.set(z.name, 30); out.set(comp, L);
  put32(out, cd, 0x02014b50); put16(out, cd + 4, 20); put16(out, cd + 6, 20); put16(out, cd + 10, 8); put16(out, cd + 14, 0x21);
  put32(out, cd + 16, crc); put32(out, cd + 20, comp.length); put32(out, cd + 24, plain.length); put16(out, cd + 28, n);
  out.set(z.name, cd + 46);
  const e = cd + C;
  put32(out, e, 0x06054b50); put16(out, e + 8, 1); put16(out, e + 10, 1);
  put32(out, e + 12, C); put32(out, e + 16, cd); put16(out, e + 20, z.comment.length);
  out.set(z.comment, e + 22);
  return out;
}

const stats = { created: 0, flipped: 0, already: 0 };
const newChar = (id) => ({
  id, un: false, tk: 0, pa: false, pw: 0, ts: false, pr: 0, vr: false, se: false,
  sts: { d: {} }, store: { vfwi: false, vwm: false },
});

function patchCloudsave(value, ids, codec, now) {
  const z = parseZip(b64dec(decodeURIComponent(value)));
  const raw = codec.inflate(z.data);
  const data = JSON.parse(decodeURIComponent(escape(toBin(raw))).replace(/^\uFEFF/, ""));
  const byId = new Map(data.cs.map((c) => [c.id, c]));
  let changed = 0;
  for (const id of ids) {
    let c = byId.get(id);
    if (c && c.un === true) { stats.already++; continue; }
    if (!c) { c = newChar(id); data.cs.push(c); byId.set(id, c); stats.created++; } else stats.flipped++;
    c.un = true;
    c.store = Object.assign(c.store || {}, { ut2: now, productId: "", productIdSuffix: "", fv: false });
    changed++;
  }
  if (!changed) return null;
  const json = JSON.stringify(data).replace(/[\u007f-\uffff]/g, (ch) => "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0"));
  const plain = fromBin(json);
  return encodeURIComponent(b64enc(buildZip(z, plain, codec.deflate(plain))));
}

function patchMirror(xml, ids) {
  const intM = /<int name="SH_NU" value="(\d+)"/.exec(xml);
  const cur = intM || /<string name="SH_NU">(\d+)<\/string>/.exec(xml);
  if (!cur) { log("SH_NU not found, SH_U_* mirror skipped"); return xml; }
  let n = +cur[1];
  const have = new Set();
  for (const m of xml.matchAll(/<string name="SH_U_\d+">([^<]*)<\/string>/g)) have.add(m[1]);
  for (const m of xml.matchAll(/<int name="SH_U_\d+" value="([^"]*)"/g)) have.add(m[1]);
  const add = [];
  for (const id of ids) if (!have.has(id)) add.push(`    <string name="SH_U_${n++}">${id}</string>`);
  if (!add.length) return xml;
  xml = intM
    ? xml.replace(/(<int name="SH_NU" value=")\d+(")/, (_, a, b) => a + n + b)
    : xml.replace(/(<string name="SH_NU">)\d+(<\/string>)/, (_, a, b) => a + n + b);
  const end = xml.lastIndexOf("</map>");
  return xml.slice(0, end).replace(/\s+$/, "") + "\n" + add.join("\n") + "\n" + xml.slice(end);
}

function patchXml(xml, ids, codec, now) {
  const m = /(<string name="cloudsave">)([^<]*)(<\/string>)/.exec(xml);
  if (m) {
    const v = patchCloudsave(m[2], ids, codec, now);
    if (v !== null) xml = xml.replace(m[0], () => m[1] + v + m[3]);
  } else log("cloudsave not found, skipped");
  return patchMirror(xml, ids);
}

function expandIds(list) {
  const out = new Set();
  for (const a of list) {
    const r = /^(\d+)-(\d+)$/.exec(a);
    if (r) for (let k = +r[1]; k <= +r[2]; k++) out.add(String(k).padStart(3, "0"));
    else out.add(String(a).padStart(3, "0"));
  }
  return [...out];
}

const isoNow = () => new Date().toISOString().replace("Z", "000Z");

function exp(mod, name) { return Process.getModuleByName(mod).getExportByName(name); }

function makeLibc() {
  const f = (n, r, a) => new NativeFunction(exp("libc.so", n), r, a);
  const fopen = f("fopen", "pointer", ["pointer", "pointer"]);
  const fclose = f("fclose", "int", ["pointer"]);
  const fseek = f("fseek", "int", ["pointer", "long", "int"]);
  const ftell = f("ftell", "long", ["pointer"]);
  const fread = f("fread", "size_t", ["pointer", "size_t", "size_t", "pointer"]);
  const fwrite = f("fwrite", "size_t", ["pointer", "size_t", "size_t", "pointer"]);
  const rename = f("rename", "int", ["pointer", "pointer"]);
  const access = f("access", "int", ["pointer", "int"]);
  const num = (v) => (typeof v === "number" ? v : v.toNumber());
  const S = (s) => Memory.allocUtf8String(s);

  return {
    exists: (p) => access(S(p), 0) === 0,
    rename: (a, b) => rename(S(a), S(b)) === 0,
    read(p) {
      const fp = fopen(S(p), S("rb"));
      if (fp.isNull()) return null;
      fseek(fp, 0, 2);
      const n = num(ftell(fp));
      fseek(fp, 0, 0);
      const buf = Memory.alloc(Math.max(n, 1));
      const got = num(fread(buf, 1, n, fp));
      fclose(fp);
      if (got !== n) throw new Error("short read " + p);
      return n ? new Uint8Array(buf.readByteArray(n)) : new Uint8Array(0);
    },
    write(p, u8) {
      const fp = fopen(S(p), S("wb"));
      if (fp.isNull()) throw new Error("cannot open " + p);
      const buf = Memory.alloc(Math.max(u8.length, 1));
      buf.writeByteArray(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.length));
      const wrote = num(fwrite(buf, 1, u8.length, fp));
      fclose(fp);
      if (wrote !== u8.length) throw new Error("short write " + p);
    },
  };
}

function makeZlib() {
  if (!Process.findModuleByName("libz.so")) {
    const dlopen = new NativeFunction(Process.getModuleByName("libc.so").getExportByName("dlopen"), "pointer", ["pointer", "int"]);
    dlopen(Memory.allocUtf8String("libz.so"), 2);
  }
  const P = Process.pointerSize, SZ = 14 * P;
  const ver = Memory.allocUtf8String("1.2.11");
  const f = (n, r, a) => new NativeFunction(exp("libz.so", n), r, a);
  const inflateInit2 = f("inflateInit2_", "int", ["pointer", "int", "pointer", "int"]);
  const inflate = f("inflate", "int", ["pointer", "int"]);
  const inflateEnd = f("inflateEnd", "int", ["pointer"]);
  const deflateInit2 = f("deflateInit2_", "int", ["pointer", "int", "int", "int", "int", "int", "pointer", "int"]);
  const deflate = f("deflate", "int", ["pointer", "int"]);
  const deflateEnd = f("deflateEnd", "int", ["pointer"]);

  const CH = 65536;
  function run(input, init, step, end) {
    const z = Memory.alloc(SZ);
    z.writeByteArray(new ArrayBuffer(SZ));
    const inBuf = Memory.alloc(input.length + 1);
    if (input.length) inBuf.writeByteArray(input.buffer.slice(input.byteOffset, input.byteOffset + input.length));
    if (init(z) !== 0) throw new Error("zlib init failed");
    z.writePointer(inBuf);
    z.add(P).writeU32(input.length);
    const chunk = Memory.alloc(CH), parts = [];
    let total = 0;
    for (;;) {
      z.add(3 * P).writePointer(chunk);
      z.add(4 * P).writeU32(CH);
      const r = step(z);
      const made = CH - z.add(4 * P).readU32();
      if (made > 0) { parts.push(new Uint8Array(chunk.readByteArray(made))); total += made; }
      if (r === 1) break;
      if (r !== 0 && r !== -5) { end(z); throw new Error("zlib error " + r); }
      if (made === 0 && z.add(P).readU32() === 0) { end(z); throw new Error("zlib: truncated stream"); }
    }
    end(z);
    const out = new Uint8Array(total);
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }
  return {
    inflate: (a) => run(a, (z) => inflateInit2(z, -15, ver, SZ), (z) => inflate(z, 0), inflateEnd),
    deflate: (a) => run(a, (z) => deflateInit2(z, -1, 8, -15, 8, 0, ver, SZ), (z) => deflate(z, 4), deflateEnd),
  };
}

function main() {
  const libc = makeLibc();
  let path = null;
  for (const base of ["/data/user/0/", "/data/data/"]) {
    const p = base + PKG + "/shared_prefs/" + PREFS;
    if (libc.exists(p)) { path = p; break; }
  }
  if (!path) return log("playerprefs not found (first run? nothing to patch yet)");

  const before = toBin(libc.read(path));
  const after = patchXml(before, expandIds(UNLOCK), makeZlib(), isoNow());
  if (after === before) return log("already up to date");

  if (!libc.exists(path + ".orig")) libc.write(path + ".orig", fromBin(before));
  libc.write(path + ".tmp", fromBin(after));
  if (!libc.rename(path + ".tmp", path)) throw new Error("rename failed");
  log("patched " + path);
  log("cloudsave: " + stats.created + " created (never owned), " + stats.flipped + " flipped to unlocked, " + stats.already + " were already unlocked");
}

if (typeof Process !== "undefined") {
  try { main(); } catch (e) { log("error: " + (e && e.stack || e)); }
} else {
  module.exports = { patchXml, patchCloudsave, expandIds, parseZip, b64dec, b64enc };
}
