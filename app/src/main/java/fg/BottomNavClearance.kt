package fg

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.view.View
import android.view.ViewTreeObserver
import com.fuck.iab.R

fun View.applyBottomNavClearance(content: View, apply: (Int) -> Unit) {
    // The context may be a ContextThemeWrapper around the Activity, so a direct cast can crash
    val activity = context.findActivity() ?: return
    val nav = activity.findViewById<View>(R.id.bottomNavContainer) ?: return
    val contentLocation = IntArray(2)
    val navLocation = IntArray(2)

    fun update() {
        if (height == 0) return
        if (nav.visibility != View.VISIBLE) {
            apply(0)
            return
        }
        if (nav.height == 0) return
        content.getLocationOnScreen(contentLocation)
        nav.getLocationOnScreen(navLocation)
        apply((contentLocation[1] + content.height - navLocation[1]).coerceAtLeast(0))
    }

    // Runs after every layout pass, including nav size and visibility changes
    val layoutListener = ViewTreeObserver.OnGlobalLayoutListener { update() }

    // Removed on detach: the nav bar and window outlive this view, which would otherwise leak
    addOnAttachStateChangeListener(object : View.OnAttachStateChangeListener {
        override fun onViewAttachedToWindow(v: View) {
            v.viewTreeObserver.addOnGlobalLayoutListener(layoutListener)
        }

        override fun onViewDetachedFromWindow(v: View) {
            v.viewTreeObserver.removeOnGlobalLayoutListener(layoutListener)
        }
    })
    if (isAttachedToWindow) viewTreeObserver.addOnGlobalLayoutListener(layoutListener)
}

private tailrec fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}
