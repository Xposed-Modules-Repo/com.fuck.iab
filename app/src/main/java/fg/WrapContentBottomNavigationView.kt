package fg

import android.content.Context
import android.util.AttributeSet
import android.view.View
import com.fuck.iab.R
import com.google.android.material.bottomnavigation.BottomNavigationMenuView
import com.google.android.material.bottomnavigation.BottomNavigationView
import com.google.android.material.navigation.NavigationBarMenuView

/**
 * A [BottomNavigationView] whose item container sizes to its items instead of spreading them across
 * the full width, so the floating pill can wrap around them. Only the width distribution changes;
 * the items, the active indicator, the ripple and the selection behaviour are all the widget's own.
 *
 * The stock [BottomNavigationView] cannot do this on its own: [BottomNavigationMenuView.onMeasure]
 * divides the available width into one slot per item and measures every item to exactly one slot,
 * then packs the slots edge-to-edge. There is no gap between items and a `wrap_content` bar still
 * reports the full available width, so the card would never shrink. This subclass hands the bar a
 * menu view that measures each item at its own content width and reports the tight total instead.
 */
class WrapContentBottomNavigationView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = com.google.android.material.R.attr.bottomNavigationStyle,
) : BottomNavigationView(context, attrs, defStyleAttr) {

    override fun createNavigationBarMenuView(context: Context): NavigationBarMenuView {
        return WrapContentBottomNavigationMenuView(context)
    }
}

/**
 * The item container of [WrapContentBottomNavigationView].
 *
 * Width and height both wrap the items instead of filling the bar. Each item is measured at its
 * natural content size, is never allowed to shrink below the active-indicator width (so the
 * selection pill keeps its full size even on a narrow item such as "Logs"), and every item is laid
 * out at the tallest item's height so the row is uniform. The reported size is the tight wrap: the
 * items plus [R.dimen.bottom_nav_item_gap] between them, [R.dimen.bottom_nav_horizontal_padding] on
 * each side, and [R.dimen.bottom_nav_padding_top] / [R.dimen.bottom_nav_padding_bottom] above and
 * below. All four are plain dimens so they can be tuned without recompiling logic.
 */
class WrapContentBottomNavigationMenuView(context: Context) :
    BottomNavigationMenuView(context) {

    private val horizontalPadding =
        resources.getDimensionPixelSize(R.dimen.bottom_nav_horizontal_padding)
    private val itemGap = resources.getDimensionPixelSize(R.dimen.bottom_nav_item_gap)
    private val verticalPaddingTop =
        resources.getDimensionPixelSize(R.dimen.bottom_nav_padding_top)
    private val verticalPaddingBottom =
        resources.getDimensionPixelSize(R.dimen.bottom_nav_padding_bottom)

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        // The selection pill must keep its full width even on a narrow item, so every item is kept
        // at least as wide as the indicator plus the margin it keeps from the item edges.
        val minItemWidth =
            itemActiveIndicatorWidth + 2 * itemActiveIndicatorMarginHorizontal

        var totalWidth = 0
        var visibleCount = 0
        var tallestItem = 0

        // First pass: each item at its natural content size, to learn its width and height.
        for (i in 0 until childCount) {
            val child = getChildAt(i)
            if (child.visibility == View.GONE) continue
            visibleCount++

            child.measure(
                MeasureSpec.makeMeasureSpec(Int.MAX_VALUE / 2, MeasureSpec.AT_MOST),
                MeasureSpec.makeMeasureSpec(Int.MAX_VALUE / 2, MeasureSpec.AT_MOST),
            )
            val childWidth = maxOf(child.measuredWidth, minItemWidth)
            child.layoutParams.width = childWidth
            totalWidth += childWidth
            tallestItem = maxOf(tallestItem, child.measuredHeight)
        }

        // Gaps between the visible items plus the padding on each end.
        totalWidth += horizontalPadding * 2 + itemGap * maxOf(0, visibleCount - 1)

        // The height wraps the tallest item plus the top/bottom padding. A parent that forces an
        // exact height (EXACTLY) wins; anything else (wrap_content) gets the tight content height.
        val wrappedHeight = tallestItem + verticalPaddingTop + verticalPaddingBottom
        val menuHeight =
            when (MeasureSpec.getMode(heightMeasureSpec)) {
                MeasureSpec.EXACTLY -> MeasureSpec.getSize(heightMeasureSpec)
                else -> wrappedHeight
            }

        // Second pass: relayout every item at the same width and the tallest height so the whole
        // row is uniform and the active indicator is never squeezed.
        for (i in 0 until childCount) {
            val child = getChildAt(i)
            if (child.visibility == View.GONE) continue
            child.measure(
                MeasureSpec.makeMeasureSpec(child.layoutParams.width, MeasureSpec.EXACTLY),
                MeasureSpec.makeMeasureSpec(tallestItem, MeasureSpec.EXACTLY),
            )
        }

        setMeasuredDimension(totalWidth, menuHeight)
    }

    override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
        val width = right - left
        var used = horizontalPadding
        val rtl = layoutDirection == View.LAYOUT_DIRECTION_RTL
        for (i in 0 until childCount) {
            val child = getChildAt(i)
            if (child.visibility == View.GONE) continue
            val itemTop = verticalPaddingTop
            val itemBottom = verticalPaddingTop + child.measuredHeight
            if (rtl) {
                child.layout(width - used - child.measuredWidth, itemTop, width - used, itemBottom)
            } else {
                child.layout(used, itemTop, child.measuredWidth + used, itemBottom)
            }
            used += child.measuredWidth + itemGap
        }
    }
}