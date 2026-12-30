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

//    fun startLogcatStreaming() {
//        if (logcatJob != null) {
//            return
//        }
//
//        logcatJob = viewModelScope.launch(Dispatchers.IO) {
//            try {
//                val process = Runtime.getRuntime().exec(
//                    arrayOf(
//                        su(),
//                        _c(),
//                        logcat__v_tag__s_FKIAB_V_FRIDA_V()
//                    )
//                )
//                val reader = process.inputStream.bufferedReader()
//                while (isActive) {
//                    val line = reader.readLine() ?: break
//
//                    val index = line.indexOf(": ")
//
//                    val clean = if (index != -1) {
//                        line.substring(0, index)
//                            .replace(Regex(__A_Z__()), "")
//                            .trim() +
//                                _s_() +
//                                line.substring(index + 2)
//                    } else {
//                        line
//                    }
//
//                    withContext(Dispatchers.Main) {
//                        addLog(clean + "\n")
//                    }
//                }
//            } catch (e: Exception) {
//                withContext(Dispatchers.Main) {
//                    addLog("${Error__()}${e.message}\n")
//                }
//            }
//        }
//    }

    fun startLogcatStreaming(clearLogs: Boolean) {
        if (logcatJob != null) {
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

                while (isActive) {
                    val index = line.indexOf(se26549())

                    val clean = if (index != -1) {
                        line.substring(0, index)
                            .replace(Regex(__A_Z__()), "")
                            .trim() +
                                _s_() +
                                line.substring(index + 2)
                    } else {
                        line
                    }

                    withContext(Dispatchers.Main) {
                        addLog(clean + newline())
                    }

                    line = reader.readLine() ?: break
                }
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    addLog(String.format(CouldNotReadTheLog1S(), e.message ?: e.javaClass.simpleName) + newline())
                }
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

    fun setEnabledBatch(items: List<ScriptInfo>, enabled: Boolean, onDone: (Int) -> Unit = {}) {
        val service = currentService ?: return
        if (items.isEmpty()) return

        viewModelScope.launch {
            withContext(Dispatchers.IO) {
                ScriptStore.setEnabledBatch(service, items, enabled)
            }
            refresh()
            onDone(items.size)
        }
    }

    fun removeUserScripts(items: List<ScriptInfo>, onDone: (Int) -> Unit = {}) {
        val service = currentService ?: return
        val userPackages = items.filter { it.type == ScriptType.USER }.map { it.packageName }
        if (userPackages.isEmpty()) return

        val context = getApplication<Application>()
        viewModelScope.launch {
            val deleted = withContext(Dispatchers.IO) {
                ScriptStore.removeUserScripts(context, service, userPackages)
            }
            refresh()
            onDone(deleted)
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
        super.onCleared()
    }

}
