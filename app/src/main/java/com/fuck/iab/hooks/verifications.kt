package com.fuck.iab.hooks

import android.content.Context
import android.content.Context.MODE_PRIVATE
import com.fuck.iab.Appsflyer
import com.fuck.iab.Base64_decoding_failed
import com.fuck.iab.Purchase_verification_failed
import com.fuck.iab.UnitySendMessage
import com.fuck.iab._false
import com.fuck.iab._true
import com.fuck.iab.acknowledgementState
import com.fuck.iab.boolean
import com.fuck.iab.com_ea_nimble_NimbleApplicationConfiguration
import com.fuck.iab.com_ea_nimble_mtx_enableVerification
import com.fuck.iab.com_ea_nimble_mtx_googleplay_GooglePlayTransaction
import com.fuck.iab.com_ea_nimble_mtx_reportingEnabled
import com.fuck.iab.com_unity3d_player_UnityPlayer
import com.fuck.iab.consumptionState
import com.fuck.iab.developerPayload
import com.fuck.iab.didReceivePurchaseRevenueValidationInfo
import com.fuck.iab.fuck_iab
import com.fuck.iab.getConfigValueAsString
import com.fuck.iab.getError
import com.fuck.iab.getInstance
import com.fuck.iab.inapp
import com.fuck.iab.ir_cafebazaar_poolakey_security_PurchaseVerifier
import com.fuck.iab.java_lang_Boolean
import com.fuck.iab.java_lang_Exception
import com.fuck.iab.java_lang_String
import com.fuck.iab.kind
import com.fuck.iab.obfuscatedExternalAccountId
import com.fuck.iab.obfuscatedExternalProfileId
import com.fuck.iab.orderId
import com.fuck.iab.productId
import com.fuck.iab.productPurchase
import com.fuck.iab.purchaseState
import com.fuck.iab.purchaseTime
import com.fuck.iab.purchaseTimeMillis
import com.fuck.iab.purchaseToken
import com.fuck.iab.purchaseType
import com.fuck.iab.quantity
import com.fuck.iab.regionCode
import com.fuck.iab.success
import com.fuck.iab.token
import com.fuck.iab.verify
import com.fuck.iab.void
import io.github.libxposed.api.XposedInterface.HookBuilder
import org.json.JSONObject
import org.luckypray.dexkit.DexKitBridge
import java.lang.reflect.Executable
import java.security.PublicKey

fun hookPurchaseVerificationMethods(
    app: Context,
    hook: (origin: Executable) -> HookBuilder,
    log: (text: String) -> Unit,
    classLoader: ClassLoader,
    bridge: DexKitBridge
) {
    var methods = bridge.findMethod {
        matcher {
            returnType = boolean()
            // paramTypes(String::class.java, String::class.java, String::class.java)
            usingStrings(
                Purchase_verification_failed(),
                Base64_decoding_failed()
            )
        }
    }
    for (m in methods) {
        try {
            val method = m.getMethodInstance(classLoader)
//            log("hooking ${getMethodAsString(method)}")
            hook(method).intercept {
                true
            }
        } catch (e: Exception) {

        }
    }

    methods = bridge.findMethod {
        matcher {
            returnType = boolean()
            paramTypes(PublicKey::class.java, String::class.java, String::class.java)
            invokeMethods {
                add {
                    name = getInstance()
                    paramTypes(String::class.java)
                }
            }
        }
    }
    for (m in methods) {
        try {
            val method = m.getMethodInstance(classLoader)
//                log("** hooking ${getMethodAsString(method)}")
            hook(method).intercept {
                true
            }
        } catch (e: Exception) {

        }
    }

    methods = bridge.findMethod {
        matcher {
            returnType = java_lang_Boolean()
            paramTypes(PublicKey::class.java, String::class.java, String::class.java)
            invokeMethods {
                add {
                    name = getInstance()
                    paramTypes(String::class.java)
                }
            }
        }
    }
    for (m in methods) {
        val method = m.getMethodInstance(classLoader)
//            log("** hooking ${getMethodAsString(method)}")
        hook(method).intercept {
            java.lang.Boolean.TRUE
        }
    }

    try {
        hook(
            Class.forName(ir_cafebazaar_poolakey_security_PurchaseVerifier()).getDeclaredMethod(
                verify(),
                PublicKey::class.java,
                String::class.java,
                String::class.java
            )
        ).intercept { chain ->
            true
        }
    } catch (e: Exception) {

    }

    try {
        val m = bridge.findMethod {
            matcher {
                name = getError()
                returnType = java_lang_Exception()
                paramCount = 0
                declaredClass = com_ea_nimble_mtx_googleplay_GooglePlayTransaction()
            }
        }.singleOrNull()
        if (m != null) {
            val method = m.getMethodInstance(classLoader)
//            log("** hooking ${getMethodAsString(method)}")
            hook(method).intercept { chain ->
                null
            }
        }
    } catch (e: Exception) {

    }

    try {
        val m = bridge.findMethod {
            matcher {
                name = getConfigValueAsString()
                returnType = java_lang_String()
                paramTypes(java_lang_String())
                declaredClass = com_ea_nimble_NimbleApplicationConfiguration()
            }
        }.singleOrNull()
        if (m != null) {
            val method = m.getMethodInstance(classLoader)
//            log("** hooking ${getMethodAsString(method)}")
            hook(method).intercept { chain ->
                if (chain.args[0] == com_ea_nimble_mtx_enableVerification()) {
                    return@intercept _false()
                } else if (chain.args[0] == com_ea_nimble_mtx_reportingEnabled()) {
                    return@intercept _false()
                } else {
                    chain.proceed()
                }
            }
        }
    } catch (e: Exception) {

    }

    try {
        val m = bridge.findMethod {
            matcher {
                name = UnitySendMessage()
                returnType = void()
                paramTypes(java_lang_String(), java_lang_String(), java_lang_String())
                declaredClass = com_unity3d_player_UnityPlayer()
            }
        }.singleOrNull()
        if (m != null) {
            val method = m.getMethodInstance(classLoader)
//                log("** hooking ${getMethodAsString(method)}")
            hook(method).intercept { chain ->
                val arg1 = chain.args[0] as String
                val arg2 = chain.args[1] as String
                val arg3 = chain.args[2] as String

                if (arg1 == Appsflyer() && arg2 == didReceivePurchaseRevenueValidationInfo()) {
                    val json = JSONObject(arg3)

                    val success = json.getString(success())
                    val token = json.getString(token())

                    if (success == _false()) {
                        val prefs = app.getSharedPreferences(fuck_iab(), MODE_PRIVATE)

                        val value = prefs.getString(token, "")

                        if (value == "") return@intercept chain.proceed()

                        val json = try {
                            JSONObject(value!!)
                        } catch (_: Exception) {
                            return@intercept chain.proceed()
                        }

                        val map = HashMap<String, Any>()
                        val map2 = HashMap<String, Any>()
                        map[token()] = token
                        map[success()] = _true()

                        map2[productId()] = json.getString(productId())
                        map2[purchaseState()] = json.getInt(purchaseState())
                        map2[kind()] = inapp()
                        map2[purchaseTimeMillis()] = try {
                            json.getLong(purchaseTime()).toString()
                        } catch (e: Exception) {
                            System.currentTimeMillis().toString()
                        }
                        map2[consumptionState()] = 0
                        map2[developerPayload()] = try {
                            json.getString(developerPayload())
                        } catch (e: Exception) {
                            developerPayload()
                        }
                        map2[orderId()] = json.getString(orderId())
                        map2[purchaseType()] = 0
                        map2[acknowledgementState()] = 1
                        map2[purchaseToken()] = token
                        map2[quantity()] = 1
                        map2[obfuscatedExternalAccountId()] = obfuscatedExternalAccountId()
                        map2[obfuscatedExternalProfileId()] = obfuscatedExternalProfileId()
                        map2[regionCode()] = regionCode()
                        map[productPurchase()] = map2

                        return@intercept chain.proceed(arrayOf(arg1, arg2, JSONObject(map).toString()))
                    }
                }
                chain.proceed()
            }
        }
    } catch (e: Exception) {

    }
}