package fg

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.widget.TextView
import androidx.fragment.app.Fragment
import androidx.fragment.app.activityViewModels
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.fuck.iab.R
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private const val MAX_VIEW_CHARS = 40_000
private const val KEEP_VIEW_CHARS = 20_000
private const val RENDER_INTERVAL_MS = 50L

class LogFragment : Fragment() {

    private var logcatScroll: LogScrollView? = null
    private var logcatText: TextView? = null

    private val viewModel: MainViewModel by activityViewModels()

    private var bottomKeepListener: ViewTreeObserver.OnPreDrawListener? = null
    private var lastTarget = -1

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        val view = inflater.inflate(R.layout.page_logcat, container, false)
        val scroll = view.findViewById<LogScrollView>(R.id.logcatScroll)
        val text = view.findViewById<TextView>(R.id.logcatView)
        logcatScroll = scroll
        logcatText = text
        lastTarget = -1

        val keepListener = object : ViewTreeObserver.OnPreDrawListener {
            override fun onPreDraw(): Boolean {
                val s = logcatScroll ?: return true
                val t = logcatText ?: return true
                if (!viewModel.autoScroll.value) return true
                // Tracks the target, not only the text height, so a resized viewport is handled too
                val target = (t.height - (s.height - s.paddingBottom)).coerceAtLeast(0)
                // hasSelection: do not scroll the selected text away while the user is copying it
                if (s.draggingAwayFromBottom || s.followStillSettling() || t.hasSelection()) {
                    lastTarget = -1 // pin to the bottom again on the first draw afterwards
                    return true
                }
                if (target == lastTarget) return true
                lastTarget = target
                if (target != s.scrollY) s.scrollTo(0, target)
                return true
            }
        }
        bottomKeepListener = keepListener
        scroll.viewTreeObserver.addOnPreDrawListener(keepListener)

        scroll.applyBottomNavClearance(view) { clearance ->
            val layoutParams = scroll.layoutParams as ViewGroup.MarginLayoutParams
            if (layoutParams.bottomMargin != clearance) {
                layoutParams.bottomMargin = clearance
                scroll.layoutParams = layoutParams
            }
        }

        viewLifecycleOwner.lifecycleScope.launch {
            // Kept across STOPPED/STARTED so that only unseen lines are appended
            var epoch = -1
            var nextSeq = 0L

            repeatOnLifecycle(Lifecycle.State.STARTED) {
                launch {
                    viewModel.logVersion.collect {
                        val chunk = viewModel.readLogs(epoch, nextSeq)
                        epoch = chunk.epoch
                        nextSeq = chunk.nextSeq

                        if (chunk.replace) {
                            text.setText(chunk.text, TextView.BufferType.EDITABLE)
                        } else if (chunk.text.isNotEmpty()) {
                            text.append(chunk.text)
                        }
                        trimToLimit(text)

                        delay(RENDER_INTERVAL_MS) // batches bursts of lines
                    }
                }

                launch {
                    viewModel.autoScroll.collect { enabled ->
                        scroll.allowChildScrollRequests = enabled
                        if (enabled) scrollToBottom()
                    }
                }
            }
        }

        return view
    }

    private fun trimToLimit(view: TextView) {
        val content = view.editableText ?: return
        if (content.length <= MAX_VIEW_CHARS) return

        val from = content.length - KEEP_VIEW_CHARS
        val newline = content.indexOf('\n', from)
        content.delete(0, if (newline >= 0) newline + 1 else from)
    }

    fun scrollToBottom() {
        val s = logcatScroll ?: return
        val t = logcatText ?: return
        if (!viewModel.autoScroll.value) return
        if (t.height == 0) return
        val target = (t.height - (s.height - s.paddingBottom)).coerceAtLeast(0)
        if (target != s.scrollY) s.scrollTo(0, target)
    }

    override fun onResume() {
        super.onResume()

        viewModel.startLogcatStreaming(false)
    }

    override fun onDestroyView() {
        bottomKeepListener?.let { logcatScroll?.viewTreeObserver?.removeOnPreDrawListener(it) }
        bottomKeepListener = null
        logcatScroll = null
        logcatText = null
        super.onDestroyView()
    }
}