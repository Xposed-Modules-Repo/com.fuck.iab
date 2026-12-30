package fg

import android.app.Dialog
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.net.Uri
import android.os.Bundle
import android.util.TypedValue
import android.view.HapticFeedbackConstants
import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.InputMethodManager
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.isVisible
import androidx.core.widget.doAfterTextChanged
import androidx.fragment.app.Fragment
import androidx.fragment.app.activityViewModels
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.recyclerview.widget.DiffUtil
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.ListAdapter
import androidx.recyclerview.widget.RecyclerView
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.fuck.iab.Cancel
import com.fuck.iab.CouldNotFetchRemoteScripts
import com.fuck.iab.NewScript
import com.fuck.iab.NotConnectedToTheXposedService
import com.fuck.iab.NotConnectedToYourXposedFrameworkTryForceStoppingFkiabAndReLaf289e
import com.fuck.iab.NothingMatchesThatSearch
import com.fuck.iab.R
import com.fuck.iab.RefreshOutcome
import com.fuck.iab.RemoteScripts
import com.fuck.iab.ScriptDetails
import com.fuck.iab.ScriptInfo
import com.fuck.iab.ScriptStore
import com.fuck.iab.ScriptStore.sizeLabel
import com.fuck.iab.ScriptType
import com.fuck.iab.ScriptType.GLOBAL_REMOTE
import com.fuck.iab.Scripts_synced_successfully
import com.fuck.iab.ViewAppPage
import com.fuck.iab.ViewSource
import com.fuck.iab.ViewOnAmazonAppstore
import com.fuck.iab.ViewOnApkpure
import com.fuck.iab.ViewOnAppgallery
import com.fuck.iab.ViewOnAppleAppStore
import com.fuck.iab.ViewOnAptoide
import com.fuck.iab.ViewOnCafeBazaar
import com.fuck.iab.ViewOnFDroid
import com.fuck.iab.ViewOnGalaxyStore
import com.fuck.iab.ViewOnGithub
import com.fuck.iab.ViewOnGitlab
import com.fuck.iab.ViewOnGooglePlay
import com.fuck.iab.ViewOnMicrosoftStore
import com.fuck.iab.ViewOnMyket
import com.fuck.iab.ViewOnTelegram
import com.fuck.iab.amazonCom
import com.fuck.iab.apkpureCom
import com.fuck.iab.appgalleryHuaweiCom
import com.fuck.iab.appsAppleCom
import com.fuck.iab.aptoideCom
import com.fuck.iab.bundled
import com.fuck.iab.cafebazaarIr
import com.fuck.iab.cmAptoidePt
import com.fuck.iab.comApkpureAegon
import com.fuck.iab.com_android_vending
import com.fuck.iab.com_farsitel_bazaar
import com.fuck.iab.customScript
import com.fuck.iab.customScriptRunningOnEveryApp
import com.fuck.iab.fDroidOrg
import com.fuck.iab.galaxyStore
import com.fuck.iab.githubCom
import com.fuck.iab.gitlabCom
import com.fuck.iab.global
import com.fuck.iab.ir_mservices_market
import com.fuck.iab.itunesAppleCom
import com.fuck.iab.microsoftCom
import com.fuck.iab.myketIr
import com.fuck.iab.orgFdroidFdroid
import com.fuck.iab.opt_in
import com.fuck.iab.playGoogleCom
import com.fuck.iab.remote
import com.fuck.iab.s4a9f2e
import com.fuck.iab.tMe
import com.fuck.iab.user
import com.fuck.iab.userScriptJs
import com.fuck.iab.user_script
import com.fuck.iab.www
import com.fuck.iab.CouldNotReadFile
import com.fuck.iab.PleaseSelectATxtOrJsFile
import com.fuck.iab._js
import com.fuck.iab._txt
import com.fuck.iab.anyMimeType
import com.fuck.iab.applicationJavascript
import com.fuck.iab.applicationXJavascript
import com.fuck.iab.textJavascript
import com.fuck.iab.textPlain
import com.fuck.iab.utf8Bom
import com.google.android.material.appbar.AppBarLayout
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.button.MaterialButton
import com.google.android.material.checkbox.MaterialCheckBox
import com.google.android.material.chip.ChipGroup
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.floatingactionbutton.FloatingActionButton
import com.google.android.material.materialswitch.MaterialSwitch
import com.google.android.material.textfield.TextInputEditText
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** An app the new script dialog can offer. */
data class AppChoice(val label: String, val packageName: String)

// scripts screen: every known script, with a switch to enable or disable it per app
class ScriptsFragment : Fragment() {

    private val viewModel: MainViewModel by activityViewModels()
    private lateinit var adapter: ScriptAdapter
    private lateinit var list: RecyclerView
    private lateinit var search: TextInputEditText
    private var pickerDialog: Dialog? = null
    private var sheet: BottomSheetDialog? = null
    /** Set by a successful sync, which can add scripts above whatever the user is looking at. */
    private var scrollToTopOnNextUpdate = false

    private var query: String = ""
    private var filter: ScriptType? = null
    private var all: List<ScriptInfo> = emptyList()
    private var fabExpanded = false
    private var fabVisible = true
    private var fabSpeedDial: View? = null
    private var scriptsAppBar: AppBarLayout? = null
    private var appBarOffsetListener: AppBarLayout.OnOffsetChangedListener? = null
    private var lastAppBarOffset: Int = 0
    private var currentVisible: List<ScriptInfo> = emptyList()
    private var selectionMode: Boolean = false
    private val selectedKeys = LinkedHashSet<String>()
    private var selectionBar: View? = null
    private var selectionCount: TextView? = null
    private var selectionSelectAll: MaterialButton? = null
    private var selectionEnableAll: MaterialButton? = null
    private var selectionDisableAll: MaterialButton? = null
    private var selectionDelete: MaterialButton? = null
    private var backFromSelection: OnBackPressedCallback? = null
    private val barClearanceListener: (Int) -> Unit = { clearance ->
        if (isAdded) {
            val density = resources.displayMetrics.density
            fabSpeedDial?.let { fab ->
                val lp = fab.layoutParams as? android.view.ViewGroup.MarginLayoutParams
                if (lp != null) {
                    val gap = if (clearance > 0) (8 * density).toInt() else (12 * density).toInt()
                    val desired = clearance + gap
                    if (lp.bottomMargin != desired) {
                        lp.bottomMargin = desired
                        fab.layoutParams = lp
                    }
                }
            }
            if (::list.isInitialized) {
                val fabClearance = (72 * density).toInt()
                list.setPadding(
                    list.paddingLeft,
                    list.paddingTop,
                    list.paddingRight,
                    clearance + fabClearance
                )
            }
        }
    }

    private val importScriptLauncher =
        registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
            if (uri == null) return@registerForActivityResult
            readImportedScript(uri)
        }

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        val v = inflater.inflate(R.layout.page_scripts, container, false)

        list = v.findViewById(R.id.scriptsList)
        val empty = v.findViewById<TextView>(R.id.scriptsEmpty)
        val newScript = v.findViewById<FloatingActionButton>(R.id.newScriptButton)
        fabSpeedDial = v.findViewById(R.id.fabSpeedDial)
        val appBar = v.findViewById<AppBarLayout>(R.id.scriptsAppBar)
        scriptsAppBar = appBar
        val newScriptActionRow = v.findViewById<View>(R.id.newScriptActionRow)
        val newScriptActionFab = v.findViewById<FloatingActionButton>(R.id.newScriptActionFab)
        val importScriptRow = v.findViewById<View>(R.id.importScriptRow)
        val importScriptFab = v.findViewById<FloatingActionButton>(R.id.importScriptFab)
        search = v.findViewById(R.id.searchInput)
        val swipe = v.findViewById<SwipeRefreshLayout>(R.id.swipeRefresh)

        (activity as? MainActivity)?.addBottomBarClearanceListener(barClearanceListener)

        selectionBar = v.findViewById(R.id.selectionBar)
        selectionCount = v.findViewById(R.id.selectionCount)
        selectionSelectAll = v.findViewById(R.id.selectionSelectAll)
        selectionEnableAll = v.findViewById(R.id.selectionEnableAll)
        selectionDisableAll = v.findViewById(R.id.selectionDisableAll)
        selectionDelete = v.findViewById(R.id.selectionDelete)

        v.findViewById<ImageButton>(R.id.selectionClose).setOnClickListener {
            exitSelectionMode()
        }
        selectionSelectAll?.setOnClickListener {
            toggleSelectAllVisible()
        }
        selectionEnableAll?.setOnClickListener {
            val selected = selectedScripts()
            if (selected.isEmpty()) return@setOnClickListener
            viewModel.setEnabledBatch(selected, true) { count ->
                if (!isAdded) return@setEnabledBatch
                val label = if (count == 1) "Enabled 1 script" else "Enabled $count scripts"
                Toast.makeText(requireContext(), label, Toast.LENGTH_SHORT).show()
                exitSelectionMode()
            }
        }
        selectionDisableAll?.setOnClickListener {
            val selected = selectedScripts()
            if (selected.isEmpty()) return@setOnClickListener
            viewModel.setEnabledBatch(selected, false) { count ->
                if (!isAdded) return@setEnabledBatch
                val label = if (count == 1) "Disabled 1 script" else "Disabled $count scripts"
                Toast.makeText(requireContext(), label, Toast.LENGTH_SHORT).show()
                exitSelectionMode()
            }
        }
        selectionDelete?.setOnClickListener {
            confirmDeleteSelected()
        }

        val backSelection = object : OnBackPressedCallback(false) {
            override fun handleOnBackPressed() = exitSelectionMode()
        }
        backFromSelection = backSelection
        requireActivity().onBackPressedDispatcher.addCallback(viewLifecycleOwner, backSelection)

        fun setSpeedDialExpanded(expanded: Boolean) {
            fabExpanded = expanded
            newScript.animate().cancel()
            newScript.animate().rotation(if (expanded) 45f else 0f).setDuration(180).start()
            listOf(newScriptActionRow, importScriptRow).forEachIndexed { index, row ->
                row.animate().cancel()
                if (expanded) {
                    row.isVisible = true
                    row.animate()
                        .alpha(1f)
                        .translationY(0f)
                        .setStartDelay((index * 30).toLong())
                        .setDuration(160)
                        .start()
                } else {
                    row.animate()
                        .alpha(0f)
                        .translationY(16f)
                        .setStartDelay(0)
                        .setDuration(120)
                        .withEndAction {
                            if (!fabExpanded) {
                                row.isVisible = false
                            }
                        }
                        .start()
                }
            }
        }

        fun setFabVisible(visible: Boolean) {
            val fab = fabSpeedDial ?: return
            if (fabVisible == visible) return
            fabVisible = visible
            if (!visible && fabExpanded) {
                setSpeedDialExpanded(false)
            }
            fab.animate().cancel()
            if (visible) {
                fab.visibility = View.VISIBLE
                newScript.isClickable = true
                fab.animate()
                    .alpha(1f)
                    .translationY(0f)
                    .scaleX(1f)
                    .scaleY(1f)
                    .setDuration(220L)
                    .setInterpolator(android.view.animation.DecelerateInterpolator())
                    .start()
            } else {
                newScript.isClickable = false
                val hideOffset = (newScript.height.takeIf { it > 0 }?.toFloat()
                    ?: (56f * resources.displayMetrics.density)) +
                    (24f * resources.displayMetrics.density)
                fab.animate()
                    .alpha(0f)
                    .translationY(hideOffset)
                    .scaleX(0.85f)
                    .scaleY(0.85f)
                    .setDuration(200L)
                    .setInterpolator(android.view.animation.AccelerateInterpolator())
                    .withEndAction {
                        if (!fabVisible) {
                            fab.visibility = View.INVISIBLE
                        }
                    }
                    .start()
            }
        }

        fabVisible = true

        lastAppBarOffset = 0
        val offsetListener = AppBarLayout.OnOffsetChangedListener { _, verticalOffset ->
            swipe.isEnabled = verticalOffset == 0 || swipe.isRefreshing
            val main = activity as? MainActivity
            val delta = verticalOffset - lastAppBarOffset
            if (verticalOffset == 0) {
                main?.setBottomBarVisible(true)
                setFabVisible(true)
            } else if (delta < -4) {
                main?.setBottomBarVisible(false)
                setFabVisible(false)
            } else if (delta > 4) {
                main?.setBottomBarVisible(true)
                setFabVisible(true)
            }
            lastAppBarOffset = verticalOffset
        }
        appBarOffsetListener = offsetListener
        appBar.addOnOffsetChangedListener(offsetListener)

        adapter = ScriptAdapter(requireContext()) { script ->
            if (selectionMode) {
                toggleSelection(script)
            } else if (script.type == ScriptType.USER) {
                // only the scripts the user owns can be edited, the rest are read-only
                openEditor(script.packageName)
            } else {
                showDetails(script)
            }
        }
        adapter.onLongClick = { script ->
            enterOrToggleSelection(script)
        }
        adapter.onEnabledChanged = { item, enabled -> viewModel.setEnabled(item, enabled) }

        list.layoutManager = LinearLayoutManager(requireContext())
        list.adapter = adapter
        list.addOnScrollListener(object : RecyclerView.OnScrollListener() {
            override fun onScrolled(recyclerView: RecyclerView, dx: Int, dy: Int) {
                val main = activity as? MainActivity
                if (!recyclerView.canScrollVertically(-1)) {
                    main?.setBottomBarVisible(true)
                    setFabVisible(true)
                } else if (dy > 4) {
                    main?.setBottomBarVisible(false)
                    setFabVisible(false)
                } else if (dy < -4) {
                    main?.setBottomBarVisible(true)
                    setFabVisible(true)
                }
            }
        })

        swipe.setOnRefreshListener { updateRemoteScripts(swipe) }

        newScript.setOnClickListener { setSpeedDialExpanded(!fabExpanded) }

        val launchNewScript = View.OnClickListener {
            setSpeedDialExpanded(false)
            pickPackage()
        }
        newScriptActionFab.setOnClickListener(launchNewScript)
        newScriptActionRow.setOnClickListener(launchNewScript)

        val launchImportFile = View.OnClickListener {
            setSpeedDialExpanded(false)
            importScriptLauncher.launch(
                arrayOf(
                    textPlain(),
                    textJavascript(),
                    applicationJavascript(),
                    applicationXJavascript(),
                    anyMimeType()
                )
            )
        }
        importScriptFab.setOnClickListener(launchImportFile)
        importScriptRow.setOnClickListener(launchImportFile)

        search.doAfterTextChanged {
            query = it?.toString().orEmpty()
            applyFilters(empty)
        }

        // A focused search is a mode of its own, so back leaves it instead of leaving the app.
        val backToSearch = object : OnBackPressedCallback(false) {
            override fun handleOnBackPressed() = dismissSearch()
        }
        requireActivity().onBackPressedDispatcher.addCallback(viewLifecycleOwner, backToSearch)
        search.setOnFocusChangeListener { _, hasFocus -> backToSearch.isEnabled = hasFocus }

        // Touching the list is "somewhere else", so the keyboard does not linger over it.
        list.addOnItemTouchListener(object : RecyclerView.SimpleOnItemTouchListener() {
            override fun onInterceptTouchEvent(rv: RecyclerView, e: MotionEvent): Boolean {
                if (e.actionMasked == MotionEvent.ACTION_DOWN) dismissSearch()
                return false
            }
        })

        v.findViewById<ChipGroup>(R.id.filterGroup)
            .setOnCheckedStateChangeListener { _, checkedIds ->
                filter = when (checkedIds.firstOrNull()) {
                    R.id.filterStore -> ScriptType.BUNDLED
                    // every kind of downloaded script sits behind the same chip
                    R.id.filterRemote -> ScriptType.REMOTE
                    R.id.filterUser -> ScriptType.USER
                    else -> null
                }

                dismissSearch()
                setFabVisible(true)
                applyFilters(empty)
            }

        viewLifecycleOwner.lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                viewModel.state.collect { state ->
                    all = state.scripts
                    applyFilters(empty)
                }
            }
        }

        updateSelectionBar()
        return v
    }

    override fun onResume() {
        super.onResume()

        viewModel.refresh()
    }

    override fun onDestroyView() {
        (activity as? MainActivity)?.removeBottomBarClearanceListener(barClearanceListener)
        appBarOffsetListener?.let { scriptsAppBar?.removeOnOffsetChangedListener(it) }
        appBarOffsetListener = null
        scriptsAppBar = null
        fabSpeedDial = null
        fabExpanded = false
        fabVisible = true
        selectionBar = null
        selectionCount = null
        selectionSelectAll = null
        selectionEnableAll = null
        selectionDisableAll = null
        selectionDelete = null
        backFromSelection = null
        pickerDialog?.dismiss()
        pickerDialog = null
        sheet?.dismiss()
        sheet = null
        super.onDestroyView()
    }

    private fun selectedScripts(): List<ScriptInfo> =
        all.filter { selectedKeys.contains(it.packageName) }

    private fun enterOrToggleSelection(script: ScriptInfo) {
        dismissSearch()
        if (!selectionMode) {
            selectionMode = true
            selectedKeys.clear()
            selectedKeys.add(script.packageName)
            adapter.updateSelection(true, selectedKeys)
            updateSelectionBar()
        } else {
            toggleSelection(script)
        }
    }

    private fun toggleSelection(script: ScriptInfo) {
        val key = script.packageName
        if (!selectedKeys.remove(key)) {
            selectedKeys.add(key)
        }
        if (selectedKeys.isEmpty()) {
            exitSelectionMode()
        } else {
            adapter.updateSelection(true, selectedKeys, changedKey = key)
            updateSelectionBar()
        }
    }

    private fun toggleSelectAllVisible() {
        if (!selectionMode) return
        val visibleKeys = currentVisible.map { it.packageName }
        if (visibleKeys.isEmpty()) return
        val allVisibleSelected = visibleKeys.all { selectedKeys.contains(it) }
        if (allVisibleSelected) {
            selectedKeys.removeAll(visibleKeys.toSet())
        } else {
            selectedKeys.addAll(visibleKeys)
        }
        adapter.updateSelection(true, selectedKeys)
        updateSelectionBar()
    }

    private fun exitSelectionMode() {
        if (!selectionMode && selectedKeys.isEmpty()) return
        selectionMode = false
        selectedKeys.clear()
        if (::adapter.isInitialized) {
            adapter.updateSelection(false, emptySet())
        }
        updateSelectionBar()
    }

    private fun updateSelectionBar() {
        val bar = selectionBar ?: return
        bar.isVisible = selectionMode
        backFromSelection?.isEnabled = selectionMode
        if (!selectionMode) return

        val selected = selectedScripts()
        val count = selected.size
        selectionCount?.text = "$count selected"

        val hasSelection = count > 0
        selectionEnableAll?.isEnabled = hasSelection
        selectionDisableAll?.isEnabled = hasSelection

        // Only user scripts can be deleted; hide Delete if any bundled/remote script is selected.
        val canDelete = hasSelection && selected.all { it.type == ScriptType.USER }
        selectionDelete?.isVisible = canDelete
        selectionDelete?.isEnabled = canDelete

        val allVisibleSelected = currentVisible.isNotEmpty() &&
                currentVisible.all { selectedKeys.contains(it.packageName) }
        selectionSelectAll?.text = if (allVisibleSelected) "Deselect all" else "Select all"
        selectionSelectAll?.isEnabled = currentVisible.isNotEmpty()
    }

    private fun confirmDeleteSelected() {
        val selected = selectedScripts()
        if (selected.isEmpty() || !selected.all { it.type == ScriptType.USER }) return

        val count = selected.size
        val title = if (count == 1) "Delete script?" else "Delete $count scripts?"
        val message = if (count == 1) {
            "This user script will be permanently deleted."
        } else {
            "These $count user scripts will be permanently deleted."
        }

        MaterialAlertDialogBuilder(requireContext())
            .setTitle(title)
            .setMessage(message)
            .setNegativeButton(Cancel(), null)
            .setPositiveButton("Delete") { _, _ ->
                viewModel.removeUserScripts(selected) { deleted ->
                    if (!isAdded) return@removeUserScripts
                    val msg = if (deleted == 1) "Deleted 1 script" else "Deleted $deleted scripts"
                    Toast.makeText(requireContext(), msg, Toast.LENGTH_SHORT).show()
                    exitSelectionMode()
                }
            }
            .show()
    }

    private fun applyFilters(empty: TextView) {
        val needle = query.trim()

        val visible = all.filter { script ->
            val matchesFilter = when (filter) {
                null -> true
                // all kinds of downloaded scripts sit behind the same chip
                ScriptType.REMOTE -> script.type == ScriptType.REMOTE ||
                        script.type == GLOBAL_REMOTE ||
                        script.type == ScriptType.OPT_IN
                else -> script.type == filter
            }
            val label = ScriptStore.scriptLabel(requireContext(), script)
            val matchesQuery = needle.isEmpty() ||
                    script.packageName.contains(needle, true) ||
                    label.contains(needle, true) ||
                    script.name?.contains(needle, true) == true ||
                    script.summary?.contains(needle, true) == true

            matchesFilter && matchesQuery
        }

        currentVisible = visible
        if (selectionMode) {
            val validKeys = all.mapTo(HashSet()) { it.packageName }
            if (selectedKeys.retainAll(validKeys)) {
                adapter.updateSelection(selectedKeys.isNotEmpty(), selectedKeys)
                if (selectedKeys.isEmpty()) {
                    selectionMode = false
                }
            }
            updateSelectionBar()
        }

        adapter.submitList(visible) {
            // the list is rebuilt in place, so scroll once the new rows are actually in
            if (scrollToTopOnNextUpdate) {
                scrollToTopOnNextUpdate = false
                list.scrollToPosition(0)
            }
            if (!list.canScrollVertically(-1) && !list.canScrollVertically(1)) {
                scriptsAppBar?.setExpanded(true, true)
                (activity as? MainActivity)?.setBottomBarVisible(true)
            }
        }

        if (viewModel.state.value.connectionStatus == 0) { // connecting...
            empty.isVisible = false
            empty.text = ""
        } else if (viewModel.state.value.connectionStatus == 1) { // connected
            if (!all.isEmpty() && visible.isEmpty()) {
                empty.isVisible = true
                empty.text = NothingMatchesThatSearch()
            } else {
                empty.isVisible = false
                empty.text = ""
            }
        } else if (viewModel.state.value.connectionStatus == 2) { // failed to connect
            if (all.isEmpty()) {
                empty.isVisible = true
                empty.text = NotConnectedToYourXposedFrameworkTryForceStoppingFkiabAndReLaf289e()
            } else {
                empty.isVisible = false
                empty.text = ""
            }
        }
    }

    private fun openEditor(packageName: String, initialContent: String? = null) {
        startActivity(ScriptEditorActivity.intent(requireContext(), packageName, initialContent))
    }

    private fun readImportedScript(uri: Uri) {
        val context = requireContext()
        val resolver = context.contentResolver
        val fileName = resolver.query(
            uri,
            arrayOf(android.provider.OpenableColumns.DISPLAY_NAME),
            null,
            null,
            null
        )?.use { cursor ->
            if (cursor.moveToFirst()) cursor.getString(0) else null
        }.orEmpty()

        if (fileName.isNotEmpty() && !fileName.endsWith(_js(), true) && !fileName.endsWith(_txt(), true)) {
            Toast.makeText(context, PleaseSelectATxtOrJsFile(), Toast.LENGTH_SHORT).show()
            return
        }

        viewLifecycleOwner.lifecycleScope.launch {
            val text = withContext(Dispatchers.IO) {
                try {
                    resolver.openInputStream(uri)
                        ?.bufferedReader(Charsets.UTF_8)
                        ?.use { it.readText() }
                        ?.removePrefix(utf8Bom())
                } catch (_: Exception) {
                    null
                }
            }

            if (!isAdded) return@launch

            if (text == null) {
                Toast.makeText(requireContext(), CouldNotReadFile(), Toast.LENGTH_SHORT).show()
                return@launch
            }

            pickPackage(importedCode = text)
        }
    }

    /** Global and opt-in scripts open read-only: just their source, no editing. */
    private fun openSource(script: ScriptInfo) {
        startActivity(
            ScriptEditorActivity.viewIntent(
                requireContext(),
                ScriptStore.remoteFile(script.packageName)
            )
        )
    }

    /**
     * Pull to refresh: re-reads `manifest.json` from the repository, downloads what is newer than
     * what we already have, drops what is no longer published and then rebuilds the list.
     */
    private fun updateRemoteScripts(swipe: SwipeRefreshLayout) {
        val context = requireContext().applicationContext

        viewLifecycleOwner.lifecycleScope.launch {
            val outcome = withContext(Dispatchers.IO) {
                RemoteScripts.refresh(context, MainApplication.getService())
            }

            swipe.isRefreshing = false

            when (outcome) {
                RefreshOutcome.NO_SERVICE -> Toast.makeText(
                    context, NotConnectedToTheXposedService(), Toast.LENGTH_SHORT
                ).show()

                RefreshOutcome.FAILED -> Toast.makeText(
                    context, CouldNotFetchRemoteScripts(), Toast.LENGTH_SHORT
                ).show()

                RefreshOutcome.DONE -> {
                    // a new script can land at the top, where the user would miss it
                    scrollToTopOnNextUpdate = true
                    Toast.makeText(
                        context, Scripts_synced_successfully(), Toast.LENGTH_SHORT
                    ).show()
                }
            }

            viewModel.refresh()
        }
    }

    private fun showDetails(script: ScriptInfo) {
        val view = layoutInflater.inflate(R.layout.sheet_script_details, null)
        val context = requireContext()

        view.findViewById<ImageView>(R.id.detailIcon).setImageDrawable(
            ScriptStore.scriptIcon(context, script) ?: context.getDrawable(R.drawable.ic_description)
        )
        view.findViewById<TextView>(R.id.detailLabel).text = ScriptStore.scriptLabel(context, script)
        view.findViewById<TextView>(R.id.detailPackage).text = when {
            script.type == GLOBAL_REMOTE || script.type == ScriptType.OPT_IN ->
                script.summary ?: script.packageName
            else -> script.packageName
        }

        val sheetDialog = BottomSheetDialog(context)
        sheetDialog.setContentView(view)
        // This sheet is short, so its collapsed size is its expanded size: without skipping that
        // state a swipe down parks there and looks ignored. Skipping it makes one swipe dismiss.
        sheetDialog.behavior.skipCollapsed = true
        sheet = sheetDialog

        val linkButton = view.findViewById<MaterialButton>(R.id.detailViewSource)
        val url = script.url
        val showsSource = script.type == GLOBAL_REMOTE || script.type == ScriptType.OPT_IN
        when {
            // global and opt-in scripts are read-only: the button opens their source
            showsSource -> {
                linkButton.isVisible = true
                linkButton.text = ViewSource()
                linkButton.setOnClickListener {
                    openSource(script)
                    sheetDialog.dismiss()
                }
            }

            url.isNullOrBlank() -> linkButton.isVisible = false

            else -> {
                linkButton.isVisible = true
                linkButton.text = linkLabel(url)
                linkButton.setOnClickListener {
                    openLink(url)
                    sheetDialog.dismiss()
                }
            }
        }

        sheetDialog.show()

        bindDetails(view, ScriptStore.details(script))
    }

    /** Button text derived from the `// url:` header: market links name the market, plain sites say "View app page". */
    private fun linkLabel(url: String): String {
        val host = Uri.parse(url).host?.removePrefix(www())?.lowercase() ?: return ViewAppPage()
        return when {
            host == playGoogleCom() -> ViewOnGooglePlay()
            host.endsWith(cafebazaarIr()) -> ViewOnCafeBazaar()
            host.endsWith(myketIr()) -> ViewOnMyket()
            host.endsWith(galaxyStore()) -> ViewOnGalaxyStore()
            host.endsWith(appgalleryHuaweiCom()) -> ViewOnAppgallery()
            host.endsWith(fDroidOrg()) -> ViewOnFDroid()
            host.endsWith(apkpureCom()) -> ViewOnApkpure()
            host.endsWith(aptoideCom()) -> ViewOnAptoide()
            host.endsWith(amazonCom()) -> ViewOnAmazonAppstore()
            host.endsWith(appsAppleCom()) || host.endsWith(itunesAppleCom()) -> ViewOnAppleAppStore()
            host.endsWith(microsoftCom()) -> ViewOnMicrosoftStore()
            host.endsWith(githubCom()) -> ViewOnGithub()
            host.endsWith(gitlabCom()) -> ViewOnGitlab()
            host == tMe() -> ViewOnTelegram()
            else -> ViewAppPage()
        }
    }

    // Opens the market app when installed (via its deep link), otherwise the plain web link in a browser.
    private fun openLink(url: String) {
        val uri = Uri.parse(url)
        val host = uri.host?.removePrefix(www())?.lowercase()

        val marketPkg = when {
            host == playGoogleCom() -> com_android_vending()
            host?.endsWith(fDroidOrg()) == true -> orgFdroidFdroid()
            host?.endsWith(apkpureCom()) == true -> comApkpureAegon()
            host?.endsWith(aptoideCom()) == true -> cmAptoidePt()
            host?.endsWith(myketIr()) == true -> ir_mservices_market()
            host?.endsWith(cafebazaarIr()) == true -> com_farsitel_bazaar()
            else -> null
        }
        if (marketPkg != null) {
            val marketIntent = Intent(Intent.ACTION_VIEW, uri).setPackage(marketPkg)
            if (marketIntent.resolveActivity(requireContext().packageManager) != null) {
                try {
                    startActivity(marketIntent)
                    return
                } catch (e: Exception) {
                    // fall through to the plain web link
                }
            }
        }

        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (e: Exception) {
            // no browser installed; nothing else to try
        }
    }

    private fun bindDetails(view: View, details: ScriptDetails) {

        val kind = when (details.type) {
            ScriptType.USER -> user()
            ScriptType.BUNDLED -> bundled()
//            ScriptType.OPT_IN -> opt_in()
            else -> remote()
        }

        val meta = mutableListOf(kind, sizeLabel(details.size))
        if (details.author != null) {
            meta += details.author
        }

        view.findViewById<TextView>(R.id.meta).text = meta.joinToString(s4a9f2e())

//        view.findViewById<TextView>(R.id.author).isVisible = details.author != null

        // scripts without a `// modified-at:` carry no date to show
        val modifiedRow = view.findViewById<View>(R.id.detailModifiedRow)
        modifiedRow.isVisible = details.modifiedAt.isNotEmpty()
        view.findViewById<TextView>(R.id.detailModified).text = details.modifiedAt

        // scripts without a `// tested-on:`/`// tested:` tag carry no version to show
        val testedRow = view.findViewById<View>(R.id.detailTestedRow)
        testedRow.isVisible = details.testedVersion != null
        view.findViewById<TextView>(R.id.detailTested).text =
            details.testedVersion.orEmpty() // ScriptStore.versionLabel(details.testedVersion.orEmpty(), details.testedCode)

        // the target app may not be installed, then there is no installed version to show
        val installedRow = view.findViewById<View>(R.id.detailInstalledRow)
        val installed = ScriptStore.installedVersion(requireContext(), details.packageName)
        installedRow.isVisible = installed != null
        view.findViewById<TextView>(R.id.detailInstalled).text = installed.orEmpty()

        view.findViewById<TextView>(R.id.detailDescription).text = details.description

    }

    /** Drops the search field's focus and keyboard, keeping whatever was typed. */
    private fun dismissSearch() {
        if (!search.hasFocus()) return

        requireContext().getSystemService(InputMethodManager::class.java)
            ?.hideSoftInputFromWindow(search.windowToken, 0)
        search.clearFocus()
    }

    // ---- new script picker -----------------------------------------------------

    /** Asks which app the new script is for, instead of making the user type a package name. */
    private fun pickPackage(importedCode: String? = null) {
        val view = layoutInflater.inflate(R.layout.dialog_new_script, null)
        val input = view.findViewById<TextInputEditText>(R.id.searchInput)
        val list = view.findViewById<RecyclerView>(R.id.choiceList)
        val empty = view.findViewById<TextView>(R.id.choiceEmpty)

        val choices = ChoiceAdapter(requireContext()) { packageName ->
            if (packageName == user_script()) {
                pickerDialog?.dismiss()
                openEditor(user_script(), importedCode)
            } else {
                pickerDialog?.dismiss()
                openEditor(packageName, importedCode)
            }
        }

        list.layoutManager = LinearLayoutManager(requireContext())
        list.adapter = choices

        pickerDialog = MaterialAlertDialogBuilder(requireContext())
            .setTitle(NewScript())
            .setView(view)
            .setNegativeButton(Cancel(), null)
            .create()

        val context = requireContext().applicationContext

        viewLifecycleOwner.lifecycleScope.launch {
            val candidates = withContext(Dispatchers.IO) { candidates(context) }

            fun show(needle: String) {
                val trimmed = needle.trim()

                val filtered = if (trimmed.isEmpty()) {
                    candidates
                } else {
                    candidates.filter {
                        it.label.contains(trimmed, true) || it.packageName.contains(trimmed, true)
                    }
                }

                choices.submitList(filtered)
                empty.isVisible = filtered.isEmpty()
            }

            show("")
            input.doAfterTextChanged { show(it?.toString().orEmpty()) }
        }

        pickerDialog?.show()
    }

    private fun candidates(context: Context): List<AppChoice> {
        val state = viewModel.state.value
        val packages = LinkedHashSet<String>()

        state.scripts.forEach {
            // global and opt-in scripts have no package to write a user script for
            if (it.type != GLOBAL_REMOTE && it.type != ScriptType.OPT_IN) packages += it.packageName
        }
        packages += ScriptStore.installedApps(context)
        packages -= global()

        val installedChoices = packages
            .map { AppChoice(ScriptStore.appLabel(context, it), it) }
            .sortedBy { it.label.lowercase() }

        // Prepend user script choice that opens the editor
        val userScriptChoice = AppChoice(
            userScriptJs(),
            user_script()
        )

        return listOf(userScriptChoice) + installedChoices
    }
}

private class ChoiceAdapter(
    private val context: Context,
    private val onClick: (String) -> Unit
) : ListAdapter<AppChoice, ChoiceAdapter.Holder>(DIFF) {

    class Holder(view: View) : RecyclerView.ViewHolder(view) {
        val icon: ImageView = view.findViewById(R.id.choiceIcon)
        val label: TextView = view.findViewById(R.id.choiceLabel)
        val packageName: TextView = view.findViewById(R.id.choicePackage)
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): Holder {
        return Holder(LayoutInflater.from(parent.context).inflate(R.layout.item_choice, parent, false))
    }

    override fun onBindViewHolder(holder: Holder, position: Int) {
        val item = getItem(position)

        holder.label.text = item.label
        holder.packageName.text = when (item.packageName) {
            user_script() -> customScript()
            else -> item.packageName
        }
        holder.icon.setImageDrawable(
            when (item.packageName) {
                user_script() -> context.getDrawable(R.drawable.ic_description)
                else -> ScriptStore.appIcon(context, item.packageName) ?: context.getDrawable(R.drawable.ic_extension)
            }
        )
        holder.itemView.setOnClickListener { onClick(item.packageName) }
    }

    companion object {
        private val DIFF = object : DiffUtil.ItemCallback<AppChoice>() {
            override fun areItemsTheSame(oldItem: AppChoice, newItem: AppChoice) =
                oldItem.packageName == newItem.packageName

            override fun areContentsTheSame(oldItem: AppChoice, newItem: AppChoice) = oldItem == newItem
        }
    }
}

private class ScriptAdapter(
    private val context: Context,
    private val onClick: (ScriptInfo) -> Unit
) : ListAdapter<ScriptInfo, ScriptAdapter.Holder>(DIFF) {

    var onEnabledChanged: ((ScriptInfo, Boolean) -> Unit)? = null
    var onLongClick: ((ScriptInfo) -> Unit)? = null

    private var selectionMode: Boolean = false
    private var selectedKeys: Set<String> = emptySet()

    private val selectedContainerColor: Int = resolveAttrColor(
        com.google.android.material.R.attr.colorSecondaryContainer,
        0x336750A4
    )
    private val rippleColor: Int = resolveAttrColor(
        androidx.appcompat.R.attr.colorControlHighlight,
        0x22FFFFFF
    )
    private val cornerRadiusPx: Float = 14f * context.resources.displayMetrics.density

    private fun resolveAttrColor(attr: Int, fallback: Int): Int {
        val tv = TypedValue()
        return if (context.theme.resolveAttribute(attr, tv, true)) tv.data else fallback
    }

    private fun selectedBackground(): RippleDrawable {
        val background = GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = cornerRadiusPx
            setColor(selectedContainerColor)
        }
        val mask = GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = cornerRadiusPx
            setColor(Color.WHITE)
        }
        return RippleDrawable(ColorStateList.valueOf(rippleColor), background, mask)
    }

    fun updateSelection(active: Boolean, keys: Set<String>, changedKey: String? = null) {
        val modeChanged = selectionMode != active
        selectionMode = active
        selectedKeys = keys.toSet()
        if (modeChanged || changedKey == null) {
            notifyDataSetChanged()
        } else {
            val idx = currentList.indexOfFirst { it.packageName == changedKey }
            if (idx >= 0) notifyItemChanged(idx) else notifyDataSetChanged()
        }
    }

    class Holder(view: View) : RecyclerView.ViewHolder(view) {
        val icon: ImageView = view.findViewById(R.id.scriptIcon)
        val label: TextView = view.findViewById(R.id.scriptLabel)
        val packageName: TextView = view.findViewById(R.id.scriptPackage)
        val meta: TextView = view.findViewById(R.id.scriptMeta)
        val switch: MaterialSwitch = view.findViewById(R.id.scriptSwitch)
        val check: MaterialCheckBox = view.findViewById(R.id.scriptCheck)
        val normalBackground = view.background
        var isBinding = false
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): Holder {
        val holder = Holder(LayoutInflater.from(parent.context).inflate(R.layout.item_script, parent, false))
        holder.switch.setOnCheckedChangeListener { button, isChecked ->
            if (holder.isBinding) return@setOnCheckedChangeListener
            val item = button.tag as? ScriptInfo ?: return@setOnCheckedChangeListener
            onEnabledChanged?.invoke(item, isChecked)
        }
        return holder
    }

    override fun onBindViewHolder(holder: Holder, position: Int) {
        val item = getItem(position)

        holder.label.text = ScriptStore.scriptLabel(context, item)

        holder.packageName.text = when {
            item.type == GLOBAL_REMOTE || item.type == ScriptType.OPT_IN -> item.summary
            item.packageName == user_script() -> customScriptRunningOnEveryApp()
            else -> item.packageName
        }

        val scriptTypeLabel = when (item.type) {
            ScriptType.USER -> user()
            ScriptType.BUNDLED -> bundled()
//            ScriptType.OPT_IN -> opt_in()
            else -> remote()
        }

        val parts = mutableListOf(scriptTypeLabel)

        parts += sizeLabel(item.size)

        // any script that carries an `// author:` tag credits it, global and opt-in included
        item.author?.let { parts += it }

        holder.meta.text = parts.joinToString(s4a9f2e())

        holder.icon.setImageDrawable(
            ScriptStore.scriptIcon(context, item) ?: context.getDrawable(R.drawable.ic_description)
        )

        holder.switch.tag = item

        val isSelected = selectionMode && selectedKeys.contains(item.packageName)
        holder.switch.isVisible = !selectionMode
        holder.check.isVisible = selectionMode
        holder.check.isChecked = isSelected
        holder.itemView.background = if (isSelected) selectedBackground() else holder.normalBackground

        holder.isBinding = true
        try {
            holder.switch.isChecked = item.enabled
        } finally {
            holder.isBinding = false
        }

        holder.itemView.setOnClickListener { onClick(item) }
        holder.itemView.setOnLongClickListener { view ->
            view.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
            onLongClick?.invoke(item)
            true
        }
    }

    companion object {
        private val DIFF = object : DiffUtil.ItemCallback<ScriptInfo>() {
            override fun areItemsTheSame(oldItem: ScriptInfo, newItem: ScriptInfo) =
                oldItem.packageName == newItem.packageName

            override fun areContentsTheSame(oldItem: ScriptInfo, newItem: ScriptInfo) = oldItem == newItem
        }
    }
}
