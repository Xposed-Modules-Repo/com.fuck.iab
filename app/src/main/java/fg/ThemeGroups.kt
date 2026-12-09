package fg

import android.app.Activity
import android.content.Context
import androidx.core.content.edit
import com.fuck.iab.R

/**
 * The four dark color groups the Settings page offers. The first one is the app's own palette,
 * the rest come from Material's color engine over well-known seeds. Every group is dark; only
 * the accent colors change.
 */
object ThemeGroups {

    data class Group(val name: String, val swatch: Int, val style: Int)

    private const val PREFS = "settings"
    private const val KEY = "theme_group"

    val all = listOf(
        Group("Amber", 0xFFFFB866.toInt(), R.style.Theme_F),
        Group("Purple", 0xFFCFBCFF.toInt(), R.style.Theme_F_Purple),
        Group("Blue", 0xFFB2C5FF.toInt(), R.style.Theme_F_Blue),
        Group("Green", 0xFF85D98E.toInt(), R.style.Theme_F_Green)
    )

    fun current(context: Context): Int =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt(KEY, 0)

    /** Applies the saved group to an activity, before its content is set. */
    fun apply(activity: Activity) {
        val index = current(activity).coerceIn(0, all.lastIndex)
        activity.setTheme(all[index].style)
    }

    fun select(context: Context, index: Int) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit { putInt(KEY, index) }
    }
}