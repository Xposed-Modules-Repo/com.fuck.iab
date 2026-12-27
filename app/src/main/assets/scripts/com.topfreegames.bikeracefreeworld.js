// name: Bike Race
// url: https://play.google.com/store/apps/details?id=com.topfreegames.bikeracefreeworld
// author: staleroot
// description: Unlocks all paid features in Bike Race: Free World by bypassing receipt verification, making purchases appear valid.
// modified-at: 22/9/2026 13:25
// version: 1
(()=>{setTimeout(()=>{Java.perform(()=>{var i=Java.use("com.tfg.libs.billing.google.verifier.ReceiptVerifier");i.verifyReceipt.overload("com.tfg.libs.billing.google.PurchaseCompat","com.tfg.libs.billing.google.verifier.ReceiptVerifier$ReceiptValidatorListener").implementation=function(e,r){this.addVerifiedPurchase(e),this.stopTasksForPurchase(e),this.removeUnverifiedPurchase(e),r.onValidReceipt(e)}})},0);})();
