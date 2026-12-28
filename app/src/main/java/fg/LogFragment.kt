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

    private val viewModel: MainViewModel by activityViewModels()
    private var userScrolling = false
    private var autoScrolling = false
    private val barClearanceListener: (Int) -> Unit = { clearance ->
        if (::logcatScroll.isInitialized && isAdded) {
            val extra = (8 * resources.displayMetrics.density).toInt()
            logcatScroll.setPadding(
                logcatScroll.paddingLeft,
                logcatScroll.paddingTop,
                logcatScroll.paddingRight,
                if (clearance > 0) clearance + extra else (6 * resources.displayMetrics.density).toInt()
            )
        }
    }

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
        (activity as? MainActivity)?.addBottomBarClearanceListener(barClearanceListener)

        logcatScroll.setOnTouchListener { _, event ->
            if (event.actionMasked == android.view.MotionEvent.ACTION_DOWN ||
                event.actionMasked == android.view.MotionEvent.ACTION_MOVE
            ) {
                userScrolling = true
            }
            false
        }

        logcatScroll.setOnScrollChangeListener { _, _, scrollY, _, oldScrollY ->
            val main = activity as? MainActivity ?: return@setOnScrollChangeListener
            if (scrollY <= 0) {
                main.setBottomBarVisible(true)
                return@setOnScrollChangeListener
            }
            if (!userScrolling || autoScrolling) return@setOnScrollChangeListener
            val dy = scrollY - oldScrollY
            if (dy > 4) {
                main.setBottomBarVisible(false)
            } else if (dy < -4) {
                main.setBottomBarVisible(true)
            }
        }

//        autoScrollSwitch = v.findViewById(R.id.autoScrollSwitch)
//        autoScrollSwitch.isChecked = viewModel.autoScroll
//        autoScrollSwitch.setOnCheckedChangeListener { _, checked ->
//            viewModel.autoScroll = checked
//        }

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
                }
            }
        }

        return v
    }

    fun scrollToBottom() {
        if (viewModel.autoScroll) {
            logcatScroll.post {
                autoScrolling = true
                logcatScroll.fullScroll(View.FOCUS_DOWN)
                logcatScroll.post { autoScrolling = false }
            }
        }
    }

    override fun onDestroyView() {
        (activity as? MainActivity)?.removeBottomBarClearanceListener(barClearanceListener)
        super.onDestroyView()
    }

    override fun onResume() {
        super.onResume()

        if (::logcatScroll.isInitialized && ::logcatView.isInitialized) {
            scrollToBottom()
        }

        // This page is a tab now, so the stream starts when it becomes visible rather than
        // when the app opens. The view model ignores a second start while one is running.
        viewModel.startLogcatStreaming(false)
    }
}
