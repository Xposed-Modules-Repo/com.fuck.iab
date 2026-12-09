package com.fuck.iab.hooks

import android.content.Context
import android.os.Handler
import android.widget.Toast
import com.fuck.iab.AppScope
import com.fuck.iab.Purchase_Successful
import com.fuck.iab.createOnSuccessListener
import com.fuck.iab.randomOrderId
import com.fuck.iab.randomString
import io.github.libxposed.api.XposedInterface.HookBuilder
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.luckypray.dexkit.DexKitBridge
import java.lang.reflect.Executable
import kotlin.time.Duration.Companion.milliseconds

fun hookRuStoreNewSdk(
    app: Context,
    hook: (origin: Executable) -> HookBuilder,
    log: (text: String) -> Unit,
    classLoader: ClassLoader,
    bridge: DexKitBridge
) {
    try {
        val getPurchaseAvailability = bridge.findMethod {
            matcher {
                name = "getPurchaseAvailability"
                declaredClass = "ru.rustore.sdk.pay.PurchaseInteractor"
            }
        }.singleOrNull() ?: error("getPurchaseAvailability method not found")

        val getProducts = bridge.findMethod {
            matcher {
                name = "getProducts"
                declaredClass = "ru.rustore.sdk.pay.ProductInteractor"
            }
        }.singleOrNull() ?: error("getProducts method not found")

        val getPurchases = bridge.findMethod {
            matcher {
                name = "getPurchases"
                declaredClass = "ru.rustore.sdk.pay.PurchaseInteractor"
            }
        }.singleOrNull() ?: error("getPurchases method not found")

        val purchase = bridge.findMethod {
            matcher {
                name = "purchase"
                declaredClass = "ru.rustore.sdk.pay.PurchaseInteractor"
            }
        }.singleOrNull() ?: error("purchase method not found")

        val getUserAuthorizationStatus = bridge.findMethod {
            matcher {
                name = "getUserAuthorizationStatus"
                declaredClass = "ru.rustore.sdk.pay.UserInteractor"
            }
        }.singleOrNull() ?: error("getUserAuthorizationStatus method not found")

        val proceedIntent = bridge.findMethod {
            matcher {
                name = "proceedIntent"
                declaredClass = "ru.rustore.sdk.pay.IntentInteractor"
            }
        }.singleOrNull() ?: error("proceedIntent method not found")

        val addOnSuccessListener = bridge.findMethod {
            matcher {
                paramCount = 1
                name = "addOnSuccessListener"
                declaredClass = "ru.rustore.sdk.core.tasks.Task"
            }
        }.singleOrNull() ?: error("addOnSuccessListener method not found")

        val OnSuccessListenerClass = bridge.findClass {
            matcher {
                className = "ru.rustore.sdk.core.tasks.OnSuccessListener"
            }
        }.singleOrNull() ?: error("OnSuccessListenerClass class not found")

        val TaskClass = classLoader.loadClass("ru.rustore.sdk.core.tasks.Task")

        val authorizedClass = classLoader.loadClass("ru.rustore.sdk.pay.model.UserAuthorizationStatus")
        val ProductClass = classLoader.loadClass("ru.rustore.sdk.pay.model.Product")
        val ProductPurchaseResultClass = classLoader.loadClass("ru.rustore.sdk.pay.model.ProductPurchaseResult")
        val OrderIdClass = classLoader.loadClass("ru.rustore.sdk.pay.model.OrderId")
        val PurchaseIdClass = classLoader.loadClass("ru.rustore.sdk.pay.model.PurchaseId")
        val ProductIdClass = classLoader.loadClass("ru.rustore.sdk.pay.model.ProductId")
        val InvoiceIdClass = classLoader.loadClass("ru.rustore.sdk.pay.model.InvoiceId")
        val PurchaseTypeClass = classLoader.loadClass("ru.rustore.sdk.pay.model.PurchaseType")
        val ProductTypeClass = classLoader.loadClass("ru.rustore.sdk.pay.model.ProductType")
        val QuantityClass = classLoader.loadClass("ru.rustore.sdk.pay.model.Quantity")


        var purchaseAvailabilityTask: Any? = null
        var ProductsTask: Any? = null
        var PurchasesTask: Any? = null
        var PurchaseTask: Any? = null
        var UserAuthorizationStatusTask: Any? = null

        var productsOnSuccessListener: Any? = null
        var userAuthorizationSuccessListener: Any? = null

        val productMap = hashMapOf<Any, Any>()

        var purchaseProductId: Any? = null
        var selectedPurchaseType: Any? = null


        val fakeProductsOnSuccessListener = createOnSuccessListener(
            classLoader,
            OnSuccessListenerClass.getInstance(classLoader)
        ) {
            val onSuccess = productsOnSuccessListener!!.javaClass.getMethod("onSuccess", Any::class.java)

            if (it == null) {
                onSuccess.invoke(productsOnSuccessListener, it)
            }

//            log("fakeProductsOnSuccessListener callback is called. result: $it, ${it!!.javaClass}")

            if (productsOnSuccessListener == null) return@createOnSuccessListener

            val list = it as ArrayList<*>
            for (product in list) {

                val productIdField = ProductClass.getDeclaredField("productId")
                productIdField.isAccessible = true
                val productId = productIdField.get(product)!!

                productMap[productId] = product

                val amountLabelField = ProductClass.getDeclaredField("amountLabel")
                amountLabelField.isAccessible = true

                val amountLabelValueField = amountLabelField.type.getDeclaredField("value")
                amountLabelValueField.isAccessible = true

                val priceField = ProductClass.getDeclaredField("price")
                priceField.isAccessible = true

                val priceValueField = priceField.type.getDeclaredField("value")
                priceValueField.isAccessible = true

                amountLabelValueField.set(amountLabelField.get(product), "0 руб")
                priceValueField.set(priceField.get(product), 1)
            }

            onSuccess.invoke(productsOnSuccessListener, it)
        }

        val fakeOnSuccessListener = createOnSuccessListener(
            classLoader,
            OnSuccessListenerClass.getInstance(classLoader)
        ) {
//            log("fakeOnSuccessListener callback is called. result: $it")
        }

        hook(getPurchaseAvailability.getMethodInstance(classLoader)).intercept { chain ->
            purchaseAvailabilityTask = chain.proceed()
//            log("getPurchaseAvailability called! task: $purchaseAvailabilityTask")
            purchaseAvailabilityTask
        }

        hook(getProducts.getMethodInstance(classLoader)).intercept { chain ->
            ProductsTask = chain.proceed()
//            log("getProducts called! task: $ProductsTask")
            ProductsTask
        }

        hook(getPurchases.getMethodInstance(classLoader)).intercept { chain ->
            PurchasesTask = chain.proceed()
//            log("getPurchases called! task: $PurchasesTask")
            PurchasesTask
        }

        hook(purchase.getMethodInstance(classLoader)).intercept { chain ->
//            PurchaseTask = chain.proceed(arrayOf(chain.args[0], chain.args[1], chain.args[2], null))

            val productPurchaseParams = chain.args[0]
            val purchaseType = chain.args[1]

//            log("productPurchaseParams = $productPurchaseParams")
//            log("purchaseType = $purchaseType")
//            log("theme = ${chain.args[2]}")

            val getProductIdMethod = productPurchaseParams.javaClass.getDeclaredMethod("getProductId")

            purchaseProductId = getProductIdMethod.invoke(productPurchaseParams)
            selectedPurchaseType = purchaseType

//            log("product id = $purchaseProductId")

            val constructor = TaskClass.getDeclaredConstructor()
            constructor.isAccessible = true
            PurchaseTask = constructor.newInstance()

//            log("purchase called! task: $PurchaseTask")
            PurchaseTask
        }

        hook(getUserAuthorizationStatus.getMethodInstance(classLoader)).intercept { chain ->
            UserAuthorizationStatusTask = chain.proceed()
//            log("getUserAuthorizationStatus called! task: $UserAuthorizationStatusTask")
            UserAuthorizationStatusTask
        }

        hook(proceedIntent.getMethodInstance(classLoader)).intercept { chain ->
//            log("proceedIntent called!")
        }

        hook(addOnSuccessListener.getMethodInstance(classLoader)).intercept { chain ->
//            log("addOnSuccessListener called!: ${chain.thisObject}")

            if (chain.thisObject == purchaseAvailabilityTask) {
                return@intercept chain.proceed()
//                return@intercept chain.thisObject
            }

            if (chain.thisObject == ProductsTask) {
                productsOnSuccessListener = chain.args[0]
                return@intercept chain.proceed(arrayOf(fakeProductsOnSuccessListener))
            }

            if (chain.thisObject == PurchasesTask) {

                // restore purchase?
//                val listener = chain.args[0]
//
//                val onSuccess = listener.javaClass.getMethod("onSuccess", Any::class.java)
//
//                AppScope.launch {
//                    delay(500.milliseconds)
//                    Handler(app.mainLooper).post {
//                        onSuccess.invoke(listener, ??????????????)
//                    }
//                }
//
//                return@intercept chain.thisObject


                return@intercept chain.proceed()
            }

            if (chain.thisObject == UserAuthorizationStatusTask) {
                val listener = chain.args[0]

//                val result = chain.proceed(arrayOf(fakeOnSuccessListener))

                val onSuccess = listener.javaClass.getMethod("onSuccess", Any::class.java)

                val authorized = authorizedClass.getField("AUTHORIZED").get(null)

                AppScope.launch {
                    delay(500.milliseconds)
                    Handler(app.mainLooper).post {
                        onSuccess.invoke(listener, authorized)
                    }
                }

//                return@intercept result
                return@intercept chain.thisObject
            }

//            log("chain.thisObject = ${chain.thisObject}")
//            log("PurchaseTask = $PurchaseTask")

            if (chain.thisObject == PurchaseTask) {

                val listener = chain.args[0]

//                val result = chain.proceed(arrayOf(fakeOnSuccessListener))

                val onSuccess = listener.javaClass.getMethod("onSuccess", Any::class.java)

                val orderId = OrderIdClass.getDeclaredConstructor(String::class.java).newInstance(randomOrderId())
                val purchaseId = PurchaseIdClass.getDeclaredConstructor(String::class.java).newInstance(randomString(30))
                val invoiceId = InvoiceIdClass.getDeclaredConstructor(String::class.java).newInstance(randomString(30))

                val purchaseType = PurchaseTypeClass.getField("UNDEFINED").get(null)

                val quantity = QuantityClass.getDeclaredConstructor(Int::class.javaPrimitiveType).newInstance(1)

                val typeField = ProductClass.getDeclaredField("type")
                typeField.isAccessible = true

                val productType = if (productMap.containsKey(purchaseProductId)) {
                    typeField.get(productMap[purchaseProductId])
                } else {
                    ProductTypeClass.getField("NON_CONSUMABLE_PRODUCT").get(null)
                }

                val productPurchaseResult = ProductPurchaseResultClass.getDeclaredConstructor(
                    OrderIdClass,
                    PurchaseIdClass,
                    ProductIdClass,
                    InvoiceIdClass,
                    PurchaseTypeClass,
                    ProductTypeClass,
                    QuantityClass,
                    Boolean::class.javaPrimitiveType
                ).newInstance(
                    orderId,
                    purchaseId,
                    purchaseProductId,
                    invoiceId,
                    purchaseType,
                    productType,
                    quantity,
                    false
                )

//                log("productPurchaseResult = $productPurchaseResult")

//                val setTaskResult = TaskClass.getDeclaredMethod("setTaskResult", Any::class.java)
//                setTaskResult.isAccessible = true

                AppScope.launch {
                    delay(2000.milliseconds)
                    Handler(app.mainLooper).post {
                        Toast.makeText(app, Purchase_Successful(), Toast.LENGTH_SHORT).show()

//                        setTaskResult.invoke(PurchaseTask, productPurchaseResult)
                        onSuccess.invoke(listener, productPurchaseResult)
                    }
                }

                return@intercept chain.thisObject
            }

            chain.proceed(arrayOf(fakeOnSuccessListener))
        }

//        Handler(app.mainLooper).post {
//            Toast.makeText(app, "RuStore new pay sdk detected!", Toast.LENGTH_SHORT).show()
//        }

    } catch (e: Exception) {
//        e.printStackTrace()
//        log(e.message!!)
    }


}