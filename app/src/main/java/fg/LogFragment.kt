package fg

import android.os.Bundle
import android.util.Log
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ScrollView
import android.widget.TextView
import androidx.fragment.app.Fragment
import androidx.fragment.app.activityViewModels
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.fuck.iab.R
import com.google.android.material.materialswitch.MaterialSwitch
import kotlinx.coroutines.launch

// log fragment: the output only, the actions live in the toolbar
class LogFragment : Fragment() {

    lateinit var logcatScroll: ScrollView
    lateinit var logcatView: TextView
//    lateinit var autoScrollSwitch: MaterialSwitch

    private var savedScrollY = 0
    private var restoringScroll = false

    private val viewModel: MainViewModel by activityViewModels()

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        val v = inflater.inflate(
            R.layout.page_logcat,
            container,
            false
        )
        logcatScroll = v.findViewById(R.id.logcatScroll)
        logcatView = v.findViewById(R.id.logcatView)

        if (savedInstanceState != null) {
            savedScrollY = savedInstanceState.getInt(STATE_SCROLL_Y, 0)
        }

//        autoScrollSwitch = v.findViewById(R.id.autoScrollSwitch)
//        autoScrollSwitch.isChecked = viewModel.autoScroll
//        autoScrollSwitch.setOnCheckedChangeListener { _, checked ->
//            viewModel.autoScroll = checked
//        }

        logcatScroll.setOnScrollChangeListener { _, _, scrollY, _, _ ->
            if (!viewModel.autoScroll && !restoringScroll) {
                savedScrollY = scrollY
            }
        }
        logcatScroll.addOnLayoutChangeListener { _, _, top, _, bottom, _, oldTop, _, oldBottom ->
            if (bottom - top != oldBottom - oldTop && viewModel.autoScroll) {
                scrollToBottom()
            }
        }

        logcatView.text = viewModel.getLogs()

        viewLifecycleOwner.lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                viewModel.logs.collect { log ->
                    logcatView.append(log)

                    if (logcatView.length() > 100000) {
                        logcatView.text = logcatView.text.takeLast(50000)
                    }

                    scrollToBottom()
                }
            }
        }

        viewLifecycleOwner.lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                viewModel.cleared.collect {
                    logcatView.text = ""
                    savedScrollY = 0
                }
            }
        }

        return v
    }

    fun scrollToBottom() {
        if (!viewModel.autoScroll || !::logcatScroll.isInitialized) return
        logcatScroll.post {
            val child = logcatScroll.getChildAt(0) ?: return@post
            val maxScroll = (child.bottom + logcatScroll.paddingBottom - logcatScroll.height)
                .coerceAtLeast(0)
            logcatScroll.scrollTo(0, maxScroll)
        }
    }

    override fun onPause() {
        if (::logcatScroll.isInitialized && !viewModel.autoScroll && !restoringScroll) {
            savedScrollY = logcatScroll.scrollY
        }
        super.onPause()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        if (::logcatScroll.isInitialized && !viewModel.autoScroll && !restoringScroll) {
            savedScrollY = logcatScroll.scrollY
        }
        outState.putInt(STATE_SCROLL_Y, savedScrollY)
        super.onSaveInstanceState(outState)
    }

    override fun onResume() {
        super.onResume()

        if (::logcatScroll.isInitialized && ::logcatView.isInitialized) {
            if (viewModel.autoScroll) {
                scrollToBottom()
            } else {
                val targetY = savedScrollY
                restoringScroll = true
                logcatScroll.post {
                    logcatScroll.scrollTo(0, targetY)
                    restoringScroll = false
                }
            }
        }

        // This page is a tab now, so the stream starts when it becomes visible rather than
        // when the app opens. The view model ignores a second start while one is running.
        viewModel.startLogcatStreaming(false)
    }

    companion object {
        private const val STATE_SCROLL_Y = "logcat_scroll_y"
    }
}
