package fg

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.text.SpannableString
import android.text.Spanned
import android.text.style.RelativeSizeSpan
import android.util.TypedValue
import android.view.Menu
import android.view.MenuItem
import android.view.View
import android.view.ViewGroup
import android.widget.Toast
import androidx.activity.viewModels
import androidx.appcompat.app.AppCompatActivity
import androidx.core.graphics.ColorUtils
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.fragment.app.Fragment
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.viewpager2.adapter.FragmentStateAdapter
import androidx.viewpager2.widget.ViewPager2
import com.fuck.iab.Connected_to_
import com.fuck.iab.Copied
import com.fuck.iab.Not_connected_to_framework
import com.fuck.iab.R
import com.fuck.iab.fence
import com.fuck.iab.fkiab
import com.fuck.iab.httpsGithubComXposedModulesRepoComFuckIabReleases
import com.fuck.iab.httpsTMeFkiab
import com.fuck.iab.newline
import com.fuck.iab.question
import com.fuck.iab.space
import com.fuck.iab.tgResolveDomainFkiab
import com.google.android.material.appbar.MaterialToolbar
import com.google.android.material.bottomnavigation.BottomNavigationView
import com.google.android.material.card.MaterialCardView
import io.github.libxposed.service.XposedService
import kotlinx.coroutines.launch

// main activity: scripts, logs and settings behind a bottom navigation bar
class MainActivity : AppCompatActivity(), MainApplication.ServiceStateListener {

    private lateinit var viewPager: ViewPager2
    private lateinit var bottomNav: BottomNavigationView
    private lateinit var bottomNavContainer: MaterialCardView
    private lateinit var toolbar: MaterialToolbar
    private var navBarInsetBottom: Int = 0
    private var bottomBarVisible: Boolean = true
    private val barClearanceListeners = mutableListOf<(Int) -> Unit>()
    private val barVisibilityListeners = mutableListOf<(Boolean) -> Unit>()

    private val viewModel: MainViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        ThemeGroups.apply(this)
        setContentView(R.layout.activity_main)

        val root = findViewById<View>(R.id.root)
        // Draw behind the system bars on every version. The framework default for edge-to-edge
        // differs between Android versions, and on Android 15 it is not even stable across
        // recreate(), which left a gap under the status bar or a colored status bar.
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowCompat.getInsetsController(window, root).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }
        // The root offsets its content below the status bar; the bottom bar sits in the
        // navigation bar area itself, so the root keeps no bottom padding and the bar's
        // surface fills that strip instead of leaving a gap.
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.setPadding(bars.left, bars.top, bars.right, 0)
            insets
        }

        toolbar = findViewById(R.id.toolbar)
        setSupportActionBar(toolbar)

        viewPager = findViewById(R.id.viewPager)
        bottomNav = findViewById(R.id.bottomNav)
        bottomNavContainer = findViewById(R.id.bottomNavContainer)

        // Intercept insets on BottomNavigationView itself so Material 3 does NOT silently add
        // system-bar bottom padding inside the floating pill (which crushed/shifted icons upward).
        ViewCompat.setOnApplyWindowInsetsListener(bottomNav) { _, insets ->
            insets
        }

        ViewCompat.setOnApplyWindowInsetsListener(bottomNavContainer) { _, insets ->
            val bar = insets.getInsets(WindowInsetsCompat.Type.systemBars()).bottom
            if (navBarInsetBottom != bar) {
                navBarInsetBottom = bar
                applyBottomBarStyle()
            }
            insets
        }

        bottomNavContainer.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ ->
            syncViewPagerBottomMargin()
            notifyBottomBarClearance()
        }

        applyBottomBarStyle()

        viewPager.adapter = ScreensAdapter(this)
        viewPager.offscreenPageLimit = 2
        viewPager.isUserInputEnabled = false

        bottomNav.setOnItemSelectedListener { item ->
            viewPager.setCurrentItem(pageOf(item.itemId), true)
            true
        }

        viewPager.registerOnPageChangeCallback(object : ViewPager2.OnPageChangeCallback() {
            override fun onPageSelected(position: Int) {
                val itemId = itemOf(position)
                if (bottomNav.selectedItemId != itemId) {
                    bottomNav.selectedItemId = itemId
                }

                setBottomBarVisible(true)
                titleFor(position)
                invalidateOptionsMenu()
            }
        })

        titleFor(PAGE_SCRIPTS)

        // every entry looks for a newer release on GitHub
        if (savedInstanceState == null) {
            UpdateChecker.check(this)
        }
    }

    private fun dp(value: Number): Int = (value.toFloat() * resources.displayMetrics.density).toInt()

    private fun resolveColorAttr(attr: Int, fallback: Int): Int {
        val tv = TypedValue()
        return if (theme.resolveAttribute(attr, tv, true)) tv.data else fallback
    }

    /** Returns how many pixels of bottom overlay clearance floating mode needs above ViewPager bottom. */
    fun currentBottomBarClearancePx(): Int {
        val cfg = BottomBarPrefs.load(this)
        if (!cfg.floating) return 0
        val barHeight = if (bottomNavContainer.height > 0) bottomNavContainer.height else dp(cfg.heightDp)
        return navBarInsetBottom + dp(cfg.bottomOffsetDp) + barHeight
    }

    /** Distance an anchored FAB can drop down when the floating bar slides off-screen. */
    fun floatingBarHideShiftPx(): Int {
        val cfg = BottomBarPrefs.load(this)
        if (!cfg.floating) return 0
        val barHeight = if (bottomNavContainer.height > 0) bottomNavContainer.height else dp(cfg.heightDp)
        return (dp(cfg.bottomOffsetDp) + barHeight - dp(4)).coerceAtLeast(0)
    }

    fun isBottomBarVisible(): Boolean = bottomBarVisible

    fun addBottomBarClearanceListener(listener: (Int) -> Unit) {
        if (!barClearanceListeners.contains(listener)) {
            barClearanceListeners.add(listener)
        }
        listener(currentBottomBarClearancePx())
    }

    fun removeBottomBarClearanceListener(listener: (Int) -> Unit) {
        barClearanceListeners.remove(listener)
    }

    fun addBottomBarVisibilityListener(listener: (Boolean) -> Unit) {
        if (!barVisibilityListeners.contains(listener)) {
            barVisibilityListeners.add(listener)
        }
        listener(bottomBarVisible)
    }

    fun removeBottomBarVisibilityListener(listener: (Boolean) -> Unit) {
        barVisibilityListeners.remove(listener)
    }

    fun setBottomBarVisible(visible: Boolean, animate: Boolean = true) {
        if (!::bottomNavContainer.isInitialized) return
        val cfg = BottomBarPrefs.load(this)
        val targetVisible = if (!cfg.floating) true else visible
        if (bottomBarVisible == targetVisible && animate) return
        bottomBarVisible = targetVisible

        val targetY = if (targetVisible) {
            0f
        } else {
            val lp = bottomNavContainer.layoutParams as? ViewGroup.MarginLayoutParams
            val bottomMargin = lp?.bottomMargin ?: 0
            val barHeight = if (bottomNavContainer.height > 0) bottomNavContainer.height else dp(cfg.heightDp)
            (barHeight + bottomMargin + dp(16)).toFloat()
        }

        bottomNavContainer.animate().cancel()
        if (animate) {
            if (targetVisible) {
                bottomNavContainer.visibility = View.VISIBLE
            }
            bottomNavContainer.animate()
                .translationY(targetY)
                .alpha(if (targetVisible) 1f else 0f)
                .setDuration(if (targetVisible) 200L else 180L)
                .setInterpolator(
                    if (targetVisible) android.view.animation.DecelerateInterpolator()
                    else android.view.animation.AccelerateInterpolator()
                )
                .withEndAction {
                    if (!bottomBarVisible) {
                        bottomNavContainer.visibility = View.INVISIBLE
                    }
                }
                .start()
        } else {
            bottomNavContainer.visibility = if (targetVisible) View.VISIBLE else View.INVISIBLE
            bottomNavContainer.translationY = targetY
            bottomNavContainer.alpha = if (targetVisible) 1f else 0f
        }

        barVisibilityListeners.forEach { it(targetVisible) }
    }

    private fun notifyBottomBarClearance() {
        val clearance = currentBottomBarClearancePx()
        barClearanceListeners.forEach { it(clearance) }
    }

    private fun syncViewPagerBottomMargin() {
        val cfg = BottomBarPrefs.load(this)
        val desired = if (cfg.floating) {
            0
        } else if (bottomNavContainer.height > 0) {
            bottomNavContainer.height
        } else {
            dp(cfg.heightDp) + navBarInsetBottom
        }
        val lp = viewPager.layoutParams as? ViewGroup.MarginLayoutParams ?: return
        if (lp.bottomMargin != desired) {
            lp.bottomMargin = desired
            viewPager.layoutParams = lp
        }
    }

    /** Applies the saved bottom navigation bar mode and customization live without recreating. */
    fun applyBottomBarStyle() {
        if (!::bottomNavContainer.isInitialized || !::bottomNav.isInitialized) return
        val cfg = BottomBarPrefs.load(this)
        val amoled = ThemeGroups.amoledEnabled(this)

        val baseSurface = if (amoled) {
            0xFF121212.toInt()
        } else {
            resolveColorAttr(com.google.android.material.R.attr.colorSurfaceContainerHigh, 0xFF25232A.toInt())
        }
        val baseStroke = if (amoled) {
            0x2AFFFFFF
        } else {
            resolveColorAttr(com.google.android.material.R.attr.colorOutlineVariant, 0x44FFFFFF)
        }

        val containerLp = bottomNavContainer.layoutParams as ViewGroup.MarginLayoutParams
        val navLp = bottomNav.layoutParams

        bottomNav.isItemHorizontalTranslationEnabled = false
        val menuView = bottomNav.getChildAt(0)

        if (cfg.floating) {
            val screenWidth = resources.displayMetrics.widthPixels
            val targetWidth = (screenWidth * (cfg.widthPercent / 100f)).toInt()
                .coerceAtMost((screenWidth - dp(8)).coerceAtLeast(dp(200)))

            containerLp.width = if (cfg.widthPercent >= 100) {
                ViewGroup.LayoutParams.MATCH_PARENT
            } else {
                targetWidth
            }
            containerLp.leftMargin = 0
            containerLp.rightMargin = 0
            containerLp.bottomMargin = navBarInsetBottom + dp(cfg.bottomOffsetDp)
            bottomNavContainer.layoutParams = containerLp

            bottomNavContainer.radius = dp(cfg.cornerRadiusDp).toFloat()
            bottomNavContainer.strokeWidth = dp(cfg.strokeWidthDp)
            bottomNavContainer.strokeColor = baseStroke
            bottomNavContainer.cardElevation = dp(8).toFloat()
            val alpha = (cfg.opacityPercent * 255 / 100).coerceIn(51, 255)
            bottomNavContainer.setCardBackgroundColor(ColorUtils.setAlphaComponent(baseSurface, alpha))

            val heightPx = dp(cfg.heightDp)
            navLp.height = heightPx
            bottomNav.layoutParams = navLp

            val indicatorHeightDp = (cfg.heightDp * 0.42f).coerceIn(24f, 34f)
            val maxSlotWidthPx = (targetWidth / 3f - dp(12)).coerceAtLeast(dp(40).toFloat())
            val maxSlotWidthDp = maxSlotWidthPx / resources.displayMetrics.density
            val indicatorWidthDp = (indicatorHeightDp * 1.9f).coerceIn(42f, 64f).coerceAtMost(maxSlotWidthDp)
            bottomNav.itemActiveIndicatorHeight = dp(indicatorHeightDp)
            bottomNav.itemActiveIndicatorWidth = dp(indicatorWidthDp)

            // Center indicator+label vertically within the custom bar height.
            val verticalPaddingDp = ((cfg.heightDp - indicatorHeightDp - 18f) / 2f).coerceIn(4f, 20f)
            bottomNav.itemPaddingTop = dp(verticalPaddingDp)
            bottomNav.itemPaddingBottom = dp(verticalPaddingDp)

            // Symmetric inner padding controls how close the items sit together inside the bar.
            val maxSidePad = (targetWidth / 5).coerceAtLeast(0)
            val sidePad = dp(cfg.itemSpacingDp).coerceAtMost(maxSidePad)
            bottomNav.setPadding(sidePad, 0, sidePad, 0)

            menuView?.let {
                it.translationX = dp(cfg.iconOffsetXDp).toFloat()
                it.translationY = dp(cfg.iconOffsetYDp).toFloat()
            }
        } else {
            // Classic docked full-width bottom bar (pre-floating style).
            containerLp.width = ViewGroup.LayoutParams.MATCH_PARENT
            containerLp.leftMargin = 0
            containerLp.rightMargin = 0
            containerLp.bottomMargin = 0
            bottomNavContainer.layoutParams = containerLp

            bottomNavContainer.radius = 0f
            bottomNavContainer.strokeWidth = 0
            bottomNavContainer.cardElevation = 0f
            val dockedSurface = if (amoled) {
                Color.BLACK
            } else {
                resolveColorAttr(com.google.android.material.R.attr.colorSurfaceContainer, baseSurface)
            }
            bottomNavContainer.setCardBackgroundColor(dockedSurface)

            navLp.height = ViewGroup.LayoutParams.WRAP_CONTENT
            bottomNav.layoutParams = navLp

            bottomNav.itemActiveIndicatorHeight = dp(32)
            bottomNav.itemActiveIndicatorWidth = dp(64)
            bottomNav.itemPaddingTop = dp(12)
            bottomNav.itemPaddingBottom = dp(16)
            bottomNav.setPadding(0, 0, 0, navBarInsetBottom)

            menuView?.let {
                it.translationX = 0f
                it.translationY = 0f
            }
        }

        if (!cfg.floating) {
            setBottomBarVisible(true, animate = false)
        } else {
            bottomNavContainer.visibility = if (bottomBarVisible) View.VISIBLE else View.INVISIBLE
        }

        bottomNavContainer.post {
            syncViewPagerBottomMargin()
            notifyBottomBarClearance()
        }
    }

    override fun onCreateOptionsMenu(menu: Menu): Boolean {
        menuInflater.inflate(R.menu.menu_main, menu)
        return true
    }

    override fun onPrepareOptionsMenu(menu: Menu): Boolean {
        // The log actions belong to the logs screen, so the toolbar only offers what the
        // current page can do.
        val onLogs = viewPager.currentItem == PAGE_LOGS
        val onHome = viewPager.currentItem == PAGE_SCRIPTS

        menu.findItem(R.id.action_logs_retry)?.isVisible = onLogs
//        menu.findItem(R.id.action_logs_clear)?.isVisible = onLogs
        menu.findItem(R.id.action_logs_copy)?.isVisible = onLogs

        menu.findItem(R.id.action_github)?.isVisible = onHome
        menu.findItem(R.id.action_telegram)?.isVisible = onHome

        return super.onPrepareOptionsMenu(menu)
    }

    override fun onOptionsItemSelected(item: MenuItem): Boolean {
        return when (item.itemId) {
            R.id.action_logs_retry -> {
                viewModel.retryLogcatStreaming()
                true
            }

//            R.id.action_logs_clear -> {
//                viewModel.clearLogView()
//                true
//            }

            R.id.action_logs_copy -> {
                copyLogs()
                true
            }

            R.id.action_github -> {
                openUrl(httpsGithubComXposedModulesRepoComFuckIabReleases())
                true
            }

            R.id.action_telegram -> {
                // the tg:// scheme opens the Telegram app itself; t.me falls back to the browser
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(tgResolveDomainFkiab())))
                } catch (e: Exception) {
                    openUrl(httpsTMeFkiab())
                }
                true
            }

            else -> super.onOptionsItemSelected(item)
        }
    }

    /** The whole log between code fences, so Telegram renders it as one code block. */
    private fun copyLogs() {
        val logs = viewModel.getLogs()
        val body = if (logs.endsWith(newline())) logs else logs + newline()

        val clipboard = getSystemService(ClipboardManager::class.java) ?: return
        clipboard.setPrimaryClip(ClipData.newPlainText(fkiab(), fence() + newline() + body + fence()))
        Toast.makeText(this, Copied(), Toast.LENGTH_SHORT).show()
    }

    private fun openUrl(url: String) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (e: Exception) {
            // no browser installed; nothing else to try
        }
    }

    private fun versionName(): String {
        return try {
            packageManager.getPackageInfo(packageName, 0).versionName ?: question()
        } catch (e: Exception) {
            question()
        }
    }

    private fun titleText(): CharSequence {
        val name = getString(R.string.app_name)
        val version = versionName()
        val text = SpannableString(name + space() + version)
        val from = name.length + 1

        text.setSpan(RelativeSizeSpan(VERSION_SCALE), from, text.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)

        return text
    }

    private fun titleFor(position: Int) {

        supportActionBar?.title = titleText()

        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                viewModel.state.collect { state ->
                    supportActionBar?.subtitle = if (state.connectionStatus == 1) {
                        Connected_to_() + state.framework
                    } else {
                        Not_connected_to_framework()
                    }
                }
            }
        }
    }

    private fun pageOf(itemId: Int): Int {
        return when (itemId) {
            R.id.nav_logs -> PAGE_LOGS
            R.id.nav_settings -> PAGE_SETTINGS
            else -> PAGE_SCRIPTS
        }
    }

    private fun itemOf(position: Int): Int {
        return when (position) {
            PAGE_LOGS -> R.id.nav_logs
            PAGE_SETTINGS -> R.id.nav_settings
            else -> R.id.nav_scripts
        }
    }

    override fun onStart() {
        super.onStart()
        MainApplication.addServiceStateListener(this, true)
    }

    override fun onStop() {
        MainApplication.removeServiceStateListener(this)
        super.onStop()
    }

    override fun onServiceStateChanged(service: XposedService?) {
        viewModel.attachService(service)
    }

    private class ScreensAdapter(activity: FragmentActivity) : FragmentStateAdapter(activity) {

        override fun getItemCount() = PAGE_COUNT

        override fun createFragment(position: Int): Fragment {
            return when (position) {
                PAGE_LOGS -> LogFragment()
                PAGE_SETTINGS -> SettingsFragment()
                else -> ScriptsFragment()
            }
        }
    }

    companion object {
        const val PAGE_SCRIPTS = 0
        const val PAGE_LOGS = 1
        const val PAGE_SETTINGS = 2

        private const val VERSION_SCALE = 0.6f

        private const val PAGE_COUNT = 3
    }
}