package fg

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.text.SpannableString
import android.text.Spanned
import android.text.style.RelativeSizeSpan
import android.view.Menu
import android.view.MenuItem
import android.view.View
import android.widget.Toast
import androidx.activity.viewModels
import androidx.appcompat.app.AppCompatActivity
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
import io.github.libxposed.service.XposedService
import kotlinx.coroutines.launch

// main activity: scripts, logs and settings behind a bottom navigation bar
class MainActivity : AppCompatActivity(), MainApplication.ServiceStateListener {

    private lateinit var viewPager: ViewPager2
    private lateinit var bottomNav: BottomNavigationView
    private lateinit var toolbar: MaterialToolbar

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
        val bottomNavContainer = findViewById<com.google.android.material.card.MaterialCardView>(R.id.bottomNavContainer)

        if (ThemeGroups.amoledEnabled(this)) {
            bottomNavContainer.setCardBackgroundColor(android.graphics.Color.parseColor("#FF121212"))
            bottomNavContainer.strokeColor = android.graphics.Color.parseColor("#2AFFFFFF")
        }

        // Lift the floating bar above the system navigation bar with a comfortable gap.
        val baseBottomMargin = (16 * resources.displayMetrics.density).toInt()
        ViewCompat.setOnApplyWindowInsetsListener(bottomNavContainer) { view, insets ->
            val bar = insets.getInsets(WindowInsetsCompat.Type.systemBars()).bottom
            val lp = view.layoutParams as android.view.ViewGroup.MarginLayoutParams
            lp.bottomMargin = bar + baseBottomMargin
            view.layoutParams = lp
            insets
        }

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