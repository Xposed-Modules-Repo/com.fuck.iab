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

    private val allowedTagRegex = Regex("^[VDIWEFA]/\\s*(FKIAB|FRIDA)(?:\\(\\s*\\d+\\))?:\\s")
    private val anyTagRegex = Regex("^[VDIWEFA]/[^:]+:\\s")

    fun startLogcatStreaming(clearLogs: Boolean) {
        if (logcatJob?.isActive == true) {
            return
        }

        logcatJob = viewModelScope.launch(Dispatchers.IO) {
            val process = try {
                Runtime.getRuntime().exec(
                    arrayOf(
                        su(),
                        _c(),
                        if (clearLogs) logcatBAllCLogcatVTagSFkiabVFridaV() else logcat__v_tag__s_FKIAB_V_FRIDA_V()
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
                    val raw = line

                    if (raw.startsWith("--------- beginning of ")) {
                        line = reader.readLine() ?: break
                        continue
                    }

                    // Keep only FKIAB / FRIDA entries (and their continuation lines) even if
                    // a device's su/logcat ignores the -s filter flag.
                    val isTaggedLine = anyTagRegex.containsMatchIn(raw)
                    if (isTaggedLine) {
                        inAllowedEntry = allowedTagRegex.containsMatchIn(raw)
                        if (!inAllowedEntry) {
                            line = reader.readLine() ?: break
                            continue
                        }
                    } else if (!inAllowedEntry) {
                        line = reader.readLine() ?: break
                        continue
                    }

                    val index = raw.indexOf(se26549())

                    val clean = if (index != -1) {
                        raw.substring(0, index)
                            .replace(Regex(__A_Z__()), "")
                            .trim() +
                                _s_() +
                                raw.substring(index + 2)
                    } else {
                        raw
                    }

                    // Collapse consecutive identical lines so looping scripts cannot flood the view.
                    if (clean == lastCleanLine) {
                        duplicateCount++
                        if (duplicateCount == 1) {
                            withContext(Dispatchers.Main) {
                                addLog("  (repeated...)" + newline())
                            }
                        }
                    } else {
                        lastCleanLine = clean
                        duplicateCount = 0
                        withContext(Dispatchers.Main) {
                            addLog(clean + newline())
                        }
                    }

                    line = reader.readLine() ?: break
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
