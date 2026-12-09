package fg

import android.app.Activity
import android.content.Context
import androidx.core.content.edit
import com.fuck.iab.R
import com.google.android.material.color.DynamicColors

/**
 * The four dark color groups the Settings page offers. The first one is the app's own palette,
 * the rest come from Material's color engine over well-known seeds. Every group is dark; only
 * the accent colors change. On top of the groups, Settings can turn on dynamic color, which
 * layers the wallpaper palette over the selected group on Android 12+.
 */
object ThemeGroups {

    data class Group(val name: String, val swatch: Int, val style: Int)

    private const val PREFS = "settings"
    private const val KEY = "theme_group"
    private const val KEY_DYNAMIC = "dynamic_color"

    val all = listOf(
        Group("Amber", 0xFFFFB866.toInt(), R.style.Theme_F),
        Group("Purple", 0xFFCFBCFF.toInt(), R.style.Theme_F_Purple),
        Group("Blue", 0xFFB2C5FF.toInt(), R.style.Theme_F_Blue),
        Group("Green", 0xFF85D98E.toInt(), R.style.Theme_F_Green)
    )

    fun current(context: Context): Int =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt(KEY, 0)

    /** Whether the accent colors come from the wallpaper instead of the selected group. */
    fun dynamicEnabled(context: Context): Boolean =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_DYNAMIC, false)

    /** Applies the saved group to an activity, before its content is set. With dynamic color on,
     *  the wallpaper palette is layered over the group theme. */
    fun apply(activity: Activity) {
        val index = current(activity).coerceIn(0, all.lastIndex)
        activity.setTheme(all[index].style)
        if (dynamicEnabled(activity) && DynamicColors.isDynamicColorAvailable()) {
            DynamicColors.applyToActivityIfAvailable(activity)
        }
    }

    fun select(context: Context, index: Int) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit { putInt(KEY, index) }
    }

    fun setDynamic(context: Context, enabled: Boolean) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit { putBoolean(KEY_DYNAMIC, enabled) }
    }
}