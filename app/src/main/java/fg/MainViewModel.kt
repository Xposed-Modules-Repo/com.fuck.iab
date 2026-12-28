package fg

import android.app.Application
import android.util.Log
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.fuck.iab.CouldNotReadTheLog1S
import com.fuck.iab.Error__
import com.fuck.iab.ReadingTheModuleLogNeedsRootTheAppRunsSuLogcatAndNoSuWasFoun944dea
import com.fuck.iab.RootAccessWasDeniedAllowRootForFkiabInYourRootManagerThenRetd6a4d0
import com.fuck.iab.ScriptInfo
import com.fuck.iab.ScriptStore
import com.fuck.iab.ScriptType
import com.fuck.iab.TheLogStreamEndedWithoutAnyOutput
import com.fuck.iab.__A_Z__
import com.fuck.iab._c
import com.fuck.iab._s_
import com.fuck.iab.logcatBAllCLogcatVTagSFkiabVFridaV
import com.fuck.iab.logcat__v_tag__s_FKIAB_V_FRIDA_V
import com.fuck.iab.newline
import com.fuck.iab.se26549
import com.fuck.iab.space
import com.fuck.iab.su
import io.github.libxposed.service.XposedService
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

data class UiState(
    val connectionStatus: Int = 0, // 0 not sure, 1 connected, 2 not connected
    val framework: String = "",
    val scripts: List<ScriptInfo> = emptyList()
)

class MainViewModel(application: Application) : AndroidViewModel(application) {

    private val logsArray = ArrayDeque<String>()
    private val _logs = Channel<String>(100)
    val logs = _logs.receiveAsFlow()

    fun addLog(text: String) {
        synchronized(logsArray) {
            logsArray.addLast(text)

            while (logsArray.size > 5000) {
                logsArray.removeFirst()
            }
        }

        _logs.trySend(text)
    }

    fun getLogs(): String {
        return synchronized(logsArray) {
            logsArray.joinToString("")
        }
    }

    fun clearLogs() {
        synchronized(logsArray) {
            logsArray.clear()
        }
    }

    var autoScroll = true

    private val _cleared = Channel<Unit>(Channel.BUFFERED)

    val cleared = _cleared.receiveAsFlow()

    fun clearLogView() {
        clearLogs()
        _cleared.trySend(Unit)
    }

    private var logcatJob: Job? = null
    @Volatile
    private var logcatProcess: Process? = null

    private val allowedTags = setOf("FKIAB", "FRIDA")
    // Matches `-v tag` / `-v brief`, including Android's space-padded tags (e.g. "E/FKIAB   : msg")
    private val tagHeaderRegex = Regex("^[VDIWEFA]/\\s*([^(:]+?)\\s*(?:\\(\\s*\\d+\\))?\\s*:(?:\\s(.*)|$)")
    // Fallback for devices whose logcat outputs `-v threadtime` despite `-v tag`
    private val threadTimeHeaderRegex = Regex("^\\d{2}-\\d{2}\\s+\\d{2}:\\d{2}:\\d{2}\\.\\d+\\s+\\d+\\s+\\d+\\s+[VDIWEFA]\\s+([^:]+?)\\s*:(?:\\s(.*)|$)")

    private fun parseTaggedLine(raw: String): Pair<String, String>? {
        tagHeaderRegex.matchEntire(raw)?.let { m ->
            return m.groupValues[1].trim() to m.groupValues[2]
        }
        threadTimeHeaderRegex.matchEntire(raw)?.let { m ->
            return m.groupValues[1].trim() to m.groupValues[2]
        }
        return null
    }

    fun startLogcatStreaming(clearLogs: Boolean) {
        if (logcatJob?.isActive == true) {
            return
        }

        val streamCmd = "exec ${logcat__v_tag__s_FKIAB_V_FRIDA_V()}"
        val command = if (clearLogs) {
            "(logcat -b all -c 2>/dev/null || logcat -c 2>/dev/null); $streamCmd"
        } else {
            streamCmd
        }

        logcatJob = viewModelScope.launch(Dispatchers.IO) {
            val process = try {
                Runtime.getRuntime().exec(
                    arrayOf(
                        su(),
                        _c(),
                        command
                    )
                )
            } catch (e: Exception) {
                withContext(Dispatchers.Main) { addLog(ReadingTheModuleLogNeedsRootTheAppRunsSuLogcatAndNoSuWasFoun944dea() + newline()) }
                return@launch
            }
            logcatProcess = process

            try {
                val reader = process.inputStream.bufferedReader()
                var line = reader.readLine()

                if (line == null) {
                    val code = try {
                        process.waitFor()
                    } catch (e: Exception) {
                        -1
                    }

                    withContext(Dispatchers.Main) {
                        addLog(
                            (if (code != 0) RootAccessWasDeniedAllowRootForFkiabInYourRootManagerThenRetd6a4d0()
                            else TheLogStreamEndedWithoutAnyOutput()) + newline()
                        )
                    }

                    return@launch
                }

                var inAllowedEntry = false
                var lastCleanLine: String? = null
                var duplicateCount = 0

                while (isActive) {
                    val raw = line.trimEnd('\r')

                    if (raw.startsWith("--------- beginning of ")) {
                        line = reader.readLine() ?: break
                        continue
                    }

                    // Keep only FKIAB / FRIDA entries (and their continuation lines) even if
                    // a device's su/logcat ignores the -s filter flag.
                    val parsed = parseTaggedLine(raw)
                    val clean = if (parsed != null) {
                        val (tag, message) = parsed
                        inAllowedEntry = tag in allowedTags
                        if (!inAllowedEntry) {
                            line = reader.readLine() ?: break
                            continue
                        }
                        tag + _s_() + message
                    } else {
                        if (!inAllowedEntry) {
                            line = reader.readLine() ?: break
                            continue
                        }
                        raw
                    }

                    // Collapse consecutive identical lines so looping scripts cannot flood the view.
                    if (clean == lastCleanLine) {
                        duplicateCount++
                    } else {
                        val prevRepeats = duplicateCount
                        lastCleanLine = clean
                        duplicateCount = 0
                        withContext(Dispatchers.Main) {
                            if (prevRepeats > 0) {
                                addLog("  (repeated x$prevRepeats)" + newline())
                            }
                            addLog(clean + newline())
                        }
                    }

                    line = reader.readLine() ?: break
                }

                if (duplicateCount > 0) {
                    val remaining = duplicateCount
                    withContext(Dispatchers.Main) {
                        addLog("  (repeated x$remaining)" + newline())
                    }
                }
            } catch (e: Exception) {
                if (isActive) {
                    withContext(Dispatchers.Main) {
                        addLog(String.format(CouldNotReadTheLog1S(), e.message ?: e.javaClass.simpleName) + newline())
                    }
                }
            } finally {
                try {
                    process.destroy()
                } catch (_: Exception) {
                }
                if (logcatProcess === process) {
                    logcatProcess = null
                }
            }
        }
    }

    fun retryLogcatStreaming() {
        logcatJob?.cancel()
        logcatJob = null
        try {
            logcatProcess?.destroy()
        } catch (_: Exception) {
        }
        logcatProcess = null
        clearLogView()
        startLogcatStreaming(true)
    }

    private val _state = MutableStateFlow(UiState())
    val state = _state.asStateFlow()

    private var currentService: XposedService? = null

    fun attachService(service: XposedService?) {
        currentService = service

        _state.update {
            it.copy(
                connectionStatus = if (service != null) 1 else 2,
                framework = service?.let { s -> s.frameworkName + space() + s.frameworkVersionCode } ?: ""
            )
        }

        if (service == null) {
            return
        }

        refresh()
    }

    fun refresh() {
        val service = currentService ?: return

        viewModelScope.launch {
            val loaded = withContext(Dispatchers.IO) { load(service) }

            _state.update {
                it.copy(
                    scripts = loaded.scripts,
//                    hookedApps = loaded.apps
                )
            }
        }
    }

    private class Loaded(
        val scripts: List<ScriptInfo>
    )

    private fun load(service: XposedService?): Loaded {
        val context = getApplication<Application>()

        val scripts = ScriptStore.inventory(context, service)

        return Loaded(
            scripts = scripts
        )
    }

    fun setEnabled(item: ScriptInfo, enabled: Boolean) {
        val service = currentService ?: return

        viewModelScope.launch {
            withContext(Dispatchers.IO) {
                ScriptStore.setEnabled(service, item.packageName, item.type, enabled)
                item.enabled = !item.enabled
            }
//            refresh()
        }
    }

    /** A Settings toggle, read from the remote preferences through the service. */
    fun toggleEnabled(key: String): Boolean = ScriptStore.toggleEnabled(currentService, key)

    fun setToggle(key: String, enabled: Boolean) {
        val service = currentService ?: return

        viewModelScope.launch {
            withContext(Dispatchers.IO) {
                ScriptStore.setToggle(service, key, enabled)
            }
        }
    }

    override fun onCleared() {
        logcatJob?.cancel()
        try {
            logcatProcess?.destroy()
        } catch (_: Exception) {
        }
        logcatProcess = null
        super.onCleared()
    }

}
