package fg

import android.app.Activity
import android.content.Context
import androidx.core.content.edit
import com.fuck.iab.Custom
import com.fuck.iab.R
import com.fuck.iab.customThemeColor
import com.google.android.material.color.ColorResourcesOverride
import com.google.android.material.color.DynamicColors
import com.google.android.material.color.ThemeUtils
import com.google.android.material.color.utilities.CorePalette
import com.google.android.material.color.utilities.DynamicScheme
import com.google.android.material.color.utilities.Hct
import com.google.android.material.color.utilities.TonalPalette
import com.google.android.material.color.utilities.Variant
import kotlin.math.max

/**
 * The dark color groups the Settings page offers. The first one is the app's own palette,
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
     *  the wallpaper palette over the group, and the black overlay is applied last, so the
     *  true-black surfaces also win over the wallpaper colors. */
    fun apply(activity: Activity) {
        val index = current(activity).coerceIn(0, all.lastIndex)
        activity.setTheme(all[index].style)
        if (dynamicEnabled(activity) && DynamicColors.isDynamicColorAvailable()) {
            DynamicColors.applyToActivityIfAvailable(activity)
        } else if (index == CUSTOM_INDEX) {
            applyCustomPalette(activity)
        }
        if (amoledEnabled(activity)) {
            ThemeUtils.applyThemeOverlay(activity, R.style.ThemeOverlay_F_Amoled)
        }
    }

    private fun applyCustomPalette(activity: Activity) {
        val seed = customColor(activity)

        // Reuse an existing preset when its seed is selected again. This preserves the exact
        // XML values, including the few places where HCT rounding differs from the old palette.
        val presetIndex = all.subList(0, CUSTOM_INDEX).indexOfFirst { it.swatch == seed }
        if (presetIndex >= 0) {
            activity.setTheme(all[presetIndex].style)
            return
        }

        val palette = generatePalette(seed)
        val colors = mapOf(
            R.color.my_primary to palette[0],
            R.color.my_on_primary to palette[1],
            R.color.my_primary_container to palette[2],
            R.color.my_on_primary_container to palette[3],
            R.color.my_secondary to palette[4],
            R.color.my_on_secondary to palette[5],
            R.color.my_secondary_container to palette[6],
            R.color.my_on_secondary_container to palette[7]
        )
        val override = ColorResourcesOverride.getInstance() ?: return
        if (!override.applyIfPossible(activity, colors)) return

        // ColorResourcesOverride also installs Material's personalized overlay. Reapply the
        // app theme so the other attributes and the floating bottom-bar surfaces stay unchanged.
        ThemeUtils.applyThemeOverlay(activity, R.style.Theme_F)
    }

    /** Builds a Material 3 dark scheme from the selected seed's HCT hue and chroma. */
    private fun generatePalette(seed: Int): List<Int> {
        val hct = Hct.fromInt(seed)
        val core = CorePalette.of(seed)
        val scheme = DynamicScheme(
            hct,
            Variant.TONAL_SPOT,
            true,
            0.0,
            TonalPalette.fromHueAndChroma(hct.hue, max(48.0, hct.chroma)),
            TonalPalette.fromHueAndChroma(hct.hue, 16.0),
            core.a3,
            core.n1,
            core.n2
        )
        return listOf(
            scheme.primary,
            scheme.onPrimary,
            scheme.primaryContainer,
            scheme.onPrimaryContainer,
            scheme.secondary,
            scheme.onSecondary,
            scheme.secondaryContainer,
            scheme.onSecondaryContainer
        )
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
