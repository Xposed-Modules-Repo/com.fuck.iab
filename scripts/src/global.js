// summary: shared helpers and environment setup
// description: Sets up the Frida Java/IL2CPP bridge and provides shared helpers for finding classes, methods, and app context. Disabling this stops all bundled scripts from running.

import "frida-il2cpp-bridge";

import JavaBridge from "../libs/frida-java-bridge.js";

export const Java = JavaBridge

REMOTE_SCRIPT_GLOBAL

try { BUNDLE_SCRIPT_PACKAGE } catch(e) { console.log(e) }

try { USER_SCRIPT_GLOBAL } catch(e) { console.log(e) }

try { USER_SCRIPT_PACKAGE } catch(e) { console.log(e) }

if(globalThis["DONT_SEND_READY"] === undefined) {
    send("ready")
}

export function getMethodOverloadFromMethodData(methodData) {
    const declaredClassName = methodData.getDeclaredClass().getName();

    const targetClass = Java.use(declaredClassName);

    const reflectMethod = methodData.getMethodInstance(Java.classFactory.loader);

    const methodName = reflectMethod.getName();

    const parameterClasses = reflectMethod.getParameterTypes();

    const parameterTypes = [];

    for (const parameterClass of parameterClasses) {
        parameterTypes.push(parameterClass.getName());
    }

    return targetClass[methodName].overload(...parameterTypes);
}

export function findFactoryByClassName(className) {

    const loaders = Java.enumerateClassLoadersSync();

    for (const loader of loaders) {
        try {
            const factory = Java.ClassFactory.get(loader);

            factory.use(className);

            return factory;

        } catch (e) {
        }
    }

    // Fallback: Java.enumerateClassLoadersSync() only walks the ClassLinker's
    // loader list, which misses class loaders created outside of it - notably
    // LSPosed's module class loader (an InMemoryDexClassLoader). Scan the heap
    // for ClassLoader instances instead and keep the first one that can load
    // the class. Java.choose is synchronous and honours the "stop" sentinel.
    let found = null;

    Java.choose("java.lang.ClassLoader", {
        onMatch: function (loader) {
            if (found !== null) {
                return "stop";
            }

            try {
                const factory = Java.ClassFactory.get(loader);

                factory.use(className);

                found = factory;

                return "stop";
            } catch (e) {
                return "continue";
            }
        },
        onComplete: function () {
        }
    });

    return found;
}

export function findClass(name) {
    for (const loader of Java.enumerateClassLoadersSync()) {
        try {
            return Java.ClassFactory.get(loader).use(name);
        } catch (e) {
        }
    }

    // Fallback: heap scan for loaders the ClassLinker enumeration misses
    // (see findFactoryByClassName).
    let found = null;

    Java.choose("java.lang.ClassLoader", {
        onMatch: function (loader) {
            if (found !== null) {
                return "stop";
            }

            try {
                found = Java.ClassFactory.get(loader).use(name);

                return "stop";
            } catch (e) {
                return "continue";
            }
        },
        onComplete: function () {
        }
    });

    return found;
}

export function toast(text) {
    var Toast = Java.use("android.widget.Toast");
    Java.scheduleOnMainThread(function () {
        Toast.makeText(getContext(), Java.use("java.lang.String").$new(text), Toast.LENGTH_SHORT.value).show();
    });
}

export function getContext() {
    var ActivityThread = Java.use("android.app.ActivityThread");
    var currentApplication = ActivityThread.currentApplication();
    var context = currentApplication.getApplicationContext();
    return context;
}

export function findClassByStrings(bridge, strings, notStrings = []) {
    const FKIAB = findFactoryByClassName("com.fuck.iab.NativeBridge");

    const FindClass = FKIAB.use(
        "org.luckypray.dexkit.query.FindClass"
    );

    const ClassMatcher = FKIAB.use(
        "org.luckypray.dexkit.query.matchers.ClassMatcher"
    );

    const ClassData = FKIAB.use(
        "org.luckypray.dexkit.result.ClassData"
    );

    const matcher = ClassMatcher.create();

    if (strings.length > 0) {
        matcher.usingStrings(
            Java.array("java.lang.String", strings)
        );
    }

    for (const s of notStrings) {
        const excludedMatcher = ClassMatcher.create().usingStrings(
            Java.array("java.lang.String", [s])
        );

        matcher.addNoneOf(excludedMatcher);
    }

    const query = FindClass.create().matcher(matcher);
    const results = bridge.findClass(query);

    if (results.size() !== 1) {
        throw new Error(`Found ${results.size()} classes`);
    }

    return Java.cast(results.get(0), ClassData);
}

export function findMethodInClassByReturnType(classData, returnType) {
    const FKIAB = findFactoryByClassName("com.fuck.iab.NativeBridge");

    const FindMethod = FKIAB.use(
        "org.luckypray.dexkit.query.FindMethod"
    );

    const MethodMatcher = FKIAB.use(
        "org.luckypray.dexkit.query.matchers.MethodMatcher"
    );

    const MethodData = FKIAB.use(
        "org.luckypray.dexkit.result.MethodData"
    );

    const matcher = MethodMatcher.create().returnType(returnType);
    const query = FindMethod.create().matcher(matcher);
    const results = classData.findMethod(query);

    if (results.size() !== 1) {
        throw new Error(
            `Found ${results.size()} methods with return type "${returnType}"`
        );
    }

    return Java.cast(results.get(0), MethodData);
}

export function findMethodInClassByStringsAndNumbers(classData, strings, numbers) {
    const FKIAB = findFactoryByClassName("com.fuck.iab.NativeBridge");

    const FindMethod = FKIAB.use(
        "org.luckypray.dexkit.query.FindMethod"
    );

    const MethodMatcher = FKIAB.use(
        "org.luckypray.dexkit.query.matchers.MethodMatcher"
    );

    const MethodData = FKIAB.use(
        "org.luckypray.dexkit.result.MethodData"
    );

    const matcher = MethodMatcher.create();

    if (strings.length > 0) {
        matcher.usingStrings(
            Java.array("java.lang.String", strings)
        );
    }

    if (numbers.length > 0) {
        const ArrayList = Java.use("java.util.ArrayList");
        const Integer = Java.use("java.lang.Integer");
        const Double = Java.use("java.lang.Double");

        const numberList = ArrayList.$new();

        numbers.forEach(n => {
            const boxed = Number.isInteger(n)
                ? Integer.valueOf(n)
                : Double.valueOf(n);

            numberList.add(boxed);
        });

        matcher.usingNumbers
            .overload("java.util.Collection")
            .call(matcher, numberList);
    }

    const query = FindMethod.create().matcher(matcher);
    const results = classData.findMethod(query);

    if (results.size() !== 1) {
        throw new Error(
            `Found ${results.size()} methods for strings=${JSON.stringify(strings)}, ` +
            `numbers=${JSON.stringify(numbers)}`
        );
    }

    return Java.cast(results.get(0), MethodData);
}

export function findMethodInClassByParamTypes(classData, paramTypes) {
    const FKIAB = findFactoryByClassName("com.fuck.iab.NativeBridge");

    const FindMethod = FKIAB.use(
        "org.luckypray.dexkit.query.FindMethod"
    );

    const MethodMatcher = FKIAB.use(
        "org.luckypray.dexkit.query.matchers.MethodMatcher"
    );

    const MethodData = FKIAB.use(
        "org.luckypray.dexkit.result.MethodData"
    );

    const matcher = MethodMatcher.create().paramTypes(
        Java.array("java.lang.String", paramTypes)
    );

    const query = FindMethod.create().matcher(matcher);
    const results = classData.findMethod(query);

    if (results.size() !== 1) {
        throw new Error(
            `Found ${results.size()} methods with parameters: (${paramTypes.join(", ")})`
        );
    }

    return Java.cast(results.get(0), MethodData);
}

export function printMethods(clazz) {
    const methods = clazz.class.getDeclaredMethods();

    console.log(`\n=== Methods of ${clazz.$className} ===`);

    for (let i = 0; i < methods.length; i++) {
        console.log(methods[i].toString());
    }

    console.log(`=== Total: ${methods.length} methods ===\n`);
}

export function findMethodInClassByInvokedMethodNames(classData, methodNames) {
    const FKIAB = findFactoryByClassName("com.fuck.iab.NativeBridge");

    const FindMethod = FKIAB.use(
        "org.luckypray.dexkit.query.FindMethod"
    );

    const MethodMatcher = FKIAB.use(
        "org.luckypray.dexkit.query.matchers.MethodMatcher"
    );

    const MethodsMatcher = FKIAB.use(
        "org.luckypray.dexkit.query.matchers.MethodsMatcher"
    );

    const MethodData = FKIAB.use(
        "org.luckypray.dexkit.result.MethodData"
    );

    const invokedMethods = MethodsMatcher.create();

    methodNames.forEach(name => {
        invokedMethods.add(
            MethodMatcher.create().name(name)
        );
    });

    const matcher = MethodMatcher.create()
        .invokeMethods(invokedMethods);

    const query = FindMethod.create().matcher(matcher);
    const results = classData.findMethod(query);

    if (results.size() !== 1) {
        throw new Error(
            `Found ${results.size()} methods invoking: ${methodNames.join(", ")}`
        );
    }

    return Java.cast(results.get(0), MethodData);
}