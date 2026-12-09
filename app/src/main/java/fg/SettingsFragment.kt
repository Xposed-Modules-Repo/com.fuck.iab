package fg

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.view.isVisible
import androidx.fragment.app.Fragment
import androidx.fragment.app.activityViewModels
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.fuck.iab.R
import com.fuck.iab.ScriptStore
import com.fuck.iab.billing_hooks_enabled
import com.fuck.iab.frida_gum_enabled
import com.google.android.material.materialswitch.MaterialSwitch
import kotlinx.coroutines.launch

// settings screen: the theme color groups and the two module toggles
class SettingsFragment : Fragment() {

    private val viewModel: MainViewModel by activityViewModels()

    private lateinit var billingSwitch: MaterialSwitch
    private lateinit var gumSwitch: MaterialSwitch

    /** Set while the toggles are bound, so the listeners do not write back what they just read. */
    private var isBinding = false

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        val v = inflater.inflate(R.layout.page_settings, container, false)

        val themeRows = v.findViewById<LinearLayout>(R.id.themeRows)
        val current = ThemeGroups.current(requireContext())

        ThemeGroups.all.forEachIndexed { index, group ->
            val row = inflater.inflate(R.layout.item_theme, themeRows, false)

            row.findViewById<TextView>(R.id.themeLabel).text = group.name
            row.findViewById<ImageView>(R.id.themeSwatch).setColorFilter(group.swatch)
            row.findViewById<ImageView>(R.id.themeCheck).isVisible = index == current

            row.setOnClickListener { selectTheme(index) }
            themeRows.addView(row)
        }

        billingSwitch = v.findViewById(R.id.billingSwitch)
        gumSwitch = v.findViewById(R.id.gumSwitch)

        v.findViewById<View>(R.id.billingRow).setOnClickListener { billingSwitch.toggle() }
        v.findViewById<View>(R.id.gumRow).setOnClickListener { gumSwitch.toggle() }

        billingSwitch.setOnCheckedChangeListener { _, checked ->
            if (isBinding) return@setOnCheckedChangeListener
            viewModel.setToggle(billing_hooks_enabled(), checked)
        }
        gumSwitch.setOnCheckedChangeListener { _, checked ->
            if (isBinding) return@setOnCheckedChangeListener
            viewModel.setToggle(frida_gum_enabled(), checked)
        }

        bindToggles()

        // the service can bind after the page opened, so the toggles re-read once it does
        viewLifecycleOwner.lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                viewModel.state.collect { state ->
                    if (state.connectionStatus == 1) bindToggles()
                }
            }
        }

        return v
    }

    private fun bindToggles() {
        isBinding = true
        try {
            billingSwitch.isChecked = viewModel.toggleEnabled(billing_hooks_enabled())
            gumSwitch.isChecked = viewModel.toggleEnabled(frida_gum_enabled())
        } finally {
            isBinding = false
        }
    }

    private fun selectTheme(index: Int) {
        if (ThemeGroups.current(requireContext()) == index) return

        ThemeGroups.select(requireContext(), index)
        ThemeGroups.apply(requireActivity())
        requireActivity().recreate()
    }
}