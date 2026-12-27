// name: Metric
// url: https://t.me/metric_official/10/3298
// author: staleroot
// description: Unlocks premium membership in Metric Monitor by forcing the membership state to active.
// modified-at: 3/11/2026 0:27
// version: 1
(()=>{Java.perform(()=>{let i=findFactoryByClassName("com.fuck.iab.NativeBridge").use("com.fuck.iab.NativeBridge").dexKitBridge.value;Java.use(findClassByStrings(i,["MembershipState(isActive="]).getName()).$init.overloads.forEach(e=>{e.implementation=function(){arguments[0]=!0,e.apply(this,arguments)}})});})();
