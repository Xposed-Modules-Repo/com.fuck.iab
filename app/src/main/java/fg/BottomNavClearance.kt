package fg

import android.app.Activity
import android.view.View
import com.fuck.iab.R

/**
 * Reports the bottom clearance of page content: the distance from the bottom edge of [content]
 * (the fragment root, or the activity root for views hoisted into the activity) to the top edge
 * of the floating bottom pill, measured from the real views. Re-measured whenever the pill or the
 * target is laid out, so any future change to the bar's position, size, or orientation is tracked
 * automatically and no clearance dimen has to be hardcoded. [apply] receives the clearance in
 * pixels and decides how to use it (margin or padding); callers should guard against no-ops to
 * avoid re-triggering layouts in a loop.
 */
fun View.applyBottomNavClearance(content: View, apply: (Int) -> Unit) {
    val nav = (context as Activity).findViewById<View>(R.id.bottomNavContainer)
    val contentBottom = IntArray(2)
    val navTop = IntArray(2)

    fun update() {
        if (height == 0 || nav.height == 0) return
        content.getLocationOnScreen(contentBottom)
        nav.getLocationOnScreen(navTop)
        apply(contentBottom[1] + content.height - navTop[1])
    }

    addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> update() }
    nav.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> update() }
    post { update() }
}