package fg

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.text.SpannableString
import android.text.Spanned
import android.text.style.RelativeSizeSpan
import android.view.Gravity
import android.view.Menu
import android.view.MenuItem
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.viewModels
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.isVisible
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
import io.github.libxposed.service.XposedService
import kotlinx.coroutines.launch

// main activity: scripts, logs and settings behind a bottom navigation bar
class MainActivity : AppCompatActivity(), MainApplication.ServiceStateListener {

    private lateinit var viewPager: ViewPager2
    private lateinit var bottomNav: BottomNavigationView
    private lateinit var toolbar: MaterialToolbar

    private val viewModel: MainViewModel by viewModels()

    /** The current page is the top entry; page 1 is always the root. */
    private var currentPage = PAGE_SCRIPTS
    private val pageHistory = mutableListOf<Int>()
    private var pageChangeInProgress = false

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
        // Drop the platform's translucent 3-button navigation scrim (Android 15+); this activity
        // draws its own protection rectangles over the navigation bar instead.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.isNavigationBarContrastEnforced = false
        }
        // Let the list draw behind the system buttons. The floating pill alone uses the bottom
        // navigation inset; page layouts declare their fixed clearance from the pill.
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.setPadding(bars.left, bars.top, bars.right, 0)
            insets
        }

        val bottomNavContainer = findViewById<View>(R.id.bottomNavContainer)
        ViewCompat.setOnApplyWindowInsetsListener(bottomNavContainer) { view, insets ->
            val navigationBars = insets.getInsets(WindowInsetsCompat.Type.navigationBars())
            val layoutParams = view.layoutParams as ViewGroup.MarginLayoutParams
            layoutParams.bottomMargin = view.resources.getDimensionPixelSize(
                R.dimen.floating_bottom_bar_margin
            ) + navigationBars.bottom
            view.layoutParams = layoutParams
            insets
        }

        toolbar = findViewById(R.id.toolbar)
        setSupportActionBar(toolbar)

        viewPager = findViewById(R.id.viewPager)
        bottomNav = findViewById(R.id.bottomNav)

        // Prevent Material from adding system-bar padding inside the fixed floating bar.
        ViewCompat.setOnApplyWindowInsetsListener(bottomNav) { _, insets ->
            insets
        }

        configureBottomProtection()

        restorePageHistory(savedInstanceState)

        viewPager.adapter = ScreensAdapter(this)
        viewPager.offscreenPageLimit = 2
        viewPager.isUserInputEnabled = false

        // Set the restored page before registering callbacks, so restoration is not
        // mistaken for a new navigation and does not rewrite the saved history.
        viewPager.setCurrentItem(currentPage, false)
        bottomNav.selectedItemId = itemOf(currentPage)

        bottomNav.setOnItemSelectedListener { item ->
            navigateTo(pageOf(item.itemId))
            true
        }

        viewPager.registerOnPageChangeCallback(object : ViewPager2.OnPageChangeCallback() {
            override fun onPageSelected(position: Int) {
                if (pageChangeInProgress) return
                if (position != currentPage) {
                    navigateTo(position)
                    return
                }

                syncBottomNavigation(position)
                invalidateOptionsMenu()
            }
        })

        // Register without a lifecycle owner: fragment callbacks are added later and therefore
        // get priority, including after the activity stops and starts again.
        onBackPressedDispatcher.addCallback(navigationBackCallback)

        // The title never changes between pages; the subtitle follows the connection state.
        // Both are set up once here: titleFor used to launch a fresh state collector on every
        // page switch, so the collectors piled up and each state change re-set the subtitle
        // once per switch.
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

        // A restored session can land on any page, and the dial's fragment never resumes while
        // another page is in front; the layout starts visible, so park it for those pages.
        if (currentPage != PAGE_SCRIPTS) {
            hideScriptsDial()
        }

        // every entry looks for a newer release on GitHub
        if (savedInstanceState == null) {
            UpdateChecker.check(this)
        }
    }

    /**
     * Draws the two protection rectangles behind the floating bottom bar: a vertical gradient
     * starting halfway down the bottom bar, and a solid rectangle covering the system navigation
     * bar from its top to its bottom. Sizes come from the navigation-bar inset and the same
     * dimensions that position the bottom bar itself, so the rectangles keep following the bar if
     * its position ever changes. Colors and opacities live in colors.xml and integers.xml.
     */
    private fun configureBottomProtection() {
        val fadeRectangle = findViewById<View>(R.id.bottomFadeRectangle)
        val barRectangle = findViewById<View>(R.id.bottomBarRectangle)

        val fadeColor = ContextCompat.getColor(this, R.color.fade_rectangle_color)
        val fadeStart = resources.getInteger(R.integer.fade_rectangle_start_opacity)
        val fadeEnd = resources.getInteger(R.integer.fade_rectangle_end_opacity)
        fadeRectangle.background = GradientDrawable().apply {
            orientation = GradientDrawable.Orientation.TOP_BOTTOM
            colors = intArrayOf(
                withOpacity(fadeColor, fadeStart),
                withOpacity(fadeColor, fadeEnd),
            )
        }
        barRectangle.setBackgroundColor(
            withOpacity(
                ContextCompat.getColor(this, R.color.bar_rectangle_color),
                resources.getInteger(R.integer.bar_rectangle_opacity),
            )
        )

        ViewCompat.setOnApplyWindowInsetsListener(fadeRectangle) { _, insets ->
            val navBarHeight = insets.getInsets(WindowInsetsCompat.Type.navigationBars()).bottom
            val barMargin = resources.getDimensionPixelSize(R.dimen.floating_bottom_bar_margin)
            val barHeight = resources.getDimensionPixelSize(R.dimen.floating_bottom_bar_height)
            // The solid rectangle covers the system navigation bar exactly, top to bottom.
            barRectangle.layoutParams =
                (barRectangle.layoutParams as FrameLayout.LayoutParams).apply {
                    gravity = Gravity.BOTTOM
                    bottomMargin = 0
                    height = navBarHeight
                }
            // The gradient rectangle starts halfway down the bottom bar (barHeight / 2 above the
            // bar's top edge plus the gap under it) and ends at the top of the navigation bar,
            // which is also the top of the solid rectangle.
            fadeRectangle.layoutParams =
                (fadeRectangle.layoutParams as FrameLayout.LayoutParams).apply {
                    gravity = Gravity.BOTTOM
                    bottomMargin = navBarHeight
                    height = barMargin + barHeight / 2
                }
            insets
        }
    }

    /** Returns [color] with its alpha replaced by [percent] percent of full opacity. */
    private fun withOpacity(color: Int, percent: Int): Int {
        val alpha = (percent.coerceIn(0, 100) * 255 + 50) / 100
        return Color.argb(alpha, Color.red(color), Color.green(color), Color.blue(color))
    }

    /** Record a bottom-bar or pager selection using move-to-top history rules. */
    private fun navigateTo(page: Int) {
        if (pageChangeInProgress) return

        if (page == PAGE_SCRIPTS) {
            // Page 1 is the root: returning to it discards the rest of the history.
            pageHistory.clear()
            pageHistory.add(PAGE_SCRIPTS)
        } else {
            // A page never occurs twice in the history.
            pageHistory.removeAll { it == page }
            pageHistory.add(page)
        }

        showPage(page)
    }

    /** Change the visible page without recording another history entry. */
    private fun showPage(page: Int) {
        if (pageChangeInProgress) return
        pageChangeInProgress = true
        try {
            currentPage = page
            // The dial is an activity-level view, but its fragment is only demoted when the
            // pager settles on the new page — after the slide animation. Park it here, at the
            // moment of leaving, so it never floats over another page mid-transition.
            if (page != PAGE_SCRIPTS) hideScriptsDial()
            if (viewPager.currentItem != page) {
                viewPager.setCurrentItem(page, true)
            }
            syncBottomNavigation(page)
            invalidateOptionsMenu()
        } finally {
            pageChangeInProgress = false
        }
    }

    /** Hides the activity-level scripts dial and its scrim until the scripts page resumes again. */
    private fun hideScriptsDial() {
        findViewById<View>(R.id.fabSpeedDial)?.isVisible = false
        findViewById<View>(R.id.speedDialScrim)?.isVisible = false
    }

    private fun syncBottomNavigation(page: Int) {
        val itemId = itemOf(page)
        if (bottomNav.selectedItemId != itemId) {
            bottomNav.selectedItemId = itemId
        }
    }

    private fun restorePageHistory(savedInstanceState: Bundle?) {
        pageHistory.clear()
        if (savedInstanceState == null) {
            pageHistory.add(PAGE_SCRIPTS)
            currentPage = PAGE_SCRIPTS
            return
        }

        val savedHistory = savedInstanceState.getIntegerArrayList(STATE_PAGE_HISTORY)
        savedHistory?.forEach { page ->
            if (page in PAGE_SCRIPTS..PAGE_SETTINGS && page !in pageHistory) {
                pageHistory.add(page)
            }
        }
        if (pageHistory.isEmpty() || pageHistory.first() != PAGE_SCRIPTS) {
            pageHistory.clear()
            pageHistory.add(PAGE_SCRIPTS)
        }

        val savedPage = savedInstanceState.getInt(STATE_CURRENT_PAGE, PAGE_SCRIPTS)
        currentPage = if (savedPage in pageHistory) savedPage else pageHistory.last()
    }

    private val navigationBackCallback = object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() {
            if (currentPage == PAGE_SCRIPTS) {
                finish()
                return
            }

            if (pageHistory.size > 1) {
                // The current page is the top entry; reveal the previous one.
                pageHistory.removeAt(pageHistory.lastIndex)
                showPage(pageHistory.last())
            } else {
                // Defensive fallback: page 1 is always the root.
                pageHistory.clear()
                pageHistory.add(PAGE_SCRIPTS)
                showPage(PAGE_SCRIPTS)
            }
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putIntegerArrayList(STATE_PAGE_HISTORY, ArrayList(pageHistory))
        outState.putInt(STATE_CURRENT_PAGE, currentPage)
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
        menu.findItem(R.id.action_logs_auto_scroll)?.apply {
            isVisible = onLogs
            val enabled = viewModel.autoScroll.value
            setIcon(if (enabled) R.drawable.ic_auto_scroll else R.drawable.ic_auto_scroll_off)
            isChecked = enabled
            title = if (enabled) "Auto-scroll: On" else "Auto-scroll: Off"
        }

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

            R.id.action_logs_auto_scroll -> {
                val enabled = !viewModel.autoScroll.value
                viewModel.setAutoScroll(enabled)
                logsFragment()?.scrollToBottom()
                invalidateOptionsMenu()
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

    private fun logsFragment(): LogFragment? {
        return supportFragmentManager.fragments
            .filterIsInstance<LogFragment>()
            .lastOrNull { it.isAdded && it.view != null }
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
        private const val STATE_PAGE_HISTORY = "main_page_history"
        private const val STATE_CURRENT_PAGE = "main_current_page"
    }
}