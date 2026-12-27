// name: Parallel Space Pro
// url: https://play.google.com/store/apps/details?id=com.parallel.space.pro
// author: you1mak
// description: Unlocks Pro features in Parallel Space without needing a paid license.
// modified-at: 26/10/2026 1:10
// version: 1
(()=>{Java.perform(function(){let e="[ParallelSpacePro]";console.log(e+" ========================================"),console.log(e+" Force Pro \u2014 starting..."),console.log(e+" ========================================");function a(f,u,r,d,g,s){function i(){try{let n=Java.use(f)[u].overloads;if(!n||n.length===0)return!1;let o=0;return n.forEach(function(t){t.argumentTypes.length===0&&t.returnType.className==="boolean"&&(t.implementation=function(){return r},o++)}),o===0&&n.forEach(function(t){t.implementation=function(){return r},o++}),o>0?(console.log(e+" [\u2713] "+s+" \u2192 "+r+" ("+o+" overload(s))"),!0):!1}catch{return!1}}if(i())return;let c=1,m=setInterval(function(){c++;let l=i();(l||c>=d)&&(l||console.log(e+" [\u2717] "+s+" failed after "+c+" attempts"),clearInterval(m))},g)}a("com.lbe.parallel.td","J",!0,30,200,"td.J() [billing gate]"),a("com.lbe.parallel.de","l",!0,30,200,"de.l() [direct SP read]"),console.log(e+" ========================================"),console.log(e+" All hooks scheduled. Pro should be unlocked."),console.log(e+" ========================================")});})();
