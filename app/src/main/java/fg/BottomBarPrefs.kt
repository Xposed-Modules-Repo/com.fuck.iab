package fg

import android.content.Context
import androidx.core.content.edit
import com.fuck.iab.barBottomOffsetDp
import com.fuck.iab.barCornerRadiusDp
import com.fuck.iab.barFloating
import com.fuck.iab.barHeightDp
import com.fuck.iab.barIconOffsetXDp
import com.fuck.iab.barIconOffsetYDp
import com.fuck.iab.barItemSpacingDp
import com.fuck.iab.barOpacityPercent
import com.fuck.iab.barStrokeWidthDp
import com.fuck.iab.barWidthPercent
import com.fuck.iab.settings

/**
 * Preferences for the bottom navigation bar appearance and layout.
 * Stored in the same "settings" SharedPreferences used by ThemeGroups.
 */
object BottomBarPrefs {

    private val PREFS = settings()

    private val KEY_FLOATING = barFloating()
    private val KEY_WIDTH_PERCENT = barWidthPercent()
    private val KEY_HEIGHT_DP = barHeightDp()
    private val KEY_BOTTOM_OFFSET_DP = barBottomOffsetDp()
    private val KEY_CORNER_RADIUS_DP = barCornerRadiusDp()
    private val KEY_STROKE_WIDTH_DP = barStrokeWidthDp()
    private val KEY_OPACITY_PERCENT = barOpacityPercent()
    private val KEY_ITEM_SPACING_DP = barItemSpacingDp()
    private val KEY_ICON_OFFSET_X_DP = barIconOffsetXDp()
    private val KEY_ICON_OFFSET_Y_DP = barIconOffsetYDp()

    const val DEFAULT_FLOATING = true
    const val DEFAULT_WIDTH_PERCENT = 90
    const val DEFAULT_HEIGHT_DP = 70
    const val DEFAULT_BOTTOM_OFFSET_DP = 14
    const val DEFAULT_CORNER_RADIUS_DP = 28
    const val DEFAULT_STROKE_WIDTH_DP = 1
    const val DEFAULT_OPACITY_PERCENT = 96
    const val DEFAULT_ITEM_SPACING_DP = 4
    const val DEFAULT_ICON_OFFSET_X_DP = 0
    const val DEFAULT_ICON_OFFSET_Y_DP = 5

    data class Config(
        val floating: Boolean = DEFAULT_FLOATING,
        val widthPercent: Int = DEFAULT_WIDTH_PERCENT,
        val heightDp: Int = DEFAULT_HEIGHT_DP,
        val bottomOffsetDp: Int = DEFAULT_BOTTOM_OFFSET_DP,
        val cornerRadiusDp: Int = DEFAULT_CORNER_RADIUS_DP,
        val strokeWidthDp: Int = DEFAULT_STROKE_WIDTH_DP,
        val opacityPercent: Int = DEFAULT_OPACITY_PERCENT,
        val itemSpacingDp: Int = DEFAULT_ITEM_SPACING_DP,
        val iconOffsetXDp: Int = DEFAULT_ICON_OFFSET_X_DP,
        val iconOffsetYDp: Int = DEFAULT_ICON_OFFSET_Y_DP
    )

    private fun prefs(context: Context) =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun load(context: Context): Config {
        val p = prefs(context)
        return Config(
            floating = p.getBoolean(KEY_FLOATING, DEFAULT_FLOATING),
            widthPercent = p.getInt(KEY_WIDTH_PERCENT, DEFAULT_WIDTH_PERCENT).coerceIn(55, 100),
            heightDp = p.getInt(KEY_HEIGHT_DP, DEFAULT_HEIGHT_DP).coerceIn(56, 96),
            bottomOffsetDp = p.getInt(KEY_BOTTOM_OFFSET_DP, DEFAULT_BOTTOM_OFFSET_DP).coerceIn(4, 48),
            cornerRadiusDp = p.getInt(KEY_CORNER_RADIUS_DP, DEFAULT_CORNER_RADIUS_DP).coerceIn(0, 40),
            strokeWidthDp = p.getInt(KEY_STROKE_WIDTH_DP, DEFAULT_STROKE_WIDTH_DP).coerceIn(0, 4),
            opacityPercent = p.getInt(KEY_OPACITY_PERCENT, DEFAULT_OPACITY_PERCENT).coerceIn(20, 100),
            itemSpacingDp = p.getInt(KEY_ITEM_SPACING_DP, DEFAULT_ITEM_SPACING_DP).coerceIn(0, 48),
            iconOffsetXDp = p.getInt(KEY_ICON_OFFSET_X_DP, DEFAULT_ICON_OFFSET_X_DP).coerceIn(-48, 48),
            iconOffsetYDp = p.getInt(KEY_ICON_OFFSET_Y_DP, DEFAULT_ICON_OFFSET_Y_DP).coerceIn(-12, 12)
        )
    }

    fun setFloating(context: Context, value: Boolean) {
        prefs(context).edit { putBoolean(KEY_FLOATING, value) }
    }

    fun setWidthPercent(context: Context, value: Int) {
        prefs(context).edit { putInt(KEY_WIDTH_PERCENT, value.coerceIn(55, 100)) }
    }

    fun setHeightDp(context: Context, value: Int) {
        prefs(context).edit { putInt(KEY_HEIGHT_DP, value.coerceIn(56, 96)) }
    }

    fun setBottomOffsetDp(context: Context, value: Int) {
        prefs(context).edit { putInt(KEY_BOTTOM_OFFSET_DP, value.coerceIn(4, 48)) }
    }

    fun setCornerRadiusDp(context: Context, value: Int) {
        prefs(context).edit { putInt(KEY_CORNER_RADIUS_DP, value.coerceIn(0, 40)) }
    }

    fun setStrokeWidthDp(context: Context, value: Int) {
        prefs(context).edit { putInt(KEY_STROKE_WIDTH_DP, value.coerceIn(0, 4)) }
    }

    fun setOpacityPercent(context: Context, value: Int) {
        prefs(context).edit { putInt(KEY_OPACITY_PERCENT, value.coerceIn(20, 100)) }
    }

    fun setItemSpacingDp(context: Context, value: Int) {
        prefs(context).edit { putInt(KEY_ITEM_SPACING_DP, value.coerceIn(0, 48)) }
    }

    fun setIconOffsetXDp(context: Context, value: Int) {
        prefs(context).edit { putInt(KEY_ICON_OFFSET_X_DP, value.coerceIn(-48, 48)) }
    }

    fun setIconOffsetYDp(context: Context, value: Int) {
        prefs(context).edit { putInt(KEY_ICON_OFFSET_Y_DP, value.coerceIn(-12, 12)) }
    }

    fun reset(context: Context) {
        prefs(context).edit {
            putBoolean(KEY_FLOATING, DEFAULT_FLOATING)
            putInt(KEY_WIDTH_PERCENT, DEFAULT_WIDTH_PERCENT)
            putInt(KEY_HEIGHT_DP, DEFAULT_HEIGHT_DP)
            putInt(KEY_BOTTOM_OFFSET_DP, DEFAULT_BOTTOM_OFFSET_DP)
            putInt(KEY_CORNER_RADIUS_DP, DEFAULT_CORNER_RADIUS_DP)
            putInt(KEY_STROKE_WIDTH_DP, DEFAULT_STROKE_WIDTH_DP)
            putInt(KEY_OPACITY_PERCENT, DEFAULT_OPACITY_PERCENT)
            putInt(KEY_ITEM_SPACING_DP, DEFAULT_ITEM_SPACING_DP)
            putInt(KEY_ICON_OFFSET_X_DP, DEFAULT_ICON_OFFSET_X_DP)
            putInt(KEY_ICON_OFFSET_Y_DP, DEFAULT_ICON_OFFSET_Y_DP)
        }
    }
}
