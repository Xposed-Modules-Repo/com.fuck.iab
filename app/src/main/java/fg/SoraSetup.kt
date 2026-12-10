package fg

import android.content.Context
import android.graphics.Color
import io.github.rosemoe.sora.langs.textmate.TextMateColorScheme
import io.github.rosemoe.sora.langs.textmate.TextMateLanguage
import io.github.rosemoe.sora.langs.textmate.registry.FileProviderRegistry
import io.github.rosemoe.sora.langs.textmate.registry.GrammarRegistry
import io.github.rosemoe.sora.langs.textmate.registry.ThemeRegistry
import io.github.rosemoe.sora.langs.textmate.registry.model.ThemeModel
import io.github.rosemoe.sora.langs.textmate.registry.provider.AssetsFileResolver
import io.github.rosemoe.sora.widget.CodeEditor
import io.github.rosemoe.sora.widget.schemes.EditorColorScheme
import org.eclipse.tm4e.core.internal.oniguruma.impl.onig.NativeOnigConfig
import org.eclipse.tm4e.core.registry.IThemeSource

/**
 * One-time TextMate setup for the script editor: the darcula color scheme and the JavaScript
 * grammar, loaded from assets. The registries are process-wide, so the load happens once; every
 * editor instance still gets its own color scheme and language.
 */
object SoraSetup {

    private const val THEME = "darcula"
    private const val THEME_PATH = "textmate/$THEME.json"
    private const val LANGUAGES_PATH = "textmate/languages.json"

    @Volatile
    private var loaded = false

    fun apply(context: Context, editor: CodeEditor) {
        if (!loaded) {
            synchronized(this) {
                if (!loaded) {
                    // Sora's batched search hands oniguruma a bare long[] of native pointers: the
                    // regex wrappers behind them are rooted only through the caller's local, and a
                    // generation evicted from the grammar's cache mid-search can be finalized while
                    // the native loop still walks the array — a use-after-free that aborts on a
                    // destroyed mutex. The per-pattern branch keeps every wrapper rooted by the
                    // list iterator across each native call, so nothing can be freed underneath it.
                    NativeOnigConfig.setSearchInBatch(false)

                    FileProviderRegistry.getInstance()
                        .addFileProvider(AssetsFileResolver(context.applicationContext.assets))

                    val source = IThemeSource.fromInputStream(
                        FileProviderRegistry.getInstance().tryGetInputStream(THEME_PATH),
                        THEME_PATH,
                        null
                    )
                    ThemeRegistry.getInstance()
                        .loadTheme(ThemeModel(source, THEME).apply { isDark = true })
                    ThemeRegistry.getInstance().setTheme(THEME)

                    GrammarRegistry.getInstance().loadGrammars(LANGUAGES_PATH)
                    loaded = true
                }
            }
        }

        editor.colorScheme = TextMateColorScheme.create(ThemeRegistry.getInstance())
        // The TextMate background comes from the theme JSON, not from the theme attributes, so
        // the AMOLED overlay never reaches it; on a true-black theme the scheme's background -
        // and the line-number column it feeds - are painted black directly.
        if (ThemeGroups.amoledEnabled(context)) {
            editor.colorScheme.setColor(EditorColorScheme.WHOLE_BACKGROUND, Color.BLACK)
            editor.colorScheme.setColor(EditorColorScheme.LINE_NUMBER_BACKGROUND, Color.BLACK)
        }
        editor.setEditorLanguage(TextMateLanguage.create("source.js", true))
    }
}
