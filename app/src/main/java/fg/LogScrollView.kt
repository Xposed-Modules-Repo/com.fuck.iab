package fg

import android.content.Context
import android.graphics.Rect
import android.os.SystemClock
import android.util.AttributeSet
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.widget.ScrollView

class LogScrollView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = 0
) : ScrollView(context, attrs, defStyleAttr) {

    var allowChildScrollRequests: Boolean = true

    var draggingAwayFromBottom: Boolean = false
        private set

    var followResumeAtMs: Long = 0
        private set

    private var downY = 0f
    private val dragSlop = ViewConfiguration.get(context).scaledTouchSlop

    fun followStillSettling(): Boolean = SystemClock.uptimeMillis() < followResumeAtMs

    // When the TextView takes ACTION_DOWN, onTouchEvent never sees it, so record it here
    override fun onInterceptTouchEvent(event: MotionEvent): Boolean {
        if (event.actionMasked == MotionEvent.ACTION_DOWN) downY = event.y
        return super.onInterceptTouchEvent(event)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> downY = event.y
            MotionEvent.ACTION_MOVE -> {
                if (event.y - downY > dragSlop) draggingAwayFromBottom = true
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                // A tap must not pause following; only a real drag does
                if (draggingAwayFromBottom) {
                    draggingAwayFromBottom = false
                    followResumeAtMs = SystemClock.uptimeMillis() + FLING_SETTLE_MS
                }
            }
        }
        return super.onTouchEvent(event)
    }

    override fun requestChildRectangleOnScreen(
        child: View,
        rect: Rect,
        immediate: Boolean
    ): Boolean {
        if (!allowChildScrollRequests || rect.top == 0) {
            return false // nothing was scrolled
        }
        return super.requestChildRectangleOnScreen(child, rect, immediate)
    }

    companion object {
        // How long following stays paused after a drag, so the fling is not interrupted.
        private const val FLING_SETTLE_MS = 500L
    }
}