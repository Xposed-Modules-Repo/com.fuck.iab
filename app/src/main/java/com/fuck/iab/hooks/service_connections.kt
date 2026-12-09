package com.fuck.iab.hooks

import android.content.ComponentName
import android.content.Context
import android.os.IBinder
import com.fuck.iab.FakeBinder
import com.fuck.iab.android_content_ServiceConnection
import com.fuck.iab.com_android_vending
import com.fuck.iab.onServiceConnected
import io.github.libxposed.api.XposedInterface.HookBuilder
import org.luckypray.dexkit.DexKitBridge
import java.lang.reflect.Executable

fun hookOnServiceConnected(
    app: Context,
    iabProviders: Map<String, String>,
    hook: (origin: Executable) -> HookBuilder,
    log: (text: String) -> Unit,
    classLoader: ClassLoader,
    bridge: DexKitBridge
) {
    try {
        val classes = bridge.findClass {
            matcher {
                addInterface(android_content_ServiceConnection())
            }
        }

//            log("found ${classes.size} android.content.ServiceConnection subclasses")

        classes.forEach { clazz ->
//                log("----> ${clazz.name}")

            clazz.methods.forEach {
                if (it.name != onServiceConnected()) return@forEach

                val onServiceConnectedMethod = it.getMethodInstance(classLoader)
//                    log("hooking ${it.name}")
                hook(onServiceConnectedMethod).intercept { chain ->

                    val componentName = chain.args[0] as ComponentName
                    val realBinder = chain.args[1] as IBinder

//                        log("component name = $componentName")
//                        log("binder = ${realBinder.javaClass}")

                    if (iabProviders[componentName.packageName] == componentName.className) {
                        val isGoogle = componentName.packageName == com_android_vending()
                        return@intercept chain.proceed(arrayOf(chain.args[0], FakeBinder(app, isGoogle, realBinder, log)))
                    }

                    return@intercept chain.proceed()
                }
            }
        }
    } catch (e: Exception) {
//            e.printStackTrace()
//            log(Log.ERROR, TAG, e.message!!)
    }
}