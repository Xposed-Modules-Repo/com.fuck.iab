package fg

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.fragment.app.Fragment
import androidx.fragment.app.activityViewModels
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.fuck.iab.R
import kotlinx.coroutines.launch

// Log fragment: the output only; the actions live in the toolbar.
class LogFragment : Fragment() {

    private var logcatScroll: LogScrollView? = null

    private val viewModel: MainViewModel by activityViewModels()

    private val scrollToBottomAction = Runnable {
        if (viewModel.autoScroll.value) {
            logcatScroll?.fullScroll(View.FOCUS_DOWN)
        }
    }

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        val view = inflater.inflate(R.layout.page_logcat, container, false)
        val scroll = view.findViewById<LogScrollView>(R.id.logcatScroll)
        val text = view.findViewById<TextView>(R.id.logcatView)
        logcatScroll = scroll

        // End the log viewport exactly at the top of the floating pill, measured at runtime so it
        // tracks the bar wherever it sits.
        scroll.applyBottomNavClearance(view) { clearance ->
            val layoutParams = scroll.layoutParams as ViewGroup.MarginLayoutParams
            if (layoutParams.bottomMargin != clearance) {
                layoutParams.bottomMargin = clearance
                scroll.layoutParams = layoutParams
            }
        }

        // Keep the complete text view selectable. The ViewModel owns the log buffer, so a
        // recreated view starts with the same content even if a channel value was already consumed.
        text.text = viewModel.getLogs()

        viewLifecycleOwner.lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                launch {
                    // Batch the appends. One append + layout + scroll per line makes a burst of
                    // buffered logs crawl in one at a time, so lines pile up here and go in as a
                    // single append on the next frame instead.
                    val pendingLogs = StringBuilder()
                    var flushScheduled = false

                    viewModel.logs.collect { log ->
                        pendingLogs.append(log)

                        if (!flushScheduled) {
                            flushScheduled = true
                            text.post {
                                flushScheduled = false
                                text.append(pendingLogs)
                                pendingLogs.setLength(0)

                                if (text.text.length > 100000) {
                                    text.text = text.text.takeLast(50000)
                                }

                                scrollToBottom()
                            }
                        }
                    }
                }

                launch {
                    viewModel.autoScroll.collect { enabled ->
                        // With auto-scroll off, the framework must not drag the view back toward
                        // the bottom every time an append moves the selection caret off-screen.
                        scroll.allowChildScrollRequests = enabled

                        if (enabled) {
                            scrollToBottom()
                        }
                    }
                }

                launch {
                    viewModel.cleared.collect {
                        text.text = ""
                    }
                }
            }
        }

        return view
    }

    fun scrollToBottom() {
        val scroll = logcatScroll ?: return
        if (!viewModel.autoScroll.value) {
            return
        }

        // Coalesce a burst of log lines into one scroll request instead of queueing one task
        // per received line.
        scroll.removeCallbacks(scrollToBottomAction)
        scroll.post(scrollToBottomAction)
    }

    override fun onResume() {
        super.onResume()
        scrollToBottom()

        // This page is a tab now, so the stream starts when it becomes visible rather than
        // when the app opens. The ViewModel ignores a second start while one is running.
        viewModel.startLogcatStreaming(false)
    }

    override fun onDestroyView() {
        logcatScroll?.removeCallbacks(scrollToBottomAction)
        logcatScroll = null
        super.onDestroyView()
    }
}