package fg

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.util.Log
import android.view.LayoutInflater
import android.widget.TextView
import androidx.core.content.edit
import androidx.core.content.pm.PackageInfoCompat
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.fuck.iab.Close
import com.fuck.iab.Download
import com.fuck.iab.R
import com.fuck.iab.UpdateAvailable
import com.fuck.iab.fkiab
import com.fuck.iab.httpsApiGithubComReposXposedModulesRepoComFuckIabReleasesLat8bfd61
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import io.noties.markwon.Markwon
import io.noties.markwon.ext.strikethrough.StrikethroughPlugin
import io.noties.markwon.ext.tasklist.TaskListPlugin
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * Update check behind two gates. Gate B, the success gate, remembers when the last check that
 * produced a definitive answer — the release was fetched and its tag parsed, update or not —
 * happened, and a check only runs once that is older than SUCCESS_INTERVAL. Gate A, the
 * attempt gate, remembers when the last fetch started and only lets another one through after
 * FETCH_INTERVAL, so a failing check (offline, rate limited) does not hammer the API on every
 * foreground entry. Gate A's stamp is written on the main thread right before the fetch call,
 * after the check, with no suspension between, so the two cannot race. When a newer release is
 * found, a dialog renders the release notes as markdown and offers the matching apk in the
 * external browser.
 */
object UpdateChecker {

    /** How long a fetch has to wait after the previous one. */
    private const val FETCH_INTERVAL = 5 * 60L * 1000L

    /** How long a successful check keeps its answer. */
    private const val SUCCESS_INTERVAL = 24L * 60L * 60L * 1000L

    private const val PREFS = "settings"

    /** When the last fetch started. */
    private const val KEY_LAST_ATTEMPT = "last_update_check"

    /** When the last check produced a definitive answer. */
    private const val KEY_LAST_SUCCESS = "last_update_success"

    fun check(activity: FragmentActivity) {
        activity.lifecycleScope.launch {
            activity.repeatOnLifecycle(Lifecycle.State.STARTED) {
                val prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                val now = System.currentTimeMillis()

                // Gate B: a fresh success already carries the answer; do not even fetch.
                if (now - prefs.getLong(KEY_LAST_SUCCESS, 0L) < SUCCESS_INTERVAL) {
//                    Log.d("CHECK", "gate B did not pass")
                    return@repeatOnLifecycle
                }

//                Log.d("CHECK", "gate B passed")

                // Gate A: the fetch may only start once per FETCH_INTERVAL. The stamp is written
                // synchronously, before the request, so check and stamp cannot interleave.
                if (now - prefs.getLong(KEY_LAST_ATTEMPT, 0L) < FETCH_INTERVAL) {
//                    Log.d("CHECK", "gate A did not pass")
                    return@repeatOnLifecycle
                }

//                Log.d("CHECK", "gate A passed")

                prefs.edit { putLong(KEY_LAST_ATTEMPT, now) }

                val release = withContext(Dispatchers.IO) { fetchLatest() } ?: return@repeatOnLifecycle
                val tag = release.optString("tag_name")
                val tagCode = tag.substringBefore('-').toIntOrNull() ?: return@repeatOnLifecycle

                // The fetch worked and the tag parsed: a definitive answer, update or not.
                prefs.edit { putLong(KEY_LAST_SUCCESS, System.currentTimeMillis()) }

                if (tagCode <= installedCode(activity)) return@repeatOnLifecycle
                show(activity, release, tag)
            }
        }
    }

    private fun installedCode(activity: FragmentActivity): Int = try {
        PackageInfoCompat.getLongVersionCode(
            activity.packageManager.getPackageInfo(activity.packageName, 0)
        ).toInt()
    } catch (e: Exception) {
        0
    }

    /** The latest release, or null when the request fails (offline, rate limited, ...). */
    private fun fetchLatest(): JSONObject? = try {
        val conn = URL(httpsApiGithubComReposXposedModulesRepoComFuckIabReleasesLat8bfd61())
            .openConnection() as HttpURLConnection
        conn.connectTimeout = 15_000
        conn.readTimeout = 15_000
        conn.setRequestProperty("User-Agent", fkiab())
        try {
            if (conn.responseCode in 200..299) {
                conn.inputStream.bufferedReader().use { JSONObject(it.readText()) }
            } else {
                null
            }
        } finally {
            conn.disconnect()
        }
    } catch (e: Exception) {
        null
    }

    private fun show(activity: FragmentActivity, release: JSONObject, tag: String) {
        val body = release.optString("body")
        val name = release.optString("name")
        val markdown = when {
            body.isNotBlank() -> body
            name.isNotBlank() -> name
            else -> tag
        }
        val url = downloadUrl(release)

        val view = LayoutInflater.from(activity).inflate(R.layout.dialog_update_changelog, null)
        val changelog = view.findViewById<TextView>(R.id.changelogText)
        Markwon.builder(activity)
            .usePlugin(StrikethroughPlugin.create())
            .usePlugin(TaskListPlugin.create(activity))
            .build()
            .setMarkdown(changelog, markdown)

        MaterialAlertDialogBuilder(activity)
            .setTitle(UpdateAvailable())
            .setView(view)
            .setNegativeButton(Close(), null)
            .setPositiveButton(Download()) { _, _ ->
                try {
                    activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                } catch (e: Exception) {
                    // no browser installed; nothing else to try
                }
            }
            .show()
    }

    /** The apk for this device's primary ABI when the release carries one, else the release page. */
    private fun downloadUrl(release: JSONObject): String {
        val assets = release.optJSONArray("assets")
        if (assets != null) {
            val abi = Build.SUPPORTED_ABIS.firstOrNull()
            var first: String? = null
            for (i in 0 until assets.length()) {
                val asset = assets.optJSONObject(i) ?: continue
                val assetName = asset.optString("name")
                if (!assetName.endsWith(".apk")) continue
                val url = asset.optString("browser_download_url")
                if (first == null) first = url
                if (abi != null && assetName.contains(abi)) return url
            }
            if (first != null) return first
        }
        return release.optString("html_url")
    }
}