package fg

import android.app.Application
import android.content.Context
import android.util.Log
import androidx.core.content.edit
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.fuck.iab.CouldNotLoadScripts
import com.fuck.iab.CouldNotReadTheLog
import com.fuck.iab.CouldNotSaveTheChange
import com.fuck.iab.CouldNotSaveToggle
import com.fuck.iab.ReadingTheModuleLogNeedsRootTheAppRunsSuLogcatAndNoSuWasFoun944dea
import com.fuck.iab.RootAccessWasDeniedAllowRootForFkiabInYourRootManagerThenRetd6a4d0
import com.fuck.iab.ScriptInfo
import com.fuck.iab.ScriptStore
import com.fuck.iab.TheLogStreamEndedWithoutAnyOutput
import com.fuck.iab.__A_Z__
import com.fuck.iab._c
import com.fuck.iab._s_
import com.fuck.iab.autoScroll
import com.fuck.iab.logcatBAllC
import com.fuck.iab.logcat__v_tag__s_FKIAB_V_FRIDA_V
import com.fuck.iab.mainViewModel
import com.fuck.iab.newline
import com.fuck.iab.se26549
import com.fuck.iab.settings
import com.fuck.iab.space
import com.fuck.iab.su
import io.github.libxposed.service.XposedService
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.job
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

private val TAG = mainViewModel()
private const val MAX_LOG_LINES = 2000
private const val MAX_LOG_CHARS = 200_000

data class UiState(
    val connectionStatus: Int = 0,
    val framework: String = "",
    val scripts: List<ScriptInfo> = emptyList()
)

class MainViewModel(application: Application) : AndroidViewModel(application) {

    class LogChunk(
        val text: String,
        val epoch: Int,
        val nextSeq: Long,
        val replace: Boolean
    )

    // The buffer is the only source of truth; the UI reads what it has not shown yet.
    private val lines = ArrayDeque<String>()
    private var charCount = 0
    private var firstSeq = 0L
    private var epoch = 0

    private val _logVersion = MutableStateFlow(0L)
    val logVersion = _logVersion.asStateFlow()

    fun addLog(text: String) = append(text, null)

    /** Lines from a cancelled stream (owner) are dropped, so they cannot reappear after a clear. */
    private fun append(text: String, owner: Job?) {
        synchronized(lines) {
            if (owner != null && !owner.isActive) return

            lines.addLast(text)
            charCount += text.length

            while (lines.size > MAX_LOG_LINES || (charCount > MAX_LOG_CHARS && lines.size > 1)) {
                charCount -= lines.removeFirst().length
                firstSeq++
            }
        }
        _logVersion.update { it + 1 }
    }

    fun readLogs(seenEpoch: Int, fromSeq: Long): LogChunk = synchronized(lines) {
        val replace = seenEpoch != epoch || fromSeq < firstSeq
        val start = if (replace) 0 else (fromSeq - firstSeq).toInt()
        val text = buildString {
            for (i in start until lines.size) append(lines[i])
        }
        LogChunk(text, epoch, firstSeq + lines.size, replace)
    }

    fun getLogs(): String = synchronized(lines) { lines.joinToString("") }

    fun clearLogs() {
        synchronized(lines) {
            lines.clear()
            charCount = 0
            firstSeq = 0L
            epoch++
        }
        _logVersion.update { it + 1 }
    }

    private val settings = application.getSharedPreferences(settings(), Context.MODE_PRIVATE)

    // The explicit type breaks an inference cycle: the autoScroll property below is typed from
    // this flow, while its name is also the str.kt function read inside this initializer.
    private val _autoScroll: MutableStateFlow<Boolean> = MutableStateFlow(settings.getBoolean(autoScroll(), true))
    val autoScroll = _autoScroll.asStateFlow()

    fun setAutoScroll(enabled: Boolean) {
        _autoScroll.value = enabled
        settings.edit { putBoolean(autoScroll(), enabled) }
    }

    fun clearLogView() = clearLogs()

    private var logcatJob: Job? = null

    fun startLogcatStreaming(clearLogs: Boolean) {
        if (logcatJob != null) {
            return
        }

        logcatJob = viewModelScope.launch(Dispatchers.IO) {
            val job = coroutineContext.job
            val follow = logcat__v_tag__s_FKIAB_V_FRIDA_V()
            // ";" so that a partial failure of -c does not stop the stream from starting
            val command = if (clearLogs) logcatBAllC() + follow else follow

            val process = try {
                ProcessBuilder(su(), _c(), command).start()
            } catch (e: Exception) {
                append(ReadingTheModuleLogNeedsRootTheAppRunsSuLogcatAndNoSuWasFoun944dea() + newline(), job)
                return@launch
            }

            // readLine() ignores cancellation; destroying the process unblocks it
            val killer = launch(start = CoroutineStart.UNDISPATCHED) {
                try {
                    awaitCancellation()
                } finally {
                    process.destroy()
                }
            }
            // stderr must be drained, otherwise a full pipe can stall the process
            launch {
                runCatching { process.errorStream.bufferedReader().forEachLine { } }
            }

            try {
                val reader = process.inputStream.bufferedReader()
                var line = reader.readLine()

                if (line == null) {
                    val code = process.waitFor()
                    append(
                        (if (code != 0) RootAccessWasDeniedAllowRootForFkiabInYourRootManagerThenRetd6a4d0()
                        else TheLogStreamEndedWithoutAnyOutput()) + newline(),
                        job
                    )
                    return@launch
                }

                val azPattern = Regex(__A_Z__())
                while (line != null && job.isActive) {
                    val index = line.indexOf(se26549())

                    val clean = if (index != -1) {
                        line.substring(0, index)
                            .replace(azPattern, "")
                            .trim() +
                                _s_() +
                                line.substring(index + 2)
                    } else {
                        line
                    }

                    append(clean + newline(), job)

                    line = reader.readLine()
                }
            } catch (e: Exception) {
                append(CouldNotReadTheLog() + (e.message ?: e.javaClass.simpleName) + newline(), job)
            } finally {
                killer.cancel()
            }
        }
    }

    fun retryLogcatStreaming() {
        logcatJob?.cancel()
        logcatJob = null
        clearLogView()
        startLogcatStreaming(true)
    }

    private val _state = MutableStateFlow(UiState())
    val state = _state.asStateFlow()

    @Volatile
    private var currentService: XposedService? = null

    private var refreshJob: Job? = null

    // Keeps writes in the order the user made them
    private val writeMutex = Mutex()

    fun attachService(service: XposedService?) {
        currentService = service

        _state.update {
            it.copy(
                connectionStatus = if (service != null) 1 else 2,
                framework = service?.let { s -> s.frameworkName + space() + s.frameworkVersionCode } ?: ""
            )
        }

        if (service != null) {
            refresh()
        }
    }

    fun refresh() {
        val service = currentService ?: return

        refreshJob?.cancel()
        refreshJob = viewModelScope.launch {
            val scripts = withContext(Dispatchers.IO) {
                runCatching { ScriptStore.inventory(getApplication<Application>(), service) }
                    .onFailure { Log.e(TAG, CouldNotLoadScripts(), it) }
                    .getOrNull()
            } ?: return@launch

            _state.update { it.copy(scripts = scripts) }
        }
    }

    fun setEnabled(item: ScriptInfo, enabled: Boolean) = write { service ->
        ScriptStore.setEnabled(service, item.packageName, item.type, enabled)
    }

    private fun write(block: (XposedService) -> Unit) {
        val service = currentService ?: return

        viewModelScope.launch {
            writeMutex.withLock {
                withContext(Dispatchers.IO) {
                    runCatching { block(service) }
                        .onFailure { Log.e(TAG, CouldNotSaveTheChange(), it) }
                }
            }
            // Reload instead of mutating objects that the current state still holds
            refresh()
        }
    }

    fun toggleEnabled(key: String): Boolean = ScriptStore.toggleEnabled(currentService, key)

    fun setToggle(key: String, enabled: Boolean) {
        val service = currentService ?: return

        viewModelScope.launch {
            writeMutex.withLock {
                withContext(Dispatchers.IO) {
                    runCatching { ScriptStore.setToggle(service, key, enabled) }
                        .onFailure { Log.e(TAG, CouldNotSaveToggle() + key, it) }
                }
            }
        }
    }

    override fun onCleared() {
        logcatJob?.cancel()
        super.onCleared()
    }

}
