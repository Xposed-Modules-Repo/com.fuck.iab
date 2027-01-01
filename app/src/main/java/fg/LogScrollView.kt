package fg

import android.content.Context
import android.util.AttributeSet
import android.graphics.Rect
import android.view.View
import android.widget.ScrollView

/**
 * The logs page ScrollView.
 *
 * The log TextView is selectable, so after every append the framework calls
 * TextView.bringPointIntoView before the next draw and asks this ScrollView to scroll the
 * selection caret into view. With auto-scroll off, that request drags the view back toward
 * the bottom on every draw, so allowChildScrollRequests gates those framework-driven
 * requests; user-initiated scrolling never goes through this method.
 */
class LogScrollView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = 0
) : ScrollView(context, attrs, defStyleAttr) {

    /** When false, framework "scroll child into view" requests are ignored. */
    var allowChildScrollRequests: Boolean = true

    override fun requestChildRectangleOnScreen(
        child: View,
        rect: Rect,
        immediate: Boolean
    ): Boolean {
        if (!allowChildScrollRequests) return true
        return super.requestChildRectangleOnScreen(child, rect, immediate)
    }
}