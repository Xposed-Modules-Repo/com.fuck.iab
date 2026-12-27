// name: Ultimate USB
// url: https://play.google.com/store/apps/details?id=com.mixapplications.ultimateusb
// author: staleroot
// description: Unlocks premium features in Ultimate USB by marking purchases as successfully completed.
// modified-at: 23/9/2026 16:11
// version: 1
(()=>{setTimeout(()=>{Java.perform(()=>{let e=findFactoryByClassName("com.fuck.iab.NativeBridge"),a=e.use("com.fuck.iab.NativeBridge").dexKitBridge.value,r=e.use("org.luckypray.dexkit.query.FindMethod"),o=e.use("org.luckypray.dexkit.query.matchers.MethodMatcher"),s=Java.array("java.lang.String",["isValid","error","purchaseData","purchaseState","consumptionState"]),i=o.create().usingStrings(s),c=r.create().matcher(i),t=a.findMethod(c);if(t.size()!=1)throw new Error(`Found ${t.size()} methods`);let n=Java.cast(t.get(0),e.use("org.luckypray.dexkit.result.MethodData")),d=getMethodOverloadFromMethodData(n);d.implementation=function(){return Java.use("java.lang.Integer").valueOf(0)}})},0);})();
