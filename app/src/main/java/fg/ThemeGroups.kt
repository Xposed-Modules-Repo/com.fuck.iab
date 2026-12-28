package fg

import android.app.Activity
import android.content.Context
import androidx.core.content.edit
import com.fuck.iab.R
import com.fuck.iab.Custom
import com.fuck.iab.customThemeColor
import com.google.android.material.color.DynamicColors
import com.google.android.material.color.DynamicColorsOptions
import com.google.android.material.color.ThemeUtils

/**
 * The four dark color groups the Settings page offers. The first one is the app's own palette,
 * the rest come from Material's color engine over well-known seeds. Every group is dark; only
 * the accent colors change. On top of the groups, Settings can turn on dynamic color, which
 * layers the wallpaper palette over the selected group on Android 12+, and AMOLED, which paints
 * every surface true black.
 */
object ThemeGroups {

    data class Group(val name: String, val swatch: Int, val style: Int)

    private const val PREFS = "settings"
    private const val KEY = "theme_group"
    private const val KEY_DYNAMIC = "dynamic_color"
    private const val KEY_AMOLED = "amoled"
    private val KEY_CUSTOM_COLOR = customThemeColor()

    const val CUSTOM_INDEX = 4
    const val DEFAULT_CUSTOM_COLOR = 0xFFFF6B9D.toInt()

    val all = listOf(
        Group("Amber", 0xFFFFB866.toInt(), R.style.Theme_F),
        Group("Purple", 0xFFCFBCFF.toInt(), R.style.Theme_F_Purple),
        Group("Blue", 0xFFB2C5FF.toInt(), R.style.Theme_F_Blue),
        Group("Green", 0xFF85D98E.toInt(), R.style.Theme_F_Green),
        Group(Custom(), DEFAULT_CUSTOM_COLOR, R.style.Theme_F)
    )

    fun current(context: Context): Int =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt(KEY, 0)

    /** Whether the accent colors come from the wallpaper instead of the selected group. */
    fun dynamicEnabled(context: Context): Boolean =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_DYNAMIC, false)

    /** Whether every surface is painted true black on top of the group. */
    fun amoledEnabled(context: Context): Boolean =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_AMOLED, false)

    /** Saved custom accent seed color selected via the color wheel. */
    fun customColor(context: Context): Int =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getInt(KEY_CUSTOM_COLOR, DEFAULT_CUSTOM_COLOR)

    /** Applies the saved group to an activity, before its content is set. Dynamic color layers
     *  the wallpaper palette over the group, the custom wheel uses a content-based Material 3
     *  palette, and the black overlay is applied last, so true-black surfaces always win. */
    fun apply(activity: Activity) {
        val index = current(activity).coerceIn(0, all.lastIndex)
        activity.setTheme(all[index].style)
        if (dynamicEnabled(activity) && DynamicColors.isDynamicColorAvailable()) {
            DynamicColors.applyToActivityIfAvailable(activity)
        } else if (index == CUSTOM_INDEX && DynamicColors.isDynamicColorAvailable()) {
            DynamicColors.applyToActivityIfAvailable(
                activity,
                DynamicColorsOptions.Builder()
                    .setContentBasedSource(customColor(activity))
                    .build()
            )
            // Keep surfaces, backgrounds, outlines, and text identical to the preset themes;
            // only the primary/secondary accent roles come from the chosen wheel color.
            ThemeUtils.applyThemeOverlay(activity, R.style.ThemeOverlay_F_NeutralSurfaces)
        }
        if (amoledEnabled(activity)) {
            ThemeUtils.applyThemeOverlay(activity, R.style.ThemeOverlay_F_Amoled)
        }
    }

    fun select(context: Context, index: Int) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit { putInt(KEY, index) }
    }

    fun setCustomColor(context: Context, color: Int) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit {
            putInt(KEY_CUSTOM_COLOR, color)
            putInt(KEY, CUSTOM_INDEX)
            putBoolean(KEY_DYNAMIC, false)
        }
    }

    fun setDynamic(context: Context, enabled: Boolean) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit { putBoolean(KEY_DYNAMIC, enabled) }
    }

    fun setAmoled(context: Context, enabled: Boolean) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit { putBoolean(KEY_AMOLED, enabled) }
    }
}
