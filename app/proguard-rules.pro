-dontwarn io.github.libxposed.annotation.**
-adaptresourcefilecontents META-INF/xposed/java_init.list
-keep,allowoptimization,allowobfuscation public class * extends io.github.libxposed.api.XposedModule {
    public <init>();
}
-keep public class * extends androidx.fragment.app.Fragment {
    public <init>();
}
-keepclassmembers class com.fuck.iab.NativeBridge {
    public static org.luckypray.dexkit.DexKitBridge dexKitBridge;
    public static void onPayloadReceived(java.lang.String);
}
-keep class org.luckypray.dexkit.** {
    public <methods>;
}
-repackageclasses 'fg'

# The logs page streams logcat filtered to the native FKIAB/FRIDA tags, so the app's own
# android.util.Log calls never appear there: strip them from release builds instead of shipping them.
-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int d(...);
    public static int i(...);
    public static int w(...);
    public static int e(...);
    public static int wtf(...);
}