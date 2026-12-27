package fg

import android.content.ClipData
import android.content.ClipboardManager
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
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.res.ResourcesCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.isVisible
import androidx.lifecycle.lifecycleScope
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
import com.google.android.material.appbar.MaterialToolbar
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.progressindicator.LinearProgressIndicator
import com.google.android.material.textfield.TextInputEditText
import io.github.libxposed.service.XposedService
import io.github.rosemoe.sora.widget.CodeEditor
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class ScriptEditorActivity : AppCompatActivity() {

    private lateinit var editor: CodeEditor
    private var packageName: String = ""
    /** Set for global and opt-in scripts: shown, scrollable and copyable, but never editable. */
    private var readOnlyFile: String? = null
    private var service: XposedService? = null

    private val readOnly: Boolean get() = readOnlyFile != null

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
        service = MainApplication.getService()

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
        // a published script is view-only: scroll and copy, never type into it
        editor.editable = !readOnly

        findViewById<MaterialButton>(R.id.editorSaveButton).apply {
            if (readOnly) {
                // the source is published by the repository, there is nothing to save back
                isVisible = false
            } else {
                isEnabled = service != null
                setOnClickListener { save() }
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
        menu.findItem(R.id.action_import)?.isVisible = !readOnly
        menu.findItem(R.id.action_revert)?.isVisible = !readOnly && connected
        menu.findItem(R.id.action_paste)?.isVisible = !readOnly
        return super.onPrepareOptionsMenu(menu)
    }

    override fun onOptionsItemSelected(item: MenuItem): Boolean {
        return when (item.itemId) {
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

            R.id.action_copy -> {
                copySelection()
                true
            }

            R.id.action_paste -> {
                pasteAtCursor()
                true
            }

            else -> super.onOptionsItemSelected(item)
        }
    }

    private fun copySelection() {
        val cursor = editor.cursor
        if (!cursor.isSelected) {
            Toast.makeText(this, "Nothing selected", Toast.LENGTH_SHORT).show()
            return
        }
        val selected = editor.text.subContent(
            cursor.leftLine, cursor.leftColumn,
            cursor.rightLine, cursor.rightColumn
        ).toString()
        val clipboard = getSystemService(ClipboardManager::class.java) ?: return
        clipboard.setPrimaryClip(ClipData.newPlainText("script", selected))
        Toast.makeText(this, "Copied", Toast.LENGTH_SHORT).show()
    }

    private fun pasteAtCursor() {
        if (readOnly) return
        val clipboard = getSystemService(ClipboardManager::class.java) ?: return
        val clip = clipboard.primaryClip
        if (clip == null || clip.itemCount == 0) {
            Toast.makeText(this, "Clipboard is empty", Toast.LENGTH_SHORT).show()
            return
        }
        val text = clip.getItemAt(0).coerceToText(this)?.toString().orEmpty()
        if (text.isEmpty()) {
            Toast.makeText(this, "Clipboard is empty", Toast.LENGTH_SHORT).show()
            return
        }
        val cursor = editor.cursor
        if (cursor.isSelected) {
            editor.text.replace(
                cursor.leftLine, cursor.leftColumn,
                cursor.rightLine, cursor.rightColumn,
                text
            )
        } else {
            editor.text.insert(cursor.leftLine, cursor.leftColumn, text)
        }
    }

    private fun load() {
        val file = this@ScriptEditorActivity.readOnlyFile

        if (file != null) {
            loadReadOnly(file)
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

        fun intent(context: Context, packageName: String): Intent {
            return Intent(context, ScriptEditorActivity::class.java).putExtra(EXTRA_PACKAGE, packageName)
        }

        /** Opens a published `rs_*.js` script read-only: view, scroll and copy, never edit. */
        fun viewIntent(context: Context, file: String): Intent {
            return Intent(context, ScriptEditorActivity::class.java).putExtra(EXTRA_READONLY_FILE, file)
        }
    }
}
