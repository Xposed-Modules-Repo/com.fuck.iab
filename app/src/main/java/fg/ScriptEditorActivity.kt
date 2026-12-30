package fg

import android.content.Context
import android.content.DialogInterface
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.view.Menu
import android.view.MenuItem
import android.view.View
import android.view.inputmethod.EditorInfo
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import androidx.core.content.res.ResourcesCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.isVisible
import androidx.lifecycle.lifecycleScope
import java.io.File
import com.fuck.iab.AreYouSure
import com.fuck.iab.Cancel
import com.fuck.iab.CouldNotSaveTheScript
import com.fuck.iab.Delete
import com.fuck.iab.EnterALink
import com.fuck.iab.Import
import com.fuck.iab.ImportScript
import com.fuck.iab.NotConnectedToTheXposedService
import com.fuck.iab.R
import com.fuck.iab.RemoteFiles
import com.fuck.iab.ScriptImport
import com.fuck.iab.Script_saved
import com.fuck.iab.ScriptStore
import com.fuck.iab.UserScriptRemoved
import com.fuck.iab.YesDeleteIt
import com.fuck.iab.customScript
import com.fuck.iab.name
import com.fuck.iab.package_
import com.fuck.iab.readonly_file
import com.fuck.iab.rs_
import com.fuck.iab.summary
import com.fuck.iab.userScriptJs
import com.fuck.iab.user_script
import com.fuck.iab._js
import com.fuck.iab.CouldNotReadEditedFile
import com.fuck.iab.EditWith
import com.fuck.iab.NoExternalEditorFound
import com.fuck.iab.ReloadedFromExternalEditor
import com.fuck.iab._fileprovider
import com.fuck.iab.externalEditFile
import com.fuck.iab.externalEditModified
import com.fuck.iab.externalScripts
import com.fuck.iab.import_
import com.fuck.iab.importedContentLoaded
import com.fuck.iab.importedScripts
import com.fuck.iab.initialContent
import com.fuck.iab.initialContentFile
import com.fuck.iab.script
import com.fuck.iab.textPlain
import com.fuck.iab.underscore
import com.fuck.iab.unsafeFilenameRegex
import com.google.android.material.appbar.MaterialToolbar
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.progressindicator.LinearProgressIndicator
import com.google.android.material.textfield.TextInputEditText
import io.github.libxposed.service.XposedService
import io.github.rosemoe.sora.event.ContentChangeEvent
import io.github.rosemoe.sora.widget.CodeEditor
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class ScriptEditorActivity : AppCompatActivity() {

    private lateinit var editor: CodeEditor
    private var undoMenuItem: MenuItem? = null
    private var redoMenuItem: MenuItem? = null
    private var packageName: String = ""
    /** Set for global and opt-in scripts: shown, scrollable and copyable, but never editable. */
    private var readOnlyFile: String? = null
    private var service: XposedService? = null
    private var importedContentLoaded = false

    private val readOnly: Boolean get() = readOnlyFile != null

    private var externalEditFile: File? = null
    private var externalEditLastModified: Long = 0L

    private val externalEditorLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
            syncExternalEdit()
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        ThemeGroups.apply(this)
        setContentView(R.layout.activity_editor)

        val root = findViewById<View>(R.id.editorRoot)
        // Same as the main activity: draw behind the system bars on every version instead of
        // relying on the framework default, which is not stable across Android versions.
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowCompat.getInsetsController(window, root).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }
        // Keep the save button above the keyboard instead of behind it.
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        readOnlyFile = intent.getStringExtra(EXTRA_READONLY_FILE)
        packageName = intent.getStringExtra(EXTRA_PACKAGE) ?: ""
        importedContentLoaded = savedInstanceState?.getBoolean(STATE_IMPORTED_LOADED, false) ?: false
        service = MainApplication.getService()

        savedInstanceState?.getString(STATE_EXTERNAL_FILE)?.let { path ->
            val file = File(path)
            if (file.exists()) {
                externalEditFile = file
                externalEditLastModified = savedInstanceState.getLong(STATE_EXTERNAL_MODIFIED, 0L)
            }
        }

        val toolbar = findViewById<MaterialToolbar>(R.id.editorToolbar)
        setSupportActionBar(toolbar)
        supportActionBar?.title = when {
            readOnly -> readOnlyFile
            packageName == user_script() -> userScriptJs()
            else -> ScriptStore.appLabel(this, packageName)
        }
        supportActionBar?.subtitle = when {
            readOnly -> null
            packageName == user_script() -> customScript()
            else -> packageName
        }
        toolbar.setNavigationOnClickListener { finish() }

        editor = findViewById(R.id.editor)
        SoraSetup.apply(this, editor)
        // the card ring blends into the editor surface, so under AMOLED it follows it to black
        if (ThemeGroups.amoledEnabled(this)) {
            findViewById<View>(R.id.editorCard).setBackgroundColor(Color.BLACK)
        }
        // Sora defaults to the system sans; scripts read better monospaced, and the
        // bundled Droid Sans Mono keeps the editor identical on every device
        editor.setTypefaceText(
            ResourcesCompat.getFont(this, R.font.droid_sans_mono) ?: Typeface.MONOSPACE
        )
        editor.isLineNumberEnabled = true
        editor.setPinLineNumber(true)
        editor.lineNumberMarginLeft = 2f * resources.displayMetrics.density
        // a published script is view-only: scroll and copy, never type into it
        editor.editable = !readOnly

        val actionRow = findViewById<View>(R.id.editorActionRow)

        findViewById<MaterialButton>(R.id.editorSaveButton).apply {
            if (readOnly) {
                // the source is published by the repository, there is nothing to save back
                actionRow.isVisible = false
            } else {
                isEnabled = service != null
                setOnClickListener { save() }
            }
        }

        if (!readOnly) {
            editor.subscribeAlways(ContentChangeEvent::class.java) {
                runOnUiThread { updateUndoRedoButtons() }
            }
        }

        if (service == null) {
            Toast.makeText(this, NotConnectedToTheXposedService(), Toast.LENGTH_SHORT).show()
        }

        load()
    }

    override fun onCreateOptionsMenu(menu: Menu): Boolean {
        menuInflater.inflate(R.menu.menu_editor, menu)
        return true
    }

    override fun onPrepareOptionsMenu(menu: Menu): Boolean {
        val connected = service != null
        undoMenuItem = menu.findItem(R.id.action_undo)?.apply { isVisible = !readOnly }
        redoMenuItem = menu.findItem(R.id.action_redo)?.apply { isVisible = !readOnly }
        menu.findItem(R.id.action_import)?.isVisible = !readOnly
        menu.findItem(R.id.action_revert)?.isVisible = !readOnly && connected
        menu.findItem(R.id.action_open_external)?.isVisible = !readOnly
        updateUndoRedoButtons()
        return super.onPrepareOptionsMenu(menu)
    }

    override fun onOptionsItemSelected(item: MenuItem): Boolean {
        return when (item.itemId) {
            R.id.action_undo -> {
                if (!readOnly && editor.canUndo()) {
                    editor.undo()
                    updateUndoRedoButtons()
                }
                true
            }

            R.id.action_redo -> {
                if (!readOnly && editor.canRedo()) {
                    editor.redo()
                    updateUndoRedoButtons()
                }
                true
            }

            R.id.action_import -> {
                showImportDialog()
                true
            }

            R.id.action_revert -> {
                confirmRemove()
                true
            }

            R.id.action_select_all -> {
                editor.selectAll()
                true
            }

            R.id.action_open_external -> {
                openInExternalEditor()
                true
            }

            else -> super.onOptionsItemSelected(item)
        }
    }

    override fun onResume() {
        super.onResume()
        syncExternalEdit()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putBoolean(STATE_IMPORTED_LOADED, importedContentLoaded)
        externalEditFile?.let { file ->
            outState.putString(STATE_EXTERNAL_FILE, file.absolutePath)
            outState.putLong(STATE_EXTERNAL_MODIFIED, externalEditLastModified)
        }
    }

    private fun consumeInitialContent(): String? {
        if (importedContentLoaded) return null

        val direct = intent.getStringExtra(EXTRA_INITIAL_CONTENT)
        if (direct != null) {
            intent.removeExtra(EXTRA_INITIAL_CONTENT)
            importedContentLoaded = true
            return direct
        }

        val tempPath = intent.getStringExtra(EXTRA_INITIAL_CONTENT_FILE) ?: return null
        intent.removeExtra(EXTRA_INITIAL_CONTENT_FILE)
        importedContentLoaded = true

        val file = File(tempPath)
        return try {
            if (file.exists()) file.readText(Charsets.UTF_8) else null
        } catch (_: Exception) {
            null
        } finally {
            try {
                file.delete()
            } catch (_: Exception) {
            }
        }
    }

    private fun updateUndoRedoButtons() {
        if (readOnly) return
        val canUndo = editor.canUndo()
        val canRedo = editor.canRedo()
        undoMenuItem?.let {
            it.isEnabled = canUndo
            it.icon?.mutate()?.alpha = if (canUndo) 255 else 90
        }
        redoMenuItem?.let {
            it.isEnabled = canRedo
            it.icon?.mutate()?.alpha = if (canRedo) 255 else 90
        }
    }

    private fun openInExternalEditor() {
        if (readOnly) return
        val dir = File(cacheDir, externalScripts()).apply { mkdirs() }
        val safeName = (packageName.ifBlank { script() }).replace(Regex(unsafeFilenameRegex()), underscore())
        val file = File(dir, "$safeName${_js()}")
        try {
            file.writeText(editor.text.toString(), Charsets.UTF_8)
            externalEditFile = file
            externalEditLastModified = file.lastModified()

            val uri = FileProvider.getUriForFile(this, "${applicationContext.packageName}${_fileprovider()}", file)
            val editIntent = Intent(Intent.ACTION_EDIT).apply {
                setDataAndType(uri, textPlain())
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
            }
            val chooser = Intent.createChooser(editIntent, EditWith())
            externalEditorLauncher.launch(chooser)
        } catch (e: Exception) {
            Toast.makeText(this, NoExternalEditorFound(), Toast.LENGTH_SHORT).show()
        }
    }

    private fun syncExternalEdit() {
        val file = externalEditFile ?: return
        if (!file.exists()) return
        val modified = file.lastModified()
        if (modified <= externalEditLastModified) return
        try {
            val updated = file.readText(Charsets.UTF_8)
            externalEditLastModified = modified
            if (updated != editor.text.toString()) {
                editor.setText(updated)
                editor.setSelection(0, 0)
                updateUndoRedoButtons()
                Toast.makeText(this, ReloadedFromExternalEditor(), Toast.LENGTH_SHORT).show()
            }
        } catch (e: Exception) {
            Toast.makeText(this, CouldNotReadEditedFile(), Toast.LENGTH_SHORT).show()
        }
    }

    private fun load() {
        val file = this@ScriptEditorActivity.readOnlyFile

        if (file != null) {
            loadReadOnly(file)
            return
        }

        val imported = consumeInitialContent()
        if (imported != null) {
            editor.setText(imported)
            editor.setSelection(0, 0)
            updateUndoRedoButtons()
            invalidateOptionsMenu()
            return
        }

        val service = this@ScriptEditorActivity.service ?: return

        lifecycleScope.launch {
            val content = withContext(Dispatchers.IO) {
                ScriptStore.readUserScript(service, packageName)
            }

            invalidateOptionsMenu()

            if (content == null) {
                return@launch
            }

            editor.setText(content)
            editor.setSelection(0, 0)
            updateUndoRedoButtons()
        }
    }

    /**
     * Published scripts (global and opt-in) are view-only: the source is shown so it can be
     * read, scrolled and copied, but there is no way to change what the repository ships.
     */
    private fun loadReadOnly(file: String) {
        val service = this@ScriptEditorActivity.service ?: return

        lifecycleScope.launch {
            val content = withContext(Dispatchers.IO) {
                RemoteFiles.read(service, file)
            }

            if (content == null) {
                finish()
                return@launch
            }

            // `// name:` over the file name, `// summary:` over the bare script name
            val scriptName = file.removeSuffix(_js())
            supportActionBar?.title = ScriptStore.headerOf(content, name()) ?: file
            supportActionBar?.subtitle =
                ScriptStore.headerOf(content, summary())
                    ?: scriptName.removePrefix(rs_())

            editor.setText(content)
            editor.setSelection(0, 0)
            updateUndoRedoButtons()
        }
    }

    private fun save() {
        val current = service ?: return
        val text = editor.text.toString()

//        if (text.isBlank()) {
//            Toast.makeText(this, R.string.toast_package_required, Toast.LENGTH_SHORT).show()
//            return
//        }

        lifecycleScope.launch {
            val saved = withContext(Dispatchers.IO) {
                ScriptStore.saveUserScript(this@ScriptEditorActivity, current, packageName, text)
            }

            if (!saved) {
                Toast.makeText(this@ScriptEditorActivity, CouldNotSaveTheScript(), Toast.LENGTH_SHORT).show()
                return@launch
            }

            Toast.makeText(this@ScriptEditorActivity, Script_saved(), Toast.LENGTH_SHORT).show()
            setResult(RESULT_OK)
            finish()
        }
    }

    private fun confirmRemove() {
        MaterialAlertDialogBuilder(this)
            .setTitle(Delete())
            .setMessage(AreYouSure())
            .setNegativeButton(Cancel(), null)
            .setPositiveButton(YesDeleteIt()) { _, _ -> remove() }
            .show()
    }

    private fun remove() {
        val current = service ?: return

        lifecycleScope.launch {
            withContext(Dispatchers.IO) {
                ScriptStore.removeUserScript(this@ScriptEditorActivity, current, packageName)
            }

            Toast.makeText(this@ScriptEditorActivity, UserScriptRemoved(), Toast.LENGTH_SHORT).show()
            finish()
        }
    }

    /**
     * Imports a script from a GitHub or Gist link. The field comes pre-filled when the clipboard
     * holds such a link; the fetched script replaces the editor content, and a failed fetch
     * keeps the dialog open with a toast.
     */
    private fun showImportDialog() {
        val view = layoutInflater.inflate(R.layout.dialog_import_script, null)
        val field = view.findViewById<TextInputEditText>(R.id.importInput)
        val progress = view.findViewById<LinearProgressIndicator>(R.id.importProgress)

        val dialog = MaterialAlertDialogBuilder(this)
            .setTitle(ImportScript())
            .setView(view)
            .setNegativeButton(Cancel(), null)
            .setPositiveButton(Import(), null)
            .show()

        val positive = dialog.getButton(DialogInterface.BUTTON_POSITIVE)
        val negative = dialog.getButton(DialogInterface.BUTTON_NEGATIVE)

        // the clipboard pre-fills the field when it holds a GitHub or Gist link
        ScriptImport.linkInClipboard(this)?.let {
            field.setText(it)
            // the cursor stays at the end of the pre-filled link
            field.setSelection(it.length)
        }

        fun importNow() {
            val url = field.text?.toString()?.trim().orEmpty()
            if (url.isEmpty()) {
                Toast.makeText(this, EnterALink(), Toast.LENGTH_SHORT).show()
                return
            }

            progress.isVisible = true
            positive.isEnabled = false
            negative.isEnabled = false

            lifecycleScope.launch {
                val outcome = withContext(Dispatchers.IO) { ScriptImport.fetch(url) }

                progress.isVisible = false
                positive.isEnabled = true
                negative.isEnabled = true

                when (outcome) {
                    is ScriptImport.Outcome.Imported -> {
                        dialog.dismiss()
                        editor.setText(outcome.text)
                        editor.setSelection(0, 0)
                        updateUndoRedoButtons()
                    }

                    is ScriptImport.Outcome.Failed ->
                        Toast.makeText(this@ScriptEditorActivity, outcome.message, Toast.LENGTH_SHORT).show()
                }
            }
        }

        positive.setOnClickListener { importNow() }
        field.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_GO || actionId == EditorInfo.IME_ACTION_DONE) {
                importNow()
                true
            } else {
                false
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        editor.release()
    }

    companion object {
        private val EXTRA_PACKAGE = package_()
        private val EXTRA_READONLY_FILE = readonly_file()
        private val EXTRA_INITIAL_CONTENT = initialContent()
        private val EXTRA_INITIAL_CONTENT_FILE = initialContentFile()
        private val STATE_IMPORTED_LOADED = importedContentLoaded()
        private const val INLINE_EXTRA_LIMIT = 64_000
        private val STATE_EXTERNAL_FILE = externalEditFile()
        private val STATE_EXTERNAL_MODIFIED = externalEditModified()

        fun intent(context: Context, packageName: String, initialContent: String? = null): Intent {
            return Intent(context, ScriptEditorActivity::class.java).apply {
                putExtra(EXTRA_PACKAGE, packageName)
                if (initialContent != null) {
                    if (initialContent.length <= INLINE_EXTRA_LIMIT) {
                        putExtra(EXTRA_INITIAL_CONTENT, initialContent)
                    } else {
                        // Avoid Binder TransactionTooLargeException for large imported scripts.
                        try {
                            val dir = File(context.cacheDir, importedScripts()).apply { mkdirs() }
                            val file = File.createTempFile(import_(), _js(), dir)
                            file.writeText(initialContent, Charsets.UTF_8)
                            putExtra(EXTRA_INITIAL_CONTENT_FILE, file.absolutePath)
                        } catch (_: Exception) {
                            putExtra(EXTRA_INITIAL_CONTENT, initialContent)
                        }
                    }
                }
            }
        }

        /** Opens a published `rs_*.js` script read-only: view, scroll and copy, never edit. */
        fun viewIntent(context: Context, file: String): Intent {
            return Intent(context, ScriptEditorActivity::class.java).putExtra(EXTRA_READONLY_FILE, file)
        }
    }
}
