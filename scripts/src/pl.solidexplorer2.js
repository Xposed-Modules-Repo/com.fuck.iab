// name: Solid Explorer
// url: https://play.google.com/store/apps/details?id=pl.solidexplorer2
// author: littlemagehero
// description: Unlocks Pro features via dynamic signature-based hooks (legacy 3.6.x and 3.7.x+ paths).
// modified-at: 24/12/2026 18:56
// version: 1
// tested-on: 3.6.9 (306091)

Java.perform(function () {
    var LicenseState;
    try {
        LicenseState = Java.use("pl.solidexplorer.licensing.LicenseState");
    } catch (e) {
        console.log("[-] LicenseState not found");
        return;
    }
    var Modifier = Java.use("java.lang.reflect.Modifier");

    function resolveProState() {
        var vals;
        try { vals = LicenseState.values(); } catch (e) { return null; }
        if (!vals || vals.length === 0) return null;
        var exact = null, fuzzy = null, fuzzyOrd = -1;
        for (var i = 0; i < vals.length; i++) {
            var v = vals[i];
            var nm = String(v.name());
            var up = nm.toUpperCase();
            if (nm === "PREMIUM_PRO") exact = v;
            if (up.indexOf("PREMIUM") !== -1 || up.indexOf("PRO") !== -1) {
                var ord = v.ordinal();
                if (ord > fuzzyOrd) { fuzzyOrd = ord; fuzzy = v; }
            }
        }
        return exact || fuzzy || vals[vals.length - 1];
    }

    var proState = resolveProState();
    if (!proState) {
        console.log("[-] Could not resolve Pro state");
        return;
    }
    console.log("[*] Pro state resolved: " + proState.name());

    // ---- Legacy 3.6.x path ----
    var legacy = false;
    try {
        var LD = Java.use("pl.solidexplorer.licensing.LicenseDetails");
        var ctors = LD.class.getDeclaredConstructors();
        for (var j = 0; j < ctors.length; j++) {
            var pt = ctors[j].getParameterTypes();
            if (pt.length === 5 && pt[0].getName().indexOf("LicenseState") !== -1) {
                LD.$init.overload(
                    pt[0].getName(),
                    "java.lang.String",
                    "java.lang.Long",
                    "java.lang.Long",
                    "java.lang.String"
                ).implementation = function (s, id, a, b, c) {
                    return this.$init(proState, id, a, b, c);
                };
                legacy = true;
                break;
            }
        }
        if (legacy) {
            try {
                Java.use("pl.solidexplorer.licensing.FeatureGate$Companion")
                    .isApplicable.implementation = function () { return true; };
            } catch (e) {}
            console.log("[+] legacy 3.6.x hooks active");
        }
    } catch (e) {}
    if (legacy) return;

    // ---- 3.7.x+ dynamic path ----
    console.log("[*] 3.7.x+ dynamic path");

    var VM_NAME = "pl.solidexplorer.licensing.LicensingViewModel";
    var anchors = [VM_NAME, "pl.solidexplorer.licensing.LicenseState"];
    for (var a = 0; a < anchors.length; a++) {
        try { Java.use(anchors[a]); } catch (e) {}
    }

    var stats = { state: 0, iap: 0, bool: 0, fields: 0 };
    var processed = {};
    var seenMethods = {};
    var reentrant = false;

    function hookAllOverloads(cls, name, argTypes, impl) {
        var ovs;
        try { ovs = cls[name].overloads; } catch (e) { return false; }
        var did = false;
        for (var i = 0; i < ovs.length; i++) {
            var ov = ovs[i];
            if (ov.argumentTypes.length !== argTypes.length) continue;
            var ok = true;
            for (var k = 0; k < argTypes.length; k++) {
                if (ov.argumentTypes[k] !== argTypes[k]) { ok = false; break; }
            }
            if (ok) {
                try { ov.implementation = impl; did = true; } catch (e) {}
            }
        }
        return did;
    }

    function scanStateGetters(clsName) {
        var cls;
        try { cls = Java.use(clsName); } catch (e) { return; }

        var cur = cls.class;
        var guard = 0;
        var seenState = {};
        while (cur && guard < 16) {
            var cn = cur.getName();
            if (cn === "java.lang.Object" || cn.indexOf("kotlin.") === 0) break;

            var ms;
            try { ms = cur.getDeclaredMethods(); } catch (e) { ms = []; }
            for (var i = 0; i < ms.length; i++) {
                var m = ms[i];
                if (Modifier.isStatic(m.getModifiers())) continue;
                if (m.getParameterTypes().length !== 0) continue;
                var ret = m.getReturnType().getName();
                if (ret.charAt(0) === "[") continue;

                var isState = ret.indexOf("LicenseState") !== -1;
                var isObj = ret === "java.lang.Object";
                if (!isState && !isObj) continue;

                var key = cn + "#" + m.getName();
                if (seenState[key]) continue;
                seenState[key] = true;

                var targetCls;
                try { targetCls = Java.use(cn); } catch (e) { continue; }
                if (hookAllOverloads(targetCls, m.getName(), [], function () { return proState; })) {
                    stats.state++;
                    console.log("[+] state getter: " + cn + "." + m.getName() + "() -> " + ret);
                }
            }
            try { cur = cur.getSuperclass(); } catch (e) { break; }
            guard++;
        }
    }

    function process(clsName) {
        if (processed[clsName]) return;
        processed[clsName] = true;

        var cls;
        try { cls = Java.use(clsName); } catch (e) { return; }

        // 1) State getters only on the ViewModel anchor
        if (clsName === VM_NAME) {
            scanStateGetters(clsName);
        }

        // 2) Declared methods: IAP (String)->boolean, feature gates ()->boolean
        var methods;
        try { methods = cls.class.getDeclaredMethods(); } catch (e) { methods = []; }
        for (var m2 = 0; m2 < methods.length; m2++) {
            var meth = methods[m2];
            if (Modifier.isStatic(meth.getModifiers())) continue;
            var name = meth.getName();
            var params = meth.getParameterTypes();
            var ptypes = [];
            for (var p = 0; p < params.length; p++) ptypes.push(params[p].getName());
            var ret2 = meth.getReturnType().getName();

            var sig = clsName + "#" + name + "(" + ptypes.join(",") + ")" + ret2;
            if (seenMethods[sig]) continue;
            seenMethods[sig] = true;

            if (ptypes.length === 1 && ptypes[0] === "java.lang.String" && ret2 === "boolean") {
                if (hookAllOverloads(cls, name, ["java.lang.String"], function (id) { return true; })) {
                    stats.iap++;
                    console.log("[+] IAP: " + clsName + "." + name + "(String)");
                }
                continue;
            }
            if (ptypes.length === 0 && ret2 === "boolean") {
                if (hookAllOverloads(cls, name, [], function () { return true; })) {
                    stats.bool++;
                }
            }
        }

        // 3) Preset static boolean fields (init flags, e.g. licensing.k.c/d)
        try {
            var fields = cls.class.getDeclaredFields();
            for (var f = 0; f < fields.length; f++) {
                var field = fields[f];
                if (field.getType().getName() !== "boolean") continue;
                if (!Modifier.isStatic(field.getModifiers())) continue;
                field.setAccessible(true);
                field.setBoolean(null, true);
                stats.fields++;
                console.log("[+] preset field: " + clsName + "." + field.getName() + " = true");
            }
        } catch (e) {
            console.log("[-] field scan error on " + clsName + ": " + e);
        }
    }

    function scanAll() {
        var loaded = Java.enumerateLoadedClassesSync();
        for (var i = 0; i < loaded.length; i++) {
            if (loaded[i].indexOf("pl.solidexplorer.licensing") !== -1) process(loaded[i]);
        }
    }

    for (var a2 = 0; a2 < anchors.length; a2++) process(anchors[a2]);
    scanAll();

    // Late-loaded classes (IAP class licensing.p loads after startup)
    setTimeout(function () { scanAll(); }, 1500);
    setTimeout(function () { scanAll(); }, 4000);

    // Catch classes loaded via Java ClassLoader after script install
    try {
        var ClassLoader = Java.use("java.lang.ClassLoader");
        var loadImpl = function (name) {
            var res = this.loadClass(name);
            if (!reentrant && name.indexOf("pl.solidexplorer.licensing") !== -1 && !processed[name]) {
                reentrant = true;
                try { process(name); } catch (e) {}
                reentrant = false;
            }
            return res;
        };
        try { ClassLoader.loadClass.overload("java.lang.String").implementation = loadImpl; } catch (e) {}
        try { ClassLoader.loadClass.overload("java.lang.String", "boolean").implementation = function (name, resolve) {
            var res = this.loadClass(name, resolve);
            if (!reentrant && name.indexOf("pl.solidexplorer.licensing") !== -1 && !processed[name]) {
                reentrant = true;
                try { process(name); } catch (e) {}
                reentrant = false;
            }
            return res;
        }; } catch (e) {}
        console.log("[+] hooked ClassLoader.loadClass");
    } catch (e) {}

    console.log("[+] done: state=" + stats.state + " iap=" + stats.iap + " bool=" + stats.bool + " fields=" + stats.fields);
});