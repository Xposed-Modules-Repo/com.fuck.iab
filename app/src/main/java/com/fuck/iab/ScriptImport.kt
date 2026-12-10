package com.fuck.iab

import android.content.ClipboardManager
import android.content.Context
import android.net.Uri
import java.net.HttpURLConnection
import java.net.URL

/**
 * Imports a script from a GitHub or Gist link. Every link is normalized to its raw form
 * first - `blob` pages and gist ids become `raw.githubusercontent.com` resp. `/raw` URLs -
 * and the response body is only read once its Content-Type is plain text, so an image or
 * an HTML page never lands in the editor.
 */
object ScriptImport {

    /** What an import ended with: the script text, or a message for the toast. */
    sealed class Outcome {
        class Imported(val text: String) : Outcome()
        class Failed(val message: String) : Outcome()
    }

    private val LINK = Regex(
        """https?://[^\s]*(?:github|gist)[^\s]*\.com/[^\s]*""",
        RegexOption.IGNORE_CASE
    )
    private val BLOB_OR_RAW = Regex("""^/([^/]+/[^/]+)/(?:blob|raw)/(.+)$""")

    /** The first GitHub/Gist-looking link on the clipboard, for pre-filling the dialog. */
    fun linkInClipboard(context: Context): String? {
        val clipboard = context.getSystemService(ClipboardManager::class.java) ?: return null
        val text = clipboard.primaryClip?.getItemAt(0)?.coerceToText(context)?.toString() ?: return null
        return LINK.find(text)?.value
    }

    /** Blocking fetch; call it from a background thread. */
    fun fetch(url: String): Outcome {
        val conn = try {
            URL(normalize(url)).openConnection() as HttpURLConnection
        } catch (e: Exception) {
            return Outcome.Failed(CouldNotFetchTheScript())
        }
        return try {
            conn.connectTimeout = 15_000
            conn.readTimeout = 15_000
            conn.instanceFollowRedirects = true
            conn.setRequestProperty("User-Agent", fkiab())

            if (conn.responseCode !in 200..299) {
                return Outcome.Failed(CouldNotFetchTheScript())
            }

            val type = conn.contentType?.substringBefore(';')?.trim()?.lowercase().orEmpty()
            if (!type.startsWith("text/") && type != "application/javascript" &&
                type != "application/x-javascript" && type != "application/ecmascript"
            ) {
                return Outcome.Failed(NotATextScript())
            }

            Outcome.Imported(conn.inputStream.bufferedReader().use { it.readText() })
        } catch (e: Exception) {
            Outcome.Failed(CouldNotFetchTheScript())
        } finally {
            conn.disconnect()
        }
    }

    /** Turns any GitHub/Gist page URL into the raw URL that serves the file itself. */
    private fun normalize(url: String): String {
        var u = url.trim()
        if (!u.startsWith("http://", ignoreCase = true) && !u.startsWith("https://", ignoreCase = true)) {
            u = "https://$u"
        }

        val uri = Uri.parse(u)
        val host = uri.host?.lowercase() ?: return u
        val path = uri.path.orEmpty()

        return when (host) {
            "raw.githubusercontent.com", "gist.githubusercontent.com" -> u
            "gist.github.com" -> if (path.endsWith("/raw")) u else "$u/raw"
            "github.com", "www.github.com" -> {
                val m = BLOB_OR_RAW.find(path)
                if (m != null) "https://raw.githubusercontent.com/${m.groupValues[1]}/${m.groupValues[2]}" else u
            }
            else -> u
        }
    }
}
